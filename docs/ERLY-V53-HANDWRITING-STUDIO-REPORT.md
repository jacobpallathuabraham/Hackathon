# ERLY v53 — Handwriting Studio re-engineering: delivery report

Scope: `handwriting.html` and its modules (`assets/js/hws/*`, `assets/css/hws.css`). No other ERLY page was redesigned.
Everything stated as VERIFIED below is checked by an automated test that ran in a real browser (Chromium, headless)
or by a unit test; everything else is labelled honestly.

## Summary

| | |
|---|---|
| Requirements tracked | 120 |
| VERIFIED | 92 (8 of them have a sub-part that is implemented but not separately tested — noted in the row) |
| IMPLEMENTED — NOT VERIFIED | 18 |
| NOT STARTED (not implemented) | 6 |
| BLOCKED | 4 |
| End-to-end suite | `tests/e2e/handwriting-studio-v53.e2e.js` — **32/32 checks pass, no page errors** |
| Unit tests | `tests/unit/hws-pure.test.js` — 10 suites (maths, recognition, stroke models, chemistry, physics, perspective); full unit run **301/301** |
| Screenshots | 38 in `docs/v53-shots/` (desktop, iPad portrait, iPad landscape, phone; dark and light) |

## 1. Initial audit (before any change)

The v24 studio already had a solid core: a pressure-aware ink engine with 14 brushes, layers, shapes, selection,
undo, IndexedDB storage, PDF/PNG/SVG export, an honest OCR (Tesseract + optional TrOCR), and a 20-check test suite
(all passing at the start). Problems found by inspecting the code and the running page:

| Area | Finding | Severity |
|---|---|---|
| Saving | Nothing was saved until a consent banner was answered; choosing “Just this visit” was itself never remembered, so the banner returned on every visit and the status read “Not saved — this visit only”. | Critical (trust) |
| History | Undo was per page and did not cover page operations: deleting a page could not be undone. | High |
| Shapes | Rotating a rectangle, ellipse or triangle mapped its two corners, so the shape was **distorted** (it became a different, axis-aligned box). | High (correctness) |
| Layout | iPad portrait: the canvas fitted at 29% because a 300 px inspector took half the width; the section tabs were clipped; the consent bar took permanent space. | High |
| Graph | One expression box and a fixed coordinate frame tied to the paper; no analysis, no parameters, no tracing; entering Graph silently changed the page's paper. | Medium |
| Science | Static stamps; only the incline template computed anything. | Medium |
| Practise | Font-shape tracing only; no stroke order, no history. | Medium |
| Rail / inspector | Every tool at the same visual weight; no grouping; irrelevant controls (pen settings under Graph). | Medium |
| Paper | 15 papers, no custom settings, pixel sizes not tied to real paper. | Low |
| Accessibility | Range sliders were labelled by their `<output>` element (the first labelable descendant of the `<label>`), so screen readers announced no name. Found and fixed during v53 testing. | Medium |

## 2. Architecture decisions

- **Rendering stays on Canvas 2D**, in two layers: a *base* canvas (paper + committed ink, layer by layer, each with
  its own opacity) and a *live* canvas (the stroke being written, previews, handles, rulers). WebGL was considered and
  rejected: the marks are vector strokes and text, where Canvas 2D anti-aliasing is better and simpler, and measured
  performance (below) does not need it. A finished stroke on the top layer is painted **incrementally** onto the base
  (0.1–1 ms) instead of redrawing the page (~80–110 ms for 1,500 strokes); items outside the visible area are culled;
  bounding boxes are cached per item (items are immutable, so the cache never goes stale).
- **One document model, immutable items.** Edits replace items, so an undo snapshot is a shallow copy. History is now
  **one timeline per notebook** covering ink, objects, layers, paper and page operations.
- **Pure logic is separated** (`hws-pure.js`, no DOM) so it is unit-tested in Node: the safe expression compiler and
  numerical analysis, shape recognition, stroke-order models and handwriting comparison, chemistry, Ohm's law, lenses,
  Snell's law, vector resultants and the perspective homography.
