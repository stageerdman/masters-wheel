# Prototype realism: SPEC (the one build file)

**For:** Shutter. **Owner:** Jony. **Review:** Eraser (`04-cleanup-review.md`).
Everything needed to build is here. Background and reasons: `01-research.md`, `02-magic.md`,
`03-ui-spec.md`. Where they differ, this file wins.

**Goal:** a viewer who clicks around for 3 to 5 minutes never hits a dead end, a red error or a stock
line. Every call plays, has a full transcript, a scorecard and wins. Marta's call shows the AI working.
A weak score leads to a drill in one click.

## 0. Ground rules

1. **Prototype only. `src/` is not changed.** Everything new lives in `presentation/prototype/`.
2. **Reuse the real elements.** New behaviour comes from small *wrappers* that render the real element
   (swapped in at bundle time, §1), never from copies, except the one generating view in §4.3, which
   uses the real classes.
3. **No new tokens, no new colours, no new type sizes.** Only classes that exist in `src/`.
4. **Nothing red, ever.** Every AI command resolves with a scripted success (§4, §5, §6).
5. **Nothing replays on reload.** Results are written to the mock file system the app already persists.
6. **No sound.**
7. **All motion** sits inside `@media (prefers-reduced-motion: no-preference)`. With reduced motion,
   things appear at the same moment, without movement.
8. **Logic that tests need** lives in `.mjs` files with relative imports only (`node --test`).

## 1. Files

| File | New / changed | What |
|---|---|---|
| `presentation/prototype/dummy-data.js` | changed | All data, shape in §8, content in §9. |
| `presentation/prototype/videos/<call.id>.mp4` | new, committed | One fake call video per call (§3). |
| `presentation/prototype/make-videos.mjs` | new | Renders the videos from `dummy-data.js` (§3). Run by hand: `npm run prototype:videos`. |
| `presentation/prototype/runtime/realism/steps.mjs` | new | Pure logic: step scripts, active line, reply pause, drill lookup, stub reply formatting (§4–§7). |
| `presentation/prototype/runtime/realism/store.ts` | new | Tiny external store (`useSyncExternalStore`) for the current scorecard run and practised drills. |
| `presentation/prototype/runtime/realism/Scorecard.tsx` | new wrapper | §4.3. |
| `presentation/prototype/runtime/realism/ScorecardRow.tsx` | new wrapper | §7.1. |
| `presentation/prototype/runtime/realism/SpeakerTranscript.tsx` | new wrapper | §3.5. |
| `presentation/prototype/runtime/realism/handoff.ts` | new | §7.2. |
| `presentation/prototype/runtime/ai.ts` | changed | Stubs in §4–§7. Remove `UNAVAILABLE`. |
| `presentation/prototype/runtime/seed.ts` | changed | New fields (§8), `hero.mp4`, one drill session per call, `live` calls. |
| `presentation/prototype/build.mjs` | changed | Wrapper swaps, `heroStreamUrl` patch, inline videos. |
| `presentation/prototype/realism.test.mjs` | new | Tests in §10. |
| `package.json` | changed | `"prototype:videos": "node presentation/prototype/make-videos.mjs"`; devDependency `ffmpeg-static`. |
| `presentation/prototype/README.md` | changed | Replace "Not available: video…" with what is simulated now; how to remake videos. |

### 1.1 Wrapper swaps (build.mjs)

`onResolve` maps an import of the real module to the wrapper **unless the importer is the wrapper
itself** (the wrapper imports the real module by absolute path):

| Real module (import seen from) | Wrapper |
|---|---|
| `src/elements/Scorecard/Scorecard` (from `src/elements/TextView/TextView.tsx`, the only importer) | `runtime/realism/Scorecard.tsx` |
| `src/elements/Scorecard/children/ScorecardRow/ScorecardRow` (from `Scorecard.tsx` and the wrapper) | `runtime/realism/ScorecardRow.tsx` |
| `src/elements/SpeakerTranscript/SpeakerTranscript` | `runtime/realism/SpeakerTranscript.tsx` |

Wrappers export the same name and props as the real element.

### 1.2 Video URL patch (build.mjs)

