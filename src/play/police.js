import * as THREE from 'three';
import { random } from '../city/buildings.js';
import { BAR, plate } from '../street/car.js';
import { pick } from '../street/cars.js';
import { Afoot } from '../street/afoot.js';
import { CLIMB, Ways } from '../street/ways.js';
import { COME, FORCES, Helmets, agent } from './forces.js';
import { Helicopter } from './helicopter.js';

/**
 * The police: what one does wrong adds up to stars, cars come along the lanes (`chase` in src/street/traffic.js), their crew gets out and runs.
 * Which force comes depends on the stars (forces.js); from three on they also close a street ahead, at five a helicopter looks on.
 * Who is not seen for a while loses a star. They look for the place where one was last seen, not for where one is.
 * They know nothing by themselves: somebody has to see it and call (`call`), unless one of them is there. They go by what they were told (`known`), and the place stays watched when all is over (`hot`).
 */
const STARS = [1, 2.4, 4.2, 6.5, 9.5], MOST = 12;                      // points from which there are so many stars
const WRONG = { steal: 1, carjack: 1.6, person: 1.2, crash: 0.07, thing: 0.4, police: 2 };   // points; for a crash, for every m/s
const AGENTS = 8, EVERY = 4;                                          // on foot at once, seconds between two cars
export const RULES = { SIGHT: 75, HIDE: 11, CLOSE: 12 };                // metres one is seen; seconds unseen for a star; metres at which they know one by his face though the car is another. These, CALL and HOT are changed by playground/wanted.html
const WITNESS = 35, THEFT = 15, NEAR = 24;                  // metres from which others tell, and tell of a car that is taken, metres at which the crew gets out
const WAY = 260, ASTRAY = 650;                                         // metres of road from which a car may come at first; to go, after which another one takes over
const COMES = 100, WALK = 420;                                         // seconds an agent takes at most to where one was seen last; metres he may be away meanwhile
const STUCK = 6, LEAVES = 140;                                         // seconds a car stands in a queue before its crew goes on on foot, if it is no more metres than this
const HUNTS = [150, 210], HARD = 2;                                    // metres from which a car drives after one who flees in a car or on the bike without heeding any rule, and until which it goes on; stars from which it rams
const CLOSE = [110, 170], LAGS = 190, AFTER = 1.5;                       // who flees on wheels: metres from him at which a car may join in, at first and at most; metres behind at which another one takes over, when nobody looks; seconds between two that come
const CALLS = 2.5, FRESH = 6;                                          // seconds between two calls of those who see one flee on wheels; for so long the cars go by the last of them
export const CALL = { notice: [1.5, 3], talk: [4, 7] };                       // seconds until a witness has his telephone out, and until the police know
const FACE = 6;                                            // metres from which a witness sees who sits in a car
export const HOT = { r: [90, 30], lasts: [45, 25], cars: 2, eager: 0.5 };     // the place that stays watched: metres and seconds, more of both for every star; cars that stay, how fast they go
const TALL = 1.6;                                                      // metres up at which one who is not in a car is looked for: over a parked car, which stops looks up to 1.4
const STAYS = 45;                                                      // metres within which a car that began to stop does stop, though it rolls past
const HOLDS = 1.1;                                                    // seconds beside one who stands until he is caught
const BLOCK = { from: 3, near: 80, far: 190, hidden: 125, every: 22, lasts: 75, crew: 45 };   // stars, metres ahead, metres from which it may appear in sight, seconds between two and that one stands, metres at which its crew runs

