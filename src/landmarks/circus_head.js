import * as THREE from 'three';
import { tighten, tightReady } from '../engine/tighten.js';
import { Front, Letters, Yard, assemble, opening, shade as tone, skin } from '../fronts/core.js';
import { makePlants } from '../city/plants.js';
import { raisePalms } from './palms.js';
import { mural, museum, museumRing } from './museum.js';
import { RAMP, RAMP_LEVEL, sedassos, sedassosWalls, standsPlants, standsTrees, terrace, trinquet, trinquetGarden, trinquetWalls, yards } from './circus_stands.js';

/**
 * The head of the Roman circus, the Torre de les Monges, the Torre del Pretori and the old walls between them.
 * Places are metres of the game, heights metres over the sea, both read off panoramas and the orthophoto; what is guessed is said beside it.
 */
const SAND = 46.85, PIT = 46.3, TERRACE = 54.8;
export const S = {
  roman: skin({ m: 'masonry_old', t: [212, 180, 136], wear: 0.35 }), gothic: skin({ m: 'masonry_old', t: [224, 194, 150], wear: 0.2 }), fresh: skin({ m: 'ashlar', t: [228, 200, 156], wear: 0.25 }),
  boss: skin({ m: 'stucco_old', t: [222, 190, 144], wear: 0.2 }), bossDark: skin({ m: 'stucco_old', t: [204, 170, 126], wear: 0.3 }), smooth: skin({ m: 'stucco_rough', t: [222, 196, 152], wear: 0.2 }),
  monges: skin({ m: 'rubble', t: [204, 168, 128], wear: 0.25 }), quoin: skin({ m: 'stucco_old', t: [212, 178, 132], wear: 0.35 }), south: skin({ m: 'rubble', t: [206, 168, 126], wear: 0.25 }),
  curtain: skin({ m: 'masonry_old', t: [190, 163, 126], wear: 0.5 }), core: skin({ m: 'rubble', t: [176, 150, 124], wear: 0.25 }), field: skin({ m: 'masonry_old', t: [200, 172, 134], wear: 0.35 }), big: skin({ m: 'masonry_old', t: [206, 170, 120], wear: 0.4 }),
  rock: skin({ m: 'stucco_old', t: [204, 174, 142], wear: 0.4 }), hedge: skin({ m: 'stucco_old', t: [92, 94, 50], wear: 0 }), small: skin({ m: 'masonry_old', t: [204, 180, 146], wear: 0.3 }), podium: skin({ m: 'masonry_old', t: [206, 176, 132], wear: 0.4 }),
  sand: skin({ m: 'stucco_rough', t: [222, 206, 170], wear: 0 }), gravel: skin({ m: 'stucco_old', t: [172, 156, 136], wear: 0 }), deck: skin({ m: 'concrete', t: [196, 184, 164], wear: 0.2 }),
  concrete: skin({ m: 'concrete_board', t: [172, 152, 126], wear: 0.3 }), pale: skin({ m: 'concrete', t: [198, 188, 172], wear: 0.2 }), corten: skin({ m: 'metal_painted', t: [112, 62, 48], wear: 0.1 }), rust: skin({ m: 'metal_rust', t: [96, 62, 48], wear: 0.3 }), panel: skin({ m: 'panel', t: [112, 98, 86] }),
  iron: skin({ m: 'metal_painted', t: [52, 48, 46] }), steel: skin({ m: 'metal_painted', t: [150, 152, 150] }), dark: skin({ m: 'plain', t: [22, 20, 19] }), brick: skin({ m: 'brick_thin', t: [190, 132, 98], wear: 0.2 }),
  slate: skin({ m: 'ashlar', t: [122, 116, 108], wear: 0.25 }), soil: skin({ m: 'stucco_old', t: [142, 104, 78], wear: 0 }), oak: skin({ m: 'travertine', t: [190, 160, 126], wear: 0.2 }), earth: skin({ m: 'stucco_old', t: [198, 172, 134], wear: 0 }), ivy: skin({ m: 'stucco_old', t: [104, 112, 58], wear: 0 }), mortar: skin({ m: 'stucco_old', t: [150, 128, 102], wear: 0.4 }), concrete2: skin({ m: 'rubble', t: [208, 180, 144], wear: 0.15 }), cobble: skin({ m: 'rubble', t: [150, 140, 128], wear: 0.2 }), bronze: skin({ m: 'metal_painted', t: [44, 44, 46] }), cypress: skin({ m: 'stucco_old', t: [62, 76, 48], wear: 0 }), glazing: skin({ m: 'panel', t: [186, 200, 190], wear: 0 }), granite: skin({ m: 'granite', t: [150, 148, 142] }), travertine: skin({ m: 'travertine', t: [206, 190, 164] }),
};

/** How much smaller than usual the stones of a skin are. */
for (const [name, k] of [['core', 1.3], ['monges', 1.15], ['south', 1.15], ['concrete2', 1.45], ['cobble', 2.6]]) S[name].k = k;
export const shade = (s, by) => Object.assign(tone(s, by), { k: s.k });
class Wall extends Front {
  tri(a, b, c, s, n) {
    const at = this.yard.parts.solid.at, from = at.length;
    super.tri(a, b, c, s, n);
    if (at.length === from) return;
    if (n && typeof n[0] !== 'number') {   // round forms: the skin lies as on the flat face, or it would tear between two corners
      const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map(Math.abs);
      [a, b, c].forEach((p, i) => { const q = m[1] > m[0] && m[1] > m[2] ? [p[0], p[2]] : m[0] > m[2] ? [p[2], p[1]] : [p[0], p[1]]; at[from + 2 * i] = q[0]; at[from + 2 * i + 1] = q[1]; });
    }
    if (s.k) for (let i = from; i < at.length; i++) at[i] *= s.k;
  }
}

const PRIMES = [12.9898, 78.233, 37.719, 4.1414];
export function hash() { let s = 7.31; for (let i = 0; i < arguments.length; i++) s += arguments[i] * PRIMES[i % 4]; const v = Math.sin(s) * 43758.5453; return v - Math.floor(v); }
const ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, layer = (i, j, c, u, v) => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v);
/** Soft noise about 0, from -0.5 to 0.5. */
export function noise(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k);
  return mix(layer(i, j, k, u, v), layer(i, j, k + 1, u, v), w) - 0.5;
}
export const rough = (x, y, z, big = 1) => noise(x / big, y / big, z / big) * 0.65 + noise(x / big * 2.7 + 9, y / big * 2.7, z / big * 2.7) * 0.35;
/** Broken rock, 0 to 1: beds that dip one way, split by cracks. */
const ridge = (x, z) => { const u = x * 0.85 + z * 0.5 + noise(x, z) * 1.1, bed = u / 0.9 - Math.floor(u / 0.9); return Math.max(0, 0.25 + 0.55 * bed + rough(x, 3, z, 0.6) * 0.8 - (Math.abs(noise(x * 1.1, z * 1.1, 5)) < 0.05 ? 0.35 : 0)); };
export const inside = (ring, x, z) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; } return odd; };
/** A broken line that is asked by metres from its start. */
export class Line {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.s[this.s.length - 1]; }
  at(s) { let i = 0; while (i + 2 < this.p.length && this.s[i + 1] < s) i++; const t = (s - this.s[i]) / (this.s[i + 1] - this.s[i]), [a, b] = [this.p[i], this.p[i + 1]]; return a.map((v, k) => v + (b[k] - v) * t); }
  /** Unit normal to the left hand of who walks along it, looking north up: the side [dz, -dx]. */
  side(s) { const a = this.at(Math.max(0, s - 0.4)), b = this.at(Math.min(this.len, s + 0.4)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }
}
/** Steps through [[s, height], ...]. */
export const run = (table) => (s) => { if (s <= table[0][0]) return table[0][1]; for (let i = 1; i < table.length; i++) if (s <= table[i][0]) { const [a, p] = table[i - 1], [b, q] = table[i]; return p + (q - p) * (s - a) / (b - a || 1); } return table[table.length - 1][1]; };

const STONES = [[206, 176, 134], [210, 184, 148], [198, 166, 132], [192, 170, 140], [212, 180, 130], [204, 172, 140], [186, 168, 142], [180, 162, 138], [208, 180, 148], [196, 164, 126]].map((t) => skin({ m: 'stucco_old', t, wear: 0.35 }));
/** Heights seen by the laser, from public/city/circus.json. */
class Field {
  constructor({ h, ...d }) { Object.assign(this, d); const b = atob(h), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); this.h = new Int16Array(a.buffer); }
  cell(x, z) { return this.h[Math.min(this.nz - 1, Math.max(0, Math.round((z - this.z0) / this.step))) * this.nx + Math.min(this.nx - 1, Math.max(0, Math.round((x - this.x0) / this.step)))] / 100; }
  at(x, z) {
    const u = Math.min(this.nx - 1.001, Math.max(0, (x - this.x0) / this.step)), v = Math.min(this.nz - 1.001, Math.max(0, (z - this.z0) / this.step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * this.nx + i, h = this.h;
    return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + this.nx] * (1 - a) + h[k + this.nx + 1] * a) * b) / 100;
  }
}
export let fields = {};
/** Roman concrete: poured in layers a foot high, every layer of fist-sized stones broken off a little further back. */
export const layered = (y, x, z, by = 0.55) => { const L = 0.29, u = (y + noise(x * 0.9, z * 0.9, 4) * 0.35) / L, f = u - Math.floor(u); return y + L * by * (f * f * f * f - f) * 0.9 + rough(x, y, z, 0.42) * 0.13; };
const nearest = (ring, x, z) => { let best = null; ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), p = [ax + dx * t, az + dz * t], d = Math.hypot(x - p[0], z - p[1]); if (!best || d < best.d) best = { p, d }; }); return best; };
export const along_ = (line, x, z) => { let d = 1e9; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return d; };

export class Site {
  constructor(fine) { this.fine = fine; this.yard = new Yard(); this.f = new Wall(this.yard, [0, 0], [1, 0], 0, fine); }
  front(left, right) { return new Wall(this.yard, left, right, 0, this.fine); }
  /** What is drawn in `make` gets stones `k` times as large. */
  sized(k, make) { const at = this.yard.parts.solid.at, from = at.length; make(); for (let i = from; i < at.length; i++) at[i] /= k; }

