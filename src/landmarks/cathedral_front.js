import { SKIN, arc, centre, circle, hash } from './cathedral_kit.js';

/**
 * The west front. Measured in seven panoramas of the square (points agree within 0.1 to 0.2 m): widths, heights and depths of the walls, piers, spires, rose,
 * gable and doors. Read by eye in photographs: mouldings, tracery, figures. x is from the middle of the great door, o from the wall of the rose.
 */
const { pale, paleSmooth, cream, creamSmooth, warm, portal, jamb, carved, glass, glassDark, dark, door, iron } = SKIN;
const SPRING = 6.9, IN = 2.95, OUT = 6.6, C = centre(OUT, 9), R = IN + C, BACK = -1.55, FACE = 1.8;
const ROSE = [-0.1, 20.8];
const xh = (l) => l.map((p) => [p[0], p[1]]);
const slope = (x) => 28.5 + (5.2 - Math.abs(x)) * 1.95;   // the edge of the gable that was never closed

const middle = (k) => shifted(k.wall([-3.2 + 0.016 * 24, -3.45 - 24], [-3.2 - 0.016 * 24, -3.45 + 24]), 24);   // the front stands a little askew to the nave
/** Rose, gable and towers. */
export function crown(k) { const g = middle(k); rose(k, g); top(k, g); for (const e of [-1, 1]) tower(k, g, e); }
/** The great door with its piers. */
export function portalOf(k) { const g = middle(k); arches(k, g); tympanum(k, g); leaves(k, g); for (const e of [-1, 1]) { jambs(k, g, e); pier(k, g, e); } }
export function wings(k) { const g = middle(k); for (const e of [-1, 1]) wing(k, g, e); }
/** The same wall with x counted from its middle. */
function shifted(f, X) { const g = Object.create(f); g.left = [f.left[0] + f.X[0] * X, f.left[1] + f.X[1] * X]; return g; }

function rose(k, f) {
  const [cx, ch] = ROSE, RG = 3.9, n = k.fine ? 48 : 20;
  // the wall, open where the wheel is; behind the gable of the door it is never seen
  const line = [[-6.6, 13.2], [-5, 13.2], [-4, 14], [4, 14], [5, 13.2], [6.6, 13.2], [6.6, slope(6.6)], [5.2, 28.5], [-5.2, 28.5], [-6.6, slope(6.6)]];
  f.plate(line, 0, pale, 0, [circle(cx, ch, 5.32, n)]);
  k.round(f, cx, ch, RG, [[0, -0.95], [0, -0.7], [0.12, -0.62], [0.2, -0.7], [0.34, -0.66], [0.4, -0.48], [0.52, -0.42], [0.62, -0.5], [0.78, -0.4], [0.84, -0.2], [0.98, -0.16], [1.1, -0.24], [1.22, -0.12], [1.28, 0.1], [1.42, 0.13], [1.52, 0]], (j) => (j < 11 ? carved : paleSmooth), 48);
  f.plate(circle(cx, ch, RG + 0.02, n), -0.92, glass);
  const o = -0.66, at = (r, t) => [cx + r * Math.cos(t), ch + r * Math.sin(t)], T = Math.PI * 2, B = (l, w = 0.13, c = false, q = o) => k.bar(f, l, w, q, 0.16, carved, c), N = 12;
  B(circle(cx, ch, 0.78, k.fine ? 28 : 12), 0.2, true); B(circle(cx, ch, RG - 0.05, n), 0.16, true);
  if (k.fine) for (let i = 0; i < 6; i++) B(circle(...at(0.4, i / 6 * T), 0.27, 8), 0.05, true, o - 0.05);
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * T, w = T / N / 2;
    // twelve great leaves: two bars part at the hub, bow out and meet again in a point
    for (const e of [-1, 1]) B([[0.78, 0.98], [1.5, 0.95], [2.2, 0.93], [2.55, 0.86], [2.85, 0.66], [3.1, 0.34], [3.3, 0]].map(([r, q]) => at(r, a + e * w * q)), 0.12);
    B(circle(...at(2.42, a), 0.42, k.fine ? 14 : 8), 0.1, true);
    // outside of them twice as many small arches, their points between
    for (const e of [-1, 1]) { const m = a + e * w * 0.5; for (const s of [-1, 1]) B([[RG - 0.05, 0.5], [3.55, 0.47], [3.25, 0.3], [3.05, 0]].map(([r, q]) => at(r, m + s * w * q)), 0.1); }
    if (!k.fine) continue;
    for (const [r, q] of [[0.1, 0], [0.1, 1], [0.1, 2], [0.1, 3]]) B(circle(...at(2.42 + Math.cos(a + q * T / 4) * 0, a), 0.001 + r, 4), 0.03, true, o - 0.08);
    B([at(0.8, a), at(1.25, a), at(1.98, a)], 0.09);
    for (const e of [-1, 1]) { B([[1.12, 0], [1.02, 0.28], [1.02, 0.6], [1.14, 0.9]].map(([r, q]) => at(r + 0.12, a + e * w * q)), 0.07, false, o - 0.03); B([[1.98, 0], [2.02, 0.28], [1.94, 0.58], [1.8, 0.86]].map(([r, q]) => at(r - 0.05, a + e * w * q)), 0.07, false, o - 0.03); }
    for (const e of [-1, 1]) { const m = at(3.5, a + e * w * 0.5); for (let j = 0; j < 3; j++) B(circle(m[0] + Math.cos(a + e * w * 0.5 + j / 3 * T) * 0.17, m[1] + Math.sin(a + e * w * 0.5 + j / 3 * T) * 0.17, 0.13, 6), 0.035, true, o - 0.08); }
    for (let j = 0; j < 5; j++) { const m = at(2.42, a), b = a + j / 5 * T; B(circle(m[0] + Math.cos(b) * 0.2, m[1] + Math.sin(b) * 0.2, 0.13, 6), 0.035, true, o - 0.08); }
  }
  k.knob(f, cx, ch + 5.42, 0.18, 0.26, paleSmooth);
}

