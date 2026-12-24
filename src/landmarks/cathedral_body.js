import { SKIN, arc, circle, hash, place, polygon, rect } from './cathedral_kit.js';

/**
 * All behind the front. The plan is read off the orthophoto and the city plan (0.3 m); heights of nave, transept, lantern, towers and the southern dome come
 * from a photograph whose camera was worked out from points of the front (about 0.4 m), the others from the aerial survey (about 1 m).
 * Guessed: the walls of the courts nobody sees from a street, what stands in the galleries of the cloister.
 */
const { warm, wall, pale, paleSmooth, jamb, carved, lead, dark, cream, glass, glassDark, tile, roof, yellow, green, terrace, flat, grey, baroque, pink, iron } = SKIN;
const LOW = -1.5, EAVE = 27.6, BAYS = [-3, 9, 19.1, 29.6, 39.4, 48.5];
const flush = (l) => l.map((p) => [p[0], p[1]]);

/** Nave and aisles. */
export function nave(k) {
  for (const s of [1, -1]) {
    const v = s > 0 ? 5.3 : -12.3, f = s > 0 ? k.wall([-3, v], [48.5, v]) : k.wall([48.5, v], [-3, v]), at = (u) => (s > 0 ? u + 3 : 48.5 - u), holes = [];
    for (let i = 0; i < 5; i++) {
      const m = at((BAYS[i] + BAYS[i + 1]) / 2 + (i ? 0 : 1.2)), far = i === 3 && s > 0;
      if (i === 4) { holes.push(k.hole(m, 1, 17.4, 24.2)); k.window(f, m, 1, 17.4, 24.2, wall); continue; }
      holes.push(k.hole(m, 1.75, 16.9, 25.2, { rim: 0.8 })); k.window(f, m, 1.75, 16.9, 25.2, wall, { lights: 3, deep: 0.8, rim: 0.8, blind: far });
      if (i) { const u = at(BAYS[i]); f.box(u - 0.85, u + 0.85, 14, EAVE - 0.4, 0, 1.1, wall); k.corbels(k.on(f, [u - 0.85, 1.1], [u + 0.85, 1.1]), 0, 1.7, EAVE - 0.35, wall); }
    }
    k.face(f, 0, f.len, 14, EAVE, wall, holes); k.corbels(f, 7.2 * (s > 0), f.len - 7.2 * (s < 0), EAVE - 0.35, wall);
  }
  k.pitch([-3, 5.6, EAVE], [49.5, 5.6, EAVE], [49.5, -3.5, 29.4], [-3, -3.5, 29.4], roof); k.pitch([-3, -12.6, EAVE], [49.5, -12.6, EAVE], [49.5, -3.5, 29.4], [-3, -3.5, 29.4], roof);
  // the back of the front, and the aisles with their stepped roofs of tiles laid flat
  const back = k.wall([-2.2, 7], [-2.2, -14]); k.face(back, 1, 20, 14, 28.4, pale, [], 0.02);
  for (let i = 0; i < 5; i++) {
    const [a, b] = [Math.max(-2.6, BAYS[i]), BAYS[i + 1]], y = 16.6 + (i % 2) * 0.12;
    k.pitch([a, 12.3, 15.3 + (i % 2) * 0.12], [b, 12.3, 15.3 + (i % 2) * 0.12], [b, 5.3, y], [a, 5.3, y], flat); k.pitch([a, -20.9, 14.6], [b, -20.9, 14.6], [b, -12.3, 16], [a, -12.3, 16], roof);
  }
  const south = k.wall([-3, 12.35], [49, 12.35]); k.face(south, 0, 52, 8, 15.5, wall); const north = k.wall([49, -20.95], [-3, -20.95]); k.face(north, 0, 52, 5, 14.7, grey);
}

