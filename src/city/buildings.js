import * as THREE from 'three';
import { churchFence } from '../yards/church_fence.js';
import { lotFence } from '../yards/lot_fence.js';
import { yardWall } from '../yards/yard_wall.js';
import { trinquetParking } from '../yards/trinquet_parking.js';
import { underPorch } from './seu.js';
import { Roofs } from './roofs.js';
import { restOn } from './relief.js';
import { Floors, smaller } from './terraces.js';
import { LAYER, makeShells, quad, rim } from './shells.js';
import { shapeOf } from './packed.js';
import { tightReady } from '../engine/tighten.js';
import { Porches } from '../fronts/floors.js';
import { Measured } from './measured.js';
import { RoofColours, albedo } from './roof_colours.js';
import { steps } from '../engine/steps.js';

const SIZE = 256;
const TILE = 200;

export function random(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Tileable broken stone and a separate noise field for the remaining lime wash.
function enclosureTexture(data) {
  const rnd = random(734), nx = 12, ny = 19;
  const cells = Array.from({ length: nx * ny }, () => [rnd(), rnd(), rnd()]);
  const grain = Float32Array.from({ length: SIZE * SIZE }, () => rnd() - 0.5);
  const at = (x, y) => grain[(y % SIZE) * SIZE + x % SIZE];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const px = x * nx / SIZE + .12 * at(x, y) + .09 * Math.sin(y * 24 * Math.PI / SIZE);
    const py = y * ny / SIZE + .14 * at(y, x) + .08 * Math.sin(x * 36 * Math.PI / SIZE);
    let first = 10, second = 10, tone = 0;
    for (let j = Math.floor(py) - 1; j <= Math.floor(py) + 1; j++) for (let i = Math.floor(px) - 1; i <= Math.floor(px) + 1; i++) {
      const [a, b, t] = cells[((j + ny) % ny) * nx + (i + nx) % nx];
      const d = (px - i - a) ** 2 + (py - j - b) ** 2;
      if (d < first) { second = first; first = d; tone = t; }
      else if (d < second) second = d;
    }
    const edge = Math.sqrt(second) - Math.sqrt(first);
    const light = (edge < .09 ? .68 : .78 + .33 * tone - .12 * first) + .19 * at(x, y);
    const o = (LAYER.enclosure * SIZE * SIZE + y * SIZE + x) * 4;
    data[o] = 172 * light; data[o + 1] = 149 * light; data[o + 2] = 128 * light;
    data[o + 3] = 255 * (.5 + at(y, x));
  }
}

/** One bay by one storey per layer. Alpha says how much of the building's own colour shows. */
function facadeTexture() {
  const count = Object.keys(LAYER).length;
  const data = new Uint8Array(SIZE * SIZE * 4 * count);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  const rnd = random(7);
  const u = SIZE / 100;
  let tint;
  const box = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x * u, y * u, w * u, h * u); };
  const glass = (x, y, w, h) => {
    const g = c.createLinearGradient(x * u, y * u, (x + w) * u, (y + h) * u);
    g.addColorStop(0, '#5d7486'); g.addColorStop(0.45, '#2b3a45'); g.addColorStop(1, '#1b252c');
    c.fillStyle = g; c.fillRect(x * u, y * u, w * u, h * u);
  };
  const own = (x, y, w, h) => tint.push([x, y, w, h]);
  const slats = (x, y, w, h, color, dark) => {
    box(x, y, w, h, color);
    for (let i = 1; i < h; i += 2.6) box(x + 1, y + i, w - 2, 0.9, dark);
  };
  const tall = (color, dark, open) => {
    box(27, 12, 46, 88, '#d9d2c4'); own(24, 9, 52, 3);
    glass(31, 16, 38, 84); box(49, 16, 2, 84, '#e8e2d6'); box(31, 40, 38, 1.5, '#e8e2d6');
    if (open) { slats(17, 16, 13, 84, color, dark); slats(70, 16, 13, 84, color, dark); } else { slats(31, 16, 38, 50, color, dark); }
  };
  const shop = (color, sign) => {
    box(6, 22, 88, 78, '#3a3733'); glass(9, 34, 52, 60); glass(64, 34, 27, 66);
    box(61, 34, 3, 66, color); box(6, 20, 88, 13, color); box(9, 94, 52, 6, '#55504a');
    c.fillStyle = sign; for (let i = 0; i < 6; i++) box(24 + i * 9, 24, 3 + rnd() * 4, 5, sign);
    c.globalAlpha = 0.3; for (let i = 0; i < 8; i++) box(12 + rnd() * 44, 55 + rnd() * 30, 3 + rnd() * 5, 9, `hsl(${rnd() * 360} 45% 60%)`); c.globalAlpha = 1;
  };
  const draw = {
    balcony: () => tall('#4f6353', '#3a4a3e', true),
    balconyB: () => tall('#7a5a41', '#5c422f', false),
    shutter: () => { box(33, 24, 34, 48, '#cfc6b5'); glass(36, 27, 28, 42); slats(36, 27, 28, 24, '#5d7a62', '#435a48'); box(31, 72, 38, 4, '#bdb4a4'); },
    shutterB: () => { box(33, 20, 34, 54, '#cfc6b5'); glass(36, 23, 28, 48); slats(22, 23, 13, 48, '#7b5b43', '#5b4231'); slats(65, 23, 13, 48, '#7b5b43', '#5b4231'); box(31, 74, 38, 4, '#bdb4a4'); },
    modern: () => { box(10, 18, 80, 58, '#e6e2da'); glass(13, 21, 74, 52); box(49, 21, 2, 52, '#dcd8d0'); slats(13, 21, 36, 22, '#d8d3c8', '#b9b3a7'); },
    modernB: () => { box(8, 10, 84, 90, '#dcd8d0'); glass(11, 13, 78, 87); box(36, 13, 2, 87, '#e6e2da'); box(62, 13, 2, 87, '#e6e2da'); slats(64, 13, 25, 60, '#c9b79c', '#a89677'); },
    shop: () => shop('#7c2f2b', '#f1e6d0'),
    shopB: () => shop('#2f4a5c', '#f4f0e6'),
    shopC: () => { box(8, 20, 84, 80, '#8f8d88'); for (let i = 0; i < 80; i += 3.5) box(8, 20 + i, 84, 1, '#6d6b67'); box(40, 90, 20, 4, '#55534f'); },
    door: () => {
      box(26, 14, 48, 86, '#b7a588'); c.fillStyle = '#4a3324'; c.beginPath(); c.moveTo(32 * u, SIZE); c.lineTo(32 * u, 38 * u); c.arc(50 * u, 38 * u, 18 * u, Math.PI, 0); c.lineTo(68 * u, SIZE); c.fill();
      box(49.4, 24, 1.2, 76, '#2a1c13'); for (const x of [35, 53]) for (const y of [44, 70]) { c.strokeStyle = '#33221699'; c.lineWidth = 3; c.strokeRect(x * u, y * u, 12 * u, 20 * u); }
    },
    plain: () => {},
    stone: () => {}, stoneWindow: () => {},
  };
  for (const [name, layer] of Object.entries(LAYER)) {
    if (name === 'enclosure') { enclosureTexture(data); continue; }
    tint = [];
    c.fillStyle = '#fefefe'; c.fillRect(0, 0, SIZE, SIZE);
    draw[name]();
    const image = c.getImageData(0, 0, SIZE, SIZE).data;
    const stone = name.startsWith('stone');
    const tone = new Map();
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4, o = (layer * SIZE * SIZE + (SIZE - 1 - y) * SIZE + x) * 4;
      let wall = image[i] === 254 && image[i + 1] === 254;
      for (const [a, b, w, h] of tint) if (x / u >= a && x / u < a + w && y / u >= b && y / u < b + h) wall = true;
      let light = 1;
      if (wall) {
        const wash = Math.sin(x * 0.0491) * Math.cos(y * 0.0245 + 1) * 0.02;
        light = 0.95 + wash + (rnd() - 0.5) * 0.05;
        if (stone) {
          const row = Math.floor(y / 32), shift = (row % 2) * 32, col = Math.floor(((x + shift) % SIZE) / 64), key = row * 9 + col;
          if (!tone.has(key)) tone.set(key, 0.78 + rnd() * 0.24);
          const ex = (x + shift) % 64, ey = y % 32;
          light = tone.get(key) * (ex < 2 || ey < 2 ? 0.68 : 1) + (rnd() - 0.5) * 0.09;
        }
        if (name === 'stoneWindow') {
          const px = x / u, py = y / u;
          if (px > 40 && px < 60 && py > 34 && py < 78 && (py > 44 || Math.hypot(px - 50, py - 44) < 10)) light = 0.12;
        }
      }
      const g = Math.min(255, Math.max(0, light * 240));
      data[o] = wall ? g : image[i]; data[o + 1] = wall ? g : image[i + 1]; data[o + 2] = wall ? g : image[i + 2];
      data[o + 3] = wall ? 255 : 0;
    }
  }
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, count);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

