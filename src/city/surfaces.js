import * as THREE from 'three';
import { NOISE } from './ground.js';
import { phone, shedTexture } from '../engine/lean.js';
import { greyLayers, packs, putLayer, readPacked } from './packed_scans.js';

/** Surfaces of the houses. The first four are scans; the rest is drawn by the shader. */
export const S = { plaster: 0, stone: 1, brick: 2, wood: 3, slats: 4, plain: 5 };
const SCANS = ['plaster', 'stone', 'brick', 'wood'];
const METRES = [2.2, 2.6, 1.5, 1.1];
const SIZE = phone ? 512 : 1024;
const CHANNELS = phone ? 4 : 3;
// Paving and the amphitheatre use the same layers. Only the paving samples tar.
export const GROUND_SCANS = ['tar', 'grain', 'pebble', 'grass', 'soil'].map(n => `ground/${n}`);

/** What stands in for a scan until it has come: its mean, so that nothing changes colour when it does. Slopes of `fronts/` keep roughness and hollows in blue. */
const mean = (name, part) => (part === 'c' ? [127, 127, 127, 255] : [128, 128, name.startsWith('fronts/') ? 128 : 245, 255]);
const stacks = new Map(), arrivals = [];
let release, paced = false;
const released = new Promise((done) => { release = done; });
const turn = () => new Promise((done) => { if (!paced) { done(); return; } requestAnimationFrame(done); setTimeout(done, 200); });

/** The scans begin to come: call it when what the first picture needs has been read. `calm`: one a frame, for the ride has begun. */
export const fetchScans = () => release();
export const calmScans = () => { paced = true; };
/** All scans are there; for pictures that are compared. */
export async function scansReady() { release(); await Promise.all(arrivals); }

/** Scans as the layers of one texture. It can be used at once: the scans follow. */
export function stack(names, part) {
  const key = `${part}:${names.join(',')}`;
  if (!stacks.has(key)) stacks.set(key, (part === 'c' && packs() ? packedStack : makeStack)(names, part));
  return stacks.get(key);
}

let line = Promise.resolve();
function packedStack(names, part) {
  const t = greyLayers(SIZE, names.length); let onCard = false; t.onUpdate = () => { onCard = true; };
  const come = async (n, i) => {
    await released; const mipmaps = await readPacked(`${n}_${part}`);
    await (line = line.then(turn).then(() => { putLayer(t, i, mipmaps); if (onCard) t.addLayerUpdate(i); t.needsUpdate = true; }));
  };
  names.forEach((n, i) => arrivals.push(come(n, i).catch((e) => console.error('scan', e.message))));
  return t;
}
function makeStack(names, part) {
  const layer = SIZE * SIZE * CHANNELS, plain = () => {
    const made = new Uint8Array(layer * names.length);
    names.forEach((name, i) => {
      const pixels = made.subarray(i * layer, (i + 1) * layer);
      pixels.set(mean(name, part).slice(0, CHANNELS));
      for (let n = CHANNELS; n < layer; n *= 2) pixels.copyWithin(n, 0, n);
    });
    return made;
  };
  let data = plain();
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, names.length);
  // These JPEG scans are opaque. Keep the three original bytes per texel.
  if (CHANNELS === 3) { t.format = THREE.RGBFormat; t.internalFormat = 'RGB8'; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  let onCard = false, missing = names.length;
  // Once all are on the card they are not kept here as well. Who asks again, a new context or another renderer, gets the means, and the scans come as they did the first time.
  t.onUpdate = () => { onCard = true; if (!phone && !missing) data = null; };
  if (!phone) Object.defineProperty(t.image, 'data', { configurable: true, enumerable: true, get() { if (!data) { data = plain(); missing = names.length; onCard = false; begin(); } return data; } });
  const come = async (n, i) => {
    await released;
    const answer = await fetch(`${import.meta.env.BASE_URL}tex/${n}_${part}.jpg`, { priority: 'low' });
    if (!answer.ok) throw new Error(`${n}_${part}.jpg`);
    const image = await createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', imageOrientation: 'flipY' });
    await (line = line.then(turn).then(() => {
      const c = document.createElement('canvas'); c.width = c.height = SIZE;
      const k = c.getContext('2d', { willReadFrequently: true });
      k.drawImage(image, 0, 0, SIZE, SIZE); image.close();
      const rgba = k.getImageData(0, 0, SIZE, SIZE).data;
      if (CHANNELS === 4) data.set(rgba, i * layer);
      else for (let p = 0, q = i * layer; p < rgba.length; p += 4) {
        data[q++] = rgba[p]; data[q++] = rgba[p + 1]; data[q++] = rgba[p + 2];
      }
      c.width = c.height = 1;
      // The first time all layers go to the card, later only those that are new.
      if (onCard) t.addLayerUpdate(i);
      if (!--missing) shedTexture(t);
      t.needsUpdate = true;
    }));
  };
  const begin = () => names.forEach((n, i) => arrivals.push(come(n, i).catch((e) => console.error('scan', e.message))));
  begin();
  return t;
}

