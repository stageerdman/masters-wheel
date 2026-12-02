# Prototype realism: 01 research (Columbo)

What breaks the illusion in the clickable prototype, and where "Take it to training" belongs.
Inputs: `presentation/prototype/masters-wheel-prototype.html`, `dummy-data.js`, `runtime/ai.ts`,
`runtime/seed.ts` and `README.md`, read side by side with the real app's `src/` code.
Readers: Merlin (02-magic), Jony (03-ui-spec + SPEC), Eraser (04-review), Shutter (build).

## 1. Summary

The prototype looks exactly like the real app. It breaks the moment a viewer **does** something.
The three things every viewer tries first are all dead ends:

1. **Play the call.** No call has a video. The big media slot shows a bare "Upload video" button, and the
   upload modal can't take a file in a browser.
2. **Generate a scorecard or Victory Wall.** All four AI cards (Scorecard, Victory Wall, Question Analysis,
   Client Card) call `run_claude_once`. The prototype rejects that call, so the viewer sees a red line:
   *"Not available in the prototype: this runs the AI in the real app."*
3. **Read the whole call.** Marta's transcript has 12 lines, with a jump from 0:58 to 14:50 to 38:10.
   Jonas has 3 lines. The other four calls have one stock line, "Thanks for joining today."

There is also no bridge between a call and the Training Room. The drill "Close drill — Marta Kovac" is
already seeded, but nothing on Marta's call leads to it. **"Take it to training" belongs on the Scorecard,
on the open row of a weak criterion (rating 1 "poor" or 2 "good").** Section 6 explains why.

## 2. Scope

**In:** what a viewer does in their first 3 to 5 minutes with the prototype: the Performance Review list,
call detail, video, transcript, Scorecard, Victory Wall, Question Analysis, Client Card, the hand-off to
the Training Room, the drill, and the Coach.

**Out, and why:**
- Settings, Spaces, OneDrive storage, Agents editor: viewers rarely open them in a demo, and they already
  render. They are on the watch-out list only.
- Real upload, transcription and AI: the brief asks for a realistic *taste*, not the real engine.
- Phone layout: the app has none. The prototype scales the desktop view, which is fine.

**Viewer assumed (assumption, not verified with real viewers):** someone who got the link from the
presentation's "Try it yourself" button. That means a sales manager, a founder who sells, a rep, or an
investor. They are on a laptop, sometimes a phone, curious, with 3 to 5 minutes, and have never seen the
app. They hire the prototype for one job: **"Show me, with my own clicks, that this would make my calls
better."**

## 3. Inventory: what's missing, half-done or fake

Times are what a viewer will wait without feeling the app is broken. They come from what people expect
of similar tools (Gong, Fathom, Otter, Chorus, Zoom recordings): a video starts at once, AI summaries
show up "while you watch".

