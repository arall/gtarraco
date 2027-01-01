import * as THREE from 'three';
import { LOOSE } from './driving.js';

/**
 * A person whose body falls by itself: thirteen parts in the world of Jolt that src/street/driving.js keeps, hung together with joints that bend as far as ours do.
 * It takes the person (`Human` of human.js, `Person` of folk.js) as he stands or walks at that moment. Whoever owns the world steps it; then `update` moves the bones.
 */
const ARMS = { pull: 420, holds: 34, most: 330, lasts: 1.4, low: 0.24 };   // of hands that go before a fall: N a metre, N a m/s, N at most; seconds; metres of the chest over the ground at which he lies
const V = (...p) => new THREE.Vector3(...p), X = V(1, 0, 0), Y = V(0, 1, 0), KG = 75;
/** Bone, the part it hangs on, share of the weight, where it runs in its own space (or to which bone, and how much further), radius, share of the stiffness, joint.
 * Joints: [least, most] radians about x; or { mid: where it is at ease [about x, about z], cone, twist }. All guessed after the reach of a healthy adult. */
const PARTS = [
  ['pelvis', null, 0.16, [[-0.07, 0, 0], [0.07, 0, 0]], 0.105],
  ['chest', 'pelvis', 0.34, [[0, 0.02, 0.02], [0, 0.3, 0.02]], 0.135, 1, { mid: [0.25, 0], cone: 0.55, twist: 0.45 }],
  ['head', 'chest', 0.08, [[0, 0.05, 0.02], [0, 0.12, 0.02]], 0.095, 0.35, { mid: [0, 0], cone: 0.65, twist: 0.9 }],
  ...['l', 'r'].flatMap((e) => { const s = e === 'l' ? 1 : -1; return [
    [`${e}Thigh`, 'pelvis', 0.1, [`${e}Shin`, 1], 0.07, 0.7, { mid: [-0.7, 0.15 * s], cone: 0.95, twist: 0.35 }],
    [`${e}Shin`, `${e}Thigh`, 0.055, [`${e}Foot`, 1], 0.05, 0.45, [0, 2.4]],
    [`${e}Foot`, `${e}Shin`, 0.015, [[0, -0.035, -0.03], [0, -0.045, 0.13]], 0.035, 0.2, { mid: [0.15, 0], cone: 0.45, twist: 0.2 }],
    [`${e}Arm`, 'chest', 0.028, [`${e}Fore`, 1], 0.045, 0.3, { mid: [-0.6, 0.85 * s], cone: 1.4, twist: 0.8 }],
    [`${e}Fore`, `${e}Arm`, 0.022, [`${e}Hand`, 1.35], 0.038, 0.18, [-2.5, 0]]]; }),
];
/** Pairs that lie over each other at ease and must not push. */
const BESIDE = [['lThigh', 'rThigh'], ['lArm', 'pelvis'], ['rArm', 'pelvis'], ['lFore', 'pelvis'], ['rFore', 'pelvis'], ['lFore', 'lThigh'], ['rFore', 'rThigh'], ['lFore', 'chest'], ['rFore', 'chest']];
let filter = null, groups = 1;

