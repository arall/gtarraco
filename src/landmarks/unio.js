import * as THREE from 'three';
import { Front, Letters, Yard, skin } from '../fronts/core.js';
import { makePlants } from '../city/plants.js';

/**
 * What stands on the island where Carrer Unió parts before Plaça del General Prim: two dragon trees, shrubs and grass, two signposts, the box of the traffic
 * lights and a sign. The island itself and the traffic lights are in scripts/ground/unio_ground.py. Metres on the axis E of that script.
 * Also the walled empty plot between c3230306CF5533A and c3230308CF5533A: its street wall, the bare ground behind it and the beams that still cross it.
 * Measured: feet of the trunks, posts and box (panoramas, 0.3 m), height of the crowns (LiDAR). Guessed: places of the single shrubs, how the boughs run.
 * The plot, measured: wall and openings (panoramas, 0.1 m), its top, the ground behind and the beams (LiDAR). Guessed: the wall that closes it 29 m behind the
 * street (the real plot runs on to the next street), places of the weeds. The birds of the board are drawn anew and simply; scrawls and loose posters are left out.
 */
const A = [-284.8, 282.2], B = [-317.1, 330.4], L = Math.hypot(B[0] - A[0], B[1] - A[1]), DX = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
const E = (s, t) => [A[0] + DX[0] * s - DX[1] * t, A[1] + DX[1] * s + DX[0] * t];
const paint = (m, t, wear = 0.3) => skin({ m, t, wear });
const M = { bark: paint('wood_old', [178, 160, 136], 0.3), box: paint('metal_painted', [46, 72, 62], 0.4), foot: paint('concrete', [150, 146, 136], 0.4), post: paint('metal_painted', [150, 136, 92], 0.3), board: paint('panel', [206, 208, 204], 0.2),
  back: paint('metal_painted', [128, 130, 122], 0.3), red: paint('panel', [186, 40, 36], 0.1), white: paint('panel', [232, 232, 228], 0.1), steel: paint('metal_painted', [132, 134, 130], 0.2) };
/** Boughs from the foot: [s, t] of the foot, then of every head with its height and the size of its crown. */
const TREES = [
  { foot: [39.5, -6.7], heads: [[38.2, -7.4, 2.75, 0.62], [38.7, -5.8, 2.8, 0.6], [39.6, -7.6, 2.7, 0.6], [39.7, -6.2, 2.95, 0.64], [38.9, -6.7, 3.05, 0.6]] },
  { foot: [40.7, -5.7], heads: [[40.5, -5.1, 1.75, 0.55], [41.4, -5.9, 1.85, 0.55], [40.9, -6.6, 1.95, 0.52]] },
];

/** A block with its back as well. */
const block = (f, x0, x1, h0, h1, o0, o1, s) => { f.box(x0, x1, h0, h1, o0, o1, s); f.quad([x1, h0, o0], [x0, h0, o0], [x0, h1, o0], [x1, h1, o0], s, [0, 0, -1]); };

// ---------------------------------------------------------------- the empty plot; heights are metres above the sea
const P = { render: paint('stucco_old', [164, 132, 114], 0.6), pale: paint('stucco_old', [208, 200, 184], 0.75), stone: paint('stucco_old', [190, 178, 158], 0.8), bare: paint('rubble', [164, 134, 106], 0.6), coping: paint('concrete', [92, 84, 76], 0.9),
  dark: paint('metal_painted', [44, 42, 40], 0.6), zinc: paint('metal_painted', [158, 162, 162], 0.3), rust: paint('metal_painted', [104, 66, 48], 0.8), pane: paint('panel', [112, 122, 112], 0.4), paper: paint('panel', [226, 226, 220], 0.2), blue: paint('panel', [52, 64, 128], 0.2),
  green: paint('panel', [58, 76, 66], 0.4), black: paint('panel', [38, 32, 32], 0.2), orange: paint('panel', [206, 150, 66], 0.3), beam: paint('concrete', [122, 88, 68], 0.9), side: paint('stucco_old', [200, 188, 166], 0.8), earth: paint('stucco_old', [158, 122, 98], 0.5) };