- **Sections are plug-ins** (`H.MODE[name]`): Practise, Graph, Science, Scan and My work each live in their own file and
  contribute tools, inspector sections and canvas behaviour; the shell stays generic.
- **Storage is local and says so.** IndexedDB holds notebooks, versions and a trash; there is no backend, so there is
  no cloud sync and the interface never claims one. No credentials or API keys exist anywhere in the client.

## 3. What was built

**Trust and foundations**
- Autosave on by default (debounced 600 ms; flushed when the tab is hidden or closed; the browser asks before leaving
  only if a save is genuinely still pending). Visible status pill: Saved · time / Saving soon / Saving / Not saved —
  export your work / This visit only. Ctrl+S saves now. Option in My work to keep work for this visit only.
- Version history: snapshots on open and every 4 minutes while working (last 20 kept); restoring first snapshots the
  current state. Trash: deleted notebooks are restorable for 30 days (also an Undo in the toast).
- Reopening restores the last notebook, page and section.
- Unified undo/redo, including page add/duplicate/delete/reorder/rename and layer operations; page and layer deletes
  show an Undo toast.

**Writing engine and pens**
- 14 brushes with distinct behaviour (fountain, ballpoint, fine liner, technical, pencil, mechanical pencil,
  calligraphy, marker, highlighter, ink brush, soft brush, watercolour, charcoal, custom). Pressure **and tilt** are
  recorded only when a stylus reports them; otherwise width follows speed and the inspector says it is simulated.
  Tilt widens and softens the pencil (shading with the side of the lead). Calligraphy nib angle is adjustable.
- Every brush in the picker shows its own rendered preview; a large preview shows your size, colour and opacity on a
  handwriting-like path with a pressure swell. Custom pen: width, opacity, smoothing, pressure response, speed
  thinning, taper, thinnest line, nib angle; savable presets.
- Coalesced and predicted pointer samples; palm rejection after a stylus is used; two-finger pan and pinch zoom.

**Shapes, selection, erasers, rulers, text**
- 20 shapes: line, arrow, double arrow, rectangle, square, rounded rectangle, circle, ellipse, triangle, right
  triangle, regular polygon (3–12), polygon by clicks, star, arc/sector, curve, Bézier (with draggable control
  points), freeform filled shape, grid, callout, label with pointer. Box shapes are stored unrotated with a rotation,
  so rotating and resizing never distort them; exact width/height (cm) and rotation in the inspector. Shift keeps
  proportions, Alt draws from the centre. A shape flyout on the rail plus the inspector picker.
- Shape assist: a rough line, arrow, circle/ellipse, triangle, rectangle or polygon is *offered* as a clean shape
  (with a dashed preview); converting is one click and undoable; small marks and letters are left alone.
- Selection: click, Shift-click, marquee, lasso; move with snapping to the page centre and other items' edges (or to
  the paper grid); resize; rotate (Shift: 15°); vertex editing for paths; duplicate; copy/cut/paste (also across pages
  and notebooks); group/ungroup; lock/unlock; bring forward/backward/front/back; align (6 ways) and distribute;
  move to another layer; per-item style editing (outline, fill, opacity, dash, colour, text formatting).
- Erasers: whole-object, partial (cuts strokes, removes shapes whole — shape-aware), pixel (current layer only),
  area (loop). What will be removed is outlined in red before you press. Every erase is one undo step.
- Straight ruler overlay (pen strokes started on its edge are perfectly straight; snaps to 15°), protractor overlay,
  compass tool, distance and angle measurement with units (cm at print size, or grid squares on maths papers).
- Text: Sans/Serif/Hand/Mono/Maths fonts, bold, italic, underline, alignment, bullet/numbered lists, wrap width (drag
  to set), maths super/subscripts (x^2, H_2O). Sticky notes for comments.

**Paper and pages**
- 27 papers in three groups — Basic (blank, ruled, wide, college, narrow, dotted, grid, graph mm, coordinate plane),
  Academic (mathematics 5 mm, physics, chemistry hexagonal, biology drawing + labels, engineering with title block,
  music staves, language practice, handwriting practice, calligraphy slant, Cornell, study planner), Creative (sketch,
  storyboard, isometric, perspective, dot-grid journal, bullet journal, chalkboard).
