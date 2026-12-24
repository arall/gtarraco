import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const WHEEL = 0.34;

function tube(a, b, r, r2 = r) {
  const d = b.clone().sub(a);
  return new THREE.CylinderGeometry(r2, r, d.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate(...a.clone().addScaledVector(d, 0.5).toArray());
}

function mesh(parts, material) {
  const m = new THREE.Mesh(Array.isArray(parts) ? mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv'); return g; })) : parts, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Forward is -z, the ground is y = 0, the rear wheel stands at z = 0.52. */
export class Bike {
  constructor() {
    this.group = new THREE.Group();
    this.lean = new THREE.Group();
    this.group.add(this.lean);
    const red = new THREE.MeshStandardMaterial({ color: 0xb3262a, roughness: 0.35, metalness: 0.2 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, roughness: 0.35, metalness: 0.7 });
    const black = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.75 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x6b4327, roughness: 0.7 });

    const rear = V(0, WHEEL, 0.52), bottom = V(0, 0.3, 0.08), seat = V(0, 0.86, 0.26), head = V(0, 0.84, -0.32), neck = V(0, 0.68, -0.37);
    this.lean.add(mesh([tube(bottom, seat, 0.017), tube(seat, head, 0.016), tube(bottom, neck, 0.021), tube(neck, V(0, 0.92, -0.3), 0.022),
      ...[-0.06, 0.06].flatMap((x) => [tube(bottom, rear.clone().setX(x), 0.01), tube(seat, rear.clone().setX(x), 0.009)])], red));
    this.lean.add(mesh([tube(seat, V(0, 0.98, 0.3), 0.013)], steel));
    this.lean.add(mesh([new THREE.SphereGeometry(0.13, 14, 8).scale(1, 0.35, 0.9).translate(0, 1, 0.38), new THREE.SphereGeometry(0.07, 12, 8).scale(0.7, 0.45, 2.2).translate(0, 1, 0.24)], leather));

    this.rear = this.wheel(black, steel);
    this.rear.position.copy(rear);
    this.lean.add(this.rear);

    // Everything that turns with the handlebar, about the steering axis.
    this.steer = new THREE.Group();
    this.steer.position.copy(neck);
    this.steer.rotation.x = 0.3;
    this.lean.add(this.steer);
    this.bar = new THREE.Group();
    this.steer.add(this.bar);
    const fork = V(0, -0.38, -0.06);
    this.bar.add(mesh([-0.055, 0.055].map((x) => tube(V(x, 0, 0), fork.clone().setX(x), 0.013, 0.009)), red));
    const grip = (s) => [V(0, 0.36, -0.06), V(0.14 * s, 0.38, -0.07), V(0.25 * s, 0.4, 0), V(0.31 * s, 0.4, 0.09)];
    this.bar.add(mesh([tube(V(0, 0.2, 0), V(0, 0.36, 0), 0.014), tube(V(0, 0.35, 0), V(0, 0.36, -0.06), 0.017),
      ...[-1, 1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(grip(s)), 16, 0.012, 8))], steel));
    this.bar.add(mesh([-1, 1].map((s) => tube(V(0.262 * s, 0.4, 0.015), V(0.335 * s, 0.4, 0.14), 0.017)), leather));
    this.bar.add(mesh([-1, 1].map((s) => tube(V(0.2 * s, 0.39, -0.06), V(0.3 * s, 0.375, -0.01), 0.005)), steel));
    this.bar.add(mesh(new THREE.SphereGeometry(0.028, 14, 8, 0, 6.3, 0, 1.6).translate(-0.1, 0.395, -0.065), steel));
    const lamp = mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.07, 14).rotateX(-Math.PI / 2).translate(0, 0.27, -0.09), black);
    this.bar.add(lamp);
    this.front = this.wheel(black, steel);
    this.front.position.copy(fork);
    this.bar.add(this.front);

    this.crank = new THREE.Group();
    this.crank.position.copy(bottom);
    this.crank.add(mesh([new THREE.CylinderGeometry(0.09, 0.09, 0.008, 24).rotateZ(Math.PI / 2).translate(0.06, 0, 0),
      tube(V(0.08, 0, 0), V(0.09, 0.17, 0), 0.01), tube(V(-0.08, 0, 0), V(-0.09, -0.17, 0), 0.01),
      new THREE.BoxGeometry(0.1, 0.02, 0.08).translate(0.14, 0.17, 0), new THREE.BoxGeometry(0.1, 0.02, 0.08).translate(-0.14, -0.17, 0)], black));
    this.lean.add(this.crank);
    this.makeRider();
  }

  wheel(black, steel) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(WHEEL - 0.017, 0.017, 8, 48).rotateY(Math.PI / 2), black));
    const spokes = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return tube(V(i % 2 ? 0.02 : -0.02, 0, 0), V(0, Math.cos(a) * 0.31, Math.sin(a) * 0.31), 0.0014); });
    g.add(mesh([new THREE.TorusGeometry(WHEEL - 0.036, 0.009, 6, 48).rotateY(Math.PI / 2), new THREE.CylinderGeometry(0.018, 0.018, 0.09, 10).rotateZ(Math.PI / 2), ...spokes], steel));
    return g;
  }

  makeRider() {
    const skin = new THREE.MeshStandardMaterial({ color: 0xc58f6d, roughness: 0.8 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x2f5d7c, roughness: 0.9 });
    const jeans = new THREE.MeshStandardMaterial({ color: 0x2a3242, roughness: 0.95 });
    const shoe = new THREE.MeshStandardMaterial({ color: 0xe4e0d6, roughness: 0.8 });
    const helmet = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.4 });
    const limb = (r, material, r2) => { const m = mesh([new THREE.CylinderGeometry(r2, r, 1, 10).translate(0, 0.5, 0), new THREE.SphereGeometry(r, 10, 8).scale(1, 0.3, 1)], material); this.lean.add(m); return m; };
    this.body = new THREE.Group();
    this.body.add(mesh([new THREE.CapsuleGeometry(0.15, 0.36, 5, 14).scale(1.15, 1, 0.75).rotateX(-0.32).translate(0, 1.33, 0.2)], shirt));
    this.body.add(mesh([new THREE.SphereGeometry(0.105, 16, 12).scale(0.85, 1.12, 1).translate(0, 1.74, 0.02), tube(V(0, 1.55, 0.1), V(0, 1.68, 0.04), 0.05)], skin));
    this.body.add(mesh(new THREE.SphereGeometry(0.125, 16, 8, 0, 6.3, 0, 1.55).scale(0.95, 0.95, 1.2).translate(0, 1.77, 0.03), helmet));
    this.lean.add(this.body);
    this.limbs = [-1, 1].map((s) => ({
      s, thigh: limb(0.08, jeans, 0.058), shin: limb(0.055, jeans, 0.042), arm: limb(0.05, shirt, 0.042), fore: limb(0.038, skin, 0.028),
      foot: mesh([new THREE.BoxGeometry(0.085, 0.07, 0.25).translate(0, 0.02, -0.05)], shoe),
      hand: mesh([new THREE.SphereGeometry(0.043, 10, 8).scale(1, 0.75, 1.35)], skin),
    }));
    for (const l of this.limbs) this.lean.add(l.foot, l.hand);
  }

  stretch(m, a, b) {
    const d = b.clone().sub(a), l = d.length();
    m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l));
  }

  joint(a, b, l1, l2, bend) {
    const d = b.clone().sub(a), l = Math.min(d.length(), l1 + l2 - 0.001), k = (l1 * l1 - l2 * l2 + l * l) / (2 * l);
    d.normalize();
    const side = bend.clone().addScaledVector(d, -bend.dot(d)).normalize();
    return a.clone().addScaledVector(d, k).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
  }

  pose(rolled, pedal, steer, lean) {
    this.rear.rotation.x = this.front.rotation.x = -rolled / WHEEL;
    this.crank.rotation.x = -pedal;
    this.bar.rotation.y = steer;
    this.lean.rotation.z = lean;
    this.lean.updateMatrixWorld(true);
    const back = this.lean.matrixWorld.clone().invert();
    for (const { s, thigh, shin, foot, arm, fore, hand } of this.limbs) {
      const a = -pedal + (s > 0 ? 0 : Math.PI);
      const ankle = V(0.13 * s, 0.3 + Math.cos(a) * 0.17 + 0.07, 0.11 + Math.sin(a) * 0.17), hip = V(0.09 * s, 1.03, 0.3);
      const knee = this.joint(hip, ankle, 0.44, 0.44, V(0.05 * s, 0.3, -1));
      this.stretch(thigh, hip, knee); this.stretch(shin, knee, ankle);
      foot.position.copy(ankle);
      const grip = this.bar.localToWorld(V(0.3 * s, 0.42, 0.08)).applyMatrix4(back), shoulder = V(0.19 * s, 1.5, 0.12);
      const elbow = this.joint(shoulder, grip, 0.3, 0.29, V(s, -0.9, 0.3));
      this.stretch(arm, shoulder, elbow); this.stretch(fore, elbow, grip);
      hand.position.copy(grip);
    }
  }

  /** Is anybody on it? */
  rider(on) { if (!on) this.body.visible = false; for (const { s, ...l } of this.limbs) for (const m of Object.values(l)) if (!on) m.visible = false; else if (m !== l.arm) m.visible = true; }

  /** From the saddle you see your arms and legs, not your own head. */
  firstPerson(on) {
    this.body.visible = !on;
    for (const l of this.limbs) l.arm.visible = !on;
  }
}
