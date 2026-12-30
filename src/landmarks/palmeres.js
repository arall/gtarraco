import * as THREE from 'three';
import { random } from '../city/buildings.js';
import { Pairs, Site, bench, inside, lamps } from './balco.js';
import { coverMaterial, gridMesh, loadKinds, reader } from './cover.js';
import { bushLeaf, bushShape, leafy, painted, raisePalms } from './palms.js';

/**
 * The edges of the Passeig de les Palmeres: its steps to the roundabout, the two walls with their beds under the Hotel Imperial Tarraco, the forecourt
 * and its stair, the two long steps beside the rail and the stairs from the sundial down to the gardens. The ground is made by scripts/landmarks/palmeres.py.
 * Measured: heights and lines (laser), lamps and planting (orthophoto), the piers of the steps (panoramas 1550, 1553, 1559).
 * The fence and the low walls of the square of the palms: place and height from the laser, looks from photographs of Wikimedia Commons.
 * Guessed: the coping and height of the wall of the terrace of the hotel and its west end (plants hide it from the laser, no photograph shows it), the parapets of the lower stairs, the drawing of the painted wall, the width of the slats, what the plaques of the northern walls say (left blank).
 */
const base = import.meta.env.BASE_URL + 'city/', TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const S = { wall: { m: 'rubble', t: [178, 156, 130] }, coping: { m: 'ashlar', t: [186, 172, 152] }, step: { m: 'travertine', t: [190, 168, 150] }, brick: { m: 'ashlar', t: [186, 160, 144], size: 0.16 }, dark: { m: 'plain', t: [38, 42, 46] }, steel: { m: 'metal_painted', t: [104, 92, 84] }, block: { m: 'ashlar', t: [190, 176, 150] },
  green: { m: 'stucco_rough', t: [38, 52, 26] }, soil: { m: 'stucco_rough', t: [92, 76, 58] }, rail: { m: 'metal_painted', t: [142, 136, 124] }, wood: { m: 'wood_painted', t: [112, 66, 48] }, white: { m: 'stucco_smooth', t: [222, 218, 222] }, orange: { m: 'plain', t: [214, 104, 46] }, lilac: { m: 'plain', t: [150, 146, 196] }, yellow: { m: 'plain', t: [226, 206, 96] } };
const A = [247.3, 142.1], D = [-0.156567, 0.987667], st = (s, t) => [A[0] + s * D[0] - t * D[1], A[1] + s * D[1] + t * D[0]];
const LAMPS = [[243.9, 149], [242.5, 157.8], [241.3, 167], [240.1, 174.2], [238.9, 183], [237.4, 192.6], [236, 199.8], [234.7, 209], [233.1, 217.9], [250.9, 149.6], [249.7, 158.2], [248.7, 167.7], [247.9, 175.1], [247, 183.9], [245.8, 193.4], [244.8, 201.5], [243.9, 209.8], [242.6, 218], [224.4, 246.6], [230, 249.4], [223.9, 257], [212.6, 257.8], [228.6, 261.2]];
/** Bins and taps for src/city/furniture.js: those by the steps from the panoramas, those on the walk beside a lamp as the photographs show. */
const THINGS = [['litter', 250.1, 139.2, 0.16], ['litter', 244.5, 138.4, 0.16], ['litter', 211.6, 258.6, 1], ['litter', 223.4, 255.9, 1], ['litter', 215.4, 274.8, 0.52], ['litter', 237.9, 192.0, 1.4], ['litter', 247.4, 174.5, 1.4], ['tap', 240, 244.4, 1.88], ['tap', 224.2, 267.1, 0.5], ['lamp', 231.9, 151.8, -1.4], ['lamp', 231.4, 160.3, -1.4]];
const TREES = [['carob', 227.6, 163.4, 7.6, 6.2, 0.2], ['olive', 221.7, 146, 4.4, 3.4, 0.15]];

