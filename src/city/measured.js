import * as THREE from 'three';
import { area, spread } from './roofs.js';
import { albedo } from './roof_colours.js';

/**
 * Roofs as the laser of the ICGC saw them (local/roofs.json, made by scripts/houses/roofs_lidar.py, where the form of the data is told).
 * A house keeps its walls; they end where its roof does. `?nolidar` leaves all of it out.
 */
const KERB = 0.15, OPEN = 1, WELD = 0.15, SLAB = 0.1, EAVES = 0.42, STRIP = 4;
const ringOf = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);
const median = (list) => { // of [value, weight]
  const s = [...list].sort((p, q) => p[0] - q[0]), half = s.reduce((t, p) => t + p[1], 0) / 2;
  let sum = 0;
  for (const [v, w] of s) { sum += w; if (sum >= half) return v; }
  return 0;
};

/** One house: where its walls end (`top`), and what `finish` puts on them. */
export class House {
  constructor(b, told, colours = []) {
    const plan = ringOf(b.r[0]), [ox, oz] = plan[0], v = ringOf(told.v).map(([x, z]) => [ox + x / 100, oz + z / 100]);
    Object.assign(this, { b, plan, v, data: told, colours, eaves: [...told.e] });
    this.faces = told.f.map(({ k, p, r, q }, i) => {
      const rings = r.map((c, i) => {
        const turned = area(c.map((n) => v[n])) > 0 === (i > 0), up = q?.[i] || c.map(() => 0), n = c.length;
        return { c: turned ? [...c].reverse() : c, up: (turned ? up.map((_, j) => up[(2 * n - 2 - j) % n]) : up).map((h) => h / 10) };
      });
      const size = rings.reduce((s, { c }) => s + area(c.map((n) => v[n])), 0);
      const steep = Math.hypot(p[1], p[2]) || 1, g = [p[1] / steep, p[2] / steep], long = Math.hypot(1, steep), low = Math.min(...rings[0].c.map((n) => (v[n][0] * g[0] + v[n][1] * g[1]) * long)) - 1;
      const seen = colours[i] || null, kind = seen?.[0];
      // What the photograph shows clearly goes before the guess of the laser.
      const clay = k === 't' ? kind !== 'm' && kind !== 'g' && kind !== 'p' : k === 's' && kind === 't';
      return { k, seen, clay, tint: seen ? albedo(seen) : undefined, p: [p[0] - p[1] * ox - p[2] * oz, p[1], p[2]], rings, size, y: new Map(), lay: { g, long, low } };
    });
    this.heights();
    const edges = new Map();
    for (const f of this.faces) for (const { c, up } of f.rings) c.forEach((a, i) => edges.set(`${a},${c[(i + 1) % c.length]}`, { f, up: up[i] }));
    // Every side of every face: along a wall of the house, or towards another face.
    this.walls = plan.map(() => []); this.steps = []; this.plain = new Set();
    for (const f of this.faces) for (const { c, up } of f.rings) c.forEach((a, i) => {
      const e = c[(i + 1) % c.length], other = edges.get(`${e},${a}`)?.f, side = { f, a, e, up: up[i], len: Math.hypot(v[e][0] - v[a][0], v[e][1] - v[a][1]) };
      if (other) { this.steps.push({ ...side, other }); return; }
      const wall = plan.findIndex((p, j) => { const q = plan[(j + 1) % plan.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l > 0.01 && [a, e].every((n) => { const s = ((v[n][0] - p[0]) * (q[0] - p[0]) + (v[n][1] - p[1]) * (q[1] - p[1])) / l; return s > -0.03 && s < l + 0.03 && Math.abs((v[n][0] - p[0]) * (q[1] - p[1]) - (v[n][1] - p[1]) * (q[0] - p[0])) / l < 0.03; }); });
      if (wall >= 0) this.walls[wall].push(side);
    });
    this.odd = !this.fill();
    const built = this.faces.filter((f) => f.k !== 'o'), whole = this.faces.reduce((s, f) => s + f.size, 0);
    this.open = 1 - built.reduce((s, f) => s + f.size, 0) / whole;
    this.roof = built.length ? median(built.map((f) => [this.middle(f), f.size])) : null;
    this.end();
  }

  /** The plan often lies a little before the real front: a narrow strip of street within it belongs to what is built behind. False when the open ground there is wide. */
  fill() {
    const street = this.walls.flatMap((sides, i) => (this.b.f[0][i] === '2' ? sides : [])), open = [...new Set(street.filter((q) => q.f.k === 'o').map((q) => q.f))];
    for (const f of open) {
      const long = street.reduce((s, q) => s + (q.f === f ? q.len : 0), 0), next = this.steps.filter((q) => q.f === f && q.other.k !== 'o').sort((p, q) => q.len - p.len)[0];
      if (long < 2) continue;
      if (!next || f.size / long > STRIP) return false;
      f.k = 'f'; f.p = [this.middle(next.other), 0, 0];
      for (const q of [...this.walls.flat(), ...this.steps]) if (q.f === f) q.up = 0;
    }
    this.heights();
    return true;
  }

  plane(f, x, z) { return f.p[0] + f.p[1] * x + f.p[2] * z; }
  middle(f) { const c = f.rings[0].c; return c.reduce((s, n) => s + this.plane(f, ...this.v[n]), 0) / c.length; }

  /** Faces that nearly meet at a corner meet there; level ones stay level. */
  heights() {
    const at = new Map();
    for (const f of this.faces) { f.y.clear(); for (const { c } of f.rings) for (const n of c) { if (!at.has(n)) at.set(n, []); if (!f.y.has(n)) { const y = this.plane(f, ...this.v[n]); f.y.set(n, y); if (f.k !== 'o') at.get(n).push({ f, y }); } } }
    for (const [n, list] of at) {
      list.sort((p, q) => p.y - q.y);
      for (let i = 0; i < list.length;) {
        let j = i + 1;
        while (j < list.length && list[j].y - list[j - 1].y < WELD) j++;
        const group = list.slice(i, j), level = group.filter((q) => q.f.k === 'f').sort((p, q) => q.f.size - p.f.size)[0], mean = group.reduce((s, q) => s + q.y, 0) / group.length, pin = this.pins?.get(n), y = level ? level.y : pin !== undefined && Math.abs(pin - mean) < 0.8 ? pin : mean;
        for (const q of group) if (q.f.k !== 'f') q.f.y.set(n, y);
        i = j;
      }
    }
  }

  /** How high the wall reaches over the end `n` of a side. */
  over({ f, up }, n) {
    if (this.flush) return f.y.get(n) + (f.k === 'o' ? OPEN : f.k === 'f' ? KERB : 0);   // nothing of it above the described front
    return f.y.get(n) + (f.k === 'o' ? up || OPEN : f.k === 'f' ? Math.max(up, KERB) : 0);
  }

  /** The height at which the wall under each edge ends: that of its lowest wide part. What stands higher is added by `finish`. */
  end() {
    this.top = this.walls.map((sides, i) => {
      const len = sides.reduce((s, q) => s + q.len, 0), low = (q) => Math.min(this.over(q, q.a), this.over(q, q.e));
      const built = sides.filter((q) => q.f.k !== 'o'), wide = built.filter((q) => q.len >= Math.min(2, len * 0.4));
      const lows = built.map((q) => [low(q), q.len]);
      // A front is one wall: where its parts differ by a storey or more it takes the height of the most of it.
      if (this.b.f[0][i] === '2' && built.length && Math.max(...lows.map((q) => q[0])) - Math.min(...lows.map((q) => q[0])) > 2.5) return median(lows);
      if (built.reduce((s, q) => s + q.len, 0) > len * 0.4) return Math.min(...(wide.length ? wide : built).map(low));
      return sides.length ? Math.min(...sides.map(low)) : null;
    });
    this.bare = this.walls.map((sides) => sides.reduce((s, q) => s + (q.f.k === 'o' ? q.len : -q.len), 0) > 0);
    // What is surely closed, for what walls hide.
    this.least = this.walls.map((sides) => (sides.length ? Math.min(...sides.map((q) => Math.min(q.f.y.get(q.a), q.f.y.get(q.e)))) : -Infinity));
  }

  /** Walls that stop who passes over the low end of a front: its higher parts, and those that stand back behind a yard or a low roof. Each [a, e, top]. */
  stops(ground) {
    const { v } = this, list = [], low = (f, n) => f.k === 'o' || f.y.get(n) < ground.top(...v[n]) + 1.8;
    this.walls.forEach((sides, i) => { for (const q of sides) if (q.f.k !== 'o') { const top = Math.max(this.over(q, q.a), this.over(q, q.e)); if (top > (this.top[i] ?? Infinity) + 0.3) list.push([v[q.a], v[q.e], top]); } });
    for (const q of this.steps) if (q.f.k !== 'o' && (low(q.other, q.a) || low(q.other, q.e))) { const top = Math.max(q.f.y.get(q.a), q.f.y.get(q.e)); if (top > Math.max(q.other.y.get(q.a), q.other.y.get(q.e)) + 0.3) list.push([v[q.a], v[q.e], top]); }
    return list;
  }

  /** The described fronts stay as they are: the roof comes to them. */
  meet(k, ground, relief) {
    const { b, plan } = this, crown = relief.crown(k, b, ground), found = [], told = plan.map((_, i) => relief.fronts.has(`${b.id}_${i}`));
    const parts = (i, q) => {
      const a = plan[i], e = plan[(i + 1) % plan.length], len = Math.hypot(e[0] - a[0], e[1] - a[1]), foot = ground.at((a[0] + e[0]) / 2, (a[1] + e[1]) / 2);
      const m = [0, 1].map((c) => (this.v[q.a][c] + this.v[q.e][c]) / 2), p = relief.partAt(k, b, i, len - Math.hypot(m[0] - a[0], m[1] - a[1]));
      return { top: foot + p.top, eave: p.eave };
    };
    const wish = (i, q) => {
      const p = parts(i, q), y = (q.f.y.get(q.a) + q.f.y.get(q.e)) / 2;
      if (q.f.k === 'f') return p.top - Math.max(q.up, KERB) - y;
      return (crown.own[i] ? crown.rest : p.eave ? p.top + 0.06 : p.top - 0.3) + 0.12 - y;
    };
    this.walls.forEach((sides, i) => { if (told[i]) for (const q of sides) if (q.f.k !== 'o' && q.len > 0.8) found.push([wish(i, q), q.len]); });
    this.told = told; this.crown = crown;
    const all = found.length ? median(found) : 0, sloped = this.faces.some((f) => f.k === 't');
    if (Math.abs(all) < 0.6 || (all < 0 && all > (sloped ? -1.5 : -3.5))) for (const f of this.faces) if (f.k !== 'o') f.p[0] += all;
    // Slopes that fall to a described front end on its eaves.
    this.pins = new Map();
    this.walls.forEach((sides, i) => {
      const a = plan[i], e = plan[(i + 1) % plan.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
      if (told[i]) for (const q of sides) if (q.f.k !== 'f' && q.f.k !== 'o' && q.len > 0.8 && (q.f.p[2] * (e[0] - a[0]) - q.f.p[1] * (e[1] - a[1])) / l > 0.08) { const y = (q.f.y.get(q.a) + q.f.y.get(q.e)) / 2 + wish(i, q) ; for (const n of [q.a, q.e]) this.pins.set(n, y); }
    });
    this.heights();
    // Parts at a described front that would still stand over it come down to it, whatever the laser saw: the photographs win there.
    for (const f of this.faces) {
      if (f.k === 'o') continue;
      let down = 0;
      this.walls.forEach((sides, i) => { if (told[i]) for (const q of sides) if (q.f === f && q.len > 0.3) for (const n of [q.a, q.e]) down = Math.min(down, wish(i, q) + (f.y.get(q.a) + f.y.get(q.e)) / 2 - f.y.get(n)); });
      if (down < (f.k === 'f' ? -0.02 : -0.5)) { f.p[0] += down; if (f.k !== 'f') for (const { c } of f.rings) for (const n of c) this.pins.delete(n); }
    }
    this.heights(); this.end();
    plan.forEach((_, i) => { if (told[i]) this.eaves[i] = 0; });
    this.flush = true;
  }

  /** What a worker needs to have the same house again: see `again`. */
  plainly() { return { r: this.plan.flat(), f: this.b.f[0], data: this.data, colours: this.colours, p: this.faces.map((f) => f.p), pins: this.pins, told: this.told, eaves: this.eaves, flush: this.flush }; }
  static again({ r, f, data, colours, p, pins, told, eaves, flush }) {
    const h = new House({ r: [r], f: [f] }, data, colours);
    h.faces.forEach((q, i) => { q.p = p[i]; }); Object.assign(h, { pins, told, eaves, flush }); h.heights();
    return h;
  }

  /** Roof, parapets, and the walls above the ends of the lower ones. `blank(a, e, [ya, ye], [Ya, Ye])` makes a bare wall.
   *  `fronts`: for every side of every wall the height its front reaches; `buried`: for open faces the ground there. */
  finish({ blank, rim, clay, terraces, buried, tone, seed, year, bare, street, fronts }) {
    const { v, plan } = this, out = plan.map((_, i) => {
      const a = plan[i], e = plan[(i + 1) % plan.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, n = [(e[1] - a[1]) / l, -(e[0] - a[0]) / l], main = this.walls[i].reduce((m, q) => (!m || q.len > m.len ? q : m), null);
      if (!main || main.f.k === 'o' || main.f.k === 'f' || this.eaves[i] < 0) return 0;
      if (this.told?.[i]) return 0;
      const falls = -(main.f.p[1] * n[0] + main.f.p[2] * n[1]) > 0.08, seen = Math.min(0.8, this.eaves[i] / 100);
      return this.b.f[0][i] === '2' && falls && main.f.k === 't' ? Math.max(EAVES, seen) : seen;
    });
    const ends = spread(plan, out);
    this.walls.forEach((sides, i) => {
      const a = plan[i], e = plan[(i + 1) % plan.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, n = [(e[1] - a[1]) / l, -(e[0] - a[0]) / l];
      sides.forEach((q, side) => {
        const A = v[q.a], E = v[q.e], y = [q.f.y.get(q.a), q.f.y.get(q.e)], top = [this.over(q, q.a), this.over(q, q.e)], from = fronts[i][side];
        blank(A, E, [from, from], top);
        if (q.f.k === 'f' && !this.told?.[i]) rim(A, E, y[0], Math.max(...top));
        if (q.f.k === 'o') { rim(A, E, Math.min(...y) - 0.5, Math.max(from, ...top)); return; }
        if (q.f.k === 'f' || out[i] < 0.04) return;
        const far = (p) => (Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.02 ? ends[i] : Math.hypot(p[0] - e[0], p[1] - e[1]) < 0.02 ? ends[(i + 1) % plan.length] : [p[0] + n[0] * out[i], p[1] + n[1] * out[i]]);
        const C = far(A), D = far(E), rise = (p, s, h) => h + q.f.p[1] * (p[0] - s[0]) + q.f.p[2] * (p[1] - s[1]);
        clay.eave(q.f, [C, D, E, A], [rise(C, A, y[0]), rise(D, E, y[1]), y[1], y[0]], n, tone, SLAB, q.f.tint);
      });
    });
    for (const q of this.steps) {
      if (q.f.k === 'o') continue;
      const lower = (n) => q.other.y.get(n) - (q.other.k === 'o' ? 1 : 0), up = q.f.k === 'f' ? q.up : 0, y = [q.f.y.get(q.a), q.f.y.get(q.e)], foot = [lower(q.a), lower(q.e)];
      if (Math.max(y[0] - foot[0], y[1] - foot[1]) < 0.02) continue;
      blank(v[q.a], v[q.e], foot, [y[0] + up, y[1] + up]);
      if (up) rim(v[q.a], v[q.e], y[0], y[0] + up);
    }
    for (const q of this.steps) {
      const { f, other: o, a, e } = q;
      if (a > e || !f.clay || !o.clay || Math.abs(f.y.get(a) - o.y.get(a)) > 0.05 || Math.abs(f.y.get(e) - o.y.get(e)) > 0.05) continue;
      // It is a ridge or a hip where both slopes fall away from it. Faces run the same way round, so f lies on the side (-dz, dx).
      const l = Math.hypot(v[e][0] - v[a][0], v[e][1] - v[a][1]) || 1, s = [-(v[e][1] - v[a][1]) / l, (v[e][0] - v[a][0]) / l];
      if ((f.p[1] - o.p[1]) * s[0] + (f.p[2] - o.p[2]) * s[1] > -0.2) continue;
      clay.ridge([v[a][0], f.y.get(a), v[a][1]], [v[e][0], f.y.get(e), v[e][1]], tone, f.tint);
    }
    let n = 0;
    for (const f of this.faces) {
      const rings = f.rings.map(({ c }) => c.map((i) => v[i]));
      if (f.seen?.[5]) for (const [x, z, long, wide, turn] of f.seen[5]) terraces.skylight(x, this.plane(f, x, z), z, long, wide, turn, f.p);
      if (f.clay) { clay.face(f, f.rings.map(({ c }) => c.map((i) => [v[i][0], f.y.get(i), v[i][1]])), tone, f.tint); continue; }
      const y = this.middle(f);
      if (f.k === 'o' && y < buried[this.faces.indexOf(f)] + 0.03) continue;
      const high = f.k === 's' || f.k === 't' ? new Map(f.rings.flatMap(({ c }) => c.map((i) => [`${v[i]}`, f.y.get(i)]))) : null;
      terraces.add(rings, y, { seen: f.seen, seed: seed + 64 * ++n, year, street, told: this.told ? plan.map((p, i) => [p, plan[(i + 1) % plan.length]]).filter((_, i) => this.told[i]) : [], bare: bare || f.k !== 'f', heads: false, slope: high && { high, normal: new THREE.Vector3(-f.p[1], 1, -f.p[2]).normalize().toArray() } });
    }
  }
}

export class Measured {
  constructor(data, colours) { this.roofs = data?.roofs || {}; this.colours = colours; this.used = 0; }

  /** The measured roof of a house; null when there is none, the plan has changed since, or what was measured can not be this house. */
  of(b) {
    const told = this.roofs[b.id], ring = b.r[0];
    if (!told || b.r.length > 1 || b.yard || told.o[0] !== ring.length / 2 || Math.abs(ring.reduce((s, c) => s + c, 0) * 100 - told.o[1]) > 2) return null;
    const house = new House(b, told, this.colours?.faces(b.id, told));
    if (house.odd || house.roof === null || house.open > 0.7 || house.roof - b.m < 1.8) return null;
    this.used++;
    return house;
  }
}
