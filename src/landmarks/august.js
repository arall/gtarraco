import * as THREE from 'three';
import { Front, Letters, Yard, skin } from '../fronts/core.js';
import { makePlants } from '../city/plants.js';

/**
 * The garden at the corner of Carrer d'August and Carrer Pau Casals: its fence of iron bars on a low stone wall between square piers, the open gate, the brick
 * wall over the way down, and the shrubs. Its ground and trees are scripts/ground/august_ground.py. Metres on the axes A and C of that script.
 * Measured: piers, gate and heights along Carrer d'August (panoramas, 0.1 m), piers of Pau Casals (orthophoto, 0.2 m).
 * Guessed: how far the leaves of the gate stand open (0.3 m), the piers of Pau Casals hidden by the shelter, the oval basin, places of the shrubs behind the hedge.
 */
const spot = ([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return (s, t) => [a[0] + d[0] * s - d[1] * t, a[1] + d[1] * s + d[0] * t]; };
const A = spot([[-54, 66], [-345, -125.5]]), C = spot([[-311.5, -139.4], [-375.2, -111.4]]);
const paint = (m, t, wear = 0.3) => skin({ m, t, wear });
const M = { stone: paint('ashlar', [196, 184, 162], 0.45), cap: paint('ashlar', [186, 174, 152], 0.6), iron: paint('metal_painted', [38, 31, 27], 0.2), gate: paint('metal_painted', [148, 144, 134], 0.4), sheet: paint('metal_painted', [120, 118, 110], 0.5),
  brick: paint('brick_red', [172, 98, 70]), wall: paint('stucco_rough', [198, 178, 142], 0.4), steel: paint('metal_painted', [132, 134, 130], 0.2), wood: paint('wood_varnished', [150, 86, 48], 0.2), bark: paint('wood_old', [128, 108, 86], 0.3) };
const TOP = 2.06, RIM = [[324.6, -8.6], [322.8, -9.7], [321.2, -11], [318.6, -13.2], [317.6, -16], [317.7, -19], [318.8, -21.7], [321.3, -24], [324.5, -25.3]];
/** Along each street: from, to, height, half depth of the piers. */
const PIERS = [[312.6, 312.95, 2.75, 0.24], [316.9, 317.4, 2.95, 0.27], [321.3, 321.8, 2.95, 0.27], [321.8, 322.65, 3.75, 0.42], [330.2, 331, 3.75, 0.42], [331, 331.5, 2.95, 0.27], [335.75, 336.4, 2.8, 0.32]], LINE = -3.7;
const CORNER = [33, -11.45], LAST = [69, -8.95], STEP = 4.5;

/** A block with its back as well. */
const block = (f, x0, x1, h0, h1, o0, o1, s, skip = '') => { f.box(x0, x1, h0, h1, o0, o1, s, skip); f.quad([x1, h0, o0], [x0, h0, o0], [x0, h1, o0], [x1, h1, o0], s, [0, 0, -1]); };
function pier(f, x0, x1, h0, h, d) {
  block(f, x0 - 0.05, x1 + 0.05, h0 - 0.5, h0 + 0.42, -d - 0.05, d + 0.05, M.stone, 'b'); block(f, x0, x1, h0 + 0.42, h0 + h - 0.24, -d, d, M.stone, 'tb');
  block(f, x0 - 0.04, x1 + 0.04, h0 + h - 0.24, h0 + h - 0.17, -d - 0.04, d + 0.04, M.cap); block(f, x0 - 0.1, x1 + 0.1, h0 + h - 0.17, h0 + h - 0.05, -d - 0.1, d + 0.1, M.cap); block(f, x0 - 0.05, x1 + 0.05, h0 + h - 0.05, h0 + h, -d - 0.05, d + 0.05, M.cap, 'b');
}
/** Upright bars with points, two rails near the foot and two near the top. */
function bars(f, x0, x1, h0, top, step, s, points = true) {
  const n = Math.max(2, Math.round((x1 - x0) / step)), r = 0.011;
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; block(f, x - r, x + r, h0, top, -r, r, s, 'tb'); if (points) for (const [a, b] of [[-r, r], [r, r], [r, -r], [-r, -r]].map((p, k, q) => [p, q[(k + 1) % 4]])) f.tri([x + a[0], top, a[1]], [x + b[0], top, b[1]], [x, top + 0.08, 0], s, [a[0] + b[0], 0.01, a[1] + b[1]]); }
  for (const h of [h0 + 0.09, h0 + 0.3, top - 0.24, top - 0.06]) block(f, x0, x1, h - 0.011, h + 0.011, -0.018, 0.018, s, 'lr');
}
/** One bay: the low wall with its moulded cap, and the bars; level from pier to pier. */
function bay(f, x0, x1, h0) {
  block(f, x0, x1, h0 - 0.7, h0 + 0.36, -0.17, 0.17, M.stone, 'tblr'); block(f, x0, x1, h0 + 0.36, h0 + 0.48, -0.21, 0.21, M.cap, 'lr');
  bars(f, x0, x1, h0 + 0.48, h0 + 0.48 + TOP, 0.128, M.iron);
}
function leaf(yard, a, b, h0, top) {
  const f = new Front(yard, a, b, 0), n = Math.max(2, Math.round(f.len / 1.25));
  block(f, 0, f.len, h0 + 0.06, h0 + 0.5, -0.008, 0.008, M.sheet); bars(f, 0, f.len, h0 + 0.5, h0 + top, 0.14, M.gate, false);
  for (let i = 0; i <= n; i++) { const x = 0.03 + (f.len - 0.06) * i / n; block(f, x - 0.025, x + 0.025, h0 + 0.03, h0 + top + 0.03, -0.028, 0.028, M.gate); }
  for (const h of [h0 + 0.05, h0 + 0.5, h0 + top]) block(f, 0, f.len, h - 0.025, h + 0.025, -0.024, 0.024, M.gate);
}

