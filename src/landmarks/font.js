import * as THREE from 'three';
import { Front, Letters, Yard, skin } from '../fronts/core.js';
import { makePlants } from '../city/plants.js';
import { makeVerdaguer } from './verdaguer.js';

/**
 * What stands on the Plaça de la Font: the steps of the town hall with their lamps and planters, the wall and gate of the alley beside it, the ways down to
 * the car park with their lift, the awnings of the terraces, lamps, benches and posts. Its paving is scripts/ground/font_ground.py.
 * Metres along the square from the town hall (s) and to its right hand (t), or along the front of the town hall (s) and out of it (t); heights over the sea.
 * Measured: levels of steps, ramps and roofs (LiDAR), edges and feet (panoramas, 0.1 to 0.3 m), awnings (orthophoto, 0.3 m).
 * Guessed: the ornament of the great lamps, benches beyond s 70 (0.5 m), what lies under the lintels of the ramps, the south end of the steps.
 */
const FONT = [[2, -105.5], [124, -27]], HALL = [[-14.5, -80], [11.28, -127.14]], TAU = Math.PI * 2;
const spot = ([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return (s, t) => [a[0] + d[0] * s - d[1] * t, a[1] + d[1] * s + d[0] * t]; };
const F = spot(FONT), H = spot(HALL), paint = (m, t, wear = 0.2) => skin({ m, t, wear });
const M = {
  step: paint('stucco_old', [172, 166, 154], 0.4), slabs: paint('ashlar', [164, 160, 150], 0.35), block: paint('stucco_rough', [206, 198, 180], 0.25), iron: paint('metal_painted', [64, 68, 72], 0.2), black: paint('metal_painted', [40, 42, 44], 0.2),
  pane: paint('panel', [214, 206, 180], 0), cream: paint('stucco_old', [222, 196, 164], 0.3), plinth: paint('concrete', [146, 142, 134], 0.4), gold: paint('metal_painted', [178, 150, 84], 0.2), tan: paint('travertine', [204, 176, 132], 0.25),
  floor: paint('concrete', [150, 142, 130], 0.5), dark: paint('plain', [22, 23, 25], 0), wood: paint('wood_painted', [226, 220, 206], 0.2), roller: paint('panel', [214, 208, 194], 0.1), board: paint('wood_varnished', [124, 76, 48], 0.3), steel: paint('metal_brushed', [168, 172, 174], 0.1),
  green: paint('panel', [52, 78, 66], 0.1), pot: paint('metal_painted', [58, 58, 58], 0.3), clay: paint('stucco_smooth', [178, 98, 66], 0.2), tread: paint('ashlar', [176, 156, 126], 0.4), roof: paint('concrete', [170, 158, 142], 0.4),
};
const CLOTH = { brown: paint('fabric', [100, 70, 53], 0), navy: paint('fabric', [44, 46, 54], 0), white: paint('fabric', [226, 218, 200], 0), grey: paint('fabric', [176, 170, 160], 0), bottle: paint('fabric', [44, 84, 62], 0) };

class Site {
  constructor(fine) { this.fine = fine; this.yard = new Yard(); this.f = this.front(...FONT); this.h = this.front(...HALL); }
  front(a, b) { return new Front(this.yard, a, b, 0, this.fine); }
  build(materials, letters) { const g = this.yard.build(materials, letters); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return g; }
}
const lathe = (f, line, x, h, o, s, n) => f.add(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), f.fine ? n : Math.max(5, n >> 2)), x, h, o, s);
/** A round bar through points [x, h, o]. */
const tube = (f, points, r, s, n = 14) => f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), f.fine ? n : 3, r, f.fine ? 6 : 3), 0, 0, 0, s);
/** A block with its back as well: the one of the fronts leaves it out. */
const block = (f, x0, x1, h0, h1, o0, o1, s, skip = '') => { f.box(x0, x1, h0, h1, o0, o1, s, skip); f.quad([x1, h0, o0], [x0, h0, o0], [x0, h1, o0], [x1, h1, o0], s, [0, 0, -1]); };