In `src/lib/records/index.ts`, `heroStreamUrl` returns `` `http://127.0.0.1:${MEDIA_SERVER_PORT}/…` ``.
Patch the body to `return window.__PROTO_MEDIA__(id, heroFileName);`, in the same loud-fail way as the
existing `HARD_NAV` patch. `__PROTO_MEDIA__` (in `runtime/boot.ts`) maps the record id to a
**blob URL** made once from the inlined base64 MP4 (`URL.createObjectURL`, cached per id). Blob URLs
seek properly; data URLs don't in every browser.

Videos are inlined as `window.PROTOTYPE_VIDEOS = { "<call.id>": "<base64>" }` in their own `<script>`
**after** the DUMMY DATA block, so the data block stays easy to edit by hand.

## 2. Flows and step counts

| Flow | Steps | Changed? |
|---|---|---|
| Watch a call | click a call, press play | +0 (works now) |
| Jump to a moment | click a transcript line, a timestamp chip or a win | +0 (works now) |
| Generate Marta's scorecard | press Generate Scorecard, wait 9.1 s | +0 |
| Find Marta's wins | press the Victory Wall's generate button, wait 3.4 s | +0 |
| Practise a weak point | 1 open the weak row · 2 press Take it to training · (lands with reply box focused) · 3 type · 4 Enter · 5 read the client · 6 type · 7 Enter → goal reached. **7 steps**; the new part is 1 click | **+1 new action** |
| Come back | 1 browser Back · 2 open the row again | +0 |

## 3. Fake call video (one per call)

### 3.1 What it is
A real H.264 MP4 that looks like a recorded video call: two speaker tiles, the active speaker outlined in
their transcript colour, and burned-in captions taken from the transcript. It is exactly
`call.durationSec` long, so the native controls show a real length (38:18 for Marta), and seeking
lands on the right line. It plays in the **real** `MediaPlayer` (native `<video controls>`), unchanged.
No sound. Frame 0 is the poster.

### 3.2 Frame layout (640 × 360, all px)

| Part | Spec |
|---|---|
| Background | `#15171c` (a meeting window: content, not app chrome) |
| Call title | top-left at (16, 16), Geist 500 12 px, `rgba(255,255,255,0.55)`, the call `title` |
| Tiles | two, 296 × 200, at (16, 56) and (328, 56), radius 10, fill `#23262d`. Left = `You`, right = client. |
| Avatar | circle 72 px, centred in the tile, fill = the speaker's colour at 35 % alpha, initials Geist 600 26 px white (`You` → "Y", `Marta Kovac` → "MK") |
| Name label | bottom-left inside the tile, 10 px in, Geist 500 13 px, `rgba(255,255,255,0.85)`. Left: `You`. Right: `Marta Kovac · Corvalla Apps` (`client · company`). |
| Active speaker | 2 px inside border on the speaking tile, colour = the speaker's `--color-speaker-N` (`#2563eb`, `#d97706`, `#0d9488`, `#7c3aed` from `src/app/globals.css`), N assigned exactly as the transcript assigns it (order of first appearance, via `speakersOf`) so the tile and the transcript stripe match. |
| Caption | centred, bottom edge at y = 344, max width 560, Geist 500 15 px / 1.35, white on `rgba(0,0,0,0.6)`, radius 6, padding 6 × 10, max 2 lines, then cut with "…". Shows the line spoken now. |
| Timing | A line's caption and border start at the line's second. The caption clears after `max(4, ceil(chars / 15))` s or at the next line, whichever is first. The border stays on the last speaker until the next line. |
| Frame 0 (poster) | both tiles, no border, no caption. |

### 3.3 How it's made (`make-videos.mjs`)
1. For each call, compute the list of *distinct frames* with their start/end seconds (a frame changes only
   at a line start or a caption clear). Pure function `videoFrames(call)` in `steps.mjs`.
2. Render each distinct frame to PNG with Playwright (Chromium, already a dependency) from one HTML
   template using the embedded Geist font (`fonts/geist-latin.woff2`).
3. Encode with `ffmpeg-static`: concat demuxer with per-image `duration`, then
   `-c:v libx264 -preset veryslow -tune stillimage -crf 30 -pix_fmt yuv420p -r 1 -g 120 -movflags +faststart -an`.
   Tune `crf`/`-g` to fit the budget.
4. Write `videos/<call.id>.mp4`. The MP4's duration must equal `durationSec` (±1 s).

**Budget:** each file ≤ 600 KB, all six ≤ 3 MB (before base64). The test enforces it.