// Faces are wound either way; their normals are always right.
const TRUE_NORMAL = 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';

/** Paint over plaster, stone, brick, wood or slats. `at` is metres along the wall and above the street. */
export async function houseMaterial() {
  const [detail, bumps] = await Promise.all([stack(SCANS, 'c'), stack(SCANS, 'n')]);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.detail = { value: detail };
    s.uniforms.bumps = { value: bumps };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute vec3 tint; attribute float layer; varying vec2 vAt; varying vec3 vTint; varying float vLayer;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vTint = tint; vLayer = layer;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      uniform sampler2DArray detail, bumps; varying vec2 vAt; varying vec3 vTint; varying float vLayer;
      ${NOISE}`)
      .replace('#include <map_fragment>', `
      int kind = int(vLayer + .5);
      float metres = kind == 0 ? ${METRES[0]} : kind == 1 ? ${METRES[1]} : kind == 2 ? ${METRES[2]} : ${METRES[3]};
      vec3 scan = vec3(vAt / metres, min(vLayer, 3.));
      vec2 dx = dFdx(scan.xy), dy = dFdy(scan.xy);
      vec3 paint = vTint;
      float slat = fract(vAt.y / .055), fine = 1. - smoothstep(.01, .04, fwidth(vAt.y));
      if (kind < 4) paint *= mix(vec3(1.), textureGrad(detail, scan, dx, dy).rgb * 2., kind == 0 ? .8 : 1.);
      if (kind == 4) paint *= mix(.82, .5 + .5 * smoothstep(0., .4, slat), fine);
      if (kind < 3) {
        // Old paint: faded in patches, washed in streaks, splashed at the foot.
        float patches = fbm(vAt * .55 + vTint.xy * 40.), streaks = fbm(vec2(vAt.x * 3.5, vAt.y * .3) + vTint.yz * 60.);
        paint *= .94 + .2 * patches;
        paint = mix(paint, paint * vec3(.62, .58, .53), smoothstep(.52, .85, streaks) * .45);
        paint = mix(paint, vec3(.16, .14, .12), (1. - smoothstep(.1, .6 + patches * 1.3, vAt.y)) * .5);
      }
      diffuseColor.rgb = paint;`)
      .replace('#include <normal_fragment_begin>', `${TRUE_NORMAL}
      {
        vec3 side = normalize(cross(viewMatrix[1].xyz, normal) + 1e-4 * viewMatrix[0].xyz), rise = cross(normal, side);
        vec3 b = vec3(0., 0., 1.);
        if (kind < 4) { b = textureGrad(bumps, scan, dx, dy).xyz * 2. - 1.; b.xy *= kind == 0 ? .9 : 1.2; }
        if (kind == 4) b = normalize(vec3(0., (slat - .5) * 1.1 * fine, 1.));
        normal = normalize(side * -b.x + rise * b.y + normal * b.z);
      }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .24;');
  };
  return m;
}