/** Transept, lantern over the crossing, choir, great apse and bell tower. */
export function east(k) {
  // ---- south arm, with its rose
  const S0 = [47.1, 67], end = 26.9, gable = (u) => 27.55 + (1 - Math.abs(u - 57.1) / 10) * 1.55;
  const f = k.wall([47.1, end], [67, end]), L = f.len, cx = 9.9, ch = 19, r = 3.2, top = (x) => gable(47.1 + x), slits = [8, 13].map((x) => flush(arc(x, 8.75, 0.55, 0, k.fine ? 6 : 3, 5.1)));
  f.plate([[0, LOW], [L, LOW], [L, top(L)], [L / 2, top(L / 2)], [0, top(0)]], 0, wall, 0, [circle(cx, ch, r + 1.1, k.fine ? 36 : 14), ...slits]);
  for (const [i, x] of [8, 13].entries()) { k.sweep(f, [slits[i].map((p) => [x + (p[0] - x) * 0.45, p[1] - (p[1] - 7) * 0.08, 0, 0]), slits[i].map((p) => [...p, 0, 0])], [[0, -0.6], [0.3, 0]], jamb); f.plate(slits[i].map((p) => [x + (p[0] - x) * 0.45, p[1] - (p[1] - 7) * 0.08]), -0.6, jamb); for (let j = 0; j < 5; j++) f.plate(circle(x, 5.75 + j * 0.62, 0.2, 8), -0.59, glassDark); f.box(x - 0.6, x + 0.6, 4.95, 5.1, 0, 0.1, paleSmooth); }
  k.round(f, cx, ch, r, [[0, -0.9], [0, -0.6], [0.2, -0.5], [0.25, -0.35], [0.5, -0.3], [0.55, -0.12], [0.8, -0.1], [0.85, 0.08], [1.05, 0.08], [1.1, 0]], wall, 36);
  f.plate(circle(cx, ch, r + 0.02, 30), -0.8, glass); wheel(k, f, cx, ch, r, 14, -0.6);
  if (k.fine) for (const e of [0, 1]) { const g = k.on(f, [e ? L / 2 : 0, 0], [e ? L : L / 2, 0]); for (let i = 0; i < 11; i++) { const x = (i + 0.5) * g.len / 11, y = top((e ? L / 2 : 0) + x); k.bar(g, flush(arc(x, y - 0.75, 0.32, 0, 4)), 0.12, 0.14, 0.14, wall); g.box(x - 0.42, x - 0.34, y - 1.1, y - 0.7, 0, 0.14, wall); } }
  k.bar(f, [[-0.1, top(0) - 0.1], [L / 2, top(L / 2) - 0.1], [L + 0.1, top(L) - 0.1]], 0.34, 0.26, 0.26, wall);
  f.box(0, L, LOW, 2.2, 0, 0.12, SKIN.block); arm(k, S0, 5.2, end, 1);
  // ---- north arm; its roof is drawn in at the end
  const n = k.wall([66, -31.2], [49.6, -31.2]), M = n.len; k.face(n, 0, M, LOW, 27.8, wall, [circle(M / 2, 20.4, 3, 24)]); k.round(n, M / 2, 20.4, 2.1, [[0, -0.8], [0.1, -0.5], [0.4, -0.35], [0.5, -0.1], [0.8, 0.05], [0.9, 0]], wall, 28); n.plate(circle(M / 2, 20.4, 2.12, 24), -0.75, glass); wheel(k, n, M / 2, 20.4, 2.1, 12, -0.55); k.corbels(n, 0, M, 27.5, wall);
  arm(k, [49.6, 66], -31.2, -12.6, -1);
  k.ridge([46.9, 67.2, 5, 27.1], 27.5, 29.15, 'v', roof); k.ridge([49.4, 66.2, -31.4, -12], 27.9, 29.7, 'v', roof, [9.5, 0]);
  k.cover(rect(48.4, 66.4, -12.6, 5.3), 29.2, flat);
  // ---- the lantern: eight sides, four windows of discs and four of lancets
  const C = [57.2, -4.2], O = polygon(C, 8.45), H0 = 28.6, H1 = 37.4;
  k.prism(O, H0, H1, wall, (g, l, i) => {
    const m = l / 2, hole = flush(arc(m, 33.7, 3.1, 0.75, k.fine ? 8 : 3, 30.4)); g.plate(hole, -0.35, wall); k.sweep(g, [arc(m, 33.7, 3.1, 0.75, k.fine ? 8 : 3, 30.4), arc(m, 33.7, 3.1, 0.75, k.fine ? 8 : 3, 30.4)], [[0, -0.35], [0, 0]], wall);
    if (i % 2) for (const [x, q] of [[-1.35, 8], [0, 9], [1.35, 8]]) for (let j = 0; j < q; j++) { const c = [m + x, 30.9 + j * 0.62]; g.plate(circle(...c, 0.26, k.fine ? 10 : 6), -0.33, glassDark); if (k.fine) k.bar(g, circle(...c, 0.31, 10), 0.1, -0.24, 0.08, jamb, true); }
    else for (const [x, h] of [[-1.55, 34.4], [-0.52, 35.6], [0.52, 35.6], [1.55, 34.4]]) { g.plate(flush(arc(m + x, h - 0.7, 0.55, 0.23, 4, 30.8)), -0.33, glassDark); if (k.fine) { k.bar(g, flush(arc(m + x, h - 0.7, 0.62, 0.23, 4, 30.8)), 0.12, -0.24, 0.09, jamb); for (let y = 31.6; y < h - 0.8; y += 0.8) g.box(m + x - 0.32, m + x + 0.32, y, y + 0.07, -0.33, -0.27, jamb); } }
    k.corbels(g, 0.2, l - 0.2, H1 - 0.35, wall, { gap: 0.55, tall: 0.5 });
    k.shaft(g, 0, 0, 0.55, H0, H1 - 0.2, wall, { cap: 0.5 }); k.block(g, -0.13, 0.13, H1, H1 + 0.9, -0.13, 0.13, carved); k.block(g, -0.34, 0.34, H1 + 0.9, H1 + 1.14, -0.09, 0.09, carved); k.block(g, -0.11, 0.11, H1 + 1.1, H1 + 1.45, -0.09, 0.09, carved); return [hole];
  });
  k.cone(polygon(C, 8.7), H1 + 0.05, [...C, 40.5], tile);
  const T = polygon(C, 1.75, 6, 0); k.prism(T, 38.6, 40, wall); T.forEach((p) => { const g = k.wall(p, [p[0], p[1] + 1]); g.box(-0.2, 0.2, 39.7, 43.3, -0.2, 0.2, wall); g.quad([-0.2, 39.7, -0.2], [0.2, 39.7, -0.2], [0.2, 43.3, -0.2], [-0.2, 43.3, -0.2], wall, [0, 0, -1]); });
  k.prism(polygon(C, 1.95, 6, 0), 43.1, 43.55, wall); dome(k, C, 2.25, 43.5, 2.5, green, 6, 0); finial(k, C, 45.9, 1.7, true);
  // ---- the choir, with a tower for the stair at its end
  const N = k.wall([84.2, -11.4], [66, -11.4]), Q = k.wall([66, 4.3], [84.2, 4.3]); k.face(N, 0, N.len, 8, 26.6, wall, [k.slit(N, 5, 0.5, 20.5, 23.4, jamb)]); k.face(Q, 0, Q.len, LOW, 26.6, wall, [k.slit(Q, 15, 0.5, 18, 22, jamb)]);
  k.prism(rect(66, 84, -13.2, -11.4), LOW, 20, wall); k.cover(rect(66, 84, -13.2, -11.4), 20, flat);
  k.ridge([66, 84.4, -11.6, 4.5], 26.6, 28.6, 'u', roof); const G = k.wall([84.2, 4.3], [84.2, -11.4]); G.plate([[0, 14], [15.7, 14], [15.7, 26.6], [7.85, 28.6], [0, 26.6]], 0, wall);
  k.prism(rect(82.6, 86.2, -14.5, -10.7), LOW, 24.6, wall); k.ridge([82.5, 86.3, -14.6, -10.6], 24.6, 25.6, 'u', lead, [1.9, 1.9]);
  // three chapels leaning on the choir over the cloister, with pinnacles
  const ch7 = [[74, -13.2], [74, -20], [77, -21.2], [80.8, -19.6], [82, -13.2]]; k.prism(ch7, LOW, 14.6, grey, (g, l, i) => { if (l < 3 || i === 0) return []; k.window(g, l / 2, 0.75, 9.4, 13.2, grey); if (k.fine) k.pinnacle(g, 0, 0.3, 0.7, 8, 15.2, 18, grey); return [k.hole(l / 2, 0.75, 9.4, 13.2)]; }); k.cover(ch7, 14.6, flat); k.prism(rect(66.5, 74, -20.5, -13.2), LOW, 12.5, grey); k.cover(rect(66.5, 74, -20.5, -13.2), 12.5, flat);
  apse(k); belfry(k);
}

/** A round window filled with spokes and small arches. */
function wheel(k, f, x, h, r, n, o) {
  if (!k.fine) { for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; k.bar(f, [[x + Math.cos(t) * r * 0.2, h + Math.sin(t) * r * 0.2], [x + Math.cos(t) * r, h + Math.sin(t) * r]], 0.13, o, 0.1, carved); } return; }
  k.bar(f, circle(x, h, r * 0.22, 14), 0.16, o, 0.14, carved, true); k.bar(f, circle(x, h, r * 0.97, 32), 0.16, o, 0.14, carved, true);
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, P = (q, a) => [x + Math.cos(a) * r * q, h + Math.sin(a) * r * q], w = Math.PI / n; k.bar(f, [P(0.24, t), P(0.74, t)], 0.11, o, 0.12, carved); k.bar(f, [P(0.74, t), P(0.88, t + w * 0.35), P(0.94, t + w), P(0.88, t + w * 1.65), P(0.74, t + 2 * w)], 0.1, o, 0.12, carved); }
}

