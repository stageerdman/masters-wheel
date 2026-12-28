# SHARE-SEEK — update v1

## Goal
On a shared review (`mw.erdman.xyz/page/<id>`), clicking a transcript line
jumps to that moment and plays within about 1–2 s, and never hangs. Seeks
fetch only the bytes they need.

## Roadmap
1. **Reproduce and time** — live Range probes, real WebKit and Chromium
   jumps to 10/50/90 %, plus the expired-URL case. ✅
2. **Fix the cause in the Worker** — stream the video with Range
   passthrough; replace an expired OneDrive URL server-side. ✅
3. **Regression tests** — `web/share/src/worker.test.mjs`: 206 + exact
   bytes for start/middle/open-ended ranges, 416, HEAD, URL expiry
   recovery, one retry only, upstream failure gives 502. ✅
4. **Deploy and verify live** — `npm run share:deploy`; both existing share
   links checked; before/after timings; a jump after the page sat open
   for 65 min. ✅ (see Status)
5. **Round 2: index first for every share** — the Worker serves each video
   in faststart layout (moov first) built from the OneDrive file, so new
   and existing shares get it with no re-upload. ✅
6. **Round 2: say what's happening** — "Jumping to h:mm:ss…" under the
   video until it plays. ✅
7. **Round 2: re-time open-and-click-at-once**, both engines, both links. ✅
   (see Round 2)

## Status — 2026-12-28
Cause and decision: `wiki.md`. Deployed as Worker version
`ac07dd2a-c57a-4622-b262-4a32646a145f`.

### Before / after (1.7 GB, 2 h 24 min call; this Mac's connection)
"seeked" = when the new picture is ready; "playing" = when playback has
moved 0.5 s past the target.

| Jump | WebKit before | WebKit after | Chromium before | Chromium after |
|---|---|---|---|---|
| 10 % (unbuffered) | seeked 0.46 s / playing 1.9 s | 0.44 s / 1.9 s | 0.60 s / 1.2 s | 1.68 s / 2.3 s |
| 50 % (unbuffered) | 1.16 s / 3.0 s | 0.92 s / 1.8 s | 1.30 s / 1.9 s | 1.44 s / 2.0 s |
| 90 % (unbuffered) | 1.26 s / 3.8 s | 1.30 s / 2.1 s | 1.04 s / 1.6 s | 1.03 s / 1.6 s |
| 50 % again (buffered; WebKit "after" had dropped it and re-read it) | 0.33 s / 1.1 s | 1.68 s / 2.5 s | 0.02 s / 0.6 s | 0.02 s / 0.6 s |
| **after the OneDrive URL expires** | **hung (3 of 4 jumps, 20 s timeout each)** | see below | (same URL model) | — |

Raw Range reads, live: before, 302 in ~140 ms then ~370 ms to OneDrive;
after, every `Range` on `/page/:id/video` → **206** with the exact
`Content-Range`/`Content-Length`/bytes, median **477 ms** over 25 random
64 KB reads (first, cold one 1.85 s).

Existing links: both live shares (`Tr7V…`, `UU4g…`) serve the page (200),
the snapshot (200), the video (206), and Download (302 → 206, named file).
An unknown id's video is still 404.

### Long-open page
`WAIT_MIN=65 node spike/browser-seek.mjs UU4g… webkit` (2.1 GB HEVC call,
page left open 65 min, longer than any OneDrive URL lives): **all 4 jumps
played, none hung** (before: 3 of 4 hung in the simulated expiry).
seeked at 3.68 s (10 %), 0.84 s (50 %), 3.86 s (90 %), 0.26 s (50 % again).
The slow two are explained in the log: the first read after the idle hour
took 1.9 s (the Worker fetched a fresh OneDrive URL), and WebKit reads
around an HEVC keyframe in up to 7 back-to-back 64 KB requests, each a
~0.4 s round trip to OneDrive (the same cost the old direct path had).

## Round 2 — 2026-12-28/29: open the page, click a line at once
Review finding: the common path (open a link, click a middle transcript
line straight away) took 7–15 s, because the 13.9 MB `moov` index sat at
the end of the file. Fix and reasoning: `wiki.md` ("Decision, round 2").
Live as Worker version `2617eca3-749a-4da5-b072-1acfee302242`.

`PLAYWRIGHT_BROWSERS_PATH=0 node spike/click-at-once.mjs <id> <engine>`:
page open → click the middle line at once → playback moving. This Mac,
Starlink to Cloudflare's Hong Kong location.

| Link | Engine | Before | After 12-28 (warm) | After 12-29 (live deploy) |
|---|---|---|---|---|
| `Tr7V…` (1.7 GB, 2 h 24 min) | WebKit | 15.1, 11.6, 9.1 s | 3.8, 4.2 s | 5.5, 5.5 s |
| `Tr7V…` | Chromium | 7.2, 6.4 s | 3.0, 3.2 s | 5.4, 3.3 s |
| `UU4g…` (2.1 GB HEVC, 28 min) | WebKit | 13.3 s | 4.7 s (one 7.7) | 5.1 s |
| `UU4g…` | Chromium | 5.5 s | 2.7 s | 4.4, 4.3 s |

About 2–3× faster, and WebKit (Safari, the worst case) went from 9–15 s to
4–5.5 s. **That's still above the 1–2 s goal on this connection.** The
rest of the wait is the index arriving whole (~1.6–2.3 s here), then 2–3
dependent OneDrive reads at ~0.4–0.5 s each. OneDrive round trips were the
same on both days (median 399/467 ms on 12-28 vs 410/512 ms on 12-29,
direct/Worker), so the day-to-day spread is the index download over this
link. On a faster connection the index part shrinks, but the OneDrive
round trips stay.

What the viewer sees meanwhile: "Jumping to 1:36:49…" under the video from
the click until playback starts (read live by `click-at-once.mjs`, which
now prints the notice). Because the index now comes first, WebKit's
scrubber also jumps to the target time right away (screenshot
`updates/2026-12-29-jumping-notice.png`: 13:58 of 27:40, pause button showing). Before,
it showed 0 and `--:--` with no sign anything was happening.

Existing links: both still open, and their video, Download and transcript
jumps work on the new deploy (the runs above are those links). One run
right after the deploy timed out waiting for the page's video element
while the new version was spreading. It didn't happen again in 8 later runs.

### User report — 2026-12-29: 30 s, then 20–40 s per jump on UU4g
Re-measured the same pattern (`spike/seek-again.mjs`: a line near the start,
then jumps to 50 %, 80 %, 30 %) on this Mac, WebKit: 4.9, 3.9, 5.6, 1.7 s.
The server side behaves. The video is the weight: 2.11 GB for 27.7 min is
about 10 Mbit/s. Each jump must buffer a few seconds of it before playing,
so on a connection near or below ~10 Mbit/s a jump takes tens of seconds,
and playback keeps stalling. Range serving can't fix that. A lighter
streaming copy for the share (e.g. 1080p at ~2–3 Mbit/s) can.

### Next
- Lighter streaming copy for shared videos (the cause of the user's 30 s).
- To reach 1–2 s: keep the bytes in Cloudflare R2 (see `wiki.md` "Next").
- If idle-then-jump still feels slow: keep the Badger token and resolved
  URL in Cloudflare's cache so a fresh Worker instance doesn't pay ~1.5 s
  to resolve again.
