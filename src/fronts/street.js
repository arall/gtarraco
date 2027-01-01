import { Letters, assemble, loadParts } from './core.js';
import { createMaterials } from './materials.js';
import { readsOf, streetSteps } from './floors.js';
import { make } from './make.js';
import { Patch, dropPiece, flat } from './tiles.js';
import { Fades, meshes } from './fade.js';
import { phone } from '../engine/lean.js';
import { turns } from '../engine/turns.js';

const NEAR = 60, DROP = 80, CLOSE = 24, LEAVE = 32, AT_ONCE = 2, REST = 3, TREAD = 0.8;   // the last: ms a frame to measure the street before walls with a porch
/** Far fronts stand in tiles of TILE metres as far as REACH; beyond LOSE they are flat, in lots of LOT metres. */
const TILE = 50, LOT = 200, REACH = 400, LOSE = 460;

/** How far x, z is from the wall itself; long ones reach far from their middle. */
const away = ({ left: [ax, az], right: [bx, bz] }, x, z) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };

/**
 * The fronts described one by one, standing in the street: each has a full version, a coarser one from some 25 m on, one for the
 * distance, which it shares with the walls of its tile, and a flat one for what is very far. All but the flat ones are made in a worker, when they are wanted.
 */
export class StreetFronts {
  /** `specs` may hold only what the houses need; see make.js for the rest. */
  constructor(specs) { this.specs = specs; this.all = []; this.tiles = new Map(); this.asked = 0; this.made = []; this.come = []; this.rest = 0; this.fades = new Fades(); }

  has(key) { return key in this.specs; }

  /** a and e are the wall's ends in the order of the plan, which is right to left as seen from the street. */
  add(key, a, e, foot) { this.all.push({ key, left: e, right: a, foot, x: (a[0] + e[0]) / 2, z: (a[1] + e[1]) / 2 }); }

  async build(group) {
    this.group = group;
    this.materials = await createMaterials();
    this.letters = new Letters(phone ? 1024 : 2048, 8);
    await loadParts();
    const lots = new Map(), into = (map, size, f) => { const key = `${Math.floor(f.x / size)},${Math.floor(f.z / size)}`; if (!map.has(key)) map.set(key, []); map.get(key).push(f); };
    const tiles = new Map();
    for (const f of this.all) { f.spec = this.specs[f.key]; into(lots, LOT, f); into(tiles, TILE, f); }
    for (const walls of lots.values()) { const patch = flat(walls, this.materials, this.apart); walls.forEach((f, i) => { f.flat = patch; f.nth = i; }); group.add(patch.group); }
    for (const [key, walls] of tiles) {
      const t = { key, walls, x: walls.reduce((s, f) => s + f.x, 0) / walls.length, z: walls.reduce((s, f) => s + f.z, 0) / walls.length };
      walls.forEach((f, i) => { f.tile = t; f.place = i; }); this.tiles.set(key, t);
    }
    this.hire();
  }

  /** Until the worker is ready, and if it fails, all is made here. */
  hire() {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    this.hired = new Promise((ready) => {
      w.onmessage = ({ data }) => { if (data.ready) { this.worker = w; ready(); return; } this.back(data.id, data.made); };
      w.onerror = (e) => {
        console.error('front worker', e.message);
        w.terminate(); this.worker = null; this.asked = 0;
        for (const f of this.all) f.asked = false;
        for (const t of this.tiles.values()) { t.asked = false; t.done?.(); t.done = null; }
        ready();
      };
    });
  }

  /** What was asked for has come; it is put up in a frame of its own. */
  back(id, made) {
    if (typeof id === 'string') { const t = this.tiles.get(id); t.asked = false; if (made) this.come.push({ t, made }); else t.failed = true; t.done?.(); } else { const f = this.all[id]; this.asked--; if (made && !made.none.length) this.made.push({ f, made }); else { f.asked = false; f.failed = true; } }
  }

  /** The street before a wall with a porch is measured once. */
  tread(f) { while (!this.treads(f, Infinity)); }

