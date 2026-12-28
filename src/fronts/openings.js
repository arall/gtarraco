import * as THREE from 'three';
import { opening, shade, skin } from './core.js';
import { fanGrille, leaded } from './more.js';
import { shopSeed } from './materials.js';

// Lines run with the outside on their right: openings from the right foot over the head to the left foot,
// balconies seen from above from the wall at the right, round the front, to the wall at the left.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const DARK = { m: 'plain', t: [26, 24, 22] }, ROOM = { m: 'plain', t: [66, 60, 54] };

/** 0 to 3: how sparingly a section is made; its outlines stay, what is round or carved gets fewer faces. */
let thrift = 0;
const LIMIT = 20;
const less = (n, least = 2) => Math.max(least, Math.round(n * [1, 0.7, 0.5, 0.36][thrift])), levels = new WeakMap();

/** Counts the faces of all openings of a section beforehand and finds the finest making that stays under about 20 a square metre. */
function saving(f, c) {
  if (!f.fine) return 0;
  if (f.mid) return 3;
  if (!levels.has(c)) {
    const most = Math.max(1600, LIMIT * (c.x1 - c.x0) * (c.top || 0));
    for (thrift = 0; thrift < 3; thrift++) {
      let n = 0;
      const g = Object.create(f);
      g.tri = () => { n++; }; g.glass = g.clear = g.mesh = () => { n += 2; };
      allWindows(g, c); allBalconies(g, c);
      if (n <= most) break;
    }
    levels.set(c, thrift);
  }
  return levels.get(c);
}
export function windows(f, c) { thrift = saving(f, c); allWindows(f, c); thrift = 0; }
export function balconies(f, c) { thrift = saving(f, c); allBalconies(f, c); thrift = 0; }

// ------------------------------------------------ geometry
const tidy = (line) => line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 1e-4);
const side = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };

/** The line moved outward by d, corners mitred. */
function shift(line, d, closed = false) {
  const n = line.length;
  return line.map((p, i) => {
    const before = i || closed ? side(line[(i + n - 1) % n], p) : null, after = i < n - 1 || closed ? side(p, line[(i + 1) % n]) : null;
    const a = before || after, b = after || before, k = d / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
}

const upright = (p, z) => [p[0], p[1], z], flat = (p, z) => [p[0], z, p[1]];   // a line on the wall, or one seen from above

/** A section [[outward, z], ...] drawn along a line; go through it from the inside over the top to the outside. */
function sweep(f, line, rows, s, { closed = false, at = upright, caps = false } = {}) {
  const lines = rows.map(([d]) => shift(line, d, closed)), n = line.length;
  for (let i = 0; i < n - (closed ? 0 : 1); i++) {
    const j = (i + 1) % n, e = side(line[i], line[j]);
    for (let k = 0; k + 1 < rows.length; k++) {
      const [d0, z0] = rows[k], [d1, z1] = rows[k + 1];
      f.quad(at(lines[k][i], z0), at(lines[k][j], z0), at(lines[k + 1][j], z1), at(lines[k + 1][i], z1), s, at([e[0] * (z0 - z1), e[1] * (z0 - z1)], d1 - d0));
    }
  }
  if (!caps) return;
  const faces = THREE.ShapeUtils.triangulateShape(rows.map((r) => new THREE.Vector2(...r)), []);
  for (const [i, q] of [[0, 1], [n - 1, n - 2]]) {
    const out = at([line[i][0] - line[q][0], line[i][1] - line[q][1]], 0);
    for (const t of faces) f.tri(...t.map((k) => at(lines[k][i], rows[k][1])), s, out);
  }
}

/** A convex flat shape. */
const fan = (f, line, z, s, hint, at = upright) => { for (let i = 1; i + 1 < line.length; i++) f.tri(at(line[0], z), at(line[i], z), at(line[i + 1], z), s, hint); };

/** A side view [[o, h], ...] given thickness from x0 to x1. */
function extrude(f, line, x0, x1, s) {
  const v = line.map((p) => new THREE.Vector2(...p)), way = THREE.ShapeUtils.area(v) > 0 ? 1 : -1;
  for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const [x, n] of [[x0, -1], [x1, 1]]) f.tri(...t.map((i) => [x, line[i][1], line[i][0]]), s, [n, 0, 0]);
  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length];
    if (p[0] > line[0][0] + 1e-4 || q[0] > line[0][0] + 1e-4) f.quad([x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]], s, [0, (p[0] - q[0]) * way, (q[1] - p[1]) * way]);
  });
}

/** The same front turned about an upright axis at (x, o): x runs along the turned plane. */
function hinge(f, x, o, angle) {
  const g = Object.create(f), c = Math.cos(angle), s = Math.sin(angle), p = f.world(x, 0, o);
  g.left = [p[0], p[2]];
  g.X = [c * f.X[0] + s * f.O[0], c * f.X[1] + s * f.O[1]];
  g.O = [c * f.O[0] - s * f.X[0], c * f.O[1] - s * f.X[1]];
  return g;
}

/** A thin rod along points [x, h, o]; `b` is square to the plane it bends in. */
function wire(f, points, r, s, { b = [0, 0, 1], sides = 3, closed = false } = {}) {
  const n = points.length, rings = points.map((p, i) => {
    const q = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)], e = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = [e[0] - q[0], e[1] - q[1], e[2] - q[2]];
    const m = [b[1] * t[2] - b[2] * t[1], b[2] * t[0] - b[0] * t[2], b[0] * t[1] - b[1] * t[0]], l = Math.hypot(...m) || 1;
    return Array.from({ length: sides }, (_, k) => { const a = TAU * (k + 0.25) / sides, c = Math.cos(a) / l, d = Math.sin(a), v = [0, 1, 2].map((j) => m[j] * c + b[j] * d); return { v, p: p.map((w, j) => w + v[j] * r) }; });
  });
  for (let i = 0; i < n - (closed ? 0 : 1); i++) for (let k = 0; k < sides; k++) {
    const A = rings[i], B = rings[(i + 1) % n], q = (k + 1) % sides;
    f.tri(A[k].p, A[q].p, B[q].p, s, [A[k].v, A[q].v, B[q].v]); f.tri(A[k].p, B[q].p, B[k].p, s, [A[k].v, B[q].v, B[k].v]);
  }
}

/** Turned work round an upright axis, rows [[radius, h], ...] from the foot; `half` leaves out what faces the house. */
function lathe(f, rows, x, h, o, s, sides = 6, half = false) {
  const slope = rows.map((_, i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
  const P = (i, a) => [x + rows[i][0] * Math.sin(a), h + rows[i][1], o + rows[i][0] * Math.cos(a)], N = (i, a) => [slope[i][0] * Math.sin(a), slope[i][1], slope[i][0] * Math.cos(a)];
  for (let k = 0; k < sides; k++) {
    const a = TAU * (k - 0.5) / sides, b = TAU * (k + 0.5) / sides;
    if (half && Math.cos((a + b) / 2) < -0.4) continue;
    for (let i = 0; i + 1 < rows.length; i++) {
      if (rows[i][0] > 1e-4) f.tri(P(i, a), P(i, b), P(i + 1, b), s, [N(i, a), N(i, b), N(i + 1, b)]);
      if (rows[i + 1][0] > 1e-4) f.tri(P(i, a), P(i + 1, b), P(i + 1, a), s, [N(i, a), N(i + 1, b), N(i + 1, a)]);
    }
  }
}
const ball = (f, x, h, o, r, s) => f.mid && r < 0.05 ? undefined : lathe(f, [[0, -r], [r * 0.92, -r * 0.4], [r * 0.92, r * 0.4], [0, r]], x, h, o, s, 6);

/** A round bar lying along x, its ends closed. */
function roll(f, x0, x1, h, o, r, s, sides = 8, lean = 0) {
  const P = (k, x) => [x, h + r * Math.sin(TAU * k / sides) + (x === x1 ? lean : 0), o + r * Math.cos(TAU * k / sides)], N = (k) => [0, Math.sin(TAU * k / sides), Math.cos(TAU * k / sides)];
  for (let k = 0; k < sides; k++) {
    f.tri(P(k, x0), P(k, x1), P(k + 1, x1), s, [N(k), N(k), N(k + 1)]); f.tri(P(k, x0), P(k + 1, x1), P(k + 1, x0), s, [N(k), N(k + 1), N(k + 1)]);
    for (const x of [x0, x1]) f.tri([x, h + (x === x1 ? lean : 0), o], P(k, x), P(k + 1, x), s, [x === x0 ? -1 : 1, 0, 0]);
  }
}

/** Cloth from x0 to x1 following a side view [[o, h], ...] from the top down; `lean` lowers or lifts its right side towards the end. */
function cloth(f, line, x0, x1, s, lean = 0) {
  const n = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [0, (b[0] - a[0]) / l, (a[1] - b[1]) / l]; });
  const P = (i, x) => [x, line[i][1] + (x === x1 ? lean * i / (line.length - 1) : 0), line[i][0]];
  for (let i = 0; i + 1 < line.length; i++) { f.tri(P(i, x0), P(i, x1), P(i + 1, x1), s, [n[i], n[i], n[i + 1]]); f.tri(P(i, x0), P(i + 1, x1), P(i + 1, x0), s, [n[i], n[i + 1], n[i + 1]]); }
}

/** Upright square bar; `back` closes the side towards the house. */
function bar(f, x, h0, h1, o, w, s, back = false) {
  if (f.mid && !f.high && w < 0.035) { const k = w * 0.55; f.quad([x - k, h0, o], [x + k, h0, o], [x + k, h1, o], [x - k, h1, o], s, [0, 0, 1]); return; }   // from afar one face is enough
  if (w < 0.025) {   // two faces set cornerwise look the same from the street
    const k = w * 0.6, P = [[x - k, o - w * 0.5], [x, o + w * 0.6], [x + k, o - w * 0.5]], N = [[-0.8, 0, 0.6], [0, 0, 1], [0.8, 0, 0.6]];   // as deep as the bar, so that it is as broad seen aslant
    for (const i of [0, 1]) { const [p, q] = [P[i], P[i + 1]]; f.tri([p[0], h0, p[1]], [q[0], h0, q[1]], [q[0], h1, q[1]], s, [N[i], N[i + 1], N[i + 1]]); f.tri([p[0], h0, p[1]], [q[0], h1, q[1]], [p[0], h1, p[1]], s, [N[i], N[i + 1], N[i]]); }
    return;
  }
  f.box(x - w / 2, x + w / 2, h0, h1, o - w / 2, o + w / 2, s, 'tb');
  if (back) f.quad([x - w / 2, h0, o - w / 2], [x + w / 2, h0, o - w / 2], [x + w / 2, h1, o - w / 2], [x - w / 2, h1, o - w / 2], s, [0, 0, -1]);
}

/** Smith's scrolls in a box from -0.5 to 0.5: an S and a C, each end rolled up. */
const curl = (turn, n = 7) => {
  const line = [[0, 0]], us = Array.from({ length: 2 * n + 1 }, (_, i) => { const u = i / n - 1; return Math.sign(u) * Math.abs(u) ** 0.62; });
  for (let i = 1; i < us.length; i++) { const u = (us[i] + us[i - 1]) / 2, a = turn(u), l = us[i] - us[i - 1], p = line[i - 1]; line.push([p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l]); }
  const r = [0, 1].map((k) => { const v = line.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; });
  return line.map((p) => p.map((v, k) => (v - r[k][0]) / (r[k][1] - r[k][0]) - 0.5));
};
const ESS = curl((u) => 5.6 * Math.abs(u) ** 2.6 - 0.55, 7), CEE = curl((u) => 5 * u * Math.abs(u) ** 1.4, 7);
/** Flat strap iron bent along a line [[x, h], ...]. */
function strap(f, line, o, w, s, closed = false) {
  const a = shift(line, w / 2, closed), b = shift(line, -w / 2, closed), n = line.length;
  for (let i = 0; i < n - (closed ? 0 : 1); i++) { const j = (i + 1) % n; f.quad([...a[i], o], [...a[j], o], [...b[j], o], [...b[i], o], s, [0, 0, f.inside ? -1 : 1]); }
}
const thin = (line) => { const n = less(line.length - 1, 6); return Array.from({ length: n + 1 }, (_, i) => line[Math.round((line.length - 1) * i / n)]); };
const scroll = (f, shape, x, h, o, w, tall, s, r = 0.006) => (thrift ? strap(f, (shape === ESS ? hooked(w, tall) : thin(shape).map((p) => [p[0] * w, p[1] * tall])).map((p) => [x + p[0], h + p[1]]), o, r * 2.2, s) : wire(f, shape.map((p) => [x + p[0] * w, h + p[1] * tall, o]), r, s));
/** An S of few points with round curls, `w` by `tall` about the middle. */
function hooked(w, tall) {
  const q = Math.min(Math.abs(w) * 0.3, tall * 0.21), x = Math.abs(w) / 2 - q, h = tall / 2 - q, way = Math.sign(w);
  const half = [[1, -0.1], [0.75, 0.7], [0, 1], [-0.75, 0.65], [-1, -0.05], [-0.55, -0.7], [0.15, -0.6]].slice(0, thrift > 1 ? 5 : 6).map(([a, b]) => [(x + a * q) * way, h + b * q]);
  return [...half.map(([a, b]) => [-a, -b]).reverse(), ...half];
}
const circle = (x, h, rx, rh, n) => Array.from({ length: n }, (_, i) => [x + rx * Math.cos(TAU * i / n), h + rh * Math.sin(TAU * i / n)]);
const ring = (f, x, h, o, rx, rh, s, n = 8, r = 0.006) => (thrift ? strap(f, circle(x, h, rx, rh, less(n, 6)), o, r * 2.2, s, true) : wire(f, Array.from({ length: n }, (_, i) => [x + rx * Math.cos(TAU * i / n), h + rh * Math.sin(TAU * i / n), o]), r, s, { closed: true }));

/** The part of a convex shape where coordinate `k` is over (way 1) or under (way -1) `at`. */
function clip(shape, k, at, way) {
  const out = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length], a = (p[k] - at) * way, b = (q[k] - at) * way;
    if (a >= 0) out.push(p);
    if (a * b < 0) { const t = a / (a - b); out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); }
  });
  return tidy(out);
}
const extent = (shape) => [Math.min(...shape.map((p) => p[0])), Math.max(...shape.map((p) => p[0])), Math.min(...shape.map((p) => p[1])), Math.max(...shape.map((p) => p[1]))];
/** Between which values a convex shape lies where coordinate `k` is `at`. */
function across(shape, k, at) {
  const v = shape.flatMap((p, i) => { const q = shape[(i + 1) % shape.length], a = p[k] - at, b = q[k] - at; return a * b > 0 || a === b ? [] : [mix(p[1 - k], q[1 - k], a / (a - b))]; });
  return v.length ? [Math.min(...v), Math.max(...v)] : null;
}
const rect = (x0, x1, h0, h1) => [[x1, h0], [x1, h1], [x0, h1], [x0, h0]];

