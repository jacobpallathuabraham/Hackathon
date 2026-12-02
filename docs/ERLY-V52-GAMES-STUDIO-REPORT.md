# ERLY v52 — Learning Games Studio: delivery report

The scope is the Learning Games section only: `games.html`, its scripts and styles, and the gate on the pages that link to it. No other page was redesigned.

## Summary

| Item | Value |
|---|---|
| Requirements tracked | 53 |
| VERIFIED | 45 |
| IMPLEMENTED — NOT VERIFIED | 4 |
| NOT APPLICABLE | 2 |
| BLOCKED | 2 |
| New subject games | 7, with 62 missions across 3 levels (Gentle, Standard, Stretch) |
| Total games in the studio | 19 (7 subject games and 12 study-skill games) |
| New e2e suite | `tests/e2e/games-studio-v52.e2e.js`: 17/17 checks pass |
| Mission probe | 62/62 missions solved through their controls, with 0 wrong answers accepted and 0 page errors |
| Unit tests | 291/291 pass |
| Screenshots | 53, in `docs/v52-shots/` |

The screenshots cover two themes and three devices:

- **Themes:** dark and light.
- **Devices:** desktop 1440×900, tablet 820×1180 and phone 390×844.
- **States:** entry gate (departure and arrival), home, discovery, game intro, gameplay in four games, and results.

## Files

**New files**

- `assets/js/games/gs-kit.js`: the shared kit.
  - It registers games and lazy-loads each one with `GSTUDIO.need`.
  - It provides theme colours from CSS tokens, a high-DPI canvas, sliders and tweens.
  - It handles three.js loading, WebGL detection and disposal.
- `assets/js/games/gs-meta.js`: catalogue and mission data. Every mission carries its concept, what was learned, a hint, an explanation and a solution.
- One module per game:
  - `gs-func.js`: Function Runner
  - `gs-grav.js`: Gravity Lab
  - `gs-chance.js`: Chance Lab
  - `gs-mol.js`: Molecule Builder
  - `gs-eco.js`: Ecosystem Builder
  - `gs-algo.js`: Algorithm Quest
  - `gs-geo.js`: Geometry Forge
- `assets/css/games-studio.css`: the Cosmic Arcade (dark) and Bright Discovery (light) tokens, the studio home and the game components.
- `assets/js/games-gate.js` and `assets/css/games-gate.css`: the entry and exit transition, plus anchor restoration when you return to the page you came from.
- `tests/e2e/games-studio-v52.e2e.js`, this report and `docs/v52-shots/`.

**Modified files**

- `games.html`: the new hero and arrival overlay, and the script order.
- `assets/js/games.js`:
  - subject categories and lazy studio games;
  - missions, XP, levels and the daily challenge;
  - the results summary and new badges;
  - discovery (search, shelves, difficulty) and grouped tabs.
- `assets/js/games-art.js`: subject icons and palette entries.
- `assets/js/games-home.js`: the dashboard label.
- `student.html` and `checkins.html`: they load the gate.
- `tests/e2e/v10.e2e.js` and `tests/e2e/games-nav-v48.e2e.js`: card and tab counts updated from 12→19 cards and 11→16 tabs, because the catalogue grew. No assertion was weakened.

## The seven games

| Game | Subject | Loop | Missions | Feedback and explanation |
|---|---|---|---|---|
| Geometry Forge | Maths | Size a solid (cuboid, prism or cylinder) in a three.js scene you can rotate to meet a volume and surface-area brief; choose the net that folds into a cube and watch it fold | 8 | Live V and A equations; a named reason when a brief is missed; the net folds or fails visibly. Falls back to a 2D isometric view when WebGL is missing. |
| Function Runner | Maths | Shape y = mx + c or y = a(x−h)² + k so the runner collects stars and avoids walls | 12 | The runner traces the exact graph; the equation updates live; you can ask for a hint or to be shown the answer |
| Chance Lab | Maths | Predict a probability, then run 10, 100 or 1000 trials | 6 | Experiment and theory are always labelled separately; relative frequency on a log scale shows the law of large numbers. No betting or stakes. |
| Gravity Lab | Physics | Launch on Earth, the Moon or Mars; friction slides; collisions; energy on ramps | 9 | Trajectory and the equations involved; the reason a launch missed |
| Molecule Builder | Chemistry | Place atoms and cycle bonds (single, double, triple), then check valence | 11 | Named valence errors; a 3D reveal of the VSEPR shape |
| Ecosystem Builder | Biology | Manage a predator–prey–grass model; predict outcomes; build food chains | 7 | A meadow canvas and a population graph; explains collapse and balance |
| Algorithm Quest | Computer science | Program a robot with F, L, R, REP n…END and IF blocks; sort with adjacent swaps | 9 | The interpreter highlights each step; swaps are compared with the minimum (the number of inversions) |

