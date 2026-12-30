import * as THREE from 'three';
import { NOISE } from '../city/ground.js';
import { SIZE } from './timetable.js';

/**
 * The vehicles of the railway, built from measures and what photographs show (docs/street_life.md): units of series 447 and 449, the engine 253, wagons for grain,
 * coal, steel coils, containers and gas, an orange coach of the works trains. Every one looks towards -z and stands with y = 0 on top of the rails.
 * `shape(kind)` gives { skin, glass, inside }; words and graffiti are pictures laid on them, see `Decals`. The graffiti are invented.
 */
const tone = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k).toArray();
const C = { white: tone(0xe4e4df), orange: tone(0xec7420), seat: tone(0x2f5a7a), roof: tone(0x8b8f90), dark: tone(0x232425), grey: tone(0x4d5254), line: tone(0x6a2450), steel: tone(0x7d7a76), wheel: tone(0x5b4a3e), slate: tone(0x4a5054), green: tone(0x1f7a4d), sheet: tone(0x8d8a86), sand: tone(0x9a9486), rust: tone(0x6e4a37), coal: tone(0x121213), tank: tone(0xe2ded4), frame: tone(0x3a3937), yellow: tone(0xd9b32a), black: tone(0x101112), floor: tone(0x6f7274), wall: tone(0xb9bab4), lamp: tone(0xf4f4ee) };
const HOLD = 0.445;   // radius of a wheel
let coarse = false;   // while the version for the distance is made: what is smaller than a pixel from 150 m on is left out or drawn as one box

/** Coloured faces in three heaps: what is painted, what is glass, what is seen through it. */
class Heap {
  constructor() { this.pos = []; this.col = []; }
  quad(p, q, r, s, t, out) {
    const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], b = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const l = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [p, s, r, q] : [p, q, r, s];
    this.pos.push(...l[0], ...l[1], ...l[2], ...l[0], ...l[2], ...l[3]); for (let i = 0; i < 6; i++) this.col.push(...t);
  }
  box(x0, x1, y0, y1, z0, z1, t, skip = '') {
    for (const [x, o] of [[x0, -1], [x1, 1]]) this.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], t, [o, 0, 0]);
    for (const [y, o] of [[y0, -1], [y1, 1]]) if (!skip.includes(o < 0 ? 'b' : 't')) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], t, [0, o, 0]);
    for (const [z, o] of [[z0, -1], [z1, 1]]) this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], t, [0, 0, o]);
  }
  /** A bar in the plane of the length. */
  bar(p, q, w, t) { const d = [q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, n = [-d[1] / l * w, d[0] / l * w]; for (const e of [-1, 1]) { this.quad([p[0] - w, p[1] + n[0] * e, p[2] + n[1] * e], [p[0] + w, p[1] + n[0] * e, p[2] + n[1] * e], [q[0] + w, q[1] + n[0] * e, q[2] + n[1] * e], [q[0] - w, q[1] + n[0] * e, q[2] + n[1] * e], t, [0, n[0] * e, n[1] * e]); this.quad([p[0] + w * e, p[1] - n[0], p[2] - n[1]], [p[0] + w * e, p[1] + n[0], p[2] + n[1]], [q[0] + w * e, q[1] + n[0], q[2] + n[1]], [q[0] + w * e, q[1] - n[0], q[2] - n[1]], t, [e, 0, 0]); } }
  /** A closed outline [[x, y] ...] drawn out from z0 to z1. */
  prism(ring, z0, z1, t, ends = t) {
    const mx = ring.reduce((s, p) => s + p[0], 0) / ring.length, my = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], c = typeof t === 'function' ? t(i) : t; if (c) this.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], c, [(p[0] + q[0]) / 2 - mx, (p[1] + q[1]) / 2 - my, 0]); if (ends) for (const [z, o] of [[z0, -1], [z1, 1]]) this.quad([mx, my, z], [...p, z], [...q, z], [mx, my, z], ends, [0, 0, o]); });
  }
  /** A wheel across the track. */
  wheel(x, z, w, r = HOLD) { const P = (k, o, q) => { const a = k / 16 * Math.PI * 2; return [o, r + Math.sin(a) * q, z + Math.cos(a) * q]; }; for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * Math.PI * 2; this.quad(P(k, x - w, r), P(k + 1, x - w, r), P(k + 1, x + w, r), P(k, x + w, r), C.steel, [0, Math.sin(a), Math.cos(a)]); for (const o of [-1, 1]) { this.quad(P(k, x + o * w, r), P(k + 1, x + o * w, r), P(k + 1, x + o * w, r * 0.82), P(k, x + o * w, r * 0.82), C.steel, [o, 0, 0]); this.quad(P(k, x + o * w * 0.6, r * 0.82), P(k + 1, x + o * w * 0.6, r * 0.82), P(k + 1, x + o * w * 0.9, 0.01), P(k, x + o * w * 0.9, 0.01), C.wheel, [o, 0, 0]); } } }
  /** Two axles in a frame with springs and axle boxes. */
  bogie(z, half = 1.25) {
    if (coarse) { this.box(-1.15, 1.15, 0.45, 0.8, z - half - 0.4, z + half + 0.4, C.frame); for (const n of [-1, 1]) this.box(-0.9, 0.9, 0.05, 0.84, z + n * half - 0.36, z + n * half + 0.36, C.dark, 't'); return; }
    for (const n of [-1, 1]) { this.box(-0.83, 0.83, HOLD - 0.08, HOLD + 0.08, z + n * half - 0.08, z + n * half + 0.08, C.dark); for (const e of [-0.83, 0.83]) this.wheel(e, z + n * half, 0.07); }
    for (const e of [-1, 1]) {
      const x = e * 1.08; this.box(x - 0.07, x + 0.07, 0.58, 0.76, z - half - 0.45, z + half + 0.45, C.frame); this.box(x - 0.09, x + 0.09, 0.4, 0.6, z - 0.45, z + 0.45, C.frame);
      for (const n of [-1, 1]) { this.box(x - 0.02, x + e * 0.14 + 0.02, HOLD - 0.13, HOLD + 0.13, z + n * half - 0.14, z + n * half + 0.14, C.frame); this.box(x - 0.06, x + 0.06, 0.6, 0.88, z + n * half - 0.3, z + n * half - 0.16, C.dark); this.box(x - 0.06, x + 0.06, 0.6, 0.88, z + n * half + 0.16, z + n * half + 0.3, C.dark); }
      this.box(x - 0.1, x + 0.1, 0.76, 0.96, z - 0.26, z + 0.26, C.black);
    }
    this.box(-1, 1, 0.5, 0.82, z - 0.3, z + 0.3, C.dark);
  }
  buffers(z, o) { if (coarse) return; for (const e of [-1, 1]) { this.box(e * 0.95 - 0.08, e * 0.95 + 0.08, 0.96, 1.12, Math.min(z, z + o * 0.45), Math.max(z, z + o * 0.45), C.frame); this.box(e * 0.95 - 0.23, e * 0.95 + 0.23, 0.87, 1.21, Math.min(z + o * 0.45, z + o * 0.52), Math.max(z + o * 0.45, z + o * 0.52), C.dark); } this.box(-0.06, 0.06, 0.9, 1.06, Math.min(z, z + o * 0.55), Math.max(z, z + o * 0.55), C.dark); }
  /** The arm that takes the current from the wire, whose height over the rails is WIRE. */
  arm(y, z, way = 1) { this.box(-0.75, 0.75, y, y + 0.1, z - 0.75, z + 0.75, C.frame); for (const e of [-0.45, 0.45]) { this.box(e - 0.07, e + 0.07, y - 0.22, y, z - 0.6, z - 0.46, C.rust); this.box(e - 0.07, e + 0.07, y - 0.22, y, z + 0.46, z + 0.6, C.rust); this.bar([e * 0.7, y + 0.1, z + way * 0.6], [e * 0.45, (y + WIRE) / 2 + 0.05, z - way * 0.75], 0.035, C.rust); this.bar([e * 0.45, (y + WIRE) / 2 + 0.05, z - way * 0.75], [e, WIRE - 0.09, z + way * 0.25], 0.022, C.steel); } this.box(-0.62, 0.62, WIRE - 0.07, WIRE - 0.02, z + way * 0.25 - 0.17, z + way * 0.25 - 0.12, C.black); this.box(-0.62, 0.62, WIRE - 0.07, WIRE - 0.02, z + way * 0.25 + 0.12, z + way * 0.25 + 0.17, C.black); for (const e of [-1, 1]) this.quad([e * 0.62, WIRE - 0.05, z + way * 0.25 - 0.1], [e * 0.62, WIRE - 0.05, z + way * 0.25 + 0.1], [e * 0.82, WIRE - 0.22, z + way * 0.25 + 0.1], [e * 0.82, WIRE - 0.22, z + way * 0.25 - 0.1], C.black, [e, 1, 0]); }
  geometry() { if (!this.pos.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); return g; }
}
/** Metres of the wire over the rails: low, as in the station, where the arms of the trains are nearly folded. */
export const WIRE = 4.85;

