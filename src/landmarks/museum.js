import * as THREE from 'three';
import { skin } from '../fronts/core.js';
import { S, face, hash, rough, shade } from './circus_head.js';

/**
 * The archaeological museum beside the Torre del Pretori, and the painted wall over the head of the circus.
 * Levels are metres over the sea, read off panoramas laid on the wall planes; the plan is OpenStreetMap's, set right with the laser.
 */
const M = {
  stone: skin({ m: 'ashlar', t: [220, 192, 148], wear: 0.25 }), trim: skin({ m: 'stucco_rough', t: [223, 197, 154], wear: 0.25 }), rough: skin({ m: 'ashlar_rough', t: [212, 184, 140], wear: 0.25 }), blind: skin({ m: 'ashlar', t: [204, 170, 120], wear: 0.3 }),
  bar: skin({ m: 'metal_painted', t: [70, 74, 80] }), grille: skin({ m: 'metal_painted', t: [92, 84, 76] }), roof: skin({ m: 'concrete', t: [176, 172, 164], wear: 0.3 }), zinc: skin({ m: 'panel', t: [92, 106, 120] }),
};
const K = [340.4, -26.14], RE = [344.7, -18.4], NB = [326.8, -9], SA = [332.3, 2.05], SB = [352.3, -9.2], SC = [371.8, -20.1], ED = [366.4, -30.5], EE = [361.5, -28.1], EF = [358.6, -33.4], NA = [354.8, -34], ROUND = [329.35, -3.4], R = 6.05, FACETS = 18;
const from = Math.atan2(NB[1] - ROUND[1], NB[0] - ROUND[0]) + 2 * Math.PI, to = Math.atan2(SA[1] - ROUND[1], SA[0] - ROUND[0]);
const ARC = Array.from({ length: FACETS + 1 }, (_, i) => { const a = from + (to - from) * i / FACETS; return i === 0 ? NB : i === FACETS ? SA : [ROUND[0] + Math.cos(a) * R, ROUND[1] + Math.sin(a) * R]; });
export const museumRing = [NA, K, RE, ...ARC, SB, SC, ED, EE, EF];

/** A window of small panes, let into its opening. */
function pane(f, x0, x1, h0, h1, nx, nh, deep = 0.3, seed = 0) {
  const s = M.bar;
  if (f.fine) f.glass(x0, x1, h0, h1, -deep, 0, seed); else f.quad([x0, h0, -deep], [x1, h0, -deep], [x1, h1, -deep], [x0, h1, -deep], shade(M.zinc, 0.8), [0, 0, 1]);
  if (!f.fine) return;
  for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, w = i % nx ? 0.018 : 0.04; f.box(x - w, x + w, h0, h1, -deep, -deep + 0.05, s, 'b'); }
  for (let i = 0; i <= nh; i++) { const h = h0 + (h1 - h0) * i / nh, w = i % nh ? 0.018 : 0.04; f.box(x0, x1, h - w, h + w, -deep, -deep + 0.045, s); }
}

/** The mouldings that run round the whole house. `top`: 0 none, 1 the low attic, 2 the high one. */
function bands(f, x0, x1, top, base = 61.95) {
  const c = (h, out, tall) => (f.fine ? f.profile([[0.02, h + tall], [out, h + tall - 0.03], [out, h + tall * 0.62], [out * 0.72, h + tall * 0.5], [out * 0.4, h + tall * 0.2], [0.06, h], [0, h]], x0, x1, M.trim) : f.box(x0, x1, h + tall * 0.4, h + tall, 0, out, M.trim));
  f.box(x0, x1, base - 0.05, base + 0.24, 0, 0.09, M.trim); f.box(x0, x1, 69.1, 69.28, 0, 0.07, M.trim); c(70, 0.62, 0.9);
  if (top) { const h = top === 2 ? 74.2 : 73.4; c(h - 0.55, 0.42, 0.6); f.box(x0, x1, h, h + 0.75, -0.4, 0.08, M.trim); }
}

