# Victory Wall: how people will use it (research)

Author: Columbo (UX Detective). Feature: **f-add-victory-wall**. Roadmap: `updates/2026-12-01 VICTORY-WALL - OPEN/update v1.md`.
Sources: `src/elements/MainMenu/**` (the Analytics menu item and `AnalyticsPanel`), `src/elements/PerformanceReview/**` (`PerformanceReview.script.ts`, `PerformanceReview.data.ts`, `children/Detail`), `src/elements/TextView`, `src/elements/QuestionAnalysis`, `src/lib/questionAnalysis/*`, `src/lib/records/index.ts`, `updates/2026-10-30 ANALYTICS - OPEN/*`, `updates/2026-11-10 QUESTION-ANALYSIS - OPEN/update v1.md`, `docs/performance-review-redesign/01-research.md`. Outside: Gong and Fathom help pages on call "snippets", "highlights" and "key moments".
I could not watch real users. Every score is a reasoned guess about the people this app serves: salespeople and coaches who review their own recorded calls on a Mac. **Assumptions are marked (A).**

## Summary
People will "hire" the Victory Wall for one job: **"show me what I did *right* on this call, in my own words, so I can do it again and feel good about it."** Today every AI view of a call (Scorecard, Question Analysis) points at gaps. The Wall is the one view that collects proof of skill.

The most likely use is: just after a call (often a won one), open the session, run the extraction, and read 3–6 short win cards. Each card has a quote you can click to hear the moment again. The second most likely use is coming back before a hard call, to borrow your own best lines.

Three things decide whether it works:
1. **Trust in the quote.** The quote must be words actually said on the call, with a timestamp that jumps to that moment. One invented quote and the wall turns into flattery.
2. **"No wins" is a real answer, not an error.** Question Analysis today *throws* an error when it finds nothing. Wins must not copy that: a bad call with zero wins needs a kind, honest empty result.
3. **Same trigger as today, zero new places.** The user said "I trigger it like Analytics". See "How Analytics-style runs work today" below for exactly what that means here.

## How Analytics-style runs work today (what "trigger it like Analytics" means)
There are two things in the app called "analytics", and only one of them can be reused:

- **Main Menu → "Analytics"** (`MainMenu.tsx`, `MENU_ITEMS` id `"analytics"`). Clicking it toggles `SidePanel` open with `AnalyticsPanel`, a grid of statistics (`StatSpace`/`StatGrid`/`StatWidget`) computed live across *all* records. Nothing is "run" here and nothing is stored per session. It shows no results in the session Detail view. **It is not the pattern to reuse for extracting wins.**
- **The per-session AI analyses in the session Detail view.** This is the "run it, then see results in Detail" pattern. Question Analysis is the closest twin. How it works:
  1. In Performance Review, pick a session. In the Detail pane, pick the **"QA" bookmark** on the `SplitRail` (`CONTENT_KIND_META.questions`).
  2. `TextView` renders `QuestionAnalysis`. With no data yet, its empty state shows one button: **"Generate Question Analysis"**.
  3. The click calls `onGenerateQuestionAnalysis` → `generateQuestionAnalysis(selectedId)` in `PerformanceReview.script.ts`. That checks there is a transcript (if not, a native "No transcript yet" info dialog), sets `isGenerating`, clears the old error, and calls `src/lib/questionAnalysis/generate.ts` (one `run_claude_once` call, `haiku`/`low`, labeled-line reply).
  4. On success: the result goes into state and is written to `question_analysis.json` in the record folder (`writeQuestionAnalysis`). On failure: the message goes into `questionAnalysisError` and the card shows it with **"Try again"**.
  5. Results show as a list of rows in that same Detail card. Each row's timestamp calls `onSeek` → `seekTranscript`, which jumps the video.

  Scorecard and Client Card use the same shape. (Scorecard also has a second trigger in the header `ActionIsland`. Our principle "one place per action" says the Victory Wall must **not** get a header button.)

