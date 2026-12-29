import * as THREE from 'three';
import { SHADOW } from '../engine/sight.js';
import { wheel } from './car.js';
import { phase, walkPhase } from './signals.js';

const MOST = 24, REACH = 190, HIDDEN = 95, PER = 130;   // cars at once, metres they are kept, metres from which one may appear in sight, metres of lane for one of them
const FURTHER = 400;                                     // metres of road from which those who chase are also looked for beyond the lanes near the player
const CHASE = 340;                                       // metres that those who chase are kept: where they stop may be far from the player
const GAP = 2.2, BRAKE = 2.6, PULL = 1.9, SIGHT = 34;    // metres to the one ahead, m/s2, m/s2, metres looked ahead
const RANK = { service: 0, living_street: 1, residential: 2, unclassified: 2, tertiary: 3, secondary: 4, primary: 5, round: 6 };
const CELL = 16;

/** A line with its length: `at(s)` gives the point s metres along it. */
class Line {
  constructor(p) { this.p = p; this.sums = [0]; for (let i = 1; i < p.length; i++) this.sums.push(this.sums[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.l = this.sums.at(-1); }
  at(s, out) {
    const { p, sums } = this; let i = 1; while (i < p.length - 1 && sums[i] < s) i++;
    const t = (s - sums[i - 1]) / (sums[i] - sums[i - 1] || 1), a = p[i - 1], b = p[i];
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
    return out;
  }
}

/**
 * Cars that drive on the lanes of public/cars/roads.json near the player. They keep their distance, stop at red lights and for people who cross, and give way.
 */
export class Traffic {
  constructor(ground, cars, { lanes, groups }) {
    Object.assign(this, { ground, cars, groups, group: new THREE.Group(), all: [], near: [], where: { x: 1e9, z: 0 }, want: 0, time: 0, seed: 77003, rests: new Set() });
    this.dice = () => { this.seed = (this.seed + 0x6d2b79f5) | 0; let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.lanes = lanes.map((q, n) => ({ ...q, n, line: new Line(q.p), v: q.v / 3.6, rank: q.give ? -q.give : RANK[q.k], cross: [] }));
    for (const q of this.lanes) q.turns = q.next.map(([to, p, turn, ...cross]) => ({ from: q, to: this.lanes[to], line: new Line(p), turn, cross, v: Math.abs(turn) < 0.35 ? q.v : Math.max(3.2, Math.min(q.v, Math.sqrt(2.2 * new Line(p).l / Math.abs(turn)))), held: new Set() }));
    for (const q of this.lanes) for (const t of q.turns) t.cross = t.cross.map(([l, i]) => this.lanes[l].turns[i]).filter(Boolean);
    // `hold`: how far before the end of a lane one waits, so that the nose is not in the way of those who turn
    const into = new Map(); for (const q of this.lanes) for (const t of q.turns) { if (!into.has(q.b)) into.set(q.b, []); into.get(q.b).push(t); }
    for (const q of this.lanes) {
      const others = (into.get(q.b) || []).filter((t) => t.from !== q && t.from.b === q.b).flatMap((t) => [t.line, t.to.line].flatMap((l, k) => Array.from({ length: Math.ceil(Math.min(l.l, k ? 8 : 99)) + 1 }, (_, i) => l.at(Math.min(i, l.l), {})))), p = {}; q.hold = 0;
      for (let d = 0; d < Math.min(9, q.line.l - 5); d += 0.5) { q.line.at(q.line.l - d, p); if (others.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.1)) q.hold = d + 0.5; }
    }
    this.kinds = {};
    for (const [name, k] of Object.entries(cars.kinds)) {
      const body = k.body.clone(), mesh = new THREE.InstancedMesh(body, k.material, 10), codes = new THREE.InstancedBufferAttribute(new Float32Array(20), 2);
      body.setAttribute('code', codes); mesh.setColorAt(0, new THREE.Color()); this.kinds[name] = { mesh, codes, k }; this.show(mesh);
    }
    this.wheels = Object.fromEntries(Object.keys(cars.wheels).map((rim) => [rim, this.show(new THREE.InstancedMesh(wheel(1, rim), cars.round, (MOST + 6) * 4))]));
  }

  show(m) { m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(SHADOW); this.group.add(m); return m; }

  /** Notes where the ways of the people cross lanes: both sides look there. */
  meet(crowd) {
    const cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
    for (const q of this.lanes) q.line.p.slice(1).forEach((b, i) => {
      const a = q.line.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2)), done = new Set();
      for (let j = 0; j <= n; j++) for (const [u, w] of [[0, 0], [CELL / 2, 0], [-CELL / 2, 0], [0, CELL / 2], [0, -CELL / 2]]) { const k = key(a[0] + (b[0] - a[0]) * j / n + u, a[1] + (b[1] - a[1]) * j / n + w); if (done.has(k)) continue; done.add(k); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([q, a, b, q.line.sums[i]]); }
    });
    for (const e of crowd.edges) {
      const [p, r] = [crowd.nodes[e.a], crowd.nodes[e.b]], seen = new Set(), n = Math.ceil(e.l / (CELL / 2)); e.cross = null; if (e.high) { e.zones = []; continue; }
      for (let j = 0; j <= n; j++) for (const s of cells.get(key(p[0] + (r[0] - p[0]) * j / n, p[1] + (r[1] - p[1]) * j / n)) || []) {
        if (seen.has(s)) continue; seen.add(s);
        const [q, a, b, from] = s, rx = r[0] - p[0], rz = r[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) continue;
        const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / den, u = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const c = { lane: q, s: from + u * Math.hypot(sx, sz), t: t * e.l, e, wide: Math.min(5, 2.1 * e.l * Math.hypot(sx, sz) / Math.abs(den)) }; (e.cross ??= []).push(c); q.cross.push(c);
      }
      // lanes side by side are crossed in one go; between them and the next ones there is room to stand
      e.zones = [];
      for (const c of (e.cross || []).sort((u, v) => u.t - v.t)) { let z = e.zones.at(-1); if (!z || c.t - c.wide - z.t1 > 1.8) e.zones.push(z = { t0: c.t - c.wide, t1: c.t + c.wide, list: [], on: 0, wait: 0 }); z.t0 = Math.max(0, Math.min(z.t0, c.t - c.wide)); z.t1 = Math.min(e.l, Math.max(z.t1, c.t + c.wide)); z.list.push(c); c.zone = z; }
    }
  }