/** The gable left unfinished: a cornice, and two stumps with a window each. */
function top(k, f) {
  f.box(-5.3, 5.3, 28.42, 28.66, -1, 0.24, paleSmooth);
  for (const e of [-1, 1]) {
    const E = (l) => l.map(([x, h]) => [x * e, h]), shape = E([[1.1, 28.6], [5.15, 28.6], [3.5, 31.85], [3.35, 32.2], [1.1, 32.25]]), win = E([[1.85, 28.75], [3.35, 28.75], [3.35, 30.95], [1.85, 30.95]]);
    f.plate(shape, 0, pale, 0, [win]); f.plate(shape, -0.95, pale, 0, [win]);
    for (const l of [shape, win]) l.forEach((p, i) => { const q = l[(i + 1) % l.length], m = l === shape ? 1 : -1, c = [2.6 * e, 30]; f.quad([...p, 0], [...q, 0], [...q, -0.95], [...p, -0.95], pale, [((p[0] + q[0]) / 2 - c[0]) * m, ((p[1] + q[1]) / 2 - c[1]) * m, 0]); });
    // two lights within the frame
    for (const x of [1.95, 2.6, 3.25]) k.bar(f, [[x * e, 28.75], [x * e, 30.85]], 0.12, -0.4, 0.1, paleSmooth);
    f.plate(E([[1.85, 30.6], [3.35, 30.6], [3.35, 30.95], [1.85, 30.95]]), -0.45, paleSmooth);
    for (const x of [2.275, 2.925]) k.bar(f, xh(arc(x * e, 30.15, 0.42, 0.12, 4)), 0.09, -0.4, 0.1, paleSmooth);
    for (const [x, h] of [[1.6, 30.9], [3.55, 30.75], [4.15, 29.6]]) f.box(x * e - 0.05, x * e + 0.05, h, h + 0.32, 0, 0.004, dark);
    // the great window that was to stand between them: its mouldings run up the inner edge
    for (const [x, r] of [[1.14, 0.07], [1.3, 0.05], [1.45, 0.07]]) k.shaft(f, x * e, 0.02, r, 28.66, 32.2, paleSmooth);
    k.bar(f, [[6.55 * e, slope(6.55) + 0.05], [3.45 * e, 31.98]], 0.22, 0.14, 0.12, paleSmooth);
    k.leaves(f, [6.4 * e, slope(6.4) + 0.2, 0.05], [3.5 * e, 32, 0.05], 17, 0.17, paleSmooth);
    // passage beside the gable of the door
    f.box(5.65 * e - 0.42, 5.65 * e + 0.42, 14.15, 15.35, 0, 0.006, dark);
  }
}

/** The corner towers, each with a buttress before it. */
function tower(k, f, e) {
  const span = (a, b) => (e > 0 ? [a, b] : [-b, -a]), box = (a, b, h0, h1, o0, o1, s) => f.box(...span(a, b), h0, h1, o0, o1, s);
  box(6.6, 10.42, -1, 25.9, -4, 0.62, pale); box(6.72, 9.08, -1, 26.5, 0, 2, pale);
  k.frieze(f, ...span(6.72, 9.08), 24.75, 26.2, paleSmooth, 3); 
  const outer = Object.create(f); outer.left = [f.left[0] + f.O[0] * 0.62, f.left[1] + f.O[1] * 0.62];
  const near = Object.create(f); near.left = [f.left[0] + f.O[0] * 2, f.left[1] + f.O[1] * 2];
  k.frieze(near, ...span(6.72, 9.08), 24.9, 26.55, paleSmooth, 3); k.frieze(outer, ...span(9.2, 10.42), 24.5, 25.9, paleSmooth, 2);
  // the sides of the buttress and of the tower
  const side = (x, o0, o1) => (e > 0 ? k.on(f, [x, o1], [x, o0]) : k.on(f, [-x, o0], [-x, o1])), into = (x, o0, o1) => (e > 0 ? k.on(f, [x, o0], [x, o1]) : k.on(f, [-x, o1], [-x, o0]));
  k.frieze(side(9.08, 0.62, 2), 0, 1.38, 24.9, 26.55, paleSmooth, 2); k.frieze(into(6.72, 0, 2), 0, 2, 24.9, 26.55, paleSmooth, 3); k.frieze(side(10.42, -4, 0.62), 0, 4.62, 24.5, 25.9, paleSmooth, 6);
  box(6.5, 10.55, 26.2, 26.45, -4, 0.8, paleSmooth);
  if (e < 0) { k.taper(f, [-9.0, -6.8, -0.4, 1.9], [-8.75, -7.05, -0.2, 1.65], 26.85, 28.3, pale); for (const x of [[-9, -8.75], [-6.8, -7.05]]) k.leaves(f, [x[0], 26.9, 1.9], [x[1], 28.4, 1.65], 5, 0.13, paleSmooth); } else { box(6.8, 9.0, 26.85, 27.15, -0.4, 1.9, paleSmooth); box(6.95, 8.85, 27.15, 27.35, -0.3, 1.7, paleSmooth); }
  k.saints.push(...[[7.9 * e, 25.6, 2.1, 0], [10.4 * e, 24.2, 0.1, e * Math.PI / 2]].map(([x, h, o, t]) => ({ name: 'gargoyle', at: f.world(x, h, o), turn: Math.atan2(f.O[0], f.O[1]) + t, scale: 1.05 })));
  // new white stone toothed into the old wall beside it
  if (k.fine) for (let i = 0; i < 24; i++) { const h = 0.6 + i * 0.6, w = h > 8 && h < 13 ? 0.02 : 0.25 + 1.5 * hash(i, e) * (0.25 + 0.75 * Math.min(1, Math.max(0, (h - 6) / 7))); box(10.42, 10.42 + w, h, h + 0.6, 0, 0.408, pale); }
}

