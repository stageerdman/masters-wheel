# Loop video — wiki

Lasting decisions and lessons for the loop video. The shot list itself is in `docs/loop-video/STORYBOARD.md`.

## Decisions (2026-12-02, Steve)
- **Message:** "Every call makes you better." Three beats: drop in a call → see your wins → know what to practise. Everything else got cut (see storyboard §8).
- **Hero feature: Victory Wall.** It's the newest and most emotional thing the app does (your best moments, quoted word for word, with replayable clips), so it gets the longest shot (5.5 s) and the money frame.
- **Brand frame:** the loop opens and closes on the Main Menu cave wallpaper (a stone wheel on the floor), and the end card is the bronze medallion logo. The red gem lighting up is the end surprise and the only red in the film.
- **Seam:** first and last frame are the bare wallpaper at scale 1.00, so the loop is invisible.
- **Real screens, fake data:** capture the real Next.js UI with fixture data. Peter Ondrus and Zdenek Neumann are the only real names on screen; their calls have no video, so the hero video is an abstract two-tile "call" (initials and voice rings), never fake faces.
- **English on screen,** even if the real transcripts are in another language. The audience reads English.
- **Silent.** It has to work muted on a booth screen or a social feed.
- **Format:** ProRes 422 HQ `.mov`, 1920×1080, 30 fps, 30.0 s, captured at 2× for sharp push-ins.

## Build decisions (2026-12-02, Shutter)
- **Stills + compositor, not screen recordings.** Each storyboard state is a 2× still of the real UI. The motion (camera, cursor, crossfades) is rendered frame by frame in Chromium (`presentation/loop-video/rig/compose.html`), so a re-render always gives the same frames.
- **The committed .mov is H.264;** the ProRes HQ master stays in the gitignored `build/` (455 MB is over GitHub's 100 MB file limit). To rebuild both: `node presentation/loop-video/rig/compose.mjs`. Needs ffmpeg at `/opt/homebrew/bin/ffmpeg`.
- **Retiming:** all timings sit in the `S` and `SUPERS` tables at the top of the compose.html script. Preview single moments with `node presentation/loop-video/rig/compose.mjs 4.5 16 28.4` (writes to `build/preview`).

## Facts worth knowing about the app (for anyone telling its story)
- It's a local-first macOS app (Tauri + Next.js). The AI runs through the user's own `claude` CLI, and transcription uses ElevenLabs.
- Per call: transcript (speaker colors, click a line to seek the video), Scorecard (criteria from Settings, Skipped→Outstanding, clickable moments), Question Analysis, Client Card, Victory Wall.
- AI Assistant: user-built agents with their own knowledge (local RAG), which read your calls through MCP tools; tag chips show which call they've read.
- Training Room: disciplines (Voice Training, Chat Roleplay, Mindset Shifting, Learning, Frame Drills) behind a dark, gilded card picker.
- Main Menu Analytics: six real statistics (meetings, closed, closed amount, close rates, lost amount) with a date filter.
