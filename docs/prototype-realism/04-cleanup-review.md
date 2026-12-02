# Prototype realism: 04 clutter review (Eraser)

Reviewed: `03-ui-spec.md`, `SPEC.md`, checked against the code (`src/elements/Scorecard/*`,
`src/lib/scorecard/generate.ts`, `src/lib/victoryWall/generate.ts`, `src/lib/roleplay/index.ts`,
`src/elements/TrainingRoom/TrainingRoom.script.ts`, `src/elements/TagBar/*`, `presentation/prototype/runtime/*`).

## 1. Goal

**A viewer clicks around for a few minutes and feels, with their own clicks, that this would make their
calls better: watch a call, see it get scored, and practise the weak spot in one move.**

## 2. Step counts (main flows)

| Flow | Steps | Verdict |
|---|---|---|
| Watch a call | 1 click the call · 2 press play | Keep. Lean. |
| Jump to a moment | 1 click a line / chip / win | Keep. Lean. |
| Generate Marta's scorecard | 1 press Generate Scorecard · 2 wait 9.1 s (rows land, so it's not idle waiting) | Keep. The wait *is* the demo. |
| Find Marta's wins | 1 press **Find my wins** · 2 wait 3.4 s | Keep. |
| Practise a weak point | 1 open the weak row · 2 press Take it to training · (lands with reply box focused: 0 steps) · 3 type · 4 Enter · 5 read Marta · 6 type · 7 Enter → booked | Keep. 2 clicks to the drill, and the goal is reached on the 2nd reply whatever the viewer types, so there's nothing to guess. |
| Come back | 1 browser Back · 2 open the row again | Keep. |

Practise a weak point is **7 steps**, and that's the target too. Nothing can be cut without skipping
the practice itself. SPEC §2 says "+1 new action, 1 click". That's true for the new part, but please
list the full flow as above so the count is honest.

## 3. Two ways to do one thing

| # | Finding | Cut / keep | Why |
|---|---|---|---|
| D1 | **Take it to training** appears in one place only (the open weak row). The Coach chat's tag on `drill-marta-discovery` is a context chip: `TagChip` only has a remove button, with no navigation. Coach "gets no button" (SPEC §11). | **Keep** | One place per action. Verified. |
| D2 | The button has **two names**: `Take it to training`, then `Practise again` after practice. It's the same action (same hand-off, same reset). The muted `Practised · next step booked` line already shows the state. The second name also breaks "accessible name starts with the visible label" (the aria-label stays `Take it to training: …` while the visible text says `Practise again`). | **Cut `Practise again`.** One label, always `Take it to training`. | One action, one name. Nothing new to learn, and the a11y mismatch is gone. |
| D3 | "Come back: browser Back, **or** Main menu → Performance Review" (03 §5 row 5, SPEC §2). The menu is ordinary app navigation, not a path we design or test. | **Cut the "or" from the spec.** Name Back only. | The spec prescribes one return path, and test 16 tests that one. |
| D4 | Generating a scorecard has two buttons: the in-panel **Generate Scorecard** and the header's **SC** button. Both are already in the real app and both call the same `onGenerate`, so the same stub runs. | **Keep** (out of scope: `src/` is untouched) | Flagged for the real-app backlog, not for this prototype. |
| D5 | Drills can also be opened straight from the Training Room list (6 drill sessions). That's the real app's browse list, not a second "take this moment to training" path. | **Keep** | It's browsing, not a duplicate action. |

## 4. Extra steps or magic that confuses

| # | Finding | Verdict |
|---|---|---|
| M1 | 03 §6 already cut: the 150 ms press delay, the header line, the "settling in" line, the result line + Back link, the "practised once" count, the 4 s scroll pause, centre-scroll, the Victory Wall subtexts, re-landing rows, the separate poster, and the fake upload. | **Agreed on all.** Each was a repeat or a fake "done". |
| M2 | The rating pill doesn't change after practice. | **Keep.** Only real calls are scored. That's honest. |
| M3 | The button is hidden while a scorecard run is active. | **Keep.** It prevents leaving mid-run. |
| M4 | No result line after Marta books Thursday. | **Keep**, and test it through the 03 §8 assumption. |

## 5. Spec doesn't match the code (must fix, or the build breaks)