  /** The light of a lane: 0 green, 1 amber, 2 red. */
  light(q) {
    return phase(this.time, q.stop[1], q.stop[2]);
  }

  /** May somebody on foot step out onto the lanes of a zone? `long` seconds he needs; who has `held` on for longer than a red light lasts goes when no car comes, whatever the light. */
  free(zone, long, held = 0) {
    for (const { lane, s } of zone.list) {
      if (held < 50 && lane.stop && walkPhase(this.time, lane.stop[1], lane.stop[2])[0] !== 0 && s >= lane.stop[0] - 1 && lane.busy) return false;
      for (const c of this.all) {
        if (!c.lane) continue;
        const d = c.turn ? (c.turn.to === lane ? c.turn.line.l - c.s + s : null) : c.lane === lane ? s - c.s : c.next?.to === lane ? c.lane.line.l - c.s + c.next.line.l + s : null;
        if (d === null || d < -3) continue;
        const half = this.kinds[c.name].k.L / 2; if (d < half + 0.8 || (c.v > 0.6 && !c.yields?.has(zone) && d - 2.5 < c.v * Math.min(long, 4))) return false;
      }
    }
    return true;
  }

  seen(c, camera) { const way = camera.getWorldDirection(new THREE.Vector3()), x = c.x - camera.position.x, z = c.z - camera.position.z; return Math.hypot(x, z) < 12 || (x * way.x + z * way.z) / Math.hypot(x, z) > 0.2; }

  look(x, z) {
    this.where = { x, z };
    this.near = this.lanes.filter((q) => q.p.some(([a, b]) => Math.hypot(a - x, b - z) < REACH - 20));
    this.sum = this.near.reduce((s, q) => s + q.line.l * (1 + q.rank * 0.35), 0); this.want = Math.min(MOST, Math.round(this.near.reduce((s, q) => s + q.line.l, 0) / PER));
  }

  /** Where to after a lane. Who chases (`chase`: { far, goal, halt, wants }, src/play/police.js) takes the shortest way. */
  choose(q, c) {
    const list = q.turns; if (!list.length) return null; if (c?.chase) { const far = (t) => c.chase.far.get(t.to) ?? 1e6; return list.reduce((a, b) => (far(b) < far(a) ? b : a)); }
    let at = this.dice() * list.reduce((s, t) => s + (1 + t.to.rank) * (Math.abs(t.turn) < 0.5 ? 2 : 1), 0); for (const t of list) if ((at -= (1 + t.to.rank) * (Math.abs(t.turn) < 0.5 ? 2 : 1)) < 0) return t; return list.at(-1);
  }

