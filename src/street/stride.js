import * as THREE from 'three';
import { clamp, follow, smooth } from './locomotion/curves.js';
import { Locomotion } from './locomotion/locomotion.js';
import { describe } from './locomotion/rig.js';

/**
 * How the player moves on foot: walks, runs, turns, starts, stops, jumps and crouches. The movement comes from src/street/locomotion/, which works on a flat floor
 * in metres of the town; here it is laid on the bones of `Human` (human.js), and the feet on the ground there is: kerbs, steps, slopes.
 * Only for the player: some 0.1 ms a frame, too much for a crowd.
 */
const BONES = { hips: 'pelvis', spine: 'waist', chest: 'chest', neck: 'neck', head: 'head' }, LIMB = { collar: 'Clav', upper: 'Arm', lower: 'Fore', hand: 'Hand', thigh: 'Thigh', shin: 'Shin', foot: 'Foot', toe: 'Toe' };
for (const [id, e] of [['L', 'l'], ['R', 'r']]) for (const [k, n] of Object.entries(LIMB)) BONES[k + id] = e + n;
export const NAMES = Object.freeze(BONES);
/** The sole from the side, [ahead, up] in metres: the back half from under the ankle, the front from the joint of the toes. Read from the trainers of public/people/folk/. */
const HEEL = [[-0.07, 0.014], [-0.062, 0.005], [-0.045, 0], [0, 0], [0.128, 0]], TOES = [[-0.009, 0], [0, 0], [0.045, 0.001], [0.07, 0.008], [0.081, 0.018]];
const TILTS = 0.3, EDGE = 0.07, SAMPLE = 0.08, LEDGE = 0.3;   // most a foot tilts with the ground, radians; a difference in metres under one foot that is an edge and no slope; metres between two looks at the ground, and the rise within three of them that nobody treads on

const TURNED = 0.65, HEIGHT = 0.45, TUCKS = 0.25;   // radians the palms turn inwards at a run; metres the hips rise in a jump, and the feet more than they

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const q1 = Q(), q2 = Q(), hip = V(), to = V(), ax = V(), ay = V(), az = V(), m = new THREE.Matrix4();

export class Stride {
  /** `floor(x, z)`: height of the ground there. */
  constructor(human, floor = () => 0) { this.human = human; this.floor = floor; this.motion = null; this.wants = 0; }

  /** Another way of moving takes over; the next `update` begins from standing where he is then. */
  drop() { if (!this.motion) return; this.motion = null; this.wants = 0; for (const b of Object.values(this.human.bones)) b.quaternion.identity(); }

  /** The same, but the bones stay as they are: somebody else takes them from there. */
  leave() { this.motion = null; this.wants = 0; }

  get grip() { return this.motion?.grip ?? 1; }
  get airborne() { return !!this.motion && this.motion.airborne && !!(this.motion.leap || this.motion.bound); }
  get jumps() { return !!(this.motion?.leap || this.motion?.bound || this.motion?.asked); }
  /** Metres his hips are over where they are when he stands. */
  get rise() { return this.motion?.rise ?? 0; }
  /** The same without the rise and fall of his steps, for the camera. */
  get lift() { return this.motion?.lift ?? 0; }
  /** 0 standing to 1 crouching. */
  get low() { return this.motion?.squat.x ?? 0; }
  /** Metres of wall he gets over now. The same from take-off to landing: whoever jumps in time is over, though a foot may brush the top. */
  get clears() { return this.airborne ? HEIGHT + TUCKS : 0; }
  crouch(on) { this.wants = on ? 1 : 0; }
  jump(height = HEIGHT) { if (this.motion && !this.jumps) this.motion.jump({ height }); }