/** Outline of a window; a flat head may have rounded shoulders, `shoulders` their radius. */
function outline(w, n = 14) {
  const { x0, x1, h0, h1 } = w, q = (w.head || 'flat') === 'flat' && w.shoulders > 0 ? Math.min(w.shoulders, (x1 - x0) * 0.45, (h1 - h0) * 0.4) : 0;
  if (!q) return tidy(opening(w, n));
  const k = clamp(Math.round(q / 0.035), 4, 8), rise = Math.min(w.arch || 0, (h1 - h0) * 0.2), arc = Array.from({ length: k + 1 }, (_, i) => [q * (1 - Math.cos(Math.PI * i / k / 2)), q * (1 - Math.sin(Math.PI * i / k / 2))]);
  const top = rise ? [0.25, 0.5, 0.75].map((t) => [mix(x1 - q, x0 + q, t), h1 - rise + 4 * rise * t * (1 - t)]) : [];
  return [[x1, h0], ...arc.map(([a, b]) => [x1 - a, h1 - rise - b]), ...top, ...arc.map(([a, b]) => [x0 + a, h1 - rise - b]).reverse(), [x0, h0]];
}

/** The hole in the wall is square: its upper corners are filled up to the rounded shoulders. */
function shoulders(f, w, e) {
  const m = (w.x0 + w.x1) / 2, own = w.reveal && skin(w.reveal, 'stucco_smooth'), s = w.surround?.style === 'stone' ? skin(w.surround.skin, 'stucco_smooth') : skin(e.c.skinAt(m, w.h1 + 0.02), 'stucco_smooth'), L = e.line.slice(1, -1), back = f.fine ? e.back : e.o - 0.1;
  for (let i = 0; i + 1 < L.length; i++) {
    const a = L[i], b = L[i + 1], x = (a[0] + b[0]) / 2 > m ? w.x1 : w.x0;
    if (a[1] === b[1]) continue;
    f.tri([x, w.h1, e.o], [...a, e.o], [...b, e.o], s, [0, 0, 1]);
    f.quad([...a, e.o], [...b, e.o], [...b, back], [...a, back], own || s, [m - x, -1, 0]);
  }
}

// ------------------------------------------------ windows
const balconyAt = (c, w) => c.balconies.find((b) => b.x0 < (w.x0 + w.x1) / 2 && b.x1 > (w.x0 + w.x1) / 2 && Math.abs(b.h - w.h0) < 0.4);

/** What is over 9 m up is never nearer than some 7 m to the eye: it is made as sparingly as what stands far away, but for its ironwork. */
function aloft(f, h) { if (!f.fine || f.mid || !(h > 9)) return f; const g = Object.create(f); g.mid = g.high = true; return g; }

function allWindows(f, c) {
  const alike = new Map(), key = (w) => [w.blind?.type, w.blind?.down, (w.x1 - w.x0).toFixed(2)].join();
  for (const w of c.windows) alike.set(key(w), (alike.get(key(w)) || 0) + 1);
  c.windows.forEach((w, i) => {
    if (w.x1 - w.x0 < 0.1 || w.h1 - w.h0 < 0.1) return;
    const mid = (w.x0 + w.x1) / 2, balcony = balconyAt(c, w), d = clamp(w.depth ?? 0.2, 0.03, 4);
    const e = { i, c, balcony, d, seed: Math.floor(f.dice(i, w.x0, w.h0) * 1000) / 1000, o: c.outAt(mid, w.h1 - 0.05), round: w.head === 'circle', door: w.head !== 'circle' && (!!balcony || w.h1 - w.h0 > 1.95), frame: skin(w.frame?.skin, 'wood_painted', [214, 208, 196]), line: outline(w), soft: w.head !== 'circle' && w.shoulders > 0 && (w.head || 'flat') === 'flat' };
    e.back = e.o - d;
    e.down = clamp(w.blind?.down ?? 0.3, 0, 1);
    if (alike.get(key(w)) > 1) {
      const r = f.dice(i, 5, w.h0), v = f.dice(i, 6, w.x0) - 0.5;
      if (e.down > 0.02 && e.down < 0.98) e.down = clamp(e.down + v * 0.5, 0.04, 0.96);
      else if (r < 0.2) e.down = Math.abs(e.down - Math.abs(v) * 0.5);
    }
    const was = thrift, g = aloft(f, w.h0); if (g !== f) thrift = 3;
    dress(g, w, e); thrift = was;
  });
}

/** Everything in and round one opening. */
function dress(f, w, e) {
  if (e.soft) shoulders(f, w, e);
  if (!f.fine) { plain(f, w, e); return; }
  if (w.reveal) sweep(f, e.line, [[-0.004, e.back], [-0.004, e.o]], skin(w.reveal, 'stucco_smooth'), { closed: true });   // over the cheeks in the skin of the wall
  casement(f, w, e);
  if (w.leaded) leaded(f, shift(e.line, -0.05, true), e.back + Math.min(0.075, e.d * 0.55 + 0.01) * 0.3 + 0.006, w.leaded, w.x0 + w.h0);
  const about = surround(f, w, e);
  hood(f, w, e, about);
  if (w.sill && !e.balcony && !e.round) sill(f, w, e, about);
  (BLINDS[w.blind?.type] || (() => {}))(f, w, e, about);
  if (w.grille) grille(f, w, e);
}

/** From afar. */
function plain(f, w, e) {
  const { x0, x1, h0, h1 } = w, m = (x0 + x1) / 2, k = Math.min(0.07, (x1 - x0) * 0.1), o = e.o, two = (w.frame?.leaves ?? 2) > 1;
  const face = (a, b, p, q, at, s) => f.quad([a, p, at], [b, p, at], [b, q, at], [a, q, at], s, [0, 0, 1]);
  face(x0, x1, h0, h1, o - 0.1, e.frame);
  const down = ['roller', 'persiana', 'cord', 'louvre_open', 'louvre_closed'].includes(w.blind?.type) ? (w.blind.type.startsWith('louvre') ? (w.blind.square && w.blind.type === 'louvre_open' ? 0 : 1) : e.down) : 0, top = h1 - (h1 - h0) * down;
  if (top - h0 > 0.15) for (const [a, b] of two ? [[x0 + k, m - k / 2], [m + k / 2, x1 - k]] : [[x0 + k, x1 - k]]) face(a, b, h0 + k, top - (down ? 0 : k), o - 0.06, w.glass === 'bright' ? { m: 'plain', t: [150, 138, 116] } : DARK);
  if (down) face(x0, x1, top, h1, o - 0.03, blindSkin(w));
  if (w.surround && w.surround.style !== 'none') {
    const t = w.surround.w || 0.15, s = skin(w.surround.skin, 'stucco_smooth', [214, 204, 184]), q = o + 0.02;
    if (e.round) sweep(f, opening(w, 6), [[0, q], [t, q]], s, { closed: true });
    else if (w.surround.round > 0 && w.surround.style === 'flat') f.plate([...outline({ x0: x0 - t, x1: x1 + t, h0, h1: h1 + t, shoulders: w.surround.round, arch: w.surround.arch }), ...[...e.line].reverse()], q, s);
    else face(x0 - t, x0, h0, h1, q, s), face(x1, x1 + t, h0, h1, q, s), face(x0 - t, x1 + t, h1, h1 + t, q, s);
  }
  if (w.hood && w.hood.style !== 'none') f.box(x0 - 0.25, x1 + 0.25, h1 + 0.2, h1 + 0.32, o, o + 0.2, skin(w.hood.skin, 'stucco_smooth', [214, 204, 184]), 'lrt');
}

/** The height above which a lowered blind hides what is behind it. */
function hiddenFrom(w, e) {
  const t = w.blind?.type, high = w.h1 - w.h0;
  if (t === 'louvre_closed') return w.h0;
  if (t === 'roller') return w.h1 - Math.max(0.05, (high - 0.02) * e.down) - 0.04;
  if (t === 'persiana') return w.h1 - Math.max(0.2, (high - 0.03) * e.down) - 0.045;
  return Infinity;
}

/** Frame, leaves, lights and glass. */
function casement(f, w, e) {
  const { line, frame: s, door, d } = e, back = e.back, metal = !/wood/.test(s.m), th = Math.min(0.075, d * 0.55 + 0.01), wide = metal ? 0.036 : 0.048, stile = metal ? 0.045 : 0.062;
  const front = back + th, leaf = back + th * 0.76, pane = back + th * 0.3, fr = w.frame || {};
  const veil = hiddenFrom(w, e), jamb = f.mid ? [[-wide, front], [0, front]] : [[-wide, leaf - 0.002], [-wide + 0.012, front], [0, front]];
  if (veil < w.h0 + wide) { sweep(f, line, jamb, s, { closed: true }); fan(f, shift(line, -wide, true), leaf, DARK, [0, 0, 1]); return; }
  const inner = shift(line, -wide, true), [x0, x1, h0, h1] = extent(inner), arched = line.length > 4;
  const floor = e.balcony ? e.balcony.h : door ? w.h0 : w.h0 - 0.9, shown = w.glass === 'dark' || w.glass === 'bright', kind = shown ? 1 : w.glass === 'curtain' || w.blind?.type === 'curtain' || f.dice(e.i, 11, w.h0) < 0.22 ? 2 : 0, seed = shown ? shopSeed(w.glass, e.seed) : e.seed, room = [w.x0 - 0.9, w.x1 + 0.9, floor, Math.max(2.8, w.h1 - floor + 0.25)];
  const dye = w.blind?.type === 'curtain' && w.blind.skin?.t && Math.max(...w.blind.skin.t) - Math.min(...w.blind.skin.t) > 50 ? skin(w.blind.skin, 'fabric') : null;
  const glass = (g, a, b, p, q, o, dx = 0) => {
    if (!dye) { g.glass(a, b, p, q, o, kind, seed, [room[0] - dx, room[1] - dx, room[2], room[3]]); return; }
    // The panes only know pale curtains: one of strong colour is made, and seen through clear glass.
    const n = Math.max(3, Math.round((b - a) / [0.045, 0.06, 0.09, 0.12][thrift])), X = (i) => mix(a, b, i / n), Z = (i) => o - (i % 2 ? 0.03 : 0.006);
    for (let i = 0; i < n; i++) g.quad([X(i), p, Z(i)], [X(i + 1), p, Z(i + 1)], [X(i + 1), q, Z(i + 1)], [X(i), q, Z(i)], dye, [0, 0, 1]);
    g.clear([a, p, o], [b, p, o], [b, q, o], [a, q, o]);
  };
  /** One leaf or fixed light, drawn round the shape. */
  const light = (g, shape, dx = 0, o = 0, { k = stile, bars = 0, panel = 0, edge = false } = {}) => {
    if (shape.length < 3) return;
    const [a, b, p, q] = extent(shape);
    if (p > veil) return;
    if (b - a < k * 2.4 || q - p < k * 2.4) { fan(g, shape, leaf + o, s, [0, 0, 1]); return; }
    sweep(g, shape, f.mid ? [[-k, leaf + o], [0, leaf + o]] : [[-k - 0.012, pane + o], [-k, leaf + o], [0, leaf + o], ...(edge ? [[0, back + o]] : [])], s, { closed: true });
    glass(g, a + k * 0.7, b - k * 0.7, p + k * 0.7, q - k * 0.7, pane + o + 0.001, dx);
    let foot = p + k;
    if (panel) {
      const top = p + panel;
      g.box(a + k * 0.9, b - k * 0.9, p + k * 0.9, top, pane + o, leaf + o - 0.018, s, 'lrb');
      g.box(a + k * 0.9, b - k * 0.9, top - k * 0.4, top + k * 0.6, pane + o, leaf + o, s, 'lr');
      if (b - a > k * 4 && thrift < 2) sweep(g, rect(a + k * 1.7, b - k * 1.7, p + k * 1.7, top - k * 1.1), [[-0.03, leaf + o - 0.004], [0, leaf + o - 0.018]], s, { closed: true });
      if (b - a > k * 4 && thrift < 2) fan(g, rect(a + k * 1.7 + 0.03, b - k * 1.7 - 0.03, p + k * 1.7 + 0.03, top - k * 1.1 - 0.03), leaf + o - 0.004, s, [0, 0, 1]);
      foot = top + k * 0.6;
    }
    for (let i = 1; i <= bars; i++) {
      const h = mix(foot, q - k, i / (bars + 1)); if (h > veil + 0.02) continue; const cut = clip(clip(shape, 1, h - 0.012, 1), 1, h + 0.012, -1);
      if (cut.length > 2) { const [l, r] = extent(cut); g.box(l + k * 0.9, r - k * 0.9, h - 0.013, h + 0.013, pane + o, leaf + o - 0.006, s, 'lr'); }
    }
  };
  const n = clamp(Math.round(e.round && x1 - x0 < 1.2 ? 1 : fr.leaves ?? 2), 1, Math.max(1, Math.floor((x1 - x0) / 0.2))), step = (x1 - x0) / n, bars = clamp(Math.round(fr.bars || 0), 0, 8);
  let top = h1, lower = inner;
  if (!e.round && fr.transom > 0.12 && h1 - h0 - fr.transom > 0.3) {
    const h = w.h1 - fr.transom, over = clip(inner, 1, h + 0.03, 1), many = (arched && !e.soft) || step > 0.8 || metal ? 1 : n;
    top = h - 0.03; lower = clip(inner, 1, top, -1);
    f.box(x0 - 0.01, x1 + 0.01, h - 0.035, h + 0.035, back, front + 0.008, s, 'lr');
    for (let i = 0; i < many; i++) light(f, clip(clip(over, 0, mix(x0, x1, i / many), 1), 0, mix(x0, x1, (i + 1) / many), -1), 0, 0, { k: stile * 0.75 });
    if (arched && !e.soft && w.head !== 'segment' && x1 - x0 > 0.7) {   // a fanlight: bars from a half ring
      const m = (x0 + x1) / 2, r = (x1 - x0) * 0.16, R = [];
      for (let i = 0; i <= 6; i++) R.push([m + r * Math.cos(Math.PI * i / 6), h + 0.03 + r * Math.sin(Math.PI * i / 6), leaf - 0.012]);
      wire(f, R, 0.012, s, { sides: 4 });
      for (const a of [Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4]) {
        const u = [Math.cos(a), Math.sin(a)]; let t = r;
        while (t < 3 && over.every((p, i) => { const q = over[(i + 1) % over.length], v = side(p, q); return (m + u[0] * t - p[0]) * v[0] + (h + 0.04 + u[1] * t - p[1]) * v[1] < 0; })) t += 0.02;
        wire(f, [[m + u[0] * r, h + 0.03 + u[1] * r, leaf - 0.012], [m + u[0] * t, h + 0.03 + u[1] * t, leaf - 0.012]], 0.012, s, { sides: 4 });
      }
    }
  }
  const panel = door && bars && !metal ? Math.min(0.62, (top - h0) * 0.27) : 0, shut = ['roller', 'persiana', 'louvre_open', 'louvre_closed'].includes(w.blind?.type) && e.down > 0.5;
  // Now and then one leaf stands ajar, turned into the room.
  const ajar = n === 2 && !shown && lower.length === 4 && !shut && step < 0.85 && f.dice(e.i, 12, w.x0) < 0.09 ? 1 + Math.round(f.dice(e.i, 13)) : 0;
  sweep(f, line, ajar ? [[-wide, back], ...jamb] : jamb, s, { closed: true });
  for (let i = 0; i < n; i++) {
    const a = x0 + i * step, b = a + step, shape = clip(clip(lower, 0, a, 1), 0, b, -1), how = { bars, panel };
    if (ajar !== i + 1) { light(f, shape, 0, 0, how); continue; }
    const angle = (i ? 1 : -1) * mix(0.25, 1.1, f.dice(e.i, 14)), at = i ? b : a, deep = back - step;
    light(hinge(f, at, leaf, angle), shape.map(([x, h]) => [x - at, h]), at, -leaf, { ...how, edge: true });
    for (const [p, q, r, t, v] of [[[a, back], [a, deep], h0, top, [1, 0, 0]], [[b, back], [b, deep], h0, top, [-1, 0, 0]], [[a, deep], [b, deep], h0, top, [0, 0, 1]]]) f.quad([p[0], r, p[1]], [q[0], r, q[1]], [q[0], t, q[1]], [p[0], t, p[1]], ROOM, v);
    for (const [h, v] of [[h0, 1], [top, -1]]) f.quad([a, h, back], [b, h, back], [b, h, deep], [a, h, deep], ROOM, [0, v, 0]);
  }
  for (let i = 1; i < n; i++) f.box(x0 + i * step - 0.022, x0 + i * step + 0.022, h0, Math.min(veil + 0.02, top - (arched && top === h1 ? 0.06 : 0)), leaf, leaf + 0.014, s, 'tb');
  if (e.round && bars && n === 1 && x1 - x0 > 0.4) f.box((x0 + x1) / 2 - 0.013, (x0 + x1) / 2 + 0.013, h0 + stile * 0.8, h1 - stile * 0.8, pane, leaf - 0.006, s, 'tb');
  if (n > 1 && !ajar) { const h = h0 + (door ? 1.02 : (top - h0) * 0.45), x = x0 + Math.floor(n / 2) * step; f.box(x - 0.012, x + 0.012, h, h + 0.12, leaf + 0.014, leaf + 0.04, metal ? s : { m: 'metal_brushed', t: [120, 104, 74] }); }
}