// ---------------------------------------------------------------- the steps
const LANDING = 48.755, RISE = [48.755, 48.605, 48.465, 48.33, 48.2], TREAD = 0.31, WING = 2.15, MID = 29.05, REACH = 10.05, ROUND = 2.2, SOUTH = 3.2, NORTH = 54;
/** Edge of a step, from the wall round the middle and back to the wall: [s, t]. */
function edge(i, over = 0, n = 10) {
  const k = i * TREAD + over, r = ROUND + k, c = REACH - ROUND, side = [];
  for (let j = 0; j <= n; j++) { const a = j / n * Math.PI / 2, t = 2.1 + r * Math.sin(a); if (t > WING + k) side.push([c + r * Math.cos(a), t]); }
  const foot = c + Math.sqrt(r * r - (WING + k - 2.1) ** 2);
  return [[SOUTH - k, 0], [SOUTH - k, WING + k], [MID - foot, WING + k], ...side.map(([u, t]) => [MID - u, t]), ...side.reverse().map(([u, t]) => [MID + u, t]), [MID + foot, WING + k], [NORTH, WING + k], [NORTH, 0]];
}
const LAMPS = [[23.6, 4.3], [34.4, 4.3]], POTS = [[18.35, 1.95], [39.75, 1.95]];
function steps(k) {
  const f = k.h, n = k.fine ? 12 : 4;
  RISE.forEach((h, i) => {
    const line = edge(i, 0, n), lip = k.fine ? edge(i, -0.035, n) : line, v = line.map(([x, o]) => new THREE.Vector2(x, o));
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) f.tri(...t.map((q) => [v[q].x, h, v[q].y]), i ? M.step : M.slabs, [0, 1, 0]);
    for (let j = 0; j + 1 < line.length; j++) {
      const [a, b] = [line[j], line[j + 1]], [c, d] = [lip[j], lip[j + 1]], hint = [-(b[1] - a[1]), 0, b[0] - a[0]], low = i === RISE.length - 1 ? 47.7 : RISE[i + 1] - 0.02;
      if (!k.fine) { f.quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], M.step, hint); continue; }
      f.quad([a[0], h - 0.055, a[1]], [b[0], h - 0.055, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], M.step, hint);
      f.quad([c[0], h - 0.055, c[1]], [d[0], h - 0.055, d[1]], [b[0], h - 0.055, b[1]], [a[0], h - 0.055, a[1]], M.step, [0, -1, 0]);
      f.quad([c[0], low, c[1]], [d[0], low, d[1]], [d[0], h - 0.055, d[1]], [c[0], h - 0.055, c[1]], M.step, hint);
    }
  });
  for (const [s, t] of LAMPS) { block(f, s - 0.58, s + 0.58, 47.7, 48.82, t - 0.6, t + 0.78, M.block); block(f, s - 0.63, s + 0.63, 48.82, 48.92, t - 0.65, t + 0.83, M.block); greatLamp(f, s, 48.92, t); }
  for (const [s, t] of POTS) {
    block(f, s - 0.55, s + 0.55, 47.7, 48.84, t - 0.7, t + 1.15, M.block); block(f, s - 0.6, s + 0.6, 48.84, 48.95, t - 0.75, t + 1.2, M.block);
    for (let i = 0; i < 4; i++) f.add(new THREE.SphereGeometry(0.07, k.fine ? 8 : 4, k.fine ? 6 : 3), s + Math.cos(i * TAU / 4 + 0.8) * 0.24, 49.01, t + Math.sin(i * TAU / 4 + 0.8) * 0.24, M.pot);
    lathe(f, [[0.02, 0.08], [0.24, 0.08], [0.42, 0.18], [0.58, 0.38], [0.64, 0.42], [0.66, 0.46], [0.6, 0.47], [0.55, 0.4], [0, 0.4]], s, 48.97, t, M.pot, 28);
    lathe(f, [[0.032, 0.4], [0.026, 1.15]], s, 48.97, t, paint('wood_old', [96, 78, 58]), 8);
  }
}

/** Cast iron, 5.3 m: a drum, a bell of leaves, a vase, the shaft, four arms and five lanterns. */
function greatLamp(f, x, y, o) {
  lathe(f, [[0.46, 0], [0.46, 0.08], [0.42, 0.12], [0.4, 0.62], [0.44, 0.66], [0.45, 0.72], [0.36, 0.78], [0.35, 0.86], [0.3, 0.92], [0.25, 1.1], [0.2, 1.32], [0.21, 1.42], [0.25, 1.46], [0.24, 1.52], [0.15, 1.58], [0.14, 1.66], [0.2, 1.74], [0.215, 1.84], [0.17, 1.95], [0.13, 2], [0.15, 2.05], [0.115, 2.1], [0.1, 2.95], [0.125, 3], [0.125, 3.06], [0.095, 3.1], [0.08, 3.55], [0.12, 3.6], [0.15, 3.68], [0.11, 3.78], [0.07, 3.86], [0.055, 4.25], [0.09, 4.3], [0.1, 4.36], [0.04, 4.4]], x, y, o, M.iron, 24);
  if (f.fine) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, c = Math.cos(a), s = Math.sin(a); tube(f, [[x + c * 0.415, y + 0.14, o + s * 0.415], [x + c * 0.4, y + 0.6, o + s * 0.4]], 0.017, M.iron, 1); if (i % 2) tube(f, [[x + c * 0.31, y + 0.9, o + s * 0.31], [x + c * 0.25, y + 1.12, o + s * 0.25], [x + c * 0.24, y + 1.4, o + s * 0.24]], 0.03, M.iron, 5); }
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) / 4 * TAU, c = Math.cos(a), s = Math.sin(a), P = (r, h) => [x + c * r, y + h, o + s * r];
    tube(f, [P(0.09, 3.7), P(0.22, 3.52), P(0.42, 3.5), P(0.58, 3.62), P(0.6, 3.8)], 0.026, M.iron, 12);
    if (f.fine) { tube(f, [P(0.1, 3.38), P(0.24, 3.36), P(0.33, 3.46), P(0.27, 3.55), P(0.2, 3.5)], 0.016, M.iron, 10); tube(f, [P(0.58, 3.64), P(0.68, 3.56), P(0.72, 3.66), P(0.66, 3.72)], 0.013, M.iron, 8); }
    lantern(f, ...P(0.6, 3.8));
  }
  lantern(f, x, y + 4.4, o, 1.12);
}
function lantern(f, x, y, o, k = 1) {
  const n = 6, ring = (r, h) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU) * r * k, y + h * k, o + Math.sin(i / n * TAU) * r * k]), a = ring(0.115, 0.06), b = ring(0.2, 0.44);
  lathe(f, [[0.03, -0.02], [0.07, 0], [0.12, 0.04], [0.12, 0.065], [0, 0.065]].map(([r, h]) => [r * k, h * k]), x, y, o, M.iron, 12);
  for (let i = 0; i < n; i++) { f.quad(a[i], a[i + 1], b[i + 1], b[i], M.pane, [Math.cos((i + 0.5) / n * TAU), 0, Math.sin((i + 0.5) / n * TAU)]); if (f.fine) tube(f, [a[i], b[i]], 0.011, M.iron, 1); }
  lathe(f, [[0.215, 0.43], [0.225, 0.46], [0.2, 0.5], [0.13, 0.58], [0.1, 0.6], [0.1, 0.64], [0.05, 0.68], [0.03, 0.72], [0.04, 0.75], [0, 0.8]].map(([r, h]) => [r * k, h * k]), x, y, o, M.iron, 12);
}

