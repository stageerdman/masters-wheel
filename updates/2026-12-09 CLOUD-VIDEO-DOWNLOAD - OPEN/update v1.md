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
2. [ ] fetch.rs: ensure_local with progress callback + error sentences;
       tests on the fake cloud (missing local file → downloaded; offline;
       signed out; not found; already local).
3. [ ] Command + TS wrapper + UI: Downloading stage with percent, retry.
4. [ ] Rebuild the app; verify on the Michal Indi call; push.

## Status
- Phase 0 (research + this plan): done.