function arm(k, [u0, u1], v0, v1, s) {
  const lo = s > 0 ? 27.4 : 27.8, W = k.wall([u0, v0], [u0, v1]), E = k.wall([u1, v1], [u1, v0]), L = v1 - v0, x = s > 0 ? 13.4 : 6.4;
  k.face(W, 0, L, s > 0 ? 6 : 10, lo, wall, [k.hole(x, 1.05, 19.6, 25.2)]); k.window(W, x, 1.05, 19.6, 25.2, wall, { deep: 0.7 }); W.box(s > 0 ? 16.9 : 0, s > 0 ? L : 3, 10, lo, 0, 0.7, wall);
  k.face(E, 0, L, LOW, lo, wall, [k.hole(L - x, 0.9, 19.6, 24.6)]); k.window(E, L - x, 0.9, 19.6, 24.6, wall);
  for (const g of [W, E]) k.corbels(g, 0, L, lo - 0.35, wall);
  if (s > 0) { const g = k.wall([47.6, 2.6], [47.6, 4.6]); g.box(0, 0.45, 28, 31.6, -0.6, 0.1, wall); g.box(1.55, 2, 28, 31.6, -0.6, 0.1, wall); g.plate([[0, 31], [0, 31.9], [1, 32.5], [2, 31.9], [2, 31], ...flush(arc(1, 31, 0.55, 0, 5))], 0.1, wall, 0.7); k.shaft(g, 1, -0.25, 0.3, 30.2, 30.9, SKIN.bronze); k.block(g, 0.45, 1.55, 30.95, 31.05, -0.3, -0.2, iron); }
}

/** The great apse with its crown of corbels, and the small one by the bell tower. */
function apse(k) {
  const C = [85, -2.2], R = 11.35, n = k.fine ? 22 : 11, ring = Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 - 0.06 + (Math.PI + 0.12) * i / n; return [C[0] + Math.cos(t) * R, C[1] + Math.sin(t) * R]; }), outer = [];
  for (let i = 0; i < n; i++) {
    const f = k.wall(ring[i + 1], ring[i]), l = f.len, m = l / 2, holes = [], j = k.fine ? i : i * 2;
    if (j % 4 === 1) holes.push(k.slit(f, m, 0.38, 14.6, 17.4, jamb));
    if (j % 5 === 3) { holes.push(flush(arc(m, 9.6, 0.72, 0, 8, 6))); k.arch(f, m, 9.6, 0.4, 0, [[0, -0.6], [0.1, -0.35], [0.2, -0.3], [0.32, 0], [0.45, 0.1], [0.6, 0.02]], jamb, 8, 6); f.plate(flush(arc(m, 9.6, 0.42, 0, 6, 6)), -0.55, glassDark); }
    k.face(f, 0, l, LOW, 22.6, wall, holes);
    // machicolation: corbels in steps, small arches, a parapet that stands out
    const top = i % 4 === 1 ? 24 : 23.4, P = k.on(f, [-0.09, 0.62], [l + 0.09, 0.62]); P.box(0, P.len, 21.8, top, -0.66, 0, wall); f.quad([0, 21.8, 0], [l, 21.8, 0], [l, 21.8, 0.62], [0, 21.8, 0.62], wall, [0, -1, 0]);
    for (const x of k.fine ? [l * 0.25, l * 0.75] : [m]) { f.box(x - 0.2, x + 0.2, 21, 21.8, 0, 0.6, wall); f.box(x - 0.18, x + 0.18, 20.5, 21, 0, 0.42, wall); f.box(x - 0.16, x + 0.16, 20.1, 20.5, 0, 0.24, wall); }
    if (k.fine) for (const x of [0, l * 0.5]) { const a = flush(arc(x + l / 4, 21.95, l * 0.16, 0, 4)); P.plate([[x + l * 0.09, 21.8], ...a.reverse(), [x + l * 0.41, 21.8]], 0.004, dark); }
    outer.push(ring[i]);
  }
  k.cover([...outer, ring[n]], 22.6, flat); k.prism(rect(83, 86, -13, 8.8), 20, 23.4, wall); k.cover(rect(83, 86, -13, 8.8), 23.4, flat);
  // a small round chapel leans on the transept behind the gate
  { const c = [66.9, 19.6], N = k.fine ? 12 : 6, P = (j) => { const t = -Math.PI / 2 + Math.PI * j / N; return [c[0] + Math.cos(t) * 2.8, c[1] + Math.sin(t) * 2.8]; }; for (let i = 0; i < N; i++) { const f = k.wall(P(i + 1), P(i)), l = f.len; k.face(f, 0, l, LOW, 11.4, SKIN.block, i === N / 2 ? [k.slit(f, l / 2, 0.24, 4.5, 6.6, jamb)] : []); k.corbels(f, 0, l, 11.1, wall, { gap: 0.55, tall: 0.5, out: 0.18 }); k.pitch([...P(i), 11.5], [...P(i + 1), 11.5], [...c, 12.9], null, roof); } }
  const s = [75.4, 10.2], q = 4.9, m = k.fine ? 12 : 6; for (let i = 0; i < m; i++) { const P = (j) => { const t = -0.25 + (Math.PI / 2 + 0.6) * j / m; return [s[0] + Math.cos(t) * q, s[1] + Math.sin(t) * q]; }, f = k.wall(P(i + 1), P(i)); k.face(f, 0, f.len, LOW, 11.2, wall, k.fine && i % 4 === 2 ? [k.slit(f, f.len / 2, 0.25, 6, 8.6, jamb)] : []); k.corbels(f, 0, f.len, 11, wall, { gap: 0.6, tall: 0.55, out: 0.18 }); }
  k.cover(Array.from({ length: 24 }, (_, i) => [s[0] + Math.cos(i / 12 * Math.PI) * 5, s[1] + Math.sin(i / 12 * Math.PI) * 5]), 11.3, flat);
}