let facade;
export function facadeMaterial(side = THREE.DoubleSide) {
  facade ??= facadeTexture();
  const m = new THREE.MeshLambertMaterial({ side });
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = (s) => {
    s.uniforms.facade = { value: facade };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float layer; attribute vec3 tint; varying float vLayer; varying vec3 vTint; varying vec2 vCell;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = layer; vTint = tint; vCell = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray facade; varying float vLayer; varying vec3 vTint; varying vec2 vCell;')
      .replace('#include <map_fragment>', `
      float base = floor(vLayer + .5), pick = base;
      // The tint comes to each pixel a hair different: unrounded, every pixel of a shop threw its own dice and showed another shop
      float dice = fract(sin(dot(floor(vCell + vec2(0., 1e-3)), vec2(12.98, 78.23)) + dot(floor(vTint * 255. + .5), vec3(.357, .184, .051))) * 43758.5);
      if (base == ${LAYER.shop}.) pick = base + floor(dice * 3.99);
      vec4 f = textureGrad(facade, vec3(vCell, pick), dFdx(vCell), dFdy(vCell));
      diffuseColor.rgb = f.rgb * mix(vec3(1.), vTint, f.a);
      if (base == ${LAYER.enclosure}.) {
        vec2 p = vCell * 4.; // metres along the wall and above the pavement
        float cloud = texture(facade, vec3(p / 384., base)).a - .5;
        float stain = texture(facade, vec3(p / vec2(47., 114.), base)).a - .5;
        float chips = texture(facade, vec3(p / 12., base)).a - .5;
        float wear = cloud + .55 * stain + .32 * chips + .19 * (f.a - .5);
        float height = vTint.x;
        float loss = texture(facade, vec3(p.x / 535., .37, base)).a;
        float rim = p.y - height * (.07 + .39 * smoothstep(.18, .85, loss)) + wear * 1.68;
        vec3 lime = vec3(.445, .391, .343) * (1. + .34 * wear + .22 * (f.a - .5) - .26 * smoothstep(.29, .52, -wear));
        vec3 rock = mix(f.rgb, lime, smoothstep(-.38, .27, stain + chips * .55) * .49);
        diffuseColor.rgb = mix(rock, lime, smoothstep(-.06, .06, rim))
          * (.73 + .27 * smoothstep(.05, .65, p.y))
          * (.39 + .61 * smoothstep(.045, .14, height - p.y));
      }`)
      // as much light in the shade as the described fronts have (src/fronts/materials.js), or bare walls beside them look grey
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .22;');
  };
  return m;
}

/** Collects quads tile by tile, so that what is out of sight is not drawn. */
export class Tiles {
  constructor() { this.map = new Map(); }
  at(x, z) {
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    if (!this.map.has(key)) this.map.set(key, { place: this.map.size, pos: [], nor: [], uv: [], layer: [], tint: [], balconies: [] });
    return this.map.get(key);
  }
}

export function geometryOf(t) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
  g.setAttribute('layer', new THREE.Float32BufferAttribute(t.layer, 1));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(t.tint, 3));
  return g;
}

const linear = (hex) => new THREE.Color(hex).toArray();
export const STONE = linear('#cdb088');
const OLD = ['#d9bd8c', '#cf9f6e', '#dcc7a2', '#c98d6b', '#d8b49a', '#e3d3b4', '#c7a578', '#d4a285', '#b98c66'].map(linear);
const NEW = ['#dccfb8', '#c9a98a', '#b9785b', '#d9d3c8', '#cbb79a', '#e2d8c4', '#b5836a', '#d8c09a', '#c4beb4'].map(linear);

