import * as THREE from 'three';
import { NOISE } from '../ground.js';
import { CATHEDRAL } from '../seu.js';
import { Front } from '../fronts/core.js';
import { unpack } from './figure.js';
import { Kit, LEVEL, SKIN, circle, hash, place, plan } from './cathedral_kit.js';
import { MAKERS } from './cathedral_parts.js';

/**
 * The cathedral with the great steps before it. `levelSteps` comes before the paving is made, `makeCathedral` after everything that stands on the ground.
 * The statues are baked by `scripts/cathedral_figures.mjs`. Sources and measuring tools: local/landmarks/cathedral.
 */

// ---------------------------------------------------------------- the steps
// `d` runs up the steps from the edge of the lowest one, `t` along them to the right hand. Foot and top as the survey car measured the road.
const FOOT = 62.38, HEAD = 66.5, START = -1.4, DEEP = 8.55, SLAB = 0.1, LEFT = 87.3, RIGHT = 109, RISERS = 19, UP = [0.556, -0.831], AWAY = 327.35;
const along = (x, z) => [UP[0] * x + UP[1] * z - AWAY, 0.831 * x + 0.556 * z], spot = (d, t) => [UP[0] * (d + AWAY) + 0.831 * t, UP[1] * (d + AWAY) + 0.556 * t];
const FOUNTAINS = [90.6, 104.9], ease = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

// The street below them as the aerial laser of the ICGC has it: rows d = -12, -10 .. -2, columns t = 82, 85 .. 115 (local/landmarks/cathedral/laser.py).
const STREET_LOW = [[61.84, 61.78, 61.66, 61.5, 61.37, 61.29, 61.28, 61.37, 61.5, 61.66, 61.82, 61.95], [61.94, 61.86, 61.71, 61.59, 61.47, 61.4, 61.41, 61.46, 61.52, 61.67, 61.81, 61.93], [62.02, 61.98, 61.86, 61.75, 61.66, 61.59, 61.57, 61.6, 61.63, 61.75, 61.83, 61.95],
  [62.18, 62.09, 62.01, 61.93, 61.86, 61.81, 61.77, 61.79, 61.8, 61.9, 62.05, 62.2], [62.28, 62.19, 62.16, 62.12, 62.07, 62.05, 62.03, 62.04, 62.06, 62.08, 62.12, 62.25], [62.37, 62.33, 62.35, 62.3, 62.3, 62.29, 62.31, 62.34, 62.33, 62.34, 62.35, 62.37]];
