# Sharing a Performance Review: clutter review

Author: Eraser (Step Eraser). Fourth step: Columbo → Merlin → Jony → **Eraser** → `SPEC.md`.
Reads: `jony-design.md`, `merlin-magic.md`, `columbo-research.md`, `principles/magic-ux/how-we-work.md`, and the code it names (`Hero`, `CloudStatus`, `AnchoredPopup`, `useAnchoredPopup`, `MediaPlayer`, `PerformanceReview.data.ts`, `onedrive/panelText.ts`).

To Jony: the design is lean and well argued. Most of it stays as it is. Seven things need changing: one hidden second Download path, four controls, labels or states we can cut, and two spec errors. You own the redesign. Each item below says what's wrong and the smallest fix I can see.

## The goals

- **Owner:** get a working link to this call into the clipboard, knowing what the viewer will see.
- **Viewer:** open the link, see what it is, press play (and download if they want).

## Step counts

### Owner: share for the first time (most common path)

| # | Step | Mark | Why |
|---|---|---|---|
| 1 | Find the Share button in the Hero title row | Keep | One place, next to the thing being shared. |
| 2 | Click **Share**, popover opens | Keep | Needed so the consent line is read before the link exists (D2). That's consent, a solid reason. |
| 3 | Read the consent line | Keep | Consent and privacy (notes, Client Card). It's one sentence, so it stays light. |
| 4 | Click **Copy link** (creates and copies) | Keep | Create and copy are already merged into one click. |
| 5 | Wait about 1–2 s for "Link copied" | Keep | Server round trip. The signal shows only once it's true. |
| 6 | Paste in chat | Keep | Outside our app. |

**Step count: 2 clicks, 1 sentence to read. Target: 2 clicks.** This can't go lower without dropping the consent moment, so it's already at target.

- Copy again later: Shared → Copy link = **2 clicks**. Target 2. ✔
- Stop sharing: Shared → Stop sharing → Stop sharing = **3 clicks**. Target 3. The confirm protects everyone who already has the link (D8). ✔
- Share a video that's only on this Mac: Share → Copy link, then wait for the upload. **2 clicks**, with no trip to Settings. ✔

### Viewer: watch and download

| # | Step | Mark | Why |
|---|---|---|---|
| 1 | Tap the link | Keep | |
| 2 | Read the title and notes (on first paint) | Keep | Nothing to wait for. |
| 3 | Press play | Keep | Native control. |
| 4 | (optional) Click **Download · 1.2 GB** | Keep | One button. The browser shows the progress. |

**Step count: 1 tap to the page, 1 to play, 1 to download. Target: same.** No login, no menu, no navigation. ✔

## Problems and fixes

| # | Problem | Kind | Cut or fix |
|---|---|---|---|
| E1 | **Second Download path inside the video player.** `MediaPlayer.tsx:21-26` renders a native `<video controls>` with no `controlsList`. Chrome and Edge show a ⋮ menu on that player with their own **Download** item. That gives the public page two Download buttons, and the browser's one downloads the raw stream with no proper file name. | Double path | When `readOnly`, pass `controlsList="nodownload"` (and keep `disablePictureInPicture` off; PiP is viewing, not a second path). Add an optional `controlsList` prop to `MediaPlayer`, used only by the public page. The **Download · 1.2 GB** button stays the one way. (Right-click "Save video as" can't be fully removed. Leave it alone; it's not a visible control.) |
| E2 | **S13 (live but broken) shows three controls:** a fix link, a quiet **Copy link** and **Stop sharing**. This breaks the spec's own rule "a fix is never shown as well as the primary". Worse, it invites the owner to hand out a link we already know doesn't play. | Unneeded control, confusing | Cut Copy link from S13. Show the notice, the fix link and Stop sharing. Once the fix works, the state goes back to S5 and Copy link is back in its normal place. Drop `secondary: "copy"` from `shareView`, and change the test to "S13 never shows Copy link". |
| E3 | **"Stop sharing" while nothing is shared yet** (S2, S3, S11). Nothing is public during the upload or while the link is being made, so "Stop sharing" names something that isn't happening. It also uses the same words as the real, confirmed stop in S5, for an action that doesn't need a confirm. One label meaning two things makes the owner think. | Confusing label | In S2, S3 and S11 the quiet button reads **Cancel**. It cancels the share only; the OneDrive upload keeps going under the OneDrive rules (say so in the SPEC, not in the UI). The Hero button goes back to **Share** at once. Keep "Stop sharing" only for a link that exists. |
| E4 | **S11 says "offline" twice:** the notice ("You're offline. The link is made when you're back.") and the primary label ("Waiting for the internet…"). That's two lines of reading for one fact. | Double signal | Keep the notice (it adds "the link is made when you're back", which the owner needs). Change the primary label to **Sharing…**, the same as S3, so there's one less label to learn and one less row for `buttonLabel`. (S7b's notice stays as it is: "the link stays on until it's stopped" is safety information, not a repeat.) |
| E5 | **S8 "Just stopped" is listed as its own state,** but it's S1 plus the "Link stopped" line. The builder may make a separate branch in `shareView` for it. | Extra state | Merge S8 into S1: "S1, with `justStopped` showing `STOPPED_LINE` above the consent line for 4 s." One fewer row and one fewer test. |
| E6 | **Spec error: rail bookmarks would show the abbreviation, not the full name.** Part 2 says the full name comes from `CONTENT_KIND_META[kind].label`, but in `PerformanceReview.data.ts:38-42` `label` is the abbreviation ("QA", "SC", "VW"), and the full name is `name`. Built as written, viewers get the cryptic codes the spec is trying to avoid. | Spec error | Use `CONTENT_KIND_META[kind].name` for the `title`, `aria-label` and the phone tab labels. |
| E7 | **Three copies of the same text disagree.** Merlin's names table and Jony's design give different words for the stopped page ("is no longer shared" vs "isn't shared"), the consent line, the tab title ("review title only" vs "Shared review" then the title) and where "Link stopped" appears (under the button vs inside the popover). A builder reading both files would have to choose. | Double source | Jony's versions win, and each has a stated reason (the Worker can't tell stopped from unknown; chat scrapers don't run JS; the popover is the one place for signals). `SPEC.md` should carry only Jony's words, and `shareText.ts` is the only place they live in code. |

