import * as THREE from 'three';
import { Front, MATERIALS, Yard, skin } from '../fronts/core.js';
import { raise } from '../city/packed.js';

/** Glass is drawn with a material of its own: faces of this skin are taken out of the stone when a part is built. */
const PANES = MATERIALS.indexOf('tile_ceramic');

/**
 * Tools of the masons of the cathedral. The plan is in metres of its own: u runs from the front to the apse, v to the right hand of who looks at the
 * front (south); heights are over the square, 67.05 m over the sea. Every wall is a `Front` (src/fronts/core.js): x along it, h up, o out.
 */
export const LEVEL = 67.05;
const TURN = 34.6 * Math.PI / 180, O = [293.3, -254.3], U = [Math.sin(TURN), -Math.cos(TURN)], V = [Math.cos(TURN), Math.sin(TURN)];
export const place = (u, v) => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
export const plan = (x, z) => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
export const hash = (...n) => { const v = Math.sin(n.reduce((s, q, i) => s + q * [12.9898, 78.233, 37.719, 4.1414][i % 4], 3.7)) * 43758.5453; return v - Math.floor(v); };

const S = (m, t, wear) => skin({ m, t, wear });
export const SKIN = {
  pale: S('ashlar', [216, 208, 193], 0.3), paleSmooth: S('stucco_rough', [218, 210, 194], 0.35), warm: S('masonry_old', [198, 174, 142], 0.35), wall: S('masonry_old', [208, 180, 144], 0.3),
  portal: S('stucco_rough', [196, 165, 131], 0.25), jamb: S('ashlar', [205, 180, 148], 0.35), carved: S('stucco_rough', [202, 174, 141], 0.3), lead: S('metal_painted', [128, 130, 130], 0.3),
  dark: S('plain', [24, 22, 22]), door: S('metal_rust', [84, 66, 58], 0.2), iron: S('metal_painted', [40, 38, 38], 0.2), water: S('panel', [70, 78, 76]), milky: S('tile_ceramic', [174, 183, 187]), fount: S('stucco_old', [186, 166, 140], 0.55), pane: S('panel', [104, 106, 102], 0.2), glass: S('tile_ceramic', [92, 92, 84]), glassDark: S('tile_ceramic', [58, 60, 57]),
  tile: S('roof_tile', [186, 132, 100], 0.4), roof: S('roof_tile', [200, 174, 142], 0.3), yellow: S('roof_tile', [196, 162, 82], 0.3), green: S('roof_tile', [150, 140, 72], 0.3), cream: S('ashlar', [206, 182, 156], 0.45), creamSmooth: S('stucco_rough', [208, 185, 160], 0.45), terrace: S('brick_thin', [180, 118, 94], 0.3), flat: S('concrete', [188, 174, 152], 0.4),
  grey: S('masonry_old', [178, 158, 130], 0.75), baroque: S('ashlar', [206, 178, 140], 0.45), pink: S('ashlar', [226, 202, 174], 0.55), pinkLow: S('ashlar', [220, 190, 158], 0.6), old: S('masonry_old', [172, 136, 102], 0.85), block: S('ashlar', [208, 184, 152], 0.6), white: S('ashlar_rough', [228, 215, 190], 0.15), coping: S('stucco_old', [166, 142, 112], 0.4), leaf: S('wood_old', [74, 50, 40], 0.2), slabs: S('ashlar', [168, 150, 128], 0.2), step: S('stucco_old', [176, 152, 118], 0.55), lawn: S('stucco_old', [92, 112, 52], 0), hedge: S('stucco_old', [52, 72, 36], 0),
  path: S('ashlar', [190, 168, 138], 0.2), wood: S('wood_old', [96, 70, 50], 0.3), bronze: S('metal_painted', [70, 86, 74], 0.2),
};

