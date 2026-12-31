import { carved as finely } from './carved.js';
import * as THREE from 'three';
import { fetchModel } from '../engine/packed_model.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE } from '../city/ground.js';
import { random } from '../city/buildings.js';
import { makePlants } from '../city/plants.js';
import { SHADOW } from '../engine/sight.js';
import { bronze, unpack } from './figure.js';
import { SEATS } from './centenari.js';
import { birds, ribbon, strip, WOMAN } from './verdaguer_statue.js';
import { APART, AXIS, FLOOR, SIDE } from './castellers.js';

/** Els Despullats, the Castellers, the Font del Centenari and the Roman column, and the ways down to the car park by the Castellers. The figures come baked from `scripts/landmarks/monuments.mjs`; here they are put in their places. */
const NEAR = 26, TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

/** What the plan has wrong round the squares of the two monuments: lamps, seats and blocks as the panoramas show them. The ground and the trees are those of scripts/ground/rambla_west_ground.py. */
export function tidySquares(city, things) {
  const at = (s, t) => [-270 + 0.83282 * s - 0.55355 * t, 28 + 0.55355 * s + 0.83282 * t], out = things.filter(([kind, x, z]) => !(kind === 'lamp' && Math.hypot(x + 533.85, z + 167.88) < 0.5));
  const seats = [[-333.6, -18.75, 0], [-308.1, -18.75, 0], [-303.4, -18.75, 0], [-299.1, -18.75, 0], [-294.4, -18.75, 0], [-333.3, -6.9, Math.PI]].map(([s, t, way]) => ['seat', ...at(s, t), way - 0.5866]);
  // the lamps that the map has inside the wall of the ramp stand on the walk beside it
  const beside = out.map((f) => { if (f[0] !== 'lamp') return f; const s = (f[1] + 270) * 0.83282 + (f[2] - 28) * 0.55355, t = (f[2] - 28) * 0.83282 - (f[1] + 270) * 0.55355; return s > -329 && s < -288 && t > -9 && t < -3.5 ? ['lamp', ...at(s, -9.2), ...f.slice(3)] : f; });
  return [...beside, ['lamp', -319.5, -27.3, 0.96], ['lamp', -326.2, -16.9, 0.96], ...seats, ['cube', ...at(-316, -13.7), -0.5866], ['cube', ...at(-317.5, -12.5), -0.5866], ['litter', ...at(-324.8, -17.9), -0.5866]];
}

