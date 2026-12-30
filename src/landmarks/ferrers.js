import * as THREE from 'three';
import { skin } from '../fronts/core.js';
import { Pairs } from './balco.js';
import { Site, inside } from './circus_head.js';
import { gridMesh, reader } from './cover.js';

/**
 * The foot of Carrer Major and Carrer dels Ferrers behind it, one narrow house apart and 4 to 6 m higher: the ground between them in cells of 25 cm, the
 * steps on both sides of the road, the broad steps down to Sant Domènec with the ramp beside them, the wall over the lane, the terrace with its rail, and
 * the garden at the west end of Ferrers. Plan and heights come from scripts/ground/ferrers_ground.py, which says what was measured and what was guessed.
 * Guessed here: the turning of the balusters, the shutters in the wall of the terrace (0.3 m), the height of the umbrellas.
 */
const base = import.meta.env.BASE_URL + 'city/', paint = (m, t, wear = 0.2) => skin({ m, t, wear });
const S = {
  slab: paint('ashlar', [126, 122, 116], 0.25), edge: paint('stucco_old', [196, 184, 162], 0.4), tread: paint('ashlar', [196, 176, 142], 0.35), nose: paint('stucco_old', [188, 168, 138], 0.45), wall: paint('masonry_old', [196, 172, 140], 0.4), cap: paint('stucco_old', [204, 184, 152], 0.4),
  orange: paint('stucco_old', [212, 122, 82], 0.4), iron: paint('metal_painted', [38, 40, 42], 0.15), rust: paint('metal_painted', [92, 66, 56], 0.2), poured: paint('concrete', [170, 160, 144], 0.4), louvre: paint('metal_painted', [112, 122, 130], 0.3), slit: paint('plain', [44, 48, 54], 0),
  garden: paint('masonry_old', [176, 156, 124], 0.45), soil: paint('stucco_old', [112, 88, 66], 0), sign: paint('metal_painted', [52, 54, 54], 0.1), cloth: paint('fabric', [232, 230, 224], 0), pole: paint('metal_painted', [196, 196, 194], 0.1),
};
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

export async function loadFerrers() {
  const [data, buffer] = await Promise.all([['ferrers.json', 'json'], ['ferrers.bin', 'arrayBuffer']].map(([n, k]) => fetch(base + n).then((r) => { if (!r.ok) throw new Error(n); return r[k](); })));
  const s = data.site; s.h = Float32Array.from(new Int16Array(buffer), (v) => v / 100); s.at = reader(s, s.h);
  return data;
}

/** Puts the finer ground in place of its cells. Houses go on standing where they were measured. */
export function prepareFerrers({ site: s }, ground, things) {
  // The map has tables on the steps, where the panoramas show none
  const treads = Object.values(s.steps).flat();
  for (let i = things.length - 1; i >= 0; i--) if (things[i][0] === 'table' && treads.some((t) => inside(t.ring, things[i][1], things[i][2]))) things.splice(i, 1);
  const n = ground.nx - 1, own = new Uint8Array(n * (ground.nz - 1)), before = ground.at.bind(ground); for (const c of s.cells) own[c] = 1;
  ground.holes ??= new Uint8Array(n * (ground.nz - 1));
  for (const c of s.cells) ground.holes[c] = 1;
  ground.at = (x, z) => (!ground.plain && own[Math.floor((z - ground.z0) / ground.step) * n + Math.floor((x - ground.x0) / ground.step)] ? s.at(x, z) : before(x, z));
}

/** One tread after another, each lying as the laser saw it; a pale stone along the edge over the riser. */
function flight(k, treads, slab, edge) {
  for (const { ring, level: [cx, cz, h, dx, dz], nose } of treads) {
    const y = (x, z) => h + (x - cx) * dx + (z - cz) * dz, way = Math.sign(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
    k.flat(ring, y, slab); for (const r of nose) k.flat(r, (x, z) => y(x, z) + 0.004, edge);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], u = y(...a), v = y(...b); k.f.quad([a[0], u - 0.4, a[1]], [b[0], v - 0.4, b[1]], [b[0], v, b[1]], [a[0], u, a[1]], edge, [(b[1] - a[1]) * way, 0, (a[0] - b[0]) * way]); });
  }
}

