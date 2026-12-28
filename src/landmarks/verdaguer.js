import * as THREE from 'three';
import { Front, Letters, Yard, skin } from '../fronts/core.js';

/**
 * What stands on Plaça Verdaguer: the monument, the low walls of the grass and the playground with its toys, the flower kiosk, awnings and umbrellas of the
 * terraces, two cabinets and the tall light mast. Its paving, trees, lamps, benches and tables are scripts/ground/verdaguer_ground.py, on the same axis:
 * metres down Carrer d'August (s) and to its right hand (t).
 * Measured: feet (orthophoto, 0.3 m), heights (LiDAR). Read off photographs of 2018 to 2021: shapes and colours. Guessed: the cabinets and the mast (1 m).
 * The monument itself is verdaguer_statue.js, placed by monuments.js.
 */
const AXIS = [[-54, 66], [23.8, 117]], TAU = Math.PI * 2, paint = (m, t, wear = 0.2) => skin({ m, t, wear });
const [A, B] = AXIS, L = Math.hypot(B[0] - A[0], B[1] - A[1]), D = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
const at = (s, t) => [A[0] + D[0] * s - D[1] * t, A[1] + D[1] * s + D[0] * t];
const M = {
  wall: paint('concrete', [168, 156, 142], 0.35), cap: paint('ashlar', [150, 134, 118], 0.3), timber: paint('wood_old', [146, 116, 84], 0.3), wine: paint('metal_painted', [86, 24, 30], 0.2), pale: paint('concrete', [204, 184, 152], 0.3), plank: paint('wood_old', [134, 112, 86], 0.3), mint: paint('panel', [116, 196, 104], 0.05), orange: paint('panel', [226, 122, 54], 0.05), rose: paint('panel', [222, 148, 188], 0.05), red: paint('panel', [186, 42, 40], 0.05),
  teal: paint('panel', [62, 142, 128], 0.1), tan: paint('panel', [170, 116, 62], 0.1), green: paint('panel', [44, 112, 74], 0.1), cream: paint('panel', [222, 218, 206], 0.1), pane: paint('metal_painted', [128, 142, 148], 0),
  rim: paint('stucco_rough', [146, 112, 104], 0.4),
  white: paint('metal_painted', [232, 230, 222], 0.1), steel: paint('metal_painted', [138, 140, 140], 0.2), dark: paint('metal_painted', [44, 46, 48], 0.2), grey: paint('metal_painted', [118, 114, 106], 0.5), slate: paint('metal_painted', [84, 78, 72], 0.3), blue: paint('metal_painted', [34, 44, 74], 0.1),
  pink: paint('panel', [206, 122, 168], 0.05), lime: paint('panel', [142, 178, 62], 0.05), yellow: paint('panel', [226, 196, 52], 0.05), leaf: paint('stucco_rough', [58, 92, 42], 0), bloom: paint('stucco_rough', [196, 66, 58], 0), sun: paint('stucco_rough', [214, 170, 48], 0),
};
const CLOTH = { cream: paint('fabric', [226, 212, 184], 0), white: paint('fabric', [234, 232, 226], 0), black: paint('fabric', [38, 38, 42], 0), blue: paint('fabric', [52, 78, 128], 0), red: paint('fabric', [196, 38, 56], 0) };

const lathe = (f, line, x, h, o, s, n = 16) => f.add(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), f.fine ? n : Math.max(6, n >> 1)), x, h, o, s);
const tube = (f, points, r, s, n = 14, round = 8) => f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), f.fine ? n : Math.max(1, n >> 1), r, f.fine ? round : 4), 0, 0, 0, s);
/** A block with its back as well: the one of the fronts leaves it out. */
const block = (f, x0, x1, h0, h1, o0, o1, s, skip = '') => { f.box(x0, x1, h0, h1, o0, o1, s, skip); f.quad([x1, h0, o0], [x0, h0, o0], [x0, h1, o0], [x1, h1, o0], s, [0, 0, -1]); };
/** Seen from both sides. */
const sheet = (f, a, b, c, d, s) => { const n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a))).normalize(); f.quad(a, b, c, d, s, n.toArray()); f.quad(a, b, c, d, s, n.negate().toArray()); };

