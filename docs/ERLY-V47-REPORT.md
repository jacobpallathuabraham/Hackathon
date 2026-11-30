# ERLY Learning Studio — V462 / v47 quality, correction and universe report

Branch `claude/erly-hackathon-website-8txbtd`, from `adc764a` to `1d40663` (7 commits). **Not deployed** — the live site
is unchanged until deployment is explicitly approved.

All browser testing ran in headless Chromium with **SwiftShader software WebGL (no GPU)** in a cloud container. Frame
rates measured here are therefore far below what a real device with a GPU produces; they are reported as measured and
are not benchmarks of real hardware. No WebKit/Safari was available, so iPad/iPhone Safari is **untested**.

Status words used below: **implemented** (code changed), **tested** (exercised by a script or suite), **passed**,
**failed**, **untested**.

---

## 1. Scope and files changed

Only Learning Studio files changed: `assets/js/learn/*` (9 files), `learn.html` (cache-version strings only),
`learn-guide/maths.html` and `learn-guide/physics.html` (rebuilt by `tools/build-learn-guide.js`), and one unit test.
No homepage, admissions, programme, login, navigation, footer, campus, forms or shared site files were changed.
`assets/js/studio.js` (the reader, shared with other pages) was deliberately left alone (see item 14).

## 2. Inventory (verified, unchanged)

11 subjects · 10 lessons · 99 experiences · 174 Visual Lab models · 107 questions · 6 readings · 3 videos · 51 chapters.
Nothing was added, removed, merged or renamed.

## 3. Questions (107)

**Tested, passed after one fix.** Every answer and explanation was recalculated.
- Fixed `pm-d3` (displacement): the explanation gave no bearing; it now states the direction (tan θ = 4 ÷ 3, θ ≈ 53°
  north of east, bearing ≈ 037°) and the size (√(3² + 4²) = 5 km), ending on the stored answer.
- Content validator (`tools/validate-content.js`): **0 errors · 0 to review · 2 reviewed by hand** (both previously
  documented and correct).

## 4. Lessons (10)

**Tested, passed.** Every section of every lesson was walked with its own Continue button; no page errors, no visible
NaN / undefined / [object Object], no broken images. Every worked example was recalculated by hand (heart output,
photosynthesis balance, pH, quadratics incl. discriminant and vertex form, derivatives, Newton's 2nd law, circuits in
series/parallel, linear functions, motion graphs) — all correct.

## 5. Experiences (99)

**Tested: all 99 opened**; every visible slider driven to min / max / middle, every select through its options, up to
24 in-content buttons each (1,377 button presses, 170 sliders/selects), then Reset.
- Page errors: **0**. Visible NaN / Infinity / undefined: only `unit-circle`, where "tan θ undefined" at cos θ = 0 is
  correct mathematics.
- "Dead" controls flagged by the first pass (fractions, counting-studio, voting, function-forge) were **test
  artefacts** (the middle step landed back on the default); a min-versus-max check confirms every one responds.