/** Cast balusters under a rail along points [x, y, z] of the foot. */
function balustrade(k, points, high = 0.95) {
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / (k.fine ? 0.165 : 0.6))), at = (f, h) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + h, a[2] + (b[2] - a[2]) * f];
    k.bar(at(0, high), at(1, high), 0.034, S.iron, 6); k.bar(at(0, 0.06), at(1, 0.06), 0.02, S.iron, 4);
    for (let j = i ? 1 : 0; j <= n; j++) {
      const f = j / n; k.bar(at(f, 0), at(f, high), k.fine ? 0.013 : 0.03, S.iron, 4);
      if (k.fine) for (const [u, v, r] of [[0.14, 0.42, 0.026], [0.42, 0.47, 0.034], [0.76, 0.84, 0.028]]) k.bar(at(f, u), at(f, v), r, S.iron, 5);
    }
  }
}

/** A wall along a line, `half` its thickness: `low` and `top` tell its heights at a place, asked `out` to both sides. */
function wall(k, line, half, out, height, over, s, cap, blocks, up = 1) {
  const crown = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const g = k.front(line[i], line[i + 1]), n = Math.max(1, Math.ceil(g.len / (k.fine ? 0.8 : 2.5)));
    const spot = (x) => { const h = [-out, out].map((o) => { const p = g.world(Math.min(g.len - 0.05, Math.max(0.05, x)), 0, o); return height(p[0], p[2]); }); return [Math.min(...h) - 0.4, typeof over === 'number' ? Math.max(...h) + over : over(x / g.len, i)]; };
    for (let j = 0; j < n; j++) {
      const x0 = g.len * j / n, x1 = g.len * (j + 1) / n, [l0, t0] = spot(x0), [l1, t1] = spot(x1);
      for (const o of [-half, half]) g.quad([x0, l0, o], [x1, l1, o], [x1, t1, o], [x0, t0, o], s, [0, 0, o]);
      const w = half + 0.04; g.quad([x0, t0 + 0.09, -w], [x1, t1 + 0.09, -w], [x1, t1 + 0.09, w], [x0, t0 + 0.09, w], cap, [0, 1, 0]);
      for (const o of [-w, w]) g.quad([x0, t0 - 0.01, o], [x1, t1 - 0.01, o], [x1, t1 + 0.09, o], [x0, t0 + 0.09, o], cap, [0, 0, o]);
      if (!j && !i) crown.push([x0, t0, i]); crown.push([x1, t1, i]);
    }
    for (const x of [0, g.len]) { const [l, t] = spot(x); g.box(x - half, x + half, l, t + 0.085, -half, half, s, 'b'); g.quad([x + half, l, -half], [x - half, l, -half], [x - half, t, -half], [x + half, t, -half], s, [0, 0, -1]); }
    blocks?.add(line[i], line[i + 1], Math.max(spot(0)[1], spot(g.len)[1]) + up);
  }
  return crown.map(([x, t, i]) => { const l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]), p = mix(line[i], line[i + 1], x / l); return [p[0], t + 0.09, p[1]]; });
}

function umbrella(k, x, y, z, r, h) {
  const P = (i, q, t) => [x + Math.cos((i + 0.5) * Math.PI / 2 + 0.6) * q * 1.414, y + t, z + Math.sin((i + 0.5) * Math.PI / 2 + 0.6) * q * 1.414];
  for (let i = 0; i < 4; i++) for (const w of [1, -1]) { k.f.quad(P(i, r, h), P(i + 1, r, h), P(i + 1, 0.02, h + r * 0.36), P(i, 0.02, h + r * 0.36), S.cloth, [0, w, 0]); const m = (i + 1) * Math.PI / 2 + 0.6; k.f.quad(P(i, r, h - 0.17), P(i + 1, r, h - 0.17), P(i + 1, r, h), P(i, r, h), S.cloth, [Math.cos(m) * w, 0, Math.sin(m) * w]); }
  k.bar([x, y, z], [x, y + h + r * 0.34, z], 0.03, S.pole, 6);
}