  /** A part of that, until so many ms on the clock; true when it is measured. */
  treads(f, until) {
    if (f.street !== undefined) return true;
    f.steps ??= streetSteps(f.spec, f.left, f.right, f.foot, this.ground, readsOf(f.spec, f.left, f.right));
    let step; do step = f.steps.next(); while (!step.done && performance.now() < until);
    if (!step.done) return false;
    f.street = step.value; f.steps = null; return true;
  }

  ask(id, walls, fine, mid) {
    const list = walls.map((f) => { this.tread(f); return { spec: f.spec, left: f.left, right: f.right, foot: f.foot, street: f.street }; });
    if (this.worker) this.worker.postMessage({ id, walls: list, fine, mid }); else make(list, fine, mid).then((made) => this.back(id, made), (e) => { console.error('front', walls[0].key, e.message); this.back(id, null); });
  }

  want(t) { t.asked = true; this.ask(t.key, t.walls, false, false); }

  /** Which version of a wall is to be seen. */
  dress(f) {
    const far = f.tile.far && !f.tile.none.has(f.place);
    f.flat.show(f.nth, !far && !f.near && !f.coming, !far && (!f.near || f.mid));
    if (f.tile.far) f.tile.far.show(f.place, !f.near && !f.coming, !f.near || (this.apart && f.mid));
  }

  /** The far version of a wall by itself. */
  piece(f) { const { far, none } = f.tile, p = far && !none.has(f.place) ? far.piece(f.place) : f.flat.piece(f.nth); this.group.add(p); return p; }

  /** Ends at once what is changing on a wall. */
  settle(f) { if (f.fade) this.fades.end(f.fade); }

  /** Puts up a tile of far fronts. */
  stand(t, made) {
    t.far = new Patch(made, this.materials, this.letters, this.apart); t.none = new Set(made.none); this.letters.free(made.held);
    this.group.add(t.far.group); for (const f of t.walls) this.dress(f);
    this.changed?.(t.far.group, null, Math.hypot(t.x - this.x, t.z - this.z) > 150);
  }

  leave(t) { for (const f of t.walls) this.settle(f); const { far } = t; t.far = null; for (const f of t.walls) this.dress(f); this.group.remove(far.group); this.changed?.(null, far.group); far.free(this.letters); }

  /** Orders the tiles round a place before the ride begins. */
  async ahead(x, z) {
    await this.hired;
    if (this.started) return; // Normal streaming took over while the worker loaded.
    this.x = x; this.z = z;
    // The full city already has flat walls. Only the player's immediate surroundings block startup.
    const distance = t => Math.hypot(t.x - x, t.z - z);
    this.first = [...this.tiles.values()].filter(t => distance(t) < 100)
      .sort((a,b) => distance(a) - distance(b))
      .map(t => new Promise(done => { t.done = done; this.want(t); }));
  }

  /** They stand when the first picture is drawn. */
  async ready() {
    let timer;
    const nearby = Promise.resolve(this.begun).then(() => Promise.all(this.first || []));
    await Promise.race([nearby, new Promise(resolve => { timer = setTimeout(resolve, 350); })]);
    this.started = true;
    clearTimeout(timer);
    this.first = null;
    for (const t of this.tiles.values()) t.done = null;
    while (this.come.length) { const { t, made } = this.come.shift(); this.stand(t, made); }
  }

  /** Takes the near version out of what is looked after; it is still in the picture, but throws no shadow. Tells whether it was in sight. */
  loosen(f) { const old = f.near, list = meshes(old), seen = list.some((m) => m.layers.mask & 1); this.changed?.(null, old); for (const m of list) m.layers.set(0); f.near = null; return seen; }

  clear(near) { this.letters.free(near.userData.words); near.traverse((m) => m.geometry?.dispose()); this.group.remove(near); }

  /** Back to the far version. */
  drop(f) {
    this.settle(f);
    const old = f.near, seen = this.loosen(f);
    if (!seen) { this.clear(old); this.dress(f); return; }
    const far = this.piece(f);
    f.coming = true; this.dress(f);
    f.fade = this.fades.start(meshes(far), meshes(old), () => { f.fade = null; f.coming = false; this.dress(f); dropPiece(far); this.clear(old); });
  }

