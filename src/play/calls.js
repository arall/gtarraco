import * as THREE from 'three';
import { plate } from '../street/car.js';
import { stops, route, quote, distance } from '../street/calls.js';

const models = { taxi: 'taxi_octavia', ambulance: 'sem_sprinter', police: 'gut_corolla' };

// Metres a second of a whole ride, with its lights and queues: measured by scripts/checks/calls_rides.mjs.
const PACE = 3.9;

// Service cars have a destination but never a suspect. Keep a distinct token on
// the traffic object: after an impact that same object can become another car.
export class Calls {
  constructor({ traffic, me, state, notify, doors, reflect, available }) {
    Object.assign(this, { traffic, me, state, notify, doors, reflect, available });
    this.active = new Map();
  }
  get taxi() { return this.active.get('taxi'); }
  get riding() { return this.taxi?.phase === 'riding' ? this.taxi : null; }
  get pickup() { return this.taxi && !this.riding ? this.taxi.goal.exit : null; }
  offer() {
    if (!this.available() || this.me.mode !== 'foot' || this.me.low) return { error: 'cabFoot' };
    if (!this.state.mark) return { error: 'cabMark' };
    const fare = quote(this.traffic, this.me, this.state.mark);
    if (!fare) return { error: 'callRoad' };
    if (Math.max(this.state.cash, this.state.bank) < fare.price) return { ...fare, error: 'noMoney' };
    return fare;
  }
  async request(kind, at = this.me, fare = null, automatic = false) {
    if (this.active.has(kind)) return false;
    const goal = fare?.pickup ?? stops(this.traffic, at, 65, false).find(p=>route(this.traffic,p,650).turns.size >= 2);
    if (!goal || (kind === 'taxi' && (!fare || fare.error || !this.available() || distance(this.me, goal.exit) > 56))) {
      if (!automatic) this.notify(kind, 'callRoad');
      return false;
    }
    const name = models[kind], { cars } = this.traffic;
    const call = { kind, name, fare, automatic, phase: 'loading', elapsed: 0, retry: 0, ...route(this.traffic, goal, 650) };
    this.active.set(kind, call);
    try {
      if (!cars.kinds[name]) {
        const { working } = await import('../street/working.js');
        if (this.active.get(kind) !== call) return false;
        const k = cars.register(name, working[name]); this.reflect(k.material);
        this.traffic.register(name, k);
      }
      call.phase = 'coming';
      if (!automatic) this.notify(kind, 'callSent');
      return true;
    } catch (error) {
      console.warn('Service vehicle', error);
      this.finish(call, 'callFailed'); return false;
    }
  }
  finish(call, reason) {
    if (this.active.get(call.kind) !== call) return;
    const c = call.car;
    if (c?.call === call) {
      c.call = null;
      if (!c.turn && !c.holds.size) { c.next = this.traffic.choose(c.lane, c); c.more = []; }
    }
    this.dim(call);
    if (this.riding === call) {
      const p = reason === 'cabPaid' ? call.goal.exit : call.origin;
      Object.assign(this.me, { x: p.x, z: p.z, y: this.traffic.ground.top(p.x,p.z), v: 0 });
      this.doors(this.me);
    }
    this.active.delete(call.kind);
    if (reason && !call.automatic) this.notify(call.kind, reason, call.fare);
  }
  reset() { for (const call of this.active.values()) this.finish(call); }
  cancel() { if (this.taxi && !this.riding) this.finish(this.taxi, 'cabCancelled'); }
  get canBoard() {
    const c = this.taxi?.car, p = this.me;
    return this.taxi?.phase === 'waiting' && c?.call === this.taxi && p.mode === 'foot' && !p.low &&
      distance(c,p) < 4.5 && Math.abs(p.y-c.y) < 1 && this.traffic.cars.blocks.free(c.x,c.z,p.x,p.z,c.y+.5) === 1;
  }
  use() {
    if (this.riding) return true;
    if (!this.canBoard) return false;
    const call = this.taxi, c = call.car, { me, state } = this;
    if (Math.max(state.cash, state.bank) < call.fare.price) { this.finish(call,'noMoney'); return true; }
    Object.assign(call, call.fare.ride, { phase: 'riding', halt: false, elapsed: 0, origin: { x: me.x, z: me.z, yaw: me.yaw } });
    c.next = this.traffic.choose(c.lane, c); c.more = []; me.v = 0;
    this.doors(c); this.notify('taxi', 'cabGo', call.fare); return true;
  }
  /** Seconds that the rest of the ride would take. */
  get rest() {
    const { car, metres, goal } = this.riding, left = car.turn ? (metres.get(car.turn.to) ?? goal.s) + car.turn.line.l - car.s : (metres.get(car.lane) ?? goal.s) - car.s;
    return Math.max(0, left) / PACE;
  }
  /** Takes the taxi to where the ride ends. It waits there, and the ride is not over, until `held` is false; false while the place is taken. */
  skip() {
    const call = this.riding, { car, goal } = call;
    if (!this.traffic.shift(car, goal.lane, goal.s)) return false;
    call.held = call.halt = true; call.elapsed = 0;
    Object.assign(this.me, { x: car.x, y: car.y, z: car.z, yaw: car.yaw, v: 0 });
    return true;
  }
  dispatch(call, camera) {
    const year = call.kind === 'taxi' ? 2016 : 2025, t = this.traffic;
    const c = t.summon({ name: call.name, year, colour: new THREE.Color(), code: plate(year,t.dice(),t.dice()), call, temper: .45 }, camera);
    if (!c) { call.retry = .6; return; }
    call.car = c;
    if (call.kind !== 'taxi') {
      const lamp = call.lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,4),new THREE.MeshBasicMaterial({color:0x459fff,toneMapped:false}),2);
      lamp.frustumCulled = false; lamp.count = 0; t.group.add(lamp);
    }
  }
  recall(call) {
    const { car } = call; call.car = null; call.retry = 0; this.traffic.gone(car); this.dim(call);
  }
  dim(call) {
    const { lights } = call; if (!lights) return;
    lights.removeFromParent(); lights.geometry.dispose(); lights.material.dispose(); lights.dispose(); call.lights = null;
  }
  flash(call) {
    const { car, lights, name } = call, { cars, time } = this.traffic, k = cars.kinds[name];
    const side = Math.floor(time*5)%2 ? 1 : -1, sem = call.kind === 'ambulance';
    const spots = sem ? [.346,.934] : [k.bar]; lights.count = 0;
    const m = cars.place(car), local = new THREE.Matrix4();
    for (const s of spots) {
      local.makeScale(sem ? .21 : .18, sem ? .094 : .064, sem ? .255 : .16)
        .setPosition(side * (sem ? .594 : .416), k.top(s) + (sem ? -.01 : .112), (s-.5)*k.L);
      lights.setMatrixAt(lights.count++,local.premultiply(m));
    }
    lights.instanceMatrix.needsUpdate = true;
  }
  siren(nearest) {
    for (const { car, kind, phase } of this.active.values()) if (car && kind !== 'taxi' && phase === 'coming' && (!nearest || distance(car,this.me) < distance(nearest,this.me))) nearest = car;
    return nearest;
  }
  update(dt, camera) {
    for (const call of this.active.values()) {
      const { car, kind, goal, phase, fare } = call;
      if (phase === 'loading') continue;
      call.elapsed += dt;
      if (fare && !call.skips && !this.available()) { this.finish(call,'cabCancelled'); continue; }
      if (call.elapsed > (phase === 'riding' ? 180 + fare.length / 2 : phase === 'waiting' ? 60 : 240) ||
          (car && car.call !== call) || (phase !== 'riding' && distance(this.me,goal) > 340)) { this.finish(call,'callFailed'); continue; }
      if (!car) { if ((call.retry -= dt) <= 0) this.dispatch(call,camera); continue; }
      // Held up on the way, out of sight: another one comes from elsewhere.
      if (phase === 'coming' && car.stuck > 20 && !this.traffic.seen(car,camera)) { this.recall(call); continue; }
      if (call.lights) this.flash(call);
      if (phase === 'waiting') { if (!fare && call.elapsed > 15) this.finish(call); continue; }
      if (phase === 'riding') Object.assign(this.me, { x: car.x, y: car.y, z: car.z, yaw: car.yaw, v: 0 });
      if (call.held) continue;
      if (car.turn || car.lane !== goal.lane || car.v > .25 || Math.abs(goal.s-car.s) > 1.3) continue;
      if (phase === 'riding') {
        const { exit } = goal, { cars, ground } = this.traffic;
        if (cars.blocks.push({ ...exit },.32,ground.top(exit.x,exit.z)) || this.traffic.push({ ...exit },.32)) continue;
        if (!this.state.pay(fare.price)) { this.finish(call,'noMoney'); continue; }
        this.finish(call,'cabPaid'); this.state.save();
      } else {
        call.halt = true; call.phase = 'waiting'; call.elapsed = 0;
        if (!call.automatic) this.notify(kind, 'callHere');
      }
    }
  }
}
