import * as THREE from 'three';
import { service, approach, coach, dimensions, starts } from './emt.js';
import { SHADOW } from '../engine/sight.js';
import { Rows } from './cars.js';

import { roam } from './roam.js';
import { passing } from './passing.js';
import { Lamps, indicate, lit } from './indicators.js';
import { zebras } from './zebras.js';
import { phase, walkPhase } from './signals.js';

const MOST = 24, REACH = 190, HIDDEN = 95, PER = 130;   // cars at once, metres they are kept, metres from which one may appear in sight, metres of lane for one of them
const FURTHER = 400;                                     // metres of road from which those who chase are also looked for beyond the lanes near the player
const CHASE = 340;                                       // metres that those who chase are kept: where they stop may be far from the player
const GAP = 2.2, BRAKE = 2.6, PULL = 1.9, SIGHT = 34;    // metres to the one ahead, m/s2, m/s2, metres looked ahead
const ROOM = 7.5, SHARP = 22;                            // metres one stops before what stands in the lane, to get round it; metres of way for a metre aside, squared
const ASIDE = { lane: 3.6, over: 1, edge: 0.6 };         // metres one may go aside: onto a lane, to the left and to the right where there is none
const RING = 2, SMALL = 60;                             // junctions of a roundabout one takes in one go; metres round one so small that it is a single junction
const PATIENT = 8, SQUEEZE = 2.6;                        // seconds until one goes further aside than the lane is wide, and how many metres then, where no wall or car is
const CALM = 6;                                          // seconds between two changes of lane
const SHORT = 9;                                         // metres of lane between two junctions where nobody can stand: one goes in when all junctions up to a longer one are free
const HEARS = 55, CLAIMS = 2.6, BLIND = 10;              // metres a siren is heard ahead; seconds before a junction that such a car takes it; m/s at which it goes into one where others have the right
const PULLS = [1.5, 1.2, 0.9, 0.6];                      // metres one goes to the right to let it by, as many as there is room for
const LEAVES = 2.5, RAMS = 1.8;                          // seconds a siren stands in a queue until it leaves the lane, over the pavement or against the traffic; m/s with which it pushes the one it hunts
const FORESEES = 3, WAKES = [0.15, 0.5], SWERVES = [0.8, 1.4, 2, 2.6];   // seconds ahead that one sees the player's car come at him; seconds until he does something, by temper; metres he goes aside, as little as will do
const FLASH = 0.16, WARNS = [3, 7], WAITS = [2.5, 9];    // seconds between on and off of the headlights; until one warns again; that one stands behind the player before he sounds his horn, by temper
const BESIDE = 1.5;                                      // metres kept from a bicycle one goes round, as in passing.js
const ROUNDS = 2;                                        // times one sounds his horn at somebody on foot before one goes round him (guessed)
const GIVES_UP = 4;                                      // times one sounds his horn at what does not move, then he only waits (guessed)
const FEAR = 18;                                         // seconds that a fright lasts
const RANK = { service: 0, living_street: 1, residential: 2, unclassified: 2, tertiary: 3, secondary: 4, primary: 5, round: 6 };
const POLITE = 3, SLIPS = 1.2;                            // seconds a car stands for somebody who does not move until it goes by as close as it can, and with how many m/s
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
  /** The way it runs at a corner, between the two pieces that meet there: [x, z]. */
  way(i) { const { p } = this, a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  /** Moves a point that `at` gave `off` metres to the right. */
  aside(s, off, out) {
    const { p, sums } = this; let i = 1; while (i < p.length - 1 && sums[i] < s) i++; const t = Math.max(0, Math.min(1, (s - sums[i - 1]) / (sums[i] - sums[i - 1] || 1))), a = this.way(i - 1), b = this.way(i), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, l = Math.hypot(x, z) || 1;
    out.x -= z / l * off; out.z += x / l * off; return out;
  }
  /** The nearest place on it: { s, off }, `off` metres to the right of it. */
  beside(x, z) {
    let best = null, most = Infinity;
    for (let i = 1; i < this.p.length; i++) { const [a, b] = [this.p[i - 1], this.p[i]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l / l)), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.hypot(ex, ez); if (d < most) { most = d; best = { s: this.sums[i - 1] + l * t, off: (ez * dx - ex * dz) / l }; } }
    return best;
  }
}

/**
 * Cars that drive on the lanes of public/cars/roads.json near the player. They keep their distance, stop at red lights and for people who cross, and give way.
 */
export class Traffic {
  constructor(ground, cars, { lanes, groups }) {
    Object.assign(this, { ground, cars, groups, group: new THREE.Group(), all: [], near: [], where: { x: 1e9, z: 0 }, want: 0, much: 1, mood: 0, time: 0, seed: 77003, rests: new Set() });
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
    this.into = this.lanes.map(() => []); for (const q of this.lanes) for (const o of new Set(q.turns.map((t) => t.to))) this.into[o.n].push(q);
    this.neighbours();
    this.kinds = {};
    const bus = service(this.lanes);
    if (bus) {
      // Share collision dimensions, but keep the coach out of car instancing.
      Object.defineProperty(this.kinds, 'emt', { value: { k: dimensions } });
      this.buses=[];
      this.addBus(bus);
    }
    this.rows = new Rows(cars, 10, MOST + 6, (m) => this.show(m));
    for (const [name, k] of Object.entries(cars.kinds)) this.register(name, k);
    this.beams = this.glare(); this.lamps = new Lamps(this.group);
  }

  register(name, k) { const [mesh] = this.rows.register(name, k); this.kinds[name] = { mesh, k }; }

  addBus(car) {
    const b=car.bus;
    b.number=349+this.buses.length;
    this.buses.push(car); this.all.push(car); this.pose(car,1);
    if (typeof document !== 'undefined') {
      b.model=coach(b.number); this.group.add(b.model.root);
      b.model.root.traverse(o=>o.layers.enable(SHADOW));
    }
  }

  // Isolated route tests can still run a single bus.
  fleet() {
    if (!this.buses) return [];
    for (const stop of starts.slice(this.buses.length)) this.addBus(service(this.lanes,stop));
    return this.buses;
  }

