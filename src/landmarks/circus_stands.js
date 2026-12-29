import { skin } from '../fronts/core.js';
import { tighten, tightReady } from '../engine/tighten.js';
import { Line, S, along_, bosses, face, fields, hash, inside, layered, over, rough, run, shade } from './circus_head.js';

/**
 * Two pieces of the north stands of the circus among the houses: Carrer del Trinquet Vell, with the terrace of Carrer de l'Enrajolat over it and the garden before it,
 * and Plaça dels Sedassos, with the wooden steps between two vaults and the yards behind the red wall of Carrer dels Ferrers.
 * Metres of the game, heights over the sea, from the LiDAR, the orthophoto and the panoramas; sources in local/landmarks/circus_stands.
 */
const frame = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return (s, t) => [a[0] + d[0] * s - d[1] * t, a[1] + d[1] * s + d[0] * t]; };
/** Along the stands from the west, and away from Carrer de l'Enrajolat. */
const A = frame([204, -40], [251.5, -8.5]), B = frame([104, -120.8], [128.5, -103.8]);
const paint = (m, t, wear = 0.2) => skin({ m, t, wear });
const W = {
  bar: paint('plain', [86, 54, 46], 0), white: paint('stucco_old', [214, 208, 198], 0.4), deck: paint('ashlar', [176, 154, 128], 0.2), slab: paint('ashlar', [168, 160, 146], 0.25), wood: paint('wood_old', [184, 122, 78], 0.1), pale: paint('ashlar', [222, 198, 156], 0.2), poured: paint('concrete_board', [166, 152, 132], 0.3), plinth: paint('concrete', [190, 180, 164], 0.25),
  red: paint('stucco_old', [150, 72, 54], 0.4), bare: paint('stucco_old', [150, 118, 88], 0.4), small: paint('masonry_old', [206, 182, 146], 0.3), rail: paint('metal_painted', [110, 66, 44]), wall: paint('ashlar_rough', [196, 172, 138], 0.35), cap: paint('stucco_rough', [184, 170, 148], 0.35), box: paint('panel', [196, 160, 96]), glass: paint('panel', [40, 38, 36]),
};

// ---------------------------------------------------------------- the ways round them
export const RAMP_LEVEL = 55.55, RAMP = [A(7.9, -11.5), A(56, -11.5), A(56, -9), [253.2, -15.6], A(7.9, -6.4)];
const EDGE = [[202, -37], [226.85, -20.15], [231.5, -17.3], [234.3, -17.6], [238.6, -14.2], [245.6, -9.8], [247.9, -7.4]], ROAD = [[247.9, -7.4], [250.2, -8.5], [252.2, -9.4], [254.4, -10.9], [253.2, -15.6]];
const KERB = [[236.9, -11.4], [234.6, -8.7], [230.8, -6.1], [226.8, -3.3], [222.8, -0.3], [219.2, 2.8]], LOW = [[246.4, -7.4], [245.7, -6.2], [243.3, -4.5], [239, -2.5], [235, -0.5], [229, 2.4], [222.4, 5.6]], GARDEN = [...KERB, ...[...LOW].reverse(), [240.6, -10.4]];
const stairHead = A(7.9, -9.9), stairFoot = A(12.4, -9.9);
export const trinquetWalls = [[EDGE, 1], [ROAD, 1.6], [[[202, -37], [204.4, -40.6]], 3], [[A(7.9, -6.4), [253.2, -15.6]], 56.7], [[RAMP[4], stairHead, stairFoot], 58.4], [[A(7.9, -11.5), A(56.6, -11.5)], 58], [[A(0.2, -7), A(7.9, -6.4)], 1.2], [KERB, 0.6], [LOW, 0.8], [[KERB[0], [238.6, -14.2]], 0], [[KERB[0], [240.6, -10.4], [246.4, -7.4]], 0.6], [[LOW[6], KERB[5]], 0.6]];
const RED = [[101.4, -122.2], [69, -143.6]], TOP = [B(0, 0), B(29.8, 0)], FOOT = [[98.8, -110.4], [122.6, -93.8]];
export const sedassosWalls = [[RED, 3], [[RED[0], TOP[0]], 3], [TOP, 1.1], [FOOT, 1], [[FOOT[1], [125.6, -98.4], TOP[1], [130, -102.6]], 3], [[[94.4, -112.4], FOOT[0], [96, -110.4]], 3], [[RED[1], [66, -145.6]], 2]];
export const standsTrees = [[224.6, -0.6, 9.5, 0], [231.6, -2.6, 7, 0], [236.2, -5.4, 5.4, 0], [229.4, -2.2, 6, 0]];
/** Three great clipped cones by the road, junipers under them, the hedge behind the wooden rail. */
export const standsPlants = () => [   // worked out late: circus_head.js, which has the tools, loads this file first
  ...[[239.6, -6.6, 1.05, 1], [242.1, -7.3, 1, 0.98], [244.3, -7.4, 0.8, 0.75], [240.3, -9.4, 0.85, 0.8]].map(([x, z, w, h]) => ['cone', x, z, hash(x, z) * 6, w, h]),
  ...Array.from({ length: 34 }, (_, i) => [219.5 + 26 * hash(i, 1), -10 + 15 * hash(i, 2), i]).filter(([x, z]) => inside(GARDEN, x, z) && Math.min(along_(KERB, x, z), along_(LOW, x, z)) > 1.1).map(([x, z, i]) => [i % 3 ? 'green' : 'low', x, z, i, 1.25, i % 3 ? 0.75 : 1.4]),
  ...Array.from({ length: 21 }, (_, i) => { const l = new Line(KERB), [x, z] = l.at(0.8 + (l.len - 1.6) * i / 20), [nx, nz] = l.side(0.8 + (l.len - 1.6) * i / 20); return ['hedge', x - nx * 0.75, z - nz * 0.75, Math.atan2(nx, nz), 0.62, 0.78]; }),
];