/** Seats, floor and some who travel, behind the windows. */
function cabin(h, L0, L1, doors, y) {
  h.box(-1.36, 1.36, y - 0.02, y, L0, L1, C.floor, 'b'); h.box(-1.36, 1.36, 3.2, 3.22, L0, L1, C.wall, 't'); h.box(-0.12, 0.12, 3.15, 3.2, L0 + 0.5, L1 - 0.5, C.lamp);
  for (const z of [L0, L1]) h.quad([-1.36, y, z], [1.36, y, z], [1.36, 3.2, z], [-1.36, 3.2, z], C.wall, [0, 0, z === L0 ? 1 : -1]);
  let k = 0; const dice = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }, cloth = [0x35506e, 0x7a3b34, 0x3d3d3f, 0xb9b09c, 0x476a4a, 0xc9c4ba].map((c) => tone(c)), skin = [tone(0xb98764), tone(0x8a5b3f), tone(0xd2a585)];
  for (let z = L0 + 0.9; z < L1 - 0.6; z += 0.86) {
    if (doors.some((d) => Math.abs(d - z) < 1.25)) continue;
    const way = Math.floor((z - L0) / 1.72) % 2 ? 1 : -1;
    for (const x of [-1.08, -0.62, 0.62, 1.08]) {
      h.box(x - 0.21, x + 0.21, y + 0.36, y + 0.46, z - 0.22, z + 0.22, C.seat); h.box(x - 0.21, x + 0.21, y + 0.46, y + 1.12, z + way * 0.2 - 0.05, z + way * 0.2 + 0.05, C.seat);
      if (dice(++k) < 0.34) { const c = cloth[k % 6]; h.box(x - 0.19, x + 0.19, y + 0.46, y + 1.02, z - 0.1 + way * 0.04, z + 0.12 + way * 0.04, c); h.box(x - 0.08, x + 0.08, y + 1.08, y + 1.32, z - 0.09, z + 0.11, skin[k % 3]); h.box(x - 0.09, x + 0.09, y + 1.26, y + 1.36, z - 0.1, z + 0.12, C.black); }
    }
  }
}