/** Posters behind the panes of the square: plain areas of colour that recall the pictures, and their words. */
const PRINTS = [[[38, 40, 48], 'mnat'], [[172, 134, 104], 'El'], [[34, 40, 54], 'museu no'], [[36, 46, 58], 'descansa'], [[148, 128, 108], ''], [[178, 166, 156], ''], [[66, 50, 42], ''], [[74, 64, 60], ''], [[116, 94, 82], ''], [[184, 172, 160], ''], [[60, 56, 60], '#nou MNAT'], [[166, 146, 126], '']];

export function museum(k, ground) {
  const holes = (list, h0, h1, back) => list.map(([x0, x1]) => ({ x0, x1, h0, h1, deep: 0.34, back }));
  // ---- the long front to the Plaça del Rei
  {
    const f = k.front(RE, NB), L = f.len, d = f.len - Math.hypot(NB[0] - 346.6, NB[1] + 19.4), W = [[5, 6.9], [7.5, 9.5], [10, 12], [12.55, 14.6], [15.1, 17.05], [17.65, 19.6]].map((w) => w.map((x) => x + d)), low = 58.5;
    face(f, 0, L, low, 62, M.stone); face(f, 0, L, 62, 70.2, M.stone, [...holes(W, 63.1, 64.7), ...holes(W, 66.6, 68.1)], M.trim); face(f, 0, L, 70.2, 74.3, M.stone, holes(W, 70.95, 72.55), M.trim);
    bands(f, 0, L, 2); f.box(W[0][0] - 0.75, W[5][1] + 0.45, 62.92, 63.08, 0, 0.16, M.trim);
    for (const [a, b, h, t] of [[W[0][0] - 0.4, W[5][1] + 0.35, 68.3, 0.1], [W[0][0] - 0.4, W[0][0] - 0.3, 65, 3.3], [W[5][1] + 0.25, W[5][1] + 0.35, 65, 3.3]]) f.box(a, b, h, h + t, 0, 0.05, M.trim);
    W.forEach(([a, b], i) => {
      pane(f, a, b, 70.95, 72.55, 3, 2, 0.3, i);
      [[66.6, 68.1, i], [63.1, 64.7, i + 6]].forEach(([h0, h1, n]) => {
        const [t, words] = PRINTS[n], s = skin({ m: 'panel', t }), P = (x, h) => [a + (b - a) * x, h0 + (h1 - h0) * h];
        f.quad([...P(0, 0), -0.3], [...P(1, 0), -0.3], [...P(1, 1), -0.3], [...P(0, 1), -0.3], s, [0, 0, 1]);
        if (f.fine) for (let q = 0; q < 5; q++) { const x = 0.08 + 0.62 * hash(n, q), h = 0.1 + 0.5 * hash(n, q, 2), w = 0.14 + 0.26 * hash(n, q, 3), v = 0.18 + 0.3 * hash(n, q, 4), c = shade(s, 0.62 + 1.05 * hash(n, q, 5)), g = [[x, h], [x + w, h + v * 0.15], [x + w * 0.8, h + v], [x + w * 0.1, h + v * 0.8]].map(([u, y]) => [...P(Math.min(1, u), Math.min(1, y)), -0.296 + q * 0.0015]); f.quad(...g, c, [0, 0, 1]); }
        if (words) f.text(words, a + 0.12, b - 0.12, h0 + 0.2, h0 + 0.62, -0.285, [236, 234, 228], 'sans');
        if (f.fine) { for (const x of [1, 2]) f.box(a + (b - a) * x / 3 - 0.018, a + (b - a) * x / 3 + 0.018, h0, h1, -0.29, -0.24, M.bar, 'b'); f.box(a, b, (h0 + h1) / 2 - 0.018, (h0 + h1) / 2 + 0.018, -0.29, -0.245, M.bar); }
      });
    });
    f.text('TARRACO   SCIPIONVM   OPVS', W[0][0] + 0.7, W[5][1] - 0.7, 65.3, 65.98, 0.012, [128, 92, 62], 'serif');
  }
  // ---- the portico: two thick columns before the door, a medallion over its gable
  {
    const f = k.front(K, RE), L = f.len, C = 4.5;
    face(f, 0, L, 58.5, 62.3, M.stone, [{ x0: C - 0.9, x1: C + 0.9, h0: 60.15, h1: 62.3, deep: 0.55 }], M.trim); face(f, 0, L, 62.3, 71, M.stone, [{ x0: C - 0.9, x1: C + 0.9, h0: 62.3, h1: 65.1, deep: 0.55 }], M.trim);
    f.box(C - 0.9, C + 0.9, 60.15, 63.5, -0.5, -0.46, skin({ m: 'panel', t: [40, 104, 118] })); f.box(C - 0.04, C + 0.04, 60.15, 63.5, -0.46, -0.42, M.bar); f.box(C - 0.9, C + 0.9, 63.5, 63.62, -0.5, -0.38, M.bar);
    if (f.fine) for (let i = 0; i < 6; i++) { const x = C - 0.9 + i * 0.3; f.quad([x, 63.65, -0.42], [x + 0.03, 63.65, -0.42], [x + 0.33, 65.05, -0.42], [x + 0.3, 65.05, -0.42], M.grille, [0, 0, 1]); f.quad([x + 0.3, 63.65, -0.42], [x + 0.33, 63.65, -0.42], [x + 0.03, 65.05, -0.42], [x, 65.05, -0.42], M.grille, [0, 0, 1]); }
    f.box(C - 1.2, C - 0.9, 60.15, 65.4, 0, 0.12, M.trim); f.box(C + 0.9, C + 1.2, 60.15, 65.4, 0, 0.12, M.trim); f.box(C - 1.45, C + 1.45, 65.4, 65.65, 0, 0.36, M.trim);
    f.plate([[C - 1.45, 65.65], [C + 1.45, 65.65], [C, 66.6]], 0.3, M.trim, 0.3); f.plate(Array.from({ length: 28 }, (_, i) => [C + Math.sin(-i / 28 * 6.2832) * 0.82, 67.85 + Math.cos(i / 28 * 6.2832) * 0.95]), 0.1, M.trim, 0.1); f.plate(Array.from({ length: 28 }, (_, i) => [C + Math.sin(-i / 28 * 6.2832) * 0.68, 67.85 + Math.cos(i / 28 * 6.2832) * 0.8]), 0.13, M.stone);
    for (const x of [C - 2.15, C + 2.15]) {
      f.box(x - 0.72, x + 0.72, 58.5, 62.3, 0, 1.1, M.stone); f.box(x - 0.78, x + 0.78, 62.05, 62.35, 0, 1.16, M.trim);
      const line = [[0.66, 0], [0.68, 0.12], [0.6, 0.26], [0.55, 0.34], [0.55, 2.4], [0.53, 4.2], [0.47, 6.6], [0.5, 6.68], [0.47, 6.8], [0.62, 7.05]].map(([r, h]) => new THREE.Vector2(r, h));
      f.add(new THREE.LatheGeometry(line, f.fine ? 24 : 8), x, 62.35, 0.5, M.trim); f.box(x - 0.66, x + 0.66, 69.4, 69.65, 0, 1.14, M.trim);
    }
    f.box(0, 1.35, 62.35, 69.6, 0, 0.35, M.stone); f.box(L - 0.9, L, 62.35, 69.6, 0, 0.35, M.stone);
    f.box(0, L, 69.6, 70.1, 0, 1.15, M.trim); f.box(-0.3, L, 70.1, 70.95, 0, 1.55, M.trim); f.box(0, L, 70.95, 72.6, 0, 1.0, M.stone); f.box(-0.2, L, 72.6, 73.05, 0, 1.25, M.trim);
    f.clear([0, 73.05, 0.8], [L, 73.05, 0.8], [L, 74.1, 0.8], [0, 74.1, 0.8]);
  }
  // ---- to the north, behind the great cypresses: what they hide is guessed from its south side
  {
    const f = k.front(NA, K), L = f.len, w = [[3.4, 4.8], [10, 11.4]], g = [[2.3, 3.9], [6, 7.6], [9.8, 11.6]];
    face(f, 0, L, 57.5, 62, M.stone, holes(g, 60.2, 61.3, M.grille), M.trim); face(f, 0, L, 62, 70.2, M.stone, [...holes(w, 63.05, 67.9), { x0: 6.8, x1: 8.1, h0: 63.05, h1: 67.9, deep: 0.25, back: M.blind }], M.trim);
    for (const [a, b] of [...w, [6.8, 8.1]]) { f.box(a - 0.25, b + 0.25, 62.88, 63.05, 0, 0.2, M.trim); f.box(a - 0.22, a, 63.05, 68.1, 0, 0.06, M.trim); f.box(b, b + 0.22, 63.05, 68.1, 0, 0.06, M.trim); f.box(a - 0.22, b + 0.22, 67.9, 68.1, 0, 0.08, M.trim); } w.forEach(([a, b], i) => pane(f, a, b, 63.05, 67.9, 3, 6, 0.3, 20 + i));
    if (f.fine) for (const [a, b] of g) for (let x = a + 0.1; x < b; x += 0.12) f.box(x, x + 0.03, 60.2, 61.3, -0.3, -0.26, M.bar, 'b');
    for (const x of [1.2, 5.1, 8.5, 12.2]) pilaster(f, x, x + 1.1);
    bands(f, 0, L, 0); const cut = L - 4.6; face(f, 0, cut, 70.2, 73.5, M.stone, holes([[3.4, 4.8], [10, 11.3]], 71.5, 72.8), M.trim); pane(f, 3.4, 4.8, 71.5, 72.8, 3, 2, 0.3, 24); pane(f, 10, 11.3, 71.5, 72.8, 3, 2, 0.3, 25); f.box(0, cut, 73.4, 74.3, -0.3, 0.35, M.trim); f.box(cut, L, 70.9, 72.6, -0.4, 0, M.stone); f.box(cut, L, 72.6, 73.05, -0.4, 0.25, M.trim); f.clear([cut, 73.05, -0.2], [L, 73.05, -0.2], [L, 74.1, -0.2], [cut, 74.1, -0.2]);
  }
  // ---- the round end over the garden of the Pretori
  for (let i = 0; i < FACETS; i++) {
    const f = k.front(ARC[i], ARC[i + 1]), L = f.len, lit = i % 4 === 2, w = lit ? [[0.06, L - 0.06]] : [];
    face(f, 0, L, 52.5, 62, i > 12 ? M.rough : M.stone, lit ? holes(w, 60.6, 61.5) : [], M.trim); face(f, 0, L, 62, 70.2, M.stone, holes(w, 63.6, 68.4), M.trim); face(f, 0, L, 70.2, 74.3, M.stone, holes(w, 71.2, 72.6), M.trim);
    if (lit) { pane(f, ...w[0], 63.6, 68.4, 2, 6, 0.3, 30 + i); pane(f, ...w[0], 71.2, 72.6, 2, 2, 0.3, 40 + i); pane(f, ...w[0], 60.6, 61.5, 2, 1, 0.3, 50 + i); f.box(0, L, 63.42, 63.6, 0, 0.2, M.trim); }
    else if (i % 4 === 0) f.box(L * 0.1, L * 0.9, 62.2, 69.1, 0, 0.12, M.stone);
    bands(f, -0.04, L + 0.04, 2);
  }
  // ---- the Passeig: seven bays under their inscription, then four tall windows between pilasters
  {
    const f = k.front(SA, SB), L = f.len, W = Array.from({ length: 7 }, (_, i) => [3.15 + 2.59 * i, 5.05 + 2.59 * i]), B = W.map(([a]) => [a, a + 1.5]);
    face(f, 0, L, 52, 60, M.rough); face(f, 0, L, 60, 62, M.stone, holes(B, 60.2, 61.2), M.trim); face(f, 0, L, 62, 70.2, M.stone, [...holes(W, 63.05, 64.45), ...holes(W, 66.45, 67.9)], M.trim); face(f, 0, L, 70.2, 74.3, M.stone, holes(W, 70.98, 72.5), M.trim);
    W.forEach(([a, b], i) => { pane(f, a, b, 63.05, 64.45, 3, 2, 0.3, 60 + i); pane(f, a, b, 66.45, 67.9, 3, 2, 0.3, 70 + i); pane(f, a, b, 70.98, 72.5, 3, 2, 0.3, 80 + i); pane(f, a, a + 1.5, 60.2, 61.2, 2, 1, 0.3, 90 + i); });
    f.box(W[0][0] - 0.8, W[6][1] + 0.8, 62.88, 63.04, 0, 0.18, M.trim); f.box(W[0][0] - 0.4, W[6][1] + 0.4, 68.15, 68.25, 0, 0.05, M.trim); f.text('COLONIA   IVLIA   VRBS   TRIVMPHALIS   TARRACO', W[0][0] + 0.3, W[6][1] - 0.3, 65.15, 65.8, 0.012, [132, 96, 66], 'serif'); bands(f, 0, L, 2);
    // the statue on its pier at the end of the garden
    f.box(-3.4, -1.9, 52, 63, -0.3, 1.1, M.stone, 'k'); f.box(-3.6, -1.7, 63, 63.3, -0.4, 1.3, M.trim);
    f.add(new THREE.LatheGeometry([[0.44, 0], [0.4, 0.5], [0.32, 1.2], [0.36, 1.7], [0.2, 2.02], [0.1, 2.1], [0.15, 2.24], [0.15, 2.38], [0, 2.48]].map(([r, h]) => new THREE.Vector2(r, h)), f.fine ? 14 : 6), -2.65, 63.3, 0.45, skin({ m: 'stucco_old', t: [176, 164, 148], wear: 0.4 }));
  }
  {
    const off = 0.3, n = [0.489, 0.872], sb = [SB[0] - n[0] * off, SB[1] - n[1] * off], sc = [SC[0] - n[0] * off, SC[1] - n[1] * off], f = k.front(sb, sc), L = f.len, W = [2.75, 7.8, 12.85, 17.9].map((x) => [x, x + 2]), D = [[17.8, 19.7]];
    face(f, 0, L, 54, 60, M.rough, holes(D, 57.75, 59.6), M.trim); face(f, 0, L, 60, 62, M.stone, holes(W, 60.2, 61.2), M.trim); face(f, 0, L, 62, 70.2, M.stone, holes(W, 63, 67.6), M.trim); face(f, 0, L, 70.2, 73.5, M.stone, holes(W, 71.1, 72.05), M.trim);
    W.forEach(([a, b], i) => { pane(f, a, b, 63, 67.6, 4, 6, 0.3, 100 + i); pane(f, a, b, 60.2, 61.2, 2, 1, 0.3, 110 + i); pane(f, a, b, 71.1, 72.05, 3, 1, 0.3, 120 + i); f.box(a - 0.5, b + 0.5, 62.85, 63, 0, 0.22, M.trim); f.box(a - 0.28, a, 63, 67.9, 0, 0.07, M.trim); f.box(b, b + 0.28, 63, 67.9, 0, 0.07, M.trim); f.box(a - 0.28, b + 0.28, 67.6, 67.9, 0, 0.09, M.trim); }); pane(f, ...D[0], 57.75, 59.6, 2, 1, 0.3, 130);
    for (const x of [0.5, 5.7, 10.8, 15.85, L - 1.25]) pilaster(f, x, x + 1.15);
    bands(f, 0, L, 1); f.quad([0, 54, 0], [0, 54, off], [0, 74, off], [0, 74, 0], M.stone, [-1, 0, 0]);
    // living rock under the wall
    for (let i = 0; i < 9; i++) { const x = 0.9 + i * 1.75, w = 1.1 + hash(i, 3) * 0.35, [gx, , gz] = f.world(x, 0, 0.4), y = ground.at(gx, gz), tall = 0.5 + hash(i, 4) * 0.45, N = f.fine ? 9 : 4, m = f.fine ? 6 : 3, P = (u, v) => { const a = Math.PI * v, r = Math.sin(a); return [x + (u * 2 - 1) * w * (0.55 + 0.45 * r) * (1 + rough(u * 3, v * 3, i, 0.8) * 0.3), y - 0.15 + (tall + 0.15) * Math.sin(a * 0.5) * (1 + rough(u * 4, v * 2, i, 0.7) * 0.35) * (1 - Math.pow(Math.abs(u * 2 - 1), 4)), 0.62 * Math.cos(a * 0.5) * (1 - Math.pow(Math.abs(u * 2 - 1), 3)) + rough(u * 3, v * 3, i + 9, 0.8) * 0.14]; }; for (let a = 0; a < N; a++) for (let b = 0; b < m; b++) f.quad(P(a / N, b / m), P((a + 1) / N, b / m), P((a + 1) / N, (b + 1) / m), P(a / N, (b + 1) / m), S.rock, [0, 0.6, 1]); }
  }
  // ---- the far end, plain, and the roofs
  for (const [a, b] of [[SC, ED], [ED, EE], [EE, EF], [EF, NA]]) { const f = k.front(a, b); face(f, 0, f.len, 55.5, 62, M.stone); face(f, 0, f.len, 62, 73.5, M.stone); bands(f, 0, f.len, 1); }
  k.flat([RE, ...ARC, SB, [346.8, -19.3]], 74.6, M.roof); k.flat([SB, SC, ED, EE, EF, NA, [344.6, -28.4], [348.5, -21]], 73.8, M.roof); k.flat([K, [344.6, -28.4], [348.5, -21], RE], 73, M.roof);
  const t = k.front([351.6, -20.6], [345.2, -17.2]), D = t.len; for (const [a, b, c, d] of [[0, D, 0, 1], [0, D, -8.4, -1]]) t.quad([a, 74.4, c], [b, 74.4, c], [b, 76.6, c - d * 0.5], [a, 76.6, c - d * 0.5], M.zinc, [0, 0.2, d]); for (const [x, w] of [[0, -1], [D, 1]]) t.quad([x, 74.4, 0], [x, 74.4, -8.4], [x - w * 0.4, 76.6, -7.9], [x - w * 0.4, 76.6, -0.5], M.zinc, [w, 0.2, 0]); t.quad([0.4, 76.6, -0.5], [D - 0.4, 76.6, -0.5], [D - 0.4, 76.6, -7.9], [0.4, 76.6, -7.9], M.zinc, [0, 1, 0]);
}