function arches(k, f) {
  // five orders of rolls and hollows; every one starts where the last ends
  const D = (OUT - IN) / 5, P = (FACE - BACK) / 5, profile = [[0, BACK - 0.6]];
  for (let i = 0; i < 5; i++) {
    const d = i * D, o = BACK + i * P;
    profile.push(...(k.fine ? [[0, 0], [0, 0.12], [0.05, 0.22], [0.13, 0.25], [0.21, 0.21], [0.24, 0.13], [0.33, 0.13], [0.35, 0.3], [0.41, 0.38], [0.48, 0.36], [0.52, 0.46], [0.56, 0.6], [0.64, 0.66]] : [[0, 0], [0.1, 0.24], [0.35, 0.18], [0.5, 0.45]]).map(([a, b]) => [d + a, o + b]));
  }
  profile.push([OUT - IN, FACE]);
  k.arch(f, 0, SPRING, R, C, profile, portal, 16);
  // the wall about it, up to its coping
  const roof = (x) => 17 - Math.abs(x) * 0.53, line = arc(0, SPRING, R + OUT - IN, C, k.fine ? 16 : 6);
  for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]]; if (Math.abs(a[0] - b[0]) > 1e-3) f.quad([a[0], a[1], FACE], [b[0], b[1], FACE], [b[0], roof(b[0]), FACE], [a[0], roof(a[0]), FACE], pale, [0, 0, 1]); }
  for (const e of [-1, 1]) {
    f.quad([e * OUT, SPRING, FACE], [e * 7.1, SPRING, FACE], [e * 7.1, roof(7.1), FACE], [e * OUT, roof(OUT), FACE], pale, [0, 0, 1]);
    const at = (x, h, o) => [x * e, roof(x) + h, o];
    f.quad(at(0, 0.32, FACE + 0.14), at(7.1, 0.32, FACE + 0.14), at(7.1, 0.42, 0), at(0, 0.42, 0), paleSmooth, [e * 0.3, 1, 0]); f.quad(at(0, 0.32, FACE + 0.14), at(7.1, 0.32, FACE + 0.14), at(7.1, 0.2, FACE + 0.14), at(0, 0.2, FACE + 0.14), paleSmooth, [0, 0, 1]); f.quad(at(0, 0.2, FACE + 0.14), at(7.1, 0.2, FACE + 0.14), at(7.1, 0.02, FACE), at(0, 0.02, FACE), paleSmooth, [0, -1, 0.7]);
  }
  k.arch(f, 0, SPRING, R + OUT - IN, C, [[0.02, FACE], [0.04, FACE + 0.1], [0.14, FACE + 0.12], [0.2, FACE]], paleSmooth, 16);
  // the cross on the point
  const c = FACE + 0.02, h = 17.4, K = (x0, x1, h0, h1) => k.block(f, x0, x1, h + h0, h + h1, c - 0.2, c, paleSmooth);
  K(-0.17, 0.17, -0.1, 0.35); K(-0.09, 0.09, 0.35, 1.95); K(-0.5, 0.5, 1.2, 1.42); for (const [x, y] of [[-0.52, 1.31], [0.52, 1.31], [0, 2]]) k.knob(f, x, h + y, c - 0.1, 0.17, paleSmooth);
  if (k.fine) k.bar(f, circle(0, h + 1.31, 0.3, 12), 0.09, c + 0.01, 0.06, paleSmooth, true);
  // what carries the mouldings: a band over the heads of the apostles, closing the splay from above
}