  /** Rows of points as a surface; `hint` gives the side it is seen from. */
  sheet(rows, s, hint) { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) this.f.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], s, hint); }

  flat(ring, y, s, holes = []) {
    const v = [ring, ...holes].map((r) => r.map(([x, z]) => new THREE.Vector2(x, z))), all = v.flat();
    for (const t of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) this.f.tri(...t.map((i) => [all[i].x, typeof y === 'function' ? y(all[i].x, all[i].y) : y, all[i].y]), s, [0, 1, 0]);
  }

  /** An old wall along a line, `thick` to its left hand; both heights go by metres along it. Its crown is ragged by `worn` metres, its faces by `bumpy`. */
  ruin(points, thick, top, foot, s, { worn = 0.25, bumpy = 0.06, step = 0.5, tall = 0.8, back = s, crown = S.core, size = 1 } = {}) {
    const line = new Line(points), n = Math.max(1, Math.ceil(line.len / (this.fine ? step : 2))), T = typeof top === 'function' ? top : () => top, B = typeof foot === 'function' ? foot : () => foot;
    const crownAt = (s_) => T(s_) + (worn ? (Math.round(hash(Math.floor(s_ / 0.55), 3) * 3) / 3 - 0.6) * worn + rough(s_, 1, 0, 0.9) * worn : 0), most = Math.max(...Array.from({ length: n + 1 }, (_, i) => T(line.len * i / n) - B(line.len * i / n)));
    const m = this.fine ? Math.max(1, Math.ceil(most / tall)) : 1, faces = [[], []], over = [];
    for (let i = 0; i <= n; i++) {
      const q = line.len * i / n, [x, z] = line.at(q), [nx, nz] = line.side(q), y0 = B(q), y1 = crownAt(q);
      [0, thick].forEach((o, k) => faces[k].push(Array.from({ length: m + 1 }, (_, j) => { const y = y0 + (y1 - y0) * j / m, out = o + rough(x, y, z, 1.3) * bumpy * 2; return [x + nx * out, y, z + nz * out]; })));
      const a = faces[0][i][m], b = faces[1][i][m];
      over.push([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (this.fine ? 0.06 + rough(x, 5, z, 0.6) * worn * 0.8 : 0), (a[2] + b[2]) / 2], b]);
    }
    const draw = () => {
      for (let i = 0; i < n; i++) { const [nx, nz] = line.side(line.len * (i + 0.5) / n).map((v) => v * Math.sign(thick)); this.sheet(faces[0].slice(i, i + 2), s, [-nx, 0, -nz]); this.sheet(faces[1].slice(i, i + 2), back, [nx, 0, nz]); }
      for (const [i, w] of [[0, -1], [n, 1]]) { const [nx, nz] = line.side(line.len * i / n); this.sheet([faces[0][i], faces[1][i]], s, [-nz * w, 0, nx * w]); }
    };
    if (size === 1) draw(); else this.sized(size, draw);
    this.sheet(over, crown, [0, 1, 0]);
  }

  /** Ground within a ring, round where it is round: `height(x, z)`, its skin by place and steepness; `cut(x, z)` leaves places open; the rim goes down to `foot`. */
  surf(ring, height, skinAt, { step = 0.25, foot = 0.4, cut = null } = {}) {
    const d = this.fine ? step : step * 4, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs) - d, z0 = Math.min(...zs) - d, nx = Math.ceil((Math.max(...xs) - x0) / d) + 1, nz = Math.ceil((Math.max(...zs) - z0) / d) + 1, P = new Map(), pick = typeof skinAt === 'function' ? skinAt : () => skinAt;
    const point = (i, j) => {
      const key = j * 4096 + i; if (P.has(key)) return P.get(key);
      let x = x0 + i * d, z = z0 + j * d;
      if (inside(ring, x, z)) { x += (hash(i, j, 1) - 0.5) * d * 0.4; z += (hash(i, j, 2) - 0.5) * d * 0.4; } else { const q = nearest(ring, x, z); if (q.d < d * 1.45) [x, z] = q.p; }
      const e = d * 0.7, n = [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)], l = Math.hypot(...n), p = { p: [x, height(x, z), z], n: n.map((v) => v / l) };
      P.set(key, p); return p;
    };
    const has = (i, j) => { const x = x0 + (i + 0.5) * d, z = z0 + (j + 0.5) * d; return inside(ring, x, z) && !(cut && cut(x, z)); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (!has(i, j)) continue;
      const c = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)], s = pick((c[0].p[0] + c[2].p[0]) / 2, (c[0].p[2] + c[2].p[2]) / 2, (c[0].p[1] + c[2].p[1]) / 2, (c[0].n[1] + c[2].n[1]) / 2);
      const split = Math.abs(c[0].p[1] - c[2].p[1]) < Math.abs(c[1].p[1] - c[3].p[1]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
      for (const t of split) this.f.tri(...t.map((q) => c[q].p), s, t.map((q) => c[q].n));
      for (const [a, b, x, z] of [[0, 3, -1, 0], [1, 2, 1, 0], [0, 1, 0, -1], [3, 2, 0, 1]]) if (!has(i + x, j + z)) { const lo = (p) => [p[0], p[1] - foot, p[2]]; this.f.quad(c[a].p, c[b].p, lo(c[b].p), lo(c[a].p), s, [x, 0.1, z]); }
    }
  }

  /** Loose and half buried stones over such a ground. */
  strew(ring, height, many, size, seed, tones = STONES, sink = 0.35) {
    if (!this.fine) return;
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), W = Math.max(...xs) - x0, H = Math.max(...zs) - z0;
    for (let i = 0; i < many; i++) {
      const x = x0 + W * hash(i, seed), z = z0 + H * hash(i, seed, 1); if (!inside(ring, x, z)) continue;
      const r = size * (0.45 + hash(i, seed, 2) ** 3 * 1.6), y = height(x, z) - r * sink, N = 6, a0 = hash(i, seed, 3) * 6, s = shade(tones[Math.floor(hash(i, seed, 4) * tones.length)], 1.04 + hash(i, seed, 5) * 0.2), u = [(hash(i, 8) - 0.5) * 0.6, (hash(i, 9) - 0.5) * 0.6];
      const at = (q, k, h) => { const a = a0 + q / N * 6.2832, g = r * k * (0.78 + 0.44 * hash(i, q % N, 6)); return [x + Math.cos(a) * g, y + h * r * (1 + u[0] * Math.cos(a) + u[1] * Math.sin(a)), z + Math.sin(a) * g * 0.8]; }, way = (q, up) => { const a = a0 + q / N * 6.2832, l = Math.hypot(1, up); return [Math.cos(a) / l, up / l, Math.sin(a) / l]; };
      for (let q = 0; q < N; q++) { const [A, B, C, D] = [at(q, 1, 0), at(q + 1, 1, 0), at(q + 1, 0.72, 0.78), at(q, 0.72, 0.78)]; this.f.tri(A, B, C, s, [way(q, 0.2), way(q + 1, 0.2), way(q + 1, 1.4)]); this.f.tri(A, C, D, s, [way(q, 0.2), way(q + 1, 1.4), way(q, 1.4)]); this.f.tri(D, C, [x, y + r * 0.95, z], s, [way(q, 1.4), way(q + 1, 1.4), [0, 1, 0]]); }
    }
  }

  /** One stone standing out of a wall: its outline [[metres along, height], ...], middle and least half width. */
  stone(line, rim, m, R, i) {
      const [nx, nz] = line.side(Math.min(line.len, Math.max(0, m[0]))).map((v) => -v), out = Math.min(0.11, 0.03 + R * (0.08 + 0.26 * hash(i, 7))), tip = [(hash(i, 8) - 0.5) * 0.3, (hash(i, 9) - 0.5) * 0.3], X = [nz, -nx], s = shade(STONES[Math.floor(hash(i, 10) * STONES.length)], 0.82 + hash(i, 11) * 0.3);
      const P = ([x, y], k, o) => { const u = m[0] + (x - m[0]) * k, a = line.at(Math.min(line.len, Math.max(0, u))), e = o * (1 + tip[0] * (x - m[0]) / R * 0.5 + tip[1] * (y - m[1]) / R * 0.5); return [a[0] - nx * e, m[1] + (y - m[1]) * k, a[1] - nz * e]; };
      const N = ([x, y], f) => { const l = Math.hypot(x - m[0], y - m[1]) || 1, a = (x - m[0]) / l * f, b = (y - m[1]) / l * f, k = Math.hypot(1, f); return [(X[0] * a - nx) / k, b / k, (X[1] * a - nz) / k]; };
      const mid = P(m, 1, out * (0.9 + 0.3 * hash(i, 12))), nm = [-nx, 0, -nz];
      rim.forEach((e, n) => { const f = rim[(n + 1) % rim.length], [A, B2, C2, D] = [P(e, 1, -0.05), P(f, 1, -0.05), P(f, 0.88, out), P(e, 0.88, out)]; this.f.tri(A, B2, C2, s, [N(e, 1.6), N(f, 1.6), N(f, 0.22)]); this.f.tri(A, C2, D, s, [N(e, 1.6), N(f, 0.22), N(e, 0.22)]); this.f.tri(D, C2, mid, s, [N(e, 0.22), N(f, 0.22), nm]); });
  }

  /** Blocks in courses on the left side of a wall: long and short, edges worn, small ones pushed into the joints. `loose` 0 to 1: how far from square. */
  courses(points, top, foot, size, seed, loose = 0.2) {
    if (!this.fine) return;
    const line = new Line(points), T = typeof top === 'function' ? top : () => top, B = typeof foot === 'function' ? foot : () => foot, low = Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => B(line.len * t))), high = Math.max(...Array.from({ length: 21 }, (_, i) => T(line.len * i / 20)));
    const lift = (q, r) => noise(q / 2.6, r * 0.8, seed) * size * (0.25 + loose * 1.1);
    for (let h = low, r = 0; h < high; r++) {
      const tall = size * (0.72 + hash(r, seed) * 0.5);
      for (let q = -size * hash(r, seed, 1), n = 0; q < line.len; n++) {
        const w = size * (0.65 + hash(n, r, seed) ** 1.3 * 1.35), i = r * 131 + n * 7 + seed, half = hash(i, 21) < 0.1 + loose * 0.3 ? 2 : 1;
        for (let c = 0; c < half; c++) {
          const y0 = h + tall * c / half, y1 = h + tall * (c + 1) / half, g = 0.012 + 0.02 * loose, J = (e) => (hash(i, e, c) - 0.5) * size * loose * 0.42, a = q + g, b = q + w - g, m = [(a + b) / 2, (y0 + y1) / 2 + lift(q + w / 2, r)];
          if (a < -size * 0.2 || b > line.len + size * 0.2 || m[1] < B(m[0]) - tall * 0.4 || y1 + lift(b, r) > T(m[0]) + tall * 0.45) continue;
          const C = [[a + J(1), y0 + g + lift(a, r) + J(2)], [b + J(3), y0 + g + lift(b, r) + J(4)], [b + J(5), y1 - g + lift(b, r + (c + 1) / half) + J(6)], [a + J(7), y1 - g + lift(a, r + (c + 1) / half) + J(8)]], R = Math.min(b - a, y1 - y0) / 2;
          if (R < 0.03) continue;
          this.stone(line, C.flatMap((e, x) => { const u = C[(x + 3) % 4], v = C[(x + 1) % 4], k = (p) => R * (0.16 + 0.5 * hash(i, x, c, 9) * (0.4 + loose)) / (Math.hypot(p[0] - e[0], p[1] - e[1]) || 1); return [u, v].map((p) => [e[0] + (p[0] - e[0]) * k(p), e[1] + (p[1] - e[1]) * k(p)]); }), m, R, i + c * 3);
        }
        q += w;
      }
      h += tall;
    }
  }

  /** A front whose face goes in and out by `off(x, h)`, with a skin for every place. */
  worn(f, x0, x1, h0, h1, off, skinAt, step = 0.17) {
    const d = this.fine ? step : 0.9, nx = Math.max(1, Math.round((x1 - x0) / d)), nh = Math.max(1, Math.round((typeof h1 === 'function' ? h1(x0) : h1) - h0) / d | 0), H = typeof h1 === 'function' ? h1 : () => h1, X = (i) => x0 + (x1 - x0) * i / nx, Y = (i, j) => h0 + (H(X(i)) - h0) * j / nh;
    const P = (i, j) => [X(i), Y(i, j), off(X(i), Y(i, j))], N = (i, j) => { const x = X(i), y = Y(i, j), e = d * 0.6, n = [off(x - e, y) - off(x + e, y), off(x, y - e) - off(x, y + e), 2 * e], l = Math.hypot(...n); return n.map((v) => v / l); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nh; j++) { const s = skinAt(X(i + 0.5), Y(i, j + 0.5)), c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p = c.map((q) => P(...q)), n = c.map((q) => N(...q)); f.tri(p[0], p[1], p[2], s, [n[0], n[1], n[2]]); f.tri(p[0], p[2], p[3], s, [n[0], n[2], n[3]]); }
  }

  /** Ground of rock and rubble: a height for every place inside the ring, or null; its rim falls to `foot`. */
  mound(ring, height, foot, s, step = 0.6, soft = 0) {
    const d = this.fine ? step : step * 2.5, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / d), nz = Math.ceil((Math.max(...zs) - z0) / d);
    const off = (x, z) => Math.min(...ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); })), F = (x, z) => (typeof foot === 'function' ? foot(x, z) : foot);
    const P = (i, j) => { const x = x0 + (i + (hash(i, j, 1) - 0.5) * 0.5) * d, z = z0 + (j + (hash(i, j, 2) - 0.5) * 0.5) * d; let y = height(x, z); if (soft) { const t = inside(ring, x, z) ? Math.min(1, off(x, z) / soft) : 0; y = F(x, z) + (y - F(x, z)) * Math.sqrt(t); } return [x, y, z]; };
    const has = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && inside(ring, x0 + (i + 0.5) * d, z0 + (j + 0.5) * d), low = (p) => [p[0], Math.min(p[1], typeof foot === 'function' ? foot(p[0], p[2]) : foot), p[2]];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (!has(i, j)) continue;
      const [a, b, c, e] = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      this.f.quad(a, b, c, e, s, [0, 1, 0]);
      if (!has(i - 1, j)) this.f.quad(a, e, low(e), low(a), s, [-1, 0, 0]); if (!has(i + 1, j)) this.f.quad(b, c, low(c), low(b), s, [1, 0, 0]);
      if (!has(i, j - 1)) this.f.quad(a, b, low(b), low(a), s, [0, 0, -1]); if (!has(i, j + 1)) this.f.quad(e, c, low(c), low(e), s, [0, 0, 1]);
    }
  }

  bar(a, b, r, s, n = 5) {
    const A = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()), k = this.fine ? n : 3;
    const ring = (y, i) => new THREE.Vector3(Math.sin(i / k * 2 * Math.PI), 0, Math.cos(i / k * 2 * Math.PI)).applyQuaternion(q), at = (y, i) => ring(y, i).multiplyScalar(r).add(A).addScaledVector(way, y).toArray();
    for (let i = 0; i < k; i++) this.f.quad(at(0, i), at(0, i + 1), at(1, i + 1), at(1, i), s, ring(0, i + 0.5).toArray());
  }

  /** A railing over points [x, y, z]: posts, a tube on top and thin wires. */
  rail(points, { high = 1.05, wires = 3, s = S.corten, gap = 2.4, post = 0.035, top = 0.028 } = {}) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / gap)), at = (t, h) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
      this.bar(at(0, high), at(1, high), top, s, 6);
      if (!this.fine) continue;
      for (let j = i ? 1 : 0; j <= n; j++) this.bar(at(j / n, -0.1), at(j / n, high), post, s, 4);
      for (let w = 1; w <= wires; w++) this.bar(at(0, high * w / (wires + 1)), at(1, high * w / (wires + 1)), 0.007, s, 3);
    }
  }

  build(materials, letters) { const g = this.yard.build(materials, letters); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return g; }
}

/** A thin floor over the terrain, cut along a grid so that it follows the ground and keeps its edge. */
export function over(k, ground, ring, up, s) {
  const cut = (q, a, v, w) => { const out = []; q.forEach((p, i) => { const e = q[(i + 1) % q.length], d = (p[a] - v) * w, f = (e[a] - v) * w; if (d >= 0) out.push(p); if (d * f < 0) { const t = d / (d - f); out.push([p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t]); } }); return out; }, y = (p) => [p[0], ground.at(...p) + up, p[1]], D = k.fine ? 1 : 4;
  for (const t of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) { const q = t.map((i) => ring[i]), lo = [0, 1].map((a) => Math.floor(Math.min(...q.map((p) => p[a])) / D)), hi = [0, 1].map((a) => Math.ceil(Math.max(...q.map((p) => p[a])) / D)); for (let i = lo[0]; i < hi[0]; i++) for (let j = lo[1]; j < hi[1]; j++) { const c = cut(cut(cut(cut(q, 0, i * D, 1), 0, (i + 1) * D, -1), 1, j * D, 1), 1, (j + 1) * D, -1); for (let n = 1; n + 1 < c.length; n++) k.f.tri(y(c[0]), y(c[n]), y(c[n + 1]), s, [0, 1, 0]); } }
}

/** The upright face of a wall between two heights, its openings [{x0, x1, h0, h1, head, deep, back}] cut out and lined. */
export function face(f, x0, x1, h0, h1, s, holes = [], jamb = S.smooth) {
  const lines = holes.map((q) => opening(q, f.fine ? 10 : 4));
  f.plate([[x0, h0], [x1, h0], [x1, h1], [x0, h1]], 0, s, 0, lines);
  holes.forEach((q, i) => {
    const o = -(q.deep ?? 0.45), l = lines[i], cx = (q.x0 + q.x1) / 2, ch = (q.h0 + q.h1) / 2;
    l.forEach((p, j) => { const r = l[(j + 1) % l.length]; f.quad([...p, 0], [...r, 0], [...r, o], [...p, o], q.jamb || jamb, [cx - (p[0] + r[0]) / 2, ch - (p[1] + r[1]) / 2, 0]); });
    f.plate(l, o, q.back || S.dark);
  });
}

/** Rows of blocks whose faces stand out of the wall, as the Roman ones do; `some` is how many of them are left. */
export function bosses(f, x0, x1, h0, h1, some, seed, holes = []) {
  if (!f.fine) return;
  for (let h = h0, r = 0; h < h1 - 0.25; r++) {
    const tall = 0.4 + hash(r, seed) * 0.12;
    for (let x = x0 - hash(r, seed, 5) * 0.6, i = 0; x < x1; i++) {
      const wide = 0.55 + hash(r, i, seed) * 0.55, a = Math.max(x, x0) + 0.035, b = Math.min(x + wide, x1) - 0.035, c = h + 0.03, d = Math.min(h + tall, h1) - 0.03;
      x += wide;
      if (b - a < 0.25 || hash(i, r, seed + 3) > some + noise(x / 3, h / 2, seed) * 0.9 || holes.some((q) => a < q.x1 + 0.12 && b > q.x0 - 0.12 && c < q.h1 + 0.15 && d > q.h0 - 0.12)) continue;
      const o = 0.02 + hash(i, r, seed + 9) * 0.055, k = 0.045 + o * 0.6, s = shade(hash(i, r, 21) > 0.72 ? S.bossDark : S.boss, 0.9 + hash(i, r, 33) * 0.18);
      const A = [[a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]], B = [[a + k, c + k, o], [b - k, c + k, o * (0.7 + hash(i, r, 41) * 0.5)], [b - k, d - k, o], [a + k, d - k, o * (0.7 + hash(i, r, 43) * 0.5)]];
      f.quad(...B, s, [0, 0, 1]);
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach((n, j) => f.quad(A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j], s, [...n, 0.3]));
    }
    h += tall;
  }
}

/** Two or three pointed lights side by side with their little columns, sill and frame. */
function lights(n, x0, x1, h0, h1, head = 'pointed') { const w = (x1 - x0 - 0.09 * (n - 1)) / n; return Array.from({ length: n }, (_, i) => ({ x0: x0 + i * (w + 0.09), x1: x0 + i * (w + 0.09) + w, h0, h1, head, deep: 0.32, back: S.dark })); }
function dress(f, x0, x1, h0, h1, n) {
  f.box(x0 - 0.12, x1 + 0.12, h0 - 0.2, h0, -0.05, 0.05, S.smooth);
  if (!f.fine) return;
  const w = (x1 - x0 - 0.09 * (n - 1)) / n, column = (x, y0, y1, r) => f.add(new THREE.CylinderGeometry(r, r, y1 - y0, 8), x, (y0 + y1) / 2, -0.06, S.smooth);
  for (let i = 1; i < n; i++) { const x = x0 + i * (w + 0.09) - 0.045, s = h1 - w * 0.85; column(x, h0, s, 0.045); f.box(x - 0.08, x + 0.08, s - 0.12, s, -0.14, 0.03, S.smooth); f.box(x - 0.07, x + 0.07, h0, h0 + 0.09, -0.13, 0.02, S.smooth); }
}

