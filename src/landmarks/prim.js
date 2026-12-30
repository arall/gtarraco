import * as THREE from 'three';
import { Letters, skin } from '../fronts/core.js';
import { makePlants } from '../city/plants.js';
import { Pairs } from './balco.js';
import { Site } from './circus_head.js';
import { KINDS, coverMaterial, gridMesh, reader } from './cover.js';

/**
 * What stands on Plaça del General Prim. By the church: its steps with ramp and railings, the platform before the convent, the rubble walls round the trees
 * and the bed of palms, the stairs down to Rebolledo, the concrete wall with its rusty parapet, the wall over the plot of the Roman theatre. On the island:
 * the old stone, grasses, signposts, two panels, signs, motorbikes. On the terrace: fountain and umbrellas; the separators along the lane for walkers.
 * Plan and heights come from scripts/ground/prim_ground.py, which says what was measured and what was guessed; paving, lamps, trees and tables are there too.
 * Measured here: tops of the walls, the stone, panels (LiDAR, panoramas, 0.1 m). Guessed: the backs of what is seen from one side, the ship on the fountain
 * (about 60 cm high, drawn simply), which motorbikes stand there, four of the ten palms, the masks on the walls (plain ovals). The posters of the panels are fields of colour, scrawls are left out.
 */
const base = import.meta.env.BASE_URL + 'city/', paint = (m, t, wear = 0.3) => skin({ m, t, wear });
const S = {
  step: paint('ashlar', [188, 180, 166], 0.5), nose: paint('stucco_old', [196, 188, 172], 0.5), dark: paint('concrete', [118, 112, 104], 0.7), ramp: paint('concrete', [142, 138, 130], 0.5), rubble: skin({ m: 'rubble', t: [186, 160, 122], wear: 0.45, size: 'large', shape: 'rough' }), cap: paint('stucco_old', [186, 164, 130], 0.6),
  pier: paint('stucco_old', [168, 144, 112], 0.8), poured: paint('concrete', [184, 168, 150], 0.45), slab: paint('concrete', [194, 180, 164], 0.4), rust: paint('metal_rust', [168, 106, 78], 0.5), cream: paint('stucco_smooth', [202, 184, 156], 0.4), sill: paint('concrete', [176, 162, 146], 0.4),
  steel: paint('metal_painted', [118, 124, 128], 0.3), box: paint('metal_painted', [128, 144, 156], 0.35), iron: paint('metal_painted', [46, 50, 52], 0.2), black: paint('panel', [28, 30, 32], 0.2), grey: paint('metal_painted', [138, 140, 138], 0.2), brass: paint('metal_painted', [172, 138, 76], 0.3),
  ochre: paint('stucco_rough', [206, 186, 152], 0.4), plinth: paint('stucco_rough', [200, 178, 142], 0.5), brick: paint('brick_red', [172, 92, 66], 0.4), old: paint('stucco_old', [184, 154, 108], 0.8), carved: paint('stucco_old', [152, 138, 112], 0.9), sail: paint('stucco_rough', [66, 70, 74], 0.6), tread: paint('ashlar', [156, 146, 130], 0.7), riser: paint('concrete', [118, 110, 98], 0.8), cast: paint('metal_painted', [84, 88, 92], 0.4), pebble: paint('stucco_old', [206, 192, 168], 0.4),
  sign: paint('metal_painted', [150, 134, 88], 0.3), white: paint('panel', [230, 230, 224], 0.1), yellow: paint('panel', [226, 176, 62], 0.1), red: paint('panel', [190, 40, 34], 0.1), blue: paint('panel', [36, 84, 168], 0.1), green: paint('panel', [70, 144, 62], 0.1), orange: paint('panel', [218, 112, 48], 0.1),
  violet: paint('panel', [98, 62, 120], 0.1), glass: paint('panel', [196, 208, 206], 0.05), cloth: paint('fabric', [232, 228, 218], 0), pole: paint('metal_painted', [186, 186, 182], 0.1), concrete: paint('concrete', [158, 150, 138], 0.5), rubber: paint('plain', [34, 34, 36], 0.1), wood: paint('wood_old', [150, 128, 98], 0.6), soil: paint('stucco_old', [150, 122, 88], 0.4), trunk: paint('wood_old', [96, 74, 58], 0.8), bark: paint('wood_old', [138, 116, 96], 0.6), plaster: paint('stucco_old', [206, 190, 160], 0.8), blue_wall: paint('stucco_rough', [98, 148, 158], 0.3), patchy: paint('stucco_old', [196, 172, 142], 0.9), ledge: skin({ m: 'rubble', t: [168, 146, 118], wear: 0.9, size: 'medium', shape: 'rough' }), worn: paint('concrete', [170, 150, 126], 0.9), sheet: paint('panel', [92, 88, 88], 0.3), pale: paint('panel', [176, 172, 168], 0.3), teal: paint('panel', [66, 158, 160], 0.2),
};

export async function loadPrim() {
  const [data, ...grids] = await Promise.all([['prim.json', 'json'], ['prim.bin', 'arrayBuffer'], ['prim_base.bin', 'arrayBuffer'], ['prim_plot.bin', 'arrayBuffer']].map(([n, k]) => fetch(base + n).then((r) => { if (!r.ok) throw new Error(n); return r[k](); })));
  const s = data.site; [s.h, s.base, s.deep.h] = grids.map((b) => Float32Array.from(new Int16Array(b), (v) => v / 100)); s.at = reader(s, s.h); s.under = reader(s, s.base); s.deep.at = reader(s.deep, s.deep.h);
  return data;
}

/** From now on the ground is `height` in the finer cells; who has kept the older `ground.at` keeps its heights. */
function lift(s, ground, height) {
  const n = ground.nx - 1, own = new Uint8Array(n * (ground.nz - 1)), before = ground.at.bind(ground); for (const c of s.cells) own[c] = 1;   // a table: the ground is asked by the million
  ground.at = (x, z) => (!ground.plain && own[Math.floor((z - ground.z0) / ground.step) * n + Math.floor((x - ground.x0) / ground.step)] ? height(x, z) : before(x, z));
}
/** Puts the finer ground in place of its cells; the paving is laid on it before the steps are there. Houses go on standing where they were measured. */
export function preparePrim({ site: s }, ground, city) {
  const n = ground.nx - 1;
  ground.holes ??= new Uint8Array(n * (ground.nz - 1));
  for (const c of [...s.cells, ...s.deep.cells]) ground.holes[c] = 1;
  lift(s, ground, s.under); lift(s.deep, ground, s.deep.at);
  // The map has a plain wall along the plot of the theatre, partly in the street
  city.walls = city.walls.flatMap((w) => { if (w.c || !w.p.some(([x, z]) => x > -405 && x < -355 && z > 368 && z < 396)) return [w]; const rest = w.p.filter(([x, z]) => x < -405 || z > 396); return rest.length > 1 && w.p.length > 20 ? [{ ...w, p: rest }] : []; });
}

const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const signed = (r) => Math.sign(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
/** A block with its back as well. */
const block = (f, x0, x1, h0, h1, o0, o1, s) => { f.box(x0, x1, h0, h1, o0, o1, s); f.quad([x1, h0, o0], [x0, h0, o0], [x0, h1, o0], [x1, h1, o0], s, [0, 0, -1]); };

/** Treads of one height each: the top, a paler edge, and the riser down to the next. */
function treads(k, list, s, edge, deep = 0.3) {
  for (const { rings, h } of list) for (const [ring, ...holes] of rings) {
    k.flat(ring, h, s, holes);
    const way = signed(ring);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (far(a, b) < 0.02) return; const out = [(b[1] - a[1]) * way, 0, (a[0] - b[0]) * way]; k.f.quad([a[0], h - deep, a[1]], [b[0], h - deep, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], edge, out); });
  }
}

