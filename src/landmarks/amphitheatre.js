import * as THREE from 'three';
import { Letters, MATERIALS, SWING, Yard, bearing } from '../fronts/core.js';
import { random } from '../city/buildings.js';
import { GROUND_SCANS, stack } from '../city/surfaces.js';
import { fetchModel } from '../engine/packed_model.js';

/** The plan calls the monument by this name; its pieces are not built as houses. */
export const ARENA = '274282056_';
/** Pieces of the school beside it, which is built here too: every view of the arena has it in its middle. */
const SCHOOL = new Set([7, 8, 9, 10, 11, 12, 13].map((i) => `85707695_${i}`));
export const own = (id) => id.startsWith(ARENA) || SCHOOL.has(id);
const SEEN = 190, KEEP = 0;   // fences beyond SEEN metres are left out; kind KEEP is the old ground
const TINT = {
  seat: [184, 168, 142], tread: [198, 183, 158], podium: [214, 198, 170], walk: [200, 184, 158], ashlar: [198, 182, 154], honey: [200, 172, 128], blocks: [204, 188, 160], rubble: [194, 178, 152], core: [182, 163, 134],
  concrete: [188, 180, 166], brick: [208, 164, 104], dark: [34, 29, 25], marble: [206, 180, 146], steel: [140, 140, 136], white: [226, 222, 210], iron: [58, 62, 66], blue: [104, 140, 166], asphalt: [122, 114, 104], pave: [150, 145, 136], glass: [92, 112, 116], cloth: [236, 234, 226], red: [198, 62, 44], gold: [232, 186, 60], roof: [186, 104, 78], frieze: [226, 220, 206], face: [190, 142, 104], blind: [198, 186, 158], ink: [48, 46, 46], deck: [150, 152, 152], wood: [92, 80, 70], road: [92, 92, 94],
};
const lin = Object.fromEntries(Object.entries(TINT).map(([k, t]) => [k, new THREE.Color().setRGB(...t.map((v) => v / 255), THREE.SRGBColorSpace).toArray()]));

/** What scripts/landmarks/amphitheatre.py measured: the ground, its kinds, the seats, the tops of the walls. */
export async function loadAmphitheatre(base) {
  const get = (end, kind) => fetch(`${base}amphitheatre.${end}`).then((r) => { if (!r.ok) throw new Error(`amphitheatre.${end}`); return r[kind](); });
  const [data, buffer, blob, scans, bumps] = await Promise.all([get('json', 'json'), fetchModel(`${base}amphitheatre.bin`), get('png', 'blob'), stack(GROUND_SCANS, 'c'), stack(GROUND_SCANS, 'n')]);
  data.scans = scans; data.bumps = bumps;
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none' }), c = document.createElement('canvas');
  c.width = data.w; c.height = data.h;
  const k = c.getContext('2d', { willReadFrequently: true });
  k.drawImage(image, 0, 0);
  const px = k.getImageData(0, 0, data.w, data.h).data, up = (n) => Math.ceil(n / 4) * 4, n = data.nx * data.nz, p0 = up(n * 2), t0 = p0 + up(data.points * 6);
  data.kinds = Uint8Array.from({ length: data.w * data.h }, (_, i) => px[i * 4]);
  data.heights = Float32Array.from(new Int16Array(buffer, 0, n), (v) => v / 100);
  data.pts = new Int16Array(buffer, p0, data.points * 3); data.tris = new Uint32Array(buffer, t0, data.triangles * 3);
  data.kindAt = (x, z) => { const i = Math.round((x - data.x0) / data.px), j = Math.round((z - data.z0) / data.px); return i < 0 || j < 0 || i >= data.w || j >= data.h ? KEEP : data.kinds[j * data.w + i]; };
  return data;
}

/** Of every species: the lowest leaves as a share of its height, and how full it is. */
const SHAPES = { pine: [0.5, 1], cypress: [0.05, 1], pepper: [0.2, 1], olive: [0.28, 1], great: [0.24, 1], pagoda: [0.3, 1], carob: [0.18, 1], hedge: [0.03, 1] };
/** Takes the monument's old pieces out of the city and puts its trees and heights in. Call it before anything stands on the ground. */
export function prepare(data, city, ground) {
  const { x0, z0, step, nx, nz, heights: h, cells } = data, [cx, cz, , , turn] = data.axis, c = Math.cos(turn), s = Math.sin(turn);
  ground.patch({ x0, z0, step, nx, nz, h, cells });
  const covered = (x, z) => ground.holes[Math.floor((z - ground.z0) / ground.step) * (ground.nx - 1) + Math.floor((x - ground.x0) / ground.step)] && data.kindAt(x, z) !== KEEP;
  const inside = ([x, z]) => { const u = (x - cx) * c + (z - cz) * s, v = (z - cz) * c - (x - cx) * s; return u > -62 && u < 41 && v > -46 && v < 47; };
  city.trees = [...city.trees.filter(([x, z]) => !covered(x, z)), ...data.trees.map(([x, z, k, tall, w]) => (k === 'palm' ? [x, z, tall, 1] : [x, z, tall, 0, { k: k === 'hedge' ? 'carob' : k, at: [x, z], h: tall, low: k === 'hedge' ? -0.3 : Math.max(0.3, tall * SHAPES[k][0]), w: Math.max(w, 1.5), full: SHAPES[k][1], lean: [0, 0] }]))];
  // Nor do garden walls stand along the streets above: the photographs show iron there
  const street = ([x, z]) => x > 262 && x < 358 && z > 88 && z < 246 && (z < 150 || x < 290);
  city.walls = city.walls.filter((w) => w.p.filter((p) => inside(p) || street(p)).length < w.p.length * 0.6);
}

const COVER = /* glsl */`
  uniform sampler2D kinds; uniform vec3 kindPlace; uniform sampler2DArray fineScans, fineBumps;
  float flatter = 0.; vec2 gx_, gy_;
  /** Two places of a scan melted together, so that no tile repeats: about 1. */
  vec3 fineScan(vec2 p, float kind, float metres, inout vec3 b) {
    float layer = kind + 1.; // The shared stack starts with tar.
    mat2 m = mat2(.8, .6, -.6, .8); vec2 a = p / metres, c = m * p / (metres * 1.37) + .37;
    b = mix(textureGrad(fineBumps, vec3(a, layer), gx_ / metres, gy_ / metres).xyz, textureGrad(fineBumps, vec3(c, layer), m * gx_ / metres / 1.37, m * gy_ / metres / 1.37).xyz, .4) * 2. - 1.;
    return mix(textureGrad(fineScans, vec3(a, layer), gx_ / metres, gy_ / metres).rgb, textureGrad(fineScans, vec3(c, layer), m * gx_ / metres / 1.37, m * gy_ / metres / 1.37).rgb, .4) * 2.;
  }
  /** Colour of a kind of ground at p; r is how its surface leans. */
  vec3 cover(float kind, vec2 p, float dist, float blot, out vec3 r) {
    vec3 b = vec3(0., 0., 1.), b2 = b; r = b; float near = 1. - smoothstep(6., 30., dist);
    float cloud = fbm(p * .5 + 3.), trod = fbm(p * 1.7 + 11.);
    if (kind == 1. || kind == 2. || kind == 9.) {
      // Raked grit: grains of all sizes, single pebbles, paler where it is dry; the concrete of the ramp has its stones showing.
      vec3 g = fineScan(p, 1., kind == 2. ? .75 : .5, b), f = fineScan(p, 0., 1.1, b2);
      vec3 c = kind == 1. ? mix(vec3(.50, .455, .385), vec3(.43, .385, .315), blot) : kind == 2. ? mix(vec3(.44, .40, .335), vec3(.36, .32, .26), blot) : mix(vec3(.35, .32, .28), vec3(.30, .275, .245), blot);
      float stones = kind == 2. ? .85 : kind == 1. ? .6 : .42;
      c *= mix(vec3(1.), g, stones) * mix(vec3(1.), f, .6); c *= 1. - .16 * smoothstep(.5, .75, cloud); c *= 1. + .12 * (trod - .5);
      vec2 cell = floor(p * 9.); float one = step(.93, hash21(cell)) * smoothstep(.055, .04, length(fract(p * 9.) - .3 - .4 * vec2(hash21(cell + 3.), hash21(cell + 7.))) * .3) * near;
      c = mix(c, c * mix(.6, 1.35, hash21(cell + 9.)), one * (kind == 9. ? 0. : .8));
      if (kind == 9.) { vec2 t = vec2(dot(p, vec2(.79, -.61)), dot(p, vec2(.61, .79))) / vec2(5., 2.5); c *= mix(1., mix(.62, 1., joint(t, 1.5)), 1. - smoothstep(12., 40., dist)); }
      r = vec3(b.xy * stones * 1.1 + b2.xy * .4, 1.); return c;
    }
    if (kind == 3. || kind == 10.) {
      bool lane = kind == 10.; vec2 t = lane ? vec2(p.x * .52 + p.y * .854, p.y * .52 - p.x * .854) / vec2(.6, .4) : vec2(p.x * .86 + p.y * .5, p.y * .86 - p.x * .5) / vec2(.4, .2);
      t.x += .5 * mod(floor(t.y), 2.); vec2 id = floor(t); vec3 f = fineScan(p + hash21(id) * 3., 0., .8, b);
      vec3 c = lane ? mix(vec3(.42, .365, .285), vec3(.34, .295, .235), hash21(id)) : mix(vec3(.43, .355, .29), vec3(.37, .305, .25), hash21(id));
      c *= mix(vec3(1.), f, .8) * (.9 + .22 * blot) * (1. - .2 * smoothstep(.55, .8, cloud)); r = vec3(b.xy * .5, 1.);
      return c * mix(1., mix(.55, 1., joint(t, 1.3)), 1. - smoothstep(9., 30., dist));
    }
    if (kind == 4.) {
      vec3 g = fineScan(p, 2., .9, b), h = fineScan(p.yx + 5., 2., 2.7, b2); float dry = smoothstep(.42, .75, fbm(p * .3 + 70.) * .75 + trod * .25), blades = clamp(g.g * .55 + h.g * .5 - .1, .1, 1.7);
      vec3 c = mix(vec3(.080, .100, .036), vec3(.118, .132, .052), blot); c = mix(c, vec3(.205, .175, .095), dry * .6); r = vec3(b.xy * .9, 1.);
      return c * mix(vec3(1.), g, .35) * mix(1., blades, .85);
    }
    if (kind == 5.) {
      vec3 g = fineScan(p, 3., 1.3, b), h = fineScan(p, 2., 1.1, b2); float straw = smoothstep(.40, .62, fbm(p * .24 + 12.) * .8 + trod * .2), green = smoothstep(.6, .76, fbm(p * .5 + 44.) * .8 + .2 * trod);
      vec3 c = mix(vec3(.265, .195, .135) * mix(vec3(1.), g, .5), vec3(.27, .215, .125) * (.35 + .65 * h.g), straw * .85); c = mix(c, vec3(.105, .118, .048) * (.4 + .6 * h.g), green * .6);
      r = vec3(mix(b.xy, b2.xy, straw) * .9, 1.); return c * (.86 + .28 * blot);
    }
    if (kind == 6.) {
      float vein = fbm(vec2(p.x * .5 + p.y * .9, vW.y * 2.2) + 5.); vec3 g = fineScan(vec2(p.x + vW.y * .6, p.y - vW.y * .6), 0., 1.7, b), h = fineScan(vec2(p.x + vW.y, p.y), 1., 2.6, b2);
      vec3 c = mix(vec3(.54, .465, .385), vec3(.44, .345, .27), smoothstep(.35, .7, vein)) * mix(vec3(1.), g, .9) * mix(vec3(1.), h, .3) * (.76 + .46 * fbm(p * 1.3 + vW.y));
      c *= 1. - .4 * smoothstep(.62, .78, fbm(vec2(p.x - p.y, vW.y * 1.6) * 1.1 + 30.)); r = vec3(b.xy * 1.2, 1.); return c;
    }
    // Ruins: trodden earth with stones and mortar in it; the floor of the pits is the same, darker and damp.
    vec3 g = fineScan(p, 3., 1.1, b), h = fineScan(p, 1., 1.3, b2);
    vec3 c = kind == 8. ? mix(vec3(.30, .265, .215), vec3(.225, .205, .155), blot) : mix(vec3(.42, .365, .29), vec3(.33, .28, .215), blot);
    c *= mix(vec3(1.), g, .3) * mix(vec3(1.), h, .75) * (.84 + .32 * trod); r = vec3(b.xy * .4 + b2.xy * .9, 1.); return c;
  }`;