export class Ragdoll {
  /** `driving`: the Driving whose world he falls in; `v`: m/s he has already; `stiff`: Nm with which the joints resist, 0 for a cloth doll; `braces`: he puts his hands out to the side he falls to. */
  constructor(driving, person, { v = [0, 0, 0], stiff = 14, braces = false } = {}) {
    const { Jolt, bodies, system } = driving, scale = person.root.getWorldScale(V()).x, at = new Map(PARTS.map(([n], i) => [n, i]));
    Object.assign(this, { driving, person, scale, parts: {}, joints: [], calm: 0, braces, age: 0 }); person.group.updateWorldMatrix(true, true);
    if (!filter) { filter = new Jolt.GroupFilterTable(PARTS.length); filter.AddRef(); for (const [a, b] of [...PARTS.filter((p) => p[1]).map((p) => [p[0], p[1]]), ...BESIDE]) filter.DisableCollision(at.get(a), at.get(b)); }
    const own = groups++;
    PARTS.forEach(([name, , share, run, radius], i) => {
      const bone = person.bones[name], [a, b] = (typeof run[0] === 'string' ? [V(), person.bones[run[0]].position.clone().multiplyScalar(run[1])] : run.map((p) => V(...p))).map((p) => p.multiplyScalar(scale)), r = radius * scale;
      const way = b.clone().sub(a), mid = a.clone().add(b).multiplyScalar(0.5), turn = new THREE.Quaternion().setFromUnitVectors(Y, way.clone().normalize()), p = bone.getWorldPosition(V()), q = bone.getWorldQuaternion(new THREE.Quaternion());
      driving.q.Set(turn.x, turn.y, turn.z, turn.w); const made = new Jolt.RotatedTranslatedShapeSettings(driving.vec(mid.x, mid.y, mid.z), driving.q, new Jolt.CapsuleShapeSettings(Math.max(0.01, way.length() / 2 - (typeof run[0] === 'string' ? r : 0)), r)).Create();
      driving.q.Set(q.x, q.y, q.z, q.w); const s = new Jolt.BodyCreationSettings(made.Get(), driving.at(p.x, p.y, p.z), driving.q, Jolt.EMotionType_Dynamic, LOOSE);
      s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = KG * share * scale ** 3; s.mFriction = 0.7; s.mRestitution = 0.05; s.mLinearDamping = 0.05; s.mAngularDamping = 0.35; s.mMotionQuality = Jolt.EMotionQuality_LinearCast;
      s.mCollisionGroup.SetGroupFilter(filter); s.mCollisionGroup.SetGroupID(own); s.mCollisionGroup.SetSubGroupID(i);
      const body = bodies.CreateBody(s); Jolt.destroy(s); bodies.AddBody(body.GetID(), Jolt.EActivation_Activate); bodies.SetLinearVelocity(body.GetID(), driving.vec(...v));
      this.parts[name] = Object.assign(driving.know({ body, mass: KG * share, doll: this }), { p, q });
    });
    for (const [name, on, , , , share, joint] of PARTS) if (on) this.join(on, name, joint, share * stiff);
    for (const c of this.joints) system.AddConstraint(c); driving.dolls.add(this);
  }