/** The fence of flat bars, thick to half their height, on a rail; y0 and y1 are its foot at both ends. */
function fence(k, a, b, y0, y1, { high = 1.15, low = 0.62, gap = 0.145, rail = 0.62, s = W.bar } = {}) {
  const f = k.front(a, b), L = f.len, n = Math.max(1, Math.round(L / (k.fine ? gap : 0.6))), y = (x) => y0 + (y1 - y0) * x / L;
  for (let i = 0; i <= n; i++) { const x = L * i / n, h = y(x), w = k.fine ? 0.008 : 0.02; f.box(x - w, x + w, h, h + high, -0.02, 0.02, s, k.fine ? 'b' : 'btlr'); if (k.fine && low) f.box(x - 0.022, x + 0.022, h, h + low, -0.045, -0.02, s, 'btk'); }
  if (rail) for (const o of [-0.03, 0.03]) f.quad([0, y(0) + rail, o], [L, y(L) + rail, o], [L, y(L) + rail + 0.05, o], [0, y(0) + rail + 0.05, o], s, [0, 0, o]);
}
const fenceOver = (k, line, foot, opt) => { for (let i = 0; i + 1 < line.length; i++) fence(k, line[i], line[i + 1], foot(line[i]), foot(line[i + 1]), opt); };
/** A wall that holds the ground back, from `low` to a hand over the ground, seen from the hollow side. */
function hold(k, a, b, low, top, s, cap = W.plinth, way = 1) {
  const f = way > 0 ? k.front(a, b) : k.front(b, a), L = f.len, n = Math.max(1, Math.round(L / 2.5)), at = (x) => { const [u, , v] = f.world(x, 0, 0); return top([u, v]); };
  for (let i = 0; i < n; i++) { const [p, q] = [L * i / n, L * (i + 1) / n], [g, h] = [at(p), at(q)]; f.quad([p, low, 0], [q, low, 0], [q, h, 0], [p, g, 0], s, [0, 0, 1]); f.quad([p, g, 0.06], [q, h, 0.06], [q, h, -0.3], [p, g, -0.3], cap, [0, 1, 0]); f.quad([p, g - 0.1, 0.06], [q, h - 0.1, 0.06], [q, h, 0.06], [p, g, 0.06], cap, [0, 0, 1]); f.quad([p, g, -0.3], [q, h, -0.3], [q, h - 1, -0.3], [p, g - 1, -0.3], cap, [0, 0, -1]); }
}
/** An old wall with a ragged crown and holes, of rubble in thick mortar; `crown` [[x, height], ...]. */
function ragged(k, a, b, low, crown, thick, holes, s = S.concrete2) {
  const f = k.front(a, b), L = f.len, top = run(crown), n = k.fine ? Math.round(L / 0.3) : 8, H = (i) => { const x = L * i / n; return top(x) + (k.fine ? rough(x * 1.4, a[0], 0, 0.7) * 0.5 : 0); }, line = Array.from({ length: n + 1 }, (_, i) => [L - L * i / n, H(n - i)]);
  const cut = holes.map(({ x0, x1, h0, h1 }) => { const c = (x0 + x1) / 2, r = (x1 - x0) / 2, m = k.fine ? 12 : 5; return [[x1, h0], ...Array.from({ length: m + 1 }, (_, i) => [c + Math.cos(Math.PI * i / m) * r, h1 - r * 0.9 + Math.sin(Math.PI * i / m) * r * 0.9]), [x0, h0]]; });
  f.plate([[0, low], [L, low], ...line], 0, s, 0, cut); f.quad([0, low, 0], [0, low, -thick], [0, H(0), -thick], [0, H(0), 0], s, [-1, 0, 0]); f.quad([L, low, 0], [L, low, -thick], [L, H(n), -thick], [L, H(n), 0], s, [1, 0, 0]);
  f.plate([[0, low], [L, low], ...line], -thick, s, 0, cut.filter((_, i) => (holes[i].deep ?? 0.5) > thick)); for (let i = 0; i < n; i++) f.quad([...line[i], 0], [...line[i + 1], 0], [...line[i + 1], -thick], [...line[i], -thick], s, [0, 1, 0]);
  holes.forEach((q, i) => {
    const l = cut[i], deep = q.deep ?? 0.5, c = (q.x0 + q.x1) / 2; for (let j = 0; j + 1 < l.length; j++) f.quad([...l[j], 0], [...l[j + 1], 0], [...l[j + 1], -deep], [...l[j], -deep], q.jamb || shade(s, 0.8), [c - (l[j][0] + l[j + 1][0]) / 2, (q.h0 + q.h1) / 2 - (l[j][1] + l[j + 1][1]) / 2, 0]);
    f.plate(l, -deep, q.back || S.dark);
    if (q.ring && k.fine) { const r = (q.x1 - q.x0) / 2, m = Math.round(Math.PI * r / 0.09), h = q.h1 - r * 0.9; for (let j = 0; j < m; j++) { const t0 = Math.PI * j / m, t1 = Math.PI * (j + 0.82) / m, P = (e, t) => [c + Math.cos(t) * e, h + Math.sin(t) * e * 0.93, 0.03 + hash(j, 3) * 0.03]; f.quad(P(r, t0), P(r + q.ring, t0), P(r + q.ring, t1), P(r, t1), shade(q.skin || S.brick, 0.8 + hash(j, 5) * 0.35), [0, 0, 1]); } }
  });
  return f;
}

