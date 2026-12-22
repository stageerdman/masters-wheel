# Fix: lag after pausing and replaying a video — update v2

## Goal
Fix the cause found in v1 (the media server's 4 worker threads get pinned by
paused video streams, so every later seek/play waits until the app restarts).
Keep the perf tracker as an opt-in diagnostic switch. Prove with numbers that
memory, listeners, timers and frame time stay flat over a long pause/replay
session, and add regression tests that fail if they grow.

## Roadmap
1. **Fix the server** (`src-tauri/src/media_server.rs`): drop the fixed pool of
   4 workers. One accept loop hands each request to its own short-lived
   thread, so a paused stream only pins its own thread and never blocks the
   next request. A guard (`ActiveRequest`) counts open requests and logs a
   warning to `app.log` when 16 are open at once (a sign a player is leaking
   connections), so the cause stays visible in the field.
2. **Regression tests (Rust)**:
   - `paused_streams_do_not_block_new_requests` — opens 12 paused streams
     (3× the old pool) and requires a fresh request to answer each time.
   - `dropped_streams_release_their_requests` — when the player closes the
     streams, the open-request count returns to 0 (no thread/socket leak).
3. **Regression gate (stress run)**: `scripts/perf/growth.mjs` compares every
   sample of `npm run perf:video-stress` with the first steady sample and fails
   (exit 1, `GREW …` lines) if listeners, timers, `<video>` elements, open
   server requests, server memory or browser memory grow, or frame rate drops.
   Memory is now measured per process tree (`scripts/perf/processMemory.mjs`),
   since WebKit does not expose a JS heap. Unit-tested in `growth.test.mjs`.
4. **Perf tracker stays opt-in**: `src/lib/perf/` only runs when
   `localStorage["mw.perf"] = "1"`; users never pay for it.
5. Re-run the stress script, rebuild the app, push.

## Status
- [x] Phase 1 — server fix.
- [x] Phase 2 — Rust regression tests (pass).
- [x] Phase 3 — stress-run growth gate (unit-tested).
- [x] Phase 4 — tracker remains off by default.
- [x] Phase 5 — stress numbers (below), app rebuilt, pushed.

## Before / after

### The server (deterministic, `npm run test:rust -- media_server`)
| paused streams open | before (4-worker pool) | after (thread per request) |
|---|---|---|
| 1–3 | fresh request 0 ms | 0 ms |
| 4 | **hung (> 2 s timeout) — the lag** | 0 ms |
| 5–12 | (never reached) | 0 ms each |
| streams closed | workers stay pinned until restart | open requests back to 0 |

### Long pause/replay session (`npm run perf:video-stress`, real call video in WebKit through the real server code)
Values are first steady sample → last sample.

| run | cycles | seek avg | timeouts | fps | listeners | timers | `<video>` | open requests | server MB | browser MB |
|---|---|---|---|---|---|---|---|---|---|---|
| 4 clip players, 150 ms pauses | 300 | 36–91 ms | 0 | 59–60 | 23 → 23 | 10 → 10 | 5 → 5 | 0 → 0 | 77 → 53 | 137 → 110 |
| 4 clip players, 4 s pauses | 60 | 57–81 ms | 0 | 60 | 15 → 15 | 2 → 2 | 5 → 5 | 0 → 0 | 63 → 53 | 118 → 115 |

Both runs end with `flat: nothing grew over the run`. A fresh request to the
server answers in 1–6 ms throughout. Memory goes down, not up, as caches
settle. (Listener and timer counts include the script's own seek watchdogs; the
4 open requests at cycle 0 are the five players loading, and they are released
right after.)

Raw samples: `stress-300cycles-4wins-150msPause.json`,
`stress-60cycles-4wins-4000msPause.json` in this folder.

## Still works
Normal playback, transcript sync, scorecard and Victory Wall are front-end code
this fix does not touch; their tests pass (`npm run test:all`).

## Risk
A misbehaving player could open many connections; each now costs one idle
thread instead of freezing the app. The 16-open warning in `app.log` flags it.