export async function loadPalmeres() {
  const [data, buffer, kinds] = await Promise.all([fetch(base + 'palmeres.json').then((r) => r.json()), fetch(base + 'palmeres.bin').then((r) => r.arrayBuffer()), loadKinds(base + 'palmeres.png')]);
  const s = data.site; s.h = Float32Array.from(new Int16Array(buffer), (v) => v / 100); s.at = reader(s, s.h); s.kinds = kinds;
  return data;
}

/** Comes after prepareBalco, some of whose cells it takes over. */
export function preparePalmeres(data, city, ground, street, balco, things) {
  const s = data.site, own = new Set(s.cells), before = ground.at.bind(ground), n = ground.nx - 1, table = new Uint8Array(n * (ground.nz - 1));
  for (const c of own) ground.holes[c] = table[c] = 1;
  const mine = (x, z) => table[Math.floor((z - ground.z0) / ground.step) * n + Math.floor((x - ground.x0) / ground.step)];
  // Houses stand where they were measured
  ground.at = (x, z) => (!ground.plain && mine(x, z) ? s.at(x, z) : before(x, z));
  balco.site.cells = balco.site.cells.filter((c) => !own.has(c)); balco.site.west = []; data.balco = balco.site;
  const hill = [...s.low[0], ...s.low[1], [210.8, 227], [202, 224.2], [200, 190], [200, 117], [204.8, 118.9]], bare = (x, z) => inside(hill, x, z) && z < 180 || inside([[232, 134], [258, 147], [238, 147], [236, 170], [230, 170]], x, z);
  city.trees = city.trees.filter(([x, z]) => !bare(x, z));
  for (const [k, x, z, h, w, low] of TREES) city.trees.push([x, z, h, 0, { k, at: [x, z], h, low: h * low, w, full: 1, lean: [0, 0] }]);
  street.kerbs = street.kerbs.flatMap((k) => { const runs = [[]]; for (const p of k) if (inside(hill, p[0], p[1])) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(p); return runs.filter((r) => r.length > 1); });
  for (let i = things.length - 1; i >= 0; i--) { const [k, x, z] = things[i]; if (k === 'lamp' && inside(hill, x, z) || k === 'tap' && Math.hypot(x - 240.7, z - 145) < 1) things.splice(i, 1); }
}
/** After src/landmarks/balco.js has taken out what the map had there. */
export const palmeresThings = () => THINGS;

const at = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

/** Rubble that holds the ground on its right hand: `over` metres over it, capped. */
function wall(k, line, y, over, blocks, skin = S.wall, least = -Infinity) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], g = k.front(a, b), n = Math.max(1, Math.ceil(g.len / (k.fine ? 2 : 5)));
    const spot = (f) => { const x = Math.min(g.len - 0.1, Math.max(0.1, g.len * f)), h = (o) => { const p = g.world(x, 0, o); return y(p[0], p[2]); }; return [Math.min(h(-0.7), h(0)) - 0.5, Math.max(h(0.8), h(1.3), least) + over]; };
    for (let j = 0; j < n; j++) {
      const [l0, t0] = spot(j / n), [l1, t1] = spot((j + 1) / n), x0 = g.len * j / n, x1 = g.len * (j + 1) / n;
      for (const o of [-0.2, 0.2]) g.quad([x0, l0, o], [x1, l1, o], [x1, t1, o], [x0, t0, o], skin, [0, 0, o]);
      g.quad([x0, t0 + 0.08, -0.25], [x1, t1 + 0.08, -0.25], [x1, t1 + 0.08, 0.25], [x0, t0 + 0.08, 0.25], S.coping, [0, 1, 0]);
      for (const o of [-0.25, 0.25]) g.quad([x0, t0 - 0.02, o], [x1, t1 - 0.02, o], [x1, t1 + 0.08, o], [x0, t0 + 0.08, o], S.coping, [0, 0, o]);
    }
    for (const x of [0, g.len]) { const [l, t] = spot(x / g.len); g.box(x - 0.2, x + 0.2, l, t + 0.08, -0.2, 0.2, skin, 'b'); }
    blocks?.add(a, b, spot(0.5)[1] + 0.4);
  }
}