const normals = new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}city/despullats_n.webp`).catch((e) => { console.error('despullats_n.webp', e); return null; });

/** Two versions of one thing; `update` shows the one that suits the distance. The shadow is always that of the light one, a mesh of its own that the eye never sees. */
class Pairs {
  constructor(group) { this.group = group; this.list = []; }
  add(near, far, centre, reach = NEAR) {
    const cast = far.clone(); cast.layers.set(SHADOW); cast.frustumCulled = false; cast.castShadow = true; cast.receiveShadow = false;   // not culled: src/engine/sight.js leaves its layers alone
    for (const m of [near, far]) { m.castShadow = false; m.receiveShadow = true; this.group.add(m); }
    this.group.add(cast); this.list.push([near, far, centre, reach]); far.visible = false;
  }
update(camera) { for (const [near, far, c, reach] of this.list) { const d = camera.position.distanceTo(c); near.visible = !near.userData.waits?.(d) && d < reach; far.visible = !near.visible; } }
}

function castellers(shapes, ground, blocks, pairs) {
  const [x0, z0] = AXIS, y0 = ground.top(x0, z0), rnd = random(1999), spots = {}, o = new THREE.Object3D();
  const metal = bronze({ tone: [80, 82, 74], green: 0.55, worn: 0.5, rough: 0.7, foot: 0.75, base: y0, cloth: true }), plain = bronze({ tone: [80, 82, 74], green: 0.55, worn: 0.5, rough: 0.7, foot: 0.75, base: y0 });
  const put = (name, x, y, z, turn, size = 1) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.scale.setScalar(size); o.updateMatrix(); (spots[name] ??= []).push(o.matrix.clone()); };
  // a man on the ring at angle a, looking to the axis
  const ring = (name, a, r, y, size, askew = 0) => put(name, x0 + Math.cos(a) * r, y, z0 + Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)) + askew, size);
  const FACE = 1.02;   // one of the four looks out to this side, the next ones a quarter turn on
  const OUTER = ['push0', 'push6', 'push1', 'push5', 'push4', 'push2', 'push7', 'push3'];
  for (let i = 0; i < 38; i++) { const a = (i + 0.3 * (rnd() - 0.5)) / 38 * TAU, r = 2.57 + 0.14 * (rnd() - 0.5); ring(OUTER[(i * 3 + Math.floor(i / 8)) % 8], a, r, ground.top(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r), 0.94 + 0.1 * rnd(), 0.25 * (rnd() - 0.5)); }
  for (const [n, r, rise] of [[26, 2.1, 0.03], [19, 1.6, 0.12]]) for (let i = 0; i < n; i++) ring(`in${Math.floor(rnd() * 3)}`, (i + 0.5 + 0.3 * (rnd() - 0.5)) / n * TAU, r + 0.12 * (rnd() - 0.5), y0 + rise + 0.05 * rnd(), 0.97 + 0.07 * rnd(), 0.5 * (rnd() - 0.5));
  for (let i = 0; i < 12; i++) ring('hold', (i + 0.5) / 12 * TAU, 1.02, y0 + 0.13 + 0.06 * rnd(), 1, 0.2 * (rnd() - 0.5));
  for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) ring(f ? `up${(f * 2 + i) % 4}` : 'low', FACE + i * Math.PI / 2, SIDE + (f ? 0 : 0.05), y0 + FLOOR[f], 1.01);
  for (const [name, list] of Object.entries(spots)) {
    const pair = [shapes[name], shapes[`${name}_far`]].map((g) => { const m = new THREE.InstancedMesh(g, metal, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); return m; });
    pairs.add(...pair, new THREE.Vector3(x0, y0 + 2, z0));
  }
  const alone = (name, x, y, z, turn, reach) => pairs.add(...[shapes[name], shapes[`${name}_far`]].map((g) => { const m = new THREE.Mesh(g, name === 'crown' ? plain : metal); m.position.set(x, y, z); m.rotation.y = turn; return m; }), new THREE.Vector3(x, y + 1, z), reach);
  alone('crown', x0, y0 - 0.15, z0, -FACE - Math.PI / 4, 34);
  const heart = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.3, 1.25, 20, 1, true).translate(0, 0.625, 0), new THREE.MeshLambertMaterial({ color: 0x1c211e })); heart.position.set(x0, y0, z0); pairs.group.add(heart);   // no daylight between the legs
  for (const [name, x, z] of APART) {
    alone(name, x, ground.top(x, z), z, Math.atan2(x0 - x, z0 - z), 16);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p, i, l) => [p, l[(i + 1) % 4]])) blocks.add([x + a[0] * 0.24, z + a[1] * 0.24], [x + b[0] * 0.24, z + b[1] * 0.24], y0 + 1.8);
  }
  // the lectern with the names, on the east side
  const [lx, lz] = [-535.75, -171.75], ly = ground.top(lx, lz), brass = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.10, 0.092, 0.06), roughness: 0.55, metalness: 0.3 }), way = Math.atan2(0.65, -0.76);
  for (const g of [new THREE.BoxGeometry(0.5, 1.25, 0.2).translate(0, 0.57, 0), new THREE.BoxGeometry(0.56, 0.05, 0.42).rotateX(0.42).translate(0, 1.25, 0.02)]) { const m = new THREE.Mesh(g, brass); m.position.set(lx, ly, lz); m.rotation.y = way; m.castShadow = m.receiveShadow = true; pairs.group.add(m); }
  blocks.add([lx - 0.25, lz - 0.2], [lx + 0.25, lz + 0.2], ly + 1.2); blocks.add([lx - 0.25, lz + 0.2], [lx + 0.25, lz - 0.2], ly + 1.2);
  const edge = (i) => [x0 + Math.cos(i / 16 * TAU) * 2.8, z0 + Math.sin(i / 16 * TAU) * 2.8];
  for (let i = 0; i < 16; i++) blocks.add(edge(i), edge(i + 1), y0 + 3);
}

// ---------------------------------------------------------------- Els Despullats
const STONE = { x: -317.597, z: -18.472, turn: Math.atan2(0.8268, 0.5625), wide: 1.627, deep: 1.258, high: 1.69 };
const BED = [[-316.9, -14.63], [-314.0, -19.55], [-318.32, -22.26], [-321.3, -17.56]], KERB = 0.16, EDGE = 0.17;

/** The letters of the stone, drawn: small capitals with long tails, dark bronze. */
function letters() {
  const c = document.createElement('canvas'), k = c.getContext('2d'), M = 640;   // pixels a metre
  c.width = Math.round(STONE.wide * M); c.height = Math.round(1.25 * M);
  const word = (text, x0, x1, base, high) => {
    k.save(); k.font = `700 ${100}px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`;
    const w = k.measureText(text), h = w.actualBoundingBoxAscent; k.translate(x0 * M, base * M); k.scale((x1 - x0) * M / w.width, high * M / h); k.fillText(text, 0, 0); k.restore();
  };
  const tail = (...p) => { k.beginPath(); k.moveTo(p[0] * M, p[1] * M); k.bezierCurveTo(...p.slice(2).map((v) => v * M)); k.stroke(); };
  const draw = (tone, by) => {
    k.save(); k.translate(by, by); k.fillStyle = k.strokeStyle = tone; k.lineCap = 'round'; k.lineWidth = 0.022 * M;
    word('T', 0.2, 0.42, 0.53, 0.17); word('ARRAGONA', 0.38, 1.42, 0.63, 0.115); tail(0.19, 0.4, 0.25, 0.35, 0.36, 0.38, 0.47, 0.36); tail(0.62, 0.6, 0.69, 0.68, 0.76, 0.7, 0.82, 0.66); tail(0.33, 0.52, 0.32, 0.55, 0.3, 0.555, 0.28, 0.55);
    word('ALS', 0.16, 0.54, 0.86, 0.085); word('H', 0.67, 0.86, 0.87, 0.165); word('EROIS', 0.85, 1.41, 0.86, 0.115); tail(1.08, 0.83, 1.14, 0.91, 1.2, 0.93, 1.25, 0.89); tail(0.64, 0.7, 0.68, 0.67, 0.72, 0.7, 0.76, 0.69);
    word('DE', 0.48, 0.69, 1.11, 0.09); word('1811', 0.83, 1.15, 1.11, 0.115);
    k.restore();
  };
  draw('#b9ae97', 7); draw('#2b2a28', 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Pale limestone dressed with the point: `hits` are the marks of bullets, as [x, y, z, radius] in its own frame. `own`: the figure whose picture of relief it takes, for then it is shared with nothing else. */
const stones = new Map();
function limestone(hits = [], tone = [0.50, 0.445, 0.35], carved = false, own = '') {
  const key = JSON.stringify([hits, tone, carved, own]); if (stones.has(key)) return stones.get(key);   // one for all that is of the same stone
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...tone), roughness: 0.92 });
  m.onBeforeCompile = (s) => {
    s.uniforms.hits = { value: hits.map((h) => new THREE.Vector4(...h)) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vOwn, vFlat; ${carved ? 'attribute float hollow; varying float vHollow;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvOwn = position; vFlat = normal; ${carved ? 'vHollow = hollow;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOwn, vFlat; ${carved ? 'varying float vHollow;' : ''} ${NOISE} ${hits.length ? `uniform vec4 hits[${hits.length}];` : ''}
      vec2 face() { vec3 a = abs(vFlat); return a.y > .7 ? vOwn.xz : a.x > .7 ? vOwn.zy : vOwn.xy; }
      float peck(vec2 p) { return noise2(p * 62.) * .6 + noise2(p * 130.) * .4; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 at = face(); float f = 1. - smoothstep(.004, .02, fwidth(at.x) + fwidth(at.y)), wet = fbm(vec2(at.x * 5., at.y * .8 + 3.)), pit = 0.;
      diffuseColor.rgb *= .84 + .3 * fbm(at * 2.3) - .16 * smoothstep(.5, .85, wet) + (peck(at) - .5) * .34 * f;
      ${carved ? 'float open_ = clamp(vHollow, 0., 1.); diffuseColor.rgb *= mix(vec3(.30, .27, .22), vec3(1.), smoothstep(.0, .8, open_)); diffuseColor.rgb *= 1. - .22 * smoothstep(.55, .8, fbm(vec2(at.x * 3. + 9., at.y * 1.3)));' : ''}
      ${hits.length ? `for (int i = 0; i < ${hits.length}; i++) pit = max(pit, 1. - smoothstep(.7, 1.1, length(vOwn - hits[i].xyz) / hits[i].w + (noise2(at * 40.) - .5) * .4)); diffuseColor.rgb *= 1. - .38 * pit;` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 s = dFdx(-vViewPosition), t = dFdy(-vViewPosition); float h = peck(at) * .005 - pit * .02; vec3 R1 = cross(t, normal), R2 = cross(normal, s); float d = dot(s, R1);
        normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * R1 + dFdy(h) * R2) * f); }`);
  };
  m.customProgramCacheKey = () => `limestone${hits.length}${carved}`; stones.set(key, m);
  return m;
}