/** The bell tower: a square foot, eight sides in two storeys, a crown of pinnacles and a hut for the bells of the clock. */
function belfry(k) {
  const C = [70.05, 10.1], sq = rect(64.6, 75.5, 4.2, 16), A = polygon(C, 5.75), B = polygon(C, 5.4), top = 47.4, dress = SKIN.white;
  // the foot is of old stone up to 16 m, then of new blocks left rough; tall windows in the south and east
  k.prism(sq, LOW, 16, SKIN.block); k.prism(sq, 16, 27.6, dress, (f, l, i, a, b) => {
    if (a[1] > 15 && b[1] > 15) { const x = Math.abs(a[0] - 69.6), line = flush(arc(x, 20.6, 0.8, 0, k.fine ? 6 : 3, 16)); k.sweep(f, [line.map((p) => [x + (p[0] - x) * 0.4 + 0.15, p[1], 0, 0]), line.map((p) => [...p, 0, 0])], [[0, -0.7], [0.4, 0]], wall); f.plate(line.map((p) => [x + (p[0] - x) * 0.4 + 0.15, p[1]]), -0.7, glassDark); f.box(x + (a[0] < b[0] ? 1.4 : -2.7), x + (a[0] < b[0] ? 2.7 : -1.4), 16.05, 16.75, 0, 0.09, paleSmooth); return [line]; }
    if (a[0] > 75 && b[0] > 75) { const x = Math.abs(a[1] - 11.6); k.window(f, x, 0.65, 16.6, 21.2, dress, { rim: 0.6, deep: 0.8 }); return [k.hole(x, 0.65, 16.6, 21.2, { rim: 0.6 })]; }
    return [];
  });
  k.prism(rect(64.4, 75.7, 4, 16.2), 27.6, 27.85, wall); k.cover(rect(64.4, 75.7, 4, 16.2), 27.85, flat);
  k.prism(A, 27.85, 35.6, wall, (f, l, i) => { if (i % 2) { k.window(f, l / 2, 0.7, 28.5, 34.4, wall, { rim: 0.75, deep: 0.9, glass: dark }); if (k.fine) k.bar(f, flush(arc(l / 2, 33.2, 1.75, 0.2, 8)), 0.16, 0.14, 0.14, wall); return [k.hole(l / 2, 0.7, 28.5, 34.4, { rim: 0.75 })]; } return []; });
  k.prism(polygon(C, 5.95), 35.5, 35.75, wall); k.cover(polygon(C, 5.95), 35.75, wall);
  // spired buttresses on the four corners of the square
  for (const [u, v] of sq) { const e = [u < C[0] ? -1 : 1, v < C[1] ? -1 : 1], c = [u - e[0] * 1.1, v - e[1] * 1.1], f = k.wall([c[0], c[1]], [c[0], c[1] + 1]); k.block(f, -1, 1, 27.8, 31, -1, 1, wall); k.taper(f, [-1.12, 1.12, -1.12, 1.12], [-0.75, 0.75, -0.75, 0.75], 30.9, 31.5, wall); k.block(f, -0.7, 0.7, 31.3, 34.6, -0.7, 0.7, wall); k.block(f, -0.85, 0.85, 34.5, 34.7, -0.85, 0.85, wall); k.pinnacle(f, 0, 0, 0.8, 34.6, 35, 37, wall); }
  k.prism(B, 35.7, top, wall, (f, l, i, a) => {
    k.window(f, l / 2, 0.6, 37.3, 45.3, wall, { rim: 0.95, deep: 1.05, glass: dark, point: 1.5 }); if (k.fine) k.bar(f, flush(arc(l / 2, 43.8, 1.95, 0.4, 8)), 0.2, 0.16, 0.16, wall);
    f.box(-0.1, l + 0.1, top - 0.3, top, 0, 0.24, wall);
    if (k.fine) { for (let j = 0; j < 7; j++) { const x = (j + 0.5) * l / 7, w = l / 14; k.bar(f, [[x - w, top + 0.05], [x, top + 0.72], [x + w, top + 0.05]], 0.1, 0.1, 0.12, carved); } f.box(0, l, top, top + 0.1, -0.12, 0.12, carved); k.block(f, 0, l, top + 0.72, top + 0.86, -0.12, 0.12, carved); } else k.block(f, 0, l, top, top + 0.8, -0.05, 0.05, carved);
    const d = [a[0] - C[0], a[1] - C[1]].map((q) => q / 5.4), g = k.wall([a[0] - d[1], a[1] + d[0]], [a[0] + d[1], a[1] - d[0]]);
    k.pinnacle(g, g.len / 2, 0, 0.62, top - 0.2, 48.9, 50.8, carved); k.stand('gargoyle', g, g.len / 2, top - 0.25, 0.25, 0.95);
    return [k.hole(l / 2, 0.6, 37.3, 45.3, { rim: 0.95, point: 1.5 })];
  });
  k.cover(B, top + 0.05, flat);
  const H = polygon(C, 2, 6, 0.3); k.prism(H, top, 49.3, wall); H.forEach((p) => { const f = k.wall([p[0] + (C[0] - p[0]) * 0.15, p[1] + (C[1] - p[1]) * 0.15], C); f.box(-0.5, 0.2, 49.2, 51.7, -0.35, 0.35, wall); f.quad([-0.5, 49.2, -0.35], [0.2, 49.2, -0.35], [0.2, 51.7, -0.35], [-0.5, 51.7, -0.35], wall, [0, 0, -1]); });
  k.cone(polygon(C, 2.45, 6, 0.3), 51.65, [...C, 54.5], tile); const t = k.wall(C, [C[0], C[1] + 1]); k.shaft(t, 0, 0, 0.42, 54.1, 55.1, SKIN.bronze, { base: 0.5 }); k.shaft(t, 0, 0, 0.75, 49.7, 50.9, SKIN.bronze, { base: 0.4 }); finial(k, C, 55.1, 3, false);
}

/** A dome of glazed tiles over a ring of n sides. */
function dome(k, c, r, h, tall, s, n, turn, ribs = 0) {
  const m = k.fine ? 7 : 4, at = (i, j) => { const t = turn + i / n * Math.PI * 2, a = j / m * Math.PI / 2 * 0.94, q = r * Math.cos(a); return [c[0] + Math.cos(t) * q, c[1] + Math.sin(t) * q, h + tall * Math.sin(a)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.pitch(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), s);
  if (ribs) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t = turn + i / n * Math.PI * 2, w = [-Math.sin(t) * 0.2, Math.cos(t) * 0.2], P = (q, e) => { const p = at(i, q); return [p[0] + w[0] * e, p[1] + w[1] * e, p[2] + 0.09]; }; k.pitch(P(j, -1), P(j, 1), P(j + 1, 1), P(j + 1, -1), paleSmooth); }
}
function finial(k, c, h, tall, cross) {
  const f = k.wall(c, [c[0], c[1] + 1]); k.shaft(f, 0, 0, 0.035, h, h + tall, iron, { n: 4 }); k.knob(f, 0, h + tall * 0.35, 0, 0.26, SKIN.bronze);
  if (cross) k.block(f, -0.28, 0.28, h + tall * 0.8, h + tall * 0.8 + 0.06, -0.03, 0.03, iron); else f.plate([[0, h + tall - 0.6], [0.7, h + tall - 0.55], [0.55, h + tall - 0.35], [0.7, h + tall - 0.12], [0, h + tall - 0.15]], 0, iron);
}