  /** A car of one's own choice, somewhere in reach where nobody looks; null when there is no such place now. */
  summon(own, camera) { if (!this.near.length && !own.chase) return null; let c = this.all.find((o) => !o.lane); if (!c) this.all.push(c = { lane: null }); return this.come(c, camera, false, own) ? c : null; }

  /** Puts a car on a lane in reach, where nobody sees it appear. */
  come(c, camera, first, own) {
    // who chases comes from where the way is short, not from a street that leads away
    const from = own?.chase ? [this.near, this.lanes].map((l) => l.filter((q) => own.chase.far.get(q) < own.within)).find((l, i) => i || (l.length && own.within < FURTHER)) : this.near, sum = own?.chase ? from.reduce((s, q) => s + q.line.l * (1 + q.rank * 0.35), 0) : this.sum; if (!from.length) return false;
    for (let turn = 0; turn < (own ? 40 : 10); turn++) {
      let at = this.dice() * sum, q = from[0]; for (q of from) if ((at -= q.line.l * (1 + q.rank * 0.35)) < 0) break;
      if (q.line.l < 9) continue;
      const s = 4 + this.dice() * (q.line.l - 8), { x, z } = q.line.at(s, {}), d = Math.hypot(x - this.where.x, z - this.where.z);
      const way = camera.getWorldDirection(new THREE.Vector3()), ahead = ((x - camera.position.x) * way.x + (z - camera.position.z) * way.z) / (Math.hypot(x - camera.position.x, z - camera.position.z) || 1);
      if (d > (own?.chase ? CHASE - 30 : REACH) || d < 14 || (!first && d < HIDDEN && (ahead > 0.2 || d < 40)) || this.all.some((o) => o !== c && o.lane && Math.hypot(o.x - x, o.z - z) < 13)) continue;
      if (q.cross.some((k) => Math.abs(k.s - s) < 5) || (q.stop && s < q.stop[0] + 4 && s > q.stop[0] - 5 - (q.v * 0.7) ** 2 / (2 * BRAKE))) continue;   // with room to stop at a red light
      Object.assign(c, this.cars.some(this.dice), { chase: null, rush: 0 }, own, { lane: q, turn: null, before: null, s, next: this.choose(q, own), v: q.v * 0.7, eager: own?.eager ?? 0.88 + this.dice() * 0.2, rolled: 0, steer: 0, stuck: 0, waits: 0, yields: new Set(), holds: new Set(), by: null, dare: 0, past: new Set(), y: undefined });
      this.pose(c, 1);
      return true;
    }
    return false;
  }

  gone(c) { for (const t of c.holds) t.held.delete(c); c.holds.clear(); c.lane = c.chase = null; }

  /** Do those who wait for each other stand in a ring, and is it for this one to go first? */
  ring(c) { let o = c.by, first = true; for (let n = 0; o && n < 12; n++) { if (o === c) return first; if (o.v > 0.3) return false; if (this.all.indexOf(o) < this.all.indexOf(c)) first = false; o = o.by; } return false; }

  /** The point `d` metres ahead of the middle of a car on its way (behind it when d < 0). */
  ahead(c, d, out) {
    let s = c.s + d; const now = c.turn || c.lane;
    if (s < 0) { if (!c.before) return now.line.at(s, out); return c.before.line.at(Math.max(0, c.before.line.l + s), out); }
    if (s <= now.line.l) return now.line.at(s, out);
    s -= now.line.l; const then = c.turn ? c.turn.to : c.next; if (!then) return now.line.at(s + now.line.l, out);
    if (s <= then.line.l) return then.line.at(s, out);
    s -= then.line.l; const last = c.turn ? null : c.next.to; return last ? last.line.at(Math.min(s, last.line.l), out) : then.line.at(then.line.l, out);
  }

