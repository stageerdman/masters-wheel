# One-liner: the main page's headline

Feature **f-presentation-one-liner-5** ("Presentation: One-liner").
Lead: Steve. Value research: Columbo (`docs/one-liner/01-biggest-value.md`).

## Goal
One short phrase on the presentation's main page that names the biggest
value Master's Wheel gives its users, lands an instant "aha", and shows the
big picture. No jargon, no promised numbers.

## Phases

### Phase 1: Biggest value (Columbo)
- Who the user is, their pain, the single biggest change, top 3 values.
Status: **done** (`docs/one-liner/01-biggest-value.md`).

### Phase 2: Candidates and the pick (Steve)
- Write 10+ candidate lines. Score each against five tests: names the
  biggest value, instant wow, big picture, one short phrase, no jargon.
  Add a sixth gate from the value note: true today, no overclaim.
- Pick a winner and two runners-up, with the reasons.
Status: **done** (`docs/one-liner/02-one-liner.md`).

### Phase 3: The main page (Steve)
- No presentation site existed yet. Build the smallest one that does the
  job: `presentation/site/` (one static `index.html`, its own copies of the
  Geist font and the medallion, and a tiny Node server that reads `PORT`).
- The page: medallion and wordmark, the one-liner as the headline, one
  supporting sentence, the 30 s loop video playing muted underneath.
  Night look, same tokens as the loop video, so the page and the film are
  one piece.
- Start it with `npm run site` (default port 3599).
- `.project`'s `run:` stays `npm run app:start`: Start still opens the app.
- Done when: the page loads with no missing file, the video plays and loops
  (including byte-range requests, which Safari needs), and the headline
  reads correctly on a 13" laptop and a phone.
Status: **done**.

### Phase 4: Report (Steve)
- File a short report: winner, runners-up, why.
Status: **done**.

## Live status
- 2026-12-02: all phases done. Winner: *Every call becomes practice.*
