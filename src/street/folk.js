import * as THREE from 'three';
import { fetchModel } from '../engine/packed_model.js';
import { SHADOW } from '../engine/sight.js';
import { Human, loadGait } from './human.js';

/**
 * The crowd, all of it in one draw. A person is a head, hair, top, low, shoes and so on out of public/people/folk/ (scripts/street/folk.py); all pieces lie in one buffer, all
 * pictures in two stacks, and what makes somebody himself (bones, dyes, girth) in two small textures. So a new shirt costs its few kilobytes once, and nothing a frame:
 * the frame pays for how many people are near, not for how many ways there are to dress them.
 * `Person` has the calls of `Walker`: dress, detail, move, sit, talk.
 */
const base = `${import.meta.env.BASE_URL}people/folk/`, BONES = 23, INKS = 8, MOST = 96, SLOTS = ['head', 'hair', 'hat', 'top', 'low', 'shoes', 'bag', 'eyes'];
/** Up to how many metres each of the four versions is drawn. */
const NEAR = [4.5, 13, 32];
let stock = null;

export async function loadFolk(renderer, { cloth = 512, skin = 1, copies = 1 } = {}) {
  const [bin] = await Promise.all([fetchModel(`${base}pieces.bin`), loadGait()]), [n, start] = new Uint32Array(bin, 0, 2), doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 8, n))); doc.pieces = Array.from({ length: copies }, (_, c) => structuredClone(doc.pieces).map((p) => ({ ...p, copy: c }))).flat();
  let points = 0, corners = 0; for (const p of doc.pieces) for (const l of p.levels) if (l) { l.v = points; l.i = corners; points += l.points; corners += l.count; }
  const make = (T, k) => new T(points * k), all = [make(Int16Array, 4), make(Int8Array, 4), make(Int16Array, 4), make(Uint16Array, 2), make(Uint8Array, 4), make(Uint8Array, 4), make(Uint8Array, 4)], index = new Uint32Array(corners);
  for (const p of doc.pieces) for (const l of p.levels) if (l) { all.forEach((a, k) => { const w = a.length / points; a.set(new a.constructor(bin, start + l.at[k], l.points * w), l.v * w); }); const own = new Uint16Array(bin, start + l.at[7], l.count); for (let i = 0; i < l.count; i++) index[l.i + i] = own[i] + l.v; if (p.copy) for (let i = 0; i < l.points; i++) all[6][4 * (l.v + i)] += p.copy * doc.cloths; }
  const g = new THREE.BufferGeometry(); [['position', 4, true], ['normal', 4, true], ['heavy', 4, true], ['uv', 2, true], ['joints', 4, false], ['shares', 4, true], ['kind', 4, false]].forEach(([name, k, unit], i) => g.setAttribute(name, new THREE.BufferAttribute(all[i], k, unit))); g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('placed', g.attributes.position);   // the same numbers, for the shader gets only three of `position`
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  const picture = async (name, w, h) => { const im = await createImageBitmap(await (await fetch(`${base}${name}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: w, resizeHeight: h }), c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); im.close(); return c.getImageData(0, 0, w, h).data; };
  // Cloths are light and dark alone, and where there are holes: two numbers a point. `copies` is for measuring what a larger wardrobe costs.
  const heap = async (letter, count, w, h, two) => { const k = two ? 2 : 4, one = w * h * k, read = async () => { const data = new Uint8Array(one * count * (two ? copies : 1)); await Promise.all(Array.from({ length: count }, async (_, i) => { let q = await picture(letter + i, w, h); if (two) { const r = new Uint8Array(one); for (let j = 0; j < w * h; j++) { r[2 * j] = q[4 * j]; r[2 * j + 1] = q[4 * j + 3]; } q = r; } for (let c = 0; c < (two ? copies : 1); c++) data.set(q, (i + c * count) * one); })); return data; };
    const t = new THREE.DataArrayTexture(await read(), w, h, count * (two ? copies : 1)); if (two) t.format = THREE.RGFormat; else t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; const send = () => { t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; }; send();
    t.userData.renew = async () => { t.image.data = await read(); send(); }; return t; };
  const [cloths, skins] = await Promise.all([heap('c', doc.cloths, cloth, cloth, true), heap('s', doc.tones.length, 1024 * skin, 512 * skin)]);
  const table = (w, h) => { const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  stock = { doc, geometry: g, cloths, skins, bones: table(BONES * 3, MOST), inks: table(INKS, MOST), by: {}, free: Array.from({ length: MOST }, (_, i) => MOST - 1 - i), people: new Set(), kinds: {} };
  for (const p of doc.pieces) ((stock.by[p.sex] ??= {})[p.slot] ??= []).push(p);
  for (const [sex, { bones, joints }] of Object.entries(doc.skeletons)) stock.kinds[sex] = { meshes: [], bones: bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: joints.map((j) => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])) };
  renderer?.initTexture(cloths); renderer?.initTexture(skins);
  // They are not kept here once the card has them: a card that was lost and is back is given them again
  renderer?.domElement.addEventListener('webglcontextrestored', () => { for (const t of [cloths, skins]) t.userData.renew().catch((e) => console.error('clothes', e.message)); });
  return stock;
}

const COMMON = `
  uniform highp sampler2D bones, inks; attribute vec4 placed, heavy, joints, shares, kind;
  mat4 bone(float i, int who) { int x = int(i) * 3; vec4 a = texelFetch(bones, ivec2(x, who), 0), b = texelFetch(bones, ivec2(x + 1, who), 0), c = texelFetch(bones, ivec2(x + 2, who), 0); return transpose(mat4(a, b, c, vec4(0., 0., 0., 1.))); }`;
const POSE = `int who = int(getIndirectIndex(gl_DrawID)) / ${SLOTS.length}; mat4 body = bone(joints.x, who) * shares.x + bone(joints.y, who) * shares.y + bone(joints.z, who) * shares.z + bone(joints.w, who) * shares.w;`;
const PLACE = `vec4 build = texelFetch(inks, ivec2(${INKS - 1}, who), 0); vec3 rest = position.xyz * 2. + heavy.xyz * .5 * build.x;
  if (build.y > 0.) { int a = int(placed.w * 32767. + .5), b = int(heavy.w * 32767. + .5); rest += (vec3(a & 1023, (a >> 10) | ((b & 31) << 5), b >> 5) - 512.) * (1.2 / 1023.) * build.y; }   // clothes laid over the seated body: scripts/street/folk_seated.py
  vec3 transformed = (body * vec4(rest, 1.)).xyz;`;

/** The only material there is for people met in the street. */
function dyed({ cloths, skins, bones, inks }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), own = { cloths: { value: cloths }, skins: { value: skins }, bones: { value: bones }, inks: { value: inks } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON} varying vec2 vAt; flat varying ivec4 vKind; flat varying int vWho; varying vec3 vRest;`).replace('#include <batching_vertex>', `${POSE}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(body) * normal;').replace('#include <begin_vertex>', `${PLACE} vAt = uv; vKind = ivec4(kind); vWho = who; vRest = position * 2.;`)
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * objectNormal;').replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', '#if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = modelMatrix * vec4(transformed, 1.);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray cloths, skins; uniform highp sampler2D inks; varying vec2 vAt; flat varying ivec4 vKind; flat varying int vWho; varying vec3 vRest;
      // POLICIA in letters four points wide and five high; p runs from 0 to 1
      const int SAYS[7] = int[7](0xE9E88, 0x69996, 0x8888F, 0xE444E, 0x78887, 0xE444E, 0x69F99);
      float police(vec2 p) { if (p.x < 0. || p.x >= 1. || p.y < 0. || p.y >= 1.) return 0.; float x = p.x * 7.; int n = int(x), i = int(fract(x) * 5.), j = int((1. - p.y) * 5.); return i > 3 ? 0. : float((SAYS[n] >> (19 - j * 4 - i)) & 1); }
      /** The uniform of the Guardia Urbana: yellow shoulders, the word on chest and back, the badge, the belt. */
      vec3 uniformed(vec3 dye, vec3 p) {
        float x = abs(p.x); if (p.y > 1.425 - .1 * (x - .1) && x > .068) dye = vec3(.72, .84, .02);
        if (p.y > 1.0 && p.y < 1.05 && x < .19) dye = vec3(.006);
        if (p.z > .04) { dye = mix(dye, vec3(.85), police((p.xy - vec2(-.135, 1.335)) / vec2(.095, .02))); if (length(p.xy - vec2(.085, 1.345)) < .02) dye = vec3(.75, .33, .03); }
        else if (p.z < 0. && x < .15) dye = mix(dye, vec3(.85), police((vec2(-p.x, p.y) - vec2(-.13, 1.3)) / vec2(.26, .05)));
        return dye;
      }
      /** The Mossos d'Esquadra. kind 4: a red yoke edged with white; 5, 6: a dark vest over it, ARRO and GEI. The word is on the back of all. */
      vec3 mosso(vec3 dye, vec3 p, float kind) {
        float x = abs(p.x); if (p.y > 1.0 && p.y < 1.05 && x < .19) dye = vec3(.006);
        if (kind < 4.5) { float yoke = p.y - 1.385 + .1 * (x - .1); if (yoke > 0. && x > .05) dye = yoke < .008 ? vec3(.8) : vec3(.46, .012, .016); if (p.z > .04 && length(p.xy - vec2(.085, 1.33)) < .018) dye = vec3(.75, .7, .5); }
        else if (x < .2 && p.y > 1.05 && p.y < 1.45) { dye *= .55; if (p.z > .04 && p.y < 1.24 && (abs(x - .1) > .055 || fract(p.y * 9.) < .1)) dye *= .6; }
        if (p.z < 0. && x < .15) dye = mix(dye, vec3(.8), police((vec2(-p.x, p.y) - vec2(-.12, 1.29)) / vec2(.24, .048))); else if (p.z > .04) dye = mix(dye, vec3(.8), police((p.xy - vec2(-.13, 1.325)) / vec2(.085, .018)));
        return dye;
      }
      vec4 ink(int i) { return texelFetch(inks, ivec2(i, vWho), 0); }
      /** The normal of a skin whose height, in metres, grows by d from this point to the next ones across and down. */
      vec3 raised(vec3 at, vec3 n, vec2 d) { vec3 a = dFdx(at), b = dFdy(at), p = cross(b, n), q = cross(n, a); float k = dot(a, p); return normalize(abs(k) * n - sign(k) * (d.x * p + d.y * q)); }`)
      .replace('#include <color_fragment>', `
        vec4 how = ink(6); int zone = vKind.y; vec3 dye = vec3(1.); float fine = 1. - smoothstep(.004, .02, fwidth(vRest.y));
        if (zone == 0) { diffuseColor = vec4(texture(skins, vec3(vAt, how.x)).rgb * ink(0).rgb, 1.); if (how.y > 5.5 && vRest.y > 1.5 && !(vRest.y > 1.665 && vRest.y < 1.715 && vRest.z > .09)) diffuseColor.rgb = vec3(.012); }
        else {
          vec4 c = texture(cloths, vec3(vAt, float(vKind.x))); c = vec4(vec3(pow(c.r, 2.2)), c.g);
          bool hangs = zone == 1 || zone == 7; if (c.a < (hangs ? mix(.18, .42, fine) : .25)) discard;
          if (zone == 6) diffuseColor.rgb = mix(vec3(.02, .009, .004), vec3(.62, .57, .52), smoothstep(.05, .5, c.r));
          else {
            float fold = c.r / .2159; int own = zone == 7 ? 1 : zone == 8 ? 5 : zone; dye = zone == 8 ? vec3(.012) : ink(own).rgb;
            if (vKind.z > 100) fold = how.y > 1.5 && how.y < 2.5 ? 1. : 1. + (fold - 1.) * .25;
            if (zone == 2) {
              vec4 second = vec4(ink(5).a, how.z, how.w, 1.);
              if (how.y > .5 && how.y < 1.5) dye = mix(dye, second.rgb, fine * smoothstep(.42, .5, abs(fract(vRest.y * 17.) - .5) * 2.) + .4 * (1. - fine));
              if (how.y > 1.5 && how.y < 2.5) dye = mix(dye, second.rgb, vKind.z > 100 ? smoothstep(.15, .5, c.r) : fine * step(length(fract(vRest.xy * vec2(16., 16.) + vec2(0., .5 * mod(floor(vRest.x * 16.), 2.))) - .5), .22));
            }
            if (how.y > 3.5) { if (zone == 2) dye = mosso(dye, vRest, how.y); } else if (how.y > 2.5) { if (zone == 2) dye = uniformed(dye, vRest); else if (zone == 5 && vRest.y < 1.708 && vRest.y > 1.672 && vRest.z < .13) dye = mod(floor(vRest.y / .012) + floor(atan(vRest.x, vRest.z - .05) * 8.), 2.) < .5 ? vec3(.8) : vec3(.01); }
            diffuseColor.rgb = dye * mix(1., clamp(fold, .25, 1.7), zone == 5 ? .5 : .85);
          }
        }`)
      // Folds, seams and pores stand out of the pictures there are: light is taken as high. Close by only, and not where two pieces of a picture meet, for the steps there are none of the cloth.
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float worn = zone == 2 || zone == 3 ? 1. : 0.; {
          vec2 ax = dFdx(vAt), ay = dFdy(vAt); float close = (1. - smoothstep(.0012, .0045, fwidth(vRest.y) + fwidth(vRest.x))) * step(max(length(ax), length(ay)), .02) * step(how.y, 2.5);
          if (close > 0. && (worn > 0. || zone == 0)) {
            vec3 i = vec3(vAt, worn > 0. ? float(vKind.x) : how.x), L = vec3(.3, .59, .11); vec2 d;
            if (worn > 0.) {   // read over some ten points of the picture: finer than that lies only what packing the pictures left in them
              float wide = max(1., .02 / max(max(length(ax), length(ay)), 1e-6)); vec2 gx = ax * wide, gy = ay * wide; float h = textureGrad(cloths, i, gx, gy).r;
              d = (vec2(textureGrad(cloths, i + vec3(gx, 0.), gx, gy).r, textureGrad(cloths, i + vec3(gy, 0.), gx, gy).r) - h) / wide * .03; }
            else { float h = dot(textureGrad(skins, i, ax, ay).rgb, L); d = vec2(dot(textureGrad(skins, i + vec3(ax, 0.), ax, ay).rgb, L), dot(textureGrad(skins, i + vec3(ay, 0.), ax, ay).rgb, L)) - h; d *= .0022; }
            normal = normalize(mix(normal, raised(-vViewPosition, normal, d), close));
          }
        }`)
      // Threads that stand up catch the light where one looks along the cloth: more on wool and cotton than on what is printed or smooth.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (worn > 0. && how.y < 2.5) { float edge = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), nap = 1. + .55 * edge * edge * edge * fine; reflectedLight.directDiffuse *= nap; reflectedLight.indirectDiffuse *= nap; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = zone == 0 ? .58 : zone == 6 ? .12 : zone == 8 ? .25 : zone == 1 ? .62 : zone == 4 ? .6 : .92;');
  };
  m.customProgramCacheKey = () => 'folk'; return m;
}

/** Only depth, for the shadows. */
function shade({ bones, inks }) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.allowOverride = false;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { bones: { value: bones }, inks: { value: inks } }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}`).replace('#include <batching_vertex>', POSE).replace('#include <begin_vertex>', PLACE).replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;'); };
  m.customProgramCacheKey = () => 'folk-shade'; return m;
}

/** All people as one mesh: three.js draws a list of ranges of the buffer in one call. One is for the eye, one, `sun`, for the shadows. */
class Throng extends THREE.Mesh {
  constructor(s, sun, people=s.people) {
    super(s.geometry, sun ? shade(s) : dyed(s));
    this.people=people;
    const n = MOST * SLOTS.length, w = Math.ceil(Math.sqrt(n)); this.isBatchedMesh = true; this.sun = sun; this.frustumCulled = false; this.receiveShadow = !sun; this.name = sun ? 'folk shade' : 'folk'; if (sun) this.layers.set(SHADOW);
    this._multiDrawStarts = new Int32Array(n); this._multiDrawCounts = new Int32Array(n); this._multiDrawCount = 0; this._colorsTexture = null; this._indirectTexture = new THREE.DataTexture(new Uint32Array(w * w), w, w, THREE.RedIntegerFormat, THREE.UnsignedIntType); this._matricesTexture = new THREE.DataTexture(new Float32Array(16), 2, 2, THREE.RGBAFormat, THREE.FloatType); this._matricesTexture.needsUpdate = true;
    this.lens = new THREE.Frustum(); this.ball = new THREE.Sphere(new THREE.Vector3(), 1.25); this.view = new THREE.Matrix4(); this.stats = { people: 0, pieces: 0, triangles: 0 };
  }
  /** Who is drawn, and how finely. The sun gets the coarser versions. */
  onBeforeRender(renderer, scene, camera) {
    const { sun } = this, ids = this._indirectTexture.image.data; this.lens.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let n = 0, people = 0, triangles = 0;
    for (const p of this.people) {
      if (!p.group.visible || (sun && !p.casts)) continue; this.ball.center.setFromMatrixPosition(p.group.matrixWorld).y += 0.9; if (!this.lens.intersectsSphere(this.ball)) continue; people++; const level = sun ? Math.max(2, p.level) : p.level;
      for (const [slot, piece] of p.wears) { const l = (p.whole && !sun && piece.levels[4]) || piece.levels[level]; if (!l || (sun && slot === 7) || (p.own?.value && !sun && ![4, 5].includes(slot))) continue; this._multiDrawStarts[n] = l.i * 4; this._multiDrawCounts[n] = l.count; ids[n++] = p.seat * SLOTS.length + slot; triangles += l.count / 3; }
    }
    this._multiDrawCount = n; this._indirectTexture.needsUpdate = true; this.stats = { people, pieces: n, triangles };
  }
}
/** The two meshes of the crowd, in a group. */
export function throng() { if (!stock.throng) { const g = stock.throng = new THREE.Group(), [eye, sun] = [new Throng(stock), new Throng(stock, true)]; g.name = 'folk'; g.add(eye, sun); g.userData = { eye, sun }; eye.layers.enable = function (c) { if (c !== SHADOW) THREE.Layers.prototype.enable.call(this, c); }; } return stock.throng; }

const C = new THREE.Color(), lin = (v) => C.set(v).toArray(), P = new THREE.Matrix4(), HAIR = { fringe: ['fringe', 'short'], tail: ['tail'], long: ['long'], short: ['short'] }, near = (list, dice) => list[Math.min(list.length - 1, Math.floor(dice * list.length))];

export class Person extends Human {
  constructor(look) { super(stock.kinds[look.sex], look); this.folkSkeleton = this.skeleton; this.level = 1; this.casts = true; this.wears = []; this.seat = stock.free.pop() ?? -1; if (this.seat >= 0) stock.people.add(this); this.dress(look); }

  dress(look) {
    if (this.seat < 0) return; const kind = stock.kinds[look.sex]; this.look = { ...look, old: Math.min(1, Math.max(0, ((look.age || 30) - 60) / 25)) }; this.time = (look.rhythm || 0) * 24; this.hip = undefined; this.pace = 0;
    kind.bones.forEach(({ name, at }) => this.bones[name].position.copy(at)); this.skeleton.boneInverses = kind.inverse; this.measure(kind);
    // Chance from the look itself: the same look is always the same person.
    let seed = Math.round((look.rhythm || 0.37) * 1e6 + (look.pace || 1) * 1e5) | 0; const dice = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rack = stock.by[look.sex], pick = (slot, ...as) => { for (const a of as) { const l = rack[slot].filter((p) => p.as === a); if (l.length) return near(l, dice()); } return near(rack[slot], dice()); }, wears = this.wears = [], put = (slot, piece) => piece && wears.push([SLOTS.indexOf(slot), piece]);
    const skin = lin(look.skin ?? 0xd3a07d), bright = skin[0] * 0.3 + skin[1] * 0.6 + skin[2] * 0.1, race = bright < 0.16 ? 'dark' : dice() < 0.03 ? 'asian' : null, heads = rack.head.filter((h) => (race ? h.as === race : !['dark', 'asian'].includes(h.as))).map((h) => [Math.abs(18 + (h.age - 0.45) * 130 - (look.age || 30)) + dice() * 14, h]).sort((a, b) => a[0] - b[0]), head = race ? heads[0][1] : heads[Math.floor(dice() * 2)][1]; put('head', head);
    const cap = look.hair === 'cap' || look.hat; this.hatted = cap; if (cap) put('hat', look.hair === 'cap' ? pick('hat', 'cap') : pick('hat', 'hat', 'flat')); if (!['bald', 'cap'].includes(look.hair) && !(cap && look.sex === 'man')) put('hair', pick('hair', ...(look.sex === 'woman' ? HAIR[look.hair] || ['long'] : dice() < 0.06 ? ['curly'] : ['short'])));
    const dress = look.dress && rack.top.some((p) => p.whole); if (dress) put('top', pick('top', look.low === 'maxi' ? 'dress_maxi' : 'dress_skirt')); else { put('top', pick('top', look.age > 45 && look.top === 'shirt' && dice() < 0.12 ? 'jacket' : look.top, 'tee')); put('low', pick('low', look.low, 'trousers')); }
    put('shoes', pick('shoes', look.sandals ? 'sandals' : look.low === 'trousers' && dice() < 0.5 ? 'leather' : 'shoes', 'shoes')); if (look.bag) put('bag', pick('bag', look.bag)); if (look.shades || (look.age > 45 && dice() < 0.45)) put('eyes', pick('eyes', look.shades ? 'shades' : 'glasses'));
    const tone = stock.doc.tones[head.skin], T = lin(`rgb(${tone})`), k = race === 'asian' ? 0 : 0.75, D = stock.inks.image.data, at = this.seat * INKS * 4, set = (i, rgb, a = 1) => D.set([...rgb, a], at + i * 4), second = lin(look.second ?? 0xffffff);
    set(0, skin.map((v, i) => 1 + (Math.min(1.5, Math.max(0.55, v * 1.12 / T[i])) - 1) * k)); set(1, lin(look.hairs ?? 0x2e2018)); set(2, lin(look.tops ?? 0xeeeeee)); set(3, lin(look.dress ? look.tops : look.lows ?? 0x23293a)); set(4, lin(look.shoes ?? 0x1d1d1f)); set(5, lin(look.bags || look.shoes || 0x6b4329), second[0]);
    set(6, [head.skin, look.pattern === 'stripes' ? 1 : look.pattern === 'print' ? 2 : { police: 3, mossos: 4, arro: 5, gei: 6 }[look.pattern] ?? 0, second[1]], second[2]); set(7, [Math.max(-0.12, Math.min(1, ((look.wide || 1) - 0.98) * 2.6 + (look.build || 0) * 0.5)), 0, 0], 0); stock.inks.needsUpdate = true;
    this.root.scale.setScalar(look.scale || 1); this.meshes = [];
  }

  /** `part`: how far he sits, 0 to 1. Half way the clothes would go through the thighs, so they change as he touches the seat. */
  settle(part) { part = THREE.MathUtils.smoothstep(part, 0.85, 1); const D = stock.inks.image.data, at = (this.seat * INKS + INKS - 1) * 4 + 1; if (this.seat < 0 || D[at] === Math.fround(part)) return; D[at] = part; stock.inks.needsUpdate = true; }
  move(...how) { super.move(...how); this.settle(0); }
  sit(...how) { super.sit(...how); this.settle(1); }

  /** Explicit cuts for the player. Keep the head and hair chosen by dress. */
  equip(parts) {
    const rack = stock.by[this.look.sex];
    this.wears = this.wears.filter(([slot]) => slot === 0 || (slot === 1 && !parts.hat.as));
    for (const [slot, { as, variant = 0 }] of Object.entries(parts)) {
      if (!as) continue;
      const piece = rack[slot].filter((p) => !p.copy && p.as === as)[variant];
      if (!piece) throw new Error(`Missing ${slot}: ${as} ${variant}`);
      this.wears.push([SLOTS.indexOf(slot), piece]);
    }
    this.level = 0; this.whole = true;   // his head has a version of its own (folk_pack.mjs)
  }

  /** Which version is drawn, and whether it throws a shadow. */
  detail(far, shadow, d = far ? 40 : 10) { const l = NEAR.findIndex((m) => d < m * (this.level > NEAR.indexOf(m) ? 0.92 : 1)); this.level = l < 0 ? 3 : l; this.casts = shadow; }

  /** After all have moved: bones into the texture. The group and its bones must know where they are. */
  static write(people=stock.people) {
    const D = stock.bones.image.data; let any = false;
    for (const p of people) { if (!p.group.visible) continue; any = true; const o = p.seat * BONES * 12; p.skeleton.bones.forEach((b, i) => { const m = P.multiplyMatrices(b.matrixWorld, p.skeleton.boneInverses[i]).elements, q = o + i * 12; D[q] = m[0]; D[q + 1] = m[4]; D[q + 2] = m[8]; D[q + 3] = m[12]; D[q + 4] = m[1]; D[q + 5] = m[5]; D[q + 6] = m[9]; D[q + 7] = m[13]; D[q + 8] = m[2]; D[q + 9] = m[6]; D[q + 10] = m[10]; D[q + 11] = m[14]; }); }
    if (any) stock.bones.needsUpdate = true;
  }
}
// One reusable indoor actor, sharing the street textures and geometry. Its
// bone slot belongs exclusively to the room, even while the street is paused.
export function indoorPerson(look) {
  if (!stock?.free.length) return null;
  const person=new Person(look), people=[person];
  stock.people.delete(person);
  person.level=0;
  // Bone matrices already contain the actor's world transform. Keep the mesh
  // at the room origin just as the main crowd mesh stays at the town origin.
  const group=new THREE.Group();
  group.add(person.group,new Throng(stock,false,people));
  return {group,person,write(){group.updateMatrixWorld(true); Person.write(people);}};
}
export const folkStats = () => ({ eye: stock.throng?.userData.eye.stats, sun: stock.throng?.userData.sun.stats, known: stock.doc.pieces.length });
