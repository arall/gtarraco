import { opening, shade, skin } from './core.js';
import { MORE_TRIMS } from './more.js';

const { PI, sin, cos, abs, min, max, hypot, round, floor } = Math;
const lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const TILE = { m: 'roof_tile', t: [182, 118, 84] }, TIMBER = { m: 'wood_old', t: [104, 76, 54] };

const face = (f, a, b, c, d, s, na, nb, nc, nd) => { f.tri(a, b, c, s, [na, nb, nc]); f.tri(a, c, d, s, [na, nc, nd]); };

// ------------------------------------------------ profiles
/**
 * A moulding from top to bottom, in groups of [d, h] (d: out from the wall); a group of more than two points is a smooth curve.
 * Steps: [d, h] straight; 'V' ovolo (sets off upright), 'Z' cavetto (sets off level), 'R' cyma recta, 'S' cyma reversa, 'O' torus.
 */
function mould(steps, D, h0, H, n = rough ? 2 : 3) {
  if (rough > 1) n = 1;
  const out = [];
  let [a, b] = steps[0];
  for (const [d, h, how] of steps.slice(1)) {
    const quarter = (p, q, r, t, up) => range(n + 1, (i) => { const w = PI / 2 * i / n; return up ? [mix(p, r, 1 - cos(w)), mix(q, t, sin(w))] : [mix(p, r, sin(w)), mix(q, t, 1 - cos(w))]; });
    const m = (a + d) / 2, k = (b + h) / 2;
    let g = [[a, b], [d, h]];
    if (how === 'V' || how === 'Z') g = quarter(a, b, d, h, how === 'V');
    if (how === 'R' || how === 'S') g = [...quarter(a, b, m, k, how === 'S'), ...quarter(m, k, d, h, how === 'R').slice(1)];
    if (how === 'O') g = range(n * 2 + 1, (i) => { const w = PI * i / (n * 2); return [mix(a, d, i / (n * 2)) + sin(w) * (b - h) * H / D * 0.5, mix(b, h, (1 - cos(w)) / 2)]; });
    out.push(g.map(([p, q]) => [p * D, h0 + q * H]));
    a = d; b = h;
  }
  return out;
}

/** A profile without the steps that nobody can tell apart: `e` is how far its line may be off, in metres. */
function plainer(groups, e) {
  const P = groups.flatMap((g, i) => (i ? g.slice(1) : g)), keep = new Set([0, P.length - 1]);
  const go = (a, b) => { let far = 0, at = 0; const [p, q] = [P[a], P[b]], l = hypot(q[0] - p[0], q[1] - p[1]); for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? hypot(P[i][0] - p[0], P[i][1] - p[1]) : abs((q[0] - p[0]) * (P[i][1] - p[1]) - (q[1] - p[1]) * (P[i][0] - p[0])) / l; if (d > far) { far = d; at = i; } } if (far > e) { keep.add(at); go(a, at); go(at, b); } };
  go(0, P.length - 1);
  let n = 0; const out = [];   // curves stay curves
  for (const g of groups) { const own = g.filter((_, i) => keep.has(n + i)); n += g.length - 1; if (out.length && own.length && own[0] !== g[0]) own.unshift(out.at(-1).at(-1)); if (own.length > 1) out.push(own); else if (own.length && out.length && out.at(-1).at(-1) !== own[0] && own[0] !== g[0]) out.push([out.at(-1).at(-1), own[0]]); }
  const joined = [P[0]]; for (const g of out) for (const p of g) if (p !== joined.at(-1)) joined.push(p);
  return joined.length === keep.size ? out : [...keep].sort((a, b) => a - b).slice(1).map((b, i, l) => [P[i ? l[i - 1] : 0], P[b]]);
}

/** The faces of a profile, each with the normals [out, up] of its two edges. */
const strips = (groups) => groups.flatMap((g) => {
  const flat = g.slice(1).map((q, i) => { const p = g[i], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(p[1] - q[1]) / l, (q[0] - p[0]) / l]; });
  const at = (i) => { const a = flat[max(0, i - 1)], b = flat[min(flat.length - 1, i)], x = a[0] + b[0], y = a[1] + b[1], l = hypot(x, y) || 1; return [x / l, y / l]; };
  return flat.map((_, i) => ({ p: g[i], q: g[i + 1], n: at(i), m: at(i + 1) }));
});

/**
 * Draws a profile along the wall. runs: [{x0, x1, w}], w how far the wall stands out; it is mitred round each step.
 * left, right: whether that end turns back to the wall (its foremost edge then stands at the end); else it is cut square.
 */
function course(f, groups, runs, s, left = false, right = false) {
  groups = plainer(groups, f.mid ? 0.022 : f.high ? 0.012 : [0.0025, 0.004, 0.006, 0.008][rough]);
  const list = strips(groups), D = min(max(...groups.flat().map((p) => p[0])), (runs.at(-1).x1 - runs[0].x0) / 2), last = runs.length - 1;
  const inset = (p) => D - lim(p[0], 0, D);
  runs.forEach((r, i) => {
    const prev = runs[i - 1], next = runs[i + 1];
    const L = (p) => (prev ? r.x0 + (r.w > prev.w ? -1 : 1) * max(0, p[0]) : r.x0 + (left ? inset(p) : 0));
    const R = (p) => (next ? r.x1 + (r.w > next.w ? 1 : -1) * max(0, p[0]) : r.x1 - (right ? inset(p) : 0));
    for (const { p, q, n, m } of list) {
      face(f, [L(p), p[1], r.w + p[0]], [R(p), p[1], r.w + p[0]], [R(q), q[1], r.w + q[0]], [L(q), q[1], r.w + q[0]], s, [0, n[1], n[0]], [0, n[1], n[0]], [0, m[1], m[0]], [0, m[1], m[0]]);
      const side = (X, way, foot) => face(f, [X(p), p[1], foot(p)], [X(p), p[1], r.w + p[0]], [X(q), q[1], r.w + q[0]], [X(q), q[1], foot(q)], s, [way * n[0], n[1], 0], [way * n[0], n[1], 0], [way * m[0], m[1], 0], [way * m[0], m[1], 0]);
      if (prev && r.w > prev.w) side(L, -1, (k) => prev.w + k[0]);
      if (next && r.w > next.w) side(R, 1, (k) => next.w + k[0]);
      if (!i && left) side(L, -1, (k) => r.w + min(0, k[0]));
      if (i === last && right) side(R, 1, (k) => r.w + min(0, k[0]));
    }
    if (!i && !left) cap(f, groups, r.x0, r.w, -1, s);
    if (i === last && !right) cap(f, groups, r.x1, r.w, 1, s);
  });
}

/** The cut end of a profile: level slices, right for profiles without deep hollows. */
function cap(f, groups, x, w, way, s) {
  const pts = groups.flatMap((g, i) => (i ? g.slice(1) : g));
  for (let i = 0; i + 1 < pts.length; i++) {
    const [d, h] = pts[i], [e, k] = pts[i + 1];
    if (h - k > 1e-5) f.quad([x, h, w], [x, h, w + d], [x, k, w + e], [x, k, w], s, [way, 0, 0]);
  }
}

const TOP = [[0, 1], [1, 0.975]];
const CROWN = [...TOP, [1, 0.92], [0.8, 0.76, 'R'], [0.77, 0.76], [0.77, 0.73], [0.74, 0.73], [0.74, 0.55], [0.7, 0.55], [0.7, 0.565], [0.66, 0.565], [0.66, 0.55]];
const PROFILES = {
  moulded: [...CROWN, [0.42, 0.55], [0.3, 0.4, 'V'], [0.27, 0.4], [0.27, 0.36], [0.22, 0.36], [0.22, 0.2], [0.07, 0.05, 'S'], [0.05, 0.05], [0.05, 0], [0, 0]],
  dentils: [...CROWN, [0.5, 0.55], [0.42, 0.48, 'V'], [0.26, 0.48], [0.26, 0.24], [0.3, 0.24], [0.3, 0.2], [0.24, 0.2], [0.06, 0.05, 'S'], [0.04, 0.05], [0.04, 0], [0, 0]],
  corona: [...TOP, [1, 0.94], [0.86, 0.8, 'R'], [0.84, 0.8], [0.84, 0.77], [0.8, 0.77], [0.8, 0.63], [0.77, 0.63], [0.77, 0.64], [0.73, 0.64], [0.73, 0.63], [0.2, 0.63], [0.07, 0.56, 'V'], [0.04, 0.56], [0.04, 0.53], [0, 0.53]],
  plain: [[0, 1], [1, 0.97], [1, 0.42], [0.95, 0.42], [0.95, 0.44], [0.9, 0.44], [0.9, 0.42], [0.45, 0.42], [0.45, 0], [0, 0]],
  slab: [[0, 1], [0.97, 1], [1, 0.95], [1, 0], [0.92, 0], [0.92, 0.04], [0.86, 0.04], [0.86, 0], [0, 0]],
  string: [[0, 1], [0.95, 0.95], [1, 0.9], [1, 0.62], [0.86, 0.62], [0.35, 0.16, 'V'], [0.25, 0.16], [0.25, 0], [0, 0]],
  thin: [[0, 1], [0.8, 1], [1, 0.8], [1, 0.12], [0.88, 0], [0, 0]],
  coping: [[-1, 1], [0.4, 1], [1, 0.8], [1, 0.3], [0.85, 0.3], [0.3, 0, 'V'], [0, 0]],
  base: [[0, 1], [0.6, 1], [0.6, 0.88], [0.72, 0.88], [0.72, 0.62, 'O'], [0.78, 0.62], [0.78, 0.52], [0.86, 0.52], [0.86, 0.36, 'O'], [1, 0.36], [1, 0], [0, 0]],
  abacus: [[0, 1], [1, 1], [1, 0.6], [0.92, 0.6], [0.74, 0, 'V'], [0, 0]],
  neck: [[0, 1], [0.7, 1], [0.7, 0, 'O'], [0, 0]],
};

// ------------------------------------------------ where there is room
const over = (q, h0, h1) => q.h0 < h1 - 0.02 && q.h1 > h0 + 0.02;
const rim = (q) => (q.surround && q.surround.style !== 'none' ? q.surround.w ?? 0.12 : 0);

