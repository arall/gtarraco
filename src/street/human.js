import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fetchModel } from '../engine/packed_model.js';

/**
 * People with real bodies and faces, baked by scripts/street/humans.py. They move as those of walker.js do: same calls, same bones, so either can stand in for the other.
 * `human(name)` gives one; bodies, pictures and materials are shared by all who look alike.
 */
const EULER = new THREE.Euler(), Q = new THREE.Quaternion(), E1 = new THREE.Quaternion(), D = new THREE.Vector3(), loader = new GLTFLoader(), known = new Map(), soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const HUMANS = `${import.meta.env?.BASE_URL ?? '/'}people/humans/`;
const load = (name) => { if (!known.has(name)) known.set(name, fetchModel(`${HUMANS}${name}.glb`).then((b) => loader.parseAsync(b, HUMANS)).then(prepare)); return known.get(name); };

/** One stride at each of some speeds, baked by scripts/street/gait.mjs. Without it `move` works a plainer walk out. */
let gait = null;
export function readGait(bin) {
  const n = new Uint32Array(bin, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), data = new Int16Array(bin, 4 + n); let at = 0;
  for (const k of Object.values(head.kinds)) { k.wide = k.names.length * 4 + 3; k.at = at; at += head.speeds.length * head.phases * k.wide; }
  gait = { ...head, data };
}
let asked = null;
export const loadGait = () => (asked ??= fetch(`${import.meta.env?.BASE_URL ?? '/'}people/folk/gait.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(readGait).catch((e) => console.error('gait', e.message)));

/** Light goes a little into skin: red comes round the edge of the shade. */
function flesh(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Skin(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 c, const in PhysicalMaterial m, inout ReflectedLight r) {
        RE_Direct_Physical(l, p, n, v, c, m, r);
        float d = dot(n, l.direction); vec3 wrap = clamp((d + vec3(.32, .12, .06)) / (1. + vec3(.32, .12, .06)), 0., 1.) - clamp(d, 0., 1.);
        r.directDiffuse += wrap * l.color * BRDF_Lambert(m.diffuseColor) * vec3(1., .55, .42);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Skin`);
  };
  m.customProgramCacheKey = () => 'skin';
}

async function prepare({ scene, parser }) {
  const meshes = []; scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const m of meshes) { if (m.name === 'skin') flesh(m.material); if (m.name === 'eyes') m.material.envMapIntensity = 1.6; for (const t of [m.material.map, m.material.normalMap]) if (t) t.anisotropy = 8; if (['hair', 'brows', 'lashes'].includes(m.name)) Object.assign(m.material, { transparent: true, alphaTest: m.name === 'hair' ? 0.3 : 0.08, depthWrite: m.name === 'hair' }); }
  // Lighter versions use fewer of the same points.
  const far = await Promise.all((parser.json.meshes[0].extras?.lods || []).map(async (i) => { const g = meshes[0].geometry.clone(); g.attributes = meshes[0].geometry.attributes; g.setIndex(await parser.getDependency('accessor', i)); return g; }));
  return { meshes, levels: [meshes[0].geometry, ...far], bones: meshes[0].skeleton.bones.map((b) => ({ name: b.name, parent: b.parent.isBone ? b.parent.name : null, at: b.position.clone() })), inverse: meshes[0].skeleton.boneInverses };
}

