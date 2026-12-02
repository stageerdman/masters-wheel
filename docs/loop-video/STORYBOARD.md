# Master's Wheel: 30-second loop, storyboard v2 (night)

Owner: Steve (creative). Builder: Shutter (capture, edit, export).
Roadmap: `updates/2026-12-02 LOOP-VIDEO - OPEN/update v2.md`.
**This file is the brief.** It replaces v1 completely (v1 is in git history at `0e2eeb5`). If something here can't be done, ask Steve before you work around it.

---

## 0. Why v2

The user rejected v1. Three reasons, and they drive every rule below:
1. **Too bright.** v1 used light app screens. v2 is **night mode, start to finish.** Every frame is black or the app's dark theme.
2. **The camera felt like a hallucination.** v1 zoomed in and out on almost every cut. v2 keeps the camera **still**. It zooms exactly **twice**, on purpose, and never zooms out (§4).
3. **Wrong story.** v1 was a tour of features. v2 tells one story: **a call that didn't close becomes a practice session with that same client.** It's an ad, so the words carry it: big, bold, few (§5).

---

## 1. The idea

**The line:** ***Every call becomes practice.***

**Who it's for:** salespeople who just lost a deal and know they'll make the same mistake again, because nobody practises on real clients. Master's Wheel lets them do exactly that.

**The story in one breath:** a call didn't close → drop it in → the app reads every word and finds what cost you the deal → *Take it to training* → pick what to train → practise it live with an AI that plays **that client** → your close rate goes up → ask the coach if you're ready for the next one.

**Three things the viewer remembers**
1. **It finds the miss.** Drop in a call and you see exactly what to train.
2. **You rehearse with the real client.** An AI plays Peter and pushes back the way he did.
3. **It shows in the numbers.** Close rate 31% → 48%.

**Tone:** an Apple product ad at night. Pure black, one quiet window, bold white words. Calm and sure of itself. Stillness, not motion, makes it feel expensive.

---

## 2. Delivery spec

