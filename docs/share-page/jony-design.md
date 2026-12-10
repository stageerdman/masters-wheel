# Sharing a Performance Review: the final design (UI spec)

Author: Jony (UI Design). Third step: Columbo → Merlin → **Jony** → Eraser → `SPEC.md`.
Reads: `columbo-research.md`, `merlin-magic.md`, `../performance-review-redesign/03-ui-spec.md`, Uncle Bob's roadmap `updates/2026-12-10 SHARE-VIDEO - OPEN/update v1.md` (phases 2 and 6), and the code in `src/elements/PerformanceReview/**`, `CloudStatus`, `AnchoredPopup`, `MediaPlayer`.

## The two user goals

- **Owner:** "Get this call in front of someone, with the link in my clipboard, knowing what they'll see." The finish line is the clipboard.
- **Viewer:** "Open it, see what this is, watch the moment, reply in chat." The finish line is pressing play.

Everything below serves one of these two. Anything else was cut.

## Decisions in one place

| # | Decision | Why |
|---|---|---|
| D1 | **Share lives in the Hero's title row, on the right.** Nowhere else: not in the header island, not in the row's right-click menu, and no keyboard shortcut. | It's an action on *this call*, so it sits next to the call's title. The header island already holds three things. On the public page, the **Download** button sits in the exact same spot, so both pages have one action in one place. |
| D2 | **Two clicks to the clipboard: Share → Copy link.** The first click opens a small popover. The second click creates the link and copies it. | The consent line (W1) has to be read *before* the link exists. A popover is on the same screen, not a chain of dialogs (research #4). Merlin's one-click flow is changed for this reason only. |
| D3 | **The popover looks the same every time it opens:** the consent line, then **Copy link**. Once the review is shared, a quiet **Stop sharing** is added underneath. | One layout to learn. Copying the first time and copying again later are the same button in the same place (research #7). |
| D4 | **"Open link" is cut** (the roadmap listed it). | It's a second action next to Copy link. Owners who want to check can paste the link into a browser. With the consent line shown, checking is reassurance rather than discovery (research #6). |
| D5 | **There's no "shared" mark on session rows** (the roadmap left this to the spec). | It would be a fourth mark in a row we just made quiet. When a shared call is selected, its Share button reads **Shared**. (A) Owners rarely need to find all their shared calls. Check this after launch. |
| D6 | **A video that's only on this Mac uploads first, then gets its link** (roadmap phase 5). The popover shows "Uploading to OneDrive… 42%". | This matches the roadmap. The link is never shown before the page works (our rule). It replaces Columbo's "block" lean (Q6): the owner gets their link with no extra trip. |
| D7 | **Auto-copy only while the owner is watching.** If the share goes live while the popover is open, the link is copied and "Link copied" settles in. If the popover was closed (for example during a long upload), nothing is written to the clipboard. The Share button reads **Shared**, and Copy link waits in the popover. | Writing to the clipboard minutes later could overwrite something the owner copied in the meantime. |
| D8 | **Stop sharing has one confirm step**, inline in the same popover. There's no confirm while nothing is public yet (still uploading or linking). | The confirm protects people who already have the link. Before the link exists, there's nobody to protect. |
| D9 | **On the public page, views with no content are hidden.** If every view is empty, the detail bar is hidden. | The roadmap says "an empty section says it hasn't been generated yet". For a viewer that's a dead end they can't fix (W7, research #5). Hiding the view gives fewer elements and a single rule: *show what exists.* This changes the roadmap's phase 2 helper (`readOnlyActions(kind)` stays, and adds `visibleKinds(record)`). |
| D10 | **The browser tab and chat preview read "Shared review"** in the static `share.html`. After the snapshot loads, the tab title becomes the review title. | Chat scrapers don't run JS, so previews never leak the title (W10). This needs no Worker change. |
| D11 | **Notes update live** (roadmap: later changes show up). The consent line says so. | The owner should never have to guess (Q1). |
| D12 | **The owner's name isn't shown. The offered amount and the Client Card are shown** (everything the Performance Review shows, roadmap). The consent line names "the call details and the review". | This confirms what the roadmap's privacy risk asks for. Q4 lean is kept. |

---

## Part 1 · The Share control in Performance Review

### Where

```
┌ Hero ───────────────────────────────────────────────┐
│ Discovery call with Acme                   [ Share ] │  ← title row
│ Tue 18 Nov · Closed · 4,000 EUR                      │  ← facts line (unchanged)
│ ┌──────────────────── video ─────────────────────┐   │
│ └────────────────────────────────────────────────┘   │
│ Notes…                                               │
└──────────────────────────────────────────────────────┘
```

- `Hero.position.module.css` `.titleBlock`: the title and the button sit in a new `.titleRow` (`display:flex; align-items:baseline; justify-content:space-between; gap:1rem`). The title keeps `width: fit-content`, and the button stays on the right.
- **Shown only when the call has a video** (`heroSrc` or a cloud video exists). With no video there's no button at all. Upload video is the next step on that screen anyway (roadmap).
- **Button style:** reuse CloudStatus's `.retry` look: surface background, 1px `--color-border`, radius 0.375rem, `--text-size-label`, `--color-text`. Height 28px, horizontal padding 0.75rem. Focus ring `box-shadow: 0 0 0 2px var(--color-accent)` (never `outline`). **Fixed `min-width: 6.5rem`**, text centered, so the label never moves the title row.
- **No icon.** The word says it all.

### The button's own label (the only thing visible without opening)

| Share state | Button label | Extra |
|---|---|---|
| not shared | **Share** | tooltip "Make a link anyone can open" |
| waiting for upload / linking / publishing | **Sharing…** | |
| live | **Shared** | |
| live, but the link is broken (video gone from OneDrive, signed out) | **Shared** + the small accent dot (reuse CloudStatus `.dot`, top-right of the button) | `aria-label` "Shared. The link has a problem" |
| stopping | **Stopping…** | |
| failed (couldn't create) | **Share** + the accent dot | `aria-label` "Share. Couldn't make the link" |

Clicking the button always opens the popover (`AnchoredPopup` + `useAnchoredPopup`, as `CloudStatus` does, `role="dialog"`, `aria-label="Share this review"`). Escape or a click outside closes it. Closing never cancels anything.

### The popover: one layout

Width 18rem. Padding and gaps come from `CloudStatus.position.module.css` `.panel` (same look). Type is `--text-size-label`. Order from top to bottom, and only the rows that apply:

```
┌────────────────────────────────────────┐
│ [notice line, only when there's one]   │  text, bold lead + rest
│ Anyone with the link can watch and     │  muted
│ download the video, and read your      │
│ notes, the call details and the        │
│ review. Later changes show up too.     │
│                                        │
│ [        Copy link        ]            │  the one primary button, full width
│ Stop sharing                           │  quiet text button, only when live
└────────────────────────────────────────┘
```

- **Primary button** (one per state, full width, accent background `--color-accent`, text `--color-surface`, radius 0.375rem, height 32px). Its label changes in place, and its width never changes.
- **Stop sharing:** a text button, `--color-text-muted`, left-aligned, 32px tap height. Hover shows `--color-text`. It's not red, because stopping is housekeeping (Merlin).
- **Notice line:** `<p>` in `--color-text`, with the lead in `<strong>`. It sits at the very top, because the problem is why they're looking.
- **Fix link:** when a problem has a fix elsewhere, it's a link in `--color-accent` to `/settings?section=storage` (the same URL and style as CloudStatus's `.link`). It takes the place of the primary button. It's never shown *as well as* the primary button.

### Every state

`ShareStatus` is what `share_status` returns (roadmap phase 4/5; Columbo fits the exact field names). The UI only needs:
`{ state: "none" | "notConnected" | "signedOut" | "waitingForUpload" | "linking" | "publishing" | "live" | "stopping" | "failed"; url?: string; uploadPercent?: number; offline?: boolean; reason?: string; linkBroken?: boolean }`

| # | State | Notice line | Consent line | Primary / fix | Stop sharing |
|---|---|---|---|---|---|
| S1 | **Not shared** (`none`). Right after a stop, `justStopped` adds `STOPPED_LINE` above the consent line for 4 s (was S8) | — | shown | **Copy link** | — |
| S2 | **Uploading first** (`waitingForUpload`) | — | shown | button disabled-look (muted bg), label **Uploading to OneDrive… 42%** | **Cancel** (no confirm, D8) |
| S3 | **Creating the link** (`linking`, `publishing`) | — | shown | label **Sharing…**, not clickable, `aria-busy` | **Cancel** (no confirm) |
| S4 | **Just went live, popover open** | — | shown | label **Link copied** (settles in, held 2 s), then **Copy link** | **Stop sharing** |
| S5 | **Live** | — | shown | **Copy link** → **Link copied** for 2 s → **Copy link** | **Stop sharing** |
| S6 | **Confirm stop** | **Stop sharing this review?** The link stops working for everyone who has it. Copies already downloaded stay where they are. | hidden | **Stop sharing** (the primary, focused) | replaced by **Cancel** (quiet text button) |
| S7 | **Stopping** (`stopping`) | — | hidden | label **Stopping…**, not clickable | — |
| S7b | **Stopping, offline or signed out** | **Waiting for the internet.** The link stays on until it's stopped. (signed out: **OneDrive signed out.** The link stays on until you sign in again.) | hidden | label **Stopping…** (signed out: fix link **Sign in to OneDrive**) | — |
| S9 | **OneDrive not connected** (`notConnected`) | **Sharing needs OneDrive.** The video streams from your OneDrive, so connect it first. | shown | fix link **Connect OneDrive in Settings** | — |
| S10 | **Signed out** (`signedOut`) | **OneDrive signed out.** Sign in to share. | shown | fix link **Sign in to OneDrive** | — |
| S11 | **Offline while creating** (`offline` with S2/S3) | **You're offline.** The link is made when you're back. | shown | label **Sharing…**, not clickable | **Cancel** (no confirm) |
| S12 | **Couldn't create** (`failed`) | **Couldn't make the link.** {reason, one plain sentence from the text module} | shown | **Try again** | — |
| S13 | **Live but broken** (`live` + `linkBroken`) | **The link can't play the video right now.** {reason, e.g. "The video isn't in OneDrive any more."} | shown | fix link **Storage settings** (or **Sign in to OneDrive** when signed out). No Copy link: we never hand out a link we know doesn't play. Once fixed, it's S5 again | **Stop sharing** |
| S14 | **Copy failed** (clipboard refused) | — | shown | label **Couldn't copy. Try again** for 2 s, then **Copy link** | as before |

Notes:
- **S4 to S5 (Merlin moment 1):** "Link copied" is shown only after the server confirms that the link is live **and** the clipboard write has worked. It settles in (opacity 0 → 1, 600 ms `cubic-bezier(0.2,0,0,1)`) and is held for 2 s. "Copy link" then comes back with no motion. Under reduced motion it just appears. The Hero button changes from "Sharing…" to "Shared" at the same moment, with no motion.
- **S7 to S1 (Merlin moment 2):** when the server confirms both parts are gone, the shared state is **removed at once**, with no fade. Above the consent line, one muted line settles in: *"Link stopped. Anyone who opens it now sees that it's no longer shared."* After 4 s it disappears instantly. The Hero button reads **Share** at once.
- **S6:** Cancel and Escape both return to S5. Focus moves to the primary button when S6 opens, and back to Stop sharing on Cancel.
- **Sharing again after stopping** goes through S1 → S4 and creates a **new link** (roadmap). Nothing extra is said, because a new link is what anyone would expect.
- **No video in OneDrive and not connected** is S9. No link or button to upload appears here, because the fixes live in Settings › Storage (the OneDrive SPEC's rule).
- **No toasts, no sounds, nothing outside the popover and the button** (Merlin).

### Owner flow (step count)

1. Click **Share** (popover opens, consent line visible).
2. Click **Copy link**. "Sharing…" shows for about 1–2 s, then "Link copied".
3. Paste in Slack.

Two clicks. Copying again later takes two clicks too (Shared → Copy link). Stopping takes three: Shared → Stop sharing → Stop sharing. The extra step is the safety confirm.

### Text module

Every sentence above lives in **`src/lib/sharing/shareText.ts`** (relative imports only, tested with `node --test` like `src/lib/onedrive/panelText.ts`):
- `buttonLabel(status) → string`
- `shareView(status, ui) → { notice: {lead, rest} | null; showConsent: boolean; primary: {label, action, enabled} | null; fix: {label, href} | null; secondary: "stop" | "cancel" | null; stoppedLine: boolean }`, where `ui` holds the local flags `confirming`, `justCopied`, `justStopped` and `copyFailed`. `"cancel"` means "cancel this share" in S2, S3 and S11 (no confirm; the OneDrive upload itself keeps going under the OneDrive rules) and "back out of the confirm" in S6. `"stop"` appears only when a link exists.
- `CONSENT`, `STOPPED_LINE`, `TOOLTIP` constants. This module is the only place these words live in code.
- Tests: one per row S1–S14 (no S8; `justStopped` is tested on S1). No row shows both `primary` and `fix`. S13 never shows Copy link. `notConnected` never shows Copy link. S2, S3 and S11 never show "Stop sharing".

---

## Part 2 · The public page `mw.erdman.xyz/page/[page-id]`

Route `src/app/share/page.tsx` (roadmap phase 2). It's the app's own `Hero` and `Detail`, with `readOnly` passed down. There's **no Navigation, no AppHeader, no menu and no logo.** Nothing on the page leads into the app.

### Laptop (≥ 720 px wide)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ SHARED REVIEW                                       │ ┌ Scorecard ──────┐│
│ Discovery call with Acme          [ Download · 1.2 GB ] │ │                 ││
│ Tue 18 Nov · Closed · 4,000 EUR                     │ │   (Detail,      ││ rail
│ ┌────────────────── video ──────────────────────┐   │ │    read-only)   ││
│ │                                               │   │ │                 ││
│ └───────────────────────────────────────────────┘   │ └─────────────────┘│
│ I lost them at pricing, around 14:00. Was I       │                    │
│ too quick to discount?                              │                    │
└───────────────────────────────────────────────────────────────────────────┘
```

- Same root grid as `PerformanceReview.position.module.css` (`display:flex`, full height), minus `Navigation`: Hero (flex 1) on the left, Detail aside on the right. Same surface colour, same type scale, same padding (`1.5rem 2rem`).
- **"Shared review" label** above the title: `--text-size-micro`, `--color-text-muted`, letter-spacing 0.04em, uppercase. It's the only new text on the page.
- **Title:** the same `<h1>` and the same style, with **no** `onClick`, no "Click to rename" tooltip, no hover colour, and `cursor: default`.
- **Facts line:** the same words as the MetaPanel facts line (date · outcome · amount, each only when set), as plain `<p>`, muted, label size. It's not a button and has no edit panel. The description, if there is one, sits under it as a muted `--text-size-label` paragraph.
- **Download** (the one action): in the title row's right slot, the same place and style as Share in the app, `min-width: 6.5rem`. Label **Download · 1.2 GB** (size from the snapshot's video size, via the existing `formatBytes` in `src/lib/onedrive/panelText.ts`). It's a plain `<a href="/page/<id>/download" download>`, and the Worker sets the file name to the review title plus the extension (never `hero.mp4`). There's no progress UI, because the browser already shows one (Merlin).
- **Video:** the same `MediaPlayer`, `src="/page/<id>/video"`, `preload="metadata"`. It keeps native controls (scrub, volume, full screen, speed where the browser offers it), with `controlsList="nodownload"` so Chromium's ⋮ menu has no second Download. `MediaPlayer` (`src/elements/MediaPlayer/MediaPlayer.tsx`) gets an optional `controlsList` prop; only the public page passes it, and the app's player is unchanged. Picture-in-picture stays on.
- **Notes:** a `<div>` with `white-space: pre-wrap`, `--text-size-body`, `--color-text`, padding 0.75rem (the same box as the textarea, so the text sits where the owner wrote it). There's no border, no placeholder and no focus ring. It's not focusable. **Empty notes → the element isn't rendered.**
- **Detail:** `Detail readOnly`, showing only the kinds in `visibleKinds(record)` (D9). The SplitRail keeps selecting and splitting, which is viewing, not editing. Each bookmark shows its **full name** as `title` and `aria-label` (from `CONTENT_KIND_META[kind].name`, e.g. "Question Analysis"; `.label` is the abbreviation "QA"), because viewers don't know the abbreviations. The split position is stored in `localStorage` under its own key `share-detail-split`, so it never collides with the app's key. **No visible kinds → no Detail;** the Hero then fills the width, with the media held to `max-width: 960px`.

### What `readOnly` removes (gone, never disabled)

| Element | Removed when `readOnly` |
|---|---|
| Hero | title rename, MetaPanel edit panel, notes textarea, **Upload video** button, Share |
| Transcript | Upload / Generate transcript, rename speaker, undo, generation progress and errors. **Kept:** click a line to seek. |
| Scorecard | Generate, regenerate, errors. **Kept:** expanding findings. |
| Question Analysis, Client Card | Generate, regenerate, errors |
| Victory Wall | every generate or edit control. **Kept:** playing a win's moment, which seeks the page's video. |
| Header island | not rendered: no state, no reviewed, no Generate scorecard |

The rule lives in one pure helper (`src/lib/sharing/readOnly.ts`, roadmap phase 2): `readOnlyActions(kind) → []` for every kind, and `visibleKinds(record) → ContentKind[]` (a kind is visible only when its data exists). Tests cover each kind returning no generate or edit action, and empty data hiding the kind.

### Phone (< 720 px)

```
┌──────────────────────────┐
│ SHARED REVIEW            │
│ Discovery call with Acme │  title wraps, no truncation
│ Tue 18 Nov · Closed      │
│ ┌──────── video ───────┐ │  full-bleed (margins 0), 16:9
│ └──────────────────────┘ │
│ Download · 1.2 GB        │  quiet text button, 44 px tall, left
│ I lost them at pricing…  │  notes, right under the video
│ ─────────────────────────│
│ Scorecard  Transcript  … │  named tabs, scroll sideways
│ (one pane, no split)     │
└──────────────────────────┘
```

- One column, and the page scrolls (not each pane). Padding is `1rem`. The video is edge to edge.
- **Download moves under the video** as a text button (accent colour, 44 px tap height). It stays the one action, in a spot that doesn't push the video down.
- The detail bar becomes a row of **named tabs** (full names, label size, 44 px tall) above one pane. There's no split and no dragging on touch. The first visible kind is selected. A tap on a transcript line seeks and scrolls the video into view.
- The video's portrait/landscape change follows the browser's native full screen. Nothing custom.

### Every state of the page

| # | State | What shows | Copy |
|---|---|---|---|
| P1 | **Loading the page** (before the snapshot arrives) | an empty surface, with one muted line centered. No skeleton, no spinner. | **Loading…** |
| P2 | **Ready, video loading** | everything appears at once with no motion. The player area (16:9, `--color-border` background) shows a muted line centered. | **Loading video…** |
| P3 | **First frame ready** | the poster frame settles in (600 ms opacity, Merlin moment 3). This plays once per page load. | — |
| P4 | **Buffering later** (the `waiting` event) | the same line over the frame, after 400 ms (so short stalls stay silent). It disappears on `playing`. No fade. | **Loading video…** |
| P5 | **Video unavailable** (`error` on the video, or the 302 fails) | the player area shows the line, and the Download button is **removed**. Title, notes and detail stay. | **The video isn't available right now.** |
| P6 | **Stopped or unknown link** (404 from `/api/pages/:id`) | the whole page is just this, centered, no motion. Tab title "Shared review". | **This review isn't shared.** (body size) / *Ask the person who sent it for a new link.* (muted, label size) |
| P7 | **Can't reach the page** (network error on the first load) | centered line plus one button (the same style as Download). | **Can't reach the page.** / **Try again** |
| P8 | **Refreshed in the background** (focus or every 60 s, `publishedAt` changed) | text and views update in place with no motion. The player is **never remounted**, so playback keeps going. A newly generated view simply appears in the rail. | — |
| P9 | **Stopped while open** (a refresh gets a 404) | switches to P6 at once. | as P6 |
| P10 | **Refresh fails** while the page is shown | nothing changes, and it tries again on the next tick. A viewer reading notes shouldn't be bothered. | — |

"This review isn't shared." is true whether the link was stopped or never existed, which matters because the Worker can't tell them apart (roadmap). It also never blames anyone. The second line gives the viewer a way forward.

### Accessibility

- Contrast: muted text on the surface meets AA at label size (the same tokens as the app, already checked in `03-ui-spec.md`).
- Tap targets are ≥ 44 px on the phone layout, and buttons are ≥ 28 px tall on the laptop layout (the same size as the app's header buttons).
- Keyboard: Share → popover (focus goes to the primary button) → Tab to Stop sharing → Escape closes it and returns focus to Share. On the page, the tab order is Download → video controls → rail tabs → transcript lines (each a button).
- Screen readers: the popover is `role="dialog"`. Button label changes are announced through an `aria-live="polite"` region inside the popover ("Link copied", "Link stopped"). P2, P4 and P5 lines have `role="status"`. The page `<main>` has `aria-label` set to the review title. The notes `<div>` is labelled "Notes".
- Reduced motion: every settle becomes instant. There's no other motion in this design.

## Reused, not new

| Need | Reused |
|---|---|
| Popover shell, open/close, outside click | `AnchoredPopup`, `useAnchoredPopup` |
| Popover look, problem dot, fix link, quiet button | `CloudStatus.styles.module.css` `.panel`, `.dot`, `.link`, `.retry` (copy the rules into `ShareControl` styles. Don't import across elements.) |
| Settle motion | `settle-in` keyframes, 600 ms `cubic-bezier(0.2,0,0,1)` (`02-magic.md`) |
| Settings link | `/settings?section=storage` |
| Byte sizes | `formatBytes` (`src/lib/onedrive/panelText.ts`) |
| Page layout, title, facts line, notes box | `Hero`, `MetaPanel`'s facts words, `PerformanceReview` grid, `readOnly` prop |
| Detail bar | `Detail`, `SplitRail`, `TextView` and its children, with `readOnly` |
| Player | `MediaPlayer` |

**New, and built for reuse:** `ShareControl` (button + popover, `src/elements/PerformanceReview/children/ShareControl/`, rendered by Hero only when `!readOnly`), `src/lib/sharing/shareText.ts`, `src/lib/sharing/readOnly.ts`.

## Removed, and why

| Cut | Why |
|---|---|
| Share in the header island, the row context menu or a shortcut | One place (D1). |
| "Open link" | A second action next to Copy (D4). |
| "Shared" mark on session rows | A fourth mark in a quiet row. The button already says it (D5). |
| A separate "Create link" step before Copy | Copy link creates the link. The clipboard is the finish line. |
| Options (hide notes, expiry, password) | A second meaning per link (research scope). |
| "Generate" and "not generated yet" placeholders on the page | The viewer can't act on them (D9). |
| A viewer welcome line or "Shared by …" | Pushes the video down, and is personal data (Merlin, Q4). |
| A toast for Copied or Stopped | Signals live on the control only. |
| A red Stop button | Stopping is calm. The confirm carries the weight. |
| A skeleton loader | It's motion that tells you nothing. One word is calmer. |

## Assumptions to check

- (A1) `share_status` can say `notConnected`, `signedOut`, `offline`, `linkBroken` and `uploadPercent`. If a field is missing, the matching row falls back to S12 with the reason.
- (A2) The Tauri clipboard write works without a user gesture. That's needed for S4 after the async create. If it doesn't, S4 shows **Copy link**, which costs one more click.
- (A3) Viewers rarely need speed controls beyond what the browser offers.
- (A4) Owners don't need a list of everything they've shared (D5). Check after launch.

---

## Eraser changes

From `eraser-review.md`. All seven were small and concrete, so Columbo (captain) applied them at integration, in this file and in `SPEC.md`.

| # | Problem | Cut or fix | Status |
|---|---|---|---|
| E1 | Chromium's player menu adds a second Download | `controlsList="nodownload"` on the public page's `MediaPlayer` (new optional prop) | Applied (Part 2, Video) |
| E2 | S13 showed Copy link on a broken link | Copy link cut from S13; `secondary: "copy"` removed | Applied (S13, Text module) |
| E3 | "Stop sharing" before a link exists | Reads **Cancel** in S2, S3, S11 | Applied |
| E4 | S11 said "offline" twice | Primary label is **Sharing…** | Applied |
| E5 | S8 was S1 plus one line | Merged into S1 via `justStopped` | Applied |
| E6 | `.label` is the abbreviation | Use `CONTENT_KIND_META[kind].name` | Applied (Part 2, Detail) |
| E7 | Merlin's and Jony's words disagreed | Jony's words win; `SPEC.md` carries only them; `shareText.ts` is the one place in code | Applied (`SPEC.md`) |

Sign-off: all Eraser changes applied. `SPEC.md` is the final word for the builder.

## v2 — icon

**User goal, unchanged:** link in the clipboard in 2 clicks; the viewer plays or downloads in 1 tap.

**What moved.** Share left the Hero title row and became an icon at the header's right edge, right after the cloud. The cloud answers "where is my video?"; "who can see it?" is the next question, so the answer sits beside it. The title row is the review's own content again, with nothing to click.

**What it looks like.** A twin of the cloud icon: 28 px, 18 px Phosphor `LinkSimple` in the same regular weight, muted, darker on hover, accent focus ring. Different glyph, same everything else. Live = the glyph turns accent. Problem = the cloud's 5 px accent dot. The tooltip and the screen-reader name are one string (`iconLabel`), so they can't drift apart.

**What was removed, and why**
- The text button (**Share / Sharing… / Shared**): its words now live in the tooltip, and the colour says "live" without them. One less labelled thing in the review.
- `TOOLTIP` "Make a link anyone can open": the consent line in the popover says it better, at the moment it matters.
- `min-width`, borders and the `.titleRow` wrapper's job for Share: the icon needs none of them.
- Popover: no inner borders or dividers; spacing alone (0.5 rem rows, 0.875 rem padding, 280 px, the cloud's shell) gives the order.
- Public page: the bordered Download became the page's one filled button, so the eye lands on it without a frame. On a phone it moves under the video, full width, 44 px. Try again uses the same button.

**Kept as is:** every popover state S1–S14, every word except the tooltip, the 2-click and 3-click step counts, and the public page's video area (owned by Uncle Bob's fix).

**Step count:** Share → Copy link = 2 clicks (unchanged). Stop = 3 (unchanged). Viewer Download = 1 tap (unchanged; on a phone it is now under the thumb).
