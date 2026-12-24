import * as THREE from 'three';
import { unpack } from '../landmarks/figure.js';
import { SHADOW } from '../sight.js';

/**
 * People who walk. A person is put together from pieces (scripts/people.mjs) and hung on bones; `look` says which and in what colours:
 * { sex, hair, top, low, bag, scale, wide, age, skin, hairs, tops, lows, shoes, sandals, bags, pattern: 'plain' | 'stripes' | 'print', second }.
 * `someone(wardrobe, dice)` makes looks as they are met in the town. Forward is -z; feet on y = 0.
 */
const BONES = [['pelvis', null, [0, 0.93, 0], [0, 1.02, 0]], ['chest', 'pelvis', [0, 1.08, 0], [0, 1.42, 0]], ['head', 'chest', [0, 1.5, 0], [0, 1.7, 0]],
  ...[['l', 1], ['r', -1]].flatMap(([e, q]) => [
    [`${e}Arm`, 'chest', [q * 0.172, 1.41, -0.01], [q * 0.312, 1.159, -0.05]], [`${e}Fore`, `${e}Arm`, [q * 0.312, 1.159, -0.05], [q * 0.44, 0.84, 0.07]],
    [`${e}Thigh`, 'pelvis', [q * 0.09, 0.9, 0], [q * 0.103, 0.48, 0.046]], [`${e}Shin`, `${e}Thigh`, [q * 0.103, 0.48, 0.046], [q * 0.115, 0.09, -0.03]], [`${e}Foot`, `${e}Shin`, [q * 0.115, 0.075, -0.03], [q * 0.15, 0.03, 0.14]]])];
const INDEX = Object.fromEntries(BONES.map(([n], i) => [n, i])), LINES = BONES.map(([, , a, b]) => new THREE.Line3(new THREE.Vector3(...a), new THREE.Vector3(...b))), near = new THREE.Vector3();
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SKIN = 0, HEAD = 1, TOP = 2, LOW = 3, SHOE = 4, BAG = 5;

/** Up to four [bone, share] for a point of a piece. */
function weigh(p, zone, piece) {
  if (zone === HEAD) return [[INDEX.head, 1]];
  if (zone === BAG) return [[INDEX.chest, 1]];
  if (/skirt|maxi/.test(piece)) {   // hanging cloth goes with both legs, the less the nearer to the middle
    const left = soft(-0.15, 0.15, p.x), leg = 1 - soft(0.72, 0.98, p.y), shin = leg * 0.55 * (1 - soft(0.25, 0.6, p.y)), k = 0.8;
    return [[INDEX.pelvis, 1 - leg * k], [INDEX.lThigh, left * leg * k], [INDEX.rThigh, (1 - left) * leg * k]].concat(shin > 0 ? [[p.x > 0 ? INDEX.lShin : INDEX.rShin, shin * Math.abs(left - 0.5)]] : []);
  }
  const all = BONES.map(([name], i) => {
    const side = name[0] === 'l' ? 1 : name[0] === 'r' ? -1 : 0, own = /^(pelvis|chest)$/.test(name);
    if (name === 'head' || (side && p.x * side < 0) || (zone === LOW && /Arm|Fore|chest/.test(name)) || (zone === SHOE && !/Foot|Shin/.test(name))) return [i, 0];
    const d = LINES[i].closestPointToPoint(p, true, near).distanceTo(p) - (own ? 0.11 : /Thigh/.test(name) ? 0.075 : 0.045);
    return [i, Math.exp(-Math.max(0, d + 0.05) / 0.018)];
  }).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return all;
}

let pieces = null;
export async function loadPeople() {
  const base = `${import.meta.env.BASE_URL}people/`, [bin, wardrobe] = await Promise.all([fetch(`${base}pieces.bin`).then((r) => r.arrayBuffer()), fetch(`${base}wardrobe.json`).then((r) => r.json())]);
  pieces = unpack(bin);
  return wardrobe;
}
const ready = new Map();
function piece(name, zone) {
  if (ready.has(name)) return ready.get(name);
  const g = pieces[name], P = g.attributes.position, N = g.attributes.normal, n = P.count, at = new Uint8Array(n * 4), share = new Float32Array(n * 4), normal = new Float32Array(n * 3), hair = new Float32Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const w = weigh(v.fromBufferAttribute(P, i), zone, name), sum = w.reduce((s, [, x]) => s + x, 0) || 1;
    w.forEach(([b, x], j) => { at[4 * i + j] = b; share[4 * i + j] = x / sum; });
    normal[3 * i] = N.getX(i); normal[3 * i + 1] = N.getY(i); normal[3 * i + 2] = N.getZ(i); hair[i] = zone === HEAD ? g.attributes.hollow.getX(i) : 0;
  }
  const out = { n, position: P.array, normal, at, share, hair, index: g.index.array, zone }; ready.set(name, out);
  return out;
}