export class Human {
  constructor(kind, look = {}) {
    this.look = look; this.group = new THREE.Group(); this.root = new THREE.Group(); this.root.rotation.y = Math.PI; this.group.add(this.root); this.phase = this.pace = this.time = 0;
    const list = kind.bones.map(({ name, at }) => { const b = new THREE.Bone(); b.name = name; b.position.copy(at); return b; }); this.bones = Object.fromEntries(list.map((b) => [b.name, b]));
    kind.bones.forEach(({ parent }, i) => (parent ? this.bones[parent] : this.root).add(list[i])); this.skeleton = new THREE.Skeleton(list, kind.inverse); this.rest = kind.bones[0].at.clone();
    this.measure(kind);
    this.meshes = kind.meshes.map((m) => { const o = new THREE.SkinnedMesh(m.geometry, m.material); o.name = m.name; o.bind(this.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = !['brows', 'lashes', 'teeth', 'eyes'].includes(m.name); o.receiveShadow = true; if (m.morphTargetDictionary) { o.morphTargetDictionary = m.morphTargetDictionary; o.morphTargetInfluences = m.morphTargetInfluences.slice(); } this.root.add(o); return o; });
    this.faces = this.meshes.filter((m) => m.morphTargetDictionary); this.want = {}; this.now = {};
  }

  /** Lengths of the legs, for the way it walks. */
  measure(kind) {
    const at = (n) => { let y = 0, b = kind.bones.find((x) => x.name === n); while (b) { y += b.at.y; b = kind.bones.find((x) => x.name === b.parent); } return y; };
    this.leg = [at('lThigh') - at('lShin'), at('lShin') - at('lFoot'), at('lFoot')]; this.drop = this.rest.y - at('lThigh');
    this.rest = kind.bones[0].at.clone();
  }

  /** Movements of the face, 0 to 1: open, wide, round, press, smile, blink, brows. */
  face(want, dt) {
    if (!this.faces.length) return; this.want = want; const t = this.time, shut = Math.max(0, 1 - Math.abs((t * 0.29 + (this.look.rhythm ?? 0.3) * 7) % 1 - 0.5) * 38);
    for (const n of Object.keys(this.faces[0].morphTargetDictionary)) { const v = n === 'blink' ? Math.max(shut, want.blink || 0) : want[n] || 0, k = this.now[n] = (this.now[n] || 0) + (v - (this.now[n] || 0)) * Math.min(1, dt * (n === 'blink' ? 40 : 18)); for (const m of this.faces) m.morphTargetInfluences[m.morphTargetDictionary[n]] = k; }
  }

  /** The stride of the table that fits his speed, laid on his bones. */
  strides(v, dt) {
    const { speeds, phases, kinds, data } = gait, K = kinds[this.look.sex] ?? kinds.man, { bones: b } = this, { old = 0, rhythm = 0.5 } = this.look; this.time += dt; this.pace += (Math.abs(v) - this.pace) * (1 - Math.exp(-12 * dt));
    // Longer legs make longer steps; who is old makes shorter ones
    const size = this.leg[0] + this.leg[1] + this.leg[2], scale = size / 0.948, p = Math.min(speeds.at(-1), this.pace / Math.sqrt(scale * this.root.scale.y)); let i = 0; while (i < speeds.length - 2 && speeds[i + 1] < p) i++;
    const s = (p - speeds[i]) / (speeds[i + 1] - speeds[i]), long = (i ? K.strides[i] + (K.strides[i + 1] - K.strides[i]) * s : K.strides[1]) * scale * this.root.scale.y;
    this.phase = (this.phase + 2 * Math.PI * dt * this.pace / long) % (2 * Math.PI); const at = (this.phase / (2 * Math.PI) % 1 + 1) % 1 * phases, k = Math.floor(at) % phases, t = at - Math.floor(at), base = (row, col) => K.at + (row * phases + col) * K.wide;
    const from = [base(i, k), base(i, (k + 1) % phases), base(i + 1, k), base(i + 1, (k + 1) % phases)], share = [(1 - s) * (1 - t), (1 - s) * t, s * (1 - t), s * t];
    for (let n = 0; n < K.names.length; n++) {
      let x = 0, y = 0, z = 0, w = 0; for (let j = 0; j < 4; j++) { const o = from[j] + n * 4, X = data[o], Y = data[o + 1], Z = data[o + 2], W = data[o + 3], f = j && X * x + Y * y + Z * z + W * w < 0 ? -share[j] : share[j]; x += X * f; y += Y * f; z += Z * f; w += W * f; }
      b[K.names[n]]?.quaternion.set(x, y, z, w).normalize();
    }
    const end = K.names.length * 4, go = soft(0, 0.6, p), rest = (1 - go) * Math.sin(0.85 * this.time), put = [0, 1, 2].map((c) => from.reduce((sum, o, j) => sum + data[o + end + c] * share[j], 0) / 32767 * scale); b.pelvis.position.set(this.rest.x + put[0], this.rest.y + put[1], this.rest.z + put[2]);
    const glance = Math.sin(this.time * (0.54 + 0.21 * rhythm)) ** 7, add = (n, x, y, z) => b[n].quaternion.multiply(E1.setFromEuler(EULER.set(x, y, z)));
    add('chest', 0.012 * Math.sin(this.time * 1.7) + 0.16 * old, 0, -0.02 * rest); add('neck', -0.05 * old, 0.15 * (1 - go) * glance, 0); add('head', -0.1 * old + 0.02 * rest, 0.28 * (1 - 0.7 * go) * glance, 0.02 * rest);
  }

  /** `v` metres a second: feet that stand still on the ground while they bear, hips and knees that follow them. */
  move(v, dt) {
    if (gait) { this.strides(v, dt); return; }
    const { bones: b } = this, rhythm = this.look.rhythm ?? 0.5, old = this.look.old ?? 0; this.time += dt; this.pace += (Math.abs(v) - this.pace) * (1 - Math.exp(-12 * dt));
    const [up, low, sole] = this.leg, size = (up + low + sole) / 0.9, p = this.pace / size, run = soft(1.85, 3.45, p), go = soft(0, 0.85, p), step = (Math.min(0.69, 0.34 + 0.235 * p) * (0.96 + 0.08 * rhythm - 0.09 * old) + 0.46 * run) * size;
    this.phase += Math.PI * dt * this.pace / step; const cycle = this.phase / (2 * Math.PI), swing = go * Math.cos(this.phase), sway = go * Math.sin(this.phase), t = this.time, rest = (1 - go) * Math.sin(0.85 * t);
    // The hips are as high as the straighter of the legs that bear allows; from `run` 0.42 on both may be in the air, then both count.
    const legs = ['l', 'r'].map((e, i) => {
      const u = (((cycle + i * 0.5) % 1) + 1) % 1, bears = 0.6 - 0.24 * run, a = Math.max(0, (u - bears) / (1 - bears)), span = step * go * bears * 1.7, z = u < bears ? span * (0.5 - u / bears) : span * (-0.5 + soft(0, 1, a));
      const roll = go * (u < bears ? -0.24 * soft(0.12, 0, u) + 0.5 * soft(bears - 0.2, bears, u) : 0.5 * (1 - soft(0, 0.55, a)) - 0.24 * soft(0.6, 1, a)); return { e, z, roll, bears: u < bears, lift: Math.max(0, roll) * 0.14 * size + go * Math.sin(Math.PI * a) ** 1.5 * (0.055 + 0.2 * run) * size };
    });
    const L = (up + low) * (0.9985 - 0.03 * run), hip = Math.min(...legs.filter((q) => q.bears || run > 0.4).map((q) => Math.sqrt(L * L - q.z * q.z) + q.lift)) * (1 - 0.5 * go * (1 - run)) + L * 0.5 * go * (1 - run) - 0.006 * go; this.hip = (this.hip ?? hip) + (hip - (this.hip ?? hip)) * Math.min(1, dt * 30);
    b.pelvis.position.set(this.rest.x + 0.02 * sway + 0.012 * rest, sole + this.hip + this.drop, this.rest.z); b.pelvis.rotation.set(0.02 * go + 0.1 * run, -0.075 * swing, 0.035 * sway);
    for (const { e, z, roll, lift } of legs) {
      const side = e === 'l' ? 1 : -1, y = this.hip - lift;
      const reach = Math.min(up + low - 0.0004, Math.hypot(y, z)), knee = Math.PI - Math.acos(THREE.MathUtils.clamp((up * up + low * low - reach * reach) / (2 * up * low), -1, 1)), thigh = -Math.atan2(z, y) - Math.asin(low * Math.sin(knee) / reach);
      b[`${e}Thigh`].rotation.set(thigh, 0.075 * swing, -0.035 * sway); b[`${e}Shin`].rotation.x = knee; b[`${e}Foot`].rotation.x = roll - thigh - knee; b[`${e}Toe`].rotation.x = -Math.max(0, roll) * 0.8;
      const arm = side * (0.34 + 0.1 * rhythm + 0.3 * run) * swing; b[`${e}Clav`].rotation.z = side * -0.03; b[`${e}Arm`].rotation.set(arm + 0.03 * rest + 0.04, 0, side * (0.03 + 0.05 * run)); b[`${e}Fore`].rotation.set(-0.12 - 0.16 * go - 1.15 * run + 0.3 * Math.min(0, arm), 0, 0); b[`${e}Hand`].rotation.set(0, side * -0.25, 0); b[`${e}Grip`].rotation.set(-0.28 - 0.4 * run, 0, side * -0.12);
    }
    const breath = Math.sin(t * 1.7), glance = Math.sin(t * (0.54 + 0.21 * rhythm)) ** 7; b.waist.rotation.set(0.02 * go + 0.08 * run + 0.06 * old, 0.05 * swing, -0.03 * sway); b.chest.rotation.set(0.012 * breath + 0.05 * old, 0.11 * swing, -0.02 * sway - 0.03 * rest);
    b.neck.rotation.set(-0.03 * go - 0.08 * run + 0.05 * old, -0.05 * swing + 0.15 * (1 - go) * glance, 0); b.head.rotation.set(-0.06 * old - 0.08 * run + 0.02 * rest, -0.04 * swing + 0.28 * (1 - 0.7 * go) * glance, 0.02 * rest);
  }

  /** Seen by the eye that sits in it: only arms and legs are drawn. The shadow stays whole. */
  headless(on) {
    if (!this.own) { this.own = { value: false }; for (const m of this.meshes) { const old = m.material, n = m.material = old.clone(), was = old.onBeforeCompile; n.onBeforeCompile = (s, r) => { was.call(n, s, r); s.uniforms.own = this.own; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTrunk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrunk = dot(skinWeight, step(skinIndex, vec4(6.5)) + step(vec4(13.5), skinIndex) * step(skinIndex, vec4(15.5)));'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform bool own; varying float vTrunk;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (own && vTrunk > .35) discard;'); }; n.customProgramCacheKey = () => `own${old.customProgramCacheKey()}`; } }
    this.own.value = on;
  }