// ---------------------------------------------------------------- the alley beside the town hall
function gate(k) {
  const f = k.front(H(-0.4, 10.95), H(-0.4, 0)), L = f.len, G = L - 2.9, top = 51.95;
  block(f, -0.3, G, 47.8, top, -0.3, 0, M.cream); f.box(-0.3, G, 47.8, 48.72, 0, 0.03, M.plinth); block(f, -0.3, G + 0.02, top, top + 0.07, -0.34, 0.05, M.plinth);
  f.quad([-0.3, 51.62, -0.3], [G, 51.62, -0.3], [G, 51.62, -6.4], [-0.3, 51.62, -6.4], M.roof, [0, 1, 0]); f.quad([G, 47.8, -0.3], [G, 47.8, -6.4], [G, 51.62, -6.4], [G, 51.62, -0.3], M.cream, [1, 0, 0]);
  block(f, G - 3, L - 0.1, 50.9, 51.05, 0.02, 0.14, M.black);
  for (const x of [G + 0.04, L - 0.14]) block(f, x - 0.04, x + 0.04, 48.1, 51.95, -0.06, 0.04, M.black);
  block(f, G, L - 0.1, 48.18, 48.28, -0.05, 0.03, M.black); block(f, G, L - 0.1, 49.75, 49.8, -0.05, 0.03, M.black); block(f, G, L - 0.1, 51.88, 51.95, -0.06, 0.04, M.black);
  const W = L - 0.14 - G;
  if (!k.fine) { f.quad([G, 48.2, 0], [L, 48.2, 0], [L, 49.75, 0], [G, 49.75, 0], M.black, [0, 0, 1]); f.quad([G, 51.05, 0], [L, 51.05, 0], [L, 51.9, 0], [G, 51.9, 0], M.gold, [0, 0, 1]); return; }
  // the lower half a close net, bars above it, three gilt panels with a cross
  for (let i = 1; i < 26; i++) block(f, G + W * i / 26 - 0.012, G + W * i / 26 + 0.012, 48.28, 49.75, -0.02, 0, M.black, 'tb');
  for (let i = 1; i < 15; i++) block(f, G, L - 0.14, 48.28 + i * 0.098 - 0.012, 48.28 + i * 0.098 + 0.012, -0.02, 0, M.black, 'lr');
  for (let i = 1; i < 12; i++) block(f, G + W * i / 12 - 0.011, G + W * i / 12 + 0.011, 49.8, 50.9, -0.02, 0, M.black, 'tb');
  for (let i = 0; i < 3; i++) {
    const a = G + 0.08 + W * i / 3, b = a + W / 3 - 0.08, P = (x, h) => [a + (b - a) * x, 51.08 + 0.78 * h];
    f.quad([...P(0, 0), -0.02], [...P(1, 0), -0.02], [...P(1, 1), -0.02], [...P(0, 1), -0.02], M.gold, [0, 0, 1]);
    for (const [u, v] of [[[0, 0], [1, 1]], [[0, 1], [1, 0]]]) tube(f, [[...P(...u), 0], [...P(...v), 0]], 0.014, M.black, 1);
    for (const [u, v] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) tube(f, [[...P(...u), 0], [...P(...v), 0]], 0.018, M.black, 1);
  }
  // hoops for bicycles, the sign over them
  for (const x of [1.4, 2.4, 3.4]) tube(f, [[x - 0.35, 48.1, 0.9], [x - 0.35, 48.85, 0.9], [x, 48.95, 0.9], [x + 0.35, 48.85, 0.9], [x + 0.35, 48.1, 0.9]], 0.024, M.steel, 16);
  tube(f, [[0.8, 48.1, 0.6], [0.8, 50.7, 0.6]], 0.03, M.steel, 1); block(f, 0.62, 0.98, 50.2, 50.7, 0.63, 0.65, paint('panel', [44, 92, 160])); f.text('P', 0.68, 0.92, 50.26, 50.64, 0.655, [240, 240, 240]);
}

