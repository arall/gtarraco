import { noPhoto } from './facades.js';
import * as THREE from 'three';
import { isOldTown } from './buildings.js';
import { StreetFronts } from '../fronts/street.js';
import { meshes } from '../fronts/fade.js';
import { turns } from '../engine/turns.js';
import { ALL } from '../engine/sight.js';
import { Spares } from '../engine/spares.js';
import { S, glassMaterial, houseMaterial, photoMaterial, railMaterial, railRow, lettering } from './surfaces.js';

const SHEET = 4096, DEEP = 0.24, OUT = 0.62, TILE = 60, NEAR = 110, DROP = 150, MIRROR = 70, SLICE = 3;
const IRON = [[0.014, 0.015, 0.016], [0.016, 0.03, 0.022], [0.045, 0.042, 0.04], [0.035, 0.022, 0.015]];
const WOOD = [[92, 58, 36], [58, 72, 56], [70, 42, 28], [112, 84, 58], [44, 58, 74]];
const rgb = (c, k = 1) => new THREE.Color().setRGB(...c.map((v) => Math.min(1, v / 255 * k)), THREE.SRGBColorSpace).toArray();
const WHITE = rgb([222, 216, 204]);
const CLOTH = [[142, 42, 44], [44, 84, 62], [196, 172, 128], [44, 62, 98], [120, 74, 44]];
const BOARDS = [[[91, 47, 28], [243, 223, 180]], [[124, 34, 32], [255, 241, 214]], [[32, 53, 47], [236, 217, 168]], [[226, 216, 196], [92, 40, 28]], [[38, 54, 77], [240, 230, 207]], [[30, 30, 32], [232, 228, 220]], [[206, 188, 156], [40, 32, 26]]];
const PLAIN = ['Bar', 'Forn de pa', 'Queviures', 'Llibreria', 'Merceria', 'Sabateria', 'Vins', 'Fruites'];
/** Shade turns a photograph blue: walls are warmed again, and lightened to what they are in the sun. */
const blind = (c) => (c[2] > c[0] * 1.05 ? [168, 160, 144] : c);
const sunny = ([r, g, b]) => {
  const grey = Math.max(0, 1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 34);
  r += grey * 9; g += grey * 1; b -= grey * 16;
  const blue = Math.max(0, b - r * 0.94), c = [r + blue * 0.7, g + blue * 0.25, b - blue * 0.5], k = Math.min(1.5, Math.max(1, 186 / Math.max(...c)));
  return c.map((v) => v * (1 + (k - 1) * 0.75));
};

const SHAPE = {
  house: { pos: 3, nor: 3, at: 2, tint: 3, layer: 1 },
  glass: { pos: 3, nor: 3, cell: 4, sort: 2, face: 3 },
  rails: { pos: 3, nor: 3, uv: 2, color: 3 },
  signs: { pos: 3, nor: 3, uv: 2, color: 3 },
  photo: { pos: 3, nor: 3, uv: 2 },
};
const NAMES = { pos: 'position', nor: 'normal' };
/** Houses taken from the Catastro are called by their reference, older pieces by their place in the list. */
const wallName = (b, k, ring, edge) => b.id[0] === 'c' ? `${b.id}_${edge}` : `${k}_${ring}_${edge}`;
const isEave = (s, t) => t.type === 'cornice' && /^eaves/.test(t.style || '') && s.top - t.h1 < 0.8;
/** The height to give Roofs.add so that its tiles go on from those of described eaves (see eavesWood and eavesTile). */
export const restOn = (t, foot) => foot + t.h1 - (t.style === 'eaves_wood' ? Math.min(0.13, (t.h1 - t.h0) * 0.35) : Math.min(0.16, (t.h1 - t.h0) * 0.4)) - 0.06;
/** Numbers for the graphics card, one after another. */
class Row {
  constructor() { this.list = new Float32Array(1024); this.length = 0; }
  room(more) { const n = this.length + more; if (n > this.list.length) { const old = this.list; this.list = new Float32Array(Math.max(n, old.length * 2)); this.list.set(old); } }
  add(v) { this.room(v.length); for (let i = 0; i < v.length; i++) this.list[this.length++] = v[i]; }
  two(a, b) { this.room(2); this.list[this.length++] = a; this.list[this.length++] = b; }
  one(a) { this.room(1); this.list[this.length++] = a; }
}
/** Rows to be filled again: a tile of fine fronts needs a hundred thousand points. */
const spare = new Spares(18, 2 * 1048576, row => row.list.byteLength);
const empty = (shape) => Object.fromEntries(Object.keys(shape).map((k) => { const row = spare.take() || new Row(); row.length = 0; return [k, row]; }));
const free = (part) => { for (const row of Object.values(part)) if (row.list.length <= 1 << 18) spare.give(row); };

/**
 * House fronts built by rule from what scripts/houses/relief.py read in the photographs: where the openings are, the paint,
 * the blinds and the awnings. Everything the eye rests on is made here. Full detail near the rider, plain fronts beyond.
 */
export class Relief {
  constructor(data, base) {
    this.base = base;
    this.count = data.sheets;
    this.walls = new Map(data.walls.map((w) => [w.at.join(), w]));
    this.tiles = new Map();
    this.fronts = new StreetFronts(data.fronts || {}); this.fronts.apart = true;   // sight.js knows `only`
    this.names = [...PLAIN];
  }

  year(b) {
    this.years ??= new Map([...this.walls.values()].filter((w) => w.y).map((w) => [w.at[0], w.y]));
    return this.years.get(b);
  }

  /** Height of the roof behind the fronts that were described one by one: under the lowest parapet of the widest. */
  topOf(k, b, ground) {
    let best = null;
    b.f[0].split('').forEach((_, i) => {
      const spec = this.fronts.specs[wallName(b, k, 0, i)];
      if (!spec) return;
      const r = b.r[0], n = r.length / 2, j = (i + 1) % n, [ax, az, ex, ez] = [r[2 * i], r[2 * i + 1], r[2 * j], r[2 * j + 1]], len = Math.hypot(ex - ax, ez - az);
      const wide = spec.sections.filter((s) => s.x1 - s.x0 > Math.min(2, len * 0.4)), top = ground.at((ax + ex) / 2, (az + ez) / 2) + Math.min(...(wide.length ? wide : spec.sections).map((s) => s.top));
      if (!best || len > best.len) best = { len, top };
    });
    return best && best.top - 0.15;
  }