// ---------------------------------------------------------------- low walls
const BED = [[150.4, -31.4], [158.1, -31.4], [158.1, -11.7], [153.8, -11.7], [153.8, -14.6], [149.6, -19.7], [149.5, -20.7], [147.9, -23.8], [151.9, -27.7]];
const SEATS = [[[142, -30.4], [140.5, -24.2], [144.2, -20.6]], [[150, -31.5], [151.6, -27.75], [147.7, -24]]];
/** A wall along a line, mitred at its corners: `wide` to both sides, from under the slabs to h over them. */
function wall(f, y, line, closed, wide, h, body, top) {
  const n = line.length, out = line.map((p, i) => {
    const q = closed || i > 0 ? line[(i + n - 1) % n] : null, r = closed || i < n - 1 ? line[(i + 1) % n] : null, unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const u = q && unit(q, p), v = r && unit(p, r); if (!u || !v) return u || v;
    const m = [u[0] + v[0], u[1] + v[1]], k = 2 / Math.max(0.5, m[0] ** 2 + m[1] ** 2); return [m[0] * k, m[1] * k];
  });
  const P = (i, side, k) => [line[i][0] + out[i][0] * side * wide, y(...line[i]) + k, line[i][1] + out[i][1] * side * wide];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    for (const side of [-1, 1]) { const o = [out[i][0] * side, 0, out[i][1] * side]; f.quad(P(i, side, -0.2), P(j, side, -0.2), P(j, side, h - 0.07), P(i, side, h - 0.07), body, o); f.quad(P(i, side * 1.06, h - 0.07), P(j, side * 1.06, h - 0.07), P(j, side * 1.06, h), P(i, side * 1.06, h), top, o); }
    f.quad(P(i, -1.06, h), P(j, -1.06, h), P(j, 1.06, h), P(i, 1.06, h), top, [0, 1, 0]);
  }
  if (!closed) for (const [i, k] of [[0, 1], [n - 1, -1]]) f.quad(P(i, -1, -0.2), P(i, 1, -0.2), P(i, 1, h), P(i, -1, h), body, [(line[i][0] - line[i + k][0]), 0, line[i][1] - line[i + k][1]]);
}
function beds({ f }, y) {
  wall(f, y, BED, true, 0.2, 0.42, M.wall, M.cap);
  // Benches: a pale wall, five planks lying on it, a thin sheet of iron towards the grass
  for (const line of SEATS) { wall(f, y, line, false, 0.36, 0.41, M.pale, M.pale); if (f.fine) for (let i = -2; i < 3; i++) wall(f, (s, t) => y(s, t) + 0.41, aside(line, i * 0.172), false, 0.077, 0.055, i % 2 ? M.plank : M.timber, i % 2 ? M.plank : M.timber); else wall(f, y, line, false, 0.42, 0.46, M.timber, M.timber); }
  wall(f, y, [[150.42, -31.4], [152.07, -27.7], [148.05, -23.7]], false, 0.018, 0.55, M.wine, M.wine);
}
/** The same line so many metres to its right hand. */
function aside(line, by) {
  const u = line.slice(1).map((q, i) => { const [a, b] = [q[0] - line[i][0], q[1] - line[i][1]], l = Math.hypot(a, b); return [-b / l, a / l]; });
  return line.map(([s, t], i) => { const a = u[Math.max(0, i - 1)], b = u[Math.min(u.length - 1, i)], m = [a[0] + b[0], a[1] + b[1]], k = 2 * by / (m[0] ** 2 + m[1] ** 2); return [s + m[0] * k, t + m[1] * k]; });
}
/** The rim of the monument's round step. */
const HEART = [146.5, -16];
const step = ({ f }, y) => lathe(f, [[2.9, -0.25], [2.9, 0.13], [2.87, 0.165], [2.8, 0.17]], HEART[0], y(HEART[0], HEART[1] - 3.1), HEART[1], M.rim, 44);