/** A wall along a line, mitred: `top(x, z)` its height, `foot(x, z, side)` how far down each face goes; a cap of flat stones on it. */
function wall(k, line, half, top, foot, s, cap, { blocks = null, over = 0.04, thick = 0.1, up = 0.8 } = {}) {
  const pts = []; line.forEach((p, i) => { if (!i) { pts.push(p); return; } const a = line[i - 1], n = Math.max(1, Math.ceil(far(a, p) / (k.fine ? 0.7 : 3))); for (let j = 1; j <= n; j++) pts.push(mix(a, p, j / n)); });
  const N = pts.map((p, i) => { const u = [pts[i - 1], p, pts[i + 1]], d = []; for (const [a, b] of [[u[0], u[1]], [u[1], u[2]]]) if (a && b) { const l = far(a, b); d.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]); } const m = d.length > 1 ? [d[0][0] + d[1][0], d[0][1] + d[1][1]] : [d[0][0] * 2, d[0][1] * 2], q = 2 / Math.max(0.9, m[0] ** 2 + m[1] ** 2); return [m[0] * q, m[1] * q]; });
  const at = (i, side, w, h) => [pts[i][0] + N[i][0] * side * w, h, pts[i][1] + N[i][1] * side * w];
  for (let i = 0; i + 1 < pts.length; i++) {
    const t = [i, i + 1].map((j) => top(...pts[j]));
    for (const side of [-1, 1]) {
      const o = [N[i][0] * side, 0, N[i][1] * side], low = [i, i + 1].map((j) => { const p = at(j, side, half + 0.2, 0); return Math.min(foot(p[0], p[2]) - 0.3, t[j - i] - 0.2); });
      k.f.quad(at(i, side, half, low[0]), at(i + 1, side, half, low[1]), at(i + 1, side, half, t[1] - thick), at(i, side, half, t[0] - thick), s, o);
      k.f.quad(at(i, side, half + over, t[0] - thick), at(i + 1, side, half + over, t[1] - thick), at(i + 1, side, half + over, t[1]), at(i, side, half + over, t[0]), cap, o);
      k.f.quad(at(i, side, half, t[0] - thick), at(i + 1, side, half, t[1] - thick), at(i + 1, side, half + over, t[1] - thick), at(i, side, half + over, t[0] - thick), cap, [0, -1, 0]);
    }
    k.f.quad(at(i, -1, half + over, t[0]), at(i + 1, -1, half + over, t[1]), at(i + 1, 1, half + over, t[1]), at(i, 1, half + over, t[0]), cap, [0, 1, 0]);
  }
  for (const [i, j] of [[0, 1], [pts.length - 1, pts.length - 2]]) { const h = top(...pts[i]), o = [pts[i][0] - pts[j][0], 0, pts[i][1] - pts[j][1]], low = Math.min(foot(...pts[i]), h) - 0.6; k.f.quad(at(i, -1, half + over, h - thick), at(i, 1, half + over, h - thick), at(i, 1, half + over, h), at(i, -1, half + over, h), cap, o); k.f.quad(at(i, -1, half, low), at(i, 1, half, low), at(i, 1, half, h - thick), at(i, -1, half, h - thick), s, o); }
  if (blocks) for (let i = 0; i + 1 < line.length; i++) blocks.add(line[i], line[i + 1], Math.max(top(...line[i]), top(...line[i + 1])) + up);
}