## Checked and kept (no change)

- **Share tooltip** "Make a link anyone can open": it repeats the consent line, but it costs no step and helps the person deciding whether to click. Keep.
- **Hero button labels** (Sharing…, Shared, Stopping…, the dot): when the popover is closed, the button is the only signal. These aren't doubles. Keep.
- **"Shared review" label** on the page: the only words telling a wary viewer what they're looking at, with no logo or app name. Keep.
- **P7 "Try again"**: the page has nothing else at that moment, so it's not a second action. Keep.
- **SplitRail split on the laptop page**: it's for viewing, comes free with the reused component, and stays out of the way. Keep. Watch it after launch (see below).
- **Description paragraph under the facts line**: part of "the call details" named in the consent line. Keep, and render it only when it exists.

## Final check against the brief

| Requirement | Result |
|---|---|
| Exactly one way to share | ✔ Share in the Hero title row only. No header island button, no context menu, no shortcut (D1). Copy link and Stop sharing live in the same popover. "Open link" and the row mark are cut. |
| One way to copy | ✔ Copy link in the popover. After E2, it's never shown as a second, quiet copy. |
| One way to stop | ✔ Stop sharing in the popover, with one inline confirm. After E3, "Cancel" before the link exists is a different action with a different name. |
| Read-only page, no navigation bar | ✔ No `Navigation`, `AppHeader`, menu, logo or header island. Every generate, regenerate, upload, rename, edit and undo control is **removed, not disabled**, through `readOnlyActions` and `visibleKinds`. No "not generated yet" placeholders (D9). Seeking and expanding findings stay, because they're viewing. |
| Notes visible | ✔ Plain, non-focusable `pre-wrap` block right under the video on both layouts, and not rendered when empty. |
| One Download button | ✔ in the design, **✘ in the code until E1**: the native player menu adds a second Download in Chromium browsers. |
| Magic doesn't confuse (Merlin's checks) | ✔ No signal before it's true, no toast, no sound, no fade-out on stop, no motion on the stopped page or on first paint except the first video frame, and reduced motion makes everything instant. |
| Spec matches the code | ✔ `AnchoredPopup`, `useAnchoredPopup`, `CloudStatus` `.panel` `.dot` `.retry` `.link`, `Hero.position.module.css` `.titleBlock`, `formatBytes` and `MediaPlayer` all exist where named. ✘ `CONTENT_KIND_META[kind].label` is the wrong field (E6). `readOnly`, `shareText.ts` and `readOnly.ts` are new, and both modules can use relative imports only, so `node --test` works. |

## Watch after launch

- Whether owners ask for a list of what they've shared (D5, A4). If they do, add it in one place (Settings › Storage), not as a mark on the rows.
- Whether viewers use the laptop split at all. If nobody does, drop it on the public page.
- A2: if the clipboard write without a user gesture fails, the first share costs a third click. Measure it before adding anything to make up for it.

## Sign-off

**Needs changes.** The flows are already at target (share in 2 clicks, stop in 3, viewer 1 tap to play), and the design keeps one way to share, a read-only page with no navigation bar, visible notes and one Download button. Before it goes into `SPEC.md`, Jony must make these changes: E1 (block the player's built-in Download so there's only one Download), E2 (no Copy link on a broken link), E3 (name it "Cancel" before a link exists), E4 (no repeated "offline" text), E5 (merge S8 into S1), E6 (use `name`, not `label`) and E7 (one source for the words). When those are in the "Eraser changes" table of `jony-design.md`, I'll check them and sign.
