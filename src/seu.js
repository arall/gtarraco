import * as THREE from 'three';
import { S } from './surfaces.js';

export const CATHEDRAL = 'r20270010';
const rgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).toArray();
const WARM = rgb(204, 172, 138), PALE = rgb(218, 206, 184), DARK = rgb(150, 124, 98), DOOR = rgb(74, 54, 46), VOID = [0.012, 0.012, 0.014];
const dim = (c, k) => c.map((v) => v * k);

/** Builds in metres of its own: u and v on the ground, h above the street. */
class Mason {
  constructor(origin, U, V, y) { Object.assign(this, { origin, U, V, y }); this.t = { pos: [], nor: [], at: [], tint: [], layer: [] }; }

  world(u, v, h) { return [this.origin[0] + this.U[0] * u + this.V[0] * v, this.y + h, this.origin[1] + this.U[1] * u + this.V[1] * v]; }

  /** Three or four corners; `hint` is any direction on the side it is seen from. */
  face(c, hint, tint, layer = S.stone) {
    const w = c.map((p) => new THREE.Vector3(...this.world(...p))), n = new THREE.Vector3(), e = new THREE.Vector3();
    for (let i = 1; i + 1 < w.length && n.lengthSq() < 1e-8; i++) n.crossVectors(e.copy(w[i]).sub(w[0]), new THREE.Vector3().subVectors(w[i + 1], w[0]));
    if (n.lengthSq() < 1e-8) return;
    n.normalize();
    if (n.x * (this.U[0] * hint[0] + this.V[0] * hint[1]) + n.z * (this.U[1] * hint[0] + this.V[1] * hint[1]) + n.y * hint[2] < 0) n.negate();
    const flat = Math.abs(n.y) > 0.75, k = Math.hypot(n.x, n.z) || 1;
    for (const i of w.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      const p = w[i];
      this.t.pos.push(p.x, p.y, p.z); this.t.nor.push(n.x, n.y, n.z);
      this.t.at.push(...(flat ? [p.x, p.z] : [(p.x * n.z - p.z * n.x) / k, p.y - this.y]));
      this.t.tint.push(...tint); this.t.layer.push(layer);
    }
  }

  box(u0, u1, v0, v1, h0, h1, tint, layer = S.stone) { this.taper([u0, u1, v0, v1], [u0, u1, v0, v1], h0, h1, tint, layer); }

