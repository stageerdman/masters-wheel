# Fix again: lag that builds up while seeking + writing notes — update v3

## Goal
"The app keeps getting laggier when I jump around the video with the
transcript and scorecard while writing notes, until it's unusable." v1/v2
fixed the media server's pinned workers and proved a *bare* `<video>` page
does not leak. They never drove the real Performance Review page: transcript
line clicks, scorecard timestamp clicks and typing in the notes textarea.
This item: reproduce that exact activity on the real page, measure what grows,
and name the culprit(s) with numbers. The fix comes after.

## Suspects (from reading the code, to be confirmed or ruled out)
- Every notes keystroke re-renders the whole page (`setDocs` in
  `PerformanceReview.script.ts`): `videos` is rebuilt for every record,
  `victoryWallFor` / `backupStateFor` run per record.
- `PerformanceReview.tsx`'s header-accessory effect depends on `videos`, a new
  array every render, so it re-runs `setAccessory(<CloudStatus/>…)` on every
  keystroke and every seek — anything CloudStatus / ShareControl subscribe to
  may be re-subscribed (or leaked) each time.
- Growing state/DOM, timers from the 400 ms notes debounce, queued
  `writeNotes` calls, listeners on `<video>`, Tauri event callbacks.

## Roadmap
1. **Roadmap** (this file).
2. **Real-page soak harness** (`scripts/perf/review-soak.mjs`,
   `npm run perf:review-soak`). Serves the real static export (`out/`) of
   the app, injects a fake Tauri bridge (`window.__TAURI_INTERNALS__`) that
   answers the page's commands from a real record on disk, streams the video
   through the real media server code (as v1/v2), and turns the perf tracker
   on. Tests: the fake bridge's command routing (pure) under `node --test`.
3. **Soak script**: in WebKit, 300 seeks mixed from transcript lines and
   scorecard timestamps, typing a burst of notes between seeks. Every 20 seeks
   it samples: browser/server memory, live listeners (by type), live timers,
   DOM node count, IPC calls made (by command) and outstanding Tauri
   callbacks, frame times (fps, worst frame), main-thread long tasks, keystroke
   → paint latency, and seek time. Growth is checked with the existing
   `growth.mjs` gate.
4. **Write-up**: the growth curve and the exact culprit(s), with numbers.
5. Update FIX-LAGGING feature status.

## Status
- [x] Phase 1 — roadmap.
- [x] Phase 2 — real-page harness (`review-soak.mjs`, `tauriShim.mjs`,
  `staticServer.mjs`, `fakeBridge.mjs` + tests).
- [x] Phase 3 — soak run (twice on the current code, once on a probe build).
- [x] Phase 4 — write-up (below).
- [x] Phase 5 — feature status.

## Findings (2027-01-01)

Run it: `npx next build` then `npm run perf:review-soak` (WebKit, record
"Jakub Tysler - Roleplay", 184 MB video, 300 seeks alternating transcript
lines and scorecard timestamps, 10 typed note characters between seeks).
Each row below covers 20 seeks. Raw data:
`review-soak-300seeks-10chars-current.json` (current code) and
`review-soak-300seeks-10chars-probe-no-videos-dep.json` (probe build).

### The growth curve: current code, reproduced twice

| seeks | fps | worst frame | keystroke avg / worst | seek avg | page renders per 20 seeks |
|---|---|---|---|---|---|
| 20  | 62 | 26 ms   | 15 / 33 ms     | 257 ms | 3,652 |
| 60  | 62 | 28 ms   | 15 / 26 ms     | 271 ms | 3,631 |
| 80  | 62 | 32 ms   | 16 / 58 ms     | 282 ms | 3,604 |
| 100 | 39 | 175 ms  | 37 / 194 ms    | 361 ms | 4,912 |
| 120 | 5  | 4.8 s   | 184 / 2,352 ms | 776 ms (1 seek never finished) | 18,886 |
| 131 | **frozen**: a click could not land within 30 s | | | | |