/** A car of a unit. `nose`: [height, metres behind the foremost point, colour above it]; `round`: how far the edge of the face is cut. */
function carriage(kind, { nose, round, doors, bands, glass, wide, top, floor, leaf, roofs, arm, bogies }) {
  const s = new Heap(), g = new Heap(), inside = new Heap(), cab = kind[0] === 'a', L = SIZE[kind][0] / 2 - 0.22, W = 1.47;
  const lean = (y) => { let i = 1; while (i < nose.length - 1 && nose[i][0] < y) i++; const [p, q] = [nose[i - 1], nose[i]]; return p[1] + (q[1] - p[1]) * Math.min(1, Math.max(0, (y - p[0]) / (q[0] - p[0]))); };
  const begin = (y) => (cab ? -L + lean(y) + round[1] : -L), corner = (y) => wide(y) - round[0], sheet = (a, b, c, d, t, out) => (t === 'glass' ? g : s).quad(a, b, c, d, t === 'glass' ? C.black : t, out), start = cab ? -L + 2.3 : -L;
  if (cab) for (let i = 0; i + 1 < nose.length; i++) {
    const [y0, , t] = nose[i], y1 = nose[i + 1][0], z = (y) => -L + lean(y), mid = (y) => [corner(y) + round[0] * 0.62, y, z(y) + round[1] * 0.3];
    sheet([-corner(y0), y0, z(y0)], [corner(y0), y0, z(y0)], [corner(y1), y1, z(y1)], [-corner(y1), y1, z(y1)], t, [0, 0.2, -1]);
    for (const e of [-1, 1]) { const m = (p) => [p[0] * e, p[1], p[2]], a = [corner(y0), y0, z(y0)], b = mid(y0), c = [wide(y0), y0, begin(y0)], a1 = [corner(y1), y1, z(y1)], b1 = mid(y1), c1 = [wide(y1), y1, begin(y1)]; sheet(m(a), m(b), m(b1), m(a1), t, [e * 0.5, 0.1, -1]); sheet(m(b), m(c), m(c1), m(b1), t, [e, 0.1, -0.4]); }
    if (i === 0) for (const e of [-1, 1]) s.quad([0, y0, z(y0)], [e * wide(y0), y0, begin(y0)], [e * wide(y0), y0, start], [0, y0, start], C.dark, [0, -1, 0]);
  } else s.quad([-W, 0.95, -L], [W, 0.95, -L], [W, 3.45, -L], [-W, 3.45, -L], C.dark, [0, 0, -1]);
  s.quad([-W, 0.95, L], [W, 0.95, L], [W, 3.45, L], [-W, 3.45, L], C.dark, [0, 0, 1]);
  // the sides, column by column: doors, windows and wall lie beside each other, so nothing flickers from afar
  const columns = [], [g0, g1] = glass, plain = (z0, z1) => { if (z1 - z0 > 0.01) columns.push([z0, z1, [...bands, [3.45]]]); };
  const pane = (z0, z1, lo = g0, hi = g1) => { const list = [...bands.filter(([y]) => y < lo - 0.01), [lo, 'glass'], [hi, bands.findLast(([y]) => y <= hi)[1]], ...bands.filter(([y]) => y > hi + 0.01), [3.45]]; columns.push([z0, z1, list]); };
  let from = start;
  if (cab) { pane(from + 0.1, from + 0.75, 1.95, 2.85); plain(from, from + 0.1); plain(from + 0.75, from + 0.95); from += 0.95; }
  for (const d of [...doors, null]) {
    const D = 0.66, to = d === null ? L : d - D, a = from + 0.28, b = to - 0.28, n = Math.max(1, Math.round((b - a) / 1.75)), w = (b - a) / n; plain(from, a);
    for (let i = 0; i < n; i++) { pane(a + i * w, a + (i + 1) * w - 0.06); plain(a + (i + 1) * w - 0.06, a + (i + 1) * w); } plain(b, to); if (d === null) break;
    for (const e of [0, 1]) { const z = d - D + e * D, low = floor - 0.12, all = [[low, leaf], [3.05, C.white], [3.45]]; columns.push([z, z + 0.02, [[low, C.black], [3.05, C.white], [3.45]]], [z + 0.02, z + 0.15, all], [z + 0.15, z + D - 0.15, [[low, leaf], [1.75, 'glass'], [2.85, leaf], [3.05, C.white], [3.45]]], [z + D - 0.15, z + D, all]); }
    from = d + D;
  }
  for (const e of [-1, 1]) {
    if (cab) for (let i = 0; i + 1 < nose.length; i++) { const y0 = nose[i][0], y1 = Math.min(3.45, nose[i + 1][0]); if (y0 < 3.45) sheet([wide(y0) * e, y0, begin(y0)], [wide(y0) * e, y0, start], [wide(y1) * e, y1, start], [wide(y1) * e, y1, begin(y1)], i ? C.white : nose[0][2], [e, 0, 0]); }
    for (const [z0, z1, list] of columns) for (let i = 0; i + 1 < list.length; i++) {
      const [y0, t] = list[i], y1 = list[i + 1][0], x = (t === 'glass' ? W - 0.025 : W) * e; sheet([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], t, [e, 0, 0]);
      if (t === 'glass' && !coarse) for (const [y, o] of [[y0, 1], [y1, -1]]) s.quad([x, y, z0], [x, y, z1], [W * e, y, z1], [W * e, y, z0], C.black, [0, o, 0]);
    }
    for (let i = 0; i + 1 < top.length; i++) { const y0 = top[i], y1 = top[i + 1]; s.quad([wide(y0) * e, y0, begin(y0)], [wide(y0) * e, y0, L], [wide(y1) * e, y1, L], [wide(y1) * e, y1, begin(y1)], C.roof, [e, 1, 0]); }
    if (cab) { s.box(e > 0 ? W : -W - 0.2, e > 0 ? W + 0.2 : -W, 2.25, 2.62, start - 0.12, start - 0.05, C.dark); }
  }
  const high = top.at(-1), w = wide(high), front = cab ? -L + lean(high) : -L; s.quad([-w, high, front], [w, high, front], [w, high, L], [-w, high, L], C.roof, [0, 1, 0]);
  for (const [z0, z1] of roofs) { s.box(-0.95, 0.95, high, high + 0.22, z0, z1, C.grey); if (!coarse) for (let z = z0 + 0.3; z < z1 - 0.3; z += 0.42) s.box(-0.8, 0.8, high + 0.22, high + 0.25, z, z + 0.26, C.dark, 'b'); }
  if (arm !== undefined) s.arm(high + 0.2, arm);
  // skirt, boxes and pipes under the floor
  s.box(-1.38, 1.38, 0.86, 0.95, start, L - 0.05, C.dark); const free = [bogies[0] + 2.3, bogies[1] - 2.3]; if (coarse && free[1] > free[0]) s.box(-1.2, 1.2, 0.42, 0.88, free[0], free[1], C.dark); if (!coarse) for (let z = free[0], i = 0; z + 1.1 < free[1]; z += 1.55, i++) for (const e of [-1, 1]) s.box(e > 0 ? 0.55 : -1.3, e > 0 ? 1.3 : -0.55, 0.36 + (i % 3) * 0.06, 0.88, z, z + 1.1 + (i % 2) * 0.3, i % 4 === 1 ? C.grey : C.dark);
  for (const z of bogies) s.bogie(z);
  s.box(-0.62, 0.62, 1.05, 3.25, L, L + 0.22, C.black); if (!cab) s.box(-0.62, 0.62, 1.05, 3.25, -L - 0.22, -L, C.black);
  if (cab) { s.box(-0.2, 0.2, 0.76, 1.04, -L - 0.16, -L + 0.4, C.frame); for (const e of [-1, 1]) s.box(e * 0.5 - 0.05, e * 0.5 + 0.05, 0.72, 0.9, -L - 0.05, -L + 0.4, C.dark); }
  cabin(inside, start + (cab ? 0.95 : 0.1), L - 0.1, doors, floor);
  return { skin: s, glass: g, inside, lean: (y) => -L + lean(y) };
}

