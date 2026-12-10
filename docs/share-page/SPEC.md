# SPEC · Sharing a Performance Review (final, for the builder)

Magic UX, final step: Columbo → Merlin → Jony → Eraser → **SPEC**. This file wins wherever the other files in `docs/share-page/` differ. It serves phases 2 and 6 of Uncle Bob's roadmap `updates/2026-12-10 SHARE-VIDEO - OPEN/update v1.md` (that roadmap asks for the SPEC "in this folder"; it lives here with the rest of the team's work, next to the four source files).

Full reasoning, ASCII layouts and accessibility notes: `jony-design.md` (with Eraser's changes applied). Why: `columbo-research.md`. Motion: `merlin-magic.md` (its *words* are replaced by the ones below).

## The two goals

- **Owner:** the link in the clipboard, knowing what the viewer will see. Share → Copy link = **2 clicks**.
- **Viewer:** open, see what it is, press play. **1 tap** to the page, 1 to play, 1 to download.

## Where the spec changes the roadmap (decided, with reason)

| Roadmap said | Spec decides | Why |
|---|---|---|
| Share "where: the spec decides" | **v2: an icon at the header's right edge, beside the cloud. Nowhere else** (no title-row button, context menu or shortcut) | The cloud already says where the video lives; sharing it is the next thought, so it sits next to it. One place per action |
| Sheet with Copy link, **Open**, Stop sharing | **Open is cut** | Second action next to Copy; paste in a browser to check |
| "Shared" mark on rows "if the spec keeps it" | **Not kept**. The Share icon turns accent when live | A fourth mark in a quiet row |
| Empty section "hasn't been generated yet" | **Empty views are hidden** (`visibleKinds(record)`); no views → no Detail | The viewer can't act on a placeholder |
| 404 copy "This page isn't shared any more" | **"This review isn't shared."** + *"Ask the person who sent it for a new link."* | The Worker can't tell stopped from unknown; this is true for both |
| Privacy: "say plainly what becomes public" | The consent line below, shown **before** the link exists | Consent before publishing |

## Part 1 · Share control in the app

`src/elements/PerformanceReview/children/ShareControl/` (icon + popover). **v2:** `PerformanceReview.tsx` puts it in the header accessory, in a `.headerIcons` row (`display:flex; align-items:center; gap:4px`): **cloud, then Share**, at the header's right edge. Rendered only in the app (never on the public page) and only when the call has a video (`selected.heroFileName`). The Hero has no Share button any more; its `titleAction` slot is used only by the public page's Download.

- **Icon:** a twin of the CloudStatus icon (copy the rules, don't import across elements): 28 × 28 px button, no background or border, Phosphor **`LinkSimple`, 18 px, weight `regular`**, colour `--color-text-muted`, hover `--color-text` (150 ms; instant with reduced motion), focus ring `box-shadow: 0 0 0 2px var(--color-accent)`. A different glyph from the cloud, same everything else. CloudStatus got the same hover so the pair behaves alike.
- **Live:** the glyph turns `--color-accent`. No badge, no words.
- **Problem** (`failed`, or `live` + `linkBroken`): glyph stays muted; a 5 px accent `.dot` sits bottom-right, ringed with 1.5 px of surface (same as CloudStatus).
- **Name:** `title` (the tooltip) and `aria-label` are the same string, `iconLabel(status)`, so what you hover is what a screen reader says. `aria-haspopup="dialog"`, `aria-expanded`.
- **Popover:** `AnchoredPopup` + `useAnchoredPopup` (CloudStatus's shell), `role="dialog"`, `aria-label="Share this review"`, width 280 px, padding 0.875rem, rows 0.5rem apart, no inner borders or dividers. Escape or outside click closes; closing never cancels anything. Focus goes to the primary button on open, back to the icon on close.
- **Popover order (only rows that apply):** notice line (`<strong>` lead + rest) → stopped line → consent line (muted) → one primary button (full width, accent fill, `--color-on-chip` text, 32 px) **or** one fix link (accent text, never both) → one quiet text button (muted, centred).

### Icon label (tooltip and `aria-label`)

| State | Label | Glyph |
|---|---|---|
| none | **Share** | muted |
| waitingForUpload, linking, publishing | **Sharing…** | muted |
| live | **Shared** | accent |
| live + linkBroken | **Shared. The link has a problem** | muted + accent dot |
| stopping | **Stopping…** | muted |
| failed | **Share. Couldn't make the link** | muted + accent dot |

### Popover states

Input: `share_status` → `{ state: "none"|"notConnected"|"signedOut"|"waitingForUpload"|"linking"|"publishing"|"live"|"stopping"|"failed"; url?; uploadPercent?; offline?; reason?; linkBroken? }` plus local `ui = { confirming, justCopied, justStopped, copyFailed }`.

| # | When | Notice | Consent | Primary / fix | Quiet button |
|---|---|---|---|---|---|
| S1 | `none` (`justStopped` → stopped line for 4 s) | — | ✔ | **Copy link** (creates + copies) | — |
| S2 | `waitingForUpload` | — | ✔ | **Uploading to OneDrive… 42%** (muted, not clickable) | **Cancel** |
| S3 | `linking` / `publishing` | — | ✔ | **Sharing…** (not clickable, `aria-busy`) | **Cancel** |
| S4 | went live while popover open | — | ✔ | **Link copied** (settles in, held 2 s) → **Copy link** | **Stop sharing** |
| S5 | `live` | — | ✔ | **Copy link** → **Link copied** 2 s → **Copy link** | **Stop sharing** |
| S6 | `confirming` | **Stop sharing this review?** The link stops working for everyone who has it. Copies already downloaded stay where they are. | — | **Stop sharing** (focused) | **Cancel** (→ S5) |
| S7 | `stopping` | — | — | **Stopping…** (not clickable) | — |
| S7b | `stopping` + offline / signed out | **Waiting for the internet.** The link stays on until it's stopped. / **OneDrive signed out.** The link stays on until you sign in again. | — | **Stopping…** / fix **Sign in to OneDrive** | — |
| S9 | `notConnected` | **Sharing needs OneDrive.** The video streams from your OneDrive, so connect it first. | — | fix **Connect OneDrive in Settings** | — |
| S10 | `signedOut` | **OneDrive signed out.** Sign in to share. | — | fix **Sign in to OneDrive** | — |
| S11 | S2/S3 + `offline` | **You're offline.** The link is made when you're back. | ✔ | **Sharing…** (not clickable) | **Cancel** |
| S12 | `failed` | **Couldn't make the link.** {reason} | ✔ | **Try again** | — |
| S13 | `live` + `linkBroken` | **The link can't play the video right now.** {reason, e.g. "The video isn't in OneDrive any more."} | ✔ | fix **Storage settings** (signed out: **Sign in to OneDrive**). **No Copy link** | **Stop sharing** |
| S14 | `copyFailed` | — | ✔ | **Couldn't copy. Try again** 2 s → **Copy link** | as before |

All fix links go to `/settings?section=storage` (CloudStatus `.link` style).

**Fixed words**
- `CONSENT`: "Anyone with the link can watch and download the video, and read your notes, the call details and the review. Later changes show up too."
- `STOPPED_LINE`: "Link stopped. Anyone who opens it now sees that it's no longer shared."
- (v2 removed `TOOLTIP`: the tooltip is the icon label above.)

**Rules**
- **Cancel** in S2, S3, S11 cancels the share only, with no confirm; the OneDrive upload keeps going under the OneDrive rules. The button goes back to **Share** at once. **Stop sharing** appears only when a link exists, and always goes through S6.
- **Auto-copy only while the popover is open.** If the share goes live with the popover closed, nothing touches the clipboard; the icon turns accent and Copy link waits.
- "Link copied" shows only after the server says live **and** the clipboard write worked. Sharing again after a stop makes a new link; nothing extra is said.
- An `aria-live="polite"` region in the popover announces "Link copied" and "Link stopped".
- No toasts, no sounds, no red. Nothing outside the icon and the popover.

**Text module** `src/lib/sharing/shareText.ts` (relative imports only, `node --test`, like `src/lib/onedrive/panelText.ts`), the only place these words live in code:
- `buttonLabel(status) → string`, `problemLabel(status) → string | null`, `iconLabel(status) → string` (= problem label, else button label)
- `shareView(status, ui) → { notice: {lead, rest} | null; showConsent; stoppedLine; primary: {label, action, enabled} | null; fix: {label, href} | null; secondary: "stop" | "cancel" | null }`
- Tests: one per row above; no row has both `primary` and `fix`; S13 and S9 never show Copy link; S2, S3, S11 never show "Stop sharing"; `justStopped` on S1 shows the stopped line; S9 and S10 hide consent (nothing can be published there), S1, S5, S12, S13 show it.

## Part 2 · Public page `mw.erdman.xyz/page/[page-id]`

Route `src/app/share/page.tsx`: the app's own `Hero` and `Detail` with `readOnly`. **No Navigation, AppHeader, header island, menu or logo.** Nothing leads into the app. Static `share.html` title and chat preview: **"Shared review"**; after the snapshot loads, the tab title becomes the review title.

### Laptop (≥ 720 px)
- `PerformanceReview` grid minus Navigation: Hero (flex 1) left, Detail right; same surface, type, padding `1.5rem 2rem`.
- Above the title: **SHARED REVIEW** (`--text-size-micro`, muted, uppercase, letter-spacing 0.04em).
- Title: same `<h1>`, no rename, no hover, `cursor: default`.
- Facts line: MetaPanel's words (date · outcome · amount, each only when set) as a plain muted `<p>`; description under it only if present.
- **Download · 1.2 GB** in the title row's right slot (Hero `titleAction`): the page's one action, so it is the one filled thing on it — accent fill, `--color-on-chip` text, no border, radius 8px, 32 px tall, weight 500, hover brightens; size via `formatBytes`. A plain `<a href="/page/<id>/download" download>`. The Worker names the file after the review title + extension. No progress UI.
- Video: `MediaPlayer` (`src/elements/MediaPlayer/MediaPlayer.tsx`), `src="/page/<id>/video"`, `preload="metadata"`, native controls, **`controlsList="nodownload"`** via a new optional prop (only the public page passes it). This keeps one Download.
- Notes: right under the video, a non-focusable `<div>` labelled "Notes", `white-space: pre-wrap`, body size, padding `0.75rem 0` (no side padding, so the notes share the title's and video's left edge; the app's textarea keeps its 0.75rem), no border. **Empty → not rendered.**
- Detail: only `visibleKinds(record)`. Bookmark `title`/`aria-label` = `CONTENT_KIND_META[kind].name` (never `.label`, which is "QA"/"SC"…). Split stored under `localStorage` key `share-detail-split`. No visible kinds → no Detail, and media capped at `max-width: 960px`.

### Phone (< 720 px)
- One column, page scrolls. The Hero keeps its laptop padding `1.5rem 2rem`, so the title, video and notes share one 2rem side inset; the video fills that column (it is not edge to edge).
- **Download** moves under the video: same filled button, full width with the same 2rem side inset as the content above it (margin `0 2rem 1rem`), 44 px tall. Built as the same link rendered twice (`.downloadDesktop` in the title row, `.downloadPhone` after the Hero); CSS shows exactly one. The video container is untouched.
- Detail becomes a row of named tabs (`.name`, 44 px), one pane, no split. First visible kind selected. Tapping a transcript line seeks and scrolls the video into view.

### `readOnly` removes (gone, never disabled)
Hero: rename, MetaPanel edit panel, notes textarea, Upload video, Share. Transcript: upload/generate, rename speaker, undo, progress, errors (kept: click to seek). Scorecard: generate, regenerate, errors (kept: expand findings). Question Analysis, Client Card: generate, regenerate, errors. Victory Wall: every generate/edit control (kept: play a win's moment). Header island: not rendered.

Helper `src/lib/sharing/readOnly.ts` (relative imports only): `readOnlyActions(kind) → []` for every kind; `visibleKinds(record) → ContentKind[]` (a kind shows only when its data exists). Tests: no kind returns a generate/edit action; empty data hides the kind.

### Page states

| # | When | Shows |
|---|---|---|
| P1 | before the snapshot | centred muted **Loading…** (no skeleton, no spinner) |
| P2 | ready, video loading | everything at once; 16:9 player box (`--color-border`) with **Loading video…** (`role="status"`) |
| P3 | first frame | poster settles in, 600 ms, once per load |
| P4 | buffering (`waiting`) | **Loading video…** after 400 ms; gone on `playing`, no fade |
| P5 | video `error` / 302 fails | **The video isn't available right now.** Download is removed; title, notes and detail stay |
| P6 | 404 from `/api/pages/:id` | only: **This review isn't shared.** / *Ask the person who sent it for a new link.* Tab title "Shared review" |
| P7 | network error on first load | **Can't reach the page.** + **Try again** (Download's style, 44 px) |
| P8 | refresh (focus / 60 s) with a new `publishedAt` | update in place, no motion; **never remount the player** |
| P9 | refresh gets 404 | switch to P6 at once |
| P10 | refresh fails while shown | nothing changes; retry next tick |

## Motion (whole feature)

Only `settle-in` (opacity 0 → 1, 600 ms `cubic-bezier(0.2,0,0,1)`) for "Link copied", the stopped line and the first video frame. Everything that stops being true disappears at once. Reduced motion: all instant.

## Assumptions to check while building

- A1 `share_status` can report `notConnected`, `signedOut`, `offline`, `linkBroken`, `uploadPercent`. A missing field falls back to S12 with the reason.
- A2 The Tauri clipboard write works without a user gesture (needed for S4). If not, S4 shows **Copy link**: one more click. Measure before adding anything.
- A4 Owners don't need a list of what they've shared. Watch after launch; if needed, it goes in Settings › Storage only.

## Done looks like

- Share → Copy link puts a working link in the clipboard in 2 clicks; stopping takes 3 (with the confirm).
- The public page has no navigation, no generate/edit controls, visible notes, one Download, and passes P1–P10 on laptop and phone.
- `shareText.ts` and `readOnly.ts` tests pass under `node --test`; `npm run test:all` stays green; the app's Performance Review looks unchanged apart from the Share icon beside the cloud. There is no Share text button anywhere.
- Screenshots of the icon pair, every popover state and the public page (desktop, phone): `screenshots/`.
