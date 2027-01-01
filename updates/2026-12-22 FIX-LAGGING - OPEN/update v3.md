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
- [ ] Phase 2 — real-page harness.
- [ ] Phase 3 — soak run.
- [ ] Phase 4 — write-up.
- [ ] Phase 5 — feature status.