  /** The version that was there stays until the other one has taken its place. */
  show(f, near, mid) {
    this.settle(f);
    const old = f.near, was = old && this.loosen(f);
    f.near = near; f.mid = mid; this.dress(f);
    // Shadows and mirrors are made of the far version, but near by the shadows are the true ones.
    if (this.apart) near.traverse((m) => { m.userData.only = mid ? 1 : 3; });
    this.group.add(near);
    this.fresh = true;
    this.changed?.(near, null);
    const list = meshes(near);
    if (!was && !list.some((m) => m.layers.mask & 1)) { if (old) this.clear(old); return; }
    const gone = old || this.piece(f);
    f.fade = this.fades.start(list, meshes(gone), () => { f.fade = null; if (old) this.clear(old); else dropPiece(gone); });
  }

  /** Is a front within so many metres still to come in its near version? */
  lacks(x, z, most) { return this.all.some((f) => !f.near && !f.failed && Math.hypot(f.x - x, f.z - z) < 200 && away(f, x, z) < most); }

  /** Puts up at most one front or tile every few frames, those in sight first; tells whether near ones are still to come. */
  update(x, z) {
    let next = null, tile = null;
    this.fresh = false; this.x = x; this.z = z; this.fades.update();
    for (const f of this.all) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (!f.near && d > 200) continue;
      const at = away(f, x, z);
      if (f.near && d > DROP && at > NEAR) this.drop(f);
      const mid = f.near && !f.mid ? at > LEAVE : at > CLOSE;
      if (f.asked || f.failed || (f.near ? f.mid === mid : d > NEAR && at > CLOSE)) continue;
      const wait = at + (f.near && mid ? 2 * NEAR : 0) + (f.near || (f.tile.far || f.flat).seen.some((c) => c.mesh.layers.mask & 1) ? 0 : NEAR);
      if (!next || wait < next.wait) next = { f, wait, mid };
    }
    let flying = 0;
    for (const t of this.tiles.values()) {
      const d = Math.hypot(t.x - x, t.z - z);
      if (t.asked) flying++;
      else if (t.far) { if (d > LOSE) this.leave(t); } else if (!t.failed && d < REACH && !this.come.some((c) => c.t === t) && (!tile || d < tile.d)) tile = { t, d };
    }
    if (this.rest > 0) this.rest--;
    else if ((this.come.length || this.made.length) && !turns.ask('fronts', 3));   // somebody else's turn
    else if (this.come.length && (!this.made.length || this.turn)) {
      this.turn = false;
      if (!this.come[0].drawn) this.come[0].drawn = this.letters.prepare(this.come[0].made, 3, true); else { const { t, made } = this.come.shift(); this.rest = REST; if (Math.hypot(t.x - x, t.z - z) < LOSE) this.stand(t, made); else this.letters.free(made.held); }
    } else if (this.made.length && !this.made[0].drawn) this.made[0].drawn = this.letters.prepare(this.made[0].made, 3);
    else if (this.made.length) {
      const { f, made } = this.made.shift();
      f.asked = false; this.rest = REST; this.turn = true;
      if (Math.hypot(f.x - x, f.z - z) < DROP || away(f, x, z) < NEAR) this.show(f, assemble(made, this.materials, this.letters), f.wanted);
      this.letters.free(made.held);
    }
    // The street is measured before a wall is asked for, a little a frame; the near ones first
    const until = performance.now() + TREAD;
    if (next && this.asked < AT_ONCE && this.treads(next.f, until)) { const { f, mid } = next; f.asked = true; f.wanted = mid; this.asked++; this.ask(this.all.indexOf(f), [f], true, mid); } else if (tile && flying < 2 && this.come.length < 4) {
      const { walls } = tile.t;
      let f;
      while ((f = walls.find((w) => w.street === undefined)) && this.treads(f, until) && performance.now() < until);
      if (!f) this.want(tile.t);
    }
    return !!next || this.asked > 0 || this.made.length > 0;
  }
}
