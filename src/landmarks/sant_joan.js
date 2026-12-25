import * as THREE from 'three';
import { Front, Letters, Yard, buildSection, loadParts, opening, shade, skin } from '../fronts/core.js';
import { lathe } from '../fronts/more.js';

/**
 * What the description of fronts cannot say of the parish church of Sant Joan Baptista: the bell tower with its bells, the two cornices that run round the
 * corners, the hood over the portal, the iron roses of the round windows, the cross; the end of the convent over the passage gate, which the plan leaves
 * out; and the sheet over the door in Carrer dels Caputxins. The walls themselves are local/fronts/c3130110CF5533A_*.json.
 * Metres along the front from its left end (s) and out of it (o, less than 0 inside); heights over the sea.
 * Measured: outline and top of the tower, cornices, cross (LiDAR, 0.1 m), openings and mouldings (panoramas, 0.15 m).
 * Guessed: the side of the tower towards the nave and its back (as the two that are seen), what hangs in the openings of the sides, the roof of the tower.
 */
const FRONT = [[-359.59, 349.41], [-355.45, 330.66]], CONVENT = [[-368.86, 362.09], [-366.24, 349.92]], CAPUTXINS = [[-394.25, 364.49], [-364.42, 371.09]], WING = [[-362.73, 363.45], [-392.56, 356.84]], TAU = Math.PI * 2;
const paint = (m, t, wear = 0.3) => skin({ m, t, wear });
const M = {
  gold: paint('stucco_old', [214, 192, 156], 0.45), white: paint('stucco_old', [216, 200, 180], 0.55), stone: paint('stucco_old', [188, 170, 142], 0.75), dark: paint('stucco_old', [92, 84, 72], 0.95), hollow: paint('plain', [42, 48, 42], 0), crown: paint('stucco_old', [172, 152, 122], 0.45), soot: paint('stucco_old', [138, 122, 100], 0.7), brick: paint('brick_thin', [190, 146, 112], 0.6),
  frame: paint('stucco_old', [212, 194, 160], 0.35), inside: paint('stucco_old', [112, 98, 80], 0.5), hood: paint('stucco_old', [214, 172, 140], 0.35), tile: paint('roof_tile', [176, 122, 88], 0.5), iron: paint('metal_painted', [44, 44, 46], 0.3),
  bronze: paint('metal_painted', [96, 128, 108], 0.4), yoke: paint('metal_painted', [92, 88, 82], 0.5), wood: paint('wood_old', [92, 74, 58], 0.5), cross: paint('stucco_old', [196, 176, 146], 0.5), grass: paint('fabric', [112, 116, 66], 0.2), dry: paint('fabric', [160, 138, 92], 0.2),
  orange: paint('stucco_old', [213, 153, 110], 0.3), eave: paint('stucco_old', [186, 108, 78], 0.5), sand: paint('stucco_old', [208, 188, 160], 0.45), ring: paint('brick_thin', [204, 150, 120], 0.4), joint: paint('plain', [140, 132, 120], 0), lines: paint('plain', [222, 196, 160], 0), clay: paint('roof_tile', [206, 158, 124], 0.2), door: paint('wood_varnished', [98, 42, 26], 0.3), carved: paint('wood_varnished', [116, 53, 33], 0.3), frost: paint('panel', [158, 148, 122], 0.2), boards: paint('wood_varnished', [214, 176, 138], 0.25), post: paint('wood_varnished', [135, 94, 80], 0.25), blue: paint('metal_painted', [46, 50, 82], 0.3), lamp: paint('metal_painted', [178, 180, 180], 0.2), pane: paint('panel', [226, 226, 218], 0), sheet: paint('panel', [226, 216, 184], 0.4), step: paint('concrete', [150, 146, 138], 0.4),
};

/** A block with its back as well. */
const block = (f, x0, x1, h0, h1, o0, o1, s, skip = '') => { f.box(x0, x1, h0, h1, o0, o1, s, skip); f.quad([x1, h0, o0], [x0, h0, o0], [x0, h1, o0], [x1, h1, o0], s, [0, 0, -1]); };
const tube = (f, points, r, s, n = 1) => f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, 5), 0, 0, 0, s);