| # | Where | Problem | Exact edit |
|---|---|---|---|
| C1 | SPEC §4.4 step 3 | The real parser (`splitOnSeparator`) needs a line that is exactly `===` before `SUMMARY:`. Without it the summary parses as `""` and the summary block never shows. | After "…`TIMESTAMPS:` blocks, then" insert **"a line `===`, then"** before `SUMMARY:`. Add: "Each value is on one line (`extractLabel` reads one line). `TIMESTAMPS` is a comma list of `MM:SS`." |
| C2 | SPEC §10 test 5 | `parseScorecardReply` isn't exported and `generate.ts` imports `@/lib/...`, so `node --test` can't run it, and `src/` must not change. | Replace test 5 with: "`formatScorecardReply` output follows the parser's rules: `CRITERION:`/`RATING:`/`REASONING:`/`TIMESTAMPS:` single-line blocks, a `===` line, `SUMMARY:`. The test also reads `src/lib/scorecard/generate.ts` as text and checks `\"===\"` and the four labels are still there. The real parse is proved by click-through test 14 (rows **and** summary appear)." |
| C3 | SPEC §1.1 | "from `Detail` or wherever it is imported" | Replace with **"from `src/elements/TextView/TextView.tsx`"** (the only importer). |
| C4 | SPEC §4.3 | "Run active" doesn't say *for which call*. The wrapper doesn't get a record id. If the viewer leaves Marta mid-run, another call's scorecard would show her steps. | Define **run active = `isGenerating === true && run !== null`** (the real app only sets `isGenerating` for the shown record). Drop `recordKey` from the store. |
| C5 | SPEC §6 | "`args.persona.name`, or whatever the command receives" | `generate_roleplay_turn` receives `{ message, persona, callAssumptions, adjustmentPhrase, resumeSessionId }` (`src/lib/roleplay/index.ts`). Write **`args.persona.name`**, and delete the "or…". |
| C6 | SPEC §6 | "Count the user turns so far in this drill run": the command doesn't receive the turns. | Write: **"a per-drill counter in `store.ts`, +1 on each call with `message !== null`, reset to 0 by `takeToTraining`"**. Ignore `message: null` (scene opener). |
| C7 | SPEC §1.2 | "`__PROTO_MEDIA__` (in `runtime/boot.ts` or `ai.ts`)" gives two homes. | **`runtime/boot.ts`** only. It's boot wiring, not AI. |
| C8 | SPEC §3.4 | Duration check "with ffprobe … **or** by parsing the `mvhd` box": two ways. | **Parse `mvhd` only, always** (pure, no extra binary). Only the playback assertions are skipped when Chromium can't decode H.264. |

## 6. Edits for D2 / D3 (both files)

- **03 §4 States**, row "practised": button copy `Take it to training` (not `Practise again`).
- **03 §5** row 5: "browser Back" only. Show `Practised · next step booked` and **Take it to training**. Last
  line: "Pressing it again = the same hand-off: the drill's conversation resets to its opening lines."
- **SPEC §7.1** code block: button text is always `Take it to training`.
- **SPEC §2** "Come back" row: `browser Back`. "Practise a weak point" row: the full 7-step count from §2 above.
- **SPEC §10 test 16**: "`Practised · next step booked` above **Take it to training**; pill still Poor."

## 7. Watch later (no fix needed now)

- `practised` lives in `localStorage["mw-proto-practised"]`, and other results live in the mock file
  system. If the mock FS persists across reloads, store the flag there instead, so there's one place for
  saved state.
- 03 §8 assumptions (viewers find the weak row, and the drill feels finished without a result line).
  Run the 3-viewer check.
- D4 (two scorecard generate buttons) belongs on the real app's backlog.

## Verdict

**RETURNED: approve once the fixes are in.** The flows are lean (Practise a weak point = 7 steps, the
target), and "Take it to training" lives in exactly one place. What's left:

1. D2: one label, cut `Practise again`.
2. D3: one return path in the spec (Back).
3. C1–C8: spec claims that don't match the code. C1, C2 and C4 would break the build or the demo.

Jony owns the edits (§5, §6). Once SPEC.md has them, I re-check and sign.

## Integration (Columbo, captain)

All edits above are applied in `SPEC.md` and `03-ui-spec.md`: C1–C8 (each checked against `src/` first:
`splitOnSeparator` needs `===`; `TextView.tsx` is the only `Scorecard` importer; `generate_roleplay_turn`
receives `{ message, persona, callAssumptions, adjustmentPhrase, resumeSessionId }`), D2 (one label,
`Practise again` gone everywhere) and D3 (Back is the only return path). The flows are unchanged, so
this closes the review: **SPEC.md is ready to build.**