// ---------------------------------------------------------------- Carrer del Trinquet Vell
export function trinquet(k, ground) {
  const F = fields.trinquet, street = (p) => ground.at(...p) + 0.14, line = new Line(EDGE);
  // the seats and what lies before them, as the laser saw them; the wall of the terrace and the arches are built apart
  const ring = [A(0.3, -6.5), ...[8, 20, 34, 44].map((s) => A(s, -6.45)), [252.9, -15.7], [253.9, -11.2], [252, -9.7], [248, -7.8], ...[...EDGE.slice(3, 6)].reverse(), [231.4, -17.5], [226.9, -20.4], [202.3, -37.2]];
  const lie = (x, z) => { const s = (x - 204) * 0.8334 + (z + 40) * 0.5527, t = -(x - 204) * 0.5527 + (z + 40) * 0.8334; return [s, t]; };
  const Y = (x, z) => { const [s, t] = lie(x, z); let y = F.at(x, z); if (s > 4 && s < 35.6 && t > -5.6 && t < -2.7) y = Math.min(y, t > -3.3 ? 50 : 51.4); if (t > -2.7 && s < 43) y = Math.min(y, 50.1); if (t < -4.4) y = Math.min(y, s > 40 ? 51.95 : 53.4 + Math.max(0, -5.3 - t) * 0.5); if (s > 36 && along_(EDGE, x, z) < 0.6) y = Math.min(y, 50.2); if (s < 35.6 && along_(EDGE.slice(0, 2), x, z) < 1.5) y = Math.min(y, 47); y = Math.max(46.9, Math.min(y, 54)); return y < 47.25 ? 46.95 : layered(y, x, z, 0.3); };
  k.surf(ring, Y, (x, z, y, u) => (y < 47.1 && u > 0.7 ? S.sand : lie(x, z)[0] > 38 && u > 0.93 ? S.gravel : S.concrete2), { step: 0.42, foot: 0.4 });
  k.strew(ring, Y, 160, 0.16, 101);
  const ROWS = [[-5.5, 52.95], [-4.55, 52.62], [-4, 52.3], [-3.5, 52.02], [-3.02, 51.8]], n = k.fine ? 70 : 14, S0 = 4.2, S1 = 35.4, H = (s, r, e) => ROWS[r][1] + (s > 19 ? 0.03 : 0) + (k.fine ? rough(s * 1.6, r * 3, e, 0.8) * 0.17 - Math.max(0, rough(s * 0.45, r * 2, 5, 0.9)) * 0.45 : 0), T = (s, r, e) => ROWS[r][0] + (k.fine ? rough(s * 1.3, r * 4, e + 7, 0.8) * 0.2 : 0);
  for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((j) => S0 + (S1 - S0) * j / n), P = (s, t, h) => { const [x, z] = A(s, t); return [x, h, z]; };
    for (let r = 1; r < 5; r++) { k.f.quad(P(a, T(a, r - 1, 1), H(a, r, 0)), P(b, T(b, r - 1, 1), H(b, r, 0)), P(b, T(b, r, 1), H(b, r, 1)), P(a, T(a, r, 1), H(a, r, 1)), S.concrete2, [0, 1, 0]); if (r < 4) k.f.quad(P(a, T(a, r, 1), H(a, r, 1)), P(b, T(b, r, 1), H(b, r, 1)), P(b, T(b, r, 1), H(b, r + 1, 0)), P(a, T(a, r, 1), H(a, r + 1, 0)), shade(S.concrete2, 0.72), [-0.55, 0, 0.83]); }
    k.f.quad(P(a, T(a, 4, 1), H(a, 4, 1)), P(b, T(b, 4, 1), H(b, 4, 1)), P(b, -3, 49.2), P(a, -3, 49.2), shade(S.concrete2, 0.8), [-0.55, 0, 0.83]); }
  const under = [A(S1, -2.92), A(S0, -2.92)].reverse(); k.courses(under.reverse(), 51.65, 49.3, 0.42, 103, 0.95);
  // the paving of Carrer del Trinquet Vell, long grey slabs
  over(k, ground, [[202.2, -36.6], [226.9, -19.8], [231.5, -16.9], [234.2, -17.2], [238.3, -14], [236.7, -11.5], [234.4, -8.9], [230.6, -6.3], [226.6, -3.5], [222.4, -0.4], [218, 2], [222, -5.4], [230.4, -13.8], [221.5, -20.4], [212.6, -26.4], [203.4, -32.6]], 0.08, W.slab);
  // squared blocks of the podium that are left along the sand
  if (k.fine) for (let i = 0; i < 26; i++) { const s = 7.4 + i * 1.02 + hash(i, 2) * 0.3, t = 0.55 + (s > 15 ? 0.7 : 0) + hash(i, 3) * 0.3; if (hash(i, 4) < 0.28) continue; const f = k.front(A(s + 0.92, t), A(s, t)), h = 48.7 + hash(i, 5) * 0.7; f.box(0, f.len, 46.8, h, -0.7, 0, shade(S.quoin, 0.9 + hash(i, 6) * 0.2)); }
  // poured wall and fence of the street
  for (let i = 0; i + 1 < EDGE.length; i++) hold(k, EDGE[i], EDGE[i + 1], 46.4, street, W.poured, W.plinth, -1);
  fenceOver(k, EDGE.slice(0, 5), street, { high: 1.02, rail: 0.97 });
  // steps up to the road, each length of fence on its own level plinth
  const up = [EDGE[4], EDGE[5], EDGE[6]], l = new Line(up), parts = 3; for (let i = 0; i < parts; i++) { const p = l.at(l.len * i / parts), q = l.at(l.len * (i + 1) / parts), y = Math.max(ground.at(...p), ground.at(...q)) + 0.12; const f = k.front(p, q); f.box(0, f.len, y - 1.7, y, -0.25, 0, W.plinth); f.quad([0, y - 1.7, -0.25], [f.len, y - 1.7, -0.25], [f.len, y, -0.25], [0, y, -0.25], W.plinth, [0, 0, -1]); fence(k, p, q, y, y, { high: 1.95, low: 0.95, rail: 0.95 }); }
  for (let i = 0; i + 1 < ROAD.length; i++) { const [p, q] = [ROAD[i], ROAD[i + 1]], y = Math.max(ground.at(...p), ground.at(...q)) + 0.28, f = k.front(p, q); f.box(0, f.len, 49.4, y, -0.3, 0, W.plinth); f.quad([0, 49.4, -0.3], [f.len, 49.4, -0.3], [f.len, y, -0.3], [0, y, -0.3], W.plinth, [0, 0, -1]); fence(k, p, q, y, y, { high: i === 3 ? 1.4 : 1.95, low: i === 3 ? 1.3 : 0.95, rail: 0.95 }); }
  // two pieces of the vaults still upright: an arch of brick over a dressed doorway, then the great one with its grille
  const C = (x) => A(11.6 + x, -5.6);
  const f = ragged(k, C(8.6), C(21), 52.2, [[0, 54], [1.4, 55], [2.9, 55.8], [5.9, 56.4], [7.4, 56.6], [9.4, 56.3], [10.9, 55.7], [12.4, 55.3]], 0.85, [{ x0: 6.5, x1: 8.2, h0: 53, h1: 55.9, deep: 0.7, back: shade(S.concrete2, 0.4), ring: 0.42 }, { x0: 3.4, x1: 4.2, h0: 54, h1: 55.2, deep: 0.45, back: S.brick, ring: 0.16 }]);
  f.box(3.3, 4.35, 53.75, 53.98, 0, 0.05, S.quoin); f.box(3.5, 4.1, 52.6, 53.7, 0, 0.03, S.brick); f.plate([[10.4, 53], [11.5, 53], [11.5, 54.8], [11.2, 55.15], [10.7, 55.15], [10.4, 54.8]], 0.05, S.pale);
  if (k.fine) for (const x of [6.12, 8.2]) for (let h = 53, i = 0; h < 54.9; i++) { const t = 0.34 + hash(i, x) * 0.2; f.box(x - hash(i, x, 1) * 0.12, x + 0.4, h + 0.01, h + t - 0.01, 0, 0.06, shade(S.quoin, 0.9 + hash(i, x, 2) * 0.25)); h += t; }
  const g = ragged(k, C(30.2), C(44), 50.8, [[0, 54.2], [0.8, 55.8], [3.1, 56.55], [4.8, 56], [5.8, 55.3], [7.8, 55.45], [9.3, 55.3], [9.8, 56.2], [12.3, 56.3], [13.8, 55.8]], 0.85, [{ x0: 1.9, x1: 4.8, h0: 51.7, h1: 55.8, deep: 0.55, back: S.dark, ring: 0.3, skin: S.quoin }, { x0: 10.6, x1: 12.5, h0: 51.5, h1: 55.9, deep: 0.25, back: S.brick, ring: 0.2 }]);
  // the grille: lattice with an open leaf, a dark way in
  g.box(1.9, 4.8, 54.35, 54.45, -0.4, -0.3, W.bar); for (const x of [1.92, 2.72, 4.18, 4.7]) g.box(x, x + 0.07, 51.7, 54.4, -0.4, -0.3, W.bar); g.box(1.8, 4.95, 51.6, 51.72, -0.5, 0.5, W.bar);
  if (k.fine) { for (let i = 0; i < 25; i++) { const x = 1.95 + i * 0.118, r = 1.45, top = 54.49 + Math.sqrt(Math.max(0, r * r - (x - 3.35) ** 2)) * 0.9; if (x < 2.75 || x > 4.2) g.box(x - 0.012, x + 0.012, 51.72, top, -0.36, -0.33, W.bar, 'bk'); else g.box(x - 0.012, x + 0.012, 54.4, top, -0.36, -0.33, W.bar, 'bk'); } for (let h = 51.9; h < 55.6; h += 0.2) for (const [a, b] of h > 54.4 ? [[2.2, 4.5]] : [[1.95, 2.75], [4.2, 4.75]]) g.box(a, b, h, h + 0.015, -0.35, -0.32, W.bar); }
}