export const isOldTown = (x, z) => x > -60 && x < 480 && z > -470 && z < Math.min(40, -140 + (x + 130) * 0.5);

/** The piece of a wall's photograph that belongs to what is left of the wall. */
const part = (f, cut) => (f && cut ? { ...f, x: f.x + f.w * cut[1] / cut[3], w: f.w * (cut[2] - cut[1]) / cut[3] } : f);

function crossing(a, b, passages) {
  for (const p of passages) for (let i = 0; i + 1 < p.length; i++) {
    const [cx, cz] = p[i], [dx, dz] = p[i + 1];
    const rx = b[0] - a[0], rz = b[1] - a[1], sx = dx - cx, sz = dz - cz, den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-6) continue;
    const t = ((cx - a[0]) * sz - (cz - a[1]) * sx) / den, u = ((cx - a[0]) * rz - (cz - a[1]) * rx) / den;
    if (t > 0 && t < 1 && u > -0.05 && u < 1.05) return t;
  }
  return -1;
}

const EDGE = 0.35;
const inside = (ring, x, z) => {
  let odd = false;
  ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; });
  return odd;
};
/** How far p lies from the stretch a-e, and where along it (0 to 1). */
const beside = (p, a, e) => {
  const dx = e[0] - a[0], dz = e[1] - a[1], s = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { s, d: Math.hypot(p[0] - a[0] - dx * s, p[1] - a[1] - dz * s) };
};
const sides = (ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);

/** The points a-e cut wherever a corner of `rings` touches it, one of their sides crosses it, or at `more` (0 to 1). */
function pieces(a, e, rings, more = []) {
  const at = (s) => [a[0] + (e[0] - a[0]) * s, a[1] + (e[1] - a[1]) * s], len = Math.hypot(e[0] - a[0], e[1] - a[1]), cuts = [0, 1, ...more];
  for (const ring of rings) for (const [c, d] of sides(ring)) {
    const q = beside(c, a, e);
    if (q.d < 0.03) cuts.push(q.s);
    const sx = d[0] - c[0], sz = d[1] - c[1], rx = e[0] - a[0], rz = e[1] - a[1], den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-6) continue;
    const s = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
    if (s > 0 && s < 1 && u >= 0 && u <= 1) cuts.push(s);
  }
  cuts.sort((p, q) => p - q);
  const out = [];
  let from = 0;
  for (const s of cuts) if ((s - from) * len > 0.03) { out.push([from, s]); from = s; }
  if (out.length) out[out.length - 1][1] = 1;
  return out.map(([s0, s1]) => ({ a: at(s0), e: at(s1), s: (s0 + s1) / 2, len: (s1 - s0) * len, mid: at((s0 + s1) / 2) }));
}

// Arc d'en Todà: the two mapped street ends meet below the upper storey.
// The western spring and rise are estimated from the lane panorama.
function todaArch(t, walls, ground, blocks, roof) {
  const [start, b] = walls[14], [c, d] = walls[12];
  const a = [96.78, -255.90]; // Corner of c3636848, partway along edge 14.
  const mix = (p, q, u) => p.map((v, i) => v + u * (q[i] - v));
  const exit = mix(c, d, 3.35 / Math.hypot(d[0]-c[0], d[1]-c[1]));
  const stone = linear('#b49c81'), shade = linear('#947d68');
  quad(t,start,a,Math.min(ground.at(...start),ground.at(...a))-1,roof,[0,4,0,4],LAYER.plain,stone);
  blocks.add(start,a,roof);
  const ends = [[a, b], [exit, c]];
  const spring = ends.map(([p, q]) => Math.max(ground.at(...p), ground.at(...q)) + 2.75);
  const arch = u => 1.9 * u * (1-u);
  const point = (j, u) => {
    const [x,z] = mix(...ends[j], u);
    return [x, spring[j] + arch(u), z];
  };
  for (let i=0; i<16; i++) {
    const u=i/16, v=(i+1)/16;
    for (const j of [0,1]) {
      const [s,e] = j ? [v,u] : [u,v];
      quad(t, mix(...ends[j],s), mix(...ends[j],e), [spring[j]+arch(s),spring[j]+arch(e)], roof,
        [s, e, arch(s)/3, (roof-spring[j])/3, arch(e)/3], LAYER.stone, stone);
    }
    const ring = [point(0,u), point(0,v), point(1,v), point(1,u)];
    for (const k of [0,1,2,0,2,3]) {
      t.pos.push(...ring[k]); t.nor.push(0,-1,0); t.uv.push(k===0 || k===3 ? u : v,k<2 ? 0 : 3);
      t.layer.push(LAYER.stone); t.tint.push(...shade);
    }
  }
  for (const [p,q,heights] of [[a,exit,spring],[c,b,[spring[1],spring[0]]]]) {
    quad(t,p,q,Math.min(ground.at(...p),ground.at(...q))-1,heights,[0,3,0,1.4],LAYER.stone,shade);
    blocks.add(p,q,roof);
  }
  quad(t,exit,d,Math.min(ground.at(...exit),ground.at(...d))-1,roof,[0,4,0,4],LAYER.plain,stone);
  blocks.add(exit,d,roof);
}