const U447 = { round: [0.2, 0.5], nose: [[0.42, 0.26, C.grey], [1.14, 0, C.white], [1.34, 0.08, C.orange], [2.1, 0.34, 'glass'], [2.98, 0.74, C.orange], [3.45, 0.93, C.orange], [3.72, 1.12, C.orange], [3.86, 1.35, null]], wide: (y) => (y < 3.4 ? 1.47 : y < 3.7 ? 1.47 - (y - 3.4) * 0.65 : 1.275 - (y - 3.7) * 3.6), top: [3.45, 3.72, 3.86], bands: [[0.95, C.white], [1.82, C.line], [1.9, C.white]], glass: [1.95, 2.88], floor: 1.15, leaf: C.orange };
const U449 = { round: [0.5, 1.15], nose: [[0.36, 0.55, C.grey], [0.78, 0.16, C.white], [1.45, 0, C.white], [1.78, 0.1, 'glass'], [2.95, 0.95, C.black], [3.2, 1.2, C.white], [3.55, 1.75, C.white], [3.95, 2.7, null]], wide: (y) => (y < 1 ? 1.4 : y < 3.3 ? 1.47 : y < 3.7 ? 1.47 - (y - 3.3) * 0.6 : 1.23 - (y - 3.7) * 1.8), top: [3.45, 3.7, 3.95], bands: [[0.95, C.white], [1.28, C.line], [1.35, C.orange], [1.45, C.white]], glass: [1.85, 2.82], floor: 1.2, leaf: C.white };

/** The engine: two white cabs, slate sides. */
function engine() {
  const s = new Heap(), g = new Heap(), L = SIZE.loco[0] / 2 - 0.55, W = 1.49, B = 6.6;
  for (const e of [-1, 1]) {
    s.quad([W * e, 1.0, -B], [W * e, 1.0, B], [W * e, 3.3, B], [W * e, 3.3, -B], C.slate, [e, 0, 0]); s.quad([W * e, 3.3, -B], [W * e, 3.3, B], [1.1 * e, 3.85, B], [1.1 * e, 3.85, -B], C.roof, [e, 1, 0]);
    s.box(e > 0 ? 1.25 : -1.44, e > 0 ? 1.44 : -1.25, 0.68, 1.0, -B, B, C.dark); for (let i = 0; i < (coarse ? 0 : 6); i++) { const z = -5 + i * 2; for (let k = 0; k < 3; k++) s.quad([(W - 0.05 - k * 0.1) * e, 3.38 + k * 0.13, z], [(W - 0.05 - k * 0.1) * e, 3.38 + k * 0.13, z + 1.4], [(W - 0.11 - k * 0.1) * e, 3.47 + k * 0.13, z + 1.4], [(W - 0.11 - k * 0.1) * e, 3.47 + k * 0.13, z], C.dark, [e, 1, 0]); }
    for (const m of [-1, 1]) {
      const z = (d) => m * (B + d), face = (y) => m * (L - (y < 1.95 ? 0 : (y - 1.95) * 0.42));
      const side = (y0, y1, t, z0, z1) => (t === 'glass' ? g : s).quad([W * e, y0, z0(y0)], [W * e, y0, z1(y0)], [W * e, y1, z1(y1)], [W * e, y1, z0(y1)], t === 'glass' ? C.black : t, [e, 0, 0]);
      const a = () => z(0), b = () => z(0.55), c = () => z(1.05), d = (y) => face(y) - m * 0.3;
      side(1.0, 1.25, C.white, a, d); side(1.25, 1.45, C.line, a, d); side(1.45, 2.15, C.white, a, d); side(2.15, 2.9, C.white, a, b); side(2.15, 2.9, 'glass', b, c); side(2.15, 2.9, C.white, c, d); side(2.9, 3.3, C.white, a, d);
      s.quad([W * e, 3.3, z(0)], [W * e, 3.3, d(3.3)], [1.1 * e, 3.75, d(3.75)], [1.1 * e, 3.85, z(0)], C.white, [e, 1, 0]);
      for (const [y0, y1, t] of [[1.0, 1.25, C.white], [1.25, 1.45, C.line], [1.45, 1.9, C.white], [1.9, 2.25, C.grey], [2.25, 3.05, 'glass'], [3.05, 3.3, C.white]]) s.quad([(W - 0.22) * e, y0, face(y0)], [W * e, y0, d(y0)], [W * e, y1, d(y1)], [(W - 0.22) * e, y1, face(y1)], t === 'glass' ? C.white : t, [e, 0, m]);
      s.box(e * 1.0 - 0.03, e * 1.0 + 0.03, 1.3, 2.5, m > 0 ? z(0.2) : z(0.24), m > 0 ? z(0.24) : z(0.2), C.steel);
    }
  }
  for (const m of [-1, 1]) {
    const face = (y) => m * (L - (y < 1.95 ? 0 : (y - 1.95) * 0.42)), X = W - 0.22;
    for (const [y0, y1, t] of [[1.0, 1.25, C.white], [1.25, 1.45, C.white], [1.45, 1.9, C.white], [1.9, 2.25, C.grey], [3.05, 3.4, C.white]]) s.quad([-X, y0, face(y0)], [X, y0, face(y0)], [X, y1, face(y1)], [-X, y1, face(y1)], t, [0, 0.1, m]);
    for (const [x0, x1, t] of [[-X, -X + 0.08, 0], [-X + 0.08, -0.05, 1], [-0.05, 0.05, 0], [0.05, X - 0.08, 1], [X - 0.08, X, 0]]) (t ? g : s).quad([x0, 2.25, face(2.25)], [x1, 2.25, face(2.25)], [x1, 3.05, face(3.05)], [x0, 3.05, face(3.05)], t ? C.black : C.white, [0, 0.1, m]);
    s.quad([-X, 3.4, face(3.4)], [X, 3.4, face(3.4)], [1.1, 3.85, m * B], [-1.1, 3.85, m * B], C.white, [0, 1, m * 0.2]); for (const e of [-1, 1]) s.quad([X * e, 3.4, face(3.4)], [W * e, 3.3, face(3.3) - m * 0.3], [1.1 * e, 3.85, m * B], [1.1 * e, 3.85, m * B], C.white, [e, 1, m]);
    s.box(-0.75, 0.75, 3.42, 3.86, Math.min(m * (B + 0.2), m * (B + 1.2)), Math.max(m * (B + 0.2), m * (B + 1.2)), C.sand);   // cooling of the cab
    s.box(-1.35, 1.35, 0.62, 1.0, Math.min(m * (L - 0.5), m * L), Math.max(m * (L - 0.5), m * L), C.dark); s.quad([-1.3, 0.2, m * (L + 0.1)], [1.3, 0.2, m * (L + 0.1)], [1.3, 0.62, m * (L - 0.05)], [-1.3, 0.62, m * (L - 0.05)], C.grey, [0, 0, m]); s.quad([-1.3, 0.2, m * (L + 0.1)], [1.3, 0.2, m * (L + 0.1)], [1.3, 0.62, m * (L - 0.06)], [-1.3, 0.62, m * (L - 0.06)], C.grey, [0, 0, -m]); s.buffers(m * L, m);
    s.bogie(m * SIZE.loco[1] / 2, 1.3);
  }
  s.quad([-1.1, 3.85, -B], [1.1, 3.85, -B], [1.1, 3.85, B], [-1.1, 3.85, B], C.roof, [0, 1, 0]); s.box(-1.2, 1.2, 0.35, 0.95, -2.2, 2.2, C.dark); s.box(-0.7, 0.7, 3.85, 4.05, -2.4, 2.4, C.grey);
  s.arm(4.05, -4.6); s.box(-0.75, 0.75, 4.05, 4.2, 3.9, 5.4, C.frame); s.box(-0.8, 0.8, 4.25, 4.31, 5.1, 5.3, C.black);
  return { skin: s, glass: g };
}

