import * as THREE from 'three';
import { SHADOW } from '../engine/sight.js';
import { lighterReady } from '../engine/lighter.js';
import { tightReady } from '../engine/tighten.js';
import { fetchFine } from './fine.js';
import { LEVELS, RIMS, kind, openShapes, plate, steeringHub, wheelMaterial, wheels } from './car.js';

const SHARED = ['dark', 'rest', 'out3', 'tone', 'sheen', 'place'];   // of a skin: the same for all cars of its kind
const REACH = 170, MOST = 110, AGAIN = 12, FINER = 3;   // metres that cars are drawn, how many at most, metres to go before looking again who is near, and how near

/** The same number between 0 and 1 for the same place, always. */
export function chance(...seed) {
  let h = 2166136261;
  for (const v of seed) { h = Math.imul(h ^ Math.round(v * 100), 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
/** One of [[thing, weight] ...]. */
export function pick(list, dice) {
  let at = dice * list.reduce((s, [, w]) => s + w, 0);
  for (const [thing, w] of list) if ((at -= w) < 0) return thing;
  return list.at(-1)[0];
}

function colour({ years, paints }, year, a, b) {
  const known = Object.keys(years).map(Number), late = known.find((y) => y >= year) ?? known.at(-1), early = known.findLast((y) => y <= year) ?? known[0], t = late === early ? 0 : (year - early) / (late - early);
  const name = pick(Object.keys(years[early]).map((c) => [c, years[early][c] * (1 - t) + years[late][c] * t]), a);
  return new THREE.Color(paints[name][Math.floor(b * paints[name].length)]);
}

/** Cars drawn together: a row of instances for each kind and each of its levels, and for each kind of wheel. `show` puts a mesh in its place. */
export class Rows {
  constructor(cars, each, most, show) {
    (cars.drawn ??= []).push(this);   // all rows there are
    Object.assign(this, { cars, each, show, kinds: {}, one: new THREE.Matrix4(), size: new THREE.Vector3(), turn: new THREE.Euler() });
    this.rims = Object.fromEntries(Object.entries(cars.wheels).map(([rim, shapes]) => [rim, shapes.slice(1).map((g) => show(new THREE.InstancedMesh(g, cars.round, most * 4)))]));
  }

  name(wheels) { for (const m of Object.values(this.rims).flat()) m.name = wheels; }

  /** `meshes`: near, light and far. */
  register(name, k) {
    const meshes = k.levels.map((shape) => {
      const g = new THREE.BufferGeometry(), m = new THREE.InstancedMesh(g, k.material, this.each); for (const [n, a] of Object.entries(shape.attributes)) g.setAttribute(n, a);
      g.setIndex(shape.index); g.setAttribute('code', m.codes = new THREE.InstancedBufferAttribute(new Float32Array(this.each * 4), 4)); m.setColorAt(0, new THREE.Color()); return this.show(m);
    });
    this.kinds[name] = { meshes, k }; return meshes;
  }

  /** From now on this kind wears its model in all levels (fine.js); the meshes stay, for others hold them. */
  remodel(name) {
    const kind = this.kinds[name], { levels, body, pane, round } = kind.k.fine.rows(kind.k); kind.panes = [];
    const dress = (shape, codes) => { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(shape.attributes)) g.setAttribute(n, a); g.setIndex(shape.index); g.setAttribute('code', codes); return g; };
    kind.rims = levels.map((level, i) => {
      const m = kind.meshes[i], wheel = this.show(new THREE.InstancedMesh(level.wheel, round, this.each * 4)); m.geometry = dress(level.body, m.codes); m.material = body; wheel.layers.mask = m.layers.mask; wheel.name = this.rims[kind.k.rim][0].name;
      if (level.glass) { const q = this.show(new THREE.InstancedMesh(dress(level.glass, m.codes), pane, this.each)); q.instanceMatrix = m.instanceMatrix; q.castShadow = false; q.layers.mask = m.layers.mask & ~(1 << SHADOW); kind.panes.push([q, m]); }
      return wheel;
    });
  }
  /** Every row of wheels: those by rule, and each model's own. */
  *wheels() { for (const l of Object.values(this.rims)) yield* l; for (const { rims } of Object.values(this.kinds)) if (rims) yield* rims; }

  begin() { for (const { meshes } of Object.values(this.kinds)) for (const m of meshes) m.count = 0; for (const m of this.wheels()) m.count = 0; }

  /** Tells which levels a car `far` metres away wears; it goes to a coarser one a little later than it came. */
  static level(c, far) {
    const { to, back } = LEVELS, was = c.level ?? 9, i = to.findIndex((most, n) => far < most + (was <= n ? back : 0));
    return c.level = i < 0 ? to.length : i;
  }

  /** `at`: its place; `rolled`, `steer`: of its wheels, in metres and radians. False when there is no room for it. */
  add(c, at, rolled = 0, steer = 0) {
    const { meshes, k, rims: own } = this.kinds[c.name], { level = 0 } = c, m = meshes[level], i = m.count, rims = (own ?? this.rims[k.rim])[level]; if (i === m.instanceMatrix.count) return false;
    m.count++; m.setMatrixAt(i, at); m.setColorAt(i, c.colour); m.codes.setXYZW(i, c.code.x, c.code.y, c.lamplight?.x ?? 0, c.lamplight?.y ?? 0);
    for (const q of [-1, 1]) for (const [j, a] of k.axles.entries()) if (rims.count < rims.instanceMatrix.count) rims.setMatrixAt(rims.count++, this.one.makeRotationFromEuler(this.turn.set((q < 0 ? 1 : -1) * rolled / k.radius, (q < 0 ? Math.PI : 0) + (j ? 0 : steer), 0, 'YXZ')).scale(this.size.setScalar(k.radius)).setPosition(q * k.track, k.radius, a - k.L / 2).premultiply(at));
    return true;
  }

  sent() {
    for (const m of this.wheels()) if (m.visible = m.count > 0) m.instanceMatrix.needsUpdate = true;
    for (const { meshes, panes = [] } of Object.values(this.kinds)) { for (const m of meshes) if (m.visible = m.count > 0) m.codes.needsUpdate = m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; for (const [q, m] of panes) { q.count = m.count; q.visible = m.visible; } }
  }
}

/** Every car of the town: the parked ones, drawn together near the player, and the one that is driven. How often a kind is seen comes from fleet.json. */
export class Cars {
  constructor(ground, blocks, { catalogue, fleet, colours, parking, service = {}, made = null }) {
    Object.assign(this, { made, ground, blocks, paints: colours.paints, group: new THREE.Group(), loose: new THREE.Group(), raised: new Set(), kinds: {}, changed: () => {} });
    const often = Object.entries(fleet.cars).map(([n, c]) => [n, c.weight]);
    this.round = wheelMaterial(); this.wheels = Object.fromEntries(Object.keys(RIMS).map((rim) => [rim, wheels(rim)])); this.rows = new Rows(this, 24, MOST, (m) => this.show(m)); this.near = []; this.civil = new Set(Object.keys(fleet.cars));   // those of anybody, none on duty
    /** Any car as they are met here. */
    this.some = (dice) => { const name = pick(often, dice()), year = +pick(Object.entries(fleet.cars[name].years), dice()); return { name, year, colour: colour(colours, year, dice(), dice()), code: plate(year, dice(), dice()) }; };
    this.all = parking.map(([x, z, yaw, side = 0]) => {
      const name = pick(often, chance(x, z, 1)), nearer = side * (0.9 - catalogue[name].size[1] / 2), year = +pick(Object.entries(fleet.cars[name].years), chance(x, z, 2));
      return this.stand({ name, year, colour: colour(colours, year, chance(x, z, 3), chance(x, z, 4)), code: plate(year, chance(x, z, 5), chance(x, z, 6)), x: x + nearer * Math.cos(yaw), z: z - nearer * Math.sin(yaw), yaw });
    });
    for (const [name, entry] of Object.entries({ ...catalogue, ...service })) this.register(name, entry, fleet.cars[name]);
    this.made = null; for (const c of this.all) this.stop(c);
    this.eye = { x: 1e9, z: 0 }; this.close = { x: 1e9, z: 0 };
  }

  show(m) { m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(SHADOW); this.group.add(m); return m; }

  register(name, entry, specs = entry) {
    const k = this.kinds[name] = Object.assign(this.made?.[name] ? kind(entry, undefined, openShapes(this.made[name])) : kind(entry), { title: entry.name, shape: entry.body, modelled: entry.modelled, horn: entry.horn, kg: specs.kg, kw: specs.kw });
    this.rows.register(name, k); return k;
  }

  /** Sets a car on the ground under its four wheels; who has not moved stands as before. */
  stand(c) {
    const was = c.stood; if (was && was.x === c.x && was.z === c.z && was.yaw === c.yaw && was.top === this.ground.top) { c.y = was.y; c.pitch = was.pitch; c.roll = was.roll; return c; }
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), at = (x, z) => this.ground.top(c.x + x * k + z * s, c.z - x * s + z * k), b = c.bus ? 3 : 1.27, w = c.bus ? 1.1 : 0.75;
    const fl = at(-w, -b), fr = at(w, -b), rl = at(-w, b), rr = at(w, b);
    c.y = (fl + fr + rl + rr) / 4; c.pitch = Math.atan((fl + fr - rl - rr) / 4 / b); c.roll = Math.atan((fr + rr - fl - rl) / 4 / w);
    const { x, z, yaw, y, pitch, roll } = c; Object.assign(c.stood ??= {}, { x, z, yaw, y, pitch, roll, top: this.ground.top });
    return c;
  }

  /** The outline that stops others; `free` takes it away. */
  stop(c) {
    const { L, W } = this.kinds[c.name], s = Math.sin(c.yaw), k = Math.cos(c.yaw), P = (x, z) => [c.x + x * k + z * s, c.z - x * s + z * k], p = [P(-W / 2, -L / 2), P(W / 2, -L / 2), P(W / 2, L / 2), P(-W / 2, L / 2)];
    c.edges = p.map((a, i) => this.blocks.add(a, p[(i + 1) % 4], c.y + 1.4)); for (const e of c.edges) e.car = c;
  }
  free(c) { for (const e of c.edges) e.top = -Infinity; c.edges = []; }

  place(c, out = new THREE.Matrix4()) { return out.makeRotationFromEuler(new THREE.Euler(c.pitch, c.yaw, c.roll, 'YXZ')).setPosition(c.x, c.y, c.z); }

  nearest(x, z, most = 3.2) {
    let best = null;
    for (const c of this.all) { const d = Math.hypot(c.x - x, c.z - z); if (d < most) { most = d; best = c; } }
    return best;
  }

  update(x, z) {
    const again = Math.hypot(x - this.eye.x, z - this.eye.z) >= AGAIN;
    if (!again && Math.hypot(x - this.close.x, z - this.close.z) < FINER) return;
    this.close = { x, z };
    if (again) {
      this.eye = { x, z };
      for (const c of this.raised) if (Math.hypot(c.x - x, c.z - z) > REACH && this.all.includes(c)) this.fold(c);
      this.near = this.all.filter((c) => !c.group).map((c) => [Math.hypot(c.x - x, c.z - z), c]).filter(([d]) => d < REACH).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, c]) => c);
    }
    let other = again;
    for (const c of this.near) { const was = c.level; if (Rows.level(c, Math.hypot(c.x - x, c.z - z)) !== was) other = true; }
    if (!other) return;
    const m = new THREE.Matrix4();
    this.rows.begin(); for (const c of this.near) if (!c.group) this.rows.add(c, this.place(c, m)); this.rows.sent();
    if (!again) return;   // another level throws the same shadow
    this.changed();
  }

  /** Gives a car a group of its own, with wheels that turn and a skin that can be dented. */
  raise(c) {
    if (c.group) return c;
    const k = this.kinds[c.name], fine = k.fine?.wear(c, k), group = new THREE.Group(), { material, skins } = fine ?? this.plain(c, k); material.color.copy(c.colour); group.add(...(fine?.parts ?? [new THREE.Mesh(skins[0], material)]));
    const wheels = k.axles.flatMap((a, i) => [-1, 1].map((q) => {
      const hub = i ? new THREE.Group() : steeringHub(k, q), w = fine ? k.fine.wheel() : new THREE.Mesh(this.wheels[k.rim][0], this.round);
      hub.position.set(q * k.track, k.radius, a - k.L / 2); w.scale.setScalar(k.radius); if (q < 0) w.rotation.y = Math.PI;
      hub.add(w); group.add(hub); return { hub, w, q, front: !i };
    }));
    fine?.steers(wheels[0].hub);
    group.traverse((m) => { m.castShadow = !m.material?.transparent; m.receiveShadow = true; m.layers.enable(SHADOW); });
    Object.assign(c, { kind: k, group, wheels, material, skins, skin: skins[0], leaf: fine?.leaf ?? null, lamps: fine?.lit ?? null }); this.raised.add(c); this.loose.add(group); this.pose(c); this.eye.x = 1e9;
    return c;
  }

  /** The skin of a car by rule, for itself. */
  plain(c, k) {
    const material = k.alone(c.code), skin = new THREE.BufferGeometry(), { position, normal, dark } = k.body.attributes; material.defines.DENTED = '';
    // `rest`, `out3`: the skin as it was, by which the picture finds its place; `hurt`: how badly each point was hit
    for (const [n, a] of Object.entries({ position: position.clone(), normal: normal.clone(), dark, rest: position, out3: normal, hurt: new THREE.Float32BufferAttribute(position.count, 1) })) skin.setAttribute(n, a);
    skin.setIndex(k.body.index); return { material, skins: [skin] };
  }

  /** Cars modelled from photographs; until they are here, and where one fails, all go by the rule. `warm`: has the card compile what they wear, and waits for it. */
  async fetchFine(warm) {
    await Promise.all(Object.entries(this.kinds).filter(([, k]) => k.modelled).map(async ([name, k]) => {
      try { const fine = await fetchFine(name), { some, worn } = fine.samples(k); await warm?.(some, worn); k.fine = fine; for (const rows of this.drawn) if (rows.kinds[name]) rows.remodel(name); this.eye.x = 1e9; } catch (e) { console.warn('no model of', name, e); }
    }));
  }

  pose(c) { c.group.position.set(c.x, c.y, c.z); c.group.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ'); c.group.updateMatrixWorld(true); }

  /** Beaten out and mended. */
  mend(c) { for (const skin of c.skins) { const { position, normal, rest, out3, hurt } = skin.attributes; position.array.set(rest.array); normal.array.set(out3.array); hurt.array.fill(0); position.needsUpdate = normal.needsUpdate = hurt.needsUpdate = true; } for (const n of ['hurt', 'steam', 'harm']) delete c[n]; }
  paint(c, colour) { c.colour = new THREE.Color(colour); c.material.color.copy(c.colour); }

  /** Back into the row, as good as new. */
  fold(c) {
    c.group.removeFromParent(); c.group.traverse((m) => { if (m.material && m.material !== this.round && !m.material.userData.shared) m.material.dispose(); });
    for (const skin of c.skins) { for (const n of SHARED) skin.deleteAttribute(n); skin.setIndex(null); skin.dispose(); } this.raised.delete(c); this.eye.x = 1e9;
    for (const n of ['kind', 'group', 'wheels', 'material', 'skin', 'skins', 'leaf', 'lamps', 'sprung', 'hurt', 'steam', 'harm']) delete c[n];
  }

  /** Takes a parked car to drive it. */
  take(c) { this.all.splice(this.all.indexOf(c), 1); this.free(c); return this.raise(c); }

  /** Without a dent it is drawn with the others again. */
  rest(c) { if (!c.group || c.hurt) return; this.fold(c); this.stand(c); }

  /** Leaves the driven car where it is, drawn with the others again unless it has a dent or somebody still holds its door (`open`). */
  leave(c, open = false) {
    c.left = true;   // it may stand in the road
    if (c.hurt || open) { this.loose.add(c.group); this.pose(c); } else this.rest(c);
    this.stop(c); this.all.push(c); this.eye.x = 1e9;
    return c;
  }

  /** Presses the skin in where it was hit: `p` and `way` in the world, `speed` in m/s. */
  dent(c, p, way, speed) {
    this.raise(c); const at = c.group.worldToLocal(new THREE.Vector3(...p)), dir = new THREE.Vector3(...way).applyQuaternion(c.group.quaternion.clone().invert());
    const reach = Math.min(1.05, 0.38 + speed * 0.045), deep = Math.min(0.34, 0.022 * (speed - 1.5)), v = new THREE.Vector3(), o = new THREE.Vector3();
    for (const skin of c.skins) {
      const { position: now, rest, normal, hurt } = skin.attributes, struck = [];
      for (let i = 0; i < now.count; i++) {
        v.fromBufferAttribute(now, i).sub(at); if (c.leaf) v.addScaledVector(dir, -Math.min(0.25, Math.max(0, v.dot(dir))));   // what lies behind the metal gives way with it, or it would come through
        const d = Math.hypot(v.x, v.y * 0.75, v.z); if (d >= reach) continue; v.fromBufferAttribute(now, i);
        o.fromBufferAttribute(rest, i); const f = (1 - (d / reach) ** 2) ** 2, folds = c.leaf ? 0.8 + 0.2 * Math.sin(o.x * 9 + o.y * 7) * Math.sin(o.z * 8 + o.y * 5) : 0.55 + 0.45 * Math.sin(o.x * 23 + o.y * 31) * Math.sin(o.z * 27 + o.y * 17 + o.x * 9);   // the large triangles of a modelled car would break up in fine folds
        v.addScaledVector(dir, deep * f * folds).sub(o).clampLength(0, 0.42).add(o); now.setXYZ(i, v.x, v.y, v.z);
        hurt.setX(i, Math.min(1, hurt.getX(i) + f * Math.min(1, speed / 11))); struck.push(i);
      }
      if (!struck.length) continue;
      const kept = normal.array.slice(); skin.computeVertexNormals(); const fresh = normal.array.slice(); normal.array.set(kept);
      for (const i of struck) for (let j = i * 3; j < i * 3 + 3; j++) normal.array[j] = fresh[j];
      now.needsUpdate = normal.needsUpdate = hurt.needsUpdate = true; skin.computeBoundingSphere();
    }
    c.hurt = (c.hurt ?? 0) + speed; if (at.z < -c.kind.L / 4) c.steam = (c.steam ?? 0) + speed;
  }
}

/** Begins with the files and the shapes of all cars, beside everything else that is loaded: `made` is null where no worker can do it. */
export async function beginCars() {
  const get = async (n) => (await fetch(`${import.meta.env.BASE_URL}cars/${n}.json`)).json(), [catalogue, fleet, colours, parking, service] = await Promise.all(['catalogue', 'fleet', 'colours', 'parking', 'service'].map(get));
  const made = new Promise((done) => {
    try {
      const w = new Worker(new URL('./cars_worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => { w.terminate(); done(data); };
      w.onerror = (e) => { console.error('cars worker', e.message); w.terminate(); done(null); };
      w.postMessage({ ...catalogue, ...service });
    } catch { done(null); }
  });
  return { catalogue, fleet, colours, parking, service, made };
}
export async function loadCars(ground, blocks, begun = beginCars()) {
  const files = await begun, made = await files.made;
  await Promise.all([tightReady, lighterReady]);
  return new Cars(ground, blocks, { ...files, made });
}
