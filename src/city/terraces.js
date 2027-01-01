import * as THREE from 'three';
import { NOISE } from './ground.js';
import { inset, simple, area } from './roofs.js';
import { albedo } from './roof_colours.js';
import { measured, shapeOf } from './packed.js';
import { WIND, wind } from './wind.js';

/** Flat roofs: drawn floors whose kind and colour follow the orthophoto, and what stands on them. */
const KIND = { tile: 0, screed: 1, gravel: 2, sheet: 3, paint: 4 };
const TILE = 50, DAMP = 0.9, LEAST = 25;
const lin = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).toArray();
const BASE = { tile: lin(168, 94, 72), screed: lin(196, 188, 174), gravel: lin(150, 146, 138), sheet: lin(112, 112, 112), red: lin(158, 74, 58), green: lin(92, 122, 96) };

function random(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function within(rings, x, z) {
  let odd = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd;
  return odd;
}
function away(x, z, edges) {
  let best = Infinity;
  for (const [a, e] of edges) {
    const dx = e[0] - a[0], dz = e[1] - a[1], s = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * s, z - a[1] - dz * s));
  }
  return best;
}

/** The colours of the orthophoto, read once. */
/** The orthophoto as `Seen` wants it; a worker can take it. */
export function smaller({ image, userData }) {
  if (userData.small) return userData.small;   // a worker made it: src/engine/picture_worker.js
  const w = 2048, h = Math.round(w * image.height / image.width), c = new OffscreenCanvas(w, h);
  c.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, w, h);   // the card would blend the points otherwise than before
  return c.transferToImageBitmap();
}
class Seen {
  constructor(image, ground) {
    const { width: w, height: h } = image, c = new OffscreenCanvas(w, h);
    const k = c.getContext('2d', { willReadFrequently: true });
    k.drawImage(image, 0, 0, w, h);
    Object.assign(this, { w, h, d: k.getImageData(0, 0, w, h).data, x0: ground.x0, z0: ground.z0, px: (ground.nx - 1) * ground.step / w, pz: (ground.nz - 1) * ground.step / h });
  }

  /** Mean of the brighter half over a roof, sRGB: the darker half is mostly shadow. */
  mean(rings) {
    const xs = rings[0].map((p) => p[0]), zs = rings[0].map((p) => p[1]), found = [], jump = Math.max(1, Math.floor(Math.sqrt(area(rings[0]) / 1500)));
    const i0 = Math.floor((Math.min(...xs) - this.x0) / this.px), i1 = Math.ceil((Math.max(...xs) - this.x0) / this.px), j0 = Math.floor((Math.min(...zs) - this.z0) / this.pz), j1 = Math.ceil((Math.max(...zs) - this.z0) / this.pz);
    for (let j = Math.max(0, j0); j <= Math.min(this.h - 1, j1); j += jump) for (let i = Math.max(0, i0); i <= Math.min(this.w - 1, i1); i += jump) {
      if (!within(rings, this.x0 + (i + 0.5) * this.px, this.z0 + (j + 0.5) * this.pz)) continue;
      const o = (j * this.w + i) * 4, c = [this.d[o], this.d[o + 1], this.d[o + 2]];
      found.push([c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, c]);
    }
    if (!found.length) return [190, 170, 145];
    found.sort((p, q) => q[0] - p[0]);
    const half = found.slice(0, Math.ceil(found.length / 2));
    return [0, 1, 2].map((k) => half.reduce((s, f) => s + f[1][k], 0) / half.length);
  }
}

/** What kind of floor has this colour. The photograph is warm and light as a whole: its middle is 53 redder than blue, at 195. */
function floorOf([r, g, b], dice) {
  const light = r * 0.3 + g * 0.59 + b * 0.11, warm = r - b, green = g - (r + b) / 2;
  const [kind, base] = green > 5 ? [KIND.paint, BASE.green]
    : warm > 84 && dice < 0.35 ? [KIND.paint, BASE.red]
      : warm > 60 ? [KIND.tile, BASE.tile]
        : light < 172 ? (dice < 0.5 ? [KIND.gravel, BASE.gravel] : [KIND.sheet, BASE.sheet])
          : light < 190 && warm < 45 && dice < 0.6 ? [KIND.gravel, BASE.gravel]
            : [KIND.screed, BASE.screed];
  const own = lin(r * 0.95, kind === KIND.tile ? g * 0.93 : g, kind === KIND.tile ? b : Math.min(255, b * 1.1)).map((v) => v * 0.68);
  return { kind, tint: base.map((v, i) => v * 0.5 + own[i] * 0.5) };
}

