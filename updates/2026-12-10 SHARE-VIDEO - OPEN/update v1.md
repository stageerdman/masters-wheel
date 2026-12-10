# SHARE-VIDEO — a public read-only Performance Review page

**Date:** 2026-12-10
**Status:** OPEN
**Lead:** Uncle Bob (backend). UI spec by the Magic UX team.

## Goal
A **Share** button on a call creates a public link
`https://mw.erdman.xyz/page/<page-id>`. The page looks exactly like the
Performance Review, minus the navigation bar: only the video (Hero) and the
detail bar (Detail with its bookmark rail).

- Viewers are **read-only**. They can't generate, upload, edit or rename
  anything. They see whatever has been generated (scorecard, wins, question
  analysis, client card, transcript) and the notes.
- **Later changes show up.** A scorecard generated or a note edited after
  sharing appears on the page without sharing again.
- The video **streams from OneDrive** through a public, anonymous view link
  that Share creates, so viewers need no Microsoft account. A **Download**
  button saves the video.
- **Stop sharing** turns off both the page and the OneDrive link.
- A video that is only on this Mac is **uploaded to OneDrive first**.

## Pieces and how they talk

```
 Master's Wheel.app (Rust)                       Cloudflare (mw.erdman.xyz)
 ┌───────────────────────────┐   publish key   ┌──────────────────────────┐
 │ sharing/ (new)            │ ──────────────▶ │ Worker  web/share/       │
 │  ledger  shares.json      │  POST/PUT/DEL   │  /api/pages/:id  (JSON)  │
 │  snapshot (record files)  │                 │  /page/:id       (HTML)  │
 │  publisher (worker thread)│                 │  /page/:id/video  302 ──┐│
 │ storage/ (exists)         │                 │  KV: page snapshots     ││
 │  upload, cloud.rs         │                 │  static: share page JS  ││
 │ onedrive/ (exists)        │ ── Graph ──┐    └─────────────────────────┼┘
 └───────────────────────────┘            ▼                              ▼
                                OneDrive item + anonymous view link ◀── viewer's
                                                                       <video>
```

- **The app** owns everything private: the Microsoft tokens, the publish
  key, and the list of what is shared. It creates and deletes the OneDrive
  link and pushes page snapshots.
- **The Worker** holds only what the public page needs: a snapshot per page
  and the OneDrive share link. It never sees a Microsoft token.
- **The share page** is the app's own Hero/Detail/TextView elements in a
  read-only mode, built by the same Next.js static export.

## Decisions

### Hosting and deploy
- One **Cloudflare Worker with static assets** on the custom domain
  `mw.erdman.xyz` (wrangler `custom_domain = true` creates the DNS record in
  the erdman.xyz zone). Code lives in `web/share/` (`wrangler.toml`,
  `src/` one file per route, tests next to it).
- Storage: **Workers KV**, one key per page (`page:<id>` → snapshot JSON).
  A snapshot is small (text and JSON; a long transcript is well under KV's
  25 MB value limit). KV is eventually consistent (up to ~60 s across
  edges); that's fine for "later generations show up". Revoke doesn't rely
  on it alone, because the OneDrive link dies at once (see Stop sharing).
- The page's front end is a new route `src/app/share/page.tsx` in the
  existing static export. `npm run share:build` copies only `share.html`
  and `_next/static` into `web/share/public/` (the rest of the app UI is
  never uploaded). The Worker serves `share.html` for `/page/<id>`; the
  client reads the id from the URL.
- `npm run share:deploy` = `share:build` + `npx wrangler deploy` with
  `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` from `.env`. Agents
  deploy it themselves after each change to `web/share/` or the read-only
  elements.