### 3.4 Seeding
`seed.ts` writes an empty placeholder `hero.mp4` in every record folder, plus whatever field the
records summary needs to report `heroFileName = "hero.mp4"` (read how `heroFileName` is derived in
`src/lib/records`). With `heroSrc` set, `Hero` renders `MediaPlayer` and never shows "Upload video".

If the test browser (Playwright Chromium) can't decode H.264 (`video.canPlayType('video/mp4; codecs="avc1.42E01E"') === ""`),
playback assertions are skipped with a printed note. The duration check always reads the file's
`mvhd` box (pure, no extra binary), so it runs either way. Real viewers' browsers (Chrome,
Safari, Edge, Firefox) all play H.264.

### 3.5 Transcript follows the video (SpeakerTranscript wrapper)
- If the caller passes `activeIndex`, pass everything through untouched (the Training Room does).
- Otherwise: find the page's `<video>` (Performance Review has exactly one), listen to `timeupdate`,
  `seeked` and `play`, and pass `activeIndex = activeEntryIndex(entries, video.currentTime)` (from
  `@/lib/transcript`) to the real `SpeakerTranscript`. Re-attach when the video element changes
  (another call selected). Its existing `scrollIntoView` does the scrolling.
- Clicking a line, a timestamp chip, an inline `[MM:SS]` or a win already seeks through the real
  `seekTranscript` / win clip code. Nothing else to build.

## 4. Simulated scorecard generation

### 4.1 Which calls
Only calls with `live: true` (Marta) start without a scorecard. All others are seeded scored. Any call
can be **regenerated** from the header's SC button.

### 4.2 Step script (data)

`scorecardSteps(call, criteria)` in `steps.mjs` returns `Step[]`:

```ts
type Step = { text: string; ms: number; lands: string | "summary" | null };
```

| # | `text` | `ms` | `lands` |
|---|---|---|---|
| 1 | `Reading the call · ${Math.round(call.durationSec / 60)} min, ${call.transcript.length} lines…` | 2200 | `null` |
| 2–6 | `Scoring ${criterion.name}…`, one per criterion in settings order | 1100 each | that `criterion.id` |
| 7 | `Writing the summary…` | 1400 | `"summary"` |

Marta: `Reading the call · 38 min, 96 lines…`; total 9100 ms; first row visible at 3300 ms.

### 4.3 What the viewer sees (Scorecard wrapper)

The wrapper reads `run = useScorecardRun()` from the store: `{ steps, stepIndex, landed: string[], showSummary: boolean, result: { summary, items } } | null`.

**Run active = `isGenerating === true && run !== null`.** The real app only sets `isGenerating` for the
record on screen, so if the viewer opens another call mid-run, that call's scorecard never shows Marta's steps.

- **No run active** → render the real `Scorecard` with the given props.
- **Run active, first generation (no saved scorecard):** render the *result* markup of the real
  `Scorecard` with the real classes (`styles.root position.root`, the `position.header` + `h2 styles.title`
  "Scorecard", then a `p.styles.statusText.position.statusText` with `role="status"` showing the current
  step `text`, then `ul.position.list` with **only landed rows** as real `ScorecardRow`s, then the summary
  block once `showSummary`). Each landed row and the summary get the *settle* motion once:
  `600ms cubic-bezier(0.2, 0, 0, 1)`, opacity 0→1 and `translateY(4px)`→0 (reuse the keyframes from
  `VictoryWall.styles.module.css` `.reveal` if importable, otherwise the same values). No stagger.
  The status line changes text in place, no motion, and disappears when step 7 ends. It never says "Done".
- **Run active, regenerate (scorecard already saved):** render the real `Scorecard` with its rows as they
  are, and replace its "Regenerating…" line: the wrapper renders the real element with `isGenerating={false}`
  and puts the same `role="status"` step line between header and list using the markup above. Rows do not
  re-land.
- Landed rows can be opened. **Take it to training is hidden during a run** (§7.1).

### 4.4 The stub (`run_claude_once` in ai.ts)
1. Decide *kind* from the prompt: scorecard / victory wall / question analysis / client card. Use one
   phrase unique to each generator's system prompt (`src/lib/scorecard/generate.ts`,
   `src/lib/victoryWall/generate.ts`, the question analysis and client card generators). The test reads
   those files as text and checks each phrase is still there.