function body(look, far) {
  const s = look.sex, wear = [[`skin_${look.top === 'tank' ? 'open' : look.top === 'long' ? 'long' : 'tee'}`, SKIN], [`head_${look.hair}`, HEAD], [`top_${look.top}`, TOP], [`low_${look.low}`, LOW], [/shorts|skirt/.test(look.low) ? 'legs' : 'calves', SKIN]].map(([n, z]) => [`${s}_${n}`, z]);
  if (!look.sandals) wear.push([`${s}_shoes`, SHOE]);
  if (look.bag) wear.push([`bag_${look.bag}`, BAG]);
  const list = wear.map(([n, z]) => piece(n + (far ? '_far' : ''), z)), n = list.reduce((t, p) => t + p.n, 0), m = list.reduce((t, p) => t + p.index.length, 0);
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), at = new Uint8Array(n * 4), share = new Float32Array(n * 4), zone = new Float32Array(n), hair = new Float32Array(n), index = new Uint16Array(m);
  let v = 0, i = 0;
  for (const p of list) {
    position.set(p.position, v * 3); normal.set(p.normal, v * 3); at.set(p.at, v * 4); share.set(p.share, v * 4); zone.fill(p.zone, v, v + p.n); hair.set(p.hair, v);
    for (const k of p.index) index[i++] = k + v;
    v += p.n;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, size] of [['position', position, 3], ['normal', normal, 3], ['zone', zone, 1], ['hair', hair, 1], ['skinIndex', at, 4], ['skinWeight', share, 4]]) g.setAttribute(name, new THREE.BufferAttribute(a, size));
  return g.setIndex(new THREE.BufferAttribute(index, 1));
}

const PATTERNS = { plain: 0, stripes: 1, print: 2 };
function clothes(look) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  m.onBeforeCompile = (s) => {
    for (const k of ['skin', 'hairs', 'tops', 'lows', 'shoes', 'bags', 'second']) s.uniforms[k] = { value: new THREE.Color(look[k]) };
    s.uniforms.how = { value: new THREE.Vector4(PATTERNS[look.pattern] || 0, look.sandals ? 1 : 0, look.dress ? 1 : 0, look.hair === 'bald' ? 1 : look.hair === 'cap' ? 2 : 0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone, hair; varying float vZone, vHair; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone; vHair = hair; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 skin, hairs, tops, lows, shoes, bags, second; uniform vec4 how; varying float vZone, vHair; varying vec3 vRest;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 cloth(vec3 c, vec3 p) {
        if (how.x > 1.5) { vec2 q = vec2(atan(p.x, p.z) * 4.5, p.y * 26.), i = floor(q), f = fract(q) - .5 - .35 * (vec2(dice(i), dice(i + 7.)) - .5); float r = .16 + .2 * dice(i + 3.); return mix(c, second, step(length(f), r)); }
        if (how.x > .5) return mix(c, second, step(.55, fract(p.y * 24.)));
        return c;
      }`).replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 p = vRest, c = skin;
        if (vZone > 4.5) c = bags;
        else if (vZone > 3.5) c = p.y < .018 ? vec3(.55) : shoes;
        else if (vZone > 2.5) c = how.z > .5 ? cloth(lows, p) : lows;
        else if (vZone > 1.5) c = cloth(tops, p);
        else if (vZone > .5) { // the face, and hair over the brow and behind the ears
          bool brow = p.y > 1.722, back = p.z < -.03 && p.y > 1.585;
          if (how.w > .5 && how.w < 1.5) { brow = false; back = p.z < -.03 && p.y > 1.6 && p.y < 1.685; }
          c = vHair > .5 || back || (brow && p.z < .075) ? hairs : skin;
          if (how.w > 1.5 && p.y > 1.7) c = bags;
          if (!brow && p.z > .08 && abs(p.y - 1.592) < .0055 && abs(p.x) < .024) c *= vec3(.72, .5, .48);
          vec2 e = vec2(abs(p.x) - .031, p.y - 1.655); if (p.z > .06 && length(e * vec2(1., 1.9)) < .0125) c = length(e) < .0055 ? vec3(.03) : vec3(.75);
          if (p.z > .06 && abs(p.y - 1.677 - .1 * (.03 - abs(abs(p.x) - .031))) < .0035 && abs(abs(p.x) - .031) < .018) c = hairs;
        } else if (how.y < .5 && p.y < .085) c = shoes;
        else if (how.y > .5 && p.y < .11) { if (p.y < .014 || (abs(p.z - .07) < .016) || (abs(p.z + .045) < .014 && p.y > .05)) c = shoes; }
        diffuseColor.rgb = c;
      }`);
  };
  m.customProgramCacheKey = () => 'walker';
  return m;
}

