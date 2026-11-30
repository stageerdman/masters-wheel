# Victory Wall: clutter review (cuts and fixes)

Author: Eraser (Step Eraser). Feature **f-add-victory-wall**.
Reads: `01-research.md`, `02-magic.md`, `03-design.md`, roadmap `updates/2026-12-01 VICTORY-WALL - OPEN/update v1.md`, `principles/magic-ux/how-we-work.md`, plus code checks in `src/lib/splitRail.ts`, `PerformanceReview.script.ts`, `src/lib/questionAnalysis/generate.ts`, `src/lib/clientCard/generate.ts`, `package.json` (test runner).
Result: everything below is folded into `SPEC.md`.

## The goal (one sentence)
After a call, the seller sees what they did right on that call, in their own words, and can hear each moment again, all from one place.

## 1. One trigger, one place to see wins
| Check | Result |
|---|---|
| Ways to start an extraction | **One**: the button inside the Victory Wall pane. It is labelled **Find my wins**, **Find again** or **Try again** depending on the state. Each state shows exactly one of them, and all three make the same `onGenerate` call. ✔ |
| Main Menu item, header `ActionIsland` button, context menu, auto-run | None. The roadmap's P1 test locks this. ✔ |
| Places to see wins | **One**: the Victory Wall bookmark in session Detail. It can open in the top or the bottom `SplitRail` pane, but that is the same view, not a second place. MCP, the cross-session wall and export are out of scope. ✔ |
| Same as "Analytics" | Yes. It is a line-for-line twin of Question Analysis (bookmark, one button, transcript guard, file in the record folder). ✔ |

## 2. Step count: from an uploaded call to seeing its wins
Starting point: Performance Review is open and the uploaded, transcribed call is in the list.

| # | Step | Mark | Why |
|---|---|---|---|
| 1 | Click the session in the list | Keep | Picks the call. It can't be guessed. |
| 2 | Click the **Victory Wall** bookmark | Keep (first time only) | `useSplitRail` saves `activeTop` in localStorage under `performance-review-detail-split`. Once the Wall has been opened, every later session opens straight on it. Repeat users skip this step. |
| 3 | Click **Find my wins** | Keep | It's consent to a paid `claude` run. Auto-running on bookmark open would spend money just because someone browsed. Research and every other analysis keep this opt-in. |
| 4 | Wait about a minute, reading "Finding your wins… / This can take a minute." | Keep | It can't be removed. The user can leave and come back (behaviour 12), and the result waits for them. |
| 5 | Read the cards | Keep | This is the goal. |
| 6 | (optional) Click a timestamp to hear the moment | Keep | One click, with a 2 s run-up. This is how the user checks a quote is real. |

- **Step count: 3 clicks the first time (select, bookmark, button) and 2 clicks after that (select, button), plus the wait.** That matches the roadmap ("2 from a selected session"), and from the second session on it's one less than the roadmap promised.
- Re-opening a saved wall: 1 click (select the session, since the bookmark is remembered) or 2. No wait, no reveal.
- **Target: 2, already reached.** There's nothing left to cut without spending the user's money for them.

## 3. Cuts
| # | What | Decision | Why |
|---|---|---|---|
| C1 | The second "no wins" sentence: *"That's an honest result, not an error."* | **Cut.** Keep *"Nothing stood out enough to count."* | The calm, non-red layout already shows it isn't an error. Naming "error" puts the idea in the reader's head, and it's one more line to read on a bad day. |
| C2 | A separate re-running label, **"Finding again…"** | **Cut.** Use **"Finding your wins…"** everywhere a run is in flight. | Two labels for one action. One string to learn, translate and test. |
| C3 | Jony's conditional `data === undefined` "empty root while loading" branch | **Cut.** Copy QA exactly: `victoryWalls[id] ?? null`. | QA ships without it and the local read is near-instant. A hidden extra state for a flash nobody has seen yet is speculation (CLAUDE.md "Minimal"). If a flash ever shows, fix QA and the Wall together. |
| C4 | The muted laurel icon in the empty and no-wins states (Merlin, moment 3) | **Agree with Jony: cut.** | The laurel is already on the bookmark right next to it. A big centred icon is decoration. |
| C5 | Jony's check "a stored order without `wins` must still show it" | **Cut the check.** | `useSplitRail` stores only `linePx`, `bottomKind` and `activeTop`, never an order. The order always comes from `CONTENT_KIND_ORDER`, so the new bookmark just appears. |
| C6 | Model-asked ids (`id` from the reply) | **Cut.** The parser assigns `w1…wN` after sorting. | It's one less thing the model can get wrong, and ids stay stable and unique. |

