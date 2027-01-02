import * as THREE from 'three';
import { random } from '../city/buildings.js';
import { KINDS, birdMaterial, birdShape } from './bird_shapes.js';

/**
 * Pigeons in the squares and gulls by the sea. Each flock has a home; they walk and peck there, step aside for who strolls by, and all go up when something fast comes near.
 * In the air they turn about their home, within what is free of walls round it, and come down when it is quiet again. No survey says where they sit: places, numbers and behaviour are invented.
 */
// [kind, x, z, how many, metres they spread, how many of them always in the air and how high]
const HOMES = [['pigeon', -150, 92, 9, 7], ['pigeon', -45, 160, 10, 7], ['pigeon', -330, -28, 8, 6], ['pigeon', 30, -80, 13, 9], ['pigeon', 84, -58, 8, 7], ['pigeon', -404, 122, 11, 8], ['pigeon', -517, -152, 9, 7], ['pigeon', 266, -214, 9, 6], ['pigeon', -340, 322, 7, 6], ['pigeon', 140, 282, 8, 7],
  ['gull', 335, 350, 8, 14, 3, 11], ['gull', 420, 322, 7, 14, 2, 12], ['gull', 215, 392, 0, 24, 4, 19], ['gull', 20, 560, 5, 14, 4, 14], ['gull', 150, 330, 0, 20, 3, 24]];
const SEEN = { pigeon: [10, 35, 18, 45], gull: [18, 50, 30, 80] }, WAKE = 130, WAYS = 24;   // metres: finely and at all, on the ground and then in the air, by the rule of docs/game_standards.md; metres a flock lives; ways in which the free room round a home is known
const TONES = { pigeon: [[1, 1, 1], [1, 1, 1], [1, 1, 1], [0.6, 0.6, 0.66], [0.38, 0.38, 0.42], [1.5, 1.05, 0.82], [2.6, 2.5, 2.3]], gull: [[1, 1, 1], [1, 1, 1], [0.62, 0.54, 0.45]] };
const AIR = { pigeon: { v: 9, beat: 44, glide: 0.35, high: [6, 11] }, gull: { v: 8.5, beat: 17, glide: 0.8, high: [7, 14] } };   // m/s, radians a second, share of the time the wings are still
const SHY = { walk: 1.5, fast: 6.5, speed: 2.6, people: 0.8, calm: 9, still: 3.5 };   // metres at which a walker makes them step aside; metres, and m/s from which on something makes them fly; metres it has to be away before they come down, and who stands still

