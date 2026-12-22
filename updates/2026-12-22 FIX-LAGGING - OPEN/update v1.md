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
- [x] Phase 2 — tracking (`src/lib/perf/`, counting core tested).
- [x] Phase 3 — stress script + reproduction test.
- [x] Phase 4 — write-up (below).

## Findings

### Cause
The hero video is not played from a file URL. It streams from the app's own
local HTTP server (`src-tauri/src/media_server.rs`, port 47821). That server
has a **fixed pool of 4 worker threads** (`WORKER_THREADS`) and **no write
timeout**. Each request holds a worker until its whole body is written. A
player asks for `bytes=N-`, which means "the rest of the file" (hundreds of MB
to GB). When the player pauses, or drops a stream after a seek without closing
it, it stops reading. The worker then blocks in `write` and stays pinned for as
long as the webview keeps that socket open.
After a handful of pause/seek cycles all 4 workers are pinned, and every new
request waits forever. That includes the next seek, the next play and other
videos. The video freezes or stutters, and nothing in the page can fix it. The
server lives in the Rust process, so **only restarting the app frees the
workers**. That is the "until I restart it" part of the report.

### Proof: the server (deterministic)
`npm run test:rust -- media_server -- --include-ignored --nocapture`
(`stalled_streams_do_not_block_new_requests`, `#[ignore]` until the fix):

| paused streams | busy workers | fresh request |
|---|---|---|
| 1 | 1/4 | 0 ms |
| 2 | 2/4 | 0 ms |
| 3 | 3/4 | 0 ms |
| 4 | 4/4 | **hung (> 2 s timeout)** |

The server goes from instant to dead in one step, with no slow decline in
between. That matches "fine, then laggy until restart".

### Proof: the front end is not leaking
`npm run perf:video-stress` runs the real call video (`hero.mp4`, 200 MB) in
WebKit through the real media server code. Each cycle plays, pauses, seeks to a
random point and plays again. Every 10 cycles it samples the perf tracker:

| run | cycles | players | seek avg | seek timeouts | fps | listeners | timers | `<video>` |
|---|---|---|---|---|---|---|---|---|
| 150 ms pauses | 300 | 1 | 44–84 ms | 0 | 59–60 | 23 → 23 | 10 → 10 | 1 → 1 |
| + 4 clip players | 300 | 5 | 30–90 ms | 0 | 58–60 | 23 → 23 | 10 → 10 | 5 → 5 |
| + 8 clip players | 30 | 9 | 56–68 ms | 0 | 60 | 23 → 23 | 10 → 10 | 9 → 9 |
| 4 s pauses | 40 | 5 | 54–72 ms | 0 | 60 | 15 → 15 | 2 → 2 | 5 → 5 |

(Listener and timer counts include the script's own pending seek watchdogs.)
Over hundreds of cycles nothing grows: listeners, timers, video elements and
frame rate stay flat, and seek time does not creep up. The code agrees. On the
analysis page nothing subscribes to `timeupdate` (Hero/MediaPlayer render no
time-driven UI), and no object URLs are created. A JS-side leak would also be
fixed by reloading the page, not only by a full restart. Heap shows as `null`
because WebKit does not expose `performance.memory`, so memory was not measured
in this engine.

### What the stress run did *not* show
Headless Playwright WebKit releases its media connections after a seek, so the
end-to-end stall did not happen there: busy workers stayed at 0/4 between
cycles (JSON files in this folder). The pool did briefly fill at page load:
**3/4 workers busy** with 5 players (`stress-40cycles-4wins-4000msPause.json`,
cycle 0) and 2/4 with 9. So a page with several players already uses most of
the 4 workers. The app's real WKWebView is a different build of the same media
stack (AVFoundation in a separate media process) and can keep paused streams
open where the headless build does not. To confirm this from the user's own
machine, the media server now logs
`media server: all 4 workers busy (request #n, <path>)` to `app.log` whenever
the pool fills. The next time the lag happens, that line confirms the cause.

### What the fix needs (next item)
Stop paused streams from pinning the server. Options include: a write timeout
on the connection, serving bounded chunks instead of `bytes=N-` to EOF, or one
thread per connection instead of a fixed pool of 4. Then un-ignore
`stalled_streams_do_not_block_new_requests` as the regression test, and re-run
`npm run perf:video-stress` to show nothing regressed.