/** From `a` to `b` along the upper edge, going down towards the right hand of a-b: `n` steps of `deep`, solid down to `foot`. */
function flight(k, a, b, top, low, n, deep, foot, side = 0) {
  const g = k.front(a, b), rise = (top - low) / n;
  for (let i = 0; i < n - 1; i++) g.box(0, g.len, foot, top - (i + 1) * rise, i * deep, (i + 1) * deep, S.step, 'b');
  // parapets of cut stone at both sides, in slanting pieces
  if (side) for (const x of [-0.3, g.len]) { const e = n * deep, P = (u, h, o) => [x + u * 0.3, h, o]; for (const u of [0, 1]) g.quad(P(u, foot, 0), P(u, foot, e), P(u, low + side, e), P(u, top + side, 0), S.block, [u ? 1 : -1, 0, 0]); g.quad(P(0, top + side, 0), P(1, top + side, 0), P(1, low + side, e), P(0, low + side, e), S.coping, [0, 1, 0.3]); g.quad(P(0, foot, e), P(1, foot, e), P(1, low + side, e), P(0, low + side, e), S.block, [0, 0, 1]); }
}
const slab = (k, x0, z0, x1, z1, h, foot) => k.front([x0, z0], [x1, z0]).box(0, x1 - x0, foot, h, 0, z1 - z0, S.step, 'b');

/** The four steps between their brick piers, the ends of the beds, the column with the plan of the town. */
function steps(k, y, blocks) {
  const low = 45.46, high = 46.1, rise = (high - low) / 4;
  [1.9, 3.1, 4.3, 5.5].forEach((s, i) => { const a = st(s, i ? 3.4 : 6.6), b = st(s, i ? -3.7 : -4.8), g = k.front(b, a); g.box(0, g.len, low - 0.4, low + rise * (i + 1), -(6.0 - s), 0, S.step, 'b'); });
  for (const [t0, t1, e0, e1] of [[-5.0, -3.7, -8.25, -5.0], [3.4, 4.7, 4.7, 6.55]]) {
    const back = (s0, s1, a, b, h) => { const g = k.front(st(s0, a), st(s0, b)); g.box(0, g.len, low - 0.3, h - 0.07, 0, s1 - s0, S.brick, 'b'); g.box(-0.03, g.len + 0.03, h - 0.07, h, -0.03, s1 - s0 + 0.03, S.coping, 'b'); if (k.fine) for (const x of [0.25, 0.75]) g.box(g.len * x - 0.16, g.len * x + 0.16, h - 0.36, h - 0.22, -0.02, 0, S.dark); if (k.fine) blocks?.add(st(s0, a), st(s0, b), h); };
    back(3.0, 4.5, t0, t1, 46.5); back(4.5, 6.1, t0, t1, 46.95); back(4.9, 5.7, e0, e1, 46.45);
  }
  const g = k.front([241.4, 145.35], [240.6, 145.2]); g.box(0, g.len, y(241, 145.2) - 0.1, y(241, 145.2) + 1.95, -0.16, 0.16, S.steel, 'b'); g.box(0.1, g.len - 0.1, y(241, 145.2) + 0.9, y(241, 145.2) + 1.8, 0.16, 0.18, S.white, 'b'); blocks?.add([241.4, 145.35], [240.6, 145.2], 48);
}