export function makeFerrers(data, ground, blocks, terrain, materials) {
  const s = data.site, group = new THREE.Group(), pairs = new Pairs(group), y = (x, z) => s.at(x, z); group.name = 'ferrers';
  // What is paved is left out by the material itself, as in the rest of the terrain
  group.add(gridMesh(s, ground, [s.h], () => 0, terrain.userData.material));
  const site = (make, reach) => pairs.add(...[true, false].map((fine) => { const k = new Site(fine); make(k, fine ? blocks : null); return k.yard.build(materials, null); }), reach);
  site((k) => { flight(k, s.steps.north, S.slab, S.edge); flight(k, s.steps.south, S.slab, S.edge); }, 30);
  site((k, b) => {
    flight(k, s.steps.west, S.tread, S.nose);
    const top = wall(k, s.ramp, 0.14, 0.45, y, 0.03, S.poured, S.poured, b, 0.9); k.rail(top, { high: 0.92, wires: 1, gap: 1.5, s: S.rust, post: 0.022, top: 0.024 });
    const g = k.front([121.9, -91.5], [122.4, -91.2]), h = y(122.1, -91.3); g.box(0, g.len, h - 0.1, h + 0.45, -0.1, 0.1, S.poured); g.box(0, g.len, h + 0.45, h + 2.15, -0.08, 0.08, S.sign); g.quad([g.len, h, -0.09], [0, h, -0.09], [0, h + 2.15, -0.09], [g.len, h + 2.15, -0.09], S.sign, [0, 0, -1]); b?.add([121.9, -91.5], [122.4, -91.2], h + 2);
  }, 30);
  site((k, b) => {
    const top = wall(k, s.wall, 0.26, 0.6, y, 0.16, S.wall, S.cap, b); balustrade(k, top);
    // the pier at its foot, with the newel on it
    const [x, h, z] = top[0]; const g = k.front([x - 0.3, z], [x + 0.3, z]); for (const [r, a, c] of [[0.3, -0.75, 0.02], [0.35, 0.02, 0.12], [0.24, 0.12, 0.24]]) { g.box(0.3 - r, 0.3 + r, h + a, h + c, -r, r, S.cap); g.quad([0.3 + r, h + a, -r], [0.3 - r, h + a, -r], [0.3 - r, h + c, -r], [0.3 + r, h + c, -r], S.cap, [0, 0, -1]); }
    k.bar([x, h + 0.2, z], [x, h + 1.12, z], 0.045, S.iron, 8); k.bar([x, h + 1.12, z], [x, h + 1.24, z], 0.075, S.iron, 8);
  }, 30);
  site((k, b) => {
    const [a, c] = s.terrace, edge = Math.max(y(166, -81), y(169, -81)) + 0.12, top = wall(k, s.terrace, 0.18, 0.45, y, () => edge, S.orange, S.cap, b); balustrade(k, top);
    const g = k.front(a, c), foot = (x) => { const p = g.world(x, 0, 0.45); return y(p[0], p[2]); };
    for (const [x0, x1, u, v] of [[0.75, 2, 0.06, 1.25], [5, 5.9, 0.12, 0.42]]) { const h = foot((x0 + x1) / 2); g.box(x0, x1, h + u, h + v, 0.18, 0.2, S.louvre); if (k.fine) for (let q = h + u + 0.06; q < h + v - 0.03; q += 0.07) g.box(x0 + 0.04, x1 - 0.04, q, q + 0.018, 0.2, 0.203, S.slit); }
    k.bar(g.world(0.1, foot(0.1) + 0.95, 0.27), g.world(5.2, foot(5.2) + 0.75, 0.27), 0.016, S.iron, 5);
    for (const [x, z, r] of [[164.9, -81.5, 1.5], [167.6, -81.4, 1.5], [162.4, -84.7, 1.4]]) umbrella(k, x, y(x, z), z, r, 2.3);
  }, 30);
  site((k, b) => {
    const h = 57.36; wall(k, s.garden, 0.17, 0.4, (x, z) => ground.at(x, z), () => h - 0.09, S.garden, S.cap, b, 0.4);
    k.flat(s.bed, h - 0.16, S.soil);
  }, 30);
  group.userData.update = (camera) => pairs.update(camera);
  return group;
}