/** A house of several bodies (`bodies` in local/houses/<house>.json, see docs/houses.md), each with its height and roof. */
function makeBodies(list, b, k, { porches, t, clay, jobs, ground, blocks, relief, tint, tone, colours }) {
  const plan = Array.from({ length: b.r[0].length / 2 }, (_, i) => [b.r[0][2 * i], b.r[0][2 * i + 1]]), walls = sides(plan), rings = [plan];
  const footOf = (i) => ground.at((walls[i][0][0] + walls[i][1][0]) / 2, (walls[i][0][1] + walls[i][1][1]) / 2);
  const snap = (p) => {
    let best = null;
    for (const q of rings.flat()) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < EDGE && (!best || d < best.d)) best = { d, q }; }
    if (!best) for (const [a, e] of rings.flatMap(sides)) { const { s, d } = beside(p, a, e); if (d < EDGE && (!best || d < best.d)) best = { d, q: [a[0] + (e[0] - a[0]) * s, a[1] + (e[1] - a[1]) * s] }; }
    return best ? best.q : p;
  };
  const bodies = list.filter((c) => walls[c.wall] || console.error(b.id, 'body without a wall to measure from')).map((c) => {
    let ring = c.ring.map(snap);
    ring = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; });
    if (sides(ring).reduce((s, [p, q]) => s + p[0] * q[1] - q[0] * p[1], 0) < 0) ring.reverse();
    rings.push(ring);
    const open = c.roof === 'none', y = footOf(c.wall) + c.top - (open ? 0 : 0.15);
    return { from: c, ring, open, tiled: c.roof === 'tiled', y, end: y + 0.15, tint: relief.plain(k, b, c) ?? tint };
  });
  const highest = (x, z, not) => bodies.reduce((m, c) => (c !== not && !c.open && inside(c.ring, x, z) && (!m || c.y > m.y) ? c : m), null);
  const outward = ({ a, e, len }) => [(e[1] - a[1]) / len, -(e[0] - a[0]) / len];
  const blank = (a, e, y0, y1, c) => jobs.push(['bare', t.place, a, e, [y0, y0], [y1, y1], c?.tint ?? tint]);

  // First every side of every body: what stands before it, and so how its roof ends there.
  for (const c of bodies) {
    c.sides = sides(c.ring).map(([a, e]) => pieces(a, e, rings.filter((r) => r !== c.ring)).map((p) => {
      const n = outward(p), wall = walls.findIndex(([q, r]) => beside(p.mid, q, r).d < 0.04);
      return { ...p, wall, hidden: wall < 0 && !!highest(p.mid[0] - n[0] * 0.1, p.mid[1] - n[1] * 0.1, c) && highest(p.mid[0] - n[0] * 0.1, p.mid[1] - n[1] * 0.1, c).y > c.y, next: wall < 0 ? highest(p.mid[0] + n[0] * 0.1, p.mid[1] + n[1] * 0.1, c) : null };
    }));
    if (!c.tiled) continue;
    const part = (p) => { const [a, e] = walls[p.wall]; return relief.partAt(k, b, p.wall, (1 - beside(p.mid, a, e).s) * Math.hypot(e[0] - a[0], e[1] - a[1])); };
    const main = c.sides.map((list) => list.reduce((m, p) => (!m || p.len > m.len ? p : m), null)), seen = main.map((p) => p && p.wall >= 0 && part(p));
    const rests = seen.map((s, i) => (s?.eave && s.top - s.eave.h1 < 0.3 ? restOn(s.eave, footOf(main[i].wall)) : null));
    const near = rests.map((y, i) => ({ y, len: main[i]?.len })).filter(({ y }) => y !== null && Math.abs(y - c.y) < 0.8).sort((p, q) => q.len - p.len)[0];
    const roof = near ? near.y : c.y + (seen.some((s) => s?.eave) ? 0.06 : seen.some(Boolean) ? -0.55 : 0), own = rests.map((y) => y !== null && Math.abs(y - roof) < 0.35);
    const out = main.map((p, i) => (!p || own[i] ? 0 : seen[i] ? (seen[i].eave ? Math.min(1.4, seen[i].eave.out + 0.04) : -0.25) : p.wall >= 0 ? (b.f[0][p.wall] === '2' ? 0.3 : 0.02) : p.next && p.next.y > c.y - 0.3 ? 0 : 0.3));
    const shown = colours.body(b.id, list.indexOf(c.from));
    if (clay.add(c.ring.flat(), roof, tone, out, own, 8, albedo(shown))) c.end = roof + 0.08; else c.tiled = false;
  }

  for (const c of bodies) {
    if (c.open) continue;
    for (const p of c.sides.flat()) {
      if (p.wall >= 0 || p.hidden || (p.next && p.next.y > c.y - 0.02)) continue;
      const n = outward(p);
      if (!inside(plan, p.mid[0] + n[0] * 0.1, p.mid[1] + n[1] * 0.1)) continue;
      blank(p.a, p.e, p.next ? p.next.y - 0.9 : Math.min(ground.at(...p.a), ground.at(...p.e)) - 1, c.tiled ? c.end : c.y + 0.15, c);
      if (!p.next) for (const q of porches.stops(p.a, p.e)) blocks.add(q.a, q.e, c.y);
    }
    if (c.tiled) continue;
    jobs.push(['floor', t.place, [c.ring], c.y, { seen: colours.body(b.id, list.indexOf(c.from)), seed: k * 16 + bodies.indexOf(c), year: b.y, street: walls.filter((_, i) => b.f[0][i] === '2'), told: walls.filter((_, i) => relief.fronts.has(`${b.id}_${i}`)) }]);
  }

  walls.forEach(([a, e], i) => {
    if (b.id === 'c3636801CF5533F' && (i === 14 || i === 12)) {
      if (i === 14) todaArch(t, walls, ground, blocks, bodies[0].end);
      return;
    }
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]), foot = footOf(i), told = relief.has(b, k, 0, i);
    if (len < 0.05) return;
    if (told) relief.add(b, k, 0, i, a, e, foot, b.t);
    if (told && b.id === 'c3530715CF5532H' && i === 9) {
      // The gate crosses the lane beyond the parcel. Include the hinge pier back to the wall.
      const dx = (a[0] - e[0]) / len, dz = (a[1] - e[1]) / len;
      const gate = (x, out) => [e[0] + dx * x - dz * out, e[1] + dz * x + dx * out];
      blocks.add(gate(0.4, 0), gate(0.18, 2.81), foot + 1.55);
    }
    for (const p of pieces(a, e, rings.slice(1), relief.stepsOf(k, b, i).map((x) => 1 - x / len).filter((s) => s > 0 && s < 1))) {
      const n = outward(p), x = p.mid[0] - n[0] * 0.1, z = p.mid[1] - n[1] * 0.1, c = highest(x, z) || bodies.find((q) => inside(q.ring, x, z));
      if (!c) { console.error(b.id, `no body behind wall ${i} at x ${((1 - p.s) * len).toFixed(1)}`); continue; }
      const low = Math.min(ground.at(...p.a), ground.at(...p.e)), part = told && relief.partAt(k, b, i, (1 - p.s) * len);
      // The solid street front rises above the low body behind it.
      const stopTop = b.id === 'c3731212CF5533B' && i === 0 ? Math.max(c.y, foot + 1.6) : c.y;
      for (const q of porches.stops(p.a, p.e, `${b.id}_${i}`)) blocks.add(q.a, q.e, stopTop);
      if (!part) { blank(p.a, p.e, low - 1.5, c.open ? c.y : c.end, c); if (!c.open && !c.tiled) rim(t, p.a, p.e, c.y, c.end, c.tint); }
      else if (!c.open && c.y > foot + part.top) blank(p.a, p.e, foot + part.top, c.tiled ? c.end : c.y + 0.15, c);
      if (!c.open) continue;
      // The wall of a yard has an inner face too.
      const y = part ? foot + part.top - 0.01 : c.y, [A, E] = [p.a, p.e].map((q) => [q[0] - n[0] * 0.25, q[1] - n[1] * 0.25]);
      blank(E, A, low - 1.5, y, c);
      for (const q of [p.a, E, p.e, p.a, A, E]) { t.pos.push(q[0], y, q[1]); t.nor.push(0, 1, 0); t.uv.push(q[0] / 3, q[1] / 3); t.layer.push(LAYER.plain); t.tint.push(...c.tint); }
    }
  });
}