// ---------------------------------------------------------------- ways down to the car park
const HOLES = [[23.3, -8.95, 27.55, -7.1], [104.4, -8.6, 108.9, -7.35], [118.7, -11.55, 136.4, -8.3], [118.7, 8.25, 137.4, 11.75]];
/** Walls round a hole, their top a little over the square; `open` is the end where one goes in (0: low s, 1: high s). */
function rim(k, [s0, t0, s1, t1], open, w, high, deep, y, rail) {
  const f = k.f, n = k.fine ? Math.ceil((s1 - s0) / 1.8) : 3;
  const run = (t, u) => { for (let i = 0; i < n; i++) {
    const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, A = y(a, t) + high, B = y(b, t) + high;
    for (const [o, out] of [[t, -1], [u, 1]]) f.quad([a, deep, o], [b, deep, o], [b, B, o], [a, A, o], M.tan, [0, 0, out]);
    f.quad([a, A, t], [b, B, t], [b, B, u], [a, A, u], M.tan, [0, 1, 0]);
    if (rail) { const m = (t + u) / 2; f.quad([a, A + rail - 0.05, m - 0.03], [b, B + rail - 0.05, m - 0.03], [b, B + rail, m - 0.03], [a, A + rail, m - 0.03], M.black, [0, 0, -1]); f.quad([a, A + rail - 0.05, m + 0.03], [b, B + rail - 0.05, m + 0.03], [b, B + rail, m + 0.03], [a, A + rail, m + 0.03], M.black, [0, 0, 1]); f.quad([a, A + rail, m - 0.03], [b, B + rail, m - 0.03], [b, B + rail, m + 0.03], [a, A + rail, m + 0.03], M.black, [0, 1, 0]); block(f, a + 0.1, a + 0.15, A - 0.03, A + rail - 0.04, m - 0.02, m + 0.02, M.black, 'tb'); }
  } for (const [x, q] of [[s0, -1], [s1, 1]]) { const Y = y(x, t) + high; f.quad([x, deep, t], [x, deep, u], [x, Y, u], [x, Y, t], M.tan, [q, 0, 0]); } };
  run(t0, t0 + w); run(t1 - w, t1);
  const [a, b] = open ? [s0, s0 + w] : [s1 - w, s1], Y = y(a, t0) + high; block(f, a, b, deep, Y, t0 + w, t1 - w, M.tan);
  if (rail) block(f, (a + b) / 2 - 0.03, (a + b) / 2 + 0.03, Y + rail - 0.05, Y + rail, t0 + w / 2, t1 - w / 2, M.black);
}
/** `down`: s where it starts, s where it ends, and both levels. */
function stairs(k, hole, open, w, y, [a, b, ya, yb]) {
  const f = k.f, [, t0, , t1] = hole, n = 14, [u, v] = [t0 + w, t1 - w];
  rim(k, hole, open, w, 0.18, yb - 0.3, y, 0.85);
  for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n, h = ya + (yb - ya) * (i + 1) / n, up = ya + (yb - ya) * i / n; f.quad([p, h, u], [q, h, u], [q, h, v], [p, h, v], M.tread, [0, 1, 0]); f.quad([p, h, u], [p, h, v], [p, up, v], [p, up, u], M.tread, [Math.sign(b - a), 0, 0]); }
  const end = open ? hole[0] + w : hole[2] - w; f.quad([b, yb, u], [end, yb, u], [end, yb, v], [b, yb, v], M.dark, [0, 1, 0]);
}
/** The way down for cars, open to the road; levels of its floor from the LiDAR. */
function ramp(k, hole, y, [low, high], words) {
  const f = k.f, [s0, t0, s1, t1] = hole, w = 0.28, u = t0 + w, v = t1 - w, n = 8, floor = (s) => low + (high - low) * Math.min(1, (s - s0) / (s1 - s0 - 0.4));
  rim(k, hole, 1, w, 0.85, low - 0.4, y, 0.3);
  for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n; f.quad([a, floor(a), u], [b, floor(b), u], [b, i === n - 1 ? y(s1, (u + v) / 2) + 0.01 : floor(b), v], [a, floor(a), v], M.floor, [0, 1, 0]); }
  for (const [o, q] of [[u, 1], [v, -1]]) for (let i = 0; i < (k.fine ? 22 : 0); i++) { const a = s1 - 0.6 - i * 0.45; block(f, a - 0.45, a, floor(a) - 0.1, floor(a) + 0.2, Math.min(o, o + q * 0.13), Math.max(o, o + q * 0.13), i < 9 && i % 2 ? M.wood : M.dark); }
  // the lintel, its signs, what is dark behind it
  const g = s0 + 5.1, h = floor(g) + 2.25, wall = k.front(F(g, v), F(g, u)), W = wall.len, Y = y(g, t0) + 0.85;
  block(wall, 0, W, h, Y, -0.3, 0, M.tan); wall.quad([0, low - 0.2, -4.5], [W, low - 0.2, -4.5], [W, Y, -4.5], [0, Y, -4.5], M.dark, [0, 0, 1]); f.quad([s0, Y, u], [g, Y, u], [g, Y, v], [s0, Y, v], M.roof, [0, 1, 0]);
  for (const o of [u, v]) f.quad([s0, low - 0.2, o + (o === u ? 0.01 : -0.01)], [g - 0.3, low - 0.2, o + (o === u ? 0.01 : -0.01)], [g - 0.3, h, o + (o === u ? 0.01 : -0.01)], [s0, h, o + (o === u ? 0.01 : -0.01)], M.dark, [0, 0, o === u ? 1 : -1]);
  const m = (h + Y) / 2; words.forEach(([text, x], i) => { const disc = (r, o, s) => wall.add(new THREE.CircleGeometry(r, k.fine ? 24 : 8), x * W, m, o, s); disc(0.24, 0.02, paint('panel', [186, 40, 34], 0)); disc(0.185, 0.026, paint('panel', [238, 236, 230], 0)); if (k.fine) wall.text(text, x * W - 0.13, x * W + 0.13, m - 0.1, m + 0.1, 0.035, [30, 30, 32]); });
  block(wall, W * 0.4, W * 0.62, m - 0.12, m + 0.12, 0, 0.03, paint('panel', [52, 96, 168], 0));
  for (let i = 0; i < 10; i++) block(wall, W * i / 10, W * (i + 1) / 10, floor(g) + 0.95, floor(g) + 1.03, 0.1, 0.14, paint('panel', i % 2 ? [186, 44, 36] : [236, 234, 228], 0));
}
function lift(k, y) {
  const f = k.f, [s0, s1, t0, t1] = [133.6, 136.4, -7.95, -5.8], a = y(135, -6) - 0.2, b = a + 4.25, g = [150, 190, 180];
  for (const s of [s0, s1]) for (const t of [t0, t1]) block(f, s - 0.04, s + 0.04, a, b, t - 0.04, t + 0.04, M.steel, 'tb');
  for (const h of [a + 0.3, a + 2.25, b]) { for (const t of [t0, t1]) block(f, s0, s1, h - 0.05, h + 0.02, t - 0.03, t + 0.03, M.steel); for (const s of [s0, s1]) block(f, s - 0.03, s + 0.03, h - 0.05, h + 0.02, t0, t1, M.steel); }
  for (const t of [t0, t1]) f.clear([s0, a, t], [s1, a, t], [s1, b, t], [s0, b, t], g); for (const s of [s0, s1]) f.clear([s, a, t0], [s, a, t1], [s, b, t1], [s, b, t0], g);
  block(f, s0 - 0.12, s1 + 0.3, b + 0.02, b + 0.09, t0 - 0.12, t1 + 0.12, paint('panel', [140, 168, 162], 0));
  block(f, s0 + 0.5, s1 - 0.5, a, a + 2.35, t0 + 0.35, t1 - 0.3, paint('metal_brushed', [120, 140, 138], 0.2)); block(f, s0 + 0.9, s1 - 0.9, a + 3.05, a + 3.5, t0 + 0.6, t1 - 0.7, M.black); block(f, s0 - 0.02, s0 + 0.02, a + 2.3, b - 0.1, t0 + 0.1, t1 - 0.1, paint('panel', [150, 110, 130], 0));
}