/** The chapels along the south side. */
export function south(k) {
  // two Gothic ones with buttresses, tracery and pinnacles over a plain foot
  const one = (u0, u1) => { const m = (u0 + u1) / 2; return [[u0, 12.3], [u0 + 0.3, 19.6], [m - 2.1, 22.6], [m + 2.1, 22.6], [u1 - 0.3, 19.6], [u1, 12.3]]; };
  for (const [ring, first] of [[one(-2.7, 7.2), true], [one(7.2, 17), false]]) {
    const E = first ? 14.2 : 13.8;
    k.prism(ring, LOW, E, wall, (f, l, i, a) => {
      if (Math.abs(f.X[0] * 0.5678 - f.X[1] * 0.8231) < 0.1 && l > 9) return [];   // against the aisle
      const got = []; if (l < 6) { k.window(f, l / 2, 0.95, 5.9, 12, wall, { deep: 0.6 }); got.push(k.hole(l / 2, 0.95, 5.9, 12)); }
      f.box(-0.1, l + 0.1, LOW, 5.2, 0, 0.3, wall); f.profile([[0, 5.75], [0.4, 5.3], [0.4, 5.15], [0.3, 5.05]], -0.1, l + 0.1, wall); f.box(0, l, E - 0.2, E, 0, 0.22, wall);
      if (k.fine) for (let j = 0; j < Math.round(l / 0.95); j++) { const x = (j + 0.5) * l / Math.round(l / 0.95); k.bar(f, circle(x, E + 0.45, 0.33, 9), 0.1, 0.06, 0.12, carved, true); k.bar(f, flush(arc(x, E - 0.75, 0.42, 0.1, 4)), 0.09, 0.14, 0.14, carved); }
      k.block(f, 0, l, E + 0.85, E + 1, -0.15, 0.15, carved); if (!k.fine) k.block(f, 0, l, E, E + 0.85, -0.03, 0.03, carved);
      if (a[1] > 15) { const c = [(ring[0][0] + ring[5][0]) / 2, 17], d = [a[0] - c[0], a[1] - c[1]], q = Math.hypot(...d), g = k.wall([a[0] - d[1] / q, a[1] + d[0] / q], [a[0] + d[1] / q, a[1] - d[0] / q]), x = g.len / 2; g.box(x - 0.5, x + 0.5, LOW, 9.6, 0, 1.3, wall); k.taper(g, [x - 0.56, x + 0.56, 0, 1.36], [x - 0.45, x + 0.45, 0, 0.95], 9.6, 10.1, wall); g.box(x - 0.42, x + 0.42, 10, E + 0.4, 0, 0.9, wall); k.pinnacle(g, x, 0.45, 0.8, E + 0.2, E + 0.9, E + 3.3, carved); }
      return got;
    });
    const c = [(ring[0][0] + ring[5][0]) / 2, 17.4, 17]; k.cone(ring, E + 0.1, [c[0], c[1], c[2]], tile);
  }
  // the corner by the front, and the low sacristies along the street
  const block = SKIN.block, low = [[3.2, 23.6], [10.7, 28.4], [10.7, 22], [4.4, 22]]; k.prism(low, LOW, 4.1, block, (f, l) => (l > 8 && k.fine ? barred(k, f, l * 0.5, 2.7, 3.45) : [])); k.prism(low, 4.05, 4.2, paleSmooth); k.cover(low, 4.2, flat);
  k.prism(rect(10.7, 15.4, 22, 29.2), LOW, 5.05, block, (f, l, i, a, b) => (k.fine && a[1] > 29 && b[1] > 29 ? barred(k, f, l / 2, 2.85, 4.05, 0.36) : [])); k.pitch([10.5, 29.5, 5.05], [15.4, 29.5, 5.05], [15.4, 22.5, 7.1], [10.5, 22.5, 7.1], tile);
  // ---- the chapel of Saint Thecla: a round front of pilasters, a drum with scrolls, a dome of glazed tiles
  const c = [22.2, 20.2], curve = [[15.2, 29.5], [18.1, 29.6], [20.1, 30.6], [22, 31], [23.9, 31.1], [25.7, 31], [28.1, 30], [31.8, 30]], H = 9.05;
  k.prism([[15.2, 14], ...curve, [31.8, 25], [28, 25], [28, 14]], LOW, H, block, (f, l, i, a, b) => {
    if (Math.max(a[1], b[1]) < 26) return [];
    f.box(-0.05, l + 0.05, LOW, 1.75, 0, 0.26, block); f.profile([[0.02, 2.4], [0.3, 2.2], [0.3, 1.95], [0.2, 1.7]], -0.1, l + 0.1, cream);
    f.profile([[0.05, H + 0.72], [0.8, H + 0.6], [0.78, H + 0.42], [0.6, H + 0.36], [0.56, H + 0.12], [0.34, H], [0.3, H - 0.42], [0.12, H - 0.5], [0.1, H - 1.0], [0.2, H - 1.06], [0.18, H - 1.16], [0, H - 1.24]], -0.12, l + 0.12, cream);
    if (k.fine) for (let j = 0; j < l / 0.24; j++) f.box(j * 0.24 + 0.04, j * 0.24 + 0.16, H + 0.12, H + 0.3, 0.3, 0.66, cream, 't');   // dentils
    const flatOne = Math.abs(a[1] - b[1]) < 0.15 && l > 2.5, side = Math.abs(a[0] - b[0]) < 0.1, u = Math.max(a[0], b[0]);
    for (const x of flatOne ? [0.42, l - 0.42] : side ? [a[1] > b[1] ? 0.42 : l - 0.42] : u === 22 || u === 23.9 ? [a[0] === 22 ? 0.02 : l - 0.02] : []) { f.box(x - 0.36, x + 0.36, 2.3, H - 1.16, 0, 0.15, cream); f.box(x - 0.42, x + 0.42, 2.2, 2.5, 0, 0.22, cream); f.box(x - 0.42, x + 0.42, H - 1.5, H - 1.3, 0, 0.2, cream); }
    if (!flatOne && !side && (u === 20.1 || u === 28.1)) { const N = k.fine ? 16 : 8, x = l / 2; k.bar(f, circle(x, 5, 0.6, N).map(([p, h]) => [p, 5 + (h - 5) * 1.25]), 0.2, 0.12, 0.12, carved, true); if (k.fine) for (let j = 0; j < 22; j++) { const t = j / 22 * Math.PI * 2; k.knob(f, x + Math.cos(t) * 0.6, 5 + Math.sin(t) * 0.75, 0.12, 0.11 + 0.03 * hash(j, 1), carved); } k.knob(f, x, 5.95, 0.14, 0.2, carved); }
    return [];
  });
  for (let i = 0; i + 1 < curve.length; i++) { const [a, b] = [curve[i], curve[i + 1]], q = (p) => [c[0] + (p[0] - c[0]) * 0.55, c[1] + (p[1] - c[1]) * 0.55, 13.2]; k.pitch([...a, H + 0.7], [...b, H + 0.7], q(b), q(a), yellow); }
  // lions' heads where the eaves meet the chapel
  if (k.fine) for (const u of [15, 32]) { const f = k.wall([u - 0.5, 29.6], [u + 0.5, 29.6]); k.knob(f, 0.5, 5, 0.3, 0.3, carved); k.knob(f, 0.5, 4.9, 0.55, 0.19, carved); for (const e of [-0.2, 0.2]) k.knob(f, 0.5 + e, 5.2, 0.35, 0.13, carved); }
  const D = polygon(c, 6.35, 16, Math.PI / 16); k.prism(D, 9, 18.9, cream, (f, l, i) => { if (i % 2 && k.fine) { f.box(l / 2 - 0.45, l / 2 + 0.45, 10, 18.4, 0, 0.3, cream); } else if (k.fine) { k.bar(f, flush(arc(l / 2, 16.4, 0.7, 0, 6, 13.6)), 0.16, 0.08, 0.08, cream); f.plate(flush(arc(l / 2, 16.4, 0.62, 0, 6, 13.6)), 0.01, glassDark); } return []; });
  k.prism(polygon(c, 6.75, 16, Math.PI / 16), 18.6, 19.2, cream); k.cover(polygon(c, 6.95, 16, Math.PI / 16), 19.2, tile); k.prism(polygon(c, 6.95, 16, Math.PI / 16), 19.05, 19.2, tile);
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * Math.PI * 2, p = [c[0] + Math.cos(t) * 6.2, c[1] + Math.sin(t) * 6.2], f = k.wall(p, [p[0], p[1] + 1]); k.block(f, -0.3, 0.3, 19.1, 19.9, -0.3, 0.3, cream); k.shaft(f, 0, 0, 0.16, 19.9, 21.2, cream, { base: 0.2, cap: 0.75 }); k.knob(f, 0, 21.4, 0, 0.16, cream);
    if (k.fine) { const q = [c[0] + Math.cos(t) * 6.3, c[1] + Math.sin(t) * 6.3], w = k.wall([q[0], q[1]], [q[0] + Math.cos(t), q[1] + Math.sin(t)]); if (p[1] > 16) w.plate([[0, 13.6], [2.4, 13.6], [2.2, 14.7], [1.2, 15.1], [0.8, 16.2], [0.5, 17.8], [0, 18.2]], 0.35, cream, 0.7); } }
  dome(k, c, 5.95, 19.2, 4.9, yellow, 16, Math.PI / 16, 0); for (let i = 0; i < 8; i++) rib(k, c, 5.98, 19.2, 4.95, (i + 0.5) / 8 * Math.PI * 2);
  const La = polygon(c, 1.5); k.prism(La, 23.7, 26.3, cream, (f, l) => { f.plate(flush(arc(l / 2, 25.5, 0.32, 0, 5, 24.5)), 0.01, glassDark); f.box(-0.12, 0.12, 23.8, 26.1, 0, 0.2, cream); return []; }); k.prism(polygon(c, 1.75), 26.2, 26.45, cream); dome(k, c, 1.7, 26.4, 1.5, yellow, 8, Math.PI / 8); finial(k, c, 27.9, 1.6, false);
  // ---- towards the transept: the annex by the street, and houses of the chapter with tiled roofs
  k.prism(rect(31.8, 36.3, 24, 30), LOW, 5.15, block, (f, l, i, a, b) => { if (!k.fine || a[1] < 29 || b[1] < 29) return []; const x = Math.abs(a[0] - 33.6); f.box(x - 0.5, x + 0.5, 2.7, 2.86, 0, 0.08, paleSmooth); return barred(k, f, x, 2.9, 4.05, 0.36); }); k.pitch([31.8, 30.3, 5.15], [36.5, 30.3, 5.15], [36.5, 25, 6.9], [31.8, 25, 6.9], tile);
  k.prism([[28, 12.3], [28, 25], [31, 26.6], [36, 26.7], [36, 12.3]], LOW, 11.9, block, (f, l, i, a, b) => { if (!k.fine || l < 4.5 || l > 5.5) return []; const x = Math.abs(a[0] - 33.4); k.round(f, x, 10.4, 0.26, [[0, 0.01], [0.06, 0.07], [0.14, 0.01]], paleSmooth, 12); f.plate(circle(x, 10.4, 0.26, 10), 0.012, dark); return barred(k, f, x, 7.85, 8.9, 0.36); }); k.ridge([27.7, 36.3, 12.3, 27], 11.9, 13.9, 'v', tile, [0, 4]);
  k.prism(rect(36, 47.1, 20.8, 26.85), LOW, 9.25, block, (f, l, i, a, b) => { if (!k.fine || a[1] < 26 || b[1] < 26) return []; const x = (u) => Math.abs(a[0] - u); return [...barred(k, f, x(39.4), 6.65, 8, 0.42), ...barred(k, f, x(39.6), 3.55, 4.4, 0.3), ...barred(k, f, x(45.4), 3.7, 4.5, 0.26)]; }); k.ridge([35.8, 42, 20.8, 27.1], 9.25, 11, 'u', tile, [2.8, 0]); k.ridge([42, 47.1, 20.8, 27.1], 9.25, 11.2, 'v', tile, [0, 3]);
  k.prism(rect(37.8, 48.4, 12.3, 20.8), LOW, 16.4, wall); k.pitch([37.6, 21, 16.4], [48.4, 21, 16.4], [48.4, 12.3, 17.8], [37.6, 12.3, 17.8], tile);
}
function rib(k, c, r, h, tall, t) { const m = k.fine ? 7 : 4, w = [-Math.sin(t) * 0.24, Math.cos(t) * 0.24], P = (j, e) => { const a = j / m * Math.PI / 2 * 0.94, q = r * Math.cos(a) + 0.06; return [c[0] + Math.cos(t) * q + w[0] * e, c[1] + Math.sin(t) * q + w[1] * e, h + 0.07 + tall * Math.sin(a)]; }; for (let j = 0; j < m; j++) k.pitch(P(j, -1), P(j, 1), P(j + 1, 1), P(j + 1, -1), cream); }
function barred(k, f, x, h0, h1, w = 0.55) { const r = [[x + w, h0], [x + w, h1], [x, h1 + w * 0.22], [x - w, h1], [x - w, h0]]; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; f.quad([...p, 0.01], [...q, 0.01], [...q, -0.4], [...p, -0.4], jamb, [x - (p[0] + q[0]) / 2, (h0 + h1) / 2 - (p[1] + q[1]) / 2, 0]); }); f.plate(r, -0.4, dark); const n = Math.round(w * 11); for (let i = 1; i < n; i++) f.box(x - w + i * 2 * w / n - 0.012, x - w + i * 2 * w / n + 0.012, h0, h1 + 0.05, -0.1, -0.076, iron); for (let h = h0 + 0.2; h < h1; h += 0.25) f.box(x - w, x + w, h, h + 0.02, -0.1, -0.08, iron); return [r]; }