/** What frames the opening on the wall. Returns how far it reaches sideways, up and out. */
function surround(f, w, e) {
  const q = w.surround || {}, style = q.style || 'none';
  if (style === 'none') return { w: 0, out: 0 };
  const t = clamp(q.w || 0.15, 0.04, 0.6), out = clamp(q.out ?? 0.05, 0.012, 0.3), s = skin(q.skin, 'stucco_smooth', [214, 204, 184]), o = e.o, { x0, x1, h0, h1 } = w;
  const closed = e.round || (!w.sill && !e.door), line = e.line, arched = line.length > 4 && !e.soft;
  if (style === 'moulded') {
    const P = [[0, 0], [0, 0.55], [0.36, 0.55], [0.4, 0.8], [0.62, 0.8], [0.7, 1.05], [0.82, 1.18], [0.94, 1.1], [1, 0.9], [1, 0]];
    sweep(f, line, P.filter((_, i) => (thrift ? [0, 1, 2, 4, 6, 8, 9].includes(i) : !arched || i !== 7)).map(([d, z]) => [d * t, o + z * out]), s, { closed });
  } else if (style === 'stone') {
    // Mortar behind, then blocks of uneven length in turn long and short.
    sweep(f, line, [[0, o + out * 0.5], [t * 0.8, o + out * 0.5], [t * 0.8, o]], shade(s, 0.82), { closed });
    const rise = arched ? Math.min(...line.slice(1, -1).map((p) => p[1])) : h1, n = Math.max(2, Math.round((rise - h0) / (thrift > 1 ? 0.5 : 0.36))), tones = [0.94, 1, 1.05].map((k) => shade(s, k));
    const tone = (...a) => tones[Math.floor(f.dice(e.i, ...a) * 3)];
    if (e.round) {
      const outer = shift(line, t * 1.1, true), k = line.length, m = 8;
      for (let i = 0; i < m; i++) {
        const at = Array.from({ length: Math.round(k * (i + 1) / m) - Math.round(k * i / m) + 1 }, (_, j) => (Math.round(k * i / m) + j) % k), z = o + out * (0.9 + f.dice(e.i, i, 7) * 0.25);
        f.plate([...at.map((j) => line[j]), ...at.map((j) => outer[j]).reverse()], z, tone(i, 8), z - o);
      }
      return { w: t * 1.1, up: t * 1.1, out: out * 1.2 };
    }
    for (const way of [-1, 1]) {
      let h = h0;
      for (let i = 0; i < n; i++) {
        const up = i === n - 1 ? rise : h0 + (rise - h0) * (i + 1 + (f.dice(e.i, way, i) - 0.5) * 0.35) / n, long = t * ((i + (way > 0)) % 2 ? 1.3 : 0.95) + (f.dice(e.i, i, way, 2) - 0.5) * 0.05, z = o + out * (0.86 + f.dice(e.i, i, way) * 0.28), x = way < 0 ? x0 : x1;
        f.box(way < 0 ? x - long : x, way < 0 ? x : x + long, h + 0.004, up - 0.004, o, z, tone(i, way));
        h = up;
      }
    }
    if (arched) {
      const arch = line.slice(1, -1), outer = shift(arch, t * 1.15), k = arch.length - 1, m = w.head === 'pointed' ? 6 : 7;
      for (let i = 0; i < m; i++) {
        const a = Math.round(k * i / m), b = Math.round(k * (i + 1) / m), key = i === (m - 1) / 2, z = o + out * (key ? 1.35 : 0.9 + f.dice(e.i, i, 7) * 0.25);
        if (b > a) f.plate([...arch.slice(a, b + 1), ...outer.slice(a, b + 1).reverse()].map(([x, h]) => [mix((x0 + x1) / 2, x, 0.998), key && h > h1 + t * 0.5 ? h + 0.04 : h]), z, tone(i, 8), z - o);
      }
    } else {
      const m = x1 - x0 > 1.5 ? 5 : 3, a = x0 - t * 1.1, b = x1 + t * 1.1;
      for (let i = 0; i < m; i++) f.box(mix(a, b, i / m) + 0.004, mix(a, b, (i + 1) / m) - 0.004, h1, h1 + t * (i === (m - 1) / 2 ? 1.18 : 1), o, o + out * (0.9 + f.dice(e.i, i, 9) * 0.25), tone(i, 9));
    }
    return { w: t * 1.3, up: t, out: out * 1.2 };
  } else if (style === 'ears' && !arched) {
    const E = t * 1.55, low = h1 - Math.min(0.32, (h1 - h0) * 0.2), body = [[x1, h0], [x1 + t, h0], [x1 + t, low], [x1 + E, low], [x1 + E, h1 + t], [x0 - E, h1 + t], [x0 - E, low], [x0 - t, low], [x0 - t, h0], [x0, h0]];
    f.plate([...body, [x0, h1], [x1, h1]], o + out, s, out);
    sweep(f, body.slice(1, -1), [[-0.045, o + out], [-0.035, o + out + 0.02], [0, o + out + 0.02], [0, o]], s, { caps: true });
    return { w: E, up: t, out: out + 0.02 };
  } else if (style === 'flat' && q.round > 0 && !e.round) {   // the outer corners of the frame are rounded
    const outer = outline({ x0: x0 - t, x1: x1 + t, h0: closed ? h0 - t : h0, h1: h1 + t, shoulders: q.round, arch: q.arch });
    f.plate(closed ? outer : [...outer, ...[...line].reverse()], o + out, s, out, closed ? [line] : []);
  } else sweep(f, line, [[0, o], [0, o + out], [t, o + out], [t, o]], s, { closed });
  if (!closed) for (const x of [x0 - t, x1]) f.quad([x, h0, o], [x + t, h0, o], [x + t, h0, o + out * 0.8], [x, h0, o + out * 0.8], s, [0, -1, 0]);
  return { w: t, up: t, out };
}

/** S-shaped stone console: side view from the wall under a shelf, `deep` out and `tall` down. */
function console_(f, x, wide, top, o, deep, tall, s) {
  const P = [[0, 0], [0.94, 0], [1, -0.07], [1, -0.17], [0.93, -0.27], [0.8, -0.31], [0.66, -0.33], [0.54, -0.4], [0.47, -0.52], [0.42, -0.66], [0.33, -0.76], [0.27, -0.84], [0.25, -0.93], [0.14, -1], [0, -1]].filter((_, i) => thrift < 2 || ![2, 4, 6, 8, 10, 12].includes(i));
  extrude(f, P.map(([a, b]) => [o + a * deep, top + b * tall]), x - wide / 2, x + wide / 2, s);
  const eye = (a, b, r) => { for (const way of [-1, 1]) { const at = x + way * (wide / 2 + 0.012), pts = Array.from({ length: 7 }, (_, i) => [o + a * deep + r * Math.cos(TAU * i / 7), top + b * tall + r * Math.sin(TAU * i / 7)]);
    pts.forEach((p, i) => { const q = pts[(i + 1) % 7]; f.tri([at, top + b * tall, o + a * deep], [at, p[1], p[0]], [at, q[1], q[0]], s, [way, 0, 0]); f.quad([at, p[1], p[0]], [at, q[1], q[0]], [at - way * 0.012, q[1], q[0]], [at - way * 0.012, p[1], p[0]], s, [0, p[1] + q[1] - 2 * (top + b * tall), p[0] + q[0] - 2 * (o + a * deep)]); }); } };
  if (!thrift) eye(0.8, -0.16, Math.min(deep * 0.13, tall * 0.11));
  f.box(x - wide * 0.22, x + wide * 0.22, top - tall * 0.95, top - tall * 0.42, o, o + deep * 0.3, s, 'b');
}

const SHELF = [[0.55, 1], [1, 0.86], [1, 0.62], [0.9, 0.56], [0.84, 0.4], [0.68, 0.24], [0.5, 0.2], [0.5, 0.06], [0.4, 0], [0, 0]];
function hood(f, w, e, about) {
  const style = w.hood?.style || 'none';
  if (style === 'none') return;
  const s = skin(w.hood.skin || w.surround?.skin, 'stucco_smooth', [214, 204, 184]), o = e.o, r = about.w + 0.1, x0 = w.x0 - r, x1 = w.x1 + r, wide = x1 - x0, m = (x0 + x1) / 2, h = w.h1 + (about.up || 0) + (style === 'brackets' ? 0.14 : 0.05), out = 0.2 + about.out;
  const shelf = (k = 1, high = 0.17) => {
    const P = [[0, high], ...SHELF.filter((_, i) => thrift < 2 || ![3, 5, 7].includes(i)).map(([a, b]) => [a * out * k, b * high])].map(([a, b]) => [a + o, b + h]);
    extrude(f, P, x0, x1, s);
    return h + high;
  };
  if (style === 'pediment' || style === 'curved') {
    const top = shelf(0.8, 0.11), rise = wide * (style === 'curved' ? 0.17 : 0.2), line = [];
    if (style === 'pediment') line.push([x1, top], [m, top + rise], [x0, top]);
    else { const R = (wide * wide / 4 + rise * rise) / (2 * rise), a = Math.asin(wide / 2 / R); for (let i = 0; i <= 12; i++) { const t = a - 2 * a * i / 12; line.push([m + R * Math.sin(t), top + rise - R + R * Math.cos(t)]); } }
    fan(f, line, o + out * 0.22, s, [0, 0, 1]);
    const q = out * 0.92;
    sweep(f, line, [[-0.035, o + out * 0.2], [-0.03, o + q * 0.55], [0.01, o + q * 0.62], [0.025, o + q * 0.9], [0.075, o + q], [0.085, o + q], [0.085, o]], s, { caps: true });
    if (style === 'pediment') f.add(new THREE.SphereGeometry(rise * 0.24, 8, 4), m, top + rise * 0.4, o + out * 0.18, s);
    else for (const way of [-1, 1]) wire(f, ESS.map((p) => [m + way * (wide * 0.13 + p[1] * wide * 0.2), top + rise * 0.36 + p[0] * rise * 0.4, o + out * 0.25]), 0.014, s, { sides: 3 });
    return;
  }
  shelf(style === 'brackets' ? 1.25 : 1);
  if (style === 'brackets') for (const x of [w.x0 - Math.max(0.08, about.w * 0.5), w.x1 + Math.max(0.08, about.w * 0.5)]) console_(f, x, 0.12, h, o, out * 0.95, 0.36, s);
}

function sill(f, w, e, about) {
  const s = skin(w.sill.skin || w.surround?.skin, 'stucco_smooth', [206, 198, 182]), out = clamp(w.sill.out ?? 0.1, 0.02, 0.5) + about.out, r = Math.max(0.05, about.w + 0.03), o = e.o, h = w.h0;
  f.quad([w.x0, h + 0.022, e.back + 0.02], [w.x1, h + 0.022, e.back + 0.02], [w.x1, h + 0.012, o], [w.x0, h + 0.012, o], s, [0, 1, 0]);
  const P = [[0, 0.012], [out - 0.008, 0], [out, -0.01], [out, -0.055], [out - 0.022, -0.055], [out - 0.026, -0.042], [0, -0.042]].map(([a, b]) => [o + a, h + b]);
  f.profile(P, w.x0 - r, w.x1 + r, s);
}

// ------------------------------------------------ blinds
const blindSkin = (w) => { const t = w.blind.type; return skin(w.blind.skin, t === 'roller' ? 'slats_roller' : t === 'awning' ? 'fabric' : t === 'cord' ? 'slats_wood' : 'wood_painted', t === 'roller' ? [198, 194, 184] : [66, 84, 66]); };
const wallLeaf = (c, w, a, b) => a > c.x0 + 0.02 && b < c.x1 - 0.02 && [...c.windows, ...c.ground].every((q) => q === w || q.x1 < a || q.x0 > b || q.h1 < w.h0 || q.h0 > w.h1);

/** A shutter with fixed louvres in its frame, its face at o + 0.035. */
function louvre(f, x0, x1, h0, h1, o, s) {
  const k = Math.min(0.06, (x1 - x0) * 0.2), t = 0.035, under = shade(s, 0.6), parts = h1 - h0 > 1.5 ? 2 : 1, mid = h0 + (h1 - h0) * 0.42;
  sweep(f, rect(x0, x1, h0, h1), [[-k, o + 0.004], [-k, o + t], [0, o + t], [0, o]], s, { closed: true });
  f.quad([x0 + k, h0 + k, o + 0.004], [x1 - k, h0 + k, o + 0.004], [x1 - k, h1 - k, o + 0.004], [x0 + k, h1 - k, o + 0.004], shade(s, 0.55), [0, 0, 1]);
  f.quad([x0, h0, o], [x1, h0, o], [x1, h1, o], [x0, h1, o], under, [0, 0, -1]);
  if (parts > 1) f.box(x0 + k, x1 - k, mid - 0.035, mid + 0.035, o, o + t, s, 'lr');
  const n = Math.min(30, Math.round((h1 - h0 - 2 * k) / (f.mid ? 0.16 : [0.075, 0.085, 0.1, 0.12][thrift]))), p = (h1 - h0 - 2 * k) / n, wide = p - Math.min(p * 0.14, 0.0125);
  for (let i = 0; i < n; i++) {
    const a = h0 + k + i * p;
    if (parts > 1 && Math.abs(a + p / 2 - mid) < 0.04) continue;
    f.quad([x0 + k, a, o + 0.03], [x1 - k, a, o + 0.03], [x1 - k, a + wide, o + 0.008], [x0 + k, a + wide, o + 0.008], s, [0, 1, 1]);
    if (!f.mid) f.quad([x0 + k, a, o + 0.03], [x1 - k, a, o + 0.03], [x1 - k, a + 0.006, o + 0.004], [x0 + k, a + 0.006, o + 0.004], under, [0, -1, 0]);   // seen from below it lights the gap
  }
}