/** One of [[thing, weight] ...]. */
const pick = (list, dice) => { let at = dice() * list.reduce((s, [, w]) => s + w, 0); for (const [thing, w] of list) if ((at -= w) < 0) return thing; return list.at(-1)[0]; };

/** Somebody one may meet in the town: `dice()` gives numbers from 0 to 1. */
export function someone(W, dice) {
  const [from, sex] = pick(Object.entries(W.people).flatMap(([a, [m, w]]) => [[[+a, 'man'], m], [[+a, 'woman'], w]]), dice), age = from + dice() * 5, S = W[sex], old = Math.min(1, Math.max(0, (age - 50) / 25));
  const outfit = pick(S.outfits.map(([o, w]) => [o, w * [o.top, o.low].reduce((k, n) => k * (1 + ((S.old[n] ?? 1) - 1) * old), 1)]), dice), C = W.colours, colour = (n) => pick(C[n], dice);
  const top = sex === 'woman' ? 'women' : outfit.top === 'shirt' || outfit.top === 'long' ? 'shirt' : 'tee', tops = colour(top), denim = outfit.low === 'jeans' || (outfit.low === 'shorts' && dice() < S.denim), sandals = dice() < S.sandals;
  const grey = dice() < Math.min(0.95, Math.max(0, (age - 38) / 35)) * (sex === 'woman' && age < 75 ? 0.35 : 1), bell = dice() + dice() + dice() - 1.5;
  return { sex, age, ...outfit, hair: pick(S.hair.map(([h, w]) => [h, h === 'bald' ? w * (0.2 + 3 * old) : h === 'long' || h === 'tail' ? w * (1 - 0.85 * old) : w]), dice), bag: pick(S.bag, dice), pattern: pick(S.pattern, dice), sandals,
    scale: ((sex === 'man' ? 1.75 : 1.62) - 0.07 * old + bell * 0.09) / 1.75, wide: 0.95 + 0.13 * dice() + 0.1 * old * dice() + (dice() < 0.15 ? 0.12 : 0), pace: 1.36 - 0.42 * old + bell * 0.12,
    skin: pick(W.skin, dice), hairs: grey ? W.grey[Math.min(2, Math.floor(Math.max(0, age - 45) / 13))] : pick(W.hair, dice), tops, lows: outfit.dress ? tops : denim ? colour('denim') : sex === 'woman' && /skirt|maxi|wide/.test(outfit.low) ? colour('women') : colour('low'),
    shoes: colour(sandals ? 'sandals' : 'shoes'), bags: colour('bag'), second: colour('print') };
}