// ---------------------------------------------------------------- terraces
/** A row of posts under a cassette, its cloths drawn in: s0, s1, t, valance, name. */
const SHUT = [[39.4, 44.6, -8.3, 'brown', 'Can Peret'], [46, 50.1, -8.3, 'brown', 'EL CEIBO'], [51.6, 55.7, -8.3, 'brown', 'Turmell'], [57.1, 61.2, -8.4, 'grey', ''], [62.6, 66.7, -8.4, 'white', ''], [73.6, 77.6, -8.6, 'navy', ''], [79.1, 83.2, -8.6, 'navy', 'DONOSTI'], [84.6, 88.7, -8.6, 'navy', 'DONOSTI'],
  [100.8, 109.2, -10.8, 'white', ''], [35, 39.6, 9.1, 'white', 'DOMUM'], [40, 44.7, 9.1, 'navy', 'RESTAURANT Mistral'], [46.1, 50.5, 9.1, 'navy', 'Mistral PIZZERIA'], [68.1, 72.1, 8.95, 'white', ''], [73.8, 77.9, 8.95, 'white', '']];
/** Drawn out: s0, s1, near and far edge, ridge (t), cloth, name. */
const OPEN = [[51.7, 55.8, 5.9, 12.2, 9.1, 'white', 'FRANKFURT'], [57.3, 61.4, 6.2, 11.7, 9.1, 'grey', ''], [62.6, 66.7, 5.2, 12.8, 9.1, 'white', ''], [79.2, 83.2, 5.4, 11.8, 8.9, 'grey', ''], [84.7, 88.8, 5.4, 12, 8.9, 'grey', ''], [95.6, 99.8, 5.3, 12.2, 8.8, 'white', ''], [101.2, 105.6, 5.3, 12.2, 8.8, 'white', ''], [106.8, 111, 5.2, 12.2, 8.8, 'grey', ''], [111.1, 115.9, 5.2, 12.2, 8.8, 'grey', ''],
  [7.3, 10.2, -12.5, -9.3, -10.9, 'white', ''], [11, 21.8, -13, -8.9, -11, 'white', ''], [113.5, 118.2, -12.5, -7.4, -10.2, 'white', ''], [118.7, 123.8, -7.9, -4.7, -7.7, 'grey', ''], [124.2, 129, -7.9, -3.5, -7.7, 'grey', ''], [121.3, 126, 4.4, 7.7, 7.5, 'bottle', 'CAPPUCCINO']];
