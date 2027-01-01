import * as THREE from 'three';
import { random } from '../city/buildings.js';
import { Door, opening, seat } from '../street/door.js';
import { enters } from '../street/fright.js';
import { Parked } from './parked.js';
import { dragged, drives, ducks, grabs, hauls, points, telephones, threatens, yields } from '../street/scuffle.js';

/**
 * Taking a car of the traffic from who drives it. The player goes to the driver's door (`reach`), opens it (`open`), gets the driver out (`pull`) and himself in (`enter`).
 * Until the driver is out the car stays one of the traffic, only held (`robbed`), so that all goes on as before when it comes to nothing.
 * Then it leaves its lane for good, and the driver is one of the people of the street. What he does goes by his temper. All numbers are guessed.
 */
const NEAR = 3.4, SLOW = 2.2, STOPS = 1.2;                 // metres to a car that is offered; m/s it goes at most; m/s at which the door can be opened
const RUNS = 3.6, LATE = 5, LOST = 6;                      // m/s to the door; seconds, and metres, after which one gives up
const ASIDE = 0.46;                                        // metres beside the car where one stands
const OPENS = 0.6, ENTERS = 0.9, SHUTS = 0.28;             // seconds
const PULLS = { timid: 1.15, normal: 1.1, hot: 2.3 };      // seconds until he is out
const AWAY = { timid: 0.35, normal: 0.2, hot: 0.12 }, WAKES = 0.35;   // how often one drives off before the door is open, if there is room; seconds until he does
const LIES = [2.2, 1.6], STANDS = 1.3, FLEES = 14;         // seconds he lies, and more by chance; that he stands with his hands up; that he runs away
const CHASE = { lasts: 7, v: 4.7, far: 32, again: 3.4 };   // seconds he runs after his car, m/s, metres at which he lets it go; seconds until he shouts again
const SCARES = 13, SHOUTS = 24, HORNS = 0.6;               // metres round it from which people run; from which one shouts; how often who waits behind sounds his horn

const soft = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); }, mix = (a, b, t) => a + (b - a) * t, round = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export const mood = (temper) => (temper < 0.25 ? 'timid' : temper > 0.75 ? 'hot' : 'normal');

export class Carjack {
  /**
   * `board(car)` puts the player into a car of his own; `report(victim)` tells the police; `heard(kind, strength, x, z)` is for the ear; `fails()` when the car got away;
   * `robbed(card)`: who will remember it.
   */
  constructor(own) { Object.assign(this, { door: (c) => new Door(c), heard() {}, fails() {}, robbed() {} }, own, { act: null, people: [], dice: random(4811), time: 0, parked: new Parked(this) }); }

  get on() { return !!this.act; }