/** North side: chapels, the cloister and all round it. */
export function cloister(k) {
  const one = (u0, u1) => { const m = (u0 + u1) / 2; return [[u0, -20.9], [u0 + 0.2, -27.6], [m - 2, -30.8], [m + 2, -30.8], [u1 - 0.2, -27.6], [u1, -20.9]]; };
  for (const ring of [one(-0.6, 8.6), one(8.6, 18)]) {
    k.prism(ring, LOW, 13.2, grey, (f, l, i, a) => { if (l > 8) return []; const got = l < 6 ? [k.hole(l / 2, 0.75, 5.5, 11.2)] : []; if (got.length) k.window(f, l / 2, 0.75, 5.5, 11.2, grey); f.box(0, l, 12.9, 13.2, 0, 0.25, grey); if (a[1] < -26) { const c = [(ring[0][0] + ring[5][0]) / 2, -25], d = [a[0] - c[0], a[1] - c[1]], q = Math.hypot(...d), g = k.wall([a[0] - d[1] / q, a[1] + d[0] / q], [a[0] + d[1] / q, a[1] - d[0] / q]), x = g.len / 2; g.box(x - 0.5, x + 0.5, LOW, 8, 0, 1.6, grey); k.taper(g, [x - 0.5, x + 0.5, 0, 1.6], [x - 0.45, x + 0.45, 0, 1], 8, 8.6, grey); g.box(x - 0.45, x + 0.45, 8, 13.6, 0, 1, grey); k.taper(g, [x - 0.5, x + 0.5, -0.2, 1.05], [x - 0.05, x + 0.05, 0.3, 0.4], 13.6, 15, grey); } return got; });
    k.cone(ring, 13.2, [(ring[0][0] + ring[5][0]) / 2, -25.4, 15.6], tile);
  }
  // the chapel of Saint John: eight sides, a smaller body and a lantern on it
  const J = [24.2, -27]; k.prism(polygon(J, 8.6), LOW, 14.2, wall, (f, l) => { f.box(-0.1, l + 0.1, 13.6, 14.2, 0, 0.5, grey); f.box(-0.1, l + 0.1, 13.2, 13.6, 0, 0.25, wall); if (k.fine) { f.box(0, 0.5, LOW, 13.2, 0, 0.12, wall); f.box(l - 0.5, l, LOW, 13.2, 0, 0.12, wall); f.plate(circle(l / 2, 11, 0.32, 10), 0.01, dark); } return []; });
  k.cone(polygon(J, 8.9), 14.2, [...J, 16.6], tile); k.prism(polygon(J, 5.6), 14.4, 18, wall, (f, l) => { f.box(l / 2 - 0.55, l / 2 + 0.55, 15.6, 17, 0, 0.01, glassDark); f.box(-0.1, l + 0.1, 17.6, 18.05, 0, 0.35, wall); return []; }); k.cone(polygon(J, 6), 18, [...J, 20.8], tile);
  k.prism(polygon(J, 1.05), 19.8, 22.6, paleSmooth, (f, l) => { f.plate(flush(arc(l / 2, 21.8, 0.2, 0, 4, 20.9)), 0.01, dark); return []; }); dome(k, J, 1.3, 22.6, 0.9, green, 8, Math.PI / 8); finial(k, J, 23.4, 1.5, true);
  // what leans on the aisle further on, and the low courts before it
  const lean = (r, h0, h1, s, t) => { k.prism(r, LOW, h0, s); if (h1) k.ridge([r[0][0], r[1][0], r[1][1], r[2][1]], h0, h1, 'u', t || tile); else k.cover(r, h0, t || flat); };
  lean(rect(31.5, 40.5, -31, -21), 11.4, 12.8, grey); k.prism(rect(40.5, 49.8, -31, -21), LOW, 16.2, wall); k.pitch([40.5, -31.2, 16.2], [49.8, -31.2, 16.2], [49.8, -21, 19], [40.5, -21, 19], tile);
  const court = rect(35.6, 45.8, -50.5, -36.5); k.prism(court, LOW, 7.2, grey, (f, l) => { rail(k, f, l, 7.2); k.corbels(f, 0, l, 6.7, grey, { gap: 0.6, tall: 0.6 }); return []; }); k.cover(court, 7.2, flat); k.prism(rect(45.8, 51.8, -50.4, -31.2), LOW, 11.6, wall); k.cover(rect(45.8, 51.8, -50.4, -31.2), 11.6, flat);
  // the chapel of the Sacrament with its green dome
  k.prism(rect(51.8, 66.2, -53.6, -31.2), LOW, 13.6, wall, (f, l) => { f.box(0, l, 13.2, 13.7, 0, 0.35, grey); return []; }); k.ridge([51.5, 66.5, -53.8, -45], 13.7, 15.4, 'u', tile); k.cover(rect(51.6, 66.4, -45, -31.2), 13.7, flat);
  const Sg = [59.4, -40.2]; k.prism(polygon(Sg, 5.1), 13.6, 18.2, wall, (f, l) => { f.box(l / 2 - 0.55, l / 2 + 0.55, 14.9, 17.1, 0, 0.012, glass); if (k.fine) k.bar(f, [[l / 2 - 0.62, 14.8], [l / 2 + 0.62, 14.8], [l / 2 + 0.62, 17.2], [l / 2 - 0.62, 17.2]], 0.16, 0.08, 0.07, wall, true); f.box(-0.1, l + 0.1, 17.8, 18.25, 0, 0.4, wall); return []; }); dome(k, Sg, 5.05, 18.2, 3.7, green, 8, Math.PI / 8); k.prism(polygon(Sg, 0.9), 21.6, 23.6, wall); dome(k, Sg, 1.1, 23.5, 0.8, green, 8, Math.PI / 8); finial(k, Sg, 24.2, 1.4, false);
  // ---- ranges about the cloister
  k.prism(rect(51.8, 66.2, -69, -53.6), LOW, 12, pink); k.ridge([51.5, 66.4, -69, -53.6], 12, 13.8, 'u', tile);
  // chapter house and the chapel of Corpus Christi, on whose end stand figures
  const ch = [[84, -22], [84, -12.6], [101, -11.6], [101, -22]]; k.prism(ch, LOW, 11.8, wall, (f, l) => { k.corbels(f, 0, l, 11.4, wall, { gap: 0.7, tall: 0.6 }); return []; }); k.cover(ch, 11.8, flat);
  const cc = [[101, -22], [101, -5.5], [103, -2.6], [106, -0.6], [109.5, -0.4], [112.4, -1.6], [113.6, -4], [113.6, -22]]; k.prism(cc, LOW, 14.8, wall, (f, l) => { k.corbels(f, 0, l, 14.4, wall, { gap: 0.7, tall: 0.6 }); if (l < 4 && l > 3) { k.window(f, l / 2, 0.6, 7, 12, wall); return [k.hole(l / 2, 0.6, 7, 12)]; } return []; }); k.cover(cc, 14.8, flat);
  galleries(k); garden(k);
}
function rail(k, f, l, h) { k.block(f, 0, l, h + 0.95, h + 1.12, -0.15, 0.15, grey); if (!k.fine) { k.block(f, 0, l, h, h + 0.95, -0.04, 0.04, grey); return; } const n = Math.round(l / 0.55); for (let i = 0; i < n; i++) k.bar(f, circle((i + 0.5) * l / n, h + 0.48, 0.24, 7), 0.1, 0.06, 0.12, grey, true); for (let i = 0; i <= Math.round(l / 4); i++) { const x = i * l / Math.round(l / 4); k.block(f, x - 0.25, x + 0.25, h, h + 1.3, -0.25, 0.25, grey); } }