// The east exit meets the crossfall of the street (panoramas 7355719 and 7355733).
// Estimate the start of the rise six metres back. The two outer edges follow the
// centimetre-rounded cut in nau.json. Sample the street before the flat deck override.
function landing(k, ground) {
  const start = A(50, -11.5), lip = [[257.03, -18.63], [255.64, -16.55], RAMP[3]];
  const edge = new Line([RAMP[4], RAMP[3]]), end = edge.at(edge.len * (50 - 7.9) / (54.4884 - 7.9));
  const base = [start, A(50, -9), end], rows = [];
  for (let i = 0; i < 2; i++) {
    const outer = new Line(lip.slice(i, i + 2)), inner = new Line(base.slice(i, i + 2));
    for (let j = i; j <= 8; j++) {
      const [x, z] = outer.at(outer.len * j / 8), [u, v] = inner.at(inner.len * j / 8);
      rows.push([[u, RAMP_LEVEL, v], [x, ground.now(x, z), z]]);
    }
  }
  k.flat([RAMP[0], start, end, RAMP[4]], RAMP_LEVEL, W.deck);
  k.sheet(rows, W.deck, [0, 1, 0]);
  // Close small differences between the street's triangulation and the lip.
  k.sheet(rows.map(([, p]) => [p, [p[0], p[1] - 0.15, p[2]]]), W.deck, [-0.83, 0, -0.55]);
  if (k.fine) {
    // Use the same diagonal as Front.quad for the wheels and feet.
    const at = ground.at.bind(ground), triangles = [];
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = rows[i - 1], [d, c] = rows[i];
      triangles.push([a, b, c], [a, c, d]);
    }
    ground.at = (x, z) => {
      if (!ground.plain && x > 249 && x < 258 && z > -23 && z < -15) for (const [a, b, c] of triangles) {
        const dx = x - a[0], dz = z - a[2], bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2];
        const det = bx * cz - bz * cx, u = (dx * cz - dz * cx) / det, v = (bx * dz - bz * dx) / det;
        if (u >= 0 && v >= 0 && u + v <= 1) return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
      }
      return at(x, z);
    };
  }
}

