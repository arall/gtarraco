import * as THREE from 'three';
import { Front, Yard, skin } from '../fronts/core.js';
import { RAIL } from '../city/railway.js';

/**
 * The station of Tarragona: the building of 1970 with its hall, which one can walk through, three platforms with their roofs, boards, lamps and benches.
 * u runs along the building from Reus to Barcelona, v from it to the sea; both in metres from its corner by the tracks. Read: outlines (OpenStreetMap), roofs and
 * masts (orthophoto), street front (panoramas of the ICGC), the rest from photographs listed in docs/street_life.md; platforms 68 cm over the rails (trenscat.com).
 * Guessed: heights of the roofs, the inside beyond its columns, ceiling, counters and board. The way under the tracks lies below the ground
 * that the rest of the game knows: who is in it is held by `Under`. Its depth and tiles are guessed.
 */
export const STATION = '77502863';
const A = [-140.98, 575.04], U = [0.76888, -0.63939], V = [0.63939, 0.76888], LONG = 80.62, DEEP = 14.5, EDGE = 1.7, HIGH = [0.68, 0.68, 0.35];
export const place = (u, v) => [A[0] + U[0] * u + V[0] * v, A[1] + U[1] * u + V[1] * v];
const local = (x, z) => [(x - A[0]) * U[0] + (z - A[1]) * U[1], (x - A[0]) * V[0] + (z - A[1]) * V[1]];
// Platforms of vias 1, 3 and 5, of 2 and 6, of 8 (OpenStreetMap)
const PLATFORMS = [
  [[-79, 523.5], [-88.4, 512.1], [-80.6, 505.6], [-59.5, 506.1], [28.2, 455.6], [30.8, 459.3], [16.5, 468.2], [-6.8, 483.7], [-27.9, 497.8], [-42.6, 508], [-57.2, 518.4], [-71.9, 529.6], [-135.5, 582], [-198.3, 634.5], [-232.6, 662.8], [-247.6, 674.8], [-257.9, 682.7], [-268.1, 690.3], [-279.1, 697.8], [-279.7, 697], [-260.2, 680], [-236.9, 659.3], [-202.8, 629.5], [-152.5, 585.3], [-158, 579], [-207.9, 622.7], [-227.3, 640.2], [-228, 639.4], [-210.3, 620.2], [-197.4, 606.8], [-162.1, 576], [-163.2, 574.8], [-150.3, 564], [-141, 575]],
  [[-281.8, 718.2], [-285.7, 712], [-267.6, 700.3], [-254.7, 690.9], [-243.5, 682.3], [-228.8, 670.7], [-215.8, 660.2], [-195.7, 643.3], [-174.4, 625.6], [-149.6, 604.9], [-131, 589.3], [-66.9, 536.5], [-50.7, 524.2], [-31.5, 510.6], [-12.3, 497.5], [32.1, 467.6], [35.5, 472.3], [-8.8, 502.6], [-27.8, 516], [-45.8, 529.3], [-62.4, 542.1], [-126.3, 594.6], [-144.1, 609.4], [-169.5, 630.7], [-190.9, 648.6], [-210.3, 664.6], [-224.5, 676.3], [-238.9, 687.8], [-249.9, 696.3], [-262.3, 705.4]],
  [[-255.1, 707.6], [-256.4, 706.1], [-228.3, 684.3], [-61.7, 546.6], [-49.1, 536.9], [-36.2, 527.3], [-18.5, 514.5], [-17.3, 516.5], [-47, 539.3], [-59.6, 549.1], [-142.5, 617.5], [-226.2, 686.9], [-241.1, 698.2]],
];
const inside = (r, x, z) => { let w = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) w = !w; return w; };
const inHall = (x, z) => { const [u, v] = local(x, z); return u > 0 && u < LONG && v > -DEEP - 0.1 && v <= 0.05; };
/** Before the doors nothing grows, as the photographs show. */
const atDoor = (x, z) => { const [u, v] = local(x, z); return u > 26 && u < 49 && v > -DEEP - 9 && v < -DEEP; };
export const inStation = (plan, x, z) => inHall(x, z) || atDoor(x, z) || plan.platforms.some((p) => inside(p.ring, x, z));

/** The way under the tracks (OpenStreetMap): two flights of stairs from every platform. [v of the middle, half the width] */
const BANDS = [[3.6, 1.15], [21.2, 1.15], [30.1, 0.8]], FLIGHTS = [[52.6, 58.4], [66.6, 60.8]], HEAD = 2.4;   // u of the top and of the foot of the stairs; metres from floor to ceiling
export class Under {
  constructor(plan) {
    const [a, b] = this.wide = [FLIGHTS[0][1], FLIGHTS[1][1]]; this.v0 = BANDS[0][0] - BANDS[0][1]; this.v1 = BANDS[2][0] + BANDS[2][1]; let low = Infinity;
    for (let v = this.v0; v < this.v1; v += 0.5) for (const u of [a, b]) low = Math.min(low, plan.level(...place(u, v)));
    this.roof = low - 0.4; this.floor = this.roof - HEAD; this.tops = BANDS.map(([v]) => FLIGHTS.map(([u]) => plan.stands(...place(u, v)))); this.steps = this.tops.map((t) => t.map((y) => Math.round((y - this.floor) / 0.168)));
  }
  band(v, r = 0) { return BANDS.findIndex(([m, w]) => Math.abs(v - m) <= w - r); }
  /** Is a spot over the stairs, where the platform is open? */
  well(x, z) { const [u, v] = local(x, z); return u > FLIGHTS[0][0] && u < FLIGHTS[1][0] && !(u >= this.wide[0] && u <= this.wide[1]) && this.band(v) >= 0; }
  /** Room for who is below: { floor, roof }, or null in the earth. A little beyond the stairs it is that of the platform. */
  space(x, z, r = 0) {
    const [u, v] = local(x, z), [a, b] = this.wide, n = this.band(v, r); if (u >= a && u <= b && v > this.v0 && v < this.v1 && (n >= 0 || (u > a + r && u < b - r))) return { floor: this.floor, roof: this.roof };
    if (n < 0) return null; const k = u < a ? 0 : 1, [top, foot] = FLIGHTS[k], t = (u - top) / (foot - top), y = this.tops[n][k], m = this.steps[n][k];
    return { floor: t <= 0 ? y : y - (y - this.floor) * Math.min(m, Math.ceil(t * m)) / m, roof: Infinity };
  }
  /** Keeps `p` {x, z} within the walls; false when it has come up to the platform again. */
  hold(p, r) {
    const [u, v] = local(p.x, p.z), [a, b] = this.wide, rooms = [[a + r, b - r, this.v0 + r, this.v1 - r], ...BANDS.map(([m, w]) => [FLIGHTS[0][0] - 1, FLIGHTS[1][0] + 1, m - w + r, m + w - r])];
    let best = null; for (const [u0, u1, v0, v1] of rooms) { const q = [Math.min(u1, Math.max(u0, u)), Math.min(v1, Math.max(v0, v))], d = Math.hypot(q[0] - u, q[1] - v); if (!best || d < best.d) best = { d, q }; }
    if (best.d > 1e-6) [p.x, p.z] = place(...best.q); return best.q[0] > FLIGHTS[0][0] && best.q[0] < FLIGHTS[1][0];
  }
}

