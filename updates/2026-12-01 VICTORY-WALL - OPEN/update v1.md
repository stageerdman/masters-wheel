# Victory Wall — v1

Feature: **f-add-victory-wall**.

## Goal
"I trigger it like Analytics and my wins appear on the wall." On demand,
extract the salesperson's **wins** from one session's real transcript —
specific moments they did something skillful — save them with the
session, and show them as their own **Victory Wall** category in the
session's Detail view.

A win = `{ id, type, quote, timestampSec, why }`: the moment type (great
question, objection handled, strong close, …), the salesperson's own words
verbatim, where it happened (jumps the video), and one sentence on why it
was good. Full definition: `docs/victory-wall/01-research.md` → "Working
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
4. Results render in that same Detail card; a card's timestamp calls
   `onSeek` → `seekTranscript`, same as `QuestionRow`.

**Exactly one trigger.** No Main Menu entry, no header `ActionIsland`
button, no context menu. Clicks from a selected, transcribed session to
seeing its wins: 2 (bookmark, button) + the wait.

## Phased roadmap
Every phase ends with tests. Run `npm run lint`, `npx tsc --noEmit` and
(if Rust is touched) `cargo check` at the end of every phase, plus the
phase's own tests. Live click-through can't be done by agents here (see
CLAUDE.md) — each phase lists the manual check for the user.

### P1 — "Extract wins" trigger, reusing the Analytics (Question Analysis) pattern
- `PerformanceReview.data.ts`: add `ContentKind` `"wins"`, its entry in
  `CONTENT_KIND_ORDER` (position per `SPEC.md`) and `CONTENT_KIND_META`
  (label, name, icon, `--color-bookmark-wins` — the one new category
  token, added to `globals.css` per the category-palette rule).
- `VideoRecord.victoryWall: VictoryWall | null`.
- `PerformanceReview.script.ts`: `victoryWalls`, `victoryWallGenerating`,
  `victoryWallError` state and `generateVictoryWall(id)` — a line-for-line
  sibling of `generateQuestionAnalysis`; expose `onGenerateVictoryWall`,
  `isGeneratingVictoryWall`, `victoryWallError`.
- Thread the same props through `PerformanceReview.tsx` → `Detail` →
  `TextView` (both panes), exactly like the QA props.
- `TextView`: `kind === "wins"` renders the new element (P3); in P1 a
  minimal placeholder with the one button is enough.
- Nothing added to `MainMenu`, `AppHeader`/`ActionIsland` or any menu.
- **Tests:** the bookmark appears in `CONTENT_KIND_ORDER`; `TextView`
  renders the Victory Wall for `"wins"`; the trigger with no transcript
  shows the info dialog and does not call the CLI (mocked `invoke`); a
  grep-style test that `ActionIsland`/`MainMenu` reference no
  victory-wall trigger (one place per action).
- **Manual check:** session with transcript → Victory Wall bookmark → one
  button → it starts.

### P2 — Wins data shape and storage
- `src/lib/victoryWall/index.ts`: types —
  `WinType` (fixed list: `great-question`, `objection-handled`,
  `strong-close`, `rapport`, `value-made-clear`, `active-listening`,
  `next-step-locked` — final names in `SPEC.md`),
  `Win { id: string; type: WinType; quote: string; timestampSec: number | null; why: string }`,
  `VictoryWall { generatedAt: string; wins: Win[] }`.
- `src/lib/victoryWall/generate.ts`: prompt + labeled-line parser
  (`TYPE:`/`QUOTE:`/`TIMESTAMP:`/`WHY:` blocks), same defensive parsing as
  `questionAnalysis/generate.ts`. Rules in the prompt: salesperson only,
  quote **verbatim** from the transcript (trim with "…" only), same
  language as the call, 0–6 wins, never pad, reward client-serving moves
  not pressure. **Zero wins returns `{ wins: [] }` — it does not throw**
  (unlike `generateQuestionAnalysis`). Unknown types are dropped.
  Default model, no override (decided in `SPEC.md`). Quotes that are not
  verbatim are dropped by the parser. Relative imports only so
  `node --test` can load it.
