# Victory Wall — v1

Feature: **f-add-victory-wall**.

## Goal
"I trigger it like Analytics and my wins appear on the wall." On demand,
extract the salesperson's **wins** from one session's real transcript —
specific moments they did something skillful — save them with the
session, and show them as their own **Victory Wall** category in the
session's Detail view.

A win = `{ id, type, quote, timestampSec, clipStartSec, clipEndSec, why }`:
the moment type (great question, objection handled, strong close, …), the
salesperson's own words verbatim, where it happened, a **clip** of the
call around it (a few seconds up to **2 minutes**, enough context), and
one sentence on why it was good. The wall is a one-column **feed of clip
cards** (like the Instagram home page on a computer), per session. Full definition: `docs/victory-wall/01-research.md` → "Working
definition of a win".

## Design docs
- `docs/victory-wall/01-research.md` — user behaviours (Columbo)
- `docs/victory-wall/02-magic.md` — magic moments + naming (Merlin)
- `docs/victory-wall/03-design.md` — screens and states (Jony)
- `docs/victory-wall/04-review.md` — cuts and fixes (Eraser)
- `docs/victory-wall/SPEC.md` — **the single build spec; wins where files differ**

## The trigger — reuse, exactly
"Like Analytics" means the per-session "run an analysis, see it in
Detail" pattern, **not** the Main Menu "Analytics" item (that one only
toggles `SidePanel`/`AnalyticsPanel`, a cross-session stats grid; it runs
nothing per session and shows nothing in Detail). The twin to copy is
**Question Analysis**:

1. Performance Review → select a session → Detail pane → click the
   **Victory Wall bookmark** on the `SplitRail` (a new `ContentKind`
   beside QA / CC / SC / TR in `CONTENT_KIND_ORDER`/`CONTENT_KIND_META`).
2. `TextView` renders the new Victory Wall element. Empty state = **one
   button**, **Find my wins** (final copy in `SPEC.md`).
3. Click → `onGenerateVictoryWall` → `generateVictoryWall(selectedId)` in
   `PerformanceReview.script.ts`, a copy of `generateQuestionAnalysis`:
   transcript guard (native "No transcript yet" info dialog), set
   generating, clear old error, call `src/lib/victoryWall/generate.ts`
   (`run_claude_once`), on success set state + `writeVictoryWall`, on
   failure set the error slot.
4. Results render in that same Detail card as a feed. Each card plays
   its own clip: a window of the session's hero video (`heroSrc` +
   `#t=start,end`, hard stop at the end). No new video files.

**Exactly one trigger.** No Main Menu entry, no header `ActionIsland`
button, no context menu. Clicks from a selected, transcribed session to
seeing its wins: 2 (bookmark, button) + the wait.

## Phased roadmap
Every phase ends with tests: `npm run lint`, `npx tsc --noEmit` and
**`npm test`** (plus `cargo check` if Rust is touched), plus the phase's
own tests below. The test lines here are copied from `SPEC.md` §6, which
wins if they ever differ. The project has **no React render harness**, so
tests are `node --test` files in `src/lib/victoryWall/*.test.mjs`: pure
helper tests, plus **source-text tests** that read `.ts/.tsx` files with
`fs` and assert on their text. There are no render, mocked-`invoke` or
snapshot tests. Live click-through can't be done by agents here (see
CLAUDE.md), so each phase lists the user's manual check.

### P1 — "Extract wins" trigger, reusing the Analytics (Question Analysis) pattern
- `PerformanceReview.data.ts`: `ContentKind` `"wins"` right before
  `"transcript"` in `CONTENT_KIND_ORDER`, its `CONTENT_KIND_META` entry,
  `WinsIcon`, and the one new token `--color-bookmark-wins`.
- `VideoRecord.victoryWall: VictoryWall | null`.
- `PerformanceReview.script.ts`: `victoryWalls`, `victoryWallGenerating`,
  `victoryWallError` and `generateVictoryWall(id)` (a line-for-line sibling
  of `generateQuestionAnalysis`, with the same transcript guard), exposed
  as `onGenerateVictoryWall` / `isGeneratingVictoryWall` /
  `victoryWallError`. These are threaded through `PerformanceReview.tsx` →
  `Detail` → `TextView` in both panes.