/** Two steps that run beside the rail: the walk lies half a metre over the slabs there. */
function longSteps(k, s, y) {
  const near = (line, z) => { let i = 0; while (i < line.length - 2 && line[i + 1][1] < z) i++; const [a, b] = [line[i], line[i + 1]], f = Math.min(1, Math.max(0, (z - a[1]) / (b[1] - a[1]))); return a[0] + (b[0] - a[0]) * f; };
  const zs = [226.2]; while (zs.at(-1) < 256) zs.push(Math.min(256, zs.at(-1) + (k.fine ? 1 : 2.5))); const row = zs.map((z) => { const a = near(s.long, z), b = near(s.long2, z), top = y(a - 0.95, z) + 0.045, low = y(b + 0.9, z), e = Math.min(1, (z - 226.2) / 0.5, (256 - z) / 0.5); return [z, a, b, Math.max(top, low + 0.02), low, e]; }), f = k.f;
  for (let i = 0; i + 1 < row.length; i++) { const [p, q] = [row[i], row[i + 1]], Q = (x, h, u, v, hint) => f.quad([x(p), h(p), p[0]], [x(q), h(q), q[0]], [v(q)[0], v(q)[1], q[0]], [v(p)[0], v(p)[1], p[0]], S.step, hint), mid = (r) => (r[3] + r[4]) / 2;
    Q((r) => r[1] - 0.9, (r) => r[3], 0, (r) => [r[1], r[3]], [0, 1, 0]); Q((r) => r[1], mid, 0, (r) => [r[1], r[3]], [1, 0, 0]); Q((r) => r[1], mid, 0, (r) => [Math.max(r[2], r[1] + 0.35), mid(r)], [0, 1, 0]); Q((r) => Math.max(r[2], r[1] + 0.35), (r) => r[4] - 0.2, 0, (r) => [Math.max(r[2], r[1] + 0.35), mid(r)], [1, 0, 0]); }
  // benches of planks stand on the upper level with their backs to the rail
  for (const [a, b] of [[[244.0, 236.0], [243.6, 240.2]], [[244.85, 225.1], [244.55, 229.6]], [[242.7, 229.0], [242.9, 225.3]]]) { const g = k.front(b, a), n = Math.max(1, Math.round(g.len / 2.5)); for (let i = 0; i < n; i++) { const p = g.world(g.len * (i + 0.5) / n, 0, 0.4), h = y(p[0] - 1.2, p[2]) + 0.03; bench(k, g, g.len * (i + 0.5) / n, h, -1); } }
}