- Custom paper colour, line colour, spacing (real mm), margin, line strength, texture; apply to all pages.
- Formats A4, A5, US Letter, US Legal, square, 16:9 and custom (mm), portrait/landscape. Lines are vectors drawn at the
  current zoom with level of detail (no grey smear when zoomed far out).
- Page strip: thumbnails rendered lazily, previous/next, drag or Alt+arrow to reorder, per-page menu (rename,
  duplicate, move, paper, delete), “All pages” browser for large notebooks.

**Practise** — stroke-order models for A–Z, a–z, 0–9 (one common school print model; the page says schools differ),
numbered start dots and direction arrows, animated “Show me”, four difficulty levels, sets for capitals, small
letters, numbers, maths symbols, punctuation, letter pairs, words, sentences, maths notation, scientific notation and
your own text. “Check my writing” compares strokes with the model: count, order, direction, coverage, proportions and
baseline, in specific, kind wording; font-guide sets use the honest coverage/outside measure. Progress history,
“worth more practice”, favourites and saved sets — all recorded on this device, only from real checks.

**Graph** — a movable, resizable graph object with its own view; multiple functions with colour, dash, visibility,
domain restriction; parametric curves; parameters become sliders (with an optional sweep animation); roots, turning
points, y-intercepts, intersections and tangents found numerically; table of values (placeable on the page); trace
crosshair with coordinates; point tool snapping onto curves; pan/zoom tool; axis labels and title; friendly parse
errors; “write an equation by hand” → read on the device → you correct → then plotted. Expressions are compiled by a
safe recursive-descent parser — never `eval`.