/**
 * Slivers of the old plan that stand over 1 m above the piece they lie against take its height: under 12 m2, narrower than 2 m, or wedges of three corners under 20 m2.
 * Houses taken from the Catastro (inside the zones) are left as they are.
 */
function levelSlivers(city, ground, relief, seen) {
  const cells = new Map(), CELL = 20, live = (b) => !b.gone && !b.s && !b.yard, heightOf = (o) => relief?.topOf(o.k, o.b, ground) || o.b.t;
  const pieces = city.buildings.map((b, k) => ({ b, k })).filter(({ b }) => live(b)).map((o) => {
    const r = o.b.r[0], ring = Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]), edges = sides(ring), round = edges.reduce((s, [p, q]) => s + Math.hypot(p[0] - q[0], p[1] - q[1]), 0);
    const size = Math.abs(edges.reduce((s, [p, q]) => s + p[0] * q[1] - q[0] * p[1], 0)) / 2;
    // The narrowest of its widths, square to one of its edges.
    const width = Math.min(...edges.map(([p, q]) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = ring.map((c) => ((c[0] - p[0]) * (q[1] - p[1]) - (c[1] - p[1]) * (q[0] - p[0])) / l); return l < 0.3 ? Infinity : Math.max(...d) - Math.min(...d); }));
    return { ...o, edges, round, thin: o.b.id[0] !== 'c' && !seen.has(o.b) && (size < 12 || width < 2 || (ring.length === 3 && size < 20)) };
  });
  const around = (p, q, f) => { for (let i = Math.floor((Math.min(p[0], q[0]) - 0.3) / CELL); i <= Math.floor((Math.max(p[0], q[0]) + 0.3) / CELL); i++) for (let j = Math.floor((Math.min(p[1], q[1]) - 0.3) / CELL); j <= Math.floor((Math.max(p[1], q[1]) + 0.3) / CELL); j++) f(i * 4096 + j); };
  for (const o of pieces) if (!o.thin) for (const e of o.edges) around(...e, (key) => { if (!cells.has(key)) cells.set(key, []); cells.get(key).push([o, e]); });
  let count = 0;
  for (const o of pieces) {
    if (!o.thin) continue;
    const shared = new Map();
    for (const [p, q] of o.edges) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), met = new Set();
      if (l < 0.3) continue;
      around(p, q, (key) => { for (const pair of cells.get(key) || []) met.add(pair); });
      for (const [other, [a, e]] of met) {
        // The part of the longer line that runs along the shorter one, less than 0.3 m away.
        const s = (c) => ((c[0] - p[0]) * (q[0] - p[0]) + (c[1] - p[1]) * (q[1] - p[1])) / l, off = (c) => Math.abs((c[0] - p[0]) * (q[1] - p[1]) - (c[1] - p[1]) * (q[0] - p[0])) / l;
        if (off(a) > 0.3 || off(e) > 0.3) continue;
        const both = Math.min(l, Math.max(s(a), s(e))) - Math.max(0, Math.min(s(a), s(e)));
        if (both > 0) shared.set(other, (shared.get(other) || 0) + both);
      }
    }
    const [other, along] = [...shared].sort((p, q) => q[1] - p[1])[0] || [];
    if (!other || along < o.round * 0.3) continue;
    const top = heightOf(other);
    if (o.b.t > top + 1) { o.b.t = Math.max(top, o.b.m + 2.5); o.b.levelled = true; count++; }
  }
  return count;
}

