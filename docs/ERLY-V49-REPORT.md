# ERLY v49 — Mathematics World: the immersive rebuild

Branch `claude/erly-hackathon-website-8txbtd`. **Not deployed**: the live site changes only after you explicitly approve a
deployment. Testing ran in headless Chromium in a cloud container, using software WebGL (SwiftShader) with no GPU.
Safari/WebKit, real phones and tablets, and real GPUs were **not available**. Phone sizes were emulated at 390 × 844.

Status words follow Part 16 exactly:
- **Complete**: implemented, visually reviewed and tested.
- **Partially complete**: some requested functionality is still missing.
- **Not implemented**: not built.
- **Implemented but untested**: the code exists but has not been verified.

---

## 1. Repository baseline
The work starts at `88fd90e` ("v48 report: audit and final regression results") on this branch. Part 1 of v49 was
committed as `f45a90f`. Everything else in this report is in the v49 final commit on top of it.

## 2–7. Counts
| | |
|---|---|
| Existing Mathematics experiences audited (before v49) | **25**: the 20 original ones plus the 5 added in v48 |
| Existing experiences materially upgraded in v49 | **7**: taxi fares, projectile, Ferris wheel, unit circle, statistics, function playground, equation balance |
| New experiences implemented in v49 | **14** |
| Mathematics experiences now in the Studio | **39** |
| Matrix rows **Complete** | **32 of 32** |
| Matrix rows **Partially complete** | **0** |
| Matrix rows **Not implemented** | **0** |
| Matrix rows **Implemented but untested** | **0** |

## Required completion matrix (Part 16)