// ---------------------------------------------------------------- Torre del Pretori
const SW = [290.1, 1.2], SE = [308.6, 14.6], NE = [314.2, 6.2], MID = [294.9, -6.6], NW = [303.7, -19.0], N1 = [308.2, -21.76], N2 = [314.8, -17.1], IN1 = [312.65, -12.5], IN2 = [304.8, -0.4];
function pretori(k) {
  const TOP = 79.9, WALK = 74.6, f = k.front(SW, SE), L = f.len;
  // south: the front everybody knows
  const twin = lights(2, 4.85, 6.15, 64.2, 66.9), three = [5.1, 11.0].map((x) => lights(3, x, x + 1.5, 70.9, 73.2)), slit = (x, h0, h1, w = 0.16) => ({ x0: x, x1: x + w, h0, h1, deep: 0.6 });
  const low = [slit(17, 60.4, 61.2), { x0: 5, x1: 6.7, h0: 53.6, h1: 55.8, head: 'round', deep: 0.9 }], mid = [...twin, slit(9.1, 68.4, 69.8), slit(12, 64.7, 65.8), slit(19.4, 63, 64.7)], high = [...three.flat(), slit(18.9, 76.1, 76.5, 0.18), slit(19.7, 74.3, 74.6, 0.18)];
  k.sized(1.5, () => { face(f, 0, L, 50.5, 62, S.roman, low); face(f, 0, L, 62, 70.2, S.gothic, mid); });
  k.sized(1.15, () => face(f, 0, L, 70.2, 77.2, S.gothic, high)); face(f, 0, L, 77.2, TOP, S.fresh);
  bosses(f, 0, 15, 57, 70, 0.52, 1, [...mid, ...low]); bosses(f, 15, L - 0.9, 53, 69.4, 0.78, 2, [...mid, ...low]);
  dress(f, 4.85, 6.15, 64.2, 66.9, 2); for (const x of [5.1, 11]) dress(f, x, x + 1.5, 70.9, 73.2, 3);
  if (k.fine) for (let i = 0; i < 20; i++) { const a = Math.PI * i / 20, b = Math.PI * (i + 0.93) / 20, at = (r, t, o) => [5.85 + Math.cos(t) * r, 54.95 + Math.sin(t) * r, o]; f.quad(at(0.9, a, 0.05), at(1.55, a, 0.05), at(1.55, b, 0.05), at(0.9, b, 0.05), S.quoin, [0, 0, 1]); }
  // the corner blocks at the street
  const corner = (g, x, way, seed) => { if (k.fine) for (let h = 52, i = 0; h < 78; i++) { const t = 0.42 + hash(i, seed) * 0.12, w = 0.55 + hash(i, seed, 2) * 0.55, s = shade(S.quoin, 0.94 + hash(i, seed, 4) * 0.16); g.box(way > 0 ? x : x - w, way > 0 ? x + w : x, h + 0.015, h + t - 0.015, 0, 0.03, s); h += t; } };
  corner(f, L, -1, 1);
  const e = k.front(SE, NE), eh = [slit(4.6, 66.2, 66.9, 0.14), slit(6.8, 72.1, 72.7, 0.14)];
  k.sized(1.45, () => { face(e, 0, e.len, 50.5, 60, S.roman); face(e, 0, e.len, 60, 74, S.gothic, eh); }); face(e, 0, e.len, 74, TOP, S.fresh); bosses(e, 0.8, e.len, 53.2, 59.8, 0.5, 5); corner(e, 0, 1, 2);
  e.box(0, e.len, 52, 53.1, 0, 0.14, S.quoin);
  // the side to the lower terrace, with its great blind arch
  const n = k.front(NE, MID);
  k.sized(1.3, () => { face(n, 0, n.len, 52, 66.5, S.gothic); face(n, 0, n.len, 66.5, TOP - 3, S.gothic, [{ x0: 11.2, x1: 15.4, h0: 66.9, h1: 71.4, head: 'round', deep: 0.7, back: S.fresh }, { x0: 17.4, x1: 18.6, h0: 68.2, h1: 70.7, head: 'round', deep: 0.4 }]); }); face(n, 0, n.len, TOP - 3, TOP, S.fresh);
  // west, on the lane: Roman wall of the forum with its pilasters below, medieval above
  const w = k.front(NW, SW), W = w.len, cut = 15.0, pair = lights(2, 18.3, 20.1, 74.1, 76.35, 'round'), one = { x0: 21.6, x1: 22.25, h0: 70.6, h1: 72.4, head: 'round', deep: 0.35 };
  k.sized(1.7, () => { face(w, 0, W, 55.5, 60, S.core); face(w, 0, W, 60, 70, S.gothic, [{ x0: 4.7, x1: 5.5, h0: 62.7, h1: 63.8, deep: 0.35, back: S.bossDark }]); face(w, 0, cut, 70, WALK, S.gothic); });
  k.sized(1.15, () => face(w, cut, W, 70, 77.2, S.gothic, [...pair, one])); face(w, cut, W, 77.2, TOP, S.fresh);
  bosses(w, 0, 13, 60, 62.6, 0.55, 7); bosses(w, 13, W - 0.4, 60, 62.4, 0.8, 8); bosses(w, 7.6, 21, 62.6, 66.4, 0.16, 9);
  for (const [a, b, h, t, o] of [[0.4, 21.2, 67.5, 0.16, 0.2], [0.4, 21.2, 67.3, 0.2, 0.09], [0.2, W, 59.9, 0.42, 0.16], [13, 20.4, 61.6, 0.3, 0.14]]) w.box(a, b, h, h + t, 0, o, S.quoin);
  for (const x of [0.6, 3.8, 7.2, 10.7]) { w.box(x, x + 0.75, 62.2, 66.9, 0, 0.09, S.boss); w.box(x - 0.08, x + 0.83, 66.9, 67.3, 0, 0.16, S.quoin); }
  for (const [x0, x1, h0, h1] of [[6.2, 7.7, 70, 71.8], [12.4, 13.6, 70, 71.6], [11.3, 12.4, 62.9, 65.3]]) w.box(x0, x1, h0, h1, 0, 0.012, S.smooth);
  w.box(18.2, 20.2, 73.9, 74.1, -0.05, 0.05, S.smooth); if (k.fine) { w.add(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 8), 19.2, 74.85, -0.08, S.smooth); w.box(19.08, 19.32, 75.5, 75.65, -0.2, 0.03, S.smooth); }
  // north, the square of the king
  const r = k.front(N2, N1), t = k.front(N1, NW), R = r.len;
  k.sized(1.75, () => { face(r, 0, R, 56, 74, S.gothic); face(t, 0, t.len, 56, WALK, S.gothic); });
  k.sized(1.5, () => face(r, 0, R, 74, WALK, S.roman)); bosses(r, 0, R, 60, 64, 0.3, 11); bosses(r, 0, R, 66, 73.8, 0.18, 12);
  r.box(-0.32, 0.3, 72.1, 72.75, -0.9, 0.06, S.quoin); r.box(-0.2, 0.25, 70.9, 71.5, -0.8, 0.04, S.bossDark); r.box(2.9, 4.2, 69.9, 71.5, 0, 0.012, S.smooth); r.box(4, 4.7, 64.2, 66.1, 0, 0.012, S.smooth);
  const inner = k.front(IN1, N2), side = k.front(IN2, IN1);
  k.sized(1.7, () => { face(inner, 0, inner.len, 52, WALK, S.gothic); face(side, 0, side.len, 52, WALK - 0.6, S.gothic, [{ x0: 9.2, x1: 10.5, h0: 68.3, h1: 70.6, head: 'round', deep: 0.5 }]); });
  // merlons: three to the square, five to the lane
  const merlon = (g, a, b, h = 76) => { g.box(a, b, WALK, h - 0.06, -0.85, 0, S.roman); const m = (a + b) / 2, z = (x, y, o) => [x, y, o], q = [z(a, h - 0.06, 0), z(b, h - 0.06, 0), z(b, h - 0.03, -0.85), z(a, h - 0.03, -0.85)], c = [m, h + 0.05, -0.42]; q.forEach((p, i) => g.tri(p, q[(i + 1) % 4], c, S.core, [0, 1, 0])); g.box(a, b, WALK, h - 0.06, -0.86, -0.85, S.core); };
  for (const [a, b] of [[0, 1.95], [2.7, 4.4], [5.1, R]]) merlon(r, a, b); for (const [a, b] of [[0.1, 3.5], [4.3, 6.6], [7.4, 9.5], [10.3, 12.6], [13.4, cut]]) merlon(w, a, b); merlon(t, 0, 2.2); merlon(t, 3, t.len);
  // roofs, walks and the glass lift
  const low_ = [MID, NW, N1, N2, IN1, IN2]; k.flat(low_, 74, S.deck); k.flat([SW, SE, NE, MID], TOP - 1, S.deck);
  const rim = [SW, SE, NE, MID], c = [301.95, 3.85];
  rim.forEach((p, i) => { const q = rim[(i + 1) % 4], a = [p, q].map(([x, z]) => { const l = Math.hypot(c[0] - x, c[1] - z); return [x + (c[0] - x) / l * 0.75, z + (c[1] - z) / l * 0.75]; }); k.f.quad([p[0], TOP, p[1]], [q[0], TOP, q[1]], [a[1][0], TOP, a[1][1]], [a[0][0], TOP, a[0][1]], S.quoin, [0, 1, 0]); k.f.quad([a[0][0], TOP, a[0][1]], [a[1][0], TOP, a[1][1]], [a[1][0], TOP - 1, a[1][1]], [a[0][0], TOP - 1, a[0][1]], S.fresh, [c[0] - p[0], 0, c[1] - p[1]]); });
  const lift = k.front([305.4, 1.6], [307.2, 2.9]), g = S.steel;
  for (const [x, o] of [[0, 0], [2.2, 0], [0, -2], [2.2, -2]]) lift.box(x - 0.05, x + 0.05, TOP - 1, TOP + 1.9, o - 0.05, o + 0.05, g);
  lift.box(-0.35, 2.55, TOP + 1.9, TOP + 1.98, -2.35, 0.35, S.glazing);
  for (const [a, b] of [[[0, 0], [2.2, 0]], [[2.2, 0], [2.2, -2]], [[2.2, -2], [0, -2]], [[0, -2], [0, 0]]]) { lift.clear([a[0], TOP - 1, a[1]], [b[0], TOP - 1, b[1]], [b[0], TOP + 1.9, b[1]], [a[0], TOP + 1.9, a[1]]); if (k.fine) for (const h of [0, 1]) lift.box(Math.min(a[0], b[0]) - 0.03, Math.max(a[0], b[0]) + 0.03, TOP + h, TOP + h + 0.05, Math.min(a[1], b[1]) - 0.03, Math.max(a[1], b[1]) + 0.03, g); }
}

/** The court between the tower and the museum: stepped ruin, concrete stairs, rusty screens, and the iron fence to the road. */
function court(k, ground) {
  const wall = new Line([[313.2, -12.8], [322.6, -6]]), top = (s) => 68.3 - Math.floor(s / 0.95) * 0.68;
  k.sized(1.6, () => { const n = Math.ceil(wall.len / 0.95); for (let i = 0; i < n; i++) { const a = wall.at(i * 0.95), b = wall.at(Math.min(wall.len, (i + 1) * 0.95)), g = k.front(b, a), l = g.len; g.box(0, l, 52.5, top(i * 0.95 + 0.1), -1.1, 0, S.gothic); g.quad([0, 52.5, -1.1], [l, 52.5, -1.1], [l, top(i * 0.95 + 0.1), -1.1], [0, top(i * 0.95 + 0.1), -1.1], S.gothic, [0, 0, -1]); } });
  k.ruin([[322.6, -6], [321, -3.4], [319.6, 0.2]], 1.3, run([[0, 62], [3, 60.5], [7, 57]]), 52.5, S.curtain, { worn: 0.5 }); k.ruin([[317.6, 1.8], [316.2, 4.6]], 1.2, 57.4, 52.5, S.curtain, { worn: 0.4 });
  const F = fields.court, ring = [[314.8, -17], [319.1, -26], [322.3, -31], [329, -17.4], [331.8, -12.7], [326, -9.6], [323.6, -5], [324, -1], [326, 2.4], [325.2, 6.4], [317.5, 10], [309.4, 14.5], [314.2, 6.2], [304.8, -0.4], [312.6, -12.5]];
  const Y = (x, z) => { const e = nearest(ring, x, z).d, y = Math.min(F.at(x, z), z < -12 && x + z * 0.5 > 312 ? 60 : 57.2), low = z < -9 ? 60 : x > 317 ? Math.max(54, 55.4 - (z + 5) * 0.12) : 56.4; return Math.min(y, low - (e > 0.6 && z < -18 && z > -24.5 ? 1.2 : 0)) + rough(x, 0, z, 0.8) * 0.1; };
  k.surf(ring, Y, (x, z, y, up) => (up < 0.75 ? S.curtain : z < -23.5 && y > 57.6 ? S.travertine : S.gravel), { step: 0.33, foot: 0.3 });
  k.ruin([[314.7, -17], [319, -26], [322.2, -31]], -0.35, (q) => { const p = new Line([[314.7, -17], [319, -26], [322.2, -31]]).at(q); return ground.at(...p) + 0.02; }, 53, S.gothic, { worn: 0, bumpy: 0.02, crown: S.travertine });
  // the cypress and the palm of the garden are guessed in height
  { const [x, z] = [317.4, 5.2], n = k.fine ? 420 : 60, N = k.fine ? 12 : 6, line = [[0.5, 53.4], [1.25, 55.5], [1.4, 58], [1.15, 61], [0.6, 63.6], [0, 65]], P = ([q, y], i) => { const a = i / N * 2 * Math.PI, w = q * (1 + rough(Math.cos(a) * 2, y, Math.sin(a) * 2, 0.8) * 0.4); return [x + Math.cos(a) * w, y, z + Math.sin(a) * w]; }; for (let j = 0; j + 1 < line.length; j++) for (let i = 0; i < N; i++) k.f.quad(P(line[j], i), P(line[j], i + 1), P(line[j + 1], i + 1), P(line[j + 1], i), S.cypress, [Math.cos((i + 0.5) / N * 2 * Math.PI), 0, Math.sin((i + 0.5) / N * 2 * Math.PI)]);
    for (let i = 0; i < n; i++) { const y = 53.8 + 10.6 * hash(i, 1), a = hash(i, 2) * 2 * Math.PI, q = run(line.map(([r, h]) => [h, r]))(y), c = Math.cos(a), e = Math.sin(a), w = 0.16 + hash(i, 3) * 0.14; k.f.tri([x + c * q * 0.95 - e * w, y - 0.3, z + e * q * 0.95 + c * w], [x + c * q * 0.95 + e * w, y - 0.3, z + e * q * 0.95 - c * w], [x + c * (q + 0.18), y + 0.55, z + e * (q + 0.18)], shade(S.cypress, 0.75 + hash(i, 4) * 0.6), [c, 0.2, e]); } }
  // stairs: from the square up to a landing, and on beside the old wall to the lower terrace
  const flight = (a, b, y0, y1, wide) => {
    const g = k.front([a[0], a[1]], [b[0], b[1]]), n = Math.max(2, Math.round((y1 - y0) / 0.17)), l = g.len;
    if (k.fine) for (let i = 0; i < n; i++) { const x = l * i / n, h = y0 + (y1 - y0) * (i + 1) / n; g.box(x, x + l / n, h - 0.19, h, -wide, 0, S.pale, 'b'); }
    for (const o of [0, -wide]) g.quad([0, y0 - 0.35, o], [l, y1 - 0.35, o], [l, y1 + 0.02, o], [0, y0 + 0.02, o], S.pale, [0, 0, o ? -1 : 1]);
    g.quad([0, y0 - 0.35, 0], [l, y1 - 0.35, 0], [l, y1 - 0.35, -wide], [0, y0 - 0.35, -wide], S.pale, [0, -1, 0]); if (!k.fine) g.quad([0, y0, 0], [l, y1, 0], [l, y1, -wide], [0, y0, -wide], S.pale, [0, 1, 0]);
    for (const o of [-0.06, -wide + 0.06]) k.rail([g.world(0, y0, o), g.world(l, y1, o)], { wires: 2, gap: 1.5, s: S.corten });
  };
  flight([331.4, -14.6], [324.6, -6.6], 60.4, 63.4, 1.7); k.flat([[324.6, -6.6], [323.3, -7.8], [321.2, -5.6], [322.6, -4.2]], 63.4, S.pale); flight([322.2, -5.9], [313.6, -12.1], 63.4, 68.3, 1.4);
  const edge = new Line([[329.5, -17.2], [322.6, -31.2]]), seen = [1.45, 1.75, 1.2, 1.5, 1.7, 1.55, 1.25, 0.95];
  const lane = (s) => ground.at(...edge.at(s));
  seen.forEach((h, i) => { const s0 = edge.len * i / seen.length, s1 = edge.len * (i + 1) / seen.length, g = k.front(edge.at(s0), edge.at(s1)), y = Math.min(lane(s0), lane(s1)); g.plate([[0, y - 0.4], [g.len, y - 0.4], [g.len - 0.12, y + 0.42 + h * (i === 7 ? 0.35 : 0.94)], [0.1, y + 0.42 + h]], 0.05 * (i % 2), S.rust, 0.03); });
  k.ruin([...edge.p].map(([x, z]) => [x + 0.5, z - 0.25]), 0.5, (s) => lane(s) + 0.42, (s) => lane(s) - 0.6, S.pale, { worn: 0, bumpy: 0, back: S.pale, crown: S.pale });
  const high = (p) => [p[0], ground.at(...p) + 0.02, p[1]]; k.rail([[319.2, -26.5], [317.1, -22], [315, -17.6]].map(high), { wires: 1, gap: 1.2 });
  // the garden by the road, behind its fence
  const road = [[309.4, 14.9], [317.5, 10.4], [325.4, 6.8], [329.2, 3.4]]; k.ruin(road, 0.45, (s) => { const [x, z] = new Line(road).at(s); return ground.at(x, z) + 0.75; }, 52, S.field, { worn: 0.05, crown: S.quoin });
  for (let i = 0; i + 1 < road.length; i++) { const g = k.front(...[road[i], road[i + 1]]), y = (x) => { const [a, , b] = g.world(x, 0, -0.2); return ground.at(a, b) + 0.72; }, n = Math.round(g.len / 0.15); for (const h of [0.15, 1.75]) k.bar(g.world(0, y(0) + h, -0.2), g.world(g.len, y(g.len) + h, -0.2), 0.02, S.iron, 4); if (k.fine) for (let j = 0; j <= n; j++) { const x = g.len * j / n, q = y(x); k.bar(g.world(x, q, -0.2), g.world(x, q + 2, -0.2), 0.011, S.iron, 3); } }
}

