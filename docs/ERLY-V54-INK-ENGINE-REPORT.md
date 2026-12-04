# ERLY Handwriting Studio V54 — "Project Silk Ink" ink engine report

Live: https://jacobpallathuabraham.github.io/Hackathon/handwriting.html ·
Brush lab (development page, not linked from the student interface): https://jacobpallathuabraham.github.io/Hackathon/handwriting-lab.html

## 1. Diagnosis: why the v53 ink felt rough

These causes were measured in the lab on the old renderer, using the same simulated input as the new one (`metrics-before`):

| # | Cause | Where | Visible effect |
|---|---|---|---|
| 1 | **Variable-width outlines** were built by offsetting left/right normals into one polygon. At tight turns and sharp corners the offsets cross over themselves, and the fill rule then cuts holes in the stroke. | `H.outlinePoly` | Calligraphy and fountain strokes had missing slivers on curves and corners (calligraphy width variation 0.086), and the fountain pen's width wobbled (0.054). |
| 2 | **Pencil, charcoal, soft brush and watercolour were built from stamps**: square or round particles placed along the path. | old graphite and soft code | Pencil looked like dotted gravel: its edge jitter was 81 (pencil) and 7.4 (charcoal), against about 0.1 for a clean edge. Soft brush and watercolour showed dab marks. |
| 3 | **The smoothing option was a lag filter** that pulled every new point towards the previous one, and it turned off prediction. | `hws-canvas.js addPts` | Ink trailed behind the pen, and the saved points were not where the pen had been. |
| 4 | **Speed was measured per sample in page units**, so it depended on the zoom level and on the event rate. | old `resample` | Speed-thinned pens drew different widths at 50 % and 200 % zoom, and on mouse versus stylus. |
| 5 | **Raw pressure was used directly.** | old pens | Every pressure-report step put a notch in the edge (ballpoint edge jitter about 0.19). |
| 6 | **Multiply instruments were blended against a transparent layer.** Each layer was flattened offscreen first, and the live canvas had no blend mode. | `drawBase`, `drawLive` | Pencil, marker and highlighter did not darken the paper or ink underneath the same way while drawing as after lifting the pen. Highlighter could cover the text under it. |
| 7 | **Taps and very short strokes were tapered at both ends.** | taper | A dot came out as a sliver or did not show at all. |
| 8 | **`closePath()` was called on every subpath** of the stroke outline (found during v54 testing). | ink fill | Chromium's `closePath` cost grows with path length, so a long stroke took **1.4 s** to draw. |

## 2. The v54 stroke pipeline (shared by live drawing, final rendering, previews, the lab and export)

`assets/js/hws/hws-stroke.js` (new; pure, no browser APIs, unit-tested in Node) feeds `HWS.render` in `hws-ink.js`.

1. **Input acquisition** (`hws-canvas.js`):
   - Collects every coalesced pointer event, with pressure, tilt (`altitudeAngle`, or `tiltX`/`tiltY`) and azimuth (`azimuthAngle`, now recorded at index 5).
   - Pointer capture is used throughout.
   - Predicted points are drawn live only and are **never saved**.
   - On `pointercancel` (iPadOS cancels the pointer when a palm or gesture takes over), a real stroke with at least 2 points is kept; a stray single touch-down is dropped.
   - Each stroke records its zoom (`z`) and smoothing amount (`sm`), so it renders identically after any later zoom change.
2. **Clean**: repeated positions are dropped (keeping the firmer pressure), and time is made monotonic.
3. **Arc-length Gaussian smoothing** with σ = (1.1 + 5·smoothing)/√zoom page px.
   - It works on distance along the stroke, not on time, so it adds **no lag**.
   - Its window shrinks near the ends, so stroke ends never move.
   - This replaces the old lag stabiliser.
