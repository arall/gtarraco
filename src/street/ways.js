/**
 * How somebody who runs after another gets round what stands between them, from the walls of `Blocks` alone: straight on while that is free, else the
 * shortest way over a grid (A*) that is drawn piece by piece where somebody needs it. The way is known before the first step, so nobody has to touch a wall to find out.
 */
const ROOM = 0.42, TIGHT = 0.3;            // metres from the middle of a body to a wall that one likes; that one needs
const CELL = 0.4, SIDE = 40;               // metres of a cell, cells along a piece of the grid. A step aslant (0.57 m) must stay under twice TIGHT, or it slips through a wall
export const CLIMB = 1.5;
const LOW = 1.1;              // metres: what is lower is jumped over, and no wall; what is climbed when the way round is much longer
const MOST = 9000, EACH = 1200, KEEPS = 12; // cells looked at for one way, and in one frame; seconds a piece is good for: cars come and go
const COST = [1, 1.6, null, 14];           // of a cell: free, close to a wall, no room, on something to climb
const AGAIN = 0.5, STANDS = 3;             // seconds until one looks again; the same where there is no way
const NEXT = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

const apart = (x, z, { a, b }) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const key = (i, j) => (i + 32768) * 65536 + j + 32768, mid = (i) => (i + 0.5) * CELL, cell = (x) => Math.floor(x / CELL);

/** The least first: [weight, what]. */
class Heap {
  constructor() { this.w = []; this.v = []; }
  put(w, v) { const { w: W, v: V } = this; let i = W.length; W.push(w); V.push(v); while (i) { const p = (i - 1) >> 1; if (W[p] <= w) break; W[i] = W[p]; V[i] = V[p]; i = p; } W[i] = w; V[i] = v; }
  take() {
    const { w: W, v: V } = this, out = V[0], w = W.pop(), v = V.pop(), n = W.length; if (!n) return out;
    let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && W[c + 1] < W[c]) c++; if (W[c] >= w) break; W[i] = W[c]; V[i] = V[c]; i = c; } W[i] = w; V[i] = v; return out;
  }
}

export class Ways {
  constructor(blocks, ground) { Object.assign(this, { blocks, ground, pieces: new Map(), time: 0, left: EACH }); }

  /** Once a frame, before anybody asks: what may be looked at in it is shared by all. */
  tick(dt) { this.time += dt; this.left = EACH; if (this.pieces.size > 200) this.pieces.clear(); }