  /** At ease all bones are turned alike, so an axis of one is that of the other. */
  join(on, name, joint, torque) {
    const { Jolt } = this.driving, [a, b] = [this.parts[on], this.parts[name]], put = (to, v, q) => { const w = v.clone().applyQuaternion(q); to.Set(w.x, w.y, w.z); }, hinge = Array.isArray(joint), s = hinge ? new Jolt.HingeConstraintSettings() : new Jolt.SwingTwistConstraintSettings();
    s.mSpace = Jolt.EConstraintSpace_WorldSpace; s.mMaxFrictionTorque = torque;
    if (hinge) { for (const k of [1, 2]) { s[`mPoint${k}`].Set(b.p.x, b.p.y, b.p.z); const { q } = k === 1 ? a : b; put(s[`mHingeAxis${k}`], X, q); put(s[`mNormalAxis${k}`], Y, q); } [s.mLimitsMin, s.mLimitsMax] = joint; } else {
      const way = name === 'chest' || name === 'head' ? Y : name.endsWith('Foot') ? V(0, 0, 1) : V(0, -1, 0), square = name.endsWith('Foot') ? X : V(0, 0, 1), mid = a.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(joint.mid[0], 0, joint.mid[1], 'ZXY')));
      for (const k of [1, 2]) { s[`mPosition${k}`].Set(b.p.x, b.p.y, b.p.z); const q = k === 1 ? mid : b.q; put(s[`mTwistAxis${k}`], way, q); put(s[`mPlaneAxis${k}`], square, q); }
      s.mNormalHalfConeAngle = s.mPlaneHalfConeAngle = joint.cone; s.mTwistMinAngle = -joint.twist; s.mTwistMaxAngle = joint.twist;
    }
    this.joints.push(s.Create(a.body, b.body)); Jolt.destroy(s);
  }

  /** A blow of so many kg m/s to one part, at a point of the world or in its middle. */
  hit(name, [x, y, z], at) {
    const { Jolt, bodies } = this.driving, { body } = this.parts[name], id = body.GetID(), j = new Jolt.Vec3(x, y, z); bodies.ActivateBody(id);
    if (at) bodies.AddImpulse(id, j, this.driving.at(...at)); else bodies.AddImpulse(id, j); Jolt.destroy(j); this.calm = 0;
  }
  /** The part nearest to a line of sight, no further than `most` metres beside it: { name, at }. */
  nearest(ray, most = 0.2) { let best = null; for (const [name, { body }] of Object.entries(this.parts)) { const c = body.GetCenterOfMassPosition(), p = V(c.GetX(), c.GetY(), c.GetZ()), d = ray.distanceToPoint(p); if (d < most) { most = d; best = { name, at: p.toArray() }; } } return best; }
  get speed() { const v = this.parts.pelvis.body.GetLinearVelocity(); return Math.hypot(v.GetX(), v.GetY(), v.GetZ()); }

  /** After the world was stepped: bones where the parts are. `calm` counts the seconds he has lain still. */
  update(dt) {
    const { person: { bones: b, group, root }, parts, scale } = this, inv = (q) => q.clone().invert(), none = new THREE.Quaternion();
    for (const o of Object.values(parts)) { const p = o.body.GetPosition(), r = o.body.GetRotation(); o.p.set(p.GetX(), p.GetY(), p.GetZ()); o.q.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW()); }
    const { pelvis, chest, head } = parts; group.position.set(pelvis.p.x, pelvis.p.y - 0.93 * scale, pelvis.p.z); group.updateMatrixWorld(true);
    b.pelvis.position.copy(root.worldToLocal(pelvis.p.clone())); b.pelvis.quaternion.copy(inv(root.getWorldQuaternion(new THREE.Quaternion())).multiply(pelvis.q));
    // Back and neck have two bones for one joint: they share the bend
    for (const [low, high, from, to] of [['waist', 'chest', pelvis, chest], ['neck', 'head', chest, head]]) { const whole = inv(from.q).multiply(to.q); b[low].quaternion.copy(none).slerp(whole, 0.5); b[high].quaternion.copy(inv(b[low].quaternion).multiply(whole)); }
    for (const e of 'lr') {
      const [thigh, shin, foot, arm, fore] = ['Thigh', 'Shin', 'Foot', 'Arm', 'Fore'].map((n) => parts[e + n].q);
      b[`${e}Thigh`].quaternion.copy(inv(pelvis.q).multiply(thigh)); b[`${e}Shin`].quaternion.copy(inv(thigh).multiply(shin)); b[`${e}Foot`].quaternion.copy(inv(shin).multiply(foot));
      b[`${e}Arm`].quaternion.copy(inv(chest.q.clone().multiply(b[`${e}Clav`].quaternion)).multiply(arm)); b[`${e}Fore`].quaternion.copy(inv(arm).multiply(fore));
    }
    group.updateMatrixWorld(true); this.calm = this.speed < 0.15 ? this.calm + dt : 0; if (this.braces) this.brace(dt);
  }

  /** Hands out to where he falls, and they take some of it. What pulls a hand pushes the chest, so nothing comes from nowhere. */
  brace(dt) {
    this.age += dt; const { driving, parts, person: { bones }, scale } = this, { chest } = parts, { ground } = driving.town, high = chest.p.y - ground.top(chest.p.x, chest.p.z), up = V(0, 1, 0).applyQuaternion(chest.q);
    if (!(dt > 0) || this.age > ARMS.lasts || high < ARMS.low * scale) { this.hands = null; return; } const tilt = Math.hypot(up.x, up.z); if (tilt < 0.18) return;
    const way = V(up.x / tilt, 0, up.z / tilt), now = {}, share = Math.min(1, (tilt - 0.18) / 0.25);
    for (const e of 'lr') {
      const arm = parts[`${e}Arm`], fore = parts[`${e}Fore`], hand = bones[`${e}Hand`].position.clone().multiplyScalar(scale).applyQuaternion(fore.q).add(fore.p), goal = arm.p.clone().addScaledVector(way, 0.36 * scale); goal.y -= 0.34 * scale; goal.y = Math.max(goal.y, ground.top(goal.x, goal.z) + 0.04);
      const off = now[e] = hand.clone().sub(arm.p), was = this.hands?.[e]; if (!was) continue;
      // reckoned to the end of the step, or it would shake at few frames
      const j = goal.sub(hand).multiplyScalar(ARMS.pull).addScaledVector(off.clone().sub(was).divideScalar(dt), -ARMS.holds).multiplyScalar(share * dt / (1 + ARMS.holds * dt + ARMS.pull * dt * dt)); j.clampLength(0, ARMS.most * dt);
      this.hit(`${e}Fore`, j.toArray(), hand.toArray()); this.hit('chest', j.negate().toArray(), arm.p.toArray());
    }
    this.hands = now;
  }

  /** Takes the parts out of the world; he stays as he lies. */
  end() { const { driving } = this; driving.dolls.delete(this); for (const c of this.joints) driving.system.RemoveConstraint(c); this.joints = []; for (const e of Object.values(this.parts)) driving.forget(e); this.parts = {}; }
}