/** Draws the edges of the platforms along the tracks, puts the ground under them, takes away what the map had there. */
export function prepareStation(plan, city, grounds, things) {
  const tracks = plan.tracks.filter((t) => t.p.some(([x, z]) => x > -330 && x < 90 && z > 420));
  plan.platforms = PLATFORMS.map((p, n) => {
    const ring = [], edge = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 2.5)); for (let k = 0; k < m; k++) { const q = [a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]; let side = null; for (let turn = 0; turn < 3; turn++) { let best = null; for (const t of tracks) { const c = t.near(...q); if (!best || c.d < best.d) best = { ...c, t }; } if (best.d > (turn ? EDGE : 3.4)) break; const c = best.t.at(best.s), d = [q[0] - c[0], q[1] - c[1]], h = Math.hypot(...d) || 1; if (best.d < 0.35) break; side = [d[0] / h, d[1] / h]; q[0] = c[0] + side[0] * EDGE; q[1] = c[1] + side[1] * EDGE; } const prev = ring.at(-1); if (prev && Math.hypot(prev[0] - q[0], prev[1] - q[1]) < 0.3) continue; ring.push(q); edge.push(side); } });
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
    return { ring, edge, high: HIGH[n], box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  plan.floor = plan.level(...place(40, 11)) + RAIL + HIGH[0];
  /** Height of the floor of the station at a spot, or null. */
  plan.stands = (x, z) => { if (inHall(x, z)) return plan.floor; for (const p of plan.platforms) if (x > p.box[0] && x < p.box[1] && z > p.box[2] && z < p.box[3] && inside(p.ring, x, z)) return plan.level(x, z) + RAIL + p.high; return null; };
  for (const g of grounds) for (let j = Math.max(0, Math.floor((440 - g.z0) / g.step)); j < Math.min(g.nz, (730 - g.z0) / g.step); j++) for (let i = Math.max(0, Math.floor((-300 - g.x0) / g.step)); i < Math.min(g.nx, (50 - g.x0) / g.step); i++) { const x = g.x0 + i * g.step, z = g.z0 + j * g.step, y = plan.stands(x, z), k = j * g.nx + i; if (y !== null && g.h[k] > y - 0.18) { if (g.earlier) g.earlier[k] += g.h[k] - y + 0.18; g.h[k] = y - 0.18; } }
  plan.under = new Under(plan);
  const kept = things.filter((t) => !(typeof t[1] === 'number' && ['lamp', 'bench', 'bin'].includes(t[0]) && inStation(plan, t[1], t[2]))); things.length = 0; things.push(...kept);
}

/** Stretches where people walk: those of public/people/walks.json that would lead over the tracks go, for they belong to bridges and ways under them;
 * hall, platforms, the way under the tracks and the footbridge come. A third number of a node is its height; who walks between two such is not on the ground. */
export function stationWalks(walks, plan, ground, bridge) {
  const { nodes } = walks, { under } = plan, CELL = 8, cell = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL), close = new Set();   // squares near a track: elsewhere nothing need be measured
  for (const t of plan.tracks) for (let s = 0; s <= t.l + 2; s += 2) { const [x, z] = t.at(Math.min(s, t.l)); for (const i of [-3.4, 3.4]) for (const j of [-3.4, 3.4]) close.add(cell(x + i, z + j)); }
  const bad = ([a, b, , half]) => { const [p, q] = [nodes[a], nodes[b]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(l)); for (let i = 0; i <= n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n; if (under.well(x, z) || (close.has(cell(x, z)) && plan.level(x, z) - ground.at(x, z) < 2.5 && plan.tracks.some((t) => t.near(x, z).d < 1.75 + Math.min(half, 0.6)))) return true; } return false; };
  walks.edges = walks.edges.filter((e) => !bad(e)); const { edges } = walks;
  const add = (list, busy, half) => { let last = null; for (const p of list) { const at = typeof p === 'number' ? p : nodes.push(p) - 1; if (last !== null) edges.push([last, at, busy, half]); last = at; } return last; }, node = (u, v, y) => nodes.push([...place(u, v), ...(y === undefined ? [] : [y])]) - 1;
  const middle = (n, u) => { const list = []; for (let v = -60; v < 90; v += 0.25) if (inside(plan.platforms[n].ring, ...place(u, v))) list.push(v); return list.length ? (list[0] + list.at(-1)) / 2 : null; }, along = (n, us) => us.map((u) => [u, middle(n, u)]).filter(([, v]) => v !== null).map(([u, v]) => place(u, v));
  const hall = node(37.5, 3.6), west = node(50.6, 3.6), east = node(68, 5.6); add([place(37.5, -22), place(37.5, -14.5), place(37.5, -7), place(37.5, 0), hall], 2.2, 0.5); add([place(-14, 6.2), place(8, 6), hall, west], 2.6, 0.5); add([west, place(51, 6), place(74, 6), place(100, 5.5)], 2, 0.5); add([east, place(74, 6)], 1, 0.3);
  add([...along(1, [-150, -120, -90, -60, -30]), place(0, 21.2), place(48, 21.8)], 1.6, 0.8); add([place(71.5, 21.9), ...along(1, [90, 110, 135, 160])], 1.4, 0.8); add([...along(2, [-60, -30, 0, 40]), place(50.6, 30.1)], 0.7, 0.4);
  // down, along and up again
  const deep = BANDS.map(([v]) => node(59.6, v, under.floor)); add(deep, 3, 0.6); BANDS.forEach(([v], n) => FLIGHTS.forEach(([top, foot], k) => { const up = node(top, v, under.tops[n][k]); add([deep[n], node(foot, v, under.floor), up], 2.2, n === 2 ? 0.2 : 0.4); add([up, n === 0 && k === 0 ? west : n === 0 ? east : node(top + (k ? 1.8 : -1.8), v)], 2, 0.3); }));
  add(bridge.map(([x, z, y]) => [x, z, y + 0.225]), 1.6, 0.8);
}

const S = (m, t, wear) => skin({ m, t, wear }), K = { board: S('metal_painted', [112, 116, 118], 0.1), stone: S('travertine', [208, 202, 192], 0.45), grey: S('marble', [146, 152, 154], 0.35), white: S('stucco_smooth', [226, 224, 216], 0.3), coping: S('concrete', [196, 192, 182], 0.4), frame: S('metal_painted', [176, 178, 176], 0.1), dark: S('metal_painted', [58, 62, 64], 0.1), steel: S('metal_brushed', [190, 194, 196], 0.1), paint: S('metal_painted', [222, 224, 220], 0.2), wood: S('slats_wood', [186, 128, 76], 0.05), hall: S('tile_ceramic', [214, 200, 170], 0.1), floor: S('granite_polished', [112, 112, 110], 0.05), roof: S('metal_painted', [148, 66, 66], 0.35), blind: S('slats_roller', [214, 212, 204], 0.2), black: S('plain', [26, 28, 30]), red: S('metal_painted', [178, 34, 34], 0.1), yellow: S('metal_painted', [226, 192, 40], 0.1), green: S('metal_painted', [28, 108, 74], 0.1), seat: S('metal_brushed', [170, 174, 176], 0.1), stoneSeat: S('concrete', [206, 202, 194], 0.2) };
const D = { street: [[31.6, 34.6], [36, 39], [40.4, 43.4]], track: [[31, 34], [36, 39], [48, 51], [54, 57]] };   // the ways into the hall

