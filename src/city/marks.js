import * as THREE from 'three';
import { spot, spotMaterial } from '../street/contact.js';

const TILE = 48, SEEN = 40, LOW = 0.5, LIFT = 0.018, UNEVEN = 0.03;   // metres: of a lot, of sight, below which a piece darkens the ground, over the ground, off the plane that a mark may lie

/** The dark ground beneath street furniture, in sun and in shade: one soft mark for each piece, as wide as what it has below LOW. They never move: drawn in lots, only near by. */
export class Marks {
  constructor(shapes) { this.shapes = shapes; this.feet = {}; this.lots = new Map(); }

  /** Middle and half size of what stands low, and how dark: what is closed down to the ground hides more sky than what stands on legs. */
  foot(kind) {
    if (kind in this.feet) return this.feet[kind];
    const p = this.shapes[kind]?.attributes.position, b = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < (p?.count ?? 0); i++) if (p.getY(i) < LOW) { const x = p.getX(i), z = p.getZ(i); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); }
    if (b[0] > b[1]) return this.feet[kind] = null;
    const w = (b[1] - b[0]) / 2, l = (b[3] - b[2]) / 2, legs = /table|bench|seat|slab/.test(kind);
    return this.feet[kind] = { x: (b[0] + b[1]) / 2, z: (b[2] + b[3]) / 2, w: w + Math.min(0.12, 0.25 * w + 0.03), l: l + Math.min(0.12, 0.25 * l + 0.03), dark: legs ? 0.6 : 0.75 };
  }

  /** `level(x, z)`: the ground it stands on. None where a kerb or a step runs beneath it: the mark would hang over it or come through. */
  add(kind, x, z, turn, level, thing) {
    const f = this.foot(kind); if (!f) return;
    const c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], h = (u, v) => level(...at(f.x + u * f.w, f.z + v * f.l));
    const mid = h(0, 0), a = h(1, 0), b = h(-1, 0), d = h(0, 1), e = h(0, -1); if (Math.abs(a + b - 2 * mid) > 2 * UNEVEN || Math.abs(d + e - 2 * mid) > 2 * UNEVEN || [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([u, v]) => Math.abs(h(u, v) - mid - u * (a - b) / 2 - v * (d - e) / 2) > UNEVEN)) return;
    const [X, Z] = at(f.x, f.z), U = new THREE.Vector3(f.w * c, (a - b) / 2, -f.w * s), V = new THREE.Vector3(f.l * s, (d - e) / 2, f.l * c), N = V.clone().cross(U).normalize().multiplyScalar(f.dark), key = `${Math.floor(X / TILE)},${Math.floor(Z / TILE)}`;
    if (!this.lots.has(key)) this.lots.set(key, []);
    this.lots.get(key).push([new THREE.Matrix4().makeBasis(U, N, V).setPosition(X, mid + LIFT, Z), thing]);
  }

  build() {
    const group = new THREE.Group(), shape = spot(), material = spotMaterial(), none = new THREE.Matrix4().makeScale(0, 0, 0); group.name = 'marks';
    for (const own of this.lots.values()) {
      const m = new THREE.InstancedMesh(shape, material, own.length); own.forEach(([at, thing], i) => { m.setMatrixAt(i, at); if (thing) thing.mark = () => { m.setMatrixAt(i, none); m.instanceMatrix.needsUpdate = true; }; });
      m.computeBoundingSphere(); m.visible = false; group.add(m);
    }
    return { group, update(eye) { for (const m of group.children) { const { center, radius } = m.boundingSphere; m.visible = (center.x - eye.x) ** 2 + (center.z - eye.z) ** 2 < (radius + SEEN) ** 2; } } };
  }
}