/** South of the tower: the ramp that goes down to its Roman gate, the fence above the ruins and the steps to the road. */
function ramp(k, ground) {
  // a terrace under the tower, let into the slope; beside it broad cobbled steps go down from the lane to the road
  const LEVEL = 55.35, slot = [[296.6, 6.3], [301.1, 9.7], [300.5, 10.6], [296, 7.2]];
  k.flat([[289.8, 1.3], [301.6, 9.9], [298, 14], [286.4, 5.6]], LEVEL, S.pale, [slot]); k.flat(slot, 53, S.dark); slot.forEach((p, i) => { const q = slot[(i + 1) % 4]; k.f.quad([p[0], LEVEL, p[1]], [q[0], LEVEL, q[1]], [q[0], 53, q[1]], [p[0], 53, p[1]], S.field, [298.5 - p[0], 0, 8.4 - p[1]]); });
  k.ruin([[301.4, 10.9], [300.4, 10.1], [296.2, 6.9]], -0.22, 55.75, 55, S.pale, { worn: 0, bumpy: 0.01, crown: S.pale });
  k.ruin([[290, 1], [286.3, 5.5]], 0.45, 57.6, 55, S.field, { worn: 0.08 }); k.rail([[289.9, 57.55, 1.1], [286.2, 57.55, 5.4]], { high: 0.6, wires: 0, s: S.steel });
  const out = new Line([[284.5, 7.2], [296.9, 16.9], [296.9, 18.7]]), inn = new Line([[286.4, 5.6], [298, 14], [301.3, 17.3]]), N = 27, H = (t) => 57.1 - 4.98 * t;
  for (let i = 0; i < N; i++) {
    const [t0, t1] = [i / N, (i + 1) / N], [a, b, c, d] = [out.at(out.len * t0), inn.at(inn.len * t0), inn.at(inn.len * t1), out.at(out.len * t1)], y = H(t0), low = H(t1) - 0.3, lift = (p, h) => [p[0], h, p[1]], mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], e = mix(d, a, 0.42), f = mix(c, b, 0.42), way = [d[0] - a[0], 0, d[1] - a[1]];
    k.f.quad(lift(a, y), lift(b, y), lift(f, y), lift(e, y), S.cobble, [0, 1, 0]); k.f.quad(lift(e, y + 0.012), lift(f, y + 0.012), lift(c, y + 0.012), lift(d, y + 0.012), S.travertine, [0, 1, 0]); k.f.quad(lift(d, y + 0.012), lift(c, y + 0.012), lift(c, low), lift(d, low), S.travertine, way);
  }
  { const g = k.front([296.9, 18.7], [301.3, 17.35]); g.quad([0, 51, 0], [g.len, 51, 0], [g.len, 52.35, 0], [0, 52.25, 0], S.travertine, [0, 0, 1]); const h = k.front([296.9, 16.9], [296.9, 18.7]); h.quad([0, 50.8, 0], [h.len, 50.8, 0], [h.len, 52.4, 0], [0, 52.9, 0], S.field, [0, 0, 1]); }
  // the wall of the terrace over the steps, and the one with a coping that ends in a post on the pavement
  k.ruin([[298, 14], [286.4, 5.6]], -0.3, run([[0, 55.75], [6, 55.8], [12, 57.2], [14.4, 57.5]]), 51.8, S.field, { worn: 0.05, crown: S.quoin });
  k.ruin([[301.3, 17.3], [298, 14]], -0.42, run([[0, 53.25], [4.7, 55]]), 51.6, S.field, { worn: 0.03, crown: S.quoin }); k.courses([[301.3, 17.3], [298, 14]], run([[0, 53.2], [4.7, 54.9]]), 52, 0.22, 71, 0.7);
  const post = k.front([301.05, 17.35], [301.5, 17.1]); post.box(0, 0.5, 51.8, 53.45, -0.45, 0.05, S.quoin); post.quad([0, 51.8, -0.45], [0.5, 51.8, -0.45], [0.5, 53.45, -0.45], [0, 53.45, -0.45], S.quoin, [0, 0, -1]);
  // the small forecourt and the barred gate under the terrace
  k.flat([[298, 14], [301.6, 9.9], [308.1, 14.4], [301.3, 17.3]], (x, z) => 53.1 - Math.max(0, (x - 299) * 0.3 + (z - 12) * 0.62) * 0.16, S.pale);
  k.ruin([[308.2, 14.6], [301.3, 17.35]], 0.2, 52.75, 51.6, S.quoin, { worn: 0, bumpy: 0 });
  const gate = k.front([298, 14], [301.5, 10]), door = { x0: 1.5, x1: 3.3, h0: 53, h1: 54.75, head: 'round', deep: 0.6 };
  face(gate, 0, gate.len, 51.8, 55.72, S.field, [door], S.quoin); gate.box(-0.1, gate.len, 55.72, 55.9, -0.5, 0.1, S.quoin);
  if (k.fine) { for (let i = 0; i < 13; i++) { const a = Math.PI * i / 13, b = Math.PI * (i + 0.93) / 13, P = (q, t) => [2.4 + Math.cos(t) * q, 53.85 + Math.sin(t) * q, 0.05]; gate.quad(P(0.91, a), P(1.28, a), P(1.28, b), P(0.91, b), shade(S.quoin, 0.9 + hash(i, 2) * 0.2), [0, 0, 1]); } for (let x = 1.58; x < 3.3; x += 0.14) gate.box(x - 0.011, x + 0.011, 53, 54.7, -0.3, -0.28, S.iron); for (const h of [53.5, 54]) gate.box(1.5, 3.3, h, h + 0.04, -0.31, -0.27, S.iron); }
  
  // rough blocks at the foot of the tower
  if (k.fine) for (let i = 0; i < 9; i++) { const g = k.front(SW, SE), x = 14.6 + i * 0.75; g.box(x, x + 0.7, 52.6, 53.3 + hash(i, 3) * 0.5 - i * 0.04, 0, 0.1 + hash(i, 5) * 0.14, shade(S.bossDark, 0.85 + hash(i, 4) * 0.2)); }
  // wire fence over the ruins, on a low wall
  const fence = [[296.7, 55.5, 16.7], [290.6, 56, 12], [284.4, 57.2, 7.1], [280.4, 56.9, 4.3], [278.4, 56.8, 3.6]];
  k.ruin(fence.slice(0, 3).map(([x, , z]) => [x, z]), -0.3, run([[0, 54.6], [7.7, 55.9], [15.6, 57.35]]), 52, S.mortar, { worn: 0.04, bumpy: 0.02, crown: S.mortar });
  for (let i = 0; i + 1 < fence.length; i++) {
    const [a, b] = [fence[i], fence[i + 1]], g = k.front([b[0], b[2]], [a[0], a[2]]), n = Math.max(1, Math.round(g.len / 1.3)), h = (x) => b[1] + (a[1] - b[1]) * x / g.len, H_ = 1.9;
    for (let j = 0; j <= n; j++) k.bar(g.world(g.len * j / n, h(g.len * j / n) - 0.6, 0), g.world(g.len * j / n, h(g.len * j / n) + H_, 0), 0.035, S.bronze, 4);
    for (const q of [0.05, H_]) k.bar(g.world(0, h(0) + q, 0), g.world(g.len, h(g.len) + q, 0), 0.02, S.bronze, 4);
    if (k.fine) { const m = Math.round(g.len / 0.24); for (let j = -8; j < m; j++) for (const w of [1, -1]) { const p = j * 0.24, q = p + H_, [u, v] = [Math.max(0, p), Math.min(g.len, q)]; if (v > u) k.bar(g.world(u, h(u) + (w > 0 ? u - p : H_ - (u - p)), 0), g.world(v, h(v) + (w > 0 ? v - p : H_ - (v - p)), 0), 0.005, S.bronze, 3); } }
  }
}

// ---------------------------------------------------------------- Torre de les Monges and the walls of the lawn
const TOWER = [[222, 75.95], [219.1, 76.45], [217.45, 79.2], [218.3, 82.1], [220.6, 83.55], [223.7, 82.75], [225.05, 80.4], [224.5, 77.6]], CROWN = 64.7;
function monges(k) {
  const mid = [221.3, 79.7], n = TOWER.length;
  TOWER.forEach((p, i) => {
    const q = TOWER[(i + 1) % n], f = k.front(p, q), L = f.len, hole = [{ x0: L / 2 - 0.16, x1: L / 2 + 0.16, h0: 59.15, h1: 59.95, deep: 0.5, head: i % 2 ? 'flat' : 'round' }];
    if (i === 0) hole.push({ x0: 1.1, x1: 2.05, h0: 56.35, h1: 58.35, deep: 0.3, back: S.panel }), hole.shift();
    if (i % 2 === 0) hole.push({ x0: L / 2 - 0.17, x1: L / 2 + 0.17, h0: CROWN - 0.95, h1: CROWN - 0.6, deep: 0.5 });
    k.sized(1.15, () => face(f, 0, L, 44.8, CROWN, S.monges, hole, S.monges));
    // dressed stones at the corners, long and short by turns
    if (k.fine) for (let h = 46.4, j = 0; h < CROWN - 0.3; j++) { const t = 0.34 + hash(j, i) * 0.16; if (hash(j, i, 11) < 0.35) { h += t; continue; } const a = (j % 2 ? 0.62 : 0.34) + hash(j, i, 7) * 0.12, b = (j % 2 ? 0.34 : 0.62) + hash(j, i, 8) * 0.12, s = shade(S.quoin, 0.9 + hash(j, i, 9) * 0.2); f.box(0, a, h + 0.012, Math.min(h + t, CROWN) - 0.012, 0, 0.03, s); f.box(L - b, L, h + 0.012, Math.min(h + t, CROWN) - 0.012, 0, 0.03, s); h += t; }
    const a = p.map((v, j) => v + (mid[j] - v) * 0.33), b = q.map((v, j) => v + (mid[j] - v) * 0.33), F = k.f;
    F.quad([p[0], CROWN, p[1]], [q[0], CROWN, q[1]], [b[0], CROWN, b[1]], [a[0], CROWN, a[1]], S.pale, [0, 1, 0]); F.quad([a[0], CROWN, a[1]], [b[0], CROWN, b[1]], [b[0], CROWN - 3, b[1]], [a[0], CROWN - 3, a[1]], S.core, [mid[0] - p[0], 0, mid[1] - p[1]]);
  });
  k.flat(TOWER.map((p) => p.map((v, j) => v + (mid[j] - v) * 0.33)), CROWN - 3, S.deck);
  // the stub of the stair turret on its landward side
  k.ruin([[223.4, 76.1], [225.9, 77.2]], 1.2, 62.5, 47, S.monges, { worn: 0.35, bumpy: 0.05 });
}

