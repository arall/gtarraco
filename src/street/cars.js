import * as THREE from 'three';
import { SHADOW } from '../engine/sight.js';
import { tightReady } from '../engine/tighten.js';
import { RIMS, kind, plate, steeringHub, wheel, wheelMaterial } from './car.js';

const REACH = 170, MOST = 110, AGAIN = 12;   // metres that cars are drawn, how many at most, metres to go before looking again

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

/** Every car of the town: the parked ones, drawn together near the player, and the one that is driven. How often a kind is seen comes from fleet.json. */
export class Cars {
  constructor(ground, blocks, { catalogue, fleet, colours, parking, service = {} }) {
    Object.assign(this, { ground, blocks, paints: colours.paints, group: new THREE.Group(), loose: new THREE.Group(), raised: new Set(), kinds: {}, changed: () => {} });
    const often = Object.entries(fleet.cars).map(([n, c]) => [n, c.weight]);
    this.round = wheelMaterial(); this.wheels = {}; this.civil = new Set(Object.keys(fleet.cars));   // those of anybody, none on duty
    /** Any car as they are met here. */
    this.some = (dice) => { const name = pick(often, dice()), year = +pick(Object.entries(fleet.cars[name].years), dice()); return { name, year, colour: colour(colours, year, dice(), dice()), code: plate(year, dice(), dice()) }; };
    this.all = parking.map(([x, z, yaw, side = 0]) => {
      const name = pick(often, chance(x, z, 1)), nearer = side * (0.9 - catalogue[name].size[1] / 2), year = +pick(Object.entries(fleet.cars[name].years), chance(x, z, 2));
      return this.stand({ name, year, colour: colour(colours, year, chance(x, z, 3), chance(x, z, 4)), code: plate(year, chance(x, z, 5), chance(x, z, 6)), x: x + nearer * Math.cos(yaw), z: z - nearer * Math.sin(yaw), yaw });
    });
    for (const [name, entry] of Object.entries({ ...catalogue, ...service })) this.register(name, entry, fleet.cars[name]);
    for (const c of this.all) this.stop(c);
    for (const rim of Object.keys(RIMS)) this.wheels[rim] = this.show(new THREE.InstancedMesh(wheel(1, rim), this.round, MOST * 4));
    this.eye = { x: 1e9, z: 0 };
  }

  show(m) { m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(SHADOW); this.group.add(m); return m; }

  register(name, entry, specs = entry) {
    const k = this.kinds[name] = Object.assign(kind(entry), { title: entry.name, shape: entry.body, horn: entry.horn, kg: specs.kg, kw: specs.kw });
    const m = k.mesh = new THREE.InstancedMesh(k.body, k.material, 24);
    m.setColorAt(0, new THREE.Color()); k.codes = new THREE.InstancedBufferAttribute(new Float32Array(48), 2);
    k.body.setAttribute('code', k.codes); this.show(m);
    k.farBody = k.distant().setAttribute('code', k.codes);
    return k;
  }