## 4. Fixes
| # | What | Fix |
|---|---|---|
| F1 | **The tests in the roadmap can't run as written.** `npm test` is `node --test 'src/lib/**/*.test.mjs'`. There's no React render harness, and no element has tests. "A render test per state" and "TextView renders the Victory Wall" have nothing to run on. | The logic moves into small pure functions in `src/lib/victoryWall/` and gets tested there: `victoryWallStatus()` (the 7 states), `winCountLabel()`, `winSeekSeconds()`, `winAriaLabel()`, `quoteIsVerbatim()`, the reveal-set helpers and the parser. The element just switches on `victoryWallStatus()`. "TextView handles `wins`" is enforced by `tsc`. **Today `TextView` falls through to `<Scorecard>` for any kind it doesn't match**, so a new `"wins"` kind would silently render the Scorecard. The fix: an explicit `kind === "scorecard"` branch, then a `never` check at the end, so a missing kind fails `tsc --noEmit`. Wiring and the one-trigger rule get source-text tests (read the `.ts/.tsx` files as text, like a grep). Live click-through stays a manual check for the user, per CLAUDE.md. |
| F2 | **Verbatim quotes are only *tested*, never *enforced*.** One invented quote breaks trust for good (research, key insight 2). | `generateVictoryWall` drops any win whose quote fails `quoteIsVerbatim(quote, transcriptRaw)` (case-, whitespace- and punctuation-insensitive; each "…" fragment must be found in order). A dropped win is never padded back. The user takes no extra step and gets a guarantee instead of a promise. |
| F3 | Model choice was open (research, open question 4). | **Use the default model, with no override**, like `clientCard/generate.ts`. Judging *why* a moment was good, and telling client-serving moves from pressure, is judgment work. The cost is one call per explicit click. |
| F4 | Max count and order weren't enforced anywhere. | The parser sorts by `timestampSec` (nulls last), keeps the **first 6**, and drops unknown types and blocks with a missing field. |
| F5 | A zero-win re-run replaces old wins (Jony, open item 2). | **Agree.** The user asked for a fresh look, and the answer is shown, not hidden. Watch item: if users complain about losing good wins, the fix is an undo, not a confirmation dialog. |
| F6 | Dark-mode value of `--color-bookmark-wins` (Jony, open item 3). | **Agree.** It's one token with a dark value, like the core colours, not a second token. |
| F7 | Training sessions (research, open question 6). | Allowed with no special case. |
| F8 | Importability in tests. | `src/lib/victoryWall/*.ts` imports only relative paths (no `@/` alias) so `node --test` can load it. For timestamps it imports `parseTimestampToSeconds` from `../transcript/formats.ts`, which has no imports and is already loaded by `formats.test.mjs`. |

## 5. Magic audit
| Moment | Verdict | Checks |
|---|---|---|
| 1. Wins land one by one | **Keep** | Plays only for a result the user hasn't seen yet (in-memory set). It never plays on load, re-open, relaunch or session switch. With 1 win there's no stagger, and with 0 there's no motion. Reduced motion shows the cards at once. Cards can be clicked from the first frame. Max ≈ 1.05 s. No glow, scale, sound or badge. ✔ |
| 2. Run-up (−2 s seek) | **Keep** | No UI and no step. It's one subtraction, on the Wall only. The pill still shows the real time. The small mismatch (it shows 12:34 and plays from 12:32) is deliberate context, not confusion: you hear your line land. ✔ |
| 3. Honest "no wins" | **Keep, trimmed (C1)** | No motion, never `.errorText`, no "0 wins" count, quiet **Find again**. ✔ |
| Crept-in extras | None | No sound, no bookmark badge, no shimmer, no counter animation, no themed labels. ✔ |

## 6. Watch items for later (not blockers)
- Some transcripts have no speaker labels (`UNLABELED_SPEAKER` in `formats.ts`), so "seller only" depends on the prompt. Check the manual P5 run on a call where the prospect says something quotable.
- The re-run with zero wins (F5).
- A cross-session wall will be the first wish (research behaviour 9). It needs its own review because it adds a place.
- Research open question 1 (does "like Analytics" mean the per-session pattern?) is still an assumption. The user's P1 manual check confirms it.

## Verdict
**APPROVED with the cuts and fixes above.** Step count: 2 clicks from a selected session (3 the very first time), plus the wait. That's the minimum that keeps consent to a paid run.
