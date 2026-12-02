# Loop video: v2 (night, calm camera, training story)

Feature **f-presentation-loop-video-5** ("Presentation: Loop video").
Lead: Steve (concept, story, bar). Capture and build: Shutter.

## Why v2
The user watched v1 (`0e2eeb5`) and said it isn't good:
1. Too bright. **v2 is night mode end to end.**
2. The camera zoomed out and back in on nearly every cut, which felt like a
   hallucination. **v2's camera is locked off, with exactly two deliberate
   zooms and never a zoom out.**
3. It toured features. **v2 tells one story: the training experience.**
4. It needs to be an ad. **v2 carries bold, Apple-style words** (cards and
   supers, five words max).

## Goal
A seamless 30-second loop (`.mov`, silent) that makes a salesperson think
"I could rehearse my next call with the real client."

**The line:** *Every call becomes practice.*

**Story:** a call didn't close → drop it in → transcript → what must be
trained → **Take it to training** → pick a card → live roleplay with an AI
playing Peter Ondrus → close rate 31% → 48% → ask the coach about Zdenek →
end card.

The shot list is `docs/loop-video/STORYBOARD.md` (v2). Where this file and
the storyboard differ, the storyboard wins.

## Phases

### Phase 1: Concept, storyboard, roadmap (Steve)
- Rewrite the concept, shot list, timing, words, camera rules and fixtures.
Status: **done** (2026-12-02).

### Phase 2: Night rig (Shutter)
- Switch the capture to dark (`colorScheme: 'dark'`), viewport 1280×720
  at `deviceScaleFactor: 3` (storyboard §3).
- Update the fixtures (storyboard §8, items marked **new**): the Close row
  expansion, training session `Close drill — Peter Ondrus` with the four
  roleplay messages, the Coach chat about Zdenek.
- Capture the real screens: Performance Review list (before and after the
  drop), Transcript, Scorecard, ChatRoleplaySession (one still per message
  state, plus composer typing states and thinking dots), the floating AI
  Assistant over the Progress view.
- Done when: every real screen in the storyboard renders dark, in its
  exact state, with one command.

### Phase 3: Simulated screens (Shutter)
- Build the three **SIM** pieces as HTML using the app's dark tokens, Geist
  and the real components' styles (reuse the app's CSS modules where you
  can, never eyeball it):
  1. the *What to train* block + **Take it to training** button (shot 4–5),
  2. the training card picker from `DisciplinePicker`'s look (shot 6),
  3. the Progress view with rounds, the 48% stat and the line chart (shot 9),
  plus the small "Next step booked" marker (shot 8).
- Done when: Steve can't tell the SIM stills from the real ones side by side.

### Phase 4: Compose and export (Shutter)
- Rework `rig/compose.html`: black stage, the fixed 1536×864 window, cards
  and supers (storyboard §3), the locked camera with only Z1 and Z2 (§4),
  cursor, black-to-black seam, end card.
- Delete every v1 camera move. Don't tune them down; remove them.
- Export ProRes master (`build/`) + committed H.264 `.mov`.
- Done when: it passes storyboard §9.

### Phase 5: Review (Steve)
- Five loops, full screen, muted, on a 13" laptop and a large screen. Check
  every word, every frame, the two zooms, the seam.
- Send back with specific notes until it's right, then hand it to the user.

## Live status
- 2026-12-02: Phase 1 done. Storyboard v2 is ready for Shutter.