| # | Experience | Where | Status | Evidence / what is missing |
|---|---|---|---|---|
| 1 | Algebra Tiles Studio | `algebra-tiles` (new) | **Complete** | <ul><li>Drag tiles with pointer or keyboard; Delete removes a tile.</li><li>Palette of ±x², ±x and ±1 tiles.</li><li>Dropping a tile on its opposite cancels the zero pair; a button also animates zero pairs.</li><li>Group like terms; the expression is read from the board.</li><li>Tested in e2e.</li></ul> |
| 2 | Equation Balance Studio | `equation-balance` (upgraded) | **Complete** | <ul><li>Already handled any linear equation: both-sides operations, a one-side tipping demo, no-solution and all-solution cases, test-a-value, a step log and undo.</li><li>v49 adds four equations from real situations: taxi, phone plans, a shared bill and a rectangle perimeter.</li><li>The solved value is read back as the answer to the story.</li><li>Tested in e2e.</li></ul> |
| 3 | Distribution and Factorisation | `algebra-tiles` expand / factorise modes | **Complete** | <ul><li>Expanding (px + q)(rx + s) as an area model (rectangle of tiles) works for any whole p, q, r and s.</li><li>Factorising works for 16 targets, 10 monic and 6 non-monic: (ax + p)(bx + q), with the x² tiles a × b, the units p × q, and the cross-terms adding to the middle term.</li><li>Tested: 2x² − x − 6 expanded; x² + 7x + 12 and 2x² + 5x + 3 factorised; wrong brackets rejected.</li></ul> |
| 4 | Function Explorer | `fn-play` (upgraded) | **Complete** | <ul><li>Up to three functions with parameters a, b and c, pan, zoom and tracing.</li><li>v49 adds numerically located x-intercepts, the y-intercept, turning points (with coordinates), the range of values in view, and an "undefined here" note for domain gaps.</li><li>Tested: vertex (1, 1) of (x − 1)² + 1, the root at π and the peak (π/2, 1) of sin x.</li></ul> |
| 5 | Quadratic World | `projectile-arc` (upgraded) | **Complete** | <ul><li>The throw can be set by speed and angle, or by horizontal and vertical velocity.</li><li>Initial height; gravity of Earth, the Moon or Mars.</li><li>The ball's flight follows the same quadratic that is plotted, showing its components, vertex, landing root and complementary-angle comparison.</li><li>**Landing challenge:** a target, your prediction flag, the result and a tries counter.</li><li>Tested: 2·vₓ·v_y/g, v_y²/2g, 2v_y/g, Moon range, and a target hit.</li></ul> |
| 6 | Function Transformations | `fn-transform` (new) + `transform` | **Complete** | <ul><li>y = a·f(b(x − h)) + k with six parent graphs; the original is dashed and the transformed graph solid.</li><li>The animated morph applies the moves in order (b, h, a, k) with a checklist.</li><li>A key point is mapped (x, y) → (h + x/b, a·y + k).</li><li>Tested.</li></ul> |
| 7 | Linear Real-world Applications | `taxi-fares` (upgraded) | **Complete** | <ul><li>Three situations: taxi, mobile plan, and a gym with fixed + variable cost. Labels and units follow the situation.</li><li>Second plan with the break-even point; gradient triangle; intercept.</li><li>Tested: break-even at 10 GB and at 7.5 visits.</li></ul> |
| 8 | Living Unit Circle | `unit-circle` (upgraded) | **Complete** | <ul><li>Drag the point; radius, angle arc, horizontal and vertical projections, sin, cos, tan and the point's coordinates, all live.</li><li>v49 adds speed control and reverse; pause and play already existed.</li><li>It keeps its original (clean, theme-aware) style rather than the new dark lab style.</li></ul> |
| 9 | Circle-to-Wave | `unit-circle` | **Complete** | <ul><li>The sine and cosine waves are drawn as the point turns, with a projection line from the point to the wave; one turn equals one period (0–360°).</li><li>Pause, reverse and speed all work. Tested: clockwise at 90°/s.</li></ul> |
| 10 | Ferris Wheel | `ferris-wheel` (upgraded) | **Complete** | <ul><li>New optional **3D wheel** (three.js): rotating rim and spokes, 12 cabins with the passenger cabin highlighted, hub, supports, ground, and a height line.</li><li>Starting position: bottom, level rising, top, or level falling.</li><li>Radius, centre height (via the bottom clearance), period, and an angle arc with degrees.</li><li>The 3D cabin height equals the model's h(t); tested at t = 20 s.</li></ul> |
| 11 | Sound Wave Laboratory | `sound-waves` (new) | **Complete** | <ul><li>Amplitude, frequency and phase; a second note for superposition, cancellation and beats.</li><li>T and λ are shown.</li><li>Optional quiet tone (gain ≤ 0.06), **off by default**, with a sound on/off toggle; it stops on leaving.</li><li>Tested.</li></ul> |
| 12 | 3D Solid Geometry | `solid-volume` (new) | **Complete** | <ul><li>Seven solids: cube, cuboid, triangular prism, cylinder, cone, sphere and square pyramid.</li><li>Orbit and zoom; dimension sliders; click a face to get its area; vertices and edges shown; space-diagonal toggle.</li><li>V and A are shown, and the face areas add up to A.</li><li>Tested.</li></ul> |
| 13 | Unfolding and Nets | `solids-nets` (existing) | **Complete** | <ul><li>Cube, square pyramid, cylinder, cone and triangular-prism nets fold and unfold in 3D, with the surface area as the sum of the faces.</li><li>Audited in v48 (controls, Reset, numbers) and covered by `learning-studio-v26`.</li><li>**Not rebuilt** in v49.</li></ul> |
| 14 | Cross-Section Laboratory | `cross-section` (new) | **Complete** | <ul><li>Six solids are clipped by a movable, tiltable and turnable plane.</li><li>The section polygon is computed, highlighted in 3D and drawn flat with its name, sides and area.</li><li>Tested against exact areas: square, regular hexagon, sphere and cone (within 0.5 %), and the pyramid.</li></ul> |
| 15 | Volume as Physical Space | `solid-volume` fill | **Complete** | <ul><li>Unit cubes fill cubes and cuboids layer by layer (60 for 5 × 3 × 4); discs fill cylinders.</li><li>The formula and layers are explained in words.</li><li>Tested.</li></ul> |
| 16 | Pythagoras and Spatial Geometry | `pythagoras` (new) | **Complete** | <ul><li>Squares on the sides with draggable legs and a balance; an angle slider shows the rule failing off 90° (cosine rule).</li><li>Proof by rearrangement (animated), a ladder, and the 3D box diagonal √(l² + w² + h²).</li><li>Tested.</li></ul> |
| 17 | 3D Vector Playground | `vector-space` (new) | **Complete** | <ul><li>Axes and origin, the x/y/z component path, the magnitude and the coordinates; the arrow follows the sliders.</li><li>Tested.</li></ul> |
| 18 | Vector Navigation | `vector-space` drone route, forces, boat | **Complete** | <ul><li>A drone flies a two-leg route; reverse (−a); come home (b = −a); swap legs to compare two routes; distance travelled versus displacement.</li><li>**Forces on an object:** three force vectors on a ball, their resultant, and a *Balance the forces* button (equilibrium).</li><li>A boat across a current with aim-upstream. All tested.</li><li>The route is a drone's; there is no separate walking scene.</li></ul> |
| 19 | Vector Addition | `vector-space` add mode + forces | **Complete** | <ul><li>Head-to-tail and parallelogram methods with two vectors; a third vector c (head to tail) on demand.</li><li>The resultant is computed and labelled; \|a + b\| ≤ \|a\| + \|b\|.</li><li>Tested: a + b, a + b + c, and a three-force resultant and balance.</li></ul> |
| 20 | Probability Laboratory | `probability-lab` (existing) | **Complete** | <ul><li>Already has 3D dice, coins, a spinner and an urn with repeated trials, frequencies against theory, tree and Venn diagrams, and conditional probability.</li><li>Audited in v48. **Not changed** in v49.</li></ul> |
| 21 | Statistics and Data Discovery | `stats` (upgraded) + `data-lab` (new) | **Complete** | <ul><li>`stats`: mean, median, range, IQR and SD, plus **new** mode, variance and a histogram; the box plot and draggable outliers were already there.</li><li>`data-lab`: drag, add and remove points; r and r²; the least-squares line through (x̄, ȳ); residuals and their squares; an outlier experiment; an extrapolation warning; a correlation-is-not-causation data set.</li><li>Tested against independent least squares.</li></ul> |
| 22 | Derivative Explorer | `derivative-lab`, `tangent` (existing) | **Complete** | <ul><li>Two points, a secant, and a secant approaching the tangent, with coordinates and gradients.</li><li>Audited and its numbers checked in v48. **Not changed** in v49.</li></ul> |
| 23 | Position, Velocity and Acceleration | `pva-motion` (new) | **Complete** | <ul><li>A moving object with three linked graphs and a shared time cursor.</li><li>Tangents show gradients and shading shows areas.</li><li>Four motion models; play, pause and scrub.</li><li>Tested: area under v = Δs, area under a = Δv, and the turning point.</li></ul> |
| 24 | Integral Explorer | `integral-lab`, `speed-distance` (existing) | **Complete** | <ul><li>Rectangles from few to many, approximation against the exact integral.</li><li>Audited in v48. **Not changed** in v49.</li></ul> |
| 25 | Accumulation Laboratory | `accumulation` (new) + `speed-distance` | **Complete** | <ul><li>A water tank with four inflow profiles, including draining.</li><li>Volume = 5 L + the signed area; rectangles converge.</li><li>The rate is the gradient of the volume graph.</li><li>Tested.</li></ul> |
| 26 | Ratios and Proportions | `ratio-lab` (new) | **Complete** | <ul><li>Four rooms; tested.</li><li>Direct proportion (distance at a constant speed) and inverse proportion (workers and days, with the assumption stated).</li></ul> |
| 27 | Recipe Scaling | `ratio-lab` recipe | **Complete** | <ul><li>Servings 1–16; animated bars; one scale factor for all ingredients; the ratio 2 : 3 is preserved.</li></ul> |
| 28 | Map Scale | `ratio-lab` map | **Complete** | <ul><li>A drawn map with a draggable town; scales from 1 : 25 000 to 1 : 250 000; a scale bar; cm converted to km. Tested.</li></ul> |
| 29 | Similarity Laboratory | `ratio-lab` similar | **Complete** | <ul><li>Squares and cubes scaled by k: side and perimeter ×k, area ×k² (unit squares visible), volume ×k³. Tested.</li></ul> |
| 30 | Percentage and Financial Mathematics | `percent-lab` (new) + `growth-lab` | **Complete** | <ul><li>Discount, a second discount and tax as multipliers; reverse change; percentage points against percent change; inflation and purchasing power, marked as illustrative.</li><li>Simple and compound interest and the Rule of 72 (stated as an approximation) are in `growth-lab`.</li><li>Tested.</li></ul> |
| 31 | Sequences and Pattern Discovery | `sequence-lab` (new) | **Complete** | <ul><li>Four growing patterns (tiles and matchsticks) with stage graphs and the "what each stage adds" rule.</li><li>Arithmetic sequences (nth term, sum, line) and geometric sequences (growth and decay).</li><li>Fibonacci squares and the ratio approaching φ, with an explicit "not every natural pattern" note.</li><li>Tested.</li></ul> |
| 32 | Mathematical Transformations | `coord-transform` (new) + `transform` | **Complete** | <ul><li>2D: translate, reflect (5 mirror lines), rotate and enlarge or reduce about a **draggable centre**, with negative k.</li><li>Draggable corners (mouse or keyboard); animated movement; a coordinate table; invariants (lengths, angles, area ratio, orientation, invariant corners); lines of symmetry and rotational order.</li><li>**3D environment** (toggle): an L-shaped block of unit cubes rotated 90° about x, y or z, reflected in the three coordinate planes, enlarged ×2 or translated. Animated, with the rule, the image of a marked corner, mirror-reversal and the invariant set.</li><li>Tested: 9 images.</li></ul> |