  /** From one rectangle to another above it; give a point to end in a spire. */
  taper(a, b, h0, h1, tint, layer = S.stone) {
    const ring = ([u0, u1, v0, v1], h) => [[u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h]], A = ring(a, h0), B = ring(b, h1);
    [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]].forEach((n, i) => this.face([A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]], n, tint, layer));
    this.face(B, [0, 0, 1], tint, layer); this.face(A, [0, 0, -1], dim(tint, 0.7), layer);
  }

  lathe(u, v, profile, n, tint, layer = S.plaster) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((j) => [Math.cos(j / n * 2 * Math.PI), Math.sin(j / n * 2 * Math.PI)]), at = ([c, s], [r, h]) => [u + c * r, v + s * r, h];
      for (let j = 0; j + 1 < profile.length; j++) this.face([at(a, profile[j]), at(b, profile[j]), at(b, profile[j + 1]), at(a, profile[j + 1])], [a[0] + b[0], a[1] + b[1], 0.01], tint, layer);
    }
  }

  /** Stands on a ring of [u, v]; long sides may have pointed windows. */
  prism(ring, h0, h1, tint, windows = 0) {
    const cu = ring.reduce((s, p) => s + p[0], 0) / ring.length, cv = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (n[0] * ((a[0] + b[0]) / 2 - cu) + n[1] * ((a[1] + b[1]) / 2 - cv) < 0) n = [-n[0], -n[1]];
      this.face([[...a, h0], [...b, h0], [...b, h1], [...a, h1]], [...n, 0], tint);
      if (!windows || l < 4) return;
      const k = Math.max(1, Math.floor(l / 7)), tall = windows, foot = h1 - tall - 2.2;
      for (let j = 0; j < k; j++) {
        const s = (j + 0.5) / k, at = (x, h, o) => [a[0] + (b[0] - a[0]) * (s + x / l) + n[0] * o, a[1] + (b[1] - a[1]) * (s + x / l) + n[1] * o, h];
        for (const [half, o, c] of [[1.05, 0.04, dim(tint, 1.1)], [0.75, 0.07, VOID]]) {
          const p = pointed(half, tall - half * 1.6, half * 1.6, 6);
          for (let q = 0; q + 1 < p.length / 2; q++) this.face([at(p[q][0], foot + p[q][1], o), at(p[q + 1][0], foot + p[q + 1][1], o), at(-p[q + 1][0], foot + p[q + 1][1], o), at(-p[q][0], foot + p[q][1], o)], [...n, 0], c, c === VOID ? S.plain : S.plaster);
        }
      }
    });
  }

  cone(ring, c, h0, h1, tint) { ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; this.face([[...a, h0], [...b, h0], [...c, h1]], [a[0] + b[0] - 2 * c[0], a[1] + b[1] - 2 * c[1], 1], tint, S.plaster); }); }

  gabled(u0, u1, v0, v1, h0, h1, ridge, across, tint, roof, windows) {
    this.prism([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], h0, h1, tint, windows);
    const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
    if (across) {
      this.face([[u0, v0, h1], [u0, v1, h1], [um, v1, ridge], [um, v0, ridge]], [0, 0, 1], roof, S.plaster); this.face([[u1, v0, h1], [u1, v1, h1], [um, v1, ridge], [um, v0, ridge]], [0, 0, 1], roof, S.plaster);
      this.face([[u0, v0, h1], [u1, v0, h1], [um, v0, ridge]], [0, -1, 0], tint); this.face([[u0, v1, h1], [u1, v1, h1], [um, v1, ridge]], [0, 1, 0], tint);
    } else {
      this.face([[u0, v0, h1], [u1, v0, h1], [u1, vm, ridge], [u0, vm, ridge]], [0, 0, 1], roof, S.plaster); this.face([[u0, v1, h1], [u1, v1, h1], [u1, vm, ridge], [u0, vm, ridge]], [0, 0, 1], roof, S.plaster);
      this.face([[u0, v0, h1], [u0, v1, h1], [u0, vm, ridge]], [-1, 0, 0], tint); this.face([[u1, v0, h1], [u1, v1, h1], [u1, vm, ridge]], [1, 0, 0], tint);
    }
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    for (const [k, name, n] of [['pos', 'position', 3], ['nor', 'normal', 3], ['at', 'at', 2], ['tint', 'tint', 3], ['layer', 'layer', 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this.t[k], n));
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** Outline of a doorway from the right foot over the point to the left one; round when it rises by its half width. */
function pointed(half, spring, rise, n = 12) {
  const c = (rise * rise - half * half) / (2 * half), R = half + c, end = Math.acos(c / R), right = [[half, 0]];
  for (let i = 0; i <= n; i++) right.push([-c + R * Math.cos(end * i / n), spring + R * Math.sin(end * i / n)]);
  return [...right, ...right.slice(0, -1).reverse().map(([v, h]) => [-v, h])];
}

// ------------------------------------------------ the porches across the square
// What of the plan now stands there: the yellow house over the south end and the tall one over the north end.
const YELLOW = 'c3836902CF5533F', TALL = 'c3836901CF5533F', PARTY = 9.35;
const HOUSES = ['87046513', 'r1295210_7', 'r1295210_8'], NORTH = [273.1, -244.4], SOUTH = [263.3, -231.5], BACK = [264.1, -250.9], LONG = 16.2, DEPTH = 3.8, FLOOR = 5.35;
const IN = [-0.796, -0.605], ALONG = [-0.605, 0.796];

/** Whether the porches take the place of this wall. */
export function underPorch(b, flag, p, q) {
  const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, dx = x - NORTH[0], dz = z - NORTH[1];
  const u = dx * IN[0] + dz * IN[1], v = dx * ALONG[0] + dz * ALONG[1];
  if (u > -0.5 && u < DEPTH + 0.4 && v > 0.2 && v < LONG - 0.2) return true;
  if ((b.id === YELLOW || b.id === TALL) && Math.abs(v - PARTY) < 0.2 && u > 0 && u < 14) return true;   // the party wall between them: porches() draws it from the ceiling up
  if (b.id === TALL && Math.abs(v + 0.7) < 0.3 && u > 0 && u < 13) return true;
  if (!HOUSES.includes(b.id)) return false;
  if (flag === '0') return true;
  if (Math.abs((x - NORTH[0]) * IN[0] + (z - NORTH[1]) * IN[1]) < 0.8) return true;
  return b.id === HOUSES[1] && Math.hypot(x - (BACK[0] + NORTH[0]) / 2, z - (BACK[1] + NORTH[1]) / 2) < 1;
}

export function porches(city, ground, blocks, stone, relief) {
  const houses = HOUSES.map((id) => city.buildings.findIndex((b) => b.id === id));
  if (houses.includes(-1)) return null;
  const m = new Mason(NORTH, IN, ALONG, ground.at(268.5, -237.5)), at = (u, v) => { const [x, , z] = m.world(u, v, 0); return [x, z]; };
  const own = (id) => city.buildings.find((b) => b.id === id && !b.gone), tall = own(TALL), yellow = own(YELLOW), specs = relief.fronts.specs;
  const told = (b, i) => !!b && !!specs[`${b.id}_${i}`], south = told(yellow, 3), side = told(yellow, 4), north = told(tall, 8), turn = told(tall, 7), END = side ? 15.6 : LONG;
  // Of the fronts described one by one the porch shows what is over its beams.
  for (const [b, i] of [[yellow, 3], [yellow, 4], [tall, 7], [tall, 8]]) {
    if (!told(b, i)) continue;
    const r = b.r[0], n = r.length / 2, j = (i + 1) % n, a = [r[2 * i], r[2 * i + 1]], e = [r[2 * j], r[2 * j + 1]], l = Math.hypot(a[0] - e[0], a[1] - e[1]), key = `${b.id}_${i}`, low = m.y + FLOOR - 0.05 - ground.at((a[0] + e[0]) / 2, (a[1] + e[1]) / 2);
    specs[key] = { ...specs[key], sections: specs[key].sections.map((c) => {
      const k = (c.x0 + c.x1) / 2 / l, u = (e[0] + (a[0] - e[0]) * k - NORTH[0]) * IN[0] + (e[1] + (a[1] - e[1]) * k - NORTH[1]) * IN[1];
      // Where the overhang goes on beside the porch, its edge is no post.
      if (u > DEPTH) return b === tall && i === 7 ? { ...c, ground: (c.ground || []).map((g) => (g.kind === 'porch' ? { ...g, depth: 0, thick: 0.001 } : g)) } : c;
      const over = (list = []) => list.filter((q) => (q.h1 ?? q.h) > low + 0.1).map((q) => ('h0' in q && q.h0 < low ? { ...q, h0: low } : q));
      const wood = i === 7 && c.bands?.find((q) => q.h0 > low), beam = wood ? [{ ...wood, h0: low, h1: wood.h0 }] : [];   // the timber edge reaches down to the ceiling
      return { ...c, low, base: undefined, ground: [], bands: [...over(c.bands), ...beam], trims: over(c.trims), windows: over(c.windows), balconies: over(c.balconies), extras: over(c.extras) };
    }) };
  }
  const top = tall ? tall.t + 0.5 : m.y + 16.6, mid = south ? 9.3 : 8.6, inner = at(DEPTH, 0), under = m.y + FLOOR, high = top - under;
  const hang = (a, e, b, tint, w, rails) => relief.place({ low: under, top, len: 0, street: high, tint, foot: tint, keep: 0, hang: 1, y: 1880, w, d: [], a: [], b: rails }, b, a, e);
  const brown = [110, 66, 44], up = high - 3.4;
  if (!north) hang(at(0, 0), at(0, mid), houses[2], [208, 164, 116],
    [[1.6, up + 0.75, 2.9, up + 3.2, 0, brown], [5.9, up + 0.9, 6.9, up + 3.2, 0.3, brown], [1.8, up - 2.7, 2.7, up - 1.1, 0.9, brown], [5.9, up - 2.7, 6.8, up - 1.1, 0.6, brown], [2, 0.9, 2.7, 1.9, 0, brown], [6, 0.9, 6.7, 1.9, 0, brown]],
    [[0.5, up + 2.2, 4, up + 3.28, 0], [5.6, up + 2.2, 7.2, up + 3.28, 0]]);
  if (!south) hang(at(0, mid), at(0, LONG), houses[0], [226, 190, 116],
    [[2, up + 0.9, 2.8, up + 2.4, 0, brown], [4.6, up + 0.75, 5.7, up + 3.2, 0, brown], [4.7, up - 2.6, 5.5, up - 0.9, 1, brown], [2, up - 2.6, 2.8, up - 0.9, 1, brown]], [[3.9, up + 2.2, 6.5, up + 3.28, 0]]);
  if (!turn) hang(inner, at(0, 0), houses[1], [208, 164, 116], [[1.2, up + 0.9, 2.1, up + 2.6, 0.4, brown]], []);
  if (!turn) relief.place({ low: m.y - 1, top, len: 0, street: top - m.y, tint: [204, 166, 122], foot: [176, 148, 118], keep: 0, y: 1880, w: [[1.6, 4, 2.4, 5.4, 1, brown], [4.6, 4, 5.4, 5.4, 0.5, brown], [1.6, 7.6, 2.4, 9, 0, brown], [4.6, 7.6, 5.4, 9, 0, brown]], d: [[3, 14, 4.4, 16.6, null]], a: [], b: [] }, houses[1], tall ? at(13, -0.6) : BACK, inner);

  // Rough stone behind, old planks and joists above, and the columns.
  const wall = rgb(152, 124, 95), planks = rgb(96, 72, 52), shaft = rgb(158, 126, 96), foot = rgb(138, 110, 84), wood = rgb(158, 98, 56);
  // The paving is cut out a little wider than the floor under the overhang: something lies below the seam.
  if (turn) for (let u = DEPTH - 0.4; u < 13.2; u += 1) { const y = (a, v) => ground.at(...at(a, v)) - m.y - 0.06; m.face([[u, -0.95, y(u, -0.95)], [u + 1, -0.95, y(u + 1, -0.95)], [u + 1, 0.8, y(u + 1, 0.8)], [u, 0.8, y(u, 0.8)]], [0, 0, 1], rgb(128, 118, 106)); }
  const CORNER = turn ? 0.54 : 0;   // there the side wall under the overhang begins
  m.face([[DEPTH, CORNER, -1], [DEPTH, END, -1], [DEPTH, END, FLOOR + (turn ? 0.6 : 0)], [DEPTH, CORNER, FLOOR + (turn ? 0.6 : 0)]], [-1, 0, 0], wall);
  if (!side) m.face([[0, LONG, -1], [DEPTH, LONG, -1], [DEPTH, LONG, FLOOR], [0, LONG, FLOOR]], [0, -1, 0], wall);
  if (tall && yellow) m.face([[0, PARTY, FLOOR], [14.2, PARTY, FLOOR], [14.2, PARTY, Math.max(tall.t, yellow.t) - m.y], [0, PARTY, Math.max(tall.t, yellow.t) - m.y]], [0, 1, 0], rgb(214, 186, 146));
  if (!turn) m.face([[0, 0, FLOOR], [DEPTH, 0, FLOOR], [DEPTH, END, FLOOR], [0, END, FLOOR]], [0, 0, -1], planks, S.wood);
  else {   // the ceiling goes out to the walls that stand over it, round the corner too
    m.face([[-0.1, -0.78, FLOOR], [DEPTH + 0.1, -0.74, FLOOR], [DEPTH + 0.1, 9.09, FLOOR], [-0.55, 9.09, FLOOR]], [0, 0, -1], planks, S.wood); m.face([[-0.02, 9.09, FLOOR], [DEPTH, 9.09, FLOOR], [DEPTH, END, FLOOR], [-0.3, END, FLOOR]], [0, 0, -1], planks, S.wood);
    m.box(DEPTH - 0.08, DEPTH + 0.1, -0.74, CORNER, FLOOR - 0.12, FLOOR + 0.6, planks, S.wood); m.box(-0.06, DEPTH, -0.74, -0.52, FLOOR - 0.24, FLOOR, planks, S.wood);
  }
  for (let v = turn ? -0.25 : 0.3; v < END - 0.2; v += 0.55) m.box(-0.28, DEPTH, v, v + 0.16, FLOOR - 0.2, FLOOR, planks, S.wood);
  m.box(0.12, 0.52, turn ? -0.6 : 0, END, FLOOR - 0.58, FLOOR - 0.2, planks, S.wood); if (!turn) m.box(0.12, DEPTH, 0.1, 0.45, FLOOR - 0.58, FLOOR - 0.2, planks, S.wood);
  for (const v of [1.1, 4.7, 8.25, 9, 11.6, END - 0.55]) {
    const u = 0.32, h = FLOOR - 0.74;   // a wooden bracket lies between column and beam
    m.box(u - 0.16, u + 0.16, v - 0.72, v + 0.72, h + 0.06, h + 0.16, planks, S.wood); m.box(u - 0.16, u + 0.16, v - 0.5, v + 0.5, h, h + 0.06, planks, S.wood);
    m.box(u - 0.36, u + 0.36, v - 0.36, v + 0.36, -0.6, 0.27, foot, S.plaster);
    m.lathe(u, v, [[0.3, 0.27], [0.33, 0.33], [0.32, 0.42], [0.25, 0.47], [0.24, 0.54], [0.28, 0.58], [0.27, 0.65], [0.215, 0.71], [0.212, 2], [0.172, h - 0.64], [0.205, h - 0.61], [0.2, h - 0.55], [0.172, h - 0.52], [0.18, h - 0.4], [0.25, h - 0.33], [0.24, h - 0.28], [0.32, h - 0.16]], 16, shaft);
    m.box(u - 0.35, u + 0.35, v - 0.35, v + 0.35, h - 0.17, h, shaft, S.plaster);
    const r = 0.3, c = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([p, q]) => at(u + p, v + q));
    c.forEach((p, i) => blocks.add(p, c[(i + 1) % 4], m.y + 5));
  }
  // Doors seen under the porch: v from the cathedral's end
  for (const [v, half, tall, arched, tint] of [[4.3, 1.1, 2.5, true, wood], [8.6, 0.95, 2.6, false, wood], [10.9, 0.5, 2.3, false, DOOR], [13.3, 0.85, 2.4, true, DOOR]]) {
    const line = arched ? pointed(half, tall - half * 0.7, half * 0.7 + 0.001, 8) : [[half, 0], [half, tall], [0, tall], [-half, tall], [-half, 0]], k = Math.floor(line.length / 2);
    for (const [grow, u, c, layer] of [[1.18, DEPTH - 0.04, dim(wall, 1.15), S.plaster], [1, DEPTH - 0.07, tint, S.wood]]) {
      for (let j = 0; j < k; j++) m.face([line[j], line[j + 1], line[line.length - 2 - j], line[line.length - 1 - j]].map(([x, h]) => [u, v + x * grow, h * (grow > 1 ? 1.06 : 1)]), [-1, 0, 0], c, layer);
    }
    m.box(DEPTH - 0.1, DEPTH - 0.06, v - 0.015, v + 0.015, 0, tall - 0.1, VOID, S.plain);
  }
  for (const v of [4.3, 8.6]) { m.box(DEPTH - 0.06, DEPTH, v - 0.5, v + 0.5, 3.3, 4.4, dim(wall, 1.15), S.plaster); m.box(DEPTH - 0.08, DEPTH, v - 0.36, v + 0.36, 3.45, 4.28, VOID, S.plain); }
  if (side) {   // the plan's wall runs across the open end of the porch: the rider is stopped only behind it
    const r = yellow.b ? yellow.r[0] : [], p = [r[8], r[9]], q = [r[10], r[11]], same = (c, d) => Math.hypot(c[0] - d[0], c[1] - d[1]) < 0.01;
    for (const [key, list] of blocks.cells) blocks.cells.set(key, list.filter((c) => !(same(c.a, p) && same(c.b, q))));
    blocks.add(at(DEPTH, 15.55), q, top);
  }
  blocks.add(at(DEPTH, CORNER), at(DEPTH, END), top); if (!side) blocks.add(at(0, LONG), at(DEPTH, LONG), top); if (turn) blocks.add(at(13.02, 0.72), at(DEPTH, CORNER), top); else blocks.add(BACK, inner, top);
  return m.mesh(stone);
}