- **Defect fixed — Reset:** in newton-lab, black-hole, motion-graphs, orbit-whatif, rotation-lab and all circular-motion
  labs, Reset only restarted the run and left the sliders where the student had moved them. Reset now returns every
  control to the value the experience opened with (circular-motion labs: every slider and mode; during a prediction
  challenge only the challenge's locked values stay). Re-tested: **passed** for all of these; `cm-challenge` draws
  fresh numbers each round by design.
- In-model buttons that only restart a run are now labelled **Restart** (circular-motion labs, rotation lab) or
  **Clear counts** (probability), so "Reset" means one thing.

## 6. Visual Lab models (174)

**Tested: all 174 opened**; 645 controls exercised. Page errors **0**, visible NaN/undefined **0**, dead controls **0**.
Dedicated Reset check (all sliders to maximum → "Reset the model"): **171 restore exactly**; the other 3 are correct
behaviour — `parametric` and `secant` animate their own time / h value, and the extra slider on `newton` is the student's
answer in "Check your understanding", which a model reset should not erase.

## 7. Sections

**Tested, passed (render, no errors, no NaN):** Home, Explore, Discover, Learn/Lessons, Reading, Video, Visual Lab,
Practise, Flashcards (decks), Mistakes, Workspace/Notebook, My Library, Paths, Progress, Journey, Discovery Archive,
Profile / Privacy & Data ("You decide"), Noor, Map/Constellation, Revise, Curiosity, Space. All 10 lesson reading
sheets, all 3 videos and all 6 library readings open with content.
**Untested in this pass:** Noor's live answers (needs the model gateway, not reachable here — see item 15).

## 8. Astronaut — body and materials (implemented in `e909dac`, inspected in close-ups)

One warm off-white fabric for suit, limbs and folds (a blue fill light and a white sheen had tinted the limbs
lavender); a reflective gold visor (canvas horizon/window reflection as emissive map, metallic physical material) that
reads as a curved visor from the front and three-quarter views; fuller gloves (larger cuff, palm, longer fingers and
thumb); fuller boots (shaft, rounded foot, toe and sole); a satin life-support pack with side frame rails, raised access
panel, seams and smaller vents. Close-ups: `docs/v47-shots/sheet-astronaut.jpg` (front, side, back, helmet, pack).

## 9. Astronaut — motion

- **Implemented, unit-tested, passed:** in flight the legs no longer make an alternating (walking / treadmill) stroke.
  Both legs share one slow aperiodic drift with a tiny individual component. New unit test: legs move together far more
  often than against each other and never drift more than ~3° apart; it **fails on the old code and passes on the new**.
- Existing animation tests (states, limits, determinism, reversal without drift, thruster logic): **passed** (291/291
  unit tests).

## 10. Boosters

No change this pass. Existing tests that drifting at rest fires nothing and that acceleration / braking / turning fire
the matching jets: **passed** (unit tests, cosmos-v44 suite).

## 11. Astronaut never covers the words (new defect found and fixed)

On a 390 px phone the astronaut covered most of Geography & Earth's description. **Implemented:** the page measures the
current scene's text panel once per scene change / resize (never per frame) and the astronaut's placement treats it as
a keep-out area; where a narrow view leaves no room, it drifts a little further from the lens — never into a world's
keep-out sphere. Measured share of the astronaut's screen box over the text after the fix:
- desktop 1366×900, all 15 scenes: **0 %** in every scene;
- tablet 820×1180 (scenes 0, 1, 7, 14): **0 %**;
- phone 390×844 (scenes 0, 1, 7, 14): **0 / 0 / 8 / 0 %** — scene 7 still grazes the small "07 · WATER" kicker line;
  title, description and Enter link are clear (`docs/v47-shots/sheet-text.jpg`).

## 12. Worlds, asteroids, meteors, camera

- **Tested:** screenshots of all 15 scenes (opening, 2 intro scenes, 11 worlds, overview) plus a fast pass and reverse
  pass: `docs/v47-shots/sheet-worlds.jpg`; tablet and phone: `docs/v47-shots/sheet-devices.jpg`. Page errors: none.
- Fast pass (new target every 250 ms) and reverse pass (every 400 ms): astronaut in frame in **59 of 59** samples on the
  final run (earlier runs: 1–2 of 59 samples marginally past the edge for one sample during the fastest changes at ~1–2
  fps software rendering).
- Planets, asteroids and meteors were **not changed** this pass; their existing tests (cosmos-v44, v30 v32/v33
  sections) **passed**.

## 13. Performance (SwiftShader, no GPU — not a real-device benchmark)

Engine CPU time per frame (median / p95), current vs the starting commit, same machine:

| viewport | current | starting commit |
|---|---|---|
| desktop 1360×900 | 3.0 / 8.9 ms | 3.0 / 8.3 ms |
| tablet 820×1180 | 2.3 / 4.8 ms | 2.3 / 5.6 ms |
| phone 390×844, 4× CPU throttle | 8.2 / 16.5 ms | 9.2 / 15.3 ms |

No measurable CPU regression from the text keep-out (its deeper search runs in full every 10th frame). The
1–2.5 fps total frame rate is the software renderer, not the scene logic.

## 14. Known issues not fixed (outside scope or not reproducible as a site defect)

- **Reader re-open timing:** opening a library reading within ~0.4 s of closing another sometimes does not open. The
  reader is `assets/js/studio.js`, shared with pages outside the Learning Studio, so it was not modified.
- **View Transition page error** in `a11y-centre` (pages outside the Learning Studio): fails identically on the starting
  commit.

## 15. Regression suites (47 e2e + unit)

Unit: **291 / 291 passed.** e2e, full run on the current code: **29 passed, 14 failed**, then every failure re-run:
- **Fixed by this work:** `learn-inspect` (guide rebuilt), `learning-studio-v26` (validator: pm-d3 wording) — both
  **pass** on re-run; `learning-studio-v28` water-cycle particle sample **passed** on re-run (timing).
- **Fail identically on the starting commit `adc764a`** (not caused by this work): `a11y-centre`, `chat`,
  `companion-quality`, `ink-studio`, `noor-platform`, `noor-v12`, `studio-noor`, `visual-chat`, `visuals`. Several need
  the live model gateway or Wikipedia/Wikidata, which this container cannot reach (CORS / no gateway).
- **`learning-studio-v30`:** 19/21. "Reduced motion … entering a world" times out on both the current code and the
  starting commit (40 s click wait at ~1 fps). A second timing check failed on different runs ("Without WebGL" in two
  runs, "v33: every world opens" in one); each passes in other runs and standalone; engine CPU is unchanged (item 13).
  Reported as **flaky under software rendering**, not as passed.
- **`audio-lessons`:** stopped by the 25-minute per-suite limit during its 50-topic sweep — **untested** in this pass.

## 16. What was not done

- Planets, sky, asteroids, meteors and the camera were inspected and tested but **not redesigned** in this pass.
- Real devices, real GPUs and Safari/WebKit: **untested**.
- Noor's model answers: **untested** (no gateway here).

## 17. Deployment

**Not deployed.** Everything is committed and pushed to `claude/erly-hackathon-website-8txbtd`; `gh-pages` is untouched.
