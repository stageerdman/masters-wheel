# Prototype realism: 03 UI spec (Jony)

The "Take it to training" button, and the screens around it, using only the app's own components,
classes and tokens. Reads: `01-research.md`, `02-magic.md`, `presentation/prototype/DESIGN-CHECK.md`,
and the real elements (`ScorecardRow.tsx`, `Scorecard.tsx`, `Hero.tsx`, `MediaPlayer.tsx`,
`RoleplayChat.tsx`, `TrainingRoom.script.ts`). The build file is `SPEC.md`; where the two differ, SPEC wins.

## 1. User goal

**"Show me, with my own clicks, that this would make my calls better."** (01 §2)
The button serves the second half of that sentence: *I just saw where I slipped; let me try it again.*

## 2. Checked against the user model

| Goal (01 §4) | Served by | Steps |
|---|---|---|
| Press play on the call (18) | A real `<video>` in the real `MediaPlayer`, native controls | 1 click |
| Open other calls (17) | Every call has video, full transcript, scorecard, wins | 1 click each |
| Generate a scorecard (15) | Marta's call, rows land as the steps finish (9.1 s) | 1 click |
| Row → why → moment (15) | Real row + real timestamp chips; the video now exists to seek | 2 clicks |
| Skim transcript (14) | Full transcripts, active line follows the video | 0 clicks |
| Take a weak point to training (11) | One button inside the open weak row | **1 click from the open row** |

## 3. Where the button sits

**Inside the open panel of a Scorecard row rated Poor (1) or Good (2). Nowhere else.**

```
┌ Scorecard ───────────────────────────────────────┐
│ Opening                                  [Great] │
│ Discovery                                [Great] │
│ Value                                    [Great] │
│ Objection handling                 [Outstanding] │
│ Close                                     [Poor] │  ← header row (aria-expanded=true)
│ ┌──────────────────────────────────────────────┐ │
│ │ (38:10)                                      │ │  timestamp chip (existing)
│ │ She raised the price again at 37:42 and the  │ │  reasoning (existing)
│ │ call ended without a booked next step.       │ │
│ │                                              │ │
│ │ [ Take it to training ]                      │ │  ← NEW: the only new element
│ └──────────────────────────────────────────────┘ │
│ SUMMARY                                          │
└──────────────────────────────────────────────────┘
```

