# Loop video rig (v2, night)

Builds `presentation/loop-video/masters-wheel-loop.mov` from the real app,
following `docs/loop-video/STORYBOARD.md`.

1. `npm ci`, then start the app on the rig port: `npx next dev -p 3599`.
2. `node presentation/loop-video/rig/make-call-video.mjs` (once): the PO / You call clip.
3. Stills (dark, 1280x720 @3x, into `build/shots`, element boxes into `build/boxes.json`):
   - `node presentation/loop-video/rig/cap-pr.mjs` (shots 2–5, Performance Review)
   - `node presentation/loop-video/rig/cap-train.mjs` (shots 6, 8, 9, 10, Training Room)
4. `node presentation/loop-video/rig/compose.mjs` renders 900 frames and encodes the
   H.264 `.mov` (committed) and the ProRes master (`build/`, gitignored).
   `compose.mjs 3.2 15.5` renders single preview frames into `build/preview`.
5. `node presentation/loop-video/rig/review.mjs` makes contact sheets (every 1/6 s) in `build/review`.

The app runs in Chromium with `tauri-mock.js` (native calls answered from the
`fixtures.mjs` file system). SIM pieces (marked in the storyboard) are built
inside the real pages from the app's own classes and tokens: the "What to
train" block, the re-labelled DisciplinePicker cards, the "Next step booked"
note and the Progress view.