// ---------------------------------------------------------------- toys
/** A board cut to an outline [[u, h], ...], `turn` about the upright; both sides seen. */
const board = (f, pts, x, h, o, turn, s, thick = 0.035) => f.add(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(turn), x, h, o, s);
const ring = (r, n, cx = 0, cy = 0, wave = 0, k = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r * (1 + wave * Math.sin(a * k)); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
function toys({ f }, y) {
  const n = f.fine ? 22 : 10, Q = Math.PI / 2;
  // Swing: two pairs of wooden legs, a green tree top on each, two seats
  { const [x, o] = [137, -15.6], g = y(x, o), w = 1.5;
    tube(f, [[x - w, g + 2.25, o], [x + w, g + 2.25, o]], 0.05, M.steel, 1);
    for (const v of [-1, 1]) { for (const u of [-1, 1]) tube(f, [[x + v * (w + 0.12), g, o + u * 0.95], [x + v * w, g + 2.35, o]], 0.06, M.timber, 1); board(f, ring(0.36, n * 2, 0, 0, 0.09, 7), x + v * (w + 0.06), g + 2.42, o, Q, M.mint, 0.05); }
    for (const v of [-0.65, 0.65]) { lathe(f, [[0.02, 0.4], [0.17, 0.42], [0.2, 0.62], [0.17, 0.62], [0.14, 0.45], [0, 0.44]], x + v, g, o, v < 0 ? M.orange : M.dark, 12); for (const u of [-0.17, 0.17]) tube(f, [[x + v + u, g + 0.6, o], [x + v + u, g + 2.25, o]], 0.012, M.steel, 1, 4); } }
  // The little house: four posts, a pink roof of scales, yellow front with a round cut, green back, orange shelves
  { const [x, o] = [140.7, -19.9], g = y(x, o), r = 0.68;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) block(f, x + u * r - 0.05, x + u * r + 0.05, g, g + 1.42, o + v * r - 0.05, o + v * r + 0.05, M.timber);
    const bow = [[-r, 0.06], [r, 0.06], [r, 0.62], [0.3, 0.62], ...Array.from({ length: 9 }, (_, i) => [0.3 * Math.cos(i / 8 * Math.PI), 0.62 - 0.36 * Math.sin(i / 8 * Math.PI)]), [-0.3, 0.62], [-r, 0.62]];
    board(f, bow, x - r, g, o, Q, M.yellow); board(f, bow, x, g, o - r, 0, M.yellow); board(f, [[-r, 0.06], [r, 0.06], [r, 1.4], [-r, 1.4]], x, g, o + r, 0, M.lime); board(f, [[-r, 0.06], [r, 0.06], [r, 0.62], [-r, 0.62]], x + r, g, o, Q, M.lime);
    block(f, x + r, x + r + 0.24, g + 0.62, g + 0.66, o - 0.6, o + 0.6, M.orange); block(f, x - 0.55, x + 0.55, g + 0.62, g + 0.66, o - r - 0.24, o - r, M.orange);
    for (const v of [-1, 1]) board(f, [[-r, 1.4], [r, 1.4], [0, 2.02]], x + v * r, g, o, Q, M.lime);
    const rows = f.fine ? 5 : 1; for (const v of [-1, 1]) for (let i = 0; i < rows; i++) { const a = i / rows, b = (i + 1) / rows, P = (q, k, e) => [x + e * 0.92, g + 1.24 + 0.84 * q + k, o + v * 0.94 * (1 - q)]; sheet(f, P(a, 0.035, -1), P(a, 0.035, 1), P(b, 0, 1), P(b, 0, -1), i % 2 ? M.pink : M.rose); sheet(f, P(a, 0.035, -1), P(a, 0.035, 1), P(a, -0.01, 1), P(a, -0.01, -1), M.rose); } }
  // The ship: steps, a deck, a slide, and high white sides cut out and spotted like a cow
  { const [x, o] = [137.4, -28.4], g = y(x, o), w = 0.5;
    block(f, x - w, x + w, g + 0.98, g + 1.04, o - 0.55, o + 0.75, M.timber); for (let i = 1; i < 6; i++) block(f, x - w + 0.05, x + w - 0.05, g + i * 0.17 - 0.02, g + i * 0.17 + 0.03, o - 1.6 + i * 0.18, o - 1.38 + i * 0.18, M.timber); sheet(f, [x - w, g, o - 1.4], [x + w, g, o - 1.4], [x + w, g + 0.98, o - 0.5], [x - w, g + 0.98, o - 0.5], M.dark);
    const side = [[-0.75, 0.05], [-0.45, 0.02], [-0.42, 0.42], [0.1, 0.5], [0.35, 0.4], [0.4, 0.02], [0.62, 0.02], [0.78, 0.62], [1.02, 0.7], [1.08, 1.0], [0.86, 1.18], [0.8, 1.52], [0.6, 1.42], [0.3, 1.52], [-0.1, 1.44], [-0.55, 1.6], [-0.72, 1.3]], spots = [[-0.4, 1.15, 0.2], [0.05, 0.85, 0.24], [0.45, 1.18, 0.17], [0.62, 0.75, 0.14], [-0.6, 0.55, 0.13], [0.84, 1.0, 0.07]];
    for (const v of [-1, 1]) { board(f, side.map(([u, h]) => [-u, h]), x + v * w, g, o, Q, M.white, 0.05); for (const [u, h, r] of spots) board(f, ring(r, 14, -u, h, 0.2, 3), x + v * w, g, o, Q, M.dark, 0.062); for (const u of [-0.6, 0.72]) block(f, x + v * (w - 0.06) - 0.045, x + v * (w - 0.06) + 0.045, g, g + (u < 0 ? 1.95 : 1.6), o + u - 0.045, o + u + 0.045, M.timber); block(f, x + v * w - 0.025, x + v * w + 0.025, g, g + 0.98, o - 1.45, o - 1.4, M.timber); }
    sheet(f, [x - 0.3, g + 1.02, o + 0.75], [x + 0.3, g + 1.02, o + 0.75], [x + 0.3, g + 0.2, o + 2.3], [x - 0.3, g + 0.2, o + 2.3], M.steel); for (const u of [-0.3, 0.3]) sheet(f, [x + u, g + 1.02, o + 0.75], [x + u, g + 1.2, o + 0.75], [x + u, g + 0.36, o + 2.3], [x + u, g + 0.2, o + 2.3], M.steel); }
  // Spring animals: a white bird with a red comb, a yellow wheel, both two boards with a seat between them
  const spring = (x, o, turn, shape, s, more) => {
    const g = y(x, o), c = Math.cos(turn), d = Math.sin(turn); lathe(f, f.fine ? Array.from({ length: 13 }, (_, i) => [i % 2 ? 0.075 : 0.1, i * 0.026]) : [[0.09, 0], [0.09, 0.31]], x, g, o, M.dark, 12);
    for (const v of [-0.17, 0.17]) { board(f, shape, x + d * v, g + 0.3, o + c * v, turn, s, 0.03); if (more) for (const [pts, m] of more) board(f, pts, x + d * v, g + 0.3, o + c * v, turn, m, 0.042); }
    f.add(new THREE.BoxGeometry(0.34, 0.035, 0.36).rotateY(turn), x, g + 0.52, o, M.timber); tube(f, [[x + c * 0.18 - d * 0.28, g + 0.86, o - d * 0.18 - c * 0.28], [x + c * 0.18 + d * 0.28, g + 0.86, o - d * 0.18 + c * 0.28]], 0.016, M.steel, 1, 5);
  };
  spring(136.7, -21.4, 0.5, [[-0.42, 0.26], [-0.2, 0], [0.18, 0], [0.34, 0.2], [0.3, 0.42], [0.46, 0.5], [0.44, 0.62], [0.32, 0.8], [0.14, 0.78], [0.06, 0.56], [-0.12, 0.42], [-0.42, 0.5]], M.white, [[ring(0.07, 10, 0.2, 0.83), M.red], [ring(0.12, 12, -0.12, 0.22), M.red], [ring(0.028, 8, 0.27, 0.67), M.dark]]);
  spring(138.8, -23.2, 1.3, ring(0.37, n, 0, 0.36), M.yellow, [[ring(0.1, 12, 0, 0.36), M.lime]]);
  // On the blue a turning plate with two upright discs, on the red a climbing frame like a sun
  { const [x, o] = [143.4, -25.9], g = y(x, o); lathe(f, [[0.12, 0], [0.12, 0.1], [0.72, 0.12], [0.74, 0.16], [0.7, 0.18], [0, 0.18]], x, g, o, M.white, 24); for (const [u, m, t] of [[-0.32, M.teal, 0.5], [0.34, M.timber, 0.9]]) { board(f, ring(0.4, n), x + u, g + 0.62, o + u * 0.3, t, m, 0.05); lathe(f, [[0.03, 0.1], [0.03, 1.15]], x + u * 0.2, g, o - u * 0.5, M.steel, 6); } }
  { const [x, o] = [149.6, -28.2], g = y(x, o), sun = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI, r = i % 2 ? 0.95 : 0.68; return [Math.cos(a) * r, Math.sin(a) * r]; }); sun.push([-0.68, 0]);
    for (const v of [-0.22, 0.22]) board(f, sun, x + v * 0.6, g, o + v, 0.6, M.tan, 0.045); f.add(new THREE.BoxGeometry(0.46, 1.05, 0.4).rotateY(0.6), x, g + 0.52, o, M.tan); }
  // Short fences of pointed boards round two corners, the notice
  for (const [s0, t0, s1, t1] of [[135, -12, 135, -14.2], [135, -11.9, 137.6, -11.9], [135.2, -32.2, 137.6, -31.55], [135.1, -32.1, 135.1, -30.1]]) { const l = Math.hypot(s1 - s0, t1 - t0), a = -Math.atan2(t1 - t0, s1 - s0), m = f.fine ? Math.round(l / 0.13) : 1;
    for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, [s, t] = [s0 + (s1 - s0) * u, t0 + (t1 - t0) * u], w = f.fine ? 0.045 : l / 2; board(f, [[-w, 0.06], [w, 0.06], [w, 0.82], [0, 0.88], [-w, 0.82]], s, y(s, t), t, a, M.timber, 0.022); }
    for (const h of [0.25, 0.65]) tube(f, [[s0, y(s0, t0) + h, t0], [s1, y(s1, t1) + h, t1]], 0.03, M.timber, 1, 4); }
  { const g = y(141.8, -29.9); board(f, [[-0.27, 0.46], [0.27, 0.46], [0.27, 2.05], [-0.27, 2.05]], 141.8, g, -29.75, -0.3, M.white, 0.06); board(f, ring(0.07, 10, 0.05, 0.75), 141.8, g, -29.75, -0.3, M.red, 0.068); board(f, [[-0.18, 1.8], [0.18, 1.8], [0.18, 1.88], [-0.18, 1.88]], 141.8, g, -29.75, -0.3, M.dark, 0.068); }
  { const [x, o] = [152.6, -28.6], g = y(x, o) + 0.3; block(f, x - 0.03, x + 0.03, g, g + 1.6, o - 0.03, o + 0.03, M.timber); board(f, [[-0.3, 1.25], [0.3, 1.25], [0.3, 1.6], [-0.3, 1.6]], x, g, o + 0.05, 0.4, M.green, 0.03); }
}
/** White boxes round the black umbrellas: boards below, panes in white frames above, doors to the houses. */
function fence({ f }, y) {
  const run = [[137.2, -4.1], [136.9, -4.1], [136.9, -7.95], [145.2, -7.95], [145.2, -4.1], [142.4, -4.1]];
  for (let i = 0; i + 1 < run.length; i++) {
    const [a, b] = [run[i], run[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.38)), turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n, [s, t] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], g = y(s, t), w = l / n, bar = (x0, x1, h0, h1, thick, m) => f.add(new THREE.BoxGeometry(x1 - x0, h1 - h0, thick).translate((x0 + x1) / 2, (h0 + h1) / 2, 0).rotateY(turn), s, g, t, m);
      bar(-w / 2, w / 2, 0.05, 0.74, 0.1, M.white); bar(-w / 2, w / 2, 0.74, 0.79, 0.16, M.white); bar(-w / 2, w / 2, 1.24, 1.31, 0.12, M.white); for (const x of [-w / 2, 0, w / 2 - 0.06]) bar(x, x + 0.06, 0.79, 1.24, 0.07, M.white);
      if (f.fine) { for (const x of [-w / 4, w / 4]) bar(x - w / 4 + 0.09, x + w / 4 - 0.05, 0.16, 0.64, 0.115, M.cream); bar(-w / 2 + 0.06, w / 2 - 0.06, 0.8, 1.23, 0.012, M.pane); }
    }
  }
}

