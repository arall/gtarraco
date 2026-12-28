import * as THREE from 'three';
import { block, noise, person, slab } from './figure.js';

/**
 * The monument to Jacint Verdaguer. Metres from the middle of its round step: x down Carrer d'August, z to the right hand, y over the step.
 * Rock and woman are volumes for `scripts/landmarks/monuments.mjs`; the ribbon and the birds are drawn here as thin sheets.
 * Read in three photographs from three sides (verdaguer_02 along +x, 05 along -z, 08 along +z) and scaled by the LiDAR (rock top 1.9 m, highest bird 8.2 m); 0.15 m sure below, 0.3 m above.
 * Guessed: the rock behind the ribbon, which way each bird looks. The first words on the ribbon cannot be read and are left out.
 */
const flat = (x, z, y0, y1, rx, rz, k) => ({ ...slab([x, y0, z], [x, y1, z], [1, 0, 0], [rx, rz], [rx, rz], k), flat: true });
export const rock = () => [{ name: 'rock', skin: (x, y, z) => 0.028 * (noise(x * 2.3, y * 2.6, z * 2.3) - 0.5) + 0.009 * (noise(x * 13, y * 13, z * 13) - 0.5) - 0.02 * Math.max(0, noise(x * 5 + 3, y * 7, z * 5) - 0.62), shapes: [
  flat(0.1, 0.05, -0.05, 0.25, 1.36, 1.24, 0.02), flat(0.08, 0.05, 0.24, 0.6, 1.47, 1.35, 0.03),        // the seat and the hollow under it
  ...Array.from({ length: 20 }, (_, i) => { const f = i / 19; return flat(0.13 + f * 0.27, 0.03 - f * 0.05, 0.5, 0.66 + f * 0.46, 1.38 - f * 0.36, 1.25 - f * 0.36, 0.14); }),      // the slope up to the block
  flat(0.5, 0, 0.9, 1.5, 0.92, 0.84, 0.1), flat(0.5, 0, 1.45, 1.87, 0.97, 0.89, 0.06), flat(0.86, 0.42, -0.05, 1.45, 0.72, 0.74, 0.25),      // the block with its rim, which comes down to the ground on one side
  block([-0.05, 1.35, 0.84], [0.8, 0.17, 0.42], 0.15, undefined, 0.03, { cut: true }),            // the slot
] }];

/** She stands on the rock and looks to -x, up along the ribbon. */
export const WOMAN = [0.92, 2.03, -0.1];
export const woman = () => person({
  lShoulder: [0.165, 1.425, 0.0], rShoulder: [-0.165, 1.425, 0.0], lElbow: [0.265, 1.63, 0.17], rElbow: [-0.265, 1.63, 0.17], lWrist: [0.225, 1.85, 0.3], rWrist: [-0.225, 1.85, 0.3],
  lTip: [0.2, 2.01, 0.37], rTip: [-0.2, 2.01, 0.37], lPalm: [-1, 0, -0.35], rPalm: [1, 0, -0.35], head: [0, 1.635, 0.0], look: [0, 0.42, 1], crown: [0, 1, -0.35],
}, { dress: 'robe', sex: 'woman', hair: 'long', hands: 'open', build: 0.92, scale: 0.92 }).map((p) => ({ ...p, shapes: p.shapes.filter((s) => s.group !== 'cloak') }))
  .concat({ name: 'foot', shapes: [block([0, -0.03, 0.02], [0.23, 0.045, 0.23], 0.012)] });

// ---------------------------------------------------------------- the ribbon
const PATH = [[1.52, 1.08, -0.62], [0.85, 1.14, -1.16], [0.1, 1.25, -1.24], [-0.52, 1.36, -0.82], [-0.72, 1.56, -0.1], [-0.55, 1.86, 0.62], [-0.05, 2.12, 1.06], [0.68, 2.46, 1.2], [1.38, 2.82, 0.82], [1.58, 2.95, 0.05], [1.15, 2.86, -0.68], [0.45, 2.78, -1.05], [-0.1, 2.92, -1.22],
  [-0.42, 3.32, -1.28], [-0.7, 3.82, -1.14], [-0.6, 4.28, -0.9], [-0.12, 4.68, -0.38], [0.32, 4.88, 0.18], [0.84, 5.12, 0.6], [0.92, 5.34, 0.42], [0.45, 5.38, -0.1], [0.05, 5.5, -0.52], [-0.22, 5.86, -0.82], [-0.36, 6.32, -0.94], [-0.2, 6.72, -0.78], [0.14, 7.12, -0.45], [0.5, 7.36, 0.06], [0.86, 7.3, 0.46], [0.98, 7.06, 0.36], [0.92, 6.92, -0.05]].map(([x, y, z], i) => [x, y, z * Math.min(1, 0.8 + Math.max(0, i - 8) * 0.05)]);