## Performance

All figures were measured in headless Chromium in the cloud container. This machine uses software WebGL (SwiftShader), so the frame rates are a pessimistic lower bound and not representative of real GPUs.

| Metric | Result |
|---|---|
| Studio home DOMContentLoaded / load | 350 ms / 374 ms (local server) |
| Cumulative layout shift (home) | 0.0004 |
| Game modules loaded on the home page | 0 of 7 (lazy loading verified); three.js is not loaded until Geometry Forge or the Molecule 3D view opens |
| From Start to playable, module fetched on first open | func 33 ms · grav 24 · chance 21 · mol 19 · eco 35 · algo 14 · geo 21 ms (the 3D scene then initialises asynchronously) |
| Function Runner run animation | 34 fps, worst frame 69 ms |
| Geometry Forge 3D, idle | 32 fps, worst frame 105 ms (SwiftShader) |
| Geometry Forge 3D, while dragging | 8 fps, worst frame 354 ms. This is **software GL only**; it is not verified on a GPU (see known defects). |
| JS heap after 3 × 7 game switches, with forced GC | 6.3 → 6.6 → 6.9 → 7.1 MB, a slow drift of about 0.3 MB per round of seven games |
| Canvases left after closing games | 0. WebGL renderers are disposed and `forceContextLoss` is called. |

## Test scenarios

All six scenarios run in `games-studio-v52.e2e.js`.

1. **Open a game from mid-page, play, then use Back.** The list returns to the same scroll position within ±2 px. **VERIFIED**
2. **Browser Back after a game,** then Forward to reopen it. **VERIFIED**
3. **Direct link** to `games.html?play=geo` and a **refresh** while in a game. **VERIFIED**
4. **Finish a game.** The results screen shows the score, XP, level, what was learned, what went well, what needs practice and the next challenge. Replaying does not award XP again. **VERIFIED**
5. **Light and dark themes.** Tokens resolve per theme, and the game box is white in light mode. **VERIFIED**
6. **Dashboard to Studio to Dashboard** through the gate. The `#games` section returns to the same screen offset and focus is restored. **VERIFIED**

## Regression runs

| Suite | Result |
|---|---|
| unit (291) | PASS |
| games-studio-v52 (17) | PASS |
| games-nav-v48 | PASS |
| v10 | PASS |
| a11y | PASS |
| nav | PASS |
| learning-studio | PASS |
| ls-back-v48 | PASS |
| math-v49 | PASS |
| v9 | PASS |
| signature (20) | PASS |
| ink-studio | FAIL. It also failed on the baseline before v52; it fails with "Execution context was destroyed" in the ink page and is unrelated to the games. |