/** The paved terrace under Carrer de l'Enrajolat, its walls and three fences. */
export function terrace(k, ground) {
  const Y = RAMP_LEVEL, street = (p) => ground.now(...p) + 0.1;
  landing(k, ground);
  const build = k.build.bind(k);
  k.build = (materials, letters) => {
    const group = build(materials, letters);
    tightReady.then(() => { for (const m of group.children) if (m.material === materials.solid) tighten(m.geometry); });
    return group;
  };
  const line = [A(7.9, -6.4), A(18, -6.4), A(32.6, -6.4), A(43, -6.4), [253.2, -15.6]];
  for (let i = 0; i + 1 < line.length; i++) { const f = k.front(line[i], line[i + 1]); f.quad([0, 51.4, 0], [f.len, 51.4, 0], [f.len, Y - 0.05, 0], [0, Y - 0.05, 0], W.pale, [0, 0, 1]); f.box(-0.02, f.len + 0.02, Y - 0.1, Y + 0.06, -0.35, 0.1, W.cap); fence(k, line[i], line[i + 1], Y + 0.06, Y + 0.06, { high: 1.1, low: 0.6, rail: 0 }); }
  // the wall to the street above, that runs out where the two meet
  const s0 = [A(56.4, -11.5), A(44, -11.5), A(26, -11.5), A(7.9, -11.5)].reverse(); for (let i = 0; i + 1 < s0.length; i++) { const f = k.front(s0[i], s0[i + 1]), [a, b] = [street(s0[i]), street(s0[i + 1])]; f.quad([0, Y - 0.3, 0], [f.len, Y - 0.3, 0], [f.len, b, 0], [0, a, 0], S.travertine, [0, 0, 1]); f.quad([0, a, 0], [f.len, b, 0], [f.len, b, -0.3], [0, a, -0.3], W.cap, [0, 1, 0]); fence(k, s0[i], s0[i + 1], a, b, { high: 1.12, low: 0.55, rail: 1.06 }); }
  // the square to the west ends in a wall over the stands; narrow steps come down from it
  // Sample inside the corrected square: the rim itself can fall on the pit triangle.
  const square = ground.at(...A(6, -7.5)), coping = square + 0.06;
  for (const [a, b, material] of [[A(0.3, -6.6), RAMP[4], S.brick], [RAMP[4], stairHead, W.pale]]) {
    const f = k.front(a, b);
    f.quad([0, 51.8, 0], [f.len, 51.8, 0], [f.len, coping - 0.1, 0], [0, coping - 0.1, 0], material, [0, 0, 1]);
    f.box(0, f.len, coping - 0.2, coping, -0.5, 0.04, W.cap);
    fence(k, a, b, coping, coping, { high: 1.12, low: 1.02, rail: 1.06 });
  }
  // Keep the estimated ten treads. The first bridges the rounded cut in the paving.
  const st = k.front(stairHead, stairFoot), top = ground.now(...A(7.9, -10.7)), m = 10;
  for (let i = 0; i < m; i++) {
    const h = top + (Y - top) * (i + 0.5) / m;
    st.box(i ? st.len * i / m : -0.04, st.len * (i + 1) / m, Y - 0.05, h, -1.6, 0, S.travertine);
  }
  k.rail([st.world(0, top, 0), st.world(st.len, Y, 0)], { wires: 1, s: S.steel, gap: 1.5 });
  // Wheels follow the line through the tread centres, meeting the square at its crossfall.
  if (k.fine) {
    const at = ground.at.bind(ground);
    ground.at = (x, z) => {
      if (!ground.plain && x > 215 && x < 221 && z > -46 && z < -41) {
        const dx = x - stairHead[0], dz = z - stairHead[1];
        const u = dx * st.X[0] + dz * st.X[1], v = dx * st.O[0] + dz * st.O[1];
        if (u >= -1e-6 && u <= st.len && v >= -1.6 && v <= 0) {
          const lip = ground.now(stairHead[0] + v * st.O[0], stairHead[1] + v * st.O[1]);
          return Y + (lip - Y) * (1 - u / st.len);
        }
      }
      return at(x, z);
    };
  }
  // a sloping board that tells about the circus, and a bench
  const b = k.front(A(5.4, -6.95), A(7, -6.95)), y = square + 0.1;
  for (const x of [0.1, 1.4]) b.box(x, x + 0.1, square - 0.1, y + 1.2, -0.1, 0, W.bar);
  const panel = [[0, y + 1.05, -0.45], [1.6, y + 1.05, -0.45], [1.6, y + 1.35, 0.25], [0, y + 1.35, 0.25]];
  b.quad(...panel, S.pale, [0, 1, -0.4]);
  b.quad(...panel.map(([x, h, o]) => [x, h - 0.025, o]), W.bar, [0, -1, 0.4]);
  b.quad([0.08, y + 1.33, 0.19], [1.52, y + 1.33, 0.19], [1.52, y + 1.352, 0.24], [0.08, y + 1.352, 0.24], S.brick, [0, 1, -0.4]);
}

