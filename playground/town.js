import * as THREE from 'three';
import { Blocks } from '../src/engine/blocks.js';
import { tightReady } from '../src/engine/tighten.js';
import { Cars } from '../src/street/cars.js';
import { Crowd } from '../src/street/crowd.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { Signals } from '../src/street/signals.js';
import { Traffic } from '../src/street/traffic.js';
import { loadPeople } from '../src/street/walker.js';
import { cast, get } from './stage.js';

/** Places to begin at: [name, x, z]. */
export const PLACES = { rambla: ['Rambla Nova', -204, 56], imperial: ['Plaça Imperial Tàrraco', -515, -151], corsini: ['Plaça Corsini', -120, 30], cajal: ['Ramón y Cajal', -750, 50], prat: ['Prat de la Riba', -900, -300], port: ['Glorieta del Port', -20, 452] };

/** The town for the pages that look at it from above: lanes, lights, ways of the people, parked cars and houses are the real ones, the houses as mere blocks and the ground flat. */
export async function town(stage, actors) {
  const { scene } = stage, ground = { at: () => 0, top: () => 0, inside: () => true }, blocks = new Blocks();
  const [catalogue, fleet, colours, service, parking, roads, walks, city, lights, wardrobe] = await Promise.all([...['catalogue', 'fleet', 'colours', 'service', 'parking', 'roads'].map((n) => get(`cars/${n}.json`)), get('people/walks.json'), get('city/city.json'), get('city/signals.json'), loadPeople(false), loadFolk(stage.renderer)]);
  await tightReady; walks.nodes = walks.nodes.map(([x, z]) => [x, z]);   // no bridges here
  const mesh = (g, colour, y = 0) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95 })); m.position.y = y; m.receiveShadow = true; return m; };
  scene.add(mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), 0xb3ac9f, -0.5));
  /** One ribbon for all lines, so many metres wide. */
  const ribbon = (list, wide, colour, y) => { const p = [], up = []; for (const l of list) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / n * wide / 2, z = (b[0] - a[0]) / n * wide / 2, ex = (b[0] - a[0]) / n * wide * 0.25, ez = (b[1] - a[1]) / n * wide * 0.25, q = [[a[0] - ex + x, a[1] - ez + z], [b[0] + ex + x, b[1] + ez + z], [b[0] + ex - x, b[1] + ez - z], [a[0] - ex - x, a[1] - ez - z]]; for (const j of [0, 1, 2, 0, 2, 3]) { p.push(q[j][0], 0, q[j][1]); up.push(0, 1, 0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); const m = mesh(g, colour, y); m.material.side = THREE.DoubleSide; return m; };
  const ways = roads.lanes.flatMap((q) => [q.p, ...q.next.map((t) => t[1])]); scene.add(ribbon(ways, 4.6, 0x5a5d61, -0.03)); scene.add(ribbon(roads.lanes.filter((q) => q.stop).map((q) => { const l = q.p, n = l.length, [a, b] = [l[n - 2], l[n - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let left = l.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - l[i][0], v[1] - l[i][1]), 0) - q.stop[0]; const x = b[0] - (b[0] - a[0]) / d * left, z = b[1] - (b[1] - a[1]) / d * left, u = -(b[1] - a[1]) / d * 1.4, v = (b[0] - a[0]) / d * 1.4; return [[x - u, z - v], [x + u, z + v]]; }), 0.4, 0xe9e9e4, -0.02));
  const houses = new THREE.Group(); scene.add(houses); houses.scale.y = 0.06;   // low, or they hide the streets
  { // houses, in tiles so that only those in sight are drawn
    const tiles = new Map(), wall = new THREE.MeshStandardMaterial({ color: 0xd8cdb9, roughness: 0.9 }); let i = 0;
    for (const b of city.buildings) { const r = b.r[0]; if (r.length < 6) continue; const key = `${Math.floor(r[0] / 220)},${Math.floor(r[1] / 220)}`, h = Math.max(3, b.t - b.b), s = new THREE.Shape(Array.from({ length: r.length / 2 }, (_, j) => new THREE.Vector2(r[j * 2], -r[j * 2 + 1]))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2); if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push(g); for (let j = 0; j < r.length; j += 2) { const k = (j + 2) % r.length; blocks.add([r[j], r[j + 1]], [r[k], r[k + 1]], h); } if (++i % 400 === 0) await new Promise((q) => setTimeout(q)); }
    for (const list of tiles.values()) for (const g of [merge(list)]) { const m = new THREE.Mesh(g, wall); m.castShadow = m.receiveShadow = true; houses.add(cast(m)); }
  }
  function merge(list) { const n = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const name of ['position', 'normal']) { const a = new Float32Array(n * 3); let at = 0; for (const g of list) { a.set(g.attributes[name].array, at); at += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, 3)); } out.computeBoundingSphere(); return out; }

  const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking }), crowd = new Crowd(ground, blocks, wardrobe, walks), traffic = new Traffic(ground, cars, roads), signals = new Signals(lights, ground, blocks); traffic.meet(crowd); crowd.traffic = traffic;
  actors.add(cars.loose, crowd.group, throng(), traffic.group); scene.add(cars.group, cast(signals.group));
  return { ground, blocks, cars, crowd, traffic, signals, houses };
}