/** The line of an arch from its right foot over the top to the left one. `c` is how far the centres stand apart to the other side (0: round). */
export function arc(cx, spring, R, c, n, foot = spring) {
  const end = c ? Math.acos(Math.min(1, c / R)) : Math.PI / 2, right = Array.from({ length: n + 1 }, (_, i) => { const t = end * i / n; return [-c + R * Math.cos(t), spring + R * Math.sin(t), Math.cos(t), Math.sin(t)]; });
  const line = [...right, ...right.slice(0, -1).reverse().map(([x, h, a, b]) => [-x, h, -a, b])];
  if (foot < spring - 1e-3) { line.unshift([R - c, foot, 1, 0]); line.push([c - R, foot, -1, 0]); }
  return line.map(([x, h, a, b]) => [x + cx, h, a, b]);
}
/** Centre distance of a pointed arch from half its width and its rise. */
export const centre = (half, rise) => (rise * rise - half * half) / (2 * half);
export const circle = (cx, ch, r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const t = turn + i / n * 2 * Math.PI; return [cx + r * Math.cos(t), ch + r * Math.sin(t)]; });

export class Kit {
  constructor(fine) { this.fine = fine; this.yard = new Yard(); this.saints = []; }

  /** The wall from a to b, both [u, v]; it is seen with a on the left. */
  wall(a, b) { return new Front(this.yard, place(...a), place(...b), LEVEL, this.fine); }
  /** A wall standing askew on another: from [x, o] to [x, o]. */
  on(f, a, b) { const p = f.world(a[0], 0, a[1]), q = f.world(b[0], 0, b[1]); return new Front(this.yard, [p[0], p[2]], [q[0], q[2]], f.foot, this.fine); }

  /** A flat face with openings; what stands in them is up to the caller. */
  face(f, x0, x1, h0, h1, s, holes = [], o = 0) { f.plate([[x0, h0], [x1, h0], [x1, h1], [x0, h1]], o, s, 0, holes.map((r) => r.map((p) => [p[0], p[1]]))); }

  /** Mouldings round an arch. The profile [[d, o], ...] goes away from the opening (d) and is seen from the side to which o grows. */
  arch(f, cx, spring, R, c, profile, s, n = 12, foot = spring) {
    const rows = profile.map(([d]) => arc(cx, spring, R + d, c, this.fine ? n : Math.ceil(n / 3), foot));
    this.sweep(f, rows, profile, s);
  }
  round(f, cx, ch, R, profile, s, n = 40) {
    const m = this.fine ? n : Math.ceil(n / 2.5);
    this.sweep(f, profile.map(([d]) => Array.from({ length: m + 1 }, (_, i) => { const t = i / m * 2 * Math.PI, a = Math.cos(t), b = Math.sin(t); return [cx + a * (R + d), ch + b * (R + d), a, b]; })), profile, s);
  }
  sweep(f, rows, profile, s) {
    for (let j = 0; j + 1 < profile.length; j++) {
      const [d0, o0] = profile[j], [d1, o1] = profile[j + 1], A = rows[j], B = rows[j + 1], k = typeof s === 'function' ? s(j) : s;
      for (let i = 0; i + 1 < A.length; i++) { const a = (A[i][2] + A[i + 1][2]) / 2, b = (A[i][3] + A[i + 1][3]) / 2; f.quad([A[i][0], A[i][1], o0], [A[i + 1][0], A[i + 1][1], o0], [B[i + 1][0], B[i + 1][1], o1], [B[i][0], B[i][1], o1], k, [(o0 - o1) * a, (o0 - o1) * b, d1 - d0 + 1e-6]); }
    }
  }

