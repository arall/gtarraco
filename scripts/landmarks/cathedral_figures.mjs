// Bakes the statues of the great front of the cathedral into public/city/cathedral.bin: node scripts/landmarks/cathedral_figures.mjs
// Run it again after a change here or in src/landmarks/figure.js. `<name>_far` is the light version of each, `<name>_fine` the one for within some metres.
// Poses read off photographs (local/landmarks/cathedral/sources.md); what each prophet holds on the outer sides is partly guessed.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { blob, block, carve, folds, limb, pack, person, slab, standing, tube, vec } from '../../src/landmarks/figure.js';

const { add, mix } = vec, J = standing();
const G = (group) => ({ group });
/** A gown to the feet: a tube with deep standing folds, the cloak drawn across from one hip, and what the hands hold. */
function saint({ look = [0, 0, 1], hair = 'long', beard = true, hold = 'book', side = 1, sway = 0, cloak = true, sex = 'man' }) {
  const s = side, j = { look, pelvis: [sway, 0.93, 0], waist: [sway * 0.6, 1.08, 0.005], head: [-sway * 0.4, 1.635, 0.02] };
  const L = s > 0 ? 'l' : 'r', R = s > 0 ? 'r' : 'l';
  Object.assign(j, { [`${L}Wrist`]: [s * 0.11, 1.12, 0.235], [`${L}Tip`]: [-s * 0.03, 1.13, 0.27], [`${R}Wrist`]: [-s * 0.15, 1.19, 0.225], [`${R}Tip`]: [-s * 0.03, 1.25, 0.255] });
  if (hold === 'scroll') Object.assign(j, { [`${L}Wrist`]: [s * 0.13, 1.24, 0.2], [`${L}Tip`]: [s * 0.03, 1.27, 0.225], [`${R}Wrist`]: [-s * 0.17, 0.98, 0.17], [`${R}Tip`]: [-s * 0.09, 0.9, 0.21] });
  if (hold === 'hem') Object.assign(j, { [`${R}Wrist`]: [-s * 0.24, 0.93, 0.12], [`${R}Tip`]: [-s * 0.2, 0.8, 0.17] });
  const parts = person(j, { dress: 'clothed', wrinkles: 0.5, without: ['legs'], sex, hair, beard });
  const gown = [], turn = 17, ring = (x, y, a, b, t) => [x + Math.cos(t) * a, y, Math.sin(t) * b];
  gown.push(slab([sway * 0.7, 1.1, 0], [0, 0.19, 0.01], [1, 0, 0], [0.145, 0.108], [0.198, 0.16], 0.05));
  for (let i = 0; i < 5; i++) gown.push(...tube([[-s * (0.14 - i * 0.01), 1.42 - i * 0.03, 0.05 + i * 0.008], [-s * 0.02, 1.3 - i * 0.055, 0.125], [s * 0.13, 1.24 - i * 0.05, 0.075]], [0.016, 0.02, 0.016], [1, 0, 0], 0.012));
  const tops = [], ends = [];
  for (let i = 0; i < turn; i++) { const t = i / turn * 2 * Math.PI; tops.push(ring(sway * 0.6, 1.07, 0.135, 0.1, t)); ends.push(ring(0, 0.03, 0.222, 0.182, t + 0.12 * s)); }
  gown.push(...folds(tops, ends, 0.027, 0.022, 0.014));
  parts.push({ name: 'gown', shapes: gown });
  if (cloak) {   // it hangs from both shoulders, comes across the lap and is caught under one arm
    const c = [], hip = [s * 0.17, 1.03, 0.07], far = [-s * 0.21, 0.72, 0.06];
    c.push(slab(add(hip, [-0.03 * s, -0.04, 0]), [-s * 0.13, 0.52, 0.115], [0.55 * s, 1, 0], [0.07, 0.05], [0.2, 0.06], 0.03, G('cloak')));
    for (let i = 0; i < 6; i++) { const f = i / 5, a = add(hip, [0.012 * s, -0.05 * f, 0.02 * f]), b = [-s * (0.2 - 0.05 * f), 0.8 - 0.5 * f, 0.09 + 0.05 * f], m = [-s * 0.02, (a[1] + b[1]) / 2 - 0.07, 0.19 + 0.02 * f]; c.push(...tube([a, m, b], [0.028, 0.034, 0.034], [1, 0, 0], 0.03, G('cloak'))); }
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) c.push(limb([e * (0.13 + i * 0.022), 1.42 - i * 0.012, -0.03 - i * 0.02], [e * (0.225 + i * 0.012), 0.35 + (e === s ? -0.12 : 0.1) + i * 0.05, -0.02 - i * 0.035], 0.036, 0.032, 0.02, G('cloak')));
    for (let i = 0; i < 4; i++) c.push(limb([s * (0.17 + i * 0.016), 1.04, 0.1 - i * 0.03], [s * (0.19 + i * 0.014), 0.36 + i * 0.07, 0.11 - i * 0.04], 0.026, 0.034, 0.014, G('fall')));
    parts.push({ name: 'cloak', shapes: c });
  }
  // the mantle: wide over shoulders and chest, open down the front in deep folds that fall from the neck
  { const m = [], w = sex === 'woman' ? 0.88 : 1;
    m.push(slab([0, 1.42, -0.015], [0, 1.02, 0.0], [1, 0, 0], [0.185 * w, 0.115], [0.2 * w, 0.135], 0.05, G('mantle')), slab([0, 1.04, 0], [0, 0.45, 0.005], [1, 0, 0], [0.2 * w, 0.135], [0.225, 0.165], 0.05, G('mantle')));
    for (const e of [-1, 1]) { m.push(...tube([[e * 0.07, 1.47, 0.035], [e * 0.19 * w, 1.41, 0.0], [e * 0.245 * w, 1.2, 0.015], [e * 0.235, 0.86, 0.0], [e * 0.225, 0.4, -0.01]], [0.05, 0.075, 0.072, 0.07, 0.06], [1, 0, 0], 0.03, G('mantle')));
      for (let i = 0; i < 4; i++) m.push(...tube([[e * (0.05 + i * 0.03), 1.46 - i * 0.012, 0.075 - i * 0.012], [e * (0.055 + i * 0.036), 1.25, 0.125 - i * 0.012], [e * (0.05 + i * 0.045), 1.02, 0.14 - i * 0.016]], [0.017, 0.022, 0.02], [1, 0, 0], 0.012, G('mantle'))); }
    parts.push({ name: 'mantle', shapes: m }); }
  if (beard) parts.push({ name: 'beard', fine: 0.7, shapes: [-2, -1, 0, 1, 2].map((i) => limb([i * 0.021 - sway * 0.4, 1.565, 0.085 - Math.abs(i) * 0.008], [i * 0.017 - sway * 0.4, 1.455 + Math.abs(i) * 0.014, 0.105 - Math.abs(i) * 0.006], 0.021, 0.013, 0.01)) });
  const own = [];
  if (hold === 'book') own.push(block([s * 0.04, 1.22, 0.262], [0.07, 0.095, 0.026], 0.008, [[1, 0, 0.15], [0, 1, -0.2]]));
  if (hold === 'scroll') own.push(slab([-s * 0.03, 1.27, 0.235], [-s * 0.1, 0.5, 0.235], [1, 0, 0], [0.05, 0.012], [0.05, 0.012], 0.005), limb([-s * 0.09, 1.28, 0.235], [s * 0.04, 1.28, 0.235], 0.022, 0.022, 0.005), limb([-s * 0.16, 0.5, 0.235], [-s * 0.04, 0.5, 0.235], 0.02, 0.02, 0.005));
  if (hold === 'keys') own.push(limb([-s * 0.13, 1.2, 0.24], [-s * 0.19, 1.52, 0.2], 0.019, 0.018, 0.005), blob([-s * 0.195, 1.55, 0.2], [0.042, 0.042, 0.02]), block([s * 0.05, 1.2, 0.235], [0.05, 0.07, 0.02], 0.008));
  if (hold === 'sword') own.push(slab([-s * 0.13, 1.18, 0.22], [-s * 0.17, 0.12, 0.25], [1, 0, 0], [0.03, 0.018], [0.02, 0.014], 0.004), limb([-s * 0.2, 1.17, 0.22], [-s * 0.06, 1.19, 0.22], 0.018, 0.018, 0.004));
  if (hold === 'tables') own.push(block([s * 0.07, 1.23, 0.23], [0.1, 0.1, 0.02], 0.02, [[1, 0, 0.1], [0, 1, -0.2]]), limb([0.05, 1.75, 0.07], [0.075, 1.83, 0.08], 0.018, 0.009, 0.01), limb([-0.05, 1.75, 0.07], [-0.075, 1.83, 0.08], 0.018, 0.009, 0.01));
  if (own.length) parts.push({ name: 'thing', fine: 0.6, shapes: own });
  parts.push({ name: 'feet', shapes: [-1, 1].flatMap((e) => [slab([e * 0.075, 0.04, 0.12], [e * 0.095, 0.022, 0.235], [1, 0, 0], [0.036, 0.03], [0.04, 0.018], 0.015)]) });
  return parts;
}

