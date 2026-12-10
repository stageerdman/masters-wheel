# STANDALONE-SITE — wiki

- **`index.html` is the source; `standalone.html` is built from it.** Edit
  the source, then run `npm run site:standalone`. A test fails if they drift.
- **Film as a Blob URL, not a `data:` src.** The loop is base64 in a
  `<script type="application/octet-stream">` and turned into a Blob URL at
  load; very large `data:` video URLs are unreliable in Safari. It is remuxed
  losslessly from `.mov` to `.mp4` (ffmpeg-static, stream copy, bitexact
  flags) so the output is byte-for-byte repeatable.
- **Testing lazy images in WebKit:** `img.decode()` on an offscreen
  `loading="lazy"` image never settles in WebKit. Scroll the page first, then
  wait for `img.complete`.