  /** Turns bone `n` so that the next one lies in direction `d` of the body. */
  aim(n, next, d) { const b = this.bones[n], up = b.parent.getWorldQuaternion(Q).premultiply(this.back); D.copy(this.bones[next].position).normalize().applyQuaternion(up); b.quaternion.setFromUnitVectors(D, d).multiply(up).premultiply(up.clone().invert()); b.updateMatrixWorld(true); }

  /** Brings the end of a limb of two bones to `goal`; the joint between goes to the side of `bend`. All in the space of the body. */
  reach(a, b, c, goal, bend) {
    const from = this.root.worldToLocal(this.bones[a].getWorldPosition(new THREE.Vector3())), d = goal.clone().sub(from), l1 = this.bones[b].position.length(), l2 = this.bones[c].position.length(), l = Math.min(d.length(), l1 + l2 - 0.001), k = (l1 * l1 - l2 * l2 + l * l) / (2 * l); d.normalize();
    const mid = d.clone().multiplyScalar(k).addScaledVector(bend.addScaledVector(d, -bend.dot(d)).normalize(), Math.sqrt(Math.max(0, l1 * l1 - k * k))); this.aim(a, b, mid.clone().normalize()); this.aim(b, c, d.multiplyScalar(l).sub(mid).normalize());
  }