/** Floor of a wagon on two bogies. */
function wagon(kind, high = 1.18) { const s = new Heap(), L = SIZE[kind][0] / 2 - 0.55; for (const e of [-1, 1]) { s.box(e > 0 ? 1.1 : -1.3, e > 0 ? 1.3 : -1.1, high - 0.26, high, -L, L, C.frame); s.buffers(e * L, e); s.box(-1.3, 1.3, high - 0.3, high, Math.min(e * L, e * (L - 0.2)), Math.max(e * L, e * (L - 0.2)), C.frame); s.bogie(e * SIZE[kind][1] / 2, 0.9); } s.box(-0.25, 0.25, high - 0.3, high - 0.02, -L, L, C.frame); return [s, L]; }

function hopper(kind) {
  const [s, L] = wagon(kind), coal = kind === 'coal', t = coal ? C.rust : C.sand, dim = t.map((v) => v * 0.78), W = 1.42, H = coal ? 3.35 : 3.6, E = L - 0.45, F = L - 2.7;
  for (const e of [-1, 1]) {
    s.quad([W * e, 1.95, -F - 0.9], [W * e, 1.95, F + 0.9], [W * e, H, E], [W * e, H, -E], t, [e, 0, 0]); s.quad([W * e, 1.95, -F - 0.9], [W * e, 1.95, F + 0.9], [0.75 * e, 1.05, F], [0.75 * e, 1.05, -F], dim, [e, -1, 0]);
    s.quad([-W, H, e * E], [W, H, e * E], [W, 1.95, e * (F + 0.9)], [-W, 1.95, e * (F + 0.9)], t, [0, 0, e]); s.quad([-W, 1.95, e * (F + 0.9)], [W, 1.95, e * (F + 0.9)], [0.75, 1.05, e * F], [-0.75, 1.05, e * F], dim, [0, -0.3, e]);
    for (let i = 0; i <= (coarse ? -1 : 8); i++) { const z = -F - 0.7 + i * (2 * F + 1.4) / 8, x = e > 0 ? W : -W - 0.07; s.box(x, x + 0.07, 1.95, H, z - 0.045, z + 0.045, dim); }
    s.box(e > 0 ? W - 0.02 : -W - 0.1, e > 0 ? W + 0.1 : -W + 0.02, H - 0.12, H, -E, E, dim);
    if (!coarse) for (const x of [-1.2, 1.2]) s.bar([x, 1.18, e * (L - 0.15)], [x, H - 0.1, e * (E - 0.02)], 0.045, C.frame); for (let y = coarse ? H : 1.4; y < H; y += 0.33) s.box(0.8, 1.2, y, y + 0.03, Math.min(e * (E + 0.04), e * (E + 0.08)), Math.max(e * (E + 0.04), e * (E + 0.08)), C.frame);   // ladder
  }
  for (let i = 0; i < 4; i++) s.box(-0.7, 0.7, 0.72, 1.06, -F + 0.35 + i * (2 * F - 0.7) / 4, -F + 0.15 + (i + 1) * (2 * F - 0.7) / 4, C.dark);
  if (coal) { const n = 14, y = (i, x) => H - 0.16 + (x === 0 ? 0.42 : x < 1 ? 0.24 : 0) * (0.75 + 0.35 * Math.sin(i * 2.4) + 0.2 * Math.cos(i * 5.1 + x * 3)); for (let i = 0; i < n; i++) for (const e of [-1, 1]) for (const [x0, x1] of [[0, 0.75], [0.75, W - 0.03]]) { const z = (k) => -E + 0.05 + (2 * E - 0.1) * k / n; s.quad([x0 * e, y(i, x0), z(i)], [x1 * e, y(i, x1), z(i)], [x1 * e, y(i + 1, x1), z(i + 1)], [x0 * e, y(i + 1, x0), z(i + 1)], C.coal, [0, 1, 0]); } } else {
    for (const e of [-1, 1]) s.quad([W * e, H, -E], [W * e, H, E], [0.35 * e, H + 0.34, E], [0.35 * e, H + 0.34, -E], t, [e * 0.3, 1, 0]); s.quad([-0.35, H + 0.34, -E], [0.35, H + 0.34, -E], [0.35, H + 0.34, E], [-0.35, H + 0.34, E], dim, [0, 1, 0]);
    for (const e of [-1, 1]) { s.quad([-W, H, e * E], [W, H, e * E], [0.35, H + 0.34, e * E], [-0.35, H + 0.34, e * E], t, [0, 0, e]); s.box(e * 0.55 - 0.25, e * 0.55 + 0.25, H + 0.36, H + 0.4, -E, E, C.frame); } for (let i = 0; i < 4; i++) s.box(-0.28, 0.28, H + 0.34, H + 0.44, -E + 0.8 + i * (2 * E - 2.6) / 3, -E + 1.8 + i * (2 * E - 2.6) / 3, C.sheet);
  }
  return { skin: s };
}