const shellsBeside = (work) => new Promise((done) => {
  const here = (e) => { console.error('shell worker', e?.message); tightReady.then(() => done(makeShells(work))); };
  try {
    const w = new Worker(new URL('./shells_worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { w.terminate(); work.photo.close(); done(data); };
    w.onerror = (e) => { w.terminate(); here(e); };
    w.postMessage(work);
  } catch (e) { here(e); }
});

export function makeBuildings(city, ground, orto, blocks, skip, photos, relief) {
  const porches = new Porches(relief?.fronts.specs, city, ground);
  const tiles = new Tiles(), clay = new Roofs(), jobs = [];   // `clay` here only for houses of several bodies; the rest is left to shells.js
  const group = new THREE.Group();
  // Roofs that the laser saw. Houses described in several bodies keep those; landmarks have models of their own.
  const seen = new Map(), colours = new RoofColours(photos?.colours), laser = new Measured(photos?.roofs, colours);
  city.buildings.forEach((b, k) => {
    if (b.gone || skip.has(b.id) || relief?.fronts.specs._houses?.[b.id]?.bodies?.length) return;
    const house = laser.of(b);
    if (!house) return;
    seen.set(b, house);
    b.t = house.roof;
  });
  group.userData.levelled = levelSlivers(city, ground, relief, seen);

  let parking;
  city.buildings.forEach((b, k) => {
    if (b.gone || skip.has(b.id)) return;
    const rnd = random(k + 1);
    const outer = b.r[0];
    let cx = 0, cz = 0;
    for (let i = 0; i < outer.length; i += 2) { cx += outer[i]; cz += outer[i + 1]; }
    cx /= outer.length / 2; cz /= outer.length / 2;
    const t = tiles.at(cx, cz);
    // The heights read off the photographs hold for the whole house.
    relief?.jogs(k, b, ground);
    const known = relief?.topOf(k, b, ground);
    if (known) b.t = known;
    const house = seen.get(b);
    if (house && known) house.meet(k, ground, relief);
    if (house) b.least = house.least;
    const old = isOldTown(cx, cz), rise = b.t - b.m;
    const palette = old ? OLD : NEW;
    const painted = palette[Math.floor(rnd() * palette.length)];
    const tint = (known && relief.plain(k, b)) || (b.yard ? STONE : photos?.tint(k, outer.length / 2)) || (b.s ? STONE : painted);
    const upper = b.s ? LAYER.stoneWindow : old ? [LAYER.balcony, LAYER.balconyB, LAYER.shutter, LAYER.shutterB][Math.floor(rnd() * 4)]
      : rise > 19 ? [LAYER.modern, LAYER.modernB, LAYER.balconyB][Math.floor(rnd() * 3)]
        : [LAYER.balcony, LAYER.balconyB, LAYER.modern, LAYER.modernB, LAYER.shutterB][Math.floor(rnd() * 5)];
    const back = b.s ? LAYER.stone : old ? LAYER.shutter : LAYER.modern;
    const railed = [LAYER.balcony, LAYER.balconyB, LAYER.modernB].includes(upper);
    const shops = rnd() < (old ? 0.45 : 0.75);
    const parapet = known ? 0.15 : rise > 5 ? 0.7 : 0.2;   // described fronts end 0.15 m above their roof
    const bodies = known && relief.fronts.specs._houses?.[b.id]?.bodies;
    if (bodies?.length) { makeBodies(bodies, b, k, { porches, t, clay, jobs, ground, blocks, relief, tint, tone: rnd(), colours }); return; }

    const rims = [];
    b.r.forEach((ring, ri) => {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const a = [ring[i * 2], ring[i * 2 + 1]], e = [ring[(i + 1) % n * 2], ring[(i + 1) % n * 2 + 1]];
        // End the yard partition inside the cupboard backing in trinquetParking.
        // The recess in front is open all the way to the house return.
        if (b.yard && b.id === '274282059_20' && ri === 0 && i === 2) {
          const fraction = 1.79 / Math.hypot(a[0] - e[0], a[1] - e[1]);
          e[0] += (a[0] - e[0]) * fraction;
          e[1] += (a[1] - e[1]) * fraction;
        }
        const len = Math.hypot(e[0] - a[0], e[1] - a[1]);
        if (len < 0.05) continue;
        const flag = b.f[ri][i];
        // A piece cut back to make room for a whole house: which wall of the old one this is a part of, and which part.
        const cut = ri === 0 && b.was ? b.was[i] : null, edge = cut ? cut[0] : i;
        if (relief && underPorch(b, flag, a, e)) {
          // What is described stands over the porch; nothing stops the rider below.
          if (relief.fronts.has(`${b.id}_${i}`)) relief.fronts.add(`${b.id}_${i}`, a, e, ground.at((a[0] + e[0]) / 2, (a[1] + e[1]) / 2));
          continue;
        }
        const at = (s) => [a[0] + (e[0] - a[0]) * s, a[1] + (e[1] - a[1]) * s];
        const ga = ground.at(...a), ge = ground.at(...e), low = Math.min(ga, ge), high = house ? Math.max(low + 0.3, house.top[i] ?? b.t) : b.t, top = house ? high : b.t + parapet;
        const photo = b.yard ? null : part(photos?.get(k, ri, edge), cut), crown = house ? high : b.t + (photos?.parapet || 0);
        const door = len < 2.5 ? -1 : crossing(a, e, city.passages);
        if (door >= 0) {
          const w = Math.min(2.2 / len, 0.45), s0 = Math.max(0, door - w), s1 = Math.min(1, door + w), lift = low + Math.min(4, rise * 0.7);
          quad(t, at(0), at(s0), low - 1, photo ? low : lift, [0, s0 * len / 3, 0, 1], LAYER.stone, STONE);
          quad(t, at(s1), at(1), low - 1, photo ? low : lift, [0, (1 - s1) * len / 3, 0, 1], LAYER.stone, STONE);
          if (photo) {
            photos.add(photo, a, e, 0, s0, low, lift, low, crown);
            photos.add(photo, a, e, s1, 1, low, lift, low, crown);
            photos.add(photo, a, e, 0, 1, lift, crown, low, crown);
          } else quad(t, a, e, lift, top, [0, Math.max(1, Math.round(len / 3.2)), 0, Math.max(1, Math.round((top - lift) / 3.1))], len > 2.6 ? upper : LAYER.plain, tint);
          blocks.add(at(0), at(s0), b.t); blocks.add(at(s1), at(1), b.t);
          continue;
        }
        // This solid front reaches eye level where the measured roof meets the street.
        const stopTop = ri === 0 && b.id === '815932738_1' && i === 6 ? Math.max(high, Math.max(ga, ge) + 1.6) : high;
        for (const q of porches.stops(a, e, `${b.id}_${i}`)) blocks.add(q.a, q.e, stopTop);
        if (b.yard && b.id === '274282059_20' && ri === 0 && (i === 3 || i === 4)) {
          parking = b;
          continue;
        }
        if (relief?.has(b, k, ri, edge) && !(house && high < low + 1.8 && !relief.fronts.has(`${b.id}_${i}`))) {
          relief.add(b, k, ri, edge, a, e, ground.at((a[0] + e[0]) / 2, (a[1] + e[1]) / 2), (house && high) || known || (b.levelled && b.t), cut);
          continue;
        }
        if (photo) {
          quad(t, a, e, low - 1.5, low, [0, len / 3, 0, 0.5], LAYER.plain, tint);
          photos.add(photo, a, e, 0, 1, low, crown, low, crown);
          continue;
        }
        const height = high - low;
        // Of whole houses the walls that are not on a street are mostly bare party walls.
        if (flag === '0' || len < 1.8 || height < 2.4 || (flag === '1' && b.id[0] === 'c')) {
          // Where the roof was measured the bare wall follows it, so that it never stands over the front beside it.
          if (house) { house.plain.add(i); continue; }
          if (b.s) quad(t, a, e, low - 1.5, top, [0, len / 3, 0, (top - low + 1.5) / 3], LAYER.stone, tint); else jobs.push(['bare', t.place, a, e, [low - 1.5, low - 1.5], [top, top], tint]);
          rims.push([a, e, top]);
          continue;
        }
        const bays = Math.max(1, Math.round(len / 3.2));
        const first = Math.min(3.7, height), floors = Math.round((height - first) / 3.05);
        const split = floors > 0 ? low + first : high;
        const street = flag === '2';
        const entry = b.s ? LAYER.stone : !street ? back : shops ? LAYER.shop : old ? LAYER.door : LAYER.shopC;
        quad(t, a, e, low - 1.5, low, [0, len / 3, 0, 0.5], b.s ? LAYER.stone : LAYER.plain, tint);
        quad(t, a, e, low, split, [0, bays, 0, 1], entry, tint);
        if (floors > 0) quad(t, a, e, split, high, [0, bays, 0, floors], street ? upper : back, tint);
        if (top > high) quad(t, a, e, high, top, [0, len / 3, 0, 0.2], b.s ? LAYER.stone : LAYER.plain, tint);
        rims.push([a, e, top]);

        if (street && railed && floors > 0) {
          const dx = (e[0] - a[0]) / len, dz = (e[1] - a[1]) / len, storey = (high - split) / floors;
          const wide = upper === LAYER.modernB;
          for (let f = 0; f < floors; f++) for (let j = 0; j < bays; j++) {
            if (!wide && rnd() < 0.18) continue;
            const p = at((j + 0.5) / bays);
            t.balconies.push([p[0], split + f * storey, p[1], Math.atan2(-dz, dx), (len / bays) * (wide ? 0.94 : 0.66)]);
          }
        }
      }
    });

    if (b === parking) return; // Only the service recess has a canopy.
    // Houses of the old kind are tiled; blocks since the forties have terraces.
    const year = b.y || relief?.year(k) || 0;
    if (house) {
      if (!known) for (const wall of house.stops(ground)) blocks.add(...wall);   // a described house says itself where it is open
      const plan = house.plan, foot = (i) => ground.at((plan[i][0] + plan[(i + 1) % plan.length][0]) / 2, (plan[i][1] + plan[(i + 1) % plan.length][1]) / 2);
      const frontOf = (i, x, z) => {
        const [ax, az] = plan[i], [ex, ez] = plan[(i + 1) % plan.length];
        if (house.plain.has(i)) return Math.min(ground.at(ax, az), ground.at(ex, ez)) - 1.5;
        const part = relief?.partAt(k, b, i, Math.hypot(ex - x, ez - z));
        return part ? foot(i) + part.top : Math.max(Math.min(ground.at(ax, az), ground.at(ex, ez)) + 0.3, house.top[i] ?? b.t);
      };
      jobs.push(['house', t.place, house.plainly(), tint, {
        tone: rnd(), seed: k * 16, year, bare: !!b.s || rise < 5, street: plan.map((p, i) => [p, plan[(i + 1) % plan.length]]).filter((_, i) => b.f[0][i] === '2'),
        fronts: house.walls.map((list, i) => list.map((q) => { const [A, E] = [house.v[q.a], house.v[q.e]]; return frontOf(i, (A[0] + E[0]) / 2, (A[1] + E[1]) / 2); })),
        buried: house.faces.map((f) => (f.k === 'o' ? Math.max(...f.rings[0].c.map((n) => ground.at(...house.v[n]))) : 0)),
      }]);
      return;
    }
    const look = colours.whole(b.id), told = relief?.fronts.specs._houses?.[b.id]?.roof, tiled = told ? told === 'tiled' : !b.s && b.r.length === 1 && (look?.[0] === 't' || ((year ? year < 1945 : old) && look?.[0] !== 'g' && look?.[0] !== 'm')) && rise > 4;
    const crown = known && relief.crown(k, b, ground);
    const clad = tiled && [outer, crown ? crown.rest ?? b.t + (crown.on ? 0.06 : -0.55) : b.t, rnd(), crown?.out, crown?.own, undefined, albedo(look)];
    const rings = b.r.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]])), pick = (f) => rings.flatMap((r, ri) => sides(r).filter((_, i) => f(ri, i)));
    jobs.push(['roof', t.place, clad, rims, b.t, tint, [rings, b.t, { seen: look, seed: k * 16, year, bare: !!b.s || !!b.yard || rise < 5, street: pick((ri, i) => b.f[ri][i] === '2'), told: b.id[0] === 'c' ? pick((ri, i) => !ri && relief?.fronts.has(`${b.id}_${i}`)) : [] }]]);
  });

  porches.block(blocks);
  group.userData.porches = porches;
  // Party walls of two houses share a plane: only the outer face of each may show.
  const walls = facadeMaterial(THREE.FrontSide);
  const balcony = makeBalcony(), far = [], { x0, z0, nx, nz, step } = ground;
  let floors = null;
  const work = { jobs, rooms: porches.plain(), clay: { ...clay }, grid: { x0, z0, nx, nz, step }, photo: smaller(orto), tiles: [...tiles.map.values()].map(({ pos, nor, uv, layer, tint }) => ({ pos, nor, uv, layer, tint })) };
  /** Wait for it before the houses are looked after by others. */
  group.userData.stand = shellsBeside(work).then(async (made) => {
    // The worker (or its fallback) has finished reading the construction data.
    jobs.length = 0;
    seen.clear();
    tiles.map.clear();
    if (parking) { await tightReady; group.add(trinquetParking(ground, parking)); }
    if (made.clay.length) group.add(Roofs.raise(made.clay));
    floors = new Floors(made); group.add(floors.group);
    for (const t of made.walls) if (t) { const mesh = new THREE.Mesh(shapeOf(t), walls); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
  });
  for (const t of tiles.map.values()) {
    if (t.balconies.length) {
      const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      for (const part of balcony) {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, t.balconies.length);
        t.balconies.forEach(([x, y, z, angle, w], i) => {
          matrix.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, angle), new THREE.Vector3(w, 1, 1));
          inst.setMatrixAt(i, matrix);
        });
        inst.castShadow = part.shadow; inst.receiveShadow = true;
        inst.computeBoundingSphere();
        far.push(inst);
        group.add(inst);
      }
    }
  }
  const gone = steps();
  group.userData.update = (camera) => {
    if (!gone(camera.position)) return;
    floors?.update(camera);
    for (const m of far) m.visible = m.boundingSphere.center.distanceTo(camera.position) - m.boundingSphere.radius < 380;
  };
  group.userData.walls = facadeMaterial();
  return group;
}

