# ERLY Arcade (V55): "Play with ideas."

Branch: `claude/cool-hopper-uvhez4`. **Not deployed.** Rule 15 of the brief says not to deploy without explicit permission, so `gh-pages` is unchanged.

## Phase 1: inventory and sources of truth

- **Catalogue: 19 games**, all from `GAMES` in `assets/js/games.js`.
  - **12 skill games** are defined in `games.js`. They cover **10 areas**: reading ×2, vocabulary, memory ×2, planning, attention, listening, writing, spatial, pattern and problem-solving.
  - **7 subject games** come from `window.ERLY_STUDIO` in `games/gs-meta.js`: maths ×3, physics, chemistry, biology and computer science.
- **Progress** comes from localStorage `erly-games-v1` (`sessions`, `solved`, `best`, `daily`).
- Every number on the page is computed from these two sources at render time. Nothing is hard-coded.
- **Bug found and fixed (dashboard, `games-home.js`):** "games tried / 12" counted subject-game sessions too, so it could exceed 12. It now counts only the 12 skill games.

## What was built

| Phase | Implementation |
|---|---|
| 2. Hero | The hero has:<br>• Label "ERLY ARCADE / THE PLAYGROUND", headline "Play with *ideas.*" and the requested text.<br>• **Explore games** button.<br>• **Continue playing**, rendered only when a previous session exists.<br>• On the right, a three.js mini-universe (`games-universe.js`) with 7 objects: curve → Function Runner, solid → Geometry Forge, molecule → Molecule Builder, ringed planet → Gravity Lab, algorithm grid → Algorithm Quest, tree → Ecosystem Builder, tower → Tower Shift.<br>• Pointer parallax; hover lights and names an object; a click opens its game. |
| 2. Fallback | A flat SVG universe with the same objects and the same clicks. It is used when WebGL is missing, when graphics are set to "Low-performance", or when three.js fails to load. A list of 7 named links under the scene is the keyboard and screen-reader path, and it also works without JS (`?play=`). |
| 3. Featured | An editorial split that shows **today's challenge**: it rotates daily through the 7 subject games and is the same for everyone.<br>• Shows the real artwork, title, description, subject, challenge rating, duration and your mission progress.<br>• Shows your personal best when one exists at your level, and today's mission.<br>• **Play now** opens the game on that mission. |
| 4. Skill areas | 10 panels, each with its own composition: art left, top, bottom or right; ruled, dotted, isometric, ripple or diagonal textures; different column spans.<br>• Each has a hand-drawn motif of what you actually do (`games-arcade-art.js`).<br>• Each shows the real game titles and descriptions, a Play button per game, and true progress ("1 / 2 played" or "New to you").<br>• Motifs animate only while the panel is hovered or focused. |
| 5. Science | "Explore through science" lists the 5 subjects found in the catalogue (Mathematics spans the full width with its 3 games). Each subject has its own mark, a "screen" with the game's gameplay artwork, learning goals, mission progress and Play. |
| 6. Journey | Shows only real data:<br>• Games played / 19, skill areas / 10, subjects / 5, missions solved, personal bests.<br>• Level and XP, recently played (4), suggestions from `recommended()`, and achievements with progress.<br>• No streaks, deadlines or guilt copy ("nothing here expires or counts against you"). |
| 7. Design system | `games-v55.css`:<br>• Charcoal #151413 / ivory #efe9dd (dark) and ivory paper #f3eee4 / ink #1c1a17 (light), with a coral accent and muted teal, violet, blue and sage.<br>• Fraunces headlines, Instrument Sans body, JetBrains Mono metadata. Hairlines, 6 px radii.<br>• The old `--gs-*` tokens are re-pointed at this palette, so the library, the game window and the gate follow it. |
| 8. Motion | Hero entrance; sections rise in once; the universe responds to pointer depth; a hover lamp follows the pointer on panels.<br>• Launching from any panel morphs that panel into the game window (GMFX portal), and the window shrinks back into the **same panel**.<br>• Focus returns to the control that opened the game (`data-launch` origin).<br>• Reduced motion turns all of this off. |
| 9. Discovery | The library keeps search, the All / Recommended / New / Continue / Completed views, the challenge filter, 16 subject and skill tabs, and settings, all from the same `GAMES`.<br>• Empty states now say what to do (no history yet, nothing completed, no search match).<br>• A sticky section bar jumps to each section. |
| 10. Responsive | Separate layouts for desktop (12-column grid), tablet landscape (≤1180), tablet portrait (≤960: stacked hero, 6-column areas, 2-column science) and phone (≤700: single column, compact keys). |
| 11. A11y and performance | Semantic sections with labelled headings, every Play named, the canvas `aria-hidden` with real links as the alternative, and visible coral focus rings.<br>• three.js loads only when the page is idle and the hero is visible.<br>• One rAF loop, which stops off-screen, in a hidden tab, while a game is open, and when nothing moves under reduced motion.<br>• Theme changes retint the scene; GPU resources are disposed on a real unload (bfcache-safe). |

## Fixes found during QA

- **Focus race:** the game intro focused its Start button 60 ms after opening, so a quick Back sent focus to `<body>`. It now checks the game is still open. This was an existing bug.
- **Progress bars:** they read a `--p` property registered elsewhere as non-inheriting, so the fill was always 0 %. They now use their own property.
- **Gameplay artwork:** the curves in the art were invisible at rest because they were frozen on the first frame of a dash animation. They are now drawn complete and animate on hover.

## Tests that were run

| Suite | Result |
|---|---|
| `games-arcade-v55` (new) | **14/14**: first visit / zero counts / empty state; counts match saved data; hero Continue + focus; WebGL universe (key link → game → history; Back → focus on link; Forward; canvas hit-test opens Gravity Lab; loop pauses under a game and off-screen); flat fallback (`?nogl`, "Low-performance"); exact scroll + focus after playing from a skill area and a science tile; featured mission + direct link survives refresh; search / subject counts; reduced motion; theme tokens + Arabic RTL; phone 390, tablet 820×1180 and 1180×820 (no sideways scroll, a game opens and closes); keyboard; no page errors |
| `games-nav-v48` | 14/14 |
| `games-studio-v52` | 17/17. Three assertions were updated on purpose: new headline, new section counts, new palette values. |
| `v10`, `a11y-centre`, `nav`, `learning-studio-v29` | all pass |
| `npm test` (unit) | 313 pass, 0 fail |

## Measured

Headless Chromium with SwiftShader software GL, 1440×900:

| | WebGL | Fallback |
|---|---|---|
| DOMContentLoaded | 228 ms | 156 ms |
| three.js requested | yes (after idle) | no |
| Scene render cost | 0.36 ms / frame | — |
| Frame pacing while moving the pointer over the hero | median 16.7 ms, p95 16.8 ms | 16.7 / 16.7 |
| Long tasks | 72, 119, 204 ms (three.js parse and shader compile, after first paint, on software GL) | 68 ms |
| JS heap | 9.5 MB | 9.5 MB |

## Not verified

- Real GPUs, real phones and tablets, and screen readers were not tested; all device widths are emulated.
- Web fonts are stubbed in the test harness, so screenshots use fallback fonts.

Screenshots: `docs/v55-shots/`.
