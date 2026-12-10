# Master's Wheel: clickable HTML prototype

**File:** `presentation/prototype/masters-wheel-prototype.html` (one file, ~5 MB),
right here next to its source. The build also writes an identical copy to
`presentation/site/try/` (the presentation page's button used to open it;
since 2026-12-10 it says **Experience it** and opens the portfolio page). Both are committed; a test fails if they drift apart.
Double-click it, or send it to someone. No server, no internet, no install.
It also opens on a phone. The app has no phone layout, so a phone shows the
desktop layout scaled to fit (viewport width 1280).

It is the **real app**: the same React elements, CSS modules, tokens, fonts and
images from `src/`, bundled into one file. Only the data is fake.

## What you can click through
- Main Menu → Performance Review: six calls. Each plays a fake call video
  (two speaker tiles, captions from the transcript, real length) and its full
  transcript follows the video. Click a line, a timestamp or a win to jump.
- **Marta Kovac — Discovery call** is "live": press **Generate Scorecard** and
  watch it read the call and score each category (~9 s), then press
  **Find my wins** on the Victory Wall (~3 s). The other calls come scored;
  any of them can be regenerated from the header's SC button.
- Open a weak (Poor/Good) scorecard row → **Take it to training**: the call's
  own drill opens in the Training Room with the reply box ready. Answer the
  client twice to book the next step; back on the call the row says
  "Practised · …".
- Chat → Coach: open the history, or ask a new question and get a reply.

## Change the data
All dummy data lives in **`dummy-data.js`**: clients, calls, scorecards,
transcripts, Victory Wall wins, the drill, the Coach and its replies. All of it
is invented. Edit it, then rebuild:

```
npm run prototype        # same as: node presentation/prototype/build.mjs
```

Quick one-off change without rebuilding: open the html in a text editor. The
same data sits in the `PROTOTYPE_DATA` block at the very top. Edit it and
reload. (A rebuild overwrites it from `dummy-data.js`.)

Clicks, messages, generated scorecards and wins are saved in the browser's
local storage for that file (a rebuilt file with new data starts clean).
To start fresh, clear site data or open it in a private window.

The call videos are made from `dummy-data.js` too (`videos/<call id>.mp4`).
After changing a transcript or a call's length, remake them, then rebuild:

```
npm run prototype:videos   # Playwright renders the frames, ffmpeg-static encodes
npm run prototype
```

## Regenerate after the app's design changes
Run `npm run prototype`. The build reads `src/` directly, so it picks up every
design change. It fails loudly if one of the two lines it patches
(`window.location.assign(href)` in `AppHeader.script.ts`, the `return` in
`heroStreamUrl` in `src/lib/records/index.ts`) changes shape. Then update the
patch in `build.mjs`.

## What is stubbed
- `next/navigation`, `next/link`, `next/image` → small stand-ins in `runtime/`.
- Native (Tauri) calls → the capture rig's mock
  (`presentation/loop-video/rig/tauri-mock.js`), an in-memory file system
  seeded from the dummy data.
- AI → scripted replies (`runtime/ai.ts`, texts in `dummy-data.js`): the real
  parsers read them, so scorecards, wins, questions and client cards go
  through the app's own code. Nothing ever errors.
- Simulated, not real: the scorecard run's steps (`runtime/realism/`), video
  playback (inlined MP4s via a patched `heroStreamUrl`), the roleplay client.
- Not available: video upload, transcription, cloud storage.

Realism wrappers (`runtime/realism/`, swapped in by `build.mjs`): `Scorecard`
(the run view), `ScorecardRow` (Take it to training), `SpeakerTranscript`
(follows the video). Each renders the real element. Spec:
`docs/prototype-realism/SPEC.md`.

## Test
```
node --test presentation/prototype/prototype.test.mjs
```
Part of `npm test`. It checks that the file is fully inline and holds no real
user data, then opens it from disk in Chromium at laptop and phone size and
clicks through every main screen. Screenshots go to `.shots/` (not committed).
`probe.mjs` is a helper: `node presentation/prototype/probe.mjs /route [w] [h]`.

## Design check (prototype vs real app)
```
npx next dev -p 3599                      # in another shell
node presentation/prototype/compare.mjs   # optional: a screen name filter
```
Runs the real app and the prototype on the same dummy data, clicks and
viewport, then prints the % of pixels that differ per screen (laptop and phone).
Screenshots and red diff images go to `.compare/` (not committed). Results and
fixes are in [DESIGN-CHECK.md](DESIGN-CHECK.md). Fonts in `fonts/` are the exact
files next/font serves the app; refresh them from `.next/static/media` if
Geist is updated.