/** Heights along a line of [x, z, h]: the nearest place on it counts. */
const along = (list) => (x, z) => { let best = 1e9, h = 0; for (let i = 0; i + 1 < list.length; i++) { const [a, b] = [list[i], list[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; h = a[2] + (b[2] - a[2]) * t; } } return h; };
const CH = [[-355.45, 330.66], [-359.59, 349.41]], CL = far(...CH), CD = [(CH[1][0] - CH[0][0]) / CL, (CH[1][1] - CH[0][1]) / CL];
/** Metres along the front of the church and out of it. */
const ch = (s, o) => [CH[0][0] + CD[0] * s + CD[1] * o, CH[0][1] + CD[1] * s - CD[0] * o];

function church(k, s, b) {
  treads(k, s.church, S.step, S.nose); treads(k, s.platform, S.step, S.nose);
  const h = (x) => 20.98 - 0.1167 * Math.min(10.8, Math.max(0, x - 12.1)), out = 1.05, wide = 0.12;
  // the ramp and its low wall towards the square
  for (const [x0, x1] of [[12.1, 15.7], [15.7, 19.3], [19.3, 22.9]]) {
    const P = (x, o, y) => [ch(x, o)[0], y, ch(x, o)[1]], n = [CD[1], 0, -CD[0]], g = (x) => s.at(...ch(x, out + 0.25)) - 0.3;
    k.f.quad(P(x0, -0.05, h(x0)), P(x1, -0.05, h(x1)), P(x1, out, h(x1)), P(x0, out, h(x0)), S.ramp, [0, 1, 0]);
    k.f.quad(P(x0, out, g(x0)), P(x1, out, g(x1)), P(x1, out, h(x1) + 0.03), P(x0, out, h(x0) + 0.03), S.dark, n);
    k.f.quad(P(x0, out - wide, h(x0) + 0.03), P(x1, out - wide, h(x1) + 0.03), P(x1, out, h(x1) + 0.03), P(x0, out, h(x0) + 0.03), S.dark, [0, 1, 0]);
  }
  {        // its foot closed, and a floor under it all, so that no light comes through where ramp, step and wall meet
    const P = (x, o, y) => [ch(x, o)[0], y, ch(x, o)[1]], end = h(22.9);
    k.f.quad(P(22.9, -0.3, end - 0.5), P(22.9, out, end - 0.5), P(22.9, out, end), P(22.9, -0.3, end), S.dark, [CD[0], 0, CD[1]]);
    for (const [x0, x1] of [[18.8, 21], [21, 23.4]]) k.f.quad(P(x0, -0.5, h(x0) - 0.16), P(x1, -0.5, h(x1) - 0.16), P(x1, out - 0.02, h(x1) - 0.16), P(x0, out - 0.02, h(x0) - 0.16), S.dark, [0, 1, 0]);
    k.f.quad(P(22.7, -0.2, end - 0.01), P(23.1, -0.2, end - 0.01), P(23.1, 0.2, end - 0.01), P(22.7, 0.2, end - 0.01), S.ramp, [0, 1, 0]);
  }
  const rail = (pts, high = 0.92, gap = 1.3) => k.rail(pts, { high, wires: 0, gap, s: S.iron, post: 0.02, top: 0.024 }), up = (x, o, y) => { const p = ch(x, o); return [p[0], y, p[1]]; };
  rail([up(12.2, 0.98, h(12.2)), up(22.8, 0.98, h(22.8))]); b?.add(ch(12.2, 0.98), ch(22.8, 0.98), 21.4);
  k.bar(up(22.8, 0.98, h(22.8) + 0.92), up(23.7, 0.98, 19.72), 0.022, S.iron, 6);
  // the handrail on the other side of the door goes down the flank of the steps
  k.bar(up(7.1, 0.5, 21.9), up(4.5, 1.2, 20.75), 0.022, S.iron, 6); k.bar(up(4.5, 1.2, 20.75), up(4.5, 1.2, 19.95), 0.022, S.iron, 6); k.bar(up(7.1, 0.5, 21.9), up(7.1, 0.5, 20.9), 0.022, S.iron, 6);
  for (const [i, line] of s.fence.entries()) wall(k, line, 0.14, () => (i ? 20.52 : 20.45), s.at, S.rubble, S.cap, { blocks: b, thick: 0.07, up: 0.3 });
  k.bar(up(22.95, 0.1, 20.2), up(22.95, 0.1, 21.2), 0.022, S.iron, 6); k.bar(up(22.95, 0.1, 21.2), up(22.95, 0.75, 20.7), 0.022, S.iron, 6); k.bar(up(22.95, 0.75, 20.7), up(22.95, 0.75, 19.75), 0.022, S.iron, 6);
  // the bed in the corner by the tower under a coping of bricks, and the old wall that closes the gap to the next house
  const rim = [[-355.95, 332.95], [-355.55, 333.85], [-353.3, 332.7], [-351.1, 331.8], [-349.85, 331], [-349.8, 329.55]];
  wall(k, rim, 0.17, () => 20.28, s.at, S.rubble, S.brick, { blocks: b, over: 0.03, thick: 0.14, up: 0.2 }); k.flat([[-355.45, 330.66], ...rim, [-351.89, 329]], 20.1, S.soil);
  wall(k, [[-355.5, 330.72], [-351.8, 328.75]], 0.1, () => 22.4, () => 19.6, S.plaster, S.worn, { blocks: b, over: 0.03, thick: 0.08 });
  { const g = k.front([-355.42, 330.85], [-351.75, 328.9]); g.box(0.2, 0.95, 20.1, 21.95, -0.02, 0.02, S.cream); for (const x of [0.2, 0.93]) g.box(x, x + 0.02, 20.1, 21.95, 0.02, 0.026, S.dark); }
}

/** The dwarf palms of the bed, feet and hearts from their bearings in two or three panoramas; the last four stand partly behind the others. */
const PALMS = [[-338.45, 350.94, -338.53, 350.88, 20.35, 1.02], [-338.01, 350.98, -337.08, 351.37, 20.45, 1.12], [-337.87, 349.72, -336.98, 349.87, 19.15, 0.8], [-335.89, 347.74, -335.49, 348.14, 19.3, 0.86], [-335.5, 346.55, -335.17, 347.08, 20.8, 1.12],
  [-334.9, 346.2, -334.5, 346.1, 19.55, 0.85], [-334.7, 345.4, -334.1, 345, 19.35, 0.8], [-333.6, 343.6, -332.98, 343.56, 20.93, 1.02], [-333.3, 342.7, -332.6, 342.3, 19.9, 0.9], [-333.2, 341.6, -332.7, 341.1, 19.6, 0.75]];
/** A leaning stem, shaggy with the feet of old leaves. */
function palmStem(k, s, [x0, z0, x1, z1, top], b) {
  const y0 = soil(s, x0, z0) - 0.1, n = k.fine ? 6 : 2, P = (f) => [x0 + (x1 - x0) * f ** 0.8, y0 + (top - y0) * f, z0 + (z1 - z0) * f ** 0.8], r = (f) => 0.105 + 0.03 * Math.sin(f * 9 + x0) + 0.03 * f;
  for (let i = 0; i < n; i++) k.bar(P(i / n), P((i + 1) / n), r((i + 0.5) / n), S.trunk, 7);
  if (k.fine) for (let i = 0, m = Math.round((top - y0) * 46); i < m; i++) { const f = (i + 0.5) / m, a = i * 2.39996, [x, y, z] = P(f), c = Math.cos(a), t = Math.sin(a), q = r(f) * 0.9; k.f.tri([x + c * q - t * 0.035, y, z + t * q + c * 0.035], [x + c * q + t * 0.035, y, z + t * q - c * 0.035], [x + c * (q + 0.075), y + 0.13, z + t * (q + 0.075)], i % 4 ? S.trunk : S.bark, [c, -0.2, t]); }
  b?.add([x0 - 0.15, z0 - 0.15], [x0 + 0.15, z0 + 0.15], y0 + 1.5);
}

/** The earth of the bed, from the few places where the laser reached it. */
const soil = (s, x, z) => { let sum = 0, all = 0; for (const [a, b, h] of s.stones) { const w = 1 / ((x - a) ** 2 + (z - b) ** 2 + 0.2) ** 2; sum += h * w; all += w; } return sum / all + 0.03; };
function bed(k, s, b) {
  const crown = along([[-340.75, 350.75, 19.5], [-339, 352.45, 19.52], [-338.55, 348.35, 19.5], [-336.35, 348, 19.5], [-335.5, 344, 19.55], [-333.1, 340.15, 19.55], [-335.7, 339.1, 19.5]]);
  wall(k, s.rubble, 0.22, crown, s.at, S.rubble, S.cap, { blocks: b });
  // the bed itself, over the ground that the paving leaves free, and the low wall before it
  wall(k, s.low, 0.14, (x, z) => s.at(x + 0.32, z + 0.2) + 0.42, s.at, S.rubble, S.cap, { blocks: b, thick: 0.12, up: 0.4 });
  k.flat(s.bed, (x, z) => soil(s, x, z), S.soil); for (const p of PALMS) palmStem(k, s, p, b);
  // the other side of the stairs, and the pier at its foot
  wall(k, s.cheek, 0.2, along([[-343.6, 354.05, 19.5], [-342, 355.6, 19.52], [-340.75, 356.8, 19.55]]), s.at, S.rubble, S.cap, { blocks: b });
  const g = k.front([-341, 356.35], [-340.4, 357.1]), w = g.len; for (const [e, y0, y1] of [[0, 16.7, 20.02], [0.06, 20.02, 20.12], [-0.1, 20.12, 20.24], [-0.2, 20.24, 20.4], [-0.27, 20.4, 20.52]]) block(g, -e, w + e, y0, y1, -0.5 - e, 0.06 + e, S.pier);
  treads(k, s.stairs, S.tread, S.riser, 0.4);
  const top = [-342.35, 353.25], foot = [-339.75, 355.7], P = (f, y) => { const p = mix(top, foot, f); return [p[0], y, p[1]]; };
  k.bar(P(0, 20.02), P(1, 18.2), 0.024, S.iron, 6); for (const [f, y] of [[0, 19.05], [0.36, 18.35], [1, 17.2]]) k.bar(P(f, y), P(f, 20.02 - 1.82 * f), 0.024, S.iron, 6);
}

/** The wall under the forecourt along Rebolledo: metres from the pier of the stairs to the corner of the white house, heights over the sea. */
function face(k, s, b) {
  const [left, right] = [s.face[1], s.face[0]], g = k.front(left, right), L = g.len, D = 0.37, X = (v) => L - v, foot = (v) => s.at(...mix(right, left, Math.min(0.98, Math.max(0.02, v / L))).map((c, i) => c + [0.3, 0.2][i])) - 0.35;
  const top = (v) => 19.63 + 0.03 * v, holes = [[3.73, 4.62, 16.93, 19], [6.6, 8.35, 18.3, 18.98]];
  // slabs of concrete, with a joint every 1.3 m, the door and the grating let into them
  const cuts = [0, 1.3, 2.62, 3.73, 4.62, 6.6, 8.35, 9.1, L];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, c] = [cuts[i], cuts[i + 1]], hole = holes.find((q) => q[0] === a), low = Math.min(foot(a), foot(c)), s2 = a >= 4.62 && c <= 9.1 ? S.cream : S.slab;
    const put = (h0, h1) => block(g, X(c) + 0.006, X(a) - 0.006, h0, h1, -D, -0.006, s2);
    if (hole) { if (hole[2] > low + 0.05) put(low, hole[2]); put(hole[3], top(c) - 0.585); block(g, X(c), X(a), hole[2] - 0.02, hole[3], -D, -0.12, i === 3 ? S.steel : S.iron); if (i !== 3 && k.fine) for (let h = hole[2] + 0.04; h < hole[3]; h += 0.07) g.box(X(c) + 0.02, X(a) - 0.02, h, h + 0.02, -0.12, -0.05, S.steel); } else put(low, top(c) - 0.585);
    g.quad([X(c) + 0.006, top(c) - 0.594, 0], [X(a) - 0.006, top(a) - 0.594, 0], [X(a) - 0.006, top(a), 0], [X(c) + 0.006, top(c), 0], S.poured, [0, 0, 1]); g.quad([X(c), top(c) - 0.7, -D], [X(a), top(a) - 0.7, -D], [X(a), top(a), -D], [X(c), top(c), -D], S.poured, [0, 0, -1]); g.quad([X(c), top(c), -D], [X(a), top(a), -D], [X(a), top(a), 0], [X(c), top(c), 0], S.poured, [0, 1, 0]);
  }
  block(g, 0, L, 16, 18.2, -D - 0.02, -0.14, S.dark); block(g, 0.02, X(8.4), 18.2, 19.5, -D + 0.02, -0.14, S.dark); block(g, X(6.55), L - 0.02, 18.2, 19.5, -D + 0.02, -0.14, S.dark); g.quad([0, 19.3, -D], [0, 19.3, 0], [0, top(L), 0], [0, top(L), -D], S.poured, [-1, 0, 0]);
  // cupboards for the meters
  block(g, X(9.1), X(6.62), 16.72, 18.13, -0.05, 0.3, S.box); block(g, X(9.13), X(6.59), 18.13, 18.17, -0.05, 0.34, S.box); if (k.fine) for (const v of [7.24, 7.86, 8.48]) g.box(X(v) - 0.006, X(v) + 0.006, 16.78, 18.08, 0.3, 0.304, S.iron); block(g, X(6.5), X(5.75), 17.5, 18.06, -0.05, 0.1, S.box);
  // the parapet of rusty steel, a hand over the wall
  const y0 = (v) => top(v) + 0.07, y1 = (v) => 20.47 + 0.025 * v; for (let i = 0; i < 6; i++) { const [a, c] = [L * i / 6, L * (i + 1) / 6]; for (const [o, n] of [[-0.12, 1], [-0.17, -1]]) g.quad([X(c) + 0.01, y0(c), o], [X(a) - 0.01, y0(a), o], [X(a) - 0.01, y1(a), o], [X(c) + 0.01, y1(c), o], S.rust, [0, 0, n]); g.quad([X(c), y1(c), -0.2], [X(a), y1(a), -0.2], [X(a), y1(a), -0.09], [X(c), y1(c), -0.09], S.rust, [0, 1, 0]); block(g, X(a) - 0.03, X(a) + 0.01, top(a) - 0.05, y1(a), -0.18, -0.12, S.rust); }
  g.quad([X(0), y0(0), -0.17], [X(0), y0(0), -0.12], [X(0), y1(0), -0.12], [X(0), y1(0), -0.17], S.rust, [1, 0, 0]);
  b?.add(left, right, 20.4); b?.add(...[left, right].map((p) => [p[0] - D * 0.82, p[1] - D * 0.572]), 20.4);
}