| # | Flow | Today in the prototype | Verdict | What the viewer expects to see | Wait they accept |
|---|------|------------------------|---------|--------------------------------|------------------|
| F1 | **Play an example call** | No `hero` file is seeded, so the media slot shows "Upload video". Clicking it opens a modal that can't work in a browser. | **Missing (worst gap)** | A poster frame of the call (two faces or a meeting window), a play button and a real duration (for example 38:12). Pressing play shows movement and sound, or at least moving captions. | Under 1 s to start. A spinner over 2 s reads as "broken". |
| F2 | **Video ↔ transcript in sync** | Clicking a transcript line calls seek on a `<video>` that doesn't exist, so nothing happens. | Missing | Clicking a line jumps the video there. While playing, the current line is highlighted and the list scrolls along. | Instant (under 200 ms). |
| F3 | **Full transcript** | Marta: 12 lines with big time gaps. Jonas: 3. The other four: 1 stock line. | **Half-done** | A full call: 60 to 120 lines for a 25 to 40 minute call, timestamps spread evenly, natural filler ("yeah, so…"), the client's name on their lines. Scrolling should feel like a real conversation. | Opens at once. Viewers scroll more than they read. |
| F4 | **Generate Scorecard** | Two cases. Calls without a scorecard show a "Generate Scorecard" button, which fails with "Not available in the prototype…". The real app shows "Generating scorecard… This can take a minute." | **Fake / dead end** | Press, see that work is happening in named steps (reading the transcript → scoring each criterion → writing the summary), then the five rows appear with ratings. | **6 to 12 s in total** is believable and doesn't bore. Over 15 s and a demo viewer leaves. The real app's "a minute" is too long for a prototype. |
| F5 | **Upload a transcript or video, then score it** | The upload modals open but can't read a file. Drag-drop needs Tauri. | Missing | Choose a file (or a "use a sample call" option), see progress, then the new call appears in the list and is ready to score. | Upload plus transcription: 8 to 15 s with visible progress stages. |
| F6 | **Victory Wall: pull out wins** | Marta has 3 seeded wins and Jonas 1. "Find wins" (generate) on any other call fails the same way as F4. The reveal animation in the real code (`revealIds`) only plays after a successful run, so viewers never see it. | **Half-done** | Press, wins "land" one by one as cards with a quote, a type icon and a "why". Clicking a win plays that clip (`clipStartSec` to `clipEndSec`). | 4 to 8 s, with the first card by about 4 s. |
| F7 | **Click a scorecard timestamp or win** | Seek works on the transcript only. There is no video to jump to. | Half-done | Video jumps to the moment and plays about 10 s. | Instant. |
| F8 | **Question Analysis / Client Card** | Seeded for Marta only. Generating them on other calls fails. | Half-done | Same generate-then-result pattern as F4, shorter. | 3 to 6 s. |
| F9 | **The other 4 calls** | Northwind, Elena Varga, Tomas Hruby and Brightline have no transcript (1 stock line), no scorecard, no wins and no video. | **Fake** | Every call in the list is a real-looking call. The outcome (closed, failed) should be visible in the transcript and scorecard. A lost call should show a weak close. | n/a |
| F10 | **Call titles and lengths** | All dates fall within 9 days. The list shows no lengths. Marta's last line sits at 38:10. Jonas is "only twenty minutes". | Half-done | Lengths that fit the call type (intro 15 to 20 min, discovery 30 to 45, demo 45 to 60, renewal 20 to 30, pricing 25 to 35), shown in the player. | n/a |
| F11 | **Take it to training** | Doesn't exist. The Close drill is seeded but not linked to any call or score. | **Missing** | See section 6. | |
| F12 | **Drill replies** | They cycle 3 canned lines regardless of what the viewer types, after a fixed 900 ms. | Half-done | Replies that roughly follow the thread, with a typing pause that grows with reply length. At the end, a short report: did you book the next step? | 1 to 2.5 s per reply. |
| F13 | **Coach replies** | 3 canned replies cycle. Streaming word by word works. | OK (minor) | When asked "how did I do on Marta", it mentions Marta. Already mostly true. | First word under 1 s. Already OK (500 ms). |
| F14 | **Generate transcript (from video)** | The modal opens, and ffprobe/ffmpeg can't run. | Missing (low priority) | Same staged progress as the real `TranscriptionProgress` (extracting → uploading → transcribing). | 8 to 15 s. |
| F15 | **Error text visible to viewers** | "Not available in the prototype: this runs the AI in the real app." shows up in red on 4 cards. | **Trust breaker** | Never see a red error in a sales demo. | |

## 4. Viewer behaviors, scored

Likelihood = how likely a viewer is to try it during a visit (1 to 10). Frequency = how often they do it
during that visit. Where I was unsure, I took the lower score.

| Behavior | L | F | Sum | Reason (L / F) |
|---|---|---|---|---|
| **Press play on the open call** | 10 | 8 | 18 | A call review tool means "watch the call". It's the biggest thing on screen. / They press play on each call they open. |
| **Open other calls in the list** | 9 | 8 | 17 | The list is the first thing in view, and people check that the demo isn't a single screen. / They click 3 to 5 rows. |
| **Generate a scorecard** | 9 | 6 | 15 | The pitch is about AI scoring, and a "Generate" button begs to be pressed. / Once or twice: on a fresh call, then maybe again to see if it changes. |
| **Click a scorecard row → read why → jump to the moment** | 8 | 7 | 15 | The rows are clickable and show a timestamp. / Most viewers open 2 to 3 rows. |
| **Scroll and skim the transcript** | 8 | 6 | 14 | "Is it really the whole call?" / Once per call opened. |
| **Look at the Victory Wall / find wins** | 7 | 6 | 13 | A positive, named panel. Managers love "what went well". / Once or twice per call. |
| **Click a transcript line to jump the video** | 7 | 6 | 13 | A standard move learned from Otter and Fathom. / A few clicks once it works. Lowered from 7/8 because it needs F1 first. |
| **Take a weak point to training** | 7 | 4 | 11 | The natural "so what?" after a poor score. Many will look for it (the presentation sells "review → practise"). / Once, maybe twice per visit. |
| **Run the drill: type 2 to 3 lines** | 6 | 5 | 11 | Only after they reach the Training Room. / A few turns each time. |
| **Ask the Coach a question** | 5 | 4 | 9 | It's a separate menu item and less visible. / 1 to 2 messages. |
| **Upload their own call** | 5 | 2 | 7 | Some will try "with my own call". Most know it's a demo. / Once, then they give up. |
| **Edit notes, title, amount, outcome** | 4 | 3 | 7 | Curious clicking. These fields already work. / Rarely. |
| **Open Settings / Spaces / Agents** | 3 | 2 | 5 | Exploring the edges. / Once. |