/** The width an opening takes between two heights; narrower high up under an arch. */
function reach(q, h0) {
  const w = rim(q), full = [q.x0 - w, q.x1 + w];
  if (!q.head || q.head === 'flat' || w) return full;
  const line = opening(q), xs = line.filter((p) => p[1] >= h0).map((p) => p[0]);
  line.slice(1).forEach((b, i) => { const a = line[i]; if ((a[1] - h0) * (b[1] - h0) < 0) xs.push(mix(a[0], b[0], (h0 - a[1]) / (b[1] - a[1]))); });
  return xs.length ? [min(...xs), max(...xs)] : full;
}

/** The stretches of x0..x1 that no opening crosses between h0 and h1. */
function spans(c, x0, x1, h0, h1) {
  let list = [[max(x0, c.x0), min(x1, c.x1)]];
  for (const q of [...c.windows, ...c.ground]) {
    if (!over(q, h0, h1)) continue;
    const [a, b] = reach(q, h0);
    list = list.flatMap(([p, r]) => (b <= p || a >= r ? [[p, r]] : [[p, a], [b, r]])).filter(([p, r]) => r - p > 0.03);
  }
  return list;
}

/** Cuts a box down to the largest part that stands clear of the openings; null if little is left. */
function clear(c, t, keep = 0.3) {
  let b = { ...t };
  const area = (k) => max(0, k.x1 - k.x0) * max(0, k.h1 - k.h0), all = area(b);
  for (const q of [...c.windows, ...c.ground]) {
    const w = rim(q), a = { x0: q.x0 - w, x1: q.x1 + w, h0: q.h0, h1: q.h1 + w };
    if (a.x0 >= b.x1 - 0.005 || a.x1 <= b.x0 + 0.005 || !over(a, b.h0, b.h1)) continue;
    b = [{ ...b, x1: a.x0 }, { ...b, x0: a.x1 }, { ...b, h1: a.h0 }, { ...b, h0: a.h1 }].reduce((m, k) => (area(k) > area(m) ? k : m));
  }
  return area(b) > all * keep ? b : null;
}

/** The wall behind x0..x1 in stretches that stand out alike. */
function runsOf(c, x0, x1, ...hs) {
  const xs = [x0, x1, ...c.bands.flatMap((b) => [b.x0, b.x1])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b), out = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    if (xs[i + 1] - xs[i] < 0.01) continue;
    const w = max(...hs.map((h) => c.outAt((xs[i] + xs[i + 1]) / 2, h))), l = out.at(-1);
    if (l && abs(l.w - w) < 0.012) { l.x1 = xs[i + 1]; l.w = max(l.w, w); } else out.push({ x0: xs[i], x1: xs[i + 1], w });
  }
  if (out.length) { out[0].x0 = x0; out.at(-1).x1 = x1; }
  return out;
}

const ALONG = ['cornice', 'string', 'pilaster', 'parapet', 'balustrade', 'slab_edge', 'quoins'];
/** Whether an end of a trim stands free, so that it turns back to the wall. */
const free = (c, t, x) => x > c.x0 + 0.06 && x < c.x1 - 0.06 && !c.trims.some((o) => o !== t.self && ALONG.includes(o.type) && o.x0 - 0.06 < x && o.x1 + 0.06 > x && over(o, t.h0, t.h1));

/** A profile over the whole width of a trim, broken at openings between low and high. */
function along(f, c, t, groups, s, low = t.h0, high = t.h1) {
  for (const [x0, x1] of spans(c, t.x0, t.x1, low, high)) {
    const runs = runsOf(c, x0, x1, t.h0 - 0.03, (t.h0 + t.h1) / 2);
    if (runs.length) course(f, groups, runs, s, x0 <= t.x0 && free(c, t, x0), x1 >= t.x1 && free(c, t, x1));
  }
}
const wallAt = (c, t) => c.outAt((t.x0 + t.x1) / 2, (t.h0 + t.h1) / 2);
const evenly = (x0, x1, pitch, least = 1) => { const n = max(least, round((x1 - x0) / pitch)), p = (x1 - x0) / n; return range(n, (i) => x0 + p * (i + 0.5)); };

// ------------------------------------------------ carved shapes
/** A smooth skin over fn(u, v) -> [x, y, z]; it faces the street. */
function sheet(fn, nu, nv) {
  const p = [], n = [], t = [], W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(fn(i / nu, j / nv)); n.push([0, 0, 0]); }
  let front = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * W + i;
    for (const k of [[a, a + 1, a + W + 1], [a, a + W + 1, a + W]]) {
      const [q, r, s] = k.map((v) => p[v]), u = r.map((v, d) => v - q[d]), v = s.map((g, d) => g - q[d]);
      const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (hypot(...m) < 1e-10) continue;
      front += m[2]; t.push(k);
      for (const g of k) for (let d = 0; d < 3; d++) n[g][d] += m[d];
    }
  }
  // Where the skin closes on itself both edges share a normal.
  const seam = {};
  p.forEach((q, i) => { const key = q.map((v) => round(v * 2e4)).join(), o = seam[key]; if (o) { o.push(i); } else seam[key] = [i]; });
  for (const g of Object.values(seam)) if (g.length > 1) { const m = [0, 1, 2].map((d) => g.reduce((a, i) => a + n[i][d], 0)); for (const i of g) n[i] = m; }
  const way = front < 0 ? -1 : 1;
  return { p, t, n: n.map((m) => { const l = hypot(...m); return l < 1e-12 ? [0, 0, 1] : m.map((v) => v / l * way); }) };
}
/** 0 to 3: how coarsely round things are made; a richly carved house gets by with fewer faces. */
let rough = 0;
const less = (n, least = 2) => max(least, round(n * [1, 0.66, 0.45, 0.34][rough]));
const kept = new Map();
const cached = (key, make) => { const k = key + rough; if (!kept.has(k)) kept.set(k, make()); return kept.get(k); };

/** Puts a carved shape on the wall, scaled by k = [x, y, z] and turned by `turn`. */
function put(f, g, x, h, o, s, k = [1, 1, 1], turn = 0) {
  const c = cos(turn), d = sin(turn);
  const P = g.p.map(([a, b, z]) => { const p = a * k[0], q = b * k[1]; return [x + p * c - q * d, h + p * d + q * c, o + z * k[2]]; });
  const N = g.n.map(([a, b, z]) => { const p = a / k[0], q = b / k[1], r = z / k[2], l = hypot(p, q, r); return [(p * c - q * d) / l, (p * d + q * c) / l, r / l]; });
  for (const t of g.t) f.tri(...t.map((i) => P[i]), s, t.map((i) => N[i]));
}

/** A round band lying on the wall along path(t) -> [x, y, lift], `thick(t)` wide each side and `high` times that deep; closed at its ends unless it is a ring. */
function vine(path, thick, n, m = 3, high = 1, ring = false) {
  n = less(n, min(n, 4)); m = less(m, min(m, 2));
  const c = ring ? 0 : 1;
  return sheet((i, v) => {
    const k = round(i * (n + 2 * c)) - c, u = lim(k / n, 0, 1), e = 1e-3, [x, y, z = 0] = path(u), a = path(max(0, u - e)), b = path(min(1, u + e)), l = hypot(b[0] - a[0], b[1] - a[1]) || 1, r = k < 0 || k > n ? 0 : thick(u), w = PI * v;
    return [x - (b[1] - a[1]) / l * cos(w) * r, y + (b[0] - a[0]) / l * cos(w) * r, z + sin(w) * r * high];
  }, n + 2 * c, m);
}
/** Turned on a lathe, front half only. line: [[r, y], ...] */
const turned = (line, m = 6, wide = PI) => sheet((u, v) => { const [r, y] = line[round(v * (line.length - 1))], w = (u - 0.5) * wide; return [sin(w) * r, y, cos(w) * r]; }, m, line.length - 1);
/** Spiral of radius 1 that sets off at its top and winds inwards; the eye is a button. */
const volute = (n = 19) => cached(`volute${n}`, () => vine((t) => { const w = PI / 2 - t * PI * [3.4, 3, 2.6, 2.3][rough], r = 0.84 * (1 - t) ** 1.15 + 0.1 * t; return [cos(w) * r, sin(w) * r, 0.12 * t]; }, (t) => 0.17 - 0.03 * t, [n, max(n, 19), max(n, 23), 21][rough], 3, 2.2));
const button = () => cached('button', () => sheet((u, v) => { const w = 2 * PI * u, b = PI / 2 * v; return [cos(w) * cos(b), sin(w) * cos(b), sin(b)]; }, less(8, 6), less(3)));
/** Acanthus leaf, 1 high and 1 wide, its tip curling outwards. */
const leaf = () => cached('leaf', () => sheet((u, v) => {
  const a = u * 2 - 1, w = 0.5 * sin(PI * (0.2 + 0.72 * v)) ** 0.7 * (1 + 0.1 * cos(v * PI * 6)) * (v > 0.95 ? 0.45 : 1);
  return [a * w, v < 0.99 ? v * 1.04 : 0.93, 0.25 + 0.75 * v ** 2.2 + (1 - abs(a)) * 0.22 - abs(a) * 0.22];
}, 2 * less(2, 1), less(5, 3)));
const feather = () => cached('feather', () => sheet((u, v) => { const a = u * 2 - 1; return [a * 0.5 * sin(PI * (0.08 + 0.92 * v)) ** 0.8, v, (1 - a * a) * sin(PI * (0.12 + 0.8 * v)) - 0.02]; }, 2 * less(2, 1), less(4, rough > 2 ? 2 : 3)));

