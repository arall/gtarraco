import * as THREE from 'three';
import { Ragdoll, rise } from './ragdoll.js';

/**
 * What becomes of the player on foot, and of whom he runs into, when he knocks against something: he reels, or falls by the physics (ragdoll.js) and gets up.
 * Nobody calls the police for it: a knock is no attack. Whom he ran into is marked `shoved`, for who shouts after him (src/play/cries.js), and looks at him for a while (`glare`).
 * Things no higher than the knee trip him. All numbers are our own, set by eye.
 */
const FALLS = 4.3, TRIPS = 3.2, REELS = 2.3, STRUCK = 2.5;   // m/s into a wall or post that throw him down; into what is no higher than KNEE; that make him reel; of a car that comes at him
const KNEE = 0.75, CALM = 0.35, LONGEST = 5, AGAIN = 0.7, LASTS = 0.9;   // metres; seconds he lies still, and falls at most; between two knocks; that one reels
const TOUCH = 0.52, HIGH = 1.2;   // metres between the middles of two who run into each other; of height between them
const soft = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Laid over how somebody walks, `t` seconds after a knock: the trunk gives way towards (x, z) of the world, the arms look for a hold. */
export function reels(person, t, { x, z, much = 1 }) {
  const e = much * soft(t / 0.12) * (1 - soft((t - 0.2) / (LASTS - 0.2))); if (e <= 0) return;
  const yaw = person.group.rotation.y, ahead = -(x * Math.sin(yaw) + z * Math.cos(yaw)), left = -(x * Math.cos(yaw) - z * Math.sin(yaw)), { bones: b } = person, sway = Math.sin(t * 13);
  const add = (n, rx, ry, rz) => { const q = b[n].rotation; q.set(q.x + rx * e, q.y + ry * e, q.z + rz * e); };
  add('waist', 0.42 * ahead, 0.18 * left, -0.3 * left); add('chest', 0.3 * ahead, 0.15 * left, -0.18 * left); add('neck', -0.2 * ahead, 0, 0.12 * left); add('head', -0.25 * ahead, 0, 0.15 * left);
  for (const [s, q] of [['l', 1], ['r', -1]]) { add(`${s}Arm`, -0.55 * ahead + 0.25 * sway * q, 0, q * (0.75 + 0.15 * sway)); add(`${s}Fore`, -0.55, 0, 0); }
}

export class Tumbles {
  /** `own`: { me, look, walker, stride, paces, ground, crowd, driving(), hurt(harm), heard(kind, strength, x, z) }. */
  constructor(own) { Object.assign(this, own, { doll: null, up: null, time: 0, wait: 0, reel: null }); }

  /** He lies, falls or gets up: no key moves him. */
  get on() { return !!(this.doll || this.up); }
  /** Share of the speed asked for that he has while he reels. */
  get holds() { return this.reel ? 0.35 + 0.65 * soft((this.reel.t - 0.25) / 0.5) : 1; }
  /** Metres the eye is lower. */
  get low() { return this.on ? Math.max(0, Math.min(1.3, (this.rest ?? 0.93) - this.hips())) : 0; }
  hips() { const { walker: w, me } = this; return w.bones.pelvis.matrixWorld.elements[13] - me.y; }

  stop() { this.doll?.end(); this.doll = this.up = this.reel = null; this.wait = 0; }

  /** After a step: `hit` is how he was pushed out of something, `vx`, `vz` how he came. Gives true when he falls. */
  bump(hit, vx, vz) {
    if (!hit || this.on || this.wait > 0) return false;
    if (hit.into > STRUCK) return this.fall(vx + hit.x * hit.into, vz + hit.z * hit.into, 0.03 * hit.into);
    const into = -(vx * hit.x + vz * hit.z), low = hit.top !== undefined && hit.top < this.me.y + KNEE;
    if (into > (low ? TRIPS : FALLS) && (low ? this.fall(vx, vz, 0.02) : this.fall(vx + hit.x * into * 1.35, vz + hit.z * into * 1.35, 0.02, hit))) return true;   // a wall throws him back
    if (into < REELS) return false;
    this.reels(hit.x, hit.z, 1); this.paces.kick(this.me, vx + hit.x * (into + 0.9), vz + hit.z * (into + 0.9)); this.heard?.('soft', 0.25, this.me.x, this.me.z); return false;
  }