/** One side of the door: a plinth of blind arches, four apostles between slender shafts, canopies over them. */
function jambs(k, f, e) {
  const side = (a, b) => (e > 0 ? k.on(f, a, b) : k.on(f, [-b[0], b[1]], [-a[0], a[1]]));   // a is the inner end
  const J = side([IN, BACK], [OUT, FACE]), L = J.len, at = (t) => (e > 0 ? t : L - t);
  k.face(J, 0, L, 3.3, SPRING, jamb, [], -0.12); J.quad([0, SPRING, -0.12], [L, SPRING, -0.12], [L, SPRING, 0.12], [0, SPRING, 0.12], portal, [0, -1, 0]);
  const pitch = (L - 0.55) / 4, WHO = e < 0 ? ['book', 'hem', 'peter', 'john'] : ['peter', 'book2', 'paul', 'hem'];
  for (let i = 0; i < 5; i++) for (const [q, r, o] of [[0, 0.075, 0.12], [-0.13, 0.05, 0.02], [0.13, 0.05, 0.02]]) { const x = at(0.12 + i * pitch + q); if (x > 0.02 && x < L - 0.02) k.shaft(J, x, o, r, 3.62, SPRING, jamb, { base: 0.42, cap: q ? 0.2 : 0.34 }); }
  for (let i = 0; i < 4; i++) { const x = at(0.12 + (i + 0.5) * pitch); pedestal(k, J, x, 3.55, 0.12); k.stand(WHO[i], J, x, 3.86, 0.16, 1.29); canopy(k, J, x, 6.02, 0.98, -0.1, 0.62, 0.86); }
  // plinth
  const A = [3.12, -1.0], B = [6.12, 2.4], D = [6.43, 3.68], M = side(A, B), N = side(B, D);
  arcade(k, M, 7); arcade(k, N, 3);
  ledge(k, M, J, 0.75); f.quad(...[[A[0], A[1]], [B[0], B[1]], [OUT, FACE], [IN, BACK]].map(([x, o], i) => [x * e, i < 2 ? 3.42 : 3.62, o]), paleSmooth, [0, 1, 0]);
  f.quad(...[[B[0], B[1]], [D[0], D[1]], [6.9, 3.0], [OUT, FACE]].map(([x, o], i) => [x * e, i < 2 ? 3.42 : 3.62, o]), paleSmooth, [0, 1, 0]);
  // the post of the door with small angels one over the other
  const P = side([2.9, BACK - 0.3], [3.2, -0.95]);
  k.face(P, 0, P.len, 0, SPRING, jamb);
  if (k.fine) for (let i = 0; i < 4; i++) { const h = 3.6 + i * 0.68; k.stand('risen', P, P.len / 2, h, 0.05, 0.3); k.knob(P, P.len / 2, h + 0.62, 0.08, 0.1, carved); P.box(P.len / 2 - 0.1, P.len / 2 + 0.1, h - 0.06, h, 0, 0.14, carved); }
}

/** The block a figure stands on. */
function pedestal(k, f, x, h, o) { k.shaft(f, x, o + 0.08, 0.27, h, h + 0.31, paleSmooth, { cap: 0.2, n: 6 }); }

/** The top of the plinth, thrown forward. */
function ledge(k, f) { f.profile([[0, 3.5], [0.1, 3.42], [0.12, 3.34], [0.04, 3.26], [0, 3.2]], -0.05, f.len + 0.05, creamSmooth); }

/** Blind arches on thin shafts, over a panelled foot. */
function arcade(k, f, n) {
  const L = f.len, w = L / n;
  k.face(f, 0, L, 0.95, 3.3, cream); f.profile([[0, 1.02], [0.1, 0.96], [0.1, 0.9], [0.03, 0.82]], -0.03, L + 0.03, creamSmooth); k.face(f, -0.03, L + 0.03, 0.42, 0.95, cream, [], 0.03); f.profile([[0.03, 0.44], [0.16, 0.38], [0.16, -1]], -0.1, L + 0.1, cream);
  f.box(0, L, 3.05, 3.3, 0, 0.06, creamSmooth);
  if (!k.fine) { for (let i = 0; i <= n; i++) f.box(i * w - 0.05, i * w + 0.05, 1, 3.05, 0, 0.09, creamSmooth); return; }
  for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.04, Math.max(0.04, i * w)); for (const q of i && i < n ? [-0.045, 0.045] : [0]) k.shaft(f, x + q, 0.05, 0.032, 1.02, 2.36, creamSmooth, { base: 0.16, cap: 0.14, n: 6 }); f.box(x - 0.05, x + 0.05, 0.42, 1, 0.03, 0.1, creamSmooth); }
  for (let i = 0; i < n; i++) {
    const m = (i + 0.5) * w, g = w / 2 - 0.05;
    k.bar(f, xh(arc(m, 2.36, g * 1.55, g * 0.55, 6)), 0.1, 0.1, 0.1, creamSmooth);
    for (const e of [-1, 1]) k.bar(f, [[m + e * g * 0.92, 2.42], [m + e * g * 0.45, 2.52], [m + e * g * 0.4, 2.66], [m + e * g * 0.2, 2.84], [m, 2.98]], 0.055, 0.06, 0.06, creamSmooth);
  }
}

/** A hood of three gablets on small pendants over a figure. */
function canopy(k, f, x, h, w, o0, deep, tall) {
  const p = [[x - w / 2, o0], [x - w * 0.27, o0 + deep], [x + w * 0.27, o0 + deep], [x + w / 2, o0]], top = h + tall;
  for (let i = 0; i < 3; i++) {
    const g = k.on(f, p[i], p[i + 1]), L = g.len, m = L / 2, a = m - 0.04;
    if (!k.fine) { k.face(g, 0, L, h + 0.2, top, carved); continue; }
    const line = arc(m, h + 0.12, a * 1.4, a * 0.4, 5);
    g.plate([[L, h + 0.12], [L, top], [0, top], [0, h + 0.12], ...xh(line).reverse()], 0, carved); k.sweep(g, [line, line], [[0, -0.09], [0, 0]], carved);
    const tip = top + 0.06; k.bar(g, [[0.02, h + 0.24], [m, tip], [L - 0.02, h + 0.24]], 0.07, 0.07, 0.07, carved); k.knob(g, m, tip + 0.03, 0.05, 0.07, carved);
    for (const e of [-1, 1]) k.leaves(g, [m + e * m, h + 0.3, 0.05], [m, tip, 0.05], 3, 0.045, carved);
    for (const q of [m - 0.1, m + 0.1]) g.box(q - 0.02, q + 0.02, h + tall * 0.55, top, 0, 0.03, carved);
  }
  for (const [a, o] of p) if (k.fine) { k.taper(f, [a - 0.05, a + 0.05, o - 0.04, o + 0.06], [a - 0.01, a + 0.01, o, o + 0.02], h + tall * 0.45, top + 0.12, carved); f.box(a - 0.05, a + 0.05, h, h + tall * 0.45, o - 0.04, o + 0.06, carved); k.knob(f, a, h - 0.03, o + 0.01, 0.075, carved); }
  const ring = [...p]; for (let i = 1; i + 1 < ring.length; i++) { f.tri([ring[0][0], top, ring[0][1]], [ring[i][0], top, ring[i][1]], [ring[i + 1][0], top, ring[i + 1][1]], carved, [0, 1, 0]); f.tri([ring[0][0], h + tall * 0.62, ring[0][1]], [ring[i][0], h + tall * 0.62, ring[i][1]], [ring[i + 1][0], h + tall * 0.62, ring[i + 1][1]], carved, [0, -1, 0]); }
}