function coil() {
  const [s, L] = wagon('coil', 1.2), arch = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * i / 10; return [Math.cos(a) * 1.42, 2.5 + Math.sin(a) ** 0.8 * 1.5]; }), ring = [[1.42, 1.2], ...arch, [-1.42, 1.2]];
  const hood = (z0, z1, k) => ring.slice(0, -1).forEach((p, i) => { const q = ring[i + 1]; s.quad([p[0] * k, p[1] * (k > 1 ? 1.01 : 1), z0], [q[0] * k, q[1] * (k > 1 ? 1.01 : 1), z0], [q[0] * k, q[1] * (k > 1 ? 1.01 : 1), z1], [p[0] * k, p[1] * (k > 1 ? 1.01 : 1), z1], k > 1 ? C.green : C.sheet, [p[0] + q[0], p[1] + q[1] - 4.4, 0]); });
  hood(-L + 0.5, L - 0.5, 1); for (const e of [-1, 1]) { const z = [e * (L - 0.5), e * (L - 0.25)].sort((a, b) => a - b); hood(z[0], z[1], 1.03); for (const o of z) ring.slice(0, -1).forEach((p, i) => { const q = ring[i + 1]; s.quad([0, 1.2, o], [p[0] * 1.03, p[1] * 1.01, o], [q[0] * 1.03, q[1] * 1.01, o], [0, 1.2, o], C.green, [0, 0, o === z[0] ? -1 : 1]); }); for (const x of [-0.7, 0, 0.7]) s.box(x - 0.05, x + 0.05, 1.2, 3.7, Math.min(e * (L - 0.25), e * (L - 0.17)), Math.max(e * (L - 0.25), e * (L - 0.17)), C.green); }
  for (let i = 1; i < 7; i++) hood(-L + 0.5 + i * (2 * L - 1) / 7 - 0.02, -L + 0.5 + i * (2 * L - 1) / 7 + 0.02, 1.006); s.box(-1.45, 1.45, 1.1, 1.22, -L, L, C.green); return { skin: s };
}

function tanker() {
  const [s, L] = wagon('tank', 1.12), R = 1.4, y = 2.62, E = L - 0.75, ring = (k, r) => { const a = k / 24 * Math.PI * 2; return [Math.cos(a) * r, y + Math.sin(a) * r]; };
  for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * Math.PI * 2, out = [Math.cos(a), Math.sin(a), 0], [p, q] = [ring(k, R), ring(k + 1, R)], t = k === 0 || k === 23 || k === 11 || k === 12 ? C.orange : C.tank; s.quad([...p, -E], [...q, -E], [...q, E], [...p, E], t, out); for (const e of [-1, 1]) { const steps = [[R, 0], [R * 0.85, 0.28], [R * 0.5, 0.46], [0, 0.52]]; for (let i = 0; i < 3; i++) s.quad([...ring(k, steps[i][0]), e * (E + steps[i][1])], [...ring(k + 1, steps[i][0]), e * (E + steps[i][1])], [...ring(k + 1, steps[i + 1][0]), e * (E + steps[i + 1][1])], [...ring(k, steps[i + 1][0]), e * (E + steps[i + 1][1])], C.tank, [out[0] * 0.3, out[1] * 0.3, e]); } }
  // the sheet over it that keeps off the sun
  for (let k = 3; k < 9; k++) { const a = (k + 0.5) / 24 * Math.PI * 2; s.quad([...ring(k, R + 0.08), -E + 0.4], [...ring(k + 1, R + 0.08), -E + 0.4], [...ring(k + 1, R + 0.08), E - 0.4], [...ring(k, R + 0.08), E - 0.4], C.white, [Math.cos(a), Math.sin(a), 0]); }
  for (const e of [-1, 1]) { s.box(-1.05, 1.05, 1.12, 1.6, e * (E - 1.5) - 0.2, e * (E - 1.5) + 0.2, C.frame); for (const x of [-1, 1]) s.bar([x, 1.12, e * (L - 0.1)], [x, 2.1, e * (L - 0.1)], 0.03, C.yellow); s.box(-1, 1, 2.07, 2.13, e * (L - 0.1) - 0.03, e * (L - 0.1) + 0.03, C.yellow); }
  return { skin: s };
}

function flat() { const [s, L] = wagon('box', 1.16); for (let i = 0; i <= (coarse ? -1 : 9); i++) s.box(-1.25, 1.25, 1.0, 1.15, -L + 0.2 + i * (2 * L - 0.6) / 9, -L + 0.4 + i * (2 * L - 0.6) / 9, C.frame); for (const e of [-1, 1]) s.box(e * 1.2 - 0.12, e * 1.2 + 0.12, 0.55, 0.92, -2.6, 2.6, C.frame); return { skin: s }; }

/** A container `long` feet, white: the colour comes with the place. Its foot is at y = 1.17, its middle at z = 0. */
function container(long) {
  const s = new Heap(), L = long * 0.3048 / 2, y0 = 1.17, y1 = 1.17 + 2.6, X = 1.22, one = [1, 1, 1], dim = [0.8, 0.8, 0.8], n = coarse ? 1 : Math.round(L * 7);
  for (const e of [-1, 1]) {
    for (let i = 0; i < n; i++) { const w = (2 * L - 0.3) / n, z = -L + 0.15 + i * w, a = i % 2 ? 0.035 : 0, b = i % 2 ? 0 : 0.035; s.quad([(X - a) * e, y0 + 0.14, z], [(X - a) * e, y0 + 0.14, z + w], [(X - b) * e, y1 - 0.1, z + w], [(X - b) * e, y1 - 0.1, z], i % 2 ? dim : one, [e, 0, 0]); s.quad([(X - 0.04) * e, y0 + 0.14, z + w * 0.86], [(X + 0.002) * e, y0 + 0.14, z + w], [(X + 0.002) * e, y1 - 0.1, z + w], [(X - 0.04) * e, y1 - 0.1, z + w * 0.86], [0.6, 0.6, 0.6], [e, 0, 0.3]); }
    s.box(e > 0 ? X - 0.05 : -X - 0.01, e > 0 ? X + 0.01 : -X + 0.05, y0, y0 + 0.15, -L, L, dim); s.box(e > 0 ? X - 0.05 : -X - 0.01, e > 0 ? X + 0.01 : -X + 0.05, y1 - 0.1, y1, -L, L, dim);
    for (const z of [-L, L - 0.15]) s.box(e > 0 ? X - 0.12 : -X - 0.01, e > 0 ? X + 0.01 : -X + 0.12, y0, y1, z, z + 0.15, dim); s.quad([-X, y0, e * L], [X, y0, e * L], [X, y1, e * L], [-X, y1, e * L], one, [0, 0, e]); for (const x of [-0.75, -0.3, 0.3, 0.75]) s.box(x - 0.02, x + 0.02, y0 + 0.1, y1 - 0.1, e > 0 ? L : -L - 0.05, e > 0 ? L + 0.05 : -L, [0.7, 0.7, 0.7]);
  }
  s.quad([-X, y1, -L], [X, y1, -L], [X, y1, L], [-X, y1, L], one, [0, 1, 0]); return { skin: s };
}