  /** Does he run into somebody? That one reels or falls, and he too loses his step. */
  meets(vx, vz) {
    const { me, crowd } = this; if (this.on || this.wait > 0 || !crowd || Math.hypot(vx, vz) < REELS) return;
    for (const o of crowd.all) {
      if (o.fallen || !o.walker.group.visible || Math.abs(o.y - me.y) > HIGH) continue;
      const dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz) || 1e-3; if (d > TOUCH) continue;
      const nx = dx / d, nz = dz / d, into = (vx + Math.sin(o.yaw) * o.v) * nx + (vz + Math.cos(o.yaw) * o.v) * nz; if (into < REELS) continue;
      this.heard?.('soft', 0.35, o.x, o.z); crowd.part(o); const square = (vx * nx + vz * nz) / Math.hypot(vx, vz);
      if (into > FALLS && square > 0.8 && this.room(o.x, o.z) && crowd.falls?.take(o, true)) { o.fallen = 3; o.time = 0; o.shoved = true; o.doll.hit('chest', [nx * into * 16, 12, nz * into * 16]); } else { o.reel = { t: 0, x: nx, z: nz }; o.v *= 0.3; o.shoved = true; o.glare = 2.2; }
      if (into > FALLS + 1.6 && square > 0.9 && this.fall(vx * 0.7, vz * 0.7, 0.02)) return;
      this.reels(-nx, -nz, 0.8); this.paces.kick(me, o.fallen ? -nx * 1.6 : vx * 0.4, o.fallen ? -nz * 1.6 : vz * 0.4); return;   // back from whom he threw down
    }
  }

  reels(x, z, much) { this.reel = { t: 0, x, z, much }; this.wait = AGAIN; }

  /** Are the physics there, and do they know the ground round this place? */
  room(x, z) { const driving = this.driving(); if (!driving || this.me.low) return null; driving.around(x, z, 0); return driving.holds(x, z) ? driving : null; }

  fall(vx, vz, harm, back) {
    const { me, walker, stride } = this, driving = this.room(me.x, me.z); if (!driving) return false;
    this.rest = this.hips(); walker.group.updateMatrixWorld(true); this.doll = new Ragdoll(driving, walker, { v: [vx, 0.4, vz], stiff: 18, braces: true }); stride.leave(); this.time = 0; this.reel = null;
    const l = Math.hypot(vx, vz) || 1; this.doll.hit('chest', back ? [back.x * 30, 0, back.z * 30] : [vx / l * 22, 0, vz / l * 22]); this.paces.halt(); me.v = 0; this.heard?.('soft', 0.6, me.x, me.z); this.hurt?.(harm); return true;
  }

  /** Every frame, after the physics have moved and instead of his walk while `on`. */
  update(dt) {
    const { me, look, walker, ground } = this; this.wait = Math.max(0, this.wait - dt);
    if (this.reel && (this.reel.t += dt) > LASTS) this.reel = null;
    if (this.doll) {
      this.time += dt; this.doll.update(dt); const { x, z, y } = this.doll.parts.pelvis.p, floor = ground.top(x, z); Object.assign(me, { x, z, y: me.y + (floor - me.y) * Math.min(1, dt * 12), v: 0 });
      if (this.doll.calm < CALM && this.time < LONGEST && y > floor - 1 && this.driving().holds(x, z)) return;
      this.doll.end(); this.doll = null; this.up = rise(walker, ground); const turn = walker.group.rotation.y - me.yaw; me.yaw += turn; look.yaw -= turn; return;
    }
    if (this.up?.(dt)) { this.up = null; this.wait = AGAIN; Object.assign(me, { x: walker.group.position.x, z: walker.group.position.z, y: walker.group.position.y }); }
  }

  /** Laid over his walk. */
  pose() { if (this.reel) reels(this.walker, this.reel.t, this.reel); }
}
