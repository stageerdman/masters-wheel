# Core features: one visual per angle

Author: Jony (Magic UX). Built from `03-final.md` (names, order, gates), `02-wow-moments.md` (the beats) and `docs/loop-video/STORYBOARD.md` (the night look). Where they differ, `03-final.md` wins.

**The rule for every visual:** one staged moment, cropped tight, set on black. It is a *fragment* of the app: a few rows, a few bubbles, one number. It is never a window, never a screen, never a tour. If a visitor could tell which page of the app it is from the frame alone, the crop is too loose.

---

## Shared style (all four, so they read as one set)

| | |
|---|---|
| **Stage** | Pure black `#000000`, the same as the film. No gradient, no texture, no wallpaper. The page section behind the visual is black too, so the fragment floats with no edge to the stage. |
| **The fragment** | One pane of the app's dark surface `#0a0a0a`, 1 px border `#262626`, **corner radius 14 px** (the film's window radius). At least one side of the pane **bleeds off the frame** on purpose, so it reads as "a piece of something bigger", never as a whole window. No title bar, no traffic lights, no sidebar, no toolbar, no scrollbar. |
| **Inside the pane** | Only the app's dark tokens: text `#ededed`, muted `#9ca3af`, border `#262626`, accent `#2563eb`. Rating and status colours exactly as the app defines them: Poor `#dc2626`, Good `#ca8a04`, Great `#16a34a`, Outstanding `#9333ea`, closed `#2e7d32`. Inner elements (pills, bubbles, chips) keep the app's own radii and spacing. |
| **One colour per visual** | Each visual has exactly one coloured focal point; everything else is white, grey or muted. #1 red (the Poor row), #2 amber (Peter's speaker colour), #3 white (the number, no colour at all), #4 blue (the accent chip). Context elements that must keep their app colour (e.g. #1's Good and Great pills) are shown at 40% opacity so they never compete with the focal colour. |
| **Light and glow** | No drop shadows (on black they turn into grey smears). Depth comes from one thing only: a soft bloom behind the focal point, in its own colour, 0 → 24 px → 8 px at 12–18% opacity, like the end card's gem. Everything away from the focal point **fades to black** with a 15–25% linear mask at the cropped edges. |
| **Type** | Geist only. Inside the pane, the app's real sizes (body 15 px, label 12 px, micro caps 11 px), shown at **1.2× life size**, as in the film. One display size, only in #3 (the number). Tabular figures for every time and number. Curly quotes and apostrophes (’ “ ”), em dashes (—). |
| **Frame** | Every visual uses the **same 5:4 frame** (e.g. 720×576 CSS px on desktop, rendered @2x). Same frame, same black, same radius: the set feels like four cuts from one film. |
| **Motion** | Optional, and at most **one small motion per visual**, played once when it scrolls into view, then still. The app's easing `cubic-bezier(0.2, 0, 0, 1)`, 400–900 ms. No loops, no zooms, no parallax. With `prefers-reduced-motion`, show the final frame only. |
| **Data** | Only the film's fixture names: Peter Ondrus and Zdenek Neumann. Only #3 shows a result (a rate), so only #3 carries the quiet **Illustrative data** note; timestamps, times and session names are not results and get no note. The note is Geist 400, 12 px, `#f5f5f7` at 40%, in the frame's bottom-right corner, outside the pane. |
| **Accessibility** | Each visual is an image with real alt text (given per section). It never carries words the copy beside it needs; the copy stands alone if the image fails to load. |

### Layout next to the text (all four)
Apple-style alternating rows. Desktop: text column **5/12**, visual **7/12**, vertically centred on each other, 96–128 px gap between rows. The visual alternates sides so the eye zig-zags down the story:

| # | Feature | Visual sits | Bleed side |
|---|---|---|---|
| 1 | Find the miss | right | pane bleeds off the **top** and **right** |
| 2 | Same client. Second chance. | left | pane bleeds off the **top** and **left** |
| 3 | Only real calls count | right | pane bleeds off the **right** |
| 4 | A coach who's heard every call | left | pane bleeds off the **bottom** and **left** |

The bleed always points **away from the text**, so the fragment seems to come from outside the page and the copy keeps its clean edge. Below 900 px wide: one column, text first, visual under it at full width, bleed sides unchanged.

---

## 1. Find the miss

**Pitch:** Without the moment that cost the deal, there's nothing to practise.

### The idea
**The one red row, and the second it points to.** An hour of call collapses into a single timestamp: `38:10`. The visual is the instant that timestamp is pressed.

### What is shown
The bottom of Peter's Scorecard, three rows only:
- `Value` · **Good** (amber pill), half faded into the top edge, row at 40% opacity
- `Objection handling` · **Great** (green pill), row at 40% opacity
- `Close` · **Poor** (red pill), expanded with the app's own expand:
  - moment pill **`38:10`**
  - reasoning, muted italic: *“The call ended without a booked next step.”*