/** The bed between the two streets: a kerb with a wooden rail below, a low wall of rough blocks above, steps between them and the fence. */
export function trinquetGarden(k, ground) {
  over(k, ground, GARDEN, 0.1, S.earth);
  const at = (p) => ground.at(...p), kerb = new Line(KERB), n = Math.round(kerb.len / 2.2);
  for (let i = 0; i < n; i++) { const p = kerb.at(kerb.len * i / n), q = kerb.at(kerb.len * (i + 1) / n), f = k.front(q, p), [a, b] = [at(q) + 0.42, at(p) + 0.42]; f.quad([0, a - 0.9, 0], [f.len, b - 0.9, 0], [f.len, b, 0], [0, a, 0], W.plinth, [0, 0, 1]); f.quad([0, a, 0], [f.len, b, 0], [f.len, b, -0.2], [0, a, -0.2], W.plinth, [0, 1, 0]); f.quad([0, a, -0.2], [f.len, b, -0.2], [f.len, b - 0.5, -0.2], [0, a - 0.5, -0.2], W.plinth, [0, 0, -1]); k.bar(f.world(0, a, -0.12), f.world(0, a + 0.52, -0.12), 0.055, W.rail, 7); k.bar(f.world(0, a + 0.48, -0.12), f.world(f.len, b + 0.48, -0.12), 0.05, W.rail, 7); }
  const low = new Line(LOW), m = Math.round(low.len / 1.6), top = (s) => { const p = low.at(s); return at(p) + 0.72; };
  k.ruin(LOW, -0.42, top, (s) => top(s) - 1.3, S.mortar, { worn: 0, bumpy: 0.01, back: S.mortar, crown: W.cap }); k.courses(LOW, (s) => top(s) - 0.16, (s) => top(s) - 1.1, 0.34, 121, 0.12); k.courses([...LOW].reverse().map(([x, z], i, a) => { const l = new Line(a), [nx, nz] = l.side(l.s[i]); return [x + nx * 0, z + nz * 0].map((v, j) => v + [nx, nz][j] * 0.42); }), (s) => top(low.len - s) - 0.22, (s) => top(low.len - s) - 1.1, 0.45, 122, 0.12);
  for (let i = 0; i < m; i++) { const p = low.at(low.len * i / m + 0.01), q = low.at(low.len * (i + 1) / m - 0.01), f = k.front(p, q), [a, b] = [top(low.len * i / m), top(low.len * (i + 1) / m)]; for (const [h0, h1, hint] of [[0.12, 0.12, [0, 1, 0]]]) f.quad([0, a + h0, -0.08], [f.len, b + h1, -0.08], [f.len, b + h1, 0.5], [0, a + h0, 0.5], shade(W.cap, 0.95 + hash(i, 7) * 0.12), hint); for (const o of [-0.08, 0.5]) f.quad([0, a, o], [f.len, b, o], [f.len, b + 0.12, o], [0, a + 0.12, o], W.cap, [0, 0, o]); }
  // steps from the lower street to the road
  const walk = [[237.6, -12.6], [246.8, -7.2]], s = k.front(...walk), a = at(walk[0]), b = at(walk[1]), N = 11; for (let i = 0; i < N; i++) { const h = a + (b - a) * (i + 1) / N; s.box(s.len * i / N, s.len, h - (b - a) / N - 0.05, h + 0.04, -0.95, 0.95, W.plinth, 'k'); }
  // the mast with its lamps, and the painted box of the electricity
  const p = [237.5, -11.9], y = at(p); k.bar([p[0], y, p[1]], [p[0], y + 7, p[1]], 0.07, S.steel, 8); for (const [dx, dz, h] of [[0.55, 0.2, 6.6], [-0.5, 0.3, 6.6], [0.1, -0.6, 6.1]]) { k.bar([p[0], y + h, p[1]], [p[0] + dx, y + h + 0.05, p[1] + dz], 0.02, S.steel, 4); k.bar([p[0] + dx, y + h - 0.28, p[1] + dz], [p[0] + dx, y + h + 0.05, p[1] + dz], 0.12, S.pale, 8); }
  const c = k.front([229.9, -4.6], [228.7, -3.8]), e = at([229.3, -4.2]) + 0.35; c.box(0, c.len, e - 0.5, e + 1.35, -0.45, 0, W.box); c.box(-0.05, c.len + 0.05, e + 1.35, e + 1.42, -0.5, 0.05, S.brick); if (k.fine) for (const x of [0.36, 1.06]) { c.plate(Array.from({ length: 16 }, (_, i) => [x + Math.cos(i / 16 * 6.2832) * 0.27, e + 0.78 + Math.sin(i / 16 * 6.2832) * 0.4]), 0.006, S.iron); c.plate([[x - 0.13, e + 0.42], [x + 0.1, e + 0.42], [x + 0.16, e + 0.8], [x + 0.06, e + 1.1], [x - 0.1, e + 1.02], [x - 0.17, e + 0.72]], 0.01, S.brick); }
}