/** The Virgin of the trumeau: crowned, leaning to one side, the Child on her left arm. */
function virgin() {
  const parts = saint({ sex: 'woman', beard: false, hold: 'none', side: 1, sway: 0.045, look: [-0.18, 0.02, 1] }).filter((p) => p.name !== 'thing');
  const crown = []; for (let i = 0; i < 9; i++) { const t = i / 9 * 2 * Math.PI, c = Math.cos(t) * 0.083, d = Math.sin(t) * 0.09; crown.push(limb([c, 1.72, d], [c * 1.08, 1.8, d * 1.08], 0.026, 0.02, 0.012)); }
  parts.push({ name: 'crown', fine: 0.7, shapes: crown });
  const child = person({ look: [-0.7, 0, 0.7] }, { dress: 'clothed', wrinkles: 0.4, without: ['legs'], scale: 0.42, at: [0.2, 0.87, 0.16], turn: -0.5 });
  parts.push(...child.filter((p) => !/Hand/.test(p.name)), { name: 'lap', shapes: [slab([0.2, 1.3, 0.15], [0.17, 1.07, 0.18], [1, 0, 0], [0.055, 0.05], [0.07, 0.06], 0.02), limb([0.19, 1.1, 0.2], [0.15, 1.0, 0.25], 0.035, 0.022, 0.02)] });
  return parts;
}
/** Christ the judge: seated, both hands raised to show the wounds, bare to the waist. */
function judge() {
  const seat = { pelvis: [0, 0.5, 0], waist: [0, 0.65, 0.01], chest: [0, 0.88, 0], neck: [0, 1.05, -0.01], head: [0, 1.215, 0.015], lShoulder: [0.172, 0.99, -0.01], rShoulder: [-0.172, 0.99, -0.01], lHip: [0.1, 0.48, 0.02], rHip: [-0.1, 0.48, 0.02] };
  const p = person({ ...seat, lWrist: [0.27, 1.08, 0.12], lTip: [0.28, 1.25, 0.14], lPalm: [0, 0, 1], rWrist: [-0.27, 1.08, 0.12], rTip: [-0.28, 1.25, 0.14], rPalm: [0, 0, 1], lPole: [0.6, -1, 0], rPole: [-0.6, -1, 0] }, { without: ['legs'], hair: 'long', beard: true });
  const c = [];
  for (const e of [-1, 1]) c.push(...tube([[e * 0.1, 0.5, 0.03], [e * 0.16, 0.5, 0.3], [e * 0.15, 0.42, 0.37], [e * 0.13, 0.07, 0.33]], [0.12, 0.11, 0.1, 0.1], [1, 0, 0], 0.06));
  c.push(slab([0, 0.6, 0], [0, 0.42, 0.05], [1, 0, 0], [0.16, 0.12], [0.24, 0.2], 0.05), block([0, 0.24, -0.02], [0.3, 0.24, 0.16], 0.03));
  for (let i = 0; i < 8; i++) { const x = -0.21 + i * 0.06; c.push(...tube([[x, 0.52 - Math.abs(x) * 0.2, 0.36], [x * 1.05, 0.28, 0.4 + (i % 2) * 0.03], [x * 1.2, 0.04, 0.38]], [0.022, 0.028, 0.032], [1, 0, 0], 0.012)); }
  return [...p, { name: 'gown', shapes: c }];
}
/** An angel on his knees, turned to the judge; +1 looks to its right. */
function angel(e) {
  const low = { pelvis: [0, 0.45, -0.02], waist: [0, 0.6, 0], chest: [0, 0.82, 0.01], neck: [0, 1.0, 0], head: [0, 1.16, 0.02], lShoulder: [0.165, 0.93, 0], rShoulder: [-0.165, 0.93, 0], lHip: [0.09, 0.42, 0], rHip: [-0.09, 0.42, 0], look: [0.2 * e, 0.05, 1], lWrist: [0.12, 0.78, 0.22], lTip: [0.03, 0.83, 0.25], rWrist: [-0.12, 0.7, 0.22], rTip: [-0.03, 0.75, 0.25] };
  const c = [slab([0, 0.6, 0], [0, 0.42, 0.02], [1, 0, 0], [0.14, 0.11], [0.18, 0.16], 0.04), ...tube([[0.09, 0.42, 0.02], [0.12, 0.4, 0.28], [0.12, 0.05, 0.27]], [0.1, 0.09, 0.09]), ...tube([[-0.09, 0.42, 0], [-0.1, 0.09, 0.14], [-0.1, 0.07, -0.32]], [0.1, 0.09, 0.07])], w = [];
  for (let i = 0; i < 7; i++) { const x = 0.05 + i * 0.012; c.push(limb([(i - 3) * 0.045, 0.55, 0.1], [(i - 3) * 0.075, 0.04, 0.17], 0.02, 0.028, 0.012)); for (const q of [-1, 1]) w.push(limb([q * x, 1.02 - i * 0.02, -0.12], [q * (0.2 + i * 0.045), 0.25 + i * 0.09, -0.26], 0.05, 0.034, 0.02)); }
  return [...person(low, { dress: 'clothed', wrinkles: 0.4, without: ['legs'], hair: 'long' }), { name: 'gown', shapes: c }, { name: 'wings', shapes: w }, { name: 'thing', shapes: [limb([-0.03, 0.55, 0.3], [-0.03, 1.3, 0.24], 0.024, 0.024, 0.004), limb([-0.12, 1.15, 0.25], [0.06, 1.15, 0.25], 0.024, 0.024, 0.004)] }];
}
/** One who rises from his grave with folded hands. */
const risen = () => person({ look: [0.5, 0.45, 0.7], lWrist: [0.05, 1.3, 0.24], lTip: [0.02, 1.45, 0.25], rWrist: [-0.05, 1.3, 0.24], rTip: [-0.02, 1.45, 0.25] }, { dress: 'clothed', wrinkles: 0.3, without: ['legs'], hair: 'short', beard: true, hands: 'none' });
/** A beast that spouts water: along +z. */
const gargoyle = () => [{ name: 'beast', shapes: [...tube([[0, -0.08, 0], [0, 0, 0.4], [0, 0.1, 0.85], [0, 0.2, 1.1]], [[0.15, 0.18], [0.14, 0.17], [0.1, 0.12], [0.09, 0.1]]), blob([0, 0.25, 1.2], [0.12, 0.12, 0.17]), limb([0, 0.25, 1.28], [0, 0.23, 1.45], 0.075, 0.055), limb([0, 0.14, 1.25], [0, 0.09, 1.4], 0.04, 0.03),
  ...[-1, 1].flatMap((e) => [limb([e * 0.08, 0.34, 1.12], [e * 0.12, 0.48, 1.02], 0.035, 0.012), limb([e * 0.12, 0.0, 0.6], [e * 0.15, -0.14, 0.85], 0.055, 0.04), slab([e * 0.12, 0.1, 0.55], [e * 0.2, 0.3, 0.12], [0, 1, 0], [0.1, 0.025], [0.05, 0.015])])] }];