  /** A step of less than 0.8 m between two described walls gets a plain front: as high as the lower of them, in its colours. */
  jogs(k, b, ground) {
    const r = b.r[0], n = r.length / 2, specs = this.fronts.specs;
    const wall = (i) => { const j = (i + 1) % n; return { name: wallName(b, k, 0, i), len: Math.hypot(r[2 * j] - r[2 * i], r[2 * j + 1] - r[2 * i + 1]), foot: ground.at((r[2 * i] + r[2 * j]) / 2, (r[2 * i + 1] + r[2 * j + 1]) / 2) }; };
    for (let i = 0; i < n; i++) {
      const w = wall(i);
      if (b.f[0][i] !== '2' || w.len < 0.05 || w.len >= 0.8 || specs[w.name]) continue;
      // Corners run from right to left as seen from the street: the wall before this one touches it with its left end.
      const near = [[wall((i + n - 1) % n), 0], [wall((i + 1) % n), -1]].map(([q, end]) => ({ foot: q.foot - w.foot, s: specs[q.name]?.sections.at(end) }));
      if (!near.every((q) => q.s)) continue;
      const { s, foot } = near.sort((p, q) => p.s.top + p.foot - q.s.top - q.foot)[0];
      specs[w.name] = { wall: w.name, sections: [{ x0: 0, x1: w.len, top: s.top + foot, skin: s.skin, ...(s.base && { base: { ...s.base, top: s.base.top + foot } }) }] };
    }
  }

  /** What a described wall is at x metres from its left end: the height it reaches there, and the eaves it carries. */
  partAt(k, b, edge, x) {
    const spec = this.fronts.specs[wallName(b, k, 0, edge)];
    if (!spec) return null;
    const s = spec.sections.find((c) => x >= c.x0 && x <= c.x1) || spec.sections[spec.sections.length - 1], over = (s.trims || []).filter((t) => x >= t.x0 && x <= t.x1);
    return { top: Math.max(s.top, ...over.filter((t) => t.type === 'parapet').map((t) => t.h1)), eave: over.filter((t) => isEave(s, t)).sort((p, q) => q.out - p.out)[0] };
  }

  /** Where along a described wall its height changes. */
  stepsOf(k, b, edge) {
    return (this.fronts.specs[wallName(b, k, 0, edge)]?.sections || []).flatMap((s) => [s.x0, s.x1, ...(s.trims || []).filter((t) => t.type === 'parapet').flatMap((t) => [t.x0, t.x1])]);
  }

