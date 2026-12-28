import * as THREE from 'three';
import { random } from '../city/buildings.js';
import { BAR } from '../street/car.js';
import { pick } from '../street/cars.js';
import { Afoot } from '../street/afoot.js';
import { CLIMB, Ways } from '../street/ways.js';

/**
 * The police: what one does wrong adds up to stars, cars come along the lanes (`chase` in src/street/traffic.js), their crew gets out and runs.
 * Who is not seen for a while loses a star. They look for the place where one was last seen, not for where one is.
 */
const STARS = [1, 2.4, 4.2, 6.5, 9.5], MOST = 12;                      // points from which there are so many stars
const WRONG = { steal: 1, person: 1.2, crash: 0.07, thing: 0.4, police: 2 };   // points; for a crash, for every m/s
const CARS = [0, 1, 2, 2, 3, 4], CREW = 2, AGENTS = 6, EVERY = 4;      // cars by stars, people in one, on foot at once, seconds between two cars
const SIGHT = 75, WITNESS = 35, THEFT = 15, HIDE = 11, NEAR = 24;                  // metres one is seen, metres from which others tell, and tell of a car that is taken, seconds unseen for a star, metres at which the crew gets out
const WAY = 260, ASTRAY = 650;                                         // metres of road from which a car may come at first; to go, after which another one takes over
const COMES = 100, WALK = 420;                                         // seconds an agent takes at most to where one was seen last; metres he may be away meanwhile
const STUCK = 6, LEAVES = 140;                                         // seconds a car stands in a queue before its crew goes on on foot, if it is no more metres than this
const TALL = 1.6;                                                      // metres up at which one who is not in a car is looked for: over a parked car, which stops looks up to 1.4
const STAYS = 45;                                                      // metres within which a car that began to stop does stop, though it rolls past
const HOLDS = 1.1;                                                    // seconds beside one who stands until he is caught
// What agents wear since 2023 (tarragona.cat): midnight blue, yellow shoulders, a cap with a chequered band, or none
const DRESS = { low: 'trousers', bag: '', pattern: 'police', tops: '#141a2c', lows: '#121726', shoes: '#0c0d0f', bags: '#141a2c', second: '#ffffff', pace: 1.4 }, SKINS = ['#e0b594', '#d3a07d', '#c08a66'], HAIRS = ['#2e2018', '#17120f', '#5a3d26'];
const someone = (dice) => { const one = (l) => l[Math.floor(dice() * l.length)], man = dice() < 0.75; return { ...DRESS, sex: man ? 'man' : 'woman', age: 26 + dice() * 26, hair: man ? (dice() < 0.7 ? 'cap' : 'short') : 'tail', top: 'shirt', skin: one(SKINS), hairs: one(HAIRS), scale: (man ? 1.77 : 1.66) / 1.75 + (dice() - 0.5) * 0.06, wide: 1 + dice() * 0.05, rhythm: dice() }; };