const BLINDS = {
  louvre_closed(f, w, e) { BLINDS.louvre_open(f, w, e, null, true); },
  roller(f, w, e) {
    const s = blindSkin(w), d = e.d, o = e.o + Math.min(-0.012, -d + Math.min(0.12, d * 0.8)), { x0, x1, h0, h1 } = w, g = 0.028, foot = h1 - Math.max(0.05, (h1 - h0 - 0.02) * e.down), boxed = d > 0.13 && f.dice(77) < 0.3 && e.line.length === 4, rail = shade(s, 0.86);
    for (const x of [x0, x1 - g]) f.box(x, x + g, h0, h1, e.back, o + 0.012, e.frame, 'tb' + (x === x0 ? 'l' : 'r'));
    if (boxed) f.box(x0, x1, h1 - 0.16, h1, e.back, o + 0.05, s, 'lrt');
    f.quad([x0 + g, foot, o], [x1 - g, foot, o], [x1 - g, h1, o], [x0 + g, h1, o], s, [0, 0, 1]);
    f.box(x0 + g, x1 - g, foot - 0.045, foot, o - 0.012, o + 0.006, rail, 'lr');
    for (const x of [mix(x0, x1, 0.2), mix(x0, x1, 0.8)]) f.box(x - 0.02, x + 0.02, foot - 0.05, foot - 0.02, o, o + 0.016, DARK, 'tlr');
  },
  /** The older one of wooden slats, under a pelmet: one bellied sheet, its slats drawn by the material, for modelled ones shimmer. */
  persiana(f, w, e) {
    const s = blindSkin(w), d = e.d, o = e.o + Math.min(-0.03, -d + Math.min(0.12, d * 0.8)), { x0, x1, h0, h1 } = w, top = e.line.length === 4 ? h1 - 0.15 : h1, foot = h1 - Math.max(0.2, (h1 - h0 - 0.03) * e.down), sheet = /slats/.test(s.m) ? s : { ...s, m: 'slats_wood' }, long = top - foot, g = 0.012;
    if (top < h1) { f.box(x0, x1, top, h1, e.back, o + 0.028, s, 'lrt'); f.box(x0, x1, top - 0.012, top + 0.018, o, o + 0.038, s, 'lr'); }
    cloth(f, (long > 0.6 ? [0, 0.3, 0.7, 1] : [0, 1]).map((t) => [o - 0.006 + 0.014 * Math.sin(Math.PI * t), top - long * t]), x0 + g, x1 - g, sheet);
    for (const x of [x0, x1 - g]) f.quad([x, foot, o - 0.02], [x + g, foot, o - 0.02], [x + g, top, o - 0.02], [x, top, o - 0.02], DARK, [0, 0, 1]);
    f.box(x0 + g, x1 - g, foot - 0.05, foot, o - 0.014, o + 0.012, s, 'lr');
  },
  /** Louvred shutters turned back on the wall, or folded together at the jambs where the wall is too narrow. */
  louvre_folded(f, w, e, about) {
    const s = blindSkin(w), { x0, x1, h0 } = w, half = (x1 - x0) / 2, h1 = e.line.length > 4 && !e.round ? Math.min(...e.line.slice(1, -1).map((p) => p[1])) : w.h1, o = e.o + about.out + 0.012, foot = h0 + (e.door ? 0.03 : 0.015);
    [[-1, x0], [1, x1]].forEach(([way, x], i) => {
      if (!w.blind.square && wallLeaf(e.c, w, way < 0 ? x - half : x, way < 0 ? x : x + half)) {
        const g = hinge(f, x, o, way * mix(0.02, 0.16, f.dice(e.i, i, 21)));
        louvre(g, way < 0 ? -half : 0.01, way < 0 ? -0.01 : half, foot, h1, 0, s);
        for (const h of [foot + 0.25, h1 - 0.25]) f.box(x - 0.02, x + 0.02, h, h + 0.05, e.o, o + 0.02, s);
      } else {
        // Two narrow leaves each side, one behind the other, square to the wall.
        const a = mix(1.25, 1.5, f.dice(e.i, i, 22)), wide = half / 2;
        for (const k of [0, 1]) louvre(hinge(f, x - way * (0.012 + k * 0.045), e.o - Math.min(0.06, e.d * 0.4), (way < 0 ? 1 : -1) * a), way < 0 ? 0 : -wide, way < 0 ? wide : 0, foot, h1 - 0.01, way < 0 ? -0.04 : 0, s);
      }
    });
  },
  louvre_open(f, w, e, about, shut = false) {
    const s = blindSkin(w), { x0, x1, h0, h1 } = w, m = (x0 + x1) / 2, o = e.o - Math.min(0.05, e.d * 0.5), arched = e.line.length > 4 && !e.soft, r = f.dice(e.i, 23), wide = 1 - clamp(w.blind.down ?? 0.8, 0, 1);
    [[x0, 0, m - x0 - 0.004, 1], [x1, m - x1 + 0.004, 0, -1]].forEach(([x, a, b, way], i) => {
      const open = shut || arched ? 0 : w.blind.square ? mix(1.42, 1.6, f.dice(e.i, i, 24)) : (r < 0.4) === !i || wide > 0.4 ? mix(0.12, 0.5 + wide * 1.6, f.dice(e.i, i, 24)) : 0.015;
      louvre(hinge(f, x + way * 0.006, o, way * open), a, b, h0 + 0.02, h1 - 0.008, -0.02, s);
    });
  },
  /** The rolled blind of cords and thin slats: down in front of the opening, or thrown over the railing. */
  cord(f, w, e, about) {
    const s = blindSkin(w), { h0, h1 } = w, b = e.balcony, o = e.o + about.out + 0.035, x0 = w.x0 - 0.03, x1 = w.x1 + 0.03, over = b && !b.closed && b.rail?.type !== 'solid' && e.down > 0.35 && (w.blind.overRail ?? (f.dice(e.i, 25, w.x0) < 0.65)), lean = (f.dice(e.i, 26) - 0.5) * 0.07, top = h1 + 0.03, cord = { m: 'plain', t: [186, 176, 150] }, full = h1 - h0;
    f.box(x0 - 0.02, x1 + 0.02, top - 0.02, top + 0.03, e.o, o + 0.015, s);
    if (!over) {
      const long = Math.max(0.12, (full - 0.03) * e.down), foot = top - long, r = 0.028 + 0.05 * Math.sqrt(1 - e.down), sag = e.down > 0.9 ? 0.012 : 0;
      cloth(f, [0, 0.25, 0.5, 0.75, 1].map((t) => [o + sag * Math.sin(t * Math.PI), top - long * t]), x0, x1, s, lean * (1 - e.down));
      roll(f, x0, x1, foot - r * 0.6, o + r * 0.5, r, shade(s, 0.92), 8, lean * (1 - e.down));
      for (const t of [0.22, 0.78]) { const x = mix(x0, x1, t); f.box(x - 0.005, x + 0.005, foot - r * 1.6, top, o + 0.004, o + (e.down < 0.9 ? 0.012 : 0.02), cord, 'tb'); if (e.down < 0.9) wire(f, [[x, foot, o + r * 1.5], [x, foot - r * 1.7, o + r * 0.6]], 0.005, cord, { b: [1, 0, 0] }); }
      f.box(x1 - 0.045, x1 - 0.037, Math.max(h0 + 0.3, foot - 0.7), foot, o + 0.01, o + 0.018, cord, 'tb');
      return;
    }
    const rh = b.h + (b.rail?.h || 1) + 0.03, ro = c_out(b, e) - 0.03, line = [], bend = [mix(o, ro, 0.12), mix(rh, top, mix(0.12, 0.34, f.dice(e.i, 27)))], tail = mix(0.12, 0.75, clamp((e.down - 0.35) / 0.65, 0, 1)) * (b.rail?.h || 1) * mix(0.7, 1, f.dice(e.i, 28));
    for (let i = 0; i <= 9; i++) { const t = i / 9, u = 1 - t; line.push([u * u * o + 2 * u * t * bend[0] + t * t * (ro - 0.02), u * u * top + 2 * u * t * bend[1] + t * t * rh]); }
    line.push([ro + 0.045, rh - 0.015], [ro + 0.062, rh - 0.07], [ro + 0.055, rh - tail * 0.6], [ro + 0.05, rh - tail]);
    cloth(f, line, x0, x1, s, lean);
    const r = e.down < 0.92 ? 0.05 : 0.022;
    roll(f, x0, x1, rh - tail - r * 0.5, ro + 0.05 + r * 0.4, r, shade(s, 0.92), 8, lean);
    for (const t of [0.22, 0.78]) wire(f, line.map(([p, q]) => [mix(x0, x1, t), q + lean * t * 0.5 + 0.004, p + 0.008]), 0.005, cord, { b: [1, 0, 0] });
  },
  awning(f, w, e, about) {
    const s = blindSkin(w), b = e.balcony, r = 0.16, x0 = w.x0 - r, x1 = w.x1 + r, o = e.o + about.out + 0.05, top = w.h1 + 0.16, reach = mix(0.35, b ? Math.max(0.8, b.out + 0.15) : 0.85, Math.max(0.2, e.down)), drop = reach * 0.62, metal = { m: 'metal_painted', t: [206, 204, 198] }, fall = 0.2;
    roll(f, x0, x1, top, o, 0.05, s, 8);
    for (const x of [x0 + 0.03, x1 - 0.03]) f.box(x - 0.03, x + 0.03, top - 0.06, top + 0.06, e.o, o + 0.02, metal);
    cloth(f, [[o, top + 0.05], [o + reach * 0.5, top + 0.02 - drop * 0.52], [o + reach, top + 0.05 - drop]], x0, x1, s);
    roll(f, x0, x1, top + 0.035 - drop, o + reach, 0.02, metal, 6);
    const n = Math.max(4, Math.round((x1 - x0) / 0.2)), q = (x1 - x0) / n, h = top + 0.03 - drop, z = o + reach + 0.02;   // the valance ends in scallops
    for (let i = 0; i < n; i++) { const a = x0 + i * q; f.plate([[a, h], [a, h - fall * 0.7], [a + q * 0.25, h - fall * 0.94], [a + q * 0.5, h - fall], [a + q * 0.75, h - fall * 0.94], [a + q, h - fall * 0.7], [a + q, h]], z, s); }
    for (const x of [x0 + 0.05, x1 - 0.05]) wire(f, [[x, top - 0.75 * reach - 0.1, e.o], [x, top + 0.02 - drop, o + reach]], 0.011, metal, { b: [1, 0, 0], sides: 4 });
  },
};
const c_out = (b, e) => e.c.outAt((b.x0 + b.x1) / 2, b.h) + (b.out || 0.6);

/** Close bars that swell out over the lower part of the window, scrolls between two rails at the foot and under the head. */
function bellied(f, w, e, s, o) {
  const { x0, x1, h0 } = w, swell = w.grille.out ?? 0.18, n = Math.max(3, Math.round((x1 - x0) / 0.11)), p = (x1 - x0) / n, low = h0 + 0.03, high = Math.min(e.line.length > 4 ? Math.min(...e.line.slice(1, -1).map((q) => q[1])) : w.h1, w.h1) - 0.04, tall = high - low;
  const from = Math.max(o, e.o + 0.012), out = (h) => { const t = clamp((h - low) / tall, 0, 1); return from + swell * (t < 0.2 ? Math.sin(Math.PI / 2 * t / 0.2) : (0.5 + 0.5 * Math.cos(Math.PI * clamp((t - 0.2) / 0.75, 0, 1)))); };
  const steps = [0, 0.05, 0.11, 0.2, 0.32, 0.45, 0.58, 0.72, 0.86, 1].filter((_, i) => thrift < 2 && !f.mid || i % 3 === 0), foot = low + Math.min(0.34, tall * 0.17), head = high - Math.min(0.2, tall * 0.1);
  for (let i = 0; i <= n; i++) { const x = clamp(x0 + i * p, x0 + 0.012, x1 - 0.012), v = across(e.line, 0, x); if (v) wire(f, [...steps.map((t) => [x, low + tall * t, out(low + tall * t)]), ...(v[1] > high + 0.05 ? [[x, v[1], from]] : [])], 0.008, s, { b: [1, 0, 0] }); }
  for (const h of [low, foot, head, high]) { f.box(x0, x1, h - 0.009, h + 0.009, out(h) - 0.004, out(h) + 0.012, s); for (const x of [x0 + 0.006, x1 - 0.006]) f.box(x - 0.006, x + 0.006, h - 0.009, h + 0.009, o, out(h), s, 'f'); }
  if (f.mid) return;
  const m = Math.max(2, Math.round((x1 - x0) / 0.2)), q = (x1 - x0) / m;
  for (let i = 0; i < m; i++) for (const [a, b] of [[low, foot], [head, high]]) scroll(f, ESS, x0 + (i + 0.5) * q, (a + b) / 2, out((a + b) / 2) + 0.014, q * 0.8 * (i % 2 ? -1 : 1), (b - a) * 0.86, s);
}

function grille(f, w, e) {
  const s = skin(w.grille.skin, 'metal_painted', [36, 36, 38]), { x0, x1, h0 } = w, ornate = w.grille.style === 'ornate', high = w.h1 - h0, n = Math.max(2, Math.round((x1 - x0) / (ornate ? 0.17 : 0.125))), p = (x1 - x0) / n, o = e.o - Math.min(0.05, e.d * 0.35), rows = Math.max(2, Math.round(high / 0.75));
  if (w.grille.style === 'fan') { fanGrille(f, w, o, s); return; }
  if (w.grille.style === 'belly') { bellied(f, w, e, s, o); return; }
  const roof = (x) => across(e.line, 0, x)?.[1] ?? w.h1;
  for (let i = 1; i < n; i++) { const v = across(e.line, 0, x0 + i * p); if (v) bar(f, x0 + i * p, v[0], v[1], o, 0.015, s); }
  const hs = Array.from({ length: rows + 1 }, (_, i) => h0 + 0.09 + (high - 0.18) * i / rows);
  for (const h of hs) { const v = across(e.line, 1, h); if (v) f.box(v[0], v[1], h - 0.008, h + 0.008, o - 0.004, o + 0.012, s, 'lr'); }
  if (ornate && e.round) { strap(f, circle((x0 + x1) / 2, h0 + high / 2, (x1 - x0) * 0.24, high * 0.24, 16), o + 0.014, 0.014, s, true); return; }
  if (!ornate) return;
  const step = Math.ceil(n / 7);
  for (let i = 0; i < n; i += step) {
    const x = x0 + (i + 0.5) * p, m = (hs[0] + hs[1]) / 2, tall = hs[1] - hs[0];
    if (i / step % 2 === 0) scroll(f, ESS, x, m, o, p * 0.86 * (i / step % 4 ? -1 : 1), tall * 0.8, s);
    else if (roof(x) > hs[rows] - 0.02) ring(f, x, hs[rows] - p * 0.46, o, p * 0.42, p * 0.42, s);
  }
}

