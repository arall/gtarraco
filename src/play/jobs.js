import { random } from '../city/buildings.js';

/**
 * Work that can be done again and again: food by bike, passengers, people who need a hospital. One goes to `from`, then to `to`, against the clock; then comes the next.
 * What is asked and paid is in WORK; places are true ones, who orders is made up.
 */
export const WORK = {
  delivery: { wheels: false, pace: 4.2, spare: 45, base: 3.5, every: 0.006, tip: 0.5 },
  taxi: { wheels: true, pace: 7, spare: 50, base: 4, every: 0.012, tip: 0.4 },
  ambulance: { wheels: true, pace: 9, spare: 40, base: 14, every: 0.014, tip: 0.8 },
};
const NEAR = [120, 520], FAR = [260, 1100], ROUGH = 0.03;   // metres to who asks, metres to where he goes; share of the pay that every m/s of a knock costs

export class Jobs {
  /** `door(p)` gives where one stands before a place; `ends(text key, values)` and `paid(sum, share)` tell the player. */
  constructor({ me, city, ground, blocks, places, traffic, extras, zone, door, asks, paid, ends }) {
    Object.assign(this, { me, city, ground, blocks, places, traffic, extras, zone, door, asks, paid, ends, now: null, dice: random((Date.now() % 1e6) + 1), done: 0 });
  }

  can(kind) { return !WORK[kind].wheels || !!(this.traffic && this.extras); }
  start(kind) { this.stop(); this.now = { kind, row: 0 }; if (!this.order()) { this.now = null; this.ends('noWork'); } }
  stop() { this.dismiss(); this.now = null; }
  dismiss() { if (this.now?.guest) { this.extras.free(this.now.guest); this.now.guest = null; } }

  /** The street a spot lies in. */
  street(x, z) {
    let best = 60, name = 'Tarragona';
    for (const s of this.city.streets) if (s.n) for (let i = 1; i < s.p.length; i++) { const [a, b] = [s.p[i - 1], s.p[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < best) { best = d; name = s.n; } }
    return name;
  }
  fits(x, z, from, [least, most]) { const d = Math.hypot(x - from.x, z - from.z); return d > least && d < most && (!this.zone || this.zone.holds(x, z)) && this.ground.inside(x, z, 20) && this.ground.at(x, z) > 0.5; }

  /** The door of some house. */
  house(from, range) {
    const list = this.city.buildings.filter((b) => !b.gone);
    for (let n = 0; n < 400; n++) {
      const r = list[Math.floor(this.dice() * list.length)].r[0], k = r.length / 2, x = r.reduce((s, v, i) => s + (i % 2 ? 0 : v), 0) / k, z = r.reduce((s, v, i) => s + (i % 2 ? v : 0), 0) / k; if (!this.fits(x, z, from, range)) continue;
      const [a, b] = this.door({ x, z }); if (Math.hypot(a - x, b - z) > 25 || Math.hypot(a - x, b - z) < 0.5) continue; return { x: a, z: b, name: this.street(a, b) };
    }
    return null;
  }
  /** The side of a road where a car can stop. */
  kerb(from, range) {
    const list = this.traffic.lanes.filter((q) => q.line.l > 16 && q.k !== 'service' && q.v < 15 && !q.cross.some((c) => Math.abs(c.s - q.line.l / 2) < 5) && (([x, z]) => this.fits(x, z, from, range))(q.p[0]));
    if (!list.length) return null; const q = list[Math.floor(this.dice() * list.length)], a = q.line.at(q.line.l / 2 - 1, {}), b = q.line.at(q.line.l / 2 + 1, {}), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, p = { x: (a.x + b.x) / 2 - (b.z - a.z) / l * 2.7, z: (a.z + b.z) / 2 + (b.x - a.x) / l * 2.7 };
    this.blocks.push(p, 0.4, this.ground.at(p.x, p.z)); return { ...p, name: this.street(p.x, p.z), yaw: Math.atan2(b.z - a.z, a.x - b.x) + Math.PI };
  }
  place(kinds, from, range) { const list = [...this.places.values()].filter((p) => kinds.includes(p.kind) && this.fits(p.x, p.z, from, range)); if (!list.length) return null; const p = list[Math.floor(this.dice() * list.length)], [x, z] = this.door(p); return { x, z, name: p.name }; }

  order() {
    const j = this.now, { me } = this, short = [NEAR, [15, 900], [0, 4000]], long = [FAR, [120, 1500], [40, 4000]], find = (list, f) => { for (const range of list) { const p = f(range); if (p) return p; } return null; };
    const from = j.kind === 'delivery' ? find(short, (r) => this.place(['food', 'bar', 'bakery'], me, r)) : find(short, (r) => this.kerb(me, r)); if (!from) return false;
    const to = j.kind === 'delivery' ? find(long, (r) => this.house(from, r)) : j.kind === 'taxi' ? find(long, (r) => this.kerb(from, r)) : this.hospital(from); if (!to) return false;
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    Object.assign(j, { from, to, far, stage: 0, rough: 0, limit: WORK[j.kind].spare + far * 1.4 / WORK[j.kind].pace, left: null, still: 0 });
    if (WORK[j.kind].wheels) { const who = this.extras.crowd.meet(from.x, from.z, this.dice()); j.guest = this.extras.get(who.look, who); if (j.guest) { const { group } = j.guest.walker; group.position.set(from.x, this.ground.top(from.x, from.z), from.z); group.rotation.set(0, from.yaw, 0, 'YXZ'); } }
    this.asks(); return true;
  }
  hospital(from) { const p = [...this.places.values()].filter((q) => q.kind === 'hospital').sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0]; if (!p) return null; const [x, z] = this.door(p); return { x, z, name: p.name }; }