const GATE = [9.75, 11.55];
function lawn(k, ground) {
  // the wall to the Rambla Vella: two lengths of rubble with a tall slot of steel between them
  const f = k.front([197.4, 65.25], [217.7, 78.2]), L = f.len, [a, b] = GATE, low = 45, back = -1.15;
  const part = (x0, x1, tops, holes = []) => { const cuts = tops.map((t) => t[0]); cuts.push(x1); tops.forEach(([x, h], i) => { k.sized(1.35, () => face(f, x, cuts[i + 1], low, h, S.south, holes.filter((q) => q.x0 >= x && q.x1 <= cuts[i + 1]), S.south)); f.box(x, cuts[i + 1], h, h + 0.09, back, 0.05, S.pale); f.quad([x, low, back], [cuts[i + 1], low, back], [cuts[i + 1], h, back], [x, h, back], S.curtain, [0, 0, -1]); f.quad([x, low, back], [x, low, 0], [x, h, 0], [x, h, back], S.south, [-1, 0, 0]); f.quad([cuts[i + 1], low, back], [cuts[i + 1], low, 0], [cuts[i + 1], h, 0], [cuts[i + 1], h, back], S.south, [1, 0, 0]); }); };
  part(0, a - 0.35, [[0, 55.35], [6.2, 55.8]]); part(b + 0.35, L, [[b + 0.35, 55.8], [14.4, 55.35], [18.9, 55.8], [21.6, 56.3]], [{ x0: 15.5, x1: 18.3, h0: 47.7, h1: 50.7, head: 'segment', deep: 0.4, back: S.south }]);
  for (const [x0, x1] of [[a - 0.35, a], [b, b + 0.35]]) f.box(x0, x1, low, 55.89, back, 0.06, S.pale);
  f.box(a, b, low, 47.3, back, 0, S.pale); f.quad([a, 47.3, -0.9], [b, 47.3, -0.9], [b, 55.6, -0.9], [a, 55.6, -0.9], S.rust, [0, 0, 1]); f.box(a + 0.95, a + 0.99, 47.3, 55.6, -0.9, -0.86, S.iron); if (k.fine) f.box(b - 0.12, b - 0.04, 47.6, 55.6, -0.86, -0.05, S.corten);
  const side = [0, -1.15].map((o) => [[-2.6, low, o], [0, low, o], [0, 55, o], [-0.5, 53.6, o]]);
  side.forEach((q, i) => f.quad(...q, S.brick, [0, 0, i ? -1 : 1])); f.quad(side[0][0], side[1][0], side[1][3], side[0][3], S.brick, [-1, 0.3, 0]); f.quad(side[0][3], side[1][3], side[1][2], side[0][2], S.brick, [-1, 1, 0]);
  // the way in: a slab of concrete rising over the grass
  const r = k.front([183.6, 77.6], [207, 72.2]), foot = 46, head = 47.3, H = (x) => foot + (head - foot) * x / r.len;
  for (const o of [0, -1.6]) r.quad([0, 45, o], [r.len, 45, o], [r.len, head + 0.25, o], [0, foot + 0.12, o], S.pale, [0, 0, o ? -1 : 1]);
  r.quad([0, foot, 0], [r.len, head, 0], [r.len, head, -1.6], [0, foot, -1.6], S.deck, [0, 1, 0]); r.quad([r.len, 45, 0], [r.len, 45, -1.6], [r.len, head, -1.6], [r.len, head, 0], S.pale, [1, 0, 0]);
  for (const o of [-0.04, -1.56]) { r.quad([0, foot + 0.12, o - 0.08], [r.len, head + 0.25, o - 0.08], [r.len, head + 0.25, o + 0.08], [0, foot + 0.12, o + 0.08], S.pale, [0, 1, 0]); k.rail([r.world(6, H(6) + 0.2, o), r.world(r.len, head + 0.25, o)], { high: 0.8, wires: 1, s: S.steel, gap: 1.8, top: 0.02 }); }
  // the curtain towards the sea road: dressed stone on a foot of great boulders, broken off where the head of the circus shows
  const out = [[236.6, 55.3], [227.3, 71.2], [224.7, 75.6]], long = new Line(out);
  k.ruin(out, -1.35, run([[0, 56.4], [1.2, 57.3], [9, 57.4], [18.4, 57], [23.6, 56.9]]), 46, S.curtain, { worn: 0.18, bumpy: 0.07, size: 1.25, back: S.curtain }); k.courses([[248.6, 48.2], [241.6, 52.3], [236.6, 55.3]], run([[0, 52], [5.5, 51.5], [8.4, 51.3], [9.4, 53.2], [10.6, 55.6], [14, 56]]), 47.4, 0.32, 64, 0.8);
  k.ruin([[248.6, 48.2], [241.6, 52.3], [236.6, 55.3]], -1.1, run([[0, 52.1], [5.5, 51.6], [6.6, 51.2], [8.4, 51.5], [9.4, 53.4], [10.6, 55.8], [11.4, 56.4], [14, 56.3]]), 46.4, S.core, { worn: 0.3, bumpy: 0.1, step: 0.35 });
  const boulders = (points, y, s0, s1, seed) => { const l = new Line(points); for (let s = s0, i = 0; s < s1; i++) { const w = 1 + hash(i, seed) * 1.9, h = 0.75 + hash(i, seed, 2) * 0.55, m = Math.min(s1, s + w), c = l.at((s + m) / 2), [nx, nz] = l.side((s + m) / 2), g = y(...c); s = m; this_(c, [nx, nz], (m - (s - w)) / 2 || w / 2, w, h, g, i + seed * 50); } };
  const this_ = ([x, z], [nx, nz], _, w, h, g, i) => {
    const N = k.fine ? 5 : 2, M = k.fine ? 4 : 2, P = (u, v) => { const e = 1 - Math.pow(Math.abs(u), 5), d = 1 - Math.pow(Math.max(0, v * 2 - 1), 3), o = 0.6 * e * d + rough(x + u, v * 2, i, 0.8) * 0.2 - 0.05; return [x + nz * u * w / 2 - nx * o, g - 0.4 + (h + 0.4) * v - (1 - e) * 0.08, z - nx * u * w / 2 - nz * o]; };
    k.sheet(Array.from({ length: N + 1 }, (_a, p) => Array.from({ length: M + 1 }, (_b, q) => P(p / N * 2 - 1, q / M))), shade(S.rock, 0.9 + hash(i, 4) * 0.2), [-nx, 0.4, -nz]);
    k.f.quad(P(-1, 1), P(1, 1), [x + nz * w / 2 + nx * 0.5, g + h, z - nx * w / 2 + nz * 0.5], [x - nz * w / 2 + nx * 0.5, g + h, z + nx * w / 2 + nz * 0.5], S.rock, [0, 1, 0]);
  };
  boulders(out.map(([x, z]) => [x, z]), (x, z) => ground.at(x + 0.8, z + 0.5), 0, 16.6, 1); boulders([[250.4, 47.3], [241.6, 52.3], [236.6, 55.3]], (x, z) => ground.at(x + 0.5, z + 0.8), 0.2, 15.8, 2);
  // Roman footing about the tower: courses that run out into bare rock
  k.ruin([[229.6, 81.2], [227.3, 74.2], [227.2, 71.6]], 1.6, run([[0, 48.4], [6, 49.4], [7.4, 50.8], [10, 51.2]]), 46, S.podium, { worn: 0.3, bumpy: 0.08, size: 1.5 });
  // bare rock where the grass is worn off or never grew
  // split limestone: ledges a hand high that break off along two sets of cracks
  const ledge = (x, z) => { const u = x * 0.82 + z * 0.57 + noise(x * 0.5, z * 0.5) * 2, v = z * 0.82 - x * 0.57 + noise(z * 0.6, x * 0.6, 3) * 1.6, a = Math.floor(u / 0.75), b = Math.floor(v / 1.15 + hash(a, 5) * 0.7), f = u / 0.75 - a; return (hash(a, b) - 0.5) * 0.3 + (f - 0.5) * 0.14; };
  const F = fields.rock, on = (x, z) => F.cell(x, z) > 1, free = (x, z) => !inside(TOWER, x, z);
  const Y = (x, z) => { let y = 0, n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = F.cell(x + a * 0.25, z + b * 0.25); if (h > 1) { y += h; n++; } } const g = ground.at(x, z); if (!n) return g - 0.06; const rim = n / 9; return Math.max(y / n + ledge(x, z) * rim + rough(x, 2, z, 0.35) * 0.08 * rim, g + 0.05 * rim) - (1 - rim) * 0.1; };
  k.surf([[200.5, 74.5], [237.5, 74.5], [237.5, 100.5], [200.5, 100.5]], Y, S.rock, { step: 0.25, foot: 0.12, cut: (x, z) => !on(x, z) || !free(x, z) || (x < 218 && z < 78.5) });
}

/** The wall along the road from the head of the circus to the tower, and the gate of bars at its foot. */
const LONG = [[296.8, 16.7], [291, 19.6], [285, 22.6], [275, 28.5], [265, 34], [258.2, 38]];
function along(k, ground) {
  const lane = (points) => { const l = new Line(points); return (s) => { const [x, z] = l.at(s); return ground.at(x, z) - 0.6; }; }, up = (f, d) => (s) => f(s) + d;
  const east = run([[0, 55.8], [2, 55.5], [6, 55.3], [12.4, 55.6], [13.2, 55.5]]), west = run([[0, 54.8], [1.4, 54.3], [18, 54.2], [18.6, 53.7], [21, 53.2], [31, 52.9]]);
  k.ruin(LONG.slice(0, 3), -1.2, east, lane(LONG.slice(0, 3)), S.mortar, { worn: 0.28, bumpy: 0.08, back: S.concrete2 }); k.courses(LONG.slice(0, 3), up(east, -0.02), lane(LONG.slice(0, 3)), 0.31, 61, 0.9);
  k.ruin(LONG.slice(2), -1.2, west, lane(LONG.slice(2)), S.mortar, { worn: 0.2, bumpy: 0.08, back: S.concrete2 });
  // great blocks to the west, that give way to small stones towards the tower
  k.courses([LONG[2], new Line(LONG.slice(2)).at(6.5)], up(west, -0.02), lane(LONG.slice(2)), 0.33, 62, 0.85); k.courses([new Line(LONG.slice(2)).at(6.5), ...LONG.slice(3)], (s) => west(s + 6.5) - 0.02, (s) => lane(LONG.slice(2))(s + 6.5), 0.52, 63, 0.28);
  k.ruin([[252.3, 45.4], [248.8, 47.4]], -1.3, 51.5, 47.6, S.podium, { worn: 0.35, size: 1.4 });
  const g = k.front([253.8, 40.2], [258.3, 38]), y = 49.15, L = g.len;
  g.box(0, L, y, y + 1.2, -0.03, 0.03, S.steel); for (const x of [0, L / 2 - 0.05, L]) g.box(x - 0.05, x + 0.05, y - 0.3, y + 2.75, -0.05, 0.05, S.steel); g.box(0, L, y + 2.68, y + 2.75, -0.03, 0.03, S.steel);
  if (k.fine) { for (let x = 0.12; x < L; x += 0.12) g.box(x - 0.008, x + 0.008, y + 1.2, y + 2.7, -0.01, 0.01, S.steel); for (let h = 1.35; h < 2.7; h += 0.15) g.box(0, L, y + h - 0.008, y + h + 0.008, -0.012, 0.012, S.steel); }
}
function vaults(k) {
  // the yard as the laser saw it: the way of the visitors, the earth beside it, and what is left of the vaults
  const F = fields.yard, ring = [[250.9, 39.4], [253.5, 39.9], [258.2, 37.2], [265, 33.1], [275, 27.6], [285, 21.7], [291, 18.7], [296.3, 16.1], [284.4, 7.2], [280.6, 4.6], [278.3, 6.6], [274.3, 11.6], [269.8, 17.6], [267.2, 18.6], [262.6, 12.9], [256.4, 17.6], [249, 23.7], [241.9, 29.6], [247.8, 34.9]];
  const way = [[252, 38.4], [258, 34.9], [264, 31.3], [270, 28], [276.6, 24], [281, 20.6], [283.4, 17.6], [284.6, 16]], ruinOf = (x, z) => x > 270.4 && along_(way, x, z) > 1.05;
  const base = (x, z) => { let y = Math.min(F.at(x, z), 56.6); if (x < 252) y = Math.min(y, 51.4); const top = z - 16.7 + (x - 296) * 0.56; if (top > -2.2 && x > 270) y = Math.min(y, 55.2); return y; }, before = (x, z) => MOUTHS.find(([a, b, , x0, x1]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l, o = ((x - a[0]) * -(b[1] - a[1]) + (z - a[1]) * (b[0] - a[0])) / l; return u > x0 - 0.1 && u < x1 + 0.1 && o > 0 && o < 1.7; }), behind = (x, z) => MOUTHS.find(([a, b, , , , , , deep]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l, o = ((x - a[0]) * -(b[1] - a[1]) + (z - a[1]) * (b[0] - a[0])) / l; return u > -0.1 && u < l + 0.1 && o <= 0 && o > -deep - 0.3; }), Y = (x, z) => { let y = base(x, z); const gate = before(x, z), crown = behind(x, z); if (crown) y = Math.max(y, crown[2] - 0.25); if (gate) y = Math.min(y, gate[5] + 0.02 + rough(x, 1, z, 0.6) * 0.1); return ruinOf(x, z) && !(y > 54.9 && z < 12.4) ? layered(y, x, z) : y + rough(x, 0, z, 1.2) * 0.05; };
  const MOUTHS = [[[281.5, 12.3], [283.5, 15.1], 55.35, 0.55, 2.95, 52.3, 54.95, 4.2], [[284.2, 16], [286.4, 20.1], 55.6, 0.35, 4.3, 50.9, 55.05, 8], [[273, 13.2], [275.4, 16.4], 52.6, 1.5, 2.8, 50.6, 51.95, 2.6]];
  k.surf(ring, Y, (x, z, y, u) => (along_(way, x, z) < 0.98 ? S.earth : ruinOf(x, z) ? (y > 54.9 && z < 12.4 && u > 0.93 ? S.deck : S.concrete2) : x > 262 && z < 22 ? S.earth : S.sand), { step: 0.32, cut: (x, z) => MOUTHS.some(([a, b]) => along_([a, b], x, z) < 0.32) });
  k.strew([[270.6, 24], [270.6, 17.6], [274.6, 11.8], [280.4, 5], [296, 16], [285, 21.4], [276, 25.6]], Y, 1100, 0.15, 81); k.strew([[256, 34], [270, 26], [269, 18.6], [262, 13.5], [250, 23.8]], Y, 120, 0.1, 82);
  // the mouths of the vaults: broken stone round a barrel that goes on into the dark
  for (const [a, b, top, x0, x1, h0, h1, deep] of MOUTHS) {
    const f = k.front(a, b), l = f.len, hole = { x0, x1, h0, h1, head: 'round' }, line = opening(hole, k.fine ? 16 : 6), c = (x0 + x1) / 2, r = (x1 - x0) / 2, spring = h1 - Math.min(r, (h1 - h0) * 0.8);
    const crown = Array.from({ length: k.fine ? 15 : 4 }, (_, i) => [l - l * i / (k.fine ? 14 : 3), top + (k.fine ? rough(i * 0.7, a[0], 0, 0.9) * 0.4 : 0)]);
    f.plate([[0, h0 - 1.2], [l, h0 - 1.2], ...crown], 0.02, S.concrete2, 0, [line]); for (let i = 0; i + 1 < crown.length; i++) f.quad([...crown[i], 0.02], [...crown[i + 1], 0.02], [...crown[i + 1], -0.8], [...crown[i], -0.8], S.concrete2, [0, 1, 0]);
    for (const [x, w] of [[0, -1], [l, 1]]) f.quad([x, h0 - 1.2, 0.02], [x, h0 - 1.2, -0.8], [x, top, -0.8], [x, top, 0.02], S.concrete2, [w, 0, 0]);
    line.slice(0, -1).forEach((p, j) => { const q = line[j + 1]; for (let d = 0; d < 4; d++) f.quad([...p, -deep * d / 4], [...q, -deep * d / 4], [...q, -deep * (d + 1) / 4], [...p, -deep * (d + 1) / 4], shade(S.small, [0.7, 0.4, 0.2, 0.1][d]), [c - (p[0] + q[0]) / 2, (h0 + h1) / 2 - (p[1] + q[1]) / 2, 0]); });
    for (let d = 0; d < 4; d++) f.quad([x0, h0 + 0.01, -deep * d / 4], [x1, h0 + 0.01, -deep * d / 4], [x1, h0 + 0.01, -deep * (d + 1) / 4], [x0, h0 + 0.01, -deep * (d + 1) / 4], shade(S.pale, [0.7, 0.45, 0.25, 0.12][d]), [0, 1, 0]); f.plate(line, -deep, S.dark);
    // a ring of flat stones set on edge, hanging unevenly
    if (k.fine) { const n = Math.round(Math.PI * r / 0.13); for (let i = 0; i < n; i++) { const t0 = Math.PI * i / n, t1 = Math.PI * (i + 0.84) / n, e = 0.32 + hash(i, a[0]) * 0.26, o = 0.05 + hash(i, a[1]) * 0.12, P = (q, t, z) => [c + Math.cos(t) * (r + q), spring + Math.sin(t) * (h1 - spring) * (r + q) / r, z], s = shade(STONES[Math.floor(hash(i, 4) * STONES.length)], 0.85 + hash(i, 5) * 0.2), u = -0.05 - hash(i, 6) * 0.06; f.quad(P(u, t0, o), P(e, t0, o), P(e, t1, o), P(u, t1, o), s, [0, 0, 1]); f.quad(P(u, t0, o), P(u, t1, o), P(u, t1, -0.4), P(u, t0, -0.4), s, [-Math.cos(t0), -Math.sin(t0), 0]); f.quad(P(u, t0, o), P(e, t0, o), P(e, t0, 0), P(u, t0, 0), s, [Math.sin(t0), -Math.cos(t0), 0]); f.quad(P(u, t1, o), P(e, t1, o), P(e, t1, 0), P(u, t1, 0), s, [-Math.sin(t1), Math.cos(t1), 0]); } }
  }
  k.courses([[247.4, 35.4], [250.4, 39.6]], 49.6, 48.6, 0.3, 83, 0.6);
}