// ---------------------------------------------------------------- Plaça dels Sedassos
export function sedassos(k, ground) {
  const F = fields.sedassos, street = (p) => ground.at(...p) + 0.12, uv = (x, z) => [(x - 104) * 0.8216 + (z + 120.8) * 0.5701, -(x - 104) * 0.5701 + (z + 120.8) * 0.8216];
  // the wall under Carrer dels Ferrers with the mouths of two vaults
  const f = ragged(k, B(-0.4, 0.35), B(30, 0.35), 46.4, [[0, street(B(0, 0)) - 0.1], [30.4, street(B(30, 0)) - 0.1]], 0.5, [{ x0: 6.3, x1: 9.7, h0: 47.2, h1: 53.8, deep: 6, back: S.dark, ring: 0.42, skin: S.quoin, jamb: shade(W.small, 0.45) }, { x0: 27.6, x1: 30.3, h0: 46.9, h1: 51.5, deep: 5, back: S.dark, jamb: shade(W.small, 0.35) }], S.south);
  f.box(0, f.len, street(B(15, 0)) - 0.3, street(B(15, 0)) - 0.29, 0, 0.01, W.cap);
  hold(k, B(0, 0), B(29.8, 0), 54.8, street, S.south); fence(k, B(0, 0), B(29.8, 0), street(B(0, 0)), street(B(29.8, 0)), { high: 1.05, low: 0, gap: 0.125, rail: 1 });
  // what is left of the stands to the west, and the sand before them
  const ring = [B(-1.5, 0.45), B(15.9, 0.45), B(15.9, 9.4), B(28, 9.4), B(28, 11.4), [122.6, -93.8], [98.8, -110.4], [97, -112]], Y = (x, z) => { const [u, v] = uv(x, z); let y = Math.min(F.at(x, z), 53.4); if (u > 6.4 && u < 9.6) y = Math.min(y, 47.5); if (along_(FOOT, x, z) < 1 && u > 3) y = 47; if (u > 14.6) y = 46.95; return y < 47.7 && u > 3 ? 46.98 : layered(Math.max(46.95, y), x, z, 0.35); };
  k.surf(ring, Y, (x, z, y, u) => (y < 47.2 && u > 0.7 ? S.sand : S.concrete2), { step: 0.3, foot: 0.3 }); k.strew(ring, Y, 260, 0.13, 131);
  k.flat([B(26, 0.3), B(31.5, 0.3), [125.9, -98.2], [122.6, -93.7], [119, -96.4]], 46.93, S.sand); k.ruin([[125.8, -98.6], [122.8, -93.9]], 0.3, 49.4, 46.6, S.south, { worn: 0.05, bumpy: 0.02 });
  { const h = k.front([124.2, -94.5], [129.7, -101.9]), q = k.front(B(29.6, 0.2), [129.8, -101.7]); h.box(0, h.len, 46.5, 57.6, 0, 0.1, W.white); q.quad([0, 46.5, 0], [q.len, 46.5, 0], [q.len, 57.2, 0], [0, 57.2, 0], S.south, [0, 0, 1]); }
  // the way into the great vault has small squared stones on both sides
  for (const [u, way] of [[6.35, 1], [9.65, -1]]) { const [a, b] = [B(u, 0.4), B(u, 6.4)], g = way > 0 ? k.front(a, b) : k.front(b, a); k.sized(0.75, () => g.quad([0, 46.9, 0], [g.len, 46.9, 0], [g.len, way > 0 ? 50 : 52.4, 0], [0, way > 0 ? 52.4 : 50, 0], W.small, [0, 0, 1])); }
  // the wooden steps: rows of planks, a high face in the middle and a rail on both landings
  const D = (u0, u1, v0, v1, h0, h1) => { const g = k.front(B(u0, v1), B(u1, v1)); g.quad([0, h0, 0], [g.len, h0, 0], [g.len, h1, 0], [0, h1, 0], W.wood, [0, 0, 1]); g.quad([0, h1, 0], [g.len, h1, 0], [g.len, h1, v0 - v1], [0, h1, v0 - v1], W.wood, [0, 1, 0]); for (const [x, w] of [[0, -1], [g.len, 1]]) g.quad([x, h0 - 1.4, 0], [x, h0 - 1.4, v0 - v1], [x, h1, v0 - v1], [x, h1, 0], W.wood, [w, 0, 0]); if (k.fine) for (let h = h0 + 0.1; h < h1 - 0.02; h += 0.1) g.box(0, g.len, h, h + 0.008, 0, 0.002, shade(W.wood, 0.4), 'lrtbk'); return g; };
  const rows = []; for (let i = 0; i < 8; i++) rows.push([0.45 + (i ? 0.8 + (i - 1) * 0.5 : 0), 1.25 + i * 0.5, 54.35 - i * 0.29]); rows.push([4.75, 5.3, 52.2]); rows.push([5.3, 6.5, 50.72]); for (let i = 0; i < 4; i++) rows.push([6.5 + i * 0.5, 7 + i * 0.5, 50.4 - i * 0.29]); rows.push([8.5, 9.6, 49.3]);
  rows.forEach(([v0, v1, h], i) => D(15.8, 27.1, v0, v1, rows[i + 1] ? rows[i + 1][2] : 48.35, h));
  const rail = (u0, u1, v, h) => { const a = B(u0, v), b = B(u1, v); k.rail([[a[0], h, a[1]], [b[0], h, b[1]]], { wires: 5, s: W.bar, gap: 1.6, post: 0.022, top: 0.022 }); }; rail(15.8, 27.1, 5.25, 52.2); rail(15.8, 27.1, 9.5, 49.3);
  for (const u of [15.85, 27.05]) k.rail([[0.6, 54.4], [5.2, 52.2], [5.3, 50.8], [9.5, 49.3]].map(([v, h]) => { const p = B(u, v); return [p[0], h, p[1]]; }), { wires: 4, s: W.bar, gap: 1.5, post: 0.022, top: 0.022 });
  k.f && (() => { const a = k.front(B(16.2, 9.1), B(26.8, 9.1)); a.quad([0, 46.9, 0], [a.len, 46.9, 0], [a.len, 48.35, 0], [0, 48.35, 0], S.dark, [0, 0, 1]); if (k.fine) for (let x = 0; x < a.len - 0.9; x += 1.05) a.box(x, x + 1, 46.9, 47.6 + hash(x, 3) * 0.2, 0, 0.35, shade(S.quoin, 0.9 + hash(x, 4) * 0.2)); })();
  // the iron platform before the right vault and its steps down to the square
  const y = ground.at(...B(29, 12.6)), p = k.front(B(27.1, 9.6), B(30.2, 9.6)); p.box(0, p.len, 49.1, 49.25, -7.6, 0, W.bar); k.rail([p.world(0, 49.25, 0), p.world(1.6, 49.25, 0)], { wires: 5, s: W.bar, gap: 1.2, post: 0.022 }); const s = k.front(B(28.8, 9.6), B(28.8, 12.4)); for (let i = 0; i < 7; i++) s.box(s.len * i / 7, s.len * i / 7 + 0.4, 49.25 - (49.25 - y) * (i + 1) / 7 - 0.05, 49.25 - (49.25 - y) * (i + 1) / 7, -0.6, 0.6, W.bar); for (const o of [-0.62, 0.62]) k.rail([s.world(0, 49.25, o), s.world(s.len, y, o)], { wires: 4, s: W.bar, gap: 1.2, post: 0.022 });
  // the edge of the square
  hold(k, FOOT[0], FOOT[1], 46.5, (q) => ground.at(...q) + 0.08, W.poured, W.plinth, -1); const G = new Line(FOOT), pts = Array.from({ length: 7 }, (_, i) => { const q = G.at(9.5 + (G.len - 9.5) * i / 6); return [q[0], ground.at(...q) + 0.08, q[1]]; }); k.rail(pts, { wires: 3, s: W.bar, gap: 2 }); const door = G.at(9.5); fence(k, FOOT[0], door, ground.at(...door), ground.at(...door), { high: 2.6, low: 0, rail: 1.3, gap: 0.1 });
}

