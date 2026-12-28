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
  5 s (Chromium) to 9–11 s (WebKit) on this connection. Not fixed here; see
  "Next".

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

## Next (not done)
- Faststart the upload (`ffmpeg -c copy -movflags +faststart`, moov first)
  in the storage engine before it goes to OneDrive. That would cut the
  5–11 s first load to about one round trip. Existing shares keep their
  current files until they are re-uploaded.