const GROUND = /* glsl */`
  {
    vec2 here = vW.xz - vec2(350., 200.); gx_ = dFdx(here); gy_ = dFdy(here);
    // Seen edge on or from very far a face has no slopes: normalizing none gives NaN, which the mirror of the panes spreads over the whole street.
    vec3 face = cross(dFdx(vW), dFdy(vW)); face = dot(face, face) > 1e-30 ? normalize(face) : vec3(0., 1., 0.); if (face.y < 0.) face = -face;
    // The kinds round this spot, each with its share: grass grows into the earth over half a metre, slabs end where they end.
    float loose = 1.;
    for (int j = -2; j < 3; j += 2) for (int i = -2; i < 3; i += 2) { int k = int(texelFetch(kinds, ivec2(floor((vW.xz - kindPlace.xy) / kindPlace.z + .5)) + ivec2(i, j), 0).r * 255. + .5); if (k == 3 || k > 8) loose = 0.; }
    float share[11]; for (int i = 0; i < 11; i++) share[i] = 0.;
    vec2 wander = (vec2(noise2(here * 1.9), noise2(here * 1.9 + 40.)) - .5) * .5;
    for (int t = 0; t < 5; t++) {
      vec2 o = t == 0 ? vec2(0.) : t == 1 ? vec2(.3, .1) : t == 2 ? vec2(-.1, .3) : t == 3 ? vec2(-.3, -.1) : vec2(.1, -.3), g = (vW.xz + o + wander * .35 * loose - kindPlace.xy) / kindPlace.z, f = fract(g); ivec2 c = ivec2(floor(g));
      share[int(texelFetch(kinds, c, 0).r * 255. + .5)] += (1. - f.x) * (1. - f.y); share[int(texelFetch(kinds, c + ivec2(1, 0), 0).r * 255. + .5)] += f.x * (1. - f.y);
      share[int(texelFetch(kinds, c + ivec2(0, 1), 0).r * 255. + .5)] += (1. - f.x) * f.y; share[int(texelFetch(kinds, c + ivec2(1), 0).r * 255. + .5)] += f.x * f.y;
    }
    int k1 = 0, k2 = 0; float w1 = -1., w2 = -1.;
    for (int i = 0; i < 11; i++) { if (share[i] > w1) { w2 = w1; k2 = k1; w1 = share[i]; k1 = i; } else if (share[i] > w2) { w2 = share[i]; k2 = i; } }
    if (k1 > 0) {
      vec3 r1, r2; col = cover(float(k1), here, dist, blot, r1);
      float part = max(w2, 0.) / (w1 + max(w2, 0.));
      if (part > .06 && k2 > 0) {
        bool crisp = k1 == 3 || k1 > 8 || k2 == 3 || k2 > 8; float grain1 = noise2(here * 13.) * .6 + noise2(here * 31.) * .4 - .5, m = smoothstep(crisp ? .44 : .22, crisp ? .56 : .78, part + (k1 < k2 ? 1. : -1.) * grain1 * (crisp ? .05 : .5));
        vec3 c2 = cover(float(k2), here, dist, blot, r2); col = mix(col, c2, m); r1 = mix(r1, r2, m);
        if (crisp) col *= 1. - .25 * smoothstep(.36, .5, part);   // earth that gathers along the border
      }
      float wall = k1 == 6 ? 0. : 1. - smoothstep(.5, .72, face.y + (noise2(here * 3.) - .5) * .2);
      if (wall > 0.) {   // a cut bank: earth in layers, with stones in it
        vec2 a = normalize(face.xz + 1e-4), p = vec2(dot(here, vec2(-a.y, a.x)), vW.y); gx_ = dFdx(p); gy_ = dFdy(p); vec3 b1, b2;
        vec3 s = mix(vec3(.36, .285, .205), vec3(.27, .21, .15), fbm(p * vec2(.6, 1.9))) * mix(vec3(1.), fineScan(p, 1., 1.5, b1), .8) * mix(vec3(1.), fineScan(p, 3., 1.9, b2), .35) * (.8 + .4 * noise2(p * 2.3));
        col = mix(col, s, wall); r1 = mix(r1, vec3(b1.xy, 1.), wall);
      }
      relief = r1 * vec3(1. - smoothstep(12., 45., dist), 1. - smoothstep(12., 45., dist), 1.); flatter = k1 == 6 ? .85 : wall * .6;
    }
  }
  diffuseColor.rgb = col;`;

