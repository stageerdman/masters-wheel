# Victory Wall: magic moments and naming

Author: Merlin (Magic Director). Feature **f-add-victory-wall**.
Reads: `01-research.md`, `principles/magic-ux/how-we-work.md`, `docs/performance-review-redesign/02-magic.md` (the "settle" motion we already use), `src/app/globals.css`. Jony builds these. Eraser checks them.

## The feeling
The seller comes in either still buzzing from a call or low after a loss. The Wall has to work for both. It's a **laurel**: the old wreath, the circle you give a master. You don't grab a laurel. Someone gives it to you, one leaf at a time, and only for things you really did. That's why we never pad, and why one win counts as much as six.

The world only shows up in the icon, the timing and the tone. Labels stay plain (team rule). Nobody sees the words "laurel" or "leaf" anywhere in the app.

## Naming (clear first, themed second)
| Thing | Name | Why |
|---|---|---|
| Category (bookmark name, card title) | **Victory Wall** | The user's own words. It's already clear, so we don't rename it. |
| Bookmark fallback label | **VW** | Matches QA / CC / SC / TR. |
| Bookmark icon | **Laurel wreath** (outline, same stroke as the other bookmark icons) | Victory + Master's *Circle*: a laurel is a circle for masters. It doesn't clash with the header's sword (`ActionIsland .swordButton`) or with a star, which would read as "favourite". |
| Category colour | `--color-bookmark-wins`, a **bronze** (suggested `#9a6b2f`; Jony checks it's distinct from `--color-bookmark-notes` and `--color-status-postponed`) | Bronze is the app's existing "earned" metal (DisciplinePicker's bronze, not bright gold). This is the one new token the roadmap allows. |
| The "extract wins" button | **Find my wins** | Plain and personal. "Extract" is engineer-speak. "Find" is honest: the wins already happened, so we only find them. |
| While running | **Finding your wins…** / *This can take a minute.* | Same shape and honesty as QA's "Extracting questions…". |
| Re-run (inside the card only) | **Find again** | Says exactly what happens. |
| Error retry | **Try again** | Reused from QA. |
| A single card | **Win** ("1 win" / "4 wins" in the header count; aria-label "Win: Objection handled, 12:34") | One plain word. The card is the leaf, but nobody needs to know that. |
| Win types | Keep Columbo's seven as they are: Great question · Objection handled · Strong close · Rapport · Value made clear · Active listening · Next step locked | They're already plain and easy to scan (behaviour 6). Renaming them for flavour would hurt scanning. |

## The three moments

### 1. The wins land, one by one (first reveal)
- **Ties to:** behaviour 1 (extract right after a call) and 2 (read the wins).
- **When:** a run finishes with wins and the user sees that result for the first time. That means the Wall is open when the run finishes, or the user comes back to that session's Wall after a run that finished while they were elsewhere (behaviour 12).
- **What happens:** the cards appear in order. Each one uses our existing **settle**: opacity 0 → 1, plus a 4 px upward drift that ends at rest. Each card starts 90 ms after the one before it. The header count appears with the first card. Nothing glows, scales, bursts or makes a sound.
- **Feels like:** being handed your laurels one at a time. A big win naturally gets a longer, fuller reveal (6 cards), and a hard call gets a short, quiet one (1 card). **The celebration scales with the call by itself, so there's no fireworks rule to tune.** With 1 win there's no stagger: the single card just settles. With 0 wins there's no motion at all (see moment 3).
- **Duration:** each card takes 600 ms `cubic-bezier(0.2, 0, 0, 1)` (the existing settle value). At most 6 cards: 5 × 90 ms + 600 ms ≈ **1.05 s**. The cards can be clicked and scrolled from the first frame, so the reveal never blocks anything.
- **Plays once:** per session result. Keep an **in-memory set** of session ids whose new result hasn't been shown yet. Add the id when `generateVictoryWall` succeeds, and remove it the moment the Wall renders that result. Loading a saved `victory_wall.json` (re-open, behaviour 5) or a relaunch never adds the id, so a saved wall is just *there*. This answers research open question 5: **nothing is persisted**, and no flag goes in `victory_wall.json`. A re-run that succeeds plays the reveal again once, because those are new wins.
- **Reduced motion:** all cards appear at once at full opacity, with no drift and no stagger.
- **Why it earns its place:** it happens at the most emotional moment in the whole flow (just after the wait, still buzzing). It turns "a list loaded" into "here's what you did". It costs one CSS animation plus `animation-delay: calc(var(--i) * 90ms)`.
- **Builds it:** Jony specifies it (`VictoryWall` + `WinCard`). Uncle Bob adds the in-memory set in `PerformanceReview.script.ts`.

### 2. The run-up (replay starts just before the words)
- **Ties to:** behaviour 2 (replay the moment) and 3 (check that the quote is real).
- **When:** the user clicks a win's timestamp. Every time. This isn't an animation, it's timing, so the "once" rule doesn't apply and it never gets old.
- **What happens:** the video jumps to **2 seconds before** `timestampSec` (clamped to 0), not to the exact second. You hear the prospect's last words, then your line lands. Nothing else changes on screen. The timestamp still *shows* the real `timestampSec`.
- **Feels like:** a replay with a run-up, the way a great moment is always shown with what led into it. It also proves the quote is real, because you hear it arrive in context instead of starting mid-word.
- **Duration:** 2 s of pre-roll. It costs no extra time, because those 2 seconds are context, not waiting.
- **Reduced motion:** not affected (there's no motion).
- **Why it earns its place:** trust is make-or-break (research insight 2). It's the cheapest possible fix: one subtraction, `onSeek(Math.max(0, t - 2))`, done only inside the Victory Wall. QA and Scorecard keep their exact seek. This answers research open question 3 for the Wall only.
- **Builds it:** Uncle Bob (one line in `WinCard`). Jony notes it in the spec.

### 3. The honest "no wins" (a calm empty wall)
- **Ties to:** behaviour 4 (looking for wins after a bad or lost call).
- **When:** a run finishes with `wins: []`.
- **What happens:** no motion and no error colour. The same muted empty-state layout as "not run yet", with the plain laurel icon in `--color-text-muted`, then:
  > **No clear wins on this call.**
  > Nothing stood out enough to count. That's an honest result, not an error.

  Below it sits the quiet **Find again** button. No exclamation marks, no "Keep going!", and no advice.
- **Feels like:** a fair referee. It doesn't lie to cheer you up, and it doesn't kick you. Because zero is allowed, every win shown on other calls is believed more.
- **Duration:** none. It just appears.
- **Plays once:** n/a (it's a static state).
- **Reduced motion:** same as normal (there's no motion).
- **Why it earns its place:** the research's sharpest risk is that "no wins" reads as "the app broke" or "you're hopeless". Tone is the magic here, and it's free.
- **Builds it:** Jony (copy and layout). Eraser checks it never uses `.errorText` styling.

## Shared values
| Name | Value | Used by |
|---|---|---|
| settle (existing) | `600ms cubic-bezier(0.2, 0, 0, 1)` | moment 1 |
| reveal step | `90ms` between cards, max 6 cards | moment 1 |
| drift | `translateY(4px) → 0` | moment 1 only |
| run-up | `2s` before `timestampSec`, clamped at 0 | moment 2 |

- All motion sits in `@media (prefers-reduced-motion: no-preference)`, like `RatingPill.styles.module.css` and `StorageStatusLine`.
- **No sound anywhere.** People often have the call audio in their headphones, and moment 2 plays it.
- Nothing animates on load, on re-open, or while the user is switching sessions.

## Ideas tried and cut
| Idea | Why cut |
|---|---|
| Fencing "touché" world (a win = a touch scored, "no touch" for zero) | A lovely fit, including video review of touches, but it needs explaining, and the header already has a sword meaning "training". |
| Confetti or a burst on a big win | It mocks you after a loss, and it gets old by the 3rd call. |
| Gold `--color-rating-outstanding` shimmer on the best win | That shimmer means "Outstanding" in Scorecard. Reusing it here muddles both. It also needs a ranking we don't have. |
| A chime per card | It clashes with call audio, and it's sound for decoration. |
| Persisting a `revealSeen` flag in `victory_wall.json` | An in-memory set is enough. The reveal is only for "new", and a relaunch isn't new. |
| Themed labels ("Gather laurels", "Your laurels", "Leaf") | They hide what the button does. Plain words win (team rule). |
| Highlighting the card while its moment plays in the video | Needs syncing to video time (heavy). The run-up gives most of the same feeling for free. |
| Typing the quote out letter by letter | Slows down reading, and it feels like AI writing it, which is the exact opposite of "your real words". |
| A counter ticking up 0 → 6 in the header | A number animation for its own sake, and noise next to the cards that are already landing. |
| Badge on the bookmark when new wins are waiting | A second signal that asks for attention. The reveal already covers "new". |
| A cheerful nudge in "no wins" ("Next call's the one!") | False warmth after a loss. Honesty is the kind choice. |
| Cards flipping like the DisciplinePicker trading cards | It belongs to the Training Room's dark world, it's heavy, and it's 3D motion in a reading view. |

## Hand-off
- **Jony (`03-design.md`):** use the names table as the copy. Put the laurel icon and `--color-bookmark-wins` (bronze, check distinctness) in `CONTENT_KIND_META`. Specify moment 1's classes and `--i` index, moment 3's copy and layout (not the error style), and note that moment 2's seek is −2 s on the Wall only.
- **Eraser:** check that the reveal never plays on load or re-open, that 0 wins has no motion and no error colour, that reduced motion gives instant cards, that no sound, badge or shimmer has crept in, and that every label reads plainly without the theme.
- **Columbo:** I answered open questions 3 (run-up of −2 s, Wall only) and 5 (in-memory, nothing persisted) from the magic side. The final call is yours.