/** The same for a roof whose colour, and mostly kind, were read from the sharp orthophoto. */
function floorSeen(seen, dice) {
  const [kind, r, g, b] = seen, light = (r + g + b) / 3, warm = (r - b) / (r + g + b + 1), tint = albedo(seen);
  if (kind === 'm') return { kind: KIND.sheet, tint };
  if (g > r + 4 && g > b + 4) return { kind: KIND.paint, tint };
  if (kind === 'p' || kind === 't' || (!kind && warm > 0.055)) return { kind: warm > 0.13 || dice < 0.3 ? KIND.paint : KIND.tile, tint };
  return { kind: light > 185 ? KIND.screed : light < 140 ? (dice < 0.5 ? KIND.gravel : KIND.sheet) : dice < 0.35 ? KIND.gravel : KIND.screed, tint };
}

export class Terraces {
  /** `photo` from `smaller`; `ground`: x0, z0, nx, nz, step. */
  constructor(photo, ground) { this.seen = new Seen(photo, ground); this.tiles = new Map(); this.things = {}; this.count = 0; }

  /**
   * A flat roof at height y; rings [[x, z], ...], the first one the outline, wound like the houses.
   * `street`: edges [a, e] towards a street; `told`: those with a described front, whose skyline stays as it is; `bare`: nothing stands on it; `seen`: its face in roof_colours.json.
   */
  add(rings, y, { seed, year = 0, street = [], told = [], bare = false, heads = true, slope = null, seen = null }) {
    const rnd = random(seed * 31 + 7), ring = rings[0], dice = rnd(), { kind, tint } = seen ? floorSeen(seen, dice) : floorOf(this.seen.mean(rings), dice), size = area(ring) + rings.slice(1).reduce((s, r) => s - Math.abs(area(r)), 0);
    const edges = rings.flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]])), long = edges.reduce((m, q) => (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]) ? q : m));
    const angle = Math.atan2(long[1][1] - long[0][1], long[1][0] - long[0][0]), ux = Math.cos(angle), uz = Math.sin(angle), key = `${Math.floor(ring[0][0] / TILE)},${Math.floor(ring[0][1] / TILE)}`;
    if (!this.tiles.has(key)) this.tiles.set(key, { position: [], normal: [], at: [], tint: [], flooring: [] });
    const t = this.tiles.get(key), mark = kind + 0.05 + rnd() * 0.9;
    const put = (...c) => {
      const [a, b, d] = c, up = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0;
      for (const [x, z, edge] of up ? c : [a, d, b]) { t.position.push(x, slope ? slope.high.get(`${x},${z}`) ?? y : y, z); t.normal.push(...(slope?.normal || [0, 1, 0])); t.at.push((x - long[0][0]) * ux + (z - long[0][1]) * uz, (z - long[0][1]) * ux - (x - long[0][0]) * uz); t.tint.push(...tint); t.flooring.push(mark, edge); }
    };
    // A strip along the parapet, where it stays damp.
    const inner = rings.length === 1 && size > 12 && !slope ? inset(ring, DAMP) : null, strip = inner && simple(inner) && area(inner) > size * 0.2 && area(inner) < size && inner.every((p) => within([ring], ...p));
    if (strip) ring.forEach((p, i) => { const j = (i + 1) % ring.length; put([...p, 0], [...ring[j], 0], [...inner[j], 1]); put([...p, 0], [...inner[j], 1], [...inner[i], 1]); });
    const v = [strip ? inner : ring, ...rings.slice(1)].map((r) => r.map((p) => new THREE.Vector2(...p))), all = v.flat();
    for (const f of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) put(...f.map((i) => [all[i].x, all[i].y, 1]));
    if (!bare && size >= LEAST) this.furnish({ rings, edges, y, size, angle, year, street, told, rnd, ring, heads });
  }

  /** One of glass and iron, where the photograph shows it; p: the plane of its roof. */
  skylight(x, y, z, long, wide, turn, p) {
    (this.things.skylight ??= []).push([x, y, z, -turn * Math.PI / 180, [2 * long, 1, 2 * wide], [1, 1, 1], new THREE.Vector3(-p[1], 1, -p[2]).normalize().toArray()]);
    this.count++;
  }

  furnish({ rings, edges, y, size, angle, year, street, told, rnd, ring, heads }) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), taken = [];
    /** A free spot for something with this reach and height. Behind described fronts it stays out of sight from across the street. */
    const place = (name, reach, high, scale, tint, quarter = Math.floor(rnd() * 4)) => {
      for (let n = 0; n < 14; n++) {
        const x = x0 + (x1 - x0) * rnd(), z = z0 + (z1 - z0) * rnd();
        if (!within(rings, x, z) || away(x, z, edges) < reach + 0.25 || away(x, z, street) < reach + 0.4 + high * 0.6 || away(x, z, told) < reach + 0.6 + high * 2.4) continue;
        if (taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + reach + 0.3)) continue;
        taken.push([x, z, reach]);
        (this.things[name] ??= []).push([x, y, z, -angle + quarter * Math.PI / 2, scale, tint]);
        this.count++;
        return true;
      }
      return false;
    };
    const some = (n) => Math.floor(n + rnd()), pick = (list) => list[Math.floor(rnd() * list.length)], modern = year > 1955;
    const paint = pick([[0.72, 0.66, 0.56], [0.66, 0.5, 0.38], [0.76, 0.74, 0.7], [0.6, 0.56, 0.5]]), broad = Math.min(size, 900);
    if (heads && size > 55 && rnd() < 0.7) { const w = 2.3 + rnd() * 0.8, d = 2.8 + rnd() * 1.1, h = 2.25 + rnd() * 0.35; place('head', Math.hypot(w, d) / 2, h, [w, h, d], paint); }
    if (heads && size > 500 && rnd() < 0.7) place('head', 2.2, 2.5, [2.6, 2.5, 3.4], paint);
    for (let i = some(broad / 170); i > 0; i--) { const h = 0.9 + rnd() * 0.7; place('chimney', 0.45, h, [0.45 + rnd() * 0.3, h, 0.45], paint); }
    for (let i = some(broad / 130); i > 0; i--) { const h = 0.6 + rnd() * 0.6; place('vent', 0.2, h, [1, h, 1], pick([[0.5, 0.5, 0.5], [0.6, 0.42, 0.32], [0.68, 0.68, 0.66]])); }
    if (rnd() < 0.22) { const k = 0.85 + rnd() * 0.35; place('tank', 0.7 * k, 1.4 * k, [k, k, k], pick([[0.62, 0.62, 0.6], [0.72, 0.74, 0.76], [0.2, 0.32, 0.45]])); }
    if (rnd() < 0.5) { const h = 0.8 + rnd() * 0.35; place('aerial', 0.6, 2.8 * h, [1, h, 1], [1, 1, 1]); }
    if (rnd() < 0.28) place('dish', 0.5, 1.1, [1, 1, 1], [1, 1, 1]);
    if (modern) for (let i = some(broad / 220), q = Math.floor(rnd() * 4); i > 0; i--) {
      if (!place('cooler', 0.55, 0.9, [1, 1, 1], [1, 1, 1], q) || size < 90) continue;
      // They mostly stand in rows.
      const [x, , z, turn] = this.things.cooler.at(-1);
      for (let n = 1, most = some(2.2); n <= most; n++) {
        const px = x + Math.cos(turn) * 1.05 * n, pz = z - Math.sin(turn) * 1.05 * n;
        if (!within(rings, px, pz) || away(px, pz, edges) < 0.8 || away(px, pz, street) < 1.5 || away(px, pz, told) < 3.3 || taken.some((t) => Math.hypot(t[0] - px, t[1] - pz) < t[2] + 0.45)) break;
        taken.push([px, pz, 0.55]); this.things.cooler.push([px, y, pz, turn, [1, 1, 1], [1, 1, 1]]); this.count++;
      }
    }
    if (size > 45 && size < 500 && rnd() < 0.24) place('line', 1.9, 1.7, [1, 1, 1], pick([[1, 1, 1], [0.92, 0.95, 1], [1, 0.94, 0.86]]));
  }

  pack() {
    const size = { position: 3, normal: 3, at: 2, tint: 3, flooring: 2 };
    return { floors: [...this.tiles.values()].map((t) => measured(Object.fromEntries(Object.entries(size).map(([k, n]) => [k, [new Float32Array(t[k]), n]])))), things: this.things };
  }
}