  /** A place in the space of a car, in the town. */
  at(c, x, z) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return { x: c.x + x * k + z * s, z: c.z - x * s + z * k }; }
  /** Where one stands at the door, in the space of the car. */
  beside(c) { const k = this.cars.kinds[c.name]; return { x: -k.W / 2 - ASIDE, z: opening(k).to + 0.1 }; }

  /** The nearest car that could be taken now, or null. Not buses, nor those on duty. */
  near() {
    const { me, traffic, cars, blocks } = this; if (this.act || me.mode !== 'foot' || me.low) return null; let best = null, most = NEAR;
    for (const c of traffic.all) {
      if (!c.lane || c.bus || c.chase || c.call || c.free || Math.abs(c.v) > SLOW || !cars.civil.has(c.name)) continue;
      const d = Math.hypot(c.x - me.x, c.z - me.z); if (d >= most || Math.abs((c.y ?? me.y) - me.y) > 1.2) continue;
      const b = this.beside(c), p = this.at(c, b.x, b.z); if (blocks.free(c.x, c.z, p.x, p.z, (c.y ?? 0) + 0.31) < 1) continue;
      const room = { ...p }; blocks.push(room, 0.24, this.ground.at(p.x, p.z)); if (Math.hypot(room.x - p.x, room.z - p.z) > 0.08) continue;   // no room to stand at the door
      most = d; best = c;
    }
    return best;
  }

  /** Somebody of the quarter who fits what was already heard of this driver: his temper, and man or woman if he has shouted. */
  driver(c) {
    const kind = mood(c.temper), sex = c.throat === undefined ? null : c.throat < 0.55 ? 'man' : 'woman'; let card = c.card ?? null;
    for (let i = 0; i < 40 && !c.card; i++) { const q = this.crowd.meet(c.x, c.z, this.dice()); card ??= q; if (q.temper === kind && (!sex || q.sex === sex)) { card = q; break; } }
    const o = this.extras.get({ ...card.look, bag: '', hat: false }, card); if (!o) return null;
    o.walker.group.visible = false; return Object.assign(o, this.crowd.fresh(card.look), { x: c.x, z: c.z, y: c.y, yaw: c.yaw, v: 0, temper: c.temper, mood: kind });
  }

  begin(c) {
    if (this.act || !c?.lane) return false; const o = this.driver(c); if (!o) return false; this.cries?.same(c, o);
    this.act = { c, o, phase: 'reach', t: 0, still: false, runs: this.dice() < AWAY[o.mood], own: null, door: null, start: null, told: false };
    this.cries?.ahead(['order', 'effort'], this.me, 'player'); this.cries?.ahead([o.mood === 'timid' ? 'plead' : 'pulled', 'robbed', 'calls'], o, 'driver'); return true;
  }

  /** Breaks it off; the driver, if he still sits there, drives away. */
  stop() {
    const a = this.act; if (!a) return; if (a.parked) { this.parked.stop(); return; } this.act = null; const { c, o } = a, own = a.own ?? a.ready, door = a.door ?? a.hung; door?.end(); this.me.v = 0;
    if (a.out) { if (!a.told) this.report(o); return; }
    this.extras.free(o); if (own) this.cars.fold(own); if (c.robbed === a) { c.robbed = null; if (c.lane) this.scares(c); }
  }
  /** He may still think better of it: until the driver is out. */
  cancel() { if (this.act?.parked) this.parked.cancel(); else if (this.act && !this.act.out) this.stop(); }
  scares(c) { c.fear = 9; c.from = { x: this.me.x, z: this.me.z }; }

  next(phase) { Object.assign(this.act, { phase, t: 0, start: { x: this.me.x, z: this.me.z, yaw: this.me.yaw } }); }

  /** The player's part, instead of walking; `goes`: he pushes a key to go somewhere. */
  walk(dt, goes) {
    if (this.act.parked) { this.parked.walk(dt, goes); return; }
    const a = this.act, { me } = this, { c, o } = a; a.t += dt;
    if (!a.out) { if (!c.lane || (a.own && c.robbed !== a)) { this.stop(); return; } if (!goes) a.still = true; else if (a.still) { this.stop(); return; } }
    this[a.phase](a, dt, c, o); if (this.act === a) me.y += (this.ground.top(me.x, me.z) - me.y) * Math.min(1, dt * 18);
  }

  reach(a, dt, c, o) {
    const { me } = this, k = this.cars.kinds[c.name], b = this.beside(c), s = Math.sin(c.yaw), q = Math.cos(c.yaw), dx = me.x - c.x, dz = me.z - c.z, x = dx * q - dz * s, z = dx * s + dz * q;
    if (a.t > LATE || Math.hypot(dx, dz) > LOST) { this.stop(); this.fails(); return; }
    if (a.runs && a.t > WAKES && !(c.front?.d < 7)) { a.runs = false; this.scares(c); }
    // round the nose or the tail, whichever is nearer, when he comes from the other side
    let to = b; const end = Math.sign(z || 1) * (k.L / 2 + 0.55); if (x > -k.W / 2 - 0.2) to = Math.abs(z) < k.L / 2 + 0.35 ? { x, z: end + Math.sign(end) * 0.05 } : { x: b.x - 0.1, z: end };
    const p = this.at(c, to.x, to.z), l = Math.hypot(p.x - me.x, p.z - me.z), there = to === b && l < 0.12;
    if (!there) { const step = Math.min(l, RUNS * dt + (to === b ? Math.abs(c.v) * dt : 0)), g = { x: me.x + (p.x - me.x) / l * step, z: me.z + (p.z - me.z) / l * step }; if (this.blocks.push(g, 0.24, this.ground.at(g.x, g.z)) && a.t > 1.5 && Math.hypot(g.x - me.x, g.z - me.z) < step * 0.2) { this.stop(); return; } me.yaw = round(me.yaw, Math.atan2(me.x - p.x, me.z - p.z), Math.min(1, dt * 12)); me.x = g.x; me.z = g.z; me.v = Math.min(RUNS, l / Math.max(dt, 1e-3)); this.ahead(a, c); return; }
    me.v = 0; if (c.v > STOPS) return;
    // from here on the car stands
    while (!this.ahead(a, c)); c.robbed = a; c.v = 0; const { x: X, y, z: Z, yaw, pitch, roll } = c; a.own = Object.assign(a.ready, { x: X, y, z: Z, yaw, pitch, roll }); this.cars.pose(a.own); a.own.group.visible = true;
    for (const w of a.own.wheels) if (w.front) w.hub.rotation.y = c.steer ?? 0; a.own.group.updateMatrixWorld(true);
    a.door = a.hung; a.k = k; o.walker.group.visible = true; this.cries?.cry('order', 'order', 'player', me, { loud: 0.9 }); this.next('open');
  }

  /** The skin and then the door of the car that will stand there, out of sight, one a frame while he walks up: together they take a frame. True when both are made. */
  ahead(a, c) {
    if (!a.ready) { const { name, year, colour, code, x, y, z, yaw, pitch, roll } = c; a.ready = this.cars.raise({ name, year, colour, code, x, y, z, yaw, pitch, roll, edges: [] }); a.ready.group.visible = false; return false; }
    if (!a.hung) a.hung = this.door(a.ready);
    return true;
  }

  open(a) {
    const { me } = this; me.v = 0; this.stand(a, 0); if (a.t > 0.24 && !a.opened) { a.opened = true; this.heard('open', 0.5, me.x, me.z); this.shock(a); }
    a.door.swing(soft((a.t - 0.24) / (OPENS - 0.24))); if (a.t < OPENS) return;
    this.cries?.cry('robbed', a.o.mood === 'timid' ? 'plead' : 'pulled', 'driver', a.o, { sex: a.o.card.sex, loud: 0.95 }); this.next('pull');
  }

  /** At the door, looking in; `back` metres from it. */
  stand(a, back) { const { me } = this, b = this.beside(a.own), p = this.at(a.own, b.x - back * 0.5, b.z + back * 1.5), k = soft(a.t / 0.2); me.x = mix(me.x, p.x, k); me.z = mix(me.z, p.z, k); me.yaw = round(me.yaw, a.own.yaw - Math.PI / 2 + 0.45, k); }

  /** How far out he is: who resists is pulled back and forth first. */
  drawn(a) { const T = PULLS[a.o.mood], t = a.t; if (a.o.mood !== 'hot') return soft(t / T); const holds = T - 0.85; return t < holds ? 0.13 + 0.12 * Math.sin(t * 7.5) * Math.min(1, t * 3) - 0.13 * Math.exp(-t * 5) : mix(0.13, 1, soft((t - holds) / 0.85)); }

  pull(a) {
    const { me, dice } = this, { o, own, c } = a; me.v = 0; this.stand(a, o.mood === 'timid' ? 0.35 * soft(a.t * 2) : 0.3 * this.drawn(a));
    if (o.mood !== 'timid' && !a.strains && a.t > 0.3) { a.strains = true; this.cries?.cry('effort', 'effort', 'player', me, { loud: 0.7 }); }
    if (a.t < PULLS[o.mood]) return;
    // the lane is free again; the car is one that was left in the road
    a.out = true; c.robbed = null; this.traffic.gone(c); own.left = own.taken = true; this.cars.all.push(own); this.cars.stop(own); this.robbed(o.card);
    const left = own.yaw + Math.PI / 2;
    if (o.mood === 'normal') { Object.assign(o, { fallen: LIES[0] + LIES[1] * dice(), time: 0, v: 1.7, way: left + 0.35 }); this.joins(o); } else { o.part = o.mood === 'hot' ? 'chase' : 'up'; o.t = 0; this.people.push(o); }
    this.next('enter');
  }

  enter(a, dt) {
    const { me } = this, { own } = a, s = seat(a.k), p = this.at(own, s.x, s.z), k = soft(a.t / ENTERS), q = this.at(own, mix(this.beside(own).x, s.x, 0.35), opening(a.k).from * 0.35 + opening(a.k).to * 0.65), u = 1 - k;
    me.x = u * u * a.start.x + 2 * u * k * q.x + k * k * p.x; me.z = u * u * a.start.z + 2 * u * k * q.z + k * k * p.z; me.yaw = round(a.start.yaw, own.yaw, soft((a.t - 0.2) / (ENTERS - 0.25))); me.v = 0;
    if (a.t < ENTERS) return; if (!a.shut) { a.shut = true; this.heard('shut', 0.55, own.x, own.z, SHUTS * 0.6); }
    a.door.swing(1 - soft((a.t - ENTERS) / SHUTS)); if (a.t < ENTERS + SHUTS) return;
    a.door.end(); this.act = null; own.left = false; this.board(own); a.told = true; this.report(a.o);
  }

  /** Those about: some run, one shouts, who waits behind sounds his horn. */
  shock(a) {
    const { crowd, traffic, me, blocks } = this, seen = crowd.all.filter((p) => p.walker.group.visible && !p.fallen).map((p) => [Math.hypot(p.x - me.x, p.z - me.z), p]).filter(([d, p]) => d < SHOUTS && blocks.free(p.x, p.z, me.x, me.z, me.y + 1.6) === 1).sort((p, q) => p[0] - q[0]);
    crowd.scare(me.x, me.z, SCARES); if (seen.length) this.shouts = { o: seen[Math.floor(this.dice() * Math.min(3, seen.length))][1], at: this.time + 1.6 };
    for (const o of traffic.all) if (o.lane && !o.bus && !o.chase && o.by === a.c && this.dice() < HORNS) traffic.warn(o, 'wait');
  }

  /** From now on the crowd moves him. */
  joins(o) { this.crowd.apart.delete(o.card.id); o.part = null; o.robbed = true; if (!enters(this.crowd, o, 90)) this.extras.free(o); }

  /** Everybody but the player, before the crowd moves; `player` as the crowd knows him. */
  update(dt, player, camera) {
    this.time += dt; this.parked.update(dt); const { act: a, shouts } = this;
    if (shouts && this.time > shouts.at) { this.shouts = null; if (!shouts.o.fallen) this.cries?.cry('theft', 'theft', 'walker', shouts.o, { sex: shouts.o.card?.sex }); }
    if (a?.own && !a.out && !a.parked) { if (!a.c.lane || a.c.robbed !== a) this.stop(); else this.seated(a, dt, camera); }
    this.people = this.people.filter((o) => this.mind(o, dt, player, camera));
  }

  show(o, dt, camera) { const { group } = o.walker, d = Math.hypot(o.x - camera.position.x, o.z - camera.position.z); group.visible = true; group.position.set(o.x, o.y, o.z); group.rotation.set(0, o.yaw, 0, 'YXZ'); o.walker.detail(d > 16, d < 32, d); o.walker.move(o.v, dt); }

  /** The driver at the wheel, and on his way out. */
  seated(a, dt, camera) {
    const { o, own, k } = a, s = seat(k), w = opening(k), timid = o.mood === 'timid', out = a.phase === 'pull' ? this.drawn(a) : 0, floor = own.y + k.sill + 0.02;
    const p = this.at(own, mix(s.x, -k.W / 2 - 1, out), mix(s.z, mix(w.from, w.to, 0.82), soft(out * 1.6))); o.x = p.x; o.z = p.z; o.y = mix(floor, this.ground.top(p.x, p.z), soft(out * 1.5 - 0.4)); o.yaw = own.yaw + Math.PI / 2 * soft(out * 1.7) + (o.mood === 'normal' ? Math.PI * soft(out * 2.5 - 1.5) : 0);   // who is thrown down turns, and falls on his back with his head away from the car
    o.v = 0;
    this.show(o, dt, camera); const { walker } = o, bow = Math.sin(Math.PI * Math.min(1, out)), sits = 1 - soft(out * 1.8 - 0.1);
    if (timid) { ducks(walker, bow); yields(walker, a.phase === 'pull' ? soft(a.t * 3) * (1 - 0.6 * bow) : 0, this.time); } else dragged(walker, soft(out * 3), this.time);
    drives(walker, sits, s.y - k.sill - 0.02); if (timid && a.phase === 'pull') yields(walker, sits * soft(a.t * 3) * 0.8, this.time);
  }

  mind(o, dt, player, camera) {
    if (!o.fallen) this.crowd.struck(o, player); if (o.fallen) { this.joins(o); return false; } o.t += dt;
    const dx = player.x - o.x, dz = player.z - o.z, d = Math.hypot(dx, dz) || 1, chases = o.part === 'chase'; let want = 0;
    if (chases) {
      if (!o.shouted && o.t > 0.5) { o.shouted = true; this.cries?.cry('robbed', 'robbed', 'driver', o, { sex: o.card.sex }); } else if (o.shouted && !o.twice && o.t > CHASE.again) { o.twice = true; this.cries?.cry('robbed', 'robbed', 'driver', o, { sex: o.card.sex }); }
      if (o.phones || o.t > CHASE.lasts || d > CHASE.far) { this.joins(o); return false; }
      want = o.t < 0.35 ? 0 : d < player.wide + 0.9 ? 0 : CHASE.v * (o.walker.look.age > 65 ? 0.5 : 1);
    } else if (o.t > STANDS) { o.dread = { x: player.x, z: player.z, wait: 0, left: FLEES, v: 4.3, turned: false }; this.joins(o); return false; }
    o.yaw = round(o.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 7)); o.v += (want - o.v) * Math.min(1, dt * 5);
    const back = chases ? 0 : 0.7 * (1 - soft(o.t / 0.9)), p = { x: o.x - Math.sin(o.yaw) * (o.v - back) * dt, z: o.z - Math.cos(o.yaw) * (o.v - back) * dt }; this.traffic.push(p, 0.24); this.blocks.push(p, 0.24, this.ground.at(p.x, p.z)); o.x = p.x; o.z = p.z; o.y += (this.ground.top(p.x, p.z) - o.y) * Math.min(1, dt * 14);
    this.show(o, dt, camera); if (o.phones) telephones(o.walker); else if (chases) threatens(o.walker, soft(o.t * 2) * (want ? 0.8 : 1), o.t); else yields(o.walker, 1, o.t); return true;
  }

  /** The player's body, after it has been put in its place and has walked. */
  pose(dt) {
    if (this.act?.parked) { this.parked.pose(); return; }
    const a = this.act, { walker: w, me } = this; if (!a?.own || !w) return; const { own, o, k } = a, { group } = w, P = new THREE.Vector3();
    if (a.phase === 'open') {
      const way = opening(k), handle = own.group.localToWorld(P.set(-k.W / 2 - 0.03, k.belt(k.doors[1]) - 0.1, way.to - 0.14)); if (a.t > 0.24) a.door.hinge.localToWorld(handle.set(-0.05, k.belt(k.doors[1]) - 0.1, way.to - way.from - 0.12));
      grabs(w, 'l', handle, soft(a.t / 0.22) * (1 - soft((a.t - 0.45) / 0.15)));
    } else if (a.phase === 'pull') {
      if (o.mood === 'timid') { points(w, soft(a.t * 4) * (1 - soft((a.t - 0.8) / 0.3))); return; }
      hauls(w, soft(a.t * 3) * (0.55 + 0.45 * Math.sin(a.t * 7.5) ** 2)); const hold = soft(a.t / 0.25) * (1 - soft((a.t - PULLS[o.mood] + 0.18) / 0.18)); o.walker.group.updateMatrixWorld(true);
      grabs(w, 'l', o.walker.bones.rArm.getWorldPosition(P), hold); grabs(w, 'r', o.walker.bones.lArm.getWorldPosition(P), hold);
    } else if (a.phase === 'enter') {
      const t = a.t / ENTERS, s = seat(k), floor = own.y + k.sill + 0.02, sits = soft(t * 1.7 - 0.6); group.position.y = mix(this.ground.top(me.x, me.z), floor, soft(t * 1.5 - 0.3)); w.move(t < 0.45 ? 1.2 : 0, 0);
      ducks(w, Math.sin(Math.PI * Math.min(1, t)) * 0.95); drives(w, sits, s.y - k.sill - 0.02); if (a.shut) { a.door.hinge.localToWorld(P.set(0.09, k.belt(k.doors[1]) - 0.08, 0.62)); grabs(w, 'l', P, 0.85); }
    }
  }
}