/** Console seen from the side, in a box of 1 by 1: roll above, S down to a small roll. */
const CONSOLE = [[0.88, 1], [0.98, 0.93], [1, 0.82], [0.95, 0.71], [0.83, 0.64], [0.67, 0.58], [0.54, 0.49], [0.46, 0.37], [0.43, 0.24], [0.4, 0.11], [0.3, 0.02], [0.16, 0], [0, 0.07]];
function console_(f, x0, x1, h0, h1, o, out, s, rich = false) {
  const H = h1 - h0, w = x1 - x0, line = (k) => [CONSOLE.filter((_, i) => i % [1, 2, 2, 3][rough] === 0).map(([d, h]) => [d * out * k + (k > 1 ? 0.002 : 0), h0 + h * H])];
  const strip = (g, a, b) => { for (const { p, q, n, m } of strips(g)) face(f, [a, p[1], o + p[0]], [b, p[1], o + p[0]], [b, q[1], o + q[0]], [a, q[1], o + q[0]], s, [0, n[1], n[0]], [0, n[1], n[0]], [0, m[1], m[0]], [0, m[1], m[0]]); cap(f, g, a, o, -1, s); cap(f, g, b, o, 1, s); };
  strip(line(1), x0, x1);
  if (!rich || rough > 1) return;
  if (!rough) strip(line(1.07), x0 + w * 0.32, x1 - w * 0.32);
  // the eyes of the rolls, on both cheeks
  for (const [d, h, r] of [[0.76, 0.81, 0.15], [0.24, 0.17, 0.11]]) for (const way of [-1, 1]) {
    const R = r * min(out, H), e = w * 0.07, x = way < 0 ? x0 : x1, at = (i, k) => [x + way * (k ? e : 0), h0 + h * H + sin(i * PI / 4) * R * (k ? 0.8 : 1), o + d * out + cos(i * PI / 4) * R * (k ? 0.8 : 1)];
    for (let i = 0; i < 8; i++) { f.quad(at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), s, [way * 0.3, sin((i + 0.5) * PI / 4), cos((i + 0.5) * PI / 4)]); f.tri([x + way * e * 1.5, h0 + h * H, o + d * out], at(i, 1), at(i + 1, 1), s, [way, 0, 0]); }
  }
}

/** A block whose front edges are bevelled down by b. */
function boss(f, x0, x1, h0, h1, o0, o1, b, s) {
  const A = [[x0, h0], [x1, h0], [x1, h1], [x0, h1]], B = [[x0 + b, h0 + b], [x1 - b, h0 + b], [x1 - b, h1 - b], [x0 + b, h1 - b]], N = [[0, -1], [1, 0], [0, 1], [-1, 0]], m = max(o0, o1 - b);
  f.quad(...B.map((p) => [...p, o1]), s, [0, 0, 1]);
  N.forEach((n, i) => { const j = (i + 1) % 4; f.quad([...A[i], m], [...A[j], m], [...B[j], o1], [...B[i], o1], s, [...n, 1]); if (m > o0 + 0.002) f.quad([...A[i], o0], [...A[j], o0], [...A[j], m], [...A[i], m], s, [...n, 0]); });
}

/** A frame round a box with mitred corners. steps: [[inwards, out], ...] from the outer edge. */
function frame(f, t, steps, o, s) {
  for (let i = 0; i + 1 < steps.length; i++) {
    const at = ([d, k]) => [[t.x0 + d, t.h0 + d, o + k], [t.x1 - d, t.h0 + d, o + k], [t.x1 - d, t.h1 - d, o + k], [t.x0 + d, t.h1 - d, o + k]], A = at(steps[i]), B = at(steps[i + 1]);
    const rise = steps[i + 1][1] - steps[i][1], run = steps[i + 1][0] - steps[i][0];
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach((n, k) => { const j = (k + 1) % 4; f.quad(A[k], A[j], B[j], B[k], s, [n[0] * rise, n[1] * rise, run + 1e-6]); });
  }
}

// ------------------------------------------------ roofs' edges
/** Curved roof tiles from the wall (back, hb) down to the edge (o, h). */
function tiles(f, x0, x1, back, hb, o, h, s) {
  const xs = evenly(x0, x1, 0.215), p = (x1 - x0) / xs.length, r = p * 0.4, l = hypot(o - back, hb - h), so = (o - back) / l, sh = (h - hb) / l;
  const tone = [0.86, 0.95, 1.03, 1.12].map((k) => shade(s, k)), clay = shade(s, 0.42), lime = { m: 'plain', t: [186, 172, 152] }, n = [4, 3, 3, 3][rough];
  // up: hump over the joint; else the gutter between two humps
  const half = (x, up, c, d) => {
    const w = (i) => PI * i / n, y = up ? 0.045 : 0.08, g = up ? 1 : -0.62, R = up ? r : p * 0.36;
    const at = (i, k, e) => [x - cos(w(i)) * (R - e), hb + sh * k + y + sin(w(i)) * (R - e) * g, back + so * k], N = (i) => { const a = -cos(w(i)), b = sin(w(i)) * (up ? 1 : -1); return [a, b * so, -b * sh]; };
    for (let i = 0; i < n; i++) {
      face(f, at(i, 0, 0), at(i, d, 0), at(i + 1, d, 0), at(i + 1, 0, 0), c, N(i), N(i), N(i + 1), N(i + 1));
      if (rough < 2) f.quad(at(i, d, 0), at(i + 1, d, 0), at(i + 1, d, 0.017), at(i, d, 0.017), c, [0, 0, 1]);
      if (up && i) f.tri(at(0, d - 0.05, 0.01), at(i, d - 0.05, 0.01), at(i + 1, d - 0.05, 0.01), f.dice(x, 5) < 0.6 ? lime : clay, [0, 0, 1]);
    }
  };
  xs.forEach((x, i) => {
    half(x, true, tone[floor(f.dice(x, 1) * 4)], l - f.dice(x, 2) * 0.025);
    if (i) half(x - p / 2, false, tone[floor(f.dice(x, 3) * 4)], l + 0.035 + f.dice(x, 4) * 0.02);
  });
  f.quad([x0, hb + 0.04, back], [x1, hb + 0.04, back], [x1, h + 0.05, o - 0.06], [x0, h + 0.05, o - 0.06], clay, [0, 1, 0.3]);
}

function eavesWood(f, c, t, s) {
  const wood = s.m === 'roof_tile' || !t.skin ? skin(TIMBER) : s, clay = skin(s.m === 'roof_tile' ? s : TILE), w = wallAt(c, t), H = t.h1 - t.h0, out = max(0.2, t.out);
  const cover = min(0.13, H * 0.35), fall = min(out * 0.32, H * 0.4), beam = lim(H - cover - fall, 0.07, 0.17), hb = t.h1 - cover, h = hb - fall, o = w + out;
  tiles(f, t.x0, t.x1, w - 0.04, hb, o, h, clay);
  // boards under the tiles, each lapping over the next
  const across = { ...wood, turn: wood.turn ? 0 : 1, lin: undefined };
  const lying = t.panelSkin ? skin(t.panelSkin) : across, dark = shade(lying, 0.9), n = t.panelSkin ? 1 : max(2, round(out / 0.16)), at = (k) => hb - fall * k;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, g = 0.012;
    f.quad([t.x0, at(a), w + (out - 0.07) * a], [t.x1, at(a), w + (out - 0.07) * a], [t.x1, at(b) - g, w + (out - 0.07) * b], [t.x0, at(b) - g, w + (out - 0.07) * b], i % 2 ? dark : lying, [0, -1, 0]);
    f.quad([t.x0, at(b) - g, w + (out - 0.07) * b], [t.x1, at(b) - g, w + (out - 0.07) * b], [t.x1, at(b), w + (out - 0.07) * b], [t.x0, at(b), w + (out - 0.07) * b], dark, [0, 0, 1]);
  }
  f.quad([t.x0, h - 0.012, o - 0.07], [t.x1, h - 0.012, o - 0.07], [t.x1, h + 0.05, o - 0.06], [t.x0, h + 0.05, o - 0.06], lying, [0, 0, 1]);
  for (const [x, k] of [[t.x0, -1], [t.x1, 1]]) f.quad([x, hb + 0.05, w], [x, h + 0.05, o - 0.06], [x, h - 0.012, o - 0.07], [x, hb - 0.012, w], lying, [k, 0, 0]);
  // rafters with carved tails
  const xs = evenly(t.x0 + 0.05, t.x1 - 0.05, t.rafterPitch > 0 ? max(0.2, t.rafterPitch) : 0.52), e = 0.045, L = out - 0.13;
  if (t.panelSkin && t.panelLines) {
    const ink = skin(t.panelLines), depth = out - 0.07;
    const point = (x, d) => [x, at(d / depth) - 0.012 * d / depth - 0.004, w + d];
    const stripe = (a, b, u, v) => f.quad(point(a, u), point(b, u), point(b, v), point(a, v), ink, [0, -1, 0]);
    for (let i = 1; i < xs.length; i++) {
      for (const [margin, width] of [[0.065, 0.035], [0.16, 0.016]]) {
        const a = xs[i - 1] + e + margin, b = xs[i] - e - margin, end = depth - margin;
        if (b - a <= 2 * width || end - margin <= 2 * width) continue;
        stripe(a, b, margin, margin + width);
        stripe(a, b, end - width, end);
        stripe(a, a + width, margin + width, end - width);
        stripe(b - width, b, margin + width, end - width);
      }
    }
  }
  const tail = [[1, 0], [1, 0.3], [0.955, 0.42], [0.93, 0.62], [0.87, 0.72], [0.82, 0.95], [0.76, 1], [0, 1]].map(([d, k]) => [d * L, at(d * L / out) - k * beam - 0.004]);
  const low = strips([tail.slice(0, 2), tail.slice(1, 7), tail.slice(6)]);
  for (const x of xs) {
    const tone = 0.86 + 0.2 * f.dice(x, 7), q = shade(wood, tone), cheek = shade(across, tone);
    for (const { p, q: r, n: a, m: b } of low) face(f, [x - e, p[1], w + p[0]], [x + e, p[1], w + p[0]], [x + e, r[1], w + r[0]], [x - e, r[1], w + r[0]], q, [0, a[1], a[0]], [0, a[1], a[0]], [0, b[1], b[0]], [0, b[1], b[0]]);
    const top = (d) => at(d / out) + 0.01;
    for (const way of [-1, 1]) for (let i = 0; i + 1 < tail.length; i++) { const [d, k] = tail[i], [g, m] = tail[i + 1]; if (d - g > 1e-4) f.quad([x + way * e, top(d), w + d], [x + way * e, k, w + d], [x + way * e, m, w + g], [x + way * e, top(g), w + g], cheek, [way, 0, 0]); }
  }
  const foot = hb - beam - 0.03;
  if (foot - t.h0 > 0.05) along(f, c, { ...t, h1: foot }, mould(PROFILES.string, min(0.07, out * 0.2), max(t.h0, foot - 0.16), min(0.16, foot - t.h0)), t.skin ? shade(skin(c.skinAt(t.x0 + 0.1, t.h0 - 0.05)), 1.06) : s);
}

