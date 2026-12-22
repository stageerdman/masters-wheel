# Fix: lag after pausing and replaying a video — update v1

## Goal
"The app lags when I pause and replay a video during analysis, until I
restart it." This item: reproduce the lag with performance tracking, find
the root cause and prove it with numbers. The fix itself comes after.

## Roadmap
1. **Roadmap** (this file).
2. **Performance tracking in the app.** A small opt-in tracker
   (`src/lib/perf/`): frame rate, long frames, JS heap (where the engine
   exposes it), live event listeners, live timers, `<video>` element count,
   and render counts for the player area (Hero, MediaPlayer). Off unless
   `localStorage["mw.perf"] = "1"`; read it with `window.__mwPerf.snapshot()`.
   On the Rust side the media server counts requests and busy workers.
   Tests: the counting core (listener/timer bookkeeping, frame stats) under
   `node --test`.
3. **Stress script** (`npm run perf:video-stress`). Starts the app's real
   media server code standalone, opens a real call video in WebKit (the
   engine the Mac app runs on) and pauses / seeks / replays it hundreds of
   times the way a user analysing a call does. Every few cycles it records
   seek time, frame rate, listeners, timers, video elements, renders, heap,
   and how long a fresh request to the media server takes.
   Test: a Rust test that reproduces the cause deterministically.
4. **Write-up**: the cause, with the numbers (below).

## Status
- [x] Phase 1 — roadmap.
- [ ] Phase 2 — tracking.
- [ ] Phase 3 — stress script + reproduction test.
- [ ] Phase 4 — write-up.

## Findings
(filled in by phase 4)