/** A profile [[out, h], ...], from its foot up, drawn along `path` [[s, o], ...]; the outside lies on the left of the way. Corners are mitred. */
function course(f, path, profile, s, closed = false) {
  const n = path.length, way = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const N = path.map((p, i) => {
    const a = closed || i ? way(path[(i + n - 1) % n], p) : null, b = closed || i < n - 1 ? way(p, path[(i + 1) % n]) : null, u = a || b, v = b || a, k = 1 / (1 + u[0] * v[0] + u[1] * v[1]);
    return [(u[0] + v[0]) * k, (u[1] + v[1]) * k];
  });
  const at = (i, [d, h]) => [path[i][0] + N[i][0] * d, h, path[i][1] + N[i][1] * d];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, u = way(path[i], path[j]);
    for (let k = 0; k + 1 < profile.length; k++) { const [a, b] = [profile[k], profile[k + 1]], [dd, dh] = [b[0] - a[0], b[1] - a[1]]; f.quad(at(i, a), at(j, a), at(j, b), at(i, b), s, [u[0] * dh, -dd, u[1] * dh]); }
  }
  if (!closed) for (const [i, k] of [[0, 1], [n - 1, n - 2]]) { const d = [path[i][0] - path[k][0], 0, path[i][1] - path[k][1]]; for (let q = 1; q + 1 < profile.length; q++) f.tri(at(i, profile[0]), at(i, profile[q]), at(i, profile[q + 1]), s, d); }
}
/** Turned so that its outside is on the left: a ring given against the clock as seen from above in s, o. */
const ringOf = (c, half, back, bay) => { const q = half - back; return [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([a, b]) => { const p = (along, out) => [c[0] + a * out - b * along, c[1] + b * out + a * along]; return [p(-q, q), p(-bay, q), p(-bay, half), p(bay, half), p(bay, q)]; }).reverse(); };