Why here: it's where the urge peaks (01 §6), the row already knows the criterion, the client and the
moment, and the open panel is a "now act on it" space that is only there when the viewer asked for it.
The button is prominent *in that space* (the app's primary filled button) but invisible until the viewer
opens a weak row, so it never competes with the screen's main action (play).

**Not shown on Great (3) / Outstanding (4) rows.** No urge there (01 §6), and it would turn five rows
into five buttons.

**Every call has exactly one weak row** (data rule, see SPEC §8), so the rule the viewer learns is
simple: *the weak one has a way to practise it.* One drill per call, one persona per drill.

## 4. The button

| Property | Value (all existing) |
|---|---|
| Class | `Scorecard.styles.module.css` → `.generateButton` (accent fill, `--color-on-chip` text, 6 px radius, 600 weight, `--text-size-label`, padding `0.5rem 1rem`) |
| Label | `Take it to training` |
| Accessible name | `aria-label="Take it to training: Close drill with Marta Kovac"` (visible label first, then what it opens) |
| Place | Last child of the open panel, left edge aligned with the reasoning text, `margin-top: 0.75rem`. Intrinsic width, not full width. |
| Hover | Existing `.generateButton:hover` (opacity 0.9) |
| Focus | Browser default focus ring, same as **Generate Scorecard** today. Tab order: timestamp chips → inline timestamps → button. Enter and Space activate it. |
| Press | Navigates at once. No delay, no spinner: the Training Room appearing is the feedback. |

### States

| State | Shown | Copy |
|---|---|---|
| Row closed | nothing | |
| Row open, rating 3 or 4 | nothing | |
| Row open, rating 1 or 2, never practised | button | `Take it to training` |
| Row open, rating 1 or 2, practised | one muted line above the button, then the button | `Practised · next step booked` (the drill's `doneNote`), button `Practise again` |
| Scorecard generating (rows landing) | nothing, even in landed rows | (leaving mid-run would lose the run) |
| No drill in data for this row | nothing | (data test makes this impossible; the guard keeps a bad edit silent, not broken) |

The practised line uses `Scorecard.styles.module.css` → `.statusSubtext` (muted, `--text-size-micro`).
The rating pill **does not change** after practice: only real calls are scored (02 M4).

## 5. After the tap, screen by screen

| # | Screen | What the viewer sees | Time |
|---|---|---|---|
| 1 | **Call, Close row open** | Taps **Take it to training**. | 0 |
| 2 | **Training Room** (`#/training`) | Left list: the drill is at the top and selected ("Close drill — Marta Kovac"), because the hand-off made it the most recent session, which is the real app's own rule (sorted by `lastUpdatedAt`, opens on the first). Hero shows the objective: *Book the next step before the call ends.* The conversation shows the drill's lines, ending on Marta's: *"Honestly, the price is still the problem."* The reply box has focus, with its real placeholder `Reply to Marta Kovac…`. | lands < 500 ms |
| 3 | **Viewer types, presses Enter** | Their line appears. Marta's real typing dots (`thinkingDot`) show for `min(2500, 600 + 25 × chars)` ms, then her reply. | ~1.5–2.5 s per reply |
| 4 | **Second reply books it** | *"Fine. Thursday, 10 am. Send the invite."* The drill is marked practised (saved). Nothing else appears: her line is the result. | |
| 5 | **Back on the call** (browser Back, or Main menu → Performance Review) | Opening the Close row shows `Practised · next step booked` and **Practise again**. The pill still says Poor. | |

**Practise again** = the same hand-off: the drill's conversation resets to its opening lines.

## 6. What I removed, and why

| Removed | From | Why |
|---|---|---|
| The 150 ms pressed-state delay | 02 M4 | Navigation itself is the feedback; a delay only slows the landing. |
| Header line `From Marta Kovac — Discovery call · Close at 38:10` | 02 M4 | The live roleplay view has no slot for it (`scenarioMeta` isn't rendered). The session name *Close drill — Marta Kovac* already says the client and the criterion. A new header would be new UI for a repeat of that. |
| Marta's last line "settling in" at 550 ms | 02 M4 | It needs the live drill to be written to while it is mounted. The line is simply there on landing; she's still waiting for you. |
| Result line `Next step booked: Thursday, 10 am.` + `Back to the call` link | 02 M4 | It needs new UI inside the real chat, and it repeats what Marta just said. Back already works (hash router), and the row remembers the practice. |
| "Practised **once**" counting | 02 M4 | A count adds nothing to the decision "practise again or not". One flag. |
| Auto-scroll pause after manual scroll (4 s) | 02 M3 | The real `SpeakerTranscript` doesn't have it (the Training Room's transcript behaves the same way). Same app, same behaviour. |
| Scorecard timestamp scrolls the line to `center` | 02 M3 | The real seek already scrolls the active line into view. |
| Victory Wall step subtexts | 02 M2 | Needs a copy of the real Running view to change one sentence. The real heading and subtext stay; the wins arrive in 3.4 s with the real reveal. |
| Re-landing rows on **Regenerate** | 02 M1 | The result is identical; rows stay, only the status line steps through. No flicker, nothing pretends to change. |
| Separate poster image | brief | The video's first frame *is* the poster (two tiles, no caption). One asset, not two. |
| Upload-a-file flow | brief, 01 F5 | Low score (L5/F2), and a fake upload would be a "done" signal for something that didn't happen. Every example call already has video and transcript. |
| Button on Great/Outstanding rows, on Victory Wall, in the header, in Coach replies, in transcript menus | 01 §6 | One place per action. |

## 7. Accessibility

- Button: real `<button type="button">`, accessible name starts with its visible label, reachable by Tab.
- Contrast: `--color-on-chip` on `--color-accent` is the existing Generate Scorecard pair, already shipped.
- The status line during scorecard generation is `role="status"` (polite), so screen readers hear each step.
- Reduced motion: rows and the summary appear at the same moments, with no drift (02 shared values).
- Video has no sound, so captions are burned into the picture; the transcript next to it is the text version.
- Phone: the prototype shows the desktop layout scaled (DESIGN-CHECK). Every path here works by tap alone;
  the button's tap target is as small as every other scaled control, a known limit of the scaled layout.

## 8. Assumptions (guesses, to check)

- Viewers find the button by opening the Poor row first (02 M1 puts it last, red). *Check:* in the
  presentation follow-up, ask 3 viewers "how would you practise that?" and watch where they click.
- One weak row per call is enough to teach the rule. *Check:* same session; note if anyone looks for the
  button on a Great row.
- Landing without a "result line" still feels finished. *Check:* ask "was that done?" after Marta books Thursday.
