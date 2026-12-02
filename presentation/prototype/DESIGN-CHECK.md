# Design check: prototype vs real app

**Status: no visible differences left.** (2026-12-02, Jony)

## How it was checked
`compare.mjs` opens the real app (`next dev`) and `masters-wheel-prototype.html`
side by side with the same dummy data, Tauri mock, canned AI, clock, clicks and
viewport. It takes a screenshot of each and counts the pixels that differ.

- **Laptop:** 1440×900.
- **Phone:** 390×844, touch, 2× pixels. The real app is a Mac desktop app with
  no phone layout. On a phone the prototype shows that desktop layout scaled
  to fit (`viewport width=1280`), so the app gets the same viewport for a
  like-for-like comparison.

## Result per screen (% pixels differing)

| Screen | Laptop | Phone |
|---|---|---|
| Main menu | 0.000 | 0.000 |
| Calls list | 0.001 ¹ | 0.000 |
| Scorecard, finding open | 0.000 | 0.000 |
| Victory Wall | 0.000 | 0.000 |
| Transcript | 0.000 | 0.000 |
| Training Room | 0.000 | 0.000 |
| Second chance drill | 0.000 | 0.000 |
| Coach | 0.000 | 0.000 |
| Agents | 0.000 | 0.000 |
| Settings / storage | 0.000 | 0.000 |

¹ A few antialiased pixels on the edge of the "Poor" badge. Zoomed in 8×,
the two look the same.

## Differences found and fixed

| # | Where | Difference | Fix |
|---|---|---|---|
| 1 | Header SC / ⚔ / ✓ | Real app showed grey browser button chrome; prototype didn't | App bug: `ActionIsland.tsx` now applies its own `.button` style (fixed in `src/`, so both match) |
| 2 | All text | Glyphs drifted slightly: prototype embedded an older Geist file than next/font serves | Prototype now embeds the exact Geist + Geist Mono files from next/font (`fonts/`) |
| 3 | Code / mono text | Geist Mono wasn't embedded | Embedded (see 2) |
| 4 | Main menu → arrow | Arrow dimmer/shorter: Geist has no →, and the app draws it from next/font's metric-matched "Geist Fallback" | Same `Geist Fallback` / `Geist Mono Fallback` faces added |
| 5 | Training Room right pane | 1px vertical line, content shifted 1px | esbuild renamed CSS container names per file, so the Sidebar's `@container window-content` rule never matched. `build.mjs` now restores the global names (also fixes Agents' `agent-editor` query) |
| 6 | Phone | Compared different widths (app 390, prototype 1280) | Intentional: the prototype shows the desktop app scaled. The check now compares like for like |

## Motion
The prototype bundles the same CSS modules. Transitions and keyframes (side
panel fade, sidebar slide, scorecard expand, header island) are the same rules
with the same durations and easing. The diff freezes animations at the same
point; frames match.

## Limits
- Only Geist's Latin subset is embedded. Text needing Latin-ext/Cyrillic (e.g.
  "Kovač") falls back to Geist Fallback in the prototype, while the app would
  load that subset. The dummy data has none.
- Video playback, real AI and transcription are stubbed (see README).

## Realism update (2026-12-02)
After the realism layer (fake call videos, scorecard run, Take it to
training): all 20 screens (10 × laptop and phone) differ by **0.000%**.
- The check hides `<video>` *content* on both sides (`compare.mjs` FREEZE):
  `next dev` has no media server, so the real player is empty while the
  prototype plays its fake call. The player's box and controls area still
  count. Before hiding it, the only differing pixels were inside the players.
- Marta's call now starts unscored (it's the live demo), so screens 03 and 04
  use Jonas Weber's seeded call.
- New prototype-only UI uses only the real app's classes: the run view is the
  real Scorecard markup, and Take it to training is the real Scorecard
  `generateButton` inside the row's own `panel`.