The first run went the same way. At seek 120 it showed fps 2, one 26.5 s
frame, a 26.5 s keystroke and 2 seeks that never finished, then froze
while opening a scorecard row. That is the user's "laggier and laggier
until unusable, must restart".

**Flat the whole time**: browser memory (about 135 MB), media server memory,
live DOM listeners (352–356), timers (1–5, no intervals), DOM nodes
(about 2,865), `<video>` elements (1), Tauri event listeners (9), and note
writes (one per debounced burst, as designed). **Nothing leaks.** v1/v2
chased leaks, and this is why those fixes didn't help.

### Culprit: an endless render loop between the page and the header

`src/elements/PerformanceReview/PerformanceReview.tsx:136-145`:

```tsx
useEffect(() => {
  const titleOf = (id) => videos.find(...)?.title;
  setAccessory(<div><CloudStatus titleOf={titleOf} />…</div>);
  return () => setAccessory(null);
}, [setAccessory, videos, shareId]);
```

1. `videos` is rebuilt as a new array on every render
   (`PerformanceReview.script.ts:339`, `summaries.map(...)`).
2. So the effect runs after **every** render and calls
   `setAccessory(<new element>)`.
3. `setAccessory` is state in `HeaderActionsProvider`
   (`AppHeader.context.tsx`). Its context value includes `accessory`, and
   `PerformanceReview` reads that context (`useHeaderActions()`), so the
   page renders again. Back to step 1, forever.

The numbers back every step. `PerformanceReview`, `AppHeader`,
`CloudStatus` and `Navigation` render counts are identical (e.g. 4,482 each)
before the user has done anything: **about 3,500 page renders per second
while idle** after load. Once a record is open and being seeked, the loop
re-renders the whole page each time (Hero, Detail, the full transcript,
scorecard markdown, the media player, ShareControl) at 160–230 renders/s.
That's 3,600–18,900 renders per 20 seeks, where about 200 are needed.

**Proof (A/B).** The probe build changes only that effect: `titleOf` reads
`videos` through a ref, and the deps become `[setAccessory, shareId]`. All
300 seeks stay flat: fps 60–63, keystrokes 11–12 ms (worst 22 ms), seeks
168–202 ms, **10 page renders per seek** (one per keystroke and seek), and
the header/CloudStatus/ShareControl render **0** times after load. Memory,
listeners, timers and DOM are the same as above.

**Why it gets worse over time instead of being constantly slow** (reasoned
from the numbers, not isolated separately). The loop never lets the main
thread idle, and each pass costs more as the session goes on: more scorecard
rows are open (each open row re-parses its markdown with `ReactMarkdown` and
remounts its inline timestamp buttons every pass), the notes get longer, and
the transcript is bigger. Around seek 100 the render rate *rises* (165 →
228/s) while fps collapses. The loop starts running inside input handling
(effects after a keystroke or click are flushed synchronously) instead of
between frames, so frames of several seconds appear and clicks time out.

### Side effects of the same loop
- Inline timestamps inside scorecard reasoning remount on every pass. The
  soak had to click the row's own timestamp strip instead, because the
  inline buttons were detached before a click could land. Real users can
  lose clicks the same way.
- `ShareControl` and `CloudStatus` re-render hundreds of times a second in
  the header. No interval or listener piles up from this (checked: timers
  stay flat, and CloudStatus's 3 s refresh only runs while uploading).

### Fix direction (next item, not done here)
- Stop the loop at its source: the accessory effect must not depend on a
  value that changes every render (ref for `titleOf`, or a memoised
  `videos`). Also split `HeaderActionsContext` so pages that only *set*
  header pieces don't re-render when those pieces change (setters in one
  context, values in another).
- Memoise `videos` / `selected` in `usePerformanceReviewData`, so a
  keystroke in notes doesn't rebuild every record.
- Keep `npm run perf:review-soak` as the regression gate. It exits non-zero
  on growth or a freeze.