// ------------------------------------------------ balconies
function plan(b, o) {
  if (b.plan?.length > 2) return b.plan.map(([x, q]) => [x, o + q]).reverse();
  const { x0, x1 } = b, out = b.out || 0.6, O = o + out, m = (x0 + x1) / 2, line = [[x1, o]];
  if (b.shape === 'rounded') {
    const r = Math.min(0.4, out * 0.75, (x1 - x0) * 0.3);
    for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 * i / 5; line.push([x1 - r + r * Math.cos(a), O - r + r * Math.sin(a)]); }
    for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 * i / 5; line.push([x0 + r - r * Math.sin(a), O - r + r * Math.cos(a)]); }
  } else if (b.shape === 'bowed') {
    const rise = Math.min(out * 0.55, (x1 - x0) * 0.3), w = (x1 - x0) / 2, R = (w * w + rise * rise) / (2 * rise), a = Math.asin(Math.min(1, w / R));
    for (let i = 0; i <= 12; i++) { const t = a - 2 * a * i / 12; line.push([m + R * Math.sin(t), O - R + R * Math.cos(t)]); }
  } else line.push([x1, O], [x0, O]);
  line.push([x0, o]);
  return line;
}

/** The line cut at its sharp corners. */
function runs(line) {
  const out = [[line[0]]];
  for (let i = 1; i < line.length; i++) {
    out[out.length - 1].push(line[i]);
    if (i + 1 < line.length) { const a = side(line[i - 1], line[i]), b = side(line[i], line[i + 1]); if (a[0] * b[0] + a[1] * b[1] < 0.75) out.push([line[i]]); }
  }
  return out.map((r) => ({ line: r, long: r.slice(1).reduce((l, p, i) => l + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0) }));
}

/** A frame of its own at `t` metres along a run: x along the railing, o outward. */
function spot(f, run, t) {
  let i = 0, l = 0;
  for (; i + 2 < run.line.length; i++) { l = Math.hypot(run.line[i + 1][0] - run.line[i][0], run.line[i + 1][1] - run.line[i][1]); if (t <= l) break; t -= l; }
  const a = run.line[i], b = run.line[i + 1], n = side(a, b);
  l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = hinge(f, mix(a[0], b[0], t / l), mix(a[1], b[1], t / l), Math.atan2(-n[0], n[1]));
  g.inside = n[1] < 0.9;   // its back is seen from the street
  return g;
}

function allBalconies(f, c) {
  c.balconies.forEach((b, i) => {
    if (b.x1 - b.x0 < 0.2) return;
    const o = c.outAt((b.x0 + b.x1) / 2, b.h), line = plan(b, o), e = { i, o, line, c };
    if (!f.fine) {
      if (b.closed?.wall) { slab(f, b, e); bay(f, b, e); } else if (b.plan) sketchPlan(f, b, e); else sketch(f, b, e);
      if (b.plants > 0.8 && !b.closed && !b.plan) f.box(b.x0 + 0.06, b.x1 - 0.06, b.h, b.h + (b.rail?.h || 1) + 0.08, o, o + (b.out || 0.6) - 0.06, { m: 'plain', t: GREENS[2] }, 'b');
      return;
    }
    const was = thrift, near = f; f = aloft(f, b.h); if (f !== near) thrift = 3;
    slab(f, b, e); brackets(f, b, e);
    if (b.closed?.wall) bay(f, b, e);
    else if (b.closed?.panes && b.plan?.length > 2) {
      rail(f, b, e);
      slidingPanes(f, b, e);
    } else if (b.closed) gallery(f, b, e);
    else rail(f, b, e);
    if (b.stays) stays(f, b, e);
    if (b.plants > 0 && !b.closed) plants(f, b, e);
    if (b.flowers > 0 && !b.closed) flowers(f, b, e);
    f = near; thrift = was;
  });
}

/** Iron posts standing up from the railing, held to the wall by two struts. */
function stays(f, b, e) {
  const s = skin(b.stays.skin || b.rail?.skin, 'metal_painted', [38, 38, 40]), z = e.o + (b.out || 0.6) - 0.045, top = b.stays.h1 || b.h + 2.6, drop = (z - e.o) * 1.3;
  for (const x of b.stays.xs || []) {
    bar(f, x, b.h, top, z, 0.045, s, true);
    for (const q of [0.06, 0.28]) wire(f, [[x, top - q, z], [x, top - q - drop, e.o]], q < 0.1 ? 0.018 : 0.012, s, { b: [1, 0, 0], sides: 4 });
    lathe(f, [[0.022, 0], [0.05, 0.03], [0.03, 0.08], [0.045, 0.12], [0, 0.26]], x, top, z, s, 5);
    f.box(x - 0.05, x + 0.05, top - drop - 0.12, top - drop, e.o, e.o + 0.012, s);
  }
}

/** The floor or ceiling of a balcony; a free plan may have inward corners. */
function lid(f, b, line, h, s, up) {
  if (!b.plan) { fan(f, line, h, s, [0, up, 0], flat); return; }
  for (const t of THREE.ShapeUtils.triangulateShape(line.map((p) => new THREE.Vector2(...p)), [])) f.tri(...t.map((i) => flat(line[i], h)), s, [0, up, 0]);
}

/** A bay of masonry: a wall on every side of its plan, with windows of its own. */
function bay(f, b, e) {
  const q = b.closed, s = skin(q.wall, 'stucco_smooth'), top = q.h1 || b.h + 2.8, L = e.line, last = L.length - 2, long = (i) => Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]);
  let front = 0;
  for (let i = 1; i <= last; i++) if (long(i) > long(front)) front = i;
  const face = (w) => (typeof w.face === 'number' ? last + 1 - w.face : { left: last, right: 0 }[w.face] ?? front), all = (q.windows || []).flatMap((w) => (w.hs || [w.h0]).flatMap((h) => (w.xs || [w.x0]).map((x) => ({ ...w, x0: x, x1: w.x1 + x - w.x0, h0: b.h + h, h1: b.h + w.h1 + h - w.h0 }))));
  for (let i = 0; i <= last; i++) {
    const l = long(i), g = spot(f, { line: [L[i], L[i + 1]], long: l }, l), own = all.filter((w) => face(w) === i && w.x0 > 0.01 && w.x1 < l - 0.01 && w.h0 > b.h && w.h1 < top), c = { balconies: [], windows: own, ground: [], x0: 0, x1: l, outAt: () => 0, skinAt: () => s };
    g.plate([[0, b.h], [l, b.h], [l, top], [0, top]], 0, s, 0, own.map((w) => outline({ ...w, shoulders: 0 })));
    own.forEach((w, j) => {
      const d = clamp(w.depth ?? 0.12, 0.03, 1), n = 500 + e.i * 40 + i * 12 + j, line = outline(w), hole = outline({ ...w, shoulders: 0 }), cx = (w.x0 + w.x1) / 2, ch = (w.h0 + w.h1) / 2;
      if (f.fine) hole.forEach((p, k) => { const t = hole[(k + 1) % hole.length]; g.quad([...p, 0], [...t, 0], [...t, -d], [...p, -d], s, [cx - (p[0] + t[0]) / 2, ch - (p[1] + t[1]) / 2, 0]); });
      dress(g, w, { i: n, c, balcony: null, d, seed: Math.floor(f.dice(n, w.x0, w.h0) * 1000) / 1000, o: 0, back: -d, round: w.head === 'circle', soft: w.shoulders > 0 && (w.head || 'flat') === 'flat', door: w.h1 - w.h0 > 1.95, frame: skin(w.frame?.skin, 'wood_painted', [214, 208, 196]), line, down: clamp(w.blind?.down ?? 0.3, 0, 1) });
    });
  }
  sweep(f, L, [[0, top + 0.05], [0.05, top + 0.05], [0.05, top - 0.02], [0, top - 0.05]], s, { at: flat });
  lid(f, b, L, top + 0.05, s, 1);
}

// Dense etched glass hides the background. Keep the frame finish independent.
const railGlass = r => ({ m: 'plain', t: r.frosted || [150, 172, 172] });

/** From afar, a balcony or bay of free plan. */
function sketchPlan(f, b, e) {
  const t = b.slab?.thick || 0.15, L = e.line, r = b.rail || {}, k = skin(r.skin, 'metal_painted', [38, 38, 40]), top = b.h + (r.h || 1), side_ = (h0, h1, s) => sweep(f, L, [[0, h1], [0, h0]], s, { at: flat });
  side_(b.h - t, b.h, skin(b.slab?.skin, 'stucco_smooth', [200, 190, 172])); lid(f, b, L, b.h - t, skin(b.slab?.skin, 'stucco_smooth', [200, 190, 172]), -1);
  if (b.closed) {
    side_(b.h, b.closed.h1, skin(b.closed.frame, 'wood_painted', [214, 208, 196])); lid(f, b, L, b.closed.h1, k, 1);
    sweep(f, shift(L, 0.01), [[0, b.closed.h1 - 0.2], [0, b.h + (r.h || 0.9)]], DARK, { at: flat });
    return;
  }
  if (['solid', 'glass', 'mixed'].includes(r.type)) { side_(b.h, top, r.type === 'glass' ? railGlass(r) : k); return; }
  side_(top - 0.05, top, k); side_(b.h + 0.06, b.h + 0.1, k);
  if (r.style === 'mesh') { screen(f, L, b.h + 0.1, top - 0.05, meshSkin(r, k)); return; }
  for (const run of runs(L)) { const n = Math.max(1, Math.round(run.long / 0.35)); for (let i = 0; i < n; i++) { const g = spot(f, run, (i + 0.5) * run.long / n); g.quad([-0.011, b.h, 0], [0.011, b.h, 0], [0.011, top, 0], [-0.011, top, 0], k, [0, 0, 1]); } }
}

/** From afar: a slab and a few bars. */
function sketch(f, b, e) {
  const t = b.slab?.thick || 0.15, s = skin(b.slab?.skin, 'stucco_smooth', [200, 190, 172]), O = e.o + (b.out || 0.6), { x0, x1, h } = b, r = b.rail || {}, k = skin(r.skin, 'metal_painted', [38, 38, 40]), top = h + (r.h || 1);
  f.box(x0, x1, h - t, h, e.o, O, s, 't');
  if (b.closed) {
    const v = skin(b.closed.frame, 'wood_painted', [214, 208, 196]), n = Math.max(2, Math.round((x1 - x0) / 0.8));
    f.box(x0, x1, h, b.closed.h1, e.o, O - 0.03, v);
    for (let i = 0; i < n; i++) f.quad(...[[i + 0.08, 0], [i + 0.92, 0], [i + 0.92, 1], [i + 0.08, 1]].map(([a, q]) => [mix(x0, x1, a / n), mix(top, b.closed.h1 - 0.2, q), O]), DARK, [0, 0, 1]);
    return;
  }
  if (b.flowers > 0) { const m = (x0 + x1) / 2, w = (x1 - x0) * 0.42 * Math.min(1, b.flowers + 0.2); f.box(m - w, m + w, top - 0.2, top + 0.14, O, O + 0.16, { m: 'plain', t: GREENS[1] }); }
  if (['solid', 'glass', 'mixed'].includes(r.type)) { const m = r.type === 'mixed' ? h + (r.h || 1) * 0.55 : top; f.box(x0, x1, h, m, e.o, O - 0.02, r.type === 'glass' ? railGlass(r) : k, 'b'); if (r.type !== 'mixed') return; }
  const at = O - 0.04, n = clamp(Math.round((x1 - x0) / 0.3), 3, 14), w = r.type === 'balustrade' ? 0.1 : 0.022;
  f.box(x0, x1, top - 0.05, top, e.o, at, k, 'tb'); f.quad([x0, h + 0.06, at], [x1, h + 0.06, at], [x1, h + 0.1, at], [x0, h + 0.1, at], k, [0, 0, 1]);
  if (r.style === 'mesh') { screen(f, [[x1, e.o], [x1, at], [x0, at], [x0, e.o]], h + 0.1, top - 0.05, meshSkin(r, k)); return; }
  for (let i = 0; i <= n; i++) { const x = mix(x0 + w, x1 - w, i / n); f.quad([x - w / 2, h, at], [x + w / 2, h, at], [x + w / 2, top, at], [x - w / 2, top, at], k, [0, 0, 1]); }
}

const NOSE = {
  plain: [[0, 0], [0, -1]],
  moulded: [[-0.012, 0], [0, -0.06], [0, -0.3], [-0.022, -0.34], [-0.022, -0.44], [-0.012, -0.52], [-0.018, -0.66], [-0.045, -0.8], [-0.085, -0.88], [-0.085, -1]],
  stone: [[-0.015, 0], [0, -0.1], [0, -0.72], [-0.035, -0.84], [-0.05, -1]],
};
function slab(f, b, e) {
  const q = b.slab || {}, t = clamp(q.thick || 0.15, 0.04, 0.8), s = skin(q.skin, 'stucco_smooth', [200, 190, 172]), rows = (NOSE[q.style] || NOSE.plain).filter((_, i, l) => l.length < 6 || !(thrift < 2 ? [1, 5] : [1, 5, 6, 8]).includes(i)).map(([d, z]) => [d, b.h + z * t]);
  if (b.plan) { slabPlan(f, b, e, rows, t, s); return; }
  sweep(f, e.line, rows, s, { at: flat });
  lid(f, b, shift(e.line, rows[0][0]), b.h, shade(s, 0.92), 1);
  lid(f, b, shift(e.line, rows[rows.length - 1][0]), b.h - t, s, -1);
}

/** The slab of a free plan: it runs back to the wall beside or on a band that stands out, and lies close against its side. */
function slabPlan(f, b, e, rows, t, s) {
  const mid = b.h - t / 2, face = (x) => e.c.outAt(x, mid), near = (x) => Math.max(face(x - 0.08), face(x), face(x + 0.08)), L = e.line.map((p) => [...p]), ends = Math.hypot(L[0][0] - L[L.length - 1][0], L[0][1] - L[L.length - 1][1]) > 0.02;
  if (ends) for (const first of [true, false]) {
    const p = first ? L[0] : L[L.length - 1], back = face(p[0]);
    if (near(p[0]) > 0.15 && p[1] > back + 0.02) { if (first) L.unshift([p[0], back]); else L.push([p[0], back]); }
  }
  if (L.some(([x, o]) => near(x) > 0.15 && o < near(x) - 0.03)) rows = [[0, b.h], [0, b.h - t]];   // where it meets a band a moulding would run into it or leave a slit
  const deep = L.slice(1).map((q, i) => { const p = L[i], n = side(p, q), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return Math.abs(n[0]) > 0.7 && face(m[0] + n[0] * 0.06) > Math.max(0.15, m[1]); });
  if (!deep.some(Boolean)) {
    sweep(f, L, rows, s, { at: flat });
    lid(f, b, shift(L, rows[0][0]), b.h, shade(s, 0.92), 1); lid(f, b, shift(L, rows[rows.length - 1][0]), b.h - t, s, -1);
    return;
  }
  const ring = (d) => L.map((p, i) => {   // each corner where its two sides meet, a side against a band staying where it is
    const a = i ? side(L[i - 1], p) : null, c = i < L.length - 1 ? side(p, L[i + 1]) : null, da = a && deep[i - 1] ? 0.02 : d, dc = c && deep[i] ? 0.02 : d;
    if (!a || !c) { const n = a || c, k = a ? da : dc; return [p[0] + n[0] * k, p[1] + n[1] * k]; }
    const det = a[0] * c[1] - a[1] * c[0];
    if (Math.abs(det) < 0.05) return [p[0] + a[0] * da, p[1] + a[1] * da];
    return [p[0] + (da * c[1] - dc * a[1]) / det, p[1] + (dc * a[0] - da * c[0]) / det];
  });
  const rings = rows.map(([d]) => ring(d));
  for (let i = 0; i + 1 < L.length; i++) {
    if (deep[i]) continue;
    const n = side(L[i], L[i + 1]);
    for (let k = 0; k + 1 < rows.length; k++) f.quad(flat(rings[k][i], rows[k][1]), flat(rings[k][i + 1], rows[k][1]), flat(rings[k + 1][i + 1], rows[k + 1][1]), flat(rings[k + 1][i], rows[k + 1][1]), s, [n[0] * (rows[k][1] - rows[k + 1][1]), rows[k + 1][0] - rows[k][0], n[1] * (rows[k][1] - rows[k + 1][1])]);
  }
  lid(f, b, rings[0], b.h, shade(s, 0.92), 1); lid(f, b, rings[rings.length - 1], b.h - t, s, -1);
}

