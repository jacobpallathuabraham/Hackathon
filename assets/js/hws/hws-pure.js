/* ERLY Handwriting Studio (v53) — pure logic, no DOM. Loaded in the page as window.HWSP and in Node (unit tests) as a
   CommonJS module. Everything here is deterministic and checked by tests/unit/hws-pure.test.js.

     • maths: a safe expression compiler (never eval), with parameters (y = a·x² + c), and numerical analysis —
       roots, turning points, intersections, intercepts, tangents — plus “nice” axis ticks;
     • geometry: Ramer–Douglas–Peucker simplification and rough-shape recognition (line, arrow, circle/ellipse,
       triangle, rectangle, polygon) with a score, so the Studio can OFFER a clean shape, never silently replace ink;
     • handwriting: stroke-order models for A–Z, a–z and 0–9 (a common school print model) and a comparison of the
       learner's strokes against them (strokes, order, direction, coverage, proportions, baseline);
     • science: chemical formulas and equation balance, Bohr shells for Z = 1–20, resistor networks (Ohm's law),
       thin lenses, refraction (Snell's law), vector resultants;
     • scanning: a 4-point perspective transform (homography). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HWSP = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* =========================================================== maths: expressions */
  const FN1 = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: x => 1 / Math.cos(x), csc: x => 1 / Math.sin(x), cot: x => 1 / Math.tan(x), asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, lg: Math.log10, log2: Math.log2, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign };
  const FN2 = { min: Math.min, max: Math.max, mod: (a, b) => a - b * Math.floor(a / b), root: (a, n) => (a < 0 && n % 2 ? -Math.pow(-a, 1 / n) : Math.pow(a, 1 / n)) };
  const CONSTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };
  const FNAMES = Object.keys(FN1).concat(Object.keys(FN2)).sort((a, b) => b.length - a.length);
  class ExprError extends Error { constructor(msg, at) { super(msg); this.at = at; } }
  function normalise(src) {
    return String(src == null ? '' : src).replace(/[−‒–—]/g, '-').replace(/[×·∙⋅]/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/\*\*/g, '^').replace(/\s+/g, ' ').trim().replace(/^(y|f\(x\)|g\(x\)|h\(x\))\s*=\s*/i, ''); // spaces are kept as separators: "a sin x" is a·sin(x), "asin x" is arcsin(x)
  }
  // tokens: num, id, op, ( ) , |
  function lex(s) {
    const out = []; let i = 0;
    while (i < s.length) {
      const c = s[i]; if (c === ' ') { i++; continue; }
      const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (num && /[\d.]/.test(c)) { out.push({ k: 'num', v: +num[0], at: i }); i += num[0].length; continue; }
      if (/[a-z]/i.test(c)) {
        // split a run of letters into function names, constants and single-letter variables ("2ax" = 2·a·x, "xsin(x)" = x·sin(x))
        const rest = s.slice(i).toLowerCase(), f = FNAMES.find(n => rest.startsWith(n));
        if (f) { out.push({ k: 'fn', v: f, at: i }); i += f.length; continue; }
        const cst = ['tau', 'pi'].find(n => rest.startsWith(n)); if (cst) { out.push({ k: 'const', v: cst, at: i }); i += cst.length; continue; }
        out.push({ k: rest[0] === 'e' ? 'const' : 'id', v: rest[0], at: i }); i++; continue;
      }
      if ('+-*/^(),|'.includes(c)) { out.push({ k: c, at: i }); i++; continue; }
      if (c === '[' || c === '{') { out.push({ k: '(', at: i }); i++; continue; } if (c === ']' || c === '}') { out.push({ k: ')', at: i }); i++; continue; }
      throw new ExprError(`I can't read “${c}”. Use numbers, x, + − × ÷ ^, brackets and functions like sin(x).`, i);
    }
    return out;
  }
  /* compile(src, { vars }) → { f(scope), params, src }. vars: the free variables (default ['x']); every other single
     letter becomes a parameter whose value comes from scope (e.g. a, b, c, k). Grammar (precedence low → high):
     sum := prod (± prod)*   prod := unary ((* | / | implicit) unary)*   unary := −unary | pow   pow := atom (^ unary)?
     atom := number | const | var | fn(atom-or-args) | (sum) | |sum|                                     */
  function compile(src, opt) {
    const vars = (opt && opt.vars) || ['x'], s = normalise(src);
    if (!s) throw new ExprError('Type a function of ' + vars.join(', ') + ', for example 2x + 1.', 0);
    const tk = lex(s); let i = 0; const params = new Set();
    const peek = () => tk[i], eat = k => (tk[i] && tk[i].k === k ? tk[i++] : null);
    const startsAtom = t => t && (t.k === 'num' || t.k === 'id' || t.k === 'fn' || t.k === 'const' || t.k === '(' || (t.k === '|' && !inAbs));
    let inAbs = 0;
    function atom() {
      const t = tk[i]; if (!t) throw new ExprError('The expression stops too early — something is missing at the end.', s.length);
      if (t.k === 'num') { i++; const v = t.v; return () => v; }
      if (t.k === 'const') { i++; const v = CONSTS[t.v]; return () => v; }
      if (t.k === 'id') { i++; const n = t.v; if (!vars.includes(n)) params.add(n); return sc => sc[n]; }
      if (t.k === '(') { i++; const v = sum(); if (!eat(')')) throw new ExprError('A bracket “(” is not closed.', t.at); return v; }
      if (t.k === '|') { i++; inAbs++; const v = sum(); inAbs--; if (!eat('|')) throw new ExprError('An absolute value “|” is not closed.', t.at); return sc => Math.abs(v(sc)); }
      if (t.k === 'fn') {
        i++; const name = t.v;
        if (FN2[name]) { if (!eat('(')) throw new ExprError(`${name} needs brackets, like ${name}(a, b).`, t.at); const a = sum(); if (!eat(',')) throw new ExprError(`${name} needs two values separated by a comma.`, t.at); const b = sum(); if (!eat(')')) throw new ExprError('A bracket “(” is not closed.', t.at); const f = FN2[name]; return sc => f(a(sc), b(sc)); }
        let arg; if (peek() && peek().k === '^') { i++; const p = unary(), a = atom(), f = FN1[name]; return sc => Math.pow(f(a(sc)), p(sc)); } // sin^2(x)
        if (peek() && peek().k === '(') arg = atom(); else if (startsAtom(peek())) arg = pow(); else throw new ExprError(`${name} needs something to work on, like ${name}(x).`, t.at);
        const f = FN1[name]; return sc => f(arg(sc));
      }
      throw new ExprError(t.k === ')' ? 'There is a “)” without a matching “(”.' : `“${t.k}” is in an unexpected place.`, t.at);
    }
    function pow() { const b = atom(); if (eat('^')) { const e = unary(); return sc => Math.pow(b(sc), e(sc)); } return b; }
    function unary() { if (eat('-')) { const v = unary(); return sc => -v(sc); } if (eat('+')) return unary(); return pow(); }
    function prod() { let v = unary(); for (;;) { const t = peek(); if (t && (t.k === '*' || t.k === '/')) { i++; const r = unary(), l = v; v = t.k === '*' ? sc => l(sc) * r(sc) : sc => l(sc) / r(sc); } else if (startsAtom(t)) { const r = unary(), l = v; v = sc => l(sc) * r(sc); } else return v; } }
    function sum() { let v = prod(); for (;;) { const t = peek(); if (t && (t.k === '+' || t.k === '-')) { i++; const r = prod(), l = v; v = t.k === '+' ? sc => l(sc) + r(sc) : sc => l(sc) - r(sc); } else return v; } }
    const f = sum(); if (i < tk.length) { const t = tk[i]; throw new ExprError(t.k === ')' ? 'There is a “)” without a matching “(”.' : `Unexpected “${s.slice(t.at, t.at + 3)}”.`, t.at); }
    return { f, params: [...params].sort(), src: s };
  }
  // a function of x alone, with parameter values bound
  function fx(src, scope) { const c = compile(src); const sc = Object.assign({}, scope || {}); c.params.forEach(p => { if (sc[p] == null) sc[p] = 1; }); return { f: x => { sc.x = x; return c.f(sc); }, params: c.params }; }

  /* =========================================================== maths: analysis */
  const finite = v => typeof v === 'number' && isFinite(v);
  function bisect(f, a, b, fa, n = 60) { let lo = a, hi = b, flo = fa; for (let k = 0; k < n; k++) { const m = (lo + hi) / 2, fm = f(m); if (!finite(fm)) return null; if (fm === 0) return m; if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else hi = m; } return (lo + hi) / 2; }
  function golden(f, a, b, max) { const g = (Math.sqrt(5) - 1) / 2, sgn = max ? -1 : 1, F = x => sgn * f(x); let c = b - g * (b - a), d = a + g * (b - a); for (let k = 0; k < 80; k++) { if (F(c) < F(d)) b = d; else a = c; c = b - g * (b - a); d = a + g * (b - a); } return (a + b) / 2; }
  const dedupe = (xs, tol) => xs.sort((a, b) => a - b).filter((x, i, a) => !i || Math.abs(x - a[i - 1]) > tol);
  function sampleOf(f, a, b, n) { const xs = [], ys = []; for (let k = 0; k <= n; k++) { const x = a + (b - a) * k / n; xs.push(x); const y = f(x); ys.push(finite(y) ? y : NaN); } return { xs, ys }; }
  // a sign change is a root only if the function stays small there (not an asymptote such as 1/x at 0)
  function roots(f, a, b, n = 1200) {
    const { xs, ys } = sampleOf(f, a, b, n), out = [], span = (b - a), tol = span * 1e-6, yr = ys.filter(finite).map(Math.abs); const scale = Math.max(1, yr.length ? yr.sort((p, q) => p - q)[Math.floor(yr.length * 0.9)] : 1);
    for (let k = 0; k < n; k++) { const y0 = ys[k], y1 = ys[k + 1]; if (!finite(y0) || !finite(y1)) continue;
      if (y0 === 0) { out.push(xs[k]); continue; }
      if ((y0 < 0) !== (y1 < 0)) { const r = bisect(f, xs[k], xs[k + 1], y0); if (r != null && Math.abs(f(r)) < 1e-6 * scale + 1e-9) out.push(r); continue; }
      // touching roots (x² at 0): a local minimum of |f| that reaches ~0
      if (k > 0 && finite(ys[k - 1]) && Math.abs(y0) < Math.abs(ys[k - 1]) && Math.abs(y0) <= Math.abs(y1)) { const m = golden(x => Math.abs(f(x)), xs[k - 1], xs[k + 1], false); if (Math.abs(f(m)) < 1e-7 * scale + 1e-10) out.push(m); } }
    if (finite(ys[n]) && ys[n] === 0) out.push(b);
    return dedupe(out, Math.max(tol, span / n / 2)).map(x => (Math.abs(x) < 1e-9 ? 0 : x));
  }
  function extrema(f, a, b, n = 900) {
    const { xs, ys } = sampleOf(f, a, b, n), out = [];
    for (let k = 1; k < n; k++) { const p = ys[k - 1], c = ys[k], q = ys[k + 1]; if (![p, c, q].every(finite)) continue;
      const isMax = c > p && c >= q, isMin = c < p && c <= q; if (!isMax && !isMin) continue;
      const x = golden(f, xs[k - 1], xs[k + 1], isMax), y = f(x); if (!finite(y)) continue;
      // reject spikes next to an asymptote: the neighbours must be comparable
      const h = (b - a) / n, l = f(x - h * 4), r = f(x + h * 4); if (!finite(l) || !finite(r)) continue; if (Math.abs(y) > 1e6) continue;
      if (isMax ? (y >= l && y >= r) : (y <= l && y <= r)) out.push({ x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-12 ? 0 : y, kind: isMax ? 'max' : 'min' }); }
    return out.filter((e, i, arr) => !i || Math.abs(e.x - arr[i - 1].x) > (b - a) / n);
  }
  const intersections = (f, g, a, b, n) => roots(x => f(x) - g(x), a, b, n).map(x => ({ x, y: f(x) }));
  const derivative = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
  function tangent(f, x0) { const y0 = f(x0), m = derivative(f, x0); return { x0, y0, m, c: y0 - m * x0 }; }
  function niceStep(range, target) { const raw = Math.abs(range) / (target || 8), p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p; }
  function ticks(a, b, target) { const s = niceStep(b - a, target), out = []; for (let v = Math.ceil(a / s) * s; v <= b + s * 1e-9; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : +v.toPrecision(12)); return { step: s, values: out }; }
  const fmtNum = (v, d = 3) => { if (!finite(v)) return '—'; const r = +v.toFixed(d); return (Object.is(r, -0) ? 0 : r).toString(); };
  function table(f, from, to, step, max = 41) { const out = []; step = Math.abs(step) || 1; for (let x = from, k = 0; x <= to + step * 1e-9 && k < max; x += step, k++) { const xx = +x.toPrecision(12), y = f(xx); out.push([xx, finite(y) ? +y.toPrecision(10) : null]); } return out; }

  /* =========================================================== geometry */
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
  function rdp(pts, eps) { if (pts.length < 3) return pts.slice(); let md = 0, mi = 0; for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts[pts.length - 1]); if (d > md) { md = d; mi = i; } } if (md <= eps) return [pts[0], pts[pts.length - 1]]; const a = rdp(pts.slice(0, mi + 1), eps), b = rdp(pts.slice(mi), eps); return a.slice(0, -1).concat(b); }
  const pathLen = pts => pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0);
  function bboxOf(pts) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; pts.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; }); return [x0, y0, x1, y1]; }
  function angleAt(a, o, b) { const v1 = [a[0] - o[0], a[1] - o[1]], v2 = [b[0] - o[0], b[1] - o[1]], c = (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(...v1) * Math.hypot(...v2)) || 1); return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI; }
  // an ellipse fit by second moments; error = RMS deviation of the normalised radius from 1
  function ellipseFit(pts) {
    const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n;
    let sxx = 0, syy = 0, sxy = 0; pts.forEach(p => { const dx = p[0] - cx, dy = p[1] - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }); sxx /= n; syy /= n; sxy /= n;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, d = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + d, l2 = tr / 2 - d, ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    // for points spread evenly round an ellipse, variance along an axis = r²/2
    const rx = Math.sqrt(2 * Math.max(l1, 1e-9)), ry = Math.sqrt(2 * Math.max(l2, 1e-9)), ca = Math.cos(-ang), sa = Math.sin(-ang);
    let err = 0; pts.forEach(p => { const dx = p[0] - cx, dy = p[1] - cy, u = dx * ca - dy * sa, v = dx * sa + dy * ca, r = Math.hypot(u / rx, v / ry); err += (r - 1) * (r - 1); });
    return { cx, cy, rx, ry, ang, err: Math.sqrt(err / n) };
  }
  /* recognise(points) → null or { kind: 'line'|'arrow'|'circle'|'ellipse'|'triangle'|'rectangle'|'polygon', ...geometry, score }.
     Conservative: anything uncertain returns null, and the Studio only ever offers the result for confirmation. */
  function recognise(pts) {
    if (!pts || pts.length < 6) return null; const P = pts.map(p => [p[0], p[1]]), L = pathLen(P), [x0, y0, x1, y1] = bboxOf(P), diag = Math.hypot(x1 - x0, y1 - y0);
    if (diag < 24 || L < 30) return null;
    const closeGap = dist(P[0], P[P.length - 1]), closed = closeGap < Math.max(18, L * 0.12);
    if (!closed) {
      const chord = dist(P[0], P[P.length - 1]), dev = Math.max(...P.map(p => segDist(p, P[0], P[P.length - 1])));
      if (chord > 30 && dev < chord * 0.05 + 2 && L < chord * 1.12) return { kind: 'line', a: P[0], b: P[P.length - 1], score: 1 - dev / (chord * 0.05 + 2) };
      // arrow drawn in one stroke: a long shaft, then a short head that stays near the shaft's end
      const S = rdp(P, Math.max(4, diag * 0.05)); if (S.length >= 4) { const shaft = dist(S[0], S[1]), tip = S[1], rest = S.slice(2), near = rest.every(q => dist(q, tip) < shaft * 0.42), headLen = pathLen(S.slice(1));
        if (shaft > 40 && near && headLen < shaft * 1.25 && headLen > shaft * 0.15) { const dShaft = Math.max(...P.slice(0, P.indexOf(S[1]) + 1).map(p => segDist(p, S[0], tip))); if (dShaft < shaft * 0.08 + 3) return { kind: 'arrow', a: S[0], b: tip, score: 0.8 }; } }
      return null;
    }
    const E = ellipseFit(P), S = rdp(P.concat([P[0]]), Math.max(5, diag * 0.075)); let corners = S.slice(0, -1);
    // merge a start/end corner split across the seam
    if (corners.length > 2 && dist(corners[0], corners[corners.length - 1]) < diag * 0.12) corners = corners.slice(0, -1);
    const sharp = corners.filter((c, i) => angleAt(corners[(i - 1 + corners.length) % corners.length], c, corners[(i + 1) % corners.length]) < 150);
    const veryShap = corners.filter((c, i) => angleAt(corners[(i - 1 + corners.length) % corners.length], c, corners[(i + 1) % corners.length]) < 100);
    if (E.err < 0.05 && veryShap.length < 3) { const circ = E.ry / E.rx > 0.85; return { kind: circ ? 'circle' : 'ellipse', cx: E.cx, cy: E.cy, rx: circ ? (E.rx + E.ry) / 2 : E.rx, ry: circ ? (E.rx + E.ry) / 2 : E.ry, ang: circ ? 0 : E.ang, score: 1 - E.err / 0.05 }; }
    if (sharp.length === 3) return { kind: 'triangle', pts: sharp, score: 0.8 };
    if (sharp.length === 4) { const angs = sharp.map((c, i) => angleAt(sharp[(i + 3) % 4], c, sharp[(i + 1) % 4])); if (angs.every(a => Math.abs(a - 90) < 22)) { const e = Math.atan2(sharp[1][1] - sharp[0][1], sharp[1][0] - sharp[0][0]), q = ((e % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), aligned = Math.min(q, Math.PI / 2 - q) < 0.17; return { kind: 'rectangle', pts: sharp, aligned, box: aligned ? bboxOf(sharp) : null, score: 0.8 }; } return { kind: 'polygon', pts: sharp, score: 0.6 }; }
    if (sharp.length >= 5 && sharp.length <= 8) return { kind: 'polygon', pts: sharp, score: 0.5 };
    return null;
  }
  function star(cx, cy, R, r, n, rot) { const out = []; for (let k = 0; k < n * 2; k++) { const a = (rot || -Math.PI / 2) + k * Math.PI / n, rr = k % 2 ? r : R; out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return out; }
  function regularPolygon(cx, cy, R, n, rot) { const out = []; for (let k = 0; k < n; k++) { const a = (rot == null ? -Math.PI / 2 : rot) + k * 2 * Math.PI / n; out.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); } return out; }

  /* =========================================================== handwriting: stroke-order models
     Box: x from 0, y: 0 = cap/ascender line, 50 = x-height (midline), 100 = baseline, 140 = descender line.
     Path language per stroke: “M x y”, “L x y”, “A cx cy rx ry from to” (degrees, 0 = right, 90 = down;
     increasing angle = clockwise on screen). This is ONE common school print model — schools differ. */
  const G = {
    A: [70, ['M35 0 L5 100', 'M35 0 L65 100', 'M17 62 L53 62']], B: [62, ['M8 0 L8 100', 'M8 0 L34 0 A34 25 24 25 -90 90 L8 50', 'M8 50 L36 50 A36 75 25 25 -90 90 L8 100']],
    C: [90, ['A50 50 42 50 -40 -320']], D: [74, ['M8 0 L8 100', 'M8 0 L26 0 A26 50 40 50 -90 90 L8 100']], E: [60, ['M8 0 L8 100', 'M8 0 L56 0', 'M8 50 L46 50', 'M8 100 L56 100']],
    F: [58, ['M8 0 L8 100', 'M8 0 L56 0', 'M8 50 L46 50']], G: [92, ['A50 50 42 50 -40 -360 L58 50']], H: [70, ['M8 0 L8 100', 'M62 0 L62 100', 'M8 50 L62 50']],
    I: [40, ['M20 0 L20 100', 'M4 0 L36 0', 'M4 100 L36 100']], J: [56, ['M48 0 L48 72 A27 72 21 28 0 180']], K: [64, ['M8 0 L8 100', 'M58 0 L8 58', 'M24 42 L60 100']],
    L: [58, ['M8 0 L8 100 L54 100']], M: [82, ['M8 100 L8 0', 'M8 0 L41 72 L74 0', 'M74 0 L74 100']], N: [70, ['M8 100 L8 0', 'M8 0 L62 100', 'M62 100 L62 0']],
    O: [96, ['A48 50 42 50 -90 -450']], P: [62, ['M8 0 L8 100', 'M8 0 L34 0 A34 26 24 26 -90 90 L8 52']], Q: [96, ['A48 50 42 50 -90 -450', 'M56 72 L88 108']],
    R: [64, ['M8 0 L8 100', 'M8 0 L34 0 A34 26 24 26 -90 90 L8 52', 'M30 52 L62 100']], S: [64, ['A33 25 27 25 -20 -270 A33 75 29 25 -90 160']],
    T: [70, ['M35 0 L35 100', 'M5 0 L65 0']], U: [70, ['M8 0 L8 65 A35 65 27 35 180 0 L62 0']], V: [70, ['M5 0 L35 100 L65 0']],
    W: [92, ['M4 0 L24 100 L46 28 L68 100 L88 0']], X: [68, ['M8 0 L60 100', 'M60 0 L8 100']], Y: [70, ['M5 0 L35 50', 'M65 0 L35 50 L35 100']], Z: [66, ['M8 0 L58 0 L8 100 L58 100']],
    a: [60, ['A30 75 22 25 -20 -380', 'M52 50 L52 100']], b: [60, ['M8 0 L8 100', 'A30 75 22 25 180 540']], c: [56, ['A32 75 24 25 -40 -320']], d: [60, ['A28 75 22 25 -20 -380', 'M50 0 L50 100']],
    e: [60, ['M8 75 L54 75 A31 75 23 25 0 -310']], f: [48, ['A37 15 12 12 -45 -180 L25 100', 'M8 50 L44 50']], g: [60, ['A28 75 22 25 -20 -380', 'M50 50 L50 120 A30 120 20 20 0 160']],
    h: [60, ['M8 0 L8 100', 'M8 72 A30 72 22 22 180 360 L52 100']], i: [30, ['M15 50 L15 100', 'M15 28 L15 31']], j: [40, ['M28 50 L28 120 A13 120 15 18 0 160', 'M28 28 L28 31']],
    k: [56, ['M8 0 L8 100', 'M46 50 L8 80', 'M20 70 L50 100']], l: [30, ['M15 0 L15 100']], m: [80, ['M8 50 L8 100', 'M8 72 A23 72 15 22 180 360 L38 100', 'M38 72 A53 72 15 22 180 360 L68 100']],
    n: [60, ['M8 50 L8 100', 'M8 72 A30 72 22 22 180 360 L52 100']], o: [60, ['A30 75 22 25 -90 -450']], p: [60, ['M8 50 L8 140', 'A30 75 22 25 180 540']], q: [60, ['A28 75 22 25 -20 -380', 'M50 50 L50 140']],
    r: [48, ['M8 50 L8 100', 'M8 72 A28 72 20 22 180 300']], s: [52, ['A27 62 20 12 -20 -270 A27 88 21 12 -90 160']], t: [44, ['M22 12 L22 100', 'M6 50 L40 50']],
    u: [60, ['M8 50 L8 78 A30 78 22 22 180 0', 'M52 50 L52 100']], v: [60, ['M5 50 L30 100 L55 50']], w: [80, ['M3 50 L19 100 L37 62 L55 100 L71 50']], x: [56, ['M8 50 L50 100', 'M50 50 L8 100']],
    y: [60, ['M5 50 L30 100', 'M55 50 L18 140']], z: [56, ['M8 50 L50 50 L8 100 L50 100']],
    0: [64, ['A32 50 26 50 -90 -450']], 1: [44, ['M14 18 L32 0 L32 100']], 2: [64, ['A32 28 25 26 -160 30 L6 100 L60 100']], 3: [62, ['A30 25 24 25 -160 90 A30 75 26 25 -90 160']],
    4: [64, ['M44 0 L5 68 L62 68', 'M44 0 L44 100']], 5: [62, ['M12 0 L10 44 A30 68 26 32 -130 150', 'M12 0 L55 0']], 6: [62, ['A34 62 26 58 -60 -180 A33 75 25 25 180 -180']],
    7: [62, ['M6 0 L58 0 L22 100']], 8: [64, ['A32 25 22 25 -30 -270 A32 75 26 25 -90 270 A32 25 22 25 90 -30']], 9: [62, ['A30 28 24 28 -10 -370', 'M54 26 L54 100']]
  };
  function pathPts(d, step = 2) {
    const tk = d.trim().split(/\s+/), out = []; let i = 0;
    const lineTo = (x, y) => { const l = out[out.length - 1]; if (!l) { out.push([x, y]); return; } const n = Math.max(1, Math.ceil(dist(l, [x, y]) / step)); for (let k = 1; k <= n; k++) out.push([l[0] + (x - l[0]) * k / n, l[1] + (y - l[1]) * k / n]); };
    while (i < tk.length) { const c = tk[i];
      if (c[0] === 'M') { out.length = out.length ? out.length : 0; const x = +(c.slice(1) || tk[++i]), y = +tk[++i]; if (out.length) lineTo(x, y); else out.push([x, y]); i++; }
      else if (c[0] === 'L') { const x = +(c.slice(1) || tk[++i]), y = +tk[++i]; lineTo(x, y); i++; }
      else if (c[0] === 'A') { const cx = +(c.slice(1) || tk[++i]), cy = +tk[++i], rx = +tk[++i], ry = +tk[++i], a0 = +tk[++i], a1 = +tk[++i]; i++;
        const span = (a1 - a0) * Math.PI / 180, n = Math.max(4, Math.ceil(Math.abs(span) * Math.max(rx, ry) / step));
        for (let k = 0; k <= n; k++) { const a = a0 * Math.PI / 180 + span * k / n, p = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; if (!out.length) out.push(p); else if (k === 0) lineTo(p[0], p[1]); else out.push(p); } }
      else i++; }
    return out;
  }
  const glyphCache = {};
  function glyph(ch) { if (!G[ch]) return null; if (glyphCache[ch]) return glyphCache[ch]; const [w, ss] = G[ch], strokes = ss.map(s => pathPts(s)), all = strokes.flat(), bb = bboxOf(all); return (glyphCache[ch] = { ch, w, strokes, bb, desc: bb[3] > 104, asc: bb[1] < 45 }); }
  const hasGlyph = ch => !!G[ch];
  const resampleN = (pts, n) => { if (pts.length < 2) return Array.from({ length: n }, () => (pts[0] || [0, 0]).slice()); const L = pathLen(pts), out = [pts[0].slice()]; let acc = 0, j = 1, prev = pts[0]; const step = L / (n - 1); let next = step;
    while (out.length < n - 1 && j < pts.length) { const d = dist(prev, pts[j]); if (acc + d >= next) { const t = (next - acc) / d; const q = [prev[0] + (pts[j][0] - prev[0]) * t, prev[1] + (pts[j][1] - prev[1]) * t]; out.push(q); prev = q; acc = next; next += step; } else { acc += d; prev = pts[j]; j++; } }
    while (out.length < n) out.push(pts[pts.length - 1].slice()); return out; };
  const meanMin = (A, B) => A.reduce((s, a) => s + Math.min(...B.map(b => dist(a, b))), 0) / A.length;
  /* compare(learner strokes in GLYPH UNITS (same box as the model), char) → honest measurements and feedback.
     The learner's ink must already be mapped into the guide's box (the Studio does this from the guide's position). */
  function compareGlyph(ch, ink) {
    const g = glyph(ch); if (!g) return null; const L = ink.filter(s => s.length > 1 || s.length === 1);
    if (!L.length) return { ch, empty: true, score: 0, notes: ['No writing found on this letter yet.'] };
    const M = g.strokes.map(s => resampleN(s, 24)), U = L.map(s => resampleN(s, 24)), allM = M.flat(), allU = U.flat(), H = 100;
    const shape = (meanMin(allU, allM) + meanMin(allM, allU)) / 2 / H; // 0 = identical
    const coverage = allM.filter(m => allU.some(u => dist(u, m) < 12)).length / allM.length;
    // match each model stroke with the learner stroke closest to it
    const match = M.map(ms => { let best = -1, bd = Infinity, rev = false; U.forEach((us, j) => { const d1 = us.reduce((s, p, k) => s + dist(p, ms[k]), 0) / 24, d2 = us.reduce((s, p, k) => s + dist(p, ms[23 - k]), 0) / 24; if (Math.min(d1, d2) < bd) { bd = Math.min(d1, d2); best = j; rev = d2 < d1; } }); return { j: best, d: bd, rev }; });
    const goodMatches = match.filter(m => m.d < 22);
    const orderOK = goodMatches.every((m, k) => !k || m.j >= goodMatches[k - 1].j), dirWrong = match.filter(m => m.d < 22 && m.rev).length;
    const lb = bboxOf(allU), mb = g.bb, propW = (lb[2] - lb[0]) / Math.max(1, mb[2] - mb[0]), propH = (lb[3] - lb[1]) / Math.max(1, mb[3] - mb[1]);
    const baseOff = g.desc ? null : lb[3] - mb[3];
    const notes = [];
    if (L.length !== M.length) notes.push(L.length > M.length ? `You used ${L.length} strokes; this model uses ${M.length}. Fewer, smoother strokes help — try lifting the pen less.` : `This model uses ${M.length} strokes and you used ${L.length}. Joining strokes is fine for speed; for practice, follow the numbered order.`);
    if (!orderOK) notes.push('The strokes were made in a different order from the numbered guide — replay the demonstration to see the order.');
    if (dirWrong) notes.push(`${dirWrong === 1 ? 'One stroke went' : dirWrong + ' strokes went'} the opposite way from the arrow — start at the green dot.`);
    if (coverage < 0.7) notes.push('Part of the letter is missing — look for the grey parts you have not covered yet.');
    if (propH < 0.78) notes.push('Your letter is shorter than the guide — reach up to the top line.'); else if (propH > 1.25) notes.push('Your letter is taller than the guide — stop at the lines.');
    if (propW > 1.35) notes.push('Your letter is wider than the guide.'); else if (propW < 0.6 && mb[2] - mb[0] > 20) notes.push('Your letter is narrower than the guide.');
    if (baseOff != null && Math.abs(baseOff) > 14) notes.push(baseOff > 0 ? 'The letter dips below the baseline.' : 'The letter floats above the baseline — sit it on the line.');
    const score = Math.round(100 * Math.max(0, Math.min(1, 0.45 * coverage + 0.35 * Math.max(0, 1 - shape * 5) + 0.1 * (orderOK ? 1 : 0) + 0.1 * (dirWrong ? 0 : 1))));
    if (!notes.length) notes.push('This closely follows the model: right strokes, right order and direction, good size. Try it without the guide next.');
    return { ch, strokes: L.length, expected: M.length, orderOK, dirWrong, coverage, shape, propW, propH, baseOff, score, notes };
  }

  /* =========================================================== science */
  const ELEMENTS = ['H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Ag', 'Sn', 'I', 'Ba', 'Pt', 'Au', 'Hg', 'Pb', 'U'];
  const NAMES = ['Hydrogen', 'Helium', 'Lithium', 'Beryllium', 'Boron', 'Carbon', 'Nitrogen', 'Oxygen', 'Fluorine', 'Neon', 'Sodium', 'Magnesium', 'Aluminium', 'Silicon', 'Phosphorus', 'Sulfur', 'Chlorine', 'Argon', 'Potassium', 'Calcium'];
  // simplified shell filling (2, 8, 8, 2) — correct for Z = 1–20, which is the school model; beyond that d-orbitals intervene
  function shells(Z) { if (!(Z >= 1 && Z <= 20)) return null; const caps = [2, 8, 8, 2], out = []; let left = Z; for (const c of caps) { if (left <= 0) break; out.push(Math.min(c, left)); left -= c; } return out; }
  function parseFormula(s) {
    const src = String(s).replace(/\s+/g, '').replace(/[₀-₉]/g, c => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c))); let i = 0;
    function group() { const out = {}; while (i < src.length && src[i] !== ')') { let part;
        if (src[i] === '(') { i++; part = group(); if (src[i] !== ')') throw new Error('A bracket is not closed in ' + s); i++; }
        else { const m = /^[A-Z][a-z]?/.exec(src.slice(i)); if (!m) throw new Error(`“${src[i]}” is not an element symbol (elements start with a capital letter, e.g. Na, Cl).`); if (!ELEMENTS.includes(m[0])) throw new Error(`“${m[0]}” is not an element symbol I know.`); i += m[0].length; part = { [m[0]]: 1 }; }
        const n = /^\d+/.exec(src.slice(i)); const k = n ? +n[0] : 1; if (n) i += n[0].length; Object.keys(part).forEach(e => { out[e] = (out[e] || 0) + part[e] * k; }); } return out; }
    const r = group(); if (i < src.length) throw new Error('There is a “)” without a matching “(”.'); return r;
  }
  function parseSide(side) { return side.split(/\s\+\s|\+(?=\s*\d*\s*[A-Z(])/).map(t => t.trim()).filter(Boolean).map(t => { const m = /^(\d+)\s*(.*)$/.exec(t); const coef = m ? +m[1] : 1, f = (m ? m[2] : t).replace(/\((s|l|g|aq)\)$/, ''); return { coef, formula: f, atoms: parseFormula(f) }; }); }
  function equation(s) {
    const parts = String(s).split(/\s*(?:->|→|=|⟶|⇌)\s*/); if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) throw new Error('Write the equation as reactants → products, e.g. 2H2 + O2 → 2H2O.');
    const L = parseSide(parts[0]), R = parseSide(parts[1]), count = side => { const c = {}; side.forEach(t => Object.entries(t.atoms).forEach(([e, n]) => { c[e] = (c[e] || 0) + n * t.coef; })); return c; };
    const cl = count(L), cr = count(R), els = [...new Set(Object.keys(cl).concat(Object.keys(cr)))].sort(), diff = els.filter(e => (cl[e] || 0) !== (cr[e] || 0));
    return { left: L, right: R, counts: els.map(e => ({ el: e, left: cl[e] || 0, right: cr[e] || 0 })), balanced: !diff.length, unbalanced: diff };
  }
  // smallest whole-number coefficients (each 1–12) that balance the equation, or null
  function balance(s) {
    const q = equation(s), sp = q.left.concat(q.right), nL = q.left.length, els = q.counts.map(c => c.el); if (sp.length > 6) return null;
    const co = Array(sp.length).fill(1), max = 12;
    const ok = () => els.every(e => { let v = 0; sp.forEach((t, k) => { v += (k < nL ? 1 : -1) * (t.atoms[e] || 0) * co[k]; }); return v === 0; });
    let best = null; (function rec(k) { if (best) return; if (k === sp.length) { if (ok()) best = co.slice(); return; } for (let v = 1; v <= max && !best; v++) { co[k] = v; rec(k + 1); } })(0);
    return best ? { coefs: best, text: q.left.map((t, k) => (best[k] > 1 ? best[k] : '') + t.formula).join(' + ') + ' → ' + q.right.map((t, k) => (best[nL + k] > 1 ? best[nL + k] : '') + t.formula).join(' + ') } : null;
  }
  function resistors(V, Rs, mode) {
    const R = Rs.map(Number).filter(r => r > 0); if (!R.length || !(V >= 0)) return null;
    if (mode === 'parallel') { const Rt = 1 / R.reduce((s, r) => s + 1 / r, 0), I = V / Rt; return { Rt, I, parts: R.map(r => ({ R: r, V, I: V / r, P: V * V / r })) }; }
    const Rt = R.reduce((s, r) => s + r, 0), I = V / Rt; return { Rt, I, parts: R.map(r => ({ R: r, V: I * r, I, P: I * I * r })) };
  }
  // thin lens, “real is positive”: 1/f = 1/u + 1/v (f > 0 converging); u = object distance (> 0)
  function lens(f, u) { if (!(u > 0) || !f) return null; if (Math.abs(u - f) < 1e-9) return { v: Infinity, m: Infinity, real: false, note: 'The object is at the focal point: the rays leave parallel and no image forms.' }; const v = 1 / (1 / f - 1 / u), m = -v / u; return { v, m, real: v > 0, upright: m > 0, magnified: Math.abs(m) > 1 }; }
  function refraction(n1, n2, deg) { const s = n1 * Math.sin(deg * Math.PI / 180) / n2; const crit = n1 > n2 ? Math.asin(n2 / n1) * 180 / Math.PI : null; if (Math.abs(s) > 1) return { tir: true, critical: crit }; return { tir: false, refracted: Math.asin(s) * 180 / Math.PI, critical: crit }; }
  function resultant(forces) { let x = 0, y = 0; forces.forEach(f => { x += f.mag * Math.cos(f.angle * Math.PI / 180); y += f.mag * Math.sin(f.angle * Math.PI / 180); }); const mag = Math.hypot(x, y); return { x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y, mag: mag < 1e-9 ? 0 : mag, angle: mag < 1e-9 ? 0 : Math.atan2(y, x) * 180 / Math.PI }; }

  /* =========================================================== scanning: homography */
  function solve(A, b) { const n = b.length, M = A.map((r, i) => r.concat(b[i])); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; if (Math.abs(M[c][c]) < 1e-12) return null; for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; } } return M.map((r, i) => r[n] / r[i]); }
  // maps src[i] → dst[i] (4 points each); returns h (3×3 row-major, h33 = 1)
  function homography(src, dst) { const A = [], b = []; for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); } const h = solve(A, b); return h ? h.concat(1) : null; }
  const applyH = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };

  return { ExprError, normalise, compile, fx, roots, extrema, intersections, derivative, tangent, niceStep, ticks, fmtNum, table,
    rdp, pathLen, bboxOf, segDist, ellipseFit, recognise, star, regularPolygon,
    glyph, hasGlyph, pathPts, resampleN, compareGlyph, GLYPHS: Object.keys(G),
    ELEMENTS, NAMES, shells, parseFormula, equation, balance, resistors, lens, refraction, resultant, homography, applyH };
});