/** The orange coach of the works trains that stood by the platform of vias 6 and 8. */
function coach() {
  const s = new Heap(), g = new Heap(), L = SIZE.coach[0] / 2 - 0.5, W = 1.42, O = tone(0xc85a1e), cream = tone(0xb9b08e);
  for (const e of [-1, 1]) {
    const holes = [-8.6, -4, -1.5, 1, 3.3, 5.6, 7.9]; let from = -L; const side = (z0, z1, y0, y1, t) => (t === 'glass' ? g : s).quad([W * e, y0, z0], [W * e, y0, z1], [W * e, y1, z1], [W * e, y1, z0], t === 'glass' ? C.black : t, [e, 0, 0]);
    for (const z of holes) { side(from, z, 1, 3.3, O); side(z, z + 1.25, 1, 2.05, O); side(z, z + 1.25, 2.05, 2.85, 'glass'); side(z, z + 1.25, 2.85, 3.3, O); from = z + 1.25; } side(from, L, 1, 3.3, O);
    s.quad([W * e, 3.3, -L], [W * e, 3.3, L], [1.1 * e, 3.72, L], [1.1 * e, 3.72, -L], cream, [e, 1, 0]); s.quad([1.1 * e, 3.72, -L], [1.1 * e, 3.72, L], [0, 3.9, L], [0, 3.9, -L], cream, [0, 1, 0]);
    s.quad([-W, 1, e * L], [W, 1, e * L], [W, 3.3, e * L], [-W, 3.3, e * L], O, [0, 0, e]); s.quad([-W, 3.3, e * L], [W, 3.3, e * L], [1.1, 3.72, e * L], [-1.1, 3.72, e * L], O, [0, 0, e]); s.box(-0.5, 0.5, 1.1, 3.1, Math.min(e * L, e * (L + 0.2)), Math.max(e * L, e * (L + 0.2)), C.black); s.buffers(e * L, e); s.bogie(e * SIZE.coach[1] / 2);
  }
  s.box(-1.35, 1.35, 0.85, 1, -L, L, C.dark); s.box(-1.1, 1.1, 0.4, 0.85, -2.5, 1.5, C.dark); return { skin: s, glass: g };
}

/** { skin, glass, inside }: geometries, the last two may be missing; `lean(y)`: z of the face of a cab. `far`: the skin as it is seen from 150 m on. */
export function shape(kind, far = false) {
  coarse = far; try { return whole(kind); } finally { coarse = false; }
}
function whole(kind) {
  const half = (SIZE[kind]?.[1] ?? 0) / 2, off = SIZE[kind]?.[2] ?? 0;
  const m = { a447: () => carriage(kind, { ...U447, doors: [-5.2, 1.7, 8.6], roofs: [[-7.6, -2.6], [-1.6, 4.4]], arm: 9.2, bogies: [-half, half] }), b447: () => carriage(kind, { ...U447, doors: [-7.6, 0, 7.6], roofs: [[-9.5, -5], [4.5, 9]], bogies: [-half, half] }),
    a449: () => carriage(kind, { ...U449, doors: [1.2], roofs: [[-5, -1], [1, 8]], bogies: [off - half, off + half] }), b449: () => carriage(kind, { ...U449, doors: [-3.4], roofs: [[-7, -3], [3.6, 7.6]], arm: 0.4, bogies: [half] }),
    loco: engine, grain: () => hopper(kind), coal: () => hopper(kind), coil, tank: tanker, box: flat, can40: () => container(40), can20: () => container(20), coach }[kind]();
  return { skin: m.skin.geometry(), glass: m.glass?.geometry() || null, inside: m.inside?.geometry() || null, lean: m.lean };
}