  get goal() { return this.now && (this.now.stage ? this.now.to : this.now.from); }
  /** What it pays if one arrives now. */
  get pay() { const j = this.now, w = WORK[j.kind], early = Math.max(0, Math.min(1, (j.left ?? j.limit) / j.limit)); return Math.max(1, Math.round((w.base + j.far * w.every) * (1 + w.tip * early + Math.min(0.5, j.row * 0.05)) * Math.max(0.3, 1 - j.rough) * 10) / 10); }
  /** A knock of so many m/s: passengers feel it. */
  knock(speed) { if (this.now?.stage && WORK[this.now.kind].wheels) this.now.rough = Math.min(0.7, this.now.rough + speed * ROUGH); }

  update(dt, camera, flying, passenger=false) {
    const j = this.now, { me } = this; if (!j || dt <= 0) return;
    // Who flies, or jumps over the map, does not work
    if (flying || (this.was && Math.hypot(me.x - this.was[0], me.z - this.was[1]) > 40)) { this.was = null; this.stop(); this.ends('noCheat'); return; } this.was = [me.x, me.z];
    if (j.guest) { const w = j.guest.walker, { x, z } = w.group.position, d = Math.hypot(x - camera.position.x, z - camera.position.z); w.detail(d > 16, d < 32, d); w.move(0, dt); if (Math.hypot(x - me.x, z - me.z) < 60) { w.bones.rArm.rotation.x = -2.7; w.bones.rFore.rotation.x = -0.25 + 0.25 * Math.sin(w.time * 6); } }
    if (j.stage && (j.left -= dt) <= 0) { j.row = 0; this.ends('tooLate'); this.dismiss(); if (!this.order()) this.stop(); return; }
    // A bus can take a courier past the door. Handovers still happen on foot.
    if (passenger) { j.still=0; j.wrong=false; return; }
    const w = WORK[j.kind], g = this.goal, near = Math.hypot(g.x - me.x, g.z - me.z) < (w.wheels ? 11 : 4.5), right = w.wheels ? me.mode === 'car' : me.mode !== 'car';
    j.wrong = near && !right; j.still = near && right && Math.abs(me.v) < (w.wheels ? 0.8 : 2) ? j.still + dt : 0; if (j.still < 0.5) return;
    j.still = 0;
    if (!j.stage) { j.stage = 1; j.left = j.limit; this.dismiss(); this.asks(true); return; }
    const pay = this.pay; j.row++; this.paid(j.kind, pay); if (!this.order()) this.stop();
  }
}
