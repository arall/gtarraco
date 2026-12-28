import * as THREE from 'three';
import { Front, Letters, Yard, skin } from '../fronts/core.js';

/**
 * The ramp before the Casa dels Concilis in Carrer de les Coques: a smooth floor on a low wall, and a rail of steel tube with two bars under it.
 * Metres up the street (s) and to its right hand (t), the axis A of scripts/ground/coques_ground.py.
 * Measured: heights (LiDAR), posts (three panoramas, 0.15 m). Guessed: thickness of the tubes.
 */
const A = [328.84, -244.65], B = [383.49, -328.52], L = Math.hypot(B[0] - A[0], B[1] - A[1]), D = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
const at = (s, t) => [A[0] + D[0] * s - D[1] * t, A[1] + D[1] * s + D[0] * t];
/** Where the slope changes, and how far the floor stands there over the pavement. */
const KNOTS = [[24.35, 0.015], [26.9, 0.33], [29.4, 0.3], [31.95, 0.03]], POSTS = [24.55, 26.9, 28.1, 29.4, 31.8], EDGE = 5.7, WALL = 7.35, RAIL = 5.8;
const paint = (m, t, wear) => skin({ m, t, wear }), FLOOR = paint('concrete', [128, 120, 110], 0.4), SIDE = paint('stucco_rough', [170, 142, 106], 0.4), CURB = paint('concrete', [156, 144, 126], 0.3), STEEL = paint('metal_painted', [150, 150, 148], 0.1);

export function makeCoques(ground, blocks, materials) {
  const top = ground.top, y = KNOTS.map(([s, up]) => top(...at(s, EDGE)) + up), yard = new Yard(), f = new Front(yard, A, B, 0);
  const floor = (s) => { let i = 0; while (i < KNOTS.length - 2 && s > KNOTS[i + 1][0]) i++; const [a, b] = [KNOTS[i][0], KNOTS[i + 1][0]]; return y[i] + (y[i + 1] - y[i]) * (s - a) / (b - a); };
  for (let i = 0; i + 1 < KNOTS.length; i++) {
    const a = KNOTS[i][0], b = KNOTS[i + 1][0], [p, q] = [y[i], y[i + 1]], c = EDGE + 0.14;
    f.quad([a, p, c], [b, q, c], [b, q, WALL], [a, p, WALL], FLOOR, [0, 1, 0]);
    f.quad([a, p + 0.012, EDGE - 0.02], [b, q + 0.012, EDGE - 0.02], [b, q + 0.012, c], [a, p + 0.012, c], CURB, [0, 1, 0]);
    f.quad([a, p + 0.012, c], [b, q + 0.012, c], [b, q, c], [a, p, c], CURB, [0, 0, 1]);
    f.quad([a, p - 0.045, EDGE - 0.02], [b, q - 0.045, EDGE - 0.02], [b, q + 0.012, EDGE - 0.02], [a, p + 0.012, EDGE - 0.02], CURB, [0, 0, -1]);
    f.quad([a, p - 0.6, EDGE], [b, q - 0.6, EDGE], [b, q, EDGE], [a, p, EDGE], SIDE, [0, 0, -1]);
  }
  for (const [k, side] of [[0, -1], [KNOTS.length - 1, 1]]) f.quad([KNOTS[k][0], y[k] - 0.6, EDGE], [KNOTS[k][0], y[k] - 0.6, WALL], [KNOTS[k][0], y[k], WALL], [KNOTS[k][0], y[k], EDGE], SIDE, [side, 0, 0]);
  const tube = (a, b, r) => {
    const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), l = way.length();
    f.add(new THREE.CylinderGeometry(r, r, l, 10).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())), ...a, STEEL);
  };
  for (const s of POSTS) { tube([s, floor(s), RAIL], [s, floor(s) + 0.94, RAIL], 0.024); f.add(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 12), s, floor(s) + 0.018, RAIL, STEEL); }
  for (const [up, r] of [[0.94, 0.024], [0.72, 0.016], [0.1, 0.016]]) for (let i = 0; i + 1 < POSTS.length; i++) {
    const [a, b] = [POSTS[i], POSTS[i + 1]]; tube([a, floor(a) + up, RAIL], [b, floor(b) + up, RAIL], r);
  }
  for (const s of POSTS) f.add(new THREE.SphereGeometry(0.024, 10, 6), s, floor(s) + 0.94, RAIL, STEEL);
  blocks.add(at(POSTS[0], RAIL), at(POSTS[POSTS.length - 1], RAIL), Math.max(...y) + 0.9);
  ground.top = (x, z) => { const h = top(x, z), u = x - A[0], v = z - A[1], s = u * D[0] + v * D[1], t = v * D[0] - u * D[1]; return s > KNOTS[0][0] && s < KNOTS[KNOTS.length - 1][0] && t > EDGE && t < WALL ? Math.max(h, floor(s)) : h; };
  const group = yard.build(materials, new Letters(64));
  group.name = 'coques'; group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return group;
}