function building(yard, plan, blocks, floor) {
  const f = new Front(yard, place(0, 0), place(LONG, 0), floor, true), g = new Front(yard, place(LONG, -DEEP), place(0, -DEEP), floor, true), west = new Front(yard, place(0, -DEEP), place(0, 0), floor, true), east = new Front(yard, place(LONG, 0), place(LONG, -DEEP), floor, true);
  const block = (q, x0, x1, h0, h1, o0, o1, s) => { q.box(x0, x1, h0, h1, o0, o1, s); q.quad([x0, h0, o0], [x1, h0, o0], [x1, h1, o0], [x0, h1, o0], s, [0, 0, -1]); };
  const hole = (x0, x1, h0, h1) => [[x0, h0], [x1, h0], [x1, h1], [x0, h1]], window_ = (q, x0, x1, h0, h1, o, dark) => { const n = x1 - x0 > 1.6 ? 3 : 2, d = o - 0.42; q.box(x0, x1, h0, h0 + 0.05, d, d + 0.06, K.frame); q.box(x0, x1, h1 - 0.05, h1, d, d + 0.06, K.frame); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0 - 0.05) * i / n; q.box(x, x + 0.05, h0, h1, d, d + 0.06, K.frame); } q.glass(x0, x1, h0, h1, d, 0, dark); };
  const wall = (q, x0, x1, top, o, s, list) => { q.plate(hole(x0, x1, 0, top), o, s, 0.42, list.map((r) => hole(...r))); for (const r of list) if (!r[4]) window_(q, ...r.slice(0, 4), o, (r[0] * 7.3) % 1); };
  // street front: u of the windows as the panoramas show them, turned into x from its left end
  const up = [6.45, 8.26], from = (u, w, h0, h1, open) => [LONG - u - w, LONG - u, h0, h1, open], tops = [12.1, 12.35, 12.1];
  const low = (u, w, i) => from(u, w, i % 5 === 2 || i % 5 === 4 ? 0.9 : 0.02, 3.95);
  wall(g, 0, LONG - 60.4, tops[2], 0, K.stone, [62, 65.8, 69.6, 73.4, 77.2].flatMap((u, i) => [from(u, 1.2, ...up), low(u, 1.2, i)]));
  wall(g, LONG - 60.4, LONG - 46.9, tops[1], 0, K.stone, [49.2, 53, 56.7].flatMap((u, i) => [from(u, 1.25, ...up), low(u, 1.25, i)]));
  wall(g, LONG - 28, LONG - 18, tops[1], 0, K.stone, [21, 24.7].flatMap((u, i) => [from(u, 1.3, ...up), low(u, 1.3, i + 1)])); wall(g, LONG - 18, LONG, tops[0], 0, K.stone, [0.6, 4.4, 8.4, 12.2, 16].flatMap((u, i) => [from(u, 1.4, ...up), low(u, 1.4, i + 3)]));
  // the raised middle of grey marble, one metre out, with the clock
  const m0 = LONG - 46.9, m1 = LONG - 28, H = 13.9; wall(g, m0, m1, H, 1, K.grey, [...[30.3, 35.6, 40.9].map((u) => from(u, 1.8, 6.2, 8.5)), [LONG - 44.4, LONG - 30.6, 0.02, 3.5, 1]]);
  for (const x of [m0, m1]) g.quad([x, 0, 0], [x, 0, 1], [x, H, 1], [x, H, 0], K.grey, [x === m0 ? -1 : 1, 0, 0]); g.quad([m0, tops[1], 0], [m1, tops[1], 0], [m1, H, 0], [m0, H, 0], K.grey, [0, 0, -1]); block(g, m0 - 0.05, m1 + 0.05, H, H + 0.12, -0.6, 1.08, K.coping); g.quad([m0, H, -5], [m1, H, -5], [m1, H, 1], [m0, H, 1], K.coping, [0, 1, 0]); for (const x of [m0, m1]) g.quad([x, 11, -5], [x, 11, 0], [x, H, 0], [x, H, -5], K.grey, [x === m0 ? -1 : 1, 0, 0]); g.quad([m0, 11, -5], [m1, 11, -5], [m1, H, -5], [m0, H, -5], K.grey, [0, 0, -1]);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = [Math.sin(a), Math.cos(a)], r = [0.86, 1.18], X = LONG - 37.4; g.quad(...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([w, k]) => [X + c[0] * r[k] + c[1] * w * 0.07, 11 + c[1] * r[k] - c[0] * w * 0.07, 1.05]), K.black, [0, 0, 1]); }
  // canopy over the door, glazed wall with three ways in
  block(g, LONG - 47.3, LONG - 28.6, 4.62, 4.85, 1, 5.3, K.paint); block(g, LONG - 46.4, LONG - 29.4, 3.72, 4.62, 1, 5, K.board);
  const glazed = (q, x0, x1, h1, o, doors) => { const cuts = [x0, ...doors.flat(), x1]; for (let i = 0; i + 1 < cuts.length; i++) { const [a, b] = [cuts[i], cuts[i + 1]], way = i % 2; for (let x = a, n = Math.max(1, Math.round((b - a) / 1.6)), k = 0; k < n; k++, x += (b - a) / n) { const y0 = way ? 2.5 : 0.02; q.clear([x, y0, o], [x + (b - a) / n, y0, o], [x + (b - a) / n, h1, o], [x, h1, o]); block(q, x - 0.035, x + 0.035, y0, h1, o - 0.05, o + 0.05, K.dark); } if (way) { block(q, a, b, 2.42, 2.56, o - 0.09, o + 0.09, K.frame); for (const x of [a, b]) block(q, x - 0.05, x + 0.05, 0, 2.5, o - 0.06, o + 0.06, K.frame); } } block(q, x0, x1, h1 - 0.07, h1, o - 0.05, o + 0.05, K.dark); };
  glazed(g, LONG - 44.4, LONG - 30.6, 3.5, 0.75, D.street.map(([a, b]) => [LONG - b, LONG - a]).reverse());
  // front to the tracks: the same rhythm, glass where the hall is
  wall(f, 0, 29.5, tops[0], 0, K.white, [2, 5.8, 9.6, 13.4, 17.2, 21, 24.8].flatMap((u, i) => [[u, u + 1.2, ...up], [u, u + 1.2, i % 3 === 1 ? 0.02 : 1, 3.2]]));
  wall(f, 29.5, 59.5, tops[1], 0, K.white, [...[31, 34.8, 38.6, 42.4, 46.2, 50, 53.8, 57.4].map((u) => [u, u + 1.2, ...up]), [30, 59, 0.02, 3.6, 1]]); wall(f, 59.5, LONG, tops[2], 0, K.white, [61.6, 65.4, 69.2, 73, 76.8].flatMap((u, i) => [[u, u + 1.2, ...up], [u, u + 1.2, i % 2 ? 0.02 : 1, 3.2]])); glazed(f, 30, 59, 3.6, -0.3, D.track);
  wall(west, 0, DEEP, tops[0], 0, K.white, [[2, 3.3, ...up], [6.6, 7.9, ...up], [10.8, 12.1, ...up], [2, 3.3, 0.02, 2.9], [10.8, 12.1, 0.9, 2.9]]); wall(east, 0, DEEP, tops[2], 0, K.white, [[3, 4.3, ...up], [9.6, 10.9, ...up]]);
  // stairs of iron on the gable towards Reus
  for (let k = 0; k < 2; k++) { const y0 = k * 3.1, [a, b] = k ? [10.4, 4.6] : [4.6, 10.4], o = 1.2 + k * 1.15, P = (t) => [a + (b - a) * t, y0 + 3.1 * t]; for (let i = 0; i < 16; i++) { const [x, h] = P((i + 0.5) / 16); block(west, x - 0.17, x + 0.17, h + 0.06, h + 0.1, o - 0.5, o + 0.5, K.paint); } for (const e of [-0.52, 0.52]) for (const h of [0, 0.5, 1]) { const [p, q] = [P(0), P(1)]; west.quad([p[0], p[1] + h, o + e], [q[0], q[1] + h, o + e], [q[0], q[1] + h + (h ? 0.05 : 0.22), o + e], [p[0], p[1] + h + (h ? 0.05 : 0.22), o + e], K.paint, [0, 0, e]); } }
  block(west, 3.4, 11.6, 6.15, 6.25, 0, 2.9, K.paint); block(west, 9.8, 11.6, 3.05, 3.12, 0.6, 2.95, K.paint); for (const x of [3.5, 7.4, 11.5]) for (const o of [2.8]) block(west, x - 0.05, x + 0.05, 0, 9, o - 0.05, o + 0.05, K.paint); block(west, 3.2, 11.8, 9, 9.14, 0, 3.1, K.paint);
  // parapets and red roofs
  for (const [u0, u1, t] of [[0, 18, tops[0]], [18, 60.4, tops[1]], [60.4, LONG, tops[2]]]) { const M = -DEEP / 2; for (const [o0, o1] of [[-0.3, 0.06], [-DEEP - 0.06, -DEEP + 0.3]]) block(f, u0, u1, t, t + 0.1, o0, o1, K.coping); for (const o of [-0.3, -DEEP + 0.3]) f.quad([u0, t - 1.1, o], [u1, t - 1.1, o], [u1, t, o], [u0, t, o], K.white, [0, 0, o < M ? 1 : -1]); f.quad([u0, t - 1.1, -0.3], [u1, t - 1.1, -0.3], [u1, t - 0.25, M], [u0, t - 0.25, M], K.roof, [0, 1, 0]); f.quad([u0, t - 1.1, -DEEP + 0.3], [u1, t - 1.1, -DEEP + 0.3], [u1, t - 0.25, M], [u0, t - 0.25, M], K.roof, [0, 1, 0]); for (const u of [u0, u1]) block(f, u - 0.15, u + 0.15, t - 1.2, t + 0.1, -DEEP, 0, K.white); }
  // the hall
  const Y = 4.15, [h0, h1] = [29.5, 59.5]; f.quad([h0, 0.015, -DEEP - 1], [h1, 0.015, -DEEP - 1], [h1, 0.015, 0], [h0, 0.015, 0], K.floor, [0, 1, 0]); f.quad([h0, Y, -DEEP], [h1, Y, -DEEP], [h1, Y, 0], [h0, Y, 0], K.wood, [0, -1, 0]);
  f.quad([h0, 0, -DEEP], [h0, 0, 0], [h0, Y, 0], [h0, Y, -DEEP], K.hall, [1, 0, 0]); f.quad([h1, 0, -DEEP], [h1, 0, 0], [h1, Y, 0], [h1, Y, -DEEP], K.hall, [-1, 0, 0]); f.quad([46.9, 0, -DEEP + 0.45], [h1, 0, -DEEP + 0.45], [h1, Y, -DEEP + 0.45], [46.9, Y, -DEEP + 0.45], K.hall, [0, 0, 1]); f.quad([h0, 3.5, -DEEP + 0.45], [46.9, 3.5, -DEEP + 0.45], [46.9, Y, -DEEP + 0.45], [h0, Y, -DEEP + 0.45], K.hall, [0, 0, 1]); f.quad([h0, 3.6, -0.45], [h1, 3.6, -0.45], [h1, Y, -0.45], [h0, Y, -0.45], K.hall, [0, 0, -1]);
  const solid = (u0, u1, v0, v1, top = 3) => { const q = [place(u0, v0), place(u1, v0), place(u1, v1), place(u0, v1)]; q.forEach((p, i) => blocks.add(p, q[(i + 1) % 4], floor + top)); };
  for (const u of [35.2, 41.6, 47.4, 53.4]) for (const v of [-10, -4.2]) { block(f, u - 0.3, u + 0.3, 0, Y, v - 0.3, v + 0.3, K.hall); solid(u - 0.3, u + 0.3, v - 0.3, v + 0.3); } for (const u of [32, 38.4, 44.5, 50.4, 56.5]) for (const v of [-12, -7.1, -2]) f.quad([u - 0.6, Y - 0.03, v - 0.15], [u + 0.6, Y - 0.03, v - 0.15], [u + 0.6, Y - 0.03, v + 0.15], [u - 0.6, Y - 0.03, v + 0.15], S('plain', [255, 252, 240]), [0, -1, 0]);
  block(f, 57.2, 58, 0, 1.1, -12.5, -4, K.stone); block(f, 57.1, 58.1, 1.1, 1.16, -12.6, -3.9, K.dark); for (let i = 0; i < 4; i++) block(f, 57.55, 57.62, 1.16, 2.3, -12.5 + i * 2.8, -12.42 + i * 2.8, K.frame); solid(57, 59.5, -12.7, -3.8); for (const v of [-12.6, -11.4, -10.2]) { block(f, h0 + 0.02, h0 + 0.65, 0, 1.75, v, v + 0.8, v === -11.4 ? K.red : K.paint); f.quad([h0 + 0.66, 0.95, v + 0.12], [h0 + 0.66, 0.95, v + 0.68], [h0 + 0.66, 1.5, v + 0.68], [h0 + 0.66, 1.5, v + 0.12], K.black, [1, 0, 0]); } solid(h0, h0 + 0.7, -12.7, -9.3);
  // what one walks against: walls with gaps at the doors
  const side = (v, doors) => { const cuts = [0, ...doors.flat(), LONG]; for (let i = 0; i + 1 < cuts.length; i += 2) blocks.add(place(cuts[i], v), place(cuts[i + 1], v), floor + 12); }; side(0, D.track); side(-DEEP - 0.2, D.street); for (const u of [0, LONG, h0, h1]) blocks.add(place(u, -DEEP), place(u, 0), floor + 12); for (const [a, b] of [...D.street]) for (const u of [a, b]) blocks.add(place(u, -DEEP - 1), place(u, -DEEP + 0.3), floor + 4);
  return { f, block, solid };
}