function pilaster(f, a, b) { f.box(a - 0.1, b + 0.1, 62.2, 62.75, 0, 0.3, M.trim); f.box(a, b, 62.75, 68.3, 0, 0.2, M.stone); f.box(a - 0.06, b + 0.06, 68.1, 68.22, 0, 0.25, M.trim); f.box(a - 0.14, b + 0.14, 68.38, 68.8, 0, 0.36, M.trim); f.box(a - 0.05, b + 0.05, 68.22, 68.38, 0, 0.27, M.trim); }

// ---------------------------------------------------------------- the painted wall
const paint = (t, wear = 0.15) => skin({ m: 'stucco_smooth', t, wear });
const P = { wall: skin({ m: 'stucco_old', t: [222, 194, 168], wear: 0.3 }), ring: paint([204, 150, 116]), banner: paint([230, 196, 170]), pale: paint([226, 192, 166]), mid: paint([206, 164, 136]), dark: paint([170, 124, 100]), deep: paint([140, 98, 82]), grey: skin({ m: 'stucco_old', t: [166, 160, 156], wear: 0.4 }), foot: skin({ m: 'stucco_old', t: [192, 138, 114], wear: 0.4 }) };

/** The blind side of the house in Baixada de la Peixateria: the circus as it was, and the sign of the World Heritage. x from the street, heights over the sea. */
export function mural(k) {
  const f = k.front([234.7, 9.9], [249, 24]), o = 0.16, ink = [140, 92, 72];
  f.plate([[0, 49.2], [19.6, 49.2], [19.6, 58], [17.1, 58], [17.1, 67.5], [15.4, 68], [8.6, 69.2], [7.8, 68.4], [5, 67.6], [1, 66], [0, 66.2]], o, P.wall, 0.4);
  let level = o; const shape = (ring, s) => { level += 0.0025; f.plate(ring, level, s); }, strip = (line, w, s) => { level += 0.0025; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2]; f.quad([a[0] - n[0], a[1] - n[1], level], [b[0] - n[0], b[1] - n[1], level], [b[0] + n[0], b[1] + n[1], level], [a[0] + n[0], a[1] + n[1], level], s, [0, 0, 1]); } };
  const letter = (c, x, h, tall, turn = 0, tone = ink) => { const e = Math.cos(turn), g = Math.sin(turn), at = (u, v) => f.world(x + u * e - v * g, h + u * g + v * e, level + 0.006); f.yard.words.push({ words: c, font: 'sans', ink: tone, box: [-tall, tall, -tall / 2, tall / 2], at, n: f.turn(0, 0, 1) }); };
  const arc = (cx, cy, r, a, b, n = 24, flat = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r * flat]; });
  // sign: a ring and in it the square on its corner, both cut by the banner
  const cx = 1.4, cy = 59.35, lim = (r) => Math.acos(0.68 / r); shape([...arc(cx, cy, 5.25, -lim(5.25), lim(5.25), 40), ...arc(cx, cy, 4.2, lim(4.2), -lim(4.2), 40)], P.ring);
  shape([[2.08, 62.05], [4.85, 59.25], [2.08, 56.35], [2.08, 57.75], [3.5, 59.25], [2.08, 60.65]], P.ring);
  shape([[0.7, 53.75], [2.08, 53.8], [2.08, 66.3], [0.7, 66]], P.banner);
  [...'CIRC ROMÀ'].forEach((c, i) => { if (c !== ' ') letter(c, 1.38, 64.85 - i * 0.57, 0.62); }); letter('(s. I dC)', 1.4, 59.3, 0.42);
  [...'MUNDIAL'].forEach((c, i) => { const t = 1.2 - i * 0.115; letter(c, cx + Math.cos(t) * 5.95, cy + Math.sin(t) * 5.95, 0.72, t - Math.PI / 2, [164, 104, 78]); });
  [...'PATRIMOINE MONDIAL'].forEach((c, i) => { const t = -1.42 + i * 0.105; if (c !== ' ') letter(c, cx + Math.cos(t) * 5.95, cy + Math.sin(t) * 5.95, 0.68, t + Math.PI / 2, [164, 104, 78]); });
  shape([[1.22, 56.9], [1.5, 57.05], [1.72, 56.8], [1.6, 56.4], [1.42, 56.3]], P.deep); shape([[1.2, 54.75], [1.7, 54.75], [1.7, 54.35], [1.45, 54.1], [1.2, 54.35]], P.mid);
  // the house of the start gates with its two rows of columns
  shape([[5.9, 65.75], [6.7, 66.55], [10.4, 64.4], [12.1, 64.2], [12.1, 62.45], [7.6, 61.95], [7.6, 63], [9.1, 63.25], [5.95, 65.4]], P.mid); shape([[6.35, 65.75], [6.9, 66.4], [10.35, 64.35], [9.9, 63.6]], P.pale); shape([[5.9, 65.75], [6.35, 65.8], [9.95, 63.62], [9.1, 63.25], [5.95, 65.4]], P.dark);
  if (f.fine) { for (let i = 0; i < 22; i++) { const t = i / 22, x = 6 + 3.5 * t, h = 65.65 - 2.1 * t; strip([[x, h], [x, h - 0.36]], 0.06, P.pale); } for (let i = 0; i < 13; i++) { const t = i / 13; shape([[6.95 + 3 * t, 66 - 1.85 * t], [7.05 + 3 * t, 65.94 - 1.85 * t], [7.05 + 3 * t, 65.74 - 1.85 * t], [6.95 + 3 * t, 65.8 - 1.85 * t]], P.deep); } }
  strip([[6.7, 66.55], [10.4, 64.4], [12.1, 64.2]], 0.07, P.dark); strip([[9.95, 63.62], [10.4, 64.4]], 0.05, P.dark); shape([[10.7, 62.4], [10.95, 62.42], [10.95, 62.85], [10.82, 62.95], [10.7, 62.85]], P.deep); for (const [x, h] of [[8, 62.6], [8.95, 62.7], [11.75, 62.9]]) shape([[x - 0.09, h - 0.1], [x + 0.09, h - 0.1], [x + 0.09, h + 0.1], [x - 0.09, h + 0.1]], P.deep);
  // the head: terrace, outer wall, the bent rows of seats, arches below
  shape([[7.6, 61.9], [11.7, 62.25], [12.75, 59.55], [15, 58.1], [8.3, 57.85], [9.95, 58.4], [10.55, 59], [10.6, 59.7], [10.1, 60.2], [9.2, 60.9], [7.7, 61.4]], P.pale);
  strip([[7.6, 61.95], [11.8, 62.3]], 0.07, P.dark); strip([[11.8, 62.4], [12.55, 59.75], [15.3, 58.1]], 0.16, P.dark); strip([[12.05, 62.4], [12.85, 59.85], [15.4, 58.25]], 0.1, P.pale);
  for (let i = 0; i < 6; i++) { strip(arc(7.3, 58.3, 2.45 + i * 0.24, 1.42, 0.72, 14, 1.02), 0.1, i % 2 ? P.dark : P.mid); strip(arc(8.95, 58.9, 1.05 + i * 0.17, 0.85, -0.75, 14, 1), 0.085, i % 2 ? P.dark : P.mid); }
  shape([[9.9, 60.55], [10.6, 60.6], [11.4, 60.35], [10.2, 60.25], [10.1, 59.75], [9.92, 59.75]], P.deep); for (const [x, h] of [[11.45, 61.95], [12.65, 58.75]]) shape([[x - 0.3, h + 0.12], [x + 0.2, h + 0.16], [x + 0.45, h - 0.14], [x - 0.08, h - 0.16]], P.deep);
  shape([[8.4, 57.35], [14.6, 58.15], [15.4, 58.2], [15.4, 56.95], [14.7, 57.2], [9.6, 56.3], [8.75, 56.5]], P.mid); strip([[8.3, 57.65], [14.6, 58.3], [15.4, 58.2]], 0.06, P.dark);
  for (let i = 0; i < 11; i++) { const t = i / 11, x = 8.95 + 5.5 * t, h = 56.42 + 0.78 * t; shape([[x, h], [x + 0.36, h + 0.05], [x + 0.36, h + 0.45], [x + 0.25, h + 0.62], [x + 0.1, h + 0.6], [x, h + 0.42]], P.deep); }
  shape([[14.7, 57.2], [15.4, 56.95], [15.4, 58.2], [14.7, 58.1]], P.dark);
  // the foot: red below, the plaster fallen, a walled door, and two old buttresses
  shape([[2.1, 49.3], [19.5, 49.3], [19.5, 52.9], [15, 52.6], [8, 52.2], [2.1, 52]], P.foot);
  for (const [x0, x1, h] of [[0.3, 4.4, 53.2], [5.2, 10.6, 53.3]]) { const n = f.fine ? 18 : 5; shape([[x0, 50.5], [x1, 50.5], ...Array.from({ length: n + 1 }, (_, i) => [x1 - (x1 - x0) * i / n, h + rough(i * 0.8, x0, 0, 0.9) * 1.1 - Math.pow(Math.abs(i / n * 2 - 1), 4)])], P.grey); }
  shape([[8.4, 53], [10.6, 53], [10.6, 54], [8.4, 54]], P.ring); shape([[9.05, 51], [9.85, 51], [9.85, 53.1], [9.6, 53.7], [9.3, 53.7], [9.05, 53.1]], S.core);
  for (const [x, w, h] of [[4.45, 0.55, 55.1], [15.2, 0.7, 55.6]]) { f.quad([x, 49.5, 1], [x + w, 49.5, 1], [x + w, h, 0.16], [x, h, 0.16], P.wall, [0, 0.3, 1]); f.tri([x, 49.5, 1], [x, 49.5, 0.1], [x, h, 0.16], P.foot, [-1, 0, 0]); f.tri([x + w, 49.5, 1], [x + w, 49.5, 0.1], [x + w, h, 0.16], P.foot, [1, 0, 0]); }
  f.quad([19.6, 49.2, o], [19.6, 49.2, -1], [19.6, 58, -1], [19.6, 58, o], P.wall, [1, 0, 0]);
}