// ---------------------------------------------------------------- the bell tower
const C = [2.62, -2.93];
/** One storey: half its width, half of the bay that stands out on every side, its floor and top, the opening. */
const STOREYS = [{ half: 2.33, bay: 1.82, h0: 35.4, h1: 39.78, w: 0.6, a: 36.37, b: 39.2 }, { half: 2.16, bay: 1.62, h0: 40.95, h1: 44.45, w: 0.47, a: 41.28, b: 43.98 }];
const BACK = 0.13, THICK = 0.55;
function tower(yard, f) {
  // the four sides: the way each looks, as [s, o]
  for (const [a, b] of [[0, 1], [-1, 0], [0, -1], [1, 0]]) {
    const at = (along, out) => { const p = f.world(C[0] + a * out + b * along, 0, C[1] + b * out - a * along); return [p[0], p[2]]; };
    for (const [i, t] of STOREYS.entries()) {
      const g = new Front(yard, at(-t.half, t.half), at(t.half, t.half), 0, true, 11 + i), m = t.half, s = a < 0 ? M.white : M.gold, hole = { x0: m - t.w, x1: m + t.w, h0: t.a, h1: t.b, head: 'round' }, line = opening(hole, 14), deep = -THICK;
      g.plate([[m - t.bay, t.h0], [m + t.bay, t.h0], [m + t.bay, t.h1], [m - t.bay, t.h1]], 0, s, 0, [line]);
      for (const [x0, x1, e] of [[BACK, m - t.bay, m - t.bay], [m + t.bay, 2 * m - BACK, m + t.bay]]) { g.quad([x0, t.h0, -BACK], [x1, t.h0, -BACK], [x1, t.h1, -BACK], [x0, t.h1, -BACK], s, [0, 0, 1]); g.quad([e, t.h0, -BACK], [e, t.h0, 0], [e, t.h1, 0], [e, t.h1, -BACK], s, [e < m ? -1 : 1, 0, 0]); }
      line.forEach((p, k) => { const q = line[(k + 1) % line.length]; g.quad([...p, 0], [...q, 0], [...q, deep], [...p, deep], s, [m - (p[0] + q[0]) / 2, (t.a + t.b) / 2 - (p[1] + q[1]) / 2, 0]); });
      // its inner face, towards the bells
      const back = new Front(yard, at(t.half - THICK, t.half - THICK), at(-t.half + THICK, t.half - THICK), 0), w = back.len, turn = ([x, h]) => [w - (x - THICK), h];
      back.plate([[0, t.h0], [w, t.h0], [w, t.h1], [0, t.h1]], 0, M.inside, 0, [line.map(turn).reverse()]);
      const ring = opening({ x0: hole.x0 - 0.17, x1: hole.x1 + 0.17, h0: hole.h0 - 0.17, h1: hole.h1 + 0.17, head: 'round' }, 14);
      g.plate(ring, 0.035, M.frame, 0.035, [line]);
      if (a < 0) { g.box(hole.x0 - 0.2, hole.x1 + 0.2, hole.h0 - 0.23, hole.h0 - 0.13, 0, 0.09, M.brick); if (!i) { tube(g, [[hole.x0, 37.7, -0.3], [hole.x1, 37.7, -0.3]], 0.02, M.iron); tube(g, [[hole.x0, 37.65, -0.3], [hole.x1, 36.45, -0.3]], 0.02, M.iron); } }
    }
  }
  const [low, high] = STOREYS, flat = (h, half, s, up = 1) => f.quad([C[0] - half, h, C[1] - half], [C[0] + half, h, C[1] - half], [C[0] + half, h, C[1] + half], [C[0] - half, h, C[1] + half], s, [0, up, 0]);
  flat(36.2, 1.8, M.inside); flat(39.8, 1.8, M.inside, -1); flat(41.1, 1.7, M.inside); flat(44.4, 1.7, M.inside, -1);
  // foot of bare brick, then plaster
  const L = ringOf(C, low.half, BACK, low.bay), H = ringOf(C, high.half, BACK, high.bay);
  course(f, L, [[0.17, 34.2], [0.17, 34.98]], M.brick, true); course(f, L, [[0.17, 34.98], [0.17, 35.22], [0.12, 35.26], [0.12, 35.36], [0, 35.42]], M.stone, true);
  course(f, L, [[0, 39.72], [0.07, 39.74], [0.07, 39.86], [0.13, 39.9], [0.13, 39.99], [0.17, 40.02], [0.17, 40.1], [0.26, 40.14], [0.26, 40.24], [0.04, 40.3]], M.stone, true);
  course(f, L, [[0.02, 40.2], [0.02, 40.3], [-0.05, 40.32], [-0.05, 40.86], [-0.17, 40.96], [-0.4, 40.98]], M.gold, true);
  course(f, H, [[0, 44.3], [0.05, 44.34], [0.05, 44.44], [0.09, 44.47], [0.09, 44.55], [0.02, 44.58], [0.02, 44.98]], M.stone, true);
  const crown = [[0.02, 44.96], [0.1, 45], [0.1, 45.1], [0.24, 45.24], [0.24, 45.3], [0.38, 45.34], [0.38, 45.5], [0.46, 45.58], [0.46, 45.68], [0.42, 45.74], [-0.2, 45.8]];
  f.under = 45.7; f.runs = 0.4; course(f, H, crown, M.crown, true); f.under = 0; streaks(f, H, crown);
  const cap = 1.98; block(f, C[0] - cap, C[0] + cap, 45.7, 46.14, C[1] - cap, C[1] + cap, M.crown);
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const p = (u) => [C[0] + (a + b * u) * cap, 46.14, C[1] + (b - a * u) * cap]; f.tri(p(-1), p(1), [C[0], 47.5, C[1]], M.tile, [a, 1, b]); }
}
const dice = (n) => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
/** Black runs of water down a cornice, narrower towards their foot; few on short sides. */
function streaks(f, path, profile) {
  path.forEach((a, i) => {
    const b = path[(i + 1) % path.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = l > 1 ? 9 : 0;
    for (let k = 0; k < n; k++) {
      const id = i * 20 + k, m = l * (k + 0.15 + 0.7 * dice(id + 400)) / n, w = 0.03 + 0.1 * dice(id + 500) ** 2, from = Math.floor(6 * dice(id + 600) ** 1.6), last = profile.length - 2;
      const P = (s, [d, h]) => [a[0] + u[0] * s - u[1] * (d + 0.012), h, a[1] + u[1] * s + u[0] * (d + 0.012)], wide = (j) => w * (0.25 + 0.75 * (j - from) / (last - from));
      for (let j = from; j < last; j++) { const [p, q] = [profile[j], profile[j + 1]]; f.quad(P(m - wide(j), p), P(m + wide(j), p), P(m + wide(j + 1), q), P(m - wide(j + 1), q), M.soot, [-u[1] * (q[1] - p[1]), p[0] - q[0], u[0] * (q[1] - p[1])]); }
    }
  });
}
/** What is too small to be seen from afar. */
function small(f) {
  bell(f, C[0], -0.82, 37.8, 0.44, STOREYS[0].w); bell(f, C[0], -1, 42.5, 0.23, STOREYS[1].w);
  // grass on the edge of the tower, thick at the left, and on the main cornice
  for (let i = 0; i < 46; i++) { const u = dice(i) ** 1.4 * 3.7, x = C[0] - 1.9 + u, o = C[1] + 1.9 - dice(i + 99) * 0.5; tuft(f, x, 46.1, o, 0.16 + 0.3 * dice(i + 200) * (u < 1.5 ? 1.3 : 0.8), i, i % 3 ? M.dry : M.grass); }
  for (let i = 0; i < 44; i++) tuft(f, -0.35 + 4.9 * dice(i + 700) ** 1.3, 30.5, 0.5 - 0.42 * dice(i + 800), 0.14 + 0.36 * dice(i + 900), i, i % 4 ? M.dry : M.grass);
  // the joints of the great pilasters, and the bars of the round window
  for (const x of PILASTERS) for (const [i, h] of [22.45, 23.95, 25.05, 26.4, 27.05].entries()) { const y = h + ((x * 7 + i * 3) % 1 - 0.5) * 0.3; f.box(x, x + 1.03, y, y + 0.012, 0, 0.1235, M.joint, 'tb'); }
  for (const k of [-0.5, 0, 0.5]) { const r = 1.02, w = Math.sqrt(1 - k * k) * r; block(f, 9.45 + k * r - 0.012, 9.45 + k * r + 0.012, 32.06 - w, 32.06 + w, -0.2, -0.17, M.iron); block(f, 9.45 - w, 9.45 + w, 32.06 + k * r - 0.012, 32.06 + k * r + 0.012, -0.2, -0.17, M.iron); }
  // iron roses in the small round windows
  for (const [u, v, r] of [[2.72, 27.26, 0.47], [16.25, 27.26, 0.47], [2.8, 32.36, 0.62], [16.2, 32.2, 0.56]]) rose(f, u, v, r, -0.16);
  blocksOn(f); portal(f);
}
const PILASTERS = [4.45, 6.33, 11.52, 13.38];
/** The golden render is painted as wide blocks: thin pale lines. */
function blocksOn(f) {
  const H = 0.284, W = 0.92, [y0, y1] = [21.39, 27.93], free = [[1.96, 3.5, 22.5, 26.18], [2.03, 3.41, 26.55, 27.95], [15.48, 17.02, 22.5, 26.18], [15.56, 16.94, 26.55, 27.95], [7.98, 10.9, 20, 25.12], [7.5, 11.4, 25.58, 26.92]];
  const line = (x0, x1, h0, h1) => f.quad([x0, h0, 0.014], [x1, h0, 0.014], [x1, h1, 0.014], [x0, h1, 0.014], M.lines, [0, 0, 1]);
  for (const [a, b] of [[0.85, 4.4], [5.5, 6.33], [7.38, 11.5], [12.57, 13.36], [14.45, 18.35]]) for (let j = 0, h = y0; h < y1 - 0.1; j++, h += H) {
    const over = (g0, g1) => free.filter((q) => q[2] < g1 && q[3] > g0);
    let at = a; for (const q of over(h - 0.01, h + 0.01).sort((p, r) => p[0] - r[0])) { if (q[1] <= a || q[0] >= b) continue; if (q[0] > at) line(at, q[0], h - 0.006, h + 0.006); at = Math.max(at, q[1]); } if (at < b) line(at, b, h - 0.006, h + 0.006);
    for (let x = a + W * (j % 2 ? 0.5 : 1); x < b - 0.1; x += W) if (!over(h, h + H).some((q) => q[0] < x && q[1] > x)) line(x - 0.005, x + 0.005, h, Math.min(h + H, y1));
  }
}
/** The two leaves of the church door: two tall frosted panes each, over carved panels. */
function portal(f) {
  const [x0, x1, y0, y1, o] = [8.4, 10.48, 20.98, 24.66, -0.58], lw = (x1 - x0) / 2, frame = (a, b, c, d, w, s) => { for (const [p, q, r, t] of [[a, a + w, c, d], [b - w, b, c, d], [a + w, b - w, c, c + w], [a + w, b - w, d - w, d]]) f.box(p, q, r, t, o, o + 0.045, s); };
  for (const k of [0, 1]) {
    const a = x0 + k * lw + 0.01, b = a + lw - 0.02, m = (a + b) / 2; frame(a, b, y0, y1, 0.09, M.door);
    for (const [p, q] of [[a + 0.09, m - 0.03], [m + 0.03, b - 0.09]]) {
      f.quad([p, 22.52, o + 0.02], [q, 22.52, o + 0.02], [q, 23.78, o + 0.02], [p, 23.78, o + 0.02], M.frost, [0, 0, 1]);
      for (const [h0, h1] of [[21.13, 21.66], [21.74, 22.42], [23.88, 24.56]]) { f.box(p + 0.03, q - 0.03, h0, h1, o, o + 0.022, M.carved); const c = (p + q) / 2, h = (h0 + h1) / 2; for (const r of [0.13, 0.085]) f.add(new THREE.TorusGeometry(r, 0.012, 4, 16), c, h, o + 0.026, M.door); }
    }
    f.box(m - 0.03, m + 0.03, y0 + 0.09, y1 - 0.09, o, o + 0.04, M.door); for (const h of [22.46, 23.83]) f.box(a + 0.09, b - 0.09, h - 0.04, h + 0.04, o, o + 0.038, M.door);
  }
  f.box((x0 + x1) / 2 - 0.035, (x0 + x1) / 2 + 0.035, y0, y1, o, o + 0.065, M.door);
}
/** A few blades. */
function tuft(f, x, h, o, high, n, s) {
  for (let k = 0; k < 4; k++) { const a = n * 1.7 + k * 1.57, c = Math.cos(a), d = Math.sin(a), lean = high * 0.35; for (const w of [1, -1]) f.tri([x - d * 0.02, h, o + c * 0.02], [x + d * 0.02, h, o - c * 0.02], [x + c * lean, h + high, o + d * lean], s, [w * c, 0.4, w * d]); }
}
/** Bell with its crown at h, r wide at the lip; yoke, headstock and clapper. */
function bell(f, x, o, h, r, half) {
  lathe(f, [[r * 0.93, h - r * 1.75], [r, h - r * 1.72], [r * 0.98, h - r * 1.6], [r * 0.78, h - r * 1.3], [r * 0.64, h - r * 0.9], [r * 0.57, h - r * 0.45], [r * 0.5, h - r * 0.18], [r * 0.34, h - r * 0.05], [0, h]], x, o, M.bronze, 20);
  lathe(f, [[0, h - r * 0.4], [r * 0.5, h - r * 0.8], [r * 0.93, h - r * 1.75]], x, o, M.hollow, 14);
  tube(f, [[x, h - r * 0.4, o], [x, h - r * 1.8, o]], r * 0.05, M.iron); f.add(new THREE.SphereGeometry(r * 0.13, 8, 6), x, h - r * 1.8, o, M.iron);
  for (const k of [-0.3, 0, 0.3]) block(f, x + k * r - r * 0.07, x + k * r + r * 0.07, h - 0.02, h + r * 0.3, o - r * 0.12, o + r * 0.12, M.bronze);
  const y = h + r * 0.28, w = r * 0.62, W = r * 1.05;   // the headstock is broader above
  for (const q of [r * 0.16, -r * 0.16]) f.quad([x - w, y, o + q], [x + w, y, o + q], [x + W, y + r * 0.95, o + q], [x - W, y + r * 0.95, o + q], M.yoke, [0, 0, q]);
  for (const k of [-1, 1]) f.quad([x + k * w, y, o - r * 0.16], [x + k * w, y, o + r * 0.16], [x + k * W, y + r * 0.95, o + r * 0.16], [x + k * W, y + r * 0.95, o - r * 0.16], M.yoke, [k, -0.3, 0]);
  f.quad([x - W, y + r * 0.95, o - r * 0.16], [x + W, y + r * 0.95, o - r * 0.16], [x + W, y + r * 0.95, o + r * 0.16], [x - W, y + r * 0.95, o + r * 0.16], M.yoke, [0, 1, 0]);
  block(f, x - half - 0.04, x + half + 0.04, y + r * 0.1, y + r * 0.1 + 0.09, o - 0.045, o + 0.045, M.wood);
}

// ---------------------------------------------------------------- the front of the church
const LONG = 19.2, DEEP = -7.4, MID = [4.1, 14.8];
const round = (step) => [[0, DEEP], [0, 0], [MID[0], 0], [MID[0], step], [MID[1], step], [MID[1], 0], [LONG, 0], [LONG, DEEP]];
function church(f) {
  course(f, round(0.13), [[0.02, 29.72], [0.08, 29.76], [0.08, 29.86], [0.16, 29.92], [0.2, 30], [0.4, 30.04], [0.4, 30.1], [0.56, 30.12], [0.56, 30.26], [0.63, 30.32], [0.66, 30.4], [0.6, 30.44], [0, 30.52]], M.stone);
  course(f, round(0.13), [[0.565, 30.2], [0.565, 30.258], [0.635, 30.318], [0.667, 30.4], [0.605, 30.446], [0, 30.53]], M.dark);
  // cornice of the attic, at both sides of the pediment
  const upper = [[0.01, 33.86], [0.06, 33.9], [0.06, 34.02], [0.14, 34.08], [0.24, 34.16], [0.24, 34.22], [0.34, 34.25], [0.34, 34.38], [0.38, 34.44], [0.36, 34.5], [-0.3, 34.54]];
  // at the left only a thin worn ledge under the bare brick of the tower
  course(f, [[0, DEEP], [0, 0], [MID[0] + 0.1, 0]], [[0.01, 34.06], [0.05, 34.1], [0.05, 34.18], [0.12, 34.24], [0.12, 34.33], [0.09, 34.375], [-0.3, 34.385]], M.stone); course(f, [[MID[1] - 0.1, 0], [LONG, 0], [LONG, DEEP]], upper, M.stone);
  pediment(f);
  // cross on its foot
  const x = 9.45, o = -0.05; block(f, x - 0.3, x + 0.3, 36.2, 36.5, o - 0.17, o + 0.17, M.cross); block(f, x - 0.18, x + 0.18, 36.5, 36.68, o - 0.13, o + 0.13, M.cross); block(f, x - 0.085, x + 0.085, 36.68, 38.3, o - 0.075, o + 0.075, M.cross); block(f, x - 0.42, x + 0.42, 37.78, 37.95, o - 0.075, o + 0.075, M.cross);
  for (const [u, v] of [[-0.42, 37.865], [0.42, 37.865], [0, 38.3]]) for (const [a, b] of [[0, 0.07], [0.07, 0], [-0.07, 0], [0, -0.07]]) f.add(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 8).rotateX(Math.PI / 2), x + u + a, v + b, o, M.cross);
  // hood of the portal: a cornice, then a roof that sweeps up to a narrow ledge
  const box = (x0, x1, out) => [[x0, 0], [x0, out], [x1, out], [x1, 0]];
  course(f, box(7.95, 10.95, 0.04), [[0, 25.6], [0.05, 25.64], [0.05, 25.74], [0.14, 25.8], [0.2, 25.88], [0.2, 25.92], [0.27, 25.94], [0.27, 26.04], [0.31, 26.08], [0.31, 26.13], [0, 26.16]], M.frame);
  const rows = Array.from({ length: 8 }, (_, i) => { const k = i / 7; return [0.3 * (1 - k) ** 1.9 + 0.02, 26.13 + 0.68 * k, 1.85 - 0.72 * (1 - (1 - k) ** 1.9)]; });
  for (let i = 0; i < 7; i++) {
    const [[a, h, w], [b, g, v]] = [rows[i], rows[i + 1]], c = 9.45;
    f.quad([c - w, h, a], [c + w, h, a], [c + v, g, b], [c - v, g, b], M.hood, [0, 0.5, 1]); for (const k of [-1, 1]) f.quad([c + k * w, h, 0], [c + k * w, h, a], [c + k * v, g, b], [c + k * v, g, 0], M.hood, [k, 0.5, 0]);
  }
  f.box(8.3, 10.6, 26.8, 26.88, 0, 0.07, M.frame);
}
/** Level cornice, field and the two sloping cornices; these keep their profile upright, so that they meet at the ridge. */
function pediment(f) {
  const [x0, x1] = MID, m = (x0 + x1) / 2, foot = 34.02, top = 35.95, rake = [[0.02, 0], [0.08, 0.04], [0.08, 0.14], [0.18, 0.2], [0.3, 0.24], [0.3, 0.34], [0.38, 0.42], [0.38, 0.46], [0, 0.5]];
  course(f, [[x0, 0], [x0, 0.1], [x1, 0.1], [x1, 0]], [[0, 33.6], [0.05, 33.66], [0.05, 33.74], [0.16, 33.86], [0.24, 33.9], [0.24, 33.97], [0.3, 34.02], [0.3, 34.07], [0, 34.12]], M.stone);
  f.plate([[x0, foot], [x1, foot], [x1, foot + 0.3], [m, top + 0.2], [x0, foot + 0.3]], 0.1, M.gold);
  for (const k of [-1, 1]) {
    const e = m + k * ((x1 - x0) / 2 + 0.3), low = foot + 0.02;
    for (let i = 0; i + 1 < rake.length; i++) { const [[a, u], [b, v]] = [rake[i], rake[i + 1]], s = i > 5 ? M.dark : M.stone; f.quad([e, low + u, 0.1 + a], [m, top + u, 0.1 + a], [m, top + v, 0.1 + b], [e, low + v, 0.1 + b], s, [0, a - b, v - u]); }
    for (let i = 1; i + 1 < rake.length; i++) f.tri([e, low, 0.1], [e, low + rake[i][1], 0.1 + rake[i][0]], [e, low + rake[i + 1][1], 0.1 + rake[i + 1][0]], M.stone, [k, 0, 0]);
    // the roof behind it
    f.quad([m, top + 0.5, 0.1], [e, low + 0.5, 0.1], [e, low + 0.5, -7.4], [m, top + 0.5, -7.4], M.tile, [k * 0.35, 1, 0]);
    f.quad([e, 34.2, 0.1], [e, low + 0.5, 0.1], [e, low + 0.5, -7.4], [e, 34.2, -7.4], M.stone, [k, 0, 0]);
  }
}
function rose(f, x, h, r, o) {
  f.add(new THREE.TorusGeometry(r * 0.97, 0.022, 4, 26), x, h, o, M.iron); f.add(new THREE.TorusGeometry(r * 0.16, 0.018, 4, 12), x, h, o, M.iron);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, P = (k, t) => [x + Math.cos(a + t) * r * k, h + Math.sin(a + t) * r * k, o]; tube(f, [P(0.16, 0), P(0.5, 0.33), P(0.78, 0.3), P(0.95, 0), P(0.78, -0.3), P(0.5, -0.33), P(0.16, 0)], 0.013, M.iron, 14); }
}