// ---------------------------------------------------------------- kiosk, awnings, umbrellas, cabinets, mast
function kiosk({ f }, y) {
  const [x, o] = [104.9, -17.5], g = y(x, o), r = 1.45, e = 2.05;
  block(f, x - r, x + r, g - 0.1, g + 0.85, o - r, o + r, M.blue); block(f, x - r + 0.12, x + r - 0.12, g + 0.85, g + 2.25, o - r + 0.12, o + r - 0.12, M.dark); block(f, x - r - 0.1, x + r + 0.1, g + 0.85, g + 0.9, o - r - 0.1, o + r + 0.1, M.steel);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) block(f, x + u * r - 0.06, x + u * r + 0.06, g, g + 2.3, o + v * r - 0.06, o + v * r + 0.06, M.slate);
  block(f, x - e, x + e, g + 2.25, g + 2.5, o - e, o + e, M.rim); block(f, x - e - 0.12, x + e + 0.12, g + 2.5, g + 2.58, o - e - 0.12, o + e + 0.12, M.slate);
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], R = (i, k, h) => [x + q[i % 4][0] * k, g + h, o + q[i % 4][1] * k];
  for (let i = 0; i < 4; i++) sheet(f, R(i, e + 0.05, 2.58), R(i + 1, e + 0.05, 2.58), R(i + 1, 0.6, 3.02), R(i, 0.6, 3.02), M.slate); block(f, x - 0.6, x + 0.6, g + 3, g + 3.18, o - 0.6, o + 0.6, M.slate);
  // steps of flowers on the sides towards the square and the street
  for (const [a, b, c, d] of [[x + r + 0.1, x + r + 1, o - 1.4, o + 1.4], [x - 1.4, x + 1.4, o - r - 0.95, o - r - 0.1]]) {
    block(f, a, b, g, g + 0.4, c, d, M.dark);
    for (let i = 0; i < (f.fine ? 80 : 14); i++) { const u = (i * 0.7549) % 1, v = (i * 0.5698 + 0.13) % 1, w = f.fine ? 0.07 + 0.02 * (i % 4) : 0.2; f.add(new THREE.IcosahedronGeometry(w, f.fine ? 1 : 0), a + 0.12 + u * (b - a - 0.24), g + 0.44 + 0.06 * (i % 5), c + 0.12 + v * (d - c - 0.24), [M.leaf, M.bloom, M.leaf, M.leaf, M.sun, M.leaf, M.white][i % 7]); }
  }
}
/** A flat awning on posts, its rim hanging down. */
function awning(f, y, [s0, s1, t0, t1, h], cloth, post, ribs = 0, ridge = 0.12) {
  const g = Math.max(y(s0, t0), y(s1, t1), y(s0, t1), y(s1, t0)) - 0.02, m = (s0 + s1) / 2;
  sheet(f, [s0, g + h, t0], [m, g + h + ridge, t0], [m, g + h + ridge, t1], [s0, g + h, t1], cloth); sheet(f, [m, g + h + ridge, t0], [s1, g + h, t0], [s1, g + h, t1], [m, g + h + ridge, t1], cloth);
  for (const t of [t0, t1]) sheet(f, [s0, g + h - 0.28, t], [s1, g + h - 0.28, t], [s1, g + h + 0.02, t], [s0, g + h + 0.02, t], cloth); for (const s of [s0, s1]) sheet(f, [s, g + h - 0.28, t0], [s, g + h - 0.28, t1], [s, g + h + 0.02, t1], [s, g + h + 0.02, t0], cloth);
  const n = Math.max(1, Math.round((t1 - t0) / 4)); for (const s of [s0 + 0.08, s1 - 0.08]) for (let i = 0; i <= n; i++) { const t = t0 + 0.08 + (t1 - t0 - 0.16) * i / n; block(f, s - 0.05, s + 0.05, y(s, t) - 0.05, g + h, t - 0.05, t + 0.05, post); }
  for (let i = 1; i < ribs; i++) { const t = t0 + (t1 - t0) * i / ribs; block(f, s0, s1, g + h + ridge, g + h + ridge + 0.05, t - 0.03, t + 0.03, post); }
}
/** A square or round umbrella, `r` half its width. */
function umbrella(f, y, s, t, r, h, cloth, n) {
  const g = y(s, t), P = (i, k, q) => [s + Math.cos((i + 0.5) / n * TAU) * k, g + q, t + Math.sin((i + 0.5) / n * TAU) * k], k = r / Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) { sheet(f, P(i, k, h), P(i + 1, k, h), P(i + 1, 0.03, h + r * 0.34), P(i, 0.03, h + r * 0.34), cloth); sheet(f, P(i, k, h - 0.16), P(i + 1, k, h - 0.16), P(i + 1, k, h), P(i, k, h), cloth); }
  lathe(f, [[0.35, 0], [0.35, 0.06], [0.03, 0.08], [0.03, h + r * 0.34]], s, g, t, M.dark, 10);
}
const AWNINGS = [[109.2, 117.9, -8.6, -4.3, 2.75, 'white', 'white', 4], [159.7, 164.2, -22.8, -14.6, 2.85, 'cream', 'white', 10], [154.2, 158, -47.4, -40.5, 2.2, 'blue', 'white', 8], [158.3, 162.5, -47.4, -44.3, 2.2, 'blue', 'white', 4], [94.3, 96.9, 8.4, 13.4, 2.2, 'white', 'steel', 2], [94.2, 96.8, 14.4, 22.3, 2.2, 'white', 'steel', 3]];
const CABINETS = [[111.7, -10.4], [119.6, -9.6]], MAST = [141.2, -3.3];
const some = (from, to) => ({ f }, y) => { for (const [a, b, c, d, h, cloth, post, ribs] of AWNINGS.slice(from, to)) awning(f, y, [a, b, c, d, h], CLOTH[cloth], M[post], ribs); };
function dark({ f }, y) {
  for (const s of [139.1, 142.9]) umbrella(f, y, s, -6.05, 1.95, 2.35, CLOTH.black, 4);
  const [s, t] = MAST, g = y(s, t); lathe(f, [[0.17, 0], [0.17, 0.4], [0.13, 0.42], [0.09, 13.6], [0, 13.62]], s, g, t, M.dark, 12);
  for (const [k, v] of [[10.4, -1], [10.4, 1], [11, -1], [11, 1]]) { tube(f, [[s, g + k, t], [s + v * 0.4, g + k + 0.06, t - 0.15]], 0.025, M.dark, 1, 5); block(f, s + v * 0.52 - 0.16, s + v * 0.52 + 0.16, g + k - 0.1, g + k + 0.16, t - 0.34, t - 0.12, M.steel); }
}
function west({ f }, y) {
  for (const [s, t] of CABINETS) { const g = y(s, t); block(f, s - 0.75, s + 0.75, g - 0.05, g + 1.85, t - 0.55, t + 0.55, M.grey); block(f, s - 0.8, s + 0.8, g + 1.85, g + 1.93, t - 0.6, t + 0.6, M.slate); block(f, s - 0.02, s + 0.02, g + 0.15, g + 1.75, t - 0.57, t + 0.57, M.dark); }
}
const red = ({ f }, y) => { for (const s of [104.5, 110.7]) umbrella(f, y, s, -41.3, 1.45, 2.2, CLOTH.red, 8); };