- `parseVictoryWall` (pure) in `src/lib/victoryWall/index.ts`;
  `readVictoryWall`/`writeVictoryWall` in `src/lib/records/index.ts` →
  `victory_wall.json` in the record folder; lazy load on session select.
- Status lives like QA's: in-memory `generating` + `error` per session,
  the file itself means "done"; no file = "not run yet".
- **Tests:** parser — well-formed blocks, missing fields skipped, unknown
  type dropped, `none` timestamp → `null`, `[h:mm:ss]` parsed, empty reply
  → `wins: []` (no throw); `parseVictoryWall` round-trips and rejects
  malformed JSON as `null`; a quote-is-verbatim check helper (every quote,
  minus "…", is found in the transcript text) with tests.

### P3 — Victory Wall category in session Detail
- New `src/elements/VictoryWall/` (+ `children/WinCard/`) following the
  element convention, built from `03-design.md`/`SPEC.md`, reusing
  Master's Circle tokens only.
- Win card: type icon + label, quote, timestamp (clickable →
  `onSeek`; plainly not clickable when `null`), why line.
- Header: title + live count, like `QuestionAnalysis`.
- **Tests:** renders one card per win in order; timestamp click calls
  `onSeek(seconds)`; a `null` timestamp renders no button; count text
  singular/plural.

### P4 — States and magic
- Every state from `SPEC.md`: not run (one button), running ("can take a
  minute"), wins shown, **no wins found** (its own kind, calm state — not
  the error), error + "Try again", re-run (old wins stay visible with a
  "re-running" note; replaced only on success; kept on failure).
- Re-run trigger lives inside the Victory Wall card only (per `SPEC.md`).
- Magic moments from `02-magic.md` as finalised in `SPEC.md` — each plays
  once per session (not on every visit), stays quiet for 0–1 wins, and has
  a `prefers-reduced-motion` fallback.
- **Tests:** a render test per state; re-run failure keeps old wins and
  shows the error; "no wins" never shows error styling; the reveal flag
  is set after first play and suppresses replay; reduced-motion path
  renders the final state with no animation.

### P5 — Polish
- Copy pass on every label and state (plain first, themed second).
- Keyboard: bookmark, button and each timestamp reachable and focusable
  with visible `box-shadow` focus (never `outline`); meaningful
  `aria-label`s.
- Long quotes, non-English calls, 1 vs 6 wins, very long sessions.
- `FEATURES.md` updated (Performance Review section: Victory Wall is
  real), `wiki.md` in this folder with the decisions made.
- App rebuilt (`npm run app:build`) so Start opens the newest app.
- **Tests:** full suite + lint + `tsc --noEmit`; an accessibility check
  that every interactive part has a label; a snapshot of the long-quote
  and non-English cases.
- **Manual check for the user:** run it on one won call and one lost call;
  confirm quotes match what was said, timestamps jump right, and "no wins"
  feels kind, not broken.

## Out of scope (v1)
Cross-session wall (all wins across calls), editing/pinning/adding wins,
sharing/export, MCP exposure, auto-run after transcription, streaks or
badges. Reasons: `docs/victory-wall/01-research.md` → Scope.

## Status
- [x] Research — `docs/victory-wall/01-research.md`
- [x] Magic + naming — `02-magic.md`
- [x] Design — `03-design.md`
- [x] Review + final `SPEC.md` (signed off by Eraser)
- [ ] P1 · [ ] P2 · [ ] P3 · [ ] P4 · [ ] P5 — build by Uncle Bob from `SPEC.md`

## Open questions
Closed in `SPEC.md` §2 (bookmark position, model, −2 s seek on the Wall
only, reveal flag in memory, training sessions allowed, zero-win re-run
replaces). Still open: whether "like Analytics" = the Question Analysis
pattern is what the user meant — confirmed with them at the P1 manual
check.