export class Birds {
  /** `heard(what, x, z)`: wings, a gull, cooing. */
  constructor(scene, ground, blocks, heard = () => {}) {
    Object.assign(this, { ground, blocks, heard, time: 0, flocks: [], flying: 0 }); const rnd = random(6113);
    this.group = new THREE.Group(); this.group.name = 'birds'; scene?.add(this.group);
    HOMES.forEach(([kind, x, z, many, spread, up = 0, high = 0], n) => {
      const at = this.settle(x, z, many > 0); if (!at) return;
      const flock = { kind, ...at, spread, high, free: null, birds: [], awake: false, rnd: random(701 + n), alarm: 0 };
      for (let i = 0; i < many + up; i++) flock.birds.push({ flock, x: at.x, y: 0, z: at.z, yaw: 0, state: 'off', always: i >= many, size: (i >= many ? 1 : 0.93 + 0.14 * rnd()), tone: TONES[kind][Math.floor(rnd() * TONES[kind].length)], phase: rnd() * 6, peck: 0, beat: 0, left: rnd() * 4, v: 0, seed: rnd() });
      this.flocks.push(flock);
    });
    this.meshes = {}; this.most = 48;
    for (const kind of Object.keys(KINDS)) for (const flying of [false, true]) for (const fine of [true, false]) {
      const m = new THREE.InstancedMesh(birdShape(kind, { fine, flying }), birdMaterial(kind, flying), this.most); m.geometry.setAttribute('act', m.acts = new THREE.InstancedBufferAttribute(new Float32Array(this.most * 4), 4)); m.setColorAt(0, new THREE.Color()); m.count = 0; m.visible = m.frustumCulled = false; m.receiveShadow = true;
      this.group.add(m); this.meshes[`${kind}${+flying}${+fine}`] = m;
    }
    this.one = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1); this.c = new THREE.Color();
  }

  /** The nearest place where a bird can stand, or the place itself for those that stay in the air. */
  settle(x, z, stands) {
    if (!stands) return { x, z };
    for (let r = 0; r < 14; r += 1.5) for (let i = 0; i < (r ? 10 : 1); i++) { const a = i * 0.628, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (this.stands(X, Z)) return { x: X, z: Z }; }
    return null;
  }
  stands(x, z, kind) { const k = this.ground.kinds?.kind(x, z); return (k === undefined || k === 'pavement' || k === 'promenade' || k === 'shared' || (k === 'other' && kind !== 'pigeon')) && !this.blocks.push({ x, z }, 0.35, this.ground.top(x, z)); }

  /** Metres free of walls round a home, a little above the ground; what flies stays within. */
  room(f) {
    const y = this.ground.top(f.x, f.z) + 3.2, far = f.kind === 'gull' ? 34 : 24, d = Array.from({ length: WAYS }, (_, i) => { const a = i / WAYS * 2 * Math.PI; return far * this.blocks.free(f.x, f.z, f.x + Math.sin(a) * far, f.z + Math.cos(a) * far, y); });
    f.free = d.map((v, i) => Math.max(1, Math.min(v, d[(i + 1) % WAYS], d[(i + WAYS - 1) % WAYS]) - 1.2));
  }
  limit(f, a) { const u = (((a / (2 * Math.PI)) % 1) + 1) % 1 * WAYS, i = Math.floor(u); return f.free[i] + (f.free[(i + 1) % WAYS] - f.free[i]) * (u - i); }

  /** A place on the ground of a flock. */
  spot(f) {
    for (let i = 0; i < 12; i++) { const a = f.rnd() * 2 * Math.PI, r = Math.sqrt(f.rnd()) * Math.min(f.spread, this.limit(f, a)), x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; if (this.stands(x, z, f.kind)) return { x, z }; }
    return { x: f.x, z: f.z };
  }

  wake(f) { this.room(f); f.awake = true; f.alarm = 0; for (const b of f.birds) { if (b.always) { Object.assign(b, { state: 'air', a: f.rnd() * 6.28, r: 0.35 + 0.6 * f.rnd(), way: f.rnd() < 0.5 ? 1 : -1, high: f.high * (0.75 + 0.5 * f.rnd()), left: Infinity }); this.round(f, b, 0, true); } else Object.assign(b, this.spot(f), { state: 'ground', yaw: f.rnd() * 6.28, v: 0, peck: 0, left: f.rnd() * 3 }), b.y = this.ground.top(b.x, b.z); } }

  up(f, b, x, z) {
    const air = AIR[f.kind], dx = b.x - f.x, dz = b.z - f.z; b.state = 'air'; b.a = Math.atan2(dx, dz); b.r = Math.min(1, Math.hypot(dx, dz) / this.limit(f, b.a)); b.want = 0.45 + 0.5 * f.rnd(); b.high = air.high[0] + (air.high[1] - air.high[0]) * f.rnd(); b.rise = 0; b.left = 5 + 7 * f.rnd(); b.peck = 0;
    b.way = Math.sin(b.a) * (z - f.z) - Math.cos(b.a) * (x - f.x) > 0 ? -1 : 1; if (f.rnd() < 0.2) b.way *= -1;   // away from what came, most of them
  }

  /** One step in the air, in angle and share of the free room about the home: so nobody flies into a house. */
  round(f, b, dt, first = false) {
    const air = AIR[f.kind], lim = this.limit(f, b.a), R = Math.max(1.5, b.r * lim), base = this.ground.top(f.x, f.z); if (b.want !== undefined) b.r += (b.want - b.r) * Math.min(1, dt * 0.7);
    b.a += b.way * air.v / Math.max(R, 4) * dt; const high = b.high + 1.2 * Math.sin(this.time * 0.5 + b.seed * 9), x = f.x + Math.sin(b.a) * b.r * this.limit(f, b.a), z = f.z + Math.cos(b.a) * b.r * this.limit(f, b.a), y = first ? base + high : b.y + Math.max(-2.5, Math.min(4.5, base + high - b.y)) * Math.min(1, dt * 1.6);
    this.fly(f, b, x, y, z, dt);
  }
  fly(f, b, x, y, z, dt) {
    const air = AIR[f.kind], dx = x - b.x, dz = z - b.z, climb = dt ? (y - b.y) / dt : 0; if (dt && Math.hypot(dx, dz) > 1e-4) { const yaw = Math.atan2(-dx, -dz), turn = Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)); b.yaw += turn * Math.min(1, dt * 7); b.bank = (b.bank ?? 0) + (Math.max(-0.7, Math.min(0.7, turn / dt * 0.35)) - (b.bank ?? 0)) * Math.min(1, dt * 4); b.pitch = Math.max(-0.5, Math.min(0.5, climb * 0.08)); }
    b.x = x; b.y = y; b.z = z; const glides = climb < 0.6 && Math.sin(this.time * (0.5 + 0.3 * b.seed) + b.seed * 20) < air.glide * 2 - 1; b.beat += ((glides ? 0.07 : climb > 1.5 ? 1 : 0.72) - b.beat) * Math.min(1, dt * 5); b.phase += air.beat * (glides ? 0.15 : climb > 1.5 ? 1 : 0.8) * dt;
  }

  /** `near`: what might frighten them, [x, z, m/s, half its size]; `walkers`: who strolls by. */
  update(dt, near, walkers, camera) {
    this.time += dt; const { x: ex, z: ez } = camera.position; this.flying = 0;
    for (const f of this.flocks) {
      const d = Math.hypot(f.x - ex, f.z - ez); if (!f.awake) { if (d < WAKE) this.wake(f); else continue; } else if (d > WAKE + 20) { f.awake = false; continue; }
      const threats = near.filter((t) => Math.hypot(t[0] - f.x, t[1] - f.z) < f.spread + SHY.fast + 12), people = walkers.filter((o) => o.walker.group.visible && Math.hypot(o.x - f.x, o.z - f.z) < f.spread + 3);
      if (f.alarm > 0) f.alarm -= dt; let gone = 0;
      for (const b of f.birds) { b.stir = Math.max(0, (b.stir ?? 0) - dt); if (b.state === 'ground') this.walk(f, b, dt, threats, people); else if (b.state === 'down') this.land(f, b, dt); else { this.round(f, b, dt); b.left -= dt; if (b.left < 0) this.comes(f, b, threats); } if (b.wasOn && b.state === 'air') gone++; b.wasOn = b.state === 'ground'; if (b.state !== 'ground') this.flying++; }
      if (gone) this.heard('wings', f.x, f.z, Math.min(1, gone / 5)); else if (dt && f.rnd() < dt / (f.kind === 'gull' ? 14 : 20) && d < 60) this.heard(f.kind === 'gull' ? 'gull' : 'coo', f.x, f.z, 1);
    }
    this.draw(camera);
  }

  walk(f, b, dt, threats, people) {
    let px = 0, pz = 0;
    for (const [x, z, v, size] of threats) {
      const d = Math.hypot(b.x - x, b.z - z) - size; if (v > SHY.speed ? d < SHY.fast * Math.min(1, v / 6 + 0.25) : d < 0.55) { if (v > SHY.speed && f.alarm <= 0) { f.alarm = 2.5;   // from a walker's feet only that one goes up
        for (const o of f.birds) if (o.state === 'ground') o.goes = Math.hypot(o.x - b.x, o.z - b.z) * 0.05 + 0.25 * f.rnd(); } b.goes = Math.min(b.goes ?? 9, 0.05); f.from = [x, z]; }
      else if (v > 0.2 && d < SHY.walk) { px += (b.x - x) / (d + size + 0.01); pz += (b.z - z) / (d + size + 0.01); }
    }
    for (const o of people) { const d = Math.hypot(b.x - o.x, b.z - o.z); if (d < SHY.people + 0.5 && Math.abs(o.v ?? 1) > 0.2) { px += (b.x - o.x) / (d + 0.01); pz += (b.z - o.z) / (d + 0.01); } }
    if (b.goes !== undefined) { b.goes -= dt; if (b.goes <= 0) { b.goes = undefined; this.up(f, b, ...(f.from ?? [f.x, f.z])); return; } }
    const shy = Math.hypot(px, pz); let want = 0;
    if (shy > 0.01) { b.turn = Math.atan2(-px, -pz); b.stir = 0.5; b.peck *= 1 - Math.min(1, dt * 9); want = 1.15; }
    else if (b.stir > 0) want = 0.6;
    else {
      b.left -= dt; if (b.left < 0) { b.does = f.rnd(); b.left = b.does < 0.45 ? 0.8 + 1.8 * f.rnd() : b.does < 0.85 ? 0.7 + 2 * f.rnd() : 1 + 4 * f.rnd(); if (b.does < 0.45) { const far = Math.hypot(b.x - f.x, b.z - f.z) > f.spread * 0.8; b.turn = far ? Math.atan2(b.x - f.x, b.z - f.z) + (f.rnd() - 0.5) : b.yaw + (f.rnd() - 0.5) * 2.4; } }
      if (b.does < 0.45) want = f.kind === 'gull' ? 0.45 : 0.34; const pecks = b.does >= 0.45 && b.does < 0.85 ? Math.max(0, Math.sin(this.time * 7.5 + b.seed * 30)) ** 0.6 : 0; b.peck += (pecks - b.peck) * Math.min(1, dt * 16);
    }
    b.v += (want - b.v) * Math.min(1, dt * 8); if (b.v < 0.02) return;
    if (b.turn !== undefined) b.yaw += Math.atan2(Math.sin(b.turn - b.yaw), Math.cos(b.turn - b.yaw)) * Math.min(1, dt * 7);
    const x = b.x - Math.sin(b.yaw) * b.v * dt, z = b.z - Math.cos(b.yaw) * b.v * dt, y = this.ground.top(x, z); if (Math.abs(y - b.y) > 0.06 || !this.stands(x, z, f.kind)) { b.turn = b.yaw + 1.7 + f.rnd(); b.v = 0; return; }   // neither over a kerb nor against a wall
    b.x = x; b.z = z; b.y = y; b.phase += b.v * (f.kind === 'gull' ? 17 : 28) * dt;
  }

  /** Comes down, if nothing stands about where it would land. */
  comes(f, b, threats) { const to = this.spot(f); if (threats.some(([x, z, v, s]) => Math.hypot(to.x - x, to.z - z) - s < (v > 0.3 ? SHY.calm : SHY.still))) { b.left = 1.5; return; } Object.assign(b, { state: 'down', to, from: [b.x, b.y, b.z], part: 0, long: Math.max(1.6, Math.hypot(b.x - to.x, b.y - this.ground.top(to.x, to.z), b.z - to.z) / 5.5) }); }
  land(f, b, dt) {
    b.part = Math.min(1, b.part + dt / b.long); const k = b.part, g = 1 - (1 - k) ** 2, { to, from } = b, y = this.ground.top(to.x, to.z); this.fly(f, b, from[0] + (to.x - from[0]) * g, from[1] + (y - from[1]) * (k * k * (3 - 2 * k)), from[2] + (to.z - from[2]) * g, dt); if (k > 0.75) { b.beat += (0.95 - b.beat) * Math.min(1, dt * 12); b.phase += AIR[f.kind].beat * 0.5 * dt; b.pitch = 0.45; }
    if (k === 1) Object.assign(b, { state: 'ground', y, v: 0, left: 0.5 + f.rnd(), does: 0.9, bank: 0, pitch: 0 });
  }

  draw({ position: eye }) {
    const { meshes, one, q, e, p, s, c } = this; for (const m of Object.values(meshes)) m.count = 0;
    for (const f of this.flocks) if (f.awake) for (const b of f.birds) {
      const flying = b.state !== 'ground', d = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z), [fine, most] = SEEN[f.kind].slice(flying ? 2 : 0); if (d > most) continue;
      const m = meshes[`${f.kind}${+flying}${+(d < fine)}`], i = m.count; if (i >= this.most) continue;
      m.count++; m.setMatrixAt(i, one.compose(p.set(b.x, b.y + (flying ? 0 : 0.012), b.z), q.setFromEuler(e.set(flying ? b.pitch ?? 0 : 0, b.yaw, flying ? b.bank ?? 0 : 0)), s)); m.setColorAt(i, c.setRGB(...b.tone)); m.acts.setXYZW(i, b.phase, b.peck, b.beat, b.size * Math.min(1, (most - d) / 6));   // at the edge of sight they grow out of nothing
    }
    for (const m of Object.values(meshes)) { m.visible = m.count > 0; if (!m.visible) continue; for (const a of [m.instanceMatrix, m.instanceColor, m.acts]) { a.clearUpdateRanges(); a.addUpdateRange(0, a.itemSize * m.count); a.needsUpdate = true; } }
  }
  /** Those that stand near by, for the dark ground beneath them. */
  *standing({ x, z }, far = 16) { for (const f of this.flocks) if (f.awake) for (const b of f.birds) if (b.state === 'ground' && Math.hypot(b.x - x, b.z - z) < far) yield b; }
}