function eavesTile(f, c, t, s) {
  const clay = skin(['roof_tile', 'brick_red', 'brick_thin'].includes(s.m) ? s : TILE), own = t.skin && !['roof_tile', 'brick_red', 'brick_thin'].includes(s.m), lime = own ? s : shade(skin(c.skinAt((t.x0 + t.x1) / 2, t.h0 - 0.05)), 1.08), w = wallAt(c, t), H = t.h1 - t.h0;
  const cover = min(0.16, H * 0.4), fall = min(t.out * 0.22, H * 0.15), room = H - cover - fall, n = lim(round(room / 0.13), 1, 4), row = room / n, slab = min(0.032, row * 0.3);
  for (let i = 0; i < n; i++) {
    const h = t.h0 + row * i, d = t.out * 0.9 * (i + 1) / n, r = row - slab, xs = evenly(t.x0, t.x1, lim(r * 2.3, 0.17, 0.3)), p = (t.x1 - t.x0) / xs.length, R = p * 0.46, o = w + d - 0.015;
    f.box(t.x0, t.x1, h + r, h + row, w, w + d, i % 2 ? shade(clay, 0.92) : clay);
    // tile mouths set in mortar; from below one sees the hollow
    const back = o - min(0.05, t.out / n * 0.6);
    f.box(t.x0, t.x1, h, h + r, w, back, lime, 't');
    for (const x of xs) {
      const q = shade(clay, 0.88 + 0.26 * f.dice(x, i)), N = rough ? 3 : 4, at = (k, e, z) => [x - cos(PI * k / N) * (R - e), h + sin(PI * k / N) * (r - e * 0.8), z];
      for (let k = 0; k < N; k++) {
        const m = [-cos(PI * (k + 0.5) / N), sin(PI * (k + 0.5) / N), 0];
        f.quad(at(k, 0, o), at(k + 1, 0, o), at(k + 1, 0.018, o), at(k, 0.018, o), q, [0, 0, 1]);
        f.quad(at(k, 0.018, o), at(k + 1, 0.018, o), at(k + 1, 0.018, back), at(k, 0.018, back), q, m.map((v) => -v));
      }
    }
  }
  const h = t.h1 - cover;
  tiles(f, t.x0, t.x1, w - 0.04, h, w + t.out + 0.05, h - fall, clay);
  for (const [x, k] of [[t.x0, -1], [t.x1, 1]]) f.tri([x, h + 0.03, w], [x, h - fall, w], [x, h - fall, w + t.out], lime, [k, 0, 0]);
  f.quad([t.x0, h - fall + 0.035, w + t.out], [t.x1, h - fall + 0.035, w + t.out], [t.x1, h - fall, w + t.out * 0.9], [t.x0, h - fall, w + t.out * 0.9], lime, [0, -0.3, 1]);
}

function brickCorbels(f, c, t, s) {
  const w = wallAt(c, t), H = t.h1 - t.h0, out = t.out, B = 0.065, dark = shade(s, 0.86), light = shade(s, 1.08);
  // a head of plain courses, one of them set on edge
  const head = H < 0.4 ? H * 0.45 : lim(H * 0.38, 0.2, 0.4), hc = t.h1 - head, n = max(2, round(head / B / 1.2)), k = head / n, body = w + out * 0.62;
  for (let i = 0; i < n; i++) {
    const h = hc + k * i, o = w + out * mix(0.72, 1, i / (n - 1 || 1));
    if (i === 1 && n > 2) {
      f.box(t.x0, t.x1, h, h + k, w, o - 0.05, dark, 'tb');
      for (const x of evenly(t.x0, t.x1, 0.16)) f.box(x - 0.045, x + 0.045, h, h + k, o - 0.05, o, light, 'tb');
      f.box(t.x0, t.x1, h + k - 0.004, h + k, w, o, s, 't');
    } else f.box(t.x0, t.x1, h, h + k, w, o, i === n - 1 ? light : s);
  }
  const tall = hc - t.h0, xs = evenly(t.x0, t.x1, lim(tall * 1.15, 0.36, 0.7)), p = (t.x1 - t.x0) / xs.length, e = min(0.075, p * 0.16);
  const r = p / 2 - e, arch = tall > r + 0.12, foot = arch ? hc - r - min(0.06, tall * 0.1) : hc;
  const feet = arch ? range(xs.length + 1, (i) => t.x0 + p * i) : xs;
  if (arch) for (const x of xs) {
    const m = 6, at = (i) => [x - cos(PI * i / m) * r, foot + sin(PI * i / m) * r], up = (i) => [i === 0 ? x - r : i === m ? x + r : at(i)[0], hc];
    for (let i = 0; i < m; i++) {
      const a = at(i), b = at(i + 1), g = (j) => [cos(PI * j / m), -sin(PI * j / m), 0];
      f.quad([...a, body], [...b, body], [...up(i + 1), body], [...up(i), body], s, [0, 0, 1]);
      face(f, [...a, body], [...b, body], [...b, w], [...a, w], dark, g(i), g(i + 1), g(i + 1), g(i));
      // the ring of the arch
      const z = 0.018, ring = (j) => [x - cos(PI * j / m) * min(r + 0.05, p / 2), foot + sin(PI * j / m) * min(r + 0.05, hc - foot - 0.01)];
      f.quad([...a, body + z], [...b, body + z], [...ring(i + 1), body + z], [...ring(i), body + z], i % 2 ? light : dark, [0, 0, 1]);
      f.quad([...a, body + z], [...b, body + z], [...b, body], [...a, body], dark, g(i + 0.5));
    }
  }
  const steps = lim(round((foot - t.h0) / B / 1.3), 2, 5), sh = (foot - t.h0) / steps, stop = arch ? body : w + out * 0.7;
  feet.forEach((x, i) => {
    const a = max(x - e, t.x0), b = min(x + e, t.x1);
    if (arch) f.quad([a, foot, body], [b, foot, body], [b, hc, body], [a, hc, body], s, [0, 0, 1]);
    for (let j = 0; j < steps; j++) f.box(a, b, t.h0 + sh * j, t.h0 + sh * (j + 1), w, mix(w, stop, (j + 1) / steps), (i + j) % 2 ? s : light, 't');
  });
  if (arch) for (const [x, way] of [[t.x0, -1], [t.x1, 1]]) f.quad([x, foot, w], [x, foot, body], [x, hc, body], [x, hc, w], s, [way, 0, 0]);
}

// ------------------------------------------------ the trims
function cornice(f, c, t, s) {
  const H = t.h1 - t.h0, style = t.style || 'moulded', mid = [t.h0 + H * 0.45, t.h0 + H * 0.55];
  if (style === 'eaves_wood') return eavesWood(f, c, t, s);
  if (style === 'eaves_tile') return eavesTile(f, c, t, s);
  if (style === 'brick_corbels') return brickCorbels(f, c, t, s);
  if (style === 'moulded') return along(f, c, t, mould(PROFILES.moulded, t.out, t.h0, H), s, ...mid);
  if (style === 'dentils') {
    along(f, c, t, mould(PROFILES.dentils, t.out, t.h0, H), s, ...mid);
    const a = t.h0 + H * 0.26, b = t.h0 + H * 0.48, pitch = lim((b - a) * 1.25, 0.09, 0.24) * (rough > 2 ? 1.35 : 1), D = t.out;
    for (const [x0, x1] of spans(c, t.x0, t.x1, ...mid)) for (const r of runsOf(c, x0, x1, t.h0 - 0.03, mid[0])) {
      const l = r.x0 <= t.x0 && free(c, t, t.x0) ? D * 0.62 : 0, m = r.x1 >= t.x1 && free(c, t, t.x1) ? D * 0.62 : 0;
      for (const x of evenly(r.x0 + l, r.x1 - m, pitch)) f.box(x - pitch * 0.3, x + pitch * 0.3, a, b, r.w + D * 0.26, r.w + D * 0.44, s, rough > 2 ? 'tr' : 't');
    }
    return;
  }
  if (style === 'brackets') {
    const g = mould(PROFILES.corona, t.out, t.h0, H), h1 = t.h0 + H * 0.63, h0 = t.h0 + H * 0.08, D = t.out, pitch = lim((h1 - h0) * (rough > 2 ? 1.4 : 1.1), 0.36, 0.95);
    along(f, c, t, g, s, t.h1 - 0.05, t.h1);
    along(f, c, t, mould([[0, 1], [0.7, 1], [1, 0.8], [1, 0.5], [0.3, 0, 'V'], [0, 0]], min(0.06, D * 0.18), t.h0, H * 0.08), s);
    const holes = [...c.windows, ...c.ground].filter((q) => over(q, h0, h1));
    for (const r of runsOf(c, max(t.x0, c.x0), min(t.x1, c.x1), t.h0 - 0.03, mid[0])) {
      const l = r.x0 <= t.x0 && free(c, t, t.x0) ? D * 0.2 : 0, m = r.x1 >= t.x1 && free(c, t, t.x1) ? D * 0.2 : 0, xs = evenly(r.x0 + l, r.x1 - m, pitch), w = min(0.2, (xs[1] - xs[0] || r.x1 - r.x0) * 0.32) / 2;
      const rich = xs.length < 24 && w > 0.055;
      for (const x of xs) if (!holes.some((q) => x + w > q.x0 - rim(q) && x - w < q.x1 + rim(q))) console_(f, x - w, x + w, h0, h1, r.w, D * 0.7, s, rich);
    }
    return;
  }
  along(f, c, t, mould(H > 0.36 ? PROFILES.plain : PROFILES.slab, t.out, t.h0, H), s, ...mid);
}

function plinth(f, c, t, s) {
  const H = t.h1 - t.h0, b = min(t.out * 0.8, H * 0.15) / H;
  along(f, c, t, mould([[0, 1], [0.25, 1], [1, 1 - b], [1, 0], [0, 0]], t.out, t.h0, H), s);
}