/** The wall over the plot of the Roman theatre, with its piers, and the diamond that lets one look in. */
function plot(k, s, ground, b) {
  const turn = s.plot.findIndex(([x, z]) => x === -358.35 && z === 384), line = s.plot.slice(0, turn + 1), down = s.plot.slice(turn), H = along([[-405.5, 370.9, 19.5], [-386, 375.1, 19.1], [-377, 377.45, 18.75], [-368, 379.4, 18.12], [-361, 380.85, 18.1], [-358.35, 384, 18.15]]), low = (x, z) => Math.max(ground.at(x, z), 13.2);
  wall(k, line, 0.12, H, low, S.ochre, S.plinth, { blocks: b, over: 0.03, thick: 0.06, up: 0.5 });
  // along Rebolledo it goes down in steps between piers under caps of brick: first bare and mended, then painted blue
  const long = down.slice(1).map((p, i) => far(down[i], p)), at = (v) => { let i = 0; while (i < long.length - 1 && v > long[i]) v -= long[i++]; return mix(down[i], down[i + 1], v / long[i]); }, all = long.reduce((n, v) => n + v, 0);
  for (const [v0, v1, h, face] of [[-0.25, 2.9, 18.36, S.patchy], [2.9, 6.3, 17.95, S.blue_wall], [6.3, 9.7, 17.65, S.blue_wall], [9.7, all, 16.85, S.blue_wall]]) {
    const some = [at(v0), ...down.filter((_, i) => { const v = long.slice(0, i).reduce((n, q) => n + q, 0); return v > v0 + 0.1 && v < v1 - 0.1; }), at(v1)];
    wall(k, some, 0.12, () => h, low, face, S.brick, { blocks: b, over: 0.06, thick: 0.12, up: 0.5 }); wall(k, some, 0.15, (x, z) => ground.at(x + 0.5, z - 0.2) + 0.72, low, face === S.patchy ? S.plinth : face, S.plinth, { over: 0.01, thick: 0.05 });
  }
  for (const [v, h, face] of [[2.9, 18.72, S.blue_wall], [6.3, 18.3, S.blue_wall], [9.7, 17.95, S.blue_wall]]) { const [x, z] = at(v), t = at(v + 0.2), g = k.front([x + (t[0] - x) * 1.1, z + (t[1] - z) * 1.1], [x - (t[0] - x) * 1.1, z - (t[1] - z) * 1.1]); block(g, 0, g.len, 12.5, h, -0.22, 0.22, face); block(g, -0.06, g.len + 0.06, h, h + 0.07, -0.28, 0.28, S.brick); block(g, -0.1, g.len + 0.1, h + 0.07, h + 0.15, -0.32, 0.32, S.brick); }
  {        // masks on twelve plates, and on four more round the corner beside a board for bills
    const [a, c] = [at(5.75), at(3.35)], g = k.front(a, c), w = g.len / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = i * w + 0.02, y = 15.45 + j * 0.62, n = i * 3 + j; g.box(x, x + w - 0.04, y, y + 0.58, 0.1, 0.165, [S.sheet, S.pale, S.sheet, S.iron][(n * 5 + 1) % 4]); if (n % 5 !== 2) g.add(new THREE.CircleGeometry(0.17, k.fine ? 14 : 7).scale(0.85, 1.25, 1), x + w / 2 - 0.02, y + 0.29, 0.17, n === 9 ? S.teal : n % 2 ? S.white : S.pale); }
    const f = k.front([-361, 380.85], [-372, 378.6]), X = (x) => (-361 - x) / 11 * f.len; f.box(X(-362.8), X(-364.55), 15.75, 17.5, 0.1, 0.17, S.grey); f.box(X(-362.88), X(-364.47), 15.83, 17.42, 0.17, 0.174, S.sheet);
    for (const [i, x] of [-367.6, -366.95, -366.3, -365.65, -371.4].entries()) { f.box(X(x + 0.58), X(x), 17.08, 17.76, 0.1, 0.15, S.pale); if (i < 4) f.add(new THREE.CircleGeometry(0.17, k.fine ? 14 : 7).scale(0.85, 1.25, 1), X(x + 0.29), 17.42, 0.154, i === 1 ? S.teal : S.sheet); }
  }
  {        // the old stone ledge at the foot of the convent: nearly a metre over the street at the corner, lost in it uphill
    const u = [-0.97638, -0.21604], spot = (v) => [-364.42 + u[0] * v + 0.21604 * -0.56, 371.09 + u[1] * v + 0.97638 * 0.56], crown = along([[0.4, 17], [4, 17.03], [7, 17.1], [10, 17.19], [13.2, 17.26]].map(([v, h]) => [...spot(v), h]));
    wall(k, [0.4, 4, 7, 10, 13.2].map(spot), 0.55, crown, low, S.ledge, S.worn, { blocks: b, over: 0.02, thick: 0.13, up: 0.1 });
  }
  // what holds the street up, from under the pavement down to the floor of the plot
  const edge = (x, z) => Math.max(...[-0.45, 0, 0.45].flatMap((a) => [-0.45, 0, 0.45].map((b) => s.deep.at(x + a, z + b)))) + 0.04;
  wall(k, s.retain, 0.2, edge, s.deep.at, S.poured, S.dark, { over: 0.02, thick: 0.08 });
  const pier = (x, z, h, r = 0.24) => { const g = k.front([x - r, z], [x + r, z]); block(g, 0, 2 * r, 13, h, -r, r, S.ochre); block(g, -0.03, 2 * r + 0.03, 13, ground.at(x + 0.4, z - 0.2) + 0.6, -r - 0.03, r + 0.03, S.plinth); return g; };
  for (const [x, z] of [[-402.2, 371.67], [-397, 372.7], [-391.8, 373.8], [-386, 375.1], [-380.2, 376.45], [-374.6, 378], [-371.2, 378.75], [-368.3, 379.35], [-364.75, 380.2]]) pier(x, z, H(x, z) + 0.02, 0.2);
  const [x, z] = [-358.4, 383.6], g = pier(x, z, 19.05, 0.27); block(g, -0.1, 0.64, 19.05, 19.15, -0.37, 0.37, S.brick); block(g, -0.16, 0.7, 19.15, 19.25, -0.43, 0.43, S.brick);
  // the diamond, on both faces
  const p = [-358.6, 382.6], q = [-359.35, 381.775], f = k.front(q, p), m = f.len / 2, c = 16.75; for (const [o, n] of [[0.135, 1], [-0.135, -1]]) { const d = [[m, c - 0.42, o], [m + 0.42, c, o], [m, c + 0.42, o], [m - 0.42, c, o]]; f.quad(...d, S.black, [0, 0, n]); }
}