  /** A bar of tracery along points [x, h], w wide, its edges cut back by `deep`. */
  bar(f, line, w, o, deep, s, closed = false) {
    const n = line.length, off = line.map((p, i) => {
      const a = closed ? line[(i + n - 1) % n] : line[Math.max(0, i - 1)], b = closed ? line[(i + 1) % n] : line[Math.min(n - 1, i + 1)];
      const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      let x = -((p[1] - a[1]) / l1 + (b[1] - p[1]) / l2), h = (p[0] - a[0]) / l1 + (b[0] - p[0]) / l2; const l = Math.hypot(x, h) || 1; x /= l; h /= l;
      return [x, h];
    });
    const at = (i, d, q) => [line[i][0] + off[i][0] * d, line[i][1] + off[i][1] * d, q];
    for (let i = 0; i + (closed ? 0 : 1) < n; i++) {
      const j = (i + 1) % n, m = [(off[i][0] + off[j][0]) / 2, (off[i][1] + off[j][1]) / 2];
      if (!this.fine) { f.quad(at(i, -w / 2, o), at(j, -w / 2, o), at(j, w / 2, o), at(i, w / 2, o), s, [0, 0, 1]); continue; }
      if (w < 0.075) { for (const e of [-1, 1]) f.quad(at(i, 0, o), at(j, 0, o), at(j, e * w / 2, o - deep), at(i, e * w / 2, o - deep), s, [m[0] * e, m[1] * e, 0.6]); continue; }   // thin ones have an edge in front
      f.quad(at(i, -w / 5, o), at(j, -w / 5, o), at(j, w / 5, o), at(i, w / 5, o), s, [0, 0, 1]);
      for (const e of [-1, 1]) f.quad(at(i, e * w / 5, o), at(j, e * w / 5, o), at(j, e * w / 2, o - deep), at(i, e * w / 2, o - deep), s, [m[0] * e, m[1] * e, 0.4]);
    }
  }

