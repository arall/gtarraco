import * as THREE from 'three';
import { Door, opening, seat } from '../street/door.js';
import { drives, ducks, grabs } from '../street/scuffle.js';

/**
 * Into a car that stands there and out of one, through the driver's door: he goes to it (`reach`), opens it (`open`) and gets in (`enter`), or gets out (`out`), and the door falls shut
 * behind him while he walks on. It is a scene of carjack.js, which holds it in `act`, so that whatever ends that one ends this one. Where the door cannot be reached there is no scene.
 * All numbers are guessed.
 */
const RUNS = 4.2, LATE = 4.5, ROOM = 0.24;             // m/s to the door; seconds after which he is simply in; metres he needs about him
const OPENS = 0.4, ENTERS = 0.8, LEAVES = 0.85, SHUTS = 0.26;   // seconds
const soft = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); }, mix = (a, b, t) => a + (b - a) * t, round = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export class Parked {
  constructor(jack) { Object.assign(this, { jack, shutting: null }); }

  /** Is there room for him there, in the space of the car? */
  free(c, x, z) { const p = this.jack.at(c, x, z), q = { ...p }; this.jack.blocks.push(q, ROOM, this.jack.ground.at(p.x, p.z)); return Math.hypot(q.x - p.x, q.z - p.z) < 0.08; }
  /** Nothing in the way along these places. */
  open(c, way) { return way.slice(1).every((b, i) => { const a = way[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25); return Array.from({ length: n }, (_, j) => (j + 1) / n).every((t) => this.free(c, mix(a.x, b.x, t), mix(a.z, b.z, t))); }); }

  /** The places he passes to the door, round the nose or the tail if need be; null when he cannot get there. */
  way(c) {
    const { jack } = this, { me, cars } = jack, k = cars.kinds[c.name], b = jack.beside(c), s = Math.sin(c.yaw), q = Math.cos(c.yaw), dx = me.x - c.x, dz = me.z - c.z, from = { x: dx * q - dz * s, z: dx * s + dz * q };
    if (from.x < -k.W / 2 - 0.2) return this.open(c, [from, b]) ? [b] : null;
    const round_ = (way) => { const z = way * (k.L / 2 + 0.5); return [{ x: Math.max(from.x, Math.abs(from.z) < k.L / 2 + 0.3 ? k.W / 2 + 0.4 : from.x), z }, { x: b.x, z }, b]; }, near = Math.sign(from.z || 1);
    return [near, -near].map(round_).find((w) => this.open(c, [from, ...w])) ?? null;
  }

  /** Towards this parked car; false when there can be no scene. */
  begin(c) {
    if (this.jack.act) return false; this.shut(); const way = this.way(c); if (!way) return false;
    this.jack.act = { parked: true, c, way, phase: 'reach', t: 0, still: false, kept: !!c.group, own: null, door: null }; return true;
  }
  /** Out of the car he has driven, which stands there with its own skin; he sits at the wheel. */
  out(c) { this.shut(); const k = c.kind; this.jack.act = { parked: true, c, k, phase: 'out', t: 0, own: c, door: this.jack.door(c) }; }
  /** Could he get out on the driver's side? */
  lets(c) { const b = this.jack.beside(c); return !this.jack.act && this.free(c, b.x, b.z); }

  next(phase) { const { act, me } = this.jack; Object.assign(act, { phase, t: 0, start: { x: me.x, z: me.z, yaw: me.yaw } }); }

  walk(dt, goes) {
    const { jack } = this, { act: a, me, ground } = jack; a.t += dt;
    if (a.phase === 'reach' || a.phase === 'open') { if (!jack.cars.all.includes(a.c)) { this.stop(); return; } if (!goes) a.still = true; else if (a.still) { this.stop(); return; } }   // he would rather go elsewhere
    this[`${a.phase}s`](a, dt); if (jack.act === a) me.y += (ground.top(me.x, me.z) - me.y) * Math.min(1, dt * 18);
  }

  reachs(a, dt) {
    const { jack } = this, { me, cars } = jack, { c, way } = a;
    if (a.t > LATE) { this.seated(a); return; }
    // its own skin and then its door, one a frame: together they take a frame
    if (!c.group) { a.raised = true; cars.raise(c); } else a.door ??= jack.door(c);
    const p = jack.at(c, way[0].x, way[0].z), l = Math.hypot(p.x - me.x, p.z - me.z), step = Math.min(l, RUNS * dt);
    if (l > 0.06) { me.yaw = round(me.yaw, Math.atan2(me.x - p.x, me.z - p.z), Math.min(1, dt * 14)); me.x += (p.x - me.x) / l * step; me.z += (p.z - me.z) / l * step; me.v = Math.min(RUNS, step / Math.max(dt, 1e-3)); return; }
    if (way.length > 1) { way.shift(); return; }
    me.v = 0; if (!a.door) return; a.own = c; a.k = c.kind; this.next('open');
  }

  opens(a) {
    const { me, heard } = this.jack; me.v = 0; me.yaw = round(me.yaw, a.c.yaw - Math.PI / 2 + 0.45, soft(a.t / 0.2));
    if (a.t > 0.14 && !a.heard) { a.heard = true; heard('open', 0.3, me.x, me.z); }
    a.door.swing(soft((a.t - 0.14) / (OPENS - 0.14))); if (a.t >= OPENS) this.next('enter');
  }

  /** From beside the car to the seat, `t` 0 to 1, round the edge of the door. */
  between(a, t) {
    const { jack } = this, { c, k } = a, s = seat(k), b = jack.beside(c), w = opening(k), from = jack.at(c, b.x, b.z), to = jack.at(c, s.x, s.z), q = jack.at(c, mix(b.x, s.x, 0.35), w.from * 0.35 + w.to * 0.65), e = soft(t), u = 1 - e;
    jack.me.x = u * u * from.x + 2 * u * e * q.x + e * e * to.x; jack.me.z = u * u * from.z + 2 * u * e * q.z + e * e * to.z; jack.me.v = 0;
  }

  enters(a) {
    const { me, heard } = this.jack, { c } = a; this.between(a, a.t / ENTERS); me.yaw = round(a.start.yaw, c.yaw, soft((a.t - 0.15) / (ENTERS - 0.2)));
    if (a.t < ENTERS) return; if (!a.shut) { a.shut = true; heard('shut', 0.45, c.x, c.z, SHUTS * 0.6); }
    a.door.swing(1 - soft((a.t - ENTERS) / SHUTS)); if (a.t >= ENTERS + SHUTS) this.seated(a);
  }
  seated(a) { a.door?.end(); this.jack.act = null; this.jack.board(a.c); }

  outs(a) {
    const { me, heard } = this.jack, { c } = a, t = (a.t - 0.2) / (LEAVES - 0.2); if (!a.heard) { a.heard = true; heard('open', 0.3, c.x, c.z); }
    a.door.swing(soft(a.t / 0.38)); this.between(a, 1 - Math.max(0, t)); me.yaw = round(c.yaw, c.yaw + 0.5, soft(t));
    if (a.t < LEAVES) return; this.jack.act = null; this.shutting = { c, door: a.door, t: 0 };
  }

  /** The door behind him. */
  update(dt) {
    const q = this.shutting; if (!q) return; if (!q.t) this.jack.heard('shut', 0.45, q.c.x, q.c.z, SHUTS * 0.6); q.t += dt;
    if (q.c.group) q.door.swing(1 - soft(q.t / SHUTS)); if (q.t >= SHUTS) this.shut();
  }
  shut() { const q = this.shutting; if (!q) return; this.shutting = null; if (q.c.group) q.door.end(); if (this.jack.cars.all.includes(q.c)) this.jack.cars.rest(q.c); }

  /** Ends it where it is: the car stands as before. */
  stop() {
    const { jack } = this, a = jack.act; jack.act = null; jack.me.v = 0; a.door?.end();
    if ((a.raised || a.phase === 'out') && a.c.group && jack.cars.all.includes(a.c)) jack.cars.rest(a.c);
  }
  cancel() { if (['reach', 'open'].includes(this.jack.act.phase)) this.stop(); }

  /** The player's body. */
  pose() {
    const { act: a, walker: w, me, ground } = this.jack; if (!w || !a.own) return; const { c, k } = a, { group } = w, P = new THREE.Vector3(), way = opening(k), high = k.belt(k.doors[1]) - 0.1;
    if (a.phase === 'open') {
      const handle = a.t > 0.14 ? a.door.hinge.localToWorld(P.set(-0.05, high, way.to - way.from - 0.12)) : c.group.localToWorld(P.set(-k.W / 2 - 0.03, high, way.to - 0.14));
      grabs(w, 'l', handle, soft(a.t / 0.12) * (1 - soft((a.t - OPENS + 0.12) / 0.12))); return;
    }
    const t = a.phase === 'enter' ? a.t / ENTERS : 1 - Math.max(0, (a.t - 0.2) / (LEAVES - 0.2)), s = seat(k), floor = c.y + k.sill + 0.02, sits = soft(t * 1.7 - 0.6);
    group.position.y = mix(ground.top(me.x, me.z), floor, soft(t * 1.5 - 0.3)); w.move(t < 0.45 ? 1.2 : 0, 0); ducks(w, Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 0.95); drives(w, sits, s.y - k.sill - 0.02);
    if (a.shut) grabs(w, 'l', a.door.hinge.localToWorld(P.set(0.09, high + 0.02, 0.62)), 0.85);
  }
}
