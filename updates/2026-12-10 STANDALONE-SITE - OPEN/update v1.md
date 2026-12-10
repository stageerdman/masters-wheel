# STANDALONE-SITE — update v1

## Goal
The presentation site (`presentation/site/`) as one file, `standalone.html`,
that can be copied anywhere on its own and still works fully offline: font,
logo, feature visuals and the loop film all inside it. The closing button
reads **Experience it** and opens the portfolio page
https://hr.erdman.xyz/portfolio/p/master-s-wheel/ — in the source
`index.html` too, so both stay in sync.

## Roadmap
1. **Button** — change the CTA in `index.html` to "Experience it" →
   portfolio URL (new tab). Update `try.test.mjs` to lock that in.
2. **Bundler** — `presentation/site/bundle.mjs` (`npm run site:standalone`)
   reads `index.html` and writes `standalone.html`: font, logo and PNGs as
   data URIs; the film remuxed (lossless, `-c copy`) from `.mov` to `.mp4`
   with ffmpeg-static and embedded as base64, turned into a Blob URL at
   load (plays in Chrome, Safari, Firefox; large `data:` video URLs are
   flaky in Safari).
3. **Test** — `standalone.test.mjs`: the committed `standalone.html` is
   up to date with the source, has no relative asset references left, and,
   copied alone into an empty temp folder and opened from `file://`, loads
   with no failed requests or console errors, the film plays, all four
   visuals decode, and the button reads "Experience it" with the portfolio
   URL.
4. **Visual check** — screenshot original (served) vs standalone (file://)
   side by side and compare.

## Status
- [x] 1 Button — `index.html` CTA now "Experience it" → portfolio URL.
- [x] 2 Bundler — `npm run site:standalone` writes `standalone.html` (4.4 MB).
- [x] 3 Test — `standalone.test.mjs` passes in Chromium and WebKit, offline,
  from an empty temp folder; `try.test.mjs` locks the new button.
- [x] 4 Visual check — full-page shots, served original vs copied-out
  standalone, film paused at 3 s: 0 differing pixels at 1440×900 @2x and
  390×844 @3x.

## Open for review (Steve)
The copy around the button still says "The real app, on made-up calls…" and
"Opens in your browser. Nothing to install." — written for the old prototype
link. Whether it still fits the portfolio page is a copy call, left as is.
