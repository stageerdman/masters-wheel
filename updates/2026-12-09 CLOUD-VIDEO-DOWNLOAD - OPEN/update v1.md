# Cloud video download before transcribing — update v1

## Goal
Since Smart / Always in cloud remove a record's local video, "Create
transcript" fails with `hero.mov: No such file or directory`. When the
local video is missing but OneDrive has it, bring it home first — with a
real "Downloading" progress bar where the transcript action lives — then
carry on into transcription by itself.

## Who reads the local video file
- Generate Transcript: `probe_audio_tracks` (modal opens) and
  `generate_transcript` (the job) — both take the hero's absolute path.
  This is the only record action that reads the file itself.
- Playback, Victory Wall clips: go through the media server, which already
  streams cloud-only videos. No change.
- Scorecard, wins, question analysis, client card: read `transcript.md`,
  never the video. No change.
- Training media: not under OneDrive storage (scan.rs only tracks record
  heroes). No change.

## Design
- Rust `storage/fetch.rs` + command `storage_ensure_local(path)`:
  file there → done. Else find the ledger video for the path; not known or
  no cloud copy → plain "missing" error. Otherwise pin it (counts as opened:
  Smart keeps it 14 days, Always in cloud lets it go again after unpin),
  claim the key so the background worker can't download the same `.part`,
  download through the existing `work::perform(Step::Download)`, emit
  `storage://download-progress` from the `.part` size, then
  `engine.finish` (bring_home) and release.
- Errors in plain words: offline, signed out / access removed (reconnect in
  Settings → Storage), no longer in OneDrive. The UI offers Try again.
- Frontend: the Generate Transcript flow calls ensure-local first and shows
  "Downloading from OneDrive… NN%" in the transcript panel's progress spot.

## Phases
1. [x] Engine: claim/release so plan() skips a key being fetched; tests.
       (take_job = plan + claim under one lock; finish() releases.)
2. [x] fetch.rs: ensure_local with progress callback + error sentences;
       tests on the fake cloud (missing local file → downloaded; offline;
       signed out; not found; already local).
3. [x] Command + TS wrapper + UI: Downloading stage with percent, retry.
       (`ensureLocalVideo` in `src/lib/onedrive/storage.ts`; the Performance
       Review brings the video home before the track picker opens; Try again
       restarts from the download.)
4. [x] Rebuild the app; push.

## Status
- Phases 0–4: done. `npm run test:all` green; `npm run app:build` green.
- Michal Indi call: the OneDrive ledger holds its `hero.mov` (578 MB, in the
  cloud), so Create transcript now downloads it first. The click-through
  check in the running app (signed in to OneDrive) is left for user-test.
- Known limit: no Stop while downloading (the Rust download can't be
  cancelled yet). A later step if it's needed.

## Phase 5 — "still No such file or directory" (follow-up)
- Root cause: the app in /Applications was still build f93da53. Phase 4 only
  ran `app:build`, never `app:start`/`app:install`, so the fix never reached
  the app the user opens. app.log showed `build: commit f93da53` on every
  launch and no `fetch:` line for Michal Indi, ever.
- Second gap closed: `use_local` now returns a `LocalUse` guard that keeps
  the video pinned while ffprobe/ffmpeg read it. Before, in Always in cloud
  mode a video that wasn't the selected record (or after switching records
  mid-transcription) could be offloaded again right after download.
  Test: `fetch::tests::always_in_cloud_keeps_the_video_home_while_it_is_read`.
- Lesson: after a fix, run `npm run app:start` and check that app.log's
  latest `build: commit <sha>` matches `git rev-parse --short HEAD`.
