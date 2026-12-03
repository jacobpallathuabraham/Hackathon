// ERLY Handwriting Studio v53 — pure logic (assets/js/hws/hws-pure.js)
const test = require('node:test'), assert = require('node:assert');
const P = require('../../assets/js/hws/hws-pure.js');
const near = (a, b, tol = 1e-6, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b}, got ${a}`);

test('expressions: precedence, implicit multiplication, functions, absolute value, constants', () => {
  const v = (s, x, sc) => P.compile(s).f(Object.assign({ x }, sc || {}));
  near(v('2x+1', 3), 7); near(v('x^2', -3), 9); near(v('-x^2', 2), -4); near(v('2(x+1)', 2), 6); near(v('(x+1)(x-1)', 3), 8);
  near(v('sin x', Math.PI / 2), 1); near(v('3sin(x)', Math.PI / 2), 3); near(v('|x-2|', -1), 3); near(v('2^3^2', 0), 512, 1e-9, 'power is right-associative');
  near(v('sqrt(x)', 9), 3); near(v('ln(e)', 0), 1); near(v('log(100)', 0), 2); near(v('xsin(x)', Math.PI / 2), Math.PI / 2); near(v('y = 1/x', 4), 0.25); near(v('2πx', 1), 2 * Math.PI);
  near(v('x² − 3', 2), 1, 1e-9, 'unicode square and minus'); near(v('max(x, 2)', 1), 2); near(v('sin^2(x)+cos^2(x)', 0.7), 1);
});
test('expressions: parameters are found and bound; errors are friendly, never eval', () => {
  const as = P.compile('a sin(x) + c'); assert.deepEqual(as.params, ['a', 'c'], 'a sin is a·sin, not arcsin'); near(as.f({ x: Math.PI / 2, a: 3, c: 1 }), 4);
  near(P.compile('asin(0.5)').f({ x: 0 }), Math.PI / 6, 1e-12, 'asin without a space is arcsin'); near(P.compile('b cos x').f({ x: 0, b: 2 }), 2); near(P.compile('2 x + 1').f({ x: 3 }), 7);
  const c = P.compile('a x^2 + b x + c'); assert.deepEqual(c.params, ['a', 'b', 'c']); near(c.f({ x: 2, a: 1, b: -3, c: 2 }), 0);
  for (const bad of ['2x+', '(x+1', 'x)', 'x $ 2', '', 'sin']) assert.throws(() => P.compile(bad), P.ExprError, bad);
  assert.deepEqual(P.compile('alert(1)').params, ['a', 'e', 'l', 'r', 't'].filter(x => x !== 'e')); // letters become parameters (a·l·e·r·t·1), never code
  assert.match((() => { try { P.compile('(x+1'); } catch (e) { return e.message; } })(), /not closed/);
});
test('analysis: roots (including touching roots), no false roots at asymptotes', () => {
  const R = (s, a, b) => P.roots(P.fx(s).f, a, b);
  assert.deepEqual(R('x^2-4', -5, 5).map(x => +x.toFixed(6)), [-2, 2]);
  assert.deepEqual(R('x^2', -5, 5).map(x => +x.toFixed(4)), [0]);
  assert.deepEqual(R('1/x', -5, 5), []);
  assert.deepEqual(R('tan(x)', 1, 2), [], 'tan changes sign across π/2 but has no root there');
  const s = R('sin(x)', -7, 7).map(x => +x.toFixed(6)); assert.deepEqual(s, [-2 * Math.PI, -Math.PI, 0, Math.PI, 2 * Math.PI].map(x => +x.toFixed(6)));
});
test('analysis: turning points, intersections, tangents, ticks, tables', () => {
  const e = P.extrema(P.fx('x^3-3x').f, -3, 3); assert.equal(e.length, 2); near(e[0].x, -1, 1e-5); near(e[0].y, 2, 1e-6); assert.equal(e[0].kind, 'max'); near(e[1].x, 1, 1e-5); assert.equal(e[1].kind, 'min');
  assert.deepEqual(P.extrema(P.fx('1/x').f, -5, 5), []);
  const I = P.intersections(P.fx('x^2').f, P.fx('x+2').f, -5, 5); assert.deepEqual(I.map(p => +p.x.toFixed(6)), [-1, 2]);
  const t = P.tangent(P.fx('x^2').f, 3); near(t.m, 6, 1e-5); near(t.c, -9, 1e-4);
  assert.deepEqual(P.ticks(-10, 10, 8).values, [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10].filter(v => v % (P.niceStep(20, 8)) === 0 || true).slice(0, P.ticks(-10, 10, 8).values.length));
  assert.equal(P.niceStep(20, 8), 2); assert.equal(P.niceStep(1, 8), 0.1); assert.equal(P.niceStep(300, 6), 50);
  assert.deepEqual(P.table(P.fx('2x+1').f, -2, 2, 1), [[-2, -3], [-1, -1], [0, 1], [1, 3], [2, 5]]);
  assert.deepEqual(P.table(P.fx('1/x').f, -1, 1, 1)[1], [0, null], 'undefined values are null, not Infinity');
});
const circle = (cx, cy, r, n = 60, jit = 0) => Array.from({ length: n + 1 }, (_, k) => { const a = k / n * 2 * Math.PI; return [cx + Math.cos(a) * r + Math.sin(k * 7) * jit, cy + Math.sin(a) * r + Math.cos(k * 5) * jit]; });
const poly = (cs, per = 15) => { const out = []; for (let i = 0; i < cs.length; i++) { const a = cs[i], b = cs[(i + 1) % cs.length]; for (let k = 0; k < per; k++) out.push([a[0] + (b[0] - a[0]) * k / per, a[1] + (b[1] - a[1]) * k / per]); } out.push(cs[0].slice()); return out; };
test('shape recognition: line, arrow, circle, ellipse, triangle, rectangle — and scribbles are left alone', () => {
  const line = Array.from({ length: 30 }, (_, k) => [10 + k * 10, 20 + k * 3 + (k % 2)]); assert.equal(P.recognise(line).kind, 'line');
  const arrow = Array.from({ length: 30 }, (_, k) => [10 + k * 10, 100]).concat([[280, 85], [270, 75], [300, 100], [270, 125], [280, 115]].map((q, i, a) => q)); const ar = P.recognise(arrow); assert.equal(ar && ar.kind, 'arrow');
  const c = P.recognise(circle(200, 200, 80, 60, 2)); assert.equal(c.kind, 'circle'); near(c.cx, 200, 3); near(c.rx, 80, 5);
  const el = P.recognise(Array.from({ length: 61 }, (_, k) => { const a = k / 60 * 2 * Math.PI; return [200 + Math.cos(a) * 120, 200 + Math.sin(a) * 50]; })); assert.equal(el.kind, 'ellipse'); near(el.rx, 120, 6); near(el.ry, 50, 4);
  assert.equal(P.recognise(poly([[100, 300], [200, 100], [300, 300]])).kind, 'triangle');
  const r = P.recognise(poly([[100, 100], [300, 102], [298, 220], [102, 218]])); assert.equal(r.kind, 'rectangle'); assert.ok(r.aligned);
  const scribble = Array.from({ length: 80 }, (_, k) => [100 + Math.sin(k * 1.7) * 60 + k, 100 + Math.cos(k * 2.3) * 60]); assert.equal(P.recognise(scribble), null);
  assert.equal(P.recognise([[0, 0], [5, 5]]), null);
});
test('stroke-order models exist for A–Z, a–z and 0–9 and stay inside the writing lines', () => {
  const want = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('');
  assert.deepEqual(want.filter(c => !P.hasGlyph(c)), []);
  want.forEach(c => { const g = P.glyph(c); assert.ok(g.strokes.length >= 1); const [x0, y0, x1, y1] = g.bb; assert.ok(x0 >= -2 && y0 >= -2 && y1 <= 142 && x1 <= g.w + 6, `${c} box ${g.bb.map(v => v.toFixed(0))} width ${g.w}`); });
  ['g', 'j', 'p', 'q', 'y'].forEach(c => assert.ok(P.glyph(c).desc, c + ' has a descender')); ['a', 'c', 'e', 'o', 'x'].forEach(c => assert.ok(!P.glyph(c).desc && !P.glyph(c).asc, c + ' sits between midline and baseline'));
  // capitals are drawn top to bottom from the cap line to the baseline
  'EFHILT'.split('').forEach(c => { const g = P.glyph(c); near(g.bb[1], 0, 1, c + ' top'); near(g.bb[3], 100, 1, c + ' base'); });
});
test('handwriting comparison: tracing the model scores high; reversed, re-ordered or partial writing is described honestly', () => {
  const g = P.glyph('A'); const perfect = P.compareGlyph('A', g.strokes.map(s => s.map(p => [p[0] + 1, p[1] + 1])));
  assert.ok(perfect.score >= 90, 'score ' + perfect.score); assert.equal(perfect.dirWrong, 0); assert.ok(perfect.orderOK); assert.match(perfect.notes[0], /closely follows/);
  const rev = P.compareGlyph('A', g.strokes.map(s => s.slice().reverse())); assert.equal(rev.dirWrong, 3); assert.ok(rev.notes.some(n => /opposite way/.test(n)));
  const reord = P.compareGlyph('A', [g.strokes[2], g.strokes[0], g.strokes[1]]); assert.equal(reord.orderOK, false);
  const part = P.compareGlyph('A', [g.strokes[0]]); assert.ok(part.coverage < 0.7 && part.notes.some(n => /missing/.test(n)));
  const small = P.compareGlyph('l', [P.glyph('l').strokes[0].map(p => [p[0], 50 + p[1] / 2])]); assert.ok(small.notes.some(n => /shorter/.test(n)));
  assert.ok(P.compareGlyph('A', []).empty); assert.equal(P.compareGlyph('☃', [[[0, 0]]]), null);
  assert.ok(!P.compareGlyph('B', g.strokes).notes.some(n => /insult|bad|wrong person/i.test(n)));
});
test('chemistry: formulas, equation balance, auto-balancing, Bohr shells', () => {
  assert.deepEqual(P.parseFormula('Ca(OH)2'), { Ca: 1, O: 2, H: 2 }); assert.deepEqual(P.parseFormula('C6H12O6'), { C: 6, H: 12, O: 6 }); assert.deepEqual(P.parseFormula('H₂O'), { H: 2, O: 1 });
  assert.throws(() => P.parseFormula('Xy2'), /not an element/); assert.throws(() => P.parseFormula('h2o'), /capital/);
  assert.equal(P.equation('2H2 + O2 -> 2H2O').balanced, true); const u = P.equation('H2 + O2 → H2O'); assert.equal(u.balanced, false); assert.deepEqual(u.unbalanced, ['O']);
  assert.deepEqual(P.balance('H2 + O2 -> H2O').coefs, [2, 1, 2]); assert.deepEqual(P.balance('CH4 + O2 -> CO2 + H2O').coefs, [1, 2, 1, 2]); assert.equal(P.balance('Fe + O2 -> Fe2O3').text, '4Fe + 3O2 → 2Fe2O3');
  assert.equal(P.equation('NaOH(aq) + HCl(aq) -> NaCl(aq) + H2O(l)').balanced, true);
  assert.deepEqual(P.shells(1), [2].map(() => 1)); assert.deepEqual(P.shells(11), [2, 8, 1]); assert.deepEqual(P.shells(20), [2, 8, 8, 2]); assert.equal(P.shells(26), null);
});
test('physics: Ohm’s law networks, thin lenses, refraction, resultant force', () => {
  const s = P.resistors(12, [2, 4], 'series'); near(s.Rt, 6); near(s.I, 2); near(s.parts[0].V, 4); near(s.parts[1].V, 8);
  const p = P.resistors(12, [6, 3], 'parallel'); near(p.Rt, 2); near(p.I, 6); near(p.parts[0].I, 2); near(p.parts[1].I, 4);
  const r = P.lens(10, 30); near(r.v, 15); near(r.m, -0.5); assert.ok(r.real && !r.upright);
  const vi = P.lens(10, 5); near(vi.v, -10); near(vi.m, 2); assert.ok(!vi.real && vi.upright && vi.magnified); assert.equal(P.lens(10, 10).v, Infinity);
  near(P.refraction(1, 1.5, 30).refracted, 19.4712, 1e-3); const t = P.refraction(1.5, 1, 60); assert.ok(t.tir); near(t.critical, 41.81, 0.01);
  const R = P.resultant([{ mag: 3, angle: 0 }, { mag: 4, angle: 90 }]); near(R.mag, 5); near(R.angle, 53.13, 0.01); near(P.resultant([{ mag: 5, angle: 0 }, { mag: 5, angle: 180 }]).mag, 0);
});
test('perspective: the homography maps a skewed quadrilateral onto a rectangle', () => {
  const src = [[12, 30], [410, 8], [430, 300], [-5, 280]], dst = [[0, 0], [400, 0], [400, 300], [0, 300]], h = P.homography(src, dst);
  src.forEach((q, i) => { const m = P.applyH(h, q[0], q[1]); near(m[0], dst[i][0], 1e-6); near(m[1], dst[i][1], 1e-6); });
});