// ---------------------------------------------------------------- the end of the convent over the passage to the court
const FROM = 11.4, GATE = [12.45, 14.12];
function passage(yard) {
  const [a, b] = CONVENT, l = Math.hypot(b[0] - a[0], b[1] - a[1]), P = (x) => [a[0] + (b[0] - a[0]) * x / l, a[1] + (b[1] - a[1]) * x / l], f = new Front(yard, P(FROM), P(14.5), 0, true, 5), X = (x) => x - FROM, sill = 20.93;
  f.zone = 'rambla';
  buildSection(f, { x0: X(12.448), x1: X(14.5), top: 32.3, low: 19, skin: M.orange, bands: [{ x0: X(12.448), x1: X(14.5), h0: 19, h1: 21.05, skin: paint('stucco_old', [172, 154, 134], 0.7) }], windows: [], balconies: [], trims: [],
  ground: [{ kind: 'passage', x0: X(GATE[0]), x1: X(GATE[1]), h0: sill, h1: 23.78, head: 'flat', depth: 0.22, style: 'plain', surround: { style: 'none' } }],
  extras: [{ type: 'cable', x0: 0, x1: X(14.3), h0: 24.86, h1: 24.92, out: 0.05 }, { type: 'plaque', x0: X(13.62), x1: X(13.92), h0: 23.88, h1: 24.04, out: 0.03, skin: { m: 'panel', t: [168, 48, 48] } }] }, 'passage');
  // the relieving arch of brick over the gate, one brick after the other, and the stone jamb on its left
  const arch = (r, a) => [X(13.2) + Math.sin(a) * 1.02 * r, 23.82 + Math.cos(a) * 0.78 * r, 0.018], N = 30;
  for (let i = 0; i < N; i++) { const a = (i / N - 0.5) * Math.PI + 0.006, b = ((i + 1) / N - 0.5) * Math.PI - 0.012, tone = shade(M.ring, 0.9 + 0.2 * f.dice(i, 3)); if (arch(1.31, b)[0] < X(14.45)) f.quad(arch(1, a), arch(1, b), arch(1.31, b), arch(1.31, a), tone, [0, 0, 1]); }
  for (let i = 0; i < 6; i++) f.box(X(12.02), X(12.42), 20.95 + i * 0.47, 21.41 + i * 0.47, 0, 0.022, shade(M.sand, 0.94 + 0.1 * f.dice(i, 8)));
  f.box(X(GATE[0]), X(GATE[1]), 20.2, sill, -0.22, 0.02, M.step);
  steps(f, X(12.3), X(14.12), sill, 0.12, 0);
  // the gate: plain upright bars, two across, a sheet at the foot; behind it an arched light of iron
  const [g0, g1] = GATE.map(X), top = 23.78, o = -0.12;
  for (let i = 0; i <= 13; i++) { const x = g0 + 0.02 + (g1 - g0 - 0.04) * i / 13, r = i % 13 ? 0.011 : 0.02; block(f, x - r, x + r, sill + 0.03, top, o - r, o + r, M.iron, 'tb'); }
  for (const h of [sill + 0.05, sill + 0.28, sill + 1.15, sill + 2.15, top - 0.05]) block(f, g0, g1, h - 0.02, h + 0.02, o - 0.014, o + 0.014, M.iron); block(f, g0, g1, sill + 0.05, sill + 0.28, o - 0.004, o + 0.004, M.iron);
  const c = (g0 + g1) / 2, ray = (r, a) => [c + Math.cos(a) * 0.8 * r, 23.12 + Math.sin(a) * 0.5 * r, o - 0.18];
  for (const r of [0.45, 1]) tube(f, Array.from({ length: 13 }, (_, i) => ray(r, Math.PI * i / 12)), 0.014, M.iron, 20); for (let i = 0; i <= 6; i++) tube(f, [ray(0.45, Math.PI * i / 6), ray(1, Math.PI * i / 6)], 0.01, M.iron); tube(f, [[g0, 23.12, o - 0.18], [g1, 23.12, o - 0.18]], 0.014, M.iron);
  course(f, [[X(12.44), 0], [X(14.5), 0]], EAVE, M.eave);
  const E = X(14.5), S = X(12.448), D = -10.7; f.quad([S, 32.3, 0], [E, 32.3, 0], [E, 33.35, -5.3], [S, 33.35, -5.3], M.clay, [0, 1, 0.2]); f.quad([S, 33.35, -5.3], [E, 33.35, -5.3], [E, 32.3, D], [S, 32.3, D], M.clay, [0, 1, -0.2]); f.quad([E, 19, D], [S, 19, D], [S, 32.3, D], [E, 32.3, D], M.orange, [0, 0, -1]);
  return [P(12.3), P(14.5)];
}
/** Three steps before a door, from its sill down to the platform; each `wider` to both sides than the one above. */
function steps(f, x0, x1, sill, first, wider) { for (let i = 0; i < 3; i++) f.box(x0 - i * wider, x1 + i * wider, 20.2, sill - i * 0.15 - (i ? 0 : 0.004), 0, first + i * 0.32, M.step); }
/** The red roll under the tiles of the convent, as in its description. */
const EAVE = [[0, 31.86], [0.1, 31.88], [0.19, 31.95], [0.24, 32.04], [0.24, 32.13], [0.2, 32.22], [0.12, 32.28], [0.3, 32.29], [0.3, 32.34], [0, 32.4]];
/** The trace of a walled up oval light: a flat pale ring. */
function trace(f, x, h, o) { const n = 28, P = (r, a) => [x + Math.sin(a) * (0.33 + r), h + Math.cos(a) * (0.23 + r), o]; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; f.quad(P(0, a), P(0, b), P(0.14, b), P(0.14, a), M.sand, [0, 0, 1]); } }
function eaves(yard) {
  const front = new Front(yard, ...CONVENT, 0); trace(front, 4.73, 31.3, 0.012); trace(front, 11.62, 31.4, 0.012); trace(new Front(yard, ...WING, 0), 3.0, 31.2, 0.268);
  steps(new Front(yard, ...CONVENT, 0), 3.95, 6.3, 20.93, 0.36, 0.5);
  course(new Front(yard, ...CONVENT, 0), [[0.2, 0], [12.44, 0]], EAVE, M.eave);
  course(new Front(yard, ...WING, 0), [[0, 0.25], [6.25, 0.25]], EAVE.map(([o, h]) => [o, h - 0.18]), M.eave);
}
function weeds(yard) {
  const f = new Front(yard, ...CONVENT, 0);
  for (let i = 0; i < 60; i++) { const x = 1 + 12.8 * dice(i) ** 0.6; tuft(f, x, 32.32, 0.05 - dice(i + 77) * 0.5, 0.12 + 0.34 * dice(i + 300) ** 2, i, dice(i + 500) < 0.5 ? M.grass : M.dry); }
  for (let i = 0; i < 150; i++) tuft(f, 6.3 + 6.2 * dice(i + 1000), 32.3, 0.22 - 0.4 * dice(i + 1200), 0.22 + 0.58 * dice(i + 1400) ** 1.7, i, dice(i + 1600) < 0.45 ? M.grass : M.dry);
  // the arched moulding on the blue door
  const arch = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [5.31 + 0.455 * Math.cos(a), 22.9 + 0.19 * Math.sin(a), -0.115]; });
  tube(f, arch, 0.026, M.blue, 20); for (const x of [4.855, 5.765]) f.box(x - 0.022, x + 0.022, 20.96, 22.9, -0.15, -0.095, M.blue); f.box(4.55, 6.02, 22.86, 22.91, -0.15, -0.1, M.blue);
}
/** The door in Carrer dels Caputxins: two leaves of narrow boards, the left one half as wide, a small lever on the right one. */
function planks(yard) {
  const f = new Front(yard, ...CAPUTXINS, 0), [x0, x1, y0, y1, o, m] = [15.63, 16.88, 17.3, 19.2, -0.2, 16.08];
  for (const [a, b, n] of [[x0, m - 0.02, 4], [m + 0.02, x1, 7]]) for (let i = 0; i < n; i++) { const w = (b - a) / n; f.box(a + i * w + 0.003, a + (i + 1) * w - 0.003, y0, y1, o, o + 0.022, shade(M.boards, 0.92 + 0.16 * dice(i + n * 30)), 'b'); }
  f.box(m - 0.028, m + 0.028, y0, y1, o, o + 0.05, M.post);
  f.add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12).rotateX(Math.PI / 2), 16.47, 18.12, o + 0.028, M.lamp); tube(f, [[16.47, 18.12, o + 0.02], [16.47, 18.12, o + 0.07], [16.57, 18.12, o + 0.075]], 0.009, M.lamp, 6);
}