// ---------------------------------------------------------------- the island
function signs(k, y, b) {
  const post = (x, z, h, r = 0.04, s = S.sign) => { k.bar([x, y(x, z) - 0.1, z], [x, y(x, z) + h, z], r, s, 10); b?.add([x - r, z - r], [x + r, z + r], y(x, z) + 1.5); };
  /** A front at a post, x from its middle, that looks along [u, v]. */
  const facing = (x, z, u, v) => { const l = Math.hypot(u, v), g = k.front([x - v / l * 2, z + u / l * 2], [x + v / l * 2, z - u / l * 2]); return { g, h: y(x, z), box: (x0, x1, h0, h1, o0, o1, s) => block(g, 2 + x0, 2 + x1, h0, h1, o0, o1, s), text: (w, x0, x1, h0, h1, o, ink, font) => g.text(w, 2 + x0, 2 + x1, h0, h1, o, ink, font), disc: (r, cx, cy, o, s, back) => g.add(back ? new THREE.CircleGeometry(r, 24).rotateY(Math.PI) : new THREE.CircleGeometry(r, 24), 2 + cx, cy, o, s) }; };
  const ink = [40, 42, 44];
  {        // three boards for those who come down Unió
    const [x, z] = [-314.2, 340.6]; post(x, z, 3.75, 0.06); const { g, h, box, text } = facing(x, z, 0.85, -0.52);
    [['renfe', -1], ['port', -1], ['fòrum romà', 1]].forEach(([words, way], i) => {
      const a = h + 3.32 - i * 0.44, w = 0.88; box(-w, w, a, a + 0.4, 0.07, 0.1, S.sign); box(-w + 0.02, w - 0.02, a + 0.02, a + 0.38, 0.1, 0.106, S.white);
      const e = way < 0 ? -0.67 : 0.67; box(e - 0.1, e + 0.1, a + 0.1, a + 0.3, 0.106, 0.11, way < 0 ? S.yellow : S.red);
      g.quad([2 + e - 0.05, a + 0.187, 0.113], [2 + e + 0.05, a + 0.187, 0.113], [2 + e + 0.05, a + 0.213, 0.113], [2 + e - 0.05, a + 0.213, 0.113], way < 0 ? S.black : S.white, [0, 0, 1]); g.tri([2 + e + 0.08 * way, a + 0.2, 0.113], [2 + e + 0.01 * way, a + 0.25, 0.113], [2 + e + 0.01 * way, a + 0.15, 0.113], way < 0 ? S.black : S.white, [0, 0, 1]);
      box(-0.44 * -way - 0.1, -0.44 * -way + 0.1, a + 0.1, a + 0.3, 0.106, 0.109, S.black); box(-0.44 * -way - 0.085, -0.44 * -way + 0.085, a + 0.115, a + 0.285, 0.109, 0.112, S.white); box(-0.44 * -way - 0.05, -0.44 * -way + 0.05, a + 0.15, a + 0.25, 0.112, 0.114, S.black);
      if (way < 0) text(words, i ? 0.32 : 0.36, 0.8, a + 0.1, a + 0.32, 0.112, ink); else text(words, -0.8, 0.28, a + 0.1, a + 0.32, 0.112, ink);
    });
  }
  {        // parking for motorbikes
    const [x, z] = [-320.9, 343.05]; post(x, z, 2.95, 0.035); const { h, box, text } = facing(x, z, -0.85, -0.53); box(-0.31, 0.31, h + 2.25, h + 2.93, 0.036, 0.05, S.blue); text('P', -0.2, 0.16, h + 2.45, h + 2.9, 0.053, [228, 228, 222]); text('MOTOS', -0.06, 0.27, h + 2.35, h + 2.47, 0.053, [228, 228, 222]);
    const w = facing(x, z, 0.15, -0.99); w.disc(0.3, 0, h + 1.62, 0.06, S.white); w.disc(0.275, 0, h + 1.62, 0.064, S.red); w.disc(0.2, 0, h + 1.62, 0.068, S.white); w.disc(0.3, 0, h + 1.62, 0.056, S.grey, true); w.box(-0.018, 0.018, h + 1.5, h + 1.68, 0.069, 0.072, S.black); w.box(-0.09, 0.018, h + 1.65, h + 1.69, 0.069, 0.072, S.black);
  }
  {        // no parking, by the bed
    const [x, z] = [-332.7, 339.55]; post(x, z, 2.5, 0.03); const { h, disc, box, text } = facing(x, z, 0.9, 0.43); disc(0.27, 0, h + 2.2, 0.05, S.red); disc(0.215, 0, h + 2.2, 0.054, S.blue); disc(0.27, 0, h + 2.2, 0.045, S.grey, true); box(-0.26, 0.26, h + 1.68, h + 1.9, 0.045, 0.05, S.white); text('A TOTA', -0.2, 0.2, h + 1.8, h + 1.88, 0.053, ink); text('LA PLAÇA', -0.22, 0.22, h + 1.7, h + 1.78, 0.053, ink);
    const [u, v] = [-331.12, 341.4], w = facing(u, v, 0.8, -0.6); post(u, v, 2.9, 0.03, S.pole); w.box(0.03, 0.33, w.h + 2.36, w.h + 2.86, 0, 0.02, S.white); w.box(0.05, 0.31, w.h + 2.62, w.h + 2.84, 0.02, 0.023, S.blue); w.text('P', 0.08, 0.2, w.h + 2.65, w.h + 2.82, 0.026, [230, 230, 226]);
  }
  {        // at the mouth of Caputxins
    const [x, z] = [-360.7, 379.15]; post(x, z, 2.7, 0.04, S.grey); const { h, disc, box } = facing(x, z, 1, 0.12); box(-0.28, 0.28, h + 2.25, h + 2.72, 0.04, 0.055, S.blue); box(-0.05, 0.05, h + 2.32, h + 2.52, 0.056, 0.058, S.white); box(-0.16, 0.16, h + 2.52, h + 2.6, 0.056, 0.058, S.red);
    disc(0.27, 0, h + 1.95, 0.05, S.red); disc(0.21, 0, h + 1.95, 0.054, S.white); disc(0.27, 0, h + 1.95, 0.045, S.grey, true); box(-0.02, 0.02, h + 1.82, h + 2.08, 0.055, 0.058, S.black); box(-0.29, 0.29, h + 1.28, h + 1.64, 0.04, 0.055, S.blue); box(-0.2, -0.12, h + 1.36, h + 1.52, 0.056, 0.058, S.white); box(0.06, 0.2, h + 1.38, h + 1.54, 0.056, 0.058, S.white);
  }
  {        // places kept for the town, at the corner of the tall house
    const [x, z] = [-325.85, 334.5]; post(x, z, 2.98, 0.03, S.grey); const { h, box, text } = facing(x, z, 0.55, 0.83); box(-0.3, 0.3, h + 2.35, h + 2.97, 0.03, 0.045, S.white); box(-0.28, 0.28, h + 2.37, h + 2.95, 0.045, 0.048, S.blue); text('P', -0.18, 0.18, h + 2.43, h + 2.9, 0.051, [230, 230, 226]);
    box(-0.31, 0.31, h + 2.1, h + 2.32, 0.03, 0.045, S.white); ['RESERVAT', 'GUÀRDIA URBANA I', 'SERVEIS MUNICIPALS'].forEach((w, i) => text(w, -0.28, 0.28, h + 2.245 - i * 0.062, h + 2.3 - i * 0.062, 0.048, ink));
  }
  {        // the stop: a tube, red below, white above
    const [x, z] = [-297.5, 347.59], h = y(x, z); k.bar([x, h - 0.05, z], [x, h + 0.68, z], 0.045, S.red, 10); k.bar([x, h + 0.68, z], [x, h + 2.92, z], 0.045, S.white, 10); b?.add([x - 0.05, z - 0.05], [x + 0.05, z + 0.05], h + 1.5);
    for (const way of [1, -1]) { const { box, text } = facing(x, z, -0.23 * way, 0.97 * way), X = (a, c) => (way > 0 ? [a, c] : [-c, -a]); box(...X(0.04, 0.46), h + 1.1, h + 1.68, 0, 0.02, S.white); box(...X(0.02, 0.48), h + 2.6, h + 2.8, 0, 0.02, S.red); box(...X(0.02, 0.3), h + 2.37, h + 2.59, 0, 0.02, S.white); box(...X(0.05, 0.16), h + 2.4, h + 2.56, 0.02, 0.022, S.red); text('PRIM', ...X(0.18, 0.44), h + 2.64, h + 2.76, 0.023, [236, 232, 226]); }
  }
  {        // lamp of the street at the mouth of Gasòmetre, a flat hood on a short arm
    const [x, z] = [-323.1, 325.85], h = y(x, z), d = [0.31, 0.95]; k.bar([x, h - 0.1, z], [x, h + 3.95, z], 0.085, S.grey, 12); b?.add([x - 0.1, z - 0.1], [x + 0.1, z + 0.1], h + 2); k.bar([x, h + 3.5, z], [x + d[0] * 0.35, h + 3.52, z + d[1] * 0.35], 0.03, S.grey, 6);
    k.f.add(new THREE.SphereGeometry(0.3, k.fine ? 18 : 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.38, 1), x + d[0] * 0.62, h + 3.48, z + d[1] * 0.62, S.grey); k.f.add(new THREE.CylinderGeometry(0.29, 0.2, 0.06, k.fine ? 18 : 8), x + d[0] * 0.62, h + 3.45, z + d[1] * 0.62, S.glass);
  }
  {        // the lit panel, a poster on both sides
    const [x, z] = [-312.55, 342.95], { h, box } = facing(x, z, -0.35, 0.94); box(-0.22, 0.22, h - 0.1, h + 0.42, -0.07, 0.07, S.grey); box(-0.63, 0.63, h + 0.42, h + 2.3, -0.1, 0.1, S.iron);
    for (const [o0, o1, a, c] of [[0.1, 0.104, S.green, S.orange], [-0.104, -0.1, S.glass, S.green]]) { box(-0.55, 0.55, h + 0.54, h + 2.16, o0, o1, a); const e = o0 > 0 ? [0.104, 0.106] : [-0.106, -0.104]; box(-0.3, 0.12, h + 0.75, h + 1.45, ...e, c); box(-0.42, 0.42, h + 1.85, h + 1.93, ...e, S.white); box(-0.36, 0.36, h + 1.7, h + 1.77, ...e, S.white); }
    b?.add([x - 0.45, z - 0.45], [x + 0.45, z + 0.45], h + 2);
  }
  {        // the tall panel with what is on in town
    const [x, z] = [-310, 353.5];
    for (const way of [1, -1]) {
      const { h, box } = facing(x, z, -0.26 * way, 0.96 * way); box(-0.29, 0.29, h - 0.1, h + 2.55, 0, 0.1, S.black);
      [[2.03, 2.5, S.red], [1.55, 2.03, S.green], [1.08, 1.55, S.violet], [0.62, 1.08, S.orange], [0.12, 0.62, S.blue]].forEach(([a, c, s]) => { box(-0.27, 0.27, h + a, h + c, 0.1, 0.103, s); box(-0.2, 0.05, h + a + 0.12, h + c - 0.08, 0.103, 0.105, S.black); box(-0.2, 0.18, h + a + 0.05, h + a + 0.08, 0.103, 0.105, S.white); });
    }
    const h = y(x, z);
    b?.add([x - 0.27, z - 0.16], [x + 0.27, z + 0.16], h + 2.4);
  }
}