  /** Sets a car on its line by its two axles. */
  pose(c, ease) {
    const k = this.kinds[c.name].k, [f, r] = k.axles.map((a) => k.L / 2 - a), a = this.ahead(c, f, {}), b = this.ahead(c, r, {}), yaw = Math.atan2(b.x - a.x, b.z - a.z), was = c.yaw;
    const mid = -r / (f - r); c.x = b.x + (a.x - b.x) * mid; c.z = b.z + (a.z - b.z) * mid; c.yaw = yaw;
    const p = this.ahead(c, f + 1.2, {}), turn = Math.atan2(a.x - p.x, a.z - p.z) - yaw; c.steer += (Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(turn), Math.cos(turn)) * 1.4)) - c.steer) * Math.min(1, ease * 0.5);
    const { y, pitch, roll } = c; this.cars.stand(c);
    if (y !== undefined && was !== undefined && ease < 1) { c.y = y + (c.y - y) * ease; c.pitch = pitch + (c.pitch - pitch) * ease; c.roll = roll + (c.roll - roll) * ease; }
  }

  /** How fast one may go to stand still in `d` metres. */
  within(d) { return d <= 0.15 ? 0 : Math.sqrt(2 * BRAKE * (d - 0.15)); }

  /** May a car enter the junction? It must be empty where it goes, and nobody with more right may be near. */
  enter(c, t, d) {
    if (t.held.has(c)) return true;
    this.block = null;
    for (const o of t.cross) for (const h of o.held) if (h !== c && !(c.dare > 0 && c.past.has(h))) { this.block = h; return false; }
    // no stopping in the middle of it: there must be room behind it
    for (const o of this.all) if (o !== c && o.lane && !o.turn && o.lane === t.to && o.s < 7.5 && o.v < 2) return false;
    if (c.waits < 9) for (const o of this.all) {
      if (o === c || !o.lane || o.turn || o.lane === c.lane || !o.next || !t.cross.includes(o.next)) continue;
      const away = o.lane.line.l - o.s, red = o.lane.stop && this.light(o.lane) > 0; if (red || away > Math.max(9, o.v * 3)) continue;
      const mine = c.lane.stop ? 9 : c.lane.rank, his = o.lane.stop ? 9 : o.lane.rank;
      if (his > mine) return false;
      if (his < mine) continue;
      // equal: who turns left waits for who does not, else the one from the right goes first
      const left = (q) => q.turn < -0.5; if (left(t) !== left(o.next)) { if (left(t)) return false; continue; }
      const side = (o.x - c.x) * Math.cos(c.yaw) - (o.z - c.z) * Math.sin(c.yaw); if (side > 2 && o.v > 0.5) return false;
    }
    if (d < 3 || c.v * c.v / (2 * BRAKE) > d - 2) { t.held.add(c); c.holds.add(t); }
    return true;
  }

  /** `others`: { x, z, yaw, v, long, wide }: the player, and what he left in the road; `people`: those of the crowd. */
  drive(c, dt, others, people) {
    const now = c.turn || c.lane, k = this.kinds[c.name].k, half = k.L / 2, { chase } = c, bold = chase ? 1.6 : 1; c.rush -= dt;
    let go = (c.turn ? c.turn.v * bold : chase ? Math.min(23, Math.max(14, c.lane.v * 1.9)) : c.lane.v) * c.eager, why = 0, by = null;
    const limit = (v, w) => { if (v < go) { go = v; why = w; } };
    if (!c.turn) {
      const left = c.lane.line.l - c.s, line = left - half - c.lane.hold;
      if (c.next) limit(Math.sqrt((c.next.v * bold) ** 2 + 2 * BRAKE * 0.7 * Math.max(0, left - 1)), 0);
      // who stands at a red light keeps no junction
      const red = c.lane.stop && c.lane.stop[0] - c.s - half > -1.2 && this.light(c.lane) > 0 && !chase && !(c.rush > 0); if (red && c.next?.held.delete(c)) c.holds.delete(c.next);
      if (c.next && !chase && !red && left < 26 && left - half > -1 && !this.enter(c, c.next, line)) { limit(this.within(line - 0.3), 2); if (why === 2) by = this.block; }
      if (c.lane.give === 2 && !c.halted && !chase) { if (line < 1.2 && c.v < 0.3) c.halted = true; else if (left < 26) limit(Math.max(0.25, this.within(line - 0.5)), 2); }
    }
    if (chase?.halt) limit(0, 1); else if (chase?.wants && !c.turn && c.lane === chase.goal.lane && chase.goal.s > c.s - 3) limit(this.within(Math.max(0, chase.goal.s - c.s)), 1);
    // lights of this lane, and of the next one, which may stand right behind the turn
    const lamp = (lane, off) => { if (!lane.stop || chase || c.rush > 0) return; const d = off + lane.stop[0] - half, l = d > -1.2 && d < 45 ? this.light(lane) : 0; if (l === 2 || (l === 1 && d > c.v * c.v / (2 * BRAKE * 1.4))) limit(this.within(d), 1); };
    if (c.turn) lamp(c.turn.to, c.turn.line.l - c.s); else { lamp(c.lane, -c.s); if (c.next) lamp(c.next.to, c.lane.line.l - c.s + c.next.line.l); }
    // people who cross, or want to
    c.yields.clear();
    const zebra = (lane, off) => { for (const q of lane.cross) { const d = off + q.s - half - 2.8; if (d < -1.9 || d > 24 || !(q.zone.on || q.zone.wait)) continue; if (!q.zone.on && ((lane.stop && q.s >= lane.stop[0] - 1) || d < c.v * c.v / (2 * BRAKE))) continue; c.yields.add(q.zone); limit(this.within(d), 3); } };
    if (c.turn) zebra(c.turn.to, c.turn.line.l - c.s); else { zebra(c.lane, -c.s); if (c.next) zebra(c.next.to, c.lane.line.l - c.s + c.next.line.l); }
    // whatever stands or goes on the way
    const far = Math.min(SIGHT, 9 + c.v * 2.2), close = [];
    for (const o of this.all) if (o !== c && o.lane && Math.hypot(o.x - c.x, o.z - c.z) < far + 5) if (!(c.dare > 0 && c.past.has(o))) close.push([o.x, o.z, o.yaw, o.v, this.kinds[o.name].k.L / 2, this.kinds[o.name].k.W / 2, 0, o]);
    for (const o of others) if (Math.hypot(o.x - c.x, o.z - c.z) < far + 5) close.push([o.x, o.z, o.yaw, o.v, o.long, o.wide, 0]);
    for (const o of people) if (Math.abs(o.x - c.x) < far && Math.abs(o.z - c.z) < far) close.push([o.x, o.z, o.yaw, o.v, 0.25, 0.25, 1]);
    if (close.length) {
      const p = {}, q = this.ahead(c, half, {});
      for (let d = half; d < half + far && close.length; d += 1) {
        this.ahead(c, d + 1, p); const l = Math.hypot(p.x - q.x, p.z - q.z); if (l < 1e-3) break; const dx = (p.x - q.x) / l, dz = (p.z - q.z) / l;
        for (let i = close.length - 1; i >= 0; i--) {
          const [x, z, yaw, v, long, wide, soft, who] = close[i], had = go, hx = -Math.sin(yaw), hz = -Math.cos(yaw), rx = x - q.x, rz = z - q.z, along = Math.abs(hx * dx + hz * dz), across = Math.abs(hx * dz - hz * dx);
          const f = rx * dx + rz * dz, s = Math.abs(rx * dz - rz * dx), reach = long * along + wide * across, side = long * across + wide * along + k.W / 2 + (soft ? 0.2 : 0.12);
          if (f - reach > 1 || f + reach < 0 || s > side) continue;
          const away = d - half + Math.max(0, f - reach) - (soft ? 1.2 : GAP), his = Math.max(0, v * (hx * dx + hz * dz));
          limit(away <= 0 ? Math.min(his, Math.max(0, his + away)) : Math.sqrt(his * his + 2 * BRAKE * away), 4); if (go < had && why === 4) by = who || null; close.splice(i, 1);
        }
        q.x = p.x; q.z = p.z;
      }
    }
    if (chase) for (let o = by, n = 0; o && o !== c && n < 12; o = o.by, n++) if (!o.chase) o.rush = 2;   // who hears the siren behind him gets out of the way, also past a red light: the whole queue
    const hard = why === 4 || why === 3 ? 7 : 4.5; c.why = why; c.by = by; c.dare -= dt;
    if (c.stuck > 4 && c.by && this.ring(c)) { if (c.dare <= 0) c.past.clear(); c.past.add(c.by); c.dare = 5; }
    c.v = Math.max(0, go > c.v ? Math.min(go, c.v + (chase ? 2 : 1) * PULL * (1 - c.v / 26) * dt) : Math.max(go, c.v - hard * dt));
    c.waits = c.v < 0.4 && why === 2 ? c.waits + dt : c.v > 2 ? 0 : c.waits; c.stuck = c.v < 0.2 && why !== 1 ? c.stuck + dt : 0;
    c.s += c.v * dt; c.rolled += c.v * dt;
    if (c.s > now.line.l) {
      c.s -= now.line.l; c.before = now;
      if (c.turn) { c.lane = c.turn.to; c.turn = null; c.next = this.choose(c.lane, c); c.halted = false; } else if (c.next) { c.turn = c.next; c.turn.held.add(c); c.holds.add(c.turn); c.next = null; } else { this.gone(c); return; }
    }
    // a junction is free again when the rear has left it
    if (c.holds.size) for (const t of c.holds) if (t !== c.turn && t !== c.next && (t.to !== c.lane || c.turn || c.s > half + 1.5)) { t.held.delete(c); c.holds.delete(t); }
    this.pose(c, Math.min(1, dt * 12));
  }

  /** Moves the point `p` {x, z} out of the cars; returns the push direction, or null. */
  push(p, r) {
    let hit = null;
    for (const c of this.all) {
      if (!c.lane || Math.abs(c.x - p.x) > 5 || Math.abs(c.z - p.z) > 5) continue;
      const { L, W } = this.kinds[c.name].k, s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = p.x - c.x, dz = p.z - c.z, u = dx * k - dz * s, v = dx * s + dz * k, a = W / 2 + r - Math.abs(u), b = L / 2 + r - Math.abs(v);
      if (a <= 0 || b <= 0) continue;
      const [x, z] = a < b ? [Math.sign(u) || 1, 0] : [0, Math.sign(v) || 1], d = Math.min(a, b); hit = { x: x * k + z * s, z: z * k - x * s }; hit.into = -(s * hit.x + k * hit.z) * c.v;   // m/s with which it comes at one
      p.x += hit.x * d; p.z += hit.z * d;
    }
    return hit;
  }

  /** What people keep out of the way of, as the player is described. */
  movers() { return this.all.filter((c) => c.lane).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: c.v, long: this.kinds[c.name].k.L / 2, wide: this.kinds[c.name].k.W / 2, yields: c.yields })); }

  update(dt, [player, ...still], people, camera) {
    this.time += dt;
    const jumped = Math.hypot(player.x - this.where.x, player.z - this.where.z);
    if (jumped > 18) { this.look(player.x, player.z); if (jumped > 60) this.fresh = true; }
    for (const q of this.near) q.busy = false;
    for (const c of this.all) {
      if (!c.lane) continue;
      const d = Math.hypot(c.x - player.x, c.z - player.z);
      if (d > (c.chase ? CHASE : REACH) || (c.stuck > 25 && (d > 90 || !this.seen(c, camera)))) this.gone(c); else if (!c.turn) c.lane.busy = true;
    }
    for (let k = this.fresh ? MOST : 1; k > 0 && this.near.length; k--) {
      if (this.all.reduce((n, c) => n + (c.lane && !c.chase ? 1 : 0), 0) >= this.want) break;
      let c = this.all.find((o) => !o.lane); if (!c) this.all.push(c = { lane: null });
      this.come(c, camera, this.fresh);
    }
    this.fresh = false;
    for (const c of this.all) if (c.lane) this.drive(c, dt, [player, ...still], people);
    this.draw();
  }

  draw() {
    const m = new THREE.Matrix4(), one = new THREE.Matrix4(), size = new THREE.Vector3();
    for (const { mesh } of Object.values(this.kinds)) mesh.count = 0;
    for (const w of Object.values(this.wheels)) w.count = 0;
    for (const c of this.all) {
      if (!c.lane) continue;
      const { mesh, codes, k } = this.kinds[c.name], i = mesh.count, rims = this.wheels[k.rim]; if (i === mesh.instanceMatrix.count) continue;
      mesh.count++; mesh.setMatrixAt(i, this.cars.place(c, m)); mesh.setColorAt(i, c.colour); codes.setXY(i, c.code.x, c.code.y);
      for (const q of [-1, 1]) k.axles.forEach((a, j) => rims.setMatrixAt(rims.count++, one.makeRotationFromEuler(new THREE.Euler((q < 0 ? 1 : -1) * c.rolled / k.radius, (q < 0 ? Math.PI : 0) + (j ? 0 : c.steer), 0, 'YXZ')).scale(size.setScalar(k.radius)).setPosition(q * k.track, k.radius, a - k.L / 2).premultiply(m)));
    }
    for (const w of Object.values(this.wheels)) { w.visible = w.count > 0; w.instanceMatrix.needsUpdate = true; }
    for (const { mesh, codes } of Object.values(this.kinds)) { mesh.visible = mesh.count > 0; codes.needsUpdate = mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }
  }
}

export const loadRoads = async () => (await fetch(`${import.meta.env.BASE_URL}cars/roads.json`)).json();