/** The piers beside the door: prophets on three sides, a panelled shaft and a tall spire. */
function pier(k, f, e) {
  const span = (a, b) => (e > 0 ? [a, b] : [-b, -a]), A = 6.43, B = 9.05, F = 3.72;
  const front = k.on(f, [span(A, B)[0], F], [span(A, B)[1], F]), side = (x, o0, o1) => (e > 0 ? k.on(f, [x, o1], [x, o0]) : k.on(f, [-x, o0], [-x, o1])), into = (x, o0, o1) => (e > 0 ? k.on(f, [x, o0], [x, o1]) : k.on(f, [-x, o1], [-x, o0]));
  const out = side(B, 0.4, F);
  arcade(k, front, 4); ledge(k, front); arcade(k, out, 5); ledge(k, out);
  const lid = (x0, x1, o0, o1, y0, y1, g) => { const [a, b] = span(x0, x1); f.quad([a, y0, o1], [b, y0, o1], [b - g, y1, o1 - g], [a + g, y1, o1 - g], paleSmooth, [0, 1, 0.4]); f.quad([a, y0, o0], [a, y0, o1], [a + g, y1, o1 - g], [a + g, y1, o0], paleSmooth, [-0.4, 1, 0]); f.quad([b, y0, o0], [b, y0, o1], [b - g, y1, o1 - g], [b - g, y1, o0], paleSmooth, [0.4, 1, 0]); f.quad([a + g, y1, o0], [b - g, y1, o0], [b - g, y1, o1 - g], [a + g, y1, o1 - g], paleSmooth, [0, 1, 0]); };
  lid(A - 0.05, B + 0.05, 0, F + 0.05, 3.42, 3.66, 0.7);
  f.box(...span(7.08, 8.45), 3.4, 7, 0, 2.95, jamb);
  // who stands on it: four before, two to the door, two on the outer side
  const LINE = e < 0 ? ['scroll', 'king', 'scroll2', 'moses'] : ['moses', 'scroll2', 'king', 'scroll'];
  LINE.forEach((name, i) => { const x = (i + 0.5) / 4 * (B - A + 0.3) - 0.15; pedestal(k, front, x, 3.52, -0.5); k.stand(name, front, x, 3.83, -0.44, 1.36); canopy(k, front, x, 6.12, 0.7, -0.62, 0.62, 0.95); });
  const inner = into(A, 1.9, F), oi = [0.38, 1.0], IN2 = e < 0 ? ['hem', 'book'] : ['book', 'hem'];
  oi.forEach((t, i) => { const x = e > 0 ? t : inner.len - t; pedestal(k, inner, x, 3.52, -0.5); k.stand(IN2[i], inner, x, 3.83, -0.46, 1.33); canopy(k, inner, x, 6.12, 0.66, -0.62, 0.56, 0.95); });
  [0.95, 1.75].forEach((t, i) => { const x = e > 0 ? t : out.len - t; pedestal(k, out, x, 3.52, -0.5); k.stand(['scroll2', 'king'][i], out, x, 3.83, -0.46, 1.33); canopy(k, out, x, 6.12, 0.7, -0.62, 0.58, 0.95); });
  if (k.fine) { const y = 6.75; f.box(...span(A - 0.02, B + 0.02), y, 7.08, 0, F + 0.02, carved); }
  lid(A - 0.16, B + 0.16, 0, F + 0.2, 7.05, 7.5, 0.55); f.box(...span(A - 0.16, B + 0.16), 6.97, 7.05, 0, F + 0.2, paleSmooth);
  // the shaft with its blind windows
  const a = 6.78, b = 8.74, q = 3.62, h1 = 11.75;
  for (const [g, n] of [[k.on(f, [span(a, b)[0], q], [span(a, b)[1], q]), 1], [into(a, FACE, q), 1], [side(b, 0.4, q), 2]]) {
    const L = g.len; k.face(g, 0, L, 7.2, h1, pale);
    for (let i = 0; i < n; i++) {
      const w = L / n, m = (i + 0.5) * w, r = w / 2 - 0.16, sp = h1 - 0.25 - r * 1.35, c = centre(r, r * 1.25);
      k.bar(g, xh(arc(m, sp, r + c, c, 7, 7.55)), 0.14, 0.14, 0.13, paleSmooth);
      if (!k.fine) continue;
      k.bar(g, [[m, 7.55], [m, sp - r * 0.2]], 0.1, 0.1, 0.1, paleSmooth); k.bar(g, circle(m, sp + r * 0.42, r * 0.5, 14), 0.08, 0.1, 0.08, paleSmooth, true);
      for (let j = 0; j < 6; j++) k.bar(g, circle(m + Math.cos(j / 6 * Math.PI * 2) * r * 0.27, sp + r * 0.42 + Math.sin(j / 6 * Math.PI * 2) * r * 0.27, r * 0.17, 6), 0.035, 0.08, 0.04, paleSmooth, true);
      for (const s of [-1, 1]) k.bar(g, xh(arc(m + s * r / 2, sp - r * 0.5, r * 0.72, r * 0.24, 5)), 0.07, 0.1, 0.08, paleSmooth);
    }
    k.shaft(g, 0.06, 0.02, 0.06, 7.5, h1, paleSmooth); k.shaft(g, L - 0.06, 0.02, 0.06, 7.5, h1, paleSmooth);
  }
  f.box(...span(a - 0.16, b + 0.16), h1, h1 + 0.22, 0, q + 0.16, paleSmooth);
  k.spire(f, [...span(a + 0.02, b - 0.02), 0.2, q], h1 + 0.2, [7.76 * e, 18.1, 2.7], pale, { n: 19, r: 0.15, bud: 0.2 });
  k.stand('gargoyle', f, 7.76 * e, 12.05, q, 0.85);
}

