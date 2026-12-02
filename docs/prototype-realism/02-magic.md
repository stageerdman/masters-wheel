# Prototype realism: 02 magic (Merlin)

The magic moments for the realistic prototype: scorecard generation, wins arriving on the Victory Wall,
video and transcript in sync, and the moment right after **Take it to training**.
Reads: `01-research.md`, `principles/magic-ux/how-we-work.md`, `docs/victory-wall/02-magic.md` (the laurel
and the settle motion, already built), `docs/core-features/02-wow-moments.md` (the wheel), and the real
elements `Scorecard.tsx`, `ScorecardRow.tsx`, `VictoryWall.tsx`, `SpeakerTranscript.tsx`.
Next: Jony (03-ui-spec + SPEC), Eraser (04 review), Shutter (build).

## 1. The person and the true job

**Who arrives:** someone who just watched the presentation and clicked "Try it yourself". Curious,
a bit sceptical, 3 to 5 minutes. They've seen a hundred AI demos. Their quiet question is
**"Did it actually listen to the call, or is it making things up?"**

**The true job of these four moments:** prove that the app *listened*. Each one should show that it
heard *this* call: its length, its client, its order and the one moment it slipped away. Then hand
the viewer that moment back so they can try it again.

## 2. Where the magic comes from

Things in the world that do the same job ("someone listened closely, then hands you back the part that
matters"):

| Source | What it does | Fit |
|---|---|---|
| **Game tape review** (sports coach, play by play, in order, stopping on the miss) | Goes through the match in order, grades each phase, then you drill the miss at practice. | **Strong.** It maps 1:1: rows in call order, rewind to the moment, then drill. |
| **The potter's wheel / the turn of the wheel** (the app's own name and myth: a turn brings you back to the same place, better) | Coming back around to the same point. | **Strong for the hand-off.** It's already the story in the presentation ("Same client. Second chance."). |
| **Laurel given leaf by leaf** (already the Victory Wall's world) | Honours only what you really did. | **Keep as is.** It's already built. |
| Court stenographer reading back the record | Exact words, timestamped. | Good for sync, but cold. It's only useful as the rule "quote it verbatim". |
| Music teacher marking a score with a pencil while listening | Marks fall *during* listening, not after. | **Key insight:** results should appear *while* it listens, not after one long spinner. |
| A sports replay with a run-up | Shows what led into the moment. | Already used on the Wall (−2 s). I reuse it for the hand-off. |
| Pilot's simulator after an incident | Rebuilds the exact moment so you can fly it again. | Same as the wheel, but colder. Dropped. |

**One world, committed:** *the coach who watched your tape.* It goes through the call **in order**
(Opening → Close is also the order of the call itself), grades each phase **as it reaches it**, hands
you your laurels, and then **turns the wheel back** to the exact moment you missed, with the same
client waiting. Nobody sees the words "tape", "wheel" or "laurel". Labels stay plain. The world lives
in order, timing and tone.

**Backups considered:** (a) the music teacher's pencil, which is already folded into moment 1 as
"marks land while it listens"; (b) the flight simulator, which is too cold and too technical for sellers.

## 3. The moments

Shared values (all reused, nothing new):

| Name | Value | Where it comes from |
|---|---|---|
| settle | `600ms cubic-bezier(0.2, 0, 0, 1)`, opacity 0→1 + `translateY(4px)`→0 | `VictoryWall.styles.module.css` `.reveal` |
| stagger | `90ms` per item | same |
| run-up | seek to `max(0, t − 2)` | Victory Wall moment 2 |
| active line | `.active` background on `TranscriptLine` | `TranscriptLine.styles.module.css` |

All motion sits inside `@media (prefers-reduced-motion: no-preference)`. With reduced motion, things
appear in their final state at the same *moment* (timing still tells the story), with no drift and no stagger.
**No sound anywhere**: the call video is playing, and the film/demo must work muted.
Nothing replays on reload. Results are saved, and a saved result is just *there* (01-research §4 watch-out).

---

### Moment 1: "It's listening" (scorecard generation)

- **Trigger:** the viewer presses **Generate Scorecard** on Marta's call (the only un-scored call).
  "Regenerate" on a scored call runs the same script (the result is identical, per research).
- **The idea:** no long spinner followed by a wall of rows. The steps follow the call **in its own order**,
  and **each row lands as soon as its step finishes.** The Close row lands last, because the close
  is the last thing in the call. The wait *is* the result arriving.
- **Layout during the run:** the Scorecard header ("Scorecard") shows at once, with the status line
  where today's "Regenerating…" line sits (`styles.statusText`, `role="status"`). Rows appear below it
  one by one in the normal row style. Rows that have landed can already be clicked.
- **Steps, exact copy and timing** (Marta, 38-min call, 96 lines; Shutter fills the numbers from each
  call's real data):

| # | Status line (exact words) | Lasts | What lands when the step ends |
|---|---|---|---|
| 1 | `Reading the call · 38 min, 96 lines…` | 2200 ms | nothing (this is the listening) |
| 2 | `Scoring Opening…` | 1100 ms | Opening row (settle) |
| 3 | `Scoring Discovery…` | 1100 ms | Discovery row |
| 4 | `Scoring Value…` | 1100 ms | Value row |
| 5 | `Scoring Objection handling…` | 1100 ms | Objection handling row |
| 6 | `Scoring Close…` | 1100 ms | Close row |
| 7 | `Writing the summary…` | 1400 ms | Summary block (settle); status line disappears |

  **Total: 9100 ms** (inside research's 6 to 12 s). The first visible result is at 3300 ms.
  Step names use the criterion `name` from settings, so a renamed criterion stays truthful.
- **Animation:** each row and the summary use *settle* once, with no stagger (they're already spaced out
  by the steps). The status line changes text in place, with no motion. The rating pill needs no extra
  animation: "Outstanding" already has its own shimmer.
- **Feeling:** *"It's actually going through my call."* Mild suspense, then a small sting when Close
  lands as "Poor" last, the second they half-knew. It reads as a coach, not a report card, because the
  good rows come first.
- **Honesty:** the summary is never shown before step 7 ends, and the status line never says "Done".
  The finished card is the signal.
- **Reduced motion:** same timings, rows just appear.
- **Heavy?** Light: one timer script plus the existing settle class. **Builds:** Jony specifies, Shutter builds.

---

### Moment 2: "Your laurels" (wins arrive on the Victory Wall)

- **Trigger:** the viewer presses **Find my wins** on Marta's un-run Wall (or **Find again** anywhere).
- **Steps, exact copy and timing** (the real `Running` layout: `statusText` + `statusSubtext`):

| # | statusText | statusSubtext | Lasts |
|---|---|---|---|
| 1 | `Finding your wins…` | `Listening for the moments that worked.` | 1800 ms |
| 2 | `Finding your wins…` | `Checking each one against the call.` | 1600 ms |

  Then the result renders with `reveal: true`, and the **existing** reveal plays: the count ("3 wins")
  and cards settle with a 90 ms stagger. With 3 wins, the last card is at rest at 3400 + 3×90 + 600 =
  **4270 ms**. First card in view at about 3.5 s (research: first card by ~4 s).
- **Only the subtext changes.** The heading stays plain and the same as the real app. It replaces "This
  can take a minute." for the prototype only.
- **Clicking a win** uses the existing run-up (−2 s) and plays to `clipEndSec`.
- **Feeling:** relief after the Poor close: *"Okay, here's what I did right."* Handed over one at a time,
  never thrown at you. The size of the celebration follows the call by itself (3 cards for Marta).
- **Order rule:** wins land in call order (earliest first), like moment 1.
- **Reduced motion:** cards appear at once at 3400 ms.
- **Heavy?** Almost free: the reveal already exists. It only needs the stub to succeed and set `reveal`.
  **Builds:** Shutter.

---

### Moment 3: "Following along" (video and transcript in sync)

This repeats hundreds of times, so it stays quiet. It's mostly timing.

- **Triggers and responses:**

| Trigger | What happens | Timing |
|---|---|---|
| Video plays | The line being spoken gets `.active` (existing style). The list scrolls it into view (`block: "nearest"`, smooth, as `SpeakerTranscript` already does). | Line switches at the line's start second. No fade. |
| Video plays (in the fake video) | The speaking person's tile gets a 2 px border in **their transcript speaker colour** (`--color-speaker-N`), and the caption shows that line's text. | Border fades in 150 ms. Caption swaps instantly. |
| Viewer clicks a transcript line | The video seeks to the line's exact second and keeps its play/pause state. The line turns active at once. | < 100 ms |
| Viewer clicks a scorecard timestamp | Same as above, plus the line scrolls to `block: "center"` so it's easy to find. | < 100 ms |
| Viewer scrolls the transcript by hand while playing | Auto-scroll **pauses for 4000 ms** after their last scroll, then resumes on the next line change. Highlighting never pauses. | 4000 ms |

- **The one meaningful touch:** *the same colour in two places.* Marta's tile border and her transcript
  stripe are the same `--color-speaker-N`, so the eye links "who is talking" across the screen without
  any label.
- **Feeling:** *"It's the whole call, and it's real."* Calm, and never fighting the viewer's own scrolling.
- **Reduced motion:** scroll jumps instantly (`behavior: "auto"`), and the tile border appears with no fade.
- **Heavy?** Light: a `timeupdate` → `activeEntryIndex` (already in `@/lib/transcript`) → `activeIndex`
  prop that `SpeakerTranscript` already accepts. **Builds:** Shutter, with Jony placing the tiles.

---

### Moment 4: "Same client, second chance" (just after Take it to training)

The wheel turns back to the exact moment you missed, and the same client is there, waiting for your line.

- **Trigger:** the viewer taps **Take it to training** inside an open weak row (rating 1 or 2), placed
  where Jony decides per research §6.
- **Sequence and timing:**

| t (ms) | What happens | Copy |
|---|---|---|
| 0 | The button shows its pressed state. | `Take it to training` (unchanged) |
| 150 | The Training Room opens on the drill. The header line shows where it came from. | `From Marta Kovac — Discovery call · Close at 38:10` |
| 150 | The objective shows right under it, in plain text. | `Book the next step before the call ends.` |
| 150 | The earlier drill lines show at once (no replay animation). | existing `drill.lines` |
| 550 | **Marta's last line settles in** as the newest message. She's there, waiting for you. | `Honestly, the price is still the problem.` |
| 550 | The reply box gets focus, with its placeholder. | `Your line…` |

  Landed and ready to type at **550 ms** (research: under 2 s).
- **Replies:** Marta's typing pause = `600 ms + 25 ms × characters`, max 2500 ms (research §7.11).
  The typing indicator is the app's existing one, if any; otherwise just the pause.
- **Closing the loop:** when Marta's reply books the date (`"Fine. Thursday, 10 am. Send the invite."`),
  **800 ms later** a result line settles in under the conversation, in muted text, no colour burst:
  `Next step booked: Thursday, 10 am.` Below it sits one quiet link back: `Back to the call`.
- **Coming back:** on Marta's call, the Close row **keeps its "Poor" rating** (only real calls count),
  and its open panel gains one micro line above the button: `Practised once · next step booked`. The button
  then reads `Practise again`. The score is honest; the practice is remembered.
  *(Superseded: 03 §6 and the 04 review cut the result line, the link, the count and the second label.
  The built version is in SPEC §7: `Practised · next step booked`, button still `Take it to training`.)*
- **Feeling:** *"Let me have that one back."* Granted, with no setup. The client who said no is right
  there, and three lines later she says Thursday.
- **Reduced motion:** Marta's line appears at 550 ms with no drift. The result line appears with no drift.
- **Heavy?** Light: a route plus one settle and one saved flag. **Builds:** Jony (screens and the
  row's practised state), Shutter (route, timing, flag in local storage).

## 4. Ideas tried (17) and what survived

| Idea | Kept? | Why |
|---|---|---|
| Rows land as each step finishes (marks while listening) | **Kept** (M1) | It turns waiting into the result, and proves it listened. |
| Step 1 names the real length and line count | **Kept** (M1) | The "it read *my* call" proof, for one string. |
| Rows in call order, Close last | **Kept** (M1) | It's true to the call and makes the miss land as the last beat. |
| Wins subtext names what it's doing | **Kept** (M2) | Honest steps in the real layout, no new UI. |
| Same speaker colour on video tile and transcript | **Kept** (M3) | Meaningful linking with zero new tokens. |
| Auto-scroll pauses while the viewer scrolls | **Kept** (M3) | Never fight the viewer. Research says they scroll more than read. |
| Marta's last line arrives just after landing | **Kept** (M4) | "She's waiting for you." One settle. |
| Score stays Poor after practice, with a "Practised once" line | **Kept** (M4) | It closes the loop on coming back, and keeps the numbers honest. |
| Progress bar with percentage | Cut | A number with no meaning. The named steps already say where it is. |
| Each row's pill "counting up" through ratings before stopping | Cut | It looks random, and research warns against scores that seem to wobble. |
| Auto-open the Poor row when it lands | Cut | It takes control from the viewer and pushes the button at them. They open it themselves within seconds anyway. |
| Red pulse on the Poor row | Cut | It shames, and the red pill already says it. |
| Typing the summary out word by word | Cut | It reads as "AI writing", the opposite of "it listened". |
| Video jumps to the miss after generation | Cut | Unasked playback, and it's loud in a meeting. |
| A wheel-turn or rewind animation on Take it to training | Cut | Decoration. It also delays the landing, and the film's end card already owns the wheel. |
| Replaying the whole drill conversation line by line on arrival | Cut | It costs 3+ s before the viewer can type. |
| Confetti or a chime when the next step is booked | Cut | It's a practice round, not a real win, so we don't celebrate it like one. Sound clashes with call audio. |

## 5. Hand-off

- **Jony:** use the copy and timings above as written. Decide the button's place and its pressed and
  practised states. Place the speaker tiles and captions in the fake video. Put the step script into SPEC.md
  as data (`steps: [{ text, ms }]`), with the numbers per call coming from `dummy-data.js`.
- **Shutter:** one timer runner for M1 and M2 (steps → land items → done). Reuse `.reveal`/settle,
  `activeEntryIndex`, `SpeakerTranscript`'s `activeIndex`. Save results and the practised flag in local
  storage, so nothing replays after a reload.
- **Eraser:** check that Take it to training exists in one place only, that no status ever says "Done"
  before the card is complete, that nothing animates on reload, that reduced motion keeps the timings
  but drops the motion, and that no sound has crept in.
- **Assumptions I made:** the drill input's placeholder is `Your line…` (Jony may keep the real one);
  "Back to the call" is the only way back from the result line (the side menu still works as usual).
