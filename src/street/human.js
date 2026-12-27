import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * People with real bodies and faces, baked by scripts/humans.py. They move as those of walker.js do: same calls, same bones, so either can stand in for the other.
 * `human(name)` gives one; bodies, pictures and materials are shared by all who look alike.
 */
const loader = new GLTFLoader(), known = new Map(), soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const load = (name) => { if (!known.has(name)) known.set(name, loader.loadAsync(`${import.meta.env.BASE_URL}people/humans/${name}.glb`).then(prepare)); return known.get(name); };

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
    const at = (n) => { let y = 0, b = kind.bones.find((x) => x.name === n); while (b) { y += b.at.y; b = kind.bones.find((x) => x.name === b.parent); } return y; };
    this.leg = [at('lThigh') - at('lShin'), at('lShin') - at('lFoot'), at('lFoot')]; this.drop = this.rest.y - at('lThigh');
    this.meshes = kind.meshes.map((m) => { const o = new THREE.SkinnedMesh(m.geometry, m.material); o.name = m.name; o.bind(this.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = !['brows', 'lashes', 'teeth', 'eyes'].includes(m.name); o.receiveShadow = true; if (m.morphTargetDictionary) { o.morphTargetDictionary = m.morphTargetDictionary; o.morphTargetInfluences = m.morphTargetInfluences.slice(); } this.root.add(o); return o; });
    this.faces = this.meshes.filter((m) => m.morphTargetDictionary); this.want = {}; this.now = {};
  }

  /** Movements of the face, 0 to 1: open, wide, round, press, smile, blink, brows. */
  face(want, dt) {
    if (!this.faces.length) return; this.want = want; const t = this.time, shut = Math.max(0, 1 - Math.abs((t * 0.29 + (this.look.rhythm ?? 0.3) * 7) % 1 - 0.5) * 38);
    for (const n of Object.keys(this.faces[0].morphTargetDictionary)) { const v = n === 'blink' ? Math.max(shut, want.blink || 0) : want[n] || 0, k = this.now[n] = (this.now[n] || 0) + (v - (this.now[n] || 0)) * Math.min(1, dt * (n === 'blink' ? 40 : 18)); for (const m of this.faces) m.morphTargetInfluences[m.morphTargetDictionary[n]] = k; }
  }

  /** `v` metres a second: feet that stand still on the ground while they bear, hips and knees that follow them. */
  move(v, dt) {
    const { bones: b } = this, rhythm = this.look.rhythm ?? 0.5, old = this.look.old ?? 0; this.time += dt; this.pace += (Math.abs(v) - this.pace) * (1 - Math.exp(-12 * dt));
    const [up, low, sole] = this.leg, size = (up + low + sole) / 0.9, p = this.pace / size, run = soft(1.85, 3.45, p), go = soft(0, 0.85, p), step = (Math.min(0.69, 0.34 + 0.235 * p) * (0.96 + 0.08 * rhythm - 0.09 * old) + 0.46 * run) * size;
    this.phase += Math.PI * dt * this.pace / step; const cycle = this.phase / (2 * Math.PI), swing = go * Math.cos(this.phase), sway = go * Math.sin(this.phase), t = this.time, rest = (1 - go) * Math.sin(0.85 * t);
    // The hips are as high as the straighter of the legs that bear allows.
    const legs = ['l', 'r'].map((e, i) => {
      const u = (((cycle + i * 0.5) % 1) + 1) % 1, bears = 0.6 - 0.24 * run, a = Math.max(0, (u - bears) / (1 - bears)), span = step * go * bears * 1.7, z = u < bears ? span * (0.5 - u / bears) : span * (-0.5 + soft(0, 1, a));
      const roll = go * (u < bears ? -0.24 * soft(0.12, 0, u) + 0.5 * soft(bears - 0.2, bears, u) : 0.5 * (1 - soft(0, 0.55, a)) - 0.24 * soft(0.6, 1, a)); return { e, z, roll, bears: u < bears, lift: Math.max(0, roll) * 0.14 * size + go * Math.sin(Math.PI * a) ** 1.5 * (0.055 + 0.2 * run) * size };
    });
    const L = (up + low) * (0.9985 - 0.03 * run), hip = Math.min(...legs.filter((q) => q.bears || run > 0.5).map((q) => Math.sqrt(L * L - q.z * q.z) + q.lift)) * (1 - 0.5 * go * (1 - run)) + L * 0.5 * go * (1 - run) - 0.006 * go; this.hip = (this.hip ?? hip) + (hip - (this.hip ?? hip)) * Math.min(1, dt * 30);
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
/** Somebody of the crowd, with the calls of Walker: `dress` makes somebody else of him, `detail` picks the version that is drawn. */
const kinds = {};
export async function loadPassers() { await Promise.all([['man', 'passer_m'], ['woman', 'passer']].map(async ([sex, name]) => { kinds[sex] = await load(name); })); }
export class Passer {
  constructor(look) { this.group = new THREE.Group(); this.all = {}; this.dress(look); }
  dress(look) {
    const h = this.is = this.all[look.sex] ??= new Human(kinds[look.sex]); this.look = h.look = { ...look, old: Math.min(1, Math.max(0, ((look.age || 30) - 60) / 25)) }; this.group.clear(); this.group.add(h.root); h.time = (look.rhythm || 0) * 24; h.root.scale.setScalar((look.scale || 1) * (look.sex === 'man' ? 1.75 / 1.74 : 1.75 / 1.65) * (look.sex === 'man' ? 1 : 1)); this.meshes = h.meshes;
  }
  set phase(v) { this.is.phase = v; } set time(v) { this.is.time = v; } get time() { return this.is.time; } get skeleton() { return this.is.skeleton; }
  detail(far, shadow, d = far ? 30 : 10) { const m = this.meshes[0], k = kinds[this.look.sex].levels; m.geometry = k[Math.min(k.length - 1, d < 5 ? 0 : d < 14 ? 1 : 2)]; if (shadow) m.layers.enable(1); else m.layers.disable(1); }
  move(v, dt) { this.is.move(v, dt); } talk(says) { this.is.talk(says); } sit(high, way, dt) { this.is.sit(high, way, dt); }
}

export const human = async (name, look) => new Human(await load(name), look);