**Watch-out list (low score, but they could break trust):**
- **Seeing a red "Not available in the prototype" error** (F15). One sighting makes the whole demo feel fake. Must be gone everywhere.
- **The same scorecard after "regenerate".** If it looks identical, that's fine. A visibly random different score would undermine trust in the AI's judgement. Keep the results fixed per call.
- **A "done" or "saved" signal for something that didn't happen**, for example an upload that claims success. Principle: never signal done before it's true.
- **Real-looking names that belong to real people or companies.** All names must stay invented (the existing test already checks for no real user data).
- **The phone viewer** can't hover and has a tiny video. The play and seek paths must work by tap alone.
- **Reloading loses nothing / reloading resets everything.** Local storage keeps clicks, so a viewer who generated a scorecard then reloads should still see it. Don't make them wait again.

## 5. Deep dives (top behaviors)

### 5.1 Press play on the open call (10/8)
- **Moment:** first 20 seconds after the prototype loads. Laptop, usually right after the presentation, maybe in a meeting with a colleague watching.
- **Trigger:** the media area is the largest block on the call screen.
- **Thoughts:** *"Okay, so this is the call. Let me see it."* … *"Wait, there's no video?"*
- **Emotions:** curious → (today) puzzled, then a little let down: "so it's a mock-up".
- **Expectations:** a poster frame before they click, a duration in the controls, playback within 1 s. They don't need 38 real minutes. They need the first 30 to 60 s to look alive and seeking to land on something.
- **Success:** "It plays, and the line being spoken lights up in the transcript."
- **Friction and fears:** "Upload video" on an example call (it tells them the demo is empty), a black box, a duration of 0:12 on a "38 minute" call, a frozen frame.
- **Product insight:** every example call needs a playable video whose length matches its transcript. A short looping clip with a long "virtual" duration is fine **only if** seeking and the clock still behave. Easier and more honest: a generated "call recording" visual (two speaker tiles, the active speaker glowing, captions from the transcript) driven by a clock for the full call length. No sound is acceptable. Captions make it feel real. Jony and Shutter choose how.