  begin(at) {
    this.at = at;
    const { bones: b } = this.human, d = (n) => b[n].position, [thigh, calf, foot, toe] = ['lThigh', 'lShin', 'lFoot', 'lToe'].map(d), ankle = this.human.leg[2], ball = [ankle + toe.y, Math.hypot(toe.x, toe.z)];
    this.body = describe({ thigh: calf.length(), calf: foot.length(), ankle, hip: thigh.toArray(), ball, broad: 3, rear: HEEL, front: TOES.map(([z, y]) => [z, y - ball[0]]) });
    // Our limbs do not hang quite straight at rest, those of the movement do.
    this.fix = {}; for (const e of ['L', 'R']) for (const [a, next] of [['upper', 'lower'], ['lower', 'hand'], ['thigh', 'shin'], ['shin', 'foot']]) this.fix[a + e] = Q().setFromUnitVectors(d(BONES[next + e]).clone().normalize(), DOWN);
    this.motion = new Locomotion(this.body, at); this.feet = this.motion.legs.map((leg) => { const h = this.under(leg); return { ...h, from: h.y, tilt0: h.tilt, to: { x: h.y, v: 0 }, lean: { x: h.tilt, v: 0 }, up: false }; });
    this.base = { x: this.feet.reduce((s, f) => s + f.y / 2, 0), v: 0 }; this.sink = { x: 0, v: 0 }; this.grade = { x: 0, v: 0 }; this.even = { x: 1, v: 0 }; this.mine = { x: this.floor(at.x, at.z), v: 0 }; this.shut = { x: 0, v: 0 };
  }

  /** Height of the ground at (x, z) as far as one can tread there from where the body stands: on from a wall, a ledge or a drop it stays as it was before it. */
  tread(x, z) {
    const { x: X, z: Z } = this.at, n = Math.max(1, Math.ceil(Math.hypot(x - X, z - Z) / SAMPLE)), last = [this.floor(X, Z)];
    for (let i = 1; i <= n; i++) { const y = this.floor(X + (x - X) * i / n, Z + (z - Z) * i / n), from = last[Math.max(0, i - 3)]; if (Math.abs(y - from) > LEDGE) return from; last.push(y); }
    return last[n];
  }

  /** What lies before and behind him along his way: `grade`, its rise a metre, and `even`, 1 on a slope or the flat down to 0 on steps and kerbs. */
  way({ x, z, yaw, vx, vz }, dt) {
    const v = Math.hypot(vx, vz), s = v > 0.2 ? vx / v : Math.sin(yaw), c = v > 0.2 ? vz / v : Math.cos(yaw), h = []; for (let i = -4; i <= 4; i++) h.push(this.tread(x + s * i * 0.1, z + c * i * 0.1));
    const rise = h.reduce((q, y, i) => q + y * (i - 4), 0) / 6, mean = h.reduce((q, y) => q + y, 0) / 9, off = Math.max(...h.map((y, i) => Math.abs(y - mean - rise * (i - 4) * 0.1)));
    follow(this.grade, clamp(rise, -0.4, 0.4), dt, 0.12); this.mean = mean; follow(this.even, 1 - smooth((off - 0.012) / 0.03), dt, 0.1);
  }

  /** The ground under a foot: its height below the ankle and how it slopes. */
  under({ x, z, yaw }) {
    const s = Math.sin(yaw), c = Math.cos(yaw), a = this.tread(x - s * 0.05, z - c * 0.05), b = this.tread(x + s * 0.13, z + c * 0.13), d = b - a;
    return Math.abs(d) > EDGE ? { y: Math.max(a, b), tilt: 0 } : { y: a + d * 0.28, tilt: clamp(Math.atan2(d, 0.18), -TILTS, TILTS) };
  }

  /** How far the head turns to where he looks. What lies behind him he does not look at, or the head would jump from one shoulder to the other. */
  gaze({ yaw, look = yaw }) { const a = Math.atan2(Math.sin(look - yaw), Math.cos(look - yaw)); return a * (1 - smooth((Math.abs(a) - 1.5) / 1.1)); }