/** `caught(stars)` is called when they have one; `changed()` when the stars change. */
export class Police {
  constructor({ scene, me, ground, blocks, traffic, crowd, cars, extras, caught, changed }) {
    Object.assign(this, { me, ground, blocks, traffic, crowd, cars, extras, caught, changed, points: 0, units: [], agents: [], hidden: 0, seen: false, last: null, look: 0, wait: 0, held: 0, plan: 0, dice: random(9107), fleet: [['gut_kuga', 5], ['gut_corolla', 2]] });   // five and two were bought in 2023 and 2025
    this.ways = new Ways(blocks, ground); this.field = null;
    // the blue lights on the roof, one after the other
    this.lamps = [-1, 1].map((q) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(BAR.wide * 0.275, BAR.high + 0.012, BAR.long + 0.012).translate(q * BAR.wide * 0.365, 0, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 8); m.count = 0; m.visible = m.frustumCulled = false; scene.add(m); return m; });
  }

  get stars() { return STARS.filter((p) => this.points >= p).length; }

  /** `kind` of WRONG. Only what somebody sees counts; who is run over tells himself. */
  wrong(kind, much = 1) {
    if (!this.traffic) return;
    const { me } = this, near = (o) => Math.hypot(o.x - me.x, o.z - me.z) < (kind === 'steal' ? THEFT : WITNESS);
    if (!['person', 'police'].includes(kind) && !this.stars && !this.crowd?.all.some((o) => o.walker.group.visible && !o.fallen && near(o)) && !this.traffic.all.some((c) => c.lane && near(c))) return;
    const had = this.stars; this.points = Math.min(MOST, this.points + WRONG[kind] * much);
    if (this.stars > had) { this.last = { x: me.x, z: me.z }; this.hidden = 0; this.there = false; if (!had) this.wait = 2; this.changed(); }
  }

  /** All is forgotten. */
  clear() {
    const had = this.stars; this.points = this.hidden = this.held = this.plan = 0; this.seen = this.there = false; this.last = this.field = this.way = null;
    for (const u of this.units) if (u.car.chase === u) this.traffic.gone(u.car);
    for (const a of this.agents) this.extras.free(a); this.units = []; this.agents = []; if (had) this.changed();
  }

  /** A star less: down to where the one before begins. */
  cool() { const n = this.stars; this.points = n > 1 ? STARS[n - 2] : 0; this.hidden = 0; if (n > 1) this.changed(); else this.clear(); }

  /** One of their cars was knocked out of its lane: the crew goes on on foot. */
  rammed(car) { const u = this.units.find((q) => q.car.chase !== q); this.wrong('police'); if (u) for (; u.crew > 0 && this.agents.length < AGENTS; u.crew--) this.alight(car, null); }

  alight(car, unit) {
    const side = this.dice() < 0.5 ? -1 : 1, x = car.x + side * 1.5 * Math.cos(car.yaw), z = car.z - side * 1.5 * Math.sin(car.yaw), a = this.extras.get(someone(this.dice));
    if (a) this.agents.push(Object.assign(a, { x, z, y: this.ground.top(x, z), yaw: car.yaw, v: 0, unit, stuck: 0, aside: 0, leap: 0, tries: 0, lost: 0, comes: COMES, route: null, search: null, stage: null, astray: false }));
  }

  sees(o) { const { me } = this, d = Math.hypot(o.x - me.x, o.z - me.z); return d < SIGHT && (d < 5 || this.blocks.free(o.x, o.z, me.x, me.z, me.y + (me.mode === 'car' ? 1.3 : TALL)) > 0.97); }

  /** The lanes that cars can get to: some of the old town are cut off from all others. */
  net() {
    const { lanes } = this.traffic; let best = new Set();
    for (const first of lanes) { if (best.has(first)) continue; const all = new Set([first]), open = [first]; while (open.length) for (const t of open.pop().turns) if (!all.has(t.to)) { all.add(t.to); open.push(t.to); } if (all.size > best.size) best = all; if (best.size > lanes.length / 2) break; }
    return [...best];
  }

  /** Where the cars stop for a place, and how far every lane is from there by driving: they take the turn from which it is less. `goal.foot`: metres left to walk, when they are many. */
  route({ x, z }) {
    const { lanes } = this.traffic; this.reach ??= this.net(); this.afoot ??= new Afoot(this.crowd, this.reach, (p, q) => this.ways.open(p, q, 0.05, CLIMB));
    let goal = Afoot.nearest(this.reach, x, z); const walks = goal.d > NEAR * 0.6 || !this.ways.open({ x, z }, goal.lane.line.at(goal.s, {}), 0.05, CLIMB), field = walks || this.agents.some((a) => Math.hypot(a.x - x, a.z - z) > 35) ? this.afoot.field(x, z) : null;
    if (walks && field.goal) goal = field.goal;
    this.into ??= lanes.map((q) => lanes.filter((o) => o.turns.some((t) => t.to === q)));
    const far = new Map([[goal.lane, 0]]), open = [goal.lane];
    while (open.length) { let i = 0; for (let j = 1; j < open.length; j++) if (far.get(open[j]) < far.get(open[i])) i = j; const [q] = open.splice(i, 1), d = far.get(q) + q.line.l; if (d > 1500) continue; for (const o of this.into[q.n]) if (d < (far.get(o) ?? Infinity)) { if (!far.has(o)) open.push(o); far.set(o, d); } }
    return { far, goal, field };
  }

  /** Where an agent goes first to get to a place: { x, z, stay }. What is far off he reaches along the pavements. */
  guide(a, to, dt) {
    const d = Math.hypot(to.x - a.x, to.z - a.z); if (to !== this.last || !this.field) { a.astray = false; return this.ways.next(a, to, dt); }
    if (d < 12) a.astray = false; else if (d > 35 || (a.route && !a.route.there)) a.astray = true;
    return this.ways.next(a, (a.astray && this.afoot.towards(this.field, a)) || to, dt);
  }

  /** The nearest of their cars, for the ear. */
  get siren() { const d = (c) => Math.hypot(c.x - this.me.x, c.z - this.me.z); return this.units.map((u) => u.car).sort((a, b) => d(a) - d(b))[0] ?? null; }

  /** After the traffic has moved. */
  draw(time) {
    const m = new THREE.Matrix4(), up = new THREE.Matrix4(), on = Math.floor(time * 5) % 2;
    this.lamps.forEach((lamp, i) => {
      lamp.count = 0; for (const { car } of this.units) if (car.lane && lamp.count < 8) lamp.setMatrixAt(lamp.count++, this.cars.place(car, m).multiply(up.makeTranslation(0, this.cars.kinds[car.name].top(BAR.at) + 0.112, (BAR.at - 0.5) * this.cars.kinds[car.name].L)));
      lamp.visible = lamp.count > 0; lamp.instanceMatrix.needsUpdate = true; lamp.material.color.setRGB(0.02, on === i ? 0.35 : 0.03, on === i ? 1.6 : 0.16);
    });
  }

  /** `player` as the crowd knows him. */
  update(dt, player, camera, flying) {
    const { me, traffic, stars } = this; if (!traffic || dt <= 0) return;
    if (!stars) { this.points = Math.max(0, this.points - dt * 0.02); if (!this.agents.length && !this.units.length) return; }
    const slow = Math.abs(me.v) < 3, foot = me.mode === 'foot';
    this.units = this.units.filter((u) => u.car.chase === u);

    if ((this.look -= dt) < 0) {
      this.look = 0.25; const was = this.seen; this.seen = !flying && !me.low && [...this.units.map((u) => u.car), ...this.agents.filter((a) => !a.fallen)].some((o) => this.sees(o));
      if (this.seen) { this.last = { x: me.x, z: me.z }; this.hidden = 0; } if (was !== this.seen) this.changed();
    }
    // They first come to where one was last seen; only then do they search, and does one count as hidden
    if (this.seen) this.there = false; else if (this.last && [...this.units.map((u) => u.car), ...this.agents].some((o) => Math.hypot(o.x - this.last.x, o.z - this.last.z) < 30)) this.there = true;
    if (!this.seen && (this.hidden += dt * (this.there ? 1 : this.agents.some((a) => a.comes > 0) ? 0 : 0.25)) > HIDE + 2 * stars) { this.cool(); if (!this.stars) return; }

    // Where they go: to where one was seen; if one is not there, about it, wider and wider
    if ((this.plan -= dt) < 0 && this.last) {
      this.plan = this.seen ? 1 : 5; const wide = this.there ? 20 + this.hidden * 5 : 0, w = this.dice() * 2 * Math.PI, { far, goal, field } = this.route({ x: this.last.x + Math.cos(w) * wide, z: this.last.z + Math.sin(w) * wide });
      for (const u of this.units) { u.far = far; u.goal = goal; if (!u.car.turn && !u.car.holds.size) u.car.next = traffic.choose(u.car.lane, u.car); }
      this.way = { far, goal }; if (!wide) this.field = field;
    }
    if ((this.wait -= dt) < 0 && this.units.length < CARS[stars] && this.way) {
      this.wait = EVERY; const u = { ...this.way, crew: CREW, halt: false, wants: false }, c = traffic.summon({ name: pick(this.fleet, this.dice()), year: 2023, colour: new THREE.Color(0xffffff), chase: u, eager: 1, within: this.wide ?? WAY }, camera);
      if (c) { u.car = c; this.wide = WAY; this.units.push(u); } else { this.wait = 0.5; this.wide = Math.min(900, (this.wide ?? WAY) + 80); }
    }
    for (const u of this.units) if (u.crew === CREW && !u.car.turn && !((u.far.get(u.car.lane) ?? Infinity) < ASTRAY) && Math.hypot(u.car.x - me.x, u.car.z - me.z) > 60 && !traffic.seen(u.car, camera)) { traffic.gone(u.car); this.wait = Math.min(this.wait, 0.5); }
    this.units = this.units.filter((u) => u.car.chase === u);
    for (const u of this.units) {
      const c = u.car, d = Math.hypot(c.x - me.x, c.z - me.z), there = c.lane === u.goal.lane && Math.abs(c.s - u.goal.s) < 7, walks = there && foot && slow && !this.there && u.goal.foot > 0;   // no nearer by car: on foot from here, seen or not
      u.wants = slow && (this.seen || (foot && !this.there && u.goal.foot > 0)); u.halt = this.seen && slow && (d < (u.halt ? STAYS : NEAR * 0.6) || (foot && there)) || walks || this.agents.some((a) => a.unit === u && (d < 60 || a.comes > 0 || a.lost > 5));
      if (u.halt && c.v < 0.6 && u.crew > 0 && this.agents.length < AGENTS && slow && (walks || (this.seen && (d < STAYS || (foot && there))))) { u.crew--; this.alight(c, u); }
      // Nothing moves before them: on foot from here
      else if (foot && slow && this.last && !c.turn && c.stuck > STUCK && d < LEAVES) { for (; u.crew > 0 && this.agents.length < AGENTS; u.crew--) this.alight(c, u); this.plan = 0; }
    }

    let hold = false; this.ways.tick(dt);
    this.agents = this.agents.filter((a) => {
      const d = Math.hypot(a.x - me.x, a.z - me.z), w = a.walker; a.comes = this.last && Math.hypot(a.x - this.last.x, a.z - this.last.z) < 20 ? 0 : a.comes - dt; a.lost = a.comes > 0 || (this.seen && d < 45 && (slow || d < 12)) ? 0 : a.lost + dt;
      if (!a.fallen) this.crowd.struck(a, player); if (a.fallen) { this.crowd.lie(a, dt); return true; }
      const home = a.unit?.car.chase === a.unit ? a.unit.car : null, back = a.lost > 5, to = back && home ? home : this.last ?? me, l = Math.hypot(to.x - a.x, to.z - a.z) || 1;
      if ((back && home && (l < 3 || (a.lost > 40 && !traffic.seen(a, camera)))) || d > (a.comes > 0 || (back && home) ? WALK : 90) || (back && !home && (a.lost > 25 || !traffic.seen(a, camera)))) { if (home) a.unit.crew++; this.extras.free(a); return false; }
      const by = this.guide(a, to, dt) ?? to, far = Math.hypot(by.x - a.x, by.z - a.z) || 1; let gx = (by.x - a.x) / far, gz = (by.z - a.z) / far; if ((a.aside -= dt) > 0) [gx, gz] = [gx * 0.3 - gz * a.way, gz * 0.3 + gx * a.way];
      const turn = Math.atan2(-gx, -gz) - a.yaw, off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))), want = by.stay || l < (to === home ? 2 : 0.9) ? 0 : (4.3 + 0.12 * stars) * (off > 0.9 ? 0.45 : 1); if (a.v > 2 && a.leap <= 0 && this.ways.hurdle(a)) a.leap = 0.9;   // slower round a sharp corner
       a.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9); a.v += (want - a.v) * Math.min(1, dt * 5);
      const p = { x: a.x - Math.sin(a.yaw) * a.v * dt, z: a.z - Math.cos(a.yaw) * a.v * dt }; const leaps = (a.leap -= dt) > 0; if (!leaps) traffic.push(p, 0.24); this.blocks.push(p, 0.24, this.ground.at(p.x, p.z) + (leaps ? 1.3 : 0));
      // an arm's length from the player, and not inside each other
      for (const [o, room] of [...(foot ? [[me, 0.75]] : []), ...this.agents.filter((b) => b !== a && !b.fallen).map((b) => [b, 0.6])]) { const dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz); if (l < room) { const w = l > 0.01 ? [dx / l, dz / l] : [Math.cos(a.yaw), -Math.sin(a.yaw)]; p.x += w[0] * (room - l); p.z += w[1] * (room - l); } }
      const step = Math.hypot(p.x - a.x, p.z - a.z); a.x = p.x; a.z = p.z; a.stuck = a.v > 1 && step < a.v * dt * 0.4 ? a.stuck + dt : 0; if (a.stuck > 0.3) { a.stuck = 0; if (++a.tries % 2) { a.aside = 1; a.way = this.dice() < 0.5 ? -1 : 1; } else { a.leap = 0.9; a.aside = 0; } }   // round it, else over it, if it is no higher than a car
      a.y += (this.ground.top(a.x, a.z) + (leaps ? 0.9 * Math.sin(Math.PI * Math.min(1, a.leap / 0.9)) : 0) - a.y) * Math.min(1, dt * 14); const eye = Math.hypot(a.x - camera.position.x, a.z - camera.position.z);
      w.group.position.set(a.x, a.y, a.z); w.group.rotation.set(0, a.yaw, 0, 'YXZ'); w.detail(eye > 16, eye < 32, eye); w.move(a.v, dt);
      // who can come no nearer, for one stands on a car, reaches further, but not through a wall
      if (this.seen && !flying && d < (me.mode === 'car' || (by.stay && this.blocks.free(a.x, a.z, me.x, me.z, me.y + TALL) === 1) ? 2.7 : 1.5) && Math.abs(me.v) < (foot ? 6 : 2.5)) hold = true;
      return true;
    });
    this.held = hold ? this.held + dt : Math.max(0, this.held - dt * 2);
    if (this.held > (foot ? HOLDS * 0.5 : HOLDS)) { this.held = 0; this.caught(stars); }
  }
}