/** Closed on all sides but below, from `foot` to `top`, both functions of x. */
function solid(g, x0, x1, o0, o1, foot, top, skin, long = 1) {
  const m = Math.max(1, Math.ceil((x1 - x0) / long));
  for (let i = 0; i < m; i++) { const a = x0 + (x1 - x0) * i / m, b = x0 + (x1 - x0) * (i + 1) / m; g.quad([a, top(a), o0], [b, top(b), o0], [b, top(b), o1], [a, top(a), o1], skin, [0, 1, 0]); for (const o of [o0, o1]) g.quad([a, foot(a), o], [b, foot(b), o], [b, top(b), o], [a, top(a), o], skin, [0, 0, o === o1 ? 1 : -1]); }
  for (const x of [x0, x1]) g.quad([x, foot(x), o0], [x, foot(x), o1], [x, top(x), o1], [x, top(x), o0], skin, [x === x0 ? -1 : 1, 0, 0]);
}
/** Flat slats under one straight handrail. */
function slats(k, g, x0, x1, ground, posts = []) {
  const h0 = ground(x0), h1 = ground(x1), h = (x) => h0 + (h1 - h0) * (x - x0) / (x1 - x0), n = Math.round((x1 - x0) / (k.fine ? 0.125 : 0.5)), w = k.fine ? 0.036 : 0.14;
  for (let i = 0; i <= n; i++) { const x = x0 + w + (x1 - x0 - 2 * w) * i / n; g.box(x - w, x + w, h(x), h(x) + 1.0, -0.02, 0.01, S.rail, 'b'); g.quad([x - w, h(x), -0.02], [x + w, h(x), -0.02], [x + w, h(x) + 1, -0.02], [x - w, h(x) + 1, -0.02], S.rail, [0, 0, -1]); }
  solid(g, x0 - 0.05, x1 + 0.05, -0.09, 0.07, (x) => h(x) + 1.0, (x) => h(x) + 1.07, S.wood, 99);
  for (const x of posts) solid(g, x - 0.09, x + 0.09, -0.06, 0.05, () => h(x), () => h(x) + 1.12, S.rail);
}
/** A round kerb about a palm. */
function ring(k, [px, pz, r], foot, top, thick) {
  const m = k.fine ? 16 : 8, q = (i, e) => [px + Math.cos(i / m * TAU) * e, pz + Math.sin(i / m * TAU) * e];
  for (let i = 0; i < m; i++) { const [a, b, c, d] = [q(i, r), q(i + 1, r), q(i + 1, r - thick), q(i, r - thick)]; k.f.quad([a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], S.brick, [a[0] - px, 0, a[1] - pz]); k.f.quad([a[0], top, a[1]], [b[0], top, b[1]], [c[0], top, c[1]], [d[0], top, d[1]], S.brick, [0, 1, 0]); k.f.tri([d[0], top - 0.03, d[1]], [c[0], top - 0.03, c[1]], [px, top - 0.03, pz], S.soil, [0, 1, 0]); }
}
/** What stands on the edges of the square of the palms: a step of up to half a metre over the walk by the rail, a fence on it, the planter of a palm, low walls that end it. */
const EDGE = [[219.8, 272.25], [234.3, 263.9]], PLANTER = [229.6, 266.7, 0.95], FENCE = [[240.85, 248.5], [241.5, 242.2]], LOW = [[239.55, 256.0], [240.8, 249.6]];
/** Beside the gap in the north, from west to east: ends, tops of three stretches going down, the side of the plaques. */
const GATES = [[[242.65, 219.15], [246.65, 219.78], [46.35, 46.06, 45.86], 1], [[242.1, 224.3], [245.75, 224.92], [46.37, 46.12, 45.88], -1]];
function edge(k, y, blocks) {
  const levels = (g) => { const Y = (o) => (x) => { const p = g.world(x, 0, o); return y(p[0], p[2]); }; return [Y(-0.85), Y(0.85)]; }, stop = (g, x0, x1, h) => { const [p, q] = [g.world(x0, 0, 0), g.world(x1, 0, 0)]; blocks?.add([p[0], p[2]], [q[0], q[2]], h); };
  { const g = k.front(...EDGE), [high, low] = levels(g), foot = (x) => low(x) - 0.3, [px, pz, r] = PLANTER, s = (px - EDGE[0][0]) * g.X[0] + (pz - EDGE[0][1]) * g.X[1];
    solid(g, 0, g.len, -0.45, 0.42, foot, (x) => Math.max(high(x), low(x)) + 0.04, S.brick);
    solid(g, s + r - 0.06, g.len, -0.25, 0.25, foot, (x) => high(x) + 0.68, S.brick);
    slats(k, g, 2, s - r - 0.05, (x) => high(x) + 0.04); ring(k, PLANTER, low(s) - 0.3, high(s) + 0.1, 0.2);
    stop(g, 2, s - r, high(s) + 1.1); stop(g, s + r, g.len, high(s) + 0.7); }
  { const g = k.front(...FENCE), [high] = levels(g); slats(k, g, 0, g.len, (x) => high(x) + 0.04, [g.len / 2]); stop(g, 0, g.len, high(0) + 1.1); }
  { const g = k.front(...LOW), [, low] = levels(g); solid(g, 0, g.len, -0.2, 0.2, (x) => low(x) - 0.3, () => 45.76, S.brick); stop(g, 0, g.len, 45.8); }
  ring(k, [221, 272.7, 0.8], y(221, 272.7) - 0.4, y(221, 272.7) + 0.14, 0.18);
  for (const [a, b, tops, side] of GATES) {
    const g = k.front(a, b), at = (x) => { const p = g.world(x, 0, 0); return y(p[0], p[2]); }, x = [0, g.len * 0.42, g.len * 0.72, g.len], slope = (t, i) => (v) => t - (i < 2 ? 0 : 0.3 * Math.max(0, (v - x[2] - 0.45) / (x[3] - x[2] - 0.45)));
    tops.forEach((t, i) => { const top = slope(t, i); solid(g, x[i], x[i + 1], -0.23, 0.23, (v) => at(v) - 0.4, top, S.brick, 0.5); if (k.fine) for (let j = 0; j < 3 - i; j++) { const u = x[i] + 0.3 + j * 0.36, o = side * 0.236; g.quad([u, t - 0.34, o], [u + 0.3, t - 0.34, o], [u + 0.3, t - 0.18, o], [u, t - 0.18, o], S.dark, [0, 0, side]); } });
    stop(g, 0, g.len, tops[0]);
  }
}