/** Panes with a room behind them. `cell` is the place in the room and its size, `sort` a seed and a kind: 0 room, 1 shop, 2 curtain. */
export function glassMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, ior: 1.7, envMapIntensity: 1.1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 cell; attribute vec2 sort; attribute vec3 face; varying vec4 vCell; varying vec2 vSort; varying vec3 vRay;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCell = cell; vSort = sort;
      vec3 ray = position - cameraPosition;
      vRay = vec3(dot(ray, cross(vec3(0., 1., 0.), face)), ray.y, dot(ray, face));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vCell; varying vec2 vSort; varying vec3 vRay;
      ${NOISE}
      vec3 room() {
        float seed = vSort.x;
        if (vSort.y > 1.5) {
          float fold = .5 + .5 * sin(vCell.x * 46. + 3. * sin(vCell.x * 9. + seed * 6.));
          return mix(vec3(.30, .27, .22), vec3(.42, .40, .36), hash21(vec2(seed, 3.))) * (.35 + .4 * fold);
        }
        bool shop = vSort.y > .5;
        vec3 d = normalize(vRay); d.z = min(d.z, -.03);
        vec3 p = vec3(vCell.xy, 0.), far = vec3(d.x > 0. ? vCell.z : 0., d.y > 0. ? vCell.w : 0., shop ? -5. : -3.6);
        vec3 t = (far - p) / (abs(d) + 1e-4) * sign(d);
        float r = min(t.x, min(t.y, t.z));
        vec3 q = p + d * r;
        vec3 paint = mix(vec3(.62, .55, .44), vec3(.5, .56, .58), hash21(vec2(seed, 7.)));
        if (r == t.y) paint = d.y > 0. ? vec3(.75) : vec3(.30, .20, .12);
        vec2 wall = r == t.z ? q.xy : q.zy;
        if (shop && r != t.y) {
          vec2 g = vec2(wall.x * 5., wall.y * 2.4), i = floor(g);
          float full = step(.25, hash21(i + seed * 91.)) * step(fract(g.y), .72) * step(.08, fract(g.x)) * step(wall.y, 2.3);
          vec3 goods = mix(vec3(.42, .3, .18), .12 + .5 * vec3(hash21(i + 1.), hash21(i + 2.), hash21(i + 3.)), .55) * (.45 + .8 * hash21(i + 5.));
          // Half of them are bars: a dark counter and bottles instead of shelves.
          if (fract(seed * 7.) < .5) { full *= step(1.2, wall.y) * step(wall.y, 2.1); if (wall.y < 1.05) paint = vec3(.2, .11, .06); }
          paint = mix(paint * .4, goods, full);
        } else if (r == t.z) {
          vec2 frame = abs(q.xy - vec2(vCell.z * .5 + (hash21(vec2(seed, 1.)) - .5), 1.55)) - vec2(.35, .28);
          if (max(frame.x, frame.y) < 0.) paint = max(frame.x, frame.y) < -.04 ? vec3(hash21(vec2(seed, 4.)), .35, .3) * .7 : vec3(.12, .08, .05);
          if (q.y < .85 && abs(q.x - vCell.z * .4) < .8) paint = vec3(.22, .13, .08);
        }
        float day = 1. / (1. + dot(q, q) * (shop ? .02 : .16));
        return paint * (shop ? vec3(1., .86, .66) * .5 * (.5 + .5 * day) : vec3(.24) * day);
      }`)
      .replace('#include <normal_fragment_begin>', TRUE_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += room();');
  };
  return m;
}

const PATTERNS = 4;

/** Four designs of balcony railing, one above the other. */
export function railMaterial() {
  const W = 256, H = 160, c = document.createElement('canvas');
  c.width = W; c.height = H * PATTERNS;
  const k = c.getContext('2d');
  k.fillStyle = k.strokeStyle = '#fff';
  const bars = (y, step, from, to, thick = 4) => { for (let x = step / 2; x < W; x += step) k.fillRect(x - thick / 2, y + from, thick, to - from); };
  const beam = (y, at, thick = 5) => k.fillRect(0, y + at, W, thick);
  const ring = (x, y, rx, ry = rx) => { k.beginPath(); k.ellipse(x, y, rx, ry, 0, 0, 7); k.stroke(); };
  for (let p = 0; p < PATTERNS; p++) {
    const y = p * H;
    beam(y, 143);
    if (p === 0) { bars(y, 16, 4, 150); beam(y, 22); k.lineWidth = 3; for (let x = 16; x < W; x += 32) ring(x, y + 14, 6); }
    if (p === 1) bars(y, 18.3, 4, 156, 5);
    if (p === 2) { bars(y, 32, 4, 150); beam(y, 40); beam(y, 108); k.lineWidth = 3.5; for (let x = 32; x <= W; x += 32) { ring(x, y + 76, 9, 26); ring(x, y + 126, 9); } }
    if (p === 3) { bars(y, 16, 4, 150, 3.5); beam(y, 70, 4); for (let x = 8; x < W; x += 16) { k.beginPath(); k.arc(x, y + 72, 5, 0, 7); k.fill(); } bars(y, 8, 112, 146, 2.5); beam(y, 110, 4); }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.25, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', TRUE_NORMAL); };
  return m;
}
export const railRow = (pattern, v) => 1 - (pattern % PATTERNS + 1 - v) / PATTERNS;

const COLUMNS = 16, ROWS = 128, WIDE = 512 * COLUMNS / 2, LINE = 32, INK = phone ? 0.5 : 1;

/** Lettering for every name, white on nothing; `place(i)` tells where it is and how long for its height. */
export function lettering(names) {
  const c = document.createElement('canvas');
  const tall = LINE * Math.min(ROWS, Math.ceil(names.length / COLUMNS) || 1);
  c.width = WIDE * INK; c.height = tall * INK;
  const k = c.getContext('2d'), places = [];
  k.fillStyle = '#fff'; k.textBaseline = 'middle';
  names.slice(0, COLUMNS * ROWS).forEach((name, i) => {
    const x = (i % COLUMNS) * 512, y = Math.floor(i / COLUMNS) * 64;
    k.setTransform(0.5 * INK, 0, 0, 0.5 * INK, 0, 0);
    k.font = ['600 44px Futura, Avenir, sans-serif', 'italic 600 46px Georgia, serif', '700 42px "Avenir Next Condensed", "Arial Narrow", sans-serif', '500 44px Didot, Georgia, serif'][(i * 7) % 4];
    const text = i % 3 ? name.toUpperCase() : name, w = Math.min(500, k.measureText(text).width + 8);
    k.fillText(text, x + 4, y + 34, 500);
    places.push({ u0: x / 2 / WIDE, u1: (x + w) / 2 / WIDE, v0: 1 - (y + 64) / 2 / tall, v1: 1 - y / 2 / tall, long: w / 64 });
  });
  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return { material, place: (i) => places[i % places.length] };
}

export function photoMaterial(map) {
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', TRUE_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .3;');
  };
  return m;
}