/** Six great arches a side, each over three small ones and two round windows, under a red terrace. */
const G = [[73.7, -62.6], [73.7, -28.1], [108, -27.6], [108, -62.4]], Y = 2, TOP = 9;
function galleries(k) {
  const outer = [[66.2, -69], [66.2, -21.5], [113.4, -21.5], [113.4, -69]]; k.cover(outer, TOP, terrace, [G]);
  [[1, 0], [0, 3], [3, 2], [2, 1]].forEach(([i, j]) => {
    const f = k.wall(G[i], G[j]), L = f.len, w = L / 6, holes = [];
    for (let b = 0; b < 6; b++) {
      const m = (b + 0.5) * w; k.arch(f, m, 5.2, 2.75, 0.45, [[-0.35, -0.55], [-0.3, -0.2], [0, 0.02], [0.18, 0.1], [0.3, 0]], wall, 8, 5.2);
      for (const e of [-1, 0, 1]) holes.push(flush(arc(m + e * 1.42, 4.6, 0.6, 0, k.fine ? 5 : 2, 2.85))); for (const e of [-1, 1]) if (k.fine) { holes.push(circle(m + e * 0.75, 6.15, 0.42, 10)); k.round(f, m + e * 0.75, 6.15, 0.42, [[0, -0.2], [0.05, 0.02], [0.14, 0.05], [0.2, 0]], wall, 12); }
      if (k.fine) for (const e of [-0.71, 0.71, -2.1, 2.1]) k.shaft(f, m + e, -0.1, 0.1, 2.85, 4.7, paleSmooth, { base: 0.2, cap: 0.4, n: 6 });
      f.box(b * w - 0.45, b * w + 0.45, LOW, TOP - 0.7, 0, 0.7, wall);
    }
    k.face(f, 0, L, LOW, TOP + 0.35, wall, holes, -0.02); k.corbels(f, 0, L, TOP - 0.2, wall, { gap: 0.75, tall: 0.6 });
    const g = k.on(f, [0, -0.45], [L, -0.45]); g.quad([0, 2.85, 0.45], [L, 2.85, 0.45], [L, 2.85, 0], [0, 2.85, 0], wall, [0, 1, 0]);
    const back = k.on(f, [-4, -5.6], [L + 4, -5.6]); k.face(back, 0, back.len, LOW, TOP, grey); f.quad([-4, Y + 0.1, -0.4], [L + 4, Y + 0.1, -0.4], [L + 4, Y + 0.1, -5.6], [-4, Y + 0.1, -5.6], SKIN.slabs, [0, 1, 0]); f.quad([-4, TOP - 0.5, -0.4], [L + 4, TOP - 0.5, -0.4], [L + 4, TOP - 0.5, -5.6], [-4, TOP - 0.5, -5.6], wall, [0, -1, 0]);
  });
}