export class Walker {
  constructor(look) {
    this.group = new THREE.Group(); this.phase = 0; this.pace = 0; this.time = 0;
    const list = BONES.map(([name]) => Object.assign(new THREE.Bone(), { name })), root = this.root = new THREE.Group();
    BONES.forEach(([, parent, a], i) => { const up = parent ? BONES[INDEX[parent]][2] : [0, 0, 0]; list[i].position.set(a[0] - up[0], a[1] - up[1], a[2] - up[2]); (parent ? list[INDEX[parent]] : root).add(list[i]); });
    this.bones = Object.fromEntries(list.map((b) => [b.name, b]));
    root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list); root.rotation.y = Math.PI; this.group.add(root);
    this.dress(look);
  }

  /** Becomes somebody else. */
  dress(look) {
    this.undress();
    this.look = look; this.old = Math.min(1, Math.max(0, ((look.age || 30) - 60) / 25));
    this.root.scale.set((look.scale || 1) * (look.wide || 1), look.scale || 1, (look.scale || 1) * (look.wide || 1));
    const material = clothes(look);
    this.meshes = [false, true].map((far) => {
      const m = new THREE.SkinnedMesh(body(look, far), material);
      this.root.add(m); m.bind(this.skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = !far; m.layers.enable(SHADOW);
      return m;
    });
  }
  undress() { for (const m of this.meshes || []) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }

  /** Which version is drawn, and whether it throws a shadow. */
  detail(far, shadow) { this.meshes[0].visible = !far; this.meshes[1].visible = far; for (const m of this.meshes) if (shadow) m.layers.enable(SHADOW); else m.layers.disable(SHADOW); }

  /** Sits on something `high` metres over the feet; `way`: 0 to 1, how the arms and legs lie. */
  sit(high, way, dt) {
    const { bones: b } = this, size = this.root.scale.y, breath = Math.sin((this.time += dt) * 1.5) * 0.01, turn = Math.sin(this.time * 0.23 + way * 20);
    for (const [e, out] of [['l', 1], ['r', -1]]) {
      b[`${e}Thigh`].rotation.set(-1.5, 0, out * (0.06 + 0.1 * way)); b[`${e}Shin`].rotation.x = 1.38 + 0.2 * way; b[`${e}Foot`].rotation.x = 0.1 - 0.2 * way;
      b[`${e}Arm`].rotation.set(-0.12 - 0.12 * way, 0, -out * 0.3); b[`${e}Fore`].rotation.x = -0.5 - 0.2 * way;
    }
    b.pelvis.position.y = high / size + 0.13; b.pelvis.rotation.set(0, 0, 0); b.chest.rotation.set(breath - 0.06 + 0.1 * way, 0.06 * turn, 0); b.head.rotation.set(0.06 - 0.1 * way, 0.45 * turn * turn * turn, 0);
  }

  /** Hands and head of one who talks; after `move`. */
  talk(says) {
    const { bones: b, time: t } = this, k = says ? 1 : 0.15;
    b.rArm.rotation.x -= k * (0.35 + 0.18 * Math.sin(t * 2.1)); b.rFore.rotation.x -= k * (0.95 + 0.4 * Math.sin(t * 3.4)); b.lFore.rotation.x -= k * (0.35 + 0.25 * Math.sin(t * 1.7 + 1));
    b.head.rotation.x += 0.05 * Math.sin(t * (says ? 2.6 : 1.3)); b.head.rotation.y += 0.08 * Math.sin(t * 0.9);
  }

  /** `v` metres a second. */
  move(v, dt) {
    const { bones: b, old } = this, size = this.root.scale.y; this.time += dt;
    this.pace += (v - this.pace) * Math.min(1, dt * 9);
    const p = this.pace / size, run = Math.min(1, Math.max(0, (p - 2.2) / 2.2)), go = Math.min(1, p / 1.1), stride = 0.75 + 0.42 * Math.min(p, 5.5);
    this.phase += p / stride * Math.PI * dt;
    const swing = go * (0.42 + 0.33 * run) * (1 - 0.25 * old), breath = Math.sin(this.time * 1.7) * 0.008;
    for (const [e, q] of [['l', 0], ['r', Math.PI]]) {
      const s = Math.sin(this.phase + q), c = Math.cos(this.phase + q), out = e === 'l' ? 1 : -1, flex = go * (0.1 + (0.75 + 0.7 * run) * Math.max(0, c));
      b[`${e}Thigh`].rotation.x = -swing * s - 0.12 * go - 0.15 * run; b[`${e}Shin`].rotation.x = flex + 0.12 * run; b[`${e}Foot`].rotation.x = go * (0.22 * Math.max(0, -s) - 0.12 * Math.max(0, s));
      b[`${e}Arm`].rotation.set(swing * 0.85 * s, 0, -out * (0.27 - 0.06 * run)); b[`${e}Fore`].rotation.x = -0.14 - 0.15 * go - 1.15 * run;
    }
    // the lower foot stands on the ground; who runs leaves it for a moment
    const reach = (e) => {
      const t = b[`${e}Thigh`].rotation.x, k = t + b[`${e}Shin`].rotation.x, f = k + b[`${e}Foot`].rotation.x, sole = (y, z) => y * Math.cos(f) - z * Math.sin(f);
      return 0.41 * Math.cos(t) + 0.415 * Math.cos(k) - 0.03 * Math.sin(k) - Math.min(sole(-0.075, -0.06), sole(-0.075, 0.12), sole(-0.055, 0.19));
    };
    b.pelvis.position.y = 0.03 + Math.max(reach('l'), reach('r')) + 0.04 * run * Math.max(0, Math.cos(this.phase * 2)); b.pelvis.rotation.set(0.1 * run, -0.07 * go * Math.sin(this.phase), 0);
    b.chest.rotation.set(breath + 0.03 * go + 0.08 * run + 0.16 * old, 0.15 * go * Math.sin(this.phase), 0); b.head.rotation.set(-0.12 * run - 0.1 * old, -0.08 * go * Math.sin(this.phase), 0);
  }
}