/** Three flights with landings from the sundial to the path of the gardens. Heights from the laser: 42.4, 40.6, 38.9, 37.45. */
function down(k) {
  flight(k, [249.8, 250.0], [249.8, 247.1], 42.42, 40.6, 11, 0.35, 38, 0.8);
  slab(k, 253.6, 248.7, 258.1, 252.4, 40.6, 37); slab(k, 252.9, 247.1, 255.6, 250.0, 40.58, 37);
  flight(k, [258.1, 248.7], [255.7, 248.7], 40.6, 38.92, 10, 0.34, 37, 0.7);
  slab(k, 255.7, 243.3, 258.1, 245.4, 38.92, 36.6);
  flight(k, [258.1, 243.3], [255.7, 243.3], 38.92, 37.45, 9, 0.31, 36.4, 0.7);
  for (const [a, b, h] of [[[258.25, 252.4], [258.25, 248.7], 41.2], [[253.6, 252.5], [258.4, 252.5], 41.2], [[253.0, 246.95], [255.6, 246.95], 41.3], [[258.25, 245.4], [258.25, 243.3], 39.6], [[255.55, 245.4], [255.55, 243.3], 39.6]]) { const g = k.front(a, b); g.box(0, g.len, 36.6, h, -0.15, 0.15, S.block, 'b'); g.quad([0, 36.6, -0.15], [g.len, 36.6, -0.15], [g.len, h, -0.15], [0, h, -0.15], S.block, [0, 0, -1]); }
}

/** The painted wall that closes the dell under the terrace of the pool. */
function painting(k, y, blocks) {
  const a = [212.65, 243.2], b = [221.85, 235.0], g = k.front(a, b), n = 5;
  for (let i = 0; i < n; i++) { const x0 = g.len * i / n, x1 = g.len * (i + 1) / n, p = g.world((x0 + x1) / 2, 0, 1), h = y(p[0], p[2]), t = h + 1.75, m = (x0 + x1) / 2; g.box(x0, x1, h - 0.4, t, -0.1, 0.1, S.white, 'b'); g.quad([x0, h - 0.4, -0.1], [x1, h - 0.4, -0.1], [x1, t, -0.1], [x0, t, -0.1], S.white, [0, 0, -1]);
    const c = [S.orange, S.lilac, S.yellow, S.lilac, S.orange][i]; g.tri([x0, h, 0.115], [x1, h, 0.115], [m + (i % 2 ? 0.7 : -0.6), t - 0.15, 0.115], c, [0, 0, 1]); if (k.fine) for (let q = 0; q < 4; q++) { const x = x0 + (x1 - x0) * (0.12 + q * 0.22), u = h + 0.5 + 0.25 * ((q * 7 + i * 3) % 4); g.quad([x, u, 0.12], [x + 0.3, u + 0.12, 0.12], [x + 0.36, u + 0.4, 0.12], [x + 0.05, u + 0.3, 0.12], [S.yellow, S.white, S.orange, S.lilac][(q + i) % 4], [0, 0, 1]); } }
  if (k.fine) blocks?.add(a, b, 48);
}

/** Points every `step` metres along lines, `out` to their right hand; third, where the ground is level behind the wall. */
const along = (line, step, out) => line.slice(1).flatMap((b, i) => { const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)); return Array.from({ length: n }, (_, j) => { const p = at(a, b, (j + 0.5) / n); const to = (o) => [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o]; return [...to(out), to(Math.max(out, 1.15))]; }); });