4. **Windowed speed** over at least 14 ms, in screen px/ms (scaled by the stroke's zoom), so speed is independent of event rate and zoom.
5. **Centripetal Catmull–Rom resampling** (Barry–Goldman), with mirrored end points.
   - It passes through the smoothed samples, with no overshoot and no cusps on uneven spacing.
   - Spacing is 0.3 × width for pens and 0.5 × width for wide or soft instruments.
6. **Causal arc-length low-pass filters** on pressure, speed and tilt.
   - The pressure filter starts from the mean of the first few px, so the pen's landing does not leave a blob.
7. **Width model**: pressure (or *simulated* pressure from speed for mouse and finger, labelled as simulated in the inspector), gamma, speed thinning, nib-direction factor and smoothstep tapers.
   - Short strokes taper proportionally less, and a tap is a full round dot.
   - A forward-only slope limit stops width changing faster than 0.22 per px, so the part already drawn never changes.
   - The minimum width is about 1 device pixel.
8. **Geometry**:
   - Round pens: a **capsule union**, meaning a circle at every sample plus the tangent hull quad between neighbouring circles. Every hull has positive orientation and the whole stroke is one nonzero fill, so there are no self-intersection holes at any curvature.
   - Flat nibs (calligraphy, highlighter, chisel marker): a **convex-hull sweep** of the nib polygon between consecutive samples.

## 3. Instruments: what makes each one physically distinct

| Instrument | Construction | Character |
|---|---|---|
| Fountain pen | Capsule union. Width from pressure (gamma 1.35) and speed. Slightly italic nib at 35°. Tapers 1 × width in, 1.8 × width out. | Swells with pressure; thinner on cross-strokes; tapered ends. The inspector has nib angle, pressure response, taper, smoothing and opacity. |
| Ballpoint | Capsule union. High minimum width (0.84) and low pressure response. | An even, controlled line. Fine, Medium and Bold presets in the inspector. |
| Fine liner | Constant-width polyline with round caps and joins. | Exactly even width (variation 0.009). |
| Technical pen | Constant width with butt caps and mitre joins. | Square ends and sharp corners, for diagrams. |
| Pencil (HB, 2B, 4B, Sketch) | See the graphite pipeline below. | Darker with pressure and grade; tilt widens and lightens the mark for shading. Grades are chosen in the inspector. |
| Mechanical pencil | Same graphite pipeline: thin lead, almost no halo, fine grain. | A precise, even grey line. |
| Charcoal | Graphite pipeline with streaky grain and a wide blurred halo. | Rich, dark and dusty. |
| Calligraphy | Flat nib (thickness 0.11, angle 45°) swept with convex hulls. | Thick and thin come from stroke direction only; strokes are solid on every curve. |
| Marker (round, chisel, broad) | Rendered offscreen in one fill, so the marker never darkens where a stroke crosses itself. A destination-out pass makes the felt rim; the result is blended with multiply. | Saturated dye. Separate strokes overlap like real ink. Chisel tip has an adjustable angle. |
| Highlighter | Chisel nib swept with convex hulls. Blended with `darken` on light paper (text underneath stays black) and `screen` on chalkboard paper. | Translucent and readable on any paper. The tip angle is adjustable. As with a real chisel highlighter, a stroke moving along the nib direction leaves a thin mark. |
| Ink brush | Capsule union with a low minimum width, strong pressure and speed response, and long tapers. | Expressive and calligraphic. |
| Soft brush | One fill drawn with a shadow-blur offset: the shape is drawn far away and only its blurred shadow lands on the page. | Continuous soft edges with no stamp marks. |
| Watercolour | Radii jittered with fractal noise, rendered offscreen with a pigment rim (destination-out on the inner shape) and page-anchored granulation; blended with multiply. | A translucent wash with a darker rim; it deepens where layers overlap. |
| Custom pen | Capsule union with every parameter exposed. | The nib angle now actually takes effect: in v53 the option existed but did nothing. |

**Graphite pipeline** (used by pencil, mechanical pencil and charcoal):

1. Draw offscreen at device resolution.
2. Add one blurred halo pass where the side of the lead brushes the paper.
3. Paint 24 pressure-darkness levels, lightest first, so each pixel keeps the firmest pressure that passed over it.
4. Apply a page-anchored paper-tooth texture with `source-atop`. It is anchored to the page, so it never shifts between live drawing, the final render or a zoom change.
5. Blit onto the page with multiply.

There are no square particles.

## 4. Live == final, layers, zoom

- **Same pixels live and after lifting the pen.** The live canvas uses the same `HWS.render` as the committed stroke, and its CSS `mix-blend-mode` is set to that instrument's blend (`H.strokeBlend`). Real screenshots taken while the pen is still down and after it lifts are **identical for all 14 instruments** (0 pixels differ by more than 40 levels; mean difference ≤ 0.01).
- **Direct layers.** A layer at full opacity with no pixel-eraser marks is now painted straight onto the page, so multiply and darken instruments blend with the paper and the ink beneath them.
- **Other layers.** A translucent layer, or one containing pixel-eraser marks, keeps its own image. The incremental paint adds the new stroke to that layer image and recomposites it over a cached image of everything underneath. The browser test confirms this equals a full redraw.
- **Zoom.** Strokes store `z`. Smoothing and speed are computed in screen units at the zoom the stroke was drawn at, so a stroke looks the same at any later zoom. The lab renders at 25, 50, 55, 75, 100, 150, 200 and 400 % and at any device pixel ratio.

## 5. Results

### Lab metrics: production renderer, simulated stylus (240 Hz, device-pixel-quantised positions, 1 ms timestamps)

Each cell shows v53 → **v54**.

| Instrument | Width variation, stylus (straight line, lower = steadier) | Edge jitter, stylus | Width variation, mouse | Circle gaps | Deterministic |
|---|---|---|---|---|---|
| fountain | 0.054 → **0.009** | 0.174 → **0.096** | 0.044 → **0.014** | 0 → 0 | yes |
| ballpoint | 0.024 → **0.016** | 0.193 → **0.271** | 0.017 → **0.016** | 0 → 0 | yes |
| fineliner | 0.02 → **0.009** | 0.115 → **0.104** | 0.013 → **0.007** | 0 → 0 | yes |
| technical | 0.016 → **0.013** | 0.125 → **0.125** | 0.017 → **0.013** | 0 → 0 | yes |
| pencil | 0.278 → **0.009** | 81.4 → **0.109** | 0.281 → **0.006** | 0.003 → 0 | yes |
| mechanical | 0.168 → **0.017** | 2.90 → **0.094** | 0.165 → **0.016** | 0 → 0 | yes |
| calligraphy | 0.086 → **0.029** | 0.201 → **0.104** | 0.063 → **0.024** | 0 → 0 | yes |
| marker | 0.01 → **0.007** | 0.146 → **0.198** | 0.005 → **0.003** | 0 → 0 | yes |
| highlighter | 0.006 → **0.005** | 0 → **0** | 0.006 → **0.005** | 0 → 0 | yes |
| ink brush | 0.036 → **0.01** | 0.156 → **0.073** | 0.016 → **0.003** | 0 → 0 | yes |
| soft brush | 0.005 → **0.003** | 1.55 → **0** | 0.002 → **0.004** | 0 → 0 | yes |
| watercolour | 0.03 → **0.02** | 0.63 → 18.8 (deliberately irregular wash edge; this metric does not apply) | 0.028 → **0.022** | 0 → 0 | yes |
| charcoal | 0.109 → **0.004** | 7.44 → **0.073** | 0.104 → **0.004** | 0 → 0 | yes |
| custom | 0.025 → **0.011** | 0.115 → **0.078** | 0.021 → **0.007** | 0 → 0 | yes |

Two instruments got worse on edge jitter:

- **Ballpoint**: the edge follows the real pressure trace slightly more.
- **Marker**: the felt rim adds edge texture.

Both are below a quarter of a page pixel and are not visible at 100–400 %. They are listed here rather than hidden.

### Screenshots (`docs/v54-shots/`)

- `compare-z100-stylus.jpg` and `compare-z100-mouse.jpg`: v53 on the left, v54 on the right. Every instrument is shown on the first six reference paths.
- `before-` and `after-lab-z100-stylus.jpg`, `-z100-mouse.jpg`, `-z50-stylus.jpg` and `-z400-pens.jpg`: the full 15-path lab.

### Tests

**Unit, `tests/unit/hws-stroke.test.js` (12 tests):**

- cleaning;
- smoothing keeps endpoints, keeps straight lines straight and reduces jitter;
- speed scales with zoom;
- Catmull–Rom passes through its points without overshoot;
- resampling spacing;
- determinism, including live and saved strokes giving the same geometry;
- slope limit;
- taper, including taps and short flicks;
- `hull2` orientation, tangency and containment;
- convex hull;
- nib polygon;
- noise tiling.

The full unit suite passes: **313/313**.

**Browser, `tests/e2e/ink-v54.e2e.js`: 14/14.**

- Live == final for all 14 instruments, on real screenshots.
- Highlighter over black text: the text stays at RGB below 70, and the highlighter is yellow beside it.
- Zoom and smoothing are recorded, and the saved points are exactly the pointer samples at 50 % and 200 %.
- `pointercancel` keeps a stroke and drops a stray touch-down.
- Undo, redo and the incremental paint are pixel-identical to a full redraw.
- The translucent-layer and eraser-layer fast path is identical to a full redraw.
- Inspector grades, tips and weights are stored per instrument.
- 4B is darker than HB, and Sketch is wider.
- SVG export.
- 40 rapid strokes with tool switching.
- Mouse input never claims real pressure.
- Performance budgets.
- The lab page.
- No page errors.

**Regression, `tests/e2e/handwriting-studio-v53.e2e.js`: 32/32.**

### Performance

Measured in headless Chromium, which uses software rendering; a real GPU-backed browser is faster. Before the `closePath` fix, a 2,000-sample fountain stroke took 1,400 ms.

| Case | Time |
|---|---|
| 2,000-sample fountain stroke | 1,400 ms → **6–10 ms** (cached redraw) |
| 2,000-sample calligraphy / soft brush stroke | about 5 / 2 ms |
| 2,000-sample marker / watercolour stroke | about 45 ms (offscreen, single blit) |
| Realistic 600-sample shading stroke: pencil / charcoal / watercolour / marker | **22 / 18 / 15 / 12 ms per frame** (was 57 ms for pencil before this release's optimisation) |
| 300 mixed strokes, full re-render | about 180 ms |
| 1,500-stroke page | about 300 ms full redraw; a new stroke paints incrementally in under 1 ms |
| Hit-testing | 300 tests in 0.3 ms |

## 6. iPad, Apple Pencil and Safari: implemented versus verified

**Implemented, and verified with synthetic events in Chromium:**

- pressure;
- `altitudeAngle` / `tiltX`/`tiltY` tilt and azimuth recording;
- coalesced events;
- predicted points drawn live only;
- the palm/gesture `pointercancel` handling;
- the pen-first rule (once a pen is seen, a finger pans rather than draws, carried over from v53);
- device-pixel-ratio-aware rendering (the lab renders at DPR 1, 2 and 2.5).

**Not verified: no real iPad, Apple Pencil or Safari was available in this environment.** Nothing here claims Apple Pencil behaviour is verified. Specifically unverified:

- real Pencil pressure and tilt curves;
- Safari's coalesced-event support (the code falls back to single events);
- `mix-blend-mode` on the live canvas in WebKit, which is widely supported but not tested here;
- frame time on iPad hardware.

**Recommended next step:** open the lab and the studio on an iPad with an Apple Pencil, draw the 15 reference paths by hand, and compare them against the lab rows.

## 7. Limitations and remaining work

- The live stroke is re-prepared and redrawn in full every frame. This is fine for normal handwriting (hundreds of samples). A very long continuous graphite stroke covering most of the page (thousands of samples) costs about 50 ms per frame in software rendering. **Incremental tiles for long live strokes** would remove this.
- **Live drawing on a translucent layer:** the stroke blends in normally while drawing, then matches the layer image exactly on lift. A stroke crossing existing ink in the same translucent layer can look very slightly darker until the pen lifts.
- **Graphite tilt** uses the tilt magnitude. The direction of the side of the lead, which needs azimuth, is recorded but not yet used for directional shading.
- **SVG export** writes true vector outlines for pens and round markers. Graphite, watercolour, soft brush and highlighter export as simplified paths, because their texture is raster.
- **Watercolour** does not simulate wet-into-wet bleeding.

## 8. Files changed

- `assets/js/hws/hws-stroke.js` (new): the geometry pipeline.
- `assets/js/hws/hws-ink.js`: every brush rebuilt on the new pipeline; `strokeBlend`, `strokeSVG`; `outlinePoly` removed.
- `assets/js/hws/hws-canvas.js`: input (azimuth, no lag filter, cancel handling, `z`/`sm` recorded), live blend mode, direct layers, an exact fast path with a cached under-image.
- `assets/js/hws/hws-app.js`: inspector controls per instrument (pencil grade; marker tip and angle; ballpoint weight; fountain nib, pressure and taper; highlighter angle), stored per brush; SVG export through `strokeSVG`.
- `handwriting.html`: script and CSS versions bumped to 54, and `hws-stroke.js` added.
- `handwriting-lab.html` and `assets/js/hws/hws-lab.js` (new): the brush quality lab.
- `tests/unit/hws-stroke.test.js` and `tests/e2e/ink-v54.e2e.js` (new).
- `docs/v54-shots/*.jpg` and this report.