function brackets(f, b, e) {
  const q = b.brackets || {}, style = q.style || 'none', n = clamp(Math.round(q.n ?? 2), 0, 14);
  if (style === 'none' || !n) return;
  const iron = style === 'iron', s = skin(q.skin || (iron ? b.rail?.skin : b.slab?.skin), iron ? 'metal_painted' : 'stucco_smooth', iron ? [38, 38, 40] : [200, 190, 172]), top = b.h - (b.slab?.thick || 0.15), out = b.out || 0.6, edge = Math.min(0.3, (b.x1 - b.x0) * 0.14), o = e.o;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (b.x0 + b.x1) / 2 : mix(b.x0 + edge, b.x1 - edge, i / (n - 1)), deep = (b.shape === 'bowed' ? 0.6 : 0.8) * out;
    if (style === 'quarter' || style === 'ess') {   // side views: a quarter round, hollow or full, and an S; `w` across, `h` down
      const w = (q.w || 0.14) / 2, tall = q.h || Math.min(0.9, deep * 1.05), N = thrift ? 5 : 9, V = Array.from({ length: N + 1 }, (_, j) => { const t = j / N * Math.PI / 2; return style === 'quarter' ? (q.full ? [deep * Math.cos(t), -0.07 - (tall - 0.07) * Math.sin(t)] : [0.05 + (deep - 0.05) * (1 - Math.sin(t)), -0.07 - (tall - 0.07) * (1 - Math.cos(t))]) : [deep * mix(1, 0.12, j / N) + deep * 0.13 * Math.sin(j / N * TAU), -0.07 - (tall - 0.07) * j / N]; });
      extrude(f, [[0, 0], [deep, 0], ...V, [0, -tall]].map(([a, h]) => [o + a, top + h]), x - w, x + w, s); f.box(x - w - 0.02, x + w + 0.02, top - 0.05, top, o, o + deep + 0.02, s, 't');
      continue;
    }
    if (iron) {
      const k = 0.02, tall = Math.min(0.6, deep * 0.95);
      f.box(x - k, x + k, top - 0.016, top, o, o + deep, s, 't'); f.box(x - k, x + k, top - tall, top, o, o + 0.014, s, 't');
      const arc = Array.from({ length: 8 }, (_, j) => { const a = j / 7; return [x, top - 0.02 - tall * 0.94 * (1 - Math.sin(a * Math.PI / 2)), o + 0.02 + deep * 0.86 * (1 - Math.cos(a * Math.PI / 2))]; });
      wire(f, arc, 0.013, s, { b: [1, 0, 0], sides: 4 });
      wire(f, CEE.map((p) => [x, top - tall * 0.25 + p[1] * tall * 0.36, o + deep * 0.24 - p[0] * deep * 0.26]), 0.009, s, { b: [1, 0, 0] });
    } else if (style === 'block') {
      const w = 0.09, tall = 0.24, P = [[0, 0], [deep, 0], [deep, -tall * 0.42], ...[0.2, 0.45, 0.7, 0.9, 1].map((a) => [deep * (1 - 0.62 * Math.sin(a * Math.PI / 2)), -tall * (0.42 + 0.58 * (1 - Math.cos(a * Math.PI / 2)))]), [0, -tall]];
      extrude(f, P.map(([a, h]) => [o + a, top + h]), x - w, x + w, s);
    } else {
      f.box(x - 0.1, x + 0.1, top - 0.045, top, o, o + deep + 0.03, s, 't');
      console_(f, x, 0.15, top - 0.045, o, deep, clamp(deep * 0.95, 0.3, 0.62), s);
    }
  }
}

const TURNED = [[0.055, 0], [0.055, 0.07], [0.03, 0.11], [0.066, 0.34], [0.05, 0.52], [0.024, 0.8], [0.034, 0.87], [0.055, 0.92], [0.055, 1]];
const SLIM = [[0.011, 0.05], [0.027, 0.2], [0.009, 0.34]], KNOB = [[0.009, 0.8], [0.018, 0.84], [0.009, 0.88]];   // turned iron: a vase at the foot, a ring near the top
/** Outline of a cast baluster [half its breadth, height]: leaves at the foot, a collar in the middle, a capital. */
const CAST = [[0.03, 0], [0.036, 0.07], [0.014, 0.16], [0.028, 0.23], [0.013, 0.32], [0.012, 0.47], [0.025, 0.5], [0.012, 0.54], [0.011, 0.84], [0.026, 0.9], [0.03, 1]], CAST_FEW = [0, 2, 3, 4, 6, 8, 10];
/** Rods that lean out over the upper rail and curl: [outward, height]. */
const OUTCURL = [[0, 0], [0, 0.66], [0.018, 0.86], [0.055, 1], [0.1, 1.075], [0.135, 1.085]];
const BELLY = [[0, 0.02], [0.07, 0.075], [0.115, 0.17], [0.125, 0.29], [0.085, 0.44], [0.025, 0.58], [0, 0.7]];

/** Wire mesh along a line seen from above, from h0 to h1. */
function screen(f, line, h0, h1, s, weave = [0.02, 0.29, 1]) {
  let u = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = side(p, q);
    f.mesh([flat(p, h0), flat(q, h0), flat(q, h1), flat(p, h1)], [[u, h0], [u + l, h0], [u + l, h1], [u, h1]], s, weave, [n[0], 0, n[1]]);
    u += l;
  }
}
const meshSkin = (r, s) => (r.mesh ? skin(r.mesh, 'metal_painted') : shade(s, 0.7));