function post(f, s, t, y, h) {
  block(f, s - 0.05, s + 0.05, y, y + h, t - 0.05, t + 0.05, M.wood, 'tb');
  if (!f.fine) return;
  block(f, s - 0.05, s + 0.05, y, y + 0.1, t - 0.42, t + 0.42, M.wood); for (const q of [-1, 1]) tube(f, [[s, y + 0.08, t + q * 0.36], [s, y + 0.5, t + q * 0.04]], 0.028, M.wood, 1);
}
function valance(f, k, s0, s1, t, y, cloth, name, both) {
  f.quad([s0, y - 0.3, t], [s1, y - 0.3, t], [s1, y, t], [s0, y, t], cloth, [0, 0, 1]); f.quad([s0, y - 0.3, t], [s1, y - 0.3, t], [s1, y, t], [s0, y, t], cloth, [0, 0, -1]);
  if (!name || !k.fine) return;
  const ink = cloth === CLOTH.white || cloth === CLOTH.grey ? [44, 40, 38] : [228, 220, 204], L = Math.min(3.2, s1 - s0 - 0.6), m = (s0 + s1) / 2;
  if (both || t > 0) { const g = k.front(F(s1, t), F(s0, t)); g.text(name, m - s0 - L / 2, m - s0 + L / 2, y - 0.26, y - 0.05, 0.012, ink, /Peret|Turmell/.test(name) ? 'serif' : 'sans'); }
  if (both || t < 0) f.text(name, m - L / 2, m + L / 2, y - 0.26, y - 0.05, t + 0.012, ink, /Peret|Turmell/.test(name) ? 'serif' : 'sans');
}
function terrace(from, to) {
  return (k, y) => {
    const f = k.f;
    for (const [s0, s1, t, cloth, name] of SHUT) {
      if (s0 < from || s0 >= to) continue;
      const base = y((s0 + s1) / 2, t), h = base + 2.62;
      for (const s of [s0 + 0.15, s1 - 0.15]) { const g = y(s, t); post(f, s, t, g, h - g); if (k.fine) tube(f, [[s, h - 0.55, t], [s + (s < s1 - 1 ? 0.45 : -0.45), h - 0.06, t]], 0.03, M.wood, 1); }
      block(f, s0, s1, h - 0.06, h + 0.05, t - 0.05, t + 0.05, M.wood); block(f, s0 - 0.05, s1 + 0.05, h + 0.05, h + 0.22, t - 0.27, t + 0.27, M.roller);
      for (const q of [-1, 1]) valance(f, k, s0, s1, t + q * 0.29, h + 0.14, CLOTH[cloth], q === -Math.sign(t) || q === Math.sign(t) ? name : '', (q > 0) === (t < 0) || k.fine && q * t > 0);
    }
    for (const [s0, s1, a, b, m, cloth, name] of OPEN) {
      if (s0 < from || s0 >= to) continue;
      const base = y((s0 + s1) / 2, m), h = base + 2.85, c = CLOTH[cloth];
      for (const s of s1 - s0 > 7 ? [s0 + 0.1, (s0 + s1) / 2, s1 - 0.1] : [s0 + 0.1, s1 - 0.1]) { const g = y(s, m); post(f, s, m, g, h - g); for (const t of [a, b]) if (Math.abs(t - m) > 1) { const e = y(s, t); block(f, s - 0.03, s + 0.03, e, h - 0.42, t - 0.03, t + 0.03, M.wood, 'tb'); } }
      block(f, s0, s1, h - 0.02, h + 0.14, m - 0.16, m + 0.16, M.roller);
      for (const t of [a, b]) { if (Math.abs(t - m) < 1) continue; const e = h - 0.4; for (const way of [1, -1]) f.quad([s0, h + 0.02 + (way - 1) * 0.004, m], [s1, h + 0.02 + (way - 1) * 0.004, m], [s1, e + (way - 1) * 0.004, t], [s0, e + (way - 1) * 0.004, t], c, [0, way, 0]); valance(f, k, s0, s1, t, e + 0.02, c, (t === a) === (a > 0) ? name : '', true); }
    }
  };
}
const BENCHES = [[42.9, -4.4], [55.9, -4.5], [66.2, -4.4], [78.2, -4.5], [98.9, -4.6], [54.6, 4.3], [64, 4.1], [71.8, 4.3], [84.6, 4], [98.9, 4]];
function bench(f, s, t, y) {
  const q = t < 0 ? 1 : -1;   // they look to the middle
  for (let i = 0; i < 5; i++) block(f, s - 0.82, s + 0.82, y + 0.43, y + 0.46, t + q * (0.2 - i * 0.095) - 0.035, t + q * (0.2 - i * 0.095) + 0.035, M.board);
  for (let i = 0; i < 4; i++) block(f, s - 0.82, s + 0.82, y + 0.54 + i * 0.09, y + 0.61 + i * 0.09, t - q * (0.27 + i * 0.03) - 0.013, t - q * (0.27 + i * 0.03) + 0.013, M.board);
  for (const e of [-0.72, 0.72]) {
    const P = (o, h) => [s + e, y + h, t + q * o];
    tube(f, [P(0.3, 0), P(0.2, 0.1), P(0.24, 0.3), P(0.2, 0.42), P(-0.2, 0.41), P(-0.3, 0.6), P(-0.38, 0.9)], 0.022, M.black, 14); tube(f, [P(-0.36, 0), P(-0.26, 0.12), P(-0.24, 0.28), P(-0.16, 0.41)], 0.022, M.black, 8);
    if (f.fine) { tube(f, [P(-0.3, 0.64), P(0.1, 0.68), P(0.28, 0.62), P(0.26, 0.52), P(0.16, 0.54), P(0.18, 0.42)], 0.02, M.black, 14); tube(f, [P(0.2, 0.1), P(0, 0.22), P(-0.26, 0.12)], 0.015, M.black, 8); }
  }
}
/** One lantern on a cast-iron post, on a square foot of stone. */
const SMALL = [50.95, 67.9, 84.5, 101.1].flatMap((s) => [[s, -6.3], [s, 6.45]]);
function smallLamp(f, s, t, y) {
  block(f, s - 0.38, s + 0.38, y - 0.2, y + 0.16, t - 0.38, t + 0.38, M.block);
  lathe(f, [[0.2, 0], [0.2, 0.3], [0.17, 0.36], [0.13, 0.44], [0.14, 0.86], [0.17, 0.9], [0.1, 0.98], [0.085, 1.1], [0.07, 2.7], [0.09, 2.74], [0.06, 2.8], [0.06, 2.92], [0.12, 3.02], [0.13, 3.06], [0, 3.06]], s, y + 0.16, t, M.black, 16);
  lathe(f, [[0.12, 0], [0.19, 0.16], [0.2, 0.26], [0.17, 0.34]], s, y + 3.22, t, M.pane, 14); lathe(f, [[0.2, 0.3], [0.17, 0.38], [0.08, 0.46], [0.07, 0.5], [0.03, 0.56], [0, 0.64]], s, y + 3.22, t, M.black, 14);
}
const BINS = [[52.3, -7], [69.1, -7], [85.7, -7], [52.3, 7.2], [69.1, 7.2], [85.7, 7.2], [102.3, 7.2]];
function bin(f, s, t, y) { for (const e of [-0.24, 0.24]) block(f, s + e - 0.02, s + e + 0.02, y, y + 1.02, t - 0.02, t + 0.02, M.black, 'b'); lathe(f, [[0, 0.3], [0.17, 0.3], [0.2, 0.92], [0.215, 0.95], [0.18, 0.95], [0.16, 0.5], [0, 0.5]], s, y, t, M.black, 14); }
const GREAT = [[30.45, -6.35], [30.55, 6.75], [117.2, -6.1], [117.3, 6.4]], POSTS = [[143, -2.5], [143, 2.8], [142.9, 5.6], [141.5, 6.8], [140, 7.2], [140.8, 11.6], [142.5, -5.4], [141, -6.7]];
const GREENS = [[46.2, 11.1], [46.2, 12.6], [47.4, 11.8], [126.6, 4.9], [126.6, 6], [126.6, 7.1], [121, 4.6]];
const every = (list, make, from, to) => (k, y) => { for (const [s, t] of list) if (s >= from && s < to) make(k.f, s, t, y(s, t)); };
function great(k, y, from, to) { for (const [s, t] of GREAT) if (s >= from && s < to) { const h = y(s, t); lathe(k.f, [[0.66, -0.2], [0.66, 0.1], [0.62, 0.14], [0.56, 0.15], [0.56, 0.22], [0, 0.23]], s, h, t, M.block, 28); greatLamp(k.f, s, h + 0.22, t); } }
function foot(k, y) {
  const f = k.f;
  for (const [s, t] of POSTS) { const h = y(s, t); lathe(f, [[0.085, 0], [0.085, 0.92], [0.08, 0.94]], s, h, t, M.black, 14); lathe(f, [[0.088, 0.88], [0.088, 0.97], [0, 0.98]], s, h, t, M.steel, 14); }
  // hoops for bicycles, the sign of the car park
  for (let i = 0; i < 4; i++) { const s = 137.6 + i * 0.9, h = y(s, -4.8); tube(f, [[s, h, -5.4], [s, h + 0.75, -5.4], [s, h + 0.85, -4.9], [s, h + 0.75, -4.4], [s, h, -4.4]], 0.024, M.steel, 14); }
  const h = y(138.2, -8); tube(f, [[138.2, h, -8], [138.2, h + 4.7, -8]], 0.055, M.steel, 1); const g = k.front(F(138.27, -7.6), F(138.27, -8.4)); block(g, 0, 0.8, h + 3.5, h + 4.9, -0.14, 0, M.black); g.text('P', 0.12, 0.68, h + 3.85, h + 4.75, 0.012, [236, 236, 232]);
  for (const [s, t] of GREENS) if (s > 100) { const q = y(s, t); block(f, s - 0.5, s + 0.5, q, q + 0.75, t - 0.48, t + 0.48, M.green); }
}
const clay = (k, y) => { for (const [s, t] of GREENS) if (s < 100) lathe(k.f, [[0.3, 0], [0.42, 0.5], [0.45, 0.52], [0.45, 0.58], [0.38, 0.58], [0.36, 0.5], [0, 0.5]], s, y(s, t), t, M.clay, 18); };