### Existing Mathematics experiences audited and whether they were materially improved in v49
- **Upgraded in v49:**
  - `taxi-fares`
  - `projectile-arc`
  - `ferris-wheel`
  - `unit-circle`
  - `stats`
  - `fn-play`
  - `equation-balance`
- **Audited in v48, unchanged in v49:**
  - `quad-lab`
  - `transform`
  - `probability`
  - `fractions`
  - `tangent`
  - `counting-studio`
  - `probability-lab`
  - `derivative-lab`
  - `integral-lab`
  - `vectors`
  - `function-forge`
  - `math-missions`
  - `prob-lab`
  - `geo-construct`
  - `solids-nets`
  - `line-builder`
  - `growth-lab`
  - `speed-distance`

  They are still linked, and covered by their existing suites.

## 8. Files changed (v49, both commits)
- **New:**
  - `assets/js/learn/ls-x-v49-algebra.js`: Algebra Tiles Studio.
  - `assets/js/learn/ls-x-v49-3d.js`: cross-sections, solids and volume, 3D vectors.
  - `assets/js/learn/ls-x-v49-real.js`: ratios, percentages, sequences, sound waves.
  - `assets/js/learn/ls-x-v49-calc.js`: position–velocity–acceleration, accumulation, correlation and regression, Pythagoras, graph transformations, grid transformations.
  - `tests/e2e/math-v49.e2e.js`.
  - `docs/v49-shots/` (27 screenshots).
  - This report.
