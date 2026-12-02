# Loop video — v1

> **Superseded by `update v2.md`.** The user rejected v1's video; the storyboard is now v2 (night mode, calm camera, training story).

Feature **f-presentation-loop-video-5** ("Presentation: Loop video").
Lead: Steve (concept, story, bar). Capture and build: Shutter.

## Goal

A seamless, looping 30-second product demo of Master's Wheel, saved as a
`.mov`. It must make a salesperson think "I want to see my own calls like
that" within the first loop. No voice-over, works muted, runs on a booth
screen, a landing page or a social feed.

**The one line:** *Every call makes you better.*

**Three things the viewer remembers**
1. Drop in a call → it is read for you (transcript, scorecard).
2. Your best moments, found and replayable (Victory Wall).
3. It tells you what to practise next, and the numbers move (Coach → Training → Analytics).

The full shot list is `docs/loop-video/STORYBOARD.md`. Where this file and
the storyboard differ, the storyboard wins.

## Phases

### Phase 1 — Concept, storyboard, roadmap (Steve)
- Explore the app, FEATURES.md, the update wikis and the specs.
- Write this roadmap and the storyboard: shots, timing, cuts, on-screen
  content, motion, transitions, fake data, delivery spec.

Status: **done** (2026-12-02).

### Phase 2 — Fake data and capture rig (Shutter)
- Build a capture setup that renders the real UI (the Next.js frontend
  with `npm run dev`, Tauri calls stubbed or fed fixture data), so every
  frame shows real app screens, not mock-ups.
- Seed the fixture data in storyboard §5: Peter Ondrus (hero call),
  Zdenek Neumann (next call), the rest of the list, scorecard, wins, chat,
  analytics numbers.
- Fixed viewport 1920×1080 at device scale 2 (captured 3840×2160 and
  downscaled, so text is razor sharp). Light theme for app screens.
- Done when: every screen in the storyboard can be shown in its exact
  state with one command, deterministically.

### Phase 3 — Shot capture (Shutter)
- Record each shot as its own clip (scripted cursor, scripted states),
  60 fps, at least 1 s head and tail handles.
- Done when: all 9 shots exist as clean clips, no dev badges, no
  construction outlines, no real personal data except the two names
  cleared for use.

### Phase 4 — Edit, motion, finish (Shutter)
- Cut to storyboard timing, add the camera moves (scale/pan on the
  captured frames), the transitions and the end card.
- Loop seam: the last frame is the first frame (storyboard §4).
- Export **ProRes 422 HQ `.mov`**, 1920×1080, 30 fps, no audio track
  (or silent), exactly 30.0 s. Also a 3840×2160 master if the capture
  allows it.
- Done when: the file plays in QuickTime, loops without a visible jump,
  and passes the checklist in storyboard §7.

### Phase 5 — Review and handoff (Steve)
- Watch it at full screen, muted, at least five loops. Check every frame
  for typos, clipped text, jitter, wrong colors.
- Send back with specific notes until it's right; then hand the path
  to the user.

## Live status
- 2026-12-02 — Phase 1 done. Storyboard ready for Shutter.
- 2026-12-02 — Phases 2–4 done (Shutter). **The video:
  `presentation/loop-video/masters-wheel-loop.mov`**: 1920×1080, 30 fps,
  900 frames, exactly 30.0 s, no audio, H.264 High in a QuickTime .mov
  (17 MB). Frame 899 is byte-identical to frame 0 (bare wallpaper), so the
  loop has no seam. A ProRes 422 HQ master (455 MB) is made by the same
  script at `presentation/loop-video/build/masters-wheel-loop-prores.mov`.
  It is not in git because GitHub refuses files over 100 MB.
  - How it's made: `rig/cap-pr.mjs` and `rig/cap-menu.mjs` drive the real
    Next.js UI (Tauri mocked, fixture data) and take 2× stills of each
    storyboard state. `rig/compose.mjs` + `rig/compose.html` lay them out
    in Chromium with camera moves, a scripted cursor and clicks, the file
    drag, the supers and the end card. It renders 900 frames and encodes
    them with ffmpeg. See `rig/compose.mjs` for the commands.
  - Differences from the storyboard: app screens are stills with crossfades
    and camera moves, so the progress bar, spinner, counter and clock don't
    animate. Analytics shows "All time" (72% / 62% close rates). The chat
    window is placed with the app's own preset override. The tag chip stays
    dashed. The drop goes onto the "Upload video" zone, then the cursor
    clicks "Generate a transcript". The committed file is H.264, not
    ProRes (size limit, see above).
  - Next: Phase 5, Steve's review.