// ---------------------------------------------------------------- the head of the circus
const FRONT = [[206.8, 45.6], [214, 43.3], [221, 41.2], [225.5, 38], [230.5, 34], [235.2, 29.2], [237, 27.4]], BACK = [[210.2, 50.6], [213, 49.2], [222, 45.2], [229, 40.2], [236, 33.6], [240.2, 30.2]], HIGH = [[210, 55.4], [218.3, 52.8], [226, 49.3], [234.6, 43.8], [241.7, 38], [246.6, 34.8]];
const PIERS = [[209.8, 54.9], [205.3, 63.2]], END = [[240, 30.2], [247.3, 35.2], [250.3, 39.9]];
const EDGE = [[250, 40], [246, 43], [240, 46.6], [232.2, 52.4], [228, 59.6], [222.4, 68.4], [219.3, 72.6]];
const STREET = [[184.4, 55.2], [187, 51.4], [189.2, 48], [194.6, 38.9], [198.1, 33.9], [201.8, 28.4], [210.4, 23.7], [215.7, 20.9], [225.4, 15.3], [234.4, 10.1]];
function cavea(k, ground) {
  const F = new Line(FRONT), M = new Line(BACK), T = new Line(HIGH), at = (l, t) => l.at(l.len * t);
  // the seats as the laser saw them: rows of worn concrete, the stone long gone; below them what is left of the first bank and the ribs between the vaults that fell in
  const L_ = fields.cavea, wallLine = BACK.slice(0, 5), upper = [...BACK, ...[...HIGH].reverse()], lower = [...FRONT, ...[...BACK].reverse()], rib = [[8.1, 8.85], [10.8, 11.9], [13.9, 14.7]];
  const above = (x, z) => layered(Math.min(TERRACE + 0.12, Math.max(51.7, L_.at(x, z) - 0.38)), x, z, 0.35), below = (x, z) => layered(Math.max(SAND - 0.1, Math.min(50.4, L_.at(x, z) - 0.1)), x, z, 0.4);
  k.surf(upper, above, (x, z, y, u) => (u < 0.7 ? shade(S.concrete2, 0.92) : S.concrete2), { step: 0.24, foot: 0.7 }); k.strew(upper, above, 600, 0.12, 91);
  k.surf(lower, below, (x, z, y, u) => (y < SAND + 0.35 && u > 0.8 ? S.sand : S.concrete2), { step: 0.24, foot: 2, cut: (x, z) => along_(wallLine, x, z) < 0.2 }); k.strew(lower, below, 450, 0.13, 92);
  k.sized(2, () => { const n = k.fine ? 12 : 3; for (let i = 0; i < n; i++) { const a = F.at(0.2 + 6 * i / n), b = F.at(0.2 + 6 * (i + 1) / n), g = k.front(b, a), h = 48.35 + (hash(i, 5) - 0.5) * 0.35; g.box(0.01, g.len - 0.01, SAND - 0.2, h, -0.7, 0.06 + hash(i, 6) * 0.1, S.podium); } });
  for (const [s0, s1] of rib) { const a = F.at((s0 + s1) / 2), g = k.front(a, at(M, (s0 + s1) / 2 / F.len)), w = (s1 - s0) / 2, h = 48.35 + hash(s0, 2) * 0.3; g.box(-0.1, 0.62, 46.7, h, -w, w, S.quoin); g.quad([-0.1, 46.7, -w], [0.62, 46.7, -w], [0.62, h, -w], [-0.1, h, -w], S.quoin, [0, 0, -1]); }
  // the wall between them, bulging and broken; the mouths of the vaults are closed with dull panels, each in a hole of its own shape
  const holes = [[2.1, 4, 49.1, 51.5, 0.3], [5.9, 8.8, 48.05, 51.6, 0.5], [10.8, 13.7, 47.9, 51.1, 0.2], [17, 18.2, 49.6, 51.35, 0.6], [21.6, 22.9, 49.3, 51.2, 0.6], [26, 28.4, 49.5, 51.4, 0.3], [30.7, 32.2, 49.5, 51.7, 0.7]];
  const mouth = (s, h) => { let best = -9; for (const [a, b, h0, h1] of holes) { const u = (s - (a + b) / 2) / ((b - a) / 2), v = (h - (h0 + h1) / 2) / ((h1 - h0) / 2), t = Math.atan2(v, u), r = Math.pow(Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), v < 0 ? 5 : 2.2), 1 / 2.6), edge = 1 + rough(t * 1.7 + a, a, 0, 1) * 0.42 + rough(t * 6, b, 0, 1) * 0.14; best = Math.max(best, (edge - r) * (b - a) / 2); } return best; };
  for (let i = 0; i + 1 < BACK.length; i++) {
    const g = k.front(BACK[i + 1], BACK[i]), s0 = M.s[i], len = g.len, s = (x) => s0 + len - x;
    const off = (x, h) => { const m = mouth(s(x), h), e = Math.min(1, Math.max(0, m / 0.1 + 0.5)), bulge = rough(s(x), h, 1, 1.4) * 0.3 + rough(s(x), h, 2, 0.35) * 0.12 + (h > 51.2 ? (h - 51.2) * -0.18 : 0); return (0.16 + bulge - (m > -0.45 && m < 0 ? (0.45 + m) * 0.35 : 0)) * (1 - e) - 0.28 * e; };
    k.worn(g, 0, len, 46.6, 52.05, off, (x, h) => (mouth(s(x), h) > 0.03 ? S.panel : S.concrete2), 0.2);
  }
  const box = k.front(M.at(2), M.at(0.1)); box.box(0, 1.9, 50, 50.08, 0, 1, S.steel); box.box(-0.1, 2, 51.6, 51.68, 0, 1.15, S.steel); for (const x of [0, 1.35, 1.9]) box.box(x - 0.03, x + 0.03, 50, 51.6, 0.92, 0.98, S.steel); box.clear([0, 50.08, 0.95], [1.9, 50.08, 0.95], [1.9, 51.6, 0.95], [0, 51.6, 0.95]); box.quad([0.1, 50.05, 0.3], [1.8, 50.05, 0.3], [1.8, 51.6, 0.3], [0.1, 51.6, 0.3], S.dark, [0, 0, 1]);
  // terrace above the vaults: poured floor, its hole over the stairs, and what rises round it
  const hole = [[215.9, 56.8], [212, 63.6], [215.8, 65.8], [220, 59]];
  k.flat([...HIGH, END[1], END[2], ...EDGE.slice(1), [205.3, 63.2]], TERRACE, S.deck, [hole]);
  hole.forEach((p, i) => { const q = hole[(i + 1) % 4], m = [215.9, 61.3]; k.f.quad([p[0], TERRACE, p[1]], [q[0], TERRACE, q[1]], [q[0], 50, q[1]], [p[0], 50, p[1]], S.small, [m[0] - p[0], 0, m[1] - p[1]]); }); k.flat(hole, 50, S.gravel); k.rail([...hole, hole[0]].map(([x, z]) => [x, TERRACE, z]), { wires: 2, gap: 1.8, s: S.iron });
  // outer face towards the walls: dressed blocks below, rubble above
  for (let i = 0; i + 1 < EDGE.length; i++) { const g = k.front(EDGE[i + 1], EDGE[i]); k.sized(1.6, () => face(g, 0, g.len, 46, 53, S.podium)); face(g, 0, g.len, 53, TERRACE + 0.02, S.core); bosses(g, 0, g.len, 50.6, 53, 0.55, 40 + i); }
  k.ruin(EDGE.slice(0, 4), -0.9, run([[0, 55], [7, 54.9], [12, 54.6], [22, 54.4]]), 52.4, S.core, { worn: 0.4 });
  const guard = [[212.6, 55.4], [219, 53.4], [226.4, 50], [235, 44.4], [241.2, 39.6], [244.4, 41.2], [236.4, 47], [231.4, 51.6], [227.2, 58.8], [221.6, 67.6], [218.6, 71.8]];
  k.rail(guard.map(([x, z]) => [x, TERRACE, z]), { s: S.iron, wires: 2, high: 1, gap: 2.2, post: 0.022, top: 0.02 });
  // the west side, cut through where the stands went on
  const w = k.front(PIERS[0], PIERS[1]); k.sized(1.2, () => face(w, 0, w.len, 46, 51.2, S.small, [{ x0: 6.1, x1: 6.7, h0: 47.6, h1: 48.3 }, { x0: 2.5, x1: 3.3, h0: 47.5, h1: 49.6, head: 'round', deep: 0.2, back: S.core }])); face(w, 0, w.len, 51.2, TERRACE + 0.02, S.core, [{ x0: 3.8, x1: 4.9, h0: 51.25, h1: 52.3, head: 'segment', deep: 0.35, back: S.pale }]);
  const u = k.front(PIERS[0], BACK[0]), v = k.front(HIGH[0], [HIGH[0][0] - 0.01, HIGH[0][1] + 0.6]); k.f.quad([PIERS[0][0], 46, PIERS[0][1]], [BACK[0][0], 46, BACK[0][1]], [BACK[0][0], 52, BACK[0][1]], [PIERS[0][0], TERRACE, PIERS[0][1]], S.core, [-1, 0, 0]);
  if (k.fine) for (const [x, h] of [[8.9, 51.8], [5.5, 51.8], [1.8, 51.8]]) for (const [a, b] of [[0.3, 0.05], [0.05, 0.3]]) w.box(x - a, x + a, h - b, h + b, 0, 0.08, S.iron);
  // the cut end to the east with the great vault that runs under the seats
  const e = k.front(END[1], END[0]), g = k.front(END[2], END[1]), A = { x0: 1.0, x1: 4.9, h0: 49.55, h1: 53.7, head: 'round', deep: 0 };
  face(e, 0, e.len, 46, 52.1, S.brick, [{ x0: 2.7, x1: 3.1, h0: 51.4, h1: 51.8 }]); k.sized(1.5, () => face(e, 0, e.len, 52.1, 53.8, S.podium)); face(e, 0, e.len, 53.8, TERRACE, S.core);
  const line = opening(A, k.fine ? 16 : 6), D = -13; g.plate([[0, 46], [g.len, 46], [g.len, TERRACE], [0, TERRACE]], 0, S.core, 0, [line]);
  line.slice(0, -1).forEach((p, j) => { const q = line[j + 1]; for (let d = 0; d < 4; d++) g.quad([...p, D * d / 4], [...q, D * d / 4], [...q, D * (d + 1) / 4], [...p, D * (d + 1) / 4], shade(S.small, [0.62, 0.32, 0.16, 0.08][d]), [2.95 - (p[0] + q[0]) / 2, 51 - (p[1] + q[1]) / 2, 0]); });
  for (let d = 0; d < 4; d++) g.quad([1, 49.56, D * d / 4], [4.9, 49.56, D * d / 4], [4.9, 49.56, D * (d + 1) / 4], [1, 49.56, D * (d + 1) / 4], shade(S.gravel, [0.7, 0.4, 0.2, 0.1][d]), [0, 1, 0]); g.plate(line, D, S.dark);
  if (k.fine) for (let i = 0; i < 22; i++) { const t0 = Math.PI * i / 22, t1 = Math.PI * (i + 0.86) / 22, P = (r, t) => [2.95 + Math.cos(t) * r, 51.75 + Math.sin(t) * r, 0.06 + hash(i, 6) * 0.06]; const r = 2.5 + hash(i, 5) * 0.25; g.quad(P(1.97, t0), P(r, t0), P(r, t1), P(1.97, t1), shade(S.quoin, 0.8 + hash(i, 7) * 0.2), [0, 0, 1]); }
}

