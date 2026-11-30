# Victory Wall: screens and states (design spec)

Author: Jony (UI Design). Feature **f-add-victory-wall**.
Reads: `01-research.md`, `02-magic.md`, `principles/magic-ux/how-we-work.md`, roadmap `updates/2026-12-01 VICTORY-WALL - OPEN/update v1.md`, and in `src`: `QuestionAnalysis` (+ `QuestionRow`), `TextView`, `PerformanceReview/children/Detail`, `PerformanceReview.data.ts`, `KindIcon`, `VideoListItem` (settle), `globals.css`.
Builder: Uncle Bob. Reviewer: Eraser. `SPEC.md` wins where this file and it differ.

## User goal
"Show me what I did right on this call, in my own words, and let me hear it again." One call at a time, 3–6 sharp wins, each one checkable in one click.

## What I removed, and why
| Cut | Why |
|---|---|
| Any trigger outside Detail (Main Menu item, header `ActionIsland` button, context menu) | One place per action. The bookmark *is* the place (research insight 1). |
| A separate "card" box per win (border, radius, shadow) | `QuestionRow` already defines a list row: a 1 px `--color-border` rule between rows. A box adds a new visual language and nothing else. |
| An intro sentence in the "not run" state | The button says what happens. Matches QA, which has only a button. |
| The laurel icon inside the empty and "no wins" states (02-magic moment 3) | The bookmark right next to it already shows the laurel. A big muted icon in the middle of the pane is decoration. The calm copy carries the tone on its own. **Flag for Eraser/Merlin.** |
| Hover effects, sorting, filtering by type, collapse/expand | 0–6 rows fit on one screen. The type label is enough to scan by (behaviour 6). |
| A "seen" flag on disk | Merlin's in-memory set is enough (02-magic, moment 1). |
| A grey "no timestamp" placeholder | When `timestampSec` is `null`, there is simply no pill. Absence is the clearest "not clickable" (same as `QuestionRow`). |

## Entry point and flow (same as Question Analysis)
Performance Review → select a session → Detail → **Victory Wall bookmark** on the `SplitRail` → **Find my wins** → cards appear.

- Clicks from an uploaded, transcribed session to its wins: **select session (1) → bookmark (2) → Find my wins (3)**, then the wait. From an already-selected session: 2. A saved wall re-opens in 1–2 clicks with no wait.
- No transcript yet: the button still shows. Clicking it shows the existing native "No transcript yet" info dialog from the shared guard in `generateQuestionAnalysis`, with no state change. This is not a screen state.
- Works in both `SplitRail` panes (top and split bottom), like every other kind.

### The bookmark
In `PerformanceReview.data.ts`:
```ts
export type ContentKind = "questions" | "clientCard" | "scorecard" | "wins" | "transcript";
export const CONTENT_KIND_ORDER: ContentKind[] = ["questions", "clientCard", "scorecard", "wins", "transcript"];
// in CONTENT_KIND_META:
wins: { label: "VW", name: "Victory Wall", icon: WinsIcon, color: "var(--color-bookmark-wins)" },
```
Order: after SC, before TR. The AI views stay grouped, the transcript stays last, and nobody's default first bookmark (QA) changes. If `useSplitRail` stores a saved order under `"performance-review-detail-split"`, a stored order without `"wins"` must still show it (appended before `transcript`). Uncle Bob checks this.

`WinsIcon` is a new named export in `KindIcon.tsx`. It uses the same `Icon` wrapper (24×24, `stroke="currentColor"`, `strokeWidth="2"`, round caps). It's a laurel: two branches curving up from the bottom centre, open at the top, with three leaves each. Starting sketch (refine inside the grid, no fills):
```tsx
// Laurel wreath: two branches rising from the base, open at the top.
export function WinsIcon() {
  return (
    <Icon>
      <path d="M12 20c-4.4 0-7.5-3.6-7.5-8 0-1.9.5-3.6 1.5-5" />
      <path d="M12 20c4.4 0 7.5-3.6 7.5-8 0-1.9-.5-3.6-1.5-5" />
      <path d="M5 15.5c1.6-.1 2.8.6 3.4 1.8M4.5 11.5c1.5.2 2.6 1.1 3 2.4M5.6 7.6c1.3.5 2.1 1.5 2.3 2.8" />
      <path d="M19 15.5c-1.6-.1-2.8.6-3.4 1.8M19.5 11.5c-1.5.2-2.6 1.1-3 2.4M18.4 7.6c-1.3.5-2.1 1.5-2.3 2.8" />
    </Icon>
  );
}
```