/** [middle s, t, how far from it the full version is shown, what is built]: apart, so that each is hidden when houses cover it. */
const PARTS = [
  [1, -4, 62, [(k) => steps(k)]], [-4, 23, 45, [(k) => gate(k)]], [28, 0, 48, [(k, y) => great(k, y, 0, 60), (k, y) => stairs(k, HOLES[0], 0, 0.22, y, [23.3, 27.3, 47.95, 45.4])]],
  [14, -11, 38, [terrace(0, 30)]], [45, 0, 42, [terrace(30, 57), clay, every(BENCHES, bench, 0, 57), every(SMALL, smallLamp, 0, 57), every(BINS, bin, 0, 57)]], [66, 0, 42, [terrace(57, 78), every(BENCHES, bench, 57, 78), every(SMALL, smallLamp, 57, 78), every(BINS, bin, 57, 78)]],
  [88, 0, 42, [terrace(78, 100), every(BENCHES, bench, 78, 100), every(SMALL, smallLamp, 78, 100), every(BINS, bin, 78, 100)]], [110, 0, 48, [terrace(100, 140), every(SMALL, smallLamp, 100, 140), every(BINS, bin, 100, 140), (k, y) => great(k, y, 100, 140), (k, y) => stairs(k, HOLES[1], 1, 0.16, y, [108.9, 105, 47.25, 44.9])]],
  [127, -9, 42, [(k, y) => ramp(k, HOLES[2], y, [44.2, 47.2], [['20', 0.12], ['2.1', 0.8]]), lift]], [127, 9, 42, [(k, y) => ramp(k, HOLES[3], y, [43.6, 46.6], [['20', 0.86], ['2.1', 0.14]])]], [140, 0, 40, [foot]],
];

