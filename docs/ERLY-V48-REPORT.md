# ERLY v48 — Learning Games, Back navigation, subject pages and the Mathematics World

Branch `claude/erly-hackathon-website-8txbtd` (from `c0ae784`). **Not deployed** — the live site changes only when
deployment is explicitly approved. Testing used headless Chromium (software WebGL, no GPU) in a cloud container;
Safari/WebKit and real phones/tablets were **not available** (phone and tablet sizes were emulated).

Status words: **implemented**, **tested** (by a script or suite that was actually run), **passed**, **failed**,
**untested**.

---

## Part A — Learning Games and Back navigation

### A1. Files changed
`games.html`, `assets/js/games.js`, **new** `assets/js/games-fx.js`, **new** `assets/css/games-arcade.css`,
`assets/js/learn/ls-nav.js`, `learn.html` (version strings), **new** `tests/e2e/games-nav-v48.e2e.js`,
**new** `tests/e2e/ls-back-v48.e2e.js`, screenshots `docs/v48-shots/`.

### A2. Learning Games (implemented, tested)
- **Game hall**: the selection is a dark stage (both themes) with a slow star drift and a horizon floor, a category
  rail with counts, the settings, and redesigned cards (animated "screen", category, minutes, difficulty, played/new,
  progress sparkline; the whole card is the Play button, announced "Play <game>").
- **Motion language** (`games-fx.js`): staggered reveals, pointer tilt (fine pointers only), category swap, and a
  shared-element **portal**: the chosen card grows into the game window while the room dims; **Back reverses it**
  into the same card. Linear timing with per-segment easing gives an exact hand-over (the window is fully opaque
  before the panel fades — measured, no frame shows the room through). Every wait is time-limited, so a throttled
  tab can never leave a game or category switch stuck. Reduced motion: nothing moves.
- The game window uses the hall's palette (no flash to a bright page). The 3D game prefetches three.js while its
  rules are read and shows an honest "Preparing the 3D shapes…" state only while it is still arriving.
- Reduced motion now also stops the page's floating shapes, the hero orbit and the intro rise (they ignored it).

### A3. Root cause of "Back goes to the beginning"
1. **Learning Games**: a game was an overlay with **no history entry**, so the browser's Back left `games.html`
   (to the dashboard); closing also rebuilt the page.
2. **Learning Studio** (`ls-nav.js` already stamped history entries and restored on Back): an entry reached **without
   a hashchange** (the same Studio address opened again from a full link or typed) had no stamp and was treated as a
   brand-new page on Back → top. A **refresh** and a **return from another page** (when the browser rebuilt the page)
   always started at the top, because only Back restored.

### A4. How restoration works now
- Games: each open game is a history entry (`games.html?play=id`); the game's Back and the browser's Back/Forward
  close/reopen it; the list is refreshed in place (same scroll, focus returns to that card); deep links replace
  instead of looping; the list position is saved while scrolling and on `pagehide` and restored on refresh or
  Back/Forward return.
- Studio: positions recorded while scrolling (debounced) and on `pagehide`; unstamped entries get their own stamp;
  refresh / cross-page return restore through the same path as Back; late content awaited up to 4 s; recording is
  paused while a restore waits for the page to grow (otherwise the browser's clamped scroll could overwrite the saved
  position — found and fixed during testing); filters/search/tabs restored (the Reading kind filter added).

### A5–A6. Tests actually run
- `games-nav-v48`: **14/14 passed** (4 consecutive runs) — entering; Scenario A (game Back → same position + focus);
  B (browser Back, Forward reopens); D (five games, no history build-up); rapid open/Back ×5; category switch; end
  screen; E (refresh list + refresh with a game open; deep link Back without a loop); 3D loading; reduced motion;
  phone; keyboard; no errors.
- `ls-back-v48`: **27/27 passed** (2 consecutive runs) — Scenario C on 9 Studio pages × (Studio Back, browser Back),
  Reading filter + search, subject tab; D (four cycles, both kinds of Back); E (refresh; same address re-opened;
  deep-link parent without loop; cross-page Back); new pages start at the top. Against the old code 3 of these fail
  (refresh, same-address, cross-page).
- `v10` (all 12 games played) passed; `nav` passed.

### A7. Limitations
- Cross-page whole-page View Transitions come from the shared site stylesheet (`v9.css`, protected). Leaving the
  Studio for `handwriting.html` and coming back logs an "aborted transition" message **on that page**; it is reported
  separately by the suite. (Opting `learn.html` out caused a reload regression, so that change was reverted.)
- Real-device Safari behaviour (bfcache, rubber-band scrolling) is untested.

---

## Part B — Subject pages and the Mathematics World

### B1. Subject world pages — every subject (implemented, tested)
The overview of every subject (`#/world/<subject>`): each course is a numbered stage (level chips, explored meter);
its chapters are **equal cards in an aligned grid** (step badge, status, illustration, level, minutes, difficulty
bars) with a **route line drawn through the step badges in order** — straight along a row, an S-curve to the next
row, explored part solid in the subject colour (re-laid out on resize; draws itself once in view; reduced motion:
static). New next-step card, hero numbers (chapters, experiences, flashcards, levels), progress ring, numbers panel,
sticky side panel. All **15 Mathematics chapters** have their own animated drawing. Tested on all 11 subjects:
every course with 2+ chapters has its route drawn and every row of cards has equal heights; phone 390 px: no sideways
scrolling, one card per row.

### B2. Mathematics inventory (audited)
15 chapters, **20 existing experiences**, **52 Visual Lab maths models** (inventory from the running app).

