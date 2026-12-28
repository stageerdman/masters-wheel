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

### Next
- Faststart uploads (see `wiki.md`): cuts the 5–11 s first load.
- If idle-then-jump still feels slow: keep the Badger token and resolved
  URL in Cloudflare's cache so a fresh Worker instance doesn't pay ~1.5 s
  to resolve again.