/** Squatting, on the way up: [bone, about x, about z to his side]. */
const SQUAT = { pelvis: [0.45], waist: [0.35], chest: [0.25], neck: [-0.2], head: [-0.3], Thigh: [-2.0, 0.14], Shin: [2.15], Foot: [-0.55], Toe: [0], Clav: [0], Arm: [-0.55, 0.12], Fore: [-0.35], Hand: [0], Grip: [-0.25] };
const E = new THREE.Euler(), ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** From where he lies back onto his feet, once the ragdoll has ended: gathers his legs under him, then stands up. Call the function it gives every frame, until it says true. He is turned the way he gets up. */
export function rise(person, ground, seconds = 1.5) {
  const { bones, group, root } = person, pelvis = bones.pelvis, hip = pelvis.getWorldPosition(V()), whole = pelvis.getWorldQuaternion(new THREE.Quaternion()), head = V(0, 1, 0).applyQuaternion(whole), up = V(0, 0, 1).applyQuaternion(whole).y > 0; let t = 0;
  // Face down he gets up towards his head, from his back towards his feet
  if (Math.hypot(head.x, head.z) > 0.3) group.rotation.set(0, Math.atan2(-head.x, -head.z) + (up ? Math.PI : 0), 0);
  group.position.set(hip.x, ground.top(hip.x, hip.z), hip.z); group.updateMatrixWorld(true); pelvis.quaternion.copy(root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(whole));
  const from = Object.entries(bones).map(([n, b]) => { const s = n[0] === 'l' && /[A-Z]/.test(n[1]) ? 1 : n[0] === 'r' && /[A-Z]/.test(n[1]) ? -1 : 0, [x, z = 0] = SQUAT[s ? n.slice(1) : n] ?? [0]; return [n, b.quaternion.clone(), new THREE.Quaternion().setFromEuler(E.set(x, 0, s * z))]; }), low = root.worldToLocal(hip.clone()), sole = person.leg?.[2] ?? 0.08, P = V(), Q = new THREE.Quaternion();
  pelvis.position.copy(low); group.updateMatrixWorld(true);
  return (dt) => {
    t = Math.min(1, t + dt / seconds); const a = ease(t / 0.55), b = ease((t - 0.45) / 0.55); person.move(0, dt); const stands = pelvis.position.clone();
    for (const [n, lies, squats] of from) bones[n].quaternion.copy(Q.copy(lies).slerp(squats, a).slerp(bones[n].quaternion, b));
    // the lower foot bears him as soon as he has it under him
    pelvis.position.copy(stands); group.updateMatrixWorld(true); const feet = ['l', 'r'].map((e) => root.worldToLocal(bones[`${e}Foot`].getWorldPosition(P).clone())), bears = V(stands.x, stands.y - Math.min(feet[0].y, feet[1].y) + sole, stands.z - (feet[0].z + feet[1].z) / 2 * (1 - b));
    pelvis.position.lerpVectors(low, bears, a).lerp(stands, b);
    // no foot goes into the ground on the way
    const under = Math.min(feet[0].y, feet[1].y) + pelvis.position.y - stands.y - sole * 0.6; if (under < 0) pelvis.position.y -= under * ease(t / 0.1); return t === 1;
  };
}

const DOLLS = 6, STILL = 1.5, LONGEST = 12, SINKS = 1.5;   // who fall by the physics at once; seconds he lies still, or falls at most, until the physics let go of him; metres under the ground
/** People of the street who are run over: they fall by the physics, lie as they came to rest, and get up. `Crowd` asks it and has its own simple fall for all others. */
export class Falls {
  constructor(driving, ground) { Object.assign(this, { driving, ground }); }

  /** Can he fall by the physics? Then he does. `afoot`: nobody need sit in a car for it, whoever asks has seen to the ground. */
  take(o, afoot = false) {
    const { driving } = this; if (driving.dolls.size >= DOLLS || !(driving.body || afoot) || o.e?.high || !driving.holds(o.x, o.z)) return false;
    o.doll = new Ragdoll(driving, o.walker, { v: [-Math.sin(o.yaw) * o.v, 0, -Math.cos(o.yaw) * o.v], braces: afoot }); o.lies = true; return true;
  }
  /** `o.fallen` is the time until he gets up. */
  move(o, dt) {
    o.time += dt; o.fallen -= dt;
    if (o.doll) {
      o.doll.update(dt); const { x, y, z } = o.doll.parts.pelvis.p; o.x = x; o.z = z; o.y = this.ground.top(x, z);
      if (o.doll.calm > STILL || o.time > LONGEST || !this.driving.holds(x, z) || y < o.y - SINKS) this.free(o); o.fallen = Math.max(o.fallen, 0.5); return;
    }
    if (!o.up) { if (o.fallen > 0) return; o.up = rise(o.walker, this.ground); o.yaw = o.walker.group.rotation.y; }
    o.fallen = 0.01; if (o.up(dt)) { o.up = null; o.lies = false; o.fallen = o.v = 0; if (o.shoved) o.glare = 2.6; }
  }
  free(o) { o.doll?.end(); o.doll = null; }
}