/** A round old stone: a rough drum, and on it a worn piece of cornice with its teeth; pebbles about its foot. */
function stone(k, y, b) {
  const [x, z] = [-316.45, 346.7], h = y(x, z), g = k.f, n = k.fine ? 28 : 10, dice = (i, j) => { const v = Math.sin(i * 12.9 + j * 78.2) * 43758.5; return v - Math.floor(v); };
  const lay = (rings, s, bump) => { const P = rings.map(([r, t], j) => Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * Math.PI * 2, q = r * (1 + (dice(i % n, j) - 0.5) * bump); return [x + Math.cos(a) * q, h + t, z + Math.sin(a) * q]; })); for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; g.quad(P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i], s, rings[j][0] - rings[j + 1][0] > 0.1 ? [0, 1, 0] : [Math.cos(a), 0, Math.sin(a)]); } };
  lay([[0.44, -0.1], [0.43, 0.15], [0.45, 0.4], [0.44, 0.7], [0.42, 0.86], [0.3, 0.88]], S.old, 0.09); lay([[0.34, 0.86], [0.38, 0.92], [0.44, 1.02], [0.47, 1.06], [0.47, 1.16], [0.41, 1.2], [0.43, 1.32], [0.45, 1.48], [0.4, 1.56], [0, 1.58]], S.carved, 0.06);
  if (k.fine) {
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, f = k.front([x - Math.sin(a) * 0.03 + Math.cos(a) * 0.44, z + Math.cos(a) * 0.03 + Math.sin(a) * 0.44], [x + Math.sin(a) * 0.03 + Math.cos(a) * 0.44, z - Math.cos(a) * 0.03 + Math.sin(a) * 0.44]); f.box(0, 0.05, h + 0.95, h + 1.04, 0, 0.045, S.carved); }
    for (let i = 0; i < 70; i++) { const a = dice(i, 5) * 6.283, r = 0.5 + 0.38 * dice(i, 6), u = x + Math.cos(a) * r, v = z + Math.sin(a) * r * 0.9, e = 0.05 + 0.05 * dice(i, 7); g.add(new THREE.IcosahedronGeometry(e, 1).scale(1.25, 0.7, 1).rotateY(a * 3), u, y(u, v) + e * 0.35, v, S.pebble); }
  }
  for (const e of [1, -1]) b?.add([x - 0.35, z - 0.35 * e], [x + 0.35, z + 0.35 * e], h + 1.5);
}

/** Black rubber separators on the white line. */
function separators(k, list, y, b) {
  for (let i = 1; i < list.length - 1; i++) {
    const p = list[i], q = list[i + 1], l = far(p, q), a = mix(p, q, 0.05), c = mix(p, q, 0.05 + 0.78 / l), g = k.front(a, c), h = [y(...a), y(...c)], w = g.len, R = [[-0.09, 0], [-0.055, 0.1], [0.055, 0.1], [0.09, 0]];
    for (let j = 0; j < 3; j++) { const [[o0, t0], [o1, t1]] = [R[j], R[j + 1]], P = (x, o, t) => [x, h[0] + (h[1] - h[0]) * x / w + t, o]; g.quad(P(t0 ? 0.06 : 0, o0, t0), P(t0 ? w - 0.06 : w, o0, t0), P(t1 ? w - 0.06 : w, o1, t1), P(t1 ? 0.06 : 0, o1, t1), S.rubber, [0, 1, (o0 + o1) * 8]); }
    for (const x of [0, w]) g.quad([x, h[x ? 1 : 0], -0.09], [x, h[x ? 1 : 0], 0.09], [x ? x - 0.06 : 0.06, h[x ? 1 : 0] + 0.1, 0.055], [x ? x - 0.06 : 0.06, h[x ? 1 : 0] + 0.1, -0.055], S.rubber, [x ? 1 : -1, 0.5, 0]);
  }
}

/** Two wheels, a body, a seat: enough for a row of them seen from the lane. */
function motorbike(k, x, z, yaw, y, tone, scooter, b) {
  const h = y(x, z), g = k.front([x - Math.cos(yaw), z - Math.sin(yaw)], [x + Math.cos(yaw), z + Math.sin(yaw)]), n = k.fine ? 18 : 8, put = (geo, u, t, o, s) => g.add(geo, 1 + u, h + t, o, s), R = scooter ? 0.24 : 0.3, W = scooter ? 0.62 : 0.68;
  for (const u of [-W, W]) { put(new THREE.TorusGeometry(R - 0.05, 0.055, k.fine ? 8 : 4, n), u, R, 0, S.rubber); put(new THREE.CylinderGeometry(R * 0.55, R * 0.55, 0.05, n).rotateX(Math.PI / 2), u, R, 0, S.grey); }
  const slab = (pts, wide, s) => g.add(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: wide, bevelEnabled: k.fine, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }).translate(0, 0, -wide / 2), 1, h, 0, s);
  if (scooter) {
    // rounded body and seat, floor, shield with its lamp, mudguard, a case behind
    const ball = (u, t, a, h2, w, skin) => put(new THREE.SphereGeometry(1, k.fine ? 16 : 7, k.fine ? 10 : 5).scale(a, h2, w), u, t, 0, skin);
    ball(-0.46, 0.55, 0.44, 0.2, 0.17, tone); ball(-0.42, 0.42, 0.34, 0.16, 0.14, S.iron); ball(-0.42, 0.745, 0.4, 0.085, 0.15, S.rubber); ball(-0.68, 0.79, 0.16, 0.07, 0.13, S.rubber); slab([[-0.2, 0.24], [0.32, 0.24], [0.34, 0.32], [-0.2, 0.33]], 0.26, tone);
    slab([[0.28, 0.26], [0.36, 0.26], [0.54, 0.94], [0.44, 0.96]], 0.32, tone); ball(0.5, 0.9, 0.12, 0.13, 0.17, tone); ball(W, R + 0.14, 0.24, 0.1, 0.09, tone); ball(-0.86, 1, 0.19, 0.15, 0.2, tone === S.white ? S.white : S.black); put(new THREE.BoxGeometry(0.02, 0.05, 0.16), -0.9, 0.62, 0, S.red);
    g.quad([1.56, h + 1, -0.17], [1.56, h + 1, 0.17], [1.42, h + 1.34, 0.12], [1.42, h + 1.34, -0.12], S.glass, [1, 0, 0]); g.quad([1.555, h + 1, -0.17], [1.555, h + 1, 0.17], [1.415, h + 1.34, 0.12], [1.415, h + 1.34, -0.12], S.glass, [-1, 0, 0]);
  } else { slab([[-0.42, 0.34], [0.32, 0.3], [0.42, 0.6], [0.3, 0.82], [-0.1, 0.84], [-0.2, 0.62]], 0.16, S.iron); slab([[-0.1, 0.74], [0.34, 0.7], [0.36, 0.88], [0.1, 0.96], [-0.12, 0.84]], 0.18, tone); slab([[-0.85, 0.76], [-0.1, 0.7], [-0.08, 0.8], [-0.82, 0.86]], 0.16, S.rubber); }
  const at = (u, t, o) => g.world(1 + u, h + t, o); k.bar(at(W, R, 0), at(0.48, 1, 0), 0.035, S.grey, 6); k.bar(at(0.46, 1.02, -0.32), at(0.46, 1.02, 0.32), 0.016, S.iron, 5); put(new THREE.SphereGeometry(0.085, k.fine ? 12 : 6, 8), 0.56, 0.88, 0, S.glass); k.bar(at(-0.1, 0.3, 0.1), at(-0.02, 0.01, 0.28), 0.014, S.iron, 4);
  for (const o of [-0.3, 0.3]) k.bar(at(0.45, 1.02, o), at(0.4, 1.18, o * 1.15), 0.008, S.iron, 3);
  b?.add([at(-0.8, 0, 0)[0], at(-0.8, 0, 0)[2]], [at(0.8, 0, 0)[0], at(0.8, 0, 0)[2]], h + 1);
}
const BIKES = [[-321.67, 342, S.black, 1], [-322.22, 342.96, S.white, 1], [-322.83, 344, S.red, 1], [-323.44, 345.03, S.black, 1], [-324, 345.98, S.black, 1]];