2. Decide *call* from the prompt: the first call whose first transcript line text appears in it.
3. Scorecard: `store.startRun(call, steps)`; tick through the steps with `setTimeout`; resolve after the
   sum of `ms` with `formatScorecardReply(call.scorecard)`: the plain labeled-line text the real parser in
   `src/lib/scorecard/generate.ts` reads (`CRITERION:`, `RATING:`, `REASONING:`, `TIMESTAMPS:` blocks, then
   a line that is exactly `===`, then `SUMMARY:`). Without the `===` line (`splitOnSeparator`) the summary
   parses as `""`. Each value is on one line (`extractLabel` reads one line). `TIMESTAMPS` is a comma list
   of `MM:SS`. The real app parses and saves it; then `store.endRun()`.
4. If the viewer leaves the call mid-run, the stub still resolves; whatever the real app does with a late
   result is fine. Reloading mid-run loses the run (the button is back). Nothing is half-saved.

Results are fixed per call: regenerate returns the same text.

## 5. Victory Wall: pulling out wins

- Calls with `live: true` start with **no** `victory_wall.json`. All others are seeded.
- Pressing the wall's generate button runs the **real** flow; the stub (`kind = victory wall`) waits
  **3400 ms** and resolves with `formatWinsReply(call.victoryWall)`: the labeled-line text that
  `parseVictoryWallReply(raw, transcriptRaw)` reads (`TYPE:`, `QUOTE:`, `TIMESTAMP:`, `WHY:`, `CLIP:` per win),
  wins in **call order** (earliest first), `CLIP` = `at − 2` to `at + 10`.
- The real app checks quotes against the transcript (`verbatim.ts`) and normalises clips (`clip.ts`), so
  every `quote` must be a verbatim substring of the line at `at` (§10 tests it, by running the real parser).
- The real `addNewResult` path sets `reveal`, so the real reveal plays: count, then cards settle with a
  90 ms stagger. Copy stays the app's own.
- Clicking a win plays its clip through the real WinCard code (the video now exists).

**Question Analysis and Client Card:** seeded on every call. Regenerate resolves after **3500 ms** with
the seeded data in their parsers' formats. Same rule: real copy, no red.

## 6. Training Room replies (`generate_roleplay_turn`)

- The command receives `{ message, persona, callAssumptions, adjustmentPhrase, resumeSessionId }`
  (`src/lib/roleplay/index.ts`). Find the drill by `args.persona.name` (one drill per client, so the name
  is unique).
- Keep a per-drill counter in `store.ts`: +1 on each call with `message !== null` (ignore `message: null`,
  the scene opener), reset to 0 by `takeToTraining`. Reply `drill.replies[min(count − 1, last)]` (the last
  reply repeats).
- Wait `replyPauseMs(text) = min(2500, 600 + 25 × text.length)` ms before resolving. The real typing dots
  show meanwhile.
- When the reply sent is `drill.replies[drill.goalReply]`, call `store.markPractised(drillId)`.
- Other roleplay stubs (`generate_setup_reply`, `generate_insight`, …) read the selected drill instead of
  the removed top-level `drill`.

## 7. Take it to training

### 7.1 The button (ScorecardRow wrapper)
Renders the real `ScorecardRow` unchanged, then, **only when** `isExpanded && item.rating <= 2 && drill
exists for this row && no scorecard run is active`, a block right after it that continues the open panel:

```
<div class="{ScorecardRow styles.panel without its border-top} + same horizontal padding as position.panel">
  {practised && <p class="{Scorecard styles.statusSubtext}">Practised · {drill.doneNote}</p>}
  <button type="button" class="{Scorecard styles.generateButton}"
          aria-label="Take it to training: {criterionName} drill with {call.client}"
          onClick={() => takeToTraining(call, item)}>
    Take it to training
  </button>
</div>
```

- One label, always `Take it to training`, practised or not. Pressing it again is the same hand-off:
  the drill's conversation resets to its opening lines.
- Left edge aligned with the reasoning text; `margin-top: 0.75rem` above the button; panel's own bottom
  padding below. Intrinsic width.
- **Finding the call for a row:** `drillForRow(calls, item)` in `steps.mjs` returns the call whose
  `scorecard.items` has the same `criterion` and `reasoning`. The test checks this is unique for every row.
- `practised` = `store.isPractised("drill-" + call.id)`, saved in `localStorage["mw-proto-practised"]`
  (array of drill ids).
- Rating pills never change.

