import * as THREE from 'three';

/**
 * How people hold themselves when a car is taken from its driver: poses on the bones of `Human` (human.js), laid over what `move` has just done.
 * Every pose takes a person and how much of it, 0 to 1. A body looks along its own z, its left is +x. All angles are set by eye.
 */
const V = (...p) => new THREE.Vector3(...p), from = new Map(), hip = V(), E = new THREE.Euler();
const turn = (b, x, y = 0, z = 0) => b.quaternion.setFromEuler(E.set(x, y, z));

/** From how he stands now towards a pose, by `k`. */
function over(p, k, pose) {
  if (k <= 0) return; const { bones } = p; from.clear(); for (const [n, b] of Object.entries(bones)) from.set(n, b.quaternion.clone()); hip.copy(bones.pelvis.position);
  pose(bones); if (k >= 1) return;
  for (const [n, b] of Object.entries(bones)) { const to = b.quaternion.clone(); b.quaternion.copy(from.get(n)).slerp(to, k); } bones.pelvis.position.lerpVectors(hip, bones.pelvis.position.clone(), k);
}
const both = (f) => { f('l', 1); f('r', -1); };

/** At the wheel; `high` metres from the group to the hips. */
export const drives = (p, k, high) => over(p, k, (b) => {
  b.pelvis.position.set(p.rest.x, high / p.root.scale.y + 0.02, p.rest.z); turn(b.pelvis, -0.3); turn(b.waist, 0.05); turn(b.chest, 0.08); turn(b.neck, 0.1); turn(b.head, 0.05);
  both((e, q) => { turn(b[`${e}Thigh`], -1.2, 0, q * 0.12); turn(b[`${e}Shin`], 0.95); turn(b[`${e}Foot`], 0.1); turn(b[`${e}Toe`], 0); turn(b[`${e}Clav`], 0); turn(b[`${e}Arm`], -0.95, 0, q * 0.05); turn(b[`${e}Fore`], -0.55, 0, q * -0.15); turn(b[`${e}Hand`], 0, q * -0.5); turn(b[`${e}Grip`], -0.7); });
});

/** Bent low, to get through a door. */
export const ducks = (p, k) => over(p, k, (b) => {
  b.pelvis.position.y -= 0.24; turn(b.pelvis, 0.35); turn(b.waist, 0.35); turn(b.chest, 0.25); turn(b.neck, -0.15); turn(b.head, -0.1);
  turn(b.lThigh, -1.25, 0, 0.08); turn(b.lShin, 1.15); turn(b.lFoot, -0.1); turn(b.rThigh, -0.75, 0, -0.05); turn(b.rShin, 1.0); turn(b.rFoot, -0.35);
});

/** Hands up, palms out; `t` seconds, for they tremble. */
export const yields = (p, k, t) => over(p, k, (b) => {
  const s = 0.03 * Math.sin(t * 19); turn(b.waist, -0.04); turn(b.chest, -0.06); turn(b.neck, 0.1); turn(b.head, 0.12);
  both((e, q) => { turn(b[`${e}Arm`], -1.25 + s, 0, q * 0.75); turn(b[`${e}Fore`], -1.55 - s, 0, q * 0.1); turn(b[`${e}Hand`], -0.25, q * 0.5); turn(b[`${e}Grip`], 0.05); });
});

/** Dragged by the chest: head forward, arms that look for a hold, knees that give; `t` seconds. */
export const dragged = (p, k, t) => over(p, k, (b) => {
  const s = Math.sin(t * 11), c = Math.cos(t * 9); b.pelvis.position.y -= 0.16; turn(b.pelvis, 0.3, 0.12 * s); turn(b.waist, 0.3, 0.1 * c); turn(b.chest, 0.15, -0.15 * s); turn(b.neck, 0.1); turn(b.head, -0.25, 0.2 * s);
  turn(b.lThigh, -0.9 + 0.25 * s); turn(b.lShin, 1.1 - 0.2 * s); turn(b.rThigh, -0.35 - 0.25 * s); turn(b.rShin, 0.85 + 0.2 * s);
  both((e, q) => { turn(b[`${e}Arm`], -0.7 + 0.35 * q * s, 0, q * (0.55 + 0.15 * c)); turn(b[`${e}Fore`], -1.1 - 0.3 * q * c); });
});

/** Weight thrown back, to pull. */
export const hauls = (p, k) => over(p, k, (b) => {
  b.pelvis.position.y -= 0.09; b.pelvis.position.z -= 0.08; turn(b.pelvis, -0.1); turn(b.waist, -0.12); turn(b.chest, -0.1); turn(b.neck, 0.12); turn(b.head, 0.14);
  turn(b.lThigh, -0.62, 0, 0.06); turn(b.lShin, 0.5); turn(b.lFoot, 0.2); turn(b.rThigh, 0.02, 0, -0.08); turn(b.rShin, 0.42); turn(b.rFoot, -0.3);
});

/** A fist after him who drives off. */
export const threatens = (p, k, t) => over(p, k, (b) => { const s = Math.sin(t * 9); turn(b.rArm, -2.1 + 0.18 * s, 0, -0.35); turn(b.rFore, -0.9 - 0.35 * s); turn(b.rGrip, -1.5); });

/** An arm that shows the way out. */
export const points = (p, k) => over(p, k, (b) => { turn(b.lArm, -1.15, 0, 0.12); turn(b.lFore, -0.3); turn(b.lHand, 0.1); turn(b.waist, 0.06); });

/** Telephone at the ear, as in crowd.js. */
export const telephones = (p) => { p.bones.rArm.rotation.set(-0.75, 0, -0.35); p.bones.rFore.rotation.set(-2.25, 0, 0); };

/** Brings a hand to a point of the world, by `k` of the way from where it is. The group must know where it stands. */
export function grabs(p, side, at, k) {
  if (k <= 0) return; p.group.updateMatrixWorld(true); p.back = p.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const q = side === 'l' ? 1 : -1, hand = p.bones[`${side}Hand`].getWorldPosition(V()).lerp(at, k);
  p.reach(`${side}Arm`, `${side}Fore`, `${side}Hand`, p.root.worldToLocal(hand), V(q * 0.75, -0.8, -0.25)); turn(p.bones[`${side}Grip`], -0.9 * k);
}