/** A flat front from x0 to x1 with n round-ended flutes cut into it. */
function flutes(f, x0, x1, h0, h1, o, deep, s) {
  const n = lim(round((x1 - x0) / [0.085, 0.085, 0.12, 0.14][rough]), 2, 7), p = (x1 - x0) / (n + 0.3), r = p * 0.36, m = rough ? 2 : 4, deeps = rough ? 1 : 2, a = h0 + r * 1.6, b = h1 - r * 1.6, Q = (x, h, z = o) => [x, h, z], F = [0, 0, 1];
  let edge = x0;
  for (let i = 0; i < n; i++) {
    const x = x0 + p * (i + 0.65), A = (k) => PI * k / m, at = (k) => [x - cos(A(k)) * r, o - sin(A(k)) * deep], N = (k) => { const u = cos(A(k)) * deep, v = sin(A(k)) * r, l = hypot(u, v); return [u / l, 0, v / l]; };
    f.quad(Q(edge, h0), Q(x - r, h0), Q(x - r, h1), Q(edge, h1), s, F);
    edge = x + r;
    for (let k = 0; k < m; k++) face(f, Q(at(k)[0], a, at(k)[1]), Q(at(k + 1)[0], a, at(k + 1)[1]), Q(at(k + 1)[0], b, at(k + 1)[1]), Q(at(k)[0], b, at(k)[1]), s, N(k), N(k + 1), N(k + 1), N(k));
    if (rough > 1) {   // square ends
      for (const [h, end, up] of [[b, h1, 1], [a, h0, -1]]) { f.quad(Q(x - r, h), Q(x + r, h), Q(x + r, end), Q(x - r, end), s, F); f.tri(Q(x - r, h), Q(x + r, h), Q(x, h, o - deep), s, [0, -up, 0]); }
      continue;
    }
    for (const [h, end, up] of [[b, h1, 1], [a, h0, -1]]) for (let k = 0; k < m; k++) {
      const rimAt = (j) => Q(x - cos(A(j)) * r, h + up * sin(A(j)) * r), bowl = (j, l) => { const q = A(j), e = PI / 2 * l / deeps; return Q(x - cos(q) * r * cos(e), h + up * sin(q) * r * cos(e), o - sin(e) * deep); };
      f.quad(rimAt(k), rimAt(k + 1), Q(x - cos(A(k + 1)) * r, end), Q(x - cos(A(k)) * r, end), s, F);
      for (let l = 0; l < deeps; l++) f.quad(bowl(k, l), bowl(k + 1, l), bowl(k + 1, l + 1), bowl(k, l + 1), s, [cos(A(k + 0.5)), -up * sin(A(k + 0.5)), 0.6]);
      // the wedge between the round of the groove and its bowl
      if (k < m / 2) { const j = m - k; f.quad(Q(at(k)[0], h, at(k)[1]), Q(at(k + 1)[0], h, at(k + 1)[1]), Q(at(j - 1)[0], h, at(j - 1)[1]), Q(at(j)[0], h, at(j)[1]), s, F); }
    }
  }
  f.quad(Q(edge, h0), Q(x1, h0), Q(x1, h1), Q(edge, h1), s, F);
}

function capital(f, x0, x1, h0, h1, o, out, s) {
  const w = x1 - x0, m = (x0 + x1) / 2, H = h1 - h0, D = out, ab = H * 0.17, r = min(w * 0.2, H * 0.2), top = h1 - ab;
  const wide = (k) => [{ x0: x0 - k, x1: x1 + k, w: o }];
  course(f, mould(PROFILES.abacus, D + w * 0.16, top, ab), wide(w * 0.14), s, true, true);
  f.box(x0 + w * 0.05, x1 - w * 0.05, h0, top, o, o + D * 0.9, s, 'tb');
  course(f, mould(PROFILES.neck, D + 0.016, h0, H * 0.07, 2), wide(0.012), s, true, true);
  const foot = h0 + H * 0.07, tall = top - foot;
  if (H > w * 0.55) for (const [n, k, z] of rough > 1 ? [[3, 0.75, 1]] : [[4, 0.78, 0.9], [3, 0.48, 1]]) for (let i = 0; i < n; i++) put(f, leaf(), m + (i - (n - 1) / 2) * w * 0.92 / n, foot, o + D * 0.72, s, [w * 1.02 / n, tall * k, w * 0.17 * z]);
  for (const way of [-1, 1]) {
    const x = m + way * (w / 2 + w * 0.08 - r * 0.75), h = top - r * 0.98, z = o + D * 0.9 + w * 0.05;
    put(f, volute(13), x, h, z, s, [way * r, r, r * 0.7]);
    put(f, cached('disc', () => sheet((u, v) => { const a = 2 * PI * u, b = [[1, 0], [1, 1], [0, 1]][round(v * 2)]; return [cos(a) * b[0], sin(a) * b[0], b[1]]; }, less(10, 7), 2)), x, h, o, s, [r * 0.93, r * 0.93, z - o]);
    put(f, button(), x, h, z, s, [r * 0.22, r * 0.22, r * 0.5]);
  }
  put(f, vineBar(), m, top - r * 0.3, o + D * 0.9, s, [w * 0.36, r * 0.55, w * 0.1]);
  put(f, button(), m, top + ab * 0.35, o + D + w * 0.12, s, [w * 0.1, w * 0.1, w * 0.07]);
}
const vineBar = () => cached('bar', () => vine((t) => [t * 2 - 1, 0], () => 0.5, 1, 3, 2));

function pilaster(f, c, t, s) {
  const b = clear(c, t);
  if (!b) return;
  const { x0, x1, h0, h1 } = b, w = x1 - x0, H = h1 - h0, o = wallAt(c, b), out = t.out, style = t.style || 'plain', rich = /capital|ionic|corinth/.test(style), cut = /flute/.test(style) || (rich && w > 0.3);
  if (t.flare > 0) {
    const steps = !f.fine ? 3 : f.mid ? 5 : 10;
    const curve = range(steps + 1, i => {
      const u = 1 - i / steps;
      return [o + out + t.flare * u ** 3, h0 + H * u];
    });
    f.profile([[o, h1], ...curve, [o, h0]], x0, x1, s);
    return;
  }
  if (!f.fine || style === 'plain' || w < 0.12) { f.box(x0, x1, h0, h1, o, o + out, s); return; }
  const base = H > 1.4 ? min(w * 0.5, H * 0.09) : 0, head = rich ? min(w * 1.05, H * 0.22) : base ? min(w * 0.36, H * 0.07) : 0, a = h0 + base, e = h1 - head, m = w * 0.07;
  if (base) course(f, mould(PROFILES.base, out + m, h0, base, 2), [{ x0: x0 - m, x1: x1 + m, w: o }], s, true, true);
  if (rich) capital(f, x0, x1, e, h1, o, out, s);
  else if (head) {
    course(f, mould(PROFILES.abacus, out + m, h1 - head * 0.55, head * 0.55), [{ x0: x0 - m, x1: x1 + m, w: o }], s, true, true);
    course(f, mould(PROFILES.neck, out + 0.018, e, head * 0.16, 2), [{ x0: x0 - 0.018, x1: x1 + 0.018, w: o }], s, true, true);
    f.box(x0, x1, e, h1 - head * 0.5, o, o + out, s, 'tb');
  }
  if (!cut) { f.box(x0, x1, a, e, o, o + out, s); return; }
  f.box(x0, x1, a, e, o, o + out, s, 'f');
  flutes(f, x0, x1, a, e, o + out, min(out * 0.75, w * 0.09), s);
}

function quoins(f, c, t, s) {
  const both = t.x1 - t.x0 > 2, W = both ? 0.62 : t.x1 - t.x0, n = max(1, round((t.h1 - t.h0) / 0.36)), H = (t.h1 - t.h0) / n, g = 0.012;
  const sides = both ? [[t.x0, 1], [t.x1, -1]] : [t.x0 - c.x0 <= c.x1 - t.x1 ? [t.x0, 1] : [t.x1, -1]];
  for (const [x, way] of sides) for (let i = 0; i < n; i++) {
    const l = W * (i % 2 ? 0.62 : 1), h0 = t.h0 + H * i + g / 2, h1 = h0 + H - g, a = way > 0 ? x : x - l, q = clear(c, { x0: a, x1: a + l, h0, h1 }, 0.35), o = c.outAt(x + way * l / 2, h0 + H / 2);
    if (q) boss(f, q.x0, q.x1, q.h0, q.h1, o, o + t.out, min(0.025, t.out * 0.7), shade(s, 0.95 + 0.1 * f.dice(x, i)));
  }
}

function panel(f, c, t, s) {
  const b = clear(c, t);
  if (!b) return;
  const o = wallAt(c, b), D = lim(t.out, 0.02, 0.12), m = lim(min(b.x1 - b.x0, b.h1 - b.h0) * 0.16, 0.025, 0.1), field = shade(t.skin ? s : skin(c.skinAt((b.x0 + b.x1) / 2, (b.h0 + b.h1) / 2)), t.style === 'raised' ? 1.03 : 0.93);
  const round_ = (d0, z0, d1, z1, up) => range(rough > 1 ? 1 : 3, (i) => { const k = rough > 1 ? 1 : 3; const w = PI / 2 * (i + 1) / k; return up ? [mix(d0, d1, 1 - cos(w)), mix(z0, z1, sin(w))] : [mix(d0, d1, sin(w)), mix(z0, z1, 1 - cos(w))]; });
  let line;
  if (t.style === 'raised') line = [[0, 0], [0, D * 0.35], [m * 0.3, D * 0.35], ...round_(m * 0.3, D * 0.35, m, D, true)];
  else line = [[0, 0], [0, D * 0.6], [m * 0.2, D * 0.6], [m * 0.2, D], [m * 0.5, D], ...round_(m * 0.5, D, m * 0.9, D * 0.25, false), [m * 0.9, 0.006], [m, 0.006]];
  frame(f, b, line, o, s);
  const z = line.at(-1)[1], i = { x0: b.x0 + m, x1: b.x1 - m, h0: b.h0 + m, h1: b.h1 - m };
  f.quad([i.x0, i.h0, o + z], [i.x1, i.h0, o + z], [i.x1, i.h1, o + z], [i.x0, i.h1, o + z], field, [0, 0, 1]);
  // an inner bead makes the larger ones richer
  if (rough < 3 && t.style !== 'raised' && min(i.x1 - i.x0, i.h1 - i.h0) > 0.3) { const e = m * 0.7; frame(f, { x0: i.x0 + e, x1: i.x1 - e, h0: i.h0 + e, h1: i.h1 - e }, [[0, z], [0.008, z + D * 0.3], [0.02, z + D * 0.3], [0.028, z]], o, s); }
}

