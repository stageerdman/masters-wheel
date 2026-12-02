# The biggest value Master's Wheel gives its users

Author: Columbo (Magic UX). For Steve, to write the main-page one-liner (feature f-presentation-one-liner-5).
Built from: `docs/performance-review-redesign/01-research.md`, `docs/victory-wall/01-research.md`, `docs/cloud-status-icon/01-research.md` (upload research), `docs/loop-video/STORYBOARD.md` (the story the user approved), and the app itself (`src-tauri/src/roleplay.rs`, Scorecard, Training Room, Agents).
**Honest note:** none of this comes from watching real users. It comes from the team's earlier research, which is reasoned too. Assumptions are marked (A).

## Who the user is
A salesperson, coach or consultant who works alone or in a small team. They record their own client calls and review them on a MacBook. They are paid on results, and their skill is the product. No manager listens to their calls, and no one coaches them on their real clients.

## Their painful problem
**They lose a deal, and they know they'll lose the next one the same way.**
- The recording exists, but nobody ever plays it back. Right after the call they are tired and stinging, and finding the minute where it went wrong means scrubbing through an hour of video (Performance Review research: the job is "learn from a call while I still remember it").
- Even when they spot the miss, there's nowhere safe to practise the fix. The next try at it is on a live client, with real money at stake (loop video storyboard: "nobody practises on real clients").
- Every AI tool they've seen grades them on gaps. Nothing shows them what they already do well, so feedback feels like a report card, not a coach (Victory Wall research).

## The single biggest change
**The call you lost stops being a bad memory and becomes your next practice round, with that same client.**
Before: a lost call is a sting, then it's forgotten, and the mistake comes back. After: drop it in, see the one moment that cost the deal, rehearse that moment against an AI that pushes back like that client, and go into the next call already having won it once.
In the team's words (the line the user approved for the loop video): ***Every call becomes practice.***

## Top 3 values, ranked

| # | Value | One line of evidence |
|---|---|---|
| 1 | **A second chance with the same client.** You rehearse the exact moment you lost, against an AI that plays that client. | It's the one thing no call recorder does, and the user picked this story for the loop video over a feature tour: "Same client. Second chance." (`docs/loop-video/STORYBOARD.md` §0, §1). Chat Roleplay is real in `roleplay.rs`. |
| 2 | **It finds the miss for you.** Drop in a call and it reads every word and points to the moment that mattered, with a timestamp that jumps there. | "Rewatch a moment" scored 8/8 and "read the scorecard" 8/7 in our Performance Review research. People hire the screen to "learn from a call while I still remember it". The Scorecard row says *where* (e.g. "Close · Poor · 38:10"). |
| 3 | **Proof you're getting better** (your wins in your own words, and a rising close rate). | "Extract wins right after a call" scored 9/8 in the Victory Wall research. It's the only view that shows what went *right*. "Am I getting better?" scored 7/5 in Performance Review research and is still unanswered there today (A). |

Not top 3, but quietly expected: **it's private and local**. Calls stay on the Mac, with an optional OneDrive backup. It's a reason to trust the app, not a reason to buy it ("the resting icon is a promise", upload research).

## For Steve: what the one-liner must carry
- **The turn from loss to practice.** The pain (a lost call) and the change (practising it) in one breath. "Every call becomes practice." already does this.
- **Avoid "AI-powered call analysis".** That's what every competitor (Gong, Fathom) says. It names the tool, not the change in the user's life.
- **Don't overclaim results.** The 31% → 48% close rate in the video is marked "Illustrative data". The one-liner must not promise a number.

## Open questions
1. Is the buyer the seller themselves or a coach who trains sellers? Our research assumes the seller (A). If it's the coach, value #3 ("proof of progress") may move to #1.
2. Is "practise with that same client" true enough today? Chat Roleplay exists, but the loop's "Take it to training" button (the one-click step from Scorecard to drill) is simulated in the video (**SIM**). If the main page promises it, the app should do it in one click.