- **Changed:**
  - `assets/js/learn/ls-x-v48-math.js`: projectile, taxi and Ferris upgrades.
  - `assets/js/learn/ls-x-math.js`: unit circle, statistics and function playground.
  - `assets/js/learn/ls-x-v26-math.js`: equation stories.
  - `assets/js/learn/ls-mathviz.js`: label alignment fix.
  - `assets/js/learn/ls-explore.js`: 14 entries and the loader list.
  - `assets/js/learn/ls-curriculum.js`: a new course, *Proportion, percentages and patterns*, with chapters `m-ratio` and `m-seq`; new links in 8 chapters.
  - `assets/js/learn/ls-xart.js`: art for the 2 new chapters.
  - `assets/css/learn-mathviz.css`: tiles and 3D stage.
  - `learn.html`: version strings.
  - `learn-guide/index.html` and `learn-guide/maths.html`: regenerated.

No homepage, other subject or unrelated page was edited.

## 9. Shared systems introduced
- **3D maths stage helpers** in `ls-x-v49-3d.js`, on the existing `LS.scene3d`:
  - label sprites, arrows, disposal;
  - plane/mesh intersection → convex hull → section polygon and area;
  - face-by-face solids with per-face areas;
  - instanced unit-cube fill.
- **Keyboard for draggable canvas points** (`keys()` in `ls-x-v49-calc.js`): arrow keys move the selected point and N selects the next one. It is used by the regression, Pythagoras and grid-transformation canvases.
- **Numerical key-point finder** for any function in view: bisection for roots, skipping asymptote jumps; ternary search for turning points.
- **Symmetry detector**: mirror lines through the centroid, and the rotational order.
- **Common `_state()`** on every new experience. It exposes the single connected state, so tests check numbers directly.

## 10. Mathematical errors discovered and fixed
- Content validator findings in the new questions, all fixed:
  - six question ids that collided with existing ones (`x-at*`, `x-cs*`, `x-dl*`, and then `x-tl1` against a history question);
  - three explanations whose arithmetic the validator could not follow (the answers were correct; the explanations now show the final number).
