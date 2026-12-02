# Master's Wheel — 30-second loop: storyboard

Owner: Steve (creative). Builder: Shutter (capture, edit, export).
Roadmap: `updates/2026-12-02 LOOP-VIDEO - OPEN/update v1.md`.
**This file is the brief.** If something here can't be done, ask Steve before you work around it.

---

## 1. The idea

**Headline (the one line):** *Every call makes you better.*

**Who it's for:** salespeople and coaches who record their calls and never rewatch them, because rewatching an hour of yourself is painful. Master's Wheel does the watching for them. It turns each call into a transcript, a score, your best moments as clips, and the next thing to practise.

**The story in one breath:** a call goes in → the app reads it → it shows you where you won → it tells you what to practise → the numbers go up → back to the wheel.

**Three beats the viewer must remember**
1. **Drop in a call.** It reads it for you (transcript, scorecard).
2. **See your wins.** Your best moments, quoted and replayable (Victory Wall, the hero of the film).
3. **Know what to practise.** The coach names it, you drill it, the numbers move.

**Tone:** quiet confidence. It feels like an Apple product film, not a tutorial: real screens, slow precise camera moves, cuts on action, lots of air. Light app screens framed by the dark cave and bronze world of the brand, which opens and closes the loop.

---

## 2. Delivery spec

| | |
|---|---|
| Length | **30.0 s exactly** (900 frames) |
| Frame rate | 30 fps delivery (capture at 60 fps for smooth moves) |
| Size | 1920×1080 delivery. Capture the UI at device scale 2 (3840×2160) so camera push-ins stay sharp. Also export a 4K master if clean |
| Codec | **ProRes 422 HQ, `.mov`** |
| Audio | None (silent, or a silent track if a player needs one). It must work muted |
| Loop | Seamless: frame 900 = frame 1 (see §4) |
| Theme | App screens in **light** theme. Main Menu, Training picker and end card are the dark brand world, as the app already draws them |
| File | `presentation/loop-video/masters-wheel-loop.mov` (keep sources and fixtures next to it) |

---

## 3. Visual rules (apply to every shot)