function rail(f, b, e) {
  const r = b.rail || {}, type = r.type || 'iron', masonry = type === 'solid' || type === 'balustrade' || type === 'mixed', s = skin(r.skin, masonry ? 'stucco_smooth' : 'metal_painted', masonry ? [206, 196, 178] : [38, 38, 40]), H = clamp(r.h || 1, 0.3, 1.8), h = b.h, top = h + H;
  const along = (line, h0, h1, w, k = s) => sweep(f, line, [[-w / 2, h1], [w / 2, h1], [w / 2, h0], [-w / 2, h0], [-w / 2, h1]], k, { at: flat });
  /** The same of thin iron, without its upper side: nobody looks down on 14 mm. */
  const slat = (line, h0, h1, w) => sweep(f, line, f.mid || h1 - h0 < 0.013 && thrift > 1 ? [[w / 2, h1], [w / 2, h0], [-w / 2, h0]] : [[w / 2, h1], [w / 2, h0], [-w / 2, h0], [-w / 2, h1]], s, { at: flat });
  if (type === 'solid' && r.style === 'square_perforated') {
    const line = shift(e.line, -0.025);
    along(line, h, h + 0.03, 0.035);
    along(line, top - 0.035, top, 0.045);
    screen(f, line, h + 0.03, top - 0.035, s, [0.072, 0.46, 0]);
    for (const { line: [p] } of runs(line).slice(1)) bar(f, p[0], h, top - 0.035, p[1], 0.035, s, true);
    return;
  }
  if (type === 'solid' || type === 'mixed') {
    const tall = type === 'mixed' ? H * 0.55 : H, L = shift(e.line, -0.012), t = 0.1;
    sweep(f, L, [[-t, h], [-t, h + tall - 0.05]].map(([d, z]) => [d, z]), s, { at: flat });
    const face = [[0, h + tall - 0.05]];
    if (type === 'solid' && r.curl > 0) {
      const out = Math.min(r.curl, H * 0.25), n = f.mid ? 3 : 6;
      for (let i = 1; i <= n; i++) {
        const q = i / n;
        face.push([out * q ** 3, mix(top - 0.05, h, q)]);
      }
    }
    face.push([0, h]);
    sweep(f, L, face, s, { at: flat });
    sweep(f, L, [[-t - 0.02, h + tall - 0.05], [-t - 0.02, h + tall], [0.018, h + tall], [0.025, h + tall - 0.01], [0.025, h + tall - 0.05], [-t - 0.02, h + tall - 0.05]], shade(s, 1.04), { at: flat });
    if (type === 'mixed') { const m = { m: 'metal_painted', t: [44, 44, 46] }, P = shift(L, -t / 2); for (const k of [0.55, 1]) along(P, h + mix(tall, H, k) - 0.03, h + mix(tall, H, k), 0.03, m); for (const run of runs(P)) { const n = Math.max(1, Math.round(run.long / 0.9)); for (let i = 0; i <= n; i++) bar(spot(f, run, clamp(run.long * i / n, 0.02, run.long - 0.02)), 0, h + tall, top - 0.02, 0, 0.028, m, true); } }
    return;
  }
  if (type === 'balustrade') {
    const L = shift(e.line, -0.09), foot = 0.09, cap = 0.1;
    along(L, h, h + foot, 0.15);
    sweep(f, L, [[-0.085, top - cap], [-0.085, top], [0.08, top], [0.09, top - 0.015], [0.09, top - 0.05], [0.065, top - cap], [-0.085, top - cap]], s, { at: flat });
    const all = runs(L), long = all.reduce((l, q) => l + q.long, 0), pitch = Math.max(0.2, long / 26);
    for (const run of all) { const n = Math.max(1, Math.round((run.long - 0.14) / pitch)); for (let i = 0; i < n; i++) { const g = spot(f, run, 0.07 + (run.long - 0.14) * (i + 0.5) / n); if (r.style === 'square') g.box(-0.045, 0.045, h + foot, top - cap, -0.045, 0.045, s, 'tb'); else lathe(g, (thrift > 1 ? TURNED.filter((_, j) => ![1, 4, 6, 7].includes(j)) : TURNED).map(([a, q]) => [a, q * (H - foot - cap)]), 0, h + foot, 0, s, less(6, 4), !g.inside); } }
    if (r.style === 'square') {   // solid piers at the corners and against the house
      const P = shift(e.line, -0.115), k = 0.12;
      all.slice(1).forEach(({ line: [p] }) => { const q = P.reduce((a, v) => (Math.hypot(v[0] - p[0], v[1] - p[1]) < Math.hypot(a[0] - p[0], a[1] - p[1]) ? v : a)); f.box(q[0] - k, q[0] + k, h, top + 0.025, q[1] - k, q[1] + k, s, 'b'); f.quad([q[0] - k, h, q[1] - k], [q[0] + k, h, q[1] - k], [q[0] + k, top + 0.025, q[1] - k], [q[0] - k, top + 0.025, q[1] - k], s, [0, 0, -1]); });
      for (const p of [P[0], P[P.length - 1]]) f.box(p[0] - k, p[0] + k, h, top + 0.025, p[1], p[1] + 0.16, s, 'b');
      return;
    }
    all.slice(1).forEach(({ line: [p] }) => f.box(p[0] - 0.075, p[0] + 0.075, h, top - 0.02, p[1] - 0.075, p[1] + 0.075, s, 'tb'));
    return;
  }
  const style = r.style || 'plain', belly = style === 'belly' && type === 'iron', reach = Math.max(...e.line.map((p) => Math.abs(p[1] - e.line[0][1]))),   // never moved in by as much as the balcony is deep: its sides would have no length
    L = shift(e.line, -Math.min(belly ? 0.15 : 0.045, reach > 0.001 ? reach * 0.6 : 1)), all = runs(L), long = all.reduce((l, q) => l + q.long, 0);
  const corners = (w, knob) => all.slice(1).forEach(({ line: [p] }) => { bar(f, p[0], h, top + (knob ? 0.03 : 0), p[1], w, s, true); if (knob) ball(f, p[0], top + 0.055, p[1], 0.032, s); });
  if (type === 'glass') {
    along(L, top - 0.035, top, 0.05);
    if (r.frosted) sweep(f, L, [[0, top - 0.05], [0, h + 0.07]], railGlass(r), { at: flat });
    for (const run of all) {
      const n = Math.max(1, Math.round(run.long / 1.1)), l = run.line;
      if (l.length === 2) for (let i = 1; i < n; i++) bar(spot(f, run, i * run.long / n), 0, h, top - 0.03, 0, 0.035, s, true);
      if (r.frosted) continue;
      for (let i = 0; i + 1 < l.length; i++) f.clear([l[i][0], h + 0.07, l[i][1]], [l[i + 1][0], h + 0.07, l[i + 1][1]], [l[i + 1][0], top - 0.05, l[i + 1][1]], [l[i][0], top - 0.05, l[i][1]], [186, 214, 210]);
    }
    corners(0.04); return;
  }
  if (style === 'mesh') {   // wire mesh in frames, held by posts in pairs
    along(L, top - 0.04, top, 0.045); along(L, h + 0.05, h + 0.08, 0.03);
    screen(f, L, h + 0.08, top - 0.04, meshSkin(r, s));
    for (const run of all) {
      const [p, q] = [run.line[0], run.line[run.line.length - 1]], front = Math.abs(p[1] - q[1]) < 0.01, n = Math.max(1, Math.round(run.long / 1.6));
      const at = r.posts && front ? r.posts.map((x) => Math.abs(p[0] - x)).filter((t, i) => (r.posts[i] - p[0]) * (r.posts[i] - q[0]) < 0) : r.posts ? [] : Array.from({ length: n - 1 }, (_, i) => run.long * (i + 1) / n);
      for (const t of at) for (const d of [-0.05, 0.05]) if (t + d > 0.02 && t + d < run.long - 0.02) bar(spot(f, run, t + d), 0, h, top - 0.02, 0, 0.035, s, true);
    }
    corners(0.04); for (const p of [L[0], L[L.length - 1]]) bar(f, p[0], h, top - 0.02, p[1] + 0.02, 0.035, s, true);
    return;
  }
  if (style === 'horizontal') {
    const n = 6;
    along(L, top - 0.04, top, 0.045);
    for (let i = 0; i < n; i++) { const q = h + 0.1 + (H - 0.2) * i / (n - 1); sweep(f, L, [[-0.01, q], [0, q + 0.011], [0.01, q], [0, q - 0.011], [-0.01, q]], s, { at: flat }); }
    for (const run of all) { const k = Math.max(1, Math.round(run.long / 1.1)); for (let i = 1; i < k; i++) bar(spot(f, run, run.long * i / k), 0, h, top - 0.03, 0, 0.03, s, true); }
    corners(0.04); return;
  }
  if (style === 'outcurl') {
    const B = shift(L, -0.075), step = Math.max(0.16, long / 60);
    for (const q of [top - 0.05, top - 0.25]) sweep(f, B, [[-0.018, q - 0.018], [-0.018, q + 0.018], [0.018, q + 0.018], [0.018, q - 0.018], [-0.018, q - 0.018]], s, { at: flat });
    for (const run of runs(B)) {
      const n = Math.max(1, Math.round(run.long / step)), k = Math.max(1, Math.round(run.long / 1.3));
      for (let i = 0; i < n; i++) wire(spot(f, run, (i + 0.5) * run.long / n), OUTCURL.filter((_, j) => thrift < 2 || j !== 4).map(([d, q]) => [0, h + q * H, 0.024 + d]), 0.0105, s, { b: [1, 0, 0] });
      for (let i = 0; i <= k; i++) bar(spot(f, run, clamp(run.long * i / k, 0.02, run.long - 0.02)), 0, h, top - 0.05, -0.006, 0.03, s, true);
    }
    return;
  }
  // Forged bars stand equally close everywhere; on a long balcony fewer of them carry an ornament.
  const [pitch, cost] = { plain: [0.115, 0], twisted: [0.115, 62], rings: [0.12, 48], scrolls: [0.24, 84], turned: [0.135, 0], belly: [0.125, 0], panel: [0.25, 132], lozenge: [0.36, 0], wrought: [0.46, 0] }[style] || [0.115, 0], room = long > 5 ? 1100 : 750, low = h + 0.075;
  const every = Math.max(style === 'twisted' ? 2 : 1, Math.ceil(long / pitch * cost * (thrift && style !== 'twisted' ? 0.35 : 1) / less(room))), step = Math.max(r.cast && style === 'turned' ? [0.115, 0.115, 0.125, 0.125][thrift] : pitch, long * (belly ? 38 / 1000 : 1 / 90)) * [1, 1, 1.05, 1.15][thrift];
  sweep(f, L, [[-0.024, top - 0.014], [-0.012, top], [0.012, top], [0.024, top - 0.014], [-0.024, top - 0.022]].slice(1), s, { at: flat });
  slat(belly ? shift(L, 0.07) : L, low - 0.007, low + 0.007, 0.024);
  const cast = !!r.cast && !belly, fat = cast ? 2.1 : 1, hh = r.head && !belly ? clamp(r.head_h || 0.14, 0.08, H * 0.3) : 0;
  const fh = r.foot && !belly ? clamp(r.foot_h || 0.22, 0.1, H * 0.45) : 0, short = r.foot === 'turned';
  /** An ornamental band along the railing. */
  const lace = (kind, from, fh, edge) => {
    if (f.mid && !f.high) {   // from afar a band of leaning bars, as dense as the scrolls
      slat(L, edge - 0.006, edge + 0.006, 0.018);
      for (const run of all) { const n = Math.max(1, Math.round(run.long / Math.max(0.12, fh * 0.6))), p = run.long / n; for (let i = 0; i < n; i++) { const g = spot(f, run, (i + 0.5) * p), k = i % 2 ? 1 : -1, w = 0.011 * fat; g.quad([-p / 2 * k - w, from, 0.004], [-p / 2 * k + w, from, 0.004], [p / 2 * k + w, from + fh, 0.004], [p / 2 * k - w, from + fh, 0.004], s, [0, 0, 1]); } }
      return;
    }
    const m = from + fh / 2, R = fh / 2 - 0.008, w = 0.011 * fat;
    slat(L, edge - 0.006, edge + 0.006, 0.018);
    for (const run of all) {
      const pace = { rings: fh, interlaced: fh * (cast ? [0.56, 0.75, 0.85, 1][thrift] : 0.56) }[kind] || (kind === 'turned' ? step : clamp(fh * 0.55, step, 0.2)), n = Math.max(1, Math.round(run.long / pace)), p = run.long / n;
      for (let i = 0; i < n; i++) {
        const g = spot(f, run, (i + 0.5) * p);
        if (kind === 'turned') lathe(g, [[0.007, 0], [0.021 * (cast ? 1.4 : 1), fh * 0.5], [0.007, fh]], 0, from, 0, s, 4, !g.inside);
        else if (kind === 'rings' || kind === 'interlaced') strap(g, circle(0, m, Math.min(R, kind === 'rings' ? p / 2 : R), R, [10, 8, 7, 6][thrift]), i % 2 ? 0.009 : 0.011, w, s, true);
        else strap(g, hooked(p * 0.97 * (i % 2 ? -1 : 1), R * 2).map(([x, q]) => [x, m + q]), 0.01, cast ? 0.019 : 0.01, s);   // two by two they make hearts
        if (cast && kind !== 'turned' && fh > 0.15) for (const [x, y] of thrift > 1 ? [[0, 0]] : [[0, 0], [p / 2, 0.33], [p / 2, -0.33]]) { const v = Math.min(0.03, fh * 0.13), h = m + y * fh; g.quad([x - v, h, 0.013], [x, h - v * 1.3, 0.013], [x + v, h, 0.013], [x, h + v * 1.3, 0.013], s, [0, 0, g.inside ? -1 : 1]); }   // leaves cast on the crossings
      }
    }
  };
  if (fh) lace(r.foot, low, fh, low + fh);
  if (hh) lace(r.head, top - 0.02 - hh, hh, top - 0.02 - hh);
  const band = { rings: 0.125, scrolls: 0.11, panel: 0.13 }[style] || 0;
  if (band) slat(L, top - band - 0.012, top - band, 0.018);
  if (belly) slat(L, h + H * 0.7 - 0.006, h + H * 0.7 + 0.006, 0.02);
  for (const run of all) {
    const n = Math.max(1, Math.round(run.long / step)), p = run.long / n;
    for (let i = 0; i < n; i++) {
      const g = spot(f, run, (i + 0.5) * p), back = g.inside, rich = i % every === (n - 1 >> 1) % every, foot = short && fh ? low + fh : low - 0.02, head = top - 0.018 - hh, w = cast ? 0.023 : 0.014;
      if (belly) { wire(g, [...BELLY.filter((_, j) => !thrift || (j !== 1 && (thrift < 2 || j !== 5))).map(([d, q]) => [0, h + q * H, d]), [0, head, 0]], 0.0085, s, { b: [1, 0, 0] }); continue; }
      if (style === 'turned') {
        const at = fh ? low + fh : low, tall = head - at;
        if (cast) {   // cast ones are flat and broad: their outline, crossed by a narrower one
          const rows = CAST.filter((_, j) => thrift < 2 || CAST_FEW.includes(j));
          for (let j = 0; j + 1 < rows.length; j++) {
            const [a, p] = rows[j], [c, q] = rows[j + 1], y = at + p * tall, z = at + q * tall;
            g.quad([-a, y, 0.004], [a, y, 0.004], [c, z, 0.004], [-c, z, 0.004], s, [0, 0, back ? -1 : 1]);
            if (thrift < 3) g.quad([0, y, -a * 0.6], [0, y, a * 0.6], [0, z, c * 0.6], [0, z, -c * 0.6], s, [i % 2 ? 1 : -1, 0, 0.3]);
          }
          if (fh) bar(g, 0, foot, at, 0, 0.016, s, back);
          if (i % 2 && i + 1 < n && thrift < 3) strap(g, [[0, head - 0.02], [p * 0.25, head - 0.075], [p * 0.5, head - 0.09], [p * 0.75, head - 0.075], [p, head - 0.02]], 0.004, 0.024, s);   // garlands join them two by two
          continue;
        }
        bar(g, 0, foot, head, 0, 0.016, s, back);
        lathe(g, SLIM.map(([a, q]) => [a, q * tall]), 0, at, 0, s, thrift ? 4 : 5, !back);
        if (thrift < 2) lathe(g, KNOB.map(([a, q]) => [a, q * tall]), 0, at, 0, s, 4, !back);
        continue;
      }
      if (style === 'twisted' && rich) {
        const a = h + H * 0.28, z = h + H * 0.72, k = 0.0105, R = less(4, 2);
        bar(g, 0, foot, a, 0, w, s, back); bar(g, 0, z, head, 0, w, s, back);
        const P = (j, q) => { const t = Math.PI / 4 + Math.PI / 2 * q + j; return [k * Math.cos(t), mix(a, z, j / R), k * Math.sin(t)]; };
        for (let j = 0; j < R; j++) for (let q = 0; q < 4; q++) { const m = Math.PI / 2 * (q + 1) + j + 0.5; g.quad(P(j, q), P(j, q + 1), P(j + 1, q + 1), P(j + 1, q), s, [Math.cos(m), 0, Math.sin(m)]); }
        if (!thrift) for (const q of [a, z]) g.box(-0.013, 0.013, q - 0.012, q + 0.012, -0.013, 0.013, s);
        continue;
      }
      if (style === 'rings') { bar(g, 0, foot, top - band, 0, w, s, back); if (rich) ring(g, 0, top - band / 2 - 0.012, 0, Math.min(p * 0.46, 0.052), 0.048, s); continue; }
      if (style === 'scrolls') {
        bar(g, -p / 2, foot, head, 0, w, s, back);
        if (!rich) { bar(g, 0, foot, top - band, 0, w, s, back); continue; }
        const way = Math.floor(i / every) % 2 ? -1 : 1, m = top - band;
        scroll(g, ESS, 0, (low + m) / 2, 0, p * 0.86 * way, (m - low) * 0.94, s, 0.0085);
        continue;
      }
      if (style === 'lozenge') {   // rods crossed from rail to rail, a small ring in each lozenge
        const from = fh ? low + fh : low, a = p / 2, m = (from + head) / 2;
        for (const way of [-1, 1]) wire(g, [[-a * way, from, way * 0.006], [a * way, head, way * 0.006]], 0.0085, s);
        g.box(-0.016, 0.016, m - 0.016, m + 0.016, -0.012, 0.016, s, 'tb');
        if (i) { strap(g, circle(a, m, 0.034, 0.034, less(8, 6)), 0, 0.012, s, true); for (const way of [-1, 1]) strap(g, [[a + way * 0.034, m], [a + way * 0.085, m]], 0, 0.012, s); }
        continue;
      }
      if (style === 'wrought') {   // a great ring with two scrolls back to back, an ogee under it
        const from = fh ? low + fh : low, tall = head - from, R = Math.min(p * 0.46, tall * 0.33), y = head - R - 0.01, k = 0.018;
        bar(g, p / 2, from - 0.02, head, 0, 0.018, s, back);
        if (!i) bar(g, -p / 2, from - 0.02, head, 0, 0.018, s, back);
        strap(g, circle(0, y, R, R, less(18, 12)), 0.004, k, s, true);
        for (const way of [-1, 1]) {
          const half = [[0.3, 0.06], [0.6, 0.27], [0.66, 0.55], [0.42, 0.72], [0.2, 0.58], [0.3, 0.42]].slice(0, thrift > 1 ? 5 : 6).map(([a, b]) => [a * R, y + way * b * R]);
          strap(g, [...half.map(([a, b]) => [-a, b]).reverse(), [0, y + way * 0.02 * R], ...half], 0.008, k, s);
          strap(g, [[way * R * 0.98, y - R * 0.2], [way * R * 0.9, y - R * 0.75], [way * R * 0.62, mix(from, y - R, 0.72)], [way * R * 0.26, mix(from, y - R, 0.3)], [0, from]], 0, k, s);
        }
        strap(g, Array.from({ length: 7 }, (_, j) => [p / 2 - Math.cos(Math.PI * j / 6) * p * 0.2, from + Math.sin(Math.PI * j / 6) * Math.min(p * 0.22, tall * 0.2)]).filter(([x]) => x <= p / 2 || i), 0.002, k, s);
        continue;
      }
      if (style === 'panel') {
        // A cast pattern: a pointed lozenge with a ring in it, small discs above.
        const m = top - band, q = (low + m) / 2, y = (m - low) / 2;
        bar(g, -p / 2, foot, head, 0, w, s, back);
        if (!rich) { bar(g, 0, foot, m, 0, w, s, back); continue; }
        for (const [a, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) wire(g, [[0, q + z * y, 0], [a * p * 0.22, q + z * y * 0.55, 0], [a * p * 0.46, q, 0]], 0.007, s);
        ring(g, 0, q, 0, p * 0.23, y * 0.32, s, 8, 0.007);
        ring(g, 0, top - band / 2 - 0.012, 0, band * 0.38, band * 0.38, s, 6);
        continue;
      }
      bar(g, 0, foot, head, 0, w, s, back);
    }
  }
  corners(0.026, true);
  for (const p of [L[0], L[L.length - 1]]) bar(f, p[0], h, top - 0.01, p[1] + 0.012, 0.022, s, true);
}

/** Thin sliding frames behind the existing guard, one count per plan edge. */
function slidingPanes(f, b, e) {
  const line = shift(e.line, -0.09), s = skin(b.closed.frame, 'metal_painted', [222, 224, 222]);
  const h = b.h, top = b.closed.h1, seed = f.dice(e.i, 31, b.x0);
  for (let i = 1; i < line.length; i++) {
    const [a, z] = line.slice(i - 1, i + 1), length = Math.hypot(z[0] - a[0], z[1] - a[1]);
    const n = clamp(Math.round(b.closed.panes[line.length - 1 - i] || 1), 1, 16); // plan() reverses the points
    const g = spot(f, { line: [a, z] }, length); // local x runs back towards a
    for (const y of [h, top - 0.04]) g.box(0, length, y, y + 0.04, -0.025, 0.025, s);
    for (let j = 0; j <= n; j++) {
      const x = length * j / n;
      g.box(x - 0.022, x + 0.022, h + 0.04, top - 0.04, -0.025, 0.025, s);
      if (j) g.glass(length * (j - 1) / n, x, h + 0.04, top - 0.04, -0.01, 0, seed, [0, length, h, top - h]);
    }
  }
}

/** A glazed gallery: panelled foot, lights with top lights, cornice and roof. */
function gallery(f, b, e) {
  const s = skin(b.closed.frame, 'wood_painted', [214, 208, 196]), r = b.rail || {}, top = Math.max(b.closed.h1 || b.h + 2.6, b.h + 1.6), h = b.h, foot = r.type === 'glass' ? h + 0.1 : h + clamp(r.h || 0.9, 0.3, 1.3), head = top - 0.14, base = r.type === 'solid' || r.type === 'balustrade' ? skin(r.skin, 'stucco_smooth', [206, 196, 178]) : s, L = shift(e.line, -0.04), seed = f.dice(e.i, 31, b.x0), trans = head - (head - foot) * 0.26;
  const band = (h0, h1, d, k = s) => sweep(f, L, [[-0.05, h1], [d, h1], [d, h0], [-0.05, h0]], k, { at: flat });
  sweep(f, L, [[0, foot], [0, h]], base, { at: flat });
  band(foot - 0.03, foot + 0.05, 0.035); band(head - 0.05, head, 0.02); band(trans - 0.03, trans + 0.03, 0.012); if (foot - h > 0.3) band(h, h + 0.1, 0.015, base);
  runs(L).forEach((run, k) => {
    if (run.line.length > 2) run.line = run.line.flatMap((p, i, l) => { const q = l[i + 1], m = q ? Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.62)) : 1; return Array.from({ length: m }, (_, j) => (j ? [mix(p[0], q[0], j / m), mix(p[1], q[1], j / m)] : p)); });
    const curved = run.line.length > 2, n = curved ? run.line.length - 1 : Math.max(1, Math.round(run.long / 0.62));
    let t = 0;
    for (let i = 0; i < n; i++) {
      const p = curved ? Math.hypot(run.line[i + 1][0] - run.line[i][0], run.line[i + 1][1] - run.line[i][1]) : run.long / n, g = spot(f, run, t + p / 2), a = p / 2, big = a > 0.12, m = big ? 0.03 : 0.014;
      if (a > 0.05) {
        const room = [-1.5 - t, run.long - t + 1.5, h, top - h];
        for (const [q, z] of [[foot + 0.04, trans - 0.02], [trans + 0.02, head - 0.04]]) {
          g.glass(-a, a, q, z, -0.045, 0, seed, room);
          if (big) sweep(g, rect(-a + m, a - m, q, z), [[-0.04, -0.045], [-0.034, -0.012], [0, -0.012]], s, { closed: true });
        }
        if (big && foot - h > 0.4) sweep(g, rect(-a + 0.07, a - 0.07, h + 0.15, foot - 0.08), [[-0.035, 0.002], [-0.025, 0.02], [-0.008, 0.02], [0, 0.002]], base, { closed: true });
      }
      if (i || k) { const q = spot(f, run, t + (i ? 0 : 0.0001)); const w = i ? m * 1.1 : 0.045; q.box(-w, w, foot, head, -0.05, i ? 0.006 : 0.012, s, 'tb'); }
      t += p;
    }
    if (k) { const [p] = run.line; f.box(p[0] - 0.04, p[0] + 0.04, h, head, p[1] - 0.05, p[1] + 0.02, s, 'tb'); }
  });
  for (const [x, z] of [L[0], L[L.length - 1]]) { f.box(x - 0.03, x + 0.03, foot, head, z, z + 0.07, s, 'tb'); f.box(x - 0.004, x + 0.004, h, foot, z, z + 0.05, base, 'tb'); }
  const rows = [[0.12, top], [0.13, top - 0.03], [0.1, top - 0.05], [0.06, top - 0.08], [0.03, top - 0.09], [0.03, head - 0.01], [-0.05, head - 0.01]];
  sweep(f, L, rows, s, { at: flat });
  const rim = shift(L, 0.12), m = [(b.x0 + b.x1) / 2, e.o], chord = [(L[0][0] + L[L.length - 1][0]) / 2, (L[0][1] + L[L.length - 1][1]) / 2], ridge = rim.map(([x, z]) => (b.plan ? [mix(chord[0], x, 0.2), mix(chord[1], z, 0.2)] : [mix(m[0], x, 0.9), e.o + (z - e.o) * 0.05]));   // a lean-to of zinc
  const zinc = { m: 'metal_painted', t: [132, 134, 132] };
  for (let i = 0; i + 1 < rim.length; i++) f.quad(flat(rim[i], top), flat(rim[i + 1], top), flat(ridge[i + 1], top + 0.14), flat(ridge[i], top + 0.14), zinc, [0, 1, 0.2]);
}