  /** `at`: { x, y, z, yaw, vx, vz, look, goal: m/s the keys ask for, rest: `Paces.rests` while he brakes } of the player, yaw as the game has it: 0 looks to -z. After his group stands there. */
  update(dt, at) {
    const now = { x: at.x, z: at.z, yaw: at.yaw + Math.PI, vx: at.vx, vz: at.vz, look: at.yaw + Math.PI + this.gaze(at) };
    if (this.motion && Math.hypot(now.x - this.motion.root.x, now.z - this.motion.root.z) > 1.5) this.motion = null;
    if (!this.motion) this.begin(now);
    if (!(dt > 0)) dt = 1e-3;
    this.at = now; const { motion, human } = this; motion.crouch = this.wants; motion.goal = at.goal ?? Infinity; motion.rest = at.rest ?? null; human.time += dt; human.pace = Math.hypot(at.vx, at.vz);
    this.way(now, dt); const g = this.grade.x * this.even.x * smooth(human.pace / 1.2);   // up or down a slope the steps are shorter; up he leans into it, down a little back
    motion.style.cadence = 1 + (g > 0 ? 1.1 : -0.9) * g; motion.style.lean = (g > 0 ? 38 : 14) * g;
    const pose = motion.update(dt, now); this.ground(dt, pose, at); this.lay(pose, at, dt);
  }

  /** Lifts and lowers each foot with the ground, and the hips so that both legs reach. */
  ground(dt, { position, world }, at) {
    const { motion, feet, body } = this; 
    motion.legs.forEach((leg, i) => {
      const f = feet[i], rises = motion.leap?.stage === 'air' ? clamp(motion.clock / motion.path.time, 0, 1) : leg.s;
      if (leg.swinging) {
        if (!f.up) { Object.assign(f, { up: true, from: f.y, tilt0: f.tilt }); f.to.x = f.y; f.to.v = f.lean.v = 0; }
        const g = this.under(leg.target); follow(f.to, g.y, dt, 0.03); follow(f.lean, g.tilt, dt, 0.03);
        // Up a step first and then over it, down one only once past its edge.
        const step = f.to.x > f.from ? smooth(rises / 0.6) : smooth((rises - 0.35) / 0.65), dx = leg.target.x - leg.x, dz = leg.target.z - leg.z, far = dx * dx + dz * dz;
        // On a slope it goes along the ground, as far up as it is ahead.
        const along = far > 0.01 ? clamp(((leg.ankle.x - leg.x) * dx + (leg.ankle.z - leg.z) * dz) / far, 0, 1) : rises; f.y = f.from + (f.to.x - f.from) * (step + (along - step) * this.even.x); f.tilt = f.tilt0 + (g.tilt - f.tilt0) * smooth(rises);
      } else { if (f.up) { f.up = false; f.to.x = f.y; f.to.v = 0; f.lean.x = f.tilt; f.lean.v = 0; } const g = this.under(leg); f.y = follow(f.to, g.y, dt, 0.02); f.tilt = follow(f.lean, g.tilt, dt, 0.03); }
    });
    // A foot that stands tilts about the place it stands on, not about its ankle.
    motion.legs.forEach((leg, i) => { const f = feet[i], s = Math.sin(leg.yaw), c = Math.cos(leg.yaw); f.over = leg.swinging ? 0 : ((leg.ankle.x - leg.x) * s + (leg.ankle.z - leg.z) * c) * Math.tan(f.tilt) * this.even.x; f.back = -body.ankle * Math.sin(f.tilt); });
    const [a, b] = feet, steps = Math.min(a.y, b.y) * 0.6 + Math.max(a.y, b.y) * 0.4; follow(this.mine, this.mean, dt, 0.03); follow(this.base, steps + (this.mine.x - steps) * this.even.x, dt, 0.06 - 0.04 * this.even.x);
    // What a leg that stands still lacks, the hips give.
    const full = (body.thigh + body.calf) * 0.9985; let lacks = 0;
    motion.legs.forEach((leg, i) => { if (leg.swinging) return; this.joint(leg, position, world, hip); const flat = Math.hypot(hip.x - leg.ankle.x, hip.z - leg.ankle.z), most = feet[i].y + feet[i].over + leg.ankle.y + Math.sqrt(Math.max(0.01, full * full - flat * flat)); lacks = Math.max(lacks, hip.y + this.base.x - most); });
    follow(this.sink, lacks, dt, lacks > this.sink.x ? 0.02 : 0.08); this.raise = this.base.x - Math.max(this.sink.x, lacks);
    motion.legs.forEach((leg, i) => this.solve(leg, feet[i], position, world)); this.up = this.raise - at.y;
  }