  /** What lies beside each lane: `left`, `right` { lane, off } of the same way, `over` that of the other way; `tight`: the other way uses the same ground. And turns that meet though the map does not say so. */
  neighbours() {
    const by = new Map(), at = (a, b) => by.get(`${a}>${b}`) ?? []; for (const q of this.lanes) { const k = `${q.a}>${q.b}`; if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
    for (const q of this.lanes) {
      const m = q.line.at(q.line.l / 2, {}), off = (o) => { const n = o.line.beside(m.x, m.z), p = o.line.at(n.s, {}); return q.line.beside(p.x, p.z).off; };
      for (const o of at(q.a, q.b)) if (Math.abs(o.i - q.i) === 1) { const d = off(o); if (Math.abs(d) > 2.4 && Math.abs(d) < 4.2) q[d < 0 ? 'left' : 'right'] = { lane: o, off: d }; }
      for (const o of at(q.b, q.a)) { const d = off(o); if (Math.abs(d) < 1.95) q.tight = o; else if (d < 0 && d > -4.2 && !(q.over?.off > d)) q.over = { lane: o, off: d }; }
    }
    // roundabouts: the lanes of one hang together
    const rounds = new Set(this.lanes.filter((q) => q.k === 'round')); for (const first of rounds) { const all = new Set([first]); for (const q of all) for (const o of rounds) if (o.a === q.b || o.b === q.a) all.add(o); const l = [...all].reduce((n, q) => n + q.line.l + Math.min(...q.turns.filter((t) => all.has(t.to)).map((t) => t.line.l), 99) % 99, 0); for (const q of all) { q.small = l < SMALL ? first : null; rounds.delete(q); } }
    const cells = new Map(), turns = this.lanes.flatMap((q) => q.turns);
    for (const t of turns) { t.spots = Array.from({ length: Math.floor(t.line.l) + 1 }, (_, i) => t.line.at(i, {})); for (const p of t.spots) { const k = Math.floor(p.x / 4) * 4096 + Math.floor(p.z / 4); if (!cells.has(k)) cells.set(k, new Set()); cells.get(k).add(t); } }
    for (const t of turns) {
      const near = new Set(); for (const p of t.spots) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const o of cells.get((Math.floor(p.x / 4) + i) * 4096 + Math.floor(p.z / 4) + j) ?? []) near.add(o);
      for (const o of near) if (o.from !== t.from && !t.cross.includes(o) && t.spots.some((p) => o.spots.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1.7))) { t.cross.push(o); if (!o.cross.includes(t)) o.cross.push(t); }
    }
    for (const t of turns) delete t.spots;
  }

  /** Headlights full on: a glare before each lamp, seen from in front only. */
  glare() {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 at; varying float lit; void main() { at = position.xy; vec4 e = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); vec3 way = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(0., 0., -1.)); lit = smoothstep(.05, .7, dot(way, normalize(-e.xyz))); float d = length(e.xyz); e.xyz *= 1. - .25 / max(d, 1.); gl_Position = projectionMatrix * (e + vec4(position.xy * (.3 + d * .011), 0., 0.)); }',
      fragmentShader: 'varying vec2 at; varying float lit; void main() { float r = length(at), a = pow(max(0., 1. - r), 3.) + smoothstep(.24, .1, r); gl_FragColor = vec4(vec3(1., .97, .9) * a * lit * 1.6, a * lit); }' }), 16);
    m.count = 0; m.visible = m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); return m;
  }

  show(m) { m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(SHADOW); this.group.add(m); return m; }

  /** Notes where the ways of the people cross lanes: both sides look there. */
  meet(crowd, crossings) {
    const cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
    for (const q of this.lanes) q.line.p.slice(1).forEach((b, i) => {
      const a = q.line.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2)), done = new Set();
      // Keep one identity across grid cells so the footpath's seen set works.
      const segment = [q, a, b, q.line.sums[i]];
      for (let j = 0; j <= n; j++) for (const [u, w] of [[0, 0], [CELL / 2, 0], [-CELL / 2, 0], [0, CELL / 2], [0, -CELL / 2]]) { const k = key(a[0] + (b[0] - a[0]) * j / n + u, a[1] + (b[1] - a[1]) * j / n + w); if (done.has(k)) continue; done.add(k); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(segment); }
    });
    const intersect = (e) => {
      const [p, r] = [crowd.nodes[e.a], crowd.nodes[e.b]], seen = new Set(), n = Math.ceil(e.l / (CELL / 2)); e.cross = null; e.zones = []; if (e.high) return;
      for (let j = 0; j <= n; j++) for (const s of cells.get(key(p[0] + (r[0] - p[0]) * j / n, p[1] + (r[1] - p[1]) * j / n)) || []) {
        if (seen.has(s)) continue; seen.add(s);
        const [q, a, b, from] = s, rx = r[0] - p[0], rz = r[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) continue;
        const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / den, u = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const c = { lane: q, s: from + u * Math.hypot(sx, sz), t: t * e.l, e, wide: Math.min(5, 2.1 * e.l * Math.hypot(sx, sz) / Math.abs(den)) }; (e.cross ??= []).push(c);
      }
      // lanes side by side are crossed in one go; between them and the next ones there is room to stand
      for (const c of (e.cross || []).sort((u, v) => u.t - v.t)) { let z = e.zones.at(-1); if (!z || c.t - c.wide - z.t1 > 1.8) e.zones.push(z = { t0: c.t - c.wide, t1: c.t + c.wide, list: [], on: 0, wait: 0 }); z.t0 = Math.max(0, Math.min(z.t0, c.t - c.wide)); z.t1 = Math.min(e.l, Math.max(z.t1, c.t + c.wide)); z.list.push(c); c.zone = z; }
    };
    for (const e of crowd.edges) intersect(e);
    if (crossings?.length) zebras(crowd, crossings, intersect);
    for (const e of crowd.edges) if (e.cross) for (const c of e.cross) c.lane.cross.push(c);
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
        if (d === null || d < (c.bus ? -7 : -3)) continue;
        const half = this.kinds[c.name].k.L / 2; if (c.polite > POLITE && c.v < 0.1 && d > half - 1) continue;   // it stands for him already
        if (d < half + 0.8 || (c.v > 0.6 && !c.yields?.has(zone) && d - 2.5 < c.v * Math.min(long, 4))) return false;
      }
    }
    return true;
  }

  seen(c, camera) { const way = camera.getWorldDirection(new THREE.Vector3()), x = c.x - camera.position.x, z = c.z - camera.position.z; return Math.hypot(x, z) < 12 || (x * way.x + z * way.z) / Math.hypot(x, z) > 0.2; }

  look(x, z) {
    this.where = { x, z };
    this.near = this.lanes.filter((q) => q.p.some(([a, b]) => Math.hypot(a - x, b - z) < REACH - 20));
    this.sum = this.near.reduce((s, q) => s + q.line.l * (1 + q.rank * 0.35), 0); this.want = Math.min(MOST, Math.round(this.near.reduce((s, q) => s + q.line.l, 0) / PER * this.much));
  }

  /** How far every lane is from one by driving, up to `most` metres: Map lane -> metres. */
  toward(lane, most = 1500) {
    const far = new Map([[lane, 0]]), open = [lane];
    while (open.length) { let i = 0; for (let j = 1; j < open.length; j++) if (far.get(open[j]) < far.get(open[i])) i = j; const [q] = open.splice(i, 1), d = far.get(q) + q.line.l; if (d > most) continue; for (const o of this.into[q.n]) if (d < (far.get(o) ?? Infinity)) { if (!far.has(o)) open.push(o); far.set(o, d); } }
    return far;
  }

  /** Does this one drive with its siren on? `chase.siren` says so, else its light bar; it is off when it stands and when its crew is out. */
  wails(c) { const { chase } = c; return !!(chase && c.lane && !chase.halt && chase.crew !== 0 && (chase.siren ?? this.kinds[c.name].k.lit)); }

  /** Who hears a siren come: `gives` { same, on } for those it comes up behind, or meets. `on`: it does not get past, so they drive on before it instead of standing at the side. */
  hear() {
    const loud = this.all.filter((c) => this.wails(c) || (c.call?.phase==='coming' && c.call.kind!=='taxi')); for (const o of this.all) o.gives = null;
    for (const e of loud) {
      if (e.stuck > 1.2) e.presses = this.time + 6; const on = e.presses > this.time;
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), way = new Set([e.lane, e.turn?.to, e.next?.to, ...e.more.map((t) => t.to)]);
      for (const o of this.all) {
        if (o === e || !o.lane || o.chase || o.gives?.same) continue; const rx = o.x - e.x, rz = o.z - e.z, d = Math.hypot(rx, rz); if (d > HEARS) continue;
        const f = rx * fx + rz * fz, r = rz * fx - rx * fz, dot = Math.cos(o.yaw - e.yaw); if (f < -7) continue;
        if (dot > 0.5 && (way.has(o.lane) || Math.abs(r) < 6)) o.gives = { same: true, on: on || o.noside > this.time || !(o.turn ? o.turn.to : o.lane).left && !(o.turn ? o.turn.to : o.lane).over }; else if (dot < -0.5 && Math.abs(r) < 8 && d < 40) o.gives = { same: false };
        if (o.gives?.on) o.rush = Math.max(o.rush, 0.6);
      }
    }
  }

  /** Something terrible happens there, a shot: who drives within so many metres gets away from it, faster than he should and past red lights. */
  scare(x, z, most = 70) { let n = 0; for (const c of this.all) if (c.lane && !c.chase && Math.hypot(c.x - x, c.z - z) < most) { n++; c.fear = FEAR * (0.7 + 0.6 * c.temper); c.from = { x, z }; if (!c.turn && !c.holds.size && c.next) { c.next = this.choose(c.lane, c); c.more = []; } } return n; }

  /** Where to after a lane. Who chases (`chase`: { far, goal, halt, wants }, src/play/police.js) takes the shortest way. */
  choose(q, c) {
    if (c?.bus) return c.bus.turns.get(q);
    if (c?.call?.turns.has(q)) return c.call.turns.get(q);
    let list = q.turns; if (!list.length) return null; if (c?.chase) { const far = (t) => c.chase.far.get(t.to) ?? 1e6; return list.reduce((a, b) => (far(b) < far(a) ? b : a)); }
    if (list.length>1 && list.some(t=>t.to.closedUntil>this.time)) {
      const open=list.filter(t=>!(t.to.closedUntil>this.time));
      if (open.length) list=open;
    }
    if (c?.fear > 0 && c.from) { const p = {}, away = (t) => { t.to.line.at(t.to.line.l, p); return Math.hypot(p.x - c.from.x, p.z - c.from.z); }; return list.reduce((a, b) => (away(b) > away(a) ? b : a)); }
    let at = this.dice() * list.reduce((s, t) => s + (1 + t.to.rank) * (Math.abs(t.turn) < 0.5 ? 2 : 1), 0); for (const t of list) if ((at -= (1 + t.to.rank) * (Math.abs(t.turn) < 0.5 ? 2 : 1)) < 0) return t; return list.at(-1);
  }

  /** A car of one's own choice, somewhere in reach where nobody looks; null when there is no such place now. */
  summon(own, camera) { if (!this.near.length && !own.chase) return null; let c = this.all.find((o) => !o.lane); if (!c) this.all.push(c = { lane: null }); return this.come(c, camera, false, own) ? c : null; }

  /** Puts a car on a lane in reach, where nobody sees it appear. */
  come(c, camera, first, own) {
    // who chases comes from where the way is short, not from a street that leads away
    // `own.close`: after one who flees they need no lane that leads to him, only a place near him where he does not see them come
    const near = own?.close, from = near ? this.near.filter((q) => q.k !== 'service' && q.p.some(([a, b]) => Math.hypot(a - this.where.x, b - this.where.z) < near + 40)) : own?.chase ? [this.near, this.lanes].map((l) => l.filter((q) => own.chase.far.get(q) < own.within)).find((l, i) => i || (l.length && own.within < FURTHER)) : this.near, sum = own?.chase ? from.reduce((s, q) => s + q.line.l * (1 + q.rank * 0.35), 0) : this.sum; if (!from.length) return false;
    for (let turn = 0; turn < (own ? 40 : 10); turn++) {
      let at = this.dice() * sum, q = from[0]; for (q of from) if ((at -= q.line.l * (1 + q.rank * 0.35)) < 0) break;
      if (q.line.l < 9) continue;
      if (own?.call && !own.call.turns.has(q) && q !== own.call.goal.lane) continue;
      const s = 4 + this.dice() * (q.line.l - 8), { x, z } = q.line.at(s, {}), d = Math.hypot(x - this.where.x, z - this.where.z);
      if (own?.call && (own.call.metres.get(q) - s < 18 || own.call.metres.get(q) - s > 420)) continue;
      const way = camera.getWorldDirection(new THREE.Vector3()), ahead = ((x - camera.position.x) * way.x + (z - camera.position.z) * way.z) / (Math.hypot(x - camera.position.x, z - camera.position.z) || 1);
      const hides = near && d > 45 && this.cars.blocks?.free(x, z, camera.position.x, camera.position.z, camera.position.y) < 0.97;
      if (d > (near ?? (own?.chase ? CHASE - 30 : REACH)) || d < 14 || (!first && !hides && d < HIDDEN && (ahead > 0.2 || d < 40)) || this.all.some((o) => o !== c && o.lane && Math.hypot(o.x - x, o.z - z) < 13)) continue;
      if (q.cross.some((k) => Math.abs(k.s - s) < 5) || (q.stop && s < q.stop[0] + 4 && s > q.stop[0] - 5 - (q.v * 0.7) ** 2 / (2 * BRAKE))) continue;   // with room to stop at a red light
      // temper: 0 for who drives with care, 1 for who is always in a hurry
      const some = this.cars.some(this.dice), temper = own?.temper ?? (own?.chase ? 1 : Math.max(0, Math.min(1, this.dice() + this.mood)));
      Object.assign(c, some, { chase: null, rush: 0, fear: 0, from: null, gives: null, temper, tells: 0, throat: undefined, card: null, irked: 0 }, own, { lane: q, turn: null, before: null, s, next: this.choose(q, own), v: near ? Math.max(q.v, 11) : q.v * 0.7, eager: own?.eager ?? 0.84 + temper * 0.28, rolled: 0, steer: 0, stuck: 0, waits: 0, yields: new Set(), holds: new Set(), by: null, dare: 0, past: new Set(), y: undefined, more: [], way: 0, path: null, front: null, calm: 0, free: null, dodges: 0, dodge: undefined, warned: 0, flashes: 0, behind: 0, alarm: 0, noside: 0, presses: 0 });
      c.scanAt=c.roundUntil=0; c.waitAt=c.closure=null; c.considered=false;
      this.pose(c, 1);
      return true;
    }
    return false;
  }

  gone(c) { for (const t of c.holds) t.held.delete(c); c.holds.clear(); c.lane = c.chase = c.call = c.path = c.front = c.free = c.robbed = null; }

  /** Stands a car on another place of the lanes, out of the way of nobody: false while a bus or somebody on duty is there. Ordinary cars go. */
  shift(c, lane, s) {
    const at = lane.line.at(s, {}), there = this.all.filter((o) => o !== c && o.lane && Math.hypot(o.x - at.x, o.z - at.z) < 11);
    if (there.some((o) => o.bus || o.call || o.chase)) return false;
    for (const o of there) this.gone(o);
    for (const t of c.holds) t.held.delete(c); c.holds.clear();
    Object.assign(c, { lane, s, turn: null, before: null, v: 0, more: [], path: null, front: null, way: 0, stuck: 0, by: null, halted: false, waitAt: null, yields: new Set(), past: new Set(), y: undefined }); c.next = this.choose(lane, c);
    this.pose(c, 1); return true;
  }

  /** Do those who wait for each other stand in a ring, and is it for this one to go first? */
  ring(c) { let o = c.by, first = true; for (let n = 0; o && n < 12; n++) { if (o === c) return first; if (o.v > 0.3) return false; if (this.all.indexOf(o) < this.all.indexOf(c)) first = false; o = o.by; } return false; }

  /** Does he stand in a row that a red light holds up, or behind somebody who moves? Then it is a queue, and he is not stuck. */
  queued(c) { let o = c.by; for (let n = 0; o?.lane && o !== c && n < 16; n++) { if (o.why === 1 || o.lit || o.v > 0.5) return true; o = o.by; } return false; }

  /** The point `d` metres ahead of the middle of a car on its way (behind it when d < 0), with what it goes aside. */
  ahead(c, d, out) {
    let s = c.s + d, line = (c.turn || c.lane).line; const next = c.turn ? null : c.next;
    if (s < 0) { if (c.before) { line = c.before.line; s = Math.max(0, line.l + s); } }
    else for (const o of c.turn ? [c.turn.to, ...c.more.flatMap((t) => [t, t.to])] : [next, next?.to, ...c.more.flatMap((t) => [t, t.to])]) { if (s <= line.l || !o) break; s -= line.l; line = o.line; }
    line.at(s, out); const off = c.path ? this.off(c.path, c.way + d) : 0; return off ? line.aside(s, off, out) : out;
  }

  /** How far aside a path [[metres on the way, metres to the right] ...] is at a place. */
  off(path, w) {
    if (w <= path[0][0]) return path[0][1]; for (let i = 1; i < path.length; i++) if (w < path[i][0]) { const [a, b] = [path[i - 1], path[i]], t = (w - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); }
    return path.at(-1)[1];
  }

  /** Is a path free of all that stands and goes there, from the nose on for so many metres? */
  clear(c, path, boxes, far) {
    const { L, W } = this.kinds[c.name].k, had = c.path, p = {}, q = {}, { blocks } = this.cars; c.path = path; let fine = true; this.ahead(c, L / 2, q);
    for (let d = L / 2; d < L / 2 + far && fine; d += 1) {
      this.ahead(c, d + 1, p); const l = Math.hypot(p.x - q.x, p.z - q.z) || 1, dx = (p.x - q.x) / l, dz = (p.z - q.z) / l;
      for (const [x, z, yaw, , long, wide, soft] of boxes) { const hx = -Math.sin(yaw), hz = -Math.cos(yaw), along = Math.abs(hx * dx + hz * dz), across = Math.abs(hx * dz - hz * dx), rx = x - q.x, rz = z - q.z, f = rx * dx + rz * dz, reach = long * along + wide * across; if (f - reach < 1 && f + reach > 0 && Math.abs(rx * dz - rz * dx) < long * across + wide * along + W / 2 + (soft ? 0.5 : 0.3)) { fine = false; break; } }
      if (fine && blocks) for (const { a, b, top } of blocks.near(p.x, p.z, 1.5)) { if (top < c.y + 0.3) continue; const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * ex + (p.z - a[1]) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(p.x - a[0] - ex * t, p.z - a[1] - ez * t) < W / 2 + 0.12) { fine = false; break; } }
      q.x = p.x; q.z = p.z;
    }
    c.path = had; return fine;
  }

  /** Does the whole body, set on its two axles as `pose` does, keep off all that stands there? `clear` looks at the middle of the way only. `beside`: metres kept from the player while next to him. */
  sweeps(c, path, boxes, far, beside = 0) {
    const { L, W, axles } = this.kinds[c.name].k, [f, r] = axles.map((a) => L / 2 - a), mid = -r / (f - r), had = c.path, a = {}, b = {}, still = boxes.filter(([, , , v, , , soft]) => !soft && Math.abs(v) < 0.2); c.path = path; let fine = true;
    for (let d = 0; d < far && fine; d += 0.5) {
      this.ahead(c, d + f, a); this.ahead(c, d + r, b); const x = b.x + (a.x - b.x) * mid, z = b.z + (a.z - b.z) * mid, way = Math.atan2(b.x - a.x, b.z - a.z);
      for (const [ox, oz, yaw, , long, wide, , , mine] of still) { const s = Math.sin(yaw), k = Math.cos(yaw), dx = x - ox, dz = z - oz, along = Math.abs(Math.cos(way - yaw)), across = Math.abs(Math.sin(way - yaw)); if (Math.abs(dx * s + dz * k) < long + L / 2 * along + W / 2 * across + 0.05 && Math.abs(dx * k - dz * s) < wide + W / 2 * along + L / 2 * across + 0.1 || (beside && mine && Math.abs(dx * s + dz * k) < long + L / 2 + 0.5 && Math.abs(dx * k - dz * s) < wide + W / 2 + beside)) { fine = false; break; } }
    }
    c.path = had; return fine;
  }

  /** Round what stands in the lane: as little aside as will do, and over the other half of the road only when nobody comes. */
  round(c, boxes) {
    const b = c.front, { chase, lane } = c, { L } = this.kinds[c.name].k, half = L / 2, urgent = chase || c.fear > 0; if (!b || c.turn || b.v > (chase ? 2.5 : 0.2)) return;
    if (b.who ? !urgent || b.who.chase || (!chase && c.stuck < 0.6) : b.player && (chase || (b.car ? c.stuck < 1.5 : !(c.fear > 0) && c.irked < ROUNDS && c.stuck < 20))) return;   // who stands there on foot is told so first
    const first = 1.4, full = half + b.d - 0.5; let last = full + 2 * b.reach;
    // A rider who waits at a light, a crossing or a junction is a queue: nobody goes round him there, and elsewhere only with room to spare
    const cycle = b.cycle && !urgent, bar = !cycle ? Infinity : Math.min(lane.line.l - lane.hold, lane.stop?.[0] ?? Infinity, ...lane.cross.map((q) => q.s).filter((s) => s > c.s)) - 3;
    const wide = cycle ? boxes.map((o) => (o[8] ? o.with(5, o[5] + BESIDE - 0.3) : o)) : boxes;   // `clear` keeps the other 0.3
    // past the whole queue in one go
    if (urgent && b.who) { const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), row = boxes.map(([x, z, yaw, v, long]) => ({ f: (x - c.x) * fx + (z - c.z) * fz, r: Math.abs((z - c.z) * fx - (x - c.x) * fz), long, v })).filter((o) => o.r < 2 && o.v < 2.5 && o.f > 0).sort((p, q) => p.f - q.f); for (const o of row) if (o.f - o.long < last + 7) last = Math.max(last, o.f + o.long); }
    const end = last + L, slope = Math.min(14, full - first), left = lane.line.l - c.s, tight = c.stuck > PATIENT ? SQUEEZE : 0;
    for (let n = 1; n < 10; n++) for (const e of [-1, 1]) {
      const off = e * n * 0.4, side = e < 0 ? lane.left ?? lane.over : lane.right; if (Math.abs(off) > Math.max(cycle && lane.over ? 3 : tight, side ? ASIDE.lane : e < 0 ? ASIDE.over : ASIDE.edge) || slope < 0.75 * Math.sqrt(SHARP * Math.abs(off))) continue;
      const against = e < 0 && !lane.left && lane.over && off < -0.8, back = Math.max(6, Math.sqrt(SHARP * Math.abs(off))); if (c.s + end + back + half > bar) continue; if (against && !urgent && end + back > left) continue;
      if (against || (side && Math.abs(off) > 0.8)) {
        const time = (end + back) / Math.max(3.5, c.v * 0.7), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
        if (boxes.some(([x, z, yaw, v]) => { if (v < 0.5) return false; const rx = x - c.x, rz = z - c.z, f = rx * fx + rz * fz, r = rz * fx - rx * fz, to = -(Math.sin(yaw) * fx + Math.cos(yaw) * fz); if (r * e < 0.8 || r * e > 6) return false; return to < 0 ? f > -5 && f < end + back + v * time + 6 : f > -9 - Math.max(0, v - c.v) * 3 && f < 9; })) continue;
      }
      // the nose is ahead of the axle that steers: where it would touch, it turns out sooner
      const w = c.way; for (const sooner of urgent ? [0] : cycle ? [0, 0.8, 1.6, 2.4] : [0, 0.8, 1.6]) {
        const out = full - sooner, long = Math.min(slope, out - first); if (sooner && long < 0.6 * Math.sqrt(SHARP * Math.abs(off))) break;
        const path = [[w + out - long, 0], [w + out, off], [w + end, off], [w + end + back, 0]]; if (this.clear(c, path, wide, end + 1) && (urgent || this.sweeps(c, path, boxes, end + back, cycle ? BESIDE : 0))) { c.path = path; return; }
      }
    }
  }

  /** Where the player will be, second by second, if he goes on as he does now: turning, speeding up or braking. */
  foresee(player, dt) {
    const was = this.saw, v = player.v, turn = Math.atan2(Math.sin(player.yaw - (was?.yaw ?? player.yaw)), Math.cos(player.yaw - (was?.yaw ?? player.yaw))), k = Math.min(1, dt * 6), jumped = !was || Math.hypot(player.x - was.x, player.z - was.z) > 6;
    const saw = this.saw = { x: player.x, z: player.z, yaw: player.yaw, v, turns: jumped || !dt ? 0 : was.turns + (turn / dt - was.turns) * k, pulls: jumped || !dt ? 0 : was.pulls + ((v - was.v) / dt - was.pulls) * k }; this.comes = null;
    if (!(player.long > 0.5) || Math.abs(v) < 3) return;
    const list = []; let { x, z, yaw } = player, u = v; const step = 0.15; for (let t = 0; t <= FORESEES; t += step) { list.push({ t, x, z, yaw, v: u }); u = v > 0 ? Math.max(0, u + saw.pulls * step) : Math.min(0, u + saw.pulls * step); yaw += Math.max(-1.2, Math.min(1.2, saw.turns)) * step * Math.max(0, 1 - t); x -= Math.sin(yaw) * u * step; z -= Math.cos(yaw) * u * step; }
    this.comes = { list, long: player.long, wide: player.wide, x: player.x, z: player.z, y: player.y };
  }

  /** He tells the player off: `kind` 'crash' when he would be struck, 'wait' when the player stands in his way, 'wait_car' when it is his car. `how.level` says for which time he has waited in vain. `warns(car, kind, how)` is for the ear, and for whoever wants to shout. */
  warn(c, kind, near = false) {
    if (c.warned > this.time || (kind !== 'crash' && c.irked >= GIVES_UP)) return; c.warned = this.time + WARNS[0] + (WARNS[1] - WARNS[0]) * (kind === 'wait_car' ? (this.time * 7.31) % 1 : this.dice());   // what is said of a car left behind does not change how the others drive
    const level = kind === 'crash' ? 0 : (c.irked = (c.irked ?? 0) + 1);
    if (kind === 'crash') c.flashes = this.time + FLASH * 6; this.warns?.(c, kind, { level, horn: this.kinds[c.name].k.horn, ...(kind === 'crash' ? { long: near ? 1.1 : 0.55 + 0.4 * c.temper } : level > 2 ? { long: 0.9 + 0.5 * c.temper } : c.temper > 0.6 ? { long: 0.7 } : { long: 0.14, times: level > 1 ? 2 : 1 }) });
  }

  /** The first moment at which this car and the player would meet if it went on along `path` at `speed(t)` metres after t seconds: { t, x, z, yaw, v }, or null. */
  meets(c, path, way) {
    const { list, long, wide } = this.comes, { L, W } = this.kinds[c.name].k, had = c.path, p = {}, q = {}; c.path = path; let found = null;
    for (const o of list) {
      const d = way(o.t); this.ahead(c, d + 1, p); this.ahead(c, d - 1, q); const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2, l = Math.hypot(p.x - q.x, p.z - q.z) || 1, fx = (p.x - q.x) / l, fz = (p.z - q.z) / l, dx = o.x - x, dz = o.z - z, t = Math.abs(Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz), n = Math.abs(Math.sin(o.yaw) * fz - Math.cos(o.yaw) * fx);
      if (Math.abs(dx * fx + dz * fz) < L / 2 + long * t + wide * n + 0.4 && Math.abs(dx * fz - dz * fx) < W / 2 + long * n + wide * t + 0.35) { found = o; break; }
    }
    c.path = had; return found;
  }

  /** The player is about to run into this one: it brakes, goes aside, or gets out of the way before him, whatever does. Gives the speed it wants, or null. */
  dodge(c, dt, boxes) {
    const { comes } = this; if (!comes || c.chase || Math.hypot(comes.x - c.x, comes.z - c.z) > 75) { c.alarm = 0; return null; }
    if (c.dodges > 0) { c.dodges -= dt; if (c.dodge !== undefined && c.dodges > 0) return c.dodge; }
    const v = c.v, hit = this.meets(c, c.path, (t) => v * t); if (!hit) { c.alarm = Math.max(0, (c.alarm ?? 0) - dt); return null; }
    // he must see him: not through a house, nor what comes from behind until it is near
    const rx = comes.x - c.x, rz = comes.z - c.z, f = -(rx * Math.sin(c.yaw) + rz * Math.cos(c.yaw)); if ((f < -4 && hit.t > 1.4) || (this.cars.blocks?.free(c.x, c.z, comes.x, comes.z, (c.y ?? 0) + 1.45) ?? 1) < 0.97) return null;
    if ((c.alarm = (c.alarm ?? 0) + dt) < WAKES[0] + (WAKES[1] - WAKES[0]) * (1 - c.temper)) return null;
    this.warn(c, 'crash', hit.t < 1.1);
    const { L } = this.kinds[c.name].k, w = c.way, now = c.path ? this.off(c.path, w) : 0, brakes = (t) => (t > v / 7 ? v * v / 14 : v * t - 3.5 * t * t), hurries = (t) => v * t + 1.6 * t * t, does = (speed, path) => { if (path) c.path = path; c.dodge = speed; c.dodges = 0.35; c.alarm = 1; return speed; };
    const against = Math.cos(hit.yaw - c.yaw) * Math.sign(hit.v || 1) < -0.5, still = boxes.filter(([, , , , , , , , mine]) => !mine);
    if (!against && f > -4 && !this.meets(c, c.path, brakes)) return does(0);
    if (!against && c.why !== 1 && !this.meets(c, c.path, hurries)) return does(Math.min(17, v + 6));
    // aside: to the right first, as everybody does, unless he comes there
    if (v > 1.5) for (const n of SWERVES) for (const e of [1, -1]) {
      const off = now + e * n, slope = Math.max(4, v * 0.55, 0.7 * Math.sqrt(SHARP * n)), path = Object.assign([[w + 0.3, now], [w + 0.3 + slope, off], [w + slope + 14, off], [w + slope + 24, 0]], { dodges: true }); if (this.meets(c, path, brakes) && this.meets(c, path, (t) => v * t)) continue;
      if (this.clear(c, path, still, slope + 5)) return does(this.meets(c, path, brakes) ? v : v * 0.5, path);
    }
    return does(f > -4 ? 0 : Math.min(17, v + 6));
  }

  /** To the right, as far as there is room, to let a siren by. */
  pull(c, boxes) {
    const w = c.way, { L } = this.kinds[c.name].k;
    for (const off of c.gives.same ? PULLS : PULLS.slice(2)) { const slope = Math.max(5, 0.8 * Math.sqrt(SHARP * off)), path = Object.assign([[w + 0.5, 0], [w + 0.5 + slope, off], [w + 400, off]], { pull: true }); if (this.clear(c, path, boxes, slope + 1)) { c.path = path; return; } }
    if (c.gives.same) c.noside = this.time + 4;   // no room: on, also past a red light
  }

  /** Onto the lane beside, when it goes better there and there is a gap. */
  change(c) {
    if (c.call) return;
    const { lane, chase, front: b } = c, { L } = this.kinds[c.name].k; if (c.turn || c.holds.size || c.calm > 0 || !b || b.d > 26 || b.v > lane.v * (0.3 + 0.4 * c.temper) || c.s < 6 || lane.line.l - c.s < (chase ? 16 : 24)) return;
    const slope = Math.min(Math.max(10, c.v * 2.2), L / 2 + b.d - 1.9);
    for (const side of [lane.left, lane.right]) {
      if (!side || !side.lane.turns.length || slope < 0.75 * Math.sqrt(SHARP * Math.abs(side.off))) continue; const to = side.lane, { s, off } = to.line.beside(c.x, c.z); if (Math.abs(off) > 4.2 || to.line.l - s < 12 || (chase && !((chase.far.get(to) ?? 1e6) <= (chase.far.get(lane) ?? 1e6) + 30))) continue;
      if (this.all.some((o) => { if (o === c || !o.lane) return false; const d = o.turn ? (o.turn.to === to ? o.s - o.turn.line.l - s : null) : o.lane === to ? o.s - s : null; return d !== null && (d < 0 ? -d < L + 3 + Math.max(0, o.v - c.v) * 2.5 + o.v * 0.6 : d < b.d + 12 + L); })) continue;
      const w = c.way; c.lane = to; c.s = s; c.path = [[w + 1.4, off], [w + 1.4 + slope, 0]]; c.before = null; c.next = this.choose(to, c); c.more = []; c.halted = false; c.calm = CALM * (1.5 - c.temper); return;
    }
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

  /** Can nobody stand on this lane, between two junctions? */
  short(q) { return q.line.l - q.hold < SHORT && !q.stop; }

  /** The turns after the next one, up to a lane where one can stand. */
  plan(c) {
    let to = c.turn ? c.turn.to : c.next?.to; if (c.more[0]?.from !== to) c.more = []; if (c.more.length) to = c.more.at(-1).to;
    while (to && c.more.length < 6 && (!c.more.length || this.short(to))) { const t = this.choose(to, c); if (!t) break; c.more.push(t); to = t.to; }
  }

  /** May a car enter the junction? All it goes through before it can stand again must be empty, and nobody with more right may be near. It takes all of it or nothing. */
  enter(c, t, d, more = []) {
    if (t.held.has(c)) return true;
    this.block = null; const all = [t]; for (const o of more) { const { to } = all.at(-1); if (!this.short(to) || (to.k === 'round' && !to.small && all.length >= RING)) break; all.push(o); }   // who waited for a whole roundabout to be empty would never get in
    for (const [i, q] of all.entries()) if (!this.empty(c, q, i)) return false;
    if (d < 3 || c.v * c.v / (2 * BRAKE) > d - 2) for (const q of all) { q.held.add(c); c.holds.add(q); }
    return true;
  }
  /** `n`: which turn of those one takes in one go. */
  empty(c, t, n) {
    const { from } = t, gives = (o) => c.dare > 0 && c.past.has(o);
    // two ways on the same ground: one after the other
    if (t.to.tight) for (const o of this.all) if (o !== c && o.lane && (o.turn ? o.turn.to : o.lane) === t.to.tight && !gives(o)) { this.block = o; return false; }
    for (const o of t.cross) for (const h of o.held) if (h !== c && !gives(h)) { this.block = h; return false; }
    // no stopping in the middle of it: there must be room behind it
    const brief = this.short(t.to); for (const o of this.all) if (o !== c && o.lane && !o.turn && o.lane === t.to && (brief || o.s < 7.5) && o.v < 2 && !gives(o)) { this.block = o; return false; }
    if (!(c.fear > 0) && !(c.gives?.on && c.rush > 0) && c.waits < 12 - 6 * c.temper) for (const o of this.all) {
      if (o === c || !o.lane || o.turn || o.lane === from || !o.next || !t.cross.includes(o.next)) continue;
      const away = o.lane.line.l - o.s, red = o.lane.stop && this.light(o.lane) > 0; if (red || away > Math.max(9, o.v * 3)) continue;
      const mine = from.stop ? 9 : from.rank, his = o.lane.stop ? 9 : o.lane.rank;
      if (his > mine && (!n || o.v > 0.5)) return false;
      if (his !== mine || n) continue;
      // equal: who turns left waits for who does not, else the one from the right goes first
      const left = (q) => q.turn < -0.5; if (left(t) !== left(o.next)) { if (left(t)) return false; continue; }
      const side = (o.x - c.x) * Math.cos(c.yaw) - (o.z - c.z) * Math.sin(c.yaw); if (side > 2 && o.v > 0.5) return false;
    }
    return true;
  }

  /** `others`: { x, z, yaw, v, long, wide }: the player, and what he left in the road; `people`: those of the crowd. */
  drive(c, dt, others, people) {
    if (c.robbed) { c.v = c.stuck = 0; return; }   // somebody holds its door (src/play/carjack.js)
    if (c.chase?.hunt) { this.freely(c, dt, others, people); if (c.free) c.free.hunted = true; return; }
    if (c.free) { this.freely(c, dt, others, people); if (c.lane) this.leaves(c); return; }
    // behind somebody slow it does not wait until all stand
    c.held = c.chase && c.front?.who && c.front.d < 14 && c.v < 9 && !c.chase.halt && !c.chase.wants ? (c.held ?? 0) + dt : Math.max(0, (c.held ?? 0) - dt * 2);
    if (this.wails(c) && (c.stuck > LEAVES || c.held > LEAVES) && !c.path) { this.freely(c, dt, others, people); return; }
    const k = this.kinds[c.name].k, half = k.L / 2, { chase } = c, afraid = c.fear > 0, hot = afraid ? 1 : c.temper, bold = chase ? 1.9 : afraid ? 1.4 : 1, keep = GAP * (chase ? 0.6 : 1.35 - 0.7 * hot); c.rush -= dt; c.fear = Math.max(0, c.fear - dt); if (afraid) c.rush = Math.max(c.rush, 0.5);
    let go = (c.turn ? c.turn.v * bold : chase ? Math.min(28, Math.max(20, c.lane.v * 2.4)) : c.lane.v * (afraid ? 1.6 : c.gives?.on ? 1.35 : 1)) * c.eager, why = 0, by = null;
    const limit = (v, w) => { if (v < go) { go = v; why = w; } };
    if (!c.bus && !chase && c.next?.to.closedUntil>this.time && !c.holds.size && c.lane.line.l-c.s>6 && c.lane.turns.some(t=>!(t.to.closedUntil>this.time))) {
      c.next=this.choose(c.lane,c); c.more=[];
    }
    this.plan(c);
    passing(this,c,k,others,people);
    if (c.waitAt!=null) limit(this.within(c.waitAt-c.s),4);
    if (c.bus) limit(this.within(approach(c, dt)), 1);
    c.calm -= dt;
    if (c.path) {
      const pass=c.path.pass;
      if (c.way > c.path.at(-1)[0] + half) c.path = null;
      else if (pass) limit(pass.fallBack ? pass.followSpeed : pass.speed, pass.fallBack ? 4 : 0);
      else if (c.path.pull) { if (!c.gives || c.gives.on) c.path = [[c.way, this.off(c.path, c.way)], [c.way + 9, 0]]; }
      else if (c.path.length > 2 && !c.path.dodges) limit(chase ? 13 : afraid ? 9 : 6, 0);
    }
    // a siren: to the right and stand; who is met only goes slowly
    if (c.gives && !c.turn) { if (!c.gives.same) limit(5, 5); else if (!c.gives.on) limit(c.path?.pull && c.way > c.path[1][0] ? 0 : 4, 5); }
    if (!c.turn) {
      const left = c.lane.line.l - c.s, line = left - half - c.lane.hold;
      if (c.next) limit(Math.sqrt((c.next.v * bold) ** 2 + 2 * BRAKE * (chase ? 1.8 : 0.7) * Math.max(0, left - 1)), 0);
      // who stands at a red light keeps no junction
      const red = c.lane.stop && c.lane.stop[0] - c.s - half > -1.2 && this.light(c.lane) > 0 && !chase && !(c.rush > 0); if (red && c.next?.held.delete(c)) c.holds.delete(c.next);
      if (c.next && !chase && !red && left < 26 && left - half > -1 && !this.enter(c, c.next, line, c.more)) { limit(this.within(line - 0.3), 2); if (why === 2) by = this.block; }
      if (c.lane.give === 2 && !c.halted && !chase) { if (line < 1.2 && c.v < 0.3) c.halted = true; else if (left < 26) limit(Math.max(0.25, this.within(line - 0.5)), 2); }
    }
    // who comes with a siren takes the junction before he is there: the others stay out of it, and he only slows down for who is in it still and where others have the right
    if (chase && !c.turn && c.next) {
      const left = c.lane.line.l - c.s, line = left - half - c.lane.hold, all = [c.next]; for (const t of c.more) { if (!this.short(all.at(-1).to)) break; all.push(t); }
      if (chase.halt || c.v < 0.5) { for (const t of all) if (t.held.delete(c)) c.holds.delete(t); } else if (left < Math.max(12, c.v * CLAIMS)) for (const t of all) { t.held.add(c); c.holds.add(t); }
      if (left < 45 && c.next.cross.length) {
        const red = c.lane.stop && this.light(c.lane) > 0, inside = c.next.cross.flatMap((t) => [...t.held]).find((o) => o !== c && !o.chase && (o.turn || o.v > 1));
        if (red || inside) limit(Math.sqrt(BLIND ** 2 + 2 * BRAKE * Math.max(0, line)), 6); if (inside) limit(Math.max(2.5, this.within(line + 1)), 6);
      }
    }
    if (c.turn && c.more.length && !chase) {   // a junction right behind this one
      const to = c.turn.to, [then, ...rest] = c.more, left = c.turn.line.l - c.s + to.line.l, line = left - half - to.hold, red = to.stop && this.light(to) > 0 && !(c.rush > 0); limit(Math.sqrt(then.v ** 2 + 2 * BRAKE * 0.7 * Math.max(0, left - 1)), 0);
      if (!red && left < 26 && !this.enter(c, then, line, rest)) { limit(this.within(line - 0.3), 2); if (why === 2) by = this.block; }
    }
    if (chase?.halt) limit(0, 1); else if (chase?.wants && !c.turn && c.lane === chase.goal.lane && chase.goal.s > c.s - 3) limit(this.within(Math.max(0, chase.goal.s - c.s)), 1);
    // lights of this lane, and of the next one, which may stand right behind the turn
    const lamp = (lane, off) => { if (!lane.stop || chase || c.rush > 0) return; const d = off + lane.stop[0] - half, l = d > -1.2 && d < 45 ? this.light(lane) : 0; if (l === 2 || (l === 1 && d > c.v * c.v / (2 * BRAKE * (1.05 + 0.7 * hot)))) limit(this.within(d), 1); };
    if (c.turn) lamp(c.turn.to, c.turn.line.l - c.s); else { lamp(c.lane, -c.s); if (c.next) lamp(c.next.to, c.lane.line.l - c.s + c.next.line.l); }
    // people who cross, or want to
    // Test stopping distance only when first offering to yield.
    const offered = c.yields;
    c.yields = c.previousYields ?? new Set(); c.previousYields = offered;
    c.yields.clear();
    const zebra = (lane, off) => {
      for (const {s,zone} of lane.cross) {
        if (!(zone.on || zone.wait)) continue;
        const d = off + s - half - 2.8;
        if (d < -1.9 || d > 24) continue;
        if (!zone.on && ((lane.stop && s >= lane.stop[0] - 1) || chase || afraid || (!offered.has(zone) && d < c.v*c.v/(2*BRAKE)))) continue;
        c.yields.add(zone); limit(this.within(d),3);
      }
    };
    if (c.turn) zebra(c.turn.to, c.turn.line.l - c.s); else { zebra(c.lane, -c.s); if (c.next) zebra(c.next.to, c.lane.line.l - c.s + c.next.line.l); }
    // whatever stands or goes on the way
    let flinch = null, kept = false; const slips = c.polite > POLITE, far = Math.min(SIGHT, 14 + c.v * 2.2), close = []; c.front = null;
    for (const o of this.all) if (o !== c && o.lane && Math.hypot(o.x - c.x, o.z - c.z) < far + 5) if (!(c.dare > 0 && c.past.has(o))) close.push([o.x, o.z, o.yaw, o.v, this.kinds[o.name].k.L / 2, this.kinds[o.name].k.W / 2, 0, o]);
    others.forEach((o, i) => {
      if (Math.hypot(o.x - c.x, o.z - c.z) >= far + 5) return;
      const cycling = !c.path && o.long>.6 && o.long<1.2 && o.v>0 && Math.cos(o.yaw-c.yaw)>.97;
      close.push([o.x, o.z, o.yaw, o.v, o.long, o.wide+(cycling?1.38:0), 0, null, !i]);
    });
    for (const o of people) if (Math.abs(o.x - c.x) < far && Math.abs(o.z - c.z) < far) close.push([o.x, o.z, o.yaw, o.v, 0.25, 0.25, 1]);
    if (slips) for (const o of people) {   // slowly until the whole car is past him
      const rx = o.x - c.x, rz = o.z - c.z, f = -(rx * Math.sin(c.yaw) + rz * Math.cos(c.yaw)); if (Math.abs(f) < half + 0.6 && Math.abs(rx * Math.cos(c.yaw) - rz * Math.sin(c.yaw)) < k.W / 2 + 0.8) { kept = true; limit(SLIPS, 3); }
    }
    if (this.comes) { flinch = this.dodge(c, dt, close); if (flinch !== null && flinch < go) limit(flinch, 8); }
    if (close.length) {
      const boxes = close.slice();
      const p = {}, q = this.ahead(c, half, {});
      for (let d = half; d < half + far && close.length; d += 1) {
        this.ahead(c, d + 1, p); const l = Math.hypot(p.x - q.x, p.z - q.z); if (l < 1e-3) break; const dx = (p.x - q.x) / l, dz = (p.z - q.z) / l;
        for (let i = close.length - 1; i >= 0; i--) {
          const [x, z, yaw, v, long, wide, soft, who, mine] = close[i], had = go, hx = -Math.sin(yaw), hz = -Math.cos(yaw), rx = x - q.x, rz = z - q.z, along = Math.abs(hx * dx + hz * dz), across = Math.abs(hx * dz - hz * dx);
          const f = rx * dx + rz * dz, s = Math.abs(rx * dz - rz * dx), reach = long * along + wide * across, side = long * across + wide * along + k.W / 2 + (soft ? 0.2 : 0.12);
          if (f - reach > 1 || f + reach < 0 || s > side) continue;
          if (soft && Math.abs(v) < 0.2 && d - half + f < 4) { kept = true; if (slips && s > k.W / 2 + 0.28) { limit(SLIPS, 3); continue; } }
          const off = d - half + Math.max(0, f - reach), his = Math.max(0, v * (hx * dx + hz * dz)), still = !soft && Math.abs(v) < 0.2 && !c.path && (who ? (chase || afraid) && !who.chase : !(mine && chase)), away = off - (soft ? 1.2 : still ? ROOM : keep);
          if (!soft && !(c.front?.d <= off)) c.front = { d: off, v: his, who, reach, player: mine, car: !who && long > 1, cycle: mine && long > 0.6 && long < 1.2 };
          limit(away <= 0 ? (still && off > keep + 0.5 ? Math.min(c.v, 1) * (off > ROOM - 2 ? 1 : 0) : Math.min(his, Math.max(0, his + away))) : Math.sqrt(his * his + 2 * BRAKE * away), 4); if (go < had && why === 4) by = who || null; close.splice(i, 1);
        }
        q.x = p.x; q.z = p.z;
      }
      if (c.gives && !c.gives.on && !c.path && !c.turn) this.pull(c, boxes);
      if (!c.bus && c.front && !c.path && !c.considered) { this.change(c); if (!c.path) this.round(c, boxes); }
    }
    c.polite = kept && c.v < SLIPS + 0.3 ? (c.polite ?? 0) + dt : 0;
    if (chase) for (let o = by, n = 0; o && o !== c && n < 12; o = o.by, n++) if (!o.chase) o.rush = 2;   // who hears the siren behind him gets out of the way, also past a red light: the whole queue
    if (flinch !== null && flinch > go && why !== 4) go = flinch;   // out of his way, before he is there
    if (c.call) {
      const {goal,halt}=c.call;
      if (halt) limit(0,1);
      else if (!c.turn && c.lane===goal.lane) limit(this.within(goal.s-c.s),1);
      else if (c.turn?.to===goal.lane) limit(this.within(c.turn.line.l-c.s+goal.s),1);
      else if (c.next?.to===goal.lane) limit(this.within(c.lane.line.l-c.s+c.next.line.l+goal.s),1);
    }
    // behind a rider who stands at a red light one waits for the light, not for him
    c.lit = !!c.front?.cycle && !c.turn && !!c.lane.stop && c.lane.stop[0] - c.s - half > -1.2 && this.light(c.lane) > 0;
    if (c.v > 2) c.irked = 0;
    if ((c.front?.player || c.front?.car) && c.front.d < 9 && !c.chase && c.v < 0.5 && c.why !== 1 && !c.lit) { if ((c.behind = (c.behind ?? 0) + dt) > WAITS[1] + (WAITS[0] - WAITS[1]) * c.temper) { this.warn(c, c.front.car ? 'wait_car' : 'wait'); c.behind = 0; } } else c.behind = 0;
    const hard = why === 8 || why === 4 || why === 3 || chase ? 7.5 : 4.5; c.why = why; c.by = by; c.dare -= dt;
    if (c.stuck > 8 && c.by && this.ring(c)) { if (c.dare <= 0) c.past.clear(); c.past.add(c.by); c.dare = 5; }
    const previousSpeed = c.v;
    c.v = Math.max(0, go > c.v ? Math.min(go, c.v + (c.bus ? .62 : flinch > c.v ? 2.2 : chase ? 2.8 : afraid ? 1.7 : 0.8 + 0.4 * hot) * PULL * (1 - c.v / 26) * dt) : Math.max(go, c.v - hard * dt));
    if (c.bus && dt > 0) c.acceleration = THREE.MathUtils.damp(c.acceleration ?? 0, (c.v-previousSpeed)/dt, 5, dt);
    c.waits = c.v < 0.4 && why === 2 ? c.waits + dt : c.v > 2 ? 0 : c.waits; c.stuck = c.v < 0.2 && why !== 1 && !c.lit && !this.queued(c) ? c.stuck + dt : 0;
    c.s += c.v * dt; c.way += c.v * dt; c.rolled += c.v * dt;
    const long = (c.turn || c.lane).line.l; if (c.s > long && !this.on(c, long)) return;   // another lane perhaps than at the beginning
    this.leaves(c);
    this.pose(c, Math.min(1, dt * 12));
  }

  /** The lane that lies nearest, one that runs as the car does if there is any: { lane, s, off, d }. */
  under(c, most = 25) {
    let best = null, least = most; for (const q of this.near) { if (!q.p.some(([a, b]) => Math.abs(a - c.x) < q.line.l + 20 && Math.abs(b - c.z) < q.line.l + 20)) continue; const n = q.line.beside(c.x, c.z), a = q.line.at(n.s, {}), b = q.line.at(Math.min(q.line.l, n.s + 1), {}), o = b.x === a.x && b.z === a.z ? q.line.at(Math.max(0, n.s - 1), {}) : null, dx = o ? a.x - o.x : b.x - a.x, dz = o ? a.z - o.z : b.z - a.z, l = Math.hypot(dx, dz) || 1, d = Math.hypot(a.x - c.x, a.z - c.z), same = -(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / l, cost = d + (same < 0.3 ? 9 : 0); if (cost < least) { least = cost; best = { lane: q, ...n, d, same }; } }
    return best;
  }

  /** Metres from a place to the middle of the nearest lane or turn. */
  road(x, z) {
    if (this.paved !== this.near) { this.paved = this.near; this.stones = new Map(); for (const q of this.near) for (const { line } of [q, ...q.turns]) for (let d = 0; d <= line.l; d += 2) { const p = line.at(d, {}), k = Math.floor(p.x / 6) * 65536 + Math.floor(p.z / 6); if (!this.stones.has(k)) this.stones.set(k, []); this.stones.get(k).push(p); } }
    let best = 8; const i = Math.floor(x / 6), j = Math.floor(z / 6); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of this.stones.get((i + a) * 65536 + j + b) ?? []) best = Math.min(best, Math.hypot(p.x - x, p.z - z)); return best;
  }

  /** How far every junction is from a place by road, whichever way the street runs: Map node -> metres. Against the traffic counts for more. */
  anyway(x, z, most = 900) {
    if (!this.ends) { this.ends = new Map(); for (const q of this.lanes) for (const [n, o, k] of [[q.b, q.a, 1], [q.a, q.b, 1.35]]) { if (!this.ends.has(n)) this.ends.set(n, []); this.ends.get(n).push([o, q.line.l * k + 6]); } }
    let lane = null, s = 0, best = 60; for (const q of this.near) { const n = q.line.beside(x, z), a = q.line.at(n.s, {}), d = Math.hypot(a.x - x, a.z - z); if (d < best) { best = d; lane = q; s = n.s; } } if (!lane) return null;
    const far = new Map([[lane.a, s], [lane.b, lane.line.l - s]]), open = [lane.a, lane.b], done = new Set();
    while (open.length) { let i = 0; for (let j = 1; j < open.length; j++) if (far.get(open[j]) < far.get(open[i])) i = j; const [n] = open.splice(i, 1), d = far.get(n); if (done.has(n) || d > most) continue; done.add(n); for (const [o, l] of this.ends.get(n) ?? []) if (d + l < (far.get(o) ?? Infinity)) { far.set(o, d + l); open.push(o); } }
    return { far, lane, s };
  }

  /** The point some metres on along the shortest way by road to where `way` (of `anyway`) leads. */
  ways(c, way, lead) {
    const u = this.under(c, 40); if (!u) return null; let { lane, s } = u, left = lead;
    if (lane === way.lane || (lane.a === way.lane.b && lane.b === way.lane.a)) return null;
    const cost = (n) => way.far.get(n) ?? 1e6; let on = cost(lane.b) + lane.line.l - s <= cost(lane.a) + s;
    for (let n = 0; n < 8; n++) {
      const room = on ? lane.line.l - s : s; if (left <= room) return lane.line.at(on ? s + left : s - left, {}); left -= room; const node = on ? lane.b : lane.a; let best = null, least = cost(node) + 1;
      for (const q of this.near) for (const [m, o, ahead] of [[q.a, q.b, true], [q.b, q.a, false]]) if (m === node && q !== lane) { const d = cost(o) + q.line.l * (ahead ? 1 : 1.35); if (cost(o) < cost(node) && d < least + 30 && (!best || d < best.d)) best = { q, ahead, d }; }
      if (!best) return lane.line.at(on ? lane.line.l : 0, {}); lane = best.q; on = best.ahead; s = on ? 0 : lane.line.l;
    }
    return lane.line.at(s, {});
  }

  /** Drives without lanes: after somebody (`chase.hunt`: { x, z, yaw, v, long, wide, ram, cut }), or out of a queue, along its way but beside the lane. */
  freely(c, dt, others, people) {
    const { chase } = c, k = this.kinds[c.name].k, size = { L: k.L, W: k.W, base: k.axles[1] - k.axles[0] }, hunt = chase.hunt, boxes = [], fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    if (!c.free) { c.free = { look: 0, time: 0 }; c.path = c.front = null; } c.free.time += dt; c.why = 7; c.by = null; c.yields.clear();
    for (const o of this.all) if (o !== c && o.lane && Math.hypot(o.x - c.x, o.z - c.z) < 32) boxes.push([o.x, o.z, o.yaw, o.v, this.kinds[o.name].k.L / 2, this.kinds[o.name].k.W / 2, 0]);
    others.forEach((o, i) => { if (!(hunt && !i) && o.long > 0 && Math.hypot(o.x - c.x, o.z - c.z) < 32) boxes.push([o.x, o.z, o.yaw, o.v, o.long, o.wide, 0]); }); for (const o of people) if (Math.abs(o.x - c.x) < 24 && Math.abs(o.z - c.z) < 24) boxes.push([o.x, o.z, o.yaw, o.v, 0.25, 0.25, 1]);
    let to;
    if (chase.halt) to = { x: c.x + fx * 4, z: c.z + fz * 4, v: 0 };
    else if (hunt) {
      const hx = -Math.sin(hunt.yaw), hz = -Math.cos(hunt.yaw), d = Math.hypot(hunt.x - c.x, hunt.z - c.z), lead = Math.min(1.1, d / 25), behind = hunt.ram ? 0 : -(hunt.long + k.L / 2 + 2.5), ahead = hunt.cut && d < 30 ? 7 + hunt.v * 0.5 : behind;
      to = { x: hunt.x + hx * (hunt.v * lead + ahead), z: hunt.z + hz * (hunt.v * lead + ahead), v: Math.min(31, Math.max(9, Math.abs(hunt.v) + (d > 25 ? 9 : 5))) }; if (!hunt.ram && !hunt.cut) Object.assign(to, { keep: 1, along: hunt.v });
      // where houses stand between them: by road, also against the traffic
      if (d > 18 && this.cars.blocks?.free(c.x, c.z, hunt.x, hunt.z, (c.y ?? 0) + 1.6) < 0.97) { if ((c.free.route = (c.free.route ?? 0) - dt) < 0) { c.free.route = 0.6; c.free.way = this.anyway(hunt.x, hunt.z); } const p = c.free.way && this.ways(c, c.free.way, 14 + Math.abs(c.v) * 0.8); if (p) to = { ...p, v: 25 }; }
    } else { const p = this.ahead(c, 13 + Math.max(0, c.v) * 0.7, {}); to = { x: p.x, z: p.z, v: 14 }; }
    const stood = c.v; roam(c, size, to, { blocks: this.cars.blocks, ground: this.ground, road: (x, z) => this.road(x, z) }, boxes, dt);
    // it pushes the one it hunts, but does not go into him
    if (hunt) { const rx = hunt.x - c.x, rz = hunt.z - c.z, f = rx * fx + rz * fz, a = Math.abs(rx * fz - rz * fx), t = Math.abs(Math.cos(hunt.yaw - c.yaw)), n = Math.abs(Math.sin(hunt.yaw - c.yaw)), room = f - k.L / 2 - hunt.long * t - hunt.wide * n; if (f > 0 && a < k.W / 2 + hunt.wide * t + hunt.long * n - 0.1 && room < 0.05) { const his = hunt.v * (-Math.sin(hunt.yaw) * fx - Math.cos(hunt.yaw) * fz); c.v = Math.min(c.v, Math.max(0, his) + (hunt.ram ? RAMS : 0)); if (room < -0.15) { c.x += fx * room; c.z += fz * room; } } }
    this.cars.stand(c); c.stuck = Math.abs(c.v) < 0.2 && !chase.halt ? c.stuck + dt : 0;
    // where that is on the lanes, for all others and for the way back
    if (hunt) { if ((c.free.find = (c.free.find ?? 0) - dt) < 0) { c.free.find = 0.4; const u = this.under(c); if (u) { for (const t of c.holds) t.held.delete(c); c.holds.clear(); if (c.lane !== u.lane || c.turn) { c.turn = null; c.lane = u.lane; c.more = []; c.before = null; c.next = this.choose(u.lane, c); } c.s = u.s; } } return; }
    if (c.free.hunted) { c.free.hunted = false; const u = this.under(c); if (u) { c.turn = null; c.lane = u.lane; c.s = u.s; c.more = []; c.before = null; c.next = this.choose(u.lane, c); } }
    this.plan(c); const line = (c.turn || c.lane).line, n = line.beside(c.x, c.z); if (n.s > c.s - 6) c.s = Math.min(line.l + 0.01, n.s >= line.l - 0.6 ? line.l + 0.01 : n.s); if (c.s > line.l) this.on(c, line.l);
    const q = (c.turn || c.lane).line, m = q.beside(c.x, c.z), a = q.at(Math.max(0, m.s - 0.5), {}), b = q.at(Math.min(q.l, m.s + 0.5), {}), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, same = ((b.x - a.x) * fx + (b.z - a.z) * fz) / l;
    // back onto the lane, when nothing stands before it there
    if (c.free.time > 1.2 && c.v > 1 && same > 0.93 && Math.abs(m.off) < 1.6 && m.s > 0.5 && m.s < q.l - 0.5) {
      const p = {}; let free = true; for (let d = k.L / 2 + 1; d < 16 && free; d += 2) { this.ahead(c, d, p); free = !boxes.some(([x, z, , v, long, , soft]) => !soft && v < 2 && Math.hypot(x - p.x, z - p.z) < long + 0.6); }
      if (free) { c.s = m.s; c.path = [[c.way, m.off], [c.way + 9, 0]]; c.free = null; c.stuck = c.held = 0; }
    }
  }

  /** A junction is free again when the rear has left it. */
  leaves(c) { if (c.holds.size) for (const t of c.holds) if (t !== c.turn && t !== c.next && !c.more.includes(t) && (t.to !== c.lane || c.turn || c.s > this.kinds[c.name].k.L / 2 + 1.5)) { t.held.delete(c); c.holds.delete(t); } }

  /** Over the end of a lane or a turn onto what comes next; false when there is nothing. */
  on(c, l) {
    c.scanAt=0; c.waitAt=c.closure=null; c.considered=false;
    c.s -= l; c.before = c.turn || c.lane;
    if (c.turn) { c.lane = c.turn.to; c.turn = null; c.next = c.more[0]?.from === c.lane ? c.more.shift() : this.choose(c.lane, c); c.halted = false; } else if (c.next) { c.turn = c.next; c.turn.held.add(c); c.holds.add(c.turn); c.next = null; } else { this.gone(c); return false; }
    return true;
  }

  /** Moves the point `p` {x, z} out of the cars; returns the push direction, or null. */
  push(p, r) {
    let hit = null;
    for (const c of this.all) {
      if (!c.lane || Math.abs(c.x - p.x) > 7+r || Math.abs(c.z - p.z) > 7+r) continue;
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
      if (!c.bus && !c.call && (d > (c.chase ? CHASE : REACH) || (c.stuck > 25 && (d > 90 || !this.seen(c, camera))))) this.gone(c); else if (!c.turn) c.lane.busy = true;
    }
    for (let k = this.fresh ? MOST : 1; k > 0 && this.near.length; k--) {
      if (this.all.reduce((n, c) => n + (c.lane && !c.chase ? 1 : 0), 0) >= this.want) break;
      let c = this.all.find((o) => !o.lane); if (!c) this.all.push(c = { lane: null });
      this.come(c, camera, this.fresh);
    }
    this.fresh = false;
    this.foresee(player, dt); this.hear(); for (const c of this.all) if (c.lane) { this.drive(c, dt, [player, ...still], people); if (c.lane) indicate(this, c); }
    this.draw(camera);
    this.riders?.update(dt,camera);
  }

  draw({ position: eye } = { position: { x: 0, y: 0, z: 0 } }) {
    const m = new THREE.Matrix4(), one = new THREE.Matrix4();
    this.rows.begin(); this.beams.count = 0; this.lamps.begin();
    for (const c of this.all) {
      if (!c.lane || c.robbed) continue;
      if (lit(c, this.time)) { const { k } = this.kinds[c.name]; if (k.corners) this.lamps.add(c.tells, this.cars.place(c, m), k.corners, Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z)); }
      if (c.bus) { c.bus.model?.draw(c); continue; }
      const { k } = this.kinds[c.name]; Rows.level(c, Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z));
      if (!this.rows.add(c, this.cars.place(c, m), c.rolled, c.steer)) continue;
      if (c.flashes > this.time && Math.floor((c.flashes - this.time) / FLASH) % 2) for (const q of [-1, 1]) if (this.beams.count < 16) this.beams.setMatrixAt(this.beams.count++, one.makeTranslation(q * k.W * 0.37, k.H * 0.46, -k.L / 2 - 0.02).premultiply(m));
    }
    this.beams.visible = this.beams.count > 0; this.beams.instanceMatrix.needsUpdate = true;
    this.lamps.sent(); this.rows.sent();
  }
}

export const loadRoads = async () => (await fetch(`${import.meta.env.BASE_URL}cars/roads.json`)).json();