- Rendering errors found by screenshot review, fixed before testing:
  - Pythagoras squares were drawn on the inside of the triangle.
  - The proof's second arrangement used the wrong triangles: legs b and b. Corrected so the uncovered area is exactly a² and b².
  - The shared label box (`MX.tag`) inherited text alignment from earlier text and drew its label outside the box. Fixed for every maths experience.
- A regression introduced and caught during v49: a comment placed mid-line in the statistics visualiser removed its data variable ("d is not defined"). The e2e probe caught it; fixed.
- No mathematical errors were found in the existing experiences in this pass. The v48 IQR method note still stands.

## 11. Unit tests
`node --test tests/unit/*.test.js`: **291 / 291 passed** (run on the final code).

## 12. Browser tests
New suite `math-v49`: **21 / 21 passed** (accuracy against independent formulas, controls, discovery steps, Reset, 3D ready, phone fit, chapter links, reduced motion, no page errors). Full results below.

## 13. Visual QA
- Every new and upgraded experience was screenshotted in the running app and reviewed:
  - 27 final shots in `docs/v49-shots/`;
  - more than 40 intermediate shots during development.
- Problems found and fixed:
  - the label alignment bug;
  - inward Pythagoras squares;
  - the wrong proof arrangement;
  - the 3D Ferris camera too far away;
  - overlapping challenge labels;
  - the 3D stages appearing below their controls (fixed in part 1);
  - boat-scene water glare;
  - a filled solid hidden behind its faces.
- Content checks:
  - Every new experience has a Discover → Experiment → Observe → Understand → Apply strip; each step's text and action is exercised by the tests.
  - Each experience also has a prediction, an explanation, 3 practice questions, a summary and an on-screen statement of its assumptions.

## 14. Performance observations
- The 2D experiences use the kit's single animation loop, which sleeps when nothing changes.
- The 3D scenes use `LS.scene3d`, which renders on demand, stops off-screen and adapts its pixel ratio.
- The 3D Ferris wheel is created only when switched on and destroyed when switched off or on leaving.
- The regression scatter uses squares only when asked; key points cost one 600-sample scan per function per frame.
- **No frame-rate measurement on real devices or GPUs was possible.** SwiftShader timings are not representative.

## 15. Device and browser limitations
- Chromium only. **Safari/WebKit, Firefox, real iOS and Android devices, and real GPUs were not tested.**
- Phones were emulated at 390 px: no sideways scrolling in any new experience (tested).
- Audio in `sound-waves` was not listened to; only its default-off state and its node handling were checked.

## 16. Known remaining issues
- Vector navigation uses a drone route; there is no separate walking scene. Addition is limited to three vectors.
- The 3D transformation environment uses fixed operations (90° turns about the axes, reflection in the coordinate planes, ×2, one translation), not free parameters.
- `unit-circle`, `solids-nets`, `probability-lab`, `derivative-lab` and `integral-lab` keep their earlier visual style. They work, but they are not restyled on the v48 dark "lab" layer.
- The two suites that failed earlier are described under *Regression status*.

## Regression status (final code)
Full run of 22 browser suites. Then, after the last code changes (decks and assessments for the new chapters, vector, factorising and transformation additions), every suite that could be affected was run again.

**21 of 22 suites pass:**
- math-v49 21/21, math-v48 10/10;
- learning-studio-v29 18/18, learning-studio-v34 15/15;
- circular-motion 32/32, learn-inspect 14/14;
- ls-back-v48, games-nav-v48, learning-studio;
- learning-studio v21, v22, v23, v24, v26, v27, v28;
- a11y, **a11y-centre**, v10, nav, cosmos-v44.

**Found and fixed during the regression:**
- v29, v34 and circular-motion first failed because the two new chapters had no flashcard deck or assessment. Both were written (6 cards and 4 questions each).
- learn-inspect first failed because the static guide was out of date; it was rebuilt.

**The two suites that failed previously:**
- **a11y-centre now passes.** The cross-page transition error seen in v48 did not occur in this run. Nothing outside the Mathematics World was changed for it.
- **learning-studio-v30**: 20 of 21 checks pass. The failing check is *reduced motion: entering a world*: Playwright waits 40 s for the "Enter chemistry" button on the cosmos home page to become stable and times out. It fails the same way on the v48 starting commit. It concerns the Studio home universe, not the Mathematics World, and was left unchanged.

Unit tests: **291 / 291**. Content validator: **0 errors, 0 to review**.