| | |
|---|---|
| Length | **30.0 s exactly** (900 frames) |
| Frame rate | 30 fps |
| Size | 1920×1080. If it renders clean, also a 3840×2160 master |
| Codec | ProRes 422 HQ `.mov` master (gitignored `build/`), H.264 High `.mov` committed (GitHub's 100 MB limit, same as v1) |
| Audio | None. It must work muted |
| Loop | Seamless: frame 1 and frame 900 are both pure black `#000000` (§6) |
| Theme | **Dark everywhere.** Capture the app with `prefers-color-scheme: dark` (Playwright `colorScheme: 'dark'`). Simulated screens use the same dark tokens (§3) |
| File | `presentation/loop-video/masters-wheel-loop.mov` (it replaces v1; sources stay in `rig/`) |

---

## 3. The look

### The stage
- **Background:** pure black `#000000`, always. No wallpaper, no gradient, no cave. (v1's cave is cut.)
- **The window:** the app sits in one floating window, **1536×864 px** (80% of the frame), centred left to right, **top edge at y = 72**. That leaves a **144 px black band at the bottom** for the supers.
  - Corner radius 14 px, 1 px border `#262626` (the app's dark `--color-border`), no drop shadow (a shadow on black shows as a grey smear).
  - Window surface is the app's dark `--color-surface` `#0a0a0a`, so the window reads as a near-black pane on true black. That's the look.
  - **The window never moves, resizes or slides.** Between shots only its *content* changes. This one rule is what makes v2 calm.
- **Capture size:** render the app at a CSS viewport of **1280×720** with `deviceScaleFactor: 3` (a 3840×2160 still), then show it in the 1536×864 window. The UI appears 1.2× larger than life, so text reads on a laptop, and there's enough pixel headroom for the 1.8× zoom. If a layout breaks at 1280×720, use 1440×810 at `deviceScaleFactor: 2.67` and tell Steve.

### Dark tokens (the only colours on app screens)
From `src/app/globals.css`, dark scheme: surface `#0a0a0a`, text `#ededed`, muted `#9ca3af`, border `#262626`, accent `#2563eb`. Rating, status and speaker colours as the app defines them. Simulated screens (§7, marked **SIM**) use only these tokens, Geist, and the app's existing components where they exist. A simulated screen must be indistinguishable from a real one. Copy the neighbouring real element's spacing, radius and type size.

### Words on screen
Two kinds, and nothing else:

| | **Card** | **Super** |
|---|---|---|
| Where | Full black frame, no window, text dead centre | Centred in the 144 px bottom band, under the window (baseline at y = 1012) |
| Type | Geist 600, **88 px**, letter-spacing −0.025em, line-height 1.05 | Geist 600, **40 px**, letter-spacing −0.015em |
| Colour | `#f5f5f7` | `#f5f5f7` |
| In | Fade 0 → 1 over 300 ms with an 8 px rise | Fade 0 → 1 over 250 ms with a 6 px rise |
| Out | Fade to 0 over 250 ms, no movement | Fade to 0 over 200 ms, no movement |
| Rule | One line. Never more than 5 words | One line. Never more than 5 words. On screen for at least 1.2 s |

- Supers never sit on the window, and never over the action.
- Curly apostrophes and quotes (’ “ ”), em dashes (—). No full stop on a super unless shown below; every card ends with a full stop.

### Cursor
Standard macOS arrow, 1.25× size, white with its dark outline (it's night). It travels in smooth curves, settles 4 frames before a click; a click is a 90 ms dip to 0.9 scale. No ripples. It's hidden in the cards, the roleplay typing and the end card.

---

## 4. The camera (the most important section)

**Default: locked off.** No push-ins, no drift, no pans, no Ken Burns. The window is still.

**Cuts:** hard cuts, landing on action (a click lands, cut). Only two other transitions exist:
- **Card ↔ window:** a card's text fades out to pure black, then the window **fades up from black over 250 ms**. Going into a card, the window hard-cuts to black.
- **End:** a hard cut to black, then the end card fades in (§7, shot 11).

**Zoom is allowed exactly twice in the whole film:**

| | When | What | Why |
|---|---|---|---|
| **Z1** | Shot 5, 9.4–10.6 s | Push from 1.00 to **1.60**, centred on the **Take it to training** button | It's the hinge of the story: the moment a lost call becomes practice. The zoom says “this button is the product” |
| **Z2** | Shot 9, 21.2–22.4 s | Push from 1.00 to **1.80**, centred on the **48%** close-rate number | It's the payoff. The number is the proof, so we put it in the viewer's face and hold it |

Zoom rules:
- The whole stage scales (window and all) around the target's centre. The window edges leave the frame. That's fine.
- One move, one curve: `cubic-bezier(0.45, 0, 0.2, 1)` (gentle in, gentle out), 1.2 s. Then **hold still**.
- **Never zoom out.** We go back to wide only with a hard cut to the next shot.
- No zoom on a cut, no zoom on a card, no zoom anywhere else. If a shot feels dead without a move, the shot is wrong; tell Steve, don't add a move.

**Motion inside the window is allowed**, because it's the app's own: rows sliding in, transcript lines cascading, chat bubbles rising 12 px as they arrive, typing dots, a card flipping, a number counting. Use the app's real animations where they exist, and its easing `cubic-bezier(0.2, 0, 0, 1)` where you build one.

---

## 5. The script (all the words in the film)

Read in order, the words alone tell the story:

1. **One call didn’t close.** (card)
2. Drop it in (super)
3. Every word, read (super)
4. Every miss, found (super)
5. *[Take it to training]* (the button itself, Z1, no super)
6. Pick what to train (super)
7. **Same client. Second chance.** (card)
8. AI plays Peter. You close. (super)
9. *[31% → 48%]* (the number itself, Z2, no super)
10. Ask anything (super)
11. **Master’s Wheel** · *Every call becomes practice.* (end card)

---

## 6. The loop seam

- **Frame 1** (0.000 s) = pure black `#000000`. Card 1's text starts fading in at 0.30 s.
- **Frame 900** (29.967 s) = pure black. The end card is fully gone by 29.50 s; the last 0.5 s is pure black.
- Black → black, so the loop has no seam at all.

---

## 7. Shot list

Times are seconds from the loop start. Total 30.0 s, eleven shots.

| # | Time | Dur | Shot | Words | Camera |
|---|---|---|---|---|---|
| 1 | 0.0–2.0 | 2.0 | Card | **One call didn’t close.** | n/a |
| 2 | 2.0–4.6 | 2.6 | Drop the call in | Drop it in | locked |
| 3 | 4.6–6.6 | 2.0 | Transcript | Every word, read | locked |
| 4 | 6.6–9.0 | 2.4 | What must be trained | Every miss, found | locked |
| 5 | 9.0–11.2 | 2.2 | **Take it to training** | (none) | **Z1** |
| 6 | 11.2–13.8 | 2.6 | Pick from cards | Pick what to train | locked |
| 7 | 13.8–15.2 | 1.4 | Card | **Same client. Second chance.** | n/a |
| 8 | 15.2–20.4 | 5.2 | **Live roleplay with AI Peter** (hero) | AI plays Peter. You close. | locked |
| 9 | 20.4–23.4 | 3.0 | Close rate goes up | (none) | **Z2** |
| 10 | 23.4–26.6 | 3.2 | Chat with the coach | Ask anything | locked |
| 11 | 26.6–30.0 | 3.4 | End card | **Master’s Wheel** / Every call becomes practice. | locked |

---

### Shot 1: Card · 0.0–2.0
Pure black. **One call didn’t close.** fades in at 0.30 (done 0.60), holds, fades out 1.55–1.80. Black until 2.0.

### Shot 2: Drop the call in · 2.0–4.6 · real screen
**Screen:** Performance Review (dark), three columns. The list shows the §8 rows *without* Peter's. Hero shows the Zdenek record.
- 2.00–2.25 The window fades up from black.
- 2.30 A file icon labelled `Peter Ondrus — Discovery call.mp4`, held by the cursor, enters from the **bottom-right black margin**, outside the window, and travels into it. (The black space is the stage, so use it.)
- 2.90 The app's drop-zone highlight appears.
- 3.30 Drop. The new row **Peter Ondrus — Discovery call · Today** slides into the top of the list (the other rows ease down, 240 ms) and is selected. Hero switches to Peter, and the call video shows its first frame (the two dark tiles **PO** / **You** from v1's `make-call-video.mjs`).
- Super **Drop it in** 2.60–4.30.
- **Cut 4.6** on the cursor's click on the **Transcript** bookmark.

### Shot 3: Transcript · 4.6–6.6 · real screen
**Screen:** same page, Detail pane on **Transcript**. No progress screens (that's v1's detour); we land on the result.
- 4.60–6.10 The transcript lines (§8) cascade in, one every 220 ms, speaker colours on. *You* in `--color-speaker-1`, *Peter Ondrus* in `--color-speaker-2`.
- Super **Every word, read** 4.90–6.40.
- **Cut 6.6** on the click on the **Scorecard** bookmark.

### Shot 4: What must be trained · 6.6–9.0 · real screen + SIM block
**Screen:** Scorecard pane (dark) for Peter.
- 6.60 Rows fade in top to bottom, 70 ms stagger: Opening Great · Discovery Great · Value Good · Objection handling Outstanding · **Close Poor**.
- 7.20 The **Close · Poor** row expands (the app's own expand): moment **[38:10]**, reasoning *“The call ended without a booked next step.”*
- 7.60 **SIM:** under the rows, a short block slides up 8 px and fades in, styled like the Scorecard's own summary line:
  - Label (micro, muted): **WHAT TO TRAIN**
  - Line (body): **Booking the next step**
  - Under it, the app's primary button: **Take it to training** (accent `#2563eb` fill, white label, the app's standard button radius and padding).
- Super **Every miss, found** 7.00–8.80.
- No cut. Shot 5 is the same frame continuing.

### Shot 5: Take it to training · 9.0–11.2 · Z1
**Screen:** the same frame as shot 4's end.
- 9.00 The cursor drifts toward the button.
- **9.40–10.60 Z1:** push 1.00 → 1.60, centred on the button. The cursor arrives and rests on it at 10.40 (the button shows its real hover state).
- 10.60–10.80 Hold.
- 10.80 Click (button press state).
- 10.80–11.20 Hold the pressed frame. **Hard cut at 11.2** to shot 6 at 1.00 scale. No zoom out.

### Shot 6: Pick what to train · 11.2–13.8 · SIM (built from DisciplinePicker)
**Screen:** the Training Room's dark gilded card picker look (`DisciplinePicker`'s cabinet-select: bronze chrome, gilded trading cards, the 3D flip) **inside the window**. Heading (Geist, cream `--discipline-cream`): **What do you want to train?** Small line under it (muted): *From Peter Ondrus — Discovery call*.
Four cards, built from the call, each with a title and its source moment:

| Card | Source line on the card |
|---|---|
| **Book the next step** | Close · Poor · 38:10 |
| **Hold the price** | Value · Good · 14:32 |
| **Name the cost** | Discovery · Great · 00:29 |
| **Open with their world** | Opening · Great · 00:04 |

- 11.20 The cards are already dealt (no deal animation, we land on the result of the click).
- 11.70 The cursor moves to **Book the next step**.
- 12.30 Click. The card does the app's real 3D flip; its back shows the drill line *“Let’s put 20 minutes in the calendar now. Thursday or Friday?”*
- 13.00 The app's gold confirm flash on the chosen card.
- Super **Pick what to train** 11.50–13.40.
- **Hard cut 13.8** to black.

### Shot 7: Card · 13.8–15.2
**Same client. Second chance.** In at 13.85 (done 14.15), hold, out 14.85–15.10. Black until 15.2.

### Shot 8: Live roleplay with AI Peter · 15.2–20.4 · real screen (hero)
**Screen:** the real `ChatRoleplaySession` (dark), live round. The Hero is collapsed to its one line: green set-up dot + **Close drill — Peter Ondrus**. The chat is the main thing in the frame; give it the window's width. The persona's speaker label reads **Peter Ondrus · AI**; the trainee's reads **You**. Thoughts are hidden (eye closed; no thought markers on these messages).

This must read like a **real conversation**: bubbles arrive one at a time, Peter's replies come after the app's real three-dot thinking indicator, and the composer shows each of *your* lines being typed before Send.

| Time | What appears |
|---|---|
| 15.20 (already on screen) | **Peter Ondrus · AI:** “Honestly, the price is still the problem.” |
| 15.45–16.35 | Your line types into the composer (fast, steady; no cursor). Send at 16.35 and it rises into the chat: **You:** “Fair. You said onboarding costs you two hires. Put the price next to that.” |
| 16.45–17.15 | Peter's thinking dots |
| 17.15 | **Peter Ondrus · AI:** “…Put that way, it’s cheaper than waiting.” |
| 17.40–18.20 | Types, sends: **You:** “Then let’s book 20 minutes. Thursday or Friday?” |
| 18.30–18.90 | Peter's thinking dots |
| 18.90 | **Peter Ondrus · AI:** “Thursday. 10 am.” |
| 19.30 | **SIM:** a quiet centred marker under the last bubble, styled like the app's system notes: ✓ **Next step booked** (in `--color-status-closed`) |
| 19.30–20.40 | Hold, so the whole exchange can be read |

- Super **AI plays Peter. You close.** 15.50–17.30 (early, so it doesn't fight the chat for the eye later).
- **Hard cut 20.4** to shot 9.

### Shot 9: Close rate goes up · 20.4–23.4 · SIM · Z2
**Screen (SIM):** a **Progress** view in the Training Room's Detail area, dark tokens only.
- Left, a short list, **Rounds** (heading style as the app's "Sessions" title):
  - Round 1 · Close **Poor** (rating pill)
  - Round 2 · Close **Good**
  - Round 3 · Close **Great**
- Right, the stat block: label **Close rate** (label size, muted) and the number **48%** (very large: Geist 600, the size of three headings stacked, tabular figures), with **was 31%** under it (muted), and a thin six-week line chart (1.5 px, `--color-accent`) rising from 31 to 48 with a small dot marking *Started training*.
- 20.40–21.20 The pills fade in (70 ms stagger), the line draws left to right, and the number counts 31 → 48 (ease-out, tabular, no jitter). The count must **finish by 22.20**.
- **21.20–22.40 Z2:** push 1.00 → 1.80, centred on **48%** (*was 31%* stays in frame under it).
- 22.40–23.40 Hold still, a full second on the money frame.
- Footnote (screen space, not zoomed): **Illustrative data** in the bottom band's right corner, Geist 400, 14 px, `#f5f5f7` at 40%, 20.60–23.30. It's an ad with invented numbers; we say so, quietly.
- **Hard cut 23.4** to shot 10 at 1.00 scale.

### Shot 10: Chat with the coach · 23.4–26.6 · real screen
**Screen:** shot 9's Progress view, wide, softened behind the real floating **AI Assistant** in its centre dock (dark glass, the app's blur). Dedicated chat with the agent **Coach** (portrait avatar, as in v1).
- 23.40 The composer holds `@Coach Am I ready for Zdenek tomorrow` with no question mark yet. The **?** types in, Enter at 23.70. `@Coach` renders as the accent mention.
- 23.80 The tag chip **Peter Ondrus — Discovery call** turns from dashed to solid (the coach has read the call). If the chip can't be made solid with real state, keep it dashed rather than fake it, and tell Steve.
- 24.00–25.60 The reply streams under Coach's name:
  > **Yes.** Your close went from Poor to Great in three rounds.
  > Ask Zdenek for the date before he asks for a discount.
- Super **Ask anything** 24.20–26.00.
- 25.60–26.60 Hold for reading. **Hard cut 26.6** to black.

### Shot 11: End card · 26.6–30.0
Pure black.
- 26.90 The **Master's Wheel medallion** (`public/masters-wheel-logo.png`, black removed with a clean mask, no square edge or halo), 260 px tall, centred slightly above middle, fades 0 → 1 with a 12 px rise over 600 ms.
- 27.30 Wordmark **Master’s Wheel** under it (Geist 600, 44 px, letter-spacing −0.01em, cream `#cdbf9e`).
- 27.60 The line **Every call becomes practice.** (Geist 500, 30 px, `#f5f5f7` at 80%).
- **The surprise, 27.90:** the medallion's red gem glows once, slowly (bloom 0 → 24 px → 8 px over 900 ms), as if the wheel just turned a notch. The only red in the film.
- 28.80–29.50 Everything fades out together.
- 29.50–30.00 Pure black. **Loop.**

---

## 8. Fixture data

Peter Ondrus and Zdenek Neumann are the only real names allowed on screen. Everything about them here is invented. All copy in English. Reuse v1's rig fixtures (`presentation/loop-video/rig/fixtures.mjs`) where they match; the changes from v1 are marked **new**.

**Space:** `Sales`.

**Performance Review list** (newest first):
| Title | Date | State |
|---|---|---|
| Peter Ondrus — Discovery call | Today | (none, just dropped) |
| Zdenek Neumann — Intro call | Mon 30 Nov | Postponed |
| Northwind Logistics — Demo | Fri 27 Nov | Closed |
| Elena Varga — Renewal | Thu 26 Nov | Closed |
| Tomas Hruby — Pricing call | Tue 24 Nov | Failed |
| Brightline Studio — Discovery | Mon 23 Nov | Not qualified |

**Call video:** v1's abstract two-tile clip (PO / You, voice rings). Never fake faces.

**Transcript (Peter):** the six v1 lines, unchanged:
```
[00:04] You — Peter, thanks for making the time. How's the team settling into the new office in Brno?
[00:11] Peter Ondrus — Honestly? Chaos, but good chaos. We doubled in a year.
[00:17] You — Doubled. So what broke first when you grew that fast?
[00:22] Peter Ondrus — Onboarding. New people take three months to be useful.
[00:29] You — And if nothing changes by March, what does that cost your team?
[00:36] Peter Ondrus — …I've never put a number on it. Probably two hires' worth of time.
```

**Scorecard (Peter):** Opening Great · Discovery Great · Value Good · Objection handling Outstanding · Close **Poor**.
**new:** Close row expanded: moment **[38:10]**, reasoning *“The call ended without a booked next step.”*

**new: What to train (SIM block):** WHAT TO TRAIN / Booking the next step / button **Take it to training**.

**new: Training cards:** the four in shot 6. Chosen: **Book the next step**; card back: *“Let’s put 20 minutes in the calendar now. Thursday or Friday?”*

**new: Training session:** `Close drill — Peter Ondrus`, discipline Chat Roleplay, set up (green dot), live round = Round 3. Messages exactly as the shot 8 table.

**new: Progress (SIM):** Rounds 1/2/3 → Close Poor / Good / Great. Close rate **48%**, was **31%**; six weekly points: 31, 30, 33, 39, 44, 48, with the *Started training* dot on week 3.

**Agent:** `Coach`, the v1 neutral portrait avatar.

**new: Chat:** user `@Coach Am I ready for Zdenek tomorrow?`; reply exactly as shot 10.

---

## 9. Done checklist (Shutter checks, then Steve)

- [ ] 30.0 s, 900 frames, 1920×1080, 30 fps, no audio; opens in QuickTime. ProRes master in `build/`, H.264 committed.
- [ ] Looped five times at full screen: no visible seam (black to black).
- [ ] **Night mode:** no light frame anywhere. Every app screen is the dark theme; the stage is `#000000`.
- [ ] **Camera:** the window never moves except during Z1 and Z2. Exactly two zooms, at the times in §4, never a zoom out.
- [ ] Every word on screen matches §5, §7 and §8 letter for letter (curly ’ “ ”, em dashes). Cards ≤ 5 words, supers ≤ 5 words, each super held ≥ 1.2 s.
- [ ] Supers sit in the bottom band, never on the window.
- [ ] The roleplay reads as a conversation: typing in the composer, then thinking dots, then the reply. All four lines readable on a 13" laptop at full screen.
- [ ] The 48% frame is held still for ≥ 1.0 s; the counter doesn't jitter.
- [ ] SIM screens can't be told apart from real ones (dark tokens, Geist, real components' spacing).
- [ ] No real data except Peter Ondrus and Zdenek Neumann. No dev badge, no construction outlines, no scrollbars.
- [ ] The medallion has no square edge or halo.

---

## 10. What we cut, and why

- **Victory Wall** (v1's hero). It's lovely, but it's about celebrating; this film is about training. One story.
- **Analytics on the cave wallpaper, Main Menu, the cave seam.** The cave is warm brown, not night, and the menu is a detour. A black seam is simpler and invisible.
- **Transcription progress screens.** Waiting isn't the story; we land on results.
- **Every zoom except two.** Two zooms mean something; nine mean nothing.
- **Voice-over and music.** It must work muted on a booth screen or a feed.
