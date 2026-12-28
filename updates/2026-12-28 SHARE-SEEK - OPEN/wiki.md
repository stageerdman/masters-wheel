# SHARE-SEEK — wiki

## The cause (proved 2026-12-28)
- **Not** missing Range support: OneDrive's download URL answers Range with
  206, `Accept-Ranges: bytes`, and a 64 KB read anywhere in a 1.7 GB file
  takes about 370 ms (`spike/time-seek.mjs`). Nothing downloaded the file whole.
- **The hang: the browser kept an expiring URL.** The share page sent the
  player to `/page/:id/video`, which 302'd to a pre-signed OneDrive URL.
  Browsers keep reading from the redirect target for every later Range
  request and never go back to the Worker. That URL lives about an hour
  (`tempauth` exp: 59 min when fresh), and the Worker cached it for 30 min,
  so a viewer could get one with only ~29 min left. Shared calls run 2.4 h.
  Once it expires OneDrive answers **401 text/html**
  (`spike/expired-url.mjs`). WebKit then retried the dead URL
  **51,824 times in 60 s**: jumps into unbuffered parts hung for good, with
  `readyState=4` and no `error` event, so the page's "video isn't available"
  state never showed. Jumps into buffered parts still played, which matches
  the report ("the bar shows it loaded, yet it keeps loading").
  Reproduced with `EXPIRE=1 node spike/browser-seek.mjs <id> webkit`.
- **Slow first load, a separate cost:** the recordings are QuickTime files
  with the `moov` index **at the end** (13.9 MB on the 1.7 GB call). Before
  the first jump is possible the player has to read that, in ~3 MB steps:
  5 s (Chromium) to 9–11 s (WebKit) on this connection. Fixed in round 2
  (below).

## Decision
- **The Worker streams `/page/:id/video` itself** (`web/share/src/stream.js`):
  it forwards `Range`/`If-Range` to OneDrive and pipes the body back
  unbuffered with only the player's headers (type, length, range,
  accept-ranges, etag, last-modified). On 401/403 it drops its cached URL,
  resolves a fresh one and retries once. The browser never sees a OneDrive
  URL, so nothing can expire under it. CSP `media-src` is now `'self'`.
- Download stays a 302: one read from the start, well inside the hour.
- Cost: video bytes now pass through Cloudflare (Workers don't bill egress;
  a client disconnect cancels the upstream fetch). Each read pays one extra
  hop: median 477 ms for a random 64 KB read through the Worker vs ~370 ms
  direct; only a cold connection costs ~2 s.

## Decision, round 2: the Worker serves every video index first
- **Faststart happens in the Worker, not before upload**
  (`web/share/src/faststart.js`, `mp4.js`). On the first read of a share it
  reads the file's head and its tail `moov`, rewrites the chunk offsets
  (`stco`/`co64`) for a `ftyp wide moov mdat` layout, and keeps that index in
  Cloudflare's cache. Every Range read is then mapped onto the original
  OneDrive bytes. The player sees an ordinary faststart file.
- Why not remux before upload: the OneDrive copy is the **storage backup of
  the user's own file**. The ledger checks receipts by size (`ledger.rs`
  resets them on a size change), so a remuxed upload would either change
  the user's file or break that check, and it wouldn't help shares that
  already exist. The Worker view covers new and existing shares alike, with
  no re-upload.
- Proven byte-exact: `spike/verify-rewrite.mjs` decodes the original and
  the rewritten view with ffmpeg, and the framemd5 matches whole and at
  31 %/55 % seeks. `spike/moov-layout.mjs` shows the live layout
  `ftyp wide moov mdat`. Regression tests: `web/share/src/mp4.test.mjs`
  and `worker.test.mjs` (25 pass). If the build fails, the Worker refuses
  to mix layouts (a bug found here, now covered by a test).
- **What's left of the wait, and why:** the index has to arrive whole
  (13.9 MB, about 1.6–2.3 s on this connection), then the player makes 2–3
  dependent media reads, each a ~0.4–0.5 s OneDrive round trip (Worker hop
  ≈ +70–100 ms: `spike/media-latency.mjs`). The first read after a deploy
  or in a cold Cloudflare location builds the index once (~4 s extra).
- During that wait the page shows **"Jumping to h:mm:ss…"** under the
  video (`SharedReview.tsx`) until playback starts, pauses or fails. Without
  it WebKit's native controls show the scrubber at 0 and `--:--`, so the
  click looked broken.

## Next (not done)
- To get the first jump down to 1–2 s: keep the video's bytes (or at least
  the index plus the first seconds around each transcript line) in
  Cloudflare R2, so reads skip the OneDrive round trip.