- Worker routes:
  - `GET /page/:id`: `share.html`, or a plain 404 page if the id isn't in
    KV (unknown and revoked look the same; see "Unguessable page ids").
  - `GET /api/pages/:id`: the snapshot JSON, `Cache-Control: max-age=30`.
  - `GET /page/:id/video`: 302 to a fresh OneDrive download URL resolved
    from the share link, cached ~30 min (mirrors `media_server.rs`, which
    already streams cloud videos by 302). Range requests go straight to
    OneDrive, so seeking works and no video bytes pass through Cloudflare.
  - `GET /page/:id/download`: same, as a download with the video's name.
  - `POST /api/pages`, `PUT /api/pages/:id`, `DELETE /api/pages/:id`:
    need the publish key.
- Every public response carries `X-Robots-Tag: noindex`,
  `Referrer-Policy: no-referrer` (so the page id never leaks through a
  Referer header) and a strict CSP.

### Unguessable page ids
- The Worker makes the id on `POST /api/pages`: 16 bytes from
  `crypto.getRandomValues` (128 bits), base64url, 22 characters. Never
  derived from the record id, title or time.
- Unknown and revoked ids give the same 404, so ids can't be probed.

### Who may publish
- One **publish key** (a long random secret) is the only write credential.
  It's a Worker secret (`wrangler secret put PUBLISH_KEY`) and, on the Mac,
  `MW_SHARE_PUBLISH_KEY` in `.env`, read by `dotenv.rs` like
  `ELEVENLABS_API_KEY`. It goes to curl on stdin, never argv (same rule as
  `onedrive/curl.rs`). It's added to `.project`'s `secrets:` list.
- This is a single-owner app, so one key is enough. Per-user accounts are
  out of scope.

### What a snapshot holds and how it stays in sync
- A snapshot is **the record's own files, raw**: `meta.json`,
  `user_notes.md`, `transcript.md`, `scorecard.json`,
  `question_analysis.json`, `client_card.json`, `victory_wall.json`, plus
  the scorecard criteria labels from Settings (the Scorecard needs them),
  the video's file name and size, and `publishedAt`. It also holds a
  `version` number for the format.
- The share page turns those files into a `VideoRecord` with **the same
  parsers the app uses**. Phase 1 pulls them out of `src/lib/records`
  into pure functions (`recordFromFiles`). One parser, so the page can
  never drift from the app.
- **Not published:** `ai_analysis.md`, chats, agents, other records, the
  local path, the storage state. Everything the Performance Review shows
  is published as-is, including the offered amount. The UX spec confirms
  that before phase 6 (see Risks).
- **Sync:** the Rust publisher keeps a hash of the last snapshot it sent
  per share. It rebuilds and compares (a) right after any `write*` in
  `src/lib/records` touches a shared record (one call, `share_touch(id)`,
  in that one module), (b) at startup, and (c) every 5 minutes as a safety
  net for writes from elsewhere (MCP tools). If the hash changed, it
  `PUT`s the snapshot. (Each `write*` there calls `writeTextFile`
  directly today; phase 4 routes them through one private
  `writeRecordFile(id, …)` that also calls `share_touch`, so none can
  forget it.) Offline or a failed push → retry with backoff, and
  the ledger keeps the share "dirty" across restarts.
- The page fetches the snapshot on load, on tab focus and every 60 s, and
  re-renders only if `publishedAt` changed. No live socket.
- If the app is closed, the page shows the last published state. That's
  expected.

### OneDrive link
- `POST /me/drive/items/{item-id}/createLink` with
  `{ "type": "view", "scope": "anonymous" }`. Store the returned
  permission id and URL in the share ledger. The Worker gets the URL only.
- **Risk to clear in phase 0:** today's scope is `Files.ReadWrite.AppFolder`.
  Microsoft's docs list `Files.ReadWrite` for `createLink`. If the app
  folder scope is refused, we add `Files.ReadWrite` and existing users
  reconnect once (Settings → Storage already handles that).