/** Paint with the dirt of the line: soot from above, brown dust from the brakes below. */
export function paint(more = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide, ...more });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { float run = noise2(vec2(vP.z * 3.1, vP.y * .35)) * .6 + noise2(vec2(vP.z * 11., vP.y * .8)) * .4, blot = noise2(vP.zy * 1.3 + vP.x);
        diffuseColor.rgb *= 1. - .22 * smoothstep(.5, .95, run) * smoothstep(.2, .7, blot);
        float low = smoothstep(1.75, .9, vP.y + .35 * (run - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55 + vec3(.045, .032, .022), low * .75);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .62 + vec3(.012), smoothstep(3.55, 3.9, vP.y) * (.45 + .5 * blot)); }`);
  };
  return m;
}

/** Many small pictures out of one canvas, each laid somewhere on a vehicle. */
export class Decals {
  constructor(canvas, most, material) {
    this.map = new THREE.CanvasTexture(canvas); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8;
    const g = new THREE.PlaneGeometry(1, 1), m = material({ map: this.map, transparent: true, alphaTest: 0.04, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }); this.cells = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute('cell', this.cells);
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 cell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = cell.xy + uv * cell.zw;'); };
    this.mesh = new THREE.InstancedMesh(g, m, most); this.mesh.frustumCulled = false; this.mesh.count = 0; this.m = new THREE.Matrix4();
  }
  put(car, local, cell) { const i = this.mesh.count; if (i === this.cells.count) return; this.mesh.setMatrixAt(i, this.m.multiplyMatrices(car, local)); this.cells.setXYZW(i, ...cell); this.mesh.count++; }
  sent() { this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = this.cells.needsUpdate = true; }
}
/** Where a picture lies: on a side (e 1 or -1) with its middle at y, z, or on a face looking to -z. */
export const onSide = (e, y, z, wide, high, x = 1.485) => new THREE.Matrix4().makeRotationY(e * Math.PI / 2).multiply(new THREE.Matrix4().makeScale(wide, high, 1)).setPosition(x * e, y, z);
export const onFace = (x, y, z, wide, high, back = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-back, Math.PI, 0, 'YXZ')).multiply(new THREE.Matrix4().makeScale(wide, high, 1)).setPosition(x, y, z);

/** The words of the railway and graffiti, painted once. */
export function paintMarks() {
  const c = document.createElement('canvas'), S = 2048; c.width = c.height = S; const k = c.getContext('2d'), cells = {}, tags = [], pieces = [];
  let x = 0, y = 0, row = 0; const room = (w, h, draw) => { if (x + w > S) { x = 0; y += row; row = 0; } k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.translate(x, y); draw(w, h); k.restore(); const cell = [(x + 1) / S, 1 - (y + h - 1) / S, (w - 2) / S, (h - 2) / S]; x += w; row = Math.max(row, h); return cell; };
  const words = (t, font, colour, w, h) => { k.font = font; k.fillStyle = colour; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t, w / 2, h / 2 + 2, w - 6); };
  cells.R = room(256, 256, (w, h) => words('R', '900 270px "Arial Black", Arial, sans-serif', '#f3f3ee', w, h));
  cells.rodalies = room(512, 160, (w, h) => { k.fillStyle = '#ec7420'; k.fillRect(8, 8, 144, 144); k.textAlign = 'left'; k.textBaseline = 'alphabetic'; k.fillStyle = '#fff'; k.font = '900 130px "Arial Black", Arial'; k.fillText('R', 28, 128, 108); k.fillStyle = '#2b2b2d'; k.font = '700 78px Arial, sans-serif'; k.fillText('Rodalies', 170, 82, 330); k.font = '400 44px Arial, sans-serif'; k.fillText('de Catalunya', 172, 134, 320); });
  cells.renfe = room(512, 160, (w, h) => words('renfe', 'italic 700 150px "Trebuchet MS", Verdana, sans-serif', '#7d2255', w, h)); cells.white = room(512, 160, (w, h) => words('renfe', 'italic 700 150px "Trebuchet MS", Verdana, sans-serif', '#eceae4', w, h));
  cells.goods = room(512, 100, (w, h) => words('Mercancías', '400 78px "Trebuchet MS", Verdana, sans-serif', '#c9c9c4', w, h)); for (let i = 0; i < 6; i++) cells[`n447${i}`] = room(200, 70, (w, h) => words(`${[199, 245, 87, 163, 122, 58][i]}M`, '700 56px Arial', '#2e2f31', w, h)); for (let i = 0; i < 4; i++) cells[`n253${i}`] = room(300, 70, (w, h) => words(`253 0${[14, 38, 41, 72][i]}`, '700 52px Arial', '#2a2a2a', w, h));
  let seed = 9; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (l) => l[Math.floor(dice() * l.length)];
  const inks = [['#29b6d8', '#0d4f9e', '#f4f6f2'], ['#f04f8a', '#7a1f8c', '#ffe45c'], ['#8fdc3a', '#137a49', '#101010'], ['#ffb01f', '#e2401c', '#fff3d2'], ['#d9dde0', '#8a9298', '#1b1b1f'], ['#b04be0', '#2a2f9c', '#7df0e2'], ['#ff6b4a', '#a01432', '#f5f5f5']];
  const letters = (t, w, h, fat) => { // each letter turned and pushed a little, one over the next
    const [a, b, edge] = pick(inks), n = t.length, step = (w - 60) / n; k.lineJoin = 'round'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = `900 ${Math.min(h * 0.92, step * 1.55)}px "Arial Black", Impact, sans-serif`;
    if (fat) { k.fillStyle = b; k.globalAlpha = 0.75; for (let i = 0; i < 11; i++) { k.beginPath(); k.ellipse(dice() * w, h * (0.3 + dice() * 0.45), 34 + dice() * 60, 20 + dice() * 26, 0, 0, 7); k.fill(); } k.globalAlpha = 1; }
    const place = [...t].map((q, i) => [q, 30 + step * (i + 0.5), h / 2 + (dice() - 0.5) * h * 0.12, (dice() - 0.5) * 0.34, 0.95 + dice() * 0.2]), each = (f) => place.forEach(([q, px, py, r, z]) => { k.save(); k.translate(px, py); k.rotate(r); k.transform(z * 1.12, 0, -0.16, z, 0, 0); f(q); k.restore(); });
    each((q) => { k.strokeStyle = edge; k.lineWidth = h * 0.13; k.strokeText(q, 5, 6); }); each((q) => { k.strokeStyle = '#111116'; k.lineWidth = h * 0.075; k.strokeText(q, 0, 0); const g = k.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0.2, a); g.addColorStop(0.8, b); k.fillStyle = g; k.fillText(q, 0, 0); k.strokeStyle = 'rgba(255,255,255,.75)'; k.lineWidth = 3; k.setLineDash([h * 0.12, h * 0.6]); k.strokeText(q, -3, -4); k.setLineDash([]); });
    k.globalAlpha = 0.6; for (let i = 0; i < 26; i++) { k.fillStyle = pick([a, b, edge]); k.beginPath(); k.arc(dice() * w, dice() * h, 1 + dice() * 5, 0, 7); k.fill(); } k.globalAlpha = 1;
  };
  x = 0; y += row; row = 0; for (const t of ['SALOK', 'TRAMUS', 'ONADA', 'GARBÍ', 'VERMUT', 'XOCS', 'MISTRAL', 'PLATJA']) pieces.push(room(1024, 190, (w, h) => letters(t, w, h, true)));
  for (const t of ['NIT', 'KALIU', 'BRISA', 'ROC', 'SERP', 'LLAMP', 'ZEL', 'DRAC']) tags.push(room(256, 128, (w, h) => { if (dice() < 0.4) { letters(t, w, h, false); return; } k.strokeStyle = pick(['#17181b', '#1fae8c', '#b3202c', '#2743a8', '#e9e9e4']); k.fillStyle = k.strokeStyle; k.font = `italic 700 ${h * 0.62}px "Marker Felt", "Comic Sans MS", cursive`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.translate(w / 2, h / 2); k.rotate(-0.1); k.fillText(t, 0, 0, w - 30); k.lineWidth = 5; k.lineCap = 'round'; k.beginPath(); k.moveTo(-w * 0.36, h * 0.3); k.quadraticCurveTo(0, h * (0.2 + dice() * 0.3), w * 0.4, h * 0.2); k.stroke(); }));
  return { canvas: c, cells, tags, pieces };
}

/** The boards with the destination, one row of lamps for every pair of line and town. */
export function paintBoards(list) {
  const H = 64, W = 512, c = document.createElement('canvas'); c.width = W; c.height = THREE.MathUtils.ceilPowerOfTwo(list.length * H); const k = c.getContext('2d'), cells = new Map();
  list.forEach((t, i) => { k.fillStyle = '#0b0b0a'; k.fillRect(0, i * H, W, H); k.fillStyle = '#ffa21c'; k.font = '700 46px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t.toUpperCase(), W / 2, i * H + H / 2 + 2, W - 20); k.fillStyle = 'rgba(8,8,7,.55)'; for (let x = 0; x < W; x += 4) k.fillRect(x, i * H, 1, H); for (let y = 0; y < H; y += 4) k.fillRect(0, i * H + y, W, 1); cells.set(t, [0, 1 - (i + 1) * H / c.height, 1, H / c.height]); });
  return { canvas: c, cells };
}