const RELIEFS = {
  /** A swag of leaves and fruit between two knots, with hanging ends. */
  garland(f, x, h, W, H, o, D, s) {
    const n = max(1, round(W / (H * 2.4))), w = W / n, tail = H * 0.55;
    range(n, (i) => {
      const m = x - W / 2 + w * (i + 0.5), a = w / 2 - H * 0.09, y = (t) => H * 0.36 - (1 - (t * 2 - 1) ** 2) * H * 0.62, thick = (t) => H * (0.055 + 0.085 * sin(PI * t)) * (1 + 0.1 * cos(t * PI * 18));
      put(f, vine((t) => [(t * 2 - 1) * a, y(t)], thick, 18, 4, D * 0.62 / (H * 0.14)), m, h, o, s);
      for (let j = 0; j < 9; j += rough > 1 ? 2 : 1) {
        const t = (j + 0.7) / 9.4, slope = (y(t + 0.01) - y(t - 0.01)) / (0.04 * a), way = (rough > 1 ? j / 2 : j) % 2 ? 1 : -1;
        put(f, feather(), m + (t * 2 - 1) * a, h + y(t), o + D * 0.35 * sin(PI * t), s, [H * 0.13, H * 0.25, D * 0.45], Math.atan(slope) - PI / 2 + (t < 0.5 ? 0 : PI) + way * 0.75);
        if (j % 2 === 0 && rough < 2) put(f, button(), m + (t * 2 - 1) * a, h + y(t) - H * 0.02, o + D * 0.5 * sin(PI * t), s, [H * 0.055, H * 0.055, D * 0.42]);
      }
    });
    range(n + 1, (i) => {
      const m = x + lim(-W / 2 + w * i, -W / 2 + H * 0.12, W / 2 - H * 0.12);
      for (const way of [-1, 1]) put(f, vine((t) => [way * H * (0.02 + 0.05 * sin(t * 5)), -t * tail], (t) => H * (0.028 + 0.03 * t), 6, 2, 0.6), m, h + H * 0.36, o, s, [1, 1, D / H * 4]);
      put(f, rose(5), m, h + H * 0.37, o, s, [H * 0.12, H * 0.12, D * 0.8]);
    });
  },

  /** Arms on a cartouche: a domed shield between rolled scrolls, a leaf crown above and a sprig below. */
  shield(f, x, h, W, H, o, D, s) {
    const k = min(W / 0.95, H), a = k * 0.27, b = k * 0.36;
    const edge = (u) => { const w = 2 * PI * u, y = sin(w), q = abs(cos(w)) ** 0.55 * Math.sign(cos(w)); return y > 0 ? [q, min(1, y * 1.5) * 0.8 + 0.06 * cos(w * 2) * y] : [q * (1 + y * 0.12), y * 1.05]; };
    put(f, cached('shield', () => sheet((u, v) => { const [p, q] = edge(u), r = [1.12, 1.12, 1, 0.94, 0.9, 0.5, 0][round(v * 6)], z = [0, 0.4, 0.55, 0.5, 0.42, 0.66, 0.74][round(v * 6)]; return [p * r, q * r, z]; }, 8 * less(3), 6)), x, h, o, s, [a, b, D]);
    for (const q of [-0.42, 0, 0.42]) put(f, vine((t) => [q * a, mix(0.62, -0.72 + abs(q) * 0.4, t) * b], () => a * 0.09, 5, 2, 1), x, h, o + D * 0.62, s, [1, 1, D * 0.2 / (a * 0.09)]);
    for (const way of [-1, 1]) {
      put(f, volute(19), x + way * a * 1.12, h + b * 0.92, o, s, [-way * k * 0.12, k * 0.12, D * 1.6]);
      put(f, volute(19), x + way * a * 0.98, h - b * 0.76, o, s, [way * k * 0.1, -k * 0.1, D * 1.5]);
      put(f, vine((t) => [way * a * (1.12 + 0.24 * sin(t * PI)), mix(0.75, -0.62, t) * b], (t) => k * (0.018 + 0.03 * sin(PI * t)), 9, 3, D * 0.6 / (k * 0.048)), x, h, o, s);
      for (const [r, g, l] of [[0.6, 0.2, 0.2], [1.15, -0.25, 0.17]]) put(f, feather(), x + way * a * 1.3, h + b * g, o, s, [k * 0.09, k * l, D * 0.7], -way * r);
      put(f, feather(), x, h - b * 1.02, o, s, [k * 0.09, k * 0.2, D * 0.7], PI - way * 0.95);
    }
    for (const w of [-0.9, 0.9, -0.45, 0.45, 0]) put(f, feather(), x + w * -a * 0.3, h + b * 0.92, o + D * 0.1, s, [k * 0.1, k * (0.2 - abs(w) * 0.05), D * 0.85], w);
    put(f, button(), x, h + b * 0.95, o + D * 0.2, s, [k * 0.05, k * 0.05, D * 0.8]);
  },

  /** Tall boxes get a draped standing figure, others a head among leaves. */
  figure(f, x, h, W, H, o, D, s) {
    const head = (x, y, r, z) => {
      put(f, cached('head', () => sheet((u, v) => {
        const a = (u - 0.5) * PI * 1.15, b = (v - 0.5) * PI, q = cos(b) ** 0.8, y = sin(b), nose = Math.exp(-((a / 0.2) ** 2)) * (y < 0.12 && y > -0.3 ? 0.2 * (0.35 - y) / 0.6 : 0), eye = 0.1 * Math.exp(-(((abs(a) - 0.36) / 0.2) ** 2) - ((y - 0.12) / 0.13) ** 2), lips = 0.07 * Math.exp(-((a / 0.3) ** 2) - ((y + 0.45) / 0.08) ** 2);
        return [sin(a) * q * (y < 0 ? 0.74 + y * 0.1 : 0.76), y, cos(a) * q * 0.85 + nose - eye + lips];
      }, less(14, 7), less(14, 7))), x, y, z, s, [r, r, r]);
      put(f, cached('hair', () => vine((t) => { const w = mix(-0.25, PI + 0.25, t); return [cos(w) * 0.78, 0.18 + sin(w) * 0.78]; }, (t) => 0.24 * (1 + 0.16 * cos(t * PI * 12)), 16, 3, 2.6)), x, y, z, s, [r, r, r]);
    };
    if (H < W * 1.5) {
      const k = min(W / 1.3, H), r = k * 0.26;
      for (let i = 0; i < 11; i += rough > 2 ? 2 : 1) { const w = (i - 5) * 0.5; put(f, feather(), x - sin(w) * r * 0.7, h + cos(w) * r * 0.75, o, s, [k * 0.16, k * (0.27 + 0.05 * (i % 2)), D * 0.6], w); }
      for (const way of [-1, 1]) put(f, volute(19), x + way * k * 0.32, h - k * 0.32, o, s, [way * k * 0.13, k * 0.13, D * 1.3]);
      head(x, h, r, o + D * 0.2);
      return;
    }
    const k = H, y = h - H / 2, z = min(1.6, max(0.7, D / (k * 0.1)));
    f.box(x - k * 0.16, x + k * 0.16, y, y + k * 0.05, o, o + k * 0.13 * z, s);
    // robe: hips, waist, chest and shoulders, with folds that fade upwards
    const body = [[0.05, 0.13], [0.12, 0.115], [0.25, 0.11], [0.4, 0.108], [0.5, 0.108], [0.58, 0.088], [0.63, 0.08], [0.7, 0.1], [0.76, 0.112], [0.8, 0.108], [0.83, 0.07], [0.85, 0.035], [0.9, 0.034]];
    put(f, cached('robe', () => sheet((u, v) => {
      const i = v * (body.length - 1), [q, r] = body[round(i)], a = (u - 0.5) * PI * 1.1, fold = q < 0.6 ? 0.012 * (1 - q / 0.75) * cos(a * 9 + q * 5) : q < 0.8 ? 0.004 * cos(a * 7 - q * 40) : 0;
      return [sin(a) * (r + fold), q, cos(a) * (r * (q > 0.66 && q < 0.8 ? 0.82 : 0.72) + fold * 1.6)];
    }, less(20, 12), 12)), x, y, o, s, [k, k, k * z]);
    for (const way of [-1, 1]) put(f, vine((t) => { const p = [[0.105, 0.785], [0.145, 0.66], [0.125, 0.56], [0.03, 0.6]], i = min(2, floor(t * 3)), g = t * 3 - i; return [way * mix(p[i][0], p[i + 1][0], g) * k, mix(p[i][1], p[i + 1][1], way > 0 ? g : g * (i === 2 ? 2.2 : 1)) * k, k * z * mix(0.02, 0.085, t)]; }, (t) => k * mix(0.034, 0.02, t), 9, 4, 1.1), x, y, o, s);
    put(f, vine((t) => [mix(-0.1, 0.1, t) * k, mix(0.8, 0.42, t) * k, k * z * mix(0.06, 0.075, sin(PI * t))], (t) => k * 0.022, 8, 3, 1.2), x, y, o, s);
    head(x, y + k * 0.94, k * 0.062, o + k * 0.04 * z);
  },

  rosette(f, x, h, W, H, o, D, s) {
    const r = min(W, H) / 2;
    put(f, cached('ring', () => vine((t) => [cos(t * 2 * PI) * 0.9, sin(t * 2 * PI) * 0.9], () => 0.1, [28, 30, 40, 48][rough], 4, 5, true)), x, h, o, s, [r, r, D]);
    put(f, rose(8), x, h, o, s, [r * 0.76, r * 0.76, D * 0.95]);
  },

  /** Two S-scrolls that spring from a palmette. */
  scroll(f, x, h, W, H, o, D, s) {
    if (H > W * 1.3) return climber(f, x, h, W, H, o, D, s);
    const a = W / 2, r = min(H * 0.4, a * 0.42), q = r * 0.62;
    for (const way of [-1, 1]) {
      const X = way * (a - r * 1.02), x1 = way * q * 1.3;
      put(f, volute(22), x + X, h + H * 0.02, o, s, [-way * r, r, D * 1.9]);
      put(f, vine((t) => { const u = t * t * (3 - 2 * t); return [mix(X, x1, t), mix(H * 0.02 + r * 0.84, -H * 0.32, u)]; }, (t) => r * mix(0.17, 0.12, t), 9, 3, D * 0.42 / (r * 0.17)), x, h, o, s);
      put(f, volute(16), x + x1, h - H * 0.32 + q * 0.62, o, s, [way * q * 0.74, -q * 0.74, D * 1.5]);
      for (const [p, w, l] of [[0.45, 0.35, 0.36], [0.62, 1.0, 0.3], [0.3, 2.5, 0.3]].slice(0, rough > 2 ? 1 : 3)) { const u = p * p * (3 - 2 * p); put(f, feather(), x + mix(X, x1, p), h + mix(H * 0.02 + r * 0.84, -H * 0.32, u), o, s, [H * 0.15, H * l, D * 0.6], -way * w); }
    }
    for (const w of [-1.15, 1.15, -0.6, 0.6, 0]) put(f, feather(), x, h - H * 0.12, o + D * 0.1 * (1.2 - abs(w)), s, [H * 0.16, H * (0.6 - abs(w) * 0.12), D * 0.85], w);
    put(f, button(), x, h - H * 0.13, o + D * 0.2, s, [H * 0.09, H * 0.09, D * 0.8]);
  },

  /** A running scroll between two fillets. */
  frieze(f, x, h, W, H, o, D, s) {
    const e = H * 0.07, x0 = x - W / 2, x1 = x + W / 2;
    f.box(x0, x1, h + H / 2 - e, h + H / 2, o, o + D * 0.6, s); f.box(x0, x1, h - H / 2, h - H / 2 + e, o, o + D * 0.6, s);
    if (H < 0.3) {   // too low for scrolls: a row of leaves and beads
      for (const [i, q] of evenly(x0, x1, H * 0.62).entries()) {
        if (i % 2) put(f, bead(), q, h, o, s, [H * 0.13, H * 0.13, D]);
        else put(f, bud(), q, h - H * 0.36, o, s, [H * 0.6, H * 0.72, D]);
      }
      return;
    }
    const n = lim(round(W / (H * 0.95)), 1, 18), p = W / n, r = min(H * 0.31, p * 0.34);
    range(n, (i) => {
      const m = x0 + p * (i + 0.5), up = i % 2 ? -1 : 1;
      put(f, volute(17), m, h, o, s, [-r, up * r, D * 1.8]);
      if (i < n - 1) put(f, vine((t) => [mix(0, p, t), up * r * 0.84 * cos(PI * t) * (1 + 0.1 * sin(PI * t))], () => r * 0.15, 7, 2, D * 0.4 / (r * 0.15)), m, h, o, s);
      if (i < n - 1) put(f, feather(), m + p * 0.42, h + up * r * 0.25, o, s, [r * 0.55, r * 1.05, D * 0.65], up > 0 ? -0.5 : PI + 0.5);
      if (i < n - 1) put(f, feather(), m + p * 0.55, h - up * r * 0.2, o, s, [r * 0.45, r * 0.9, D * 0.6], up > 0 ? PI - 0.5 : 0.5);
    });
  },
};
const bead = () => cached('bead', () => sheet((u, v) => { const w = 2 * PI * u; return [cos(w) * (1 - v), sin(w) * (1 - v), v]; }, 6, 1));
const bud = () => cached('bud', () => sheet((u, v) => { const a = u * 2 - 1; return [a * 0.5 * [0.35, 1, 0][round(v * 2)], [0, 0.45, 1][round(v * 2)], (1 - abs(a)) * [0.5, 1, 0.1][round(v * 2)]]; }, 2, 2));