  /** Sets a car on the ground under its four wheels. */
  stand(c) {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), at = (x, z) => this.ground.top(c.x + x * k + z * s, c.z - x * s + z * k), b = c.bus ? 3 : 1.27, w = c.bus ? 1.1 : 0.75;
    const fl = at(-w, -b), fr = at(w, -b), rl = at(-w, b), rr = at(w, b);
    c.y = (fl + fr + rl + rr) / 4; c.pitch = Math.atan((fl + fr - rl - rr) / 4 / b); c.roll = Math.atan((fr + rr - fl - rl) / 4 / w);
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
    if (Math.hypot(x - this.eye.x, z - this.eye.z) < AGAIN) return;
    this.eye = { x, z };
    for (const c of this.raised) if (Math.hypot(c.x - x, c.z - z) > REACH && this.all.includes(c)) this.fold(c);
    const near = this.all.filter((c) => !c.group).map((c) => [Math.hypot(c.x - x, c.z - z), c]).filter(([d]) => d < REACH).sort((a, b) => a[0] - b[0]).slice(0, MOST), m = new THREE.Matrix4(), one = new THREE.Matrix4();
    for (const k of Object.values(this.kinds)) k.mesh.count = 0;
    for (const w of Object.values(this.wheels)) w.count = 0;
    for (const [distance, c] of near) {
      const k = this.kinds[c.name], i = k.mesh.count, rims = this.wheels[k.rim];
      // Nearest instance chooses detail for its whole batch, keeping one draw per model.
      if (!i) k.mesh.geometry = distance < 39 ? k.body : k.farBody;
      if (i === k.mesh.instanceMatrix.count) continue;
      k.mesh.count++; k.mesh.setMatrixAt(i, this.place(c, m)); k.mesh.setColorAt(i, c.colour); k.codes.setXY(i, c.code.x, c.code.y);
      for (const q of [-1, 1]) for (const a of k.axles) rims.setMatrixAt(rims.count++, one.makeRotationY(q < 0 ? Math.PI : 0).scale(new THREE.Vector3(k.radius, k.radius, k.radius)).setPosition(q * k.track, k.radius, a - k.L / 2).premultiply(m));
    }
    for (const w of Object.values(this.wheels)) { w.visible = w.count > 0; w.instanceMatrix.needsUpdate = true; }
    for (const { mesh, codes } of Object.values(this.kinds)) { codes.needsUpdate = true; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }
    this.changed();
  }

  /** Gives a car a group of its own, with wheels that turn and a skin that can be dented. */
  raise(c) {
    if (c.group) return c;
    const k = this.kinds[c.name], group = new THREE.Group(), material = k.alone(c.code), skin = new THREE.BufferGeometry(), { position, normal, dark } = k.body.attributes;
    material.color.copy(c.colour); material.defines.DENTED = '';
    // `rest`, `out3`: the skin as it was, by which the picture finds its place; `hurt`: how badly each point was hit
    for (const [n, a] of Object.entries({ position: position.clone(), normal: normal.clone(), dark, rest: position, out3: normal, hurt: new THREE.Float32BufferAttribute(position.count, 1) })) skin.setAttribute(n, a);
    skin.setIndex(k.body.index); group.add(new THREE.Mesh(skin, material));
    const wheels = k.axles.flatMap((a, i) => [-1, 1].map((q) => {
      const hub = i ? new THREE.Group() : steeringHub(k, q), w = new THREE.Mesh(this.wheels[k.rim].geometry, this.round);
      hub.position.set(q * k.track, k.radius, a - k.L / 2); w.scale.setScalar(k.radius); if (q < 0) w.rotation.y = Math.PI;
      hub.add(w); group.add(hub); return { hub, w, q, front: !i };
    }));
    group.traverse((m) => { m.castShadow = m.receiveShadow = true; m.layers.enable(SHADOW); });
    Object.assign(c, { kind: k, group, wheels, material, skin }); this.raised.add(c); this.loose.add(group); this.pose(c); this.eye.x = 1e9;
    return c;
  }

  pose(c) { c.group.position.set(c.x, c.y, c.z); c.group.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ'); c.group.updateMatrixWorld(true); }

  /** Beaten out and mended. */
  mend(c) { const { position, normal, rest, out3, hurt } = c.skin.attributes; position.array.set(rest.array); normal.array.set(out3.array); hurt.array.fill(0); position.needsUpdate = normal.needsUpdate = hurt.needsUpdate = true; for (const n of ['hurt', 'steam', 'harm']) delete c[n]; }
  paint(c, colour) { c.colour = new THREE.Color(colour); c.material.color.copy(c.colour); }

  /** Back into the row, as good as new. */
  fold(c) {
    c.group.removeFromParent(); c.material.dispose();
    for (const n of ['dark', 'rest', 'out3']) c.skin.deleteAttribute(n);   // those are of all cars of this kind
    c.skin.setIndex(null); c.skin.dispose(); this.raised.delete(c); this.eye.x = 1e9;
    for (const n of ['kind', 'group', 'wheels', 'material', 'skin', 'sprung', 'hurt', 'steam', 'harm']) delete c[n];
  }

  /** Takes a parked car to drive it. */
  take(c) { this.all.splice(this.all.indexOf(c), 1); this.free(c); return this.raise(c); }

  /** Leaves the driven car where it is. One without a dent is drawn with the others again. */
  leave(c) {
    c.left = true;   // it may stand in the road
    if (c.hurt) { this.loose.add(c.group); this.pose(c); } else { this.fold(c); this.stand(c); }
    this.stop(c); this.all.push(c); this.eye.x = 1e9;
    return c;
  }

  /** Presses the skin in where it was hit: `p` and `way` in the world, `speed` in m/s. */
  dent(c, p, way, speed) {
    this.raise(c); const at = c.group.worldToLocal(new THREE.Vector3(...p)), dir = new THREE.Vector3(...way).applyQuaternion(c.group.quaternion.clone().invert());
    const { position: now, rest, normal, hurt } = c.skin.attributes, reach = Math.min(1.05, 0.38 + speed * 0.045), deep = Math.min(0.34, 0.022 * (speed - 1.5)), v = new THREE.Vector3(), o = new THREE.Vector3(), struck = [];
    for (let i = 0; i < now.count; i++) {
      v.fromBufferAttribute(now, i); const d = Math.hypot(v.x - at.x, (v.y - at.y) * 0.75, v.z - at.z); if (d >= reach) continue;
      o.fromBufferAttribute(rest, i); const f = (1 - (d / reach) ** 2) ** 2, folds = 0.55 + 0.45 * Math.sin(o.x * 23 + o.y * 31) * Math.sin(o.z * 27 + o.y * 17 + o.x * 9);
      v.addScaledVector(dir, deep * f * folds).sub(o).clampLength(0, 0.42).add(o); now.setXYZ(i, v.x, v.y, v.z);
      hurt.setX(i, Math.min(1, hurt.getX(i) + f * Math.min(1, speed / 11))); struck.push(i);
    }
    const kept = normal.array.slice(); c.skin.computeVertexNormals(); const fresh = normal.array.slice(); normal.array.set(kept);
    for (const i of struck) for (let j = i * 3; j < i * 3 + 3; j++) normal.array[j] = fresh[j];
    now.needsUpdate = normal.needsUpdate = hurt.needsUpdate = true; c.skin.computeBoundingSphere();
    c.hurt = (c.hurt ?? 0) + speed; if (at.z < -c.kind.L / 4) c.steam = (c.steam ?? 0) + speed;
  }
}

export async function loadCars(ground, blocks) {
  const get = async (n) => (await fetch(`${import.meta.env.BASE_URL}cars/${n}.json`)).json(), [catalogue, fleet, colours, parking, service] = await Promise.all(['catalogue', 'fleet', 'colours', 'parking', 'service'].map(get));
  await tightReady;
  return new Cars(ground, blocks, { catalogue, fleet, colours, parking, service });
}
