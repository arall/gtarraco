import * as THREE from 'three';
import { RAIL } from '../city/railway.js';
import { SHADOW } from '../engine/sight.js';
import { chance } from './cars.js';
import { Decals, onFace, onSide, paint, paintBoards, paintMarks, shape } from './rolling.js';
import { IDLE, SIZE, Timetable, made } from './timetable.js';

/** The trains on their rails: which runs when is in timetable.js, what they look like in rolling.js. */
const REACH = 1700, FAR = 150, BACK = 8, WORDS = 380, INSIDE = 85, MOST = { a447: 14, b447: 7, a449: 6, b449: 9, loco: 5, grain: 26, coal: 28, coil: 30, box: 24, tank: 24, coach: 2, can40: 24, can20: 24 };   // metres they are drawn, metres from which they wear the light body and how much later they put it off, with words, with seats
const PAINTS = [0x3f6485, 0x84453d, 0xa3a199, 0x4d6e59, 0x9c6a42, 0x46586a, 0x74434a, 0xb3ad9f].map((c) => new THREE.Color(c));
const boardOf = (t) => (t.line ? `${t.line} ${t.for}` : 'Fora de servei');

export class Trains {
  constructor(plan, times) {
    Object.assign(this, { plan, group: new THREE.Group(), cars: [], table: new Timetable(plan.routes, times) }); this.time = this.table.start();
    // what stands in the sidings: a unit out of service and a works train
    this.idle = IDLE.map(([route, stock, k], n) => { const track = this.table.tracks[route]; return { t: { n: 900 + n, line: '', for: '', kind: 'still', stock, ...made(stock) }, track, s: track.l * k, v: 0, until: Infinity }; });
    const skin = paint(), can = paint({ roughness: 0.6 }), inside = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x20211f });
    // Far side first, then the near one. As one material of two sides three.js would work out its program anew for each, in every picture.
    this.glass = [THREE.BackSide, THREE.FrontSide].map((side) => new THREE.MeshPhongMaterial({ color: 0x0d1417, specular: 0x9aa4a8, shininess: 90, transparent: true, opacity: 0.8, side, reflectivity: 0.2, combine: THREE.MixOperation }));
    this.kinds = {}; this.lean = {};
    for (const [kind, most] of Object.entries(MOST)) {
      const s = shape(kind), add = (g, m, dark) => { if (!g) return null; const o = new THREE.InstancedMesh(g, m, most); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; o.userData.dark = dark; this.group.add(o); return o; };
      this.kinds[kind] = { skin: add(s.skin, /^can/.test(kind) ? can : skin, true), far: add(shape(kind, true).skin, /^can/.test(kind) ? can : skin, true), inside: add(s.inside, inside), glass: add(s.glass, this.glass) }; this.lean[kind] = s.lean; if (/^can/.test(kind)) for (const n of ['skin', 'far']) this.kinds[kind][n].setColorAt(0, PAINTS[0]);
      const { glass } = this.kinds[kind]; if (glass) { glass.renderOrder = 1; for (const i of [0, 1]) glass.geometry.addGroup(0, Infinity, i); }
    }
    this.marks = paintMarks(); this.words = new Decals(this.marks.canvas, 420, (o) => new THREE.MeshLambertMaterial({ ...o, color: 0xc4c0b8, opacity: 0.92 })); this.words.mesh.renderOrder = 2;
    this.boards = paintBoards([...new Set([...this.table.trains, ...this.idle.map((e) => e.t)].map(boardOf))]); this.shown = new Decals(this.boards.canvas, 80, (o) => new THREE.MeshBasicMaterial(o)); this.shown.mesh.renderOrder = 2;
    this.lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 60); this.lights.setColorAt(0, new THREE.Color()); this.lights.count = 0; this.lights.frustumCulled = false; this.group.add(this.words.mesh, this.shown.mesh, this.lights);
    this.made = new Map(); this.away = new Set(); this.move();
  }

  /** The windows mirror what the panes of the houses do. */
  mirror(texture) { for (const m of this.glass) { m.envMap = texture; m.needsUpdate = true; } }

  /** What is written on a vehicle and painted on it by night; always the same for the same one. */
  marked(t, i, kind) {
    const key = `${t.n},${i}`; if (this.made.has(key)) return this.made.get(key);
    const { cells, tags, pieces } = this.marks, d = (k) => chance(t.n, i, k), one = (l, k) => l[Math.floor(d(k) * l.length)], w = [], b = [], half = SIZE[kind][0] / 2, lean = this.lean[kind];
    if (kind === 'a447') {
      const back = (y) => Math.atan2(lean(y + 0.1) - lean(y - 0.1), 0.2); w.push([onFace(0, 1.72, lean(1.72) - 0.02, 0.5, 0.5, back(1.72)), cells.R], [onFace(0.95, 3.2, lean(3.2) - 0.02, 0.36, 0.13, back(3.2)), cells[`n447${Math.floor(d(1) * 6)}`]]);
      for (const e of [-1, 1]) w.push([onSide(e, 3.12, -half + 5.1, 1.15, 0.36), cells.rodalies]); b.push([onFace(-0.1, 3.21, lean(3.21) - 0.025, 1.25, 0.27, back(3.21))]);
    } else if (kind === 'a449') {
      const back = (y) => Math.atan2(lean(y + 0.1) - lean(y - 0.1), 0.2); w.push([onFace(0, 1.22, lean(1.22) - 0.03, 0.95, 0.3, back(1.22)), cells.renfe]); b.push([onFace(0, 3.06, lean(3.06) - 0.03, 1.3, 0.2, back(3.06))]); for (const e of [-1, 1]) w.push([onSide(e, 3.12, -half + 5.6, 1.15, 0.36), cells.rodalies]);
    } else if (kind === 'loco') { for (const e of [-1, 1]) w.push([onSide(e, 2.65, -e * 3.6, 2.3, 0.72, 1.5), cells.white], [onSide(e, 2.05, -e * 3.4, 1.9, 0.36, 1.5), cells.goods]); w.push([onFace(0, 1.6, -SIZE.loco[0] / 2 + 0.52, 0.75, 0.18), cells[`n253${Math.floor(d(1) * 4)}`]]); }
    if (kind[1] === '4') for (const e of [-1, 1]) b.push([onSide(e, 3.13, kind === 'b447' ? 2.2 : 3.6, 1.1, 0.2)]);
    // graffiti: seldom on the newer units, often on wagons, the works coach is covered with them
    const [often, y, high, x] = { a447: [0.42, 1.75, 1.35, 1.487], b447: [0.42, 1.75, 1.35, 1.487], a449: [0.2, 1.7, 1.2, 1.487], b449: [0.2, 1.7, 1.2, 1.487], loco: [0.75, 1.75, 1.05, 1.5], grain: [0.6, 2.75, 1.35, 1.5], coal: [0.45, 2.65, 1.15, 1.5], coil: [0.7, 1.95, 1.25, 1.475], tank: [0, 0, 0, 0], box: [0, 0, 0, 0], coach: [1, 1.72, 1.35, 1.43] }[kind];
    for (const e of [-1, 1]) {
      const most = Math.max(3, SIZE[kind][0] - 5.4), wide = Math.min(high * 5.4, most); if (d(10 + e) < often * (kind === 'coach' ? 1 : 0.62)) w.push([onSide(e, y, (d(20 + e) - 0.5) * (most - wide), wide, high, x), one(pieces, 30 + e)]); if (kind === 'coach') w.push([onSide(e, 1.6, 6.9 * (d(3) < 0.5 ? 1 : -1), 5, 1.1, x + 0.002), one(pieces, 50 + e)]);
      if (d(40 + e) < often) w.push([onSide(e, y - 0.15 + d(4) * 0.4, (d(60 + e) - 0.5) * most, 1.5, 0.75, x + 0.003), one(tags, 70 + e)]);
    }
    if (kind === 'loco' && d(80) < 0.6) w.push([onFace(0.2, 1.62, -SIZE.loco[0] / 2 + 0.515, 1.3, 0.6), one(tags, 81)]); if (kind === 'a447' && d(80) < 0.3) w.push([onFace(-0.55, 1.62, lean(1.62) - 0.025, 0.9, 0.45, 0.32), one(tags, 82)]);
    const out = { w, b }; this.made.set(key, out); return out;
  }

  update(dt, camera) { this.time += dt; if (this.time > this.table.day) this.time = 0; this.move(camera); }

  move(camera) {
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), euler = new THREE.Euler(), local = new THREE.Matrix4(), put = (m, c) => { if (!m || m.count === m.instanceMatrix.count) return; if (c) m.setColorAt(m.count, c); m.setMatrixAt(m.count++, matrix); };
    this.cars.length = 0; for (const k of Object.values(this.kinds)) for (const m of Object.values(k)) if (m) m.count = 0; this.words.mesh.count = this.shown.mesh.count = this.lights.count = 0;
    this.trains = [...this.table.now(this.time), ...this.idle];
    for (const e of this.trains) e.t.cars.forEach((u, i) => {
      const [long, base, off = 0] = SIZE[u.kind], nose = (u.turn ? -1 : 1) * (e.back ? -1 : 1), s = e.s - (e.back ? -u.at : u.at) - nose * off, b = base / 2; if (s - b < 0 || s + b > e.track.l) return;   // a car comes in when both its bogies are on the map
      const [p, q] = [e.track.at(s + b), e.track.at(s - b)], [y0, y1] = [p, q].map((c) => this.plan.level(...c) + RAIL), yaw = Math.atan2(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2 - Math.sin(yaw) * nose * off, z = (p[1] + q[1]) / 2 - Math.cos(yaw) * nose * off;
      const car = { x, y: (y0 + y1) / 2, z, yaw, half: long / 2, v: e.v }; this.cars.push(car); const far = camera ? Math.hypot(x - camera.position.x, z - camera.position.z) : 0; if (far > REACH) return;
      euler.set(nose * Math.asin((y0 - y1) / base), yaw + (nose < 0 ? Math.PI : 0), 0, 'YXZ'); matrix.compose(at.set(x, car.y, z), turn.setFromEuler(euler), one);
      const k = this.kinds[u.kind], id = `${e.t.n},${i}`, light = far > FAR - (this.away.has(id) ? BACK : 0), body = light ? 'far' : 'skin'; if (light) this.away.add(id); else this.away.delete(id); put(k[body]); put(k.glass); if (far < INSIDE) put(k.inside);
      if (u.kind === 'box') { const keep = matrix.clone(), two = chance(e.t.n, i, 5) < 0.45; for (const [kind, dz] of two ? [['can20', -6.2], ['can20', 0], ['can20', 6.2]] : [['can40', -3.1], ['can20', 6.2]]) { const c = chance(e.t.n, i, 6 + dz); if (c < 0.1) continue; matrix.copy(keep).multiply(local.makeTranslation(0, 0, dz)); put(this.kinds[kind][body], PAINTS[Math.floor(c * PAINTS.length)]); } matrix.copy(keep); }
      if (far < WORDS) { const { w, b: boards } = this.marked(e.t, i, u.kind); for (const [m, cell] of w) this.words.put(matrix, m, cell); if (boards.length) { const cell = this.boards.cells.get(boardOf(e.t)); for (const [m] of boards) this.shown.put(matrix, m, cell); } }
      const cab = u.kind[0] === 'a' ? this.lean[u.kind](1.25) - 0.03 : u.kind === 'loco' ? -SIZE.loco[0] / 2 + 0.5 : null;
      if (cab !== null && e.t.kind !== 'still' && (i === 0 || i === e.t.cars.length - 1)) for (const d of [-1, 1]) { if (this.lights.count === 60) break; local.copy(onFace(d * 0.98, 1.24, cab, 0.36, 0.13)); this.lights.setColorAt(this.lights.count, nose > 0 ? WHITE : RED); this.lights.setMatrixAt(this.lights.count++, local.premultiply(matrix)); }
    });
    for (const k of Object.values(this.kinds)) for (const m of Object.values(k)) if (m) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    this.words.sent(); this.shown.sent(); this.lights.visible = this.lights.count > 0; this.lights.instanceMatrix.needsUpdate = this.lights.instanceColor.needsUpdate = true;
  }

  /** Only the bodies throw shadows. To be called when all else that moves has been told to. */
  shadows() { this.group.traverse((m) => { if (m.isMesh) { m.castShadow = !!m.userData.dark; if (m.userData.dark) m.layers.enable(SHADOW); else m.layers.disable(SHADOW); } }); }

  /** Moves the point `p` {x, z} at height y sideways out of the trains; returns the push direction, or null. */
  push(p, r, y) {
    let hit = null; const W = 1.5;
    for (const c of this.cars) {
      if (Math.abs(y - c.y) > 2.5) continue;   // under a bridge
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = p.x - c.x, dz = p.z - c.z, u = dx * k - dz * s; if (Math.abs(dx * s + dz * k) > c.half + r || Math.abs(u) >= W + r) continue;
      const e = u < 0 ? -1 : 1, d = W + r - Math.abs(u); hit = { x: k * e, z: -s * e, into: c.v }; p.x += hit.x * d; p.z += hit.z * d;
    }
    return hit;
  }

  /** For the ear: the nearest car that moves, and whether a train is about to stop at the platform. */
  heard(x, z) {
    let near = null, best = Infinity; for (const c of this.cars) { const d = Math.hypot(c.x - x, c.z - z); if (c.v > 1 && d < best) { best = d; near = c; } }
    return { near, stopping: this.trains.some((e) => e.t.kind === 'train' && e.until > 15 && e.until < 24) };
  }
}
const WHITE = new THREE.Color(0xfff4d8), RED = new THREE.Color(0xd01212);
export const loadTimes = async () => { const r = await fetch(`${import.meta.env.BASE_URL}city/timetable.json`); if (!r.ok) throw new Error('timetable.json'); return r.json(); };
