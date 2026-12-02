# HTML prototype: presentation step 3

Feature **f-presentation-html-prototype-4** ("Presentation: HTML prototype").
Built by Shutter.

## Goal
One self-contained `.html` file a viewer opens straight from disk (laptop
or phone, no server) and clicks through to feel the app. It must be the
**identical design**: the real app's own React elements, CSS modules and
tokens, not a lookalike. It runs on believable dummy data kept in one
clearly marked block at the top of the file.

Main flows that must work: list of calls → call detail with its
categories (Scorecard etc.) → Second chance (roleplay drill) → Victory
Wall → coach chat.

## Approach
- Bundle the **real** elements (`src/elements/**`, `src/lib/**`) with
  esbuild into one JS + one CSS, with a tiny in-file router standing in
  for Next's App Router (only `usePathname`, `useRouter`, `Link`, `Image`
  and `goHome` are shimmed). Fonts and the three `public/` images are
  inlined as data URIs.
- Native calls go through the existing Tauri mock
  (`presentation/loop-video/rig/tauri-mock.js`): an in-memory file system
  seeded from the dummy-data block, in the app's real storage format. AI
  calls (coach reply, roleplay persona) answer with canned dummy lines.
- Built by a generator script, so a design change in the app is one
  command away from a fresh prototype.

## Phases

### Phase 1: Bundle the real app into one file
- Generator `presentation/prototype/build.mjs` → `presentation/prototype/masters-wheel-prototype.html`.
- Tests: the file has no external `src`/`href` (fully inline) and opens
  from `file://` in Chromium with no page errors; Main Menu renders.

### Phase 2: Dummy data block
- One marked `DUMMY DATA` block at the top: clients, calls, scorecards,
  transcripts, Victory Wall wins, a roleplay drill, the Coach agent and
  a chat. All invented.
- Tests: the block parses; the Performance Review list shows every
  dummy call; no real user data paths or names appear.

### Phase 3: Clickable main flows
- Calls list → call detail (Scorecard, Victory Wall categories), Training
  Room → Second chance drill (send a line, persona answers), Chat → Coach
  (send a question, canned reply), back to Main Menu.
- Tests: a Playwright test opens the file from disk at laptop (1440×900)
  and phone (390×844) size and checks each key screen renders.

### Phase 4: README, test in `npm test`, ship
- `presentation/prototype/README.md` (where it lives, how to change the
  data, how to regenerate).
- Tests: the full suite (`npm run test:all`) passes; commit and push.

## Live status
- 2026-12-02: roadmap written.
- 2026-12-02: Phases 1–3 done. Generator bundles the real `src/` into
  `masters-wheel-prototype.html` (~2.8 MB, fully inline). Dummy data lives
  in `presentation/prototype/dummy-data.js` and is copied into the marked
  `PROTOTYPE_DATA` block at the top of the html. Click-through test
  (`presentation/prototype/prototype.test.mjs`, 6 tests) covers main menu,
  call list, Scorecard, Victory Wall, transcript, Second chance drill, coach
  history + new reply, and phone size. All screenshots checked by eye.
- 2026-12-02: Phase 4 done. README added, prototype test is part of
  `npm test`, `npm run prototype` rebuilds the file. Known limits: video
  upload and real AI are stubbed (canned replies); phones show the desktop
  layout scaled down (the app has no phone layout).