/** The sheet over the door in Carrer dels Caputxins, in a frame of steel hung from the wall. */
function shelter(yard) {
  const f = new Front(yard, ...CAPUTXINS, 0), [x0, x1, a, b, out] = [14.55, 17.75, 20.86, 20.72, 1], h = (o) => a + (b - a) * o / out;
  for (const w of [1, -1]) f.quad([x0, a + w * 0.006, 0.02], [x1, a + w * 0.006, 0.02], [x1, b + w * 0.006, out], [x0, b + w * 0.006, out], M.sheet, [0, w, 0]);
  for (const o of [0.03, 0.5, out]) block(f, x0, x1, h(o) - 0.045, h(o) - 0.005, o - 0.02, o + 0.02, M.iron);
  for (const x of [x0 + 0.02, (x0 + x1) / 2, x1 - 0.02]) f.quad([x - 0.02, a - 0.02, 0], [x + 0.02, a - 0.02, 0], [x + 0.02, b - 0.02, out], [x - 0.02, b - 0.02, out], M.iron, [0, -1, 0]);
}

/** A flat round lamp on a level arm, twice in Carrer dels Caputxins. */
function lamps(yard) {
  const f = new Front(yard, ...CAPUTXINS, 0);
  for (const [x, h] of [[14.1, 20.75], [27.6, 20.6]]) {
    f.box(x - 0.06, x + 0.06, h - 0.1, h + 0.1, 0, 0.05, M.lamp); tube(f, [[x, h, 0.04], [x, h + 0.06, 0.8]], 0.028, M.lamp);
    f.add(new THREE.CylinderGeometry(0.2, 0.25, 0.07, 22), x, h + 0.08, 1.02, M.lamp); f.add(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 18), x, h + 0.04, 1.02, M.pane);
  }
}

