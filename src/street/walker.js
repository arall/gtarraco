import * as THREE from 'three';
import { unpack } from '../landmarks/figure.js';
import { fetchModel } from '../engine/packed_model.js';
import { SHADOW } from '../engine/sight.js';

/**
 * People who walk. A person is put together from pieces (scripts/street/people.mjs) and hung on bones; `look` says which and in what colours:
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
  if (zone === SHOE || (zone === SKIN && p.y < 0.095)) return [[p.x > 0 ? INDEX.lFoot : INDEX.rFoot, 1]];
  if (zone >= 6) return [[INDEX.head, 1]];
  if (zone === HEAD) {
    const turn = soft(1.46, 1.56, p.y);
    return [[INDEX.head, turn], [INDEX.chest, 1-turn]];
  }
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
export async function loadPeople(bodies = true) {
  const base = `${import.meta.env.BASE_URL}people/`, [bin, wardrobe] = await Promise.all([bodies && fetchModel(`${base}pieces.bin`), fetch(`${base}wardrobe.json`).then((r) => r.json())]);
  if (bin) pieces = unpack(bin);
  return wardrobe;
}
const ready = new Map();
function piece(name, zone, make) {
  if (ready.has(name)) return ready.get(name);
  const g = make ? make() : pieces[name], P = g.attributes.position, N = g.attributes.normal, n = P.count, at = new Uint8Array(n * 4), share = new Float32Array(n * 4), normal = new Float32Array(n * 3), hair = new Float32Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const w = weigh(v.fromBufferAttribute(P, i), zone, name), sum = w.reduce((s, [, x]) => s + x, 0) || 1;
    w.forEach(([b, x], j) => { at[4 * i + j] = b; share[4 * i + j] = x / sum; });
    normal[3 * i] = N.getX(i); normal[3 * i + 1] = N.getY(i); normal[3 * i + 2] = N.getZ(i); hair[i] = g.attributes.hollow?.getX(i) ?? 1;
  }
  const out = { n, position: P.array, normal, at, share, hair, index: g.index.array, zone }; ready.set(name, out);
  return out;
}

// Accessories share the head bone and the body's draw call. Build each template once.
function body(look, far) {
  const s = look.sex, wear = [[`skin_${look.top === 'tank' ? 'open' : look.top === 'long' ? 'long' : 'tee'}`, SKIN], [`head_${look.hair}`, HEAD], [`top_${look.top}`, TOP], [`low_${look.low}`, LOW], [/shorts|skirt/.test(look.low) ? 'legs' : 'calves', SKIN]].map(([n, z]) => [`${s}_${n}`, z]);
  if (!look.sandals) wear.push([`${s}_shoes`, SHOE]);
  if (look.bag) wear.push([`bag_${look.bag}`, BAG]);
  const list = wear.map(([n, z]) => piece(n + (far ? '_far' : ''), z));
  const add = (...args) => list.push(piece(...args));
  if (look.rider) {
    add('helmet', 8, () => new THREE.SphereGeometry(1, 36, 16, 0, 2*Math.PI, 0, 1.62).scale(.113, .106, .139).translate(0, 1.719, -.006));
    add('rim', 7, () => new THREE.CylinderGeometry(.113, .108, .016, 36).scale(1, 1, 1.23).translate(0, 1.71, -.006));
  }
  if (look.hat) {
    const sides = far ? 10 : 32;
    add(`brim${sides}`, 6, () => new THREE.CylinderGeometry(.155, .158, .009, sides).scale(1, 1, 1.12).translate(0, 1.719, -.008));
    add(`crown${sides}`, 6, () => new THREE.CylinderGeometry(.086, .106, .105, sides).scale(1, 1, 1.16).translate(0, 1.774, -.01));
  }
  if (!far && look.shades) {
    for (const q of [-1, 1]) {
      add(`lens${q}`, 7, () => new THREE.SphereGeometry(1, 16, 8).scale(.032, .022, .006).rotateY(.24 * q).translate(.037 * q, 1.655, .098));
      add(`temple${q}`, 7, () => new THREE.BoxGeometry(.005, .006, .105).rotateY(-.16 * q).translate(.075 * q, 1.666, .042));
    }
    add('bridge', 7, () => new THREE.BoxGeometry(.025, .005, .005).translate(0, 1.663, .105));
  }
  const n = list.reduce((t, p) => t + p.n, 0), m = list.reduce((t, p) => t + p.index.length, 0);
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), at = new Uint8Array(n * 4), share = new Float32Array(n * 4), zone = new Float32Array(n), hair = new Float32Array(n), index = new Uint16Array(m);
  let v = 0, i = 0;
  for (const p of list) {
    position.set(p.position, v * 3); normal.set(p.normal, v * 3); at.set(p.at, v * 4); share.set(p.share, v * 4); zone.fill(p.zone, v, v + p.n); hair.set(p.hair, v);
    for (const k of p.index) index[i++] = k + v;
    v += p.n;
  }
  const g = new THREE.BufferGeometry();
  // Change the cut through the waist and shoulders together with the underlying skin.
  for (let j = 0; j < n; j++) {
    const y = position[j * 3 + 1], waist = Math.max(0, 1 - Math.abs(y - 1.07) / .31);
    const shoulder = Math.max(0, 1 - Math.abs(y - 1.38) / .16);
    if (zone[j] === HEAD && hair[j] < .55) {
      const tuck = 1-soft(1.474,1.535,y);
      position[3*j] *= 1-.39*tuck;
      position[3*j+2] *= 1-.38*tuck;
      position[3*j+1] -= .076*tuck;
      const jaw = 1 - soft(1.56, 1.648, y), shape = (look.rhythm ?? .5) - .5;
      position[3*j] *= 1 + .24 * jaw * shape;
      position[3*j+2] *= 1 + .09 * shape * soft(.054,.103,position[3*j+2]);
    }
    if (zone[j] === SKIN && y > 1.22 && y < 1.55 && Math.abs(position[3*j]) < .14) {
      const neck = look.top === 'tank' ? 0 : 1 - soft(1.45,1.53,y);
      position[3*j+2] *= 1 - .13*(1-soft(1.4,1.49,y)) - .18*neck;
      position[3*j] *= 1 - .24*neck;
    }
    if (zone[j] === LOW && /skirt|maxi/.test(look.low)) position[3*j+2] *= 1 + .21 * (1 - soft(.46, .95, y));
    position[j * 3] *= 1 + waist * (look.build || 0) * .52 + shoulder * (look.frame || 0);
    position[j * 3 + 2] *= 1 + waist * (look.build || 0);
  }
  for (const [name, a, size] of [['position', position, 3], ['normal', normal, 3], ['zone', zone, 1], ['hair', hair, 1], ['skinIndex', at, 4], ['skinWeight', share, 4]]) g.setAttribute(name, new THREE.BufferAttribute(a, size));
  return g.setIndex(new THREE.BufferAttribute(index, 1));
}

const PATTERNS = { plain: 0, stripes: 1, print: 2 };
function clothes(look) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  m.onBeforeCompile = (s) => {
    for (const k of ['skin', 'hairs', 'tops', 'lows', 'shoes', 'bags', 'second']) s.uniforms[k] = { value: new THREE.Color(look[k]) };
    s.uniforms.how = { value: new THREE.Vector4(PATTERNS[look.pattern] || 0, look.sandals ? 1 : 0, look.dress ? 1 : 0, look.hair === 'bald' ? 1 : look.hair === 'cap' ? 2 : 0) };
    s.uniforms.buttoned = { value: ['shirt','long'].includes(look.top) };
    s.uniforms.rider = { value: !!look.rider };
    s.uniforms.maturity = { value: soft(33, 75, look.age ?? 30) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone, hair; varying float vZone, vHair; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone; vHair = hair; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 skin, hairs, tops, lows, shoes, bags, second; uniform vec4 how; varying float vZone, vHair; varying vec3 vRest;
      uniform bool buttoned, rider;
      uniform float maturity;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 cloth(vec3 c, vec3 p) {
        float fade = 1. - smoothstep(.005, .026, fwidth(p.y));
        if (how.x > 1.5 && fade > 0.) {
          vec2 q = vec2(atan(p.x, p.z) * 4.45634, p.y * 21.), i = floor(q), f = fract(q) - .5 - .26 * (vec2(dice(i), dice(i + 7.)) - .5);
          float petal = .23 + .09 * cos(5. * atan(f.y, f.x) + 6. * dice(i));
          return mix(c, mix(vec3(.84,.46,.09), second, smoothstep(.055,.085,length(f))), fade * (1. - smoothstep(petal-.035,petal+.035,length(f))));
        }
        if (how.x > .5 && how.x < 1.5) return mix(c, second, mix(.32, smoothstep(.31,.37,abs(fract(p.y * 24.)-.5)), fade));
        return c;
      }`).replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 p = vRest, c = skin;
        if (vZone > 7.5) {
          float vent = length(vec2((abs(p.x)-.048)*92., p.z*13.));
          c = vent < 1. || abs(p.x) < .009 && abs(p.z)<.09 ? vec3(.018) : shoes;
          if (p.z < -.13 && abs(p.x) < .037 && p.y < 1.739) c = vec3(.63,.041,.018);
        }
        else if (vZone > 6.5) c = vec3(.009,.015,.022) + vec3(.035,.06,.085) * smoothstep(1.65,1.67,p.y);
        else if (vZone > 5.5) c = p.y > 1.726 && p.y < 1.75 ? bags : vec3(.68,.46,.22) * (.93 + .07 * sin(p.y * 1500.));
        else if (vZone > 4.5) c = bags;
        else if (vZone > 3.5) c = p.y < .018 ? vec3(.55) : shoes;
        else if (vZone > 2.5) c = how.z > .5 ? cloth(lows, p) : lows;
        else if (vZone > 1.5) c = cloth(tops, p);
        else if (vZone > .5) {
          float x = 1000.*abs(p.x), y = 1000.*p.y;
          if (vHair > .55) c = how.w > 1.5 && vHair > .965 ? bags : hairs*(.45+3.*(vHair-.67));
          else if (p.z > .043) {
            vec2 cheek = vec2((x-42.)/23., (y-1632.)/17.);
            c *= vec3(1.,.94,.92) + vec3(.07,-.09,-.07)*exp(-dot(cheek,cheek));
            float lip = y-1589.-.003*x*x, edge = 1.-smoothstep(15.,25.,x);
            c *= mix(vec3(1.),vec3(.83,.57,.53), 1.-smoothstep(3.*edge,5.5*edge+.01,abs(lip)));
            c *= 1.-.6*edge*(1.-smoothstep(.2,1.3,abs(lip)));
            c *= 1.-.74*(1.-smoothstep(1.,3.,length(vec2(x-9.,(y-1613.)*1.6))));
            vec2 e = vec2(x-31., y-1655.-.08*(x-31.));
            float crease = abs(e.y+11.-.016*e.x*e.x);
            float line = abs(x-15.-.55*(1613.-y));
            c *= 1.-maturity*(.19*(1.-smoothstep(0.,2.8,crease))*(1.-smoothstep(12.,20.,abs(e.x)))+.21*(1.-smoothstep(0.,4.,line))*smoothstep(1583.,1598.,y)*(1.-smoothstep(1610.,1617.,y)));
            float lid = 4.65*(1.-pow(abs(e.x)/14.,1.7)), eye = abs(e.y)-lid;
            float brow = abs(y-1675.+.012*(x-34.)*(x-34.));
            c = mix(c,hairs*.25,(1.-smoothstep(.7,3.5,brow))*(1.-smoothstep(10.,23.,abs(e.x))));
            vec3 iris = mix(vec3(.015,.009,.006),vec3(.105,.058,.027),smoothstep(2.,3.4,length(e)));
            vec3 white = vec3(.57,.52,.46)*(.8-.05*e.y);
            vec3 eyeColor = mix(iris,white,smoothstep(5.,6.,length(e)));
            eyeColor += .68*(1.-smoothstep(.4,1.5,length(e-vec2(1.8,1.8))));
            c *= 1.-.62*(1.-smoothstep(0.,2.,abs(eye)));
            c = mix(c,eyeColor,1.-smoothstep(-1.,.1,eye));
          }
          if (vHair < .55) c *= .24+1.6*vHair;
        } else if (how.y < .5 && p.y < .085) c = shoes;
        else if (how.y > .5 && p.y < .11) { if (p.y < .014 || (abs(p.z - .07) < .016) || (abs(p.z + .045) < .014 && p.y > .05)) c = shoes; }
        if (vZone > 1.5 && vZone < 3.5) {
          float closeUp = 1. - smoothstep(.001,.005,fwidth(p.y));
          if (vZone < 2.5 && p.y > 1.39) {
            float collar = length(vec2(p.x, p.z*.94));
            c *= .72 + .28*smoothstep(.087,.102,collar);
          }
          c *= 1. + closeUp * .045 * sin(1650.*p.y) * cos(1400.*(p.x+p.z));
          if (vZone < 2.5 && buttoned && p.z > .07 && abs(p.x) < .009)
            c = length(vec2(p.x,mod(p.y,.075)-.0375)) < .005 ? vec3(.79) : c*.8;
        }
        if (rider) {
          if (vZone > 1.5 && vZone < 2.5) {
            if (abs(p.x)>.20 && abs(p.y-1.275)<.008) c = shoes;
            if (p.y < .95 || p.y > 1.434) c *= .58;
          }
          if (vZone > 2.5 && vZone < 3.5) {
            vec2 pocket = abs(vec2(abs(p.x)-.08,p.y-.824));
            if (p.z < -.065 && abs(max(pocket.x,pocket.y)-.049)<.002) c = vec3(.34,.21,.103);
            c *= .87 + .26*smoothstep(.03,.13,abs(p.z));
          }
          if (vZone > 3.5 && vZone < 4.5 && (p.y<.021 || p.z<-.052)) c = vec3(.035,.065,.09);
        }
        if (vZone < .5 || (vZone > 1.5 && vZone < 5.5)) c *= .43 + .57*vHair;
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
  const hair = pick(S.hair.map(([h, w]) => [h, h === 'bald' ? w * (0.2 + 3 * old) : h === 'long' || h === 'tail' ? w * (1 - 0.85 * old) : w]), dice);
  return { sex, age, ...outfit, hair, bag: pick(S.bag, dice), pattern: pick(S.pattern, dice), sandals,
    scale: ((sex === 'man' ? 1.75 : 1.62) - 0.07 * old + bell * 0.09) / 1.75, wide: 0.95 + 0.13 * dice() + 0.1 * old * dice() + (dice() < 0.15 ? 0.12 : 0), pace: 1.36 - 0.42 * old + bell * 0.12,
    skin: pick(W.skin, dice), hairs: grey ? W.grey[Math.min(2, Math.floor(Math.max(0, age - 45) / 13))] : pick(W.hair, dice), tops, lows: outfit.dress ? tops : denim ? colour('denim') : sex === 'woman' && /skirt|maxi|wide/.test(outfit.low) ? colour('women') : colour('low'),
    shoes: colour(sandals ? 'sandals' : 'shoes'), bags: colour('bag'), second: colour('print'),
    build: dice() * .34 - .1 + old * .09, frame: dice() * .16 - .08, shades: dice() < .26, rhythm: dice(),
    hat: dice() < .1 + old * .08 && !['cap','tail'].includes(hair) };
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
    // The player's fixed outfit in main predates the sampled wardrobe (no pace).
    if (look.rider ?? (look.pace == null && look.top === 'tee' && look.low === 'jeans' && look.tops === 0x2f4a5c)) {
      look = { ...look, rider: true, shades: true, frame: .035, rhythm: .35 };
    }
    this.pace = 0; this.time = (look.rhythm || 0) * 24;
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
    this.pace += (Math.abs(v) - this.pace) * (1 - Math.exp(-12 * dt));
    const p = this.pace / size, run = soft(1.85, 3.45, p), go = soft(0, .85, p), rhythm = this.look.rhythm ?? .5;
    const step = Math.min(.69, .34 + .235 * p) * (.96 + .08 * rhythm - .09 * old) + .46 * run;
    this.phase += Math.PI * dt * p / step;
    const cycle = this.phase / (2 * Math.PI), swing = go * Math.cos(this.phase), t = this.time;
    const sway = go * Math.sin(this.phase), rest = (1 - go) * Math.sin(.85 * t);
    const hip = .824 - .066 * swing ** 2 + run * (.028 - .10 * Math.cos(this.phase - .92) ** 2);
    b.pelvis.position.set(.017 * sway + .012 * rest, hip + .105, 0);
    b.pelvis.rotation.set(0, -.065 * swing, 0);
    for (const e of ['l','r']) {
      const side = e === 'l' ? 1 : -1, u = (cycle + (side < 0 ? .5 : 0)) % 1;
      // The planted foot moves back at road speed. Ease through the return arc.
      const support = .51 - .21 * run, a = Math.max(0, (u - support) / (1 - support));
      const span = step * go / this.root.scale.x * size;
      const z = span * (support - 2 * u + 2 * soft(0, 1, a)) + .026 * side * (1 - go) * (2 * rhythm - 1);
      const lift = go * Math.sin(Math.PI * a) ** 2, pitch = lift * (.39 + .55 * run) * (1 - 1.35 * a);
      const y = hip - lift * (.1 + .21 * run), forward = z - .006 * side * swing;
      // Solve hip and knee in the sagittal plane, relative to their bent bind pose.
      const knee = Math.acos(THREE.MathUtils.clamp((y*y + forward*forward - .4225**2 - .412**2) / (2 * .4225 * .412), -1, 1));
      const thigh = .109 - Math.atan2(forward, y) - Math.atan2(.412 * Math.sin(knee), .4225 + .412 * Math.cos(knee));
      b[`${e}Thigh`].rotation.set(thigh, .065 * swing, 0);
      b[`${e}Shin`].rotation.x = knee - .295;
      b[`${e}Foot`].rotation.x = pitch - thigh - knee + .295;
      const arm = side * (.31 + .12 * rhythm + .22 * run) * (swing + .12*sway);
      b[`${e}Arm`].rotation.set(arm + .035 * rest, 0, -side * (.28 - .06 * run));
      b[`${e}Fore`].rotation.x = -.16 - .14 * go - .96 * run + .31 * arm;
    }
    const glance = Math.sin(t * (.54 + .21 * rhythm)) ** 7;
    b.chest.rotation.set(.009 * Math.sin(t * 1.7) + .035 * go + .17 * run + .13 * old, .145 * swing, .03 * sway + .04 * rest);
    b.head.rotation.set(-.14 * run - .09 * old + .025 * rest, -.08 * swing + (.43 - .33 * go) * glance, -.022 * sway);
  }
}