### B3. New shared system — `ls-mathviz.js` (on top of the existing experience kit)
One colour per kind of quantity across maths (input blue, output amber, rate pink, area teal, model violet, real
object orange); lab backdrop; axes with titles **and units**; exact adaptive curves that can draw themselves or be
traced (breaks at discontinuities); point tags; arrows; a colour-coded equation bar; a guided
**Discover → Experiment → Observe → Understand → Apply** strip with actions (keyboard-operable).

### B4. New real-world experiences (implemented, tested, linked into chapters)
| experience | chapter(s) | what is linked |
|---|---|---|
| Taxi fares | Straight lines | driving taxi + meter, F = m·d + c, intercept = fee, rise-per-km triangle, second plan + break-even |
| Projectile path | Quadratics | flight animation, y = c + bx + ax², vertex, landing root, axis of symmetry, discriminant, velocity components, complementary angles |
| Ferris wheel | Trigonometry | turning wheel ↔ h = H − r cos(2πt/T): amplitude = radius, midline = hub, period = one turn |
| Growth lab | Differential equations (had no experience) | yearly / monthly / continuous vs simple interest, doubling markers, rule of 72, tangent = r·A |
| Speed and distance | Differentiation, Integration | car on road; area under v = distance; rectangles → exact integral; tangent of s = v |
Each states its modelling assumptions on screen and has 3 practice questions, a prediction and a summary.

### B5. Accuracy (independent calculations, all passed)
New experiences: 20 values checked against independent formulas (fares, break-even, range v²sin2θ/g, vertex height,
flight time, landing from a height, complementary angles, wheel heights at 0, T/4, T/2, 3T/4, compound / monthly /
continuous growth, both doubling times, simple interest, four journeys' exact distances, rectangle convergence).
Existing experiences — default readouts recomputed by hand: function playground, quadratic lab (expansion,
discriminant, roots), unit circle (sin, cos, tan 40°), tangent and derivative explorers (secant slopes), integration
explorer (∫₀³x² = 9; left sum n = 6 = 6.875), vectors (magnitudes, dot product, angle), fractions, counting (P(5,3)),
equation balance, solids & nets (cube volume, area, Euler), line builder, function forge — **all correct**.

### B6. Mathematical issues found and corrected
- Statistics visualiser: the IQR (12.0) uses linear-interpolation quartiles; the "median of each half" method taught
  in many courses gives 15.5 for the same data. The readout now names its method and shows both.
- New-content check: two growth-lab question ids collided with existing ones (validator error) — renamed;
  validator: **0 errors · 0 to review**.

### B7. Tests actually run (Part B)
- `math-v48`: **10/10 passed** — the five experiences (accuracy, every slider changes the model, Reset, all five
  discovery steps and their actions, arrow keys), phone fit, chapter links, all 11 subject pages, phone subject page.
- `learning-studio-v29` 18/18 and `learning-studio-v34` 15/15 passed (selectors updated to the new elements, same
  assertions).
- Control audit of every maths experience and maths model: see B8.

### B8. Control audit (all maths experiences and models, run after the changes)
- **25 maths experiences** (20 existing + 5 new): every visible slider driven to min / max / middle, every select,
  up to 24 buttons each (45 controls, 360 button presses), then Reset. Page errors: **0**. Dead controls: **0**.
  Reset restores the opening values in **all 25**. The only flag: the unit circle shows "tan θ undefined" at 90° —
  correct mathematics.
- **52 Visual Lab maths models**: 186 controls exercised, page errors **0**, dead controls **0**. Dedicated Reset
  check: **50 / 52 restore exactly**; `secant` and `parametric` animate their own h / time by design.

### B9. What is not done (honest scope)
- The **20 existing** maths experiences and **52 models** were audited (controls, Reset, errors, numbers) but **not
  rebuilt** on the new visual layer; only the 5 new experiences use it. Existing ones keep their own (working) style.
- No new **3D** geometry experience was built in this pass; the existing *3D solids & nets* (cube, pyramid, cylinder,
  cone nets folding into solids) was audited, not redesigned. Vectors in 3D, planes, surfaces and cross-sections are
  **not implemented**.
- Real-world demos for ratios, percentages (beyond interest), sequences and vectors-as-navigation: **not implemented**.
- Algebra tiles: **not implemented** (the Equation Balance Studio already covers balance-based solving).
- Performance on real devices is **untested**; the new experiences use the kit's single sleeping animation loop.

## Regression status (final run, after all changes)
- e2e: **18 of 20 suites passed** — math-v48, ls-back-v48, games-nav-v48, v10, nav, learning-studio, learn-inspect,
  learning-studio v21, v22, v23, v24, v26, v27, v28, v29, v34, circular-motion, a11y.
- **learning-studio-v30**: 20 of 21 checks pass; the "reduced motion: entering a world" check times out (40 s click
  wait in the software renderer) — it fails the same way on the starting commit.
- **a11y-centre**: fails on a page error from the site-wide cross-page transition on pages outside the Learning Studio
  — it fails the same way on the starting commit; not changed (protected pages).
- **cosmos-v44**: an earlier run found the astronaut no longer came to rest beside every world (caused by this
  session's text-avoidance change); fixed (placement reused when nothing moved + hysteresis); re-run **11/11 passed**.
- Unit tests: **291 / 291 passed**. Content validator: **0 errors · 0 to review**.
- Not run this time: the suites for pages outside the Learning Studio (chat, Noor, companion, ink, visuals…), which
  need the live model gateway or other sites and failed identically on the starting commit in the previous report.
