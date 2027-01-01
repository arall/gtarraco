import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHADOW } from '../engine/sight.js';

/**
 * The driver's door of a car that has a skin of its own (`Cars.raise`). The skin is one piece, so the door is cut out of it by the picture, point by point:
 * the car leaves out what lies within the outline (`gate`, `lid`), and a second mesh with the same skin draws only that, hung on its hinge.
 * What one sees through the hole, lining, seats and wheel, is made here too; its measures are guessed.
 */
const LIDS = 9, THICK = 0.07, WIDE = 1.32, UNDER = 0.06;   // points of the upper edge; metres of a door; radians it opens; metres of roof over it

/** For the fragment shader: `gated(p)` says whether a point of the skin at rest belongs to the door; `gate.w` is 1 for a car without it and 2 for the door alone. */
export const GATE = `uniform vec4 gate; uniform float lid[${LIDS}];
  bool gated(vec3 p) { float t = (p.z - gate.x) / (gate.y - gate.x), f = clamp(t, 0., 1.) * ${LIDS - 1}.; int i = int(min(f, ${LIDS - 2}.)); return t > 0. && t < 1. && p.x < -.1 && p.y > gate.z && p.y < mix(lid[i], lid[i + 1], f - float(i)); }`;
export const gateUniforms = () => ({ gate: { value: new THREE.Vector4(0, 1, 0, 0) }, lid: { value: new Array(LIDS).fill(0) } });

/** Where the door of a kind of car is, in the space of the car: from, to (z), its lower edge, and `over(z)`, the upper one. */
export function opening(k) {
  const [a, b] = k.doors, from = (a - 0.5) * k.L, to = (b - 0.5) * k.L;
  return { from, to, sill: k.sill, over: (z) => k.top(z / k.L + 0.5) - UNDER };
}
/** Where one sits at the wheel: the hips. */
export const seat = (k) => ({ x: -k.W * 0.21, y: k.H * 0.33, z: 0.03 * k.L });

function set(uniforms, { from, to, sill, over }, mode) {
  uniforms.gate.value.set(from, to, sill, mode); uniforms.lid.value = Array.from({ length: LIDS }, (_, i) => over(from + (to - from) * i / (LIDS - 1)));
}