/** `carved`: the picture of the normals of the fine model (scripts/landmarks/despullats_blender.py); without it the statue is a little softer. */
function despullats(shapes, ground, blocks, pairs, group, carved) {
  const { x, z, turn, wide, deep, high } = STONE, corners = BED.map(([a, b]) => ground.top(a, b)), walk = corners.reduce((s, v) => s + v, 0) / 4, top = walk + 2.5, foot = top - high;
  const stand = (m, y) => { m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; return m; };
  const metal = () => bronze({ tone: [56, 56, 54], green: 0.3, worn: 0.25, rough: 0.35 }), near = metal(); if (carved) { carved.anisotropy = 8; Object.assign(near, { normalMap: carved, normalMapType: THREE.ObjectSpaceNormalMap }); }
  pairs.add(stand(new THREE.Mesh(shapes.despullats, near), top), stand(new THREE.Mesh(shapes.despullats_far, metal()), top), new THREE.Vector3(x, top, z), 30);
  const left = -wide / 2, rock = limestone([[left, high - 0.48, 0.38, 0.045], [left, high - 0.6, 0.06, 0.04], [left, high - 0.73, 0.28, 0.07], [left, high - 1.24, -0.36, 0.06], [left, high - 1.32, 0.03, 0.05]]);
  group.add(stand(new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep).translate(0, high / 2, 0), rock), foot), stand(new THREE.Mesh(new THREE.BoxGeometry(wide + 0.42, 0.5, deep + 0.42).translate(0, -0.25, 0), limestone()), foot));
  const text = new THREE.Mesh(new THREE.PlaneGeometry(wide, 1.25), new THREE.MeshStandardMaterial({ map: letters(), alphaTest: 0.45, roughness: 0.6, metalness: 0.2 }));
  text.geometry.translate(0, high - 0.625, deep / 2 + 0.012); group.add(stand(text, foot)); text.castShadow = false;

  // The bed: a kerb of worn limestone, a strip of rusted steel with a rail on it, and earth rising to the foot of the monument.
  const rust = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.10, 0.042, 0.028), roughness: 0.85 }), steel = new THREE.MeshStandardMaterial({ color: 0x9a9da0, roughness: 0.35, metalness: 0.5 });
  const mid = [x, z], pos = [], kerb = [], n = 8, step = 6;
  const level = (px, pz) => { let d = 1e9; BED.forEach((a, i) => { const b = BED[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); d = Math.min(d, Math.abs((px - a[0]) * (b[1] - a[1]) - (pz - a[1]) * (b[0] - a[0])) / l); }); const t = Math.min(1, d / 2); return ground.top(px, pz) + KERB + EDGE - 0.07 + (foot - 0.06 - walk - KERB - EDGE + 0.07) * t * t * (3 - 2 * t); };
  BED.forEach((a, i) => {
    const b = BED[(i + 1) % 4], P = (s, t) => { const q = [a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n], k = 0.06 + 0.94 * t / step, p = [q[0] + (mid[0] - q[0]) * k, q[1] + (mid[1] - q[1]) * k]; return [p[0], level(...p), p[1]]; };
    for (let s = 0; s < n; s++) for (let t = 0; t < step; t++) for (const q of t + 1 < step ? [P(s, t), P(s + 1, t), P(s + 1, t + 1), P(s, t), P(s + 1, t + 1), P(s, t + 1)] : [P(s, t), P(s + 1, t), P(s, t + 1)]) pos.push(...q);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.BoxGeometry(l, 0.6, 0.2), m = new THREE.Mesh(g, limestone());
    m.position.set((a[0] + b[0]) / 2, (corners[i] + corners[(i + 1) % 4]) / 2 + KERB - 0.3, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); m.receiveShadow = m.castShadow = true; group.add(m);
    const inner = (p) => [p[0] + (mid[0] - p[0]) * 0.055, p[1] + (mid[1] - p[1]) * 0.055], [c, d] = [inner(a), inner(b)], w = Math.hypot(d[0] - c[0], d[1] - c[1]), y = m.position.y + 0.3 + EDGE;
    const place = (o, up) => { o.position.set((c[0] + d[0]) / 2, y + up, (c[1] + d[1]) / 2); o.rotation.y = m.rotation.y; o.castShadow = o.receiveShadow = true; group.add(o); };
    place(new THREE.Mesh(new THREE.BoxGeometry(w, EDGE + 0.05, 0.012), rust), -EDGE / 2); place(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, w, 8).rotateZ(Math.PI / 2), steel), 0.02);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), steel); knob.position.set(c[0], corners[i] + KERB + EDGE + 0.05, c[1]); group.add(knob);
    blocks.add(a, b, walk + 2);
  });
  const soil = new THREE.BufferGeometry(); soil.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); soil.computeVertexNormals();
  const dirt = new THREE.Mesh(soil, new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(0.085, 0.06, 0.042), side: THREE.DoubleSide })); dirt.receiveShadow = true; group.add(dirt);

  // Planted as in 2025: birds of paradise round the stone but not before the letters, low yellow-green shrubs and flowers along the kerb.
  const rnd = random(1811), c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], list = [];
  const plant = (kind, u, v, w, h) => { const [a, b] = at(u, v); list.push([kind, a, b, rnd() * TAU, w, h]); };
  for (let i = 0; i < 52; i++) { const a = i / 52 * TAU, u = Math.sin(a) * (1.6 + 0.6 * rnd()), v = Math.cos(a) * (1.45 + 0.6 * rnd()); if (v > 0.2 && Math.abs(u) < 1.55) continue; plant('strelitzia', u, v, 1.25 + 0.3 * rnd(), 1.4 + 0.4 * rnd()); }
  for (const [u, v, w] of [[1.95, 1.35, 1.9], [2.0, 2.1, 1.6], [1.6, 1.75, 1.7], [2.1, -2.0, 1.4]]) plant('bronze', u, v, w, w);   // dark flax
  plant('copper', -2.3, -2.2, 0.9, 0.7); plant('hedge', -2.45, 2.35, 0.9, 0.9);
  const FRONT = ['strap', 'gold', 'strap', 'bronze', 'gold', 'low', 'strap', 'grey', 'gold'], half = 2.55;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 11; j++) { const t = (j + 0.5) / 11 * 2 * half - half, r = 2.5 - 0.45 * rnd(), [u, v] = [[t, r], [r, -t], [-t, -r], [-r, t]][i], kind = FRONT[Math.floor(rnd() * FRONT.length)]; plant(kind, u, v, 0.85 + 0.35 * rnd(), 0.75 + 0.35 * rnd()); }
  for (const [kind, u, v] of [['grey', -0.75, 1.15], ['gold', -1.2, 1.55], ['low', 0.45, 1.2], ['strap', 0.95, 1.7], ['strap', 0.1, 1.95], ['strap', -0.4, 1.9]]) plant(kind, u, v, 0.8, 0.8);
  // the white stone with a dedication, at the east corner
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.5).rotateX(0.45), limestone()), [sx, sz] = at(2.5, 1.75); slab.position.set(sx, level(sx, sz) + 0.16, sz); slab.rotation.y = turn + Math.PI / 2; slab.castShadow = slab.receiveShadow = true; group.add(slab);
  const plants = makePlants(list, [], { top: level, at: level });
  // deeper greens than on the promenade: this bed is watered
  plants.traverse((o) => { if (o.isMesh) o.material.color.setRGB(0.62, 0.66, 0.6); });
  group.add(plants);
  return plants;
}