const RISE = (HEAD - FOOT - SLAB) / RISERS;
/** Height of the ground under and about the steps: a line through the inner corners of the treads. */
function levelAt(d, t) {
  if (d >= START + DEEP) return HEAD + 0.03 * (d - START - DEEP);
  if (d > START) return FOOT + SLAB - 0.05 + RISE * RISERS * (d - START) / DEEP;
  const u = Math.min(10.999, Math.max(0, (t - 82) / 3)), v = Math.min(4.999, Math.max(0, (d + 12) / 2)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, L = STREET_LOW;
  return (L[j][i] * (1 - a) + L[j][i + 1] * a) * (1 - b) + (L[j + 1][i] * (1 - a) + L[j + 1][i + 1] * a) * b;
}

/** The terrain map smooths the steps away: here the ground is told its height by the laser. `ground.plain` brings the old one back, for the houses that were measured from it. */
export function levelSteps(ground, surveys, things, city) {
  const at = ground.at.bind(ground);
  ground.at = (x, z) => {
    const y = at(x, z);
    if (ground.plain || x < 225 || x > 290 || z < -250 || z > -195) return y;
    const [d, t] = along(x, z), w = ease((t - 66) / 12) * ease((122 - t) / 7) * ease((d + 12) / 3) * ease((14 - d) / 5.5);
    // Match the uncut terrain at the western edge of the cobbles.
    const join = ease((t - 72.8) / 1.1) * ease((d + 6) / 2);
    const blend = 1 - (1 - join) * ease((t - 71) / 1.8) * ease((77 - t) / 1.5) * ease((d + 8) / 2) * ease(-d / .7);
    const level = w ? y + w * blend * (levelAt(d, t) - y) : y;
    // Estimated landing at the low door and barred light of c3736810, outside the stair flight.
    const landing = ease((t - 72.8) / 1.1) * ease((80 - t) / 2) * ease((d + 4) / 2) * ease(-d / .9);
    // The second doorway lies just short of the stair flight. Keep the approach
    // under its 62.94 m sill and taper back to the measured steps at t=87.3.
    const east = ease((t - 81) / 2.6) * ease((LEFT - t) / 1.6) * ease((d + 4.5) / 2.5) * ease(-d / .9);
    return level + landing * (62.82 - level) + east * (62.85 - level);
  };
  for (const node of ground.h.keys()) {   // nor does it rise inside the cloister
    const x = ground.x0 + node % ground.nx * ground.step, z = ground.z0 + Math.floor(node / ground.nx) * ground.step, [u, v] = plan(x, z);
    if (u > 56 && u < 116 && v > -72 && v < -20) ground.h[node] = Math.min(ground.h[node], LEVEL + 1.6);
  }
  const square = surveys.find((q) => q.outline.some((p) => p[0].some(([x, z]) => Math.hypot(x - spot(0, 98)[0], z - spot(0, 98)[1]) < 25)));
  square.clear.push([[spot(-3, LEFT - 1), spot(-3, RIGHT + 1), spot(START + DEEP + 0.25, RIGHT + 1), spot(START + DEEP + 0.25, LEFT - 1)]]);
  // The original terrain otherwise overhangs the surveyed paving at the doorway.
  square.clear.push([[spot(-.7, 72.8), spot(-.7, 77), spot(-6, 77), spot(-6, 72.8)]]);
  // Trees as the orthophoto and the panoramas show them; the aerial survey took walls and roofs for some.
  const own = (u, v) => (u > 3 && u < 114 && v > -69 && v < -21) || (u > 35 && u < 134 && v > 10.5 && v < 32.5);
  city.trees = city.trees.filter(([x, z]) => !own(...plan(x, z)));
  const survey = surveys.find((q) => q.sunk && !q.rows) || surveys.find((q) => !q.trees), tree = (k, u, v, h, low, w, full = 0.85) => ({ k, at: place(u, v), h, low, w, full, lean: [0, 0] });
  const old = survey.trees || [];
  survey.trees = [...old, tree('pine', 28, -43.5, 13, 2, 7.5, 1), tree('cypress', 30, -47.5, 6, 0.6, 3.5), tree('elm', 13.5, -44.5, 4, 1.2, 4), tree('elm', 8.4, -38.5, 5, 1.6, 4), tree('kurrajong', 102, -39, 10, 1.8, 11), tree('cypress', 104.5, -31.5, 15, 1, 4), tree('orange', 83, -52, 5, 1.5, 4.5), tree('orange', 103.5, -57.5, 4.5, 1.4, 4),
    // the graveyard by the apse, and before its fence
    tree('cypress', 81.4, 21.6, 15, 1.2, 3), tree('cypress', 88.2, 20.4, 13.5, 1.2, 4.6), tree('cypress', 106.5, 23.6, 14, 1.2, 4), tree('orange', 95, 17.4, 4, 1.2, 3), tree('orange', 109, 16.6, 4.5, 1.3, 4), tree('elm', 118.5, 15, 6, 1.6, 5), tree('cypress', 124, 23, 8, 1, 5.5),
    tree('cypress', 94.1, 29, 13, 2.3, 4.6), tree('cypress', 126.8, 28.4, 13.5, 1.8, 4.2), tree('cypress', 130.8, 28.6, 13, 1.8, 4.6),
    ...[42, 46.4, 57, 60.6, 75.2, 78, 86.3, 89.6, 97.7, 106.3, 109.6, 113.8].map((u, i) => tree('orange', u, 29.1, 4.3 + 0.5 * hash(i, 3), 1.9, 3 + 0.5 * hash(i, 4), 0.9))];
  for (let i = things.length - 1; i >= 0; i--) if (things[i][0] === 'tap' && FOUNTAINS.some((t) => Math.hypot(things[i][1] - spot(-0.6, t)[0], things[i][2] - spot(-0.6, t)[1]) < 3)) things.splice(i, 1);
}

function steps(k, ground) {
  const { step, slabs, fount: pale, fount: paleSmooth, iron, bronze, dark } = SKIN, f = new Front(k.yard, spot(START, LEFT), spot(START, RIGHT), FOOT, k.fine), L = f.len, rise = RISE, deep = DEEP / RISERS;
  // the foot: a flat stone that swings out round each fountain
  const rim = [[0, 1.2], [0, -0.5]]; for (const t of FOUNTAINS) { const x = t - LEFT; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; rim.push([Math.max(0, Math.min(L, x - Math.cos(a) * 1.75)), -0.5 - Math.sin(a) * 0.75]); } } rim.push([L + 1.2, -0.5], [L + 1.2, 1.2]);
  const v = rim.map(([x, d]) => new THREE.Vector2(x, d)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) f.tri(...t.map((i) => [v[i].x, SLAB, -v[i].y]), slabs, [0, 1, 0]);
  for (let i = 1; i + 2 < rim.length; i++) f.quad([rim[i][0], -0.4, -rim[i][1]], [rim[i + 1][0], -0.4, -rim[i + 1][1]], [rim[i + 1][0], SLAB, -rim[i + 1][1]], [rim[i][0], SLAB, -rim[i][1]], step, [0, 0, 1]);
  // under the paving, where the old terrain is cut away and the survey of the square does not reach
  for (let d = -3.3; d < START; d += 0.5) for (let t = LEFT - 1.2; t < RIGHT + 1.6; t += 0.5) { const P = (a, b) => [b - LEFT, ground.at(...spot(a, b)) - FOOT - 0.05, START - a]; f.quad(P(d, t), P(d, t + 0.5), P(d + 0.5, t + 0.5), P(d + 0.5, t), slabs, [0, 1, 0]); }
  for (let i = 0; i < RISERS; i++) {
    const h0 = SLAB + i * rise, h1 = h0 + rise, o = -i * deep, back = o - deep - 0.04;
    if (!k.fine) { f.quad([0, h0, o], [L, h0, o], [L, h1, o], [0, h1, o], step, [0, 0, 1]); f.quad([0, h1, o], [L, h1, o], [L, h1, back], [0, h1, back], step, [0, 1, 0]); continue; }
    f.quad([0, h0 - 0.05, o - 0.035], [L, h0 - 0.05, o - 0.035], [L, h1 - 0.035, o - 0.035], [0, h1 - 0.035, o - 0.035], step, [0, 0, 1]); f.quad([0, h1 - 0.035, o - 0.035], [L, h1 - 0.035, o - 0.035], [L, h1 - 0.035, back], [0, h1 - 0.035, back], step, [0, 1, 0]);
    for (let x = -hash(i, 1) * 1.2, j = 0; x < L; j++) {   // stone by stone, worn round at the edge, none quite level
      const w = 0.65 + hash(i, j, 2) * 0.95, a = Math.max(0, x), b = Math.min(L, x + w) - 0.012; x += w; if (b - a < 0.05) continue;
      const y = h1 - 0.018 * hash(i, j, 3), q = o + 0.02 * (hash(i, j, 4) - 0.5), g = 0.94 + 0.16 * hash(i, j, 5), s = { ...step, t: step.t.map((c) => c * g), lin: null, wear: 0.35 + 0.6 * hash(i, j, 6) }, r = 0.03;
      f.quad([a, h0 - 0.03, q], [b, h0 - 0.03, q], [b, y - r, q + 0.008], [a, y - r, q + 0.008], s, [0, 0, 1]); f.quad([a, y - r, q + 0.008], [b, y - r, q + 0.008], [b, y, q - r], [a, y, q - r], s, [0, 1, 1]); f.quad([a, y, q - r], [b, y, q - r], [b, y, back], [a, y, back], s, [0, 1, 0]);
    }
  }
  // the houses at both sides were built from the old ground: rough masonry closes what shows under them
  const foot = (a, b, side, limit = Infinity) => {
    const g = new Front(k.yard, a, b, 0, k.fine), n = 8;
    const low = (i) => {
      const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
      ground.plain = true;
      const y = ground.at(x, z);
      ground.plain = false;
      return Math.min(limit, Math.max(y + 0.25, ground.at(x, z) + 0.4));
    };
    for (let i = 0; i < n; i++) g.quad([g.len * i / n, FOOT - 1, side], [g.len * (i + 1) / n, FOOT - 1, side], [g.len * (i + 1) / n, low(i + 1), side], [g.len * i / n, low(i), side], SKIN.grey, [0, 0, 1]);
  };
  foot([258.27, -229.15], [253.78, -222.43], 0.05);
  // Keep the infill below the lowest sill on this frontage (62.84 m).
  foot([253.78, -222.43], [241.94, -230.65], -0.05, 62.83);
  foot([270.8, -209.46], [275.71, -215.49], 0.05);
  for (const t of FOUNTAINS) fountain(k, f, t - LEFT, { pale, paleSmooth, bronze, dark });
  // hand rails of iron
  for (const x of [FOUNTAINS[0] - LEFT + 1.35, FOUNTAINS[1] - LEFT - 1.35]) {
    const P = (d) => [x, SLAB + Math.min(RISERS, Math.max(0, d / deep)) * rise, -d];
    for (const d of [0.2, 2.3, 4.4, 6.5, 8.6]) { const p = P(d); k.shaft(f, x, p[2], 0.02, p[1] - 0.1, p[1] + 0.95, iron, { n: 5 }); }
    const a = P(0.1), b = P(8.7); for (const [q, y] of [[0.022, 0.95]]) for (const [dx, dy] of [[q, 0], [0, q], [-q, 0], [0, -q]]) f.quad([x + dx, a[1] + y + dy, a[2]], [x - dy, a[1] + y + dx, a[2]], [x - dy, b[1] + y + dx, b[2]], [x + dx, b[1] + y + dy, b[2]], iron, [dx - dy, dy + dx, 0]);
  }
}