**Working assumption (A):** "trigger it like Analytics" means this per-session Detail pattern. The wins trigger is a **Victory Wall bookmark on the Detail `SplitRail`**: a new `ContentKind` next to QA/CC/SC/TR whose empty state has one "extract wins" button, wired exactly like `generateQuestionAnalysis`. No Main Menu item, no header button, no right-click menu. This is the only reading where "my wins appear on the wall" can be about one call. Open question 1 checks this with the user.

## Working definition of a win
A **win** is one short moment on the call where the **salesperson** (never the prospect) did something skillful that moved the conversation forward. It is not "the call went well" or a summary. It is a specific moment you could point to on the recording.

Every win has exactly four parts (plus an id):

| Part | What it is | Rule |
|---|---|---|
| **type** | The kind of moment, from a fixed short list (below) | Exactly one per win |
| **quote** | The salesperson's own words at that moment | Taken word for word from the transcript, lightly trimmed (an "…" is allowed). Never translated: same language as the call. Never paraphrased. |
| **timestamp** | Seconds into the call where the quote starts (`timestampSec`) | Taken from the transcript's `[mm:ss]` line. `null` if it can't be placed; then the card can't jump. |
| **why** | One plain sentence on why it was good | Names the skill and the effect ("Named the price worry before they did, so it never became an objection"). No generic praise like "Great job!". |

Starting list of moment types (A, kept short on purpose. Merlin and Jony may rename them, but should not grow the list for the MVP):
- **Great question**: an open, specific question that uncovered real need, pain or budget.
- **Objection handled**: a concern was raised and the answer settled it.
- **Strong close**: a clear ask for the next step or the deal, and it landed.
- **Rapport**: a genuine human moment that warmed the call up.
- **Value made clear**: the offer was tied to the prospect's own words or situation.
- **Active listening**: summarised or mirrored the prospect back accurately, and they confirmed.
- **Next step locked**: a concrete date, time or action was agreed.

Not a win: filler, a check-in like "does that make sense?", anything said by the prospect, a moment that was fine but changed nothing. **Zero wins is a valid result.**