const LEFT = [26.87, 6.65], RIGHT = [15.84, 7.03], END = 36;
/** The level of its ground: rows of t, columns of s. */
const COLS = [16.5, 19, 21, 23, 25, 27, 29], ROWS = [[6, [21.37, 21.25, 21.25, 21.25, 21.25, 21.3, 21.4]], [14, [21.37, 21.27, 21.25, 21.22, 21.22, 21.4, 21.5]], [20, [21.3, 21.3, 21.25, 21.28, 21.3, 21.65, 22.2]], [22, [21.5, 21.5, 21.4, 21.35, 21.6, 22, 22.3]], [24, [22.8, 22.8, 22.25, 22.3, 22.4, 23.3, 24]], [26, [23.5, 23.5, 23.4, 23.3, 23.9, 25.1, 25.4]], [28, [24.3, 24.3, 24.1, 24.5, 25.5, 26.1, 26.3]], [31, [24.6, 24.6, 24.3, 24.6, 25, 25.4, 25.8]], [36, [26, 26, 25.55, 25.6, 25.7, 25.7, 25.8]]];
const between = (list, v) => { let i = 0; while (i < list.length - 2 && list[i + 1] < v) i++; return [i, Math.min(1, Math.max(0, (v - list[i]) / (list[i + 1] - list[i])))]; };
function plotLevel(s, t) {
  const [i, a] = between(COLS, s), [j, b] = between(ROWS.map((r) => r[0]), t), row = (k) => ROWS[k][1][i] * (1 - a) + ROWS[k][1][i + 1] * a;
  return row(j) * (1 - b) + row(j + 1) * b + 1.25 * Math.exp(-((s - 21) ** 2 + (t - 12.8) ** 2) / 0.9);        // and a heap of rubble
}
/** Its two sides: s at t. */
const near = (t) => (t < 22.84 ? 15.84 + (t - 7.03) * 0.1366 : 18 + (t - 22.84) * 0.114), away = (t) => 26.87 + (t - 6.65) * 0.1369;

const BIRDS = [[96, 74, 58], [120, 84, 56], [84, 84, 88], [70, 56, 48], [172, 112, 62], [150, 122, 60], [92, 76, 60], [176, 116, 72], [128, 70, 50], [142, 116, 84], [82, 72, 66], [160, 134, 104]];
function bird(f, x, h, o, k, tone, way) {
  const at = (l) => l.map(([u, v]) => [x + u * k * way, h + v * k]), round = (u, v, a, b, turn, n = 10) => Array.from({ length: n }, (_, i) => { const w = i / n * 6.283, p = Math.cos(w) * a, q = Math.sin(w) * b; return [u + p * Math.cos(turn) - q * Math.sin(turn), v + p * Math.sin(turn) + q * Math.cos(turn)]; });
  const skinOf = (m) => paint('panel', tone.map((v) => Math.min(255, v * m)), 0.1), lay = (l, d, m) => f.plate(way > 0 ? at(l) : at(l).reverse(), o + d, m);
  lay([[-1.15, -0.62], [-0.98, -0.74], [-0.3, -0.12], [-0.42, 0.1]], 0, skinOf(0.6)); lay(round(0, 0, 0.6, 0.31, 0.6), 0.001, skinOf(1)); lay(round(0.14, -0.1, 0.42, 0.18, 0.6), 0.002, skinOf(1.55)); lay(round(-0.16, 0, 0.5, 0.15, 0.7), 0.003, skinOf(0.68));
  lay(round(0.5, 0.42, 0.22, 0.2, 0), 0.004, skinOf(0.9)); lay([[0.66, 0.48], [0.94, 0.4], [0.66, 0.36]], 0.002, P.black); lay(round(0.56, 0.47, 0.035, 0.035, 0, 6), 0.005, P.black);
  for (const u of [0.02, 0.16]) lay([[u, -0.24], [u + 0.035, -0.24], [u + 0.035, -0.6], [u, -0.6]], 0, P.black);
}