// ---------------------------------------------------------------- Font del Centenari
const BASIN = { x: -429.1, z: -92.6, rim: 35.47, r: 5.75, out: 6.45 }, G9 = 9.81;

/** Drops on their way: from `o` with speed `v`, again and again; the picture is worked out on the graphics card. */
function drops(list, seed, centre, reach) {
  const rnd = random(seed), o = [], v = [], p = [];
  for (const { from, speed, spread, n, size, down } of list) for (let i = 0; i < n; i++) {
    const w = speed.map((q) => q * (1 - 0.13 * rnd() ** 2)), up = w[1], fall = Math.max(0.02, from[1] - down), life = (up + Math.sqrt(up * up + 2 * G9 * fall)) / G9;
    o.push(from[0] + (rnd() - 0.5) * 0.04, from[1], from[2] + (rnd() - 0.5) * 0.04); v.push(w[0] + (rnd() - 0.5) * spread, w[1], w[2] + (rnd() - 0.5) * spread); p.push(rnd(), life, size * (0.5 + rnd()));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('speed', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(p, 3));
  g.boundingSphere = new THREE.Sphere(centre, reach);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, tall: { value: 900 } },
    vertexShader: `attribute vec3 speed, way; uniform float time, tall; varying float vPale;
      void main() { float t = fract(way.x + time / way.y) * way.y; vec3 q = position + speed * t; q.y -= 4.905 * t * t; vec4 e = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e;
        // The cameras of a mirror stand on their head: without abs a drop would be paler than nothing, and thousands of them blended run away.
        float px = way.z * tall * abs(projectionMatrix[1][1]) / -e.z * (1. + .8 * t / way.y); gl_PointSize = clamp(px, 1.2, 22.); vPale = min(1., px / 1.2) * mix(.75, .4, t / way.y); }`,
    fragmentShader: `varying float vPale; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.86, .90, .93), vPale * (1. - smoothstep(.35, 1., d))); }` });
  const points = new THREE.Points(g, m); points.renderOrder = 4;
  return points;
}

