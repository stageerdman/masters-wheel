# Core features: visuals

One visual per core feature, built to `docs/core-features/04-visual-spec.md`.
Every element is the **real app DOM**. The app runs with seeded, made-up data
(Peter Ondrus, Zdenek Neumann), and the real nodes are cloned with their real
CSS-module classes and tokens onto a black 720 × 576 stage. The stage is shot at
2x, so each PNG is 1440 × 1152. None of them is a full-app screenshot.

The PNGs live in `presentation/site/features/` (the rig writes them there), so the
presentation page finds them however it is opened. `presentation/site/site.test.mjs`
(part of `npm test`) checks that each one exists and that the page points to it.

| File | Feature | What it shows |
|---|---|---|
| `core_01_find-the-miss_2x.png` | 1 · Find the miss | Real ScorecardRows: Value and Objection handling dimmed, Close **Poor** at **38:10** with its reasoning line. Red bloom behind the timestamp. The pane bleeds off the top and right. |
| `core_02_second-chance_2x.png` | 2 · Second chance | The real roleplay session bar (Close drill — Peter Ondrus) and the chat: Peter's price objection, the seller's "Thursday or Friday?", and Peter's "Thursday. 10 am." Amber bloom behind the last bubble. The pane bleeds off the top and left. |
| `core_03_real-calls-count_2x.png` | 3 · Only real calls count | The real "Real close rate" stat at 48%, with captions under it ("Only calls you marked closed or lost · 11 of 23", "Training sessions not counted") and "Illustrative data". The pane bleeds off the right. |
| `core_04_coach_2x.png` | 4 · A coach who's heard every call | "Am I ready for Zdenek?", the real TagChip "Close drill — Peter Ondrus" with its solid blue border, then the Coach reply (letter avatar C): "Ask for the date before he asks for a discount." and the muted line *Your line: "Thursday or Friday?"*. Blue bloom behind the chip. The pane bleeds off the bottom and left. |

## Alt text

1. The scorecard rows read Value Good, Objection handling Great and Close Poor at 38:10. The call ended without a booked next step.
2. A training session, Close drill — Peter Ondrus, with an AI playing Peter. He says "Honestly, the price is still the problem." After the seller asks for Thursday or Friday, he answers "Thursday. 10 am."
3. Real close rate 48%. Only calls you marked closed or lost, 11 of 23. Training sessions are not counted. Illustrative data.
4. The seller asks "Am I ready for Zdenek?". The coach has read the training session Close drill — Peter Ondrus, and answers "Ask for the date before he asks for a discount."

## How to render again

1. Start the web app on port 3599: `PORT=3599 npx next dev -p 3599`
2. Render all four with `node presentation/core-features/rig/capture.mjs`, or just some with `... capture.mjs 2 4`.

- `rig/states.mjs` seeds each app state (made-up data in the browser's virtual store; no real user data is touched).
- `rig/capture.mjs` holds one spec per visual (pane, crop, fades, bloom, captions) and builds the stage.
- `rig/probe.mjs N` saves a full debug shot and the HTML of state N to `rig/debug/` (gitignored).

## Where the visuals differ from the spec (the real app wins)

- **#1:** the app doesn't draw the reasoning line in italic, so it stays upright.
- **#2:** the app draws the roleplay speaker label in muted grey, not amber, so the bloom is the only amber. The session dot is dimmed to 40%. The bar's chevron and the Next Session button are cut out (crop).
- **#3:** the real StatWidget puts the value above the label, and that order is kept. The value is enlarged to a 64 px display size and left-aligned.
- **#4:** the app puts the tag chip in the bar above the thread. Here it sits under the question, as the spec orders it. The chip's × normally appears only on hover; it's shown in its muted grey. The discipline icon keeps the app's own colour. The source line is markdown italic in the app and is set in the muted text token.