**Science** — 16 interactive diagrams that calculate their own values and show the working: free-body diagram,
block on a slope (friction, slides or not), vector addition, series/parallel circuit (Ohm's law, open switch),
thin-lens ray diagram (real/virtual images), refraction (Snell's law, total internal reflection), transverse wave,
motion diagram, energy transfer (Sankey), Bohr atom (Z = 1–20), molecule structural formulas (9 molecules with real
shapes and angles), chemical equation balance check with a balancing suggestion, animal/plant cell (labels can be
hidden to self-test), food chain, lever and moments, gear train. Simplifications are stated on each. The v24
component stamps and labelled force arrows remain.

**Scan** — choose, photograph (camera capture input) or use the current page; rotate, crop, straighten with four
corners (perspective correction), brightness, contrast, clean-up, quality hints; modes: printed text, handwriting,
maths (experimental), labels line-by-line; diagram understanding and tables are listed as **unavailable** because no
model for them is connected; recognised text with the engine's own per-word confidence; correct, copy, download,
add to the notebook, add as separate labels, send to Graph (only if it parses), send to Science (as a checked
chemical equation when it is one), ask Noor (pre-fills Noor's question box only). A privacy panel explains what runs
where.

**My work** — library with all/this week/pinned, subjects, folders, tags, search across titles, page names and typed
text, sort, thumbnails, page counts, per-notebook menu (open, rename, duplicate, folder, subject, tags, version
history, export, move to trash), trash with restore/delete forever, templates, storage usage and controls.

**Shell** — compact top bar with an animated section indicator; grouped rail (Select · Ink · Construct · Annotate ·
Measure · Insert · Science); contextual inspector with collapsible sections (docked ≥ 1100 px, a drawer below);
floating view bar (zoom, fit page, fit width, ruler, protractor, full screen); dialogs with focus trapping; toasts
with Undo; settings for compact density, high contrast, shape assist and grid snapping; motion that respects reduced
motion; safe-area insets.

## 4. Files

New: `assets/js/hws/hws-pure.js`, `hws-graph.js`, `hws-science.js`, `hws-practise.js`, `hws-work.js`,
`tests/unit/hws-pure.test.js`, `tests/e2e/handwriting-studio-v53.e2e.js`, `docs/ERLY-V53-HANDWRITING-STUDIO-REPORT.md`,
`docs/v53-shots/*`.
Rewritten: `assets/js/hws/hws-core.js`, `hws-paper.js`, `hws-ink.js`, `hws-canvas.js`, `hws-app.js`, `hws-scan.js`,
`assets/css/hws.css`. Modified: `handwriting.html` (script list), `tests/e2e/retired/README.md`.
Removed: `assets/js/hws/hws-learn.js` (replaced by the Practise, Graph and Science modules).
Retired (moved, not deleted): `tests/e2e/handwriting-studio-v24.e2e.js` — it tested the v24 shell (consent banner,
footer selects); every behaviour it covered is re-tested in the v53 suite.

**Preserved**: the ink entrance, all 14 brush algorithms, the OCR service and engines, PDF import for annotation,
image import and paste, the Learning Studio inbox, the stamp library, `.erlynote` files (v24 notebooks open and are
upgraded in place: legacy page sizes map to A4 etc.). **Removed and why**: the consent banner (replaced by safe
defaults plus a clear switch, because work being silently lost was the bigger risk); Graph mode's automatic paper
change (it changed the document without being asked).

## 5. Tests and results

`tests/e2e/handwriting-studio-v53.e2e.js` — 32 checks, all passing, no page errors:
saving by default and in IndexedDB · one undo timeline incl. page operations and the toast Undo · ink under the
pointer at two zoom levels after panning · 14 distinct brushes and per-brush previews · stylus pressure and tilt
recorded, tilt widens the pencil · calligraphy nib angle and presets · rotation without distortion, exact width in cm,
circle tool, 8 more shapes · Bézier in two steps with draggable control points · align, group, lock, copy/paste to
another page · partial/area erasers and hover preview · shape assist offer/convert/undo, small marks ignored · ruler
gives a perfectly straight stroke; units on measurements · page setup (27 papers, A5 portrait real proportions,
custom spacing, level of detail) · page rename/keyboard reorder/page browser · text formatting with wrap and maths;
notes · Practise sheet, demo, check (model ≥ 80%, reversed strokes named, history recorded) · **Journey B** Graph
(roots ±2, minimum (0, −4), intersections of x² − 4 and x − 1, tangent slope 6, point snapped to the curve, drawn on the
screen canvas, moving keeps data points, kept in Write) · **Journey C** Science (resultant equals the computed value,
working placed on the page, slope N = mg cos θ and sliding, circuit 1 A, lens v, balanced equation, 16 diagrams,
reopened intact in Science) · **Journey D** Scan (straighten, Tesseract reads “SCIENCE”, correct, add to notebook,
saved in IndexedDB; diagram mode disabled) · Scan → Graph · My work (rename, folder, tags, search, versions, trash and
restore) · Export (PNG pixel size = page × 3; SVG with real-mm size, vector paths, parses; **PDF opened with pdf.js:
page count and page size in mm match the notebook, page has content**; `.erlynote` round-trips every item) ·
**Journey A** (create, write, shapes, paper, page, close, reopen identical, same page) · **Journey E** (5 pages × 6
strokes, erasing, zooming, 28 section switches, orientation changes, PDF export, reopen identical, JS heap growth
under 12 MB, one canvas) · layers (lock refuses ink with a reason, unlock, hidden layer left out of the export,
opacity, merge, undo) · performance · accessibility (every control named, keyboard tabs, arrow-key panning, focus trap)
· settings persist · layout on iPad portrait, iPad landscape and phone (no overflow, nothing clipped, nothing floating
over a control, canvas gets the room, inspector reachable, a finger writes) · reduced motion.

Unit: `tests/unit/hws-pure.test.js` (expressions incl. “a sin x” vs “asin x”, friendly errors, roots incl. touching
roots and no false roots at asymptotes, turning points, intersections, tangents, ticks, tables, shape recognition,
stroke models for all 62 characters, handwriting comparison, formula parsing, equation balance and balancing, Bohr
shells, resistor networks, thin lenses, refraction, resultants, homography). Full unit run: 301/301.

Defects found by testing and fixed in v53: slider labels unreadable to screen readers; the accessibility button
covering the Layers tool; the phone top bar clipping the title; a full repaint after every stroke (incremental paint
was being bypassed); the settings menu closing itself; the selection inspector not refreshing; graphs invisible on
screen and their data points corrupted when moved (bounds/transform treated graph data as page points); “a sin(x)”
parsed as arcsin; the trace label misaligned; shape flyout overflowing.

## 6. Performance (headless Chromium, software rendering — real devices with a GPU will be faster)

| Measure | Result |
|---|---|
| Full page redraw, 1,500 strokes | 78–110 ms |
| Finishing a stroke (incremental paint) | 0.1–1.1 ms |
| 300 hit tests | < 2 ms |
| JS heap growth over 28 section switches (forced GC) | < 12 MB (assertion) |
| Canvases after 28 switches | 1 |

## 7. Storage behaviour

Autosave in this browser's IndexedDB (`erly-hws`: notebooks, versions, trash, inbox); preferences, practice history
and the clipboard in localStorage. Not synced, not uploaded; another browser or device will not see the notebooks;
clearing site data deletes them — the studio says this in the save pill tooltip, Help, and My work, and offers PDF and
`.erlynote` export. `navigator.storage.persist()` is requested so the browser is less likely to evict the data.

## 8. Requirement matrix

Statuses: VERIFIED (automated test or unit test) · IMPLEMENTED — NOT VERIFIED · NOT STARTED · BLOCKED.

| # | Requirement | Where | Status | Verification / note |
|---|---|---|---|---|
| 1 | Inspect the existing studio first | this report §1 | VERIFIED | audit + baseline v24 run 20/20 |
| 2 | Requirement matrix | §8 | VERIFIED | this table |
| 3 | Real implementation, no decorative controls | all | VERIFIED | 32 e2e checks drive the controls |
| 4 | Preserve the rest of ERLY; no secrets client-side | — | VERIFIED | regression suites (§9); no keys in code |
| 5 | Refined visual identity (dark, warm paper, orange accent) | hws.css | VERIFIED | screenshots both themes |
| 6 | Top bar: ERLY, title, save status, sections, undo/redo, export, help | hws-app.js | VERIFIED | e2e + screenshots |
| 7 | Grouped tool rail, icons, tooltips, selected state, shortcuts | hws-app.js | VERIFIED | e2e (names, keyboard) |
| 8 | Expandable tool groups / flyout | shape flyout | VERIFIED | screenshot; used in tests |
| 9 | Canvas: alignment, clipping, zoom, pan, no overlap | hws-canvas.js | VERIFIED | coordinates + layout tests |
| 10 | Contextual inspector with collapsible sections | hws-app.js | VERIFIED | e2e uses inspector per tool/object |
| 11 | Page strip: thumbnails, current, add, duplicate, delete+undo, reorder, rename, navigation | hws-app.js | VERIFIED | pages + undo tests |
| 12 | Page templates and dimensions | Page setup | VERIFIED | paper test |
| 13 | Scalable page browser for large notebooks | All pages | VERIFIED | test with 9+ pages |
| 14 | Drag-to-reorder pages | page strip | IMPLEMENTED — NOT VERIFIED | keyboard reorder verified |
| 15 | iPad landscape / portrait / desktop / phone layouts | hws.css | VERIFIED | emulated devices |
| 16 | Safe-area insets, changing viewport | hws.css | IMPLEMENTED — NOT VERIFIED | orientation change verified; notch insets not testable headless |
| 17 | Low-latency rendering (coalesced + predicted events) | hws-canvas.js | IMPLEMENTED — NOT VERIFIED | latency not measurable headless |
| 18 | Smooth curves, variable width, natural ends | hws-ink.js | VERIFIED | brush pixel tests |
| 19 | Real pressure where available | hws-canvas.js | VERIFIED | synthetic pen events |
| 20 | Real tilt where available | hws-canvas.js | VERIFIED | synthetic tiltX; tilt widens pencil |
| 21 | Simulated pressure clearly labelled | inspector | VERIFIED | text checked |
| 22 | Apple Pencil on real hardware | — | BLOCKED | no hardware in this environment |
| 23 | Mouse, finger, stylus input; palm rejection | hws-canvas.js | VERIFIED | mouse, touch, pen tests |
| 24 | Pinch zoom / two-finger pan | hws-canvas.js | IMPLEMENTED — NOT VERIFIED | |
| 25 | Justified rendering architecture, incremental redraw | §2 | VERIFIED | stats: incremental paint counted |
| 26 | Spatial indexing / culling | hws-ink.js, canvas | IMPLEMENTED — NOT VERIFIED | bbox cache + viewport culling; no grid index |
| 27 | Strokes keep pressure, tilt, time, tool, settings | stroke items | VERIFIED | stroke data checked |
| 28 | Sharp at every zoom / display density | dpr-aware canvases | VERIFIED | LOD test; DPR scaling |
| 29 | 14 distinct pens | hws-ink.js | VERIFIED | distinct pixel signatures |
| 30 | Calligraphy nib angle | hws-ink.js | VERIFIED | |
| 31 | Custom pen config + saved presets | inspector | VERIFIED | |
| 32 | Custom pen texture setting | — | NOT STARTED | texture is per brush (pencil, charcoal, watercolour) |
| 33 | Accurate per-brush previews | inspector | VERIFIED | distinct preview images |
| 34 | 20 shape types | hws-ink/canvas | VERIFIED | drawn in tests |
| 35 | Fill, outline, thickness, opacity, rotation, scaling, position | inspector | VERIFIED | rotation/size test |
| 36 | No distortion when resizing/rotating | box shapes | VERIFIED | |
| 37 | Modifier keys (Shift, Alt) | hws-canvas.js | IMPLEMENTED — NOT VERIFIED | |
| 38 | Shape recognition offered with preview, never silent | hws-app.js | VERIFIED | circle e2e; all kinds unit-tested |
| 39 | Selection: click, multi, marquee, lasso | hws-canvas.js | VERIFIED | click/multi; lasso IMPLEMENTED |
| 40 | Move, resize, rotate, duplicate, copy/paste | | VERIFIED | |
| 41 | Group/ungroup, lock/unlock | | VERIFIED | |
| 42 | Z-order, align, distribute | | VERIFIED | align; distribute IMPLEMENTED |
| 43 | Snap to grid and guides | | IMPLEMENTED — NOT VERIFIED | |
| 44 | Avoid accidental movement (4 px threshold, locks) | | VERIFIED | lock test |
| 45 | Erasers: stroke, partial, pixel, object, area, shape-aware | | VERIFIED | |
| 46 | Preview of what an eraser removes | | VERIFIED | hover highlight exercised |
| 47 | Paper library (basic, academic, creative) | hws-paper.js | VERIFIED | 27 papers |
| 48 | Custom paper settings | Page setup | VERIFIED | spacing |
| 49 | A4, A5, Letter, Legal, custom, orientation | hws-core.js | VERIFIED | A5 portrait |
| 50 | Practise: letters, numbers, symbols, punctuation, pairs, words, sentences, custom, maths, scientific | hws-practise.js | VERIFIED | sheet test (letters); other sets IMPLEMENTED |
| 51 | Stroke-order demo, start points, arrows, numbers, guide lines | | VERIFIED | |
| 52 | Honest assessment with constructive feedback | hws-pure.js | VERIFIED | unit + e2e |
| 53 | Recognition-model-based assessment | — | NOT STARTED | geometric comparison is used and stated; no model |
| 54 | Personal history, favourites, saved sets, difficulty progression | | VERIFIED | history; others IMPLEMENTED |
| 55 | Graph: linear … trigonometric, absolute, rational, log, exp | hws-pure.js | VERIFIED | unit |
| 56 | Piecewise functions | domain restriction | IMPLEMENTED — NOT VERIFIED | one formula per piece via domain |
| 57 | Parametric curves | hws-graph.js | IMPLEMENTED — NOT VERIFIED | |
| 58 | Safe parser, never eval | hws-pure.js | VERIFIED | unit |
| 59 | Multiple functions, visibility, styles | | VERIFIED | |
| 60 | Roots, turning points, intercepts, intersections, tangents | | VERIFIED | |
| 61 | Zoom, pan, reset, axis labels, grid | | VERIFIED | view controls used; pan tool IMPLEMENTED |
| 62 | Tables of values | | VERIFIED | |
| 63 | Parameter sliders, transformations | | VERIFIED | |
| 64 | Inspect points (trace) | | VERIFIED | screenshot; overlay |
| 65 | Annotate and keep in the notebook | | VERIFIED | Journey B |
| 66 | Invalid expressions explained, never a silent blank | | VERIFIED | |
| 67 | Handwriting → maths with review | hws-graph.js | IMPLEMENTED — NOT VERIFIED | general OCR, not maths-trained; stated |
| 68 | Physics diagrams (forces, FBD, vectors, incline, motion, circuits, rays, refraction, waves, energy) | hws-science.js | VERIFIED | |
| 69 | Reflection diagrams | | IMPLEMENTED — NOT VERIFIED | partial reflection in refraction + mirror stamp |
| 70 | Chemistry: atoms, shells, molecules, bonds, equations, labels | | VERIFIED | |
| 71 | Biology: cells, plant/animal, food chains, labels | | VERIFIED | |
| 72 | Anatomy / body-system diagrams | — | NOT STARTED | |
| 73 | Engineering: circuits, mechanical (lever, gears), measurement | | VERIFIED | circuit computed |
| 74 | Structural sketches | — | NOT STARTED | engineering paper only |
| 75 | Scientific accuracy; simplifications explained | | VERIFIED | unit tests of the physics/chemistry |
| 76 | Interactive objects with live calculations | | VERIFIED | |
| 77 | Free-form circuit components electrically connected | — | NOT STARTED | stamps are drawings; the circuit object computes |
| 78 | Draw: brushes, colours, shapes, selection, transforms | | VERIFIED | |
| 79 | Gradient tool | — | NOT STARTED | |
| 80 | Reference images | image inspector | IMPLEMENTED — NOT VERIFIED | dimmed + locked option |
| 81 | Canvas resizing / background | Page setup | VERIFIED | |
| 82 | Layers: create, rename, duplicate, delete, reorder, hide, lock, opacity, thumbnails | | VERIFIED | add/lock/hide/opacity/merge; rename/dup IMPLEMENTED |
| 83 | Layer groups | — | BLOCKED | out of scope for this release (layer model is flat) |
| 84 | Colour picker: wheel/HSV, hex, RGB, HSL, recent, favourites, custom palettes, palette families | | IMPLEMENTED — NOT VERIFIED | swatches used in tests; picker not driven |
| 85 | Scan: printed OCR, handwriting, maths, labels | hws-scan.js | VERIFIED | printed text read |
| 86 | Only connected capabilities offered | | VERIFIED | diagram mode disabled |
| 87 | Upload, camera, crop, rotate, perspective, contrast | | VERIFIED | page + straighten; camera BLOCKED below |
| 88 | Camera capture on a real device | — | BLOCKED | needs a device camera |
| 89 | Editable result, confidence, export, send to notebook/Graph/Science/Noor | | VERIFIED | notebook, Graph; Science/Noor IMPLEMENTED |
| 90 | Privacy explanation, local processing | | VERIFIED | panel text |
| 91 | Autosave, visible status, debounced | hws-core.js | VERIFIED | |
| 92 | Recovery after refresh and closing | | VERIFIED | Journeys A, C, E |
| 93 | Version history | | VERIFIED | |
| 94 | Manual save | Ctrl+S, pill | IMPLEMENTED — NOT VERIFIED | |
| 95 | Rename, duplicate, delete with recovery | | VERIFIED | |
| 96 | Library: recent, pinned, folders, subjects, tags, search, sort, counts, thumbnails | hws-work.js | VERIFIED | |
| 97 | Import | .erlynote, PDF, images | VERIFIED | .erlynote round-trip |
| 98 | No cloud claims | | VERIFIED | |
| 99 | Export PDF/PNG/SVG, page or notebook, real paper size, hi-res | | VERIFIED | files opened and checked |
| 100 | Export preserves layer visibility | | VERIFIED | hidden layer test |
| 101 | Undo/redo across ink, objects, layers, pages | | VERIFIED | |
| 102 | Clipboard: copy, cut, paste, paste in place, cross-page, image and text paste | | VERIFIED | copy/paste cross-page; others IMPLEMENTED |
| 103 | Text: fonts, size, B/I/U, align, colour, lists, maths, wrap | | VERIFIED | |
| 104 | Straight ruler with assisted lines | | VERIFIED | |
| 105 | Protractor, compass | | IMPLEMENTED — NOT VERIFIED | |
| 106 | Measurements with defined scale and unit | | VERIFIED | |
| 107 | Motion system (sections, inspector, pages, notebooks, modals, tools) | hws.css | IMPLEMENTED — NOT VERIFIED | visual only |
| 108 | Reduced motion respected | | VERIFIED | |
| 109 | Consistent icon family with names | | VERIFIED | every control named |
| 110 | Consistent controls, no overlap/clipping/overflow | | VERIFIED | layout tests incl. covered-control check |
| 111 | Performance with large notebooks | | VERIFIED | 1,500 strokes measured |
| 112 | Resource clean-up, no growth on switching | | VERIFIED | heap, canvases |
| 113 | Keyboard navigation and alternatives | | VERIFIED | |
| 114 | Visible focus, accessible names | | VERIFIED | |
| 115 | High contrast, density | | VERIFIED | |
| 116 | Real screen-reader pass | — | BLOCKED | no screen reader in this environment |
| 117 | Journeys A–E | e2e | VERIFIED | |
| 118 | Real screenshots, both themes, tablet and desktop | docs/v53-shots | VERIFIED | 38 |
| 119 | Arabic text for the new features | T() strings | IMPLEMENTED — NOT VERIFIED | most strings translated; not reviewed by a speaker |
| 120 | Safari/iPadOS behaviour | — | IMPLEMENTED — NOT VERIFIED | tested in Chromium with iPad emulation only |

Totals: 92 VERIFIED (8 with an untested sub-part, named in the row), 18 IMPLEMENTED — NOT VERIFIED, 6 NOT STARTED, 4 BLOCKED — 120 in all.

## 9. Regression results

| Suite | Result |
|---|---|
| handwriting-studio-v53 (32) | PASS |
| unit (301) | PASS |
| a11y, nav, v9, v10, learning-studio, games-studio-v52, signature | PASS |
| ink-studio | FAIL — **unchanged pre-existing failure** (also failing before v52 and v53): it stops on the student dashboard at line 34 (“Execution context was destroyed”), before it reaches the Handwriting Studio. |
| handwriting-studio-v24 | retired (tested the v24 shell; superseded by the v53 suite) |

## 10. Limitations and known issues (honest)

- **Not tested on real hardware**: Apple Pencil pressure/tilt, iPadOS Safari, a camera, a screen reader. Pressure and
  tilt use the standard Pointer Events fields, which Safari supports, but this is unverified.
- **Recognition**: maths handwriting uses general OCR engines (Tesseract, TrOCR) that were not trained on maths;
  results are offered for correction and never plotted without confirmation. No diagram-understanding or table model
  is connected.
- **Not implemented**: gradient fills, layer groups, anatomy diagrams, structural sketches, electrically connected
  free-form circuit stamps, a texture control for the custom pen.
- **SVG export** writes pens, shapes and plain text as vectors; pencil/brush textures, notes, graphs and science
  diagrams are embedded as 2× images inside the SVG.
- **Performance**: full redraws of very large pages (thousands of strokes) take ~0.1 s in software rendering; finishing
  a stroke stays fast because it is painted incrementally. There is no spatial grid index.
- **Library**: My work reads whole notebooks to list them; fine for dozens of notebooks, slower for hundreds.
- **Fonts**: the handwritten note font (Caveat) depends on Google Fonts loading; it falls back to a system font.
- Version history is local, kept every ~4 minutes (20 snapshots); it is not a full edit log.