function plot(yard, own, blocks) {
  const f = new Front(yard, E(...LEFT), E(...RIGHT), 0), L = f.len, FOOT = 20.1, DEEP = 0.45;
  const TOP = [[L, 26.52], [9.6, 26.5], [8.9, 26.4], [7.9, 26.26], [7, 26.3], [6.5, 26.36], [5.6, 26.3], [4.6, 26.24], [3.6, 26.16], [2.8, 26.2], [1.9, 26.4], [0, 26.5]];
  const outline = [[0, FOOT], [3.57, FOOT], [3.57, 25.04], [7.67, 25.04], [7.67, FOOT], [8.92, FOOT], [8.92, 24.49], [10.02, 24.49], [10.02, FOOT], [L, FOOT], ...TOP], pane = [[1.27, 24.1], [2.47, 24.1], [2.47, 24.55], [1.27, 24.55]];
  f.plate(outline, 0, P.render, DEEP, [pane]);
  const back = new Front(yard, E(RIGHT[0], RIGHT[1] + DEEP), E(LEFT[0], LEFT[1] + DEEP), 0); back.plate(outline.map(([x, h]) => [L - x, h]).reverse(), 0, P.render);
  // the coping, broken and dark
  for (let i = 0; i + 1 < TOP.length; i++) { const [[b, hb], [a, ha]] = [TOP[i], TOP[i + 1]]; f.quad([a, ha - 0.1, 0.05], [b, hb - 0.1, 0.05], [b, hb + 0.03, 0.05], [a, ha + 0.03, 0.05], P.coping, [0, 0, 1]); f.quad([a, ha + 0.03, 0.05], [b, hb + 0.03, 0.05], [b, hb + 0.03, -DEEP], [a, ha + 0.03, -DEEP], P.coping, [0, 1, 0]); f.quad([a, ha - 0.1, 0], [b, hb - 0.1, 0], [b, hb - 0.1, 0.05], [a, ha - 0.1, 0.05], P.coping, [0, -1, 0]); }
  block(f, 0.55, 1.85, 26.48, 26.6, -DEEP, 0.14, P.coping); block(f, 9.45, L, 26.52, 26.64, -DEEP, 0.14, P.coping);
  // pale stone below and at both ends, white frames round the openings
  for (const [a, b, h] of [[0, 0.42, 26.1], [L - 0.28, L, 26.1], [0.42, 3.32, 22.43], [8.02, 8.6, 22.43], [10.25, L - 0.28, 22.43]]) f.plate([[a, FOOT], [b, FOOT], [b, h], [a, h]], 0.03, P.stone, 0.03);
  f.plate([[3.32, FOOT], [3.57, FOOT], [3.57, 25.04], [7.67, 25.04], [7.67, FOOT], [8.02, FOOT], [8.02, 25.64], [3.32, 25.64]], 0.05, P.pale, 0.05);
  f.plate([[8.6, FOOT], [8.92, FOOT], [8.92, 24.49], [10.02, 24.49], [10.02, FOOT], [10.25, FOOT], [10.25, 24.82], [8.6, 24.82]], 0.05, P.pale, 0.05);
  f.plate([[0.95, 23.9], [2.77, 23.9], [2.77, 24.83], [0.95, 24.83]], 0.05, P.pale, 0.05, [pane]);
  f.box(1.27, 2.47, 24.1, 24.55, -0.16, -0.12, P.pane); for (const [a, b, c, d] of [[1.27, 1.31, 24.1, 24.55], [2.43, 2.47, 24.1, 24.55], [1.31, 2.43, 24.51, 24.55]]) f.box(a, b, c, d, -0.12, -0.08, P.dark);
  f.plate([[0.98, FOOT], [2.95, FOOT], [3.0, 21.1], [2.8, 21.45], [2.86, 21.85], [2.5, 21.98], [2.44, 21.5], [1.3, 21.4], [1.12, 21.55], [0.92, 21.2]], 0.045, P.bare, 0.02);
  // behind the wide opening: head of the lost shutter, sill, two leaves of wire on a frame of tubes
  f.box(3.57, 7.67, 24.84, 25.04, -0.44, -0.3, P.dark); f.box(3.57, 7.67, FOOT, 21.32, -DEEP, -0.02, P.stone); f.box(8.92, 10.02, FOOT, 21.36, -DEEP, -0.05, P.stone);
  for (const [a, b] of [[3.6, 5.6], [5.64, 7.64]]) {
    for (const [c, d, g, h] of [[a, a + 0.045, 21.4, 23.4], [b - 0.045, b, 21.4, 23.4], [a, b, 23.355, 23.4], [a, b, 21.4, 21.445]]) block(f, c, d, g, h, -0.42, -0.375, P.zinc);
    f.mesh([[a, 21.42, -0.4], [b, 21.42, -0.4], [b, 23.38, -0.4], [a, 23.38, -0.4]], [[0, 0], [b - a, 0], [b - a, 1.96], [0, 1.96]], P.zinc, [0.05, 0.1, 0]);
  }
  for (const x of [3.57, 7.6]) f.box(x, x + 0.07, 23.05, 23.17, -0.4, -0.2, P.dark);
  for (let x = 8.95; x < 10.02; x += 0.15) block(f, x, x + 0.016, 21.36, 24.49, -0.3, -0.284, P.rust);
  for (const h of [21.4, 21.95, 22.5, 23.05, 23.8, 24.15, 24.45]) block(f, 8.92, 10.02, h, h + (h === 23.8 ? 0.05 : 0.02), -0.31, -0.28, P.rust);
  // the board with the birds, a board for posters, the plate of the garage
  const [a, b, c, d] = [0.69, 2.97, 22.43, 24.15]; block(f, a, b, c, d, 0.05, 0.12, P.paper); for (const [u, v, g, h] of [[a, a + 0.08, c, d], [b - 0.08, b, c, d], [a, b, d - 0.08, d], [a, b, c, c + 0.07]]) f.box(u, v, g, h, 0.12, 0.16, M.white);
  f.quad([a + 0.08, 22.5, 0.123], [b - 0.08, 22.5, 0.123], [b - 0.08, 22.63, 0.123], [a + 0.08, 22.63, 0.123], P.blue, [0, 0, 1]);
  BIRDS.forEach((tone, i) => bird(f, a + 0.26 + (i % 6) * 0.352, i < 6 ? 23.33 : 22.86, 0.124, 0.115, tone, [1, -1, 1, 1, -1, 1, -1, 1, -1, -1, 1, 1][i]));
  f.box(1.27, 2.42, 21.42, 22.37, 0.03, 0.07, P.green); for (const x of [1.5, 1.93]) { f.quad([x, 21.72, 0.073], [x + 0.4, 21.72, 0.073], [x + 0.4, 22.33, 0.073], [x, 22.33, 0.073], P.black, [0, 0, 1]); f.plate([[x + 0.12, 21.74], [x + 0.3, 21.74], [x + 0.25, 22.05], [x + 0.2, 22.14], [x + 0.14, 22.02]], 0.075, M.red); }
  f.box(3.02, 3.3, 23.55, 24, 0.02, 0.03, P.orange); f.add(new THREE.CircleGeometry(0.115, 20), 3.16, 23.84, 0.032, M.white);
  const cable = [[-0.05, 25.7], [0.3, 26.1], [0.8, 26.42], [2, 26.32], [3.4, 26.1], [5, 26.16], [6.6, 26.24], [8, 26.18], [9.4, 26.4], [10.2, 26.2], [10.7, 25.85]].map(([x, h]) => new THREE.Vector3(x, h, 0.1));
  for (const q of [0, 0.045]) f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cable), 44, 0.017, 5), q * 0.6, -q, 0, P.dark);

  // the ground behind, one smooth piece
  const N = 14, K = 40, point = (i, j) => { const t = 7.3 + (END - 7.3) * j / K, u = near(t) + (away(t) - near(t)) * i / N; return [u - 30, plotLevel(u, t), t]; };
  const lie = ([x, , t]) => { const e = 0.3, u = x + 30, n = [(plotLevel(u - e, t) - plotLevel(u + e, t)) / e / 2, 1, (plotLevel(u, t - e) - plotLevel(u, t + e)) / e / 2], l = Math.hypot(...n); return n.map((v) => v / l); };
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const q = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]; for (const [a, b, c] of [[0, 2, 1], [0, 3, 2]]) own.tri(q[a], q[b], q[c], P.earth, [q[a], q[b], q[c]].map(lie)); }
  // walls that close it beyond the houses, and the beams of the building that stood here
  for (const [p, q, h] of [[[near(22.6), 22.6], [near(END), END], 31.2], [[near(END), END], [away(END), END], 30.9], [[away(32.7), 32.7], [away(END), END], 30.9]]) { const w = new Front(yard, E(...p), E(...q), 0); block(w, -0.1, w.len + 0.1, 20.5, h, -0.14, 0.14, P.side); }
  for (const [t, h, tall] of [[11.5, 25.95, 0.42], [16.5, 30.5, 0.42], [21.6, 26, 0.42], [26.5, 26, 0.42]]) block(own, near(t) - 30, away(t) - 30, h - tall, h, t - 0.17, t + 0.17, P.beam);
  blocks.add(E(...RIGHT), E(...LEFT), 26); blocks.add(E(RIGHT[0], RIGHT[1] + DEEP), E(LEFT[0], LEFT[1] + DEEP), 26);
}