function centenari(shapes, ground, blocks, pairs, group) {
  const { x, z, rim, r, out } = BASIN, white = limestone([], [0.66, 0.605, 0.50], true), at = (w, q) => [x + Math.cos(w) * q, z + Math.sin(w) * q], centre = new THREE.Vector3(x, rim, z), jets = [];
  const turned = (line, tone, rough = 0.85) => { const m = new THREE.Mesh(new THREE.LatheGeometry(line.map(([a, b]) => new THREE.Vector2(a, b)), 96), tone.isMaterial ? tone : new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...tone), roughness: rough, side: THREE.DoubleSide })); m.position.set(x, 0, z); m.receiveShadow = m.castShadow = true; group.add(m); return m; };
  // the upper basin: dark stone, rusty from the water that runs over it all round
  const wet = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, side: THREE.DoubleSide });
  wet.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOwn; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float a = atan(vOwn.x, vOwn.z) * 5.75, run = fbm(vec2(a * 5., vOwn.y * .8)), patch_ = fbm(vec2(a * .7, vOwn.y * 2.));
      diffuseColor.rgb = mix(vec3(.050, .026, .015), vec3(.21, .098, .032), smoothstep(.3, .75, run * .6 + patch_ * .5)) * (.8 + .4 * noise2(vec2(a * 30., vOwn.y * 30.)));`);
  };
  turned([[r - 0.42, rim - 0.5], [r - 0.42, rim - 0.03], [r - 0.36, rim + 0.005], [r - 0.06, rim], [r, rim - 0.05], [r - 0.02, rim - 0.4], [r - 0.12, rim - 0.44], [r - 0.3, rim - 0.5], [r - 0.32, rim - 1.2]], wet);
  turned([[out - 0.24, rim - 1.1], [out - 0.24, rim - 0.52], [out - 0.21, rim - 0.49], [out - 0.03, rim - 0.49], [out, rim - 0.52], [out, rim - 1.35]], [0.235, 0.22, 0.195]);
  // water: a still sheet that the jets ruffle
  const still = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(0.075, 0.135, 0.115), roughness: 0.07, ior: 1.33 }), clock = { value: 0 };
  still.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOwn; uniform float time; ${NOISE}\nfloat wave(vec2 p) { return noise2(p * 2.6 + time * .7) + .6 * noise2(p.yx * 6.1 - time * 1.1) + .3 * noise2(p * 15. + time * 1.7); }`)
      .replace('#include <normal_fragment_maps>', `vec2 q = vOwn.xz; float e = .03, h = wave(q), calm = .10 / (1. + length(vViewPosition) * .05); normal = normalize(normal + (viewMatrix * vec4(h - wave(q + vec2(e, 0.)), 0., h - wave(q + vec2(0., e)), 0.)).xyz / e * calm);`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); radiance += mix(vec3(.30, .29, .27), vec3(.52, .62, .74), smoothstep(.12, .45, r.y)); }`);
  };
  for (const [a, b, y] of [[0, r - 0.38, rim - 0.02], [r - 0.35, out - 0.22, rim - 0.68]]) { const m = new THREE.Mesh(new THREE.RingGeometry(Math.max(a, 0.01), b, 96, 1).rotateX(-Math.PI / 2), still); m.position.set(x, y, z); m.receiveShadow = true; group.add(m); }
  // the four groups, each on the rim with its rough block over the lower wall
  for (const [name, turn, mouth] of SEATS) {
    const w = turn * Math.PI / 180, [px, pz] = at(w, r - 0.02), facing = Math.PI / 2 - w, c = Math.cos(facing), s = Math.sin(facing), put = (g, stone = white) => { const m = new THREE.Mesh(g, stone); m.position.set(px, rim, pz); m.rotation.y = facing; return m; };
    pairs.add(finely(put(shapes[name], limestone([], [0.66, 0.605, 0.50], true, name)), name, 24), put(shapes[`${name}_far`]), new THREE.Vector3(px, rim, pz), 24);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.5), limestone([], [0.30, 0.28, 0.24])), [fx, fz] = at(w, out + 0.12); foot.position.set(fx, rim - 0.92, fz); foot.rotation.y = facing; foot.castShadow = foot.receiveShadow = true; group.add(foot);
    const from = [px + mouth[0] * c + mouth[2] * s, rim + mouth[1], pz - mouth[0] * s + mouth[2] * c], far = 2.1, up = 1.3, t = (up + Math.sqrt(up * up + 2 * G9 * mouth[1])) / G9;
    jets.push({ from, speed: [-Math.cos(w) * far / t, up, -Math.sin(w) * far / t], spread: 0.16, n: 420, size: 0.026, down: rim });
    const [bx, bz] = at(w, out + 0.35), side = [-Math.sin(w) * 0.7, Math.cos(w) * 0.7]; blocks.add([bx - side[0], bz - side[1]], [bx + side[0], bz + side[1]], rim + 1);
  }
  // one cluster in the middle, four about it
  const cluster = (px, pz, tall, n, count) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, q = tall * 0.055; jets.push({ from: [px + Math.cos(a) * 0.16, rim, pz + Math.sin(a) * 0.16], speed: [Math.cos(a) * q, Math.sqrt(2 * G9 * tall * (i % 2 ? 1 : 0.82)), Math.sin(a) * q], spread: 0.28, n: count, size: 0.038, down: rim }); } };
  cluster(x, z, 2.7, 6, 420); for (let i = 0; i < 4; i++) cluster(...at(0.52 + i * Math.PI / 2 + 0.1, 2.35), 1.3, 3, 380);
  const water = drops(jets, 1954, new THREE.Vector3(x, rim + 1, z), 6); group.add(water);
  for (let i = 0; i < 32; i++) blocks.add(at(i / 32 * TAU, out + 0.05), at((i + 1) / 32 * TAU, out + 0.05), rim + 1);
  // red flowers in the grass before every group
  const list = []; for (const [, turn] of SEATS) for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) list.push(['begonia', ...at(turn * Math.PI / 180 + (i - 4) * 0.055, 7.05 + j * 0.5), i * 2.4 + j, 1.05, 1.05]);
  const plants = makePlants(list, [], ground); group.add(plants);
  return (camera) => { plants.userData.update(camera); const d = camera.position.distanceTo(centre); water.visible = d < 170; clock.value = water.material.uniforms.time.value = performance.now() / 1000 % 3600; water.material.uniforms.tall.value = innerHeight * Math.min(devicePixelRatio, 1.75) / 2; };
}

// ---------------------------------------------------------------- the Roman column
function column(shapes, ground, blocks, pairs, group) {
  const [x, z] = [-44.05, -175.47], y = ground.top(x, z), iron = new THREE.MeshStandardMaterial({ color: 0x2b2f31, roughness: 0.6, metalness: 0.3 }), stone = limestone([], [0.30, 0.215, 0.14], true);
  pairs.add(...[shapes.column, shapes.column_far].map((g) => { const m = new THREE.Mesh(g, stone); m.position.set(x, y, z); m.rotation.y = 0.58; return m; }), new THREE.Vector3(x, y + 2, z), 28);
  const kerb = new THREE.Mesh(new THREE.LatheGeometry([[1.08, -0.2], [1.08, 0.1], [1.12, 0.13], [1.27, 0.13], [1.3, 0.09], [1.3, -0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 48), limestone([], [0.44, 0.40, 0.33])); kerb.position.set(x, y, z); kerb.castShadow = kerb.receiveShadow = true;
  const soil = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(0.10, 0.085, 0.045) })); soil.position.set(x, y + 0.06, z); soil.receiveShadow = true; group.add(kerb, soil);
  for (let i = 0; i < 12; i++) blocks.add([x + Math.cos(i / 12 * TAU) * 1.3, z + Math.sin(i / 12 * TAU) * 1.3], [x + Math.cos((i + 1) / 12 * TAU) * 1.3, z + Math.sin((i + 1) / 12 * TAU) * 1.3], y + 2);
  // posts with a ball, chains between them, along both kerbs
  const rows = [[[-51.2, -176.1], [-48, -178.3], [-44.9, -180.3], [-41.7, -182.4]], [[-49.3, -169.6], [-45.1, -172.4], [-40.9, -175.2], [-37.1, -177.8]]], post = [[0, 0.98], [0.055, 0.96], [0.075, 0.9], [0.055, 0.84], [0.03, 0.82], [0.075, 0.79], [0.08, 0.75], [0.06, 0.72], [0.062, 0.22], [0.09, 0.18], [0.095, -0.1]].map(([a, b]) => new THREE.Vector2(a, b)), parts = [], up = new THREE.Vector3(0, 0, 1);
  for (const row of rows) row.forEach(([px, pz], i) => {
    const py = ground.top(px, pz); parts.push(new THREE.LatheGeometry(post, 10).translate(px, py, pz).toNonIndexed()); for (const e of [0.07, -0.07]) blocks.add([px - 0.07, pz - e], [px + 0.07, pz + e], py + 0.9);
    if (i + 1 === row.length) return;
    const [qx, qz] = row[i + 1], qy = ground.top(qx, qz), n = 44, at = (f) => new THREE.Vector3(px + (qx - px) * f, py + (qy - py) * f + 0.66 - 1.7 * f * (1 - f), pz + (qz - pz) * f);
    for (let k = 0; k < n; k++) { const a = at((k + 0.5) / n), d = at((k + 0.9) / n).sub(at((k + 0.1) / n)).normalize(); parts.push(new THREE.TorusGeometry(0.036, 0.011, 4, 7).scale(0.72, 1.35, 1).rotateZ(k % 2 ? 0 : Math.PI).rotateX(Math.PI / 2).rotateZ(k % 2 ? Math.PI / 2 : 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).translate(a.x, a.y, a.z).toNonIndexed()); }
    blocks.add([px, pz], [qx, qz], Math.min(py, qy) + 0.6);
  });
  const chains = new THREE.Mesh(mergeGeometries(parts), iron); chains.castShadow = chains.receiveShadow = true; group.add(chains);
}

// ---------------------------------------------------------------- Jacint Verdaguer
const WORDS = "Tarragona bastia sa ca anya ....  L'Atlantida (cant I)";
/** The words in raised letters: lit from above, dark below. */
function words(long, high) {
  const c = document.createElement('canvas'), k = c.getContext('2d'), M = 560; c.width = Math.round(long * M); c.height = Math.round(high * M);
  k.font = `700 ${c.height * 0.86}px "Courier New", Courier, monospace`; k.textBaseline = 'middle'; const wide = c.width * 0.98 / k.measureText(WORDS).width; k.scale(wide, 1);
  for (const [dx, dy, tone] of [[2, 6, '#0a0706'], [-1, -4, '#a99c8a'], [0, 0, '#6a5a4c']]) { k.fillStyle = k.strokeStyle = tone; k.lineWidth = 3; k.fillText(WORDS, 6 + dx, c.height * 0.53 + dy); k.strokeText(WORDS, 6 + dx, c.height * 0.53 + dy); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function verdaguer(shapes, ground, blocks, pairs, group) {
  const [x, z] = [76.93, 132.99], y = ground.top(x, z) - 0.01, turn = -0.5803, centre = new THREE.Vector3(x, y + 3, z), REACH = 30;
  const stone = limestone([], [0.40, 0.268, 0.185], true), rust = limestone([], [0.118, 0.056, 0.036]), gold = bronze({ tone: [206, 158, 62], green: 0, worn: 0.25, rough: 0.35 }), green = bronze({ tone: [52, 72, 64], green: 0.6, worn: 0.25, rough: 0.5 });
  rust.roughness = 0.68; green.side = THREE.DoubleSide;
  const put = (near, far, material, at = [0, 0, 0], own = 0) => { const [px, py, pz] = at, c = Math.cos(turn), s = Math.sin(turn); pairs.add(...[near, far].map((g) => { const m = new THREE.Mesh(g, material); m.position.set(x + px * c + pz * s, y + py, z - px * s + pz * c); m.rotation.y = turn + own; return m; }), centre, REACH); };
  put(shapes.verdaguer_rock, shapes.verdaguer_rock_far, stone); put(shapes.verdaguer_woman, shapes.verdaguer_woman_far, gold, WOMAN, -Math.PI / 2);
  put(ribbon(170), ribbon(60), rust); put(birds(true), birds(false), green);
  const small = new THREE.Group(); small.position.set(x, y, z); small.rotation.y = turn; group.add(small);
  const { g, long } = strip(), sign = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: words(long, 0.22), transparent: true, roughness: 0.55, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 })); sign.receiveShadow = true; small.add(sign);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.56).translate(WOMAN[0], WOMAN[1] - 0.17, WOMAN[2]), limestone([], [0.42, 0.27, 0.23])), grate = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 20).translate(0.3, 1.868, 0.05), new THREE.MeshLambertMaterial({ color: 0x55524c }));
  for (const m of [plinth, grate]) { m.castShadow = m.receiveShadow = true; small.add(m); }
  for (let i = 0; i < 12; i++) blocks.add([x + Math.cos(i / 12 * TAU) * 1.65, z + Math.sin(i / 12 * TAU) * 1.65], [x + Math.cos((i + 1) / 12 * TAU) * 1.65, z + Math.sin((i + 1) / 12 * TAU) * 1.65], y + 2);
}

// ---------------------------------------------------------------- ways down to the car park
/** The survey has walls round a floor at street level. Here the floor opens: a pane over it clears the depth of the picture, and what lies below is drawn after it.
 *  `room` is the height under the street at the far end. s and t as in scripts/ground/rambla_west_ground.py, inside the walls. The slope and what is under the ground are guessed. */
const DOWN = [{ s0: -327.8, s1: -288.5, t0: -8.1, t1: -4.3, room: 2.75 }, { s0: -291.4, s1: -254.4, t0: -21.3, t1: -18.1, room: 2.75 }, { s0: -319.7, s1: -315.4, t0: -21.1, t1: -17.9, room: 2.6, steps: 15 }];
function carPark(ground, blocks, group) {
  const world = (s, t) => [-270 + 0.83282 * s - 0.55355 * t, 28 + 0.55355 * s + 0.83282 * t], pane = [], pos = [], col = [];
  // A corner is x, y, z and how light it is there; triangles without area are left out, they have no normal.
  const area = (a, b, c) => { const u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => c[i] - a[i]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); };
  const quad = (list, a, b, c, d, tone) => { for (const t of [[a, b, c], [a, c, d]]) if (area(...t) > 1e-7) for (const q of t) { list.push(q[0], q[1], q[2]); if (tone) col.push(...tone.map((v) => v * (q[3] ?? 1))); } };
  for (const { s0, s1, t0, t1, room, steps } of DOWN) {
    const top = (s, t) => ground.top(...world(s, t)), P = (s, t, y) => { const [x, z] = world(s, t); return [x, y, z]; }, n = Math.ceil(s1 - s0), m = 4, S = (i) => s0 + (s1 - s0) * i / n, T = (j) => t0 + (t1 - t0) * j / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) quad(pane, ...[[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => P(S(a), T(b), top(S(a), T(b)) + 0.035)));
    // down from the open end, level for the last metres
    const mouth = top(s1, (t0 + t1) / 2) + 0.02, deep = mouth - Math.min(top(s0, t0), top(s0, t1)) + room, k = steps || 40, fall = (f) => mouth - deep * (steps ? f : Math.min(1, f * 1.12)), light = (f) => 1 - 0.55 * f, wall = [0.40, 0.375, 0.325], floor = steps ? [0.29, 0.275, 0.25] : [0.13, 0.127, 0.122];
    const shade = (p, v) => { p[3] = v; return p; };
    for (let i = 0; i < k; i++) {
      const [f, g] = [i / k, (i + 1) / k], a = s1 + (s0 - s1) * f, b = s1 + (s0 - s1) * g, ya = steps ? fall(g) : fall(f), yb = fall(g);
      quad(pos, shade(P(a, t0, ya), light(f)), shade(P(a, t1, ya), light(f)), shade(P(b, t1, yb), light(g)), shade(P(b, t0, yb), light(g)), floor);
      if (steps) quad(pos, P(a, t0, fall(f)), P(a, t1, fall(f)), P(a, t1, ya), P(a, t0, ya), floor.map((v) => v * 0.7));
      for (const t of [t0, t1]) { const lo = Math.min(ya, yb) - 0.02, A = [P(a, t, lo), P(b, t, lo), P(b, t, top(b, t) + 0.06), P(a, t, top(a, t) + 0.06)]; shade(A[0], light(f) * 0.6); shade(A[1], light(g) * 0.6); quad(pos, ...(t === t0 ? A : [A[1], A[0], A[3], A[2]]), wall); }
    }
    const low = fall(1); quad(pos, P(s0, t1, low), P(s0, t0, low), P(s0, t0, top(s0, t0) + 0.06), P(s0, t1, top(s0, t1) + 0.06), wall.map((v) => v * 0.6));
    const door = steps ? 2.1 : 2.4, e = 0.25; quad(pos, P(s0 + 0.02, t1 - e, low), P(s0 + 0.02, t0 + e, low), P(s0 + 0.02, t0 + e, low + door), P(s0 + 0.02, t1 - e, low + door), [0.012, 0.012, 0.013]);
    blocks.add(world(s1 - 0.1, t0), world(s1 - 0.1, t1), mouth + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pane, 3));
  const hole = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(.02, .02, .02, 1.); gl_FragDepth = 1.; }' })); hole.renderOrder = 1;
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); h.computeVertexNormals();
  const pit = new THREE.Mesh(h, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); pit.renderOrder = 2; pit.receiveShadow = true;
  group.add(hole, pit);
}

export async function makeMonuments(ground, blocks, data) {
  data ??= await fetchModel(`${import.meta.env.BASE_URL}city/monuments.bin`);
  const shapes = unpack(data), group = new THREE.Group(), pairs = new Pairs(group);
  group.name = 'monuments';
  castellers(shapes, ground, blocks, pairs);
  group.userData.carving = await normals;
  const plants = despullats(shapes, ground, blocks, pairs, group, group.userData.carving), water = { userData: { update: centenari(shapes, ground, blocks, pairs, group) } };
  column(shapes, ground, blocks, pairs, group);
  carPark(ground, blocks, group);
  verdaguer(shapes, ground, blocks, pairs, group);
  group.userData.update = (camera) => { plants.userData.update(camera); pairs.update(camera); water.userData.update(camera); };
  return group;
}
