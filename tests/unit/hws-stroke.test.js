// ERLY Handwriting Studio v54 "Silk Ink" — stroke geometry (assets/js/hws/hws-stroke.js)
const test = require('node:test'), assert = require('node:assert');
const S = require('../../assets/js/hws/hws-stroke.js');
const hyp = Math.hypot;
// a jittery, quantised line like real input: 240 Hz, positions on a 0.5 px grid
const jittery = (n = 80, dx = 2.5, amp = 0.4) => Array.from({ length: n }, (_, i) => [Math.round((10 + i * dx + Math.sin(i * 7.1) * amp) * 2) / 2, Math.round((50 + Math.cos(i * 5.3) * amp) * 2) / 2, 0.5, i * 4, 0]);

test('clean: drops repeated positions (keeping the firmer pressure) and makes time monotonic', () => {
  const c = S.clean([[0, 0, 0.3, 0], [0, 0, 0.7, 4], [5, 0, 0.5, 3], [10, 0, null, null]]);
  assert.equal(c.length, 3); assert.equal(c[0][2], 0.7, 'repeat keeps firmer pressure'); assert.ok(c[1][3] >= c[0][3] && c[2][3] >= c[1][3], 'time never runs backwards'); assert.equal(c[2][2], 0.5, 'missing pressure defaults to 0.5');
});
test('smoothArc: endpoints stay put, a straight line stays straight, jitter is reduced', () => {
  const raw = jittery(120, 1), out = S.smoothArc(S.clean(raw), 2); // 1 px spacing ≈ a moderate 240 Hz stroke
  assert.deepEqual(out[0].slice(0, 2), raw[0].slice(0, 2)); assert.deepEqual(out[out.length - 1].slice(0, 2), raw[raw.length - 1].slice(0, 2));
  const dev = P => { let s = 0; for (let i = 1; i < P.length - 1; i++) s += Math.abs(P[i][1] - 50); return s / (P.length - 2); };
  assert.ok(dev(out) < dev(raw) * 0.6, `jitter ${dev(raw).toFixed(3)} → ${dev(out).toFixed(3)}`);
  const line = Array.from({ length: 30 }, (_, i) => [i * 3, i * 1.5, 0.5, i * 4, 0]); S.smoothArc(line, 3).forEach(q => assert.ok(Math.abs(q[1] - q[0] / 2) < 1e-9, 'a straight line is unchanged'));
  assert.equal(S.smoothArc(line, 0), line, 'σ = 0 is a no-op');
});
test('speeds: windowed px/ms scaled by zoom, robust to identical timestamps', () => {
  const P = Array.from({ length: 20 }, (_, i) => [i * 2, 0, 0.5, i * 4, 0]); const v = S.speeds(P, 1), v2 = S.speeds(P, 2);
  for (let i = 4; i < 20; i++) { assert.ok(Math.abs(v[i] - 0.5) < 1e-9, `v[${i}]=${v[i]}`); assert.ok(Math.abs(v2[i] - 1) < 1e-9); }
  const same = [[0, 0, 0.5, 0], [1, 0, 0.5, 0], [2, 0, 0.5, 0]]; S.speeds(same, 1).forEach(x => assert.ok(Number.isFinite(x)));
});
test('centripetal Catmull–Rom: passes through control points, no overshoot or cusp on uneven spacing', () => {
  const a = [0, 0], b = [1, 0], c = [100, 0], d = [101, 0];
  assert.deepEqual(S.cr(a, b, c, d, 0).map(x => +x.toFixed(9)), [1, 0]); assert.deepEqual(S.cr(a, b, c, d, 1).map(x => +x.toFixed(9)), [100, 0]);
  for (let u = 0; u <= 1; u += 0.05) { const q = S.cr([0, 0], [10, 0], [10.5, 10], [10.5, 60], u); assert.ok(q[0] <= 10.5 + 0.6 && q[0] >= 9.5, `x ${q[0]} at ${u}`); }
});
test('prepare: evenly resampled, endpoints exact, arrays aligned, deterministic', () => {
  const raw = jittery(60, 4), G = S.prepare(raw, { step: 1, zoom: 1, sigma: 1.5, pL: 4, vL: 8 });
  assert.equal(G.x.length, G.n); ['y', 'p', 'v', 't', 'tilt', 's'].forEach(k => assert.equal(G[k].length, G.n, k));
  assert.equal(G.x[0], raw[0][0]); assert.equal(G.x[G.n - 1], raw[raw.length - 1][0]);
  let max = 0; for (let i = 1; i < G.n; i++) max = Math.max(max, G.s[i] - G.s[i - 1]); assert.ok(max <= 1.2, `max spacing ${max}`);
  assert.ok(Math.abs(G.len - G.s[G.n - 1]) < 1e-9); assert.deepEqual(S.prepare(raw, { step: 1, sigma: 1.5 }), S.prepare(raw, { step: 1, sigma: 1.5 }));
  const one = S.prepare([[5, 5, 0.8, 0]], {}); assert.equal(one.n, 1); assert.equal(one.len, 0);
  G.p.forEach(p => assert.ok(p >= 0 && p <= 1));
});
test('prepare: a fixed point set always gives the same geometry (live stroke == saved stroke)', () => {
  const raw = jittery(40), live = S.prepare(raw.map(q => q.slice()), { step: 0.8, sigma: 1.2 }), saved = S.prepare(JSON.parse(JSON.stringify(raw)), { step: 0.8, sigma: 1.2 });
  assert.deepEqual(live, saved);
});
test('slopeLimit: width never changes faster than k per unit length, and is forward-only', () => {
  const R = [1, 5, 5, 0.2, 0.2, 4], s = [0, 1, 2, 3, 4, 5], out = S.slopeLimit(R.slice(), s, 0.5);
  for (let i = 1; i < out.length; i++) assert.ok(Math.abs(out[i] - out[i - 1]) <= 0.5 + 1e-12); assert.equal(out[0], 1);
});
test('taper: full width in the middle, tmin at the ends, short strokes and taps stay round dots', () => {
  assert.equal(S.taper(50, 100, 5, 8, 0.16), 1); assert.ok(Math.abs(S.taper(0, 100, 5, 8, 0.16) - 0.16) < 1e-9); assert.ok(Math.abs(S.taper(100, 100, 5, 8, 0.16) - 0.16) < 1e-9);
  assert.equal(S.taper(0, 0, 5, 8, 0.16), 1, 'a tap is a full dot'); assert.ok(S.taper(0, 0.45, 5, 8, 0.16) > 0.9, 'a tiny flick is nearly a full dot');
  let prev = 0; for (let s = 0; s <= 5; s += 0.5) { const f = S.taper(s, 100, 5, 8, 0.16); assert.ok(f >= prev - 1e-12, 'monotonic entry'); prev = f; }
});
test('hull2: the bridge between two circles is positively oriented and tangent; null when one contains the other', () => {
  const q = S.hull2(0, 0, 2, 10, 0, 3); assert.ok(q && q.length === 4); assert.ok(S.area(q) > 0, 'positive orientation (nonzero fill unions cleanly)');
  // each hull vertex lies on its circle
  [[q[0], 0, 0, 2], [q[1], 10, 0, 3], [q[2], 10, 0, 3], [q[3], 0, 0, 2]].forEach(([p, cx, cy, r]) => assert.ok(Math.abs(hyp(p[0] - cx, p[1] - cy) - r) < 1e-9));
  const rev = S.hull2(10, 0, 3, 0, 0, 2); assert.ok(S.area(rev) > 0, 'orientation does not depend on direction');
  assert.equal(S.hull2(0, 0, 5, 1, 0, 1), null);
});
test('convexHull: monotone chain, positive orientation, interior points removed', () => {
  const h = S.convexHull([[0, 0], [4, 0], [4, 4], [0, 4], [2, 2], [1, 3], [2, 0]]); assert.equal(h.length, 4); assert.ok(S.area(h) > 0); assert.ok(Math.abs(S.area(h) - 16) < 1e-9);
});
test('nibPoly: a flat nib has the stated width and height at any angle', () => {
  for (const a of [0, 0.4, 1.2, 2]) { const p = S.nibPoly(0, 0, 6, 1, a, false); const d = (i, j) => hyp(p[i][0] - p[j][0], p[i][1] - p[j][1]); const sides = [d(0, 1), d(1, 2)].sort((x, y) => x - y); assert.ok(Math.abs(sides[0] - 2) < 1e-6 || Math.abs(sides[0] - 1) < 1e-6, `sides ${sides}`); }
});
test('noise: hash is deterministic and in [0,1]; tileNoise tiles exactly', () => {
  for (let i = 0; i < 200; i++) { const h = S.hash(i, i * 3, 7); assert.ok(h >= 0 && h <= 1); assert.equal(h, S.hash(i, i * 3, 7)); }
  for (const [x, y] of [[0.3, 1.7], [5.5, 2.2], [7.9, 0.1]]) assert.ok(Math.abs(S.tileNoise(x, y, 8, 3) - S.tileNoise(x + 8, y + 16, 8, 3)) < 1e-12);
});