/** One door opens at a time, so these serve all; kept, for the card would compile them anew for each. `skin` is worn by nobody. */
let stuff = null;
const wear = () => (stuff ??= (() => { const [door, shell] = [gateUniforms(), gateUniforms()]; return { door, inner: lining(door), shell: lining(shell), cloth: new THREE.MeshStandardMaterial({ color: 0x191a1d, roughness: 0.9 }), trim: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.8, side: THREE.DoubleSide }) }; })());
/** Meshes with all that a door needs, for `compileAhead`; `k` is any kind of car, `round` the material of wheels: those of the rows are instances, another program. */
export function samples(k, round) {
  const w = wear(), some = new THREE.Group(); if (!w.skin) { w.skin = k.alone(new THREE.Vector2()); w.skin.defines.DENTED = ''; }
  for (const m of [w.inner, w.shell, w.cloth, w.trim, w.skin, round]) { const o = new THREE.Mesh(k.body, m); o.receiveShadow = true; some.add(o); } return some;
}
/** Lining of the doors and the cabin: the skin seen from within. */
function lining(gate) {
  const m = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.95, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, gate);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; ${GATE}`).replace('#include <color_fragment>', '#include <color_fragment>\nif (gate.w > 1.5 && !gated(vRest)) discard;');
  };
  m.customProgramCacheKey = () => 'car lining'; return m;
}

function furnish(k) {
  const { x, y, z } = seat(k), parts = [], box = (w, h, l, px, py, pz, lean = 0) => parts.push(new THREE.BoxGeometry(w, h, l).rotateX(lean).translate(px, py, pz));
  for (const q of [-1, 1]) {
    box(0.48, 0.15, 0.5, q * -x, y - 0.17, z - 0.12, 0.12); box(0.46, 0.56, 0.12, q * -x, y + 0.13, z + 0.23, 0.24);
    box(0.24, 0.16, 0.08, q * -x, y + 0.5, z + 0.32, 0.2);
  }
  box(k.W * 0.8, 0.2, 0.34, 0, k.belt(0.32) - 0.12, z - 0.86); box(0.2, 0.26, 0.9, 0, y - 0.18, z - 0.3); box(k.W * 0.8, 0.04, 1.9, 0, k.sill + 0.02, z);
  parts.push(new THREE.TorusGeometry(0.18, 0.016, 8, 26).rotateX(-0.42).translate(x, y + 0.27, z - 0.52), new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8).rotateX(1.15).translate(x, y + 0.2, z - 0.66));
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

export class Door {
  constructor(car) {
    if (car.leaf) { Object.assign(this, { car, hinge: car.leaf, parts: [], made: [] }); this.swing(0); return; }   // a modelled car has a door of its own
    const { kind: k, skin, group, material } = car, own = this.own = opening(k), { from, to, sill, over } = own, { rest } = skin.attributes, index = skin.index, some = [];
    const w = wear();
    // all triangles that reach into the outline; the shader cuts them
    for (let i = 0; i < index.count; i += 3) {
      const t = [0, 1, 2].map((j) => index.getX(i + j)), zs = t.map((v) => rest.getZ(v)), ys = t.map((v) => rest.getY(v)), xs = t.map((v) => rest.getX(v));
      if (Math.min(...xs) < -0.1 && Math.max(...zs) > from && Math.min(...zs) < to && Math.max(...ys) > sill) some.push(...t);
    }
    const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(skin.attributes)) g.setAttribute(n, a); g.setIndex(some);
    const paint = k.alone(car.code); paint.color.copy(car.colour); paint.defines.DENTED = ''; set(paint.userData.door, own, 2); set(material.userData.door, own, 1);
    set(w.door, own, 2);
    const leaf = new THREE.Mesh(g, paint), back = new THREE.Mesh(g, w.inner), rim = new THREE.Mesh(this.rim(leaf), w.trim), hinge = this.hinge = new THREE.Group();
    back.position.x = THICK; const x = this.side(leaf, k.belt(k.doors[0]) - 0.1, from + 0.02) ?? -k.W / 2;
    hinge.position.set(x, 0, from); const hung = new THREE.Group(); hung.position.set(-x, 0, -from); hung.add(leaf, back, rim); hinge.add(hung);
    const shell = new THREE.Mesh(skin, w.shell), inside = new THREE.Mesh(furnish(k), w.cloth);
    Object.assign(this, { car, parts: [hinge, shell, inside], made: [g, rim.geometry, inside.geometry, paint], open: 0 });
    for (const o of this.parts) { group.add(o); o.traverse((m) => { m.receiveShadow = true; m.layers.enable(SHADOW); }); } leaf.castShadow = true;
    this.swing(0);
  }

  /** x of the skin there, seen from the left. */
  side(mesh, y, z) { this.ray ??= new THREE.Raycaster(); this.ray.set(new THREE.Vector3(-3, y, z), new THREE.Vector3(1, 0, 0)); mesh.updateMatrixWorld(); const hit = this.ray.intersectObject(mesh)[0]; return hit && hit.point.x < -0.1 ? hit.point.x : null; }

  /** The thickness of the door, all round. */
  rim(leaf) {
    const { from, to, sill, over } = this.own, E = 0.006, line = (n, f) => Array.from({ length: n }, (_, i) => f(i / n)), mix = (a, b, t) => a + (b - a) * t, a = from + E, b = to - E;
    const round = [...line(8, (t) => [sill + E, mix(a, b, t)]), ...line(9, (t) => [mix(sill + E, over(b) - E, t), b]), ...line(10, (t) => { const z = mix(b, a, t); return [over(z) - E, z]; }), ...line(8, (t) => [mix(over(a) - E, sill + E, t), a])];
    let last = null; const p = round.map(([y, z]) => { last = this.side(leaf, y, z) ?? last ?? -this.own.from; return [last, y, z]; }), points = [], index = [];
    for (const [x, y, z] of p) points.push(x + (z < from + 0.03 ? 0.03 : 0.006), y, z, x + THICK, y, z);
    for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; index.push(2 * i, 2 * j, 2 * i + 1, 2 * i + 1, 2 * j, 2 * j + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
  }

  /** 0 shut, 1 wide open. */
  swing(k) { this.open = k; this.hinge.rotation.y = -WIDE * k; this.hinge.updateMatrixWorld(true); }

  end() { if (this.car.leaf) this.swing(0); else if (this.car.material) this.car.material.userData.door.gate.value.w = 0; for (const o of this.parts) o.removeFromParent(); for (const o of this.made) o.dispose(); this.parts = this.made = []; }
}