export function makeFont(ground, blocks, materials) {
  const group = new THREE.Group(), letters = new Letters(1024), y = (s, t) => { const p = F(s, t); return ground.top(...p); };
  group.name = 'font';
  const sites = PARTS.map(([s, t, reach, make]) => { const [near, far] = [true, false].map((fine) => { const k = new Site(fine); for (const m of make) m(k, y); const g = k.build(materials, letters); group.add(g); return g; }); near.visible = false; return { at: F(s, t), reach, near, far }; });

  // ---- what grows: flowers and a clipped ball in the bowls, shrubs of the terraces
  const bowl = (kind, lift, n, r, w, h) => { const list = []; for (const [s, t] of POTS) for (let i = 0; i < n; i++) { const a = i / n * TAU; list.push([kind, ...H(s + Math.cos(a) * r, t + Math.sin(a) * r), a * 3, w, h]); } return makePlants(list, [], { top: () => lift, at: () => lift }); };
  const plants = [bowl('begonia', 49.34, 6, 0.33, 0.75, 0.7), bowl('ball', 49.95, 1, 0, 1, 1), makePlants(GREENS.map(([s, t], i) => ['green', ...F(s, t), i, 0.62, 1]), [], { at: ground.at.bind(ground), top: (x, z) => ground.top(x, z) + 0.45 })];
  for (const p of plants) group.add(p);

  // ---- what the rider runs into
  const wall = (at, line, up) => { for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [at(...line[i]), at(...line[i + 1])]; blocks.add(a, b, Math.max(ground.at(...a), ground.at(...b)) + up); } };
  const round = (at, s, t, r, up) => wall(at, [[s - r, t - r], [s + r, t - r], [s + r, t + r], [s - r, t + r], [s - r, t - r]], up);
  wall(H, edge(4, 0, 6), 1.2); wall(H, [[-0.4, 0], [-0.4, 11]], 3);
  for (const [a, b, c, d] of HOLES) wall(F, [[a, b], [c, b], [c, d], [a, d], [a, b]], 1.2);
  wall(F, [[133.5, -8], [136.5, -8], [136.5, -5.7], [133.5, -5.7], [133.5, -8]], 3);
  for (const [s, t] of GREAT) round(F, s, t, 0.5, 3); for (const [s, t] of SMALL) round(F, s, t, 0.34, 3); for (const [s, t] of POSTS) round(F, s, t, 0.08, 1); for (const [s, t] of BINS) round(F, s, t, 0.2, 1); for (const [s, t] of GREENS) round(F, s, t, 0.45, 1);
  round(F, 138.4, 5.5, 0.72, 3);
  for (const [s, t] of BENCHES) wall(F, [[s - 0.8, t], [s + 0.8, t]], 0.9);
  for (const [s0, s1, t] of SHUT) for (const s of [s0 + 0.15, s1 - 0.15]) round(F, s, t, 0.07, 2.5);
  for (const [s0, s1, , , t] of OPEN) for (const s of [s0 + 0.1, s1 - 0.1]) round(F, s, t, 0.07, 2.5);

  const square = makeVerdaguer(ground, blocks, materials); group.add(square);        // Plaça Verdaguer, the next square
  /** The full version near by; tells whether something changed, for the shadows. */
  group.userData.update = ({ position: p }) => {
    let fresh = square.userData.update({ position: p }); for (const q of plants) q.userData.update({ position: p });
    for (const s of sites) { const near = Math.hypot(p.x - s.at[0], p.z - s.at[1]) < s.reach + (s.near.visible ? 6 : 0); if (near !== s.near.visible) { s.near.visible = near; s.far.visible = !near; fresh = true; } }
    return fresh;
  };
  return group;
}