### 5.2 Open other calls in the list (9/8)
- **Moment:** right after the first call. A quick scan.
- **Trigger:** "Is there more than one example?"
- **Thoughts:** *"Let me open the lost one, does it say why I lost?"*
- **Emotions:** testing, slightly sceptical.
- **Expectations:** each call is different: different client, length, outcome and weak spot.
- **Success:** the lost Tomas Hruby call shows a poor close and a weak objection score that explains the loss. The closed Northwind demo shows strong value.
- **Friction:** four calls with the same stock line "Thanks for joining today." The illusion ends right there.
- **Product insight:** all six calls need a full transcript, a video, a scorecard, wins and questions, and their stories must match their outcome. Leave **exactly one call un-scored** (Marta's, the newest one, unreviewed) so "Generate Scorecard" has a natural home. Other calls arrive already scored.

### 5.3 Generate a scorecard (9/6)
- **Moment:** after watching a bit of Marta's call. The Scorecard panel offers "Generate Scorecard".
- **Trigger:** "This is the AI part. Let's see it work."
- **Thoughts:** *"How long will this take? … Oh, it's reading the call … scoring discovery … nice."*
- **Emotions:** anticipation → mild suspense → delight when rows land, plus the urge to check one.
- **Expectations:** visible named steps, not just a spinner. Done in under about 12 s. The result matches what they just heard on the call.
- **Success:** the rows appear one by one with ratings, and the summary line ends it. They click the red "poor" row first.
- **Friction and fears:** a red error (today), a wait over 15 s, a spinner with no words, a result that doesn't match the transcript, a score that changes on reload.
- **Product insight:** fake the timing, not the content. Use the real `Scorecard` element states (empty → generating → result) with a scripted 6 to 12 s run, then reveal the seeded result. Steps should name real work: reading the transcript, scoring each of the 5 criteria, writing the summary. Merlin names them. Keep the summary filled in. Today it is `""` for Marta, so the end of the result looks unfinished.

### 5.4 Click a scorecard row → read why → jump to the moment (8/7)
- **Moment:** right after the scorecard appears.
- **Trigger:** "Why only 'poor' on Close?"
- **Thoughts:** *"Show me where I messed up."*
- **Emotions:** a small sting at the "poor" rating, then curiosity: "is it right?"
- **Expectations:** the reasoning in one plain sentence, a timestamp, and the video and transcript jumping to that spot.
- **Success:** they hear the weak line and agree with the judgement. **This is the exact moment they want to fix it**, which is where Take it to training comes from (section 6).
- **Friction:** a timestamp that seeks nothing (today), or reasoning that quotes a line missing from the transcript.
- **Product insight:** every `at` timestamp in a scorecard, win or question must point at a real transcript line, and the video must seek there. (Today Marta's close points at 38:10, "Great talking, Marta. I'll send over the summary.", which is good. It just needs the lines around it.)

### 5.5 Scroll and skim the transcript (8/6)
- **Moment:** while the video plays, or instead of watching.
- **Trigger:** "Is this the whole call or a snippet?"
- **Expectations:** a long, natural transcript with even timestamps, speaker names, and the active line following the video.
- **Friction:** 12 lines for a 38-minute call, gaps of 14 minutes.
- **Product insight:** about 2 to 3 lines per minute of call, so 70 to 110 lines for 30 to 40 minutes. The lines that scorecards and wins point at must be in there verbatim.

### 5.6 Look at / generate the Victory Wall (7/6)
- **Moment:** after the scorecard, often as relief after seeing "poor".
- **Trigger:** "What did I do right?"
- **Expectations:** cards with the quote, an icon, a why, and a click that plays the clip.
- **Success:** wins land one at a time (the real app already has a reveal animation, so the prototype must trigger it). It feels like a small celebration.
- **Friction:** today's red error on calls without wins, and no clip playback.
- **Product insight:** give Marta's call an un-run wall too, so the viewer can watch the wins arrive. Every other call has its wall already filled in. Clip playback = seek to `clipStartSec` and play to `clipEndSec`.

## 6. "Take it to training": when, what, where

**When the urge comes up.** Almost always seconds after **reading a weak score's reasoning and hearing the
moment** (5.4). The viewer's head says *"Okay, I see it. How do I get better at that?"* Weaker triggers:
a missed question in Question Analysis, the Coach naming "the gap is the close", and finishing a call
review (the "Reviewed" toggle). It is almost never triggered by a win. People don't want to drill what
already went well.

**What they hope happens next (in their words):**
- *"Take me straight to practising this exact moment. Don't make me set anything up."*
- *"It should be the same client, and it should know what I got wrong."*
- *"Let me try the line again and tell me if it's better."*
- They expect one click, **under 2 s** to land, and a drill that starts where the call went wrong, with
  the client's last line already on screen and the cursor waiting for their reply.

**Where it fits best: the open Scorecard row of a weak criterion** (rating 1 "poor" or 2 "good").
Why this place:
- It's where the motivation peaks (just saw *why* and *where*).
- The row already holds everything the drill needs: the criterion (Close), the reasoning, the timestamp,
  and the client.
- It matches the seeded data exactly: Marta's Close = 1 "poor" maps to "Close drill — Marta Kovac",
  objective "Book the next step before the call ends."

**Rejected placements (one place per action):**
- The call header / ActionIsland: no specific weakness there, so the drill would be generic.
- Victory Wall cards: wrong emotion (wins).
- The transcript line context menu: too hidden, and viewers won't find it.
- Also in Coach replies: tempting, but it creates a second path. Eraser should hold that line. If the
  Coach mentions the drill, it can name it in words, without a second button.

**After the tap (expected, at a high level; Merlin and Jony own the details):** the Training Room opens on
the seeded Close drill, titled with its source ("From Marta Kovac — Discovery call"), with the objective
visible and Marta's objection as the last line. The viewer types, Marta replies, and the replies move
toward booking Thursday (the existing `drill.replies` already tell that story). To finish it: a one-line
result ("Next step booked: Thursday 10 am") so the loop review → practise → better feels closed.

Open choice for Jony: whether stronger criteria (3 "great" or 4 "outstanding") show the button at all. My
research says **no**. It's noise there, and the urge isn't present.

## 7. Realism touches, ranked

Ranked by how much each one protects the illusion during the top behaviors.

1. **No visible "not available" errors anywhere.** Every AI button gets a scripted success. (F15)
2. **A video for every call**, with its duration matching the transcript, a poster frame, and working seek. (F1, F2, F7)
3. **Transcript follows the video:** active line highlighted, auto-scroll, click to seek. (F2)
4. **Full transcripts for all 6 calls**, 2 to 3 lines per minute, natural speech, the lines cited by scores present verbatim. (F3, F9)
5. **Scripted generation with named steps and believable timing:** scorecard 6 to 12 s, wins 4 to 8 s, questions and client card 3 to 6 s. Results fixed per call and kept after reload. (F4, F6, F8)
6. **Every call scored except Marta's**, which shows "Generate Scorecard" and an un-run Victory Wall as the live demo. Fill Marta's empty `summary`. (F4, 5.2)
7. **Stories match outcomes:** the lost call shows a poor close or objection, the won calls show strong value, and "not qualified" shows a discovery that found no real problem. (F9)
8. **Realistic lengths per call type:** intro 18 min, discovery 38 min, demo 52 min, renewal 24 min, pricing 31 min, not-qualified discovery 21 min. Show the length in the player.
9. **Realistic, invented names and companies with a light European B2B mix** (already the tone: Marta Kovac, Jonas Weber, Elena Varga, Tomas Hruby, Northwind Logistics, Brightline Studio). Put the company next to people's names in transcripts and the client card. Keep everything invented.
10. **Timestamps that never point at nothing.** A test should check that every `at` matches a transcript line within about 5 s.
11. **Drill replies with a typing pause scaled to length** (about 600 ms + 25 ms per character, max 2.5 s) and a final one-line result.
12. **Dates spread over about 6 weeks** instead of 9 days, so the list feels like a real pipeline.
13. **Upload flow with a "sample call" path** instead of a dead file picker. Lower priority (L5/F2).

## 8. Notes for the next members

- **Hook points (verified in code):** everything AI goes through `window.__MOCK_HANDLERS__` in
  `presentation/prototype/runtime/ai.ts`. Today `run_claude_once` rejects. Scorecard
  (`src/lib/scorecard/generate.ts`), Victory Wall (`src/lib/victoryWall/generate.ts`), Question Analysis
  and Client Card all call it with different system prompts, so a stub can tell which one is asking by
  the prompt and return the seeded result for the selected call, in the plain labeled-line format
  each parser expects.
- **Video:** `Hero` shows `MediaPlayer` only when `heroSrc` is set, which needs a `hero.<ext>` file in
  the record folder (`runtime/seed.ts` seeds none). Seek happens through the `<video>` ref.
- **Victory Wall reveal** only plays after a successful generate (`addNewResult` in
  `PerformanceReview.victoryWall.ts`). That is why one call must start without wins.
- **No call → training link exists in `src/` today.** The persona type has a `sourceRecordId` field that
  is set to `null` in the seed. It is a natural hook for the hand-off.
- **Real app timing for reference:** the scorecard "can take a minute" (copy in `Scorecard.tsx`). The
  prototype deliberately compresses this. Don't change the real copy, only the prototype's timing.

## 9. Open questions (with the assumption I made)

1. Does the video need sound? *Assumption: no. Captions plus an active-speaker visual are enough, and
   they avoid voice synthesis and file size (the html is already about 2.8 MB).*
2. Should "Take it to training" create a *new* drill per weak criterion or open the one seeded drill?
   *Assumption: open the seeded Close drill for Marta's Close. Other weak rows on other calls open a drill
   built the same way. Jony decides whether the button shows on every weak row or only on the seeded one.*
3. Should a regenerated scorecard ever differ? *Assumption: no. Results are fixed per call.*