// ---------------------------------------------------------------- the terrace
/** Iron pillar with a tap on a round-ended stone, and on its head a ship under sail. */
function fountain(k, y, b) {
  const [x, z] = [-289.95, 355.73], h = y(x, z), yaw = 3.33, g = k.front([x - Math.cos(yaw), z - Math.sin(yaw)], [x + Math.cos(yaw), z + Math.sin(yaw)]), n = k.fine ? 22 : 8, put = (geo, u, t, o, s) => g.add(geo, 1 + u, h + t, o, s);
  const foot = new THREE.Shape(); foot.moveTo(-0.4, -0.3); foot.lineTo(0.25, -0.3); foot.absarc(0.25, 0, 0.3, -Math.PI / 2, Math.PI / 2); foot.lineTo(-0.4, 0.3); put(new THREE.ExtrudeGeometry(foot, { depth: 0.46, bevelEnabled: false, curveSegments: k.fine ? 14 : 5 }).rotateX(-Math.PI / 2), 0, -0.04, 0, S.concrete);
  // eight sides, wide below, drawn in under a round collar
  const faceted = (geo) => { const q = geo.toNonIndexed(); q.computeVertexNormals(); return q; };
  put(faceted(new THREE.LatheGeometry([[0.3, 0.4], [0.3, 0.52], [0.27, 0.56], [0.27, 0.64], [0.21, 0.76], [0.185, 0.92], [0.185, 1.2], [0.22, 1.25]].map((p) => new THREE.Vector2(...p)), 8).rotateY(Math.PI / 8)), -0.12, 0, 0, S.cast); put(new THREE.LatheGeometry([[0.2, 1.24], [0.235, 1.28], [0.235, 1.33], [0.19, 1.37], [0.17, 1.44], [0.2, 1.47], [0.12, 1.52], [0, 1.53]].map((p) => new THREE.Vector2(...p)), n), -0.12, 0, 0, S.cast);
  put(new THREE.CylinderGeometry(0.17, 0.17, 0.02, n), 0.3, 0.43, 0, S.black); const at = (u, t, o) => g.world(1 + u, h + t, o); k.bar(at(0.03, 1, 0), at(0.17, 1, 0), 0.022, S.brass, 6); k.bar(at(0.16, 1, 0), at(0.18, 0.92, 0), 0.018, S.brass, 6);
  put(new THREE.SphereGeometry(0.19, n, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.35, 0.7, 0.55), -0.12, 1.56, 0, S.iron); k.bar(at(0.12, 1.55, 0), at(0.28, 1.64, 0), 0.01, S.iron, 4);
  for (const [u, t] of [[-0.24, 0.42], [-0.1, 0.52], [0.03, 0.42]]) { k.bar(at(u, 1.5, 0), at(u, 1.55 + t, 0), 0.01, S.iron, 5); for (const [q, w] of [[0.1, 0.17], [0.27, 0.13]]) { const c = [[-w, q], [w, q], [w * 0.85, q + 0.15], [-w * 0.85, q + 0.15]].map(([o, v]) => [1 + u + 0.03 * Math.sin((v - q) * 20), h + 1.55 + v * t / 0.45, o]); for (const e of [1, -1]) g.quad(...c, S.sail, [e, 0, 0]); } }
  for (const u of [-0.3, 0.1]) for (const o of [-0.1, 0.1]) k.bar(at(u, 1.56, o), at(-0.1, 2.05, 0), 0.005, S.iron, 3);
  for (const e of [1, -1]) b?.add([x - 0.35, z - 0.25 * e], [x + 0.35, z + 0.25 * e], h + 1.5);
}
function umbrella(k, x, z, y, r = 1.28, high = 2.08) {
  const h = y(x, z), P = (i, q, t) => [x + Math.cos((i + 0.5) * Math.PI / 2 + 0.25) * q * 1.414, h + t, z + Math.sin((i + 0.5) * Math.PI / 2 + 0.25) * q * 1.414];
  for (let i = 0; i < 4; i++) for (const w of [1, -1]) { k.f.quad(P(i, r, high), P(i + 1, r, high), P(i + 1, 0.02, high + 0.46), P(i, 0.02, high + 0.46), S.cloth, [0, w, 0]); const m = (i + 1) * Math.PI / 2 + 0.25; k.f.quad(P(i, r, high - 0.17), P(i + 1, r, high - 0.17), P(i + 1, r, high), P(i, r, high), S.cloth, [Math.cos(m) * w, 0, Math.sin(m) * w]); if (k.fine && w > 0) k.bar(P(i, r * 0.96, high), P(i, 0.05, high + 0.4), 0.01, S.pole, 3); }
  k.bar([x, h, z], [x, h + high + 0.5, z], 0.024, S.pole, 6); const g = k.front([x - 0.26, z], [x + 0.26, z]); block(g, 0, 0.52, h, h + 0.07, -0.26, 0.26, S.concrete);
}

/** Feet from two panoramas, tops from the LiDAR: x, z, width, height of the leaves over 6.6 m. */
const CYPRESSES = [[-297.3, 358.2, 1, 5.6], [-296.7, 358.9, 0.95, 6.6], [-297.65, 360.4, 1.05, 6.7], [-298.25, 361.8, 0.98, 5.9]];

/** What is left of a tree by the stairs, grown over with ivy. */
function stump(k, y, b) { const [x, z] = [-346.25, 355.95], h = y(x, z); k.f.add(new THREE.CylinderGeometry(0.24, 0.3, 1.05, k.fine ? 14 : 7), x, h + 0.5, z, S.wood); k.f.add(new THREE.CircleGeometry(0.24, 14).rotateX(-Math.PI / 2), x, h + 1.03, z, S.soil); b?.add([x - 0.25, z - 0.25], [x + 0.25, z + 0.25], h + 1); }