  joint(leg, position, world, out) { const h = this.body.hip; return out.set(leg.sign * h[0], h[1], h[2]).applyQuaternion(world.hips).add(position); }

  /** The leg again, from hips that are `lift` higher to a foot that is `f.y` higher, with the knee to the same side. */
  solve(leg, f, position, world) {
    const id = leg.sign > 0 ? 'L' : 'R', thigh = world[`thigh${id}`], { body } = this, rise = f.y + f.over - this.raise; if (Math.abs(rise) < 1e-5 && Math.abs(f.tilt) < 1e-4) return;
    this.joint(leg, position, world, hip); to.copy(leg.ankle); to.y += rise; to.x += Math.sin(leg.yaw) * f.back; to.z += Math.cos(leg.yaw) * f.back; ay.subVectors(hip, to); const l = clamp(ay.length(), 0.12, (body.thigh + body.calf) * 0.99999); ay.normalize();
    ax.copy(X).applyQuaternion(thigh); ax.addScaledVector(ay, -ax.dot(ay)).normalize(); az.crossVectors(ax, ay);
    const knee = Math.acos(clamp((l * l - body.thigh ** 2 - body.calf ** 2) / (2 * body.thigh * body.calf), -1, 1)), lead = Math.atan2(body.calf * Math.sin(knee), body.thigh + body.calf * Math.cos(knee));
    thigh.setFromRotationMatrix(m.makeBasis(ax, ay, az)).multiply(q1.setFromAxisAngle(X, -lead)); world[`shin${id}`].copy(thigh).multiply(q1.setFromAxisAngle(X, knee));
    for (const n of ['foot', 'toe']) { const q = world[n + id]; ax.copy(X).applyQuaternion(q); q.premultiply(q1.setFromAxisAngle(ax, -f.tilt)); }
  }

  /** Onto the bones. */
  lay({ position, world }, at, dt) {
    const { human } = this, b = human.bones, back = q2.setFromAxisAngle(UP, -(at.yaw + Math.PI)), done = this.done ??= {}; follow(this.shut, smooth((this.motion.speed - 1.8) / 2.4), dt, 0.12);
    b.pelvis.position.set(position.x - at.x, position.y + this.up, position.z - at.z).applyQuaternion(back);
    for (const [key, name] of Object.entries(BONES)) {
      const w = (done[name] ??= Q()).copy(back).multiply(world[key]); if (this.fix[key]) w.multiply(this.fix[key]); const up = b[name].parent.isBone ? done[b[name].parent.name] : null;
      if (up) b[name].quaternion.copy(q1.copy(up).invert()).multiply(w); else b[name].quaternion.copy(w);
    }
    // Hands as `Human.move` has them. They close by the speed he has, not by the gait, which is ahead of it; no further, for the thumb does not close with the fingers.
    for (const [e, q] of [['l', 1], ['r', -1]]) {
      b[`${e}Hand`].quaternion.multiply(q1.setFromAxisAngle(UP, q * (-0.25 + TURNED * this.shut.x)));
      b[`${e}Grip`].rotation.set(-0.28 - 0.4 * Math.max(this.shut.x, 0.5 * this.low), 0, q * -0.12);
    }
  }
}