  /**
   * How the described fronts end above: {on: the roof rests on their eaves, out: overhang of each edge,
   * rest: height of the roof that goes on from the tiles of those eaves, own: edges whose eaves are the front's, so that the roof has none there}.
   */
  crown(k, b, ground) {
    const r = b.r[0], n = r.length / 2, out = [], rests = [];
    let on = false, rest = null, long = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, spec = this.fronts.specs[wallName(b, k, 0, i)], len = Math.hypot(r[2 * j] - r[2 * i], r[2 * j + 1] - r[2 * i + 1]);
      const eave = spec?.sections.flatMap((s) => (s.trims || []).filter((t) => isEave(s, t) && t.x1 - t.x0 > len * 0.4).map((t) => ({ ...t, flush: s.top - t.h1 < 0.3 }))).sort((p, q) => q.out - p.out)[0];
      if (eave) { on = true; out.push(Math.min(1.4, eave.out + 0.04)); } else out.push(spec ? -0.25 : b.f[0][i] === '2' ? 0.3 : 0.02);
      const y = eave?.flush ? restOn(eave, ground.at((r[2 * i] + r[2 * j]) / 2, (r[2 * i + 1] + r[2 * j + 1]) / 2)) : null;
      rests.push(y);
      if (y !== null && Math.abs(y - b.t) < 0.8 && len > long) { long = len; rest = y; }
    }
    const own = rests.map((y) => y !== null && rest !== null && Math.abs(y - rest) < 0.35);
    return { on, out: out.map((d, i) => (own[i] ? 0 : d)), rest, own };
  }

  /**
   * What the bare side walls of a described house look like: `side` [r, g, b] of its file in local/houses (or of that body), else its widest front's
   * upper wall, a little paler and greyer. With `body`, one of its `bodies`: the front that body is measured from.
   */
  plain(k, b, body = null) {
    const given = body?.side ?? this.fronts.specs._houses?.[b.id]?.side;
    if (given) return rgb(given);
    const widest = (list) => list.filter((s) => Array.isArray(s.skin?.t)).reduce((m, s) => (!m || s.x1 - s.x0 > m.x1 - m.x0 ? s : m), null), of = (i) => this.fronts.specs[wallName(b, k, 0, i)]?.sections || [];
    const best = (body && widest(of(body.wall))) || widest(b.f[0].split('').flatMap((_, i) => of(i)));
    if (!best) return null;
    const t = best.skin.t, grey = t[0] * 0.3 + t[1] * 0.59 + t[2] * 0.11;
    return rgb(t.map((v, i) => (v * 0.75 + grey * 0.25) * 0.85 + [206, 198, 184][i] * 0.15));
  }

  has(b, ...at) { return !b.yard && (this.walls.has(at.join()) || this.fronts.has(wallName(b, ...at))); }

  /** `cut`: see buildings.js; the boxes of a wall are metres from its end `a`. */
  add(house, b, ring, edge, a, e, foot, top, cut) {
    const key = wallName(house, b, ring, edge);
    if (this.fronts.has(key)) { this.fronts.add(key, a, e, foot); return; }
    let w = this.walls.get([b, ring, edge].join());
    if (cut) {
      const [, s0, s1, whole] = cut, long = s1 - s0, keep = (q) => q[0] > -0.02 && q[2] < long + 0.02, move = (q) => [q[0] - s0, q[1], q[2] - s0, ...q.slice(3)];
      w = { ...w, len: long, w: w.w.map(move).filter(keep), b: w.b.map(move).filter(keep), d: w.d.map(move).filter(keep), a: w.a.map(move).filter(keep) };
      if (w.pic) w.pic = [w.pic[0], w.pic[1] + w.pic[3] * s0 / whole, w.pic[2], w.pic[3] * long / whole, w.pic[4]];
    }
    if (top) {
      // The other walls of a house whose true height is known grow or shrink at the top.
      const d = top - w.top, move = (q) => [q[0], q[1] + d, q[2], q[3] + d, ...q.slice(4)], fits = (q) => q[1] > 0.35;
      w = { ...w, top, street: (w.street ?? w.top - w.low) + d, w: w.w.map(move).filter(fits), b: w.b.map(move).filter((q) => q[1] > 1), d: w.d.map(move), a: w.a.map(move) };
    }
    this.place(w, b, a, e);
  }

  place(w, b, a, e) {
    const x = (a[0] + e[0]) / 2, z = (a[1] + e[1]) / 2;
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    if (!this.tiles.has(key)) this.tiles.set(key, { x: 0, z: 0, walls: [] });
    const t = this.tiles.get(key);
    t.walls.push({ w, b, a, e });
    t.x += (x - t.x) / t.walls.length; t.z += (z - t.z) / t.walls.length;
  }

  async build() {
    // Each shop of the map goes to the nearest front.
    const shops = await (await fetch(`${import.meta.env.BASE_URL}city/shops.json`)).json(), all = [...this.tiles.values()].flatMap((t) => t.walls);
    for (const [x, z, name, kind] of shops) {
      let best = null;
      for (const f of all) {
        const [ax, az] = f.a, dx = f.e[0] - ax, dz = f.e[1] - az, t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
        const s = Math.min(1, Math.max(0, t)), d = Math.hypot(x - ax - dx * s, z - az - dz * s);
        if (d < 12 && (!best || d < best.d)) best = { d, f, s };
      }
      if (best) { (best.f.shops ??= []).push({ s: best.s, kind, i: this.names.length }); this.names.push(name); }
    }
    this.letters = lettering(this.names);
    const sheets = await Promise.all(Array.from({ length: this.count }, async (_, i) => {
      const image = await fetch(`${this.base}walls_${i}.jpg`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })).catch(noPhoto);
      const map = new THREE.Texture(image);
      map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true;
      return photoMaterial(map);
    }));
    this.materials = { house: await houseMaterial(), glass: glassMaterial(), rails: railMaterial(), signs: this.letters.material, photo: sheets };
    this.group = new THREE.Group();
    for (const t of this.tiles.values()) { t.far = this.raise(t, false); this.group.add(t.far); }
    await this.fronts.build(this.group);
    return this.group;
  }

  raise(tile, fine) {
    const work = this.make(tile, fine);
    for (;;) { const { done, value } = work.next(); if (done) return value; }
  }

  /** Stops after every wall, so that a tile can be made over many frames. */
  *make(tile, fine) {
    const parts = { house: empty(SHAPE.house), glass: empty(SHAPE.glass), rails: empty(SHAPE.rails), signs: empty(SHAPE.signs), photo: this.materials.photo.map(() => empty(SHAPE.photo)) };
    for (const wall of tile.walls) { front(parts, wall, fine, this.letters); yield; }
    const group = new THREE.Group();
    const put = (part, shape, material, shadow) => {
      if (!part.pos.length) { free(part); return; }
      const g = new THREE.BufferGeometry();
      for (const [k, n] of Object.entries(shape)) g.setAttribute(NAMES[k] || k, new THREE.BufferAttribute(part[k].list.slice(0, part[k].length), n));
      free(part);
      const m = new THREE.Mesh(g, material);
      m.castShadow = shadow; m.receiveShadow = true;
      group.add(m);
    };
    put(parts.house, SHAPE.house, this.materials.house, true); yield;
    put(parts.glass, SHAPE.glass, this.materials.glass, false);
    put(parts.rails, SHAPE.rails, this.materials.rails, fine);
    put(parts.signs, SHAPE.signs, this.materials.signs, false);
    parts.photo.forEach((p, i) => put(p, SHAPE.photo, this.materials.photo[i], true));
    return group;
  }

  /** Makes one tile at a time, for some 3 ms a frame. */
  update(x, z) {
    const busy = this.fronts.update(x, z);
    if (this.fronts.fresh) return true;
    let next = null;
    for (const t of this.tiles.values()) {
      const d = Math.hypot(t.x - x, t.z - z);
      if (t.near && d > DROP) { const { near } = t; this.settle(t); t.near = null; t.far.visible = true; this.fade(t, t.far, near, () => { near.traverse((m) => m.geometry?.dispose()); this.group.remove(near); this.changed?.(null, near); }); }
      if (!t.near && d < NEAR && (!next || d < next.d)) next = { t, d };
    }
    if (this.work && Math.hypot(this.work.t.x - x, this.work.t.z - z) > DROP) this.work = null;
    if (!this.work && next) this.work = { t: next.t, steps: this.make(next.t, true) };
    if (!this.work) return busy;
    const { t, steps } = this.work, end = performance.now() + SLICE;
    let step;
    do step = steps.next(); while (!step.done && performance.now() < end);
    if (!step.done) return true;
    this.work = null;
    this.settle(t);
    t.near = step.value;
    this.group.add(t.near);
    this.changed?.(t.near, null);
    this.fade(t, t.near, t.far, () => { t.far.visible = false; });
    return true;
  }

  /** The materials of all fronts that change from one version to another. */
  get worn() { const { netShadow, ...own } = this.fronts.materials; return [...Object.values(this.materials).flat(), ...Object.values(own), this.fronts.letters.material]; }

  settle(t) { if (t.fade) this.fronts.fades.end(t.fade); }

  /** Only what comes throws shadows meanwhile. */
  fade(t, come, gone, done) {
    const list = meshes(gone), cast = list.filter((m) => m.castShadow);
    for (const m of cast) m.castShadow = false;
    t.fade = this.fronts.fades.start(meshes(come), list, () => { t.fade = null; for (const m of cast) m.castShadow = true; done(); });
  }

  blur(cube, old) { return this.pmrem.fromCubemap(cube, old); }

  /** The card was lost and is back: the mirror is drawn anew from its first side, and the shaders for the change of versions are asked for again. */
  renew(renderer, scene, camera) { this.side = 0; this.seen = null; if (this.fronts.fades.first) this.fronts.fades.prepare(renderer, scene, camera, this.worn); }

  /** The panes mirror the street as it stands around the rider: one side of it a frame, the first time all at once. */
  reflect(renderer, scene, x, y, z) {
    if (!this.side && this.seen && Math.hypot(this.seen[0] - x, this.seen[1] - z) < MIRROR) return;
    if (!this.eye) {
      this.cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); this.eye = new THREE.CubeCamera(0.5, 16000, this.cube); this.pmrem = new THREE.PMREMGenerator(renderer);
      this.eye.coordinateSystem = renderer.coordinateSystem; this.eye.updateCoordinateSystem();
      for (const c of this.eye.children) c.layers.set(ALL);
    }
    if (this.mirror && !turns.ask('mirror', 8)) return;
    const { eye, cube } = this, glasses = [this.materials.glass, this.fronts.materials.glass], back = renderer.getRenderTarget();
    if (!this.side) { this.side = 0; this.seen = [x, z]; this.mirrors?.(x, z); eye.position.set(x, y + 6, z); eye.updateMatrixWorld(); }
    if (this.side < 6) {
      glasses.push(...glasses.flatMap((m) => [...this.fronts.fades.copies(m)]));
      for (const m of glasses) m.visible = false;
      do { renderer.setRenderTarget(cube, this.side); renderer.render(scene, eye.children[this.side++]); } while (!this.mirror && this.side < 6);
      for (const m of glasses) m.visible = true;
      renderer.setRenderTarget(back);
      if (this.mirror) return;
    }
    const old = this.mirror;
    this.mirror = this.blur(cube.texture, old);
    this.side = 0;
    if (!old) for (const m of glasses) { m.envMap = this.mirror.texture; m.needsUpdate = true; }
    renderer.setRenderTarget(back);
  }
}