The two good rows above are there on purpose (the gate in `02`: it must read as a coach, not a report card). They are dimmed so the red pill is the only full-strength colour. Not Outstanding: the app's Outstanding pill has an animated sweep and glow, which would be a second focal point, and "Outstanding objection handling" sits oddly next to #2, where the price objection is the problem. The rows above them (Opening, Discovery) are cut off by the top edge and never seen.

### Crop and framing
- Tight: the three rows fill the pane's width; the Close row sits in the **lower third**, the focal point on the `38:10` pill.
- Straight on, no tilt. The Scorecard is a list; a flat view keeps it honest.
- Cut off on purpose: the Scorecard title, the other bookmarks, the transcript, the video, the call list, the score summary. The top edge cuts mid-way through the Value row.

### Layout
Visual **right**, text left. Pane bleeds off the top and right.

### Mood
Neutral greys everywhere; the only colour with weight is the Poor pill's red. A soft red bloom (12%) behind the `38:10` pill.
**Motion (once):** the `38:10` pill takes the app's press state (90 ms dip to 0.96), then two thin voice rings (from the film's call-tile style, 1 px `#ededed` at 30%) expand from it and fade, 900 ms. The hour became a second, and that second now speaks.

### Leave out
- The full rating list, any overall score or grade.
- A waveform or a scrubber across the whole hour (it competes with the single timestamp).
- The “What to train” block and the **Take it to training** button (that's the hand-off, and the film already owns it).
- Any play button, speaker icon or sound UI.

**Alt text:** “Scorecard rows: Value Good, Objection handling Great, and Close Poor at 38:10 — the call ended without a booked next step.”

---

## 2. Same client. Second chance.

**Pitch:** The one thing no call recorder does: rehearse that exact moment with an AI playing that client.

### The idea
**The same voice, turning.** Peter's real objection at the top, his yes at the bottom. The visual is the distance between “no” and “Thursday. 10 am.” in a single conversation, and it is plainly practice.

### What is shown
Three chat bubbles from the live roleplay, plus one label:
- At the top of the pane, the roleplay's own collapsed session bar (`RoleplayHero`): its small dot and the session name **Close drill — Peter Ondrus**, muted. This is the practice cue (the gate in `03`: it must read as practice). It is real UI: the bar shows the session's name, and sellers name their own sessions, so the name is honest dummy data. The same name appears on #4's chip, which ties the two together. No “Practice” or “Round” label: the app has neither.
- **Peter Ondrus** (amber speaker label, name only, as the app draws `persona.name`): “Honestly, the price is still the problem.”
- **You:** “Then let’s book 20 minutes. Thursday or Friday?” (muted, it's the bridge, not the star)
- **Peter Ondrus:** “Thursday. 10 am.”

The middle exchange from the film (“Put the price next to that…”) is cut: three bubbles are enough to tell the turn.

### Crop and framing
- Tight on the chat column; the bubbles fill about 80% of the pane's width.
- Straight on. Bubbles keep their real sides (Peter left, You right).
- Cut off on purpose: the composer, the thoughts toggle, the expanded session panel and its Sessions list, the bar's chevron (the right side of the bar runs off the frame). The top edge sits just above the session bar, so it's clearly inside a training session.

### Layout
Visual **left**, text right. Pane bleeds off the top and left.

### Mood
Amber (Peter's `--color-speaker-2` `#d97706`) is the only colour, on his label only. A soft amber bloom (12%) behind the last bubble, so the eye lands on “Thursday. 10 am.”
**Motion (once):** the app's three thinking dots sit on Peter's side (left), under the “You” bubble, for 600 ms, then the last bubble rises 12 px and fades in, exactly as in the film.

### Leave out
- The film's **✓ Next step booked** marker. On a still it reads as a real booking, which `03` forbids and which would undercut #3.
- Any calendar, date picker, or meeting card.
- Peter's avatar or any face.
- The discipline card picker (it's the film's, and it's a second idea).

**Alt text:** “A training session, Close drill — Peter Ondrus, with an AI playing Peter. He says ‘Honestly, the price is still the problem.’ After the seller asks for Thursday or Friday, he answers ‘Thursday. 10 am.’”

---

## 3. Only real calls count

**Pitch:** It answers “is this working?” with the seller's own outcomes, so practice becomes a habit worth keeping.

### The idea
**A number with its honesty written under it.** One close rate, and right beneath it the plain line that says what it doesn't count. The trust is in the small line, not the big number.

### What is shown
- Label (muted, 12 px): **Real close rate** (the app's own label for the closed-or-lost rate in `src/lib/statistics/index.ts`; plain “Close rate” in the app also counts not-qualified leads, so it would contradict the line below). “The weekly look back” is copy language for the text column, not a UI label.
- The number: **48%** (Geist 600, the one display size in the set, tabular, `#ededed`, no colour)
- That is all the pane holds: it is exactly the app's stat widget (`StatWidget`: a label and a value), nothing added.
- **Outside the pane**, as a caption directly under its bottom edge, left-aligned with the label (Geist 400, 13 px, `#f5f5f7` at 55%): **Only calls you marked closed or lost · 11 of 23**
- Under that, one quieter caption line (`#f5f5f7` at 40%): **Training sessions not counted**
- **Illustrative data** note outside the pane, bottom right.

The two captions are the honesty beat, but they are the page speaking, not the app, so they never sit inside the pane (the app's widget has no such lines; staging them inside would fake UI). “Training”, not “practice”: that's the app's own word for these calls.

11 of 23 is 47.8%, which rounds to 48%. The numbers must agree.

### Crop and framing
- The tightest of the four: the label and number sit centred in a pane that's mostly black space, with the two captions just below it on the stage. The pane is cropped so only its left edge and corners show; it bleeds off the right.
- Straight on.
- Cut off on purpose: every other stat, the session list, the chart, the page around it.

### Layout
Visual **right**, text left. Pane bleeds off the right.

### Mood
No colour at all: white number, grey words, on near-black. Its restraint *is* the message (it refuses to flatter). The bloom is white at 8%, behind the number only.
**Motion (once):** the number counts up from 0 to 48 (ease-out, tabular, ~900 ms); the “Only calls you marked…” caption fades in 200 ms **after** it lands, so the honesty arrives as the second beat.

### Leave out
- **“was 31%”** and the rising six-week line. A before/after is allowed only if the app can produce it (gate in `03`); the film's 31 → 48 is the film's.
- Any day name (it's “the weekly look back”, never Friday).
- Green, arrows, up-ticks, trophies, confetti.
- Any link to the practice win in #2 beyond the one dim caption.
- Any line or note inside the pane besides the label and the number.

**Alt text:** “Real close rate 48%. Only calls you marked closed or lost, 11 of 23. Training sessions are not counted. Illustrative data.”

---

## 4. A coach who's heard every call

**Pitch:** It turns practice into readiness for the *next* call. Nothing else in the loop looks forward.

### The idea
**Proof it listened.** A question about tomorrow, a chip that shows what the coach just read, and an answer built from the seller's own practice. It looks forward, never back.

### What is shown
- The seller's message: “Am I ready for Zdenek?” (`@Coach` mention left out to keep it human; the question alone is the beat.)
- Under it, one chip as the app's `TagChip` draws a tagged training session: **solid** accent border, the session's discipline icon, its name **Close drill — Peter Ondrus** (the same session #2 shows), and the chip's small × in muted grey. No round or session number: the chip shows only the name.
- Coach's reply, under the app's 20 px single-letter avatar glyph (**C**, no face, as `AgentAvatar` draws an agent with no photo) and the name **Coach**:
  - “Ask for the date before he asks for a discount.”
  - A muted source line under it: *Your line: “Thursday or Friday?”* (the chip already names the session; don't say it twice)

The reply doesn't say “Yes.” and doesn't grade progress (both cut in `03`: no confident yes it can't back, and #3 alone owns proof). It quotes a real round, which is the gate.

### Crop and framing
- Tight on the last exchange of the assistant dock; the chip sits near the optical centre, the reply below it.
- Straight on.
- Cut off on purpose: the dock's composer, the agent picker, earlier messages, the softened Progress view the film shows behind it. The pane bleeds off the bottom, as if the conversation carries on.

### Layout
Visual **left**, text right. Pane bleeds off the bottom and left.

### Mood
Blue accent `#2563eb` is the only colour, on the chip border only. A soft blue bloom (12%) behind the chip.
**Motion (once):** the chip turns from the app's dashed border to solid (300 ms), *then* the reply fades in as one block. Read first, answer second.

### Leave out
- “Your close went from Poor to Great in three rounds” (cut in `03`).
- Any mention of 38:10 or the Poor row (that's #1's backward look).
- The glass blur and the Progress view behind the dock (they'd make it a screenshot).
- A typing indicator, voice icon, or suggested replies.

**Alt text:** “The seller asks ‘Am I ready for Zdenek?’. The coach has read the training session Close drill — Peter Ondrus, and answers ‘Ask for the date before he asks for a discount.’”

---

## Checks before this ships
- [ ] Each visual shows one idea and one coloured focal point.
- [ ] No visual shows a title bar, sidebar, call list or full page; each pane bleeds off at least one edge.
- [ ] Names and numbers match across the four: Peter Ondrus, Zdenek Neumann, 38:10, the session name “Close drill — Peter Ondrus” (#2 bar = #4 chip), 48% = 11 of 23.
- [ ] Only labels the app really draws appear inside a pane: no “Practice”, “Round” or “· AI”; the app's words are Training and Session.
- [ ] #2 shows the session bar and no booking marker; #3's pane holds only label + number (captions sit outside), names no day and shows no before/after.
- [ ] Reduced motion shows final frames only; every visual has its alt text.
