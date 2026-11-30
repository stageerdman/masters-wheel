# Victory Wall: build spec (final)

Feature **f-add-victory-wall**. Roadmap: `updates/2026-12-01 VICTORY-WALL - OPEN/update v1.md`.
This is **the single build spec**. It folds in `01-research.md` (Columbo), `02-magic.md` (Merlin), `03-design.md` (Jony) and `04-review.md` (Eraser). **Where they differ, this file wins.** Builder: Uncle Bob.

## 1. Goal
"I trigger it like Analytics and my wins appear on the wall." On demand, extract the salesperson's **wins** from one session's transcript, save them with the session, and show them as the **Victory Wall** category in that session's Detail view. Each win is a real moment, quoted word for word, with its own **clip** of the call (a few seconds up to **2 minutes**, enough to understand what was happening). The wall is a **one-column feed of clip cards**, like the Instagram home page on a computer: scroll down, press play on a card, watch that moment.

## 2. Decisions (open questions closed)
| Question | Decision |
|---|---|
| What "like Analytics" means | The per-session Question Analysis pattern: a Detail bookmark plus one button. Not the Main Menu "Analytics" panel. (This is still an assumption; the P1 manual check confirms it with the user.) |
| Bookmark position | `questions, clientCard, scorecard, wins, transcript` |
| Win types | The seven below, unchanged |
| Model / effort | **The default model, with no override** (like `clientCard/generate.ts`). This is judgment work. |
| Clip per win (user's feature brief) | **In v1.** Each placed win has `clipStartSec`/`clipEndSec`: at least 3 s, at most **120 s**, starting at or before the quote. The model picks the window for context. The parser enforces the limits. |
| How a clip is "cropped" | **No new video files.** The card plays a window of the session's own hero video: the same `heroSrc` stream (`heroStreamUrl`), with media fragment `#t=start,end` and a hard stop at `clipEndSec`. Nothing is re-encoded or written. |
| Feed (user's feature brief) | **In v1**, inside the Victory Wall pane: a one-column feed of clip cards in call order (Instagram home page on a computer). This is the per-session feed. The cross-session feed is still out (below). |
| Playback | Click to play, no autoplay, sound on, native controls. **One clip plays at a time**: starting one pauses any other card. |
| Session with no hero video (transcript only) | The cards still show type, time, quote and why, with no player. Uploading a video later makes the clips appear without a re-run (the window is already saved). |
| Seek offset | Replaced by the clip window (its start already gives the run-up). The old −2 s / `winSeekSeconds` is dropped. QA and Scorecard are unchanged. |
| Where "reveal seen" lives | In memory only. Nothing is persisted. |
| Training sessions | Allowed, with no special case |
| Zero-win re-run | Replaces the old wins (shown honestly as "no wins") |
| Cross-session wall (one feed of wins from all calls), edit/pin, clip export/download, MCP, auto-run, streaks | Out of scope (v1) |

## 3. The flow and step count
Performance Review → select a session → Detail → **Victory Wall** bookmark → **Find my wins** → wins appear.

- **2 clicks from a selected session** (bookmark, button), plus the wait. The bookmark is remembered (`useSplitRail` saves `activeTop`), so from the second session on it's **select + Find my wins**. Re-opening a saved wall: select only, with no wait.
- **Exactly one trigger:** the button inside the Victory Wall pane (labelled Find my wins / Find again / Try again by state, all the same `onGenerate`). **No** Main Menu item, header `ActionIsland` button, context menu or auto-run.
- **Exactly one place to see wins:** the Victory Wall bookmark (in either `SplitRail` pane).
- No transcript: the button still shows. Clicking it opens the existing native "No transcript yet" info dialog (the same guard as `generateQuestionAnalysis`), with no state change.

## 4. Data shape
`src/lib/victoryWall/index.ts` (relative imports only, so `node --test` can load it):
```ts
export type WinType =
  | "great-question" | "objection-handled" | "strong-close" | "rapport"
  | "value-made-clear" | "active-listening" | "next-step-locked";

export type Win = {
  id: string;                  // "w1".."w6", assigned by the parser after sorting
  type: WinType;
  quote: string;               // verbatim from the transcript, seller only, call language; "…" allowed for trims
  timestampSec: number | null; // where the quote starts; null = can't be placed → no time, no clip
  clipStartSec: number | null; // clip window in the session video; both null exactly when timestampSec is null
  clipEndSec: number | null;   // 3 s ≤ clipEndSec − clipStartSec ≤ 120 s; clipStartSec ≤ timestampSec < clipEndSec
  why: string;                 // one sentence: the skill and its effect
};

export const CLIP_MIN_SEC = 3;
export const CLIP_MAX_SEC = 120;

export type VictoryWall = {
  generatedAt: string;         // ISO
  wins: Win[];                 // 0–6, call order (ascending timestampSec, nulls last)
};
```
- Stored as `victory_wall.json` in the record folder (`readVictoryWall` / `writeVictoryWall` in `src/lib/records/index.ts`, mirroring the question-analysis pair). `parseVictoryWall(text): VictoryWall | null` lives in **`src/lib/victoryWall/index.ts`**, not in `records`, and returns `null` for malformed JSON. Reason: `records/index.ts` imports through `@/` aliases and Tauri APIs, so `node --test` can't load it; the pure parser must sit in the relative-import module to be testable. `readVictoryWall` calls it. A win in the file without the clip fields reads as `clipStartSec`/`clipEndSec` = `null` (a text-only card), so it never fails.
- `VideoRecord.victoryWall: VictoryWall | null`, built as `victoryWalls[id] ?? null` (exactly like QA, with no `undefined` loading state). Lazy-loaded on session select.
- Run status is **not on disk**. It's derived from the file plus two in-memory slots per session in `PerformanceReview.script.ts`: `victoryWallGenerating`, `victoryWallError`. The file existing means "done".

**Type labels (`WIN_TYPE_META`):** Great question · Objection handled · Strong close · Rapport · Value made clear · Active listening · Next step locked.

### Generation (`src/lib/victoryWall/generate.ts`)
- One `run_claude_once` call with **no** `model`/`effort` override. The transcript goes in as the message.
- Prompt rules: salesperson only (never the prospect). Quote **word for word** from the transcript, trimming only with "…". Use the call's language and never translate. Return 0–6 wins and never pad. Reward moves that serve the client, not pressure or manipulation. Not a win: filler, "does that make sense?" check-ins, moments that changed nothing. Use the exact `[mm:ss]`/`[h:mm:ss]` of the line where the quote starts, or `none`. **Clip:** pick the shortest window that lets a viewer understand the moment: start where the setup begins (e.g. the prospect's question or objection), end when the moment lands. It must contain the quote and last from a few seconds up to **2 minutes at most**. Use transcript timestamps, or `none` when TIMESTAMP is `none`.
- Reply format, one block per win, in call order, nothing else:
  ```
  TYPE: <one of the seven type ids>
  QUOTE: <verbatim words, one line>
  TIMESTAMP: <mm:ss | h:mm:ss | none>
  CLIP: <start mm:ss | h:mm:ss> - <end mm:ss | h:mm:ss>   (or: none)
  WHY: <one sentence, one line>
  ```
- `parseVictoryWallReply(raw, transcriptRaw)` does the following:
  1. Split on `^TYPE:`. Take labels with the same `extractLabel` tolerance as QA.
  2. Skip a block with TYPE, QUOTE, TIMESTAMP or WHY missing. Drop unknown types. (A missing or bad CLIP line does **not** skip the block. Step 4 fills it in.)
  3. `none` becomes `null`. Parse `[h:mm:ss]`/`mm:ss` with `parseTimestampToSeconds` from `../transcript/formats.ts`. CLIP is split on the first `-` (spaces and `[ ]` allowed) into two such times.
  4. Set the clip with `normalizeClip(timestampSec, start, end)` (below).
  5. **Drop any win whose quote fails `quoteIsVerbatim(quote, transcriptRaw)`.**
  6. Sort by `timestampSec` (nulls last), keep the first 6, and assign ids `w1…wN`.
- `normalizeClip(t, start, end): { clipStartSec, clipEndSec }`, pure, exported from `generate.ts`. Rules apply in this order:
  1. `t === null` gives `{ null, null }`.
  2. If `start`/`end` is missing, `end ≤ start` or `end ≤ t`, use the fallback window `[max(0, t − 5), t + 25]`.
  3. If `start > t`, set `start = t`.
  4. If `end − start > 120`, set `end = start + 120`. If `end` is now `≤ t`, set `start = max(0, t − 5)` and `end = start + 120`.
  5. If `end − start < 3`, set `end = start + 3`.

  Seconds stay whole numbers. The end may pass the video's real length, and the player simply stops at the end.
- `quoteIsVerbatim`: remove `[…]` timestamp tokens from the transcript. Lowercase both strings, turn every non-letter/non-digit (Unicode) into a space, and collapse spaces. Split the quote on "…" (and "..."). Every non-empty fragment must appear in the transcript, **in order**.
- An empty or fully-dropped reply returns `{ generatedAt, wins: [] }`. It **does not throw.** A CLI failure does throw (as QA does).

### Pure helpers (`src/lib/victoryWall/view.ts`, the tested logic the element uses)
```ts
type VictoryWallStatus =
  | "notRun" | "running" | "error" | "wins" | "noWins" | "rerunning" | "rerunFailed";
victoryWallStatus(data: VictoryWall | null, isGenerating: boolean, error: string | null): VictoryWallStatus
winCountLabel(n: number): string                 // "1 win" / "4 wins"
winAriaLabel(typeLabel: string, timestampSec: number | null): string // "Win: Objection handled, 12:34" / "Win: Rapport"
clipSrc(heroSrc: string, start: number, end: number): string        // `${heroSrc}#t=${start},${end}`
clipLengthLabel(start: number, end: number): string                 // 45 → "45 s", 120 → "2:00", 75 → "1:15"
clipAriaLabel(typeLabel: string, start: number, end: number): string // "Clip: Objection handled, 12:30, 45 s"
shouldStopClip(currentTime: number, end: number): boolean           // currentTime >= end
hasClip(win: Win, heroSrc: string | null): boolean                  // heroSrc !== null && clipStartSec !== null && clipEndSec !== null
addNewResult(set: ReadonlySet<string>, id: string): Set<string>
markRevealed(set: ReadonlySet<string>, id: string): Set<string>
```
| `data` | generating | error | status |
|---|---|---|---|
| `null` | false | null | `notRun` |
| `null` | true | any | `running` |
| `null` | false | set | `error` |
| wins > 0 | false | null | `wins` |
| wins = 0 | false | null | `noWins` |
| set | true | any | `rerunning` |
| set | false | set | `rerunFailed` |

## 5. Screens and states
### Bookmark
`PerformanceReview.data.ts`:
```ts
export type ContentKind = "questions" | "clientCard" | "scorecard" | "wins" | "transcript";
export const CONTENT_KIND_ORDER: ContentKind[] = ["questions", "clientCard", "scorecard", "wins", "transcript"];
wins: { label: "VW", name: "Victory Wall", icon: WinsIcon, color: "var(--color-bookmark-wins)" },
```
- `WinsIcon` is a laurel wreath, a new export in `KindIcon.tsx`, using the same `Icon` wrapper (stroke 2, `currentColor`, no fills). The starting paths are in `03-design.md`.
- **One new token**, in the category palette of `globals.css`: `--color-bookmark-wins: #9a6b2f`, with dark value `#b8864f` inside the existing dark `:root` block. Nothing else is new.
- `TextView`: add a `kind === "wins"` branch. Make Scorecard an explicit `kind === "scorecard"` branch and end with `const exhaustive: never = kind`. **Today it falls through to Scorecard**, which would silently render Scorecard for `"wins"`.

### Element files (the element convention: `.tsx` + `.styles.module.css` + `.position.module.css`, `data-construction` on every styled node)
- `src/elements/VictoryWall/`: the pane. Its classes and values are copied from `QuestionAnalysis` (`root`, `empty`, `statusText`, `statusSubtext`, `errorText`, `generateButton`, `header`, `title`, `count`, `list`), plus `againButton`, `noWinsTitle` and `reveal`. It renders by `switch (victoryWallStatus(...))`.
- `src/elements/VictoryWall/children/WinCard/`: one feed card, one win. Its player follows `TrainingRoom/children/Hero/children/ClipFeedItem` (a native `<video controls>` on top, then text). Its text follows `QuestionRow`.
- `src/elements/VictoryWall/children/WinTypeIcon/`: the seven type icons (paths in `03-design.md`).
- `src/elements/VictoryWall/VictoryWall.data.ts`: `WIN_TYPE_META`.

Props:
```ts
type VictoryWallProps = {
  data: VictoryWall | null; isGenerating: boolean; error: string | null;
  onGenerate: () => void; heroSrc: string | null;
  reveal: boolean; onRevealed: () => void;
};
type WinCardProps = {
  win: Win; index: number; reveal: boolean; heroSrc: string | null;
  isPlaying: boolean; onPlay: (winId: string) => void; // VictoryWall keeps `playingId`; a card whose isPlaying turns false pauses itself
};
```
New `Detail`/`TextView` props, threaded in both panes exactly like QA's: `isGeneratingVictoryWall`, `onGenerateVictoryWall`, `victoryWallError`, `victoryWallReveal`, `onVictoryWallRevealed`, and **`heroSrc`** (already returned by `usePerformanceReviewData` and passed to `Hero`; now passed to `Detail` too).

### States (all inside the `VictoryWall` root; "centred" = QA's `root + empty`, "list" = QA's `header + list`)
| Status | What shows |
|---|---|
| `notRun` | Centred: one primary `generateButton` **Find my wins**. Nothing else (no intro text, no icon). Not autofocused. |
| `running` | Centred, `role="status"`: **Finding your wins…** / *This can take a minute.* No spinner, no button. Leaving and coming back shows it again until the run ends. |
| `wins` | Feed. Header: `<h2>` **Victory Wall**, then on the right the `count` (**1 win** / **N wins**) and the quiet `againButton` **Find again**. Then a `<ul>` feed of `WinCard`s in call order: one column, `max-width: 560px`, centred in the pane, `gap: 1.5rem`. The pane scrolls, and each card's height follows its 16:9 player. |
| `noWins` | Centred, no motion, **never** `errorText`: `noWinsTitle` **No clear wins on this call.** / `statusSubtext` *Nothing stood out enough to count.* / quiet `againButton` **Find again**. No header, no "0 wins". |
| `error` | Centred, as in QA: `errorText` with the message (`role="alert"`), then primary `generateButton` **Try again**. |
| `rerunning` | Old wins: the list stays readable and clickable, and in the header **Find again** is replaced by `statusText` **Finding your wins…** (`role="status"`). The count stays. Old no-wins: the centred `running` block. |
| `rerunFailed` | Old wins: the list stays, with an `errorText` line (`role="alert"`) under the header and **Find again** back in the header as the one retry. Old no-wins: the no-wins block with the `errorText` line above **Find again**. The file is never touched by a failed run. |

On re-run success, the new result fully replaces the old one, is written to disk, and its id goes into the reveal set (zero wins → `noWins`).

### Win card (one feed post)
Top to bottom:
1. **Clip player, only if `hasClip(win, heroSrc)`.** It's a `<video controls preload="metadata" playsInline>` with `src={clipSrc(heroSrc, clipStartSec, clipEndSec)}` and `aria-label={clipAriaLabel(...)}`, at full card width, `aspect-ratio: 16/9`, background `#000`, using the media radius/styles copied from `ClipFeedItem`. There's **no `autoPlay`**, no `muted` and no `loop`. The `#t=` fragment opens it on the clip's first frame. Behaviour:
   - `onPlay`: if `currentTime < clipStartSec` or `shouldStopClip(currentTime, clipEndSec)`, set `currentTime = clipStartSec` (pressing play again replays the clip). Then call `onPlay(win.id)`.
   - `onTimeUpdate`: if `shouldStopClip(currentTime, clipEndSec)`, pause and set `currentTime = clipEndSec`. This is a hard stop, because the fragment's end is only a hint.
   - When `isPlaying` turns false while the clip is playing, pause it. That gives one clip at a time.
   - The user may scrub outside the window with the native controls. That's allowed and isn't fought, and the next play goes back to the clip start.
2. **Meta row:** `WinTypeIcon` (14 px) + type label (`--color-bookmark-wins`, micro, 600). On the right is the plain-text time `formatTimestamp(timestampSec)` and, when there's a clip, ` · {clipLengthLabel}` (`--color-text-muted`, micro, tabular numbers). It's **not a button**, because playback lives in the player. It shows only if `timestampSec !== null`.
3. The `<blockquote>` quote in “ ” (`--color-text`, body, 600, never truncated).
4. The `<p>` why line (`--color-text-muted`, label).

The root is `<article aria-label={winAriaLabel(...)}>`, with padding `0 0 1.5rem` and a 1 px `--color-border` bottom rule (no shadow or box, matching the flat Master's Circle cards). The text block has `padding: 0.75rem 0 0`.
- With no clip (no hero video, or `timestampSec === null`), the card is the text block only, the same layout without the player.
- Reading order: clip → type → time → quote → why.

### Magic (final)
1. **Wins land one by one.** Only when `reveal` is true: each card (and the header count, with `--i: 0`) gets `.reveal`, which is `win-settle 600ms cubic-bezier(0.2,0,0,1) both` with `animation-delay: calc(var(--i) * 90ms)`, from `opacity:0; translateY(4px)`. It lives inside `@media (prefers-reduced-motion: no-preference)`, so reduced motion shows everything at once. The script adds the id to an in-memory set when `generateVictoryWall` succeeds. `VictoryWall` calls `onRevealed()` once in an effect after rendering with `reveal === true`, and the id is removed. It never plays on load, re-open, relaunch or session switch. Cards can be clicked from the first frame.
2. **Run-up:** each clip starts at the setup, not at the quote, so the moment plays with its context (the clip window above).
3. **Honest no wins:** a static, calm state (above).
- No sound, no bookmark badge, no shimmer, no counter animation, no themed labels.

### Accessibility
Native `<button>`s and native `<video controls>` only. The Tab order is Find again, then each clip player top to bottom. Every player has `aria-label={clipAriaLabel(...)}`. Focus is shown as `box-shadow: 0 0 0 2px var(--color-accent)` on `:focus-visible`, **never `outline`**. Targets are at least 24 px. Use `role="status"` for running and `role="alert"` for errors. The type icon always sits beside its text label.

### Copy (final)
| Where | Text |
|---|---|
| Bookmark name / fallback | Victory Wall / VW |
| Primary button | Find my wins |
| Running (first run and re-run) | Finding your wins… / This can take a minute. |
| Header | Victory Wall · 1 win / N wins |
| Re-run button | Find again |
| No wins | No clear wins on this call. / Nothing stood out enough to count. |
| Error retry | Try again |
| Card time | {mm:ss} · {45 s / 1:15 / 2:00} |
| Clip label (screen reader) | Clip: {type}, {start mm:ss}, {length} |

## 6. Phases and tests
Every phase ends with `npm run lint`, `npx tsc --noEmit` and `npm test` (plus `cargo check` if Rust is touched), plus its own tests below. Tests are `node --test` files in `src/lib/victoryWall/*.test.mjs` (the project has no React render harness). **Source-text tests** read `.ts/.tsx` files with `fs` and assert on their text. Live click-through can't be done by agents (CLAUDE.md), so each phase lists the user's manual check.

### P1: the trigger (reusing the Question Analysis pattern)
- `ContentKind` `"wins"` at the position above, its `CONTENT_KIND_META` entry, `WinsIcon`, and the one token.
- `VideoRecord.victoryWall`. `PerformanceReview.script.ts`: `victoryWalls`, `victoryWallGenerating`, `victoryWallError`, `generateVictoryWall(id)` (a line-for-line sibling of `generateQuestionAnalysis`, with the same transcript guard), exposed as `onGenerateVictoryWall` / `isGeneratingVictoryWall` / `victoryWallError`. These are threaded through `PerformanceReview.tsx` → `Detail` → `TextView` in both panes.
- `TextView`: the `"wins"` branch (a placeholder with the one **Find my wins** button is enough), an explicit `"scorecard"` branch, and the `never` check.
- Nothing added to `MainMenu`, `AppHeader`/`ActionIsland` or any menu.
- **Tests:** (source-text) `CONTENT_KIND_ORDER` lists `"wins"` right before `"transcript"`. `TextView.tsx` has a `"wins"` branch and the `never` check. `MainMenu` and `ActionIsland` sources don't mention victory/wins. `generateVictoryWall` checks the transcript before calling the generator (the guard comes before the generate call). `tsc` fails if any kind is unhandled.
- **Manual check:** a session with a transcript → Victory Wall bookmark → one button → it starts. A session with no transcript → the "No transcript yet" dialog.

### P2: the data shape and storage
- `index.ts` types (with `clipStartSec`/`clipEndSec`, `CLIP_MIN_SEC`, `CLIP_MAX_SEC`) + `parseVictoryWall`, `generate.ts` (prompt with the CLIP rule, parser, `normalizeClip`, `quoteIsVerbatim`, the default model; relative imports only, e.g. `../transcript/formats.ts`, like `clientCard/generate.ts`), and `readVictoryWall`/`writeVictoryWall` in `records` for `victory_wall.json` with lazy load on select.
- **Tests:** the parser handles well-formed blocks, preamble and indentation. A block with a missing field is skipped. An unknown type is dropped. `none` → `null`. `[h:mm:ss]` and `mm:ss` are parsed. Results are sorted by time with nulls last. Only 6 are kept. Ids are `w1…wN`. An empty reply gives `wins: []` (no throw). A non-verbatim quote is dropped. `quoteIsVerbatim` passes for case, punctuation and whitespace differences and for "…" fragments in order. It fails for out-of-order fragments and invented words. It passes across a stripped `[mm:ss]` token. `parseVictoryWall` round-trips (clip fields included), returns `null` for malformed JSON, and reads a win without clip fields as `null` clips.
  **Clip tests:** a `CLIP: 12:20 - 13:05` line is parsed, including the `[ ]`/`h:mm:ss` forms. A block with no CLIP line is kept and gets the fallback window. `normalizeClip`: `t = null` gives null/null. A missing, reversed or quote-excluding window gives `[t−5, t+25]`, clamped at 0 near the start. `start > t` moves the start to `t`. A 300 s window is cut to exactly 120 s and still contains `t`. A 1 s window is stretched to 3 s. Every result satisfies `3 ≤ end − start ≤ 120` and `start ≤ t < end` (loop over a table of cases). The prompt text contains "2 minutes" and the `CLIP:` line (source-text).
- **Manual check:** run it once and open `victory_wall.json` in the record folder. Each placed win has a clip window of 2 minutes or less.

### P3: the Victory Wall feed in session Detail
- The `VictoryWall` element (header + one-column feed, `playingId` for one-at-a-time), `WinCard` with its clip player, `WinTypeIcon`, `WIN_TYPE_META`, and the `view.ts` helpers `winCountLabel`, `winAriaLabel`, `clipSrc`, `clipLengthLabel`, `clipAriaLabel`, `shouldStopClip` and `hasClip`. `heroSrc` is threaded `PerformanceReview.tsx` → `Detail` → `TextView` → `VictoryWall`.
- **Tests:** `winCountLabel(1)` gives "1 win" and `(4)` gives "4 wins". `winAriaLabel` with and without a time. `clipSrc("http://x/a.mp4", 740, 785)` gives `"http://x/a.mp4#t=740,785"`. `clipLengthLabel` gives "45 s" for 45, "1:15" for 75 and "2:00" for 120. `clipAriaLabel` returns the copy-table text. `shouldStopClip` is false just before the end and true at and after it. `hasClip` is false with no `heroSrc` or with null clips. `WIN_TYPE_META` has exactly the seven types. (source-text) `WinCard` renders `<video` only behind `hasClip(`. It has no `autoPlay`, `loop` or `muted`. It calls `shouldStopClip` in its time-update handler. Its `src` comes from `clipSrc(`. `TextView` passes `heroSrc` to `VictoryWall`.
- **Manual check:** the wall reads as a feed: clip on top, then type → time → quote → why. Play a clip: it starts at the setup, stops on its own by its end (2 minutes at most), and starting a second clip pauses the first. On a session without a video, the cards show text only.

### P4: states and magic
- `victoryWallStatus` and every state in section 5. The re-run trigger lives only inside the card. The reveal set (`addNewResult` / `markRevealed`) and the `.reveal` CSS under reduced motion.
- **Tests:** `victoryWallStatus` covers all 7 rows of the table. On a failed re-run, the old data is kept and the error is set (the script keeps `victoryWalls[id]` untouched on failure; source-text plus a helper test). `addNewResult` followed by `markRevealed` gives an empty set, so the reveal plays once, and a load from disk never calls `addNewResult` (source-text: only the success path calls it). (source-text) `VictoryWall` holds a single `playingId` and passes `isPlaying={playingId === win.id}` to each card. (source-text) The `noWins` branch never uses `errorText`. `.reveal` exists only inside `prefers-reduced-motion: no-preference`. No `outline` in Victory Wall CSS.
- **Manual check:** a won call shows the reveal once and not on re-open. A flat call shows a calm "no wins". Turn on reduced motion and the cards appear at once.

### P5: polish
- A copy pass against the copy table. Keyboard and focus rings. Long quotes, non-English calls, 1 vs 6 wins, very long sessions (a 2 h+ hero video: clips near the end open fast through the media server's Range streaming).
- Update `FEATURES.md` (Performance Review: Victory Wall is real). Write `wiki.md` in the update folder with these decisions. Rebuild the app with `npm run app:build` so Start opens the newest build.
- **Tests:** the full suite plus lint and `tsc`. (source-text) Every `<button>` in `VictoryWall/**` has visible text or an `aria-label`. The parser and `quoteIsVerbatim` work on a long quote and a non-English (e.g. Dutch, with accents) transcript fixture.
- **Manual check for the user:** run it on one won call and one lost call. Confirm the quotes match what was said, each clip shows the whole moment in 2 minutes or less, and "no wins" feels kind, not broken.

## 7. Watch items
- "Seller only" relies on the prompt when the transcript has no speaker labels.
- A zero-win re-run replaces liked wins. If users mind, add undo, not a confirmation dialog.
- The cross-session wall will be the first follow-up wish. It adds a place, so it needs its own review.
- A wall clip and the main `Hero` player can both play at once. v1 accepts this (the user pressed play on both). If it bothers people, pause the hero when a clip plays.
- Clip windows come from transcript timestamps, so a transcript that's out of sync with the video gives clips that are out of sync too.

---
**Signed off: Eraser (Step Eraser), 2026-12-01.** One trigger, one place to see wins. 2 clicks from a selected session (3 the very first time), plus the wait. Three magic moments, each earning its place. Consistent with roadmap v1 (P1–P5).
**Revised 2026-12-01 (Health Analyst round 1):** per-win clips (3–120 s windows of the session video) and the per-session feed added, matching the user's description of f-add-victory-wall. Still one trigger and one place, with no added steps: the clip plays inside the card.