### 7.2 The hand-off (`handoff.ts`, `takeToTraining(call, item)`)
1. Rewrite `training/drill-<call.id>/session.json` in the mock file system: round 1 `turns` = the drill's
   `lines` (fresh ids), `report: null`, `finalReport: null`, `lastUpdatedAt = new Date().toISOString()`.
   The newest session is first and selected; that's the Training Room's own rule
   (`TrainingRoom.script.ts`, sorted by `lastUpdatedAt`, opens `loaded[0]`).
2. `navigate("#/training")` (runtime/router.ts). No delay.
3. When the composer mounts, focus `input[placeholder^="Reply to"]` (poll by `requestAnimationFrame`,
   give up after 1 s). Its real placeholder reads `Reply to Marta Kovac…`.
4. Reset this drill's reply counter in `store.ts` to 0 (§6).

Landing target: under 500 ms on a laptop. No result line, no extra link: the goal reply is the ending
(see 03 §6), and Back works.

### 7.3 Drill sessions (seed.ts)
One `chatRoleplay` session per call with a weak row, id `drill-<call.id>`, same shape as today's
`close-drill`:
`name` = `${criterionName} drill — ${call.client}` (e.g. `Close drill — Marta Kovac`),
`scenarioTitle` = `name`, `scenarioMeta` = `From ${call.title}`, `trainingObjective` = `drill.objective`,
`persona.name` = `call.client`, `persona.sourceRecordId` = the record id, `phase: "live"`,
round 1 turns = `drill.lines`. `lastUpdatedAt`: Marta's drill newest (`2026-12-02T09:00:00Z`), the
others one day apart going back, in the calls' order. The Coach chat's tag points at
`drill-marta-discovery`.

## 8. Data shapes (`dummy-data.js`)

```ts
type Speaker = "You" | string;                 // "You" = the salesperson; else the client's full name
type Line = [seconds: number, speaker: Speaker, text: string];
type Rating = 1 | 2 | 3 | 4;                   // poor, good, great, outstanding

type Drill = {
  objective: string;                            // shown as the drill's hero line
  lines: ["persona" | "user", string][];        // the moment, ending on a "persona" line
  replies: string[];                            // the client's answers in order; last one repeats
  goalReply: number;                            // index in replies that meets the objective
  doneNote: string;                             // "Practised · {doneNote}" on the row
};

type ScorecardItem = {
  criterion: string;                            // a criteria[].id, items in criteria order
  rating: Rating;
  reasoning: string;                            // may contain [MM:SS], each must hit a line
  at: number[];                                 // seconds, each equal to a transcript line's second
  drill?: Drill;                                // required when rating <= 2, absent otherwise
};

type Call = {
  id: string;                                   // NEW. kebab slug: video file, drill id, store keys
  title: string;
  date: string;                                 // YYYY-MM-DD
  state: "closed" | "failed" | "postponed" | "notQualified" | null;
  amount?: number; currency?: "EUR";
  reviewed: boolean;
  live?: true;                                  // NEW. Start without scorecard + Victory Wall
  client: string;                               // NEW. client's full name, as in the transcript
  company: string;                              // NEW. shown on the video tile
  durationSec: number;                          // NEW. video length; last line <= durationSec - 3
  transcript: Line[];                           // full call, see §9.1
  scorecard: { summary: string; items: ScorecardItem[] };   // summary never ""
  victoryWall: { type: WinType; quote: string; at: number; why: string }[];
  questions: { q: string; a: string; at: number }[];
  clientCard: { problem; avoiding; whyNow; ifNotResolved; whyNotYet; offered; nextStep: string };
};
```

Top-level: `space`, `business`, `criteria` unchanged; `calls: Call[]`; **remove `drill`**; `coach` and
`chats` unchanged except the tag (§7.3).

**Rule: every call has exactly one item with `rating <= 2`, and it has a `drill`.**

## 9. The content

All names are invented. "Brightline Studio" is renamed **Pinewick Studio** (Brightline is a real
company). Dates are spread over six weeks so the list feels like a pipeline.