/** Over the door: friezes of the last day, the judge between two angels, and a fan of tracery. */
function tympanum(k, f) {
  const o = BACK - 0.08, foot = 7.86, half = 2.72, c = C, r = half + c;
  f.plate(xh(arc(0, SPRING, R, C, k.fine ? 14 : 6)).concat([]), o - 0.3, SKIN.milky);
  f.box(-IN, IN, 6.15, 6.9, -2, o + 0.02, jamb); f.profile([[0, 6.98], [0.16, 6.92], [0.16, 6.84], [0.04, 6.74]].map(([a, h]) => [a + o, h]), -2.86, 2.86, portal, false); f.box(-2.84, 2.84, 6.9, foot, -2, o - 0.05, carved); f.box(-IN, IN, 6.85, foot, -2, o - 0.27, carved);   // closes the frieze to the arch at both ends
  f.profile([[o - 0.05, foot + 0.06], [o + 0.12, foot], [o + 0.12, foot - 0.07], [o - 0.05, foot - 0.16]], -2.8, 2.8, carved, false);
  const line = xh(arc(0, foot, r, c, 12)).filter((p) => p[1] >= foot - 1e-6).map(([x, h]) => [x, Math.min(h, 11.95)]), B = (l, w = 0.11, cl = false) => k.bar(f, l, w, o - 0.02, 0.14, carved, cl);
  const inner = arc(0, SPRING, R - 0.1, C, 14).filter((p) => p[1] > foot); B(xh(inner), 0.18);
  const M = [0, 9.72], T = Math.PI * 2, at = (d, t) => [M[0] + d * Math.cos(t), M[1] + d * Math.sin(t)];
  B(circle(...M, 0.72, k.fine ? 24 : 10), 0.13, true);
  // petals round the wheel; the upper ones are longer and end in a small ring
  for (const [deg, long, wide] of [[90, 1.62, 0.36], [48, 1.44, 0.34], [132, 1.44, 0.34], [8, 1.5, 0.34], [172, 1.5, 0.34], [-24, 1.82, 0.33], [204, 1.82, 0.33]]) { const t = deg / 360 * T, u = [Math.cos(t), Math.sin(t)], P = (d, s) => [M[0] + u[0] * d - u[1] * s, M[1] + u[1] * d + u[0] * s], m = k.fine ? 9 : 4; B([P(0.74, wide * 0.68), ...Array.from({ length: m + 1 }, (_, i) => { const a = Math.PI / 2 - i / m * Math.PI; return P(long - wide + Math.cos(a) * wide, Math.sin(a) * wide); }), P(0.74, -wide * 0.68)], 0.09); }
  for (const e of [-1, 1]) { B(circle(2.12 * e, 8.34, 0.36, 22), 0.09, true); B(circle(1.5 * e, 8.32, 0.22, 16), 0.07, true); B([[1.45 * e, foot], [1.62 * e, 8.6], [2.0 * e, 8.9]], 0.08); }
  // the gable with Christ, sun and moon
  f.plate([[-1.42, foot], [1.42, foot], [0.2, 9.12], [-0.2, 9.12]], o - 0.1, carved); B([[-1.5, foot], [-0.12, 9.2]], 0.14); B([[1.5, foot], [0.12, 9.2]], 0.14);
  k.stand('judge', f, 0, foot + 0.02, o + 0.02, 0.8); k.stand('angelL', f, -0.78, foot + 0.02, o + 0.02, 0.62); k.stand('angelR', f, 0.78, foot + 0.02, o + 0.02, 0.62);
  if (k.fine) { canopy(k, f, 0, 9.1, 0.46, o - 0.05, 0.24, 0.4); k.shaft(f, 0, o + 0.02, 0.2, 7.0, foot, carved, { cap: 0.3 }); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { const x = e * (0.5 + i * 0.52); f.box(x - 0.19, x + 0.19, 7.28, 7.42, o - 0.05, o + 0.09, carved); k.stand('risen', f, x, 7.02, o, 0.42, -e * 0.7); } for (let i = 0; i < 22; i++) k.knob(f, -2.7 + i * 0.257, 7.05 + 0.03 * hash(i, 2), o - 0.02, 0.09, carved); }
  k.knob(f, 0, 6.6, o + 0.15, 0.24, carved); canopy(k, f, 0, 6.28, 0.62, o - 0.02, 0.42, 0.5);
}