  /** Is there room for a body all the way from p to q? */
  open(p, q, room = ROOM, low = LOW) {
    const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); if (l < 1e-3) return true;
    const y = Math.min(this.ground.at(p.x, p.z), this.ground.at(q.x, q.z)) + low, u = -dz / l * room, v = dx / l * room;
    return [0, 1, -1].every((s) => this.blocks.free(p.x + u * s, p.z + v * s, q.x + u * s, q.z + v * s, y) === 1);
  }

  /** 0 free, 1 close to a wall, 2 no room, 3 on something that can be climbed. */
  at(i, j) {
    const a = Math.floor(i / SIDE), b = Math.floor(j / SIDE), k = key(a, b); let p = this.pieces.get(k);
    if (!p || p.until < this.time) { p = { cells: this.piece(a, b), until: this.time + KEEPS }; this.pieces.set(k, p); }
    return p.cells[(j - b * SIDE) * SIDE + i - a * SIDE];
  }
  piece(a, b) {
    const out = new Uint8Array(SIDE * SIDE), i0 = a * SIDE, j0 = b * SIDE, half = SIDE * CELL / 2, x = i0 * CELL + half, z = j0 * CELL + half, far = ROOM + 0.1, within = (v) => Math.min(SIDE - 1, Math.max(0, v));
    for (const s of this.blocks.near(x, z, half + far)) {
      const [ax, az] = s.a, [bx, bz] = s.b; const high = s.top - this.ground.at((ax + bx) / 2, (az + bz) / 2), full = high <= CLIMB && !s.car ? 3 : 2; if (high < LOW) continue;
      const xs = [ax, bx].sort((p, q) => p - q), zs = [az, bz].sort((p, q) => p - q); if (xs[1] < x - half - far || xs[0] > x + half + far || zs[1] < z - half - far || zs[0] > z + half + far) continue;
      for (let j = within(cell(zs[0] - far) - j0); j <= within(cell(zs[1] + far) - j0); j++) for (let i = within(cell(xs[0] - far) - i0); i <= within(cell(xs[1] + far) - i0); i++) { const n = j * SIDE + i; if (out[n] === 2) continue; const d = apart(mid(i0 + i), mid(j0 + j), s); if (d < TIGHT) out[n] = full; else if (d < far && !out[n]) out[n] = 1; }
    }
    return out;
  }

  /** The nearest free cell on the same side of the walls, or null. */
  foot({ x, z }) {
    const i0 = cell(x), j0 = cell(z), y = this.ground.at(x, z) + LOW, list = [];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (this.at(i0 + i, j0 + j) < 2) list.push([Math.hypot(mid(i0 + i) - x, mid(j0 + j) - z), i0 + i, j0 + j]);
    for (const [, i, j] of list.sort((p, q) => p[0] - q[0])) if (this.blocks.free(x, z, mid(i), mid(j), y) === 1) return [i, j];
    return null;
  }

  /** Points to run to, one after the other. `there` is false when they end where one comes nearest. It stops whenever the share of a frame is used up. */
  *plan(from, to) {
    const goal = { x: to.x, z: to.z }; if (this.open(from, to) || (Math.hypot(to.x - from.x, to.z - from.z) < 6 && this.open(from, to, TIGHT))) return { path: [goal], there: true };
    const a = this.foot(from), b = this.foot(to); if (!a) return { path: [goal], there: true };
    const [gi, gj] = b ?? [cell(to.x), cell(to.z)], guess = (i, j) => { const u = Math.abs(i - gi), v = Math.abs(j - gj); return Math.max(u, v) + (Math.SQRT2 - 1) * Math.min(u, v); };
    const known = new Map(), heap = new Heap(), first = { i: a[0], j: a[1], g: 0, h: guess(...a), by: null, done: false }; let near = first, n = 0, there = false; known.set(key(...a), first); heap.put(first.h, first);
    while (heap.w.length && n < MOST) {
      const c = heap.take(); if (c.done) continue; c.done = true; n++; if (--this.left <= 0) yield; if (c.h < near.h) near = c;
      if (b && c.i === gi && c.j === gj) { near = c; there = true; break; }
      for (const [u, v, l] of NEXT) {
        const i = c.i + u, j = c.j + v, w = this.at(i, j); if (w === 2 || (u && v && (this.at(i, c.j) === 2 || this.at(c.i, j) === 2))) continue;
        const g = c.g + l * COST[w], k = key(i, j), o = known.get(k); if (o && (o.done || o.g <= g)) continue;
        const e = { i, j, g, h: o?.h ?? guess(i, j), by: c, done: false }; known.set(k, e); heap.put(g + e.h * 1.05, e);
      }
    }
    // Corners only: on from each point as far as can be seen
    const all = []; for (let c = near; c; c = c.by) all.push({ x: mid(c.i), z: mid(c.j) }); all.reverse(); if (there) all.push(goal);
    const path = []; let at = from, i = 0;
    while (i < all.length - 1) { let j = i; for (let s = 1; j + s < all.length && this.open(at, all[j + s], j + s === all.length - 1 && there ? TIGHT : ROOM * 0.9); s = Math.min(8, s * 2)) j += s; while (j + 1 < all.length && this.open(at, all[j + 1], ROOM * 0.9)) j++; if (j === i) j = i + 1; at = all[j]; path.push(at); i = j; }
    return { path: path.length ? path : all.slice(-1), there };
  }

  /** Where `who` { x, z } goes now to get to a place: { x, z, stay }; `stay` when he can come no nearer. Keeps the way in `who.route`. */
  next(who, to, dt) {
    let way = who.route; if (way) way.wait -= dt;
    const moved = way ? Math.hypot(way.to.x - to.x, way.to.z - to.z) : Infinity, left = way ? Math.hypot(to.x - who.x, to.z - who.z) : 0;
    // One who is far off need not know of every step of the other
    if (!who.search && (!way || (way.wait < 0 && (moved > Math.max(0.3, left * 0.08) || !way.there || way.age > 3)))) who.search = { by: this.plan({ x: who.x, z: who.z }, to), to: { x: to.x, z: to.z } };
    if (who.search && this.left > 0) { const { value, done } = who.search.by.next(); if (done) { way = who.route = { ...value, to: who.search.to, wait: value.there ? AGAIN : STANDS, age: 0 }; who.search = null; } }
    if (!way) return { x: to.x, z: to.z, stay: true }; way.age += dt;
    while (way.path.length > 1 && Math.hypot(way.path[0].x - who.x, way.path[0].z - who.z) < 0.35) way.path.shift();
    const p = way.path[0], last = way.path.length === 1; if (last && !way.there && Math.hypot(p.x - who.x, p.z - who.z) < 1) return { x: to.x, z: to.z, stay: true };
    return last && way.there && moved < 2 && moved > 0 && this.open(who, to, TIGHT) ? to : p;
  }

  /** Something right ahead that is low enough to be jumped over? `yaw` as three.js turns people. */
  hurdle({ x, z, yaw }) {
    const px = x - Math.sin(yaw) * 0.85, pz = z - Math.cos(yaw) * 0.85, y = Math.max(this.ground.at(x, z), this.ground.at(px, pz));
    return this.blocks.free(x, z, px, pz, y + 0.31) < 1 && this.blocks.free(x, z, px, pz, y + CLIMB) === 1;
  }
}