// middle s, t, the fine version within so many metres, what
const PARTS = [[146.5, -16, 38, [step]], [146, -22, 34, [beds, toys]], [105, -17.5, 34, [kiosk]], [114, -8, 34, [west, some(0, 1)]], [160, -20, 32, [some(1, 2)]], [158, -44, 32, [some(2, 4)]], [95.5, 15, 32, [some(4, 6)]], [141, -5.5, 34, [dark, fence]], [107.6, -41.3, 32, [red]]];

export function makeVerdaguer(ground, blocks, materials) {
  const group = new THREE.Group(), letters = new Letters(64), y = (s, t) => ground.top(...at(s, t));
  group.name = 'verdaguer';
  const sites = PARTS.map(([s, t, reach, make]) => {
    const [near, far] = [true, false].map((fine) => { const yard = new Yard(), f = new Front(yard, ...AXIS, 0, fine); for (const m of make) m({ f }, y); const g = yard.build(materials, letters); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); group.add(g); return g; });
    near.visible = false; return { at: at(s, t), reach, near, far };
  });
  const run = (line, up) => { for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [at(...line[i]), at(...line[i + 1])]; blocks.add(a, b, Math.max(ground.at(...a), ground.at(...b)) + up); } };
  const box = (a, b, c, d, up) => run([[a, c], [b, c], [b, d], [a, d], [a, c]], up), post = (s, t, r = 0.08, up = 2.2) => box(s - r, s + r, t - r, t + r, up);
  run([...BED, BED[0]], 0.7); for (const line of SEATS) run(line, 0.7);
  run([[137.2, -4.1], [136.9, -4.1], [136.9, -7.95], [145.2, -7.95], [145.2, -4.1], [142.4, -4.1]], 1.3); box(103.3, 107.4, -19.9, -16, 3);
  for (const [s, t] of CABINETS) box(s - 0.75, s + 0.75, t - 0.55, t + 0.55, 2); post(...MAST, 0.18, 4);
  for (const [a, b, c, d] of AWNINGS) for (const s of [a + 0.1, b - 0.1]) for (const t of [c + 0.1, d - 0.1]) post(s, t);
  box(140.1, 141.3, -20.5, -19.3, 2); box(136.9, 137.9, -29.5, -26.2, 2); post(143.4, -25.9, 0.5, 1); post(149.4, -28.4, 0.4, 1); for (const s of [135.5, 138.5]) post(s, -15.6, 0.3);
  /** The full version near by; tells whether something changed, for the shadows. */
  group.userData.update = ({ position: p }) => {
    let fresh = false;
    for (const s of sites) { const near = Math.hypot(p.x - s.at[0], p.z - s.at[1]) < s.reach + (s.near.visible ? 6 : 0); if (near !== s.near.visible) { s.near.visible = near; s.far.visible = !near; fresh = true; } }
    return fresh;
  };
  return group;
}