const GAINS = 9, BRAKES = 13, TURNS = 0.13, SPINS = [9, 4.6], FULL = 5.2;   // m/s2 at a run; seconds of a turn; radians a second, standing and at FULL m/s
const EASE = 0.025, REACH = 4 * EASE;   // seconds in which a push builds up and in which the speed closes in on what is asked: four to one, so that it never goes past
/** What the keys ask becomes a body with weight: it sets off, brakes and turns quickly, but not at once. */
export class Paces {
  constructor() { this.vx = this.vz = 0; this.ax = this.az = 0; this.spin = { x: 0, v: 0 }; this.was = {}; }

  /** One step of `me` {x, z, yaw, v} towards `v` m/s in direction `yaw`. Gives the place he would reach; `went` takes the one he did. */
  go(me, v, yaw, dt, grip = 1) {
    if (['x', 'z', 'yaw', 'v'].some((k) => me[k] !== this.was[k])) { this.vx = -Math.sin(me.yaw) * me.v; this.vz = -Math.cos(me.yaw) * me.v; this.ax = this.az = this.spin.x = this.spin.v = 0; }   // somebody else has moved him
    const p = { x: me.x, z: me.z, yaw: me.yaw }, wx = -Math.sin(yaw) * v, wz = -Math.cos(yaw) * v, n = Math.max(1, Math.ceil(dt * 120 - 1e-9)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const ex = (wx - this.vx) / REACH, ez = (wz - this.vz) / REACH, now = Math.hypot(this.vx, this.vz), slows = wx * this.vx + wz * this.vz < now * now, most = grip * Math.min(slows ? BRAKES : GAINS, 3 + 1.4 * Math.max(v, now)), size = Math.hypot(ex, ez), k = size > most ? most / size : 1;
      const soon = 1 - Math.exp(-h / EASE); this.ax += (ex * k - this.ax) * soon; this.az += (ez * k - this.az) * soon; this.vx += this.ax * h; this.vz += this.az * h;
      if (v < 1e-3 && Math.hypot(this.vx, this.vz) < 0.06) { this.halt(); }
      p.x += this.vx * h; p.z += this.vz * h;
      const off = v > 1e-3 ? Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) : 0, fast = (SPINS[0] + (SPINS[1] - SPINS[0]) * clamp(now / FULL, 0, 1)) * (0.4 + 0.6 * grip);   // who runs brakes into a turn first
      p.yaw += follow(this.spin, clamp(off / TURNS, -fast, fast), h, 0.03) * h;
    }
    return p;
  }

  /** Where he will stand if nothing is asked any more; null when he stands or `v` m/s are asked. */
  rests(me, v, grip = 1) {
    if (v > 1e-3 || !(this.vx || this.vz)) return null; const t = this.test ??= new Paces(), p = { x: me.x, z: me.z, yaw: me.yaw, v: me.v }; Object.assign(t, { vx: this.vx, vz: this.vz, ax: this.ax, az: this.az }); t.was = { ...p };
    for (let i = 0; i < 90 && (t.vx || t.vz); i++) { const q = t.go(p, 0, p.yaw, 1 / 60, grip); t.went(p, q.x, q.z, q.yaw); } return { x: p.x, z: p.z };
  }

  /** A knock gives him another speed at once. */
  kick(me, vx, vz) { this.vx = vx; this.vz = vz; this.ax = this.az = 0; me.v = this.was.v = Math.hypot(vx, vz); }
  halt() { this.vx = this.vz = this.ax = this.az = 0; }

  /** He came to (x, z); a wall takes the speed that goes into it. `hit`: the way it pushed. */
  went(me, x, z, yaw, hit) {
    if (hit) { const into = this.vx * hit.x + this.vz * hit.z; if (into < 0) { this.vx -= into * hit.x; this.vz -= into * hit.z; } }
    Object.assign(me, { x, z, yaw, v: Math.hypot(this.vx, this.vz) }); this.was = { x, z, yaw, v: me.v };
  }
}