- `TextView`: a `"wins"` branch (a placeholder with the one **Find my
  wins** button is enough), an explicit `"scorecard"` branch, and the
  `never` check.
- Nothing added to `MainMenu`, `AppHeader`/`ActionIsland` or any menu.
- **Tests (source-text):** `CONTENT_KIND_ORDER` lists `"wins"` right
  before `"transcript"`. `TextView.tsx` has a `"wins"` branch and the
  `never` check. The `MainMenu` and `ActionIsland` sources don't mention
  victory/wins. `generateVictoryWall` checks the transcript before calling
  the generator (the guard comes before the generate call). `tsc` fails if
  any kind is unhandled.
- **Manual check:** a session with a transcript → Victory Wall bookmark →
  one button → it starts. A session with no transcript → the "No
  transcript yet" dialog.

### P2 — Wins data shape, clip windows and storage
- `src/lib/victoryWall/index.ts`: types (with `clipStartSec`/`clipEndSec`,
  `CLIP_MIN_SEC = 3`, `CLIP_MAX_SEC = 120`) + `parseVictoryWall`.
- `src/lib/victoryWall/generate.ts`: the prompt (with the CLIP rule: from
  the setup to where the moment lands, 2 minutes at most), the
  `TYPE`/`QUOTE`/`TIMESTAMP`/`CLIP`/`WHY` parser, `normalizeClip`,
  `quoteIsVerbatim`, and the default model. Relative imports only.
- `readVictoryWall`/`writeVictoryWall` in `records` → `victory_wall.json`,
  lazy-loaded on select.
- **Tests:** the parser handles well-formed blocks, preamble and
  indentation. A block with a missing field is skipped. An unknown type is
  dropped. `none` → `null`. `[h:mm:ss]` and `mm:ss` are parsed. Results
  are sorted by time with nulls last. Only 6 are kept. Ids are `w1…wN`. An
  empty reply gives `wins: []` (no throw). A non-verbatim quote is dropped.
  `quoteIsVerbatim` passes for case, punctuation and whitespace
  differences and for "…" fragments in order. It fails for out-of-order
  fragments and invented words. It passes across a stripped `[mm:ss]`
  token. `parseVictoryWall` round-trips (clip fields included), returns
  `null` for malformed JSON, and reads a win without clip fields as `null`
  clips.
  **Clip tests:** a `CLIP: 12:20 - 13:05` line is parsed, including the
  `[ ]`/`h:mm:ss` forms. A block with no CLIP line is kept and gets the
  fallback window. `normalizeClip`: `t = null` gives null/null. A missing,
  reversed or quote-excluding window gives `[t−5, t+25]`, clamped at 0. If
  `start > t`, the start moves to `t`. A 300 s window is cut to 120 s and
  still contains `t`. A 1 s window is stretched to 3 s. Every result
  satisfies `3 ≤ end − start ≤ 120` and `start ≤ t < end`. (source-text)
  The prompt contains "2 minutes" and the `CLIP:` line.
- **Manual check:** run it once and open `victory_wall.json`. Each placed
  win has a clip window of 2 minutes or less.

