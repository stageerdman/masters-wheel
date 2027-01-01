# Fix: the header render loop that froze Performance Review — update v4

## What was wrong (from v3)
The header accessory effect in `PerformanceReview.tsx` depended on `videos`,
a new array on every render. It called `setAccessory` after every render,
and the page read that same context, so the page, header, CloudStatus and
ShareControl redrew in an endless loop. Each pass cost more as the session
went on, and the page froze after about 130 jumps.

## The fix (commit 927d2e4)
- `AppHeader.context` split in two: `useHeaderActions()` gives the setters
  only (pages), `useHeaderContent()` gives the values (AppHeader only). A
  page that sets the header no longer redraws when the header changes.
- The accessory effect reads `videos` through a ref; its deps are
  `[setAccessory, shareId]`. It runs once per record, not per render.
- Stable callbacks (`seekTranscript`, `onGenerateScorecard`, the
  transcript's context-menu handler) plus `memo` on MediaPlayer,
  SpeakerTranscript and Scorecard, so typing a note doesn't redraw them.

## Proof: the same 300-seek soak (`npm run perf:review-soak`)
Raw data: `review-soak-300seeks-10chars-fixed.json` (after) and
`review-soak-300seeks-10chars-current.json` (before).

| seeks | before: fps / keystroke avg·worst / page renders per 20 seeks | after: fps / keystroke avg·worst / page renders per 20 seeks |
|---|---|---|
| 20  | 62 / 15·33 ms / 3,652 | 62 / 11·20 ms / 200 |
| 100 | 39 / 37·194 ms / 4,912 | 62 / 11·21 ms / 200 |
| 120 | 5 / 184·2,352 ms / 18,886 | 63 / 11·19 ms / 200 |
| 131 | **frozen** | 62 |
| 300 | — | 61 / 11·19 ms / 200 |

After the fix, over all 300 seeks: header, CloudStatus, ShareControl,
transcript and player **0 redraws**. The page renders exactly once per
keystroke (200 per 20 seeks = 10 chars × 20). Memory stays at 77 / 143–145 MB,
listeners at 357, timers at 6 (no intervals), DOM at about 2,865 nodes, and no
seek timed out.

## Kept as a regression guard
- `npm test` runs a 40-seek soak (`scripts/perf/review-soak.test.mjs`).
  The render loop broke the budget within the first 20 seeks, so 40 are
  enough to catch it.
- The soak fails on any growth or on breaking `SOAK_BUDGET` (renders per
  seek per component, keystroke latency, seek timeouts).

## Silent by design
Every perf run is headless, and every media element is forced muted at
volume 0 (`scripts/perf/silence.mjs`). The run stops if anything is ever
audible. Chromium browser tests run with `--mute-audio`.