const curve = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
/** Places along the ribbon: middle, way out of its broad face, way up along it, half its height and half its thickness. */
export function posts(n) {
  const P = curve.getSpacedPoints(n), way = P.map((_, i) => P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize()), up = [];
  for (let i = 0; i <= n; i++) { const w = P[i].y < 2.88 && i / n < 0.5 ? new THREE.Vector3(0, 1, 0) : up[i - 1].clone(); up.push(w.addScaledVector(way[i], -w.dot(way[i])).normalize()); }
  return P.map((p, i) => { const f = Math.min(1, Math.max(0, (i / n - 0.36) / 0.2)), end = Math.min(1, 0.55 + Math.min(i, n - i) / n * 22); return { p, up: up[i], out: new THREE.Vector3().crossVectors(up[i], way[i]).negate(), high: (0.18 - 0.04 * f) * end, thick: 0.07 + 0.03 * f }; });
}
function geometry(pos, nor) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  g.setAttribute('hollow', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(0.85), 1)); return g;
}
export function ribbon(n) {
  const list = posts(n), way = Math.sign(list[Math.round(n * 0.14)].out.dot(new THREE.Vector3(-1, 0, 0))), pos = [], nor = [], S = [[0.5, 1], [1, 0.62], [1, -0.62], [0.5, -1], [-0.5, -1], [-1, -0.62], [-1, 0.62], [-0.5, 1]];
  const at = ({ p, up, out, high, thick }, [a, b]) => p.clone().addScaledVector(out, a * thick * way).addScaledVector(up, b * high);
  for (let k = 0; k < 8; k++) for (let i = 0; i < n; i++) {
    const [A, B] = [list[i], list[i + 1]], [s, t] = [S[k], S[(k + 1) % 8]], q = [at(A, s), at(B, s), at(B, t), at(A, t)], N = [A, B].map((e) => { const d = at(e, t).sub(at(e, s)), m = e.out.clone().multiplyScalar(way * (s[0] + t[0])).addScaledVector(e.up, (s[1] + t[1]) * 0.6); return m.addScaledVector(d, -m.dot(d) / d.lengthSq()).normalize(); });
    const front = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).dot(N[0]) > 0;
    for (const j of front ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(...q[j]); nor.push(...N[j === 1 || j === 2 ? 1 : 0]); }
  }
  for (const [e, o] of [[list[0], list[1]], [list[n], list[n - 1]]]) { const m = e.p.clone().sub(o.p).normalize(), q = S.map((s) => at(e, s)); for (let k = 1; k < 7; k++) { const t = [q[0], q[k], q[k + 1]]; if (t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).dot(m) < 0) t.reverse(); for (const v of t) { pos.push(...v); nor.push(...m); } } }
  return geometry(pos, nor);
}
/** A strip on the broad face for the words, between two places; u along it, `long` in metres. */
export function strip(n = 240, from = [0.1, 1.25, -0.99], to = [1.42, 2.84, 0.62]) {
  const list = posts(n), near = (q) => list.reduce((b, e, i) => (e.p.distanceTo(new THREE.Vector3(...q)) < list[b].p.distanceTo(new THREE.Vector3(...q)) ? i : b), 0), [a, b] = [near(from), near(to)], way = Math.sign(list[Math.round(n * 0.14)].out.dot(new THREE.Vector3(-1, 0, 0)));
  const pos = [], uv = [], nor = [], at = (i, v) => list[i].p.clone().addScaledVector(list[i].out, way * (list[i].thick + 0.007)).addScaledVector(list[i].up, v * list[i].high * 0.62);
  for (let i = a; i < b; i++) for (const [j, v] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { pos.push(...at(i + j, v)); nor.push(...list[i + j].out.clone().multiplyScalar(way)); uv.push((i + j - a) / (b - a), (v + 1) / 2); }
  const g = new THREE.BufferGeometry(); for (const [k, d, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, m));
  return { g, long: curve.getLength() * (b - a) / n };
}

// ---------------------------------------------------------------- the birds: feet, way they look (0 to +z, a quarter turn to +x), how far they lean back, how high each wing is raised
const BIRDS = [[[0.42, 7.44, -0.05], -0.9, 0.5, 1.15, 0.75], [[0.9, 7.4, 0.48], 0.5, 0.75, 0.75, 0.3], [[-0.34, 6.5, -0.9], -2.2, 0.7, 0.15, 0.45], [[0.12, 5.52, -0.4], -2.6, 0.45, 0.95, 0.2], [[0.5, 5.46, 0.0], 2.6, 0.35, 1.25, 1.2], [[0.95, 5.46, 0.5], 1.1, 0.8, 0.5, 0.75], [[-0.36, 4.62, -0.62], -1.5, 1.0, 0.2, 0.3], [[-0.74, 3.98, -1.1], -2.0, 1.25, -0.55, -0.4]];
export function birds(fine) {
  const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (const [foot, turn, lean, left, right] of BIRDS.map(([p, t, l, a, b]) => [p, t, l * 0.75, a * 0.55, b * 0.55])) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), head = V(Math.sin(turn), 0, Math.cos(turn)), F = head.clone().multiplyScalar(Math.cos(lean)).add(V(0, Math.sin(lean), 0)), U = head.clone().multiplyScalar(-Math.sin(lean)).add(V(0, Math.cos(lean), 0)), R = V().crossVectors(U, F), C = V(...foot).add(V(0, 0.17, 0));
    const P = (r, u, f) => C.clone().addScaledVector(R, r).addScaledVector(U, u).addScaledVector(F, f), n = fine ? 8 : 4;
    const body = [[-0.2, -0.01, 0.012], [-0.13, -0.012, 0.042], [-0.03, 0, 0.066], [0.07, 0.008, 0.06], [0.13, 0.03, 0.036], [0.175, 0.06, 0.031], [0.215, 0.072, 0.034], [0.245, 0.066, 0.016], [0.29, 0.05, 0.002]].filter((_, i) => fine || i % 2 === 0);
    for (let i = 0; i + 1 < body.length; i++) for (let k = 0; k < n; k++) { const q = (e, j) => { const a = j / n * Math.PI * 2; return P(Math.cos(a) * e[2] * 0.9, e[1] + Math.sin(a) * e[2], e[0]); }; quad(q(body[i], k), q(body[i], k + 1), q(body[i + 1], k + 1), q(body[i + 1], k)); }
    const m = fine ? 5 : 1; for (let i = 0; i < m; i++) { const a = (j) => (j / m - 0.5) * 0.9, e = (j, l) => P(Math.sin(a(j)) * l, -0.015 + 0.012 * (j % 2), -0.13 - Math.cos(a(j)) * l); tri(e(i, 0.03), e(i + 1, 0.2), e(i, 0.2)); tri(e(i, 0.03), e(i + 1, 0.03), e(i + 1, 0.2)); }
    if (fine) for (const s of [-1, 1]) { const a = P(s * 0.025, -0.05, -0.04), b = V(...foot).addScaledVector(R, s * 0.03); for (const d of [V(0.007, 0, 0.004), V(-0.004, 0, 0.007)]) quad(a.clone().add(d), a.clone().sub(d), b.clone().sub(d), b.clone().add(d)); }
    // Wings: an arm that bends upwards, long feathers behind it, each a little over the next, with round ends
    for (const [s, rise] of [[1, left], [-1, right]]) {
      const N = fine ? 27 : 5, rows = fine ? [0, 0.3, 0.62, 1] : [0, 1], arm = [P(s * 0.035, 0.035, 0.05)]; for (let i = 1; i <= N; i++) { const v = i / N, a = rise + 0.35 * Math.sin(v * 3) - 0.25 * v; arm.push(arm[i - 1].clone().addScaledVector(R, s * Math.cos(a) * 0.6 / N).addScaledVector(U, Math.sin(a) * 0.6 / N).addScaledVector(F, (0.45 - v * 1.05) * 0.2 / N)); }
      const at = (i, c) => { const v = i / N, f = (i % 3) / 3, round = v > 0.72 ? Math.sqrt(Math.max(0.02, 1 - ((v - 0.72) / 0.285) ** 2)) : 1, l = (0.23 + 0.1 * v) * round * (1 - (fine ? 0.11 * Math.abs(f - 0.5) * 2 : 0)); return arm[i].clone().addScaledVector(F, 0.02 - l * c).addScaledVector(R, s * 0.07 * c * v).addScaledVector(U, 0.022 * Math.sin(c * 2.6) + (fine && c > 0.4 ? 0.006 * ((i % 3) - 1) : 0)); };
      for (let i = 0; i < N; i++) for (let r = 0; r + 1 < rows.length; r++) quad(at(i, rows[r]), at(i + 1, rows[r]), at(i + 1, rows[r + 1]), at(i, rows[r + 1]));
    }
  }
  return geometry(pos);
}