// ------------------------------------------------ plants
const GREENS = [[62, 92, 40], [84, 112, 50], [48, 76, 38], [104, 124, 62]], BLOOM = [[196, 40, 44], [214, 84, 120], [232, 226, 214], [186, 60, 130]];
/** A leaf as two folded triangles, lit as part of the whole bush. */
function leaf(g, p, dir, long, wide, s) {
  const l = Math.hypot(...dir), u = dir.map((v) => v / l), w = [-u[2], 0, u[0]], k = Math.hypot(w[0], w[2]) || 1, a = w.map((v) => v / k * wide), m = p.map((v, j) => v + u[j] * long * 0.45), tip = p.map((v, j) => v + u[j] * long), v = [u[0] * 0.5, 0.75, u[2] * 0.5 + 0.35], q = Math.hypot(...v), up = v.map((z) => z / q);
  tip[1] -= long * 0.18;
  g.tri(p, m.map((z, j) => z + a[j]), tip, s, [up, up, up]); g.tri(p, tip, m.map((z, j) => z - a[j]), s, [up, up, up]);
}

/** Boxes hung on the outside of the railing, full of geraniums. */
function flowers(f, b, e) {
  const front = runs(e.line).reduce((a, r) => (r.long > a.long ? r : a)), n = Math.max(1, Math.round(clamp(b.flowers, 0, 1) * front.long / 0.85)), long = Math.min(0.72, front.long / n - 0.06), top = b.h + clamp(b.rail?.h || 1, 0.3, 1.8) - 0.03;
  const leaves = GREENS.map((t) => ({ m: 'plain', t })), many = less(56, 34);
  for (let i = 0; i < n; i++) {
    const d = (...a) => f.dice(e.i, i, 50, ...a), g = spot(f, front, front.long * (i + 0.5) / n), k = long / 2, box = { m: 'plain', t: d(1) < 0.6 ? [150, 82, 56] : [58, 66, 52] }, bloom = { m: 'plain', t: BLOOM[Math.floor(d(2) * 4)] };
    g.box(-k, k, top - 0.17, top, 0.012, 0.17, box);
    g.box(-k - 0.012, k + 0.012, top - 0.025, top + 0.004, 0.012, 0.184, box);
    for (const x of [-k * 0.6, k * 0.6]) g.box(x - 0.008, x + 0.008, top - 0.18, top - 0.0, 0.17, 0.176, { m: 'metal_painted', t: [40, 40, 42] }, 'tb');
    g.quad([-k * 0.94, top, 0.17], [k * 0.94, top, 0.17], [k * 0.8, top + 0.085, 0.1], [-k * 0.8, top + 0.085, 0.1], leaves[2], [0, 1, 1]);   // the thick of it
    g.quad([-k * 0.94, top, 0.03], [k * 0.94, top, 0.03], [k * 0.8, top + 0.085, 0.1], [-k * 0.8, top + 0.085, 0.1], leaves[2], [0, 1, -1]);
    for (let j = 0; j < many; j++) {
      const x = ((j + d(3, j)) / many * 2 - 1) * k * 0.95, y = d(4, j), o = 0.05 + 0.1 * d(5, j), hang = y < 0.3, p = [x, top + (hang ? 0 : y * 0.07 - 0.02), hang ? 0.18 : o];
      leaf(g, p, [d(6, j) - 0.5, hang ? -0.9 : 0.35 + y * 0.7, 0.1 + d(7, j) * 0.6], mix(0.07, 0.13, d(8, j)), mix(0.024, 0.038, d(9, j)), leaves[Math.floor(d(10, j) * 4)]);
      if (j % 4 === 1) { const h = top + 0.05 + 0.13 * y, z = o + 0.06, v = 0.032; g.quad([p[0] - v, h, z], [p[0], h - v, z + 0.02], [p[0] + v, h, z], [p[0], h + v, z - 0.02], bloom, [0, 0.3, 1]); }
    }
  }
}

/** Balconies grown over: a dark mass behind the bars, leaves all over it, some hanging over the rail and under the floor. `k` 0 to 1. */
function hedge(f, b, e, k) {
  const wall = ['solid', 'balustrade', 'mixed'].includes(b.rail?.type), inset = wall ? 0.2 : 0.1, H = clamp(b.rail?.h || 1, 0.3, 1.8), h = b.h, top = h + H, core = { m: 'plain', t: [44, 66, 32] }, leaves = [...GREENS, [54, 84, 38]].map((t) => ({ m: 'plain', t }));
  runs(shift(e.line, -inset)).forEach((run, j) => {
    if (run.long < 0.2) return;
    const d = (...a) => f.dice(e.i, j, 70, ...a), n = Math.max(1, Math.round(run.long / 0.24)), a = run.long / n / 2, tall = Array.from({ length: n + 1 }, (_, i) => H * mix(0.7, 1.12, (d(1, i) + d(1, i + 1)) / 2) * mix(0.82, 1, k) + (wall ? 0.16 : 0)), many = less(38, 24), bloom = { m: 'plain', t: BLOOM[Math.floor(d(2) * 4)] };
    if (run.long > 1) for (let i = 0; i < 1 + run.long / 3.5; i++) { const at = Math.floor(d(3, i) * (n + 1)), rise = mix(0.2, 0.5, d(4, i)); [0.5, 1, 0.6].forEach((v, m) => { if (tall[at + m - 1]) tall[at + m - 1] += rise * v; }); }   // shrubs stand out of it
    for (let i = 0; i < n; i++) {
      const g = spot(f, run, (i + 0.5) * 2 * a), q = [tall[i + 1], tall[i]], up = (x) => mix(q[0], q[1], (x + a) / (2 * a));
      g.quad([-a, h, -0.02], [a, h, -0.02], [a, h + q[1] * 0.92, -0.07], [-a, h + q[0] * 0.92, -0.07], core, [0, 0, 1]);
      g.quad([-a, h + q[0] * 0.92, -0.07], [a, h + q[1] * 0.92, -0.07], [a, h + q[1] * 0.8, -0.3], [-a, h + q[0] * 0.8, -0.3], core, [0, 1, 0]);
      for (let m = 0; m < many; m++) {
        const D = (v) => d(v, i, m), x = (D(5) * 2 - 1) * a * 1.1, y = D(6), kind = m / many, long = mix(0.13, 0.25, D(7)), wide = long * mix(0.28, 0.46, D(8)), s = leaves[Math.floor(D(9) * 5)], turn = (D(10) - 0.5) * 1.6;
        if (kind < 0.55) leaf(g, [x, h + 0.08 + mix(y, Math.sqrt(y), 0.6) * up(x) * 0.93, mix(-0.03, 0.05, D(11))], [turn, mix(-1, 0.5, D(12)), 0.6], long, wide, s);
        else if (kind < 0.8) leaf(g, [x, h + up(x) * 0.88, mix(-0.24, 0, y)], [turn, mix(0.3, 1.3, D(12)), mix(-0.4, 0.7, D(11))], long, wide, s);
        else if (D(13) < 0.35 + 0.65 * k) leaf(g, [x, top + 0.03 - y * y * mix(0.15, 0.5, k), inset + mix(0, 0.07, D(11))], [turn, -0.8, 0.5], long, wide, s);   // over the rail
        if (m % 9 === 4 && d(14) < 0.6) { const z = inset * 0.5, y1 = h + up(x) * mix(0.5, 1, y), v = 0.03; g.quad([x - v, y1, z], [x, y1 - v, z + 0.02], [x + v, y1, z], [x, y1 + v, z - 0.02], bloom, [0, 0.3, 1]); }
      }
      if (d(15, i) < 0.3 * k + 0.06) for (let m = 0, l = less(12, 7), drop = mix(0.3, 0.9, d(16, i)); m < l; m++) leaf(g, [(d(17, i, m) - 0.5) * 0.09, (wall ? top : h + 0.12) - drop * m / l, inset + 0.03], [d(18, i, m) - 0.5, -0.8, 0.4], 0.11, 0.028, leaves[m % 5]);
    }
  });
}

function plants(f, b, e) {
  if (b.plants > 0.8) { hedge(f, b, e, clamp((b.plants - 0.8) / 0.2, 0, 1)); return; }
  const L = shift(e.line, -0.2), all = runs(L), front = all.reduce((a, r) => (r.long > a.long ? r : a)), n = clamp(Math.round(b.plants * front.long * 1.7), 1, 7);
  const leaves = GREENS.map((t) => ({ m: 'plain', t })), rail = b.h + (b.rail?.h || 1);
  for (let i = 0; i < n; i++) {
    const d = (...a) => f.dice(e.i, i, ...a), t = clamp(front.long * (i + 0.5 + (d(1) - 0.5) * 0.7) / n, 0.12, front.long - 0.12), g = spot(f, front, t), kind = d(2), r = mix(0.09, 0.14, d(3)), tall = r * 1.7, pot = { m: 'plain', t: d(4) < 0.7 ? [168, 92, 62] : [196, 190, 180] };
    lathe(g, [[r * 0.72, 0], [r, tall * 0.8], [r * 1.12, tall * 0.8], [r * 1.12, tall], [0, tall * 0.92]], 0, b.h, 0, pot, 7);
    const foot = b.h + tall * 0.9;
    if (kind < 0.25) {   // sword leaves: yucca, dracaena
      const up = mix(0.15, 0.5, d(5));
      wire(g, [[0, foot, 0], [0.02, foot + up, 0]], 0.016, { m: 'plain', t: [112, 92, 68] });
      for (let k = 0; k < less(24, 12); k++) { const a = k * 2.4, y = mix(-0.25, 1.2, d(6, k)); leaf(g, [0.02, foot + up, 0], [Math.cos(a), y, Math.sin(a)], mix(0.28, 0.45, d(7, k)), 0.018, leaves[k % 3]); }
      continue;
    }
    // A bush: leaves on a lumpy ball; or tall and thin along the bars; some hang through the railing.
    const high = kind > 0.72 ? mix(0.7, 1.15, d(8)) : mix(0.28, 0.5, d(8)), wide = kind > 0.72 ? 0.17 : mix(0.17, 0.27, d(9)), many = less(kind > 0.72 ? 62 : 48, 20), bloom = kind < 0.6 ? { m: 'plain', t: BLOOM[Math.floor(d(10) * 4)] } : null;
    for (const a of [0.3, 2.4, 4.5]) wire(g, [[0, foot, 0], [Math.cos(a) * wide * 0.5, foot + high * 0.75, Math.sin(a) * wide * 0.5]], 0.006, leaves[2]);
    for (let k = 0; k < many; k++) {
      const a = k * 2.4 + d(11), y = (k + 0.5) / many, R = wide * Math.sqrt(Math.sin(Math.PI * mix(0.12, 0.95, y))) * mix(0.55, 1, d(12, k)), p = [Math.cos(a) * R, foot + y * high, Math.sin(a) * R];
      leaf(g, p, [Math.cos(a), mix(-0.3, 0.9, d(13, k)), Math.sin(a)], mix(0.08, 0.15, d(14, k)), mix(0.022, 0.04, d(15, k)), leaves[Math.floor(d(16, k) * 4)]);
      if (bloom && k % 6 === 2) for (const q of [0, 1, 2]) leaf(g, [p[0], p[1] + 0.05, p[2]], [Math.cos(a + q * 2.1), 0.5, Math.sin(a + q * 2.1)], 0.045, 0.022, bloom);
    }
    if (kind > 0.5 && kind < 0.72 && rail) for (let k = 0; k < 18; k++) { const x = (d(17, k) - 0.5) * 0.4, y = d(18, k); leaf(g, [x, foot - y * 0.45, 0.2 + 0.03 * d(19, k)], [x, -0.6, 0.4], 0.1, 0.03, leaves[k % 4]); }
  }
}