### The one new token
The roadmap allows exactly one: `--color-bookmark-wins` (bronze), in the category palette of `globals.css`, next to the other `--color-bookmark-*` tokens.
```css
--color-bookmark-wins: #9a6b2f;            /* :root */
/* inside the existing @media (prefers-color-scheme: dark) :root block: */
--color-bookmark-wins: #b8864f;
```
- **Is it distinct?** Yes. `--color-bookmark-notes` (`#d97706`) and `--color-status-postponed` (`#ca8a04`) are bright orange/yellow. Bronze is darker and browner, and it's never shown next to the postponed mark (that one lives in the Navigation list).
- **Contrast.** Light: `#9a6b2f` on `#ffffff` ≈ 4.6:1, and the white `--color-on-chip` glyph on the bronze badge ≈ 4.6:1. Dark: `#9a6b2f` on `#0a0a0a` is only ≈ 4.3:1, which fails AA for the micro timestamp text, so the dark value is `#b8864f` (≈ 6.2:1 on `#0a0a0a`; the white glyph on it ≈ 3.2:1, which passes the 3:1 bar for icons). It's still one token with a dark value, like the core colours.

Nothing else is new: no font, no size, no other colour.

## Tokens used (all existing unless marked)
| Use | Token |
|---|---|
| Pane background | `--color-surface` |
| Title, quote, "no wins" headline | `--color-text` |
| Count, why line, status text, subtext, "Find again" | `--color-text-muted` |
| Row divider | `--color-border` |
| Primary button fill / focus ring | `--color-accent` |
| Text on the primary button, glyph on the badge | `--color-on-chip` |
| Error text | `--color-rating-poor` (via QA's `.errorText`; error only) |
| Type icon + type label, timestamp pill border/text/hover tint | `--color-bookmark-wins` **(new, see above)** |
| Title | `--text-size-heading` |
| Quote | `--text-size-body` |
| Why line, status text, buttons | `--text-size-label` |
| Count, type label, timestamp, status subtext | `--text-size-micro` |
| Font | inherited `--font-family-base` (nothing sets `font-family`) |

## Components
**Reused as they are:** `SplitRail`, `BookmarkBadge` (via `CONTENT_KIND_META`), `TextView` (one new branch), `Detail` (props threaded through), `formatTimestamp` from `@/lib/transcript`, the `Icon` wrapper in `KindIcon.tsx`, the native "No transcript yet" dialog, the settle keyframe values from `VideoListItem`/`CloudStatus`.

**New (element convention: `.tsx` + `.styles.module.css` + `.position.module.css`, `data-construction` on every styled node):**
- `src/elements/VictoryWall/`: the pane. Its layout and class names are a copy of `QuestionAnalysis` (`root`, `empty`, `statusText`, `statusSubtext`, `errorText`, `generateButton`, `header`, `title`, `count`, `list`), with the same CSS values. Plus one new class: `againButton`.
- `src/elements/VictoryWall/children/WinCard/`: one win, shaped like `QuestionRow`.
- `src/elements/VictoryWall/VictoryWall.data.ts`: `WIN_TYPE_META` (label + icon per type).
- `src/elements/VictoryWall/children/WinTypeIcon/WinTypeIcon.tsx`: the seven type icons, drawn in the same style as `KindIcon` (24-grid, stroke 2, `currentColor`, `aria-hidden`). Only `WinCard` uses them, so they live under the element.

Why not copy `QuestionAnalysis` and fork it? Every state differs (no-wins, re-run button, reveal). One small sibling element is clearer than flags on QA.

## Data the UI expects
From `src/lib/victoryWall/index.ts` (P2, Uncle Bob):
```ts
export type WinType =
  | "great-question" | "objection-handled" | "strong-close" | "rapport"
  | "value-made-clear" | "active-listening" | "next-step-locked";

export type Win = {
  id: string;                 // stable within one result (e.g. "w1".."w6"); React key
  type: WinType;
  quote: string;              // verbatim, seller only, call language; "…" allowed
  timestampSec: number | null;// null = can't be placed → no pill
  why: string;                // one sentence
};

export type VictoryWall = {
  generatedAt: string;        // ISO
  wins: Win[];                // 0–6, in call order (ascending timestampSec, nulls last)
};
```
Stored per session as `victory_wall.json` in the record folder. `VideoRecord.victoryWall: VictoryWall | null`.

**Status, the same way Question Analysis does it.** Status is not written to disk. It's derived from the file plus two in-memory slots per session in `PerformanceReview.script.ts` (`victoryWallGenerating`, `victoryWallError`):

| `data` | `isGenerating` | `error` | Status → state below |
|---|---|---|---|
| `null` | false | null | **not run** |
| `null` | true | – | **running (first)** |
| `null` | false | set | **error (first)** |
| `wins.length > 0` | false | null | **wins** |
| `wins.length === 0` | false | null | **no wins** |
| set | true | – | **re-running** |
| set | false | set | **re-run failed** |

Plus one UI-only input: `reveal: boolean`. It's true when this session's id is in Merlin's in-memory "new result" set. VictoryWall calls `onRevealed()` once, in an effect after the first render with `reveal === true`, and the script removes the id.

### Props
```ts
type VictoryWallProps = {
  data: VictoryWall | null;
  isGenerating: boolean;
  error: string | null;
  onGenerate: () => void;     // "Find my wins", "Find again", "Try again": all the same call
  onSeek: (seconds: number) => void;
  reveal: boolean;
  onRevealed: () => void;
};
type WinCardProps = { win: Win; index: number; reveal: boolean; onSeek: (seconds: number) => void };
```
`TextView` adds `kind === "wins"` → `<VictoryWall data={video.victoryWall} … onSeek={onSeekTranscript} />`. New `TextView`/`Detail` props: `isGeneratingVictoryWall`, `onGenerateVictoryWall`, `victoryWallError`, `victoryWallReveal`, `onVictoryWallRevealed`.

## The win card (`WinCard`)
```
┌──────────────────────────────────────────────────────┐
│ [icon] Objection handled                     (12:34) │  ← meta row
│ “Totally fair — most teams say that until they see   │  ← quote
│  what the first month saves them.”                   │
│ Named the price worry before it hardened, so it      │  ← why
│ never became an objection.                           │
├──────────────────────────────────────────────────────┤  ← 1px --color-border
```
| Part | Element | Style (`WinCard.styles.module.css`) | Position (`WinCard.position.module.css`) |
|---|---|---|---|
| `root` | `<article aria-label="Win: {label}, {mm:ss}">` (no time → "Win: {label}") | `border-bottom: 1px solid var(--color-border)` | `display:flex; flex-direction:column; gap:0.25rem; padding:0.75rem 0` |
| `meta` | `<div>` | – | `display:flex; align-items:center; gap:0.375rem` |
| `typeIcon` | `<WinTypeIcon type>` 14×14 | `color: var(--color-bookmark-wins)` | `flex-shrink:0` |
| `type` | `<span>` label | `color: var(--color-bookmark-wins); font-size: var(--text-size-micro); font-weight:600` | `flex:1` |
| `timestamp` | `<button>` only if `timestampSec !== null` | **same values as `QuestionRow .timestamp`**, with `--color-bookmark-wins` instead of `--color-bookmark-questions`; plus `:focus-visible { box-shadow: 0 0 0 2px var(--color-accent) }` | `flex-shrink:0; padding:0.125rem 0.5rem; min-height:24px` |
| `quote` | `<blockquote>`, the text wrapped in “ ” | `color: var(--color-text); font-size: var(--text-size-body); font-weight:600` | – |
| `why` | `<p>` | `color: var(--color-text-muted); font-size: var(--text-size-label)` | – |

- **Timestamp:** shows `formatTimestamp(timestampSec)`. Click → `onSeek(Math.max(0, timestampSec - 2))` (Merlin's run-up, **Victory Wall only**). `aria-label="Play from {mm:ss}"`. Reachable with Tab, Enter/Space activate (it's a native button).
- **Quote:** never truncated, never clamped. Long quotes wrap. The `“ ”` marks are text, not decoration. They tell the reader these are the seller's own words.
- **Reading order** (also for screen readers): type → time → quote → why.
- **Win type labels** (`WIN_TYPE_META`): Great question · Objection handled · Strong close · Rapport · Value made clear · Active listening · Next step locked.

### Type icons (`WinTypeIcon`, 24-grid, stroke 2)
| Type | Icon | Paths |
|---|---|---|
| great-question | question in a circle | `<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4v.3"/><path d="M12 17h.01"/>` |
| objection-handled | shield with a check | `<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>` |
| strong-close | target | `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>` |
| rapport | smile | `<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0"/><path d="M9 9.5h.01"/><path d="M15 9.5h.01"/>` |
| value-made-clear | light bulb | `<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>` |
| active-listening | two speech bubbles | `<path d="M4 5h11v8H8l-4 3z"/><path d="M15 9h5v8l-3-2h-6v-2"/>` |
| next-step-locked | calendar with a check | `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M9 15l2 2 4-4"/>` |

The icon always sits next to its text label, so the meaning never depends on the icon or the colour alone.

## States
Every state renders inside the `VictoryWall` root (the full pane, `padding: 0.75rem`, scrolls on overflow). The **centred layout** is QA's `root + empty` (column, centred, `gap: 0.5rem`). The **list layout** is QA's `root` with `header` + `list`.

### 1. Not run (no file, idle)
Centred: one primary button **Find my wins** (`generateButton`: QA's values, `--color-accent` fill, `--color-on-chip` text). Nothing else.
- Focus: the button gets the `box-shadow` ring on `:focus-visible`. It isn't autofocused (the user may still be reading the video).

### 2. Running (first run, no old wins)
Centred, no button:
- `statusText`: **Finding your wins…**
- `statusSubtext`: *This can take a minute.*

`role="status"` on the wrapper, so screen readers hear it once. No spinner (QA has none, and the honest sentence is enough). Switching session or bookmark doesn't cancel anything. Coming back shows this state again until the run ends (behaviour 12).

### 3. Wins (1–6)
List layout.
- **Header** (`header`: flex, space-between): left `title` **Victory Wall** (`<h2>`); right a group with `count` (**1 win** / **4 wins**), then `againButton` **Find again**.
- `againButton` is the quiet secondary action: `background: transparent; border: none; color: var(--color-text-muted); font-size: var(--text-size-micro); font-weight: 600; cursor: pointer`. Hover: `color: var(--color-text)`. Focus: the `box-shadow` ring. Position: `padding: 0.25rem 0.5rem; min-height: 24px; margin-left: 0.5rem`. It's the only control in the header, so the reading flow stays on the cards.
- **List**: `<ul>` with one `<li><WinCard/></li>` per win, in call order.
- **Reveal (Merlin moment 1)**, only when `reveal` is true. Each `WinCard` root gets `className={styles.reveal}` and `style={{ "--i": index }}`:
  ```css
  @media (prefers-reduced-motion: no-preference) {
    .reveal {
      animation: win-settle 600ms cubic-bezier(0.2, 0, 0, 1) both;
      animation-delay: calc(var(--i) * 90ms);
    }
  }
  @keyframes win-settle {
    from { opacity: 0; transform: translateY(4px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  ```
  The header count settles together with the first card (same class, `--i: 0`). 1 win → `--i` is 0, so there's no stagger. With reduced motion, everything appears at once. It never plays on load, on re-open, after a relaunch, or on a session switch. Cards can be clicked from the first frame.

### 4. No wins (file exists, `wins: []`)
Centred, no motion, never `errorText`:
- `noWinsTitle` **No clear wins on this call.** (`--color-text`, `--text-size-label`, `font-weight: 600`)
- `statusSubtext` *Nothing stood out enough to count. That's an honest result, not an error.*
- `againButton` **Find again** (quiet, not the accent button, because re-running isn't being pushed).

There's no header and no "0 wins" count. A count of zero reads like a score.

### 5. Error (first run failed, no old wins)
Centred, a copy of QA:
- `errorText`: the error message (`--color-rating-poor`, `--text-size-label`), `role="alert"`.
- `generateButton` **Try again**.

### 6. Re-running (old wins or the no-wins result on screen, a new run in flight)
- **Old wins:** the list stays exactly as it is, fully readable and clickable (timestamps still seek). In the header, **Find again** is replaced by `statusText` **Finding again…** (`role="status"`), so there's nothing to double-click. The count stays.
- **Old no-wins:** the centred block becomes state 2 (**Finding your wins…** / *This can take a minute.*).
- **On success:** the new result replaces the old one completely (the user asked for a fresh look), it's written to `victory_wall.json`, and the id goes into the reveal set. Wins → state 3 with the reveal. Zero → state 4 (old wins are replaced: an honest new answer, shown clearly, not silently).
- **On failure:** state 7.

### 7. Re-run failed (old result kept)
- Old wins stay. Under the header, an `errorText` line with the message (`role="alert"`, `margin-bottom: 0.5rem`, as in QA). **Find again** is back in the header and is the one retry. No second button.
- Old no-wins: the centred no-wins block stays, with the `errorText` line above **Find again**.
- The file on disk is never touched by a failed run.

### Not a state: loading from disk
The saved file is read lazily on session select (same as `readQuestionAnalysis`). The read is local and near-instant, so the pane uses whatever `video.victoryWall` holds. If Uncle Bob finds a visible flash of "Find my wins" before saved wins appear, he renders an empty root until the read resolves (`data === undefined`). No spinner either way.

## Accessibility
- Every interactive part is a native `<button>`, reachable with Tab in order: Find again → each timestamp, top to bottom.
- Focus is shown with `box-shadow: 0 0 0 2px var(--color-accent)` on `:focus-visible`. **Never `outline`** (that's reserved for construction mode).
- Targets: at least 24 px high for the pills and the quiet button (WCAG 2.2 AA minimum).
- `role="status"` for running/re-running, `role="alert"` for errors, `aria-label` on each `article` and each timestamp.
- Contrast: see the token section. The why line in `--color-text-muted` on the surface is already used by `QuestionRow .answer`.
- Text never sits on the bronze except the white badge glyph.

## Copy (final)
| Where | Text |
|---|---|
| Bookmark name / fallback | Victory Wall / VW |
| Primary button | Find my wins |
| Running | Finding your wins… / This can take a minute. |
| Re-running (header) | Finding again… |
| Header | Victory Wall · 1 win / N wins |
| Re-run button | Find again |
| No wins | No clear wins on this call. / Nothing stood out enough to count. That's an honest result, not an error. |
| Error retry | Try again |
| Timestamp label | Play from {mm:ss} |

## Checks against the user model (01-research)
- B1 extract after a call: 2 clicks from a selected session, the same place as QA. ✔
- B2/B3 replay and verify: every placed quote has a pill, the −2 s run-up, the verbatim quote in “ ”. ✔
- B4 bad call: the calm no-wins state, no error colour, no motion; 1 win gets no stagger. ✔
- B5 re-open: saved file, no reveal replay. ✔
- B6 borrow lines: the type icon + label is the first thing on each card. ✔
- B7 re-run: old wins stay until success; kept on failure. ✔
- B12 leave mid-run: per-session in-memory state; the reveal waits in the set. ✔

## Open items for Eraser
1. I cut the muted laurel in the empty/no-wins states (Merlin had it in moment 3). Agree, or put it back?
2. A zero-win re-run replaces the old wins. The other option is to keep the old wins and say "No new wins found", but that's an extra state and it hides an honest answer. I chose to replace.
3. The dark-mode value for `--color-bookmark-wins` is a contrast fix, not a second token.