/** The same skin with fewer facets: edges that matter least go first (quadric errors), every point stays where it was with its normal. */
function lighter(g, want) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, H = g.attributes.hollow.array, n = P.length / 3, T = Array.from(g.index.array), Q = new Float64Array(n * 10), at = Array.from({ length: n }, () => new Set()), alive = new Uint8Array(T.length / 3).fill(1), age = new Uint32Array(n);
  const cross = (a, b, c) => { const x1 = P[b * 3] - P[a * 3], y1 = P[b * 3 + 1] - P[a * 3 + 1], z1 = P[b * 3 + 2] - P[a * 3 + 2], x2 = P[c * 3] - P[a * 3], y2 = P[c * 3 + 1] - P[a * 3 + 1], z2 = P[c * 3 + 2] - P[a * 3 + 2]; return [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; };
  for (let t = 0; t < alive.length; t++) { const v = T.slice(t * 3, t * 3 + 3), c = cross(...v), l = Math.hypot(...c) || 1e-12, [a, b, d] = c.map((q) => q / l), e = -(a * P[v[0] * 3] + b * P[v[0] * 3 + 1] + d * P[v[0] * 3 + 2]), q = [a * a, a * b, a * d, a * e, b * b, b * d, b * e, d * d, d * e, e * e]; for (const i of v) { at[i].add(t); for (let k = 0; k < 10; k++) Q[i * 10 + k] += q[k] * l; } }
  const cost = (from, to) => { const [x, y, z] = [P[to * 3], P[to * 3 + 1], P[to * 3 + 2]], q = (k) => Q[from * 10 + k] + Q[to * 10 + k]; return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9) + 1e-9 * Math.hypot(P[from * 3] - x, P[from * 3 + 1] - y, P[from * 3 + 2] - z); };
  const heap = [], less = (i, j) => heap[i][0] < heap[j][0], swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  const push = (e) => { let i = heap.push(e) - 1; while (i && less(i, (i - 1) >> 1)) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; } };
  const pop = () => { const e = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { let k = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < heap.length && less(j, k)) k = j; if (k === i) break; swap(i, k); i = k; } } return e; };
  const offer = (i) => { const near = new Set(); for (const t of at[i]) for (let k = 0; k < 3; k++) if (T[t * 3 + k] !== i) near.add(T[t * 3 + k]); for (const j of near) { const a = cost(i, j), b = cost(j, i); push(a < b ? [a, i, j, age[i], age[j]] : [b, j, i, age[j], age[i]]); } };
  for (let i = 0; i < n; i++) offer(i);
  let count = alive.length;
  while (count > want && heap.length) {
    const [, from, to, a, b] = pop(); if (age[from] !== a || age[to] !== b || !at[from].size || !at[to].size) continue;
    let turns = false;   // no facet may turn over
    for (const t of at[from]) { const v = T.slice(t * 3, t * 3 + 3); if (v.includes(to)) continue; const c = cross(...v), d = cross(...v.map((q) => (q === from ? to : q))); if (c[0] * d[0] + c[1] * d[1] + c[2] * d[2] < 0.2 * Math.hypot(...c) * Math.hypot(...d)) { turns = true; break; } }
    if (turns) continue;
    for (const t of at[from]) { const v = T.slice(t * 3, t * 3 + 3); if (v.includes(to)) { alive[t] = 0; count--; for (const q of v) if (q !== from) at[q].delete(t); } else { T[t * 3 + v.indexOf(from)] = to; at[to].add(t); } }
    at[from].clear(); for (let k = 0; k < 10; k++) Q[to * 10 + k] += Q[from * 10 + k]; age[to]++; age[from]++; offer(to);
  }
  const name = new Map(), index = [], pos = [], nor = [], hol = []; for (let t = 0; t < alive.length; t++) if (alive[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (!name.has(v)) { name.set(v, name.size); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); nor.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); hol.push(H[v]); } index.push(name.get(v)); }
  const o = g.clone(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('hollow', new THREE.Float32BufferAttribute(hol, 1)); o.setIndex(index); return o;
}