/** A fountain of 18th-century cut: a block with scrolled sides, two spouts with shells, a basin like a boat. */
function fountain(k, f, x, { pale, paleSmooth, bronze }) {   // heights by the laser and a photograph: 2.13 m over the slab, the basin at 0.9
  const line = [[1.05, 0], [1.05, 0.9], [1.0, 1.02], [0.92, 1.12], [0.84, 1.3], [0.82, 1.5], [0.82, 1.71], [0.72, 1.78], [0.62, 1.84], [0.62, 1.95], [0.58, 1.97], [0.56, 2.08]], shape = [...line.map(([a, h]) => [x + a, h]), ...[...line].reverse().map(([a, h]) => [x - a, h])], o = 0;
  f.plate(shape, o, pale, 2);
  f.box(x - 0.64, x + 0.64, 1.93, 1.99, -1.8, o + 0.05, paleSmooth); f.box(x - 0.59, x + 0.59, 2.06, 2.13, -1.8, o + 0.04, paleSmooth); f.box(x - 0.28, x + 0.28, 1.76, 1.92, o, o + 0.05, paleSmooth); f.box(x - 1.02, x + 1.02, 0.93, 1.03, -1.6, o + 0.07, paleSmooth);
  // basin: half an oval bowl
  const n = k.fine ? 18 : 7, ring = [[1.02, 0.91, 0.42], [1.06, 0.87, 0.46], [1.05, 0.81, 0.45], [0.9, 0.75, 0.38], [0.94, 0.64, 0.42], [0.82, 0.52, 0.36], [0.5, 0.46, 0.24], [0.34, 0.2, 0.14]], P = ([a, h, b], i) => { const t = i / n * Math.PI; return [x + Math.cos(t) * a, h, o - 0.02 + Math.sin(t) * b]; };
  for (let j = 0; j + 1 < ring.length; j++) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI; f.quad(P(ring[j], i), P(ring[j], i + 1), P(ring[j + 1], i + 1), P(ring[j + 1], i), paleSmooth, [Math.cos(t), -0.2, Math.sin(t)]); }
  const lip = [0.9, 0.91, 0.33], water = [0.9, 0.83, 0.33]; for (let i = 0; i < n; i++) { f.quad(P(ring[0], i), P(ring[0], i + 1), P(lip, i + 1), P(lip, i), paleSmooth, [0, 1, 0]); f.quad(P(lip, i), P(lip, i + 1), P(water, i + 1), P(water, i), paleSmooth, [-Math.cos(i / n * Math.PI), 0, -1]); f.tri(P(water, i), P(water, i + 1), [x, 0.83, o], SKIN.water, [0, 1, 0]); }
  f.box(x - 0.42, x + 0.42, 0, 0.26, o, o + 0.14, paleSmooth);
  for (const e of [-0.43, 0.43]) { k.round(f, x + e, 1.36, 0.05, [[0, o + 0.05], [0.08, o + 0.035], [0.13, o]], paleSmooth, 12); f.box(x + e - 0.045, x + e + 0.045, 1.36, 1.5, o, o + 0.15, bronze); f.box(x + e - 0.025, x + e + 0.025, 1.22, 1.38, o + 0.07, o + 0.13, bronze); f.box(x + e - 0.13, x + e + 0.13, 1.53, 1.55, o + 0.06, o + 0.085, bronze); k.knob(f, x + e, 1.56, o + 0.07, 0.035, bronze); }
}