- **Real screens only.** Render the real app UI (`npm run dev` with fixture data, Tauri calls stubbed). No hand-drawn mock-ups. Hide the Next dev badge and keep construction outlines off (`--construction-outlines: 0`).
- **Camera:** each shot gets *one* move at most: a slow push-in (scale 1.00 → 1.04–1.08) or a gentle pan toward the action. Easing `cubic-bezier(0.2, 0, 0, 1)` (the app's own curve). No shake, no rotation, no 3D tilt of the UI.
- **Cursor:** standard macOS arrow, ~1.25× size so it reads on a phone. It travels in smooth curves, never in straight robot lines, and settles 4 frames before a click. A click is a 90 ms dip to 0.9 scale. No click circles or ripples.
- **Cuts:** hard cuts on action (a click lands, then cut). Only three soft transitions in the whole film: the push-through at 2.5 s, the light-to-dark cut at 21.5 s (a hard cut, used on purpose for contrast) and the dissolve to the end card at 27.0 s.
- **Supers (on-screen words):** only 3, plus the end line. Font: Geist (the app's font), weight 500. White at 92% opacity with a soft shadow (0 2px 24px rgba(0,0,0,.35)), bottom-left, safe margin 96 px, size 44 px at 1080p. They fade in over 300 ms, hold, then fade out over 200 ms. They never sit on top of the action.
- **Color:** no color grading on app screens. The only red in the film is the medallion's gem at the end.
- **Text on screen must be readable** on a laptop at full screen. If a line is too small, push the camera in rather than shrinking the copy.

---

## 4. The loop seam

- **Frame 1** = the Main Menu cave wallpaper (`public/main-menu-background.jpg`), full-bleed, at scale 1.00, with **no UI** on it.
- **Frame 900** = the same image, same scale, no UI. The end card fades fully out by 29.6 s and the last 0.4 s holds the bare cave, so the loop has no jump.
- The lamp in the wallpaper can have a very subtle light breathing (±3% brightness, 4 s sine) across the whole film, matched at the seam. Optional; cut it if it looks fake.

---

## 5. Fixture data (fake everything the shots need)

Real clients **Peter Ondrus** and **Zdenek Neumann** are cleared for use. They have no video, so everything below is invented. On-screen copy is in **English**, even if their real transcripts are in another language. Never show any other real client name, email or amount.

**Space:** `Sales` (SpaceSwitcher, top right of Main Menu).

**Performance Review list** (newest first; human dates as the app renders them):
| Title | Date | State glyph |
|---|---|---|
| Peter Ondrus — Discovery call | Today | (none at first, it's just been dropped) |
| Zdenek Neumann — Intro call | Mon 30 Nov | Postponed |
| Northwind Logistics — Demo | Fri 27 Nov | Closed |
| Elena Varga — Renewal | Thu 26 Nov | Closed |
| Tomas Hruby — Pricing call | Tue 24 Nov | Failed |
| Brightline Studio — Discovery | Mon 23 Nov | Not qualified |
| Practice — Cold open drill | Fri 20 Nov | Training |

**Hero video for Peter (fake):** there is no real footage and we never show fake faces. Make a clean 1080p "video call" clip: two dark tiles side by side, initials **PO** and **You** in Geist, and a soft voice-activity ring that pulses on whoever is "talking". About 40 minutes long in metadata; we only show a few seconds. It must look like a calm, real recording, not a cartoon.

**Transcript (Peter, first lines shown):** speaker 1 = **You** (`--color-speaker-1`), speaker 2 = **Peter Ondrus** (`--color-speaker-2`).
```
[00:04] You — Peter, thanks for making the time. How's the team settling into the new office in Brno?
[00:11] Peter Ondrus — Honestly? Chaos, but good chaos. We doubled in a year.
[00:17] You — Doubled. So what broke first when you grew that fast?
[00:22] Peter Ondrus — Onboarding. New people take three months to be useful.
[00:29] You — And if nothing changes by March, what does that cost your team?
[00:36] Peter Ondrus — …I've never put a number on it. Probably two hires' worth of time.
```

**Scorecard (Peter):**
| Criterion | Rating |
|---|---|
| Opening | Great |
| Discovery | Great |
| Value | Good |
| Objection handling | **Outstanding** (animated glow) |
| Close | Poor |

Summary line under the rows: *"Excellent discovery and a textbook objection save; the call ended without a booked next step."*
Expanded row (Objection handling): moment **[14:32]**, reasoning: *"Peter pushed back on price at [14:32]; you put the cost next to the hours he had already named, and he moved on to timelines."*

**Victory Wall (Peter), 3 wins, count label "3 wins":**
| # | Type | Time | Clip | Quote | Why |
|---|---|---|---|---|---|
| w1 | Rapport | 00:04 | 00:00–00:20 | "How's the team settling into the new office in Brno?" | Opened with his world, not your pitch. |
| w2 | Great question | 00:29 | 00:17–00:48 | "If nothing changes by March, what does that cost your team?" | Made the cost of waiting his own number. |
| w3 | Objection handled | 14:32 | 14:10–15:05 | "Fair. Let's put the price next to the hours you just told me you lose." | Turned price into his own math. |

**Agent:** `Coach`, with an uploaded portrait avatar (a neutral illustrated or abstract avatar, not a real person's photo).

**Chat (floating AI Assistant, centre dock):**
- Tag chip: **Peter Ondrus — Discovery call**. It starts suggested (dashed) and turns active (solid accent) as the reply starts.
- User: `@Coach What should I work on before Zdenek tomorrow?`
- Coach (streams in):
  > **Your close.** With Peter you asked 14 strong questions, then ended without a date.
  > Drill this one line before Zdenek:
  > *"Let's put 20 minutes in the calendar now — Thursday or Friday?"*

**Training Room:** new session `Close drill — Zdenek`, discipline **Frame Drills**. One drill whose frame text is the Coach's line above, timer **10:00**.

**Analytics (Main Menu, date range "This month"):**
| Widget | Value |
|---|---|
| Meetings | 31 |
| Closed | 13 |
| Closed amount | 62,400 EUR |
| Real close rate | 48% |
| Close rate | 42% |
| Lost amount | 18,900 EUR |

---

## 6. Shot list

Timecodes are `seconds` from the loop start. Total 30.0 s, nine shots.

| # | Time | Dur | Beat |
|---|---|---|---|
| 1 | 0.0–2.5 | 2.5 | The wheel (open) |
| 2 | 2.5–5.5 | 3.0 | Drop in a call |
| 3 | 5.5–9.0 | 3.5 | It listens (transcript) |
| 4 | 9.0–12.5 | 3.5 | It judges (scorecard) |
| 5 | 12.5–18.0 | 5.5 | **Your wins** (Victory Wall, hero) |
| 6 | 18.0–21.5 | 3.5 | The coach names it |
| 7 | 21.5–24.5 | 3.0 | You drill it |
| 8 | 24.5–27.0 | 2.5 | The numbers move |
| 9 | 27.0–30.0 | 3.0 | The medallion (close, back to the wheel) |

---

### Shot 1 — The wheel · 0.0–2.5 s
**Screen:** Main Menu (`/`). The cave wallpaper is full-bleed; NavMenu on the left (Performance Review, Analytics, Training, Chat with AI, Agents); SpaceSwitcher shows `Sales`.
**Action:**
- 0.0–0.4 Bare cave (the loop seam).
- 0.4–1.0 The NavMenu items fade up one by one, 60 ms apart (opacity 0 → 1, y +8 px → 0).
- 1.2 The highlight arrow moves down to **Performance Review**, as if from the keyboard (no cursor in this shot).
- 2.1 Enter: the item flashes its active state.

**Camera:** a slow push-in from 1.00 to 1.05 the whole shot, centred slightly left on the menu.
**Transition out (2.5 s):** a **push-through**. The camera keeps accelerating into the "Performance Review" label (scale to ~1.6 over 8 frames) while Shot 2 fades up from 0 under it. It's the only zoom transition in the film. It should feel like walking through a door.

### Shot 2 — Drop in a call · 2.5–5.5 s
**Screen:** Performance Review, 3 columns (Navigation / Hero / Detail). The list shows the fixture rows *without* Peter's row. Hero shows the Zdenek record.
**Action:**
- 2.6 A file icon labelled `Peter Ondrus — Discovery call.mp4` enters from the bottom-right (a Finder drag, cursor holding it).
- 3.2 The window-level drop-zone highlight appears.
- 3.7 Drop. The highlight clears, and the new row **Peter Ondrus — Discovery call · Today** slides into the top of the list (the existing rows ease down 1 row, 240 ms). The row gets selected. The Hero switches to Peter's record (page-turn fade 0.6 → 1, 140 ms) and the fake call video shows its first frame.
- Super **"Drop in a call."** in at 3.9, out at 5.3.

**Camera:** static wide for the drag, then a 4% drift toward the list at the drop.
**Cut (5.5 s):** a hard cut as the cursor clicks the **Transcript** bookmark in Detail.

### Shot 3 — It listens · 5.5–9.0 s
**Screen:** Detail pane, Transcript bookmark active, framed tighter (Hero video visible on the left edge of the frame).
**Action:**
- 5.5 The empty state with the "Generate transcript" button is clicked (the click is the cut point, so we land on the result of the click).
- 5.6–6.6 `TranscriptionProgress`: "Uploading to ElevenLabs · 64%" → "· 100%" → "ElevenLabs is transcribing…" with the elapsed counter (fast-forwarded; it's real UI with fixture timing).
- 6.8–8.6 The transcript lines cascade in, one every ~250 ms, speaker colors visible (You in blue, Peter in amber).
- 8.4 The cursor clicks line **[00:29]**. The Hero video seeks (the voice ring jumps to "You").

**Camera:** a push-in 1.00 → 1.06 on the transcript lines, ending with the [00:29] line in the upper third.
**Cut (9.0 s):** on the click of the **Scorecard** bookmark.

### Shot 4 — It judges · 9.0–12.5 s
**Screen:** Scorecard pane (Peter).
**Action:**
- 9.0 The rows are already generated (we skip the wait). They fade in top to bottom, 70 ms stagger: Opening Great · Discovery Great · Value Good · **Objection handling Outstanding** · Close Poor.
- 10.0 The Outstanding pill's glow/shimmer is clearly visible (the app's own animation).
- 10.6 The cursor clicks the Objection handling row. It expands: moment **[14:32]** + reasoning text.
- 11.6 The cursor clicks [14:32]. The video seeks (visible at the frame edge).

**Camera:** starts on the full card. At 10.0 it eases into a close-up on the Outstanding pill and row (scale to ~1.35), then holds while the row expands. This is the first "macro" shot, so it should feel like a jeweller's loupe.
**Cut (12.5 s):** on the click of the **Victory Wall** (laurel) bookmark.

### Shot 5 — Your wins · 12.5–18.0 s (the hero shot)
**Screen:** Victory Wall pane, framed as a tall feed. Give it more room than any other shot.
**Action:**
- 12.5 The not-run state: the **Find my wins** button. The cursor is already on it and clicks at 12.7.
- 12.8–13.6 The running state (the real spinner/status text), held short.
- 13.6 Header: **Victory Wall · 3 wins**. The cards reveal in call order with the wall's own reveal animation, 180 ms stagger: Rapport · Great question · Objection handled. Each card shows a type icon, a timestamp, the quote in quotation marks and the *why* line.
- 15.0 Super **"See your wins."** in, out at 16.6.
- 15.4 The cursor presses play on card **w2 (Great question)**. The clip plays in the card. The fake call video shows the voice ring on "You", and the progress bar moves inside the 00:17–00:48 window.
- 16.8 The camera settles on the w2 quote: *"If nothing changes by March, what does that cost your team?"*

**Camera:** 12.5–15.0 static, the card feed centred. 15.0–18.0 a slow vertical drift down the feed (≈ 120 px) and a push-in to 1.10, ending with the w2 quote dead centre and fully readable. This is the money frame: hold it clean for at least 1.2 s.
**Cut (18.0 s):** a hard cut to the chat.

### Shot 6 — The coach names it · 18.0–21.5 s
**Screen:** the same Performance Review page; the floating AI Assistant is open in its **centre dock** (glass window, blur over the page behind). Dedicated chat with **Coach** (portrait avatar).
**Action:**
- 18.0 The composer already has `@Coach What should I work on before Zdenek tomorrow?` typed except the last word. The final word types in (3 characters per frame), then Enter at 18.5. The `@Coach` tag renders as the accent mention.
- 18.6 The tag chip **Peter Ondrus — Discovery call** turns from dashed (suggested) to solid accent (active): the AI is reading the call.
- 18.8–21.0 The reply streams token by token under Coach's avatar and name: **Your close.** … then the quoted line in italics.
- Super **"Know what to practise."** in at 19.6, out at 21.2.

**Camera:** a push-in 1.00 → 1.08 on the glass window; the page behind stays soft. End framed on the italic line.
**Cut (21.5 s):** a **hard cut from light to dark** (the light chat to the dark gilded picker). On purpose: it's the film's one big contrast beat.

### Shot 7 — You drill it · 21.5–24.5 s
**Screen A (21.5–22.7):** Training Room's **DisciplinePicker**: the dark bronze cabinet-select with gilded trading cards.
- 21.5 The cards are on screen. The cursor (or keyboard highlight) moves to **Frame Drills**. The card flips in 3D (the app's real flip), and its crest catches the light.
- 22.5 Select.

**Screen B (22.7–24.5):** the Frame Drills session `Close drill — Zdenek`. One drill card: the frame text *"Let's put 20 minutes in the calendar now — Thursday or Friday?"*, timer **10:00**.
- 23.1 The cursor presses **Play**. Recording starts and the clock runs 10:00 → 9:58 (real-time ticking, never sped up).

**Camera:** A: a slight push-in on the picker cards (1.00 → 1.04). B: static, tight on the drill card.
**Transition A→B (22.7):** a hard cut on the select click.
**Cut (24.5 s):** a hard cut to the Main Menu (dark to dark, so it feels like a breath).

### Shot 8 — The numbers move · 24.5–27.0 s
**Screen:** Main Menu, cave wallpaper, **Analytics** open in the right panel. Filter bar: "This month".
**Action:**
- 24.5 Analytics activates. The six glass widgets pop in with the app's own staggered pop-in.
- 24.7–26.0 Each value counts up from 0 to its fixture value (ease-out, ~1.1 s): Meetings 31 · Closed 13 · Closed amount 62,400 EUR · Real close rate 48% · Close rate 42% · Lost amount 18,900 EUR. Thousands separators stay steady while counting (tabular numbers, no jitter).
- 26.0–27.0 Hold.

**Camera:** a slow pan from left to right across the widgets (≈ 80 px) with a push-in to 1.04, ending with **Closed amount** and **Real close rate** in the centre.
**Transition out (27.0 s):** a **dissolve** (500 ms): the UI fades away and only the cave remains, at the same framing as Shot 1's start (scale 1.00).

### Shot 9 — The medallion · 27.0–30.0 s
**Screen:** the bare cave (`main-menu-background.jpg`), darkened 25% by a soft vignette.
**Action:**
- 27.2 The **Master's Wheel medallion** (`public/masters-wheel-logo.png`, black background removed with a clean mask, no square edges) rises into the centre, 280 px tall at 1080p, opacity 0 → 1 and y +16 px → 0 over 600 ms.
- 27.6 Under it: the wordmark **Master's Wheel** (Geist 500, 40 px, letter-spacing 0.02em, cream `#cdbf9e`, the app's `--discipline-cream`).
- 27.9 The line **Every call makes you better.** (Geist 400, 28 px, white 80%).
- **The surprise, 28.1:** the red gem in the medallion lights up once, a slow warm glow (bloom radius 0 → 24 px → 8 px over 900 ms), as if the wheel has just "turned" a notch. Nothing else moves. It's the only red in the film.
- 28.9–29.6 Medallion, wordmark and line fade out together (700 ms). The vignette fades with them.
- 29.6–30.0 The bare cave holds at scale 1.00: identical to frame 1. **Loop.**

**Camera:** locked off. Stillness is the point.

---

## 7. Done checklist (Shutter checks, then Steve)

- [ ] Exactly 30.0 s, 900 frames, ProRes 422 HQ `.mov`, 1920×1080, 30 fps; opens in QuickTime.
- [ ] Looped five times at full screen: no visible jump at the seam.
- [ ] Every screen is the real app UI with the fixture data in §5. No dev badge, no construction outlines, no scrollbars, no OS notifications, no real data except Peter Ondrus and Zdenek Neumann.
- [ ] All copy matches §5 letter for letter (curly quotes “ ”, em dashes —, "EUR" after amounts, "3 wins").
- [ ] Every super is on screen for at least 1.4 s and readable on a 13" laptop.
- [ ] The w2 quote in Shot 5 is held clean and centred for at least 1.2 s.
- [ ] The cursor never jumps; every click lands on a real control.
- [ ] No frame drops or stutter in the camera moves; counters don't jitter.
- [ ] The medallion has no square edge or halo from the black background.
- [ ] Sources kept: capture script, fixtures, raw clips and edit project next to the `.mov`.

## 8. What we cut, and why
- **Agents builder, Settings, Spaces, OneDrive, Client Card, Question Analysis:** real and good, but each would cost a shot and blur the three beats. One idea per shot.
- **Voice-over and music:** the loop has to work muted on a booth screen or a feed. Silence also makes the seam invisible.
- **Real footage of people:** none exists for these clients, and fake faces would undercut a product built on honesty ("never show a done signal before it's true"). The abstract call tiles are the honest stand-in.