function makeBalcony() {
  const slab = new THREE.BoxGeometry(1, 0.14, 0.75).translate(0, 0.03, -0.375);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const k = c.getContext('2d');
  k.fillStyle = '#1f2222';
  k.fillRect(0, 0, 256, 8); k.fillRect(0, 112, 256, 8);
  for (let x = 2; x < 256; x += 16) { k.fillRect(x, 0, 4, 128); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const pos = [], uv = [], nor = [];
  const face = (x1, z1, x2, z2, n) => {
    pos.push(x1, 0.1, z1, x2, 1.1, z2, x2, 0.1, z2, x1, 0.1, z1, x1, 1.1, z1, x2, 1.1, z2);
    uv.push(0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < 6; i++) nor.push(...n);
  };
  face(-0.5, -0.73, 0.5, -0.73, [0, 0, -1]);
  face(-0.5, 0, -0.5, -0.73, [-1, 0, 0]);
  face(0.5, 0, 0.5, -0.73, [1, 0, 0]);
  const rail = new THREE.BufferGeometry();
  rail.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rail.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  rail.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return [
    { geometry: slab, material: new THREE.MeshLambertMaterial({ color: 0xc9bda8 }), shadow: true },
    { geometry: rail, material: new THREE.MeshLambertMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide }), shadow: false },
  ];
}