// ---------------------------------------------------------------- the ground before the doors and the garden by the apse
const inside = (ring, u, v) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > v !== d > v && u < (c - a) * (v - b) / (d - b) + a) odd = !odd; } return odd; };
function forecourt(k, ground) {
  const ring = [[-13.4, -5.6], [-7.4, 4.8], [-3.1, 20.6], [-1, 20.6], [-1, -21], [-4, -18.6]], S = 0.5, f = k.wall([0, 0], [0, 1]);
  const P = (u, v) => { const [x, z] = place(u, v); return [v, ground.at(x, z) - LEVEL + 0.02, -u]; };
  for (let u = -14; u < 0; u += S) for (let v = -21.5; v < 21; v += S) if (inside(ring, u + S / 2, v + S / 2)) f.quad(P(u, v), P(u, v + S), P(u + S, v + S), P(u + S, v), SKIN.slabs, [0, 1, 0]);
}
/** Piers of the fences [u, v]; after a pier marked 1 comes a gate. Seen on the orthophoto and in the panoramas. */
const STREET = [[67.3, 26.7, 1], [71.9, 26.6], [77, 26.5], [82, 26.4], [87.2, 26.4], [92.3, 26.3], [97.4, 26.3], [102.5, 26.2], [107.6, 26.1], [112.7, 26], [116.2, 26, 1], [118.8, 26], [122.2, 26], [127.9, 26.1]];
const YARD = [[35.3, -56, 1], [35.4, -51, 1], [33, -50.9], [27.7, -50.9], [22.3, -51], [17, -51], [11.6, -51], [6.2, -51]];
/** The iron fence of the old graveyard: a wall with a sloping coping, piers with a cap, bars between two bands of rings, thorns on top. */
function fence(k, ground, line) {
  const { iron, wall, coping, dark } = SKIN, low = (p) => ground.at(...place(p[0], p[1])) - LEVEL;
  line.forEach((p) => { const f = k.wall([p[0], p[1]], [p[0] + 1, p[1]]), y = low(p); k.block(f, -0.34, 0.34, y - 0.6, y + 3.05, -0.34, 0.34, wall); k.block(f, -0.42, 0.42, y + 3.05, y + 3.17, -0.42, 0.42, coping); k.taper(f, [-0.54, 0.54, -0.54, 0.54], [-0.16, 0.16, -0.16, 0.16], y + 3.17, y + 3.42, coping); k.taper(f, [-0.13, 0.13, -0.13, 0.13], [-0.07, 0.07, -0.07, 0.07], y + 3.42, y + 3.75, coping); if (k.fine) k.block(f, -0.2, 0.2, y + 3.6, y + 3.72, -0.06, 0.06, coping); });
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], f = k.wall(a, b), L = f.len, y = [low(a), low(b)], h = Math.max(...y), gate = a[2], foot = gate ? h + 0.06 : h + 0.98, top = foot + (gate ? 2.75 : 1.75);
    if (gate) { k.block(f, 0.36, L - 0.36, foot, foot + 0.95, -0.02, 0.02, dark); k.block(f, L / 2 - 0.05, L / 2 + 0.05, foot, top + 0.3, -0.04, 0.04, iron); } else {
      k.block(f, 0, L, Math.min(...y) - 0.6, h + 0.8, -0.2, 0.2, wall);
      for (const e of [-1, 1]) f.quad([0, h + 0.8, e * 0.3], [L, h + 0.8, e * 0.3], [L, h + 0.95, 0], [0, h + 0.95, 0], coping, [0, 1, e]), f.quad([0, h + 0.72, e * 0.3], [L, h + 0.72, e * 0.3], [L, h + 0.8, e * 0.3], [0, h + 0.8, e * 0.3], coping, [0, 0, e]);
    }
    const base = gate ? foot + 0.95 : foot + 0.08;
    for (const q of [base, base + 0.22, top - 0.24, top]) k.block(f, 0.3, L - 0.3, q, q + 0.035, -0.018, 0.018, iron);
    if (!k.fine) { for (let x = 0.5; x < L - 0.3; x += 0.45) f.quad([x - 0.025, base, 0], [x + 0.025, base, 0], [x + 0.025, top + 0.2, 0], [x - 0.025, top + 0.2, 0], iron, [0, 0, 1]); continue; }
    for (let x = 0.42, j = 0; x < L - 0.38; x += 0.142, j++) {
      f.box(x - 0.011, x + 0.011, base, top + (j % 2 ? 0.12 : 0.3), -0.011, 0.011, iron, 'tb');
      if (j % 2) continue;
      for (const q of [base + 0.128, top - 0.102]) k.bar(f, circle(x + 0.071, q, 0.082, 6), 0.022, 0.008, 0.008, iron, true);
      f.tri([x - 0.025, top + 0.28, 0], [x + 0.025, top + 0.28, 0], [x, top + 0.48, 0], iron, [0, 0, 1]);
      for (const e of [-1, 1]) k.bar(f, [[x, top + 0.06], [x + e * 0.06, top + 0.2], [x + e * 0.12, top + 0.17]], 0.024, 0.01, 0.01, iron);
    }
  }
}