  /** On the bike: hands on the grips, feet on the pedals. The body looks along z, the bike along -z. */
  ride(bike, { pedal, steer, v }, dt) {
    const { bones: b, group: g } = this, V = (x, y, z) => new THREE.Vector3(x, y, z); this.time += dt; bike.lean.matrixWorld.decompose(g.position, g.quaternion, g.scale);
    const lowSide = 0.02 * Math.sin(pedal); b.pelvis.position.set(0, 1.095 + this.drop, -0.27); b.pelvis.rotation.set(0.3, 0, lowSide); b.waist.rotation.set(0.12, 0, -lowSide); b.chest.rotation.set(0.12, -0.12 * steer, 0); b.neck.rotation.set(-0.14, 0.1 * steer, 0); b.head.rotation.set(-0.3, 0.35 * steer, 0); for (const e of 'lr') b[`${e}Clav`].rotation.set(0, 0, 0);
    g.updateMatrixWorld(true); this.back = this.root.getWorldQuaternion(new THREE.Quaternion()).invert(); const inBody = (p) => this.root.worldToLocal(p);
    for (const [e, s] of [['l', -1], ['r', 1]]) {   // the left of the body is where x < 0 on the bike
      const a = -pedal + (s > 0 ? 0 : Math.PI), foot = bike.lean.localToWorld(V(0.125 * s, 0.3 + Math.cos(a) * 0.17 + 0.012 + this.leg[2], 0.19 + Math.sin(a) * 0.17));
      this.reach(`${e}Thigh`, `${e}Shin`, `${e}Foot`, inBody(foot), V(-0.12 * s, 0.3, 1)); b[`${e}Foot`].quaternion.copy(b[`${e}Foot`].parent.getWorldQuaternion(Q).premultiply(this.back).invert()).multiply(E1.setFromEuler(new THREE.Euler(0.12 + 0.16 * Math.sin(a), 0, 0))); b[`${e}Toe`].rotation.x = 0;
    }
    this.grips(bike);
  }