/** Behind the red wall of Carrer dels Ferrers: yards of houses that are gone, with the stands under them. Only the doors let one look in. */
export function yards(k, ground) {
  const F = fields.sedassos, at = (p) => ground.at(...p), ring = [[69.4, -142.9], [101, -122], [96.4, -113.4], [95, -112.8], [86, -119.2], [77.8, -124.6], [62.4, -132.6]];
  k.surf(ring, (x, z) => { const y = Math.min(F.at(x, z), along_(RED, x, z) < 1.4 ? 54 : 55.3); return y + rough(x, 0, z, 0.9) * 0.15; }, (x, z, y, u) => (u < 0.7 ? S.south : y > 52 ? S.earth : S.concrete2), { step: 0.6, foot: 0.4 });
  // the wall: red paint, bare at the foot, a doorway of stone, one with a grille, and the great gate of wire
  const f = k.front(RED[0], RED[1]), L = f.len, y = (x) => { const [a, , b] = f.world(x, 0, 0.3); return ground.at(a, b); }, holes = [[0.7, 2, 55.9, 57.5], [12.1, 13, 55.9, 57.65], [34.6, Math.min(L - 0.3, 38.6), 55.3, 58.6]], low = Math.min(y(0), y(L)) - 1;
  const cut = holes.map(([x0, x1, h0, h1]) => ({ x0, x1, h0, h1, deep: 0.35, back: S.dark })), top = 58.9;
  f.plate([[0, low], [L, low], [L, 58.75], [34.4, 58.75], [34.4, top], [30, top + 0.1], [0, top - 0.05]], 0, W.red, 0, cut.map((q) => [[q.x0, q.h0], [q.x1, q.h0], [q.x1, q.h1], [q.x0, q.h1]])); f.quad([0, low, -0.4], [L, low, -0.4], [L, top, -0.4], [0, top, -0.4], S.south, [0, 0, -1]); f.box(0, L, top - 0.02, top + 0.14, -0.45, 0.06, W.cap); f.quad([0, low, 0], [0, low, -0.4], [0, top, -0.4], [0, top, 0], S.south, [-1, 0, 0]);
  for (const q of cut) { for (const [x, w] of [[q.x0, 1], [q.x1, -1]]) f.quad([x, q.h0, 0], [x, q.h0, -0.4], [x, q.h1, -0.4], [x, q.h1, 0], W.red, [w, 0, 0]); f.quad([q.x0, q.h1, 0], [q.x1, q.h1, 0], [q.x1, q.h1, -0.4], [q.x0, q.h1, -0.4], W.red, [0, -1, 0]); const n = Math.round((q.x1 - q.x0) / (k.fine ? 0.09 : 0.5)); for (let i = 0; i <= n; i++) { const x = q.x0 + (q.x1 - q.x0) * i / n; f.box(x - 0.006, x + 0.006, q.h0, q.h1, -0.2, -0.19, S.steel, 'tbk'); } if (k.fine) for (let h = q.h0; h < q.h1; h += 0.1) f.box(q.x0, q.x1, h, h + 0.01, -0.2, -0.19, S.steel, 'lrk'); for (const h of [q.h0, (q.h0 + q.h1) / 2, q.h1 - 0.06]) f.box(q.x0, q.x1, h, h + 0.06, -0.23, -0.17, S.iron); }
  if (k.fine) for (let h = 55.6, i = 0; h < 58.7; i++) { const t = 0.25 + hash(i, 3) * 0.3; f.box(0, 0.55 + hash(i, 4) * 0.12, h, h + t - 0.02, 0, 0.03, shade(S.quoin, 0.85 + hash(i, 5) * 0.25)); h += t; }
  // paint fallen off along the foot
  const m = k.fine ? 90 : 12; for (const [a, b, up] of [[29.5, 34.3, 1.35], [2.4, 11.8, 0.75], [13.4, 29, 0.5]]) { const n = Math.max(3, Math.round(m * (b - a) / 40)), P = (i) => { const x = a + (b - a) * i / n; return [x, y(x) + up * Math.max(0, Math.sin(Math.PI * i / n)) ** 0.4 + rough(x * 1.6, 2, 0, 0.8) * 0.5, 0.006]; }; for (let i = 0; i < n; i++) f.quad([P(i)[0], y(P(i)[0]) - 0.2, 0.006], [P(i + 1)[0], y(P(i + 1)[0]) - 0.2, 0.006], P(i + 1), P(i), W.bare, [0, 0, 1]); }
  for (const [w, a, b, h, t, ink, font] of [['Babel', 6.6, 8.4, 56.8, 0.7, [30, 26, 26], 'serif'], ['MINEHO', 10.2, 11.7, 57, 0.4, [34, 28, 28], 'script'], ['TOT PUJA, EXCEPTE EL TEU SOU', 2.2, 6.8, 57.85, 0.3, [40, 30, 28], 'sans'], ['OMG', 32.4, 34, 57.9, 0.45, [38, 48, 74], 'script'], ['LUGUBRE', 14, 15.4, 57.6, 0.36, [196, 186, 180], 'script']]) f.text(w, a, b, h, h + t, 0.012, ink, font);
}