function furnish({ f, block, solid }, plan, floor, blocks, seats, lamps) {
  const top = (u, v) => { const p = place(u, v); return (plan.stands(...p) ?? floor) - floor; };
  // roof along the building: beams on a row of posts, boards of wood under it before the hall
  block(f, -0.6, LONG - 0.4, 4.15, 4.62, 9.2, 9.45, K.paint); f.quad([-0.6, 4.6, 0], [LONG - 0.4, 4.6, 0], [LONG - 0.4, 4.6, 9.3], [-0.6, 4.6, 9.3], K.coping, [0, 1, 0]); f.quad([-0.6, 4.2, 0], [LONG - 0.4, 4.2, 0], [LONG - 0.4, 4.2, 9.3], [-0.6, 4.2, 9.3], K.paint, [0, -1, 0]); f.quad([28, 4.1, 0], [60, 4.1, 0], [60, 4.17, 9.1], [28, 4.17, 9.1], K.wood, [0, -1, 0]); for (const u of [-0.6, LONG - 0.4]) block(f, u - 0.05, u + 0.05, 4.15, 4.62, 0, 9.4, K.paint);
  for (let i = 0; i < 10; i++) { const u = 1.2 + i * 8.65; block(f, u - 0.13, u + 0.13, 0, 4.2, 6.9, 7.16, K.paint); solid(u - 0.15, u + 0.15, 6.85, 7.2); block(f, u - 0.1, u + 0.1, 4.6, 4.95, 0, 9.4, K.coping); }
  // roof of the platform between vias 2 and 6 on pairs of posts
  const b = top(40, 21), Q = 3.95 + b; block(f, -1.2, 80.4, Q, Q + 0.32, 18.05, 18.2, K.paint); block(f, -1.2, 80.4, Q, Q + 0.32, 24.35, 24.5, K.paint); f.quad([-1.2, Q + 0.3, 18.1], [80.4, Q + 0.3, 18.1], [80.4, Q + 0.16, 21.3], [-1.2, Q + 0.16, 21.3], K.white, [0, 1, 0]); f.quad([-1.2, Q + 0.3, 24.45], [80.4, Q + 0.3, 24.45], [80.4, Q + 0.16, 21.3], [-1.2, Q + 0.16, 21.3], K.white, [0, 1, 0]); f.quad([-1.2, Q + 0.05, 18.1], [80.4, Q + 0.05, 18.1], [80.4, Q + 0.05, 24.45], [-1.2, Q + 0.05, 24.45], K.paint, [0, -1, 0]); for (const u of [-1.2, 80.3]) block(f, u, u + 0.1, Q, Q + 0.32, 18.05, 24.5, K.paint);
  for (let i = 0; i < 11; i++) { const u = 0.6 + i * 7.85; block(f, u - 0.09, u + 0.09, Q - 0.16, Q + 0.05, 18.2, 24.35, K.steel); for (const v of [19.45, 23.1]) { block(f, u - 0.11, u + 0.11, b - 0.05, Q, v - 0.11, v + 0.11, K.paint); solid(u - 0.12, u + 0.12, v - 0.12, v + 0.12, b + 2); } }
  // the small shelter between 6 and 8
  const c = top(62, 30.2), R = c + 2.7; f.quad([52, R + 0.1, 28.6], [73.2, R + 0.1, 28.6], [73.2, R + 0.3, 31.8], [52, R + 0.3, 31.8], S('panel', [226, 216, 176]), [0, 1, 0]); f.quad([52, R + 0.06, 28.6], [73.2, R + 0.06, 28.6], [73.2, R + 0.26, 31.8], [52, R + 0.26, 31.8], K.coping, [0, -1, 0]); for (let u = 53; u < 73; u += 4.8) block(f, u - 0.06, u + 0.06, c, R + 0.2, 31.2, 31.32, K.dark);
  // the way under the tracks: stairs in open wells with rails round them, a passage of pale tiles
  const { under } = plan, F = under.floor - floor, R0 = under.roof - floor, [w0, w1] = under.wide, tile = S('tile_ceramic', [222, 222, 214], 0.15), step = S('granite', [158, 156, 150], 0.2), lit = S('plain', [255, 253, 244]);
  BANDS.forEach(([v, w], n) => FLIGHTS.forEach(([top, foot], k) => {
    const y = under.tops[n][k] - floor, m = under.steps[n][k], run = (foot - top) / m, rise = (y - F) / m, way = k ? -1 : 1, [u0, u1] = [Math.min(top, foot), Math.max(top, foot)];
    for (let i = 0; i < m; i++) { const a = top + run * i, z = y - rise * (i + 1); f.quad([a, z + rise, v - w], [a, z + rise, v + w], [a, z, v + w], [a, z, v - w], S('granite', [128, 126, 120], 0.2), [way, 0, 0]); f.quad([a, z, v - w], [a + run, z, v - w], [a + run, z, v + w], [a, z, v + w], step, [0, 1, 0]); f.quad([a - run * 0.16, z + rise + 0.004, v - w], [a, z + rise + 0.004, v - w], [a, z + rise + 0.004, v + w], [a - run * 0.16, z + rise + 0.004, v + w], K.yellow, [0, 1, 0]); }
    for (const e of [-1, 1]) {
      const o = v + e * w; f.plate([[u0, F], [u1, F], [u1, y + 0.02], [u0, y + 0.02]], o, tile); block(f, u0, u1, y - 0.02, y + 0.16, o + (e < 0 ? -0.12 : 0), o + (e < 0 ? 0 : 0.12), K.coping); block(f, u0, u1, y + 1.02, y + 1.09, o + e * 0.06 - 0.035, o + e * 0.06 + 0.035, K.steel); f.clear([u0, y + 0.18, o + e * 0.06], [u1, y + 0.18, o + e * 0.06], [u1, y + 1, o + e * 0.06], [u0, y + 1, o + e * 0.06]); for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 4) block(f, u - 0.03, u + 0.03, y, y + 1.05, o + e * 0.06 - 0.03, o + e * 0.06 + 0.03, K.steel);
      const q = o - e * 0.09; f.quad([top, y + 0.9, q], [foot, F + 0.9, q], [foot, F + 0.95, q], [top, y + 0.95, q], K.steel, [0, 0, -e]); f.quad([top, y + 0.95, q - 0.025], [foot, F + 0.95, q - 0.025], [foot, F + 0.95, q + 0.025], [top, y + 0.95, q + 0.025], K.steel, [0, 1, 0]);
      blocks.add(place(u0, o), place(u1, o), floor + y + 1.4);
    }
    f.quad([foot, R0, v - w], [foot, R0, v + w], [foot, y + 0.02, v + w], [foot, y + 0.02, v - w], tile, [-way, 0, 0]); block(f, foot + (way < 0 ? -0.08 : 0), foot + (way < 0 ? 0 : 0.08), y - 0.02, y + 1.09, v - w - 0.1, v + w + 0.1, K.steel); blocks.add(place(foot, v - w), place(foot, v + w), floor + y + 1.4);
  }));
  f.quad([w0, F, under.v0], [w1, F, under.v0], [w1, F, under.v1], [w0, F, under.v1], K.floor, [0, 1, 0]); f.quad([w0, R0, under.v0], [w1, R0, under.v0], [w1, R0, under.v1], [w0, R0, under.v1], K.white, [0, -1, 0]); for (const [o, e] of [[under.v0, 1], [under.v1, -1]]) f.quad([w0, F, o], [w1, F, o], [w1, R0, o], [w0, R0, o], tile, [0, 0, e]);
  for (const [u, e] of [[w0, 1], [w1, -1]]) for (let n = 0; n < 2; n++) { const [o0, o1] = [BANDS[n][0] + BANDS[n][1], BANDS[n + 1][0] - BANDS[n + 1][1]]; f.quad([u, F, o0], [u, F, o1], [u, R0, o1], [u, R0, o0], tile, [e, 0, 0]); block(f, u + (e < 0 ? -0.05 : 0), u + (e < 0 ? 0 : 0.05), F + 0.9, F + 0.95, o0, o1, K.steel); f.quad([u + e * 0.01, F + 1.5, o0], [u + e * 0.01, F + 1.5, o1], [u + e * 0.01, F + 1.62, o1], [u + e * 0.01, F + 1.62, o0], K.green, [e, 0, 0]); }
  for (let v = under.v0 + 1.2; v < under.v1; v += 2.6) f.quad([59.3, R0 - 0.02, v], [59.9, R0 - 0.02, v], [59.9, R0 - 0.02, v + 1.3], [59.3, R0 - 0.02, v + 1.3], lit, [0, -1, 0]);
  for (const [v, y] of [[3.6, 0], [21.2, b]]) { block(f, 68.2, 70, y, y + 2.7, v - 0.9, v + 0.9, K.steel); f.quad([68.19, y + 0.05, v - 0.55], [68.19, y + 0.05, v + 0.55], [68.19, y + 2.15, v + 0.55], [68.19, y + 2.15, v - 0.55], K.dark, [-1, 0, 0]); solid(68.2, 70, v - 0.9, v + 0.9, y + 2.7); }   // lifts
  const bench = (u, v, way) => { const y = top(u, v); for (let i = 0; i < 4; i++) { const x = u - 1.05 + i * 0.7; block(f, x - 0.27, x + 0.27, y + 0.42, y + 0.46, v - 0.22, v + 0.22, K.seat); f.quad([x - 0.27, y + 0.48, v - way * 0.2], [x + 0.27, y + 0.48, v - way * 0.2], [x + 0.27, y + 0.92, v - way * 0.34], [x - 0.27, y + 0.92, v - way * 0.34], K.seat, [0, 0, way]); const [px, pz] = place(x, v); seats.push({ x: px, z: pz, y: floor + y - 0.01, yaw: Math.atan2(-V[0] * way, -V[1] * way), high: 0.45 }); } block(f, u - 1.35, u + 1.35, y + 0.34, y + 0.41, v - 0.04, v + 0.04, K.dark); for (const x of [u - 1, u + 1]) block(f, x - 0.04, x + 0.04, y, y + 0.36, v - 0.24, v + 0.24, K.dark); solid(u - 1.35, u + 1.35, v - 0.25, v + 0.25, y + 0.9); };
  for (const [u, v, w] of [[6, 1.1, 1], [14, 1.1, 1], [24, 1.1, 1], [73, 1.1, 1], [44, -7.4, 1], [50.4, -7.4, 1], [8, 21.2, 1], [18, 21.2, -1], [30, 21.2, 1], [44, 21.2, -1], [75, 21.2, 1], [92, 20.4, 1], [-16, 21.4, -1], [-42, 21.3, 1], [47, 30.9, -1], [70, 30.9, -1]]) bench(u, v, w);
  for (const [u, v] of [[10, 1], [27, 1], [71, 1], [13, 21.2], [37, 21.2], [79, 21.2], [47, -7.2]]) { const y = top(u, v); block(f, u - 0.2, u + 0.2, y, y + 0.9, v - 0.2, v + 0.2, K.steel); block(f, u - 0.17, u + 0.17, y + 0.9, y + 0.93, v - 0.17, v + 0.17, K.dark); } for (const u of [-24, -12, 97, 110]) { const v = u < 0 ? 4.6 : 4; const y = top(u, v); block(f, u - 1.1, u + 1.1, y, y + 0.45, v - 0.3, v + 0.3, K.stoneSeat); }
  // lamps with two domes along the open platforms
  const pole = (u, v) => { const p = place(u, v), y = plan.stands(...p); if (y === null) return; lamps.push([p[0], y, p[1]]); blocks.add([p[0] - 0.1, p[1] - 0.1], [p[0] + 0.1, p[1] + 0.1], y + 3); };
  const middle = (n, u) => { let a = null, z = null; const [lo, hi] = [[-4, 10], [12, 27], [26, 34]][n]; const bend = (u < 0 ? 0.00042 : 0.0006) * (u < 0 ? u * u : Math.max(0, u - 80) ** 2); for (let v = lo - 25; v < hi + 30; v += 0.25) { const p = place(u, v); if (inside(plan.platforms[n].ring, ...p) && Math.abs(v - (lo + hi) / 2) < 14 + bend) { a ??= v; z = v; } } return a === null || z - a < 2.5 ? null : (a + z) / 2; };
  for (let u = -200; u < 190; u += 15.5) for (let n = 0; n < 3; n++) { if (n < 2 && u > -6 && u < 84) continue; if (n === 2 && u > 48 && u < 76) continue; const v = middle(n, u); if (v !== null) pole(u, v); }
  return { b, c, Q, middle };
}