/** A stem that winds upwards through a tall box, a scroll in every bend. */
function climber(f, x, h, W, H, o, D, s) {
  const n = max(2, round(H / W / 0.62)), p = H / n, r = min(W * 0.27, p * 0.36), a = W / 2 - r * 1.1, foot = h - H / 2;
  put(f, vine((t) => [a * 0.75 * sin(t * PI * n), t * H * 0.96], () => W * 0.035, n * 5, 2, D * 0.5 / (W * 0.035)), x, foot, o, s);
  range(n, (i) => {
    const way = i % 2 ? 1 : -1, y = foot + p * (i + 0.5);
    put(f, volute(16), x + way * a, y, o, s, [way * r, r, D * 1.8]);
    put(f, vine((t) => [way * a * mix(-0.75, 1, t), r * 0.84 * sin(t * PI / 2)], (t) => mix(W * 0.03, r * 0.17, t), 6, 2, D * 0.4 / (r * 0.17)), x, y, o, s);
    put(f, feather(), x - way * a * 0.5, y + p * 0.05, o, s, [r * 0.6, r * 1.2, D * 0.8], way * 0.6);
  });
  put(f, feather(), x, h + H / 2 - r * 1.3, o, s, [r * 0.7, r * 1.3, D * 0.9]);
}
const rose = (n) => cached(`rose${n}`, () => sheet((u, v) => {
  const a = 2 * PI * u, lobe = abs(cos(a * n / 2)), i = round(v * 5), r = [1, 0.96, 0.62, 0.32, 0.24, 0][i], z = [0, 0.5, 0.78, 0.42, 0.85, 1][i];
  return [cos(a) * r * (i < 2 ? 0.74 + 0.26 * lobe ** 0.6 : 1), sin(a) * r * (i < 2 ? 0.74 + 0.26 * lobe ** 0.6 : 1), z - (i > 0 && i < 3 ? (1 - lobe) * 0.32 : 0)];
}, n * [4, 4, 2, 2][rough], rough > 2 ? 3 : 5));

function relief(f, c, t, s) {
  const o = wallAt(c, t) - 0.002, D = lim(t.out, 0.01, 0.14);
  const g = Object.create(f), all = [], lo = [1e9, 1e9], hi = [-1e9, -1e9];
  g.tri = (a, b, c, k, n) => { all.push([[a, b, c], k, n]); for (const q of [a, b, c]) for (const d of [0, 1]) { lo[d] = min(lo[d], q[d]); hi[d] = max(hi[d], q[d]); } };
  (RELIEFS[t.style] || RELIEFS.rosette)(g, (t.x0 + t.x1) / 2, (t.h0 + t.h1) / 2, t.x1 - t.x0, t.h1 - t.h0, o, D, s);
  // whatever sticks out of the box is drawn in
  const from = [max(lo[0], t.x0), max(lo[1], t.h0)], k = [(min(hi[0], t.x1) - from[0]) / (hi[0] - lo[0]), (min(hi[1], t.h1) - from[1]) / (hi[1] - lo[1])];
  const place = (q) => [from[0] + (q[0] - lo[0]) * k[0], from[1] + (q[1] - lo[1]) * k[1], q[2]], lean = (n) => { const v = [n[0] / k[0], n[1] / k[1], n[2]], l = hypot(...v) || 1; return v.map((c) => c / l); };
  for (const [q, c, n] of all) f.tri(...q.map(place), c, n && (typeof n[0] === 'number' ? lean(n) : n.map(lean)));
}

function bracket(f, c, t, s) {
  const o = wallAt(c, t), H = t.h1 - t.h0, a = min(0.07, H * 0.14), m = min(0.025, (t.x1 - t.x0) * 0.15);
  course(f, mould(PROFILES.abacus, t.out, t.h1 - a, a), [{ x0: t.x0, x1: t.x1, w: o }], s, true, true);
  console_(f, t.x0 + m, t.x1 - m, t.h0, t.h1 - a, o, t.out * 0.9, s, t.x1 - t.x0 > 0.09);
}

/** A row of short stretches on or above the wall: does the wall stand behind it? */
const backed = (c, t) => (t.h0 + t.h1) / 2 < c.top;

function parapet(f, c, t, s) {
  const o = wallAt(c, t), H = t.h1 - t.h0, k = lim(H * 0.16, 0.05, 0.13), d = min(t.out, 0.06), behind = backed(c, t) ? 0 : -0.24;
  f.box(t.x0, t.x1, t.h0, t.h1 - k, o + behind, o + d, s, 't');
  course(f, mould(PROFILES.coping, max(t.out - d, 0.05), t.h1 - k, k), [{ x0: t.x0, x1: t.x1, w: o + d }], shade(s, 1.05));
  if (behind) f.box(t.x0, t.x1, t.h1 - k, t.h1 - 0.002, o + behind, o + d * 0.9, s, 'fb');
}

const BALUSTER = [[0.42, 0], [0.42, 0.07], [0.26, 0.1], [0.3, 0.14], [0.5, 0.27], [0.47, 0.38], [0.25, 0.58], [0.2, 0.74], [0.32, 0.8], [0.22, 0.85], [0.42, 0.91], [0.42, 1]];
function balustrade(f, c, t, s) {
  const H = t.h1 - t.h0, wall = backed(c, t), o = wallAt(c, t), low = lim(H * 0.13, 0.06, 0.16), high = lim(H * 0.15, 0.07, 0.16), a = t.h0 + low, b = t.h1 - high, tall = b - a;
  const thick = lim(H * 0.24, 0.12, 0.24), front = o + (wall ? thick * 0.75 : t.out), back = wall ? o : front - thick, mid = wall ? o + thick * 0.3 : front - thick / 2;
  const L = t.x1 - t.x0, n = max(1, round(L / 2.4)), pier = min(lim(H * 0.32, 0.18, 0.34), L * 0.2), step = (L - pier) / n;
  f.box(t.x0, t.x1, t.h0, a, back, front, s, wall ? '' : 'b');
  course(f, mould(PROFILES.coping, 0.045, b, high), [{ x0: t.x0, x1: t.x1, w: front }], s);
  f.quad([t.x0, b, back], [t.x1, b, back], [t.x1, b, front], [t.x0, b, front], s, [0, -1, 0]);
  if (!wall) f.box(t.x0, t.x1, b, t.h1 - 0.002, back, front - 0.045, s, 'fb');
  else f.quad([t.x0, a, o + 0.008], [t.x1, a, o + 0.008], [t.x1, b, o + 0.008], [t.x0, b, o + 0.008], shade(s, 0.42), [0, 0, 1]);
  const pitch = lim(tall * 0.36, 0.15, 0.3), g = cached('baluster', () => turned(rough ? BALUSTER.filter((_, i) => !(rough > 2 ? [1, 2, 3, 5, 6, 9, 10] : [1, 3, 5, 9, 10]).includes(i)) : BALUSTER, [6, 4, 3, 3][rough], PI * 1.15)), r = min(pitch * 0.78, thick * 0.85);
  for (let i = 0; i <= n; i++) {
    const x = t.x0 + step * i;
    f.box(x, x + pier, a, b, back, front + 0.02, s, 'tb');
    f.box(x, x + pier, t.h0, a, front, front + 0.02, s);
    course(f, mould(PROFILES.coping, 0.05, b, high + 0.03), [{ x0: x - 0.01, x1: x + pier + 0.01, w: front + 0.02 }], s);
    if (!rough && min(pier, tall) > 0.2) frame(f, { x0: x + 0.05, x1: x + pier - 0.05, h0: a + 0.05, h1: b - 0.05 }, [[0, 0], [0.008, 0.012], [0.02, 0.012], [0.028, 0]], front + 0.02, s);
    if (i < n) for (const q of evenly(x + pier + 0.02, x + step - 0.02, pitch)) put(f, g, q, a, mid, s, [r, tall, r]);
  }
}