export async function makeSantJoan(blocks, materials) {
  await loadParts();
  const group = new THREE.Group(), letters = new Letters(64), add = (make) => { const yard = new Yard(), made = make(yard), g = yard.build(materials, letters); g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); group.add(g); return made; };
  add((yard) => { const f = new Front(yard, ...FRONT, 0, true, 3); tower(yard, f); church(f); });
  blocks.add(...add((yard) => { eaves(yard); return passage(yard); }), 26);
  add((yard) => { shelter(yard); lamps(yard); });
  // the small things apart: [what, the middle of it, how far it is shown]
  const fine = [[(yard) => small(new Front(yard, ...FRONT, 0, true, 3)), [-358, 341], 95], [weeds, [-367, 356], 80], [planks, [-378.4, 368], 60]].map(([make, at, reach]) => { add(make); return { mesh: group.children.at(-1), at, reach }; });
  /** Tells whether something came or went, for the shadows. */
  group.userData.update = ({ position: p }) => { let fresh = false; for (const s of fine) { const near = Math.hypot(p.x - s.at[0], p.y - 25, p.z - s.at[1]) < s.reach + (s.mesh.visible ? 6 : 0); if (near !== s.mesh.visible) { s.mesh.visible = near; fresh = true; } } return fresh; };
  { const f = new Front(null, ...WING, 0), P = (x, o) => { const p = f.world(x, 0, o); return [p[0], p[2]]; }; blocks.add(P(0, 1.6), P(6.28, 1.6), 27); }        // the low part in the corner stands out from the plan
  group.name = 'sant_joan';
  return group;
}
