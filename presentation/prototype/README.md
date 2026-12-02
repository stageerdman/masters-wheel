# Master's Wheel: clickable HTML prototype

**File:** `presentation/prototype/masters-wheel-prototype.html` (one file, ~2.8 MB).
Double-click it, or send it to someone. No server, no internet, no install.
It also opens on a phone. The app has no phone layout, so a phone shows the
desktop layout scaled to fit (viewport width 1280).

It is the **real app**: the same React elements, CSS modules, tokens, fonts and
images from `src/`, bundled into one file. Only the data is fake.

## What you can click through
- Main Menu → Performance Review: the list of calls, the call detail, and its
  side panels: Scorecard (click a category for its finding), Victory Wall,
  Transcript and the others.
- Training Room → Second chance drill: type a line, the client answers.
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

Clicks and messages are saved in the browser's local storage for that file.
To start fresh, clear site data or open it in a private window.

## Regenerate after the app's design changes
Run `npm run prototype`. The build reads `src/` directly, so it picks up every
design change. It fails loudly if the one line it patches
(`window.location.assign(href)` in `AppHeader.script.ts`) changes shape. Then
update the patch in `build.mjs`.

## What is stubbed
- `next/navigation`, `next/link`, `next/image` → small stand-ins in `runtime/`.
- Native (Tauri) calls → the capture rig's mock
  (`presentation/loop-video/rig/tauri-mock.js`), an in-memory file system
  seeded from the dummy data.
- AI → canned replies (`runtime/ai.ts`, texts in `dummy-data.js`).
- Not available: video upload/playback, real AI analysis, transcription.

## Test
```
node --test presentation/prototype/prototype.test.mjs
```
Part of `npm test`. It checks that the file is fully inline and holds no real
user data, then opens it from disk in Chromium at laptop and phone size and
clicks through every main screen. Screenshots go to `.shots/` (not committed).
`probe.mjs` is a helper: `node presentation/prototype/probe.mjs /route [w] [h]`.
