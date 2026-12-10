# Share v2: clutter review (icon beside the cloud, popover, public page)

Author: Eraser (Step Eraser). Reads: `SPEC.md` (v2), every file in `screenshots/`, and the code it names (`ShareControl.tsx` and its CSS, `CloudStatus`, `PerformanceReview.tsx`, `Hero.tsx`, `SharedReview.tsx` and its CSS, `MediaPlayer.tsx`, `shareText.ts`).

## The goals

- **Owner:** get a working link into the clipboard, knowing what the viewer will see.
- **Viewer:** open the link, see what it is, press play, download if they want to.

## Step counts

| Flow | Steps | Target | Result |
|---|---|---|---|
| Share for the first time | Share icon → read consent → **Copy link** = **2 clicks, 1 sentence** | 2 | ✔ |
| Copy again later | icon (accent) → Copy link = **2 clicks** | 2 | ✔ |
| Stop sharing | icon → Stop sharing → Stop sharing = **3 clicks** (the confirm protects everyone who has the link) | 3 | ✔ |
| Cancel while uploading or linking | icon → Cancel = **2 clicks**, no confirm | 2 | ✔ |
| Not connected / signed out | icon → read notice → fix link = **2 clicks**, but **2 blocks of text to read** (notice + consent) | 2 clicks, **1 block** | ✘ F1 |
| Viewer | tap link → play = **2 taps**; Download = **+1** | same | ✔ |

## The brief, checked

| Check | Result |
|---|---|
| Only one way to share; the old text Share button is gone | ✔ `ShareControl` is rendered once, in the header's `.headerIcons` row in `PerformanceReview.tsx:139`. `Hero.tsx` has no Share button, only the `titleAction` slot the public page uses for Download. There's no "Share" text button anywhere in `src/`; the word appears only as the icon label in `shareText.ts`. |
| Share and cloud icons look different but are the same size and style | ✔ Both are 28 × 28 buttons with an 18 px Phosphor glyph at `regular` weight (`Cloud` vs `LinkSimple`), the same muted colour, the same hover to `--color-text`, and the same 2 px accent focus ring (`icon-pair*.png`). Live turns only the glyph accent (`icon-live.png`), and the problem dot matches CloudStatus. |
| Popover has no extra steps or labels | ✔ for S1–S7, S12 and S13: one primary **or** one fix, plus at most one quiet button, and no headings, dividers or close button. S13 no longer offers Copy link, and S2/S3 say **Cancel**, not "Stop sharing". ✘ for S9 and S10, see **F1**. |
| Public page shows only title, video, Download and what's truly needed | ✔ Small "SHARED REVIEW" label, title, facts line, video, notes and one filled Download. No nav, logo, menu or edit controls. The player gets `controlsList="nodownload"` (`SharedReview.tsx:85`), so its ⋮ menu has no second Download. ✘ small alignment noise, see **F2** and **F3**. |
| No magic gets in the way | ✔ The only motion is the settle-in for "Link copied", the stopped line and the first frame. No toasts, sounds or red. "Link copied" appears only once it's true. |

## Cuts and fixes (for Jony)

1. **F1 · Cut the consent line from S9 (not connected) and S10 (signed out).** Nothing can be published from these states, because the only action leads to Settings. The owner reads 4 lines of consent before reaching the fix, and then reads them again in S1 when they come back. Consent isn't lost: S1 still shows it before **Copy link** creates anything. Fix: `shareView` returns `showConsent: false` for `notConnected` and `signedOut`. Update the SPEC table (S9 and S10 consent column ✔ → —) and add a test. **Reading: 2 blocks → 1.** (Keep the consent line in S12, because **Try again** publishes. Keep it in S13 and S5 too, because the link is live and the line describes what viewers can see right now.)
2. **F2 · Public page: line the notes up with the title and the video.** `public-desktop.png` and `public-phone.png` show the notes indented 0.75rem from the left edge that the title, facts and video share, so they look like a box with its border missing. On the read-only page, use no horizontal padding on the notes (vertical padding can stay). Leave the app's notes textarea as it is. 0 steps, one less edge for the eye.
3. **F3 · Phone: Download should share the video's edges.** In `public-phone.png`, Download is inset 1rem while the title, video and notes are inset 2rem. Two edges in one column read as two separate parts of the page. Give `.downloadPhone` the same side inset as the content above it, and change only the Download side; the video area stays untouched. Then fix the SPEC's Phone section to describe what was built: the padding, and "video edge to edge" (that isn't what the screenshot shows). One source of truth. 0 steps.

Nothing else needs to change. Step counts are at target everywhere except F1's reading.

## Watch after launch

- A2: if the clipboard write without a user gesture fails, the first share costs a third click. Measure it before adding anything.
- Whether owners hover the link glyph to find out what it does. If they don't recognise it, the tooltip "Share" is the fix. Don't add a text label next to it.

## Sign-off

_Waiting for Jony's fixes to F1–F3._

**Integration (Columbo, captain):** F1–F3 did not come back from Jony, so they were applied at integration, exactly as written above:
- F1: `shareView` returns `showConsent: false` for `notConnected` and `signedOut`; a test covers it; SPEC S9/S10 consent → —.
- F2: read-only notes get `.notesReadOnly` (no side padding); the app's textarea is unchanged.
- F3: `.downloadPhone` uses 2rem side margins (the Hero's edge); the phone notice override is gone too, so it shares the same edge. SPEC Phone section now describes what's built.
Eraser's sign-off is still needed after Health Analyst's review.