| id | title | date | state | amount | client | company | durationSec | lines |
|---|---|---|---|---|---|---|---|---|
| `marta-discovery` | Marta Kovac — Discovery call | 2026-12-01 | null, **live**, reviewed false | 12000 | Marta Kovac | Corvalla Apps | 2298 (38:18) | 96 |
| `jonas-intro` | Jonas Weber — Intro call | 2026-11-24 | postponed | 9000 | Jonas Weber | Altenried Bau | 1085 (18:05) | 45 |
| `northwind-demo` | Northwind Logistics — Demo | 2026-11-12 | closed | 8400 | Pieter Janssen | Northwind Logistics | 3160 (52:40) | 130 |
| `elena-renewal` | Elena Varga — Renewal | 2026-11-05 | closed | 5200 | Elena Varga | Oskarby Clinics | 1458 (24:18) | 60 |
| `tomas-pricing` | Tomas Hruby — Pricing call | 2026-10-29 | failed | 4500 | Tomas Hruby | Stavna Fittings | 1862 (31:02) | 78 |
| `pinewick-discovery` | Pinewick Studio — Discovery | 2026-10-22 | notQualified | — | Sofie Lindqvist | Pinewick Studio | 1290 (21:30) | 54 |

### 9.1 Transcript rules (all calls)
- About 2.5 lines per minute (the counts above), spread over the whole call. No gap over 90 s.
- Natural speech: short turns, some filler ("yeah, so…", "right", "mm, okay"), the client says their own
  company name at least once, the rep is always `You`.
- Each call follows its **beats** below. Lines quoted below are **verbatim** and at the given second.
- Every `at` in scorecards, wins and questions, and every `[MM:SS]` in reasoning, equals one line's second.

### 9.2 Marta Kovac — Discovery call (live demo)