  /** Hands on the handlebar, the left and the right by so much of the way from where they are. */
  grips(bike, left = 1, right = 1) {
    const { bones: b } = this, V = (x, y, z) => new THREE.Vector3(x, y, z), inBody = (p) => this.root.worldToLocal(p);
    for (const [e, s, k] of [['l', -1, left], ['r', 1, right]]) {
      if (k <= 0) continue; const hand = b[`${e}Hand`], fist = b[`${e}Grip`], was = [hand.quaternion.clone(), fist.quaternion.clone()];
      const grip = inBody(bike.bar.localToWorld(V(0.272 * s, 0.418, 0.03))), wrist = inBody(bike.bar.localToWorld(V(0.302 * s, 0.452, 0.118))), goal = k < 1 ? inBody(hand.getWorldPosition(V())).lerp(wrist, k) : wrist; this.reach(`${e}Arm`, `${e}Fore`, `${e}Hand`, goal, V(-0.75 * s, -0.8, -0.25));
      this.aim(`${e}Hand`, `${e}Grip`, grip.sub(wrist).normalize()); hand.quaternion.multiply(E1.setFromAxisAngle(D.copy(fist.position).normalize(), s * -1.05)); fist.rotation.set(0, 0, s * 1.25);
      if (k < 1) { hand.quaternion.copy(was[0].slerp(hand.quaternion, k)); fist.quaternion.copy(was[1].slerp(fist.quaternion, k)); }
    }
  }

  /** Sits on something `high` metres over the feet. */
  sit(high, way, dt) {
    const { bones: b } = this, t = this.time += dt, turn = Math.sin(t * 0.23 + way * 20); b.pelvis.position.set(this.rest.x, high / this.root.scale.y + 0.13, this.rest.z); b.pelvis.rotation.set(-0.08, 0, 0); b.waist.rotation.set(0.06, 0, 0); b.chest.rotation.set(0.01 * Math.sin(t * 1.5) + 0.04, 0.06 * turn, 0); b.neck.rotation.set(0.03, 0.15 * turn ** 3, 0); b.head.rotation.set(0.05, 0.3 * turn ** 3, 0);
    for (const [e, q] of [['l', 1], ['r', -1]]) { b[`${e}Thigh`].rotation.set(-1.45, 0, q * (0.08 + 0.08 * way)); b[`${e}Shin`].rotation.x = 1.35 + 0.2 * way; b[`${e}Foot`].rotation.x = 0.05; b[`${e}Toe`].rotation.x = 0; b[`${e}Arm`].rotation.set(-0.35, 0, q * 0.06); b[`${e}Fore`].rotation.set(-0.95, 0, q * -0.25); b[`${e}Hand`].rotation.set(0, q * -0.6, 0); b[`${e}Grip`].rotation.set(-0.2, 0, 0); }
  }

  /** Hands and head of one who talks; after `move`. */
  talk(says) {
    const { bones: b, time: t } = this, k = says ? 1 : 0.12, beat = Math.sin(t * 2.1) * Math.sin(t * 0.7 + 1);
    b.rArm.rotation.x -= k * (0.22 + 0.16 * beat); b.rArm.rotation.z -= k * 0.1; b.rFore.rotation.x -= k * (0.95 + 0.35 * Math.sin(t * 3.1) * beat); b.rFore.rotation.y += k * 0.35; b.rHand.rotation.set(0.15 * k * Math.sin(t * 3.1), k * 0.7, 0); b.lFore.rotation.x -= k * (0.45 + 0.25 * Math.sin(t * 1.3 + 1)); b.lArm.rotation.x -= k * 0.1;
    b.head.rotation.x += 0.05 * Math.sin(t * (says ? 2.6 : 1.1)); b.head.rotation.y += 0.07 * Math.sin(t * 0.9); b.neck.rotation.z += 0.03 * k * Math.sin(t * 1.4);
  }
}
/** `close`: seen from near, with teeth and lashes. */
export const human = async (name, look, close = true) => { const [kind] = await Promise.all([load(name), loadGait()]), h = new Human(kind, look); if (!close) for (const m of h.meshes) if (['teeth', 'lashes'].includes(m.name)) m.visible = false; return h; };