/** The meshes of what `pack` gave. */
export class Floors {
  constructor({ floors, things }) {
    const group = this.group = new THREE.Group(), floor = floorMaterial();
    for (const t of floors) {
      const m = new THREE.Mesh(shapeOf(t), floor);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    this.far = [];
    const stuff = new THREE.MeshLambertMaterial({ vertexColors: true }), wash = washing(), matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), lean = new THREE.Quaternion(), colour = new THREE.Color();
    for (const [name, list] of Object.entries(things)) {
      const { geometry, reach, shadow } = THINGS[name](), cells = new Map(), cell = reach > 300 ? 200 : 120;
      for (const s of list) { const key = `${Math.floor(s[0] / cell)},${Math.floor(s[2] / cell)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(s); }
      for (const own of cells.values()) {
        const m = new THREE.InstancedMesh(geometry, name === 'line' ? wash : stuff, own.length);
        own.forEach(([x, y, z, turn, scale, tint, normal], i) => { q.setFromAxisAngle(up, turn); if (normal) q.premultiply(lean.setFromUnitVectors(up, new THREE.Vector3(...normal))); m.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(...scale))); m.setColorAt(i, colour.setRGB(...tint)); });
        m.castShadow = shadow; m.receiveShadow = true; m.name = `terrace ${name}`;
        m.computeBoundingSphere();
        this.far.push([m, reach]); group.add(m);
      }
    }
  }

  update(camera) { for (const [m, reach] of this.far) m.visible = m.boundingSphere.center.distanceTo(camera.position) - m.boundingSphere.radius < reach; }
}

/** For `line`: what hangs below the cords swings from them, the posts stand still. */
function washing() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = wind.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WIND}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      if (abs(position.x) < 1.5) { vec2 o = instanceMatrix[3].xz; float hangs = max(0., 1.665 - position.y), side = dot(BLOWS, instanceMatrix[2].xz) < 0. ? -1. : 1.;
        transformed.z += side * hangs * (.34 * gust(o) + .07 * flap(o, position.x * 4. + position.z * 7.)); transformed.y += hangs * .05 * gust(o); }`);
  };
  return m;
}

function floorMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.FrontSide, shadowSide: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at, flooring; attribute vec3 tint; varying vec2 vAt, vFloor; varying vec3 vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vFloor = flooring; vTint = tint;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vAt, vFloor; varying vec3 vTint; ${NOISE}
      // Dark (or light) lines round cells of this size, gone before they are thinner than a pixel.
      float lines(vec2 p, vec2 cell, float wide) {
        vec2 w = fwidth(p), d = (.5 - abs(fract(p / cell) - .5)) * cell;
        vec2 l = (1. - smoothstep(vec2(wide) * .5, vec2(wide) * .5 + max(w, vec2(.002)), d)) * (1. - smoothstep(cell * .15, cell * .5, w));
        return max(l.x, l.y);
      }`)
      .replace('#include <map_fragment>', `
      float kind = floor(vFloor.x), own = fract(vFloor.x) * 91.7, wide = max(fwidth(vAt.x), fwidth(vAt.y));
      float close = 1. - smoothstep(.02, .12, wide), mid = 1. - smoothstep(.15, .9, wide);
      vec2 p = vAt + own;
      vec3 c = vTint;
      if (mid > 0.) {
        float blot = fbm(p * .45), stain = smoothstep(.5, .8, fbm(p * vec2(.22, .3) + 40.));
        float edge = (1. - smoothstep(0., .55 + .4 * blot, vFloor.y));
        vec3 k = vec3(.8 + .42 * blot);
        if (kind < .5) {          // rasilla, 14 by 28 cm, every other course shifted by half a tile
          vec2 q = p / vec2(.28, .14); q.x += .5 * mod(floor(q.y), 2.);
          k *= 1. + (hash21(floor(q)) - .5) * .34 * close;
          k = mix(k, k * vec3(1.12, 1.2, 1.22), smoothstep(.45, .75, fbm(p * .9 + 9.)) * .55);     // lime come out of the joints
          vec2 shifted = vec2(p.x + .14 * mod(floor(p.y / .14), 2.), p.y);
          k *= mix(1., .72, lines(shifted, vec2(.28, .14), .012) * close);
          k *= mix(1., .6, lines(p, vec2(4.9, 5.6), .03) * (.35 + .65 * close));
        } else if (kind < 1.5) {  // screed in bays, painted now and then
          k *= 1. + (hash21(floor(p / vec2(3.1, 3.7))) - .5) * .12;
          k *= mix(1., .66, lines(p, vec2(3.1, 3.7), .02) * (.3 + .7 * close));
          k *= 1. + (noise2(p * 23.) - .5) * .1 * close;
        } else if (kind < 2.5) {  // gravel
          k *= 1. + ((hash21(floor(p / .035)) - .5) * .5 + (noise2(p * 14.) - .5) * .25) * close;
        } else if (kind < 3.5) {  // sheets a metre wide, lapped
          k *= 1. + (hash21(floor(p / vec2(9., 1.))) - .5) * .16;
          k *= mix(1., .6, lines(p, vec2(9., 1.), .025) * (.4 + .6 * close));
          k *= 1. + (noise2(p * 60.) - .5) * .16 * close;
        } else {                  // rubber paint, rolled on and worn through
          k *= 1. + (noise2(vec2(p.x * 1.2, p.y * 7.)) - .5) * .12;
          k = mix(k, vec3(dot(vTint, vec3(.333))) / max(vTint, vec3(.02)) * 1.25, smoothstep(.62, .78, fbm(p * .8 + 5.)) * .6);
        }
        k *= mix(vec3(1.), vec3(.66, .64, .6), stain * .55);
        k *= mix(vec3(1.), vec3(.55, .56, .5), edge * .75);
        c *= mix(vec3(1.), k, mid);
      }
      diffuseColor.rgb = c;`);
  };
  return m;
}

// ------------------------------------------------ what stands on terraces
/** Gathers coloured parts into one geometry. */
function model(parts) {
  const pos = [], nor = [], col = [];
  for (const [g, c] of parts) {
    const n = g.index ? g.toNonIndexed() : g;
    pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
    for (let i = 0; i < n.attributes.position.count; i++) col.push(...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const pole = (r, h, x = 0, y = 0, z = 0, n = 5) => new THREE.CylinderGeometry(r, r, h, n, 1, true).translate(x, y + h / 2, z);
/** A thin bar along x, y or z as two crossed strips seen from both sides: 8 triangles. */
const bar = (long, axis, r, x = 0, y = 0, z = 0) => {
  const pos = [], nor = [];
  for (const turn of [0, Math.PI / 2]) for (const side of [0, Math.PI]) {
    const g = new THREE.PlaneGeometry(long, r * 2).rotateX(turn + side);
    if (axis === 'y') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateY(Math.PI / 2);
    const n = g.translate(x, y, z).toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
};
const METAL = [0.42, 0.43, 0.44], DARK = [0.06, 0.06, 0.065], PALE = [0.72, 0.72, 0.7], CLAY = [0.42, 0.2, 0.12], WHITE = [1, 1, 1];

const THINGS = {
  skylight: () => ({ reach: 500, shadow: true, geometry: model([[box(1, 0.3, 1), PALE], [box(0.95, 0.02, 0.93, 0, 0.3), [0.13, 0.18, 0.2]], ...[-0.3, -0.1, 0.1, 0.3].map((x) => [box(0.018, 0.035, 0.95, x, 0.3), PALE]), [box(0.96, 0.04, 0.03, 0, 0.3), PALE]]) }),
  // The first four are one metre each way, or stretched in height only.
  head: () => ({ reach: 320, shadow: true, geometry: model([[box(1, 0.94, 1), WHITE], [box(1.12, 0.06, 1.1, 0, 0.94), [0.85, 0.8, 0.76]], [box(0.32, 0.82, 0.012, 0.12, 0, 0.503), [0.2, 0.19, 0.17]], [box(0.012, 0.2, 0.3, 0.503, 0.55, -0.1), [0.08, 0.09, 0.1]]]) }),
  chimney: () => ({ reach: 170, shadow: true, geometry: model([[box(1, 0.86, 1), WHITE], [box(1.25, 0.05, 1.25, 0, 0.83), CLAY], [box(0.7, 0.07, 0.7, 0, 0.88), DARK], [box(1.2, 0.05, 1.2, 0, 0.95), CLAY]]) }),
  vent: () => ({ reach: 80, shadow: false, geometry: model([[pole(0.07, 0.9), WHITE], [new THREE.ConeGeometry(0.14, 0.12, 6).translate(0, 0.96, 0), WHITE]]) }),
  tank: () => ({ reach: 170, shadow: true, geometry: model([[new THREE.CylinderGeometry(0.6, 0.54, 1.1, 10, 1, true).translate(0, 0.8, 0), WHITE], [new THREE.CylinderGeometry(0.2, 0.62, 0.1, 10, 1).translate(0, 1.38, 0), [0.85, 0.85, 0.85]], [box(1.1, 0.25, 0.18, 0, 0, 0.3), PALE], [box(1.1, 0.25, 0.18, 0, 0, -0.3), PALE]]) }),
  aerial: () => ({ reach: 70, shadow: false, geometry: model([[bar(2.8, 'y', 0.022, 0, 1.4), METAL], [bar(1.1, 'x', 0.012, 0.1, 2.61), METAL], ...[-0.4, -0.16, 0.08, 0.32, 0.56].map((x, i) => [bar(0.62 - i * 0.07, 'z', 0.009, x, 2.61), METAL]), [box(0.02, 0.4, 0.3, -0.46, 2.41), [0.5, 0.5, 0.5]]]) }),
  dish: () => {
    const bowl = new THREE.SphereGeometry(0.75, 9, 2, 0, Math.PI * 2, 0, 0.45), back = bowl.toNonIndexed(), p = back.attributes.position, n = back.attributes.normal;
    for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); }
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    const lean = (g) => g.translate(0, -0.72, 0).rotateX(-1.15).translate(0, 0.85, 0.05);
    return { reach: 80, shadow: false, geometry: model([[lean(bowl), PALE], [lean(back), PALE], [pole(0.03, 0.85, 0, 0, 0, 5), METAL], [box(0.02, 0.02, 0.45, 0, 0.72, -0.25), METAL], [box(0.06, 0.06, 0.1, 0, 0.7, -0.48), DARK]]) };
  },
  cooler: () => ({ reach: 80, shadow: false, geometry: model([[box(0.84, 0.62, 0.32, 0, 0.14), PALE], [new THREE.CircleGeometry(0.24, 12).translate(-0.12, 0.45, 0.164), DARK], [new THREE.CircleGeometry(0.07, 8).translate(-0.12, 0.45, 0.168), PALE], [box(0.06, 0.14, 0.4, -0.3), METAL], [box(0.06, 0.14, 0.4, 0.3), METAL]]) }),
  line: () => ({ reach: 80, shadow: false, geometry: model([[bar(1.7, 'y', 0.025, -1.7, 0.85), METAL], [bar(1.7, 'y', 0.025, 1.7, 0.85), METAL], [bar(0.7, 'z', 0.015, -1.7, 1.67), METAL], [bar(0.7, 'z', 0.015, 1.7, 1.67), METAL], ...[-0.3, 0, 0.3].map((z) => [bar(3.4, 'x', 0.004, 0, 1.67, z), PALE]),
    [box(0.9, 0.85, 0.012, -0.9, 0.82, 0.3), [0.8, 0.8, 0.78]], [box(0.5, 0.6, 0.012, 0.1, 1.07, 0.3), [0.2, 0.3, 0.5]], [box(0.45, 0.55, 0.012, 0.9, 1.12, 0), [0.55, 0.16, 0.14]], [box(0.8, 0.7, 0.012, -0.4, 0.97, -0.3), [0.75, 0.7, 0.6]]]) }),
};