/** The two leaves clad in iron, and the Virgin on the post between them. */
function leaves(k, f) {
  const o = BACK - 0.42, low = 0.5;
  f.quad([-IN - 0.2, 0.6, 0.2], [IN + 0.2, 0.6, 0.2], [IN + 0.2, 0.62, o], [-IN - 0.2, 0.62, o], SKIN.slabs, [0, 1, 0]);
  f.box(-2.4, 2.4, 0.3, 0.72, o, BACK + 0.35, SKIN.slabs);
  for (const e of [-1, 1]) {
    const x0 = Math.min(e * 0.24, e * 3.35), x1 = Math.max(e * 0.24, e * 3.35), D = (a, b, h0, h1, d = 0.05, s = door) => f.box(Math.min(a * e, b * e), Math.max(a * e, b * e), h0, h1, o, o + d, s);
    k.face(f, x0, x1, low, 6.16, door, [], o);
    if (!k.fine) continue;
    for (const [a, b, h0, h1] of [[0.62, 2.3, 3.28, 3.36], [0.62, 0.7, 0.62, 3.28], [2.22, 2.3, 0.62, 3.28], [0.3, 2.9, 4.94, 4.98], [0.3, 2.9, 5.2, 5.24]]) D(a, b, h0, h1);
    for (let i = 0; i < 24; i++) k.bar(f, [[e * (0.36 + i * 0.105), 4.98], [e * (0.42 + i * 0.105), 5.09], [e * (0.36 + i * 0.105), 5.2]], 0.025, o + 0.04, 0.03, iron);
    for (let i = 0; i < 13; i++) for (let j = 0; j < 27; j++) { const x = e * (0.36 + i * 0.205 + (j % 2) * 0.1), h = 0.8 + j * 0.2; if (Math.abs(x) > 2.86 || (h > 4.86 && h < 5.32)) continue; const r = 0.036; f.tri([x - r, h, o + 0.004], [x, h - r, o + 0.004], [x, h, o + 0.04], iron, [0, 0, 1]); f.tri([x, h - r, o + 0.004], [x + r, h, o + 0.004], [x, h, o + 0.04], iron, [0, 0, 1]); f.tri([x + r, h, o + 0.004], [x, h + r, o + 0.004], [x, h, o + 0.04], iron, [0, 0, 1]); f.tri([x, h + r, o + 0.004], [x - r, h, o + 0.004], [x, h, o + 0.04], iron, [0, 0, 1]); }
    for (const h of [2.4, 4.1]) { k.bar(f, circle(e * 1.5, h, 0.13, 12), 0.05, o + 0.1, 0.05, iron, true); k.knob(f, e * 1.5, h + 0.15, o + 0.06, 0.09, iron); }
  }
  const p = o + 0.32;
  f.box(-0.42, 0.42, 0.5, 0.98, o, p + 0.3, paleSmooth); k.taper(f, [-0.36, 0.36, o, p + 0.25], [-0.27, 0.27, o, p + 0.15], 0.98, 1.2, paleSmooth);
  f.box(-0.22, 0.22, 1.2, 2.5, o, p, jamb); for (const x of [-0.2, -0.07, 0.07, 0.2]) k.shaft(f, x, p, 0.05, 1.2, 2.55, jamb, { cap: 0.12, n: 6 });
  f.box(-0.3, 0.3, 2.55, 2.63, o, p + 0.1, jamb); f.box(-0.25, 0.25, 2.63, 3.2, o, p + 0.03, carved); f.box(-0.33, 0.33, 3.2, 3.42, o, p + 0.12, carved); f.box(-0.27, 0.27, 3.4, 6.2, o - 0.05, o + 0.08, jamb);
  if (k.fine) { for (const x of [-0.125, 0.125]) k.bar(f, xh(arc(x, 2.95, 0.15, 0.05, 4, 2.68)), 0.05, p + 0.08, 0.05, carved); for (const x of [-0.13, 0, 0.13]) k.stand('risen', f, x, 2.42, p + 0.02, 0.27); }
  k.stand('virgin', f, 0, 3.42, p - 0.12, 1.4);
}