function pediment(f, c, t, s) {
  const o = c.outAt((t.x0 + t.x1) / 2, t.h0 + 0.02), H = t.h1 - t.h0, W = t.x1 - t.x0, m = (t.x0 + t.x1) / 2, curved = /curve|round|segment|arch/.test(t.style || ''), D = t.out, stop = /broken/.test(t.style || '') ? 0.68 : 1;
  const hb = lim(H * 0.24, 0.05, 0.3), base = t.h0 + hb, rise = H - hb, a = W / 2, up = t.h1 > c.top ? -0.12 : 0;
  course(f, mould(PROFILES.moulded, D, t.h0, hb, 2), [{ x0: t.x0, x1: t.x1, w: o }], s, true, true);
  // Sloping cornice: every line of its profile runs from where it meets the level one to the ridge.
  const R = (a * a + rise * rise) / (2 * rise), top = min(hb * 0.85, rise * 0.55), k = hypot(1, rise / a), n = curved ? less(8, 5) : 1;
  const at = (d, way, u) => {
    if (curved) { const r = R - d, w = Math.acos(lim((R - rise) / r, -1, 1)) * (1 - u); return [m + way * sin(w) * r, base - (R - rise) + cos(w) * r]; }
    const e = rise - d * k, p = a * e / rise * (1 - u); return [m + way * p, base + e * u];
  };
  const dir = (way, u) => { if (!curved) return [way * rise / a / k, 1 / k]; const w = Math.asin(min(1, a / R)) * (1 - u); return [way * sin(w), cos(w)]; };
  const g = strips(mould([[up / D, 1], [0.97, 1], [0.97, 0.9], [0.78, 0.66, 'R'], [0.72, 0.66], [0.72, 0.38], [0.4, 0.38], [0.2, 0.1, 'V'], [0.12, 0.1], [0.12, 0], [0.02, 0]], D, 0, 1, 2));
  for (const way of [-1, 1]) for (let i = 0; i < n; i++) for (const { p, q, n: v, m: w } of g) {
    const u = i / n * stop, u1 = (i + 1) / n * stop, P = (e, t_) => [...at((1 - e[1]) * top, way, t_), o + e[0]], N = (e, t_) => { const d = dir(way, t_); return [d[0] * e[1], d[1] * e[1], e[0]]; };
    face(f, P(p, u), P(p, u1), P(q, u1), P(q, u), s, N(v, u), N(v, u1), N(w, u1), N(w, u));
    if (stop < 1 && i === n - 1) f.quad(P(p, u1), P(q, u1), P([0, q[1]], u1), P([0, p[1]], u1), s, [-way, 0.2, 0]);
  }
  const line = range(n + 1, (i) => at(top * 0.98, -1, i / n * stop)), rest = range(n + (stop < 1 ? 1 : 0), (i) => at(top * 0.98, 1, stop < 1 ? (1 - i / n) * stop : 1 - (i + 1) / n));
  f.plate([...line, ...rest].reverse(), o + 0.02, shade(s, 0.96));
  if (stop < 1) RELIEFS.rosette(f, m, base + rise * 0.55, rise * 0.8, rise * 0.8, o + 0.018, min(0.1, D * 0.6), s);
  else if (!curved && rise > 0.55) RELIEFS.rosette(f, m, base + (rise - top) * 0.42, (rise - top) * 0.55, (rise - top) * 0.55, o + 0.018, min(0.08, D * 0.5), s);
}

function joint(f, c, t, s) {
  const dark = shade(t.skin ? s : skin(c.skinAt((t.x0 + t.x1) / 2, (t.h0 + t.h1) / 2)), t.skin ? 0.8 : 0.5), z = 0.007;
  if (t.h1 - t.h0 > t.x1 - t.x0) { const b = clear(c, t); if (b) { const o = wallAt(c, b) + z; f.quad([b.x0, b.h0, o], [b.x1, b.h0, o], [b.x1, b.h1, o], [b.x0, b.h1, o], dark, [0, 0, 1]); } return; }
  const k = rough > 2 ? t.h0 : mix(t.h0, t.h1, 0.3), light = shade(dark, 1.5);
  for (const [a, b] of spans(c, t.x0, t.x1, t.h0, t.h1)) for (const { x0, x1, w } of runsOf(c, a, b, (t.h0 + t.h1) / 2)) {
    f.quad([x0, k, w + z], [x1, k, w + z], [x1, t.h1, w + z], [x0, t.h1, w + z], dark, [0, 0, 1]);
    if (k > t.h0) f.quad([x0, t.h0, w + z], [x1, t.h0, w + z], [x1, k, w + z], [x0, k, w + z], light, [0, 1, 1]);
  }
}

const KINDS = {
  cornice, plinth, pilaster, quoins, panel, relief, bracket, parapet, balustrade, pediment, joint,
  string: (f, c, t, s) => along(f, c, t, mould(t.style === 'plain' || t.h1 - t.h0 < (rough > 2 ? 0.14 : 0.07) ? PROFILES.thin : PROFILES.string, t.out, t.h0, t.h1 - t.h0), s),
  slab_edge: (f, c, t, s) => along(f, c, t, mould(PROFILES.slab, t.out, t.h0, t.h1 - t.h0), s),
};
const OUT = { cornice: 0.4, string: 0.07, plinth: 0.05, pilaster: 0.08, quoins: 0.035, panel: 0.035, relief: 0.07, bracket: 0.25, parapet: 0.06, balustrade: 0.05, pediment: 0.2, slab_edge: 0.05, joint: 0 };

/** Seen from afar only what stands out or throws a shadow counts. */
function plainly(f, c, t, s) {
  const H = t.h1 - t.h0, w = wallAt(c, t);
  if (/^eaves/.test(t.style || '')) { f.profile([[w, t.h1], [w + t.out, t.h1 - H * 0.35], [w + t.out, t.h1 - H * 0.55], [w, t.h0 + H * 0.3]], t.x0, t.x1, t.style === 'eaves_wood' && t.skin && s.m !== 'roof_tile' ? s : skin(TILE)); return; }
  if (t.type === 'cornice') f.profile([[w, t.h1], [w + t.out, t.h1], [w + t.out, t.h1 - H * 0.4], [w + t.out * 0.2, t.h0], [w, t.h0]], t.x0, t.x1, s);
  else if (t.type === 'parapet' || t.type === 'balustrade') f.box(t.x0, t.x1, t.h0, t.h1, backed(c, t) ? w : w - 0.2, w + t.out, s);
  else if (t.type === 'pediment') f.plate(/curve|round|segment|arch/.test(t.style || '') ? range(7, (i) => [(t.x0 + t.x1) / 2 + cos(PI * i / 6) * (t.x1 - t.x0) / 2, t.h0 + sin(PI * i / 6) * H]) : [[t.x0, t.h0], [t.x1, t.h0], [(t.x0 + t.x1) / 2, t.h1]], w + t.out * 0.6, s, t.out * 0.6);
  else if (t.type === 'pilaster' && (t.flare > 0 || t.x1 - t.x0 > 0.3)) pilaster(f, c, t, s);
  else if (['string', 'slab_edge', 'plinth'].includes(t.type) && H > 0.22) for (const [a, b] of spans(c, t.x0, t.x1, t.h0, t.h1)) f.box(a, b, t.h0, t.h1, w, w + t.out, s);
}

/** Mouldings, cornices and carved ornament of a section; made again more coarsely when they take too many faces. */
export function trims(f, section) {
  const part = f.yard.parts.solid, was = part.layer.length, most = max(1800, 12 * (section.x1 - section.x0) * section.top);
  for (rough = f.mid ? 3 : 0; rough < 4; rough++) {
    make(f, section);
    if (!f.fine || rough === 3 || (part.layer.length - was) / 3 <= most) break;
    const now = part.layer.length;
    for (const list of Object.values(part)) list.length = list.length / now * was;
  }
  rough = 0;
}

function make(f, section) {
  const level = rough;
  for (const raw of section.trims) {
    const t = { ...raw, x0: raw.x0 ?? section.x0, x1: raw.x1 ?? section.x1, out: raw.out || OUT[raw.type] || 0.05, self: raw };
    if (raw.type === 'gable') { const P = raw.points || []; t.h0 = raw.h0 ?? section.top; t.h1 = raw.h1 ?? Math.max(t.h0 + 0.5, ...P.map((p) => p[1])); if (P.length) { t.x0 = raw.x0 ?? P[0][0]; t.x1 = raw.x1 ?? P.at(-1)[0]; } t.out = raw.out ?? 0; }
    t.h0 ??= 0; t.h1 ??= t.h0 + 0.2;
    if (t.x1 - t.x0 < 0.01 || t.h1 - t.h0 < 0.004) continue;
    const s = raw.skin ? skin(raw.skin, 'stucco_smooth') : shade(skin(section.skinAt((t.x0 + t.x1) / 2, min((t.h0 + t.h1) / 2, section.top - 0.01)), 'stucco_smooth'), 1.08);
    rough = max(0, level - (!f.mid && level < 3 && t.type === 'relief' && (t.h0 < 7 || t.x1 - t.x0 > 1.6) ? 1 : 0));   // carving near the eye stays finer
    const high = f.fine && !f.mid && t.h0 > 9; if (high) { rough = max(rough, t.type === 'relief' && t.x1 - t.x0 > 1.6 ? 2 : 3); f.high = true; }
    if (MORE_TRIMS[t.type]) MORE_TRIMS[t.type](f, section, t, s, rough); else if (f.fine) (KINDS[t.type] || KINDS.string)(f, section, t, s); else plainly(f, section, t, s);
    f.high = false;
  }
  rough = level;
}