// ---------------------------------------------------------------- statues
/** Stone of the statues: lighter where rain washes it, brown and dark in the folds. */
function statuary(tone = [0.40, 0.285, 0.195]) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...tone), roughness: 0.93 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hollow; varying float vHollow, vUpward; varying vec3 vAt3;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vHollow = hollow; vec4 spot = vec4(position, 1.); vec3 way = normal;
      #ifdef USE_INSTANCING
        spot = instanceMatrix * spot; way = mat3(instanceMatrix) * way;
      #endif
      vAt3 = (modelMatrix * spot).xyz; vUpward = normalize(way).y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vHollow, vUpward; varying vec3 vAt3; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { float a = fbm(vAt3.xy * 1.9 + vAt3.z), b = noise2(vAt3.xy * 31. + vAt3.zz * 17.), wash = smoothstep(.25, .8, vUpward + a * .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.47, .365, .265), wash * .6);
        diffuseColor.rgb *= mix(vec3(.42, .33, .26), vec3(1.05), smoothstep(-.1, .95, vHollow)) * (.82 + .32 * a) * (.92 + .16 * b); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .16;');
  };
  return m;
}

/** Leaded windows as they look from outside by day: nearly black, every little pane at its own slant to the sky, hardly a hint of their colours. */
function leadedGlass() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute vec3 tint; varying vec2 vAt; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vTint = tint;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAt; varying vec3 vTint; ${NOISE}`)
      .replace('#include <map_fragment>', `
        vec2 q = vec2(vAt.x + vAt.y * .62, vAt.x - vAt.y * .62) / .17, pane = floor(q), e = abs(fract(q) - .5);
        float px = max(fwidth(q.x), fwidth(q.y)), near = 1. - smoothstep(.25, .7, px), lead = smoothstep(.5 - .055 - px * .6, .5 - .055 + px * .6, max(e.x, e.y)) * near;
        float own = hash21(pane), hue = hash21(floor(vAt * vec2(2.6, 1.9)) + 3.7);
        vec3 stain = hue < .3 ? vec3(.75, .85, 1.25) : hue < .5 ? vec3(1.35, .8, .7) : hue < .75 ? vec3(1.2, 1.08, .75) : vec3(.85, 1.1, .9);
        diffuseColor.rgb = vTint * .34 * mix(vec3(1.), stain, .45) * mix(1., .55 + .9 * own, near);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .030, .029), lead);
        // Over the great door the panes are large, milky and pale, with hardly any lead to be seen.
        if (vTint.b > .3) { lead = 0.; own = .5 + (noise2(vAt * 2.3) - .5) * .5; diffuseColor.rgb = vTint * (.46 + .4 * (noise2(vAt * 1.7 + 4.) - .3)); }`)
      .replace('#include <emissivemap_fragment>', `
        { vec3 eye = normalize(vViewPosition), up = viewMatrix[1].xyz, r = reflect(-eye, normal); float sky = smoothstep(-.1, .7, dot(r, up) + (own - .5) * .9 * near), rim = pow(1. - abs(dot(eye, normal)), 4.);
          totalEmissiveRadiance += vec3(.50, .55, .58) * sky * (.035 + .4 * rim) * (1. - lead); }`);
  };
  return m;
}

// Name, makers, middle and how near the rider must be for the full version.
const PARTS = [['crown', [MAKERS.crown], [-3, -3.4], 48], ['portal', [MAKERS.portal], [-5, -3.4], 34], ['wings', [MAKERS.wings], [-4, -3.4], 34], ['nave', [MAKERS.nave], [22, -3.5], 45], ['east', [MAKERS.east], [70, 4], 52], ['south', [MAKERS.south], [20, 24], 42], ['cloister', [MAKERS.cloister], [84, -45], 44], ['palace', [MAKERS.palace], [36, -66], 45], ['pla', [MAKERS.pla], [72, -84], 55], ['paul', [MAKERS.paul], [128, -45], 60], ['orchard', [MAKERS.orchard], [130, 8], 42]];
const BEHIND = new Set(['cloister', 'palace', 'pla', 'paul', 'orchard']), ASIDE = new Set(['nave', 'south', 'ground']);
const FINEST = 2, FINE = 7;   // statues shown at their best (within 6 m) and in the middle version (within 13 m) at once

/** Begins the parts that need nothing of the town, beside everything else that is loaded; null where no worker can do it. */
export const beginCathedral = () => new Promise((done) => {
  try {
    const w = new Worker(new URL('./cathedral_worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { w.terminate(); done(data); };
    w.onerror = (e) => { console.error('cathedral worker', e.message); w.terminate(); done(null); };
    w.postMessage(0);
  } catch { done(null); }
});

export async function makeCathedral(city, ground, blocks, materials, base, data, begun) {
  if (!data) {
    const r = await fetch(`${base}cathedral.bin`); if (!r.ok) throw new Error('cathedral.bin');
    data = await r.arrayBuffer();
  }
  const ready = await begun;
  const shapes = unpack(data), group = new THREE.Group(), stone = statuary(), white = statuary([0.6, 0.56, 0.49]), leaded = leadedGlass(), pairs = [], figures = [], statues = [];
  group.name = 'seu';
  // The light version always stands there and throws the shadows; when the full one is shown the eye does not see it (`off`, src/sight.js).
  const named = (o, name, casts) => o.traverse((m) => { m.name = `seu ${name}`; if (m.isMesh) { m.castShadow = casts; m.receiveShadow = true; } });
  const hide = (o, off) => o.traverse((m) => { m.userData.off = off; });
  const add = (name, make, at, reach) => {
    const [near, far] = [true, false].map((fine) => { const made = ready?.[name]?.[fine ? 0 : 1], k = made || new Kit(fine); if (!made) for (const m of make) m(k, ground); const g = made ? Kit.raise(made.packed, materials, leaded) : k.build(materials, leaded); named(g, `${name} ${fine ? 'near' : 'far'}`, !fine); group.add(g); if (fine) figures.push(...k.saints); return g; });
    near.traverse((m) => { m.userData.fine = true; }); near.visible = false; pairs.push({ name, near, far, at: new THREE.Vector3(at[0], LEVEL + 3, at[1]), reach });
  };
  for (const [name, make, at, reach] of PARTS) add(name, make, place(...at), reach);
  add('steps', [steps], spot(3, 98), 45);
  { const top = ground.top; ground.top = (x, z) => { const y = top(x, z); if (x < 250 || x > 282 || z < -232 || z > -210) return y; const [d, t] = along(x, z); return d > START && d < START + DEEP && t > LEFT && t < RIGHT ? y + 0.05 + RISE / 2 : y; }; }   // wheels go over the middle of the treads
  add('forecourt', [forecourt], place(-4, -3), 40); add('ground', [(k) => fence(k, ground, STREET)], place(95, 26), 48); add('yard', [(k) => fence(k, ground, YARD)], place(20, -51), 36);
  const o = new THREE.Object3D(), small = { risen: [], gargoyle: [] };
  for (const s of figures) {
    o.position.set(...s.at); o.rotation.set(0, s.turn, 0); o.scale.setScalar(s.scale); o.updateMatrix();
    if (small[s.name]) { small[s.name].push(o.matrix.clone()); continue; }
    const levels = ['_far', '', '_fine'].filter((e) => shapes[s.name + e]).map((e, i) => { const m = new THREE.Mesh(shapes[s.name + e], stone); m.position.copy(o.position); m.rotation.copy(o.rotation); m.scale.copy(o.scale); named(m, `figure${e}`, !i); m.visible = !i; m.userData.fine = !!i; group.add(m); return m; });
    statues.push({ levels, at: o.position.clone(), now: 0 });
  }
  for (const [name, list] of Object.entries(small)) if (list.length) {
    const [near, far] = ['', '_far'].map((e, i) => { const m = new THREE.InstancedMesh(shapes[name + e], name === 'gargoyle' ? white : stone, list.length); list.forEach((q, j) => m.setMatrixAt(j, q)); m.computeBoundingSphere(); named(m, name + e, !!i); group.add(m); return m; });
    near.visible = false; pairs.push({ near, far, at: new THREE.Vector3(place(-4, -3.4)[0], LEVEL + 5, place(-4, -3.4)[1]), reach: name === 'risen' ? 9 : 16 });
  }

  // what stops the rider
  const wall = (p, top) => { for (let i = 0; i + 1 < p.length; i++) blocks.add(place(...p[i]), place(...p[i + 1]), LEVEL + top); };
  const plot = city.buildings.find((q) => q.id === CATHEDRAL);
  for (const ring of plot.r) for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, a = [ring[i], ring[i + 1]], b = [ring[j], ring[j + 1]], m = [a, b].map((p) => plan(...p)); if (m.every(([u, v]) => u < -1.8 && v > -24 && v < 18)) continue; blocks.add(a, b, LEVEL + 12); }
  wall([[-2.9, -23.6], [-3.9, -23], [-4.1, -19.6], [-3.4, -19.5], [-3.5, -12.6], [-6.7, -12.7], [-6.8, -9.8], [-5.4, -9.6], [-2.1, -6.6], [-1.6, -6.4], [-1.6, -0.5], [-2.2, -0.3], [-5.7, 2.7], [-7.1, 3], [-7.2, 5.8], [-3.9, 5.8], [-3.9, 12.4], [-4.8, 12.4], [-4.8, 15.8], [-2.2, 16], [-2, 21.3]], 8); wall([[3.2, 23.6], [10.7, 28.4], [15.2, 29.4]], 4); wall([[31.8, 30], [36.3, 30], [36.3, 26.8]], 5); for (const l of [STREET, YARD]) wall(l.map((p) => p.slice(0, 2)), 6);
  for (const t of FOUNTAINS) { const c = [[-1.9, -1.1], [-1.9, 1.1], [0.6, 1.1], [0.6, -1.1]].map(([d, q]) => spot(d, t + q)); c.forEach((p, i) => blocks.add(p, c[(i + 1) % 4], FOOT + 3)); }

  /** Shows the versions that suit the distance. The shadows stay as they are. */
  const way = new THREE.Vector3(), to = new THREE.Vector3();
  group.userData.update = (camera) => {
    const { position } = camera; camera.getWorldDirection(way);
    // From the square before the front nothing is seen of what lies behind it, nor of the south side from its north half.
    const [u, v] = plan(position.x, position.z), low = position.y < LEVEL + 9 && u < -1.5 && v > -19;
    for (const p of pairs) {
      const lost = low && (BEHIND.has(p.name) || (v < 8 && ASIDE.has(p.name))), near = !lost && position.distanceTo(p.at) < p.reach * (p.near.visible ? 1.1 : 1), off = near || lost;
      p.near.visible = near; if (off !== !!p.off) { p.off = off; hide(p.far, off); }
    }
    for (const q of statues) { q.d = position.distanceTo(q.at) - q.now * 0.4; if (to.copy(q.at).sub(position).normalize().dot(way) < 0.35) q.d += 20; }   // not those behind the rider
    [...statues].sort((a, b) => a.d - b.d).forEach((q, i) => {
      const level = Math.min(q.levels.length - 1, i < FINEST && q.d < 6 ? 2 : i < FINE && q.d < 13 ? 1 : 0);
      if (level === q.now) return;
      q.now = level; q.levels.forEach((m, j) => { if (j) m.visible = j === level; }); hide(q.levels[0], level > 0);
    });
  };
  /** Shows everything once in a tiny picture, so that nothing is sent to the graphics card in the middle of a ride. */
  group.userData.warm = (renderer) => {
    const back = [], scene = new THREE.Scene(), old = group.parent, camera = new THREE.PerspectiveCamera(), target = new THREE.WebGLRenderTarget(4, 4), was = renderer.getRenderTarget();
    camera.layers.enableAll();
    group.traverse((m) => { back.push([m, m.visible, m.frustumCulled]); m.visible = true; m.frustumCulled = false; });
    old.children.splice(old.children.indexOf(group), 1); group.parent = null; const lights = old.children.filter((m) => m.isLight), fog = old.fog;
    scene.fog = fog; scene.matrixWorldAutoUpdate = false; scene.children.push(group, ...lights);   // borrowed, not moved
    renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(was); target.dispose();
    scene.children.length = 0; old.children.push(group); group.parent = old;
    for (const [m, v, c] of back) { m.visible = v; m.frustumCulled = c; }
  };
  return group;
}