/** The map has a plain wall along this fence. */
export function prepareAugust(city) {
  const [x, z] = A(337.2, -4.9);
  city.walls = city.walls.filter(w => {
    if (w.c) return true;
    const bank = w.p.some(([a,b]) => a === -384.94 && b === -90.01);
    return !bank && !w.p.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.5);
  });
}

export function makeAugust(ground, blocks, materials) {
  const top = (p) => ground.top(...p), yard = new Yard();
  const f = new Front(yard, A(312.4, LINE), A(336.5, LINE), 0), at = (s) => top(A(s, LINE + 0.6));
  PIERS.forEach(([a, b, h, d], i) => {
    pier(f, a - 312.4, b - 312.4, at((a + b) / 2), h, d);
    const next = PIERS[i + 1]; if (!next || next[0] - b > 6 || next[0] - b < 0.1) return;
    bay(f, b - 312.4, next[0] - 312.4, (at(b) + at(next[0])) / 2);
  });
  for (let i = 0; i < 6; i++) {        // sill of the gate, falling with the street
    const [a, b] = [i, i + 1].map((k) => 322.65 + 7.55 * k / 6), [p, q] = [a, b].map((s) => Math.max(...[-0.26, 0, 0.26].map((o) => top(A(s, LINE + o)))) + 0.03), [x0, x1] = [a - 312.4, b - 312.4];
    f.quad([x0, p, -0.25], [x1, q, -0.25], [x1, q, 0.25], [x0, p, 0.25], M.cap, [0, 1, 0]); for (const o of [-0.25, 0.25]) f.quad([x0, p - 0.4, o], [x1, q - 0.4, o], [x1, q, o], [x0, p, o], M.cap, [0, 0, o]);
  }
  leaf(yard, A(322.75, -3.95), A(324.55, -8.75), at(323) - 0.05, 2.75); leaf(yard, A(330.1, -3.95), A(331.1, -6.2), at(330) - 0.05, 2.75);
  blocks.add(A(312.4, LINE), A(322.65, LINE), at(318) + 2); blocks.add(A(330.2, LINE), A(336.5, LINE), at(333) + 2); blocks.add(A(322.75, -3.95), A(324.55, -8.75), at(323) + 2);

  const g = new Front(yard, C(...CORNER), C(...LAST), 0), side = (x) => top(g.world(x, 0, 0.6).filter((_, i) => i !== 1));
  for (let i = 0; i * STEP < g.len - 1; i++) {
    const x = i * STEP + (i ? -0.22 : 0.35), end = Math.min(g.len, (i + 1) * STEP) - 0.22;
    if (i) pier(g, x, x + 0.44, side(x + 0.2), 2.8, 0.24);
    bay(g, x + (i ? 0.44 : 0), end, (side(x) + side(end)) / 2);
  }
  pier(g, g.len - 0.22, g.len + 0.22, side(g.len), 2.8, 0.24);
  blocks.add(C(...CORNER), C(...LAST), side(5) + 2);

  // Continue around the bank garden to the ironwork on facade 1. The
  // corners follow the mapped boundary; intermediate pier spacing is estimated.
  const garden = [C(...LAST), [-383.97,-99.17], [-384.94,-90.01], [-379.76,-86.75]];
  for (let i = 1; i < garden.length; i++) {
    const a = garden[i-1], b = garden[i], run = new Front(yard, a, b, 0);
    const count = Math.round(run.len / STEP), span = run.len / count;
    const level = x => top([a[0] + (b[0]-a[0])*x/run.len, a[1] + (b[1]-a[1])*x/run.len]);
    for (let j = 0; j < count; j++) {
      const start = j * span, end = start + span;
      bay(run, start + .22, end - .22, level((start + end) / 2));
      if (j + 1 < count || i + 1 < garden.length) pier(run, end - .22, end + .22, level(end), 2.8, .24);
    }
    blocks.add(a, b, Math.max(top(a), top(b)) + 2.54);
  }
  blocks.add(garden.at(-1), [-370.29,-80.45], top(garden.at(-1)) + 2.54);

  // The brick wall that holds the terrace over the way down
  for (let i = 0; i + 1 < RIM.length; i++) {
    const p = A(...RIM[i + 1]), q = A(...RIM[i]), w = new Front(yard, p, q, 0), h = 37.75, inner = Math.min(ground.at(...p), ground.at(...q));
    block(w, -0.05, w.len + 0.05, inner - 2.5, h, -0.13, 0.13, M.brick, 'tb'); block(w, -0.07, w.len + 0.07, h, h + 0.06, -0.17, 0.17, M.brick, 'b'); blocks.add(p, q, h);
  }
  // Behind the garden: a pale wall under a fence of wire
  { const w = new Front(yard, A(324.4, -25.35), A(352.4, -25.35), 0); block(w, 0, w.len, 34, 37.95, -0.12, 0.12, M.wall, 'b'); for (let x = 0.2; x < w.len; x += 2.8) block(w, x - 0.02, x + 0.02, 37.95, 39.3, -0.02, 0.02, M.steel); for (const h of [38.6, 39.25]) block(w, 0, w.len, h - 0.012, h + 0.012, -0.012, 0.012, M.steel); blocks.add(A(324.4, -25.35), A(352.4, -25.35), 38); }
  const own = new Front(yard, A(300, 0), A(340, 0), 0), here = (s, t) => top(A(s, t)), put = (geometry, s, h, t, m) => own.add(geometry, s - 300, h, t, m);
  for (const [s, t] of [[322.9, -12.6], [331.6, -11.6]]) { put(new THREE.CylinderGeometry(0.23, 0.2, 0.72, 14), s, here(s, t) + 0.42, t, M.wood); put(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14), s, here(s, t) + 0.82, t, M.iron); }
  { const s = 328.8, t = -13.2, h = here(s, t); for (const [a, b, d] of [[0.42, 0.45, 0], [0.42, 0.45, -0.17], [0.42, 0.45, -0.34], [0.6, 0.68, -0.46], [0.74, 0.82, -0.49]]) block(own, s - 300.95, s - 299.05, h + a, h + b, t + d, t + d + (a > 0.5 ? 0.03 : 0.13), M.wood); for (const x of [-0.7, 0.7]) block(own, s - 300 + x - 0.025, s - 300 + x + 0.025, h, h + 0.8, t - 0.5, t - 0.46, M.iron), block(own, s - 300 + x - 0.025, s - 300 + x + 0.025, h, h + 0.42, t + 0.05, t + 0.09, M.iron); }
  const heads = [[329.6, -20.2, 2.7], [330.3, -20.6, 2.2], [329.1, -21, 2]];
  for (const [s, t, h] of heads) put(new THREE.CylinderGeometry(0.11, 0.19, h + 0.1, 9), s, here(s, t) + h / 2, t, M.bark);

  const group = yard.build(materials, new Letters(64)), dice = (n) => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
  group.name = 'august'; group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  const list = [], add = (kind, p, w, h) => { const n = list.length; list.push([kind, ...p, dice(n) * 6.28, w * (0.88 + 0.24 * dice(n + 300)), h * (0.88 + 0.24 * dice(n + 600))]); };
  for (let s = 36.2; s < 55; s += 0.95) add('green', C(s, -12.35 + (s - 33) * 0.0694), 0.85, 1.05);        // the hedge inside the bars
  for (const [i, s] of [34.6, 35.6, 36.8].entries()) add(i === 1 ? 'begonia' : 'green', C(s, -13.1), i === 1 ? 2.1 : 1, i === 1 ? 2.7 : 1.15);
  for (const [i, [s, t]] of [[333.2, -8.9], [334.2, -9.4], [332.6, -9.8]].entries()) add(i ? 'green' : 'begonia', A(s, t), i ? 1.15 : 2.4, i ? 1.2 : 3);
  for (let s = 313.4; s < 321; s += 0.95) add('green', A(s, -5), 0.95, 1.35);
  for (let s = 313.4; s < 317.5; s += 1.05) add('green', A(s, -6.4), 1, 1.3);
  for (let i = 0; i + 1 < RIM.length; i++) { const [a, b] = [RIM[i], RIM[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.95)); for (let j = 0; j < n; j++) { const k = (j + 0.5) / n; add('green', A(a[0] + (b[0] - a[0]) * k + 0.85, a[1] + (b[1] - a[1]) * k), 0.8, 1); } }
  for (const [s, t] of [[335.2, -5.6], [334.4, -5.3]]) add('green', A(s, t), 0.8, 0.9);
  const plants = [makePlants(list, [], ground), makePlants(heads.map(([s, t], i) => ['flax', ...A(s, t), i * 2, 0.75, 0.8]), [], { at: ground.at.bind(ground), top: (x, z) => ground.top(x, z) + 2.35 })];
  for (const p of plants) group.add(p);
  group.userData.update = (camera) => { for (const p of plants) p.userData.update(camera); };
  return group;
}