const out = {}, put = (name, parts, cell, sizes) => {   // sizes: facets of the fine, middle and light version, or of the last two
  const whole = carve(parts, cell), names = sizes.length > 2 ? ['_fine', '', '_far'] : ['', '_far'];
  names.forEach((e, k) => { out[name + e] = lighter(whole, sizes[k]); });
  console.log(name, whole.index.count / 3, ...names.map((e) => out[name + e].index.count / 3));
};
const LOOK = { left: [-0.45, 0, 1], right: [0.45, 0, 1], ahead: [0, 0, 1], down: [0.1, -0.15, 1] };
const SAINTS = {
  peter: { hold: 'keys', side: 1, look: LOOK.right, hair: 'short' }, paul: { hold: 'sword', side: 1, look: LOOK.left }, john: { hold: 'book', side: -1, beard: false, look: LOOK.right },
  book: { hold: 'book', side: 1, look: LOOK.left, sway: 0.02 }, hem: { hold: 'hem', side: -1, look: LOOK.ahead, sway: -0.02 }, book2: { hold: 'book', side: -1, look: LOOK.down, hair: 'short' },
  moses: { hold: 'tables', side: 1, look: LOOK.ahead }, scroll: { hold: 'scroll', side: 1, look: LOOK.left }, scroll2: { hold: 'scroll', side: -1, look: LOOK.right, hair: 'short' }, king: { hold: 'hem', side: 1, look: LOOK.right },
};
for (const [name, o] of Object.entries(SAINTS)) put(name, saint(o), 0.024, [15000, 4800, 1900]);
put('virgin', virgin(), 0.022, [16000, 5500, 2100]); put('judge', judge(), 0.026, [4500, 1000]); put('angelL', angel(1), 0.03, [3500, 800]); put('angelR', angel(-1), 0.03, [3500, 800]); put('risen', risen(), 0.05, [420, 120]); put('gargoyle', gargoyle(), 0.05, [600, 240]);
const bytes = pack(out);
writeFileSync('public/city/cathedral.bin', bytes);
console.log('bytes', bytes.length);