// Share the mitred edges of the stone and coping across the street corner.
function stoneEnclosure(w, ground, blocks, tiles) {
  const cap = linear('#b7ad9f');
  const levels = w.p.map((p, i) => ground.at(...p) + w.stoneProfile[i]);
  const normals = w.p.slice(1).map(([x, z], i) => {
    const dx = x - w.p[i][0], dz = z - w.p[i][1], len = Math.hypot(dx, dz);
    return [dz / len, -dx / len];
  });
  const joints = w.p.map(([x, z], i) => {
    const a = normals[i - 1] ?? normals[i], b = normals[i] ?? a;
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    return d => [x + d * (a[0] + b[0]) / k, z + d * (a[1] + b[1]) / k];
  });
  const foot = Math.min(...w.p.map(p => ground.at(...p))) - 1;
  let along = 0;
  for (let i = 0; i < normals.length; i++) {
    const a = w.p[i], b = w.p[i + 1], y = levels[i], end = levels[i + 1];
    const next = along + Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = tiles.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    for (const coping of [false, true]) {
      const d = coping ? 0.20 : 0.15, layer = coping ? LAYER.plain : LAYER.enclosure;
      const ring = [joints[i](d), joints[i + 1](d), joints[i + 1](-d), joints[i](-d)];
      const top = [y, end, end, y].map(h => coping ? h : h - 0.16);
      for (let j = 0; j < 4; j++) {
        if ((j === 1 && i < normals.length - 1) || (j === 3 && i > 0)) continue;
        const k = (j + 1) % 4, p = ring[j], q = ring[k];
        const lo = coping ? [top[j] - 0.16, top[k] - 0.16] : foot;
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const u = j === 0 || j === 3 ? along : next;
        const ga = ground.at(...p), gb = ground.at(...q);
        const uv = coping ? [0, len / 3, 0, .16 / 3] :
          [u, j === 0 ? next : j === 2 ? along : u + len, foot - ga, top[j] - ga, foot - gb, top[k] - gb].map(v => v / 4);
        // For the enclosure shader the tint carries the wall height at each end.
        quad(t, p, q, lo, [top[j], top[k]], uv, layer, coping ? cap : [top[j] - ga, 0, 0]);
        if (!coping) for (const offset of [15, 12, 3]) t.tint[t.tint.length - offset] = top[k] - gb;
        if (!coping) blocks.add(p, q, Math.max(y, end));
      }
      if (coping) for (const j of [0, 2, 1, 0, 3, 2]) {
        const [x, z] = ring[j];
        t.pos.push(x, top[j], z); t.nor.push(0, 1, 0); t.uv.push(x / 3, z / 3);
        t.layer.push(layer); t.tint.push(...cap);
      }
    }
    along = next;
  }
}

/** Garden walls and the Roman walls, by tiles. */
export function makeWalls(city, ground, blocks, material) {
  const tiles = new Tiles(), group = new THREE.Group();
  if (city.buildings.some(b => b.id === 'c2930435CF5533A' && !b.gone)) group.add(lotFence(ground, blocks));
  if (city.buildings.some(b => b.id === 'c2935504CF5523F' && !b.gone)) group.add(yardWall(ground, blocks));
  if (city.buildings.some(b => (b.id === 'c2936315CF5523F' || b.id === 'c2936316CF5523F') && !b.gone)) {
    const fence = churchFence(ground, blocks);
    group.add(fence);
    group.userData.update = fence.userData.update;
  }
  for (const w of city.walls) {
    if (w.stoneProfile) { stoneEnclosure(w, ground, blocks, tiles); continue; }
    const half = w.c ? 1.4 : 0.15, tint = w.c ? linear('#bfa27a') : linear('#c9bba2');
    for (let i = 0; i + 1 < w.p.length; i++) {
      const a = w.p[i], b = w.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) continue;
      const t = tiles.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      const nx = (b[1] - a[1]) / l * half, nz = -(b[0] - a[0]) / l * half;
      const low = Math.min(ground.at(...a), ground.at(...b)), top = Math.max(ground.at(...a), ground.at(...b)) + w.h;
      const A = [a[0] + nx, a[1] + nz], B = [b[0] + nx, b[1] + nz], C = [b[0] - nx, b[1] - nz], D = [a[0] - nx, a[1] - nz];
      const size = w.c ? 4 : 3, uv = [0, l / size, 0, (top - low + 1) / size];
      for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) quad(t, p, q, low - 1, top, uv, w.c ? LAYER.stone : LAYER.plain, tint);
      for (const p of [A, C, B, A, D, C]) { t.pos.push(p[0], top, p[1]); t.nor.push(0, 1, 0); t.uv.push(p[0] / size, p[1] / size); t.layer.push(LAYER.plain); t.tint.push(...tint); }
      blocks.add(A, B, top); blocks.add(C, D, top); blocks.add(B, C, top); blocks.add(D, A, top);
    }
  }
  for (const t of tiles.map.values()) {
    const mesh = new THREE.Mesh(geometryOf(t), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export { LAYER };