Beats: 0:00–1:00 opening (keep today's lines at 4, 11, 17, 22, 29, 36, 52, 58 verbatim) · 1–10 min
discovery: who owns onboarding (nobody since the move), today's tools (a wiki and shadowing), eight
hires starting in January · 10–14 min value: the first two weeks of a new hire, role-based checklists ·
14:50 objection (keep 890, 897, 905 verbatim) · 15–37 min seats (40), rollout, IT, the mobile app ·
37:42 the price returns, and the call ends without a next step:

| sec | speaker | text |
|---|---|---|
| 2262 | Marta Kovac | Honestly, the price is still the problem. |
| 2270 | Marta Kovac | Let me think about it over the weekend. |
| 2290 | You | Great talking, Marta. I'll send over the summary. |
| 2294 | Marta Kovac | Thanks. Bye for now. |

Scorecard, summary: *Strong discovery: Marta named her own cost. The call ended without a next step.*

| criterion | rating | at | reasoning |
|---|---|---|---|
| opening | 3 | 4 | You opened with her world, the new office, before any pitch. |
| discovery | 3 | 29 | Marta put her own number on the cost of waiting. |
| value | 3 | 52 | You put the value in her words: time back for the mobile app. |
| objection | 4 | 897 | You put the price next to the hires she had already named. |
| close | **1** | 2290 | She raised the price again at [37:42] and the call ended without a booked next step. |

Close drill: objective *Book the next step before the call ends.* · lines:
`persona` "Put that way, it's cheaper than waiting." / `user` "Great. So shall we get the annual plan
started?" / `persona` "Honestly, the price is still the problem." · replies: "Thursday could work. What
would we cover?" / **"Fine. Thursday, 10 am. Send the invite."** (goalReply 1) / "Anything else you need
from me before then?" / "Talk Thursday, then." · doneNote `next step booked`.

Wins, questions and client card: keep today's (they already point at 4, 29, 897 and 17, 29, 52).

### 9.3 Jonas Weber — Intro call (postponed)

Beats: opening, he has only twenty minutes (keep today's 3, 9, 15 verbatim) · what the company does
(site crews, two site managers leaving in March, he never says it unprompted) · **6:52** the rep jumps
to dates · they agree to talk in January · close: a call booked for 8 January.

| sec | speaker | text |
|---|---|---|
| 405 | Jonas Weber | We're looking at a few tools, nothing urgent. |
| 412 | You | Okay. So, when would you want to start? |
| 1040 | You | Then let's put the eighth of January in the calendar. |

Scorecard (summary: *A friendly, efficient intro. You never found out why now, so it slipped to January.*):
opening 3 at 15 "You respected his twenty minutes and set the agenda." · **discovery 2** at 412 "You
asked about dates before finding out why now. He postponed to January." · value 3 · objection 3 · close 3
at 1040 "You left with a booked date, even if it's a late one." (Shutter writes the value/objection
reasoning and picks their `at` lines.)

Discovery drill: objective *Find out why now before you talk about dates.* · lines: `persona` "We're
looking at a few tools, nothing urgent." · replies: "Well, our two site managers leave in March." /
**"If nobody's trained by then, we stall. So yes, February at the latest."** (1) / "What do you need from
me?" / "Alright." · doneNote `found why now`.

Wins: keep today's at 15 + one `next-step-locked` on the line at 1040. Questions: 3. Client card: why
now = unknown ("not discussed").

### 9.4 Northwind Logistics — Demo (closed)

Beats: opening with Pieter Janssen (Head of Operations) and two warehouse leads · recap of discovery ·
demo tailored to warehouse shift onboarding · ROI in their numbers (11 days to 4 days) · **31:20** the
data question · pricing accepted · signed order form promised for Friday.

| sec | speaker | text |
|---|---|---|
| 1875 | Pieter Janssen | Our IT team will ask where the data is stored. |
| 1880 | You | It's all secure, I promise you that. |
| 3100 | Pieter Janssen | Send the order form. We'll sign it Friday. |

Scorecard (summary: *A demo built on their own numbers. One soft answer on data, and it closed anyway.*):
opening 4 · discovery 3 · value 4 · **objection 2** at 1880 "You answered the data question with a
promise. A one-page security summary would have closed it." · close 4 at 3100.

Objection drill: objective *Answer the data question with proof, not a promise.* · lines: `persona` "Our
IT team will ask where the data is stored." · replies: "Okay, and what can I show them?" / **"A one-page
summary works. Send it today and we'll sign Friday."** (1) / "Good. Anything else from my side?" /
"Thanks, that's all." · doneNote `proof offered`.

Wins: 4 (rapport, value-made-clear, active-listening, strong-close at 3100). Questions: 3. Client card.

### 9.5 Elena Varga — Renewal (closed)

Beats: **0:06** the rep opens with the price · Elena is short at first · it comes out that the second
clinic only adopted it in June · the rep recovers, plans training for the second clinic · renewal agreed.

| sec | speaker | text |
|---|---|---|
| 6 | You | Elena, hi. So the renewal is due on the fifteenth, and the new price is 5,200. |
| 14 | Elena Varga | Hi. Right. Can we talk about how the year went first? |
| 1380 | Elena Varga | Fine, send the renewal. And book the training for the second clinic. |

Scorecard (summary: *A rocky start on price, then a good recovery around the second clinic.*):
**opening 2** at 6 "You opened with the renewal price before asking how the year went." · discovery 3 ·
value 3 · objection 3 · close 4 at 1380.

Opening drill: objective *Ask how the year went before you talk about price.* · lines: `persona` "Hi!
Sorry, back-to-back today. Where do we start?" · replies: "Honestly? Mixed. The second clinic only started
using it in June." / **"Fair point. Okay, let's talk about the second clinic first."** (1) / "Good. And
then the renewal." / "Sounds good." · doneNote `the year came first`.

Wins: 2. Questions: 3. Client card.

### 9.6 Tomas Hruby — Pricing call (failed)

Beats: recap of the proposal · Tomas's numbers come early: new hires take six weeks to be useful ·
**22:00** he asks for 20 % off · the rep offers 10 % without tying it to value · he loses interest ·
clear no at the end.

| sec | speaker | text |
|---|---|---|
| 300 | Tomas Hruby | Every new hire takes us about six weeks to be useful. |
| 1315 | Tomas Hruby | Can you do 20% off? Otherwise it's a no. |
| 1320 | You | Let me see what I can do. Maybe 10%. |
| 1830 | Tomas Hruby | Then it's a no for this year. Thanks for being straight. |

Scorecard (summary: *He gave you his numbers early. You answered the price with a discount instead.*):
opening 3 · discovery 3 at 300 · value 3 · **objection 1** at 1320
"You offered a discount before tying the price to his own numbers [05:00]." · close 3 at 1830 "You asked
for a clear yes or no and got an honest no."

Objection drill: objective *Answer the discount request with his own numbers.* · lines: `persona` "Can
you do 20% off? Otherwise it's a no." · replies: "Which numbers? Remind me." / **"Hm. Six weeks per hire
is real money. Okay, send the full-price offer."** (1) / "Fine. I'll look at it this week." / "Okay." ·
doneNote `price held`.

Wins: 2 (great-question at 300, rapport). Questions: 3. Client card.

### 9.7 Pinewick Studio — Discovery (not qualified)

Beats: Sofie Lindqvist, founder of a six-person design studio · **4:00** the rep shows a feature too
early · then good questions: they hire twice a year · both agree it's not a fit yet.

| sec | speaker | text |
|---|---|---|
| 232 | Sofie Lindqvist | So what does it actually do? |
| 240 | You | Let me show you the checklist builder, it's our favourite feature. |
| 610 | Sofie Lindqvist | We're six people. We hire maybe twice a year. |
| 1250 | You | Then I don't think we're a fit yet. Shall I check back next autumn? |

Scorecard (summary: *An honest no: you found there was no real problem, after showing features too early.*):
opening 3 · discovery 3 at 610 "You found out they hire twice a year, so there was no real pain." ·
**value 2** at 240 "You showed features before she had named a problem." · objection 3 · close 3 at 1250.

Value drill: objective *Find her problem before you show a feature.* · lines: `persona` "So what does it
actually do?" · replies: "We're six people. We hire maybe twice a year." / **"Then honestly, it's
probably not for us yet. Thanks for asking straight."** (1) / "Sure, check back next year." / "Bye." ·
doneNote `honest fit check`.

Wins: 2 (active-listening at 610, next-step-locked at 1250). Questions: 3. Client card.

## 10. Tests (`realism.test.mjs`, part of `npm test`)

Data (pure, from `dummy-data.js` + `steps.mjs`):
1. Every call has `id`, `client`, `company`, `durationSec`, a non-empty `summary`, 5 items in criteria order.
2. Exactly one item per call has `rating <= 2`, and it has a complete `drill`; no other item has a drill.
3. Every `at`, every win `at`, every question `at` and every `[MM:SS]` in reasoning equals a transcript line's second.
4. Every win `quote` is a substring of the line at its `at`; running the real `parseVictoryWallReply` on
   `formatWinsReply(...)` returns every win.
5. `formatScorecardReply` output follows the parser's rules: single-line `CRITERION:` / `RATING:` /
   `REASONING:` / `TIMESTAMPS:` blocks, a `===` line, then `SUMMARY:`. The test also reads
   `src/lib/scorecard/generate.ts` as text and checks `"==="` and the four labels are still there
   (`parseScorecardReply` isn't exported and uses `@/` imports, so `node --test` can't call it; `src/`
   stays untouched). The real parse is proved by click-through test 14 (rows **and** summary appear).
6. Line counts within ±10 % of §9; no gap over 90 s; last line ≤ `durationSec − 3`.
7. `scorecardSteps` for Marta = the table in §4.2, total 9100 ms.
8. `drillForRow` is unique for every weak row.
9. `replyPauseMs`: 10 chars → 850, 200 chars → 2500.
10. Each `run_claude_once` kind phrase is still present in its generator's source file.
11. No real names: keep the existing no-real-user-data check; "Brightline" no longer appears.

Videos:
12. One file per call, size budget (§3.3), duration = `durationSec` ±1 s.

Click-through (extend `prototype.test.mjs`, laptop and phone):
13. Marta's call: the media slot has a `<video>`, no "Upload video".
14. Generate Scorecard: the status line reads `Reading the call · 38 min, 96 lines…`, the Opening row is
    present by ~3.5 s, Close last, summary at ~9.1 s; no element with the error class anywhere.
15. Open the Close row → **Take it to training** → `#/training`, drill "Close drill — Marta Kovac" selected,
    reply input focused. Type, get two replies, the second is "Fine. Thursday, 10 am. Send the invite."
16. Browser Back to the call, open Close: `Practised · next step booked` above **Take it to training**;
    pill still Poor.
17. Open a Great row: no button. Reload: the scorecard is still there, nothing animates.

## 11. Out of scope (and why)

- Uploading your own call or transcript (01 F5, F14): low score, and a fake upload claims something that
  didn't happen. Modals stay as they are.
- Coach changes: already fine (01 F13). It may name the drill in words; it gets no button.
- Changes to `src/`. If the team wants "Take it to training" in the real app, it's a separate feature.

## 12. Choices made without asking (for Columbo)

- Prototype-only, through wrappers, so the pixel check against the real app stays meaningful.
- One weak row per call, so one drill per client and one clear rule.
- MP4 with burned-in captions instead of a DOM overlay: the real `MediaPlayer` stays untouched.
- Marta's Value moved from 2 to 3 (one weak row); Brightline renamed Pinewick (real company name).
- No result line or "Back to the call" link after the drill (03 §6).