### P3 — The Victory Wall feed in session Detail
- The `VictoryWall` element (header + one-column feed, `playingId` for one
  clip at a time), `WinCard` with its clip player (modelled on
  `TrainingRoom`'s `ClipFeedItem`), `WinTypeIcon`, `WIN_TYPE_META`, and
  the `view.ts` helpers `winCountLabel`, `winAriaLabel`, `clipSrc`,
  `clipLengthLabel`, `clipAriaLabel`, `shouldStopClip` and `hasClip`.
  `heroSrc` is threaded `PerformanceReview.tsx` → `Detail` → `TextView` →
  `VictoryWall`.
- **Tests:** `winCountLabel(1)` gives "1 win" and `(4)` gives "4 wins".
  `winAriaLabel` with and without a time. `clipSrc` gives `…#t=740,785`.
  `clipLengthLabel` gives "45 s", "1:15" and "2:00". `clipAriaLabel`
  returns the copy text. `shouldStopClip` is false just before the end
  and true at and after it. `hasClip` is false with no `heroSrc` or with
  null clips. `WIN_TYPE_META` has exactly the seven types. (source-text)
  `WinCard` renders `<video` only behind `hasClip(`. It has no `autoPlay`,
  `loop` or `muted`. It calls `shouldStopClip` in its time-update handler.
  Its `src` comes from `clipSrc(`. `TextView` passes `heroSrc` to
  `VictoryWall`.
- **Manual check:** the wall reads as a feed (clip, then type → time →
  quote → why). A clip starts at the setup and stops on its own (2 minutes
  at most). Starting a second clip pauses the first. A session without a
  video shows text-only cards.

### P4 — States and magic
- `victoryWallStatus` and every state in `SPEC.md` §5. The re-run trigger
  lives only inside the card. The reveal set (`addNewResult` /
  `markRevealed`) and the `.reveal` CSS under reduced motion.
- **Tests:** `victoryWallStatus` covers all 7 rows of the table. On a
  failed re-run, the old data is kept and the error is set (source-text:
  the script leaves `victoryWalls[id]` untouched on failure, plus a helper
  test). `addNewResult` then `markRevealed` gives an empty set (the reveal
  plays once), and a load from disk never calls `addNewResult`
  (source-text: only the success path calls it). (source-text)
  `VictoryWall` holds one `playingId` and passes
  `isPlaying={playingId === win.id}`. The `noWins` branch never uses
  `errorText`. `.reveal` exists only inside `prefers-reduced-motion:
  no-preference`. There's no `outline` in the Victory Wall CSS.
- **Manual check:** a won call shows the reveal once and not on re-open. A
  flat call shows a calm "no wins". With reduced motion on, the cards
  appear at once.

### P5 — Polish
- A copy pass against the copy table. Keyboard and focus rings. Long
  quotes, non-English calls, 1 vs 6 wins, very long sessions (2 h+ video,
  clips near the end).
- Update `FEATURES.md` (Performance Review: Victory Wall is real). Write
  `wiki.md` in this folder with the decisions. Rebuild with
  `npm run app:build` so Start opens the newest app.
- **Tests:** the full suite (`npm test`) plus lint and `tsc`.
  (source-text) Every `<button>` and `<video>` in `VictoryWall/**` has
  visible text or an `aria-label`. The parser and `quoteIsVerbatim` work
  on a long quote and a non-English (e.g. Dutch, with accents) transcript
  fixture.
- **Manual check for the user:** run it on one won call and one lost call.
  Confirm the quotes match what was said, each clip shows the whole moment
  in 2 minutes or less, and "no wins" feels kind, not broken.

## Out of scope (v1)
Per-win clips and the per-session feed are **in** v1. Out: the
cross-session wall (one feed of wins across all calls), editing/pinning/
adding wins, clip export/download, MCP exposure, auto-run after transcription, streaks or
badges. Reasons: `docs/victory-wall/01-research.md` → Scope.

## Status
- [x] Research — `docs/victory-wall/01-research.md`
- [x] Magic + naming — `02-magic.md`
- [x] Design — `03-design.md`
- [x] Review + final `SPEC.md` (signed off by Eraser)
- [ ] P1 · [ ] P2 · [ ] P3 · [ ] P4 · [ ] P5 — build by Uncle Bob from `SPEC.md`

## Open questions
Closed in `SPEC.md` §2 (bookmark position, model, clips of 3–120 s
played from the hero video, the per-session feed, one clip at a time,
text-only cards with no video, reveal flag in memory, training sessions allowed, zero-win re-run
replaces). Still open: whether "like Analytics" = the Question Analysis
pattern is what the user meant — confirmed with them at the P1 manual
check.