function groundMesh(data, terrain) {
  const pos = new Float32Array(data.points * 3);
  for (let i = 0; i < data.points; i++) { pos[3 * i] = data.x0 + data.pts[3 * i] / 100; pos[3 * i + 1] = data.pts[3 * i + 1] / 100; pos[3 * i + 2] = data.z0 + data.pts[3 * i + 2] / 100; }
  const kinds = new THREE.DataTexture(data.kinds, data.w, data.h, THREE.RedFormat); kinds.unpackAlignment = 1; kinds.needsUpdate = true;
  const old = terrain.userData.material, first = old.onBeforeCompile, m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    s.uniforms.kinds = { value: kinds }; s.uniforms.fineScans = { value: data.scans }; s.uniforms.fineBumps = { value: data.bumps }; s.uniforms.kindPlace = { value: new THREE.Vector3(data.x0, data.z0, data.px) };
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `${COVER}\n#include <map_pars_fragment>`)
      .replace('diffuseColor.rgb = col;', GROUND)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { vec3 own = cross(dFdx(vViewPosition), dFdy(vViewPosition)); if (dot(own, own) > 1e-30) normal = normalize(mix(normal, normalize(own), flatter)); }`);
  };
  m.customProgramCacheKey = () => 'amphitheatre-ground';
  // Two normals would be needed at every edge of a wall: the shader takes the flat one there.
  const whole = new THREE.BufferGeometry(); whole.setAttribute('position', new THREE.BufferAttribute(pos, 3)); whole.setIndex(new THREE.BufferAttribute(data.tris, 1)); whole.computeVertexNormals();
  const nor = whole.attributes.normal, tiles = new Map(), group = new THREE.Group();
  for (let i = 0; i < data.tris.length; i += 3) { const a = data.tris[i], key = `${Math.floor(pos[3 * a] / 60)},${Math.floor(pos[3 * a + 2] / 60)}`; if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push(a, data.tris[i + 1], data.tris[i + 2]); }
  for (const list of tiles.values()) {
    const known = new Map(), p = [], n = [], index = list.map((v) => { if (!known.has(v)) { known.set(v, p.length / 3); for (let q = 0; q < 3; q++) { p.push(pos[3 * v + q]); n.push(nor.array[3 * v + q]); } } return known.get(v); }), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(index);
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
  return group;
}

/** Faces of stone in the axes of the monument: u along the arena, v to the sea, y over the sea. */
class Quarry {
  constructor(axis) { [this.cx, this.cz, this.A, this.B, this.turn] = axis; this.c = Math.cos(this.turn); this.s = Math.sin(this.turn); this.yards = {}; this.open('seats'); }
  open(name) { this.t = (this.yards[name] ??= new Yard()).parts.solid; }
  at(u, v) { return [this.cx + u * this.c - v * this.s, this.cz + u * this.s + v * this.c]; }
  uv(x, z) { return [(x - this.cx) * this.c + (z - this.cz) * this.s, (z - this.cz) * this.c - (x - this.cx) * this.s]; }
  ring(deg, o) { const t = deg * Math.PI / 180, a = this.A * Math.cos(t), b = this.B * Math.sin(t), n = Math.hypot(this.B * Math.cos(t), this.A * Math.sin(t)); return [a + o * this.B * Math.cos(t) / n, b + o * this.A * Math.sin(t) / n]; }

  /** Corners [u, v, y] in turn, and for each its place in the pattern; `hint` a direction on the side it is seen from. */
  face(p, at, hint, m, tint, fine = 1) {
    const w = p.map(([u, v, y]) => { const [x, z] = this.at(u, v); return [x, y, z]; }), H = [hint[0] * this.c - hint[1] * this.s, hint[2], hint[0] * this.s + hint[1] * this.c], layer = MATERIALS.indexOf(m), t = this.t;
    for (const [i, j, k] of p.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
      const a = w[i], b = w[j], c = w[k], e = b.map((q, x) => q - a[x]), f = c.map((q, x) => q - a[x]);
      let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n);
      if (l < 1e-6) continue;
      const side = n[0] * H[0] + n[1] * H[1] + n[2] * H[2] < 0 ? -1 : 1; n = n.map((q) => q / l * side);
      for (const q of side > 0 ? [i, j, k] : [i, k, j]) { t.position.push(...w[q]); t.normal.push(...n); t.at.push(at[q][0] * fine, at[q][1] * fine); t.tint.push(...(typeof tint === 'string' ? lin[tint] : tint)); t.layer.push(layer); t.drip.push(at[q][2] ? 10 * SWING + bearing(H[0], H[2]) : 99, -(at[q][2] || 0)); }
    }
  }
  /** Upright from a to b, with its own height at each end below and above. */
  up(a, b, a0, a1, b0, b1, hint, m, tint, s0 = 0, fine = 1) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.face([[...a, a0], [...b, b0], [...b, b1], [...a, a1]], [[s0, a0], [s0 + l, b0], [s0 + l, b1], [s0, a1]], [...hint, 0], m, tint, fine); }
  flat(ring, y, m, tint, hint = 1) { this.face(ring.map((q) => [...q, y]), ring, [0, 0, hint], m, tint); }
  /** A block: middle line from a to b, thick, between two heights. */
  block(a, b, w, y0, y1, m, tint, fine = 1, top = tint, from = 0) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2], q = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]];
    q.forEach((p, i) => { const r = q[(i + 1) % 4]; this.up(p, r, y0, y1, y0, y1, [(p[0] + r[0]) / 2 - (a[0] + b[0]) / 2, (p[1] + r[1]) / 2 - (a[1] + b[1]) / 2], m, tint, from, fine); });
    this.flat(q, y1, m, top);
  }
}

const SKIN = { ashlar: ['masonry_old', 'ashlar', 0.78], blocks: ['masonry_old', 'blocks', 0.85], rubble: ['rubble', 'rubble', 1.9], concrete: ['concrete', 'concrete', 1], brick: ['brick_yellow', 'brick', 1] };
const NEAT = new Set(['office', 'garden', 'lane', 'lane2', 'terrace']);   // whole, with an even coping

const hash = (...n) => { const v = Math.sin(n.reduce((s, q, i) => s + q * [12.9898, 78.233, 37.719][i % 3], 4.1)) * 43758.5453; return v - Math.floor(v); };
/** A ruined wall: its top follows what the laser saw, broken stone by stone across its thickness, with loose ones on it; openings; old stone paler above. */
function wall(q, w, rnd, solid) {
  const [m, tint, fine] = SKIN[w.skin], [a, b] = [w.a, w.b], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-d[1], d[0]], N = w.top.length, neat = NEAT.has(w.n), half = w.w / 2, seed = l * 7.3 + a[0];
  const P = (s, o) => [a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o], sorted = [...w.top].sort((x, y) => x - y), cap = sorted[Math.floor(N * 0.9)] + (neat ? 0.3 : 1.2), holes = w.holes.map(([s0, s1, y0, y1, head]) => ({ s0, s1, y0, y1, head }));
  const raw = (i) => Math.min(cap, w.top[Math.min(N - 1, Math.max(0, i))]), seen = (i) => (neat ? raw(i) : [raw(i - 1), raw(i), raw(i + 1)].sort((x, y) => x - y)[1]), smooth = (s) => { const f = s / l * N - 0.5, i = Math.floor(f); return seen(i) + (seen(i + 1) - seen(i)) * (f - i); };
  // Stones of 0.3 to 0.7 m lie on the last course, one missing here and there
  const height = neat ? smooth : (s, o) => { const j = Math.round((o + half) / 0.42), k = Math.floor(s / 0.47 + hash(j, seed)), v = hash(k, j, seed); return smooth(s) + (v - 0.55) * 0.15 - (v < 0.14 ? 0.13 : 0) + (hash(s * 9.1, o * 7.7, seed) - 0.5) * 0.07; };
  const arch = (h, s) => { if (h.head === 'flat') return h.y1; const r = (h.s1 - h.s0) / 2, x = Math.min(1, Math.abs(s - (h.s0 + h.s1) / 2) / r); return h.y1 - Math.min(r, (h.y1 - h.y0) * 0.7) * (1 - Math.sqrt(1 - x * x)); };
  const S = [0, l]; for (let i = 1, k = Math.round(l / (neat ? 3 : 0.27)); i < k; i++) S.push(i * l / k + (neat ? 0 : (hash(i, seed) - 0.5) * 0.14)); for (const h of holes) for (let i = 0; i <= 10; i++) S.push(h.s0 + (h.s1 - h.s0) * i / 10);
  S.sort((x, y) => x - y); const rows = S.filter((s, i) => !i || s - S[i - 1] > 0.012), wide = neat ? 1 : Math.max(2, Math.round(w.w / 0.42)), O = Array.from({ length: wide + 1 }, (_, j) => -half + j * w.w / wide), H = rows.map((s) => O.map((o) => height(s, o)));
  const low = w.skin === 'ashlar' && !w.n.startsWith('pier') ? w.foot + (Math.max(...w.top) - w.foot) * 0.55 : 0;
  const side = (o, way, s0, s1, lo0, lo1, hi0, hi1) => {
    if (Math.max(hi0 - lo0, hi1 - lo1) < 0.01) return;
    const mid = low && low + (hash(Math.floor(s0 / 1.1), seed) - 0.5) * 0.9, hint = [n[0] * way, n[1] * way];
    if (low && mid > Math.max(lo0, lo1) + 0.1 && mid < Math.min(hi0, hi1) - 0.1) { q.up(P(s0, o), P(s1, o), lo0, mid, lo1, mid, hint, m, 'honey', s0, fine); q.up(P(s0, o), P(s1, o), mid, hi0, mid, hi1, hint, m, tint, s0, fine); }
    else q.up(P(s0, o), P(s1, o), Math.min(lo0, hi0), hi0, Math.min(lo1, hi1), hi1, hint, m, low && mid > hi0 ? 'honey' : tint, s0, fine);
  };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [s0, s1] = [rows[i], rows[i + 1]], mid = (s0 + s1) / 2, h = holes.find((k) => mid > k.s0 && mid < k.s1), A0 = h && arch(h, s0), A1 = h && arch(h, s1);
    for (const [j, way] of [[0, -1], [wide, 1]]) {
      if (!h || (h.head === 'niche' && way > 0)) side(O[j], way, s0, s1, w.foot, w.foot, H[i][j], H[i + 1][j]);
      else { side(O[j], way, s0, s1, w.foot, w.foot, Math.min(h.y0, H[i][j]), Math.min(h.y0, H[i + 1][j])); side(O[j], way, s0, s1, A0, A1, H[i][j], H[i + 1][j]); }
    }
    for (let j = 0; j < wide; j++) { const c = [[s0, O[j], H[i][j]], [s1, O[j], H[i + 1][j]], [s1, O[j + 1], H[i + 1][j + 1]], [s0, O[j + 1], H[i][j + 1]]]; q.face(c.map(([s, o, y]) => [...P(s, o), y]), c.map(([s, o]) => [s, o]), [0, 0, 1], neat ? (m === 'rubble' ? 'concrete' : m) : 'stucco_rough', neat ? (m === 'rubble' ? 'concrete' : tint) : hash(Math.floor(s0 / 0.5), j, seed) < 0.4 ? 'blocks' : 'rubble'); }
    if (!neat && w.w > 0.6 && hash(i, 5, seed) < 0.22) { const o = (hash(i, 6, seed) - 0.5) * (w.w - 0.5), t = hash(i, 7, seed) * 3, r = 0.07 + 0.09 * hash(i, 8, seed), y = smooth(mid) - 0.14, c = P(mid, o); q.block([c[0] - Math.cos(t) * r, c[1] - Math.sin(t) * r], [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r], r * 1.5, y, y + 0.12 + r * 0.9, 'stucco_rough', hash(i, 9, seed) < 0.5 ? 'blocks' : 'ashlar'); }
    if (h && H[i][0] > h.y0) {   // the inside of the opening
      const deep = h.head === 'niche' ? half - 0.5 : half;
      q.face([[...P(s0, -half), A0], [...P(s1, -half), A1], [...P(s1, deep), A1], [...P(s0, deep), A0]], [[s0, 0], [s1, 0], [s1, w.w], [s0, w.w]], [0, 0, -1], m, 'honey');
      q.flat([P(s0, -half), P(s1, -half), P(s1, deep), P(s0, deep)], h.y0, 'stucco_rough', 'tread');
      if (h.head === 'niche') q.up(P(s0, deep), P(s1, deep), h.y0, A0, h.y0, A1, [-n[0], -n[1]], m, 'honey', s0, fine);
      for (const [s, way, e] of [[h.s0, 1, s0], [h.s1, -1, s1]]) if (Math.abs(s - e) < 0.013) { const y = Math.min(H[i][0], arch(h, s)); q.up(P(s, -half), P(s, deep), h.y0, y, h.y0, y, [d[0] * way, d[1] * way], m, 'honey', 0, fine); }
    }
  }
  for (const [i, way] of [[0, -1], [rows.length - 1, 1]]) for (let j = 0; j < wide; j++) q.up(P(rows[i], O[j]), P(rows[i], O[j + 1]), w.foot, H[i][j], w.foot, H[i][j + 1], [d[0] * way, d[1] * way], m, tint, O[j], fine);
  const all = Math.max(...w.top), c = [P(0, -half), P(l, -half), P(l, half), P(0, half)];
  if (!['ledge_n', 'ledge_s', 'chancel', 'chord'].includes(w.n)) c.forEach((p, i) => solid(p, c[(i + 1) % 4], Math.min(cap, all)));
}

/** A wall face over an arch, from s0 to s1 at one place; `P(s)` gives its spots [u, v]. */
function archFace(q, P, [s0, s1], [a0, a1], spring, crown, foot, top, hint, m, tint, fine = 1, rag = 0) {
  const mid = (a0 + a1) / 2, r = (a1 - a0) / 2, y = (s) => (s <= a0 || s >= a1 ? spring : spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - ((s - mid) / r) ** 2)));
  q.up(P(s0), P(a0), foot, top(s0), foot, top(a0), hint, m, tint, s0, fine); q.up(P(a1), P(s1), foot, top(a1), foot, top(s1), hint, m, tint, a1, fine);
  const line = Array.from({ length: 17 }, (_, i) => mid - r * Math.cos(Math.PI * i / 16)), off = line.map((_, i) => (i && i < 16 ? rag * Math.sin(i * 7.3 + 1) : 0)), Y = (i) => y(line[i]) + off[i];
  for (let i = 0; i < 16; i++) q.up(P(line[i]), P(line[i + 1]), Math.min(Y(i), top(line[i])), top(line[i]), Math.min(Y(i + 1), top(line[i + 1])), top(line[i + 1]), hint, m, tint, line[i], fine);
  // Its voussoirs, a little proud of the wall
  return line.map((s, i) => [s, Y(i)]);
}

function seats(q, d, ground, solid) {
  const { rows, ts, on } = d, R = rows.length - 1, rnd = random(77), step = ts[1] - ts[0], half = step / 2, lift = d.seats.map((r) => { let own = rnd(), left = 0; return r.map(() => [0, 1].map(() => { if (left-- <= 0) { own = rnd(); left = 1 + Math.floor(rnd() * 6); } return Math.min(1, Math.max(0, own + (rnd() - 0.5) * 0.12)); })); });
  const deg = (o, t) => { const [u, v] = q.ring(t, o); return [u, v]; }, level = (r, i, j) => { const w = lift[r][i][j]; return d.seats[r][i] + (r > 3 ? (w - 0.5) * 0.08 - (w > 0.95 ? 0.13 : 0) : (w - 0.5) * 0.03); };
  const is = (r, i) => r >= 0 && r < R && i >= 0 && i < ts.length && on[r][i];
  const podAt = (t) => { const [T, Y] = d.pod, k = Math.min(T.length - 1, Math.max(0, Math.round((t - T[0]) / 2))); return Y[k]; };
  const face = (t) => { const F = d.face; for (let i = 0; i + 1 < F.length; i++) if (t <= F[i + 1][0]) return F[i][1] + (F[i + 1][1] - F[i][1]) * (t - F[i][0]) / (F[i + 1][0] - F[i][0]); return F[0][1]; };
  const gate = (u, v) => u < -30 && v > -2.4 && v < 3.6, arch = (u, v) => u > -4.6 && u < 4.5 && v > 23, door = (t) => d.doors.some((x) => Math.abs(t - x) < 0.95);
  for (let r = 0; r < R; r++) for (let i = 0; i < ts.length; i++) {
    if (!is(r, i)) continue;
    for (let j = 0; j < 2; j++) {
      const t0 = ts[i] - half + j * half, t1 = t0 + half, y = level(r, i, j), o0 = r ? rows[r] : face(ts[i]) + 0.5, o1 = rows[r + 1], A = q.ring(t0, o0), B = q.ring(t1, o0), C = q.ring(t1, o1), D = q.ring(t0, o1), mid = q.ring((t0 + t1) / 2, o0), len = 0.62 * (t0 - 60), out = [mid[0] * q.B * q.B, mid[1] * q.A * q.A];
      const stone = r > 3 ? lift[r][i][j] : 0.5, k = 0.92 + 0.16 * stone, tread = lin.tread.map((v) => v * k), seat = lin.seat.map((v) => v * (0.9 + 0.2 * lift[r][i][1 - j]));
      q.face([[...A, y], [...B, y], [...C, y], [...D, y]], [A, B, C, D], [0, 0, 1], 'stucco_old', r < 3 ? lin.walk : tread, 1);
      // Its front down to the row before it
      const below = is(r - 1, i) ? level(r - 1, i, j) : null, wide = [-out[0], -out[1]];
      if (r === 3 && (gate(...mid) || door(ts[i] - half / 2 + j * half))) { if (door(ts[i] - half / 2 + j * half) && !gate(...mid)) niche(q, A, B, q.ring(t0, 7), q.ring(t1, 7), below ?? 15.5, y, wide); }
      else if (r > 0 && !(arch(...mid) && below === null)) {
        const base = below ?? 11, neat = r === 3;
        if (y > base) q.up(A, B, base, y, base, y, wide, neat ? 'ashlar_rough' : 'rubble', neat ? 'podium' : seat, len, neat ? 2 : 1.7);
        else if (y < base) q.up(A, B, y, base, y, base, out, 'rubble', seat, len);
      }
      if (!is(r + 1, i) && !(arch(...mid) && r < 12)) {   // the back
        const w = q.at(...q.ring((t0 + t1) / 2, o1 + 0.8)), foot = Math.min(ground.at(...w), y) - 1;
        if (!(arch(...mid))) q.up(D, C, foot, y, foot, y, out, 'rubble', 'rubble', len);
        if (!(D[0] < -30 && Math.max(D[1], C[1]) > -0.9 && Math.min(D[1], C[1]) < 2.5)) solid(D, C, y + 1.2);
      }
      for (const [side, p0, p1, ni, nj] of [[-1, A, D, i, j - 1], [1, B, C, i, j + 1]]) {
        const I = nj < 0 ? ni - 1 : nj > 1 ? ni + 1 : ni, J = (nj + 2) % 2, other = is(r, I) ? level(r, I, J) : null, h = [side * (p0[1] < 0 ? 1 : 1) * -Math.sin(ts[i] * Math.PI / 180) * q.A, side * Math.cos(ts[i] * Math.PI / 180) * q.B];
        if (other === null) q.up(p0, p1, arch(p0[0] + (p0[0] > 0 ? -1 : 1), p0[1]) ? 15.9 : 11, y, arch(p0[0] + (p0[0] > 0 ? -1 : 1), p0[1]) ? 15.9 : 11, y, h, 'rubble', 'rubble', 0);
        else if (other < y - 0.004) q.up(p0, p1, other, y, other, y, h, 'rubble', seat, 0);
      }
    }
  }
  // The podium: small squared blocks, and a coping; on the land side it retains the rock
  const south = (t) => { const [u, v] = q.ring(t, 1); return v > 0 && ((u > -0.2 && u < 2.3) || (u > 8.4 && u < 9.8)); };
  for (let t = 60; t < 345; t += 1) {
    const y = podAt(t + 0.5), [u, v] = q.ring(t + 0.5, 0.8);
    if (y === null || gate(u, v) || (u > 23 && v > -11)) continue;
    const f0 = face(t), f1 = face(t + 1), A = q.ring(t, f0), B = q.ring(t + 1, f1), D = q.ring(t, f0 + 0.55), C = q.ring(t + 1, f1 + 0.55), inn = [-u * q.B * q.B, -v * q.A * q.A], s = t * 0.48, low = v > 0 && t < 172 ? 11.1 : 11.7;
    if (south(t + 0.5)) niche(q, A, B, q.ring(t, 5), q.ring(t + 1, 5), 11.9, y, inn, 14.05);
    else q.up(A, B, low, y, low, y, inn, 'ashlar_rough', 'podium', s, 2);
    q.face([[...A, y], [...B, y], [...C, y], [...D, y]], [A, B, C, D], [0, 0, 1], 'stucco_old', 'walk');
    q.up(D, C, Math.min(y, 13.4), y, Math.min(y, 13.4), y, [-inn[0], -inn[1]], 'rubble', 'rubble', s);
    solid(A, B, y);
    // The kerb of long stones at the foot, before the drain
    const [ku, kv] = q.ring(t + 0.5, f0 - 0.9);
    if (rnd() > 0.1 && !south(t + 0.5) && !(ku > -1.5 && ku < 4.5 && kv < 0)) { const a = q.ring(t + 0.06, f0 - 1), b = q.ring(t + 0.94, f1 - 1); q.block(a, b, 0.42, 11.5, 12.25 + rnd() * 0.14, 'stone' in SKIN ? 'ashlar' : 'ashlar_rough', 'marble', 0.7); }
  }
  // Three vaults that carried the seats show on the side to the sea
  for (const u0 of [-7, -13.6, -20]) {
    let t = 90; while (q.ring(t, 16)[0] > u0) t += 0.25;
    const i = Math.round(t - ts[0]); let r = R - 1; while (r > 0 && !is(r, i)) r--;
    const o = rows[r + 1], P = (s, y, e) => [...q.ring(t - s / 0.62, o + e), y], y0 = d.seats[r][i] - 4.6, n = 14, arc = (k, w) => [-w * Math.cos(Math.PI * k / n), y0 + 1.2 + w * Math.sin(Math.PI * k / n)], out = [q.ring(t, 1)[0] - q.ring(t, 0)[0], q.ring(t, 1)[1] - q.ring(t, 0)[1], 0];
    for (let k = 0; k < n; k++) {
      const [a, ya] = arc(k, 2.1), [b, yb] = arc(k + 1, 2.1), [A, YA] = arc(k + 0.05, 2.6), [B, YB] = arc(k + 0.95, 2.6);
      q.face([P(a, y0 - 2, 0.12), P(b, y0 - 2, 0.12), P(b, yb, 0.12), P(a, ya, 0.12)], [[a, y0 - 2], [b, y0 - 2], [b, yb], [a, ya]], out, 'rubble', [0.13, 0.095, 0.065]);
      q.face([P(a, ya, 0.2), P(b, yb, 0.2), P(B, YB, 0.2), P(A, YA, 0.2)], [[k, 0], [k + 0.4, 0], [k + 0.4, 0.5], [k, 0.5]], out, 'stucco_old', 'core');
    }
  }
  // The altar on the sea side: three upright slabs on a step, a moulded lid
  { const f = face(147), a = (t, o) => q.ring(t, f - o), T = [144.2, 149.8], L = (o, y0, y1, tint) => q.block(a(T[0], o), a(T[1], o), 0.6, y0, y1, 'stucco_old', tint); L(0.45, 11.6, 12.42, 'marble'); L(0.3, 12.42, 14.35, 'marble'); L(0.42, 14.35, 14.95, 'walk'); }
}

/** A dark doorway: jambs, lintel and the night behind it. */
function niche(q, A, B, D, C, y0, y1, hint, head = y1 - 0.35) {
  q.up(A, B, head, y1, head, y1, hint, 'ashlar_rough', 'podium', 0, 1.4);
  q.up(D, C, y0 - 0.4, head, y0 - 0.4, head, hint, 'plain', 'dark'); q.flat([A, B, C, D], head, 'plain', 'dark', -1); q.flat([A, B, C, D], y0 + 0.01, 'plain', 'dark');
  q.up(A, D, y0 - 0.4, head, y0 - 0.4, head, [B[0] - A[0], B[1] - A[1]], 'masonry_old', 'core'); q.up(B, C, y0 - 0.4, head, y0 - 0.4, head, [A[0] - B[0], A[1] - B[1]], 'masonry_old', 'core');
}

function gates(q, solid) {
  // The west gate: a tunnel that steps down under the seats
  const V = [-0.9, 2.5], floor = (u) => (u > -48 ? 12.2 + (-u - 35) / 13 * 1.4 : 13.6), parts = [[-35.45, -40, 14.5], [-40, -44.6, 17], [-44.6, -48, 19.7]], n = 12, rise = 1.7, arc = (i, s) => [0.8 - 1.7 * Math.cos(Math.PI * i / n), s + rise * Math.sin(Math.PI * i / n)];
  parts.forEach(([u0, u1, spring], k) => {
    for (const [v, way] of [[V[0], 1], [V[1], -1]]) q.up([u0, v], [u1, v], floor(u0) - 0.4, spring, floor(u1) - 0.4, spring, [0, way], 'masonry_old', 'ashlar', 0, 0.8);
    for (let i = 0; i < n; i++) { const [v0, y0] = arc(i, spring), [v1, y1] = arc(i + 1, spring); q.face([[u0, v0, y0], [u1, v0, y0], [u1, v1, y1], [u0, v1, y1]], [[u0, i * 0.4], [u1, i * 0.4], [u1, i * 0.4 + 0.4], [u0, i * 0.4 + 0.4]], [0, 0.8 - (v0 + v1) / 2, -1], 'masonry_old', 'core', 1.5);
      if (k < 2) { const next = parts[k + 1][2], [, z0] = arc(i, next), [, z1] = arc(i + 1, next); q.up([u1, v0], [u1, v1], y0, z0, y1, z1, [-1, 0], 'masonry_old', 'ashlar'); } }
  });
  const ring = (u, spring, way, w = 0.55) => { for (let i = 0; i < 18; i++) { const a = [i, i + 0.92].map((k) => Math.PI * k / 18), p = (t, r) => [u + way * 0.05, 0.8 - r * Math.cos(t), spring + r * Math.sin(t)]; q.face([p(a[0], 1.7), p(a[1], 1.7), p(a[1], 1.7 + w), p(a[0], 1.7 + w)], [[i, 0], [i + 0.3, 0], [i + 0.3, w], [i, w]], [way, 0, 0], 'stucco_old', i % 3 ? 'podium' : 'walk'); } };
  archFace(q, (v) => [-35.45, v], [-2.4, 3.6], V, 14.5, 16.2, 11.8, () => 17.45, [1, 0], 'ashlar_rough', 'podium', 2); ring(-35.45, 14.5, 1);
  archFace(q, (v) => [-48, v], [-6, 7.6], V, 19.7, 21.4, 13, (v) => (v < 0 ? 21.9 : 22.6), [-1, 0], 'rubble', 'rubble', 0.8); ring(-48, 19.7, -1);
  for (const v of [-2.4, 3.6]) { q.block([-31.2, v + (v < 0 ? -0.25 : 0.25)], [-35.5, v + (v < 0 ? -0.25 : 0.25)], 0.5, 11.8, 15.3, 'ashlar_rough', 'podium', 2); solid([-31, v], [-35.5, v], 15); }
  for (const v of V) { solid([-35.5, v], [-56, v], 19); solid([-35.5, v], [-35.5, v < 0 ? -2.4 : 3.6], 17); }
  // The great broken arch on the sea side
  const front = 30.75, back = 37.3, a = [-3.3, 3.2], crown = 19.7, spring = 16.9, line = archFace(q, (u) => [u, front], [-4.7, 4.6], a, spring, crown, 15.9, () => 21.1, [0, -1], 'rubble', 'seat', 1.2, 0.17);
  archFace(q, (u) => [u, back], [-4.9, 4.8], a, spring, crown, 14.5, () => 23.3, [0, 1], 'rubble', 'rubble', 1, 0.17);
  for (let i = 0; i + 1 < line.length; i++) { const [u0, y0] = line[i], [u1, y1] = line[i + 1]; q.face([[u0, front, y0], [u1, front, y1], [u1, back, y1], [u0, back, y0]], [[u0, front], [u1, front], [u1, back], [u0, back]], [-(u0 + u1) / 2, 0, -1], 'rubble', 'core'); }
  for (const u of a) { q.up([u, front], [u, back], 15.8, spring, 15.8, spring, [-u, 0], 'rubble', 'core'); solid([u, front], [u, back], 21); }
}

function pits(q) {
  const L = [[-28.2, 1.9], [-28.2, -1.4], [-13.5, -1.4], [-13.5, -4.4], [0.1, -4.4], [0.1, -18.1], [3, -18.1], [3, -4.4], [12.4, -4.4], [12.4, -1.4], [14.2, -1.4]], more = [[[-2, 1.9], [-28.2, 1.9]], [[19.8, -1.5], [23.3, -1.5]], [[25.3, -1.4], [31, -1.4]], [[31, -1.4], [31, 1.8]], [[31, 1.8], [25.3, 1.8]], [[2, 20.6], [2, 13.3]], [[2, 13.3], [3.2, 13.3]], [[3.2, 13.3], [3.2, 20.6]]], rnd = random(5);
  for (const [a, b] of [...L.slice(1).map((p, i) => [L[i], p]), ...more]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.9)), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], out = [d[1], -d[0]], w = 0.62;
    for (let i = 0; i < n; i++) { const e = i === 0 ? -w : 0, g = i === n - 1 ? w : 0, p = (s) => [a[0] + d[0] * s + out[0] * w / 2, a[1] + d[1] * s + out[1] * w / 2]; q.block(p(l * i / n + e), p(l * (i + 1) / n + g), w, 8.1, 11.96 + rnd() * 0.13, 'masonry_old', 'core', 0.8, 'tread', l * i / n + a[0] * 3); }
  }
}

/** Posts, rails and crossed rods; `high` over a line of world points [x, y, z]. */
function fence(q, line, kind, solid) {
  const [tint, high, wide, bars] = { grey: ['steel', 1.05, 1.75, 0], white: ['white', 1, 1.45, 0], dark: ['iron', 1.75, 2.2, 0.13], street: ['iron', 1.12, 2, 0.14], blue: ['blue', 1.05, 1.5, 0], rail: ['steel', 1, 2, 0] }[kind];
  const bar = (a, b, r) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); if (l < 1e-3) return; const up = Math.abs(d[1]) > l * 0.9 ? [1, 0, 0] : [0, 1, 0], x = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], k = Math.hypot(...x), X = x.map((v) => v / k * r), y = [d[1] * X[2] - d[2] * X[1], d[2] * X[0] - d[0] * X[2], d[0] * X[1] - d[1] * X[0]].map((v) => v / l);
    const at = (p, i) => { const [s, t] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4], w = p.map((v, j) => v + X[j] * s + y[j] * t), [u, v] = q.uv(w[0], w[2]); return [u, v, w[1]]; };
    for (let i = 0; i < 4; i++) { const p = [at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], c = q.uv((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), m = [0, 1, 2].map((j) => p.reduce((s, e) => s + e[j], 0) / 4 - [...c, (a[1] + b[1]) / 2][j]); q.face(p, [[0, 0], [0, r], [l, r], [l, 0]], m, 'plain', tint); } };
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / wide)), P = (f, h) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + h, a[2] + (b[2] - a[2]) * f];
    for (let j = 0; j < n; j++) {
      const [f, g] = [j / n, (j + 1) / n];
      bar(P(f, -0.05), P(f, high), 0.025); bar(P(f, high), P(g, high), 0.028); bar(P(f, 0.12), P(g, 0.12), 0.016);
      if (bars) { const k = Math.round(l / n / bars); for (let e = 1; e < k; e++) bar(P(f + (g - f) * e / k, 0.05), P(f + (g - f) * e / k, high + 0.12), 0.009); } else { bar(P(f, 0.14), P(g, high - 0.03), 0.009); bar(P(f, high - 0.03), P(g, 0.14), 0.009); }
    }
    if (i === line.length - 2) bar(P(1, -0.05), P(1, high), 0.025);
    solid(q.uv(a[0], a[2]), q.uv(b[0], b[2]), Math.max(a[1], b[1]) + high);
  }
}

function works(q, d, ground, solid) {
  const top = (u, v, y) => { const [x, z] = q.at(u, v); return [x, y ?? ground.at(x, z), z]; }, dense = (pts, size = 2.4) => pts.slice(1).flatMap((b, i) => { const a = pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / size)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }).concat([pts[pts.length - 1]]);
  const run = (pts, kind, y) => fence(q, dense(pts).map(([u, v]) => top(u, v, y)), kind, solid), ring = (o, from, to, y) => { const l = []; for (let t = from; t <= to; t += 4) l.push(top(...q.ring(t, o), y?.(t))); fence(q, l, 'grey', solid); };
  const seatAt = (r) => (t) => d.seats[r][Math.min(d.ts.length - 1, Math.max(0, Math.round(t - d.ts[0])))];
  // Along the upper walk and down to the seats
  run([[-23.4, -33.3], [16.8, -29.2], [17.3, -37.6]], 'grey'); run([[-23.4, -33.3], [-23.7, -20.2]], 'grey'); ring(14.3, 186, 230); ring(5.4, 112, 230, seatAt(4));
  { const l = []; for (let r = 4; r < 15; r += 2) l.push(top(...q.ring(112, (d.rows[r] + d.rows[r + 1]) / 2), seatAt(r)(112))); fence(q, l, 'grey', solid); }
  // White ones round the pits
  run([[-2.1, 3.1], [-27.8, 3.1], [-29, 2.2], [-29, -2.5], [-14.3, -2.5], [-14.3, -5.4], [-1.1, -5.4], [-1.1, -14.8]], 'white', 12.02); run([[4.2, -14.8], [4.2, -5.4], [8.6, -5.4]], 'white', 11.95); run([[-1.1, -16.5], [-1.1, -18.8], [4.2, -18.8], [4.2, -16.5]], 'white', 11.98); run([[10.4, -5.4], [14.7, -5.4], [14.7, -3.8]], 'white', 11.9); run([[-2.2, 13], [-2.2, 19.4]], 'white', 11.9);
  // The gangway over the pit into the nave, and the little bridge
  const plank = (u0, u1, pts, tint) => { for (let i = 0; i + 1 < pts.length; i++) { const [[v0, y0], [v1, y1]] = [pts[i], pts[i + 1]]; for (const h of [0, -0.16]) q.face([[u0, v0, y0 + h], [u1, v0, y0 + h], [u1, v1, y1 + h], [u0, v1, y1 + h]], [[0, v0], [u1 - u0, v0], [u1 - u0, v1], [0, v1]], [0, 0, h ? -1 : 1], 'metal_brushed', tint); for (const u of [u0, u1]) { q.up([u, v0], [u, v1], y0 - 0.2, y0 + 0.02, y1 - 0.2, y1 + 0.02, [u - (u0 + u1) / 2, 0], 'plain', 'steel'); } } };
  const way = [[-10, 11.98], [1.2, 13.25], [8.3, 13.25]]; plank(8.75, 10.2, way, 'deck');
  for (const u of [8.75, 10.2]) fence(q, way.map(([v, y]) => top(u, v, y)), 'white', solid); fence(q, [top(8.75, 8.3, 13.25), top(10.2, 8.3, 13.25)], 'white', solid);
  plank(-1.1, 4.2, [[-16.4, 12.14], [-14.9, 12.14]], 'deck'); for (const v of [-16.4, -14.9]) fence(q, [top(-1.1, v, 12.14), top(4.2, v, 12.14)], 'white', solid);
  q.block([1, 13.2], [1, 20.4], 1.9, 11.4, 11.92, 'wood_old', 'wood');
  // Apse of the basilica, and graves
  for (let i = 0; i < 11; i++) { const a = (k) => [19.3 + 3.6 * Math.sin(Math.PI * k / 11), 6.6 - 3.0 * Math.cos(Math.PI * k / 11)]; q.block(a(i + 0.05), a(i + 0.95), 0.6, 11.6, 12.3 + (i % 3) * 0.07, 'masonry_old', 'blocks', 0.9); }
  for (const [u, v, l, t] of [[5, 13.6, 1.8, 0], [7.6, 13.4, 1.9, 0.05], [4.4, 15.2, 1.7, 0.1], [6.6, 14.9, 1.8, 0], [8.4, 15.3, 1.6, -0.1], [5.4, 18, 1.8, 1.5], [10.2, 14, 1.8, 0], [18.7, 12.9, 1.8, -0.2]]) for (const o of [-0.35, 0.35]) q.block([u - o * Math.sin(t), v + o * Math.cos(t)], [u + l * Math.cos(t) - o * Math.sin(t), v + l * Math.sin(t) + o * Math.cos(t)], 0.16, 11, 11.75, 'ashlar_rough', 'marble');
  // Half columns on the walls of the nave
  for (const [u, v, y] of [[6.9, 9.75, 16.6], [13, 9.75, 16.4], [18.9, 9.75, 16.5], [25.6, -2.2, 16], [31.5, 3.9, 18.6], [32.2, 9.2, 18.9]]) for (let i = 0; i < 8; i++) { const p = (k) => [u + 0.3 * Math.cos(k * Math.PI / 4), v + 0.3 * Math.sin(k * Math.PI / 4)]; q.up(p(i), p(i + 1), 11.8, y, 11.8, y, [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)], 'stucco_old', 'ashlar'); }
  // The ticket hut under the great tree, with its awnings
  { const [x, z] = q.at(-21, -37.4), y = ground.at(x, z); q.block([-23, -38.2], [-19.4, -38.2], 2.2, y - 0.3, y + 2.5, 'stucco_smooth', 'concrete'); for (const [v0, v1, y0, y1] of [[-39.6, -38.2, 2.75, 3.05], [-38.2, -35, 3.05, 2.45]]) q.face([[-24, v0, y + y0], [-18.6, v0, y + y0], [-18.6, v1, y + y1], [-24, v1, y + y1]], [[0, 0], [5, 0], [5, 3], [0, 3]], [0, 0, 1], 'fabric', 'white'); solid([-23, -37.1], [-19.4, -37.1], y + 2); }
  // Two old masts by the lane
  for (const [u, v, du] of [[40, 2.6, 0.5], [40.4, 4.4, -0.8]]) { const y = 20; for (let i = 0; i < 6; i++) { const p = (k, r, e) => [u + e + r * Math.cos(k * Math.PI / 3), v + r * Math.sin(k * Math.PI / 3)]; q.face([[...p(i, 0.13, 0), y - 0.5], [...p(i + 1, 0.13, 0), y - 0.5], [...p(i + 1, 0.09, du), y + 8.4], [...p(i, 0.09, du), y + 8.4]], [[0, 0], [0.13, 0], [0.13, 8], [0, 8]], [Math.cos((i + 0.5) * Math.PI / 3), Math.sin((i + 0.5) * Math.PI / 3), 0], 'wood_old', 'wood'); } }
  // Dark bars between the ramp of the park and the slope, on along the upper path, and over the wall of the lane; stones in wire on the upper side
  const RAMP = [[336, 164.8], [321.4, 173.4], [307.1, 184.3], [297.4, 194.6], [289.9, 207.5], [287.6, 218.9], [287, 230], [287.2, 241]], beside = (o) => RAMP.map(([x, z], i) => { const [a, b] = [RAMP[Math.max(0, i - 1)], RAMP[Math.min(RAMP.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + (b[1] - a[1]) / l * o, z - (b[0] - a[0]) / l * o]; });
  const sideOn = [287, 230], sign = Math.hypot(beside(2.7)[6][0] - 300, beside(2.7)[6][1] - 230) < Math.hypot(sideOn[0] - 300, 0) ? 1 : -1, stands = (line) => line.map(([x, z]) => [x, ground.at(x, z), z]);
  fence(q, stands(dense(beside(2.7 * sign), 4)), 'dark', solid); fence(q, stands(dense([[341.5, 167], [358, 166.9], [378.6, 164.9]], 4)), 'dark', solid);
  const cage = dense(beside(-2.9 * sign).slice(1, 6), 2); for (let i = 0; i + 1 < cage.length; i++) { const [a, b] = [cage[i], cage[i + 1]], y = ground.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); q.block(q.uv(...a), q.uv(...b), 0.6, y - 0.6, y + 0.7, 'rubble', 'rubble', 1.4); solid(q.uv(...a), q.uv(...b), y + 0.7); }
  const lane = [d.walls.find((w) => w.n === 'lane'), d.walls.find((w) => w.n === 'lane2')].flatMap((w) => dense([w.a, w.b], 3)); fence(q, lane.map(([u, v]) => { const [x, z] = q.at(u + 0.9, v); return [x, ground.at(x, z), z]; }), 'dark', solid);
}

/** The school "El Miracle", in two wings of two floors under one tiled roof. Its west front is read off photographs, the others follow it. */
function school(q, solid, words) {
  const G = 19.6, E = 29.7, plan = [[393, 169.9], [405.5, 192.4], [444.6, 170.8], [439.4, 161.6], [409.6, 178], [404.6, 163.5]].map((p) => q.uv(...p)), mid = q.uv(405, 180);
  const ridge = [q.uv(401.8, 173.7), q.uv(408.6, 186), q.uv(442, 166.2)], tall = 31.6;
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % 6], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-d[1], d[0]], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], turn = plan.reduce((s, p, j) => { const r = plan[(j + 1) % 6]; return s + p[0] * r[1] - r[0] * p[1]; }, 0) > 0 ? -1 : 1, out = [n[0] * turn, n[1] * turn], P = (s, o) => [a[0] + d[0] * s + out[0] * o, a[1] + d[1] * s + out[1] * o];
    const strip = (s0, s1, y0, y1, o, m, t, fine) => q.up(P(s0, o), P(s1, o), y0, y1, y0, y1, out, m, t, s0, fine);
    strip(0, l, G - 1, E, 0, 'brick_brown', 'face'); strip(0, l, E - 0.75, E, 0.06, 'stucco_smooth', 'frieze'); strip(0, l, 24.2, 25.35, 0.06, 'stucco_smooth', 'frieze');
    for (let s = i === 0 ? 1.2 : 1; s + 8.6 < l - (i === 0 ? 5 : 0.5); s += 9.4) for (const [y0, y1] of [[21, 24.2], [25.35, 28.9]]) { strip(s, s + 8.4, y0, y1, 0.05, 'stucco_smooth', 'frieze'); for (let k = 0; k < 4; k++) { strip(s + 0.25 + k * 2.05, s + 1.95 + k * 2.05, y0 + 0.12, y1 - 0.12, 0.07, 'plain', 'ink'); strip(s + 0.33 + k * 2.05, s + 1.87 + k * 2.05, y0 + 0.2, y1 - 0.2, 0.08, 'slats_roller', 'blind'); } }
    solid(a, b, E);
    if (i === 0) { const at = (x, h) => { const [u, v] = P(x, 0.1), [X, Z] = q.at(u, v); return [X, h, Z]; }, [x, z] = [out[0] * q.c - out[1] * q.s, out[0] * q.s + out[1] * q.c]; words.push({ words: 'ESCOLA EL MIRACLE', font: 'bold', ink: [48, 46, 46], box: [l - 8.6, l - 0.3, 24.35, 25.2], at, n: [x, 0, z] }); }
  });
  // Eaves stand half a metre out
  const c = [[392.3, 170.1], [405.3, 193.2], [445.1, 171.2], [439.4, 160.9], [409.8, 177.2], [404.8, 162.6]].map((p) => [...q.uv(...p), E]), [r0, r1, r2] = ridge.map((p) => [...p, tall]), at = (p) => [p[0], p[1] * 1];
  const slope = (p) => { const e = p[1], f = p[0], l = Math.hypot(e[0] - f[0], e[1] - f[1]), d = [(e[0] - f[0]) / l, (e[1] - f[1]) / l]; q.face(p, p.map((v) => [(v[0] - f[0]) * d[0] + (v[1] - f[1]) * d[1], Math.abs((v[1] - f[1]) * d[0] - (v[0] - f[0]) * d[1])]), [0, 0, 1], 'roof_tile', 'roof'); };
  slope([c[0], c[1], r1, r0]); slope([c[1], c[2], r2, r1]); slope([c[2], c[3], r2]); slope([c[3], c[4], r1, r2]); slope([c[4], c[5], r0, r1]); slope([c[5], c[0], r0]);
  // White stepped wall between the lane and its yard
  const w = [[386.6, 163.6], [413.4, 208]].map((p) => q.uv(...p)), l = Math.hypot(w[1][0] - w[0][0], w[1][1] - w[0][1]), n = 13;
  for (let i = 0; i < n; i++) { const p = (s) => [w[0][0] + (w[1][0] - w[0][0]) * s / l, w[0][1] + (w[1][1] - w[0][1]) * s / l], y = 23.4 - i * 0.24; q.block(p(l * i / n), p(l * (i + 1) / n), 0.3, 17.5, y - 0.5, 'stucco_smooth', 'frieze'); q.block(p(l * i / n), p(l * (i + 0.45) / n), 0.34, y - 0.5, y, 'stucco_smooth', 'frieze'); solid(p(l * i / n), p(l * (i + 1) / n), y); }
}

/** The edge of Via Augusta and of Carrer de William J. Bryan over the park: retaining wall, iron, the lift, the pergolas and the flag; and the gangways of the west yard. */
function borders(q, d, ground, solid) {
  const E = d.edge, U = (x, z) => q.uv(x, z), at = (a, b, f, o) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * f + (b[1] - a[1]) / l * o, a[1] + (b[1] - a[1]) * f - (b[0] - a[0]) / l * o]; };   // o: towards the street
  const box = (x, z, w, t, y0, y1, turn, m, tint) => { const c = Math.cos(turn) * w / 2, s = Math.sin(turn) * w / 2; q.block(U(x - c, z - s), U(x + c, z + s), t, y0, y1, m, tint); };
  const rail = [[]];
  for (let i = 0; i + 1 < E.length; i++) {
    const [a, b] = [E[i], E[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let j = 0; j < n; j++) {
      const [f, g] = [j / n, (j + 1) / n], up = (k) => ground.at(...at(a, b, k, 1.6)), y = [up(f), up(g)], foot = Math.min(ground.at(...at(a, b, f, -1.6)), ground.at(...at(a, b, g, -1.6))) - 1.5, [p0, p1, s0, s1] = [at(a, b, f, -0.5), at(a, b, g, -0.5), at(a, b, f, 0.35), at(a, b, g, 0.35)].map((p) => U(...p));
      q.up(p0, p1, foot, y[0] + 0.16, foot, y[1] + 0.16, [p0[0] - s0[0], p0[1] - s0[1]], 'masonry_old', 'rubble', (i * 40 + j) * 2, 0.9); q.up(s0, s1, y[0] - 1.5, y[0] + 0.06, y[1] - 1.5, y[1] + 0.06, [s0[0] - p0[0], s0[1] - p0[1]], 'concrete', 'concrete', j * 2);
      q.face([[...p0, y[0] + 0.16], [...p1, y[1] + 0.16], [...s1, y[1] + 0.06], [...s0, y[0] + 0.06]], [p0, p1, s1, s0], [0, 0, 1], 'concrete', 'concrete'); solid(s0, s1, y[0] + 1.2);
      const [x, z] = at(a, b, f, 0.1), lift = Math.hypot(x - 296.6, z - 112.6) < 3; if (lift) { if (rail.at(-1).length) rail.push([]); } else rail.at(-1).push([x, y[0] + 0.14, z]);
    }
  }
  rail.at(-1).push([E.at(-1)[0], ground.at(...at(E.at(-2), E.at(-1), 1, 1.6)) + 0.14, E.at(-1)[1]]);
  for (const l of rail) if (l.length > 1) fence(q, l, 'street', () => {});
  // The high bars of Carrer de William J. Bryan on their kerb, with the way in by the crossing
  for (const line of [[[267, 148.5], [266.7, 156.3], [266.8, 166], [267.9, 182], [270, 200], [272, 217], [274, 226.5], [275, 230]], [[277.2, 235.6], [280.2, 239.8], [283.8, 243]]]) {
    const pts = []; line.slice(1).forEach((b, i) => { const a = line[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let j = 0; j < n; j++) pts.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }); pts.push(line.at(-1));
    const y = pts.map((p) => ground.at(p[0] - 0.6, p[1])); fence(q, pts.map(([x, z], i) => [x, y[i] + 0.2, z]), 'dark', solid);
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [U(...pts[i]), U(...pts[i + 1])], k = [0.16, -0.16].map((o) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * o, (b[0] - a[0]) / l * o]; return [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], n]; }); for (const [p, r, n] of k) q.up(p, r, y[i] - 1.6, y[i] + 0.22, y[i + 1] - 1.6, y[i + 1] + 0.22, n, 'concrete', 'concrete', i * 3); q.face([[...k[0][0], y[i] + 0.22], [...k[0][1], y[i + 1] + 0.22], [...k[1][1], y[i + 1] + 0.22], [...k[1][0], y[i] + 0.22]], [k[0][0], k[0][1], k[1][1], k[1][0]], [0, 0, 1], 'concrete', 'concrete'); }
  }
  // The lift down to the park: 44.2 is the street, 48.2 its roof
  { const [x, z, t] = [296.7, 112.9, -0.325], foot = 35; box(x, z, 3, 2.7, foot, 44.1, t, 'concrete', 'concrete'); box(x, z, 2.7, 2.4, 44.1, 47.9, t, 'panel', 'glass'); box(x, z, 4.3, 3.7, 47.9, 48.2, t, 'metal_painted', 'iron');
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(x + Math.cos(t) * 1.4 * a - Math.sin(t) * 1.25 * b, z + Math.sin(t) * 1.4 * a + Math.cos(t) * 1.25 * b, 0.16, 0.16, foot, 47.9, t, 'metal_painted', 'iron'); for (const y of [44.2, 45.2, 46.9]) box(x, z, 2.86, 2.56, y, y + 0.12, t, 'metal_painted', 'iron');
    const c = [[-1.5, -1.3], [1.5, -1.3], [1.5, 1.3], [-1.5, 1.3]].map(([a, b]) => U(x + Math.cos(t) * a - Math.sin(t) * b, z + Math.sin(t) * a + Math.cos(t) * b)); c.forEach((p, i) => solid(p, c[(i + 1) % 4], 48)); }
  // White slats of the two pergolas, and the roof of the bar
  for (const [line, w, y] of [[[[295.3, 116.6], [297, 124], [297.6, 132], [296.9, 141]], 4.5, 41.75], [[[291, 156], [287.8, 160.2], [284.6, 163.6]], 5, 41.75]]) {
    let odd = 0; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 0.75), t = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
      for (let j = 0; j < n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, z = a[1] + (b[1] - a[1]) * j / n; box(x, z, w, 0.32, y, y + 0.1, t, 'plain', 'cloth'); if (odd++ % 4 === 0) for (const e of [-1, 1]) { const X = x + Math.cos(t) * e * (w / 2 - 0.2), Z = z + Math.sin(t) * e * (w / 2 - 0.2); box(X, Z, 0.12, 0.12, ground.at(X, Z) - 0.2, y, t, 'plain', 'cloth'); } }
      for (const e of [-1, 1]) { const o = [Math.cos(t) * e * (w / 2 - 0.2), Math.sin(t) * e * (w / 2 - 0.2)]; q.block(U(a[0] + o[0], a[1] + o[1]), U(b[0] + o[0], b[1] + o[1]), 0.1, y - 0.16, y, 'plain', 'cloth'); } }
  }
  for (const [x, z, w, t] of [[288, 115.9, 13.4, 2.6], [285.6, 120.4, 8, 2.8]]) { box(x, z, w, t, 41.62, 41.78, -0.43, 'metal_painted', 'cloth'); for (const e of [-1, 1]) box(x + Math.cos(-0.43) * e * (w / 2 - 0.2), z + Math.sin(-0.43) * e * (w / 2 - 0.2), 0.14, 0.14, 38.5, 41.62, 0, 'plain', 'cloth'); }
  // The flag on the round square
  { const [x, z] = [320.4, 135.6], y = ground.at(x, z); box(x, z, 0.13, 0.13, y, y + 14, 0, 'metal_painted', 'white'); for (let i = 0; i < 9; i++) { const P = (a, h) => { const w = Math.sin(a * 2.2) * 0.22 * a; return [...U(x + a * 0.92, z + a * 0.4 + w), y + 13.7 - h - a * 0.35]; }; for (let j = 0; j < 5; j++) { const [a, b, h0, h1] = [j * 0.6, j * 0.6 + 0.6, i * 0.23, i * 0.23 + 0.23]; q.face([P(a, h0), P(b, h0), P(b, h1), P(a, h1)], [[a, h0, 0.26 * a], [b, h0, 0.26 * b], [b, h1, 0.26 * b], [a, h1, 0.26 * a]], [0, 1, 0], 'fabric', i % 2 ? 'red' : 'gold'); } } solid(U(x - 0.1, z), U(x + 0.1, z), y + 3); }
  d.walks.forEach((line, k) => {
    const w = k ? 0.75 : 0.95, L = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w]; return [[p[0] + n[0], p[2] + 0.1, p[1] + n[1]], [p[0] - n[0], p[2] + 0.1, p[1] - n[1]]]; });
    for (let i = 0; i + 1 < L.length; i++) { const c = [L[i][0], L[i + 1][0], L[i + 1][1], L[i][1]], v = c.map(([x, y, z]) => [...U(x, z), y]); q.face(v, [[i * 1.5, 0], [i * 1.5 + 1.5, 0], [i * 1.5 + 1.5, 2 * w], [i * 1.5, 2 * w]], [0, 0, 1], k ? 'metal_brushed' : 'wood_old', k ? 'deck' : 'wood'); q.face(v.map(([a, b, y]) => [a, b, y - 0.14]), v.map((p) => [p[0], p[1]]), [0, 0, -1], 'plain', 'iron'); for (const e of [0, 1]) { const [a, b] = [L[i][e], L[i + 1][e]], o = L[i][1 - e]; q.up(U(a[0], a[2]), U(b[0], b[2]), a[1] - 0.14, a[1], b[1] - 0.14, b[1], U(a[0], a[2]).map((t, j) => t - U(o[0], o[2])[j]), 'plain', 'blue'); } if (i % 2 === 0) for (const e of [0, 1]) { const [x, y, z] = L[i][e]; box(x, z, 0.08, 0.08, ground.at(x, z) - 0.3, y, 0, 'plain', 'blue'); } }
    for (const e of [0, 1]) fence(q, L.map((p) => p[e]), 'blue', solid);
  });
}

/** The road that swings out over the slope on pillars: deck, parapets and railing. */
function viaduct(q, d, ground, solid) {
  const curve = new THREE.CatmullRomCurve3(d.deck.slice(1).map(([x, z, y]) => new THREE.Vector3(x, y, z))), n = 46, line = curve.getSpacedPoints(n - 1).map((p) => [p.x, p.z, p.y]), W = 4.9;
  const dir = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), P = (i, o) => q.uv(line[i][0] - dir[i][1] * o, line[i][1] + dir[i][0] * o); let s = 0;
  for (let i = 0; i + 1 < n; i++) {
    const [y0, y1] = [line[i][2], line[i + 1][2]], l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]), band = (o0, o1, h0, h1, m, tint, up) => q.face([[...P(i, o0), y0 + h0], [...P(i + 1, o0), y1 + h0], [...P(i + 1, o1), y1 + h1], [...P(i, o1), y0 + h1]], o0 === o1 ? [[s, h0], [s + l, h0], [s + l, h1], [s, h1]] : [[s, o0], [s + l, o0], [s + l, o1], [s, o1]], up, m, tint);
    band(-3.4, 3.4, 0, 0, 'stucco_rough', 'asphalt', [0, 0, 1]); band(-3.4, 3.4, -0.95, -0.95, 'concrete', 'concrete', [0, 0, -1]);
    for (const w of [-1, 1]) {
      const c = P(i, 0), e = P(i, w), out = [e[0] - c[0], e[1] - c[1], 0];
      band(w * 3.4, w * 3.6, 0.13, 0.13, 'concrete', 'concrete', [0, 0, 1]); band(w * 3.6, w * W, 0.13, 0.13, 'tile_ceramic', 'pave', [0, 0, 1]);
      band(w * 3.4, w * 3.4, 0, 0.13, 'concrete', 'concrete', [-out[0], -out[1], 0]); band(w * W, w * W, -0.45, 0.2, 'concrete', 'concrete', out); band(w * 3.4, w * W, -0.95, -0.45, 'concrete', 'concrete', [out[0], out[1], -2]);
      for (const h of [0.3, 0.5, 0.7]) band(w * (W - 0.12), w * (W - 0.12), h, h + 0.05, 'metal_painted', 'steel', out);
      band(w * (W - 0.16), w * (W - 0.02), 1, 1, 'metal_painted', 'deck', [0, 0, 1]); for (const o of [0.16, 0.02]) band(w * (W - o), w * (W - o), 0.93, 1, 'metal_painted', 'deck', o > 0.1 ? [-out[0], -out[1], 0] : out);
    }
    if (i % 9 === 6) { const c = P(i, 0), [x, z] = q.at(...c), foot = ground.under(x, z); if (y0 - foot > 2) q.block([c[0] - 0.9, c[1]], [c[0] + 0.9, c[1]], 1.1, foot - 1, y0 - 0.9, 'concrete', 'concrete'); }
    s += l;
  }
  for (const w of [-1, 1]) for (let i = 0; i < n; i++) { const p = P(i, w * (W - 0.09)); for (const e of [-0.05, 0.05]) q.block([p[0] + e - 0.02, p[1]], [p[0] + e + 0.02, p[1]], 0.13, line[i][2] + 0.1, line[i][2] + 0.94, 'metal_painted', 'iron'); if (i + 1 < n) solid(p, P(i + 1, w * (W - 0.09)), 34); }
}

/** The Roman amphitheatre, the church in its arena, the walls and fences about it and the ground of its park. */
export function makeAmphitheatre(d, ground, blocks, terrain, materials) {
  const letters = new Letters(1024);
  const group = new THREE.Group(), q = new Quarry(d.axis), rnd = random(9), solid = (a, b, top) => blocks.add(q.at(...a), q.at(...b), top);
  ground.under = (x, z) => { let best = 1e9, y = 20; for (let i = 0; i < d.points; i++) { const e = (d.x0 + d.pts[3 * i] / 100 - x) ** 2 + (d.z0 + d.pts[3 * i + 2] / 100 - z) ** 2; if (e < best) { best = e; y = d.pts[3 * i + 1] / 100; } } return y; };
  seats(q, d, ground, solid); gates(q, solid);
  q.open('church'); for (const w of d.walls) wall(q, w, rnd, solid); pits(q);
  q.open('fences'); works(q, d, ground, solid); borders(q, d, ground, solid);
  q.open('viaduct'); viaduct(q, d, ground, solid);
  q.open('school'); school(q, solid, q.yards.school.words);
  group.add(groundMesh(d, terrain));
  for (const [name, yard] of Object.entries(q.yards)) { const g = yard.build(materials, letters); g.name = name; group.add(g); }
  // The callbacks keep the quarry in scope. Only the packed geometry is needed now.
  q.yards = q.t = null;
  const fences = group.getObjectByName('fences'), middle = new THREE.Vector3(d.axis[0] - 15, 20, d.axis[1] - 15);
  group.userData.update = (camera) => { fences.visible = camera.position.distanceTo(middle) < SEEN; };
  return group;
}