export function makeUnio(ground, blocks, materials) {
  const yard = new Yard(), top = (s, t) => ground.top(...E(s, t)), own = new Front(yard, E(30, 0), E(50, 0), 0), group = new THREE.Group();
  const post = (s, t, r) => { const [x, z] = E(s, t), h = top(s, t) + 1.5; blocks.add([x - r, z - r], [x + r, z + r], h); blocks.add([x - r, z + r], [x + r, z - r], h); };
  /** A front across the street that looks up it, x from the left hand of who comes down. */
  const facing = (s, t, wide) => new Front(yard, E(s, t - wide / 2), E(s, t + wide / 2), 0);

  const crowns = [];
  for (const { foot: [s, t], heads } of TREES) {
    const y = top(s, t);
    for (const [a, b, h, size] of heads) {
      const way = [[s, y - 0.1, t], [s + (a - s) * 0.25, y + h * 0.3, t + (b - t) * 0.25], [s + (a - s) * 0.75, y + h * 0.68, t + (b - t) * 0.75], [a, y + h, b]].map(([u, v, w]) => new THREE.Vector3(u - 30, v, w));
      own.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 8, 0.085 + size * 0.05, 8), 0, 0, 0, M.bark);
      crowns.push([a, b, y + h - 0.12, size]);
    }
    post(s, t, 0.22);
  }
  {        // the box of the traffic lights on its foot
    const s = 44.9, t = -6.2, y = top(s, t);
    block(own, s - 30.24, s - 29.76, y - 0.1, y + 0.22, t - 0.36, t + 0.36, M.foot); block(own, s - 30.2, s - 29.8, y + 0.22, y + 1.32, t - 0.32, t + 0.32, M.box); block(own, s - 30.23, s - 29.77, y + 1.32, y + 1.37, t - 0.35, t + 0.35, M.box);
    post(s, t, 0.3);
  }
  const signpost = (s, t, wide, rows, high) => {
    const f = facing(s, t, wide), y = top(s, t), m = wide / 2, ink = [40, 44, 48];
    block(f, m - 0.045, m + 0.045, y - 0.1, y + high + rows.length * 0.31, -0.05, 0.04, M.post);
    rows.forEach((words, i) => { const h = y + high + (rows.length - 1 - i) * 0.31; block(f, 0, wide, h, h + 0.285, 0.04, 0.075, M.board); f.quad([0, h, 0.038], [wide, h, 0.038], [wide, h + 0.285, 0.038], [0, h + 0.285, 0.038], M.back, [0, 0, -1]); f.text(words, 0.12, wide - 0.12, h + 0.06, h + 0.225, 0.08, ink); });
    post(s, t, 0.08);
  };
  signpost(36.1, -6.4, 1.75, ['HOTEL URBIS ***', 'P  La Pedrera', "Estació d'autobusos", 'Aparcament Municipal Saavedra', 'Aparcament Municipal Pl. I. Tarraco'], 1.75);
  signpost(44.6, -6.9, 1.4, ['H  Catalunya Express'], 2.45);
  {        // no entry, for those who come from the square
    const s = 45.4, t = -8.9, f = new Front(yard, E(s, t + 0.35), E(s, t - 0.35), 0), y = top(s, t), disc = (r, o, m) => f.add(new THREE.CircleGeometry(r, 24), 0.35, y + 2.3, o, m);
    block(f, 0.32, 0.38, y - 0.1, y + 2.62, -0.03, 0.03, M.steel); disc(0.3, 0.045, M.white); disc(0.285, 0.05, M.red); f.quad([0.14, y + 2.25, 0.055], [0.56, y + 2.25, 0.055], [0.56, y + 2.35, 0.055], [0.14, y + 2.35, 0.055], M.white, [0, 0, 1]);
    f.add(new THREE.CircleGeometry(0.3, 24).rotateY(Math.PI), 0.35, y + 2.3, 0.04, M.steel); post(s, t, 0.06);
  }
  plot(yard, own, blocks);
  const built = yard.build(materials, new Letters(1024)); built.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); group.add(built); group.name = 'unio';

  const dice = (n) => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); }, list = [], add = (kind, s, t, w, h) => { const n = list.length; list.push([kind, ...E(s, t), dice(n) * 6.28, w * (0.85 + 0.3 * dice(n + 300)), h * (0.85 + 0.3 * dice(n + 600))]); };
  // the bed opens from the nose of the island: its far edge leans away from the axis
  const far = (s) => -5.9 - (s - 30.6) * 0.31;
  for (let s = 31.4, i = 0; s < 42.2; s += 0.72, i++) for (let t = -5; t > far(s) + 0.45; t -= 0.75) {
    const k = dice(i * 7 + t * 3.1), u = s + (k - 0.5) * 0.35, w = t + (dice(i * 5 + t * 1.7) - 0.5) * 0.3;
    if (s > 38.4 ? k < 0.55 : true) add(s > 38.4 || k > 0.78 ? 'striped' : 'grey', u, w, s > 38.4 || k > 0.78 ? 0.85 : 1.15, s > 38.4 || k > 0.78 ? 0.8 : 1.45);
  }
  const plants = [makePlants(list, [], ground), ...crowns.map(([s, t, y, size], i) => makePlants([['flax', ...E(s, t), i * 1.3, size, size * 1.15]], [], { at: ground.at.bind(ground), top: () => y }))];
  // weeds in the plot: thick on the bank, by the walls elsewhere
  const weeds = [], sow = (kind, s, t, w, h) => { const n = weeds.length; weeds.push([kind, ...E(s, t), dice(n + 40) * 6.28, w * (0.7 + 0.6 * dice(n + 340)), h * (0.7 + 0.6 * dice(n + 640))]); };
  for (let i = 0; i < 90; i++) { const t = 21.6 + 9.5 * dice(i + 900), s = near(t) + 0.5 + (away(t) - near(t) - 1) * dice(i + 1200); sow(dice(i + 1500) < 0.7 ? 'low' : 'fern', s, t, 1.15, 0.85); }
  for (let i = 0; i < 34; i++) { const t = 8 + 13 * dice(i + 1800), k = dice(i + 2100) ** 2 * 3, s = dice(i + 2400) < 0.5 ? near(t) + 0.4 + k : away(t) - 0.4 - k; sow('low', s, t, 1, 0.7); }
  for (const [s, t] of [[25.7, 9.4], [25.2, 10.6]]) sow('green', s, t, 1.2, 1.1);
  const flat = (x, z) => { const u = x - A[0], v = z - A[1]; return plotLevel(u * DX[0] + v * DX[1], v * DX[0] - u * DX[1]); };
  plants.push(makePlants(weeds, [], { at: flat, top: flat }, { reach: 20 }));
  for (const p of plants) group.add(p);
  group.userData.update = (camera) => { for (const p of plants) p.userData.update(camera); };
  return group;
}
