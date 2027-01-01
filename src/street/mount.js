import * as THREE from 'three';
import { Stride } from './stride.js';

/**
 * Onto the bike and off it: he goes to its left side (`reach`), takes the bar, swings his right leg over the back wheel and sits down (`on`), or the same the other way (`off`).
 * Between the two poses, standing beside it and `Human.ride`, the bones go straight; feet and hands go by paths of their own. Places are in the space of the bike: forward is -z, its left -x.
 * All numbers are our own, set by eye.
 */
const SIDE = -0.46, ALONG = 0.02, CLEAR = 1.15, GOES = 2.6, LATE = 3.5;   // metres beside the bike and along it where he stands; before and behind it to get round; m/s to it; seconds after which he simply sits on it
const ON = 1.05, OFF = 0.95, TILT = 0.13, ROOM = 0.24, ROUNDS = 0.3;   // seconds; radians the bike leans to him; metres he needs about him; and before a corner at which he turns
const OVER = [[-0.4, 0.5, 0.62], [-0.16, 1.02, 0.78], [0.12, 1.0, 0.68], [0.27, 0.62, 0.36]];   // the way of the right ankle over the back wheel
const soft = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); }, V = (...p) => new THREE.Vector3(...p), Q = () => new THREE.Quaternion(), turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Mount {
  /** `own`: { me, look, walker, bike, stride, ground, blocks, floor }. */
  constructor(own) { Object.assign(this, own, { act: null }); }
  get on() { return !!this.act; }
  /** He has his hands on it: seen from behind. */
  get close() { return !!this.act && this.act.phase !== 'reach'; }
  at(x, z) { const { position: p, rotation: r } = this.bike.group, s = Math.sin(r.y), c = Math.cos(r.y); return { x: p.x + x * c + z * s, z: p.z - x * s + z * c }; }
  free(x, z) { const p = this.at(x, z), q = { ...p }; this.blocks.push(q, ROOM, this.ground.at(p.x, p.z)); return Math.hypot(q.x - p.x, q.z - p.z) < 0.08 && Math.abs(this.ground.top(p.x, p.z) - this.bike.group.position.y) < 0.3; }

  /** To the bike that stands there; false when its left side cannot be reached. */
  begin() {
    const { me, bike } = this; if (this.act || !this.free(SIDE, ALONG)) return false;
    const { position: p, rotation: r } = bike.group, s = Math.sin(r.y), c = Math.cos(r.y), dx = me.x - p.x, dz = me.z - p.z, x = dx * c - dz * s, z = dx * s + dz * c, way = [[SIDE, ALONG]];
    if (x > -0.25) { const end = [Math.sign(z || 1), -Math.sign(z || 1)].map((q) => q * CLEAR).find((e) => this.free(SIDE, e) && this.free(0.2, e)); if (end === undefined) return false; if (Math.abs(z) < CLEAR - 0.15) way.unshift([Math.max(x, 0.45), end]); way.splice(-1, 0, [SIDE, end]); }
    this.act = { phase: 'reach', t: 0, way, still: false, vx: -Math.sin(me.yaw) * me.v, vz: -Math.cos(me.yaw) * me.v }; return true;
  }

  /** Down from it, where it stands now; false when there is no room on its left. */
  leave() {
    const { me, walker, bike, floor } = this; if (this.act || !this.free(SIDE, ALONG)) return false;
    const p = this.at(SIDE, ALONG), yaw = bike.group.rotation.y, y = this.ground.top(p.x, p.z); walker.group.position.set(p.x, y, p.z); walker.group.rotation.set(0, yaw, 0, 'YXZ'); walker.group.scale.setScalar(1);
    new Stride(walker, floor).update(1e-3, { x: p.x, y, z: p.z, yaw, vx: 0, vz: 0 }); this.act = { phase: 'off', t: 0, stand: this.stance(), pedal: me.pedal }; me.v = 0; this.place(1); return true;
  }

  /** How he stands now: group, bones, ankles in the town. */
  stance() {
    const { group, bones } = this.walker; group.updateMatrixWorld(true);
    return { at: group.position.clone(), turn: group.quaternion.clone(), hips: bones.pelvis.position.clone(), bones: Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]), l: bones.lFoot.getWorldPosition(V()), r: bones.rFoot.getWorldPosition(V()) };
  }

  stop() { if (!this.act) return; this.act = null; this.bike.lean.rotation.z = 0; this.walker.group.rotation.set(0, this.me.yaw, 0, 'YXZ'); }

  /** Instead of walking; `goes`: a key asks him to go. Gives 'bike' or 'foot' when he is there. */
  walk(dt, goes) {
    const { act: a, me, look, bike } = this, yaw = bike.group.rotation.y; a.t += dt;
    if (a.phase === 'reach') {
      if (!goes) a.still = true; else if (a.still) { this.stop(); return 'foot'; }   // he would rather go elsewhere
      if (a.t > LATE) return this.sits();
      const face = (to, k) => { const d = turned(to - me.yaw) * Math.min(1, dt * k); me.yaw += d; look.yaw -= d; }, p = this.at(...a.way[0]), dx = p.x - me.x, dz = p.z - me.z, l = Math.hypot(dx, dz), last = a.way.length === 1;
      if (!last && l < ROUNDS) { a.way.shift(); return null; }
      if (l > 0.04 || (last && Math.hypot(a.vx, a.vz) > 0.3)) {
        // he rounds the corners, and close by steps aside rather than turn about
        const want = last ? Math.min(GOES, 0.12 + l * 2.6) : GOES, k = 1 - Math.exp(-dt * 11); a.vx += (dx / (l || 1) * want - a.vx) * k; a.vz += (dz / (l || 1) * want - a.vz) * k; me.v = Math.hypot(a.vx, a.vz); me.x += a.vx * dt; me.z += a.vz * dt; face(last && l < 0.8 ? yaw : Math.atan2(-a.vx, -a.vz), 7);
      } else { me.v = a.vx = a.vz = 0; face(yaw, 11); if (Math.abs(turned(yaw - me.yaw)) < 0.06) { this.stride.leave(); this.act = { phase: 'on', t: 0, u: 0, stand: this.stance(), pedal: me.pedal }; } }
      me.y += (this.ground.top(me.x, me.z) - me.y) * Math.min(1, dt * 18); return null;
    }
    const on = a.phase === 'on', u = Math.min(1, a.t / (on ? ON : OFF)); this.place(on ? u : 1 - u); if (u < 1) return null; if (on) return this.sits(); this.stop(); return 'foot';
  }

  sits() { const { me, look, bike } = this, { x, y, z } = bike.group.position, yaw = bike.group.rotation.y; look.yaw = Math.max(-2.6, Math.min(2.6, turned(look.yaw + me.yaw - yaw))); this.stop(); Object.assign(me, { x, y, z, yaw, v: 0, steer: 0, lean: 0, low: false }); return 'bike'; }

  /** The player himself, for the camera: `u` 0 beside the bike, 1 on it. */
  place(u) { const { me, bike, act: a } = this, { x, y, z } = bike.group.position, k = soft((u - 0.3) / 0.6), yaw = bike.group.rotation.y, d = turned(yaw - me.yaw); a.u = u; Object.assign(me, { x: a.stand.at.x + (x - a.stand.at.x) * k, y: a.stand.at.y + (y - a.stand.at.y) * k, z: a.stand.at.z + (z - a.stand.at.z) * k, yaw, v: 0 }); this.look.yaw -= d; }

  /** Body and bike, while `close`. */
  pose(dt) {
    const { act: a, walker: w, bike } = this, { u, stand, pedal } = a, { bones: b, group, root } = w;
    bike.pose(this.me.rolled, pedal, 0, TILT * soft(u / 0.25) * (1 - soft((u - 0.55) / 0.4))); bike.group.updateMatrixWorld(true);
    w.ride(bike, { pedal, steer: 0, v: 0 }, dt); group.updateMatrixWorld(true); const l = b.lFoot.getWorldPosition(V()), r = b.rFoot.getWorldPosition(V()), k = soft((u - 0.3) / 0.6);
    group.position.lerp(stand.at, 1 - k); group.quaternion.slerp(stand.turn, 1 - k); b.pelvis.position.lerp(stand.hips, 1 - k); b.pelvis.position.y -= 0.035 * Math.sin(Math.PI * u);
    const bends = soft(u / 0.75), from = Q(); for (const [n, q] of stand.bones) b[n].quaternion.copy(from.copy(q).slerp(b[n].quaternion, bends)); group.updateMatrixWorld(true); w.back = root.getWorldQuaternion(Q()).invert();
    // The left foot bears him until he sits, the right one goes over the wheel.
    const lifts = soft((u - 0.74) / 0.26), left = stand.l.clone().lerp(l, lifts); left.y += 0.06 * Math.sin(Math.PI * lifts);
    const way = new THREE.CatmullRomCurve3([stand.r, ...OVER.map((p) => bike.group.localToWorld(V(...p))), r], false, 'centripetal'), s = soft((u - 0.1) / 0.68), swings = Math.sin(Math.PI * s), right = way.getPoint(s);
    this.leg('l', left, V(0.05, 0.1, 1), 0); this.leg('r', right, V(-0.9 * swings, 0.3 - 1.1 * swings, 1 - 0.7 * swings), swings);
    w.grips(bike, soft(u / 0.28), soft((u - 0.42) / 0.3));
  }

  /** `loose`: the foot hangs from the leg and is not held level. */
  leg(e, at, bend, loose) { const { walker: w } = this, b = w.bones, foot = b[`${e}Foot`]; w.reach(`${e}Thigh`, `${e}Shin`, `${e}Foot`, w.root.worldToLocal(at), bend); const level = foot.parent.getWorldQuaternion(Q()).premultiply(w.back).invert(); foot.quaternion.copy(level.slerp(Q().setFromEuler(new THREE.Euler(0.45, 0, 0)), loose)); b[`${e}Toe`].quaternion.identity(); foot.updateMatrixWorld(true); }
}