const BANK = [[215.7, 20.9], [221, 20.7], [226, 20.5], [231, 22.7], [236, 25], [240.5, 30], [237.6, 30.6], [233.4, 30], [230.5, 27.7], [226.8, 24.5], [221, 23.4]], bankAt = (x, z) => Math.max(SAND - 0.05, fields.cavea.at(x, z) - 0.05);
function pit(k, ground) {
  const sand = [[194.6, 38.7], [198.1, 33.8], [201.8, 28.3], [210.4, 23.7], [215.7, 20.9], [221, 23.3], [226.8, 24.4], [230.5, 27.6], [236, 27.4], [237.6, 29], [231, 35], [225.8, 39.2], [221.2, 42.4], [207, 46.6], [202.5, 44.2], [199.6, 41.4]];
  k.flat(sand, SAND, S.sand); k.flat([[184, 54.6], [189.2, 47.6], [194.6, 38.7], [208, 43], [236, 28], [240.5, 29.6], [247.6, 35], [250.4, 39.4], [253, 40.4], [252.2, 45.4], [240.6, 52.4], [235.9, 55.4], [226.3, 72.3], [219.8, 77.6], [217.4, 77.8], [197.5, 64.4]], PIT, S.gravel);
  // ivy on the bank under the painted house
  k.surf(BANK, (x, z) => bankAt(x, z) + rough(x, 0, z, 0.9) * 0.12, S.ivy, { step: 0.5, foot: 0.4 });
  // the street and its wall of poured concrete, lamps set in it
  const line = new Line(STREET.slice(0, 8)), road = (x, z) => ground.at(x, z);
  for (let i = 0; i < 7; i++) { const a = STREET[i], b = STREET[i + 1], g = k.front(a, b), N = Math.max(1, Math.ceil(g.len / 2)); for (let j = 0; j < N; j++) { const u = g.len * j / N, v = g.len * (j + 1) / N, h = [u, v].map((q) => { const [x, , z] = g.world(q, 0, 0); return road(x, z) + 0.12; }); g.quad([u, 45.5, 0], [v, 45.5, 0], [v, h[1], 0], [u, h[0], 0], S.concrete, [0, 0, 1]); g.quad([u, h[0], 0], [v, h[1], 0], [v, h[1], -0.45], [u, h[0], -0.45], S.travertine, [0, 1, 0]); g.quad([u, h[0], -0.45], [v, h[1], -0.45], [v, h[1] - 0.8, -0.45], [u, h[0] - 0.8, -0.45], S.travertine, [0, 0, -1]); } if (k.fine && i > 2) for (let x = 2; x < g.len; x += 4.4) g.box(x, x + 0.34, 48.25, 48.5, 0, 0.012, S.dark); }
  k.rail(STREET.map(([x, z]) => [x, road(x, z) + 0.1, z]), { wires: 3, gap: 2.2, post: 0.045, top: 0.035 });
  // low walls of the houses that stood in the arena
  const low = { worn: 0.16, bumpy: 0.07, step: 0.45, tall: 0.5, crown: S.core };
  k.ruin([[211.9, 23.1], [225.2, 30.4], [218, 35.8], [208.3, 39.2], [198.4, 33.7]], 0.62, 47.65, SAND - 0.3, S.field, low);
  for (const p of [[[213, 25], [212.2, 26.1], [213.3, 27.4]], [[220.6, 32.8], [219.3, 31.4], [220.4, 30.5]], [[227.6, 29.4], [225.5, 27.5], [227.2, 25.4], [229.4, 27.6]]]) k.ruin(p, 0.4, 47.3, SAND - 0.3, S.field, low);
  k.mound([[204.3, 27.8], [206.6, 26.4], [208.4, 28], [205.8, 30]], (x, z) => SAND + 0.32 + rough(x, 0, z, 0.7) * 0.25, SAND - 0.1, S.core, 0.35, 0.3);
  for (const [x, z, r] of [[206, 41.6, 0.55], [208.6, 41.6, 0.5], [205.3, 39.9, 0.5], [207.4, 42, 0.35], [209.2, 41.2, 0.4], [216.6, 34.4, 0.35]]) k.mound(Array.from({ length: 7 }, (_, i) => [x + Math.cos(i * 0.9) * r, z + Math.sin(i * 0.9) * r]), (p, q) => SAND + 0.36 + rough(p * 3, 1, q * 3) * 0.3, SAND - 0.05, S.rock, 0.2, 0.2);
  // side walls of the vaults that carried the south stands, and the two vaults that still stand by the street
  for (const [a, b, t] of [[[197.2, 44.8], [192.1, 53], 47.6], [[199, 46], [192.8, 55.6], 47.9], [[202.6, 47.8], [197, 56.4], 48.1], [[206, 50.2], [201.2, 58.4], 47.7], [[209.4, 53.4], [205, 60.6], 47.2]]) k.ruin([a, b], 0.62, run([[0, t + 0.7], [3, t], [9, t - 0.4]]), PIT - 0.2, S.small, { worn: 0.2, bumpy: 0.03, tall: 0.6 });
  k.ruin([[188.4, 54.2], [201.6, 62.4]], 0.9, run([[0, 48.2], [7, 48.6], [11, 49.4], [15.5, 50.4]]), PIT - 0.4, S.podium, { worn: 0.35, size: 1.4 }); k.ruin([[186.4, 56.2], [197.8, 64]], -0.7, run([[0, 47.5], [9, 47.6], [13.6, 48.2]]), 45, S.field, { worn: 0.15 });
  const ledge = k.front([190.4, 53.6], [203, 61]); ledge.box(0, ledge.len, 46.75, 46.9, -1.4, 0, S.corten, 'k'); const way = k.front([200.8, 42.6], [194.6, 53]); way.box(0, way.len, 46.8, 46.92, 0, 1.5, S.corten);
  const vault = (from, to, half, spring, top, deep, seed) => {   // a barrel: from the arena outwards, its crown worn to a hump
    const g = k.front(from, to), N = k.fine ? 14 : 6, D = k.fine ? 8 : 2, L = Math.min(deep, g.len), rise = top - 0.75 - spring, I = (j, d) => { const a = Math.PI * j / N; return [L * d / D, spring + Math.sin(a) * rise, Math.cos(a) * half]; }, O = (j, d) => { const a = Math.PI * j / N, r = k.fine ? rough(j * 0.8, d * 0.8, seed, 0.9) * 0.45 : 0; return [L * d / D + (d % D ? 0 : r * 0.5), Math.max(PIT, spring + Math.pow(Math.sin(a), 0.7) * (top - spring) + r * Math.sin(a)), Math.cos(a) * (half + 0.75) + r * 0.3]; };
    for (let d = 0; d < D; d++) for (let j = 0; j < N; j++) { g.quad(I(j, d), I(j + 1, d), I(j + 1, d + 1), I(j, d + 1), shade(S.small, 0.8), [0, -Math.sin(Math.PI * (j + 0.5) / N), -Math.cos(Math.PI * (j + 0.5) / N)]); g.quad(O(j, d), O(j + 1, d), O(j + 1, d + 1), O(j, d + 1), S.core, [0, Math.sin(Math.PI * (j + 0.5) / N) + 0.1, Math.cos(Math.PI * (j + 0.5) / N)]); }
    for (const [d, w] of [[0, -1], [D, 1]]) for (let j = 0; j < N; j++) g.quad(I(j, d), I(j + 1, d), O(j + 1, d), O(j, d), S.core, [w, 0, 0]);
    for (const s of [1, -1]) { const q = [[half, -1], [half + 0.75, 1]]; for (const [o, m] of q) g.quad([0, PIT - 0.2, o * s], [L, PIT - 0.2, o * s], [L, spring + 0.05, o * s], [0, spring + 0.05, o * s], S.small, [0, 0, s * m]); for (const [x, m] of [[0, -1], [L, 1]]) g.quad([x, PIT - 0.2, half * s], [x, PIT - 0.2, (half + 0.75) * s], [x, spring + 0.05, (half + 0.75) * s], [x, spring + 0.05, half * s], S.quoin, [m, 0, 0]); }
  };
  vault([204.9, 44.8], [199.6, 53.3], 1.75, 47.9, 50.1, 4.6, 1); vault([209.3, 46.4], [205, 53.6], 1.4, 48, 50.2, 4.4, 2); vault([197.4, 40.6], [192.2, 48.9], 1.7, 47.8, 49.9, 5, 3);
  // glass over the southern gallery
  const f = k.front([200.6, 65.9], [218.4, 77.2]), y0 = 55.25, y1 = 55.0, W = -4.9;
  f.quad([0, y0, -1.1], [f.len, y0, -1.1], [f.len, y1, W], [0, y1, W], S.glazing, [0, 1, 0]); f.quad([0, y0 - 0.02, -1.1], [f.len, y0 - 0.02, -1.1], [f.len, y1 - 0.02, W], [0, y1 - 0.02, W], S.panel, [0, -1, 0]);
  if (k.fine) for (let x = 0; x <= f.len; x += f.len / 11) k.bar(f.world(x, y0 + 0.03, -1.1), f.world(x, y1 + 0.03, W), 0.035, S.steel, 4); f.box(0, f.len, y1 - 0.12, y1 + 0.06, W - 0.06, W + 0.06, S.steel);
  k.flat([[205.3, 63.2], [219.3, 72.6], [218.4, 74], [204, 64.6]], PIT + 0.02, S.gravel); const g = k.front([205.3, 63.2], [219.3, 72.6]); face(g, 0, g.len, 46, TERRACE, S.small);
  // iron stairs to the door of the tower
  const s = k.front([220.4, 70.6], [221.6, 75.6]), N = 11; for (let i = 0; i < N; i++) s.box(s.len * i / N, s.len * i / N + 0.32, TERRACE + 1.55 * (i + 1) / N - 0.05, TERRACE + 1.55 * (i + 1) / N, -0.55, 0.55, S.steel); for (const o of [-0.58, 0.58]) { k.rail([s.world(0, TERRACE, o), s.world(s.len, TERRACE + 1.55, o)], { s: S.steel, wires: 1, gap: 1.3 }); k.bar(s.world(0, TERRACE - 0.05, o), s.world(s.len, TERRACE + 1.45, o), 0.06, S.steel, 4); }
}

/** Cones of ribbed stone that keep the cars out, and the cubes of the square of the king. */
function posts(k, ground, square) {
  const cone = (x, z) => { const y = ground.top(x, z), n = k.fine ? 14 : 6, line = [[0.36, 0], [0.37, 0.08], [0.31, 0.42], [0.2, 0.72], [0.085, 0.86], [0.08, 0.95], [0, 0.97]], P = ([r, h], i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + h - 0.03, z + Math.sin(i / n * 2 * Math.PI) * r]; for (let j = 0; j + 1 < line.length; j++) for (let i = 0; i < n; i++) k.f.quad(P(line[j], i), P(line[j], i + 1), P(line[j + 1], i + 1), P(line[j + 1], i), S.granite, [Math.cos((i + 0.5) / n * 2 * Math.PI), 0.3, Math.sin((i + 0.5) / n * 2 * Math.PI)]); };
  for (const [x, z] of CONES) if ((x > 270) === !!square) cone(x, z);
  if (!square) return;
  // pale travertine about the tower, darker slabs beyond the cubes
  over(k, ground, [[309, -22.4], [306.3, -21.6], [305.6, -24.2], [308.4, -28.3], [314.2, -36.2], [322.8, -31.6], [319.3, -26.7], [314.9, -17.3]], 0.015, S.travertine);
  // the square of the king: cubes and a bench of granite, the sign of the museum, a stand with posters
  const block = (a, b, w, h) => { const g = k.front(a, b), y = ground.top(...a); g.box(0, g.len, y - 0.1, y + h, -w, 0, S.granite); g.quad([0, y - 0.1, -w], [g.len, y - 0.1, -w], [g.len, y + h, -w], [0, y + h, -w], S.granite, [0, 0, -1]); return [g, y]; };
  for (const [x, z] of CUBES) block([x - 0.4, z + 0.04], [x + 0.03, z - 0.2], 0.5, 0.45);
  block([316.2, -33.75], [318, -32.75], 0.5, 0.45);
  const t = k.front([322.05, -31.45], [321.5, -31]), y = ground.top(321.7, -31.2);
  t.box(0, 0.68, y - 0.1, y + 0.55, -0.13, 0.13, S.pale); t.box(0, 0.68, y + 0.55, y + 3.3, -0.13, 0.13, S.bronze); for (const [a, b] of [[-0.13, -1]]) t.quad([0, y - 0.1, a], [0.68, y - 0.1, a], [0.68, y + 3.3, a], [0, y + 3.3, a], S.bronze, [0, 0, b]);
  t.text('Pretori', 0.08, 0.6, y + 2.2, y + 2.42, 0.135, [206, 200, 190]); t.text('Fòrum Provincial', 0.08, 0.6, y + 2.05, y + 2.17, 0.135, [206, 200, 190]); t.text('IVIH', 0.08, 0.6, y + 0.62, y + 0.95, 0.135, [206, 200, 190]);
  const p = [[321.2, -30.3], [320.2, -30.95], [320.15, -29.75]], h = ground.top(320.6, -30.4);
  p.forEach((a, i) => { const f = k.front(a, p[(i + 1) % 3]), L = f.len; f.box(0, L, h + 0.2, h + 2.2, -0.03, 0.02, shade(S.travertine, 1.05)); f.box(0.05, L - 0.05, h + 1.35, h + 1.95, 0.02, 0.025, S.bronze); f.box(0.12, L - 0.12, h + 1.42, h + 1.72, 0.025, 0.03, S.rust); for (const x of [0, L]) f.box(x - 0.03, x + 0.03, h - 0.05, h + 2.3, -0.03, 0.03, S.steel); f.text('CONCERT', 0.08, L - 0.08, h + 1.96, h + 2.16, 0.03, [120, 42, 34], 'serif'); f.text('Santíssima Trinitat', 0.12, L - 0.12, h + 1.05, h + 1.2, 0.03, [70, 60, 54], 'serif'); f.text('Plaça del Rei', 0.12, L - 0.12, h + 0.8, h + 0.92, 0.03, [70, 60, 54], 'serif'); });
}
const CONES = [[287.8, -10], [287.5, -8.2], [287.1, -6.3], [285.7, -4], [284.5, -2.2], [282.6, -0.6], [281, 0.7], [279.4, 2.8], [203.9, 24.8], [205.6, 22.9], [207.1, 21], [209, 19.8], [210.9, 18.8]], CUBES = [[308.9, -26.5], [309.9, -28], [311.1, -29.8], [312.3, -31.4], [313.5, -33], [319.2, -32.4]];

/**
 * The pavement between the fence and the corner of c3733701CF5533D. Its 4 m node (278, 6) also carries the edge of the excavation and stays low, so this
 * piece has heights of its own: the same triangles with that node at 57.05, which fits the 74 points of the laser there (0.10 m on average).
 */
const SHELF = [[278, 2], [282, 2], [282, 5.411], [280.6, 4.4], [278.3, 6.6], [276.15, 6], [276, 4]], SHELF_NODE = [278, 6, 57.05];
let shelfAt = null, underShelf = null;
function raiseShelf(ground) {
  const at = underShelf = ground.at.bind(ground), [x0, z0, y] = SHELF_NODE, rise = y - at(x0, z0);
  shelfAt = (x, z) => { const u = (x - x0) / ground.step, v = (z - z0) / ground.step; return at(x, z) + rise * Math.max(0, 1 - Math.max(Math.abs(u), Math.abs(v), Math.abs(u + v))); };
  ground.at = (x, z) => (!ground.plain && x > 276 && x < 282 && z > 2 && z < 6.6 && inside(SHELF, x, z) ? shelfAt(x, z) : at(x, z));
}
/** Its floor beyond the square, the face of its edge over the ruins (guessed: rubble), the slabs along the house and the concrete slope up to the garage. */
function shelf(k, ground) {
  over(k, { at: shelfAt }, [[278.4, 3.5], [282, 4.32], [282, 5.411], [280.6, 4.4], [278.3, 6.6], [276.15, 6], [277.85, 4.17]], 0.025, S.oak);
  over(k, ground, [[269.8, -3], [278.4, 3.5], [277.85, 4.17], [269.31, -2.36]], 0.025, S.oak);
  const rim = SHELF.slice(2, 6);
  for (let i = 0; i + 1 < rim.length; i++) {
    const [a, b] = [rim[i], rim[i + 1]], P = (p, y) => [p[0], y, p[1]], top = (p) => shelfAt(...p) + 0.025, foot = (p) => Math.min(underShelf(...p), 56) - 0.3;
    k.f.quad(P(a, foot(a)), P(b, foot(b)), P(b, top(b)), P(a, top(a)), S.field, [b[1] - a[1], 0, a[0] - b[0]]);
  }
  // The described foot of the garage (h 1.32) lies at 56.96, some 7 to 16 cm over the pavement. In the photographs the slope lies inside the reveal; here it lies before the wall.
  const g = k.front([277.88, 4.13], [267.8, -3.58]), SILL = 56.96, OUT = 0.35, n = 4, low = (x) => { const [a, , b] = g.world(x, 0, OUT); return ground.at(a, b) + 0.027; };
  for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((j) => 1.67 + 2.23 * j / n); g.quad([a, low(a), OUT], [b, low(b), OUT], [b, SILL, 0], [a, SILL, 0], S.pale, [0, 1, 0.3]); }
  for (const [x, w] of [[1.67, -1], [3.9, 1]]) g.tri([x, low(x) - 0.3, 0], [x, low(x), OUT], [x, SILL, 0], S.pale, [w, 0, 0]);
}