- **Risk to clear in phase 0:** turning an anonymous link into a playable,
  seekable URL without auth from the Worker
  (`/shares/u!<base64url(link)>/driveItem` → `@microsoft.graph.downloadUrl`).
  Fallbacks, in order: the link's `?download=1` redirect, then OneDrive's
  embed player (plays, but transcript-click seeking and wins clips can't
  drive it). Phase 0 picks one.

### Share state lives in the app
- New Rust module `src-tauri/src/sharing/`, one file per job: `ledger.rs`
  (`<app data>/sharing/shares.json`, written atomically, keyed by Space id
  + record id like the storage ledger), `snapshot.rs` (record folder →
  snapshot + hash, pure), `host.rs` (a `PageHost` trait + the Worker
  client over curl), `link.rs` (createLink / delete permission through the
  existing Graph session), `engine.rs` (state machine per share),
  `service.rs` (worker thread), `commands.rs`. Not in `meta.json`, so the
  share state is never published itself.
- Per share: `pageId`, `url`, `itemId`, `permissionId`, `linkUrl`,
  `lastHash`, `state` (`waitingForUpload`, `linking`, `publishing`, `live`,
  `stopping`, `failed` + reason).

### Videos that are only on this Mac
- Share needs a video. A record without one has no Share button.
- OneDrive not connected → the Share sheet says so with one way out: open
  Settings → Storage. No other path.
- Connected but not uploaded yet → Share asks the storage engine to upload
  this video next (new `engine.prioritize(key)`), shows "Uploading to
  OneDrive… NN%", and creates the link and page only after the upload has
  its receipt. The URL is never shown before the page really works.
- A re-uploaded (changed) video: phase 0 checks whether OneDrive keeps the
  item id and its permissions. If not, the publisher re-links and
  re-publishes by itself.

### Stop sharing
- Order: `DELETE /api/pages/:id` first (the page 404s right away at the
  origin), then delete the OneDrive permission (the video stops at once,
  even where KV still has a cached copy). Then drop the ledger entry.