function front(parts, { w, b, a, e, shops = [] }, fine, letters) {
  const l = Math.hypot(e[0] - a[0], e[1] - a[1]), dx = (e[0] - a[0]) / l, dz = (e[1] - a[1]) / l;
  const out = [dz, 0, -dx], along = [dx, 0, dz], up = [0, 1, 0], neg = (v) => v.map((c) => -c);
  const dice = (p, q, r) => { let s = b * 3.17 + p * 12.9898; if (q !== undefined) s += q * 78.233; if (r !== undefined) s += r * 37.719; const v = Math.sin(s) * 43758.5453; return v - Math.floor(v); };
  const high = w.top - w.low, street = w.street ?? high;
  // s along the wall, h down from the roof, o out of the wall
  const P = (s, h, o) => [a[0] + dx * s + dz * o, w.top - h, a[1] + dz * s - dx * o];
  const push = (t, c, n, more) => { for (const i of [0, 1, 2, 0, 2, 3]) { t.pos.add(c[i]); t.nor.add(n); more(i); } };
  const solid = (c, n, at, tint, layer) => push(parts.house, c, n, (i) => { parts.house.at.add(at[i]); parts.house.tint.add(tint); parts.house.layer.one(layer); });
  // Nearly all is made of the faces of boxes: their corners go through these lists.
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], A = [[0, 0], [0, 0], [0, 0], [0, 0]], behind = neg(along), down = neg(up);
  const corner = (i, s, h, o, u, v) => { const c = C[i], q = A[i]; c[0] = a[0] + dx * s + dz * o; c[1] = w.top - h; c[2] = a[1] + dz * s - dx * o; q[0] = u; q[1] = v; };
  const Y = (h) => street - h, shift = dice(1) * 9;
  const flat = (s0, s1, h0, h1, o, tint, layer = S.plain, lean = 0) => {
    const k = lean && Math.hypot(h1 - h0, lean);
    corner(0, s0, h0, o, s0 + shift, Y(h0)); corner(1, s1, h0, o, s1 + shift, Y(h0)); corner(2, s1, h1, o + lean, s1 + shift, Y(h1)); corner(3, s0, h1, o + lean, s0 + shift, Y(h1));
    solid(C, lean ? [dz * (h1 - h0) / k, lean / k, -dx * (h1 - h0) / k] : out, A, tint, layer);
  };
  const box = (s0, s1, h0, h1, o0, o1, tint, layer = S.plain) => {
    flat(s0, s1, h0, h1, o1, tint, layer);
    if (!fine) return;
    const lid = (h) => { corner(0, s0, h, o0, s0, o0); corner(1, s1, h, o0, s1, o0); corner(2, s1, h, o1, s1, o1); corner(3, s0, h, o1, s0, o1); };
    const cheek = (s) => { corner(0, s, h0, o0, o0, Y(h0)); corner(1, s, h0, o1, o1, Y(h0)); corner(2, s, h1, o1, o1, Y(h1)); corner(3, s, h1, o0, o0, Y(h1)); };
    lid(h0); solid(C, up, A, tint, layer);
    lid(h1); solid(C, down, A, tint.map((v) => v * 0.8), layer);
    cheek(s0); solid(C, behind, A, tint, layer);
    cheek(s1); solid(C, along, A, tint, layer);
  };
  const glass = (s0, s1, h0, h1, o, kind, seed, room = [s0, s1, h1, h1 - h0]) => {
    const [r0, r1, floor, tall] = room;
    const c = [[s0, h0], [s1, h0], [s1, h1], [s0, h1]], k = 0.04;
    const n = fine ? new THREE.Vector3(out[0] + along[0] * (dice(seed, s0) - 0.5) * k, (dice(seed, h0) - 0.5) * k, out[2] + along[2] * (dice(seed, s0) - 0.5) * k).normalize().toArray() : out;
    push(parts.glass, c.map(([s, h]) => P(s, h, o)), n, (i) => {
      parts.glass.cell.two(r1 - c[i][0], floor - c[i][1]); parts.glass.cell.two(r1 - r0, tall); parts.glass.sort.two(seed, kind); parts.glass.face.add(out);
    });
  };
  const skin = (s0, s1, h0, h1, o) => {
    const t = parts.photo[w.pic[0]], [, px, py, pw, ph] = w.pic, c = [[s0, h0], [s1, h0], [s1, h1], [s0, h1]];
    push(t, c.map(([s, h]) => P(s, h, o)), out, (i) => t.uv.two((px + pw * c[i][0] / l) / SHEET, (py + ph * Math.min(c[i][1], high) / high) / SHEET));
  };

  // ------------------------------------------------ what kind of house
  // Years from the Catastro: before 1900, to the war, the plain forties and fifties, the boom, and since.
  const town = isOldTown(a[0], a[1]), age = !w.y ? (town ? 0 : 3) : w.y < 1900 ? 0 : w.y < 1940 ? 1 : w.y < 1960 ? 2 : w.y < 1980 ? 3 : 4;
  const old = age === 0, late = age > 2, body = w.keep ? [178, 170, 154] : w.paint ? w.tint : sunny(w.tint), under = sunny(w.foot), [r, g, u] = body;
  const brick = !w.keep && !w.open && age > 1 && r > g * 1.18 && r - u < 100 && dice(2) < 0.85;
  const wall = rgb(body), layer = w.open ? S.stone : brick ? S.brick : S.plaster;
  const contrast = Math.hypot(...w.foot.map((v, i) => v - w.tint[i]));
  const stony = !!w.open || !w.keep && (age < 2 ? dice(3) < 0.6 : contrast > 30);
  // `hang`: only the floors above a porch
  const footed = !w.keep && !w.hang && street > 7.5;
  const foot = footed ? rgb(stony ? under.map((v, i) => v * 0.45 + [204, 184, 150][i] * 0.55) : under) : wall;
  const light = (late && !brick) || dice(4) < 0.35, trim = light ? rgb(body, 1.16) : rgb([214, 204, 184]), shade = wall.map((v) => v * 0.6);
  const wood = rgb(WOOD[Math.floor(dice(5) * WOOD.length)]), frame = age > 2 ? [WHITE, [0.32, 0.33, 0.34], [0.05, 0.045, 0.04]][Math.floor(dice(6) * 3)] : dice(6) < 0.4 ? WHITE : wood;
  const upper = w.w.filter((o) => o[3] < street - 2.6).map((o) => o[3]);
  const split = footed ? Math.min(street - 3.1, Math.max(street - 4.6, upper.length ? Math.max(...upper) + 0.25 : 0)) : high;

  // The street front: what was seen, or a door and a shop where nothing was.
  let doors = w.d.map((d) => [...d]);
  if (!w.keep && !w.hang && !w.open && !doors.length && l > 3.6) {
    const n = Math.floor(l / 3.4);
    for (let i = 0; i < n; i++) { const m = l * (i + 0.5) / n, half = i === Math.floor(n / 2) && n > 1 ? 0.6 : 1.15; doors.push([m - half, street - 2.75, m + half, street, null]); }
  }
  if (!w.keep) for (const d of doors) d[1] = Math.max(d[1], street - 3.3, split + 0.25);
  doors = doors.filter((d) => d[3] - d[1] > 1.6);
  if (!w.keep && !w.open && !town && doors.length > 1) {
    // In the new town all but the way upstairs are shops, as wide as there is room for.
    doors.sort((p, q) => p[0] - q[0]);
    const stair = doors.reduce((m, d, i) => (d[2] - d[0] < doors[m][2] - doors[m][0] ? i : m), 0), was = doors.map((d) => [d[0], d[2]]);
    doors.forEach((d, i) => {
      if (i === stair || d[2] - d[0] > 2.6) return;
      const m = (d[0] + d[2]) / 2, from = i ? (was[i - 1][1] + was[i][0]) / 2 + 0.2 : 0.35, to = i + 1 < doors.length ? (was[i][1] + was[i + 1][0]) / 2 - 0.2 : l - 0.35;
      d[0] = Math.min(d[0], Math.max(from, m - 1.6)); d[2] = Math.max(d[2], Math.min(to, m + 1.6));
    });
  }
  // `open`: a building of note that wears its photograph elsewhere (scripts/open_copy.py). What was not read there is guessed: tall windows, evenly spaced.
  const rows = [];
  if (w.open && !w.w.length && l > 4 && high > 5) for (let h = 1.3; h + 1.9 < Math.min(high, street) - 1.2; h += 3.9) for (let i = 0, n = Math.max(1, Math.round(l / 3.6)); i < n; i++) { const m = l * (i + 0.5) / n; rows.push([m - 0.5, h, m + 0.5, h + 1.9, 0, null]); }
  const windows = (rows.length ? rows : w.w).filter((o) => doors.every((d) => o[2] < d[0] || o[0] > d[2] || o[3] < d[1]));

  if (!fine) {
    if (w.keep) { skin(0, l, 0, high, 0); return; }
    flat(0, l, -0.1, split, 0, wall, layer);
    if (split < high && !w.hang) flat(0, l, split, high + 1.5, 0, foot, stony ? S.stone : S.plaster);
    for (const [s0, h0, s1, h1, shut, c] of windows) { flat(s0, s1, h0, h1, 0.02, [0.035, 0.04, 0.045]); if (shut > 0.2) flat(s0, s1, h0, h0 + (h1 - h0) * shut, 0.03, rgb(blind(c))); }
    for (const [s0, h0, s1, h1, c] of doors) flat(s0, s1, h0, h1, 0.02, rgb(c || [60, 55, 50]));
    for (const [s0, , s1, h1] of w.b) { box(s0, s1, h1 - 0.08, h1 + 0.05, 0, OUT, trim); rail(s0, s1, h1 - 0.08); }
    box(0, l, 0, 0.3, 0, 0.25, trim);
    return;
  }

  // ------------------------------------------------ the wall and its openings
  const holes = [...windows, ...doors];
  const xs = [...new Set([0, l, ...holes.flatMap((o) => [o[0], o[2]])])].filter((v) => v >= 0 && v <= l).sort((p, q) => p - q);
  const cover = (s0, s1, h0, h1) => {
    if (w.keep) { skin(s0, s1, h0, h1, 0); return; }
    if (h0 < split) flat(s0, s1, h0, Math.min(h1, split), 0, wall, layer);
    if (h1 > split) flat(s0, s1, Math.max(h0, split), h1, 0, foot, stony ? S.stone : S.plaster);
  };
  for (let i = 0; i + 1 < xs.length; i++) {
    const m = (xs[i] + xs[i + 1]) / 2;
    let h = 0;
    for (const o of holes.filter((q) => q[0] < m && q[2] > m).sort((p, q) => p[1] - q[1])) { if (o[1] > h) cover(xs[i], xs[i + 1], h, o[1]); h = Math.max(h, o[3]); }
    if (h < high) cover(xs[i], xs[i + 1], h, high);
  }
  if (!w.hang) flat(0, l, high, high + 1.5, 0, foot.map((v) => v * 0.6), S.plaster);

  const reveal = ([s0, h0, s1, h1], deep, tint, kind) => {
    const dark = tint.map((v) => v * 0.8), side = [[0, Y(h0)], [deep, Y(h0)], [deep, Y(h1)], [0, Y(h1)]], lid = [[s0, 0], [s1, 0], [s1, deep], [s0, deep]];
    solid([P(s0, h0, 0), P(s0, h0, -deep), P(s0, h1, -deep), P(s0, h1, 0)], along, side, dark, kind);
    solid([P(s1, h0, 0), P(s1, h0, -deep), P(s1, h1, -deep), P(s1, h1, 0)], neg(along), side, dark, kind);
    solid(lid.map(([s, o]) => P(s, h0, -o)), neg(up), lid, tint.map((v) => v * 0.55), kind);
    solid(lid.map(([s, o]) => P(s, h1, -o)), up, lid, tint, kind);
  };
  const surround = ([s0, h0, s1, h1], tint, kind, t = 0.13) => {
    box(s0 - t, s0, h0 - t, h1, 0, 0.035, tint, kind); box(s1, s1 + t, h0 - t, h1, 0, 0.035, tint, kind);
    box(s0, s1, h0 - t, h0, 0, 0.035, tint, kind);
  };
  const casement = (s0, s1, h0, h1, o, tint, leaf = 0.65) => {
    const f = 0.055, n = Math.max(1, Math.round((s1 - s0) / leaf));
    box(s0, s0 + f, h0, h1, o, o + 0.05, tint); box(s1 - f, s1, h0, h1, o, o + 0.05, tint);
    box(s0, s1, h0, h0 + f, o, o + 0.05, tint); box(s0, s1, h1 - f * 1.4, h1, o, o + 0.05, tint);
    for (let i = 1; i < n; i++) { const s = s0 + (s1 - s0) * i / n; box(s - 0.045, s + 0.045, h0, h1, o, o + 0.06, tint); }
    return n;
  };

  // ------------------------------------------------ windows
  const framed = dice(7) < [0.45, 1, 0.5, 0, 0][age], blinds = dice(8), leaves = age < 2 && dice(9) < 0.5;
  windows.forEach((o, i) => {
    const [s0, h0, s1, h1, shut, colour] = o;
    reveal(o, DEEP, wall, layer);
    if (w.keep) { skin(s0, s1, h0, h1, -DEEP); return; }
    const out_ = w.b.find((q) => q[0] < (s0 + s1) / 2 && q[2] > (s0 + s1) / 2 && Math.abs(q[3] - h1) < 0.4);
    const n = casement(s0, s1, h0, h1, -DEEP, frame), seed = dice(10, i);
    if (h1 - h0 > 1.9) box(s0, s1, h1 - 0.5, h1, -DEEP, -DEEP + 0.04, frame, S.plain);
    for (let j = 0; j < n; j++) glass(s0 + (s1 - s0) * j / n, s0 + (s1 - s0) * (j + 1) / n, h0, h1, -DEEP + 0.01, dice(11, i) < 0.4 ? 2 : 0, seed, [s0 - 0.9, s1 + 0.9, h1 + (h1 - h0 > 1.9 ? 0 : 0.9), 2.8]);
    if (framed) surround(o, trim, S.plaster, age === 1 ? 0.17 : 0.13);
    if (age === 1) {
      // A moulded head over each window, on two brackets.
      box(s0 - 0.3, s1 + 0.3, h0 - 0.42, h0 - 0.32, 0, 0.2, trim, S.plaster); box(s0 - 0.22, s1 + 0.22, h0 - 0.32, h0 - 0.17, 0, 0.09, trim, S.plaster);
      for (const s of [s0 - 0.2, s1 + 0.08]) box(s, s + 0.12, h0 - 0.32, h0 - 0.02, 0, 0.14, trim, S.plaster);
    }
    if (!out_) box(s0 - 0.12, s1 + 0.12, h1, h1 + 0.07, 0, 0.1, trim, S.plaster);
    const half = (s1 - s0) / 2, clear = (from, to) => from > 0.1 && to < l - 0.1 && windows.every((q) => q === o || q[2] < from || q[0] > to || q[3] < h0 || q[1] > h1);
    if (leaves && half < 0.75 && clear(s0 - half - 0.05, s1 + half + 0.05)) {
      for (const [p, q] of [[s0 - half, s0 - 0.01], [s1 + 0.01, s1 + half]]) { box(p, q, h0, h1, 0.04, 0.085, wood); flat(p + 0.06, q - 0.06, h0 + 0.08, h1 - 0.08, 0.088, wood, S.slats); }
    } else if (out_ && blinds < 0.35 && dice(12, i) < 0.4) {
      // A cord blind, hung over the railing.
      flat(s0 - 0.05, s1 + 0.05, h0 + 0.02, h1 - 1.02, 0.03, rgb([[70, 92, 62], [120, 92, 58], [150, 140, 112]][Math.floor(dice(13) * 3)]), S.slats, OUT + 0.02);
    } else if (shut > 0) {
      flat(s0, s1, h0, h0 + (h1 - h0) * shut, -0.12, rgb(blind(colour)), S.slats);
      box(s0, s1, h0 + (h1 - h0) * shut - 0.03, h0 + (h1 - h0) * shut, -0.13, -0.1, rgb(blind(colour), 0.8));
    }
    if (!out_ && h1 - h0 < 2 && dice(14, i) < [0.04, 0.03, 0.09, 0.14, 0.08][age]) { box(s0 + 0.05, s0 + 0.85, h1 + 0.15, h1 + 0.7, 0.05, 0.36, [0.6, 0.59, 0.55]); flat(s0 + 0.12, s0 + 0.6, h1 + 0.2, h1 + 0.65, 0.365, [0.16, 0.16, 0.16], S.slats); }
  });

  // ------------------------------------------------ the ground floor
  const left = [...shops].map((q) => ({ ...q, s: q.s * l }));
  const arched = age < 2 && stony && dice(15) < (old ? 0.75 : 0.35);
  doors.forEach((d, i) => {
    const [s0, h0, s1, h1, colour] = d, wide = s1 - s0, m = (s0 + s1) / 2, kind = stony ? S.stone : S.plaster;
    reveal(d, DEEP + 0.1, foot, kind);
    if (w.keep) { skin(s0, s1, h0, h1, -DEEP - 0.1); return; }
    const dim = colour ? Math.max(...colour) : 60, back = -DEEP - 0.1;
    if (arched && wide < 3 && h1 - h0 > 2.3) {
      const rise = Math.min(wide / 2, 0.9), N = 10, at = (j) => [m - wide / 2 * Math.cos(Math.PI * j / N), h0 + rise * (1 - Math.sin(Math.PI * j / N))];
      for (let j = 0; j < N; j++) {
        const [p, x] = at(j), [q, y] = at(j + 1);
        solid([P(p, h0, 0), P(q, h0, 0), P(q, y, 0), P(p, x, 0)], out, [[p + shift, Y(h0)], [q + shift, Y(h0)], [q + shift, Y(y)], [p + shift, Y(x)]], foot, kind);
        solid([P(p, x, 0), P(q, y, 0), P(q, y, back), P(p, x, back)], neg(up), [[p, 0], [q, 0], [q, 0.3], [p, 0.3]], foot.map((v) => v * 0.6), kind);
      }
    } else if (dice(16, i) < 0.7) surround(d, stony ? foot.map((v) => Math.min(1, v * 1.15)) : trim, kind, 0.16);

    if (wide < 1.75) {
      const c = colour && dim > 70 ? rgb(colour) : wood, n = wide > 1.1 ? 2 : 1;
      flat(s0, s1, h0, h1, back, c, S.wood);
      for (let j = 0; j < n; j++) {
        const p = s0 + wide * j / n, q = s0 + wide * (j + 1) / n;
        for (const [x, y] of [[0.38, 0.62], [0.66, 0.95]]) box(p + 0.1, q - 0.1, h0 + (h1 - h0) * x, h0 + (h1 - h0) * y, back, back + 0.035, c, S.wood);
        glass(p + 0.12, q - 0.12, h0 + 0.15, h0 + (h1 - h0) * 0.34, back + 0.01, 0, dice(17, i, j));
      }
      box(m + 0.05, m + 0.09, h1 - 1.15, h1 - 0.95, back + 0.03, back + 0.08, [0.45, 0.33, 0.12]);
      return;
    }
    // A shop: shut, when the photograph shows a pale even front; else lit, under its sign.
    const head = h0 + (arched && wide < 3 ? Math.min(wide / 2, 0.9) * 0.75 : 0.5)
    left.sort((p, q) => Math.abs(p.s - m) - Math.abs(q.s - m));
    const shop = left.shift(), named = shop || (dice(18, i) < (town ? 0.35 : 0.75) && { i: Math.floor(dice(38, i) * PLAIN.length), kind: 'shop' });
    const [board, ink] = BOARDS[Math.floor(dice(39, i) * BOARDS.length)];
    box(s0, s1, h0, head, back, back + 0.12, named ? rgb(board) : wood, named ? S.plain : S.wood);
    if (named) {
      const at = letters.place(named.i), tall = Math.min((head - h0) * 0.82, wide * 0.92 / at.long), y = (h0 + head) / 2, r0 = tall * at.long / 2, tone = rgb(ink);
      push(parts.signs, [P(m - r0, y - tall / 2, back + 0.13), P(m + r0, y - tall / 2, back + 0.13), P(m + r0, y + tall / 2, back + 0.13), P(m - r0, y + tall / 2, back + 0.13)], out, (j) => {
        parts.signs.uv.two(j === 0 || j === 3 ? at.u1 : at.u0, j < 2 ? at.v1 : at.v0); parts.signs.color.add(tone);
      });
    }
    if (!shop && (dim > 95 || !named) && dice(19, i) < (town ? 0.85 : 0.4)) {
      const c = rgb(dim > 95 ? colour : [[142, 138, 130], [112, 116, 116], [96, 84, 70]][Math.floor(dice(42, i) * 3)]);
      flat(s0, s1, head, h1, back + 0.04, c, S.slats); box(s0, s1, h1 - 0.1, h1, back, back + 0.07, c.map((v) => v * 0.7));
    } else {
      const door = dice(20, i) < 0.5 ? s0 : s1 - 0.95, metal = dice(21, i) < 0.5 ? [0.03, 0.03, 0.032] : wood, room = [s0 - 0.3, s1 + 0.3, h1, h1 - h0 + 0.2], seed = ((dice(22, i) * 0.49 + (named.kind === 'food' ? 0 : 0.5)) + Math.floor(dice(40, i) * 7)) / 7;
      const shown = door === s0 ? [s0 + 0.95, s1] : [s0, s1 - 0.95];
      box(shown[0], shown[1], h1 - 0.45, h1, back, back + 0.1, metal, S.wood);
      casement(shown[0], shown[1], head, h1 - 0.45, back, metal, 1.6); casement(door, door + 0.95, head, h1, back, metal, 2);
      glass(shown[0], shown[1], head, h1 - 0.45, back + 0.01, 1, seed, room); glass(door, door + 0.95, head, h1, back + 0.01, 1, seed, room);
    }
  });
  for (const [s0, h0, s1, h1, reach, colour] of w.a) {
    const mean = colour ? (colour[0] + colour[1] + colour[2]) / 3 : 0, vivid = colour && Math.max(...colour) - Math.min(...colour) > 70 && mean > 45;
    const c = rgb(vivid ? colour.map((v) => Math.max(10, mean + (v - mean) * 1.4)) : CLOTH[Math.floor(dice(41) * CLOTH.length)]), pale = [0.78, 0.74, 0.66], n = Math.max(2, Math.round((s1 - s0) / 0.3)), striped = dice(23) < 0.5;
    const top = Math.max(h0, split - 0.2), fall = Math.max(0.35, Math.min(h1 - top, 0.9));
    for (let j = 0; j < n; j++) {
      const p = s0 + (s1 - s0) * j / n, q = s0 + (s1 - s0) * (j + 1) / n, t = striped && j % 2 ? pale : c;
      flat(p, q, top, top + fall, 0.05, t, S.plain, reach - 0.05); flat(p, q, top + fall, top + fall + 0.2, reach, t.map((v) => v * 0.9));
    }
  }

  // ------------------------------------------------ balconies
  const iron = IRON[Math.floor(dice(25) * IRON.length)];
  function rail(s0, s1, h) {
    const o = OUT - 0.04, t = h - 1.02, R = parts.rails, tint = IRON[Math.floor(dice(25) * IRON.length)], kind = age === 1 ? 2 : age > 1 ? 1 : [0, 1, 2, 3][Math.floor(dice(24) * 4)];
    const side = (c, n, width) => push(R, c, n, (i) => { R.uv.two([0, width / 1.6, width / 1.6, 0][i], railRow(kind, [1, 1, 0, 0][i])); R.color.add(tint); });
    side([P(s0, t, o), P(s1, t, o), P(s1, h, o), P(s0, h, o)], out, s1 - s0);
    side([P(s0, t, 0), P(s0, t, o), P(s0, h, o), P(s0, h, 0)], neg(along), o);
    side([P(s1, t, 0), P(s1, t, o), P(s1, h, o), P(s1, h, 0)], along, o);
  }
  w.b.forEach(([s0, , s1, h1, massive], i) => {
    const h = h1 - 0.08, t = h - 1.02;
    box(s0, s1, h, h + 0.08, 0, OUT, trim, S.plaster); if (!late) box(s0 + 0.05, s1 - 0.05, h + 0.08, h + 0.15, 0, OUT - 0.07, trim, S.plaster);
    const n = late ? 0 : Math.max(2, Math.round((s1 - s0) / 1.4));
    for (let j = 0; j < n; j++) { const s = s0 + 0.12 + (s1 - s0 - 0.36) * j / (n - 1); box(s, s + 0.12, h + 0.15, h + 0.28, 0, 0.42, trim, S.plaster); box(s, s + 0.12, h + 0.28, h + 0.4, 0, 0.2, trim, S.plaster); }
    if (w.keep) {
      const stone = rgb([196, 188, 172]), low = rgb([170, 160, 144]), k = Math.max(1, Math.round((s1 - s0) / 0.26));
      box(s0, s1, t - 0.02, t + 0.12, OUT - 0.24, OUT + 0.03, stone); box(s0, s1, h - 0.12, h, OUT - 0.24, OUT, stone);
      for (let j = 0; j < k; j++) { const s = s0 + (s1 - s0) * (j + 0.5) / k, q = j % 9 ? 0.055 : 0.12; box(s - q, s + q, t + 0.12, h - 0.12, OUT - 0.18, OUT - 0.06, j % 9 ? low : stone); }
      return;
    }
    if (massive) {
      box(s0, s1, t + 0.05, h, OUT - 0.1, OUT, wall, layer); box(s0, s0 + 0.1, t + 0.05, h, 0, OUT, wall, layer); box(s1 - 0.1, s1, t + 0.05, h, 0, OUT, wall, layer);
      box(s0 - 0.02, s1 + 0.02, t, t + 0.06, OUT - 0.13, OUT + 0.03, trim, S.plaster);
    } else {
      rail(s0, s1, h);
      const o = OUT - 0.04;
      box(s0, s1, t - 0.03, t + 0.01, o - 0.02, o + 0.025, iron); box(s0 - 0.01, s0 + 0.03, t - 0.03, t + 0.01, 0, o, iron); box(s1 - 0.03, s1 + 0.01, t - 0.03, t + 0.01, 0, o, iron);
    }
    if (dice(26, i) < 0.3) {
      const k = 1 + Math.floor(dice(27, i) * 4);
      for (let j = 0; j < k; j++) {
        const s = s0 + 0.2 + (s1 - s0 - 0.5) * dice(28, i, j);
        box(s, s + 0.2, h - 0.2, h, OUT - 0.3, OUT - 0.1, rgb([158, 88, 58]));
        for (let q = 0; q < 5; q++) {
          const x = s - 0.08 + dice(29, j, q) * 0.24, y = h - 0.24 - dice(30, j, q) * 0.25;
          box(x, x + 0.13, y - 0.1, y, OUT - 0.32 + dice(31, j, q) * 0.12, OUT - 0.14 + dice(32, j, q) * 0.12, q === 4 && dice(33, i) < 0.6 ? rgb([176, 40, 52]) : rgb([70 + q * 12, 104 + q * 8, 48]));
        }
      }
    }
  });

  // ------------------------------------------------ mouldings and pipes
  if (w.keep) return;
  if (late) {
    // The boom's blocks: slabs showing at every floor, and a plain coping.
    if (l > 2.5) { box(0, l, 0, 0.12, 0, 0.06, trim); if (dice(43) < 0.55) for (let h = split - 3.05; h > 1.5; h -= 3.05) box(0, l, h - 0.02, h + 0.2, 0, 0.03, trim, S.plaster); }
  } else if (l > 2.5) {
    box(0, l, 0.1, 0.3, 0, 0.12, trim, S.plaster); box(0, l, 0, 0.12, 0, 0.26, trim, S.plaster); box(0, l, -0.08, 0.02, 0, 0.38, trim, S.plaster);
    if (age < 2 && dice(34) < 0.7) for (let s = 0.1; s < l - 0.1; s += 0.42) box(s, s + 0.16, 0.12, 0.26, 0.1, 0.32, trim, S.plaster);
  }
  if (split < high) box(0, l, split - 0.07, split + 0.09, 0, 0.09, trim, S.plaster);
  const pipe = dice(35) < 0.5 ? 0.12 : l - 0.22;
  if (l > 4 && holes.every((o) => o[2] < pipe - 0.05 || o[0] > pipe + 0.15)) box(pipe, pipe + 0.1, 0.3, street - 0.1, 0.02, 0.12, dice(36) < 0.5 ? wall.map((v) => v * 0.85) : [0.22, 0.2, 0.18]);
  if (l > 5 && dice(37) < 0.6) box(0.1, l - 0.1, split - 0.2, split - 0.17, 0.02, 0.05, [0.02, 0.02, 0.02]);
}