/** `caught(stars)` is called when they have one; `changed()` when the stars change, `arrives(force)` when one comes for the first time (or 'block'), `tells(what, kind)` for the radio (dispatch.js). */
export class Police {
  constructor({ scene, me, ground, blocks, traffic, crowd, cars, extras, caught, changed, arrives = () => {}, tells = () => {}, car = () => null, jots = () => ({ x: me.x, z: me.z }) }) {
    Object.assign(this, { me, ground, blocks, traffic, crowd, cars, extras, caught, changed, arrives, tells, car, jots, call: null, owed: 0, known: null, hot: null, eyed: false, peak: 0, points: 0, units: [], agents: [], hidden: 0, seen: false, last: null, look: 0, wait: 0, held: 0, plan: 0, dice: random(9107), met: new Set(), block: null, close: 0 });
    this.air = new Helicopter({ scene, ground, blocks }); this.helmets = new Helmets(scene);
    this.ways = new Ways(blocks, ground); this.field = null;
    // the blue lights on the roof, one after the other
    this.lamps = [-1, 1].map((q) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(BAR.wide * 0.275, BAR.high + 0.012, BAR.long + 0.012).translate(q * BAR.wide * 0.365, 0, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 8); m.count = 0; m.visible = m.frustumCulled = false; scene.add(m); return m; });
  }

  get stars() { return STARS.filter((p) => this.points >= p).length; }

  /** Those of them who are about. */
  get eyes() { return [...this.units.map((u) => u.car), ...this.agents.filter((a) => !a.fallen), ...(this.block?.crew ? [this.block] : [])]; }
  /** What he sits in or on, as one would describe it; null on foot. */
  get guise() { const c = this.me.mode === 'car' ? this.car() : null; return c ? `${c.name} ${c.colour.getHexString()}` : this.me.mode === 'bike' ? 'bike' : null; }
  /** What they were told that still fits him, for the screen: { look, person }, each true, false or null when they do not know it. */
  get heat() { const k = this.known; return k && { look: k.look ? k.look === this.guise : null, person: k.person || null, bike: k.look === 'bike' }; }

  /** Would one who sees him from `d` metres know that it is he? Without a description everybody does. */
  matches(d) {
    const k = this.known, { mode } = this.me; if (!k) return true;
    if ((k.look && k.look === this.guise) || (k.person && mode !== 'car')) return true;
    return (k.person || (!k.look && !k.changed)) && d < RULES.CLOSE;
  }
  changeClothes() {
    if (this.seen || this.eyes.some((o) => this.sees(o)) || this.air.sees(this.me)) return;
    if (this.known) Object.assign(this.known, { person: false, changed: true });
    if (this.call && !this.sees(this.call.who)) Object.assign(this.call.tells, { person: false, changed: true });
    this.changed();
  }
  /** They have him before their eyes: now they know what he looks like. */
  learn(d) { const { mode } = this.me; this.known = { look: this.guise ?? this.known?.look ?? null, person: !!this.known?.person || mode !== 'car' || d < RULES.CLOSE }; this.eyed = true; }

  /** The nearest who sees the place, on foot or in a car. */
  witness(at, most, but) {
    const people = (this.crowd?.all ?? []).filter((o) => o.walker.group.visible && !o.fallen && o !== but), cars = this.traffic.all.filter((c) => c.lane && !c.chase), y = at.y ?? this.ground.top(at.x, at.z);
    let best = null;
    for (const o of [...people,...cars]) {
      const d = Math.hypot(o.x-at.x,o.z-at.z);
      if (d >= most || this.blocks.free(o.x,o.z,at.x,at.z,y+TALL) < 1) continue;
      best = o; most = d;
    }
    return best;
  }

  /** `kind` of WRONG. It counts at once when one of them sees it, else when somebody has called; `victim`: who was run over calls himself once he is up. */
  wrong(kind, much = 1, victim = null) {
    if (!this.traffic) return;
    const { me } = this, points = WRONG[kind] * much, at = { ...this.jots(), x: me.x, y: me.y, z: me.z };
    if (kind === 'police' || this.eyes.some((o) => this.sees(o))) { this.learn(0); this.report(points, kind, at); return; }
    const who = this.witness(at, kind === 'steal' ? THEFT : WITNESS, victim) ?? victim; if (!who) return;
    this.owed += points; if (this.points + this.owed < STARS[0]) return;   // for a trifle nobody calls
    if (this.call) { if (points > this.call.points) Object.assign(this.call, { kind, points, at, tells: this.told(who, kind) }); return; }
    this.ring(who, { kind, points, at, tells: this.told(who, kind) });
  }
  /** What a witness can tell of him. */
  told(who, kind) { const d = Math.hypot(who.x - this.me.x, who.z - this.me.z); return { look: this.guise, person: kind === 'steal' || kind === 'carjack' || (this.me.mode === 'car' ? d < FACE && !who.fallen : d < 20) }; }
  ring(who, what) { const s = ([a, b]) => a + (b - a) * this.dice(), talk = s(CALL.talk); this.call = { ...what, who, card: who.card, down: !!who.fallen, talk, left: s(CALL.notice) + talk }; this.changed(); }
  hush() { if (this.call?.who.walker) this.call.who.phones = false; this.call = null; }

  /** Somebody is telephoning. Who is knocked down meanwhile tells nobody; who goes out of the picture goes on talking. */
  calling(dt) {
    const c = this.call; if (!c) return; const { who } = c, here = who.walker && who.card === c.card && who.walker.group.visible;
    if (here && who.fallen) { if (c.down) return; this.hush(); const other = this.witness(c.at, WITNESS, who); if (other) this.ring(other, { kind: c.kind, points: c.points, at: c.at, tells: c.tells }); else this.changed(); return; }
    c.down = false; c.left -= dt; if (here) who.phones = c.left < c.talk; if (c.left > 0) return;
    this.hush(); const { owed } = this; this.owed = 0; if (!this.known || !this.stars) this.known = { look: null, person: false, ...(this.hot && this.known) };
    this.known = { look: c.tells.look ?? this.known.look, person: this.known.person || c.tells.person, ...(c.tells.changed && { changed: true }) }; this.report(owed, c.kind, c.at, true);
  }

  /** The police know of it now. */
  report(points, kind, at, called = false) {
    if (kind === 'person' || kind === 'police') this.injury?.(at);
    const had = this.stars; this.points = Math.min(MOST, this.points + points); const n = this.stars;
    if (n > had || (called && n && !this.seen)) { this.last = { x: at.x, z: at.z }; this.hidden = 0; this.there = false; this.plan = 0; }
    if (n && !had) { this.wait = 2; this.chase(); } this.peak = Math.max(this.peak, n); this.changed(); this.tells('deed', kind, { ...at, called });
  }
  /** From watching a place to hunting: sirens on. */
  chase() { this.hot = null; for (const u of this.units) { delete u.siren; u.car.eager = 1; } }

  /** They give up, but a car or two stay about the place for a while and know him again. */
  watch() {
    const n = Math.max(1, this.peak), { x, z } = this.last ?? this.me; this.points = this.hidden = this.held = this.plan = this.peak = 0; this.seen = this.eyed = false; this.there = true; this.met.clear(); this.open();
    this.hot = { x, z, stars: n, r: HOT.r[0] + HOT.r[1] * n, left: HOT.lasts[0] + HOT.lasts[1] * n }; this.known ??= { look: null, person: true };
    this.units.sort((a, b) => Math.hypot(a.car.x - x, a.car.z - z) - Math.hypot(b.car.x - x, b.car.z - z)).forEach((u, i) => { u.siren = false; u.hunt = null; u.car.eager = HOT.eager; if (i >= HOT.cars) this.dismiss(u); }); this.changed();
  }
  /** Drives on like anybody else. */
  dismiss(u) { const c = u.car; if (c.free || c.path || c.v < 0.5) this.traffic.gone(c); else { c.chase = null; c.eager = 0.95; } }
  /** Is he where they still look about? */
  get within() { const { hot, me } = this; return !!hot && Math.hypot(me.x - hot.x, me.z - hot.z) < hot.r; }

  /** All is forgotten. */
  clear() {
    this.calls = 0; this.heard = Infinity;
    const had = this.stars || this.hot || this.call; this.hush(); this.points = this.owed = this.peak = this.hidden = this.held = this.plan = 0; this.seen = this.there = this.eyed = false; this.known = this.hot = null; this.last = this.field = this.way = null;
    for (const u of this.units) if (u.car.chase === u) this.traffic.gone(u.car);
    for (const a of this.agents) this.extras.free(a); this.units = []; this.agents = []; this.met.clear(); this.open(); this.air.leave(); if (had) this.changed();
  }

  /** A star less: down to where the one before begins. */
  cool() { const n = this.stars; this.points = n > 1 ? STARS[n - 2] : 0; this.hidden = 0; if (n > 1) { this.tells('cool'); this.changed(); } else { this.tells('clear'); this.watch(); } }

  /** One of their cars was knocked out of its lane: the crew goes on on foot. */
  rammed(car) { const u = this.units.find((q) => q.car.chase !== q); this.wrong('police'); if (u) for (; u.crew > 0 && this.agents.length < AGENTS; u.crew--) this.alight(car, null, u.force); }

  alight(car, unit, force = unit?.force ?? 'gut') {
    const side = this.dice() < 0.5 ? -1 : 1, x = car.x + side * 1.5 * Math.cos(car.yaw), z = car.z - side * 1.5 * Math.sin(car.yaw), a = this.extras.get(agent(force, this.dice));
    if (a) this.agents.push(Object.assign(a, { force, x, z, y: this.ground.top(x, z), yaw: car.yaw, v: 0, unit, stuck: 0, aside: 0, leap: 0, tries: 0, lost: 0, comes: COMES, route: null, search: null, stage: null, astray: false }));
  }

  sees(o) { const { me } = this, d = Math.hypot(o.x - me.x, o.z - me.z); return d < RULES.SIGHT && this.blocks.free(o.x, o.z, me.x, me.z, me.y + (me.mode === 'car' ? 1.3 : TALL)) === 1; }

  /** The lanes that cars can get to: some of the old town are cut off from all others. */
  net() {
    const { lanes } = this.traffic; let best = new Set();
    for (const first of lanes) { if (best.has(first)) continue; const all = new Set([first]), open = [first]; while (open.length) for (const t of open.pop().turns) if (!all.has(t.to)) { all.add(t.to); open.push(t.to); } if (all.size > best.size) best = all; if (best.size > lanes.length / 2) break; }
    return [...best];
  }

  /** Where the cars stop for a place, and how far every lane is from there by driving: they take the turn from which it is less. `goal.foot`: metres left to walk, when they are many. */
  route({ x, z }) {
    const { traffic } = this; this.reach ??= this.net(); this.afoot ??= new Afoot(this.crowd, this.reach, (p, q) => this.ways.open(p, q, 0.05, CLIMB));
    let goal = Afoot.nearest(this.reach, x, z); const walks = goal.d > NEAR * 0.6 || !this.ways.open({ x, z }, goal.lane.line.at(goal.s, {}), 0.05, CLIMB), field = walks || this.agents.some((a) => Math.hypot(a.x - x, a.z - z) > 35) ? this.afoot.field(x, z) : null;
    if (walks && field.goal) goal = field.goal;
    const far = traffic.toward(goal.lane);
    return { far, goal, field };
  }

  /** Where an agent goes first to get to a place: { x, z, stay }. What is far off he reaches along the pavements. */
  guide(a, to, dt) {
    const d = Math.hypot(to.x - a.x, to.z - a.z); if (to !== this.last || !this.field) { a.astray = false; return this.ways.next(a, to, dt); }
    if (d < 12) a.astray = false; else if (d > 35 || (a.route && !a.route.there)) a.astray = true;
    return this.ways.next(a, (a.astray && this.afoot.towards(this.field, a)) || to, dt);
  }

  /** A place to close the street he drives along: down his lane and straight on, where he does not see it appear. */
  ahead() {
    const { me, traffic } = this, hx = -Math.sin(me.yaw) * Math.sign(me.v), hz = -Math.cos(me.yaw) * Math.sign(me.v), p = {}; let best = 7, lane = null, s = 0;
    for (const q of traffic.near) for (let d = 0; d < q.line.l; d += 3) { q.line.at(d, p); const l = Math.hypot(p.x - me.x, p.z - me.z); if (l >= best) continue; const n = q.line.at(Math.min(q.line.l, d + 1), {}), o = q.line.at(Math.max(0, d - 1), {}), w = Math.hypot(n.x - o.x, n.z - o.z) || 1; if (((n.x - o.x) * hx + (n.z - o.z) * hz) / w > 0.7) { best = l; lane = q; s = d; } }
    for (let gone = 0, n = 0; lane && n < 12; n++) {
      for (let d = s; d < lane.line.l - 7; d += 6) {
        const way = gone + d - s; if (way < BLOCK.near || d < 7) continue; if (way > BLOCK.far) return null;
        const at = lane.line.at(d, {}), to = lane.line.at(d + 1, {}), l = Math.hypot(at.x - me.x, at.z - me.z);
        if (l < 60 || (l < BLOCK.hidden && this.blocks.free(me.x, me.z, at.x, at.z, me.y + 1.6) === 1) || traffic.all.some((c) => c.lane && Math.hypot(c.x - at.x, c.z - at.z) < 9) || this.cars.all.some((c) => Math.hypot(c.x - at.x, c.z - at.z) < 3.4)) continue;
        return { ...at, yaw: Math.atan2(at.x - to.x, at.z - to.z) };
      }
      gone += lane.line.l - s; s = 0; lane = lane.turns.length ? lane.turns.reduce((a, b) => (Math.abs(b.turn) < Math.abs(a.turn) ? b : a)).to : null;
    }
    return null;
  }

  /** Two cars across the street, or one where there is no room for more. */
  shut({ x, z, yaw }) {
    const { cars, blocks } = this, y = this.ground.top(x, z) + 0.6, u = Math.cos(yaw), v = -Math.sin(yaw), room = (q) => blocks.free(x, z, x + u * q * 7.2, z + v * q * 7.2, y) * 7.2, side = room(1) > room(-1) ? 1 : -1, two = room(side) > 6.6;
    const list = (two ? [0, 4.7 * side] : [0]).map((o, i) => { const c = cars.stand({ name: 'mossos_ateca', year: 2020, colour: new THREE.Color(0xffffff), code: plate(2020, this.dice(), this.dice()), x: x + u * o, z: z + v * o, yaw: yaw + (i ? -1 : 1) * side * 1.15, left: true, edges: [] }); cars.stop(c); cars.all.push(c); return c; });
    cars.eye.x = 1e9; this.block = { x, z, yaw, cars: list, crew: 2 * list.length, time: 0 }; this.met.add('block'); this.arrives('block'); this.tells('block');
  }
  /** The street is free again; a car he has taken or that was pushed away stays. */
  open() {
    const { block, cars } = this; if (!block) return; this.block = null; this.close = BLOCK.every;
    for (const c of block.cars) { const i = cars.all.indexOf(c); if (i < 0 || c.taken) continue; if (c.group) cars.fold(c); cars.free(c); cars.all.splice(i, 1); } cars.eye.x = 1e9;
  }

  /** The nearest of their cars with a siren on, for the ear: it is off once the whole crew is out, and a car without a light bar has none. */
  get siren() { const d = (c) => Math.hypot(c.x - this.me.x, c.z - this.me.z); return this.units.filter((u) => u.siren !== false && u.crew && u.car.lane && u.car.chase === u && this.cars.kinds[u.car.name].lit).map((u) => u.car).sort((a, b) => d(a) - d(b))[0] ?? null; }

  /** After the traffic has moved. */
  draw(time) {
    const m = new THREE.Matrix4(), up = new THREE.Matrix4(), on = Math.floor(time * 5) % 2;
    this.lamps.forEach((lamp, i) => {
      lamp.count = 0; for (const car of [...this.units.filter((u) => u.siren !== false).map((u) => u.car).filter((c) => c.lane), ...(this.block?.cars ?? []).filter((c) => !c.group)]) if (this.cars.kinds[car.name].lit && lamp.count < 8) lamp.setMatrixAt(lamp.count++, this.cars.place(car, m).multiply(up.makeTranslation(0, this.cars.kinds[car.name].top(this.cars.kinds[car.name].bar) + 0.112, (this.cars.kinds[car.name].bar - 0.5) * this.cars.kinds[car.name].L)));
      lamp.visible = lamp.count > 0; lamp.instanceMatrix.needsUpdate = true; lamp.material.color.setRGB(0.02, on === i ? 0.35 : 0.03, on === i ? 1.6 : 0.16);
    });
    this.helmets.draw(this.agents.map((a) => a.walker)); this.air.draw(time);
  }

  /** The force that is to come next, or undefined when all are there. */
  missing(stars) { const here = this.units.map((u) => u.force); return COME[stars].find((f) => { const i = here.indexOf(f); if (i < 0) return true; here.splice(i, 1); return false; }); }

  /** `player` as the crowd knows him. */
  update(dt, player, camera, flying) {
    const { me, traffic } = this; if (!traffic || dt <= 0) return;
    this.calling(dt); if (!this.call) this.owed = Math.max(0, this.owed - dt * 0.02); let { stars } = this;
    this.air.update(dt, stars === 5 ? this.last ?? me : null);
    if (this.hot && (this.hot.left -= dt) < 0) { this.hot = null; for (const u of this.units) this.dismiss(u); if (!this.call) this.known = null; this.changed(); }
    if (!stars) { this.points = Math.max(0, this.points - dt * 0.02); if (!this.hot && !this.agents.length && !this.units.length) return; }
    const slow = Math.abs(me.v) < 3, foot = me.mode === 'foot';
    this.units = this.units.filter((u) => u.car.chase === u);

    // Check a live chase every frame so a turn behind a wall cannot leak
    // through the interval between searches for a new sighting.
    if ((this.look -= dt) < 0 || this.seen) {
      this.look = 0.25; const was = this.seen, off = (o) => Math.hypot(o.x - me.x, o.z - me.z), by = !(stars || this.hot) || flying || me.low ? [] : this.eyes.filter((o) => this.sees(o)).map(off);
      if (!by.length && stars && !flying && !me.low && this.air.sees(me)) by.push(RULES.SIGHT); const d = Math.min(...by); this.seen = by.length > 0 && (was || this.matches(d));   // whom they have before their eyes they do not lose by his getting into another car
      if (this.seen) this.learn(d);
      if (this.seen && this.hot) { this.points = Math.max(this.points, STARS[this.hot.stars - 1]); this.chase(); stars = this.peak = this.stars; this.wait = 2; this.changed(); }
      if (this.seen) { this.last = { x: me.x, z: me.z }; this.hidden = 0; }
      else if (was) this.plan=0;
      if (was !== this.seen) this.changed();
    }
    // A passing witness reports one sighting. Only direct contact enables pursuit.
    this.heard = (this.heard ?? 99) + dt;
    this.calls = (this.calls ?? 0) - dt;
    if (stars && !this.seen && !flying && !me.low && !foot && Math.abs(me.v)>6 && this.calls<=0) {
      this.calls=.25;
      const who=this.witness(me,WITNESS);
      if (who && this.matches(Math.hypot(who.x-me.x,who.z-me.z))) {
        this.calls=CALLS; this.heard=0;
        this.last={x:me.x,z:me.z,yaw:me.yaw,v:me.v}; this.there=false; this.plan=0;
      }
    }
    // They first come to where one was last seen; only then do they search, and does one count as hidden
    if (this.seen) this.there = false; else if (this.last && [...this.units.map((u) => u.car), ...this.agents, ...(this.air.on ? [this.air] : [])].some((o) => Math.hypot(o.x - this.last.x, o.z - this.last.z) < (o === this.air ? 60 : 30))) this.there = true;
    if (stars && !this.seen && (this.hidden += dt * (this.matches(RULES.SIGHT) ? 1 : 2) * (this.there ? 1 : this.agents.some((a) => a.comes > 0) ? 0 : 0.25)) > RULES.HIDE + 2 * stars) { this.cool(); if (!this.stars) return; }

    // Where they go: to where one was seen; if one is not there, about it, wider and wider
    if ((this.plan -= dt) < 0 && this.last) {
      this.plan = this.seen ? 1 : this.hot ? 14 : 5; const wide = this.hot ? this.hot.r * this.dice() : this.there ? 20 + this.hidden * 5 : 0, w = this.dice() * 2 * Math.PI, { far, goal, field } = this.route({ x: this.last.x + Math.cos(w) * wide, z: this.last.z + Math.sin(w) * wide });
      for (const u of this.units) { u.far = far; u.goal = goal; if (!u.car.turn && !u.car.holds.size) u.car.next = traffic.choose(u.car.lane, u.car); }
      this.way = { far, goal }; if (!wide) this.field = field;
    }
    if ((this.wait -= dt) < 0 && this.way && (stars ? this.units.length < COME[stars].length + 1 && this.missing(stars) : this.hot && !this.units.length)) {
      const force = stars ? this.missing(stars) : 'gut', own = FORCES[force], races = stars && !foot && !flying && Math.abs(me.v) > 6 && (this.seen || this.heard < FRESH); this.wait = races ? AFTER : EVERY; const u = { ...this.way, force, crew: own.crew, halt: false, wants: false, ...(!stars && { siren: false }) }, c = traffic.summon({ name: pick(own.cars, this.dice()), year: own.year, colour: new THREE.Color(own.colour), code: plate(own.year, this.dice(), this.dice()), chase: u, eager: stars ? 1 : HOT.eager, within: this.wide ?? WAY, close: races ? this.nigh ?? CLOSE[0] : undefined }, camera);
      if (races) this.nigh = c ? CLOSE[0] : Math.min(CLOSE[1], (this.nigh ?? CLOSE[0]) + 20);
      if (c) { u.car = c; this.wide = WAY; this.units.push(u); if (stars) this.tells('sent'); if (stars && !this.met.has(force)) { this.met.add(force); if (force !== 'gut') this.arrives(force); } } else { this.wait = 0.5; this.wide = Math.min(900, (this.wide ?? WAY) + 80); }
    }
    for (const u of this.units) if (u.crew === FORCES[u.force].crew && !u.car.turn && !((u.far.get(u.car.lane) ?? Infinity) < ASTRAY) && Math.hypot(u.car.x - me.x, u.car.z - me.z) > 60 && !traffic.seen(u.car, camera)) { traffic.gone(u.car); this.wait = Math.min(this.wait, 0.5); }
    if (stars && !foot && !flying && Math.abs(me.v) > 6 && (this.seen || this.heard < FRESH)) for (const u of this.units) if (u.crew === FORCES[u.force].crew && Math.hypot(u.car.x - me.x, u.car.z - me.z) > LAGS && !traffic.seen(u.car, camera)) { traffic.gone(u.car); this.wait = Math.min(this.wait, 0.5); }
    this.units = this.units.filter((u) => u.car.chase === u);
    if (this.block) {
      const b = this.block, d = Math.hypot(b.x - me.x, b.z - me.z); b.time += dt;
      if (d < BLOCK.crew && this.seen && b.crew > 0 && this.agents.length < AGENTS) { b.crew--; this.alight(b.cars[b.crew % b.cars.length], null, 'mossos'); }
      if (stars < BLOCK.from || d > 260 || (b.time > BLOCK.lasts && d > 60 && !traffic.seen(b, camera))) this.open();
    } else if (stars >= BLOCK.from && this.seen && me.mode !== 'foot' && Math.abs(me.v) > 5 && (this.close -= dt) < 0) { const at = this.ahead(); if (at) this.shut(at); else this.close = 1.5; }
    // Who flees on wheels is hunted: the nearest pushes from behind from two stars on, the next gets before him, the others stay close
    const flees = this.seen && !foot && !flying && Math.abs(me.v) > 4, pack = this.seen && (flees || this.units.some((u) => u.hunt)) ? this.units.filter((u) => u.car.lane && u.crew === FORCES[u.force].crew).sort((a, b) => Math.hypot(a.car.x - me.x, a.car.z - me.z) - Math.hypot(b.car.x - me.x, b.car.z - me.z)) : [];
    for (const u of this.units) {
      const i = pack.indexOf(u), l = Math.hypot(u.car.x - me.x, u.car.z - me.z), on = i >= 0 && !foot && !flying && l < HUNTS[u.hunt ? 1 : 0] && (flees || (u.hunt && Math.abs(me.v) > 1));
      u.hunt = on ? { x: me.x, z: me.z, yaw: me.yaw, v: me.v, long: player.long, wide: player.wide, ram: stars >= HARD && i === 0 && me.mode === 'car', cut: stars >= HARD && i === 1 } : null;
    }
    for (const u of this.units) {
      const c = u.car, d = Math.hypot(c.x - me.x, c.z - me.z), there = c.lane === u.goal.lane && Math.abs(c.s - u.goal.s) < 7, walks = there && foot && slow && !this.there && u.goal.foot > 0;   // no nearer by car: on foot from here, seen or not
      // Traffic may count a stationary queue as normal even behind another patrol.
      u.waiting = foot && slow && this.seen && d < STAYS && !c.turn && Math.abs(c.v) < 0.2 ? (u.waiting ?? 0) + dt : 0;
      u.wants = slow && (this.seen || (foot && !this.there && u.goal.foot > 0)); u.halt = this.seen && slow && (d < (u.halt ? STAYS : NEAR * 0.6) || (foot && there) || u.waiting >= STUCK) || walks || this.agents.some((a) => a.unit === u && (d < 60 || a.comes > 0 || a.lost > 5));
      if (u.halt && c.v < 0.6 && u.crew > 0 && this.agents.length < AGENTS && slow && (walks || (this.seen && (d < STAYS || (foot && there))))) { u.crew--; this.alight(c, u); }
      // Nothing moves before them: on foot from here
      else if (stars && foot && slow && this.last && !c.turn && c.stuck > STUCK && d < LEAVES) { if (u.crew > 0 && this.agents.length < AGENTS) this.tells('stuck'); for (; u.crew > 0 && this.agents.length < AGENTS; u.crew--) this.alight(c, u); this.plan = 0; }
    }

    let hold = false; this.ways.tick(dt);
    this.agents = this.agents.filter((a) => {
      const d = Math.hypot(a.x - me.x, a.z - me.z), w = a.walker; a.comes = this.last && Math.hypot(a.x - this.last.x, a.z - this.last.z) < 20 ? 0 : a.comes - dt; a.lost = a.comes > 0 || (this.seen && d < 45 && (slow || d < 12)) ? 0 : a.lost + dt;
      if (!a.fallen) this.crowd.struck(a, player); if (a.fallen) { this.crowd.lie(a, dt); return true; }
      const home = a.unit?.car.chase === a.unit ? a.unit.car : null, back = a.lost > 5, to = back && home ? home : this.last ?? me, l = Math.hypot(to.x - a.x, to.z - a.z) || 1;
      if ((back && home && (l < 3 || (a.lost > 40 && !traffic.seen(a, camera)))) || d > (a.comes > 0 || (back && home) ? WALK : 90) || (back && !home && (a.lost > 25 || !traffic.seen(a, camera)))) { if (home) a.unit.crew++; this.extras.free(a); return false; }
      const by = this.guide(a, to, dt) ?? to, far = Math.hypot(by.x - a.x, by.z - a.z) || 1; let gx = (by.x - a.x) / far, gz = (by.z - a.z) / far; if ((a.aside -= dt) > 0) [gx, gz] = [gx * 0.3 - gz * a.way, gz * 0.3 + gx * a.way];
      const turn = Math.atan2(-gx, -gz) - a.yaw, off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))), want = by.stay || l < (to === home ? 2 : 0.9) ? 0 : (4.3 + 0.12 * stars + FORCES[a.force].pace) * (off > 0.9 ? 0.45 : 1); if (a.v > 2 && a.leap <= 0 && this.ways.hurdle(a)) a.leap = 0.9;   // slower round a sharp corner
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