/** Tops and edges of the platforms: slabs, a white coping, a dark strip with studs, a yellow line. */
function platforms(plan, group) {
  const solid = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true, side: THREE.DoubleSide }), line = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tone = (h) => new THREE.Color(h).toArray(), pos = { solid: [], line: [] }, col = { solid: [], line: [] };
  solid.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vS; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = position; vUp = normal.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vS; varying float vUp;\nfloat h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }').replace('#include <color_fragment>', `#include <color_fragment>
    if (abs(vUp) > .5) { vec2 p = vec2(dot(vS.xz, vec2(.76888, -.63939)) / .8, dot(vS.xz, vec2(.63939, .76888)) / .4); p.x += .5 * mod(floor(p.y), 2.); vec2 i = floor(p), f = fract(p), w = fwidth(p); float seam = max(smoothstep(.012 + w.x, .006, min(f.x, 1. - f.x)), smoothstep(.02 + w.y, .01, min(f.y, 1. - f.y))); diffuseColor.rgb *= (.93 + .12 * h2(i)) * (1. - .35 * seam * (1. - smoothstep(.1, .5, w.y))); }`); };
  const quad = (k, a, b, c, d, t) => { pos[k].push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) col[k].push(...t); };
  plan.platforms.forEach((p, n) => {
    const { ring, edge, high } = p, y = (q) => plan.level(...q) + RAIL + high, slab = tone(n < 2 ? 0xb4aea3 : 0xa3988a), wall = tone(0x8b8780), P = (q, h = 0) => [q[0], y(q) + h, q[1]];
    const [m, w] = BANDS[n], holes = FLIGHTS.map(([a, b]) => [place(a, m - w), place(b, m - w), place(b, m + w), place(a, m + w)]), all = [...ring, ...holes.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(ring.map((q) => new THREE.Vector2(...q)), holes.map((h) => h.map((q) => new THREE.Vector2(...q))))) { pos.solid.push(...t.flatMap((i) => P(all[i]))); for (let i = 0; i < 3; i++) col.solid.push(...slab); }
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length, b = ring[j], low = (q) => [q[0], plan.level(...q) - 0.3, q[1]]; quad('solid', P(a), P(b), low(b), low(a), wall); const [e, g] = [edge[i], edge[j]]; if (!e || !g || e[0] * g[0] + e[1] * g[1] < 0.7) return;
      const at = (q, d, w, h) => [q[0] + w[0] * d, y(q) + h, q[1] + w[1] * d], strip = (d0, d1, c, h) => quad('line', at(a, d0, e, h), at(b, d0, g, h), at(b, d1, g, h), at(a, d1, e, h), tone(c)); if (n < 2) { strip(-0.05, 0.5, 0xd2cec5, 0.004); strip(0.14, 0.17, 0x55565a, 0.006); strip(0.24, 0.27, 0x55565a, 0.006); strip(0.5, 1.15, 0x4e5257, 0.005); strip(1.15, 1.27, 0xe2c43c, 0.005); } else { strip(-0.05, 0.4, 0xb3a48f, 0.004); strip(0.75, 0.85, 0xd6c07c, 0.004); }
      quad('line', at(a, -0.06, e, 0.004), at(b, -0.06, g, 0.004), at(b, -0.06, g, -0.14), at(a, -0.06, e, -0.14), tone(0xc4c0b7));
    });
  });
  for (const k of ['solid', 'line']) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos[k], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col[k], 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, k === 'solid' ? solid : line); m.receiveShadow = true; group.add(m); }
}

/** A canvas with the signs that never change. */
function signs() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2560; const k = c.getContext('2d'), cells = {}; let y = 0; const row = (name, h, draw) => { k.save(); k.translate(0, y); draw(h); k.restore(); cells[name] = [0, 1 - (y + h) / 2560, 1, h / 2560]; y += h; };
  const text = (t, x, h, size, ink, align = 'left', w = 1000, bold = 600) => { k.fillStyle = ink; k.textAlign = align; k.textBaseline = 'middle'; k.font = `${bold} ${size}px "Helvetica Neue", Arial, sans-serif`; k.fillText(t, x, h, w); };
  row('front', 150, (h) => { text('TARRAGONA', 150, h / 2 + 4, 112, '#f0f1ee', 'left', 640); k.fillStyle = '#f0f1ee'; k.beginPath(); k.roundRect(30, 22, 84, 88, 16); k.fill(); k.fillStyle = '#4a4e50'; k.fillRect(44, 40, 25, 26); k.fillRect(75, 40, 25, 26); k.beginPath(); k.arc(52, 90, 7, 0, 7); k.arc(92, 90, 7, 0, 7); k.fill(); text('adif', 820, h / 2, 96, '#1f8a5b', 'left', 200, 800); });
  row('name', 150, (h) => { k.fillStyle = '#30363a'; k.fillRect(0, 0, 1024, h); k.fillStyle = '#14774f'; k.fillRect(0, 0, 24, h); text('Tarragona', 512, h / 2 + 4, 104, '#f3f4f0', 'center'); });
  row('way', 110, (h) => { k.fillStyle = '#30363a'; k.fillRect(0, 0, 1024, h); text('↓ Vies · Vías · Tracks  1-3-5  2-6  8', 40, 40, 50, '#f3f4f0'); text('Sortida · Salida · Exit →', 40, 86, 34, '#c9cdca'); });
  row('no', 120, (h) => { k.fillStyle = '#b2212b'; k.fillRect(0, 0, 1024, h); text('Prohibit creuar les vies', 512, 40, 58, '#fff', 'center'); text('Prohibido cruzar las vías · Do not cross the tracks', 512, 90, 36, '#fff', 'center'); });
  for (const [n, t] of [['s0', '3 5        A        1'], ['s1', '6        B        2'], ['s2', '2        C        6'], ['s3', '8        B        6']]) row(n, 100, (h) => { k.fillStyle = '#17724d'; k.fillRect(0, 0, 1024, h); k.fillStyle = '#30363a'; k.fillRect(330, 0, 364, h); const [a, b, d] = t.split(/ {5,}/); text(a, 165, h / 2 + 3, 84, '#fff', 'center'); text(b, 512, h / 2 + 3, 84, '#fff', 'center'); text(d, 859, h / 2 + 3, 84, '#fff', 'center'); });
  for (const [n, t, w] of [['d0', '↓  Vies 2 · 6 · 8', 0], ['d1', '↓  Vies 1 · 3 · 5 · 8', 1], ['d2', '↓  Vies 1 · 3 · 5 · 2 · 6', 1], ['p0', '←  Vies 1 · 3 · 5  →', 1], ['p1', '←  Vies 2 · 6  →', 0], ['p2', '←  Via 8  →', 0], ['f0', '↑  Vies 2 · 6 · 8', 0], ['f1s', '↑  Vies 1 · 3 · 5', 1], ['f1t', '↑  Via 8', 0], ['f2', '↑  Vies 1 · 3 · 5 · 2 · 6', 1]]) row(n, 130, (h) => { k.fillStyle = '#30363a'; k.fillRect(0, 0, 1024, h); k.fillStyle = '#17724d'; k.fillRect(0, 0, 1024, 12); text(t, w ? 40 : 512, h / 2 + 8, 74, '#f3f4f0', w ? 'left' : 'center', w ? 620 : 960); if (w) text('Sortida · Exit', 990, h / 2 + 8, 50, '#ffd24a', 'right', 330); });
  return { canvas: c, cells };
}

const hour = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
/** The boards with the next trains: all departures, and one for every track; drawn again when a minute of the station has gone. */
class Boards {
  constructor(table) { this.table = table; this.said = ''; const c = this.canvas = document.createElement('canvas'); c.width = 1024; c.height = 1024; this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.cells = { all: [0, 1 - 544 / 1024, 1, 544 / 1024], 1: [0, 1 - 704 / 1024, 1, 160 / 1024], 2: [0, 1 - 864 / 1024, 1, 160 / 1024], 6: [0, 0, 1, 160 / 1024] }; }
  draw(time) {
    const now = this.table.minute(time), k = this.canvas.getContext('2d'), rows = this.table.next(time), tracks = [1, 2, 6].map((v) => [v, ...this.table.next(time, v, 2)]), said = JSON.stringify([hour(now), rows, tracks]); if (said === this.said) return; this.said = said;
    const text = (t, x, y, size, ink, align = 'left', w = 1000, bold = 600) => { k.fillStyle = ink; k.textAlign = align; k.textBaseline = 'middle'; k.font = `${bold} ${size}px "Helvetica Neue", Arial, sans-serif`; k.fillText(t, x, y, w); }, AMBER = '#ffc04a', WHITE = '#eef0ec';
    k.fillStyle = '#14191c'; k.fillRect(0, 0, 1024, 1024); k.fillStyle = '#0f6b46'; k.fillRect(0, 0, 1024, 70); text('Sortides', 24, 37, 46, '#fff'); text('Salidas · Departures', 220, 39, 30, '#cfe6da'); text(hour(now), 1000, 37, 50, '#fff', 'right');
    for (const [t, x] of [['Hora', 24], ['Línia', 150], ['Destinació', 290], ['Via', 850]]) text(t, x, 90, 22, '#8f9a97'); rows.forEach((r, i) => { const y = 136 + i * 60; if (i % 2 === 0) { k.fillStyle = '#1e262a'; k.fillRect(0, y - 29, 1024, 60); } text(hour(r.minute), 24, y, 42, AMBER); text(r.line, 150, y, 40, WHITE); text(r.to, 290, y, 40, WHITE, 'left', 540); text(String(r.via), 868, y, 44, AMBER, 'center'); text(r.here ? 'a l\'andana' : `${r.wait} min`, 1006, y, 28, r.here ? '#7fe0a5' : '#b9c2bf', 'right', 106); }); if (!rows.length) text('Fi del servei', 512, 270, 60, WHITE, 'center');
    tracks.forEach(([v, a, b], i) => { const y = 544 + i * 160; k.fillStyle = '#0d1113'; k.fillRect(0, y, 1024, 160); k.fillStyle = '#0f6b46'; k.fillRect(0, y, 120, 160); text('Via', 60, y + 32, 30, '#cfe6da', 'center'); text(String(v), 60, y + 96, 92, '#fff', 'center'); if (a) { text(a.pass ? 'Tren sense parada' : `${hour(a.minute)}  ${a.line}`, 146, y + 34, 40, AMBER, 'left', 560); text(a.pass ? 'No us apropeu a la via' : a.to, 146, y + 86, 52, WHITE, 'left', 720, 700); if (!a.pass) text(a.here ? 'Tren a l\'andana' : `${a.wait} min`, 1006, y + 34, 38, a.here ? '#7fe0a5' : AMBER, 'right', 320); } if (b) text(`${hour(b.minute)}  ${b.pass ? 'Tren sense parada' : `${b.line} ${b.to}`}`, 146, y + 136, 28, '#a9b3af', 'left', 700); text(hour(now), 1006, y + 134, 38, WHITE, 'right'); });
    this.map.needsUpdate = true;
  }
}

/** Opens the ground over the stairs. */
function pierce(root) {
  const done = new Set(); root?.traverse(({ material: m }) => {
    if (!m || done.has(m)) return; done.add(m); const before = m.onBeforeCompile, at = (v) => v.toFixed(3); m.customProgramCacheKey = () => 'station wells';
    m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('void main() {', `void main() {
      { vec2 d = vW.xz - vec2(${at(A[0])}, ${at(A[1])}); float u = dot(d, vec2(${U.join()})), v = dot(d, vec2(${V.join()})); if ((u > ${at(FLIGHTS[0][0])} && u < ${at(FLIGHTS[0][1])}) || (u > ${at(FLIGHTS[1][1])} && u < ${at(FLIGHTS[1][0])})) if (${BANDS.map(([m, w]) => `abs(v - ${at(m)}) < ${at(w)}`).join(' || ')}) discard; }`); };
  });
}

export function makeStation(plan, table, ground, blocks, materials, shore) {
  pierce(shore);
  const group = new THREE.Group(), floor = plan.floor, yard = new Yard(), seats = [], lamps = []; group.name = 'station';
  const before = ground.top.bind(ground); ground.top = (x, z) => plan.stands(x, z) ?? before(x, z);
  const tools = building(yard, plan, blocks, floor), { b, Q, middle } = furnish(tools, plan, floor, blocks, seats, lamps); platforms(plan, group);
  // nobody falls off a platform; at its ends one can get down
  for (const p of plan.platforms) p.ring.forEach((a, i) => { const j = (i + 1) % p.ring.length; if (p.edge[i] && p.edge[j]) blocks.add(a, p.ring[j], plan.level(...a) + RAIL + p.high + 0.4); });
  const pole = new THREE.CylinderGeometry(0.055, 0.075, 4.6, 8).translate(0, 2.3, 0), dome = new THREE.SphereGeometry(0.34, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), dark = new THREE.MeshStandardMaterial({ color: 0x3f4649, roughness: 0.6, side: THREE.DoubleSide }), pale = new THREE.MeshStandardMaterial({ color: 0x9ba1a3, roughness: 0.5 }), glow = new THREE.MeshStandardMaterial({ color: 0xe9e9e0, side: THREE.DoubleSide }), m = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.atan2(V[0], V[1]));
  const many = (g, mat, list) => { const o = new THREE.InstancedMesh(g, mat, list.length); list.forEach((q, i) => o.setMatrixAt(i, m.makeTranslation(...q).multiply(turn))); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); }; many(pole, pale, lamps); many(new THREE.BoxGeometry(0.05, 0.05, 0.9).translate(0, 4.56, 0), pale, lamps); for (const e of [-0.52, 0.52]) { many(dome.clone().translate(0, 4.55, e), dark, lamps); many(new THREE.CircleGeometry(0.27, 14).rotateX(Math.PI / 2).translate(0, 4.545, e), glow, lamps); }
  // signs and boards: [picture, u, height, v, wide, high, looks to: 's' street, 't' tracks, 'e' Barcelona, 'w' Reus]
  const still = signs(), boards = new Boards(table), pages = [[still, [], new THREE.CanvasTexture(still.canvas)], [boards, [], boards.map]]; pages[0][2].colorSpace = THREE.SRGBColorSpace; pages[0][2].anisotropy = 8;
  const WAY = { s: Math.atan2(-V[0], -V[1]), t: Math.atan2(V[0], V[1]), e: Math.atan2(U[0], U[1]), w: Math.atan2(-U[0], -U[1]) }, sign = (page, cell, u, h, v, w, t, way) => { const g = new THREE.PlaneGeometry(w, t), uv = g.attributes.uv, [x, y, a, c] = pages[page][0].cells[cell], p = place(u, v); for (let i = 0; i < 4; i++) uv.setXY(i, x + uv.getX(i) * a, y + uv.getY(i) * c); g.rotateY(WAY[way]).translate(p[0], floor + h, p[1]); pages[page][1].push(g); };
  const { f, block } = tools, both = (page, cell, u, h, v, w, t) => { block(f, u - 0.07, u + 0.07, h - t / 2 - 0.04, h + t / 2 + 0.04, v - w / 2 - 0.04, v + w / 2 + 0.04, K.dark); sign(page, cell, u + 0.085, h, v, w, t, 'e'); sign(page, cell, u - 0.085, h, v, w, t, 'w'); };
  sign(0, 'front', 38, 4.17, -DEEP - 5.03, 6, 0.88, 's'); block(f, 29.52, 29.62, 1.9, 4, -7.6, -3.9, K.dark); sign(1, 'all', 29.64, 2.95, -5.75, 3.5, 1.86, 'e'); sign(0, 'way', 44.5, 3.85, -0.5, 4.2, 0.45, 's');
  both(1, 'all', 34, 3.15, 4.6, 2.6, 1.38); for (const u of [18, 46]) both(1, '1', u, 3.45, 7.9, 2.5, 0.39); for (const u of [10, 40, 74]) { both(1, '2', u, Q - 0.62, 19.35, 2.2, 0.344); both(1, '6', u, Q - 0.62, 23.2, 2.2, 0.344); }
  for (const u of [8, 72]) sign(0, 'name', u, 3.3, 0.06, 2.6, 0.38, 't'); for (const u of [2.5, 26, 58, 78]) both(0, 's1', u, Q - 0.3 - (u > 50 && u < 60 ? 0 : 0.02), 21.3, 1.5, 0.147);
  for (const [n, u, name, sector] of [[0, -30, 'name', 's0'], [0, 100, 'name', 's0'], [1, -34, 'name', 's2'], [1, 98, 'name', 's1'], [1, -90, 'name', 's2'], [1, 130, 'name', 's1'], [2, 20, 'name', 's3']]) { const v = middle(n, u); if (v === null) continue; const h = plan.stands(...place(u, v)) - floor; block(f, u - 0.05, u + 0.05, h, h + 3, v - 0.05, v + 0.05, K.steel); both(0, sector, u, h + 3.1, v, 1.9, 0.186); block(f, u + 2.5, u + 2.6, h, h + 2.6, v - 0.8, v - 0.7, K.steel); block(f, u + 2.5, u + 2.6, h, h + 2.6, v + 0.7, v + 0.8, K.steel); both(0, name, u + 2.55, h + 2.35, v, 2.2, 0.32); }
  BANDS.forEach(([v, w], n) => { FLIGHTS.forEach(([top], k) => { const y = plan.under.tops[n][k] - floor; for (const e of [-1, 1]) block(f, top - 0.04, top + 0.04, y, y + 2.62, v + e * (w + 0.06) - 0.04, v + e * (w + 0.06) + 0.04, K.steel); block(f, top - 0.05, top + 0.05, y + 2.3, y + 2.62, v - w, v + w, K.dark); for (const [o, way] of [[-0.06, 'w'], [0.06, 'e']]) sign(0, `d${n}`, top + o, y + 2.46, v, 2 * w - 0.1, (2 * w - 0.1) * 0.127, way); });
    const h = plan.under.roof - floor - 0.17; for (const [o, way] of [[v - w - 0.1, 's'], [v + w + 0.1, 't']]) if (o > plan.under.v0 && o < plan.under.v1) { block(f, 58.5, 60.7, h - 0.15, h + 0.15, o - 0.03, o + 0.03, K.dark); sign(0, `p${n}`, 59.6, h, o + (way === 's' ? -0.04 : 0.04), 2.1, 0.267, way); sign(0, n === 1 ? `f1${way}` : `f${n}`, 59.6, h, o - (way === 's' ? -0.04 : 0.04), 2.1, 0.267, way === 's' ? 't' : 's'); } });
  for (const u of [-3, 22, 50, 77]) sign(0, 'no', u, b - 0.42, 17.55, 1.5, 0.176, 's');
  pages.forEach(([, list, map], n) => { const g = new THREE.BufferGeometry(); for (const [k, size] of [['position', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list.flatMap((q) => [...q.index.array].flatMap((i) => Array.from({ length: size }, (_, j) => q.attributes[k].array[i * size + j]))), size)); g.computeVertexNormals(); const o = new THREE.Mesh(g, n ? new THREE.MeshBasicMaterial({ map, toneMapped: false }) : new THREE.MeshLambertMaterial({ map, transparent: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 })); group.add(o); });
  group.add(yard.build(materials, null));
  // hands of the clock over the door
  const hands = [[0.72, 0.09], [1.02, 0.06]].map(([l, w]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.03).translate(0, l / 2 - 0.12, 0), new THREE.MeshLambertMaterial({ color: 0x17191a })), p = place(37.4, -DEEP - 1.09); o.position.set(p[0], floor + 11, p[1]); o.rotation.order = 'YXZ'; o.rotation.y = WAY.s; group.add(o); return o; });
  group.userData.seats = seats;
  group.userData.update = (time) => { boards.draw(time); const t = table.minute(time); hands[0].rotation.z = -t / 720 * Math.PI * 2; hands[1].rotation.z = -Math.floor(t % 60) / 60 * Math.PI * 2; for (const o of hands) o.updateMatrixWorld(); };
  return group;
}