/** Where Carrer de la Nau and Carrer de l'Enrajolat meet: floors of slate and travertine, the bed with an edge of rusty steel [x, z, top], its palms, steps beside it. */
const BED = [[279.2, -13.8, 58.5], [282, -10.7, 58.15], [278.3, -7.3, 57.5], [275.8, -8.7, 57.55]];
const DWARFS = [[279.4, -10.8, 2.7, 1.5, 0.1, 0.1], [278.7, -10, 1.7, 1.15, -0.25, 0.3], [278.1, -10.8, 1.3, 1, -0.5, -0.1], [277.8, -11.2, 0.9, 0.85, -0.45, -0.4], [279.9, -10.3, 0.35, 0.8, 0.1, 0.1], [277.6, -9.6, 0.9, 0.95, -0.35, 0.3]];
const bedAt = (x, z) => { const [a, b, , d] = BED, e = [b[0] - a[0], b[1] - a[1]], f = [d[0] - a[0], d[1] - a[1]], D = e[0] * f[1] - e[1] * f[0], u = ((x - a[0]) * f[1] - (z - a[1]) * f[0]) / D, v = (e[0] * (z - a[1]) - e[1] * (x - a[0])) / D; return a[2] + (b[2] - a[2]) * u + (d[2] - a[2]) * v; };
function corner(k, ground) {
  over(k, ground, [[278.8, -9.8], [285.9, -14.6], [287.7, -11.7], [291.7, -11.7], [296, -8.6], [290.3, 0.6], [287.5, -1.2], [280, -5.8], [276, -8.2]], 0.03, S.slate);
  over(k, ground, [[280, -5.8], [287.5, -1.2], [290.1, 0.9], [286.3, 5.3], [278.4, 3.5], [269.8, -3], [274.9, -9.2], [276, -8.2]], 0.025, S.oak);
  const mid = [278.8, -10.2], lip = BED.map(([x, z, y]) => [x + (mid[0] - x) * 0.16, z + (mid[1] - z) * 0.16, y]);
  BED.forEach((p, i) => { const q = BED[(i + 1) % 4], a = lip[i], b = lip[(i + 1) % 4], out = [(p[0] + q[0]) / 2 - mid[0], 0, (p[1] + q[1]) / 2 - mid[1]], foot = (c) => ground.at(c[0], c[1]) - 0.3, P = ([x, z, y]) => [x, y, z], low = ([x, z, y]) => [x, y - 0.14, z];
    k.f.quad([p[0], foot(p), p[1]], [q[0], foot(q), q[1]], P(q), P(p), S.rust, out); k.f.quad(P(p), P(q), P(b), P(a), S.rust, [0, 1, 0]); k.f.quad(P(a), P(b), low(b), low(a), S.rust, out.map((v) => -v)); });
  const soil = (x, z) => bedAt(x, z) - 0.1 + rough(x, 3, z, 0.7) * 0.08; k.surf(lip.map(([x, z]) => [x, z]), soil, S.soil, { step: 0.3, foot: 0.3 }); k.strew(lip.map(([x, z]) => [x, z]), soil, 26, 0.1, 141, [S.rock]); k.strew([[279.2, -13.1], [280, -12.8], [279.7, -12.3], [278.9, -12.6]], soil, 12, 0.24, 142, [S.pale]);
  const s = k.front([275, -8.9], [278.5, -14.2]), n = 9; for (let i = 0; i < n; i++) { const x = s.len * i / n, [a, , b] = s.world(x + s.len / n, 0, 0); s.box(x, s.len, 56, ground.at(a, b) + 0.05, -0.7, 0.42, S.slate); }
}

// ---------------------------------------------------------------- how it joins the town
const HERE = [[184, 56], [189, 47], [194, 38], [201, 27.5], [215, 20], [236, 8.5], [249, 24], [262, 17], [275, 8], [288, -2], [303, -21], [309, -23], [324, -32], [332, -16], [326, 8], [309, 16], [297, 19], [258, 40], [250, 50], [237, 57], [229, 72], [227, 84], [217, 84], [198, 67]];
/** Takes the rough shapes of the old plan away and sets the ground right. Before anything is stood on it. */
export function clearCircus(city, ground, data, photos, things = []) {
  const mast = things.findIndex(([kind, x, z]) => kind === 'lamp' && Math.hypot(x - 235.45, z + 8.74) < 0.5); if (mast >= 0) things.splice(mast, 1);   // circus_stands.js has the true one
  for (const b of city.buildings) if (/^(87984419|106474110|87984427|106474236|106474238)(_|$)/.test(b.id)) b.gone = 1;
  city.walls = city.walls.filter((w) => !w.p.every(([x, z]) => inside(HERE, x, z)) && !(w.c && w.p.some(([x, z]) => x > 185 && x < 300 && z > 14 && z < 85)));
  city.trees = city.trees.filter(([x, z]) => !inside(HERE, x, z) || (x > 313 && z > -4));
  // The side of this house to the ruins has no windows: museum.js paints it, nothing read by rule may stand there.
  const k = city.buildings.findIndex((b) => b.id === '274772395');
  if (k >= 0) {
    const b = city.buildings[k], bare = [0, 5]; b.f[0] = [...b.f[0]].map((f, i) => (bare.includes(i) ? '0' : f)).join('');
    if (photos?.relief) photos.relief.walls = photos.relief.walls.filter(({ at }) => at[0] !== k || !bare.includes(at[2]));
    for (const e of bare) photos?.walls.delete(`${k},0,${e}`);
  }
  fields = Object.fromEntries(Object.entries(data.fields).map(([n, f]) => [n, new Field(f)]));
  city.trees = [...city.trees.filter(([x, z]) => !(x > 216 && x < 250 && z > -13 && z < 7)), ...standsTrees];
  // The streets get their true level; the houses stay where they were measured (see Ground.houses).
  ground.earlier ??= new Float32Array(ground.h.length);
  for (const [i, j, h] of data.nodes) { const k = j * ground.nx + i; ground.earlier[k] += ground.h[k] - h; ground.h[k] = h; }
  // The three low nodes under no. 11 belong to the excavation. Keep the
  // upper walk on its own grade, including the rounded paving margins.
  const walk = [[198,-55],[214,-55],[214,-40.85],[213.85,-40.85],
    [207.89,-45.21],[206.79,-43.68],[205.88,-44.14],[207.55,-46.51],[198,-53.05]];
  const at = ground.at.bind(ground);
  ground.at = (x, z) => {
    const y = at(x, z);
    if (ground.plain || x < 198 || x >= 214 || z < -55 || z > -40.85 || !inside(walk, x, z)) return y;
    const weight = (a,b) => Math.max(0, 1 - Math.max(Math.abs(x-a), Math.abs(z-b), Math.abs(x-a+z-b)) / 4);
    return y + weight(210,-42) * (57.24 - 51.22) + weight(206,-42) * (57.16 - 50.43)
      + weight(202,-46) * (56.98 - 51.95);
  };
}

/** Opens the terrain over the excavation. */
export function digCircus(terrain, ground, data) {
  const CELLS = 50, across = Math.ceil((ground.nx - 1) / CELLS), out = new Set(data.drop.map((d) => d.join())), touched = new Set(data.drop.map(([i, j]) => Math.floor(j / CELLS) * across + Math.floor(i / CELLS)));
  for (const c of touched) {
    const g = terrain.children[c].geometry, ci = c % across * CELLS, cj = Math.floor(c / across) * CELLS, w = Math.min(CELLS, ground.nx - 1 - ci), old = g.index.array, keep = [];
    for (let t = 0; t < old.length; t += 3) { const k = old[t + 2] - old[t] === 1 ? 0 : 1, q = old[t] - k, i = ci + q % (w + 1), j = cj + Math.floor(q / (w + 1)); if (!out.has(`${i},${j},${k}`)) keep.push(old[t], old[t + 1], old[t + 2]); }
    g.setIndex(keep);
  }
  const pos = [], nor = [];
  for (const ring of data.pieces) {
    const v = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) { const p = t.map((i) => ring[i]), turn = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); for (const [x, z] of turn < 0 ? p : p.reverse()) { pos.push(x, ground.at(x, z), z); const n = new THREE.Vector3(ground.at(x - 2, z) - ground.at(x + 2, z), 4, ground.at(x, z - 2) - ground.at(x, z + 2)).normalize(); nor.push(n.x, n.y, n.z); } }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, terrain.userData.material); m.receiveShadow = true; terrain.add(m);
  // The terrace over the stands of Trinquet Vell lies under the street beside it: wheels stand on it, not on the terrain.
  const at = ground.at.bind(ground);
  ground.at = (x, z) => (!ground.plain && x > 210 && x < 259 && z < -10 && z > -48 && inside(RAMP, x, z) ? RAMP_LEVEL : at(x, z));
  raiseShelf(ground);
}

/** [middle, how far from it the full version is shown, what is built]: apart, so that each is hidden when houses or walls cover it. */
const PARTS = [[[302, -3], 95, [pretori]], [[320, -8], 70, [court]], [[297, 9], 70, [ramp]], [[276, 26], 80, [along]], [[221, 80], 90, [monges]], [[222, 74], 85, [lawn]], [[228, 46], 80, [cavea]], [[208, 42], 80, [pit]], [[208, 22], 60, [(k, g) => posts(k, g, 0)]], [[312, -30], 75, [(k, g) => posts(k, g, 1)]], [[281, -7], 65, [corner, shelf]], [[346, -12], 110, [museum]], [[241, 16], 80, [mural]],
  [[230, -27], 75, [trinquet]], [[236, -28], 70, [terrace]], [[234, -4], 70, [trinquetGarden]], [[114, -107], 75, [sedassos]], [[84, -130], 70, [yards]]];
// Only pieces independent of the street height overrides can be built from the survey alone.
const detail = { cavea, vaults, pretori, ramp, monges, mural };
export function circusDetail(name, survey) {
  if (survey) fields = Object.fromEntries(Object.entries(survey).map(([key, f]) => [key, Object.assign(Object.create(Field.prototype), f)]));
  const k = new Site(true);
  detail[name](k);
  return k.yard.pack();
}

export function circusHead(ground, blocks, materials, startWorker) {
  const group = new THREE.Group(), letters = new Letters(1024), pending = new Map();
  let worker;
  try { worker = startWorker?.(); } catch (error) { console.warn(error); }
  const sites = PARTS.map(([at, reach, make]) => {
    const name = Object.keys(detail).find(key => detail[key] === make[0] || (key === 'vaults' && make[0] === along));
    const [near, far] = [true, false].map((fine) => {
      const k = new Site(fine);
      for (const m of make) if (!fine || !worker || m !== detail[name]) m(k, ground);
      if (make[0] === along && (!fine || !worker)) vaults(k);
      const g = k.build(materials, letters);
      if (make.includes(shelf)) tightReady.then(() => {
        for (const m of g.children) if (m.material === materials.solid) tighten(m.geometry);
      });
      group.add(g); return g;
    });
    near.visible = false;
    const site = { at, reach, near, far, ready: !worker || !name };
    if (!site.ready) pending.set(name, site);
    return site;
  });
  if (worker) {
    const install = (name, packed) => {
      const site = pending.get(name), g = assemble(packed, materials, letters);
      const bounds = new Map(Object.values(packed.parts).map(p => [p.points.position, p.bounds]));
      for (const m of g.children) {
        m.castShadow = true;
        const b = bounds.get(m.geometry.attributes.position.array);
        if (!b) continue;
        m.geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...b[0]), new THREE.Vector3(...b[1]));
        m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...b[2]), b[3]);
      }
      site.near.add(g); group.userData.changed?.(g);
      site.ready = true; pending.delete(name);
      if (!pending.size) worker.terminate();
    };
    worker.onmessage = ({ data }) => install(data.name, data.packed);
    worker.onerror = () => {
      worker.terminate();
      for (const name of pending.keys()) install(name, circusDetail(name));
    };
    worker.postMessage({ fields, names: [...pending.keys()] });
  }
  group.name = 'circus';
  // the low hedge on the lawn and the ivy on the bank, leaf by leaf
  const hedge = [[243.7, 63.4], [243.1, 64.6], [242.5, 65.9], [241.9, 67.2], [241.4, 68.5], [241.1, 69.8], [240.9, 71.1], [241.3, 72.3], [239.7, 70.6], [239, 69.4]].map(([x, z], i) => ['copper', x, z, 0.45 + hash(i, 3) * 0.3, 0.85 + hash(i, 4) * 0.25, 0.55 + hash(i, 5) * 0.2]), ivy = [];
  for (let x = 216; x < 240; x += 1.45) for (let z = 20; z < 31; z += 1.45) { const a = x + hash(x, z) * 0.7, b = z + hash(z, x) * 0.7; if (inside(BANK, a, b)) ivy.push(['ivy', a, b, hash(a, b) * 6, 1.4, 1.5]); }
  const plants = [makePlants(hedge, [], ground), makePlants(standsPlants(), [], ground), makePlants(ivy, [], { ...ground, top: (x, z) => bankAt(x, z), at: bankAt })]; for (const p of plants) group.add(p);
  const wall = (points, up = 3, closed = false) => { for (let i = 0; i + (closed ? 0 : 1) < points.length; i++) { const a = points[i], b = points[(i + 1) % points.length]; blocks.add(a, b, up > 30 ? up : Math.max(ground.at(...a), ground.at(...b)) + up); } };
  wall([SW, SE, NE], 79); wall([SW, NW, N1, N2], 75); wall(TOWER, 64, true); wall([[197.4, 65.25], [217.7, 78.2]], 55); wall([[194.8, 63.6], [197.4, 65.25]]); wall([[186.4, 56.2], [197.8, 64]], 1.4);
  wall([[227.2, 76], [227.3, 71.2], [236.6, 55.3], [241.6, 52.3], [248.6, 48.2], [252.3, 45.4], [253.8, 40.2]], 3); wall(LONG, 3); wall([[296.8, 16.7], [296.9, 18.7], [301.3, 17.35], SE], 1.2); wall(museumRing, 70, true); wall([[316.2, -33.75], [318, -32.75]], 0.5); wall([[290, 1], [286.3, 5.5], [284.4, 7.1], [280.4, 4.3], [278.4, 3.6]], 1.4); wall([[253.8, 40.2], [258.3, 38]], 2.5);
  wall(STREET, 1.2); wall([[184.4, 55.2], [186.4, 56.2]], 1.4); wall([[309.4, 14.9], [317.5, 10.4], [325.4, 6.8], [329.4, 3.2]], 2.5); wall([[332.4, -11.4], [331.6, -12.6], [329.4, -17.6], [322.5, -31], [318.9, -25.4], [315, -17.6]], 1.4); wall([[227.3, 75], [230, 81.8], [233.6, 84.6], [233.2, 88], [223.6, 94.4], [217.8, 98.4], [217.2, 96], [220.4, 90], [222.2, 86.8], [218.4, 84.6], [218.3, 82.1]], 0.8); wall([[224.5, 77.6], [227.2, 76]], 3); wall([[217.7, 78.2], [217.45, 79.2]], 3); wall([N2, IN1, IN2, NE], 75);
  for (const [line, up] of [...trinquetWalls, ...sedassosWalls]) wall(line, up);
  for (const o of [0, 1.6]) wall([[190, 76.1 - o], [207, 72.2 - o]], 1);
  for (const [x, z] of [...CONES, ...CUBES]) { blocks.add([x - 0.25, z - 0.25], [x + 0.25, z + 0.25], ground.at(x, z) + 0.9); blocks.add([x - 0.25, z + 0.25], [x + 0.25, z - 0.25], ground.at(x, z) + 0.9); }
  const [palmsNear, palmsFar] = raisePalms('chamaerops', DWARFS.map(([x, z, stem, size, a, b]) => ({ at: [x, bedAt(x, z) - 0.12, z], stem, size, girth: 1, lean: [a, b] })), 17); palmsFar.traverse((m) => { m.castShadow = m.receiveShadow = true; }); palmsNear.traverse((m) => { m.castShadow = m.receiveShadow = true; }); palmsNear.visible = false; group.add(palmsNear, palmsFar);
  wall(BED.map(([x, z]) => [x, z]), 0.7, true); wall([[275.8, -8.7], [274.6, -9.5]], 0.7);
  /** The full version near by; tells whether something changed, for the shadows. */
  group.userData.update = (camera) => {
    const { position: p } = camera; let fresh = false; const close = Math.hypot(p.x - 278.8, p.z + 10.2) < 30; if (close !== palmsNear.visible) { palmsNear.visible = close; palmsFar.visible = !close; fresh = true; } for (const q of plants) q.userData.update(camera);
    for (const s of sites) { const d = Math.hypot(p.x - s.at[0], p.z - s.at[1]), near = s.ready && d < s.reach + (s.near.visible ? 8 : 0); if (near !== s.near.visible) { s.near.visible = near; s.far.visible = !near; fresh = true; } }
    return fresh;
  };
  return group;
}
