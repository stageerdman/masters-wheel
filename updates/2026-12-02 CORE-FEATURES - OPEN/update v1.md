# Core features: presentation step 4

Feature **f-presentation-3-5-core-features-5** ("Presentation: 3–5 Core Features").
Lead: Steve. Research: Columbo. Wow moments: Merlin. Final pick: Eraser.

## Goal
Show 3–5 core features on the presentation, Apple-style: each one has a
short name, a one-liner in the voice of *Every call becomes practice.*,
and one or two sentences on what it lets the seller do. Same story and
order as the loop video. No jargon, no promised results.

## Phases

### Phase 1: Challenge the user's four (Columbo)
- Score the user's four ideas, pick the format and the story order.
- Checks: every pick traces to the app's code or earlier research, and
  every assumption is marked.
Status: **done** (`docs/core-features/01-research.md`). One feature, the
practice loop, told as four angles in loop order.

### Phase 2: One wow moment per angle (Merlin)
- Checks: each wow is a single beat the app can really show.
Status: **done** (`docs/core-features/02-wow-moments.md`).

### Phase 3: Final pick and overlaps cut (Eraser)
- Checks: no two angles promise the same benefit, and the user's list is
  accounted for (kept, merged or dropped, with reasons).
Status: **done** (`docs/core-features/03-final.md`). This note wins.

### Phase 4: The copy (Steve)
- For each angle: a one-liner and a 1–2 sentence description.
- Checks:
  1. Each one-liner is under 8 words, in the one-liner's voice, and says
     what the angle is about with no other context.
  2. Each description says what the seller can do, in plain words.
  3. Every claim is true in today's app. Nothing says "one click" (the
     Scorecard → roleplay hand-off isn't one click yet), and there's no
     before/after number.
  4. The four read as one story: finds, rehearses, proves, prepares.
     No day is named on #3.
Status: **done** (`docs/core-features/04-copy.md`).

### Phase 5: The section on the page (next item)
- Add the four angles to `presentation/site/` under the hero, in the same
  night look as the page and the film.
- Checks: the page loads with no missing files, the copy matches
  `04-copy.md` word for word, and it reads well on a 13" laptop and a phone.
Status: **done**. Under the film: the heading *Find it. Rehearse it.
Prove it. Be ready.*, then one row per angle (name, one-liner,
description, visual). Each visual sits on the side its pane bleeds to,
so the rows alternate. They stack on a phone. The server serves the PNGs from
`presentation/core-features/` at `/features/`. `node presentation/site/check.mjs`
(with the site running) checks every request and saves laptop and phone shots
to `presentation/site/debug/`.

## Live status
- 2026-12-02: phases 1–4 done. Copy in `docs/core-features/04-copy.md`.
- 2026-12-02: phase 5 done. The section is live on `npm run site`.
