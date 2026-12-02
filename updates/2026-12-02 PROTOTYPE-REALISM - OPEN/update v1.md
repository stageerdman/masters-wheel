# PROTOTYPE-REALISM — update v1

**Goal:** the single-file prototype gives a full, realistic taste of the app:
every call plays a fake video, has a full transcript that follows the video, a
scorecard, wins, questions and a client card; Marta's call shows the AI
generating its scorecard and wins live; a weak scorecard row leads to a drill in
one click ("Take it to training"). Nothing red, no dead ends.

**Build spec:** `docs/prototype-realism/SPEC.md` (Columbo/Jony, reviewed by
Eraser). `src/` is not changed: everything lives in `presentation/prototype/`.
Output: `presentation/prototype/masters-wheel-prototype.html` and the identical
copy in `presentation/site/try/`.

## Phases

1. **Data (SPEC §8–§9).** Rewrite `dummy-data.js`: six calls with ids,
   clients, companies, durations, full transcripts (~2.5 lines/min), five-row
   scorecards with one weak row + drill each, wins, questions, client cards.
   Brightline → Pinewick. Pure logic in `runtime/realism/steps.mjs`
   (`videoFrames`, `scorecardSteps`, `replyPauseMs`, `drillForRow`,
   `formatScorecardReply`, `formatWinsReply`, …).
   *Tests:* `realism.test.mjs` data checks (§10 tests 1–11).
2. **Fake videos (SPEC §3).** `make-videos.mjs` renders each call's frames with
   Playwright and encodes H.264 MP4s with `ffmpeg-static`
   (`npm run prototype:videos`); `build.mjs` inlines them and patches
   `heroStreamUrl` to blob URLs; `seed.ts` adds `hero.mp4`; the
   `SpeakerTranscript` wrapper follows the video.
   *Tests:* size budget and MP4 duration (§10 test 12); click-through: a
   `<video>` in Marta's call, no "Upload video" (test 13).
3. **Scorecard run and wins (SPEC §4–§5).** `store.ts`, `Scorecard` wrapper,
   `run_claude_once` stub per kind (scorecard 9.1 s in steps, wins 3.4 s,
   questions/client card 3.5 s), results persisted so nothing replays on
   reload.
   *Tests:* click-through test 14 (steps, rows land, summary, no error), 17.
4. **Take it to training (SPEC §6–§7).** `ScorecardRow` wrapper button,
   `handoff.ts`, one drill session per call, scripted roleplay replies,
   practised note.
   *Tests:* click-through tests 15–16.
5. **Ship.** Rebuild, design compare check vs the real app, README, `npm test`
   green, push; make sure the file is on main at
   `presentation/prototype/masters-wheel-prototype.html`.

## Status
- [x] Phase 1
- [x] Phase 2
- [x] Phase 3
- [x] Phase 4
- [x] Phase 5 — compare check 0.000% on all 20 screens; `npm run test:all`
  green (140 JS, 111 Rust).