/** The lawn of the island swells from its rim to the middle and to the south: up to 27 cm (LiDAR). Nothing outside. */
function swell(ring) {
  const flat = ring.flatMap(([x, z], i) => { const q = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(far([x, z], q) / 0.45)); return Array.from({ length: n }, (_, j) => mix([x, z], q, j / n)); });
  const within = (x, z) => { let c = false; ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; }); return c; };
  const rise = (x, z) => { if (x < -326 || x > -307 || z < 336 || z > 356 || !within(x, z)) return 0; let d = 9; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); }); const e = Math.min(1, Math.max(0, (d - 0.2) / 1.5)), f = Math.min(1, Math.max(0, (z - 339.5) / 8)); return (0.06 + 0.21 * f) * e * (2 - e); };
  return { rise, flat };
}
function lawn({ flat }, y, terrain) {
  const c = flat.reduce((n, p) => [n[0] + p[0] / flat.length, n[1] + p[1] / flat.length], [0, 0]), pos = [], nor = [], index = [], n = flat.length, F = [1, 0.96, 0.9, 0.82, 0.72, 0.6, 0.46, 0.3, 0.14], put = (x, z) => { const e = 0.3, q = new THREE.Vector3(y(x - e, z) - y(x + e, z), 2 * e, y(x, z - e) - y(x, z + e)); if (Math.abs(q.x) + Math.abs(q.z) > 0.25) q.set(0, 1, 0); q.normalize(); pos.push(x, y(x, z) + 0.012, z); nor.push(q.x, q.y, q.z); };
  // the outermost ring stays inside the stones of the kerb
  for (const f of F) for (const p of flat) { const l = far(c, p), g = f * (l - 0.19) / l; put(c[0] + (p[0] - c[0]) * g, c[1] + (p[1] - c[1]) * g); }
  put(...c); const way = signed(flat) > 0;
  const tri = (a, b, d) => index.push(...(way ? [a, d, b] : [a, b, d]));
  for (let r = 0; r + 1 < F.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n; tri(a + i, a + j, a + n + j); tri(a + i, a + n + j, a + n + i); }
  for (let i = 0; i < n; i++) tri((F.length - 1) * n + i, (F.length - 1) * n + (i + 1) % n, F.length * n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  const kinds = new THREE.DataTexture(new Uint8Array(32 * 32).fill(KINDS.indexOf('lawn')), 32, 32, THREE.RedFormat); kinds.unpackAlignment = 1; kinds.needsUpdate = true;
  const m = new THREE.Mesh(g, coverMaterial(terrain, kinds, { x0: -332, z0: 330, px: 1 })); m.receiveShadow = true; return m;
}

export function makePrim(data, ground, blocks, terrain, materials) {
  const s = data.site, line = s.plot, group = new THREE.Group(), pairs = new Pairs(group), y = (x, z) => ground.top(x, z); group.name = 'prim';
  /** On the plot's side of its wall? Along it the wall runs east, then south. */
  s.floor = (x, z) => { let best = 1e9, side = 0; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; side = dx * (z - a[1]) - dz * (x - a[0]); } } return side > 0 && best > 0.1; };
  group.add(gridMesh(s, ground, [s.base], () => 0, terrain.userData.material));
  {        // the plot: rough grown earth; north of the wall the street's own ground
    const d = s.deep, cover = new THREE.DataTexture(new Uint8Array(60 * 36).fill(KINDS.indexOf('scrub')), 60, 36, THREE.RedFormat); cover.unpackAlignment = 1; cover.needsUpdate = true;
    // Both meshes query the same corners repeatedly as the grid subdivides.
    const sides = new Uint8Array(d.nx * d.nz);
    const below = (i,j) => {
      const key = j*d.nx+i;
      if (!sides[key]) sides[key] = s.floor(d.x0+i*d.step, d.z0+j*d.step) ? 2 : 1;
      return sides[key] === 2;
    };
    const low = (i,j) => below(i,j) || below(i+1,j) || below(i,j+1) || below(i+1,j+1);
    group.add(gridMesh(d, ground, [d.h], (i, j) => (low(i, j) ? null : 0), terrain.userData.material), gridMesh(d, ground, [d.h], (i, j) => (low(i, j) ? 0 : null), coverMaterial(terrain, cover, { x0: d.x0 - 4, z0: d.z0 - 4, px: 1 })));
  }
  lift(s, ground, s.at);        // from here on the steps count
  const mound = swell(s.island), top = ground.top.bind(ground); ground.top = (x, z) => top(x, z) + mound.rise(x, z); group.add(lawn(mound, y, terrain));
  const letters = new Letters(1024), site = (make, reach) => pairs.add(...[true, false].map((fine) => { const k = new Site(fine); make(k, fine ? blocks : null); const g = k.yard.build(materials, letters); g.userData = {}; return g; }), reach);
  site((k, b) => church(k, s, b), 34); site((k, b) => { bed(k, s, b); face(k, s, b); stump(k, y, b); }, 34); site((k, b) => plot(k, s, ground, b), 34);
  site((k, b) => { signs(k, y, b); stone(k, y, b); separators(k, s.separators, y, b);
    // the pavement by the tall house sinks to its kerb in four steps of two centimetres: their risers
    for (const [x, z0, z1, up, down] of s.ledges) { const Y = (z, h) => ground.at(x, z) + h - data.sunk; k.f.quad([x, Y(z0, down) - 0.03, z0], [x, Y(z1, down) - 0.03, z1], [x, Y(z1, up), z1], [x, Y(z0, up), z0], S.dark, [-1, 0, 0]); }
  }, 34);
  site((k, b) => { for (const [x, z, tone, scooter] of BIKES) motorbike(k, x, z, 0.52, y, tone, scooter, b); }, 26);
  site((k, b) => { fountain(k, y, b); for (const [x, z, , tall] of CYPRESSES) for (const [a, c, r] of [[0, 0, 0.12], [0.16, 0.08, 0.07], [-0.12, 0.15, 0.06]]) k.bar([x + a * 0.3, y(x, z) - 0.05, z + c * 0.3], [x + a * 1.6, y(x, z) + 0.45 * tall, z + c * 1.6], r, S.bark, 7);
    for (const [x, z] of s.shades) umbrella(k, x, z, y); }, 30);
  const dice = (n) => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); }, list = [], add = (kind, x, z, w, h) => { const n = list.length; list.push([kind, x, z, dice(n) * 6.28, w * (0.85 + 0.3 * dice(n + 300)), h * (0.85 + 0.3 * dice(n + 600))]); };
  add('plume', -313.5, 345.4, 0.95, 0.95); add('plume', -313.75, 345.05, 0.7, 0.8);        // the red grass with its plumes, one round clump
  for (let i = 0; i < 22; i++) { const t = (i + 0.5) / 22, w = (i % 2 ? 1 : -1) * (0.3 + 0.35 * dice(i + 50)) * (t < 0.2 ? 0.5 : 1); add('oat', -313.25 + 1.35 * t + w, 346.9 + 4.1 * t + w * 0.3, 0.9, 0.92); }        // beside it the blue one, grown into one mass
  for (const [x, z] of [[-346.5, 356.1], [-346, 355.75], [-346.35, 355.6], [-345.95, 356.2]]) add('ivy', x, z, 0.5, 1.6);
  for (let i = 0; i < 12; i++) { const t = Math.floor(i / 2) / 5, w = i % 2 ? 0.42 : -0.42; add('laurel', -296.95 - 1.45 * t + w, 357.3 + 5.1 * t + w * 0.25, 0.95, 0.95); }        // clipped, round the feet of the cypresses
  add('green', -289.05, 355.35, 0.42, 1.05);        // in a pot behind the fountain
  // weeds in the joint at the foot of the kerb round the lawn
  const c = [-316.5, 346]; mound.flat.forEach(([x, z], i) => { if (dice(i + 1200) < 0.65) return; const l = far(c, [x, z]), f = (l + 0.1) / l; add(dice(i + 1300) < 0.6 ? 'low' : 'grass', c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f, 0.3, 0.26); });
  const tall = CYPRESSES.map(([x, z, w, h], i) => ['spire', x, z, i * 1.7, w, h / 6.6]), hearts = PALMS.map(([, , x, z, , r], i) => ['fanpalm', x, z, i * 2.1, r, r]), heart = (x, z) => PALMS.reduce((n, p) => (far([p[2], p[3]], [x, z]) < far([n[2], n[3]], [x, z]) ? p : n))[4];
  const low = []; for (const [i, [x, z]] of [[-334.3, 344.9], [-335.1, 348.1], [-336.6, 351.3], [-333.1, 341.5], [-336.9, 349.1], [-354.4, 332.7], [-352.9, 331.5], [-351, 330.6]].entries()) low.push([i > 4 ? 'laurel' : 'strap', x, z, dice(i + 900) * 6.28, i > 4 ? 0.62 : 0.8, i > 4 ? 0.55 : 0.7]);
  const plants = [makePlants(list, [], ground), makePlants(low, [], { at: s.at, top: (x, z) => (x < -350 ? 20.05 : soil(s, x, z) + 0.02) }), makePlants(tall, [], { at: ground.at, top: (x, z) => y(x, z) + 1.42 }), makePlants(hearts, [], { at: s.at, top: heart })];
  for (const p of plants) group.add(p);
  group.userData.update = (camera) => { pairs.update(camera); for (const p of plants) p.userData.update(camera); };
  return group;
}