## Requirement matrix

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Scope limited to Learning Games (no unrelated redesign) | VERIFIED | diff touches games files, plus the gate on student.html and checkins.html |
| 2 | Dark Cosmic Arcade palette (given hex values) | VERIFIED | `--gs-*` tokens in games-studio.css; e2e checks computed colours |
| 3 | Light Bright Discovery palette | VERIFIED | `[data-theme=light]` tokens; light screenshots |
| 4 | Semantic tokens through the existing theme system, with no flash | VERIFIED | `body.games-page` re-points the site tokens; the theme is set in `<head>` before paint |
| 5 | Premium entry transition | VERIFIED | iris and emblem; `*-0-gate-enter` and `*-0-gate-arrive` shots |
| 6 | Coordinated reverse exit | VERIFIED | paper-coloured iris, then opens on the dashboard |
| 7 | Exact scroll restoration through the site's Back | VERIFIED | scenario 1, ±2 px |
| 8 | Exact scroll restoration through browser Back and Forward | VERIFIED | scenario 2 |
| 9 | No duplicate history entries | VERIFIED | e2e checks `history.length` |
| 10 | Focus restored after closing a game | VERIFIED | e2e checks the active element is the card's Play button |
| 11 | Direct links and refresh | VERIFIED | scenario 3 |
| 12 | Compact hero (not full screen) | VERIFIED | home shots; the deck is visible above the fold on desktop |
| 13 | Search | VERIFIED | `*-2-discovery` ("molecule" leaves one card); e2e |
| 14 | Subject filters | VERIFIED | tabs: Maths, Physics, Chemistry, Biology, CS |
| 15 | Difficulty filter | VERIFIED | challenge rating of ★, ★★ or ★★★ |
| 16 | Shelves: recommended, continue, new, completed | VERIFIED | view switch; e2e |
| 17 | Recently played | VERIFIED | the "Continue" deck card and the recent ordering |
| 18 | Distinctive artwork for each game | VERIFIED | `ART` entries; card shots |
| 19 | Geometry Forge, with 3D | VERIFIED | e2e solves its missions; `*-4-play-geo` |
| 20 | Function Runner | VERIFIED | e2e; probe |
| 21 | Probability lab, with no gambling | VERIFIED | e2e; no stakes, coins or currency in the code |
| 22 | Gravity Lab | VERIFIED | e2e; probe |
| 23 | Molecular World | VERIFIED | e2e; 3D reveal |
| 24 | Ecosystem Builder | VERIFIED | e2e; probe |
| 25 | Algorithm Quest | VERIFIED | e2e; probe |
| 26 | Real loop, feedback and progressive difficulty in every game | VERIFIED | 3 levels; 62/62 missions solved by the probe |
| 27 | Explanations for every mission | VERIFIED | `why`, `learned` and `hint` on every mission (checked by node) |
| 28 | Wrong answers are refused | VERIFIED | e2e checks a wrong attempt for each game |
| 29 | Reusable framework | VERIFIED | `GSTUDIO.register` and `need`, plus the shared kit; all 7 games use it |
| 30 | XP only for meaningful activity | VERIFIED | e2e: replaying solved missions gives no XP |
| 31 | Achievements tied to real learning | VERIFIED | new badges (architect, scientist, coder, persist, improver, daily, master) count missions solved |
| 32 | Levels | VERIFIED | Newcomer to Master, with a meter on results and the deck |
| 33 | Daily and personal-best challenges | VERIFIED | e2e: the daily challenge is deterministic by day; a PB only counts when `ok > 0` |
| 34 | No manipulative streaks | VERIFIED | no streak counters, loss warnings or timers on rewards |
| 35 | Results: score, what was learned, what went well, what to practise, next challenge, replay | VERIFIED | scenario 4; `*-5-results` |
| 36 | Sound optional and muted by default | VERIFIED | the Sound setting defaults to Off |
| 37 | Keyboard operable | VERIFIED | e2e plays with Tab, Enter and arrows; sliders are native ranges |
| 38 | Reduced motion | VERIFIED | the gate is skipped; animations end immediately (e2e with `reducedMotion: 'reduce'`) |
| 39 | Responsive (phone, tablet, desktop) | VERIFIED | e2e phone layout check; 3 device sizes in the screenshots |
| 40 | Lazy loading | VERIFIED | 0 modules on home; three.js loads only when needed |
| 41 | WebGL disposal | VERIFIED | e2e and perf run: 0 canvases left; context loss forced |
| 42 | Performance measured | VERIFIED | Performance section above |
| 43 | Local persistence with no claim of cloud sync | VERIFIED | localStorage `erly-games-v1`; the copy says "saved on this device" |
| 44 | No credentials or API keys in client files | VERIFIED | the new files contain none |
| 45 | Screenshots, both themes, three devices | VERIFIED | 53 in `docs/v52-shots/` |
| 46 | 3D frame rate on a real GPU | IMPLEMENTED — NOT VERIFIED | only software GL is available here |
| 47 | Safari and iOS | IMPLEMENTED — NOT VERIFIED | not testable in this container |
| 48 | Screen reader pass (NVDA or VoiceOver) | IMPLEMENTED — NOT VERIFIED | ARIA labels, live regions and roles are in place; no real AT run |
| 49 | Arabic text in the new games | IMPLEMENTED — NOT VERIFIED | interface strings are translated; mission prose is English-first |
| 50 | Geography filter | NOT APPLICABLE | there is no geography game, so no empty filter is shown |
| 51 | History filter | NOT APPLICABLE | as above |
| 52 | Dashboard index lists the seven subject games individually | BLOCKED | out of scope: it would redesign the dashboard section, which was restyled in v51. The label now says "+ 7 subject games". |
| 53 | Cloud sync of progress | BLOCKED | intentionally not built: there is no backend, and progress is local only |

## Known defects and limitations

- **Geometry Forge dragging** measured 8 fps under SwiftShader. Real-GPU performance has not been verified. The scene has fewer than 200 draw items, so the cost is expected to come from software rasterisation, but this is unconfirmed.
- **JS heap** grows by about 0.3 MB per full round of seven game switches. This is small, but not flat; a module cache is held on purpose.
- **Sound** uses the existing tone set. There is no new sound design.
- **Mission explanations** are English-first in Arabic mode.
- **Baseline-flaky suites,** recorded before v52 and independent of this work: `ink-studio` failed on baseline, and `nav` failed on 2 of 5 baseline runs.

## Remaining work

- GPU and Safari device testing.
- A screen-reader pass.
- Arabic mission prose.
- Optional: list the subject games on the dashboard index.
