# Core features: visual clean-up review

Author: Eraser (Magic UX). Reviews `04-visual-spec.md` (Jony) against `03-final.md`, and checks the spec's UI claims against the app code (team rule 8).

**Goal of each visual:** a visitor sees one moment and gets one idea in one glance, next to copy that can stand alone.

**What I checked, for each one:** one idea, no drift toward a full screenshot, no overlap with another visual, no chrome or text that competes with the copy, believable fake data, and the shared night style. Since these are visuals, not flows, I count **reads** instead of steps: every label, number, bubble or coloured spot the eye has to take in.

---

## Shared style: OK after two small cuts (already made in 04)

| Problem | Fix applied in `04` |
|---|---|
| The "one colour per visual" rule was broken by #1, which had amber, purple and red pills. | Added a rule: context elements that must keep their app colour are shown at 40% opacity. |
| "Any number carries an Illustrative data note" would put the note on all four (38:10, 10 am, Round 3), adding three small texts that compete with the copy. | The note now goes only on #3, the one visual that shows a result. |

The black stage, the 14 px bleeding pane, the 5:4 frame, Geist type, bleed pointing away from the text, and the one-motion rule all hold. No visual shows a title bar, sidebar or full page.

---

## 1. Find the miss: OK (after cuts applied)

Reads: 8 → 8. Strong colours: 3 → 1.

| Item | Mark | Why |
|---|---|---|
| Value · Good, half faded | Keep, dimmed to 40% | It's context ("a coach, not a report card"), so it can't share weight with the red. |
| Objection handling · **Outstanding** | **Changed to Great**, dimmed to 40% | In the app (`RatingPill.styles.module.css`), Outstanding has an animated sweep and glow. That's a second moving focal point. And "outstanding objection handling" reads oddly next to #2, where the price objection is the whole problem. |
| Close · Poor + `38:10` + reasoning | Keep | This is the one idea. |
| Voice-ring motion | Keep | One motion, on the focal point. |
| Alt text | Updated | Now says "Great". |

No overlap: #1 is the only visual that looks backward, and it holds no booking, no chat and no number.

## 2. Same client. Second chance.: Jony must fix one thing

Reads: 7 (chip, 3 speaker labels, 3 bubbles).

| Item | Mark | Why |
|---|---|---|
| Three bubbles, middle exchange cut | Keep | Tight, and it tells the turn. |
| No "✓ Next step booked", no calendar | Keep (good cuts) | Matches the gate in `03`. |
| Thinking-dots motion | Clarified in `04` | "Under 'You'" was ambiguous. The dots are Peter thinking, so they now sit on his side (left), under the You bubble. |
| **`Practice · Round 3` chip** | **Change (Jony)** | The app has no such chip. It says **Training** (`PerformanceReview.data.ts`, call state label) and **Session 3** (`RoleplayHero.tsx`, the round list, which this crop cuts off). The practice cue is the gate in `03`, so it has to be something the app really shows. Either crop to include the real `Session 3` live label, or put "Training" in the copy and stage only what the app draws. |
| **Speaker label `Peter Ondrus · AI`** | **Change (Jony)** | In the app, the persona label is the name only (`ChatRoleplaySession.script.ts`: `persona.name`). Drop "· AI" from the label. The copy beside the visual already says "an AI playing that client". |

Watch: `03`'s wow line says "Three lines later: Thursday. 10 am." The visual shows it two bubbles later. Whoever writes the copy shouldn't count lines.

## 3. Only real calls count: Jony must fix one thing

Reads: 5 (label, number, honesty line, dim line, note).

