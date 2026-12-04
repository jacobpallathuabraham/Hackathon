/* ERLY Handwriting Studio (v54 "Silk Ink") — stroke geometry. Pure functions, no DOM: loaded in the page as
   window.HWSS and in Node for tests/unit/hws-stroke.test.js.

   Pipeline, applied identically to the live stroke and to the saved stroke (so nothing changes on release):
     1. clean     — drop repeated samples, make time monotonic;
     2. smooth    — an arc-length Gaussian (σ ≈ 1 px, more with the Smoothing setting) that removes sub-pixel input
                    jitter WITHOUT lag (it is geometric, not a delay filter); the window shrinks at the ends so they stay put;
     3. speed     — measured over a ≥ 14 ms window (never between two adjacent samples: their 1 ms timestamp rounding
                    alone makes adjacent-sample speeds swing by ±25 %), in SCREEN px/ms using the zoom the stroke was
                    written at;
     4. resample  — centripetal Catmull–Rom (α = ½: no cusps, no self-intersections or overshoot inside a segment),
                    subdivided to a fixed arc spacing, with pressure, speed, tilt and time interpolated along it;
     5. filter    — causal exponential smoothing of pressure, speed and tilt over ARC LENGTH (so the smoothing is the
                    same whether the pen moved fast or slowly, and earlier parts of a stroke never change while you are
                    still writing).
   Widths are then built by the brush (hws-ink.js) and slope-limited here, so a width can never jump. Geometry for
   rendering: a union of round "capsules" (circle–circle hulls) for round tips, and convex hulls of a swept nib for
   flat tips — both robust at tight turns, cusps, taps and zero-length strokes, with no spikes or holes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HWSS = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const hyp = Math.hypot;

  /* ---------- 1–3: clean, denoise, windowed speed ---------- */
  function clean(raw) { const out = []; let lt = -Infinity;
    for (const q of raw) { const t = q[3] == null ? (out.length ? lt + 8 : 0) : q[3]; const l = out[out.length - 1];
      if (l && hyp(q[0] - l[0], q[1] - l[1]) < 0.02) { l[2] = Math.max(l[2], q[2] == null ? 0.5 : q[2]); continue; } // a repeated position: keep the firmer pressure
      out.push([q[0], q[1], q[2] == null ? 0.5 : q[2], Math.max(t, lt), q[4] || 0]); lt = Math.max(t, lt); }
    return out; }
  function denoise(P, noise) { if (P.length < 3 || !(noise > 0)) return P; const out = P.map(q => q.slice());
    for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], d = (hyp(b[0] - a[0], b[1] - a[1]) + hyp(c[0] - b[0], c[1] - b[1])) / 2, w = clamp(1 - d / (noise * 3), 0, 1) * 0.5;
      if (w > 0) { out[i][0] = b[0] + w * ((a[0] + c[0]) / 2 - b[0]); out[i][1] = b[1] + w * ((a[1] + c[1]) / 2 - b[1]); } }
    return out; }
  /* arc-length Gaussian smoothing of positions (σ in page px): removes sub-pixel input jitter without adding any lag
     (it is geometric, not temporal). The window shrinks symmetrically near the ends, so stroke ends never move. */
  function smoothArc(P, sigma) { const n = P.length; if (n < 3 || !(sigma > 0)) return P; const S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const out = P.map(q => q.slice()), L = S[n - 1];
    for (let i = 1; i < n - 1; i++) { const reach = Math.min(3 * sigma, S[i], L - S[i]); if (reach <= 0) continue; const sg = Math.max(1e-6, reach / 3);
      let wx = 0, wy = 0, ws = 0; for (let j = i; j >= 0 && S[i] - S[j] <= reach; j--) { const d = S[i] - S[j], w = Math.exp(-d * d / (2 * sg * sg)); wx += P[j][0] * w; wy += P[j][1] * w; ws += w; }
      for (let j = i + 1; j < n && S[j] - S[i] <= reach; j++) { const d = S[j] - S[i], w = Math.exp(-d * d / (2 * sg * sg)); wx += P[j][0] * w; wy += P[j][1] * w; ws += w; }
      out[i][0] = wx / ws; out[i][1] = wy / ws; }
    return out; }
  function speeds(P, zoom) { const v = new Array(P.length); let j = 0;
    for (let i = 0; i < P.length; i++) { while (j < i - 1 && P[i][3] - P[j + 1][3] >= 14) j++; let dist = 0; for (let k = j + 1; k <= i; k++) dist += hyp(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
      const dt = P[i][3] - P[j][3]; v[i] = i === 0 ? 0 : dt > 0 ? dist / dt * zoom : (v[i - 1] || 0); }
    if (P.length > 1) v[0] = v[1]; return v; }

  /* ---------- 4: centripetal Catmull–Rom resampling ---------- */
  function cr(p0, p1, p2, p3, u) { // Barry–Goldman evaluation with centripetal knots, between p1 and p2 at u ∈ [0, 1]
    const k = (a, b) => Math.max(1e-4, Math.sqrt(hyp(b[0] - a[0], b[1] - a[1])));
    const t0 = 0, t1 = t0 + k(p0, p1), t2 = t1 + k(p1, p2), t3 = t2 + k(p2, p3), t = t1 + (t2 - t1) * u;
    const L = (a, b, ta, tb) => { const w = (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; };
    const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3); return L(B1, B2, t1, t2); }
  /* prepare(raw, {step, noise, zoom, pL, vL}) → { x, y, p, v, t, tilt, s, n, len } — resampled arrays */
  function prepare(raw, o = {}) {
    const step = o.step || 1, zoom = o.zoom || 1; let P = clean(raw); P = smoothArc(P, o.sigma == null ? 1.1 / Math.sqrt(zoom) : o.sigma); const n = P.length, V = speeds(P, zoom);
    const X = [], Y = [], Pr = [], Vs = [], Ts = [], Ti = [];
    if (n === 1) { X.push(P[0][0]); Y.push(P[0][1]); Pr.push(P[0][2]); Vs.push(0); Ts.push(P[0][3]); Ti.push(P[0][4]); }
    for (let i = 0; i < n - 1; i++) {
      const p1 = P[i], p2 = P[i + 1], p0 = i > 0 ? P[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]], p3 = i + 2 < n ? P[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
      const m = Math.max(1, Math.ceil(hyp(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let k = 0; k < m; k++) { const u = k / m, q = k ? cr(p0, p1, p2, p3, u) : [p1[0], p1[1]]; X.push(q[0]); Y.push(q[1]); Pr.push(p1[2] + (p2[2] - p1[2]) * u); Vs.push(V[i] + (V[i + 1] - V[i]) * u); Ts.push(p1[3] + (p2[3] - p1[3]) * u); Ti.push(p1[4] + (p2[4] - p1[4]) * u); }
    }
    if (n > 1) { const l = P[n - 1]; X.push(l[0]); Y.push(l[1]); Pr.push(l[2]); Vs.push(V[n - 1]); Ts.push(l[3]); Ti.push(l[4]); }
    const N = X.length, S = new Array(N); S[0] = 0; for (let i = 1; i < N; i++) S[i] = S[i - 1] + hyp(X[i] - X[i - 1], Y[i] - Y[i - 1]);
    // 5: causal smoothing over arc length
    const ema = (A, L) => { const out = A.slice(); for (let i = 1; i < N; i++) { const a = 1 - Math.exp(-(S[i] - S[i - 1]) / L); out[i] = out[i - 1] + (A[i] - out[i - 1]) * a; } return out; };
    // the first few samples of a stylus stroke report the pen landing: start the filter from their mean, not the first one
    if (N > 1) { let k = 0, sum = 0; while (k < N && S[k] < (o.pL || 3)) { sum += Pr[k]; k++; } if (k) Pr[0] = sum / k; }
    return { x: X, y: Y, p: ema(Pr, o.pL || 3), v: ema(Vs, o.vL || 8), t: Ts, tilt: ema(Ti, 6), s: S, n: N, len: S[N - 1] || 0 };
  }

  /* ---------- widths: slope limiting and tapers ---------- */
  // limit how fast a width may change along the stroke (forward only, so the written part never changes later)
  function slopeLimit(R, S, k) { for (let i = 1; i < R.length; i++) { const d = (S[i] - S[i - 1]) * k; if (R[i] > R[i - 1] + d) R[i] = R[i - 1] + d; else if (R[i] < R[i - 1] - d) R[i] = R[i - 1] - d; } return R; }
  // taper factor at arc position s of a stroke of length len: start and end lengths, minimum fraction at the tips
  function taper(s, len, a, b, tmin) { const k = len < (a + b) * 0.75 ? len / ((a + b) * 0.75) : 1; a *= k; b *= k; if (len < 1e-6) return 1; tmin += (1 - tmin) * (1 - k); /* the shorter the stroke, the less it tapers: a short flick stays a dot */ // a tap or a very short stroke is a full dot, not a sliver
    let f = 1; if (a > 0) f = Math.min(f, tmin + (1 - tmin) * smooth(s / a)); if (b > 0) f = Math.min(f, tmin + (1 - tmin) * smooth((len - s) / b)); return f; }
  // a smoothed tangent angle at every sample (over a window of ~w px), used for direction-dependent nibs
  function tangents(G, w) { const A = new Array(G.n); for (let i = 0; i < G.n; i++) { let a = i, b = i; while (a > 0 && G.s[i] - G.s[a] < w) a--; while (b < G.n - 1 && G.s[b] - G.s[i] < w) b++; A[i] = Math.atan2(G.y[b] - G.y[a], G.x[b] - G.x[a]); } return A; }

  /* ---------- geometry ---------- */
  const area = poly => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  // the convex hull of two circles (the “capsule” between consecutive samples), as a quadrilateral with positive
  // orientation (the same orientation as the circles drawn by canvas arc(), so a nonzero fill makes a clean union);
  // null when one circle contains the other (the bigger circle already covers the segment)
  function hull2(x0, y0, r0, x1, y1, r1) { const dx = x1 - x0, dy = y1 - y0, d = hyp(dx, dy); if (d <= Math.abs(r1 - r0) + 1e-9) return null;
    const th = Math.atan2(dy, dx), ph = Math.acos(clamp((r0 - r1) / d, -1, 1)), a = th + ph, b = th - ph;
    const q = [[x0 + r0 * Math.cos(a), y0 + r0 * Math.sin(a)], [x1 + r1 * Math.cos(a), y1 + r1 * Math.sin(a)], [x1 + r1 * Math.cos(b), y1 + r1 * Math.sin(b)], [x0 + r0 * Math.cos(b), y0 + r0 * Math.sin(b)]];
    return area(q) < 0 ? q.reverse() : q; }
  // convex hull (monotone chain), positive orientation
  function convexHull(pts) { const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P.length < 3) return P; const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = []; for (const p of P) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop(); const h = lo.concat(up); return area(h) < 0 ? h.reverse() : h; }
  // a flat nib (a rectangle with slightly rounded corners) of half-length h and half-thickness w at angle a
  function nibPoly(x, y, h, w, a, round) { const c = Math.cos(a), s = Math.sin(a), ux = c, uy = s, vx = -s, vy = c, r = round ? Math.min(w, h) * 0.7 : 0, out = [];
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { if (r) { out.push([x + ux * sx * h + vx * sy * (w - r), y + uy * sx * h + vy * sy * (w - r)]); out.push([x + ux * sx * (h - r) + vx * sy * w, y + uy * sx * (h - r) + vy * sy * w]); } else out.push([x + ux * sx * h + vx * sy * w, y + uy * sx * h + vy * sy * w]); }
    return out; }

  /* ---------- deterministic noise (textures, watercolour edges) ---------- */
  function hash(x, y, seed) { let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function valueNoise(x, y, seed) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  // tileable value noise: coordinates wrap at `period` lattice cells, so a texture tile repeats seamlessly
  function tileNoise(x, y, period, seed) { const w = (xx, yy) => hash(((xx % period) + period) % period, ((yy % period) + period) % period, seed);
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = w(xi, yi), b = w(xi + 1, yi), c = w(xi, yi + 1), d = w(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  const fbm1 = (s, seed) => { let f = 0, amp = 0.5, fr = 1; for (let o = 0; o < 3; o++) { f += amp * valueNoise(s * fr, 0.5, seed + o); amp *= 0.5; fr *= 2; } return f; };

  return { clamp, smooth, clean, denoise, smoothArc, speeds, cr, prepare, slopeLimit, taper, tangents, area, hull2, convexHull, nibPoly, hash, valueNoise, tileNoise, fbm1 };
});