/** The Romanesque wall beside the Gothic middle: a door, a deep round window, and the buttress at the corner. */
function wing(k, f, e) {
  const o = 0.4, g = shifted(f, 0); g.left = [f.left[0] + f.O[0] * o, f.left[1] + f.O[1] * o];
  const D = e > 0 ? 12.42 : -12.72, W = e > 0 ? [12.2, 10.85, 0.8, 1.9] : [-12.62, 10.6, 0.72, 1.72], a = 10.2, b = e > 0 ? 15.85 : 16.15, H = e > 0 ? 15.5 : 15.25, span = (x0, x1) => (e > 0 ? [x0, x1] : [-x1, -x0]);
  const hole = xh(arc(D, 3.7, 2.05, 0, k.fine ? 14 : 6, -1));
  k.face(g, ...span(a, b), -1, H, warm, [hole, circle(W[0], W[1], W[3], k.fine ? 36 : 16)]); g.box(...span(a, b), H, H + 0.22, -0.6, 0.1, warm);
  // window: rings stepping in, one of them cut like a rope
  const r = W[2], w = W[3] - r; k.round(g, W[0], W[1], r, [[0, -1.15], [0, -0.95], [w * 0.12, -0.86], [w * 0.2, -0.9], [w * 0.3, -0.72], [w * 0.4, -0.62], [w * 0.46, -0.68], [w * 0.56, -0.44], [w * 0.66, -0.34], [w * 0.72, -0.42], [w * 0.8, -0.16], [w * 0.88, 0.05], [w, 0.07], [w, 0]], SKIN.portal, 36);
  g.plate(circle(W[0], W[1], r + 0.01, 24), -1.1, e > 0 ? glass : glassDark);
  if (k.fine) { for (const [q, z] of [[0.35, -0.62], [0.62, -0.32]]) for (let i = 0; i < 52; i++) { const t = i / 52 * Math.PI * 2; k.knob(g, W[0] + Math.cos(t) * (r + w * q), W[1] + Math.sin(t) * (r + w * q), z, 0.05, SKIN.portal); } if (e < 0) for (let i = 0; i < 6; i++) k.bar(g, circle(W[0] + Math.cos(i / 6 * Math.PI * 2) * 0.44, W[1] + Math.sin(i / 6 * Math.PI * 2) * 0.44, 0.22, 10), 0.07, -1, 0.08, carved, true); }
  // door
  const J = 1.03; k.arch(g, D, 3.7, J, 0, [[0, -0.75], [0, -0.55], [0.1, -0.5], [0.16, -0.38], [0.3, -0.36], [0.38, -0.46], [0.42, -0.2], [0.52, -0.1], [0.66, -0.1], [0.74, -0.2], [0.78, 0.03], [0.92, 0.07], [1.02, 0]], jamb, 14);
  for (const s of [-1, 1]) { const x = (d) => D + s * (J + d); g.quad([x(0), -1, -0.75], [x(0), -1, -0.5], [x(0), 3.7, -0.5], [x(0), 3.7, -0.75], jamb, [-s, 0, 0]); g.quad([x(0), -1, -0.5], [x(0.42), -1, -0.45], [x(0.42), 3.7, -0.45], [x(0), 3.7, -0.5], jamb, [0, 0, 1]); g.quad([x(0.42), -1, -0.45], [x(0.42), -1, -0.2], [x(0.42), 3.7, -0.2], [x(0.42), 3.7, -0.45], jamb, [-s, 0, 0]); g.quad([x(0.42), -1, -0.2], [x(1.02), -1, -0.15], [x(1.02), 3.7, -0.15], [x(0.42), 3.7, -0.2], jamb, [0, 0, 1]); g.quad([x(1.02), -1, -0.15], [x(1.02), -1, 0], [x(1.02), 3.7, 0], [x(1.02), 3.7, -0.15], jamb, [-s, 0, 0]); k.shaft(g, x(0.23), -0.34, 0.1, 0.45, 3.5, jamb, { base: 0.25, cap: 0.42 }); k.shaft(g, x(0.62), -0.05, 0.11, 0.45, 3.5, jamb, { base: 0.25, cap: 0.42 }); g.box(...[x(-0.02), x(1.08)].sort((p, q) => p - q), 3.5, 3.72, -0.75, 0.1, jamb); }
  g.box(D - J, D + J, 3.55, 3.75, -0.8, -0.62, jamb); g.plate(xh(arc(D, 3.72, J + 0.01, 0, 10)), -0.68, jamb);
  if (e < 0 && k.fine) { for (let i = 0; i < 9; i++) { const x = D - 0.8 + i * 0.2; k.stand('risen', g, x, 3.62 + 0.0 * i, -0.68, 0.3 + 0.12 * (1 - Math.abs(i - 4) / 4), 0); } }
  k.face(g, D - J, D + J, -0.5, 3.6, e > 0 ? iron : door, [], -0.74); g.box(D - 0.012, D + 0.012, 0.6, 3.55, -0.74, -0.73, dark); g.box(D - 1.3, D + 1.3, 0.2, 0.68, -0.75, 0.1, SKIN.slabs);
  if (k.fine) for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) k.knob(g, D - 0.88 + i * 0.22, 0.85 + j * 0.21, -0.735, 0.022, iron);
  if (e > 0) {   // a Roman sarcophagus built into the wall
    g.box(10.55, 12.9, 7.4, 7.52, 0, 0.22, jamb); k.face(g, 10.6, 12.75, 6.5, 7.16, carved, [], 0.03); g.box(10.6, 12.75, 6.42, 6.5, 0, 0.09, carved);
    if (k.fine) for (let i = 0; i < 17; i++) k.stand('risen', g, 10.72 + i * 0.12, 6.36 + 0.1 * hash(i, 5), 0.01, 0.36, (hash(i, 7) - 0.5) * 1.6);
  }
  // a round shaft in the corner, and the buttress
  const B0 = b, B1 = e > 0 ? 19.1 : 19.5, bo = e > 0 ? 1.4 : 1.0, bh = 15.05; k.shaft(g, (b - 0.32) * e, 0.05, 0.34, -1, H - 0.3, warm, { n: 10 });
  f.box(...span(B0, B1), -1, bh, -0.6, bo, warm); f.box(...span(B0, B1), -1, 0.95, -0.6, bo + 0.14, warm); const [q0, q1] = span(B0, B1); f.quad([q0, bh, bo], [q1, bh, bo], [q1, bh + 0.35, -0.6], [q0, bh + 0.35, -0.6], paleSmooth, [0, 1, 0.3]);
}
