# Victory Wall — build notes (2026-12-01)

Built from `docs/victory-wall/SPEC.md` and `update v1.md` in this folder.

## What shipped
- A laurel bookmark ("Victory Wall") in Performance Review's Detail rail.
- "Find my wins" runs one local `claude` CLI call over the transcript and
  shows up to 6 of the salesperson's best moments, each with a verbatim
  quote, a win type, why it worked, and a replayable clip.
- Saved per record as `victory_wall.json` (`src/lib/records`). Zero wins is
  a real saved result ("no wins found"), not "not run yet".
- States: not run / running / error + Try again / wins / no wins / re-run /
  failed re-run (the old wall stays; the file is never rewritten by a
  failed run).

## Where the code is
- `src/lib/victoryWall/` — pure core: types + parsing (`index.ts`), the
  prompt and CLI call (`generate.ts`), clip window rules (`clip.ts`),
  verbatim guard (`verbatim.ts`), reveal bookkeeping (`view.ts`).
- `src/elements/PerformanceReview/PerformanceReview.victoryWall.ts` — the
  state hook (load on select, run, error, reveal).
- `src/elements/VictoryWall/` — the wall, `WinCard` (clip player) and
  `WinTypeIcon`. `TextView` renders it for the `wins` kind.

## Decisions
- **Own hook, not the big script.** Same pattern as Question Analysis, but in
  its own file so `PerformanceReview.script.ts` (≈900 lines) doesn't grow.
- **One controls bundle.** `VictoryWallControls` (isGenerating, error,
  reveal, onGenerate, onRevealed) is threaded through Detail as one prop
  instead of five.
- **Clips are windows of the hero stream.** A clip plays the record's own
  video with a `#t=start,end` window and a hard stop (`shouldStopClip`), so
  no new files are cut. Windows are clamped to 3–120 s and must contain the
  quote; a bad window falls back to a safe one around the quote.
- **Verbatim guard.** Any win whose quote isn't really in the transcript is
  dropped — the wall never shows words the salesperson didn't say.
- **Reveal only right after success.** Wins animate in once, right after a
  successful run; loading from disk shows them still.
- **Default model.** Picking a real win is a judgment call, so no cheap
  model override (unlike Question Analysis).

## Found by a real run
Running the real `claude` CLI with the real prompt on a sample sales call
showed the model setting a clip's end to the quote's own start, which forced
the fallback window every time. The prompt now says the clip ends at the
next line's timestamp; a re-run kept the model's own windows for all wins.

## Not checked
The GUI itself could not be clicked through by an agent; the run was
checked end to end at the CLI + parser level, and the wiring by tests.