/** Lawns between paths that cross at a basin, clipped hedges and a second fountain. */
function garden(k) {
  k.cover(G, Y, SKIN.lawn); const c = [90.8, -45.2], f2 = [98.8, -53.2], strip = (a, b, w) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), n = [-d[1] / l * w / 2, d[0] / l * w / 2]; k.cover([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], Y + 0.025, SKIN.path); };
  strip([73.9, c[1]], [107.8, c[1]], 2); strip([c[0], -62.4], [c[0], -28], 2); strip(c, f2, 1.8); strip(c, [82, -36.6], 1.8); strip([75, -62], [75, -28.4], 2.2); strip([106.7, -62], [106.7, -28.2], 2.2); strip([74, -61.4], [107.8, -61.4], 2); strip([74, -29.2], [107.8, -28.8], 2); strip([98.8, -53.2], [107.6, -53.2], 1.6);
  k.cover(polygon(c, 6.2), Y + 0.04, SKIN.path); k.cover(polygon(f2, 3), Y + 0.04, SKIN.path); k.cover(polygon([82, -36.6], 2.6), Y + 0.04, SKIN.path);
  const basin = (p, r, h) => { k.prism(polygon(p, r), Y, Y + h, paleSmooth); k.prism([...polygon(p, r - 0.25)].reverse(), Y, Y + h, paleSmooth); k.cover(polygon(p, r), Y + h, paleSmooth, [polygon(p, r - 0.25).reverse()]); k.cover(polygon(p, r - 0.2), Y + h - 0.12, SKIN.water); const f = k.wall(p, [p[0], p[1] + 1]); k.shaft(f, 0, 0, 0.22, Y, Y + h + 0.9, paleSmooth, { base: 0.2, cap: 0.3 }); k.shaft(f, 0, 0, 0.45, Y + h + 0.8, Y + h + 1.1, paleSmooth, { cap: 0.28, n: 10 }); };
  basin(c, 2.5, 0.65); basin(f2, 1.35, 0.6); basin([82, -36.6], 1.2, 0.45);
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * Math.PI * 2, p = [c[0] + Math.cos(t) * 3.9, c[1] + Math.sin(t) * 3.9], q = polygon(p, 0.75, 6, hash(i)); k.prism(q, Y, Y + 0.8, SKIN.hedge); k.cover(q, Y + 0.8, SKIN.hedge); }
}
export { G as GARDEN, place };