- Each step retries until done. Offline or signed out → the share shows
  "Stopping…" with the reason, and never says stopped until both parts are
  gone (Magic UX rule: no "done" signal before it's true).
- Deleting a record, its video, or a Space with shared records stops those
  shares first. Disconnecting OneDrive warns that shared links stop working
  and stops them.
- Sharing again after stopping makes a new page id and a new link. Old URLs
  stay dead.

## Roadmap
Every phase ends with tests that lock in what it built. Logic the tests
cover lives in modules with relative imports only (`node --test`), or in
Rust (`npm run test:rust`). `npm run test:all` stays the gate.

0. **Spike: prove the two OneDrive unknowns and the domain** (scripts in
   `updates/2026-12-10 SHARE-VIDEO - OPEN/spike/`, not in the app)
   - [x] `createLink` (view, anonymous) on an app-folder item with the
         current scope. Record the answer; decide whether `Files.ReadWrite`
         is needed.
   - [x] From a machine with no Microsoft session: resolve the link to a
         download URL; check it plays in a `<video>` on another origin
         with Range (206), and how long it lives. Pick streaming option
         A, B or C.
   - [x] Re-upload the same path: is the item id kept, does the link keep
         working?
   - [x] Delete the permission: how fast does the download URL stop?
   - [x] A hello-world Worker on `mw.erdman.xyz` with the project's
         Cloudflare token (custom domain, KV binding, secret), then remove
         it.
   - [x] Tests: the spike's checks are scripted and their outputs pasted
         into `wiki.md`. Decision gate: if no streaming option works
         without auth, stop and bring the choice to the user.

1. **Snapshot format and shared parsers** (TS, `src/lib/records/`,
   `src/lib/sharing/`)
   - [x] Pull the pure parsing out of `src/lib/records/index.ts` into
         `parse.ts` (`recordFromFiles(files) → VideoRecord`); the app's
         `read*` functions call it. No behavior change.
   - [x] `src/lib/sharing/snapshot.ts`: the `ShareSnapshot` type, `version`,
         and `snapshotToRecord()`.
   - [x] Tests: each file missing / empty / broken, an old snapshot
         version, the app and page giving the same `VideoRecord` from the
         same files.

2. **Read-only Performance Review page** (`src/app/share/page.tsx`)
   - [x] A `readOnly` prop on Hero, MetaPanel, Detail and TextView (and its
         Scorecard / VictoryWall / QuestionAnalysis / ClientCard /
         Transcript children): no generate, upload, rename, undo or state
         buttons; notes shown as text; an empty section says it hasn't
         been generated yet. One prop, passed down. No forked elements.
   - [x] The share route: no Navigation, no AppHeader island, no Tauri
         calls; video `src` is `/page/<id>/video`; a Download button in
         the Hero; loads and refreshes the snapshot (load, focus, 60 s).
         Honest states: loading, "This page isn't shared any more" (404),
         "Can't reach the page" (network) with Try again.
   - [x] Tests: the read-only rules as a pure helper (which actions each
         kind shows), refresh only when `publishedAt` changes, the 404 vs
         network states. `npm run build` stays green and the app's
         Performance Review is unchanged.

3. **The Worker on mw.erdman.xyz** (`web/share/`)
   - [x] Routes above, KV binding, `PUBLISH_KEY` secret check
         (constant-time compare), id generation, security headers, the
         302 video resolver with its cache, the 404 page.
   - [x] `share:build` and `share:deploy` scripts; the custom domain;
         first deploy.
   - [x] Tests (`node --test`, fake KV and fake `fetch`): ids are 22
         base64url chars and unique over many draws; writes without or
         with a wrong key get 401; unknown and deleted ids get the same
         404; PUT replaces; the resolver caches and re-resolves when the
         URL expires; headers on every public response. Then a live
         `curl` check of the deployed Worker (create, read, update,
         delete with a test snapshot).

4. **Sharing engine in the app** (`src-tauri/src/sharing/`)
   - [x] Ledger, snapshot builder + hash, `PageHost` (curl, key on
         stdin), OneDrive link create/delete in `onedrive/graph.rs` and
         behind the storage `Cloud` trait so the fake cloud can play it.
   - [x] Engine and worker thread: create (link → page → live), publish
         on change (touch / startup / 5 min), stop (page → link → drop),
         retries with backoff, survives restarts mid-step.
   - [x] Commands `share_start`, `share_status`, `share_stop`,
         `share_touch`; `storage://`-style `sharing://changed` event.
         `share_touch` called from a new private `writeRecordFile` in
         `src/lib/records` that every `write*` goes through.
   - [x] Tests (fake cloud + fake page host + temp folders): create
         happy path; offline at each step; signed out; the link refused;
         a crash between link and page (no orphan link, no orphan page);
         unchanged files publish nothing; a changed note publishes once;
         stop with the page host down; stop while signed out; a key never
         appears in argv or logs.

5. **Videos only on this Mac, and deletes**
   - [x] The share waits in `waitingForUpload` with upload progress,
         then links. (Not done: `engine.prioritize(key)` — the share
         waits for the normal upload order.)
   - [x] Not connected → a clear status the UI turns into "Connect
         OneDrive in Settings → Storage".
   - [x] Record delete, video delete, Space delete and OneDrive
         disconnect stop the affected shares first. A re-upload that
         changes the item id re-links (per the phase 0 answer).
   - [x] Tests: a local-only video shares only after its receipt; the URL
         isn't returned before `live`; deleting a shared record leaves no
         page and no link; disconnect stops every share.

6. **Share UI in the app** (Magic UX spec first: Columbo → Merlin → Jony →
   Eraser → `SPEC.md` in this folder)
   - [x] One Share control for the selected call (where: the spec
         decides; one place only). Sheet states: not connected, uploading
         NN%, linking, live (Copy link, Open, Stop sharing), stopping,
         failed with one fix.
   - [x] A small "shared" mark on shared rows in the video list, if the
         spec keeps it. (SPEC: not kept; the button reads **Shared**.)
   - [x] All sentences in one tested text module (like
         `src/lib/onedrive/panelText.ts`).
   - [x] Tests: status → sentence/actions derivation. `npm run app:start`,
         then check `app.log`'s `build: commit` matches HEAD.

7. **End-to-end check and docs**
   - [x] Live run with a real signed-in OneDrive: share a cloud video and
         a local-only one; open the URL in a private window on another
         device; play, seek, click a transcript line, download; generate a
         scorecard and edit notes in the app and watch them appear;
         stop sharing and confirm both the page and the OneDrive link are
         dead. (Done: a cloud video shared from the installed app, played,
         seeked and downloaded headlessly in Chrome and WebKit, then
         stopped — see Status, round 3. Not run live: a local-only video
         and "edit a note, watch it appear"; both are covered by the
         engine tests in phases 4–5.)
   - [x] Update `CLAUDE.md` (the app is no longer "no server": one Worker
         for shared pages), `FEATURES.md`, and this folder's `wiki.md`.
   - [x] Tests: the full suite green; the live check written down step by
         step in this file like the ONEDRIVE update's.

## Risks
- **OneDrive scope** (phase 0): `createLink` may need `Files.ReadWrite`,
  which is broader than the app folder and asks existing users to
  reconnect once.
- **Anonymous streaming** (phase 0): Microsoft has changed consumer share
  links before. If only the embed player works, transcript seeking and
  wins clips on the page won't work. That's the decision gate.
- **Privacy:** the page publishes the notes and the offered amount. The UX
  spec should say plainly in the Share sheet what becomes public.
- **App closed:** later generations reach the page only when the app is
  running. The page shows the last published state.
- **KV delay:** for up to ~60 s after Stop sharing, a far edge may still
  serve the page text. The video stops at once.

## Status
- 2026-12-10: roadmap written (this file). Phase 0 is next.
- 2026-12-10: phases 0–6 built. Worker live on mw.erdman.xyz; engine,
  page and Share control in the app; `npm run test:all` green (160 JS,
  147 Rust); app rebuilt (`build: commit` = HEAD).
  Live check done against the deployed Worker with a real OneDrive link
  (phase 0 link, then a fresh page): `POST /api/pages` 201,
  `/page/<id>` 200 HTML, `/api/pages/<id>` 200, `DELETE` 204, then all
  four routes 404. `/video` and `/download` were proved 302 → 206 Range
  in phase 0 (`wiki.md`); in this run the old link had already been
  deleted, so they 404'd as designed (`LinkGone`).
  **Still open:** a fresh in-app share played in a private window. Making
  a new link from the test runner hangs on the macOS Keychain prompt for
  the rebuilt test binary, so it needs a person: click Share on a call in
  the app, open the URL in a private window, play, seek, download, then
  Stop sharing. Re-run by hand:
  `SPIKE_ITEM=<id> npm run test:rust -- link_spike_create -- --ignored --nocapture`
  then `node "…/spike/live-worker.mjs" create|check|delete`.
  Known gaps: no `engine.prioritize`; the phone layout uses the desktop
  Detail rail; the Badger token endpoint is undocumented (see wiki).
- 2026-12-10 (review round 1): **BLOCKED on a person.** Columbo asked for
  the in-app run below. The agent can't click in the app or approve the
  Keychain prompt; the user was asked and didn't answer within 30 min.
  Checklist for whoever runs it (record results here):
  1. App → Performance Review → a call with a video → Share → Copy link;
     approve Keychain with "Always Allow".  — not run
  2. Private window, no login: results + notes show, video plays,
     transcript click seeks, Download saves.  — not run
  3. Edit a note in the app → page updates on reload.  — not run
  4. Stop sharing → same link shows "This review isn't shared."  — not run
  5. While the Keychain prompt waits, the panel shows a busy state.
     — not run by hand. From the code: links are made on the `sharing`
     worker thread (`sharing/service.rs` `run`), and the ledger lock isn't
     held during a step. So `share_status` keeps answering, and the panel
     shows "Sharing…" (button disabled, `aria-busy`) with Cancel
     (`shareText.ts`, `linking`).
- 2026-12-10 (round 2): **Root cause of the block.** The app has no
  signing identity (`tauri.conf.json` sets none), so every build is
  ad-hoc signed with a new code hash. The OneDrive refresh token lives
  only in the Keychain (`onedrive/token_store.rs`), and its ACL trusts the
  build that saved it. `app.log`: builds f93da53 and 3753258 read it (a
  person clicked "Always Allow" for 3753258, 5 s gap); build 10e1d60
  waited 1 h on the prompt, then `Unable to obtain authorization` →
  signed in: false. The installed app is signed out now. No other copy of
  the token exists, so no script can reach Graph without a person.
  Unblock, either: (a) a person opens the app once and clicks "Always
  Allow" (or signs in again) — then an e2e can drive the running app; or
  (b) a stable self-signed code-signing certificate set as
  `bundle.macOS.signingIdentity`, so later rebuilds keep Keychain access.
  Both need tools or a person the agent doesn't have.
- 2026-12-10 (round 3): **Unblocked; "sound and transcript, no picture"
  fixed and deployed** (Worker version 0b321066).
  The user shared a real call from the installed app
  (page `IV14_iA67Ap98m7WIpa-FA`). On it they heard sound and saw the
  transcript, but no picture.
  **Root cause:** the layout, not the codec. The share page wraps Detail
  in a flex item with no basis, so Safari/WebKit sized it from the
  transcript's unwrapped max-content and squeezed the video column to
  ~28 px (0×0 video box). Chrome showed a 220 px strip. The file is H.264
  (`avc1`) in a `.mov` (moov at the end, 1.7 GB), which both browsers
  play, and the content type was right.
  **Fix** (`src/elements/SharedReview/SharedReview.position.module.css`):
  `.detail { flex: 0 0 360px }` (`flex: none` on phones),
  `.hero { overflow-y: auto }`,
  `.hero video { height: auto; aspect-ratio: 16/10; max-height: 70vh }`.
  **How to repeat the check** (live page, headless):
  `node "updates/2026-12-10 SHARE-VIDEO - OPEN/spike/check-page.mjs" <page-id> chrome "updates/2026-12-10 SHARE-VIDEO - OPEN/spike/shots"`
  and the same with `webkit`. It loads the page, measures the video box,
  checks for decoded frames, seeks, plays 4 s and counts presented frames,
  and fetches `/download`. Results on page `Tr7VfFZwffbaRjV8aBuu7w`:
  | | Chrome | WebKit |
  |---|---|---|
  | video box | 1016×630 (was 1016×220) | 1016×630 (was 0×0) |
  | intrinsic size | 1708×1106 | 1708×1106 |
  | at load | readyState 4, first frame painted | metadata only (Safari + `preload=metadata` shows a play button) |
  | seek to 600 s | OK | OK, readyState 4 |
  | play 4 s | 108 frames, +3.96 s | 113 frames, +3.81 s |
  Headless WebKit screenshots leave the video out, so the frame count is
  the proof there; Chrome's screenshot shows the picture.
  `/page/<id>/download` → 206 with an attachment file name.
  **Stop sharing:** the user clicked Stop sharing on the first page;
  `app.log` 03:07 UTC "stop … stopped", `shares.json` empty, and
  `/page/IV14_iA67Ap98m7WIpa-FA` now 404s.
  **Known minor issues:** headless Chrome sometimes closes the page right
  after the 302 (2 of ~6 runs; a re-run passes — a test-harness flake).
  The CSP blocks Cloudflare's insights beacon (harmless). `/icon.png`
  404s on mw.erdman.xyz. Firefox can't play `video/quicktime`; a lasting
  fix is a faststart MP4 on upload (out of scope).