export function makePalmeres(data, ground, blocks, terrain, materials) {
  const s = data.site, group = new THREE.Group(), pairs = new Pairs(group), y = (x, z) => ground.at(x, z); group.name = 'palmeres';
  const paved = [...data.outline.map((p) => p[0]), data.balco.paved, ...s.beside, s.hotel], open = data.outline.flatMap((p) => p.slice(1)), known = new Map(), kept = new Map();
  const on = (i, j) => { const key = (j + 1) * (s.nx + 2) + i + 1; if (!kept.has(key)) kept.set(key, paved.some((r) => inside(r, s.x0 + i * s.step, s.z0 + j * s.step))); return kept.get(key); };
  const dry = (i, j) => { const key = j * s.nx + i; if (!known.has(key)) known.set(key, on(i - 1, j - 1) && on(i + 1, j - 1) && on(i + 1, j + 1) && on(i - 1, j + 1) && !open.some((r) => inside(r, s.x0 + i * s.step, s.z0 + j * s.step))); return known.get(key); };
  group.add(gridMesh(s, ground, [s.h], (i, j) => ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => dry(i + a, j + b)) ? null : 0), coverMaterial(terrain, s.kinds, s)));
  const site = (make, reach) => pairs.add(...[true, false].map((fine) => { const k = new Site(fine); make(k, fine ? blocks : null); return k.yard.build(materials, null); }), reach);
  site((k, b) => steps(k, y, b), 24);
  site((k, b) => { wall(k, s.low[0], y, 0.12, b); wall(k, s.up[0], y, 0.3, b); wall(k, s.low[1].slice(0, 6), y, 0.12, b); wall(k, s.up[1].slice(0, 3), y, 0.3, b); }, 24);
  site((k, b) => { wall(k, s.low[1].slice(5), y, 0.12, b); wall(k, s.up[1].slice(2), y, 0.3, b); }, 24);
  site((k, b) => { wall(k, [[201.3, 165.5], [207.5, 165.5], ...s.terrace.slice(1, 6)], y, 0.35, b, S.wall, 50.9); wall(k, s.terrace.slice(5, 16), y, 0.35, b); }, 24);
  site((k, b) => { wall(k, s.terrace.slice(15), y, 0.35, b); wall(k, s.ledge, y, 0.12, b); }, 24);
  site((k) => { const [a, b, c, d] = s.stairs, l = Math.hypot(...[0, 1].map((i) => (c[i] + d[i] - a[i] - b[i]) / 2)), hi = y(...at(a, [226, 141], 0.35)), lo = y(...at(d, [234, 126], 0.2)); flight(k, b, a, hi, lo, 13, l / 13, lo - 0.4, 0.45); s.island.forEach((p, i) => { const g = k.front(p, s.island[(i + 1) % 12]); g.box(0, g.len, y(...p) - 0.2, y(...p) + 0.16, -0.16, 0, S.coping, 'b'); g.quad([0, y(...p) - 0.2, -0.16], [g.len, y(...p) - 0.2, -0.16], [g.len, y(...p) + 0.16, -0.16], [0, y(...p) + 0.16, -0.16], S.coping, [0, 0, -1]); }); }, 20);
  site((k) => longSteps(k, s, y), 24); site((k, b) => edge(k, y, b), 24); site((k) => down(k), 24); site((k, b) => painting(k, y, b), 22);
  // a dark heart, so that no light comes through the hedge
  const hedge = s.up[1].slice(1, 6), heart = (k) => { for (let i = 0; i + 1 < hedge.length; i++) { const g = k.front(hedge[i], hedge[i + 1]), n = Math.ceil(g.len / 4); for (let j = 0; j < n; j++) { const p = g.world(g.len * (j + 0.5) / n, 0, 1.2), h = y(p[0], p[2]); g.box(g.len * j / n, g.len * (j + 1) / n, h - 0.3, h + 1.55, 0.55, 1.75, S.green, 'b'); g.quad([g.len * j / n, h - 0.3, 0.55], [g.len * (j + 1) / n, h - 0.3, 0.55], [g.len * (j + 1) / n, h + 1.55, 0.55], [g.len * j / n, h + 1.55, 0.55], S.green, [0, 0, -1]); } } };
  site(heart, 24);
  lamps(group, (x, z) => ground.top(x, z), blocks, [LAMPS, []], pairs);
  const rnd = random(2612), strew = (list, material, cards, seed) => { const o = new THREE.InstancedMesh(bushShape(seed, cards), material, list.length), c = new THREE.Color(); list.forEach(([x, h, z, w, t, tone = [1, 1, 1]], i) => { o.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, h, z), new THREE.Quaternion().setFromAxisAngle(UP, rnd() * TAU), new THREE.Vector3(w, t, w))); o.setColorAt(i, c.setRGB(...tone)); }); o.computeBoundingSphere(); o.computeBoundingBox(); o.receiveShadow = true; group.add(o); };
  const green = [], yellow = [], LEAF = [1.35, 1.5, 0.95], put = (list, p, w, h, up = 0, tone = LEAF) => list.push([p[0], y(...(p[2] ?? p)) + up - 0.1, p[1], w * (0.85 + rnd() * 0.3), h * (0.85 + rnd() * 0.3), tone.map((v) => v * (0.85 + rnd() * 0.3))]);
  for (const [o, up] of [[0.5, 0], [0.5, 0.75], [1.8, 0], [1.8, 0.75], [1.15, 1.05]]) for (const p of along(hedge, 0.85, o)) put(green, p, 1.2, 1.05, up);
  for (const o of [0.45, 0.85]) for (const p of along(s.low[1].slice(0, 9), 0.75, o)) put(o < 0.6 ? yellow : green, p, 0.95, 0.8, 0, o < 0.6 ? [1, 1, 1] : LEAF);
  for (const p of along(s.low[0].slice(0, 7), 0.9, 1.1)) put(yellow, p, 1.0, 0.8, 0, [1, 1, 1]);
  for (const p of along(s.up[0], 0.9, 0.75)) put(rnd() < 0.4 ? yellow : green, p, 1.1, 1.15);
  for (const o of [0.9, 2]) for (const p of along(s.terrace.slice(4), 1.5, o)) if (rnd() < 0.75) put(green, p, 1.3, 1.5, 0, [1.1, 1.2, 0.85]);
  for (const [x, z] of [[226, 171], [227.4, 178]]) for (let i = 0; i < 5; i++) put(green, [x + rnd() * 1.6 - 0.8, z + rnd() * 1.6 - 0.8], 2.2, 3.2);
  for (let i = 0; i < 10; i++) { const a = rnd() * TAU, r = rnd() * 1.3; put(green, [221.7 + Math.cos(a) * r, 146 + Math.sin(a) * r], 0.9, 0.8); }
  strew(green, bushLeaf(), 7, 5);
  strew(yellow, leafy(painted(256, 256, (k, q) => { for (let i = 0; i < 230; i++) { const a = q() * TAU, o = 112 * q() ** 0.6; k.fillStyle = `hsl(${84 + q() * 20} 34% ${17 + q() * 14}%)`; k.beginPath(); k.ellipse(128 + Math.cos(a) * o, 128 + Math.sin(a) * o, 12, 5, a, 0, 7); k.fill(); } for (let i = 0; i < 46; i++) { const a = q() * TAU, o = 106 * q() ** 0.55; k.fillStyle = `hsl(${44 + q() * 8} 88% ${52 + q() * 10}%)`; k.beginPath(); k.arc(128 + Math.cos(a) * o, 128 + Math.sin(a) * o, 3.4 + q() * 2, 0, 7); k.fill(); } }, 23), 256, 0.25), 7, 6);
  pairs.add(...raisePalms('phoenix', [{ at: [234.2, y(234.2, 137.7), 137.7], stem: 5.0, size: 2.9, girth: 1.2, lean: [0.1, 0] }], 61), 16);
  pairs.add(...raisePalms('chamaerops', [[222.6, 170.4, 1.6, 1.3], [223.1, 174, 1.1, 1.2], [221.8, 178.6, 1.9, 1.4], [230.0, 135.9, 0.9, 1.1]].map(([x, z, stem, size]) => ({ at: [x, y(x, z), z], stem, size, girth: 0.75, lean: [0.2, 0.1] })), 62), 16);
  group.userData.update = (camera) => { pairs.update(camera); return false; };
  return group;
}