Data shape the team codes against (Jony's brief): `Win { id, type, quote, timestampSec, why }`, stored per session (a `victory_wall.json` beside `question_analysis.json`, A) with `generatedAt`, plus a run status (not run / running / done / failed) the same way Question Analysis keeps `isGenerating` and `error`.

## Scope
**In (MVP):**
- One session at a time. Extract wins from that session's transcript and show them as a Victory Wall category in that session's Detail view.
- The trigger (the same as Question Analysis), all states (not run, running, wins, no wins, error, re-run), clicking a timestamp to jump to the moment, and saving the result.

**Out (and why):**
- **A wall across all sessions** ("all my wins this month"). This is the most likely *next* wish (behaviour 9), but it needs a new place. That might be a widget in the Analytics grid, which is a separate design question. MVP first proves single-call wins are trusted.
- **Editing, deleting or pinning single wins, or adding your own.** These are likely later, but they add controls. MVP: re-run is the only way to change the list.
- **Sharing or exporting a win** (to a manager, Slack, a clip). People do this in Gong (snippets) but this app is local-first and has no sharing.
- **Wins in the AI Assistant/Agents over MCP.** Easy later, using the same pattern as `questions` in `get_performance_review`. Not needed to see wins.
- **Auto-running after transcription.** It's tempting, but it costs a `claude` call per session and goes against the opt-in pattern every other analysis uses.
- **Streaks, badges and counts across calls.** That's gamification, which belongs with the cross-session wall.

## Who and when
- **The seller right after a won call (main user, A):** at their desk, minutes after hanging up, still buzzing. They want the good feeling made concrete.
- **The seller after a lost or flat call:** low mood. They want to know if anything went right. This is where the Wall can be most valuable, and where false praise does the most harm.
- **The seller before a hard call:** 10 minutes before a follow-up or a call like one they lost before. In a hurry, wants their own best lines.
- **The weekly self-reviewer or coach:** Friday or Sunday, calm, going through several sessions. Compares what went right across calls.
- **The new seller (beginner):** doesn't yet know what "good" sounds like. Reads the "why" lines to learn.
- Mac laptop at a desk. Never a phone.

## Behaviour table
Sorted by combined score. L = likelihood, F = frequency (1–10).

| # | Behaviour | L | F | Reason |
|---|---|---|---|---|
| 1 | **Extract wins right after a call** | 9 | 8 | It's the moment of highest emotion and freshest memory, and the same "generate after upload" habit people already have with QA/Scorecard. About once per call. |
| 2 | **Read the wins and replay the moment** (click timestamp) | 9 | 8 | A quote without the voice is half the reward. The jump-to-moment habit already exists from Question Analysis and Scorecard rows. |
| 3 | **Check whether a quote is real** (does the jump match the words?) | 8 | 7 | Seller-literate users distrust AI flattery (A). The first few runs get checked hard, then less. If the first check fails, trust is lost for good. |
| 4 | **Look for wins after a bad or lost call** | 8 | 7 | Lost calls are common. People reach for comfort, and this is the only AI view that gives it. |
| 5 | **Re-open an already-extracted wall** (no re-run) | 8 | 7 | Revisiting is cheaper than re-running. Seeing saved wins instantly is expected, just like saved QA. |
| 6 | **Borrow your own lines before a similar call** | 7 | 7 | High value, and it's why wins have types: "how did I handle the price objection last time?" Today that means opening sessions one by one (cross-session is out of scope). |
| 7 | **Re-run extraction** (felt too few, too generic, or wrong) | 7 | 5 | Happens with any AI output. Lower F: most people accept the first result. Must say clearly what happens to the old wins. |
| 8 | **Try to extract with no transcript yet** | 7 | 4 | Common straight after upload, before the transcript finishes. Already handled the same way for QA ("No transcript yet"). |
| 9 | **Want a wall across all calls** ("my best moments this month") | 8 | 3 | People will ask for it, but it's out of MVP. F is low because it's a weekly wish, not a per-call action. Kept as an open question. |
| 10 | **Show a win to a manager or colleague** (screen-share) | 5 | 3 | Done in Gong via snippets. Here only by screen-share. This is why the cards must read well to a stranger. |
| 11 | **Use the "why" lines to learn what good looks like** (beginner) | 6 | 4 | Real for new sellers (A). Mostly reading behaviour 2 more slowly. |
| 12 | **Open the Wall while extraction is running and leave** | 6 | 4 | AI takes about a minute, so people switch to another session or view. The result must be waiting when they come back. |
| 13 | **Extract wins on a training/role-play session** | 4 | 3 | Training records exist (`state: "training"`). Harmless, and fine to allow. |

**Watch out (low score, but could break trust or cause harm):**
- **Invented or misattributed quotes.** The prospect's words shown as the seller's win, or words never said. This breaks the whole wall. *Mitigation for the build:* quote from the transcript, seller only, same language, and a clickable timestamp so the user can check.
- **Praise for manipulation.** A pushy or misleading line labelled "Strong close". This turns the wall into a coach of bad habits. The prompt's idea of a win should reward moves that help the client, not pressure.
- **Losing old wins silently on re-run.** If a re-run finds fewer wins, the user loses ones they liked. Keep the old wins visible until the new run succeeds (as QA does: "Regenerating…" over the old list). On failure, keep the old ones.
- **"No wins" shown as an error.** This copies `generateQuestionAnalysis`'s "found nothing → throw". After a bad call it reads as "the app broke" or, worse, "you're hopeless".
- **Private client words on screen when sharing.** Quotes can name the client and their numbers. Keep the MVP local only and add no export.

## Deep dives

### 1. Extract wins right after a call (L9 F8)
- **The moment:** a weekday at 11:40, at the desk, Mac laptop. The Zoom call ended 10 minutes ago, the recording is uploaded and the transcript just finished.
- **The trigger:** "I think that went well. I want to see it." Or the outcome was just set to Closed.
- **Thoughts:** "Where's the wins thing? Same place as the questions, right?" … "Did it catch the bit where I turned the price thing around?"
- **Emotions:** before, buzzing and a bit proud. During, impatient (a minute feels long when you're excited). After, either a warm "yes, that's me" or a let-down if the wins are generic.
- **Expectations:** the Victory Wall sits beside the other bookmarks in Detail and one click starts it. From a selected session: about 2 clicks (bookmark, then button). A clear "working on it" with a realistic time ("can take a minute", the same as QA). 3–6 wins, not 20.
- **Success:** "It found the moment I was proud of, *and* one I didn't notice."
- **Friction and fears:** a second place to trigger it (header, menu) causes confusion about which one to use. A spinner with no end. Generic wins ("Good rapport throughout"). Wins in English when the call was in Dutch.
- **Product insight:** reuse the QA trigger exactly. Keep the "This can take a minute." honesty. Ask for few, specific wins, each tied to a quote and timestamp. Same language as the call.

### 2. Read the wins and replay the moment (L9 F8)
- **The moment:** straight after #1, or later the same day when showing a colleague.
- **The trigger:** a quote catches the eye: "Did I really say it like that?"
- **Thoughts:** "Let me hear how it sounded." … "Oh, the pause before the price. Nice."
- **Emotions:** curiosity, then pride. Hearing your own voice can also feel awkward (A).
- **Expectations:** clicking the timestamp jumps the video to the quote, the same way QA rows already do (`onSeek` → `seekTranscript`). The video plays from a second or two *before* the quote, so the moment has context. (This is an open question: today's seek goes to the exact second.)
- **Success:** quote, voice and video all line up. It feels like a highlight reel of yourself.
- **Friction and fears:** a timestamp that lands 30 seconds off. A card without a timestamp that looks clickable but isn't.
- **Product insight:** the timestamp is the bridge to trust and emotion. It's a must-have, not a nice-to-have. A `null` timestamp must look clearly unclickable.

### 3. Check whether a quote is real (L8 F7)
- **The moment:** the first two or three times anyone uses the Wall.
- **The trigger:** a win that sounds too polished: "I don't think I said it that well."
- **Thoughts:** "Is this AI making stuff up to make me feel good?"
- **Emotions:** suspicion. Relief if it checks out. Lasting distrust (and they stop opening the wall) if it doesn't.
- **Expectations:** the quote is the transcript's words, and the jump proves it.
- **Success:** "It's exactly what I said." From then on they trust the wall without checking.
- **Friction and fears:** cleaned-up paraphrase passed off as a quote. The prospect's words credited to the seller.
- **Product insight:** don't "clean up" the quote. That's the opposite of Question Analysis, which rewrites questions on purpose. Shorten only with "…". Tests should check that every quote appears in the transcript.

### 4. Look for wins after a bad or lost call (L8 F7)
- **The moment:** late afternoon. The prospect said no, and the outcome was set to Failed.
- **The trigger:** "Was it all bad?" Partly comfort, partly wanting to learn.
- **Thoughts:** "Just tell me one thing I did right." … "If it says 'Strong close' on this one I'll know it's lying."
- **Emotions:** low, defensive, tired. Very sensitive to tone.
- **Expectations:** honest, smaller wins (one or two, maybe "Great question" or "Rapport"), with no cheerful fireworks. If there's truly nothing: a calm, kind "no clear wins this time" state, not an error.
- **Success:** "OK, that question about their team size was genuinely good. I'll keep that."
- **Friction and fears:** flattery, celebration effects that feel mocking, or a red error screen when nothing was found.
- **Product insight:** "no wins" needs its own state with kind, plain copy, separate from "error". Any magic (Merlin) must stay quiet when there are 0–1 wins. A win must be earned, never padded to hit a count.

### 5. Re-open an already-extracted wall (L8 F7)
- **The moment:** days later, opening that session again from the list.
- **The trigger:** remembering "there was a good line in that call".
- **Thoughts:** "It's still there, right? I don't have to wait again?"
- **Emotions:** calm and expectant.
- **Expectations:** saved wins show instantly, loaded from the record folder like `question_analysis.json`. Any first-time reveal animation doesn't replay (Merlin's brief: "plays once").
- **Success:** instant and identical to last time.
- **Friction and fears:** the wall is empty again, asking to re-run. The animation replays every visit and gets old.
- **Product insight:** save the result per session and load it lazily when the session is selected (same as `readQuestionAnalysis`). The "seen the reveal" state must be stored somewhere too: per session, in the saved result or locally (A, Jony/Merlin decide).

### 6. Borrow your own lines before a similar call (L7 F7)
- **The moment:** 10 minutes before a follow-up or a call with a similar client, at the desk, a little nervous.
- **The trigger:** "How did I handle 'it's too expensive' with that other client?"
- **Thoughts:** "Which call was that… it's in the wins somewhere."
- **Emotions:** pressure, then confidence once the line is found.
- **Expectations:** scan by **type** (look for "Objection handled") and read the quote in a second or two.
- **Success:** they walk into the call with their own proven sentence.
- **Friction and fears:** they have to open many sessions one by one (true in the MVP). Types too vague to scan.
- **Product insight:** a clear type label/icon on each card is the main thing to scan by. This behaviour is the strongest argument for a later cross-session wall (open question 2), but in the MVP it only needs a clear type on each card.

## Key insights
1. **Reuse the Question Analysis trigger exactly.** A new bookmark on the Detail `SplitRail`, an empty state with one button, the same `isGenerating`/`error`/`onGenerate` props, and the same transcript guard. Not the Main Menu "Analytics" item, which is a cross-session stats panel and runs nothing.
2. **The quote must be real and checkable.** It should be verbatim, from the seller, in the call's language, with a timestamp that jumps. This is the main source of trust, and the main difference from Question Analysis, which paraphrases on purpose.
3. **"No wins" is a result, not an error.** Don't copy `generateQuestionAnalysis`'s throw on an empty result.
4. **Fewer, sharper wins beat many generic ones.** Aim for about 3–6, and never pad.
5. **Tone follows the call.** Celebrate a big win, and stay quiet and kind after a loss. Magic must scale down to 0–1 wins.
6. **Re-run never silently loses wins.** Keep the old wins visible while running and on failure. Replace them only on success.
7. **Type is what people scan by.** It needs to be visible at a glance on each card.

## Open questions
1. **Is "like Analytics" really the per-session Detail pattern** (the Question Analysis button)? Or did the user picture the Main Menu "Analytics" item? I assumed the Detail pattern because "my wins appear on the wall" is about one call and Analytics runs nothing per session. Columbo will check this with the user if the team disagrees.
2. **Cross-session wall:** later, as a widget in the Analytics grid, or its own screen? Out of MVP, but behaviours 6 and 9 will ask for it soon.
3. **Seek offset:** should the jump start 1–2 seconds before the quote for context? Today's `seekTranscript` goes to the exact second.
4. **Model:** use QA's cheap `haiku`/`low`, or the default model? Judging "why it was good" is a judgment call, which QA's own comments say needs more than a cheap mechanical extraction. I lean towards the default model. Uncle Bob and Eraser decide, weighing cost.
5. **Where "reveal seen" is stored** (for once-only magic): in `victory_wall.json` or local storage?
6. **Should the Victory Wall show for training/role-play sessions?** I assume yes, since it's harmless.

## Sources
- Gong, [Share, snip and embed a call](https://help.gong.io/docs/share-snip-and-embed-a-call): people clip single moments such as an objection or a strong demo.
- Gong, [Call sharing](https://www.gong.io/call-sharing): managers flag "winning behaviours" on snippets (vendor marketing).
- Fathom, [Fathom vs Gong](https://www.fathom.ai/gong): AI search surfaces "key moments" such as pricing objections (vendor marketing).
- [Gong forum thread: Fathom vs Gong summaries](https://visioneers.gong.io/gong-recordings-70/fathom-vs-gong-demo-summary-notes-970): one user found highlights too short and summaries too long, a hint that sharp, sectioned moments are valued.
- I found no independent data on how often sellers revisit "wins". The scores above are reasoned estimates.
