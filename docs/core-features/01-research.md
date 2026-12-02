# Core features: challenging the user's four (research)

Author: Columbo (Magic UX). Presentation step 4: 3–5 core features, Apple-style.
Built from: `docs/one-liner/01-biggest-value.md`, `docs/one-liner/02-one-liner.md`, `docs/performance-review-redesign/01-research.md`, `docs/victory-wall/01-research.md`, `docs/loop-video/STORYBOARD.md`, and the app itself: `src/lib/statistics/index.ts`, `src/elements/TrainingRoom/**` (`ChatRoleplaySession` carries a `sourceRecordId`), `src-tauri/src/roleplay.rs`, `src-tauri/src/knowledge/prompt.rs` and `src-tauri/src/mcp/**` (the coach's tools for reading calls and training sessions).
**Honest note:** I didn't watch any real users. The scores are reasoned guesses, built on the team's earlier research. Assumptions are marked (A).

## Summary
All four of the user's ideas pass the test *"Every call becomes practice."* None of them is a stray feature. Each one is a step in a single loop: **find the miss → practise it with that client → see it in your real numbers → ask the coach if you're ready.** That's also the order of the loop video the user approved.

So the story is stronger as **four angles of one core feature (the practice loop)** than as four separate features. I'm keeping all four, in loop order. Two of them need a different framing:
- **"AI Coach chat"** is the weakest as a feature. "Chat with AI" is everywhere now. It earns its place only as *the coach who has heard every one of your calls*. If the story has to shrink to three, this is the one to fold in.
- **"Real numbers in statistics"** is a promise of honesty, not a screen. It earns its place as *proof from your own outcomes, not a demo number*. It must never promise a result (Columbo's gate from the one-liner).

## Format decision: one core feature with four angles

**Decision: one core feature, the practice loop, told as four angles in story order.**

Why:
1. **The one-liner is a single change, not a list.** "Every call becomes practice" describes one habit. Four separate features would turn it back into a feature tour, which is exactly why the user rejected loop video v1 ("Wrong story. v1 was a tour of features", STORYBOARD §0).
2. **No item stands alone well.** Call analysis alone is what Gong and Fathom sell ("AI call analysis" was cut on sight in the one-liner work). Training alone is generic AI roleplay. The stats alone are a CRM dashboard. The coach alone is ChatGPT. What makes them Master's Wheel is the hand-off between them: the miss you found becomes the drill, the drill feeds the numbers, and the coach reads all of it.
3. **The user's own moment is a loop.** A lost call on Tuesday, practice on Wednesday, the next call on Thursday. Each angle serves one moment in that week, so the audience can follow a single person through it.
4. **Apple does it this way.** One product idea, then three or four "and it…" beats, each with its own wow. Merlin can give each angle its own wow without breaking the single story.

Trade-off: if one angle is weak on stage, it drags the others down with it. That's why the coach is framed carefully (see the pick) and why the "Take it to training" hand-off has to be real (open question 1).

## Behaviour table: the user's four, scored
L = likelihood, F = frequency (1–10). Sorted by combined score.

| # | User's idea | The job they hire it for | The behaviour behind it | L | F | Reason |
|---|---|---|---|---|---|---|
| 1 | **Call analysis** | "Show me where this call went wrong while I still remember it." | Drop the call in right after hanging up, open the Scorecard, click the weak row's timestamp, rewatch the moment. | 9 | 8 | It's the way into the app: every call starts here. It matches "Rewatch a moment" (8/8) and "Read the scorecard" (8/7) from the Performance Review research. |
| 2 | **Training with a client** | "Let me try that moment again before it costs me another deal." | Right after a lost or shaky call (or the evening before the next one), start a Chat Roleplay where an AI plays that client, and redo the part that slipped. | 7 | 6 | It's the hero and the one thing no call recorder does. I scored it lower than its value on purpose: roleplay takes 10–15 minutes of effort and is "the most dreaded sales training activity" (see sources), so people will do it after the calls that hurt, not after every call. When unsure, I take the lower score. |
| 3 | **Real numbers in statistics** | "Tell me honestly if I'm getting better and if this is worth my time." | A weekly glance (Friday or Sunday) at the close rate in the Analytics panel, filtered to real calls only, compared with last month. | 7 | 5 | It's the same as "Am I getting better?" (7/5) in the Performance Review research. It's a weekly check, not a daily one. The numbers are real today: `realCloseRate` counts only closed vs failed calls the user marked themselves. |
| 4 | **Chatting with the AI Coach** | "Help me get ready for the next call, using everything you know about my calls." | Ten minutes before a follow-up, ask the Coach "Am I ready for Zdenek?" or "How did I handle price last time?". The Coach looks up the calls and training sessions itself (MCP tools). | 7 | 5 | It's useful before every important call, but people already have a general AI chat for open questions. They'll come here only when the answer needs *their* calls. "Borrow your own lines before a similar call" scored 7/7 in the Victory Wall research. I lowered F because the Coach is one of several ways to do that. |

### Watch out (could break trust)
- **Analysis that only grades gaps.** If every angle points at mistakes, it feels like a report card, and the user stops opening it after a loss. The loop needs to show what went right too (Victory Wall). That's a tone rule, not a fifth item.
- **A "Take it to training" hand-off that isn't real.** In the video, the click from the Scorecard into the drill is a simulation (SIM). If the presentation shows it as one click and the app needs five, the first try breaks trust in the whole loop.
- **Numbers that overclaim.** The video's 31% → 48% is illustrative. A solo seller with eight deals a month will see jumpy percentages, and a small sample can make training look useless or magic. Real numbers must look honest, with a count next to the percentage (A).
- **A Coach that guesses.** If "Am I ready?" gets a confident yes that isn't backed by real calls, the Coach becomes flattery. The prompt already forbids invented record ids. The presentation must show the Coach quoting a real call.

## Final pick, in story order
One core feature: **the practice loop**. Four angles:

| # | Working name | Why it earns its place | The user moment it serves |
|---|---|---|---|
| 1 | **Find the miss** (from: Call analysis) | It turns an hour of recording nobody rewatches into the one moment that cost the deal, with a timestamp that jumps there. Without it there's nothing to practise. | Tuesday, 11:40. The call ended ten minutes ago without a next step. The seller is still stinging and wants to know where it slipped before the memory fades. |
| 2 | **Same client, second chance** (from: Training with a client) | It's the one thing no call recorder does: rehearse that exact moment against an AI that pushes back like that client. This is the heart of "every call becomes practice". | The same evening, or the morning before the follow-up. Alone at the desk, with no manager to roleplay with. "Let me get this right before it's real money again." |
| 3 | **Proof in your real numbers** (from: Real numbers in statistics) | It answers "is this working?" with the user's own outcomes, not a demo number. That turns practice from a nice idea into a habit worth keeping. | Friday afternoon, the weekly look back. Calm, a bit anxious about the month: "Am I actually closing more?" |
| 4 | **A coach who's heard every call** (from: Chatting with the AI Coach) | It closes the loop forward: it reads your calls and your practice rounds and tells you if you're ready for the next one, so the practice turns into confidence in the next call. | Thursday, ten minutes before the next call. A little nervous: "Am I ready for Zdenek? What did I say about price last time?" |

Story in one breath: *it finds the miss → you practise it with that same client → your real numbers show it → the coach tells you you're ready.* (It's the order of STORYBOARD §1, so the page and the film tell the same story.)

## Dropped / merged
- **Nothing is dropped.** All four of the user's ideas are kept, as angles of one feature rather than four separate features (see the format decision).
- **All four merged under one roof: "the practice loop".** Reason: each one alone is a commodity (call analysis, roleplay, a dashboard, an AI chat). Together, in order, they're the product.
- **"Call analysis" renamed to "Find the miss".** "AI call analysis" is what Gong and Fathom say, and the one-liner work cut it on sight. The name has to say what it does for the user, not what the tool is.
- **"Chatting with the AI Coach" reframed as "a coach who's heard every call".** "Chat with AI" alone doesn't earn a slot in 2026. The angle is that it already knows your calls. **First to fold in** if the story must shrink to three: it can become the last line of angle 3 ("…and ask the coach if you're ready").
- **"Real numbers in statistics" reframed as proof, not a stats screen.** The word "real" is the value (honest, your own outcomes). The statistics grid is just where it lives.
- **Not added: Victory Wall, Voice/Frame drills, Mindset Shifting, private and local storage.** These are real parts of the app but aren't on the user's list. The Victory Wall serves a different job (celebrating, not practising), and the video cut it for that reason. Private and local is a trust line for the page footer, not a core feature.

## Open questions
1. **Is "Take it to training" real yet?** The hand-off from a Scorecard miss to a Chat Roleplay with that client is simulated in the video. `ChatRoleplaySession` has a `sourceRecordId`, so a roleplay can be tied to a call, but I didn't confirm a one-click path from the Scorecard. If the presentation shows one click, the app must do it in one click.
2. **Can the numbers show practice paying off?** Today the statistics give a real close rate for a date range, with training sessions filtered out. There's no view over time and no "started training" marker (the video's chart is a simulation). Does angle 3 show a before/after the app can produce today, or just "your real close rate"?
3. **Who's in the audience: sellers or coaches who train sellers?** It's an assumption carried over from the one-liner (A: sellers). If it's coaches, angle 3 (proof) and angle 4 (the coach) may move up.
4. **Three or four on stage?** Four fits the loop and the film. If the presentation wants three, fold angle 4 into angle 3. The user decides, and Eraser should flag it if the slides feel long.

## Sources
- The team's research and the app's code, listed at the top.
- Mindtickle, [AI sales role play: complete guide](https://www.mindtickle.com/blog/ai-sales-role-play-complete-guide/): reps practise 4–6 times before submitting a roleplay (vendor claim, not independent data).
- [Roleplay in sales: why your team hates it](https://dev.to/anatolii_lavryk_463472d03/roleplay-in-sales-why-your-team-hates-it-and-how-al-fixes-it-53ge): roleplay is widely dreaded, which is why I scored the likelihood of training lower than its value.
- Forrester, [AI role play is the new pitching machine](https://www.forrester.com/blogs/stop-running-batting-practice-in-sales-ai-role-play-is-the-new-pitching-machine/): AI roleplay as on-demand practice without a partner.
- I found no independent data on how often solo sellers use AI roleplay or AI coach chat. The frequencies above are reasoned estimates.