  /** A round shaft with its base and its bell. */
  shaft(f, x, o, r, h0, h1, s, { base = 0, cap = 0, n = 8 } = {}) {
    const k = this.fine ? n : 4, at = (i, q) => { const t = i / k * 2 * Math.PI; return [x + Math.sin(t) * q, Math.cos(t) * q + o, Math.sin(t), Math.cos(t)]; };
    const rings = [[r, h0 + base], [r, h1 - cap]];
    if (base) rings.unshift([r * 1.75, h0], [r * 1.75, h0 + base * 0.55], [r * 1.35, h0 + base * 0.8]);
    if (cap) rings.push([r * 1.1, h1 - cap * 0.9], [r * 1.35, h1 - cap * 0.5], [r * 1.9, h1 - cap * 0.18], [r * 1.9, h1]);
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < k; i++) {
      const [ra, ha] = rings[j], [rb, hb] = rings[j + 1], a = at(i, ra), b = at(i + 1, ra), c = at(i + 1, rb), d = at(i, rb), up = (ra - rb) / (Math.abs(hb - ha) + 0.02), N = (p) => { const l = Math.hypot(1, up); return [p[2] / l, up / l, p[3] / l]; };
      f.tri([a[0], ha, a[1]], [b[0], ha, b[1]], [c[0], hb, c[1]], s, [N(a), N(b), N(c)]); f.tri([a[0], ha, a[1]], [c[0], hb, c[1]], [d[0], hb, d[1]], s, [N(a), N(c), N(d)]);
    }
    if (cap || r > 0.1) { const [q, h] = rings[rings.length - 1]; for (let i = 0; i < k; i++) { const a = at(i, q), b = at(i + 1, q); f.tri([x, h, o], [a[0], h, a[1]], [b[0], h, b[1]], s, [0, 1, 0]); } }
  }

  /** A block with all six sides, for things that stand free. */
  block(f, x0, x1, h0, h1, o0, o1, s) { f.box(x0, x1, h0, h1, o0, o1, s); f.quad([x0, h0, o0], [x1, h0, o0], [x1, h1, o0], [x0, h1, o0], s, [0, 0, -1]); }

  /** From one rectangle [x0, x1, o0, o1] at h0 to another at h1. */
  taper(f, a, b, h0, h1, s) {
    const ring = ([x0, x1, o0, o1], h) => [[x0, h, o1], [x1, h, o1], [x1, h, o0], [x0, h, o0]], A = ring(a, h0), B = ring(b, h1);
    [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]].forEach((n, i) => { const j = (i + 1) % 4; f.quad(A[i], A[j], B[j], B[i], s, [n[0], 0.05, n[2]]); });
    f.quad(...B, s, [0, 1, 0]);
  }
  /** A small leaf or knob. */
  knob(f, x, h, o, r, s) { const p = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map(([a, , b]) => [x + a, h, o + b]); for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4], n = [a[0] + b[0] - 2 * x, 0, a[2] + b[2] - 2 * o]; f.tri(a, b, [x, h + r * 1.3, o], s, [n[0], r, n[2]]); f.tri(a, b, [x, h - r * 0.8, o], s, [n[0], -r, n[2]]); } }
  leaves(f, a, b, n, r, s) { if (this.fine) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.knob(f, ...a.map((v, j) => v + (b[j] - v) * t), r * (1.1 - t * 0.35), s); } }
  /** A spire over a rectangle, with leaves up its edges and a bud on top. */
  spire(f, base, h0, tip, s, { n = 7, r = 0.09, bud = 0.13 } = {}) {
    this.taper(f, base, [tip[0] - 0.05, tip[0] + 0.05, tip[2] - 0.05, tip[2] + 0.05], h0, tip[1], s);
    for (const x of [0, 1]) for (const o of [2, 3]) this.leaves(f, [base[x], h0, base[o]], [tip[0], tip[1], tip[2]], n, r, s);
    if (this.fine) { this.knob(f, tip[0], tip[1] - 0.05, tip[2], bud * 1.3, s); this.knob(f, tip[0], tip[1] + bud * 1.5, tip[2], bud * 0.8, s); }
  }
  /** A pinnacle: a square shaft with gablets and a spire. */
  pinnacle(f, x, o, w, h0, h1, tip, s) {
    const q = w / 2; f.box(x - q, x + q, h0, h1, o - q, o + q, s); f.quad([x - q, h0, o - q], [x + q, h0, o - q], [x + q, h1, o - q], [x - q, h1, o - q], s, [0, 0, -1]);
    this.block(f, x - q * 1.25, x + q * 1.25, h1 - 0.1, h1, o - q * 1.25, o + q * 1.25, s);
    this.spire(f, [x - q, x + q, o - q, o + q], h1, [x, tip, o], s, { n: Math.max(3, Math.round((tip - h1) / 0.32)), r: w * 0.13, bud: w * 0.16 });
  }

  /** A window of the Gothic years: mouldings, two or three lights under a wheel, glass. h1 is the point of the opening. */
  window(f, x, half, h0, h1, s, { lights = 2, deep = 0.55, point = 1.35, rim = 0.45, glass = SKIN.glass, bars = SKIN.carved, blind = false } = {}) {
    const rise = half * point, c = centre(half, rise), R = half + c, spring = h1 - rise, n = 8;
    const steps = this.fine ? [[0, -deep], [0.02, -deep * 0.72], [rim * 0.3, -deep * 0.62], [rim * 0.35, -deep * 0.4], [rim * 0.62, -deep * 0.3], [rim * 0.68, -deep * 0.05], [rim, 0]] : [[0, -deep], [rim, 0]];
    this.arch(f, x, spring, R, c, steps, s, n, h0);
    f.quad([x - half - rim, h0, 0.05], [x + half + rim, h0, 0.05], [x + half, h0 + 0.25, -deep], [x - half, h0 + 0.25, -deep], s, [0, 1, 0.5]);
    f.plate(arc(x, spring, R, c, this.fine ? n : 3, h0).map((p) => [p[0], p[1]]), -deep, blind ? s : glass);
    if (blind) return;
    const o = -deep + 0.12, w = 0.13, r = half * 0.46, wheel = spring + half * 0.42;
    if (!this.fine && half < 1) return;
    for (let i = 1; i < lights; i++) { const q = x - half + 2 * half * i / lights; this.bar(f, [[q, h0], [q, spring - 0.05]], w, o, 0.1, bars); }
    if (!this.fine) return;
    const g = half / lights;
    for (let i = 0; i < lights; i++) { const q = x - half + g * (2 * i + 1); this.bar(f, arc(q, spring - g * 0.9, g * 1.35, g * 0.35, 4).map((p) => [p[0], p[1]]), w * 0.8, o, 0.08, bars); }
    this.bar(f, circle(x, wheel + r * 0.35, r, 14), w, o, 0.1, bars, true);
    for (let i = 0; i < 4; i++) this.bar(f, circle(x + Math.cos(i * Math.PI / 2) * r * 0.42, wheel + r * 0.35 + Math.sin(i * Math.PI / 2) * r * 0.42, r * 0.36, 7), w * 0.45, o - 0.02, 0.05, bars, true);
    for (let h = h0 + 0.9; h < spring - 0.4; h += 0.9) f.box(x - half, x + half, h, h + 0.035, -deep, -deep + 0.03, SKIN.iron, 'lr');
  }
  /** The hole a window needs in its wall. */
  hole(x, half, h0, h1, { point = 1.35, rim = 0.45 } = {}) { const rise = half * point, c = centre(half, rise); return arc(x, h1 - rise, half + c + rim, c, this.fine ? 8 : 3, h0).map((p) => [p[0], p[1]]); }
  /** A round-headed slit. */
  slit(f, x, half, h0, h1, s, deep = 0.45) { const line = arc(x, h1 - half, half, 0, 4, h0).map((p) => [p[0], p[1]]); line.forEach((p, i) => { const q = line[(i + 1) % line.length]; f.quad([...p, 0], [...q, 0], [...q, -deep], [...p, -deep], s, [x - (p[0] + q[0]) / 2, (h0 + h1) / 2 - (p[1] + q[1]) / 2, 0]); }); f.plate(line, -deep, SKIN.glassDark); return line; }

  /** Little arches on corbels under an eave. */
  corbels(f, x0, x1, h, s, { gap = 0.8, tall = 0.75, out = 0.22, top = 0.3 } = {}) {
    f.box(x0 - out, x1 + out, h, h + top, -0.1, out + 0.06, s);
    if (!this.fine) return;
    const n = Math.max(1, Math.round((x1 - x0) / gap)), w = (x1 - x0) / n;
    for (let i = 0; i <= n; i++) { const x = x0 + i * w; f.box(x - 0.09, x + 0.09, h - tall, h - tall * 0.45, 0, out * 0.8, s, 't'); f.box(x - 0.05, x + 0.05, h - tall * 1.2, h - tall, 0, out * 0.45, s, 't'); }
    for (let i = 0; i < n; i++) { const m = x0 + (i + 0.5) * w, r = w / 2 - 0.09, line = arc(m, h - tall * 0.45, r, 0, 3); f.plate([[m + w / 2, h - tall * 0.45], [m + w / 2, h], [m - w / 2, h], [m - w / 2, h - tall * 0.45], ...line.map((p) => [p[0], Math.min(p[1], h - 0.02)]).reverse()], out * 0.8, s); this.sweep(f, [line, line], [[0, 0], [0, out * 0.8]], s); }
  }
  /** Blind pointed arches with a flower under a cornice, on heads. */
  frieze(f, x0, x1, h0, h1, s, n) {
    f.box(x0 - 0.18, x1 + 0.18, h1, h1 + 0.3, -0.1, 0.32, s); f.box(x0 - 0.08, x1 + 0.08, h1 - 0.12, h1, 0, 0.2, s, 't');
    if (!this.fine) return;
    const w = (x1 - x0) / n, g = w / 2;
    for (let i = 0; i < n; i++) { const m = x0 + (i + 0.5) * w, sp = h1 - g * 2.1; this.bar(f, arc(m, sp, g * 1.5, g * 0.5, 5, h0 + 0.18).map((p) => [p[0], p[1]]), 0.1, 0.17, 0.14, s); this.bar(f, arc(m, sp - g * 0.2, g * 0.62, g * 0.12, 4).map((p) => [p[0], p[1]]), 0.06, 0.12, 0.1, s); }
    for (let i = 0; i <= n; i++) this.knob(f, x0 + i * w, h0 + 0.1, 0.1, 0.15, s);
  }

  /** A body over a ring of [u, v]. `each(f, len, i)` may dress a side: it returns the holes for its wall. */
  prism(ring, h0, h1, s, each) {
    const area = ring.reduce((q, p, i) => { const r = ring[(i + 1) % ring.length]; return q + p[0] * r[1] - r[0] * p[1]; }, 0), R = area < 0 ? ring : [...ring].reverse();
    R.forEach((a, i) => { const b = R[(i + 1) % R.length], f = this.wall(a, b); if (f.len < 0.05) return; const got = each?.(f, f.len, i, a, b); if (got !== false) this.face(f, 0, f.len, h0, h1, s, got || []); });
    return R;
  }
  /** A level cover; `holes` are rings too. */
  cover(ring, h, s, holes = []) {
    const f = this.wall([0, 0], [0, 1]), v = [ring, ...holes].map((r) => r.map((p) => new THREE.Vector2(...p))), all = v.flat();
    for (const t of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) f.tri(...t.map((i) => [all[i].y, h, -all[i].x]), s, [0, 1, 0]);
  }
  /** A pitched face: the eave from a to b, then up to c and d; all [u, v, h]. */
  pitch(a, b, c, d, s, lift = 0) {
    const f = this.wall(a, b), l = f.len, at = (p) => { const [x, z] = place(p[0], p[1]), dx = x - f.left[0], dz = z - f.left[1]; return [dx * f.X[0] + dz * f.X[1], p[2] + lift, dx * f.O[0] + dz * f.O[1]]; };
    if (l < 0.05) return;
    f.tri(at(a), at(b), at(c), s, [0, 1, 0]); if (d) f.tri(at(a), at(c), at(d), s, [0, 1, 0]);
  }
  cone(ring, h, tip, s) { ring.forEach((a, i) => this.pitch([...a, h], [...ring[(i + 1) % ring.length], h], tip, null, s)); }
  /** A roof with a ridge along u ('u') or v over [u0, u1, v0, v1]; `hip` draws the ends in. */
  ridge([u0, u1, v0, v1], h, top, way, s, hip = [0, 0]) {
    if (way === 'u') { const m = (v0 + v1) / 2, a = [u0 + hip[0], m, top], b = [u1 - hip[1], m, top]; this.pitch([u0, v0, h], [u1, v0, h], b, a, s); this.pitch([u1, v1, h], [u0, v1, h], a, b, s); if (hip[0]) this.pitch([u0, v0, h], [u0, v1, h], a, null, s); if (hip[1]) this.pitch([u1, v0, h], [u1, v1, h], b, null, s); return; }
    const m = (u0 + u1) / 2, a = [m, v0 + hip[0], top], b = [m, v1 - hip[1], top]; this.pitch([u0, v0, h], [u0, v1, h], b, a, s); this.pitch([u1, v0, h], [u1, v1, h], b, a, s); if (hip[0]) this.pitch([u0, v0, h], [u1, v0, h], a, null, s); if (hip[1]) this.pitch([u0, v1, h], [u1, v1, h], b, null, s);
  }

  /** Someone to stand on wall f, looking out of it (or turned by `turn`). */
  stand(name, f, x, h, o, scale, turn = 0) { this.saints.push({ name, at: f.world(x, h, o), turn: Math.atan2(f.O[0], f.O[1]) + turn, scale }); }
  build(materials, leaded) { return Kit.raise(this.pack(), materials, leaded); }
  /** Plain arrays, which a worker can hand over: the stone, and the leaded panes by themselves. */
  pack() {
    const t = this.yard.parts.solid, panes = new Yard(), p = panes.parts.solid, sizes = Object.entries(t).map(([k, a]) => [k, a, a.length / t.layer.length]);
    const stone = Object.fromEntries(sizes.map(([k]) => [k, []]));
    for (let i = 0; i < t.layer.length; i += 3) { const to = Math.floor(t.layer[i]) === PANES ? p : stone; for (const [k, a, n] of sizes) for (let j = i * n; j < (i + 3) * n; j++) to[k].push(a[j]); }
    this.yard.parts.solid = stone;
    return { stone: this.yard.pack(), panes: p.layer.length ? panes.pack() : null };
  }
  static raise({ stone, panes }, materials, leaded) {
    const g = raise(stone, materials); if (panes) g.add(...raise(panes, { solid: leaded }).children);
    return g;
  }
}
export const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export const polygon = (c, r, n = 8, turn = Math.PI / 8) => Array.from({ length: n }, (_, i) => [c[0] + Math.cos(turn + i / n * 2 * Math.PI) * r, c[1] + Math.sin(turn + i / n * 2 * Math.PI) * r]);