| Item | Mark | Why |
|---|---|---|
| Label `Close rate · the weekly look back` | **Changed in `04` → `Real close rate`** | In the app, `Close rate` also counts not-qualified leads, so it would contradict the "closed or lost" line under it. `Real close rate` is the app's own label for exactly that math (`src/lib/statistics/index.ts`). "The weekly look back" is copy language, not a UI label. Dropping it also removes the odd claim of 23 decided calls in one week. |
| `48%`, count-up motion | Keep | The one number. 11 of 23 = 47.8%, which the app rounds to 48% (`Math.round`). That checks out. |
| `Practice rounds not counted` | Keep | It's true: training calls have state `training`, so the closed-or-lost filter leaves them out. It's also the beat that links to #2. Dim enough not to compete. |
| **Lines under the number** | **Change (Jony)** | The app's stat widget draws only a label and a value (`StatGrid.tsx` → `StatWidget label value`). Neither "Only calls you marked closed or lost · 11 of 23" nor "Practice rounds not counted" exists in the app. Showing them *inside the pane* stages UI the app doesn't have, which is the honesty `03` guards ("one click means one click"). Pick one: **(a, recommended)** move both lines out of the pane as a caption right under it, styled like the Illustrative note, so the pane is exactly the app's widget and the honesty still lands as the second beat; or **(b)** have the builder add a caption line to `StatWidget` first. |

No overlap with #2: one dim line refers to practice, and there's no chat.

## 4. A coach who's heard every call: OK (after cuts applied), one label to check

Reads: 7 → 6.

| Item | Mark | Why |
|---|---|---|
| "Am I ready for Zdenek?" | Keep | Looks forward. Zdenek Neumann is a fixture name. |
| Chip, dashed → solid | Keep | It matches the app's own dashed "not yet used by the AI" chip style (`TagChip.styles.module.css`, 1 px dashed). One colour, one motion. |
| 20 px **neutral portrait** avatar | **Changed in `04`** → single-letter glyph **C** | A portrait is a face (#2 bans faces), and it's chrome the app doesn't draw. `AgentAvatar` uses a single-letter glyph for an agent with no photo. |
| Source line *From your round 3: "Thursday or Friday?"* | **Cut in `04`** → *Your line: "Thursday or Friday?"* | The chip right above already names the round. Saying it twice is two paths to the same fact. |
| Reply fading in line by line, 120 ms apart | **Cut in `04`** → fades in as one block | A two-line reply doesn't need a stagger. That keeps it at one motion beat. |
| **Chip label `Close drill — Peter Ondrus · Round 3`** | **Check (Jony)** | Same vocabulary problem as #2: the app says **Session**, not Round. Use the dock's real chip wording, and keep it matching whatever #2 ends up showing. |

Overlap check with #2: both are chat bubbles. They're kept apart by colour (amber vs blue), by focal point (a bubble vs a chip) and by bleed side. That's enough as long as #4's focal point stays the chip. Don't add more bubbles to #4.

---

## Verdict

**RETURNED (small).** Shared style, #1 and #4's layout are clean. The cuts above are already in `04-visual-spec.md`. Three things are left, all one root cause: **the visuals show labels the app doesn't have.**

Jony must still fix:
1. **#3:** take the two lines under 48% out of the pane (recommended: a caption under it), or get them built into `StatWidget` first.
2. **#2:** replace the `Practice · Round 3` chip with a practice cue the app really shows (e.g. crop in the real `Session 3` live label), and drop "· AI" from Peter's label.
3. **#2 + #4:** use the app's words, **Training** and **Session N**, not Practice and Round. Update `Round 3` in #4's chip and in the "Checks before this ships" list so all four agree.

When those three are in, send it back and I'll sign it.

---

## Integration (Columbo, captain): the three fixes are in `04`

All three were small label fixes, so I made them while integrating instead of sending them back. I checked each against the app code first:

1. **#3:** the pane now holds only `Real close rate` + `48%`, exactly what `StatWidget` draws. Both lines moved out of the pane as captions under its bottom edge (option a). "Practice rounds not counted" became **Training sessions not counted**.
2. **#2:** the made-up chip is gone. The practice cue is now the roleplay's real collapsed session bar (`RoleplayHero`: dot + session name), showing the faked session name **Close drill — Peter Ondrus**. Sellers name their own sessions, so the name is honest dummy data. Peter's label is just `Peter Ondrus` (`persona.name`).
3. **#2 + #4:** no "Practice" or "Round" anywhere inside a pane. #4's chip follows `TagChip` for a training session: discipline icon, the session name **Close drill — Peter Ondrus** (the same session as #2), and the muted ×. No number, because the chip shows only the name. The alt texts, the Data row and the ship checklist now agree.

**Status: clean. Ready for quality review.**
