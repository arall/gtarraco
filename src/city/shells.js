import { over } from '../fronts/floors.js';
import { House } from './measured.js';
import { Roofs } from './roofs.js';
import { Terraces } from './terraces.js';
import { measured } from './packed.js';

/** Layers of the picture of facades in buildings.js. */
export const LAYER = { balcony: 0, balconyB: 1, shutter: 2, shutterB: 3, modern: 4, modernB: 5, shop: 6, shopB: 7, shopC: 8, door: 9, plain: 10, stone: 11, stoneWindow: 12, enclosure: 13 };

export function quad(t, a, b, y0, y1, uv, layer, tint) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const [u0, u1, v0, v1, vb = v0, tbUV = v1] = uv;
  const [ya, yb] = Array.isArray(y0) ? y0 : [y0, y0];
  const [ta, tb] = Array.isArray(y1) ? y1 : [y1, y1];
  t.pos.push(a[0], ya, a[1], b[0], tb, b[1], b[0], yb, b[1], a[0], ya, a[1], a[0], ta, a[1], b[0], tb, b[1]);
  for (let i = 0; i < 6; i++) { t.nor.push(dz / l, 0, -dx / l); t.layer.push(layer); t.tint.push(...tint); }
  t.uv.push(u0, v0, u1, tbUV, u1, vb, u0, v0, u0, v1, u1, tbUV);
}

/** A bare wall between two slanting lines, `lo` and `hi`: heights at a and at b. Where they cross it ends. */
function slant(t, a, b, lo, hi, tint) {
  const d = [hi[0] - lo[0], hi[1] - lo[1]];
  if (Math.max(...d) < 0.02) return;
  if (Math.min(...d) < 0) {
    const s = d[0] / (d[0] - d[1]), m = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], y = lo[0] + (lo[1] - lo[0]) * s;
    if (d[0] > 0) slant(t, a, m, [lo[0], y], [hi[0], y], tint); else slant(t, m, b, [y, lo[1]], [y, hi[1]], tint);
    return;
  }
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, A = [a[0], lo[0], a[1]], B = [b[0], lo[1], b[1]], C = [b[0], hi[1], b[1]], D = [a[0], hi[0], a[1]];
  for (const [p, u] of [[A, 0], [C, l], [B, l], [A, 0], [D, 0], [C, l]]) { t.pos.push(...p); t.nor.push(dz / l, 0, -dx / l); t.uv.push(u / 3, (p[1] - lo[0]) / 3); t.layer.push(LAYER.plain); t.tint.push(...tint); }
}

/** The same, but over a porch it begins at the ceiling. */
function bare(t, rooms, a, e, lo, hi, tint) {
  const at = (v, s) => v[0] + (v[1] - v[0]) * s;
  for (const q of over(rooms, a, e)) slant(t, q.a, q.e, [q.s0, q.s1].map((s) => Math.max(at(lo, s), q.lift ?? -Infinity)), [at(hi, q.s0), at(hi, q.s1)], tint);
}

/** The inner side and the top of a parapet along a-e, for who looks over a terrace. */
export function rim(t, a, e, y, top, tint) {
  const l = Math.hypot(e[0] - a[0], e[1] - a[1]);
  if (l < 1.5 || top - y < 0.3) return;
  const nx = (e[1] - a[1]) / l * 0.2, nz = -(e[0] - a[0]) / l * 0.2, A = [a[0] - nx, a[1] - nz], E = [e[0] - nx, e[1] - nz];
  quad(t, E, A, y, top, [0, l / 3, 0, 0.2], LAYER.plain, tint);
  for (const p of [a, E, e, a, A, E]) { t.pos.push(p[0], top, p[1]); t.nor.push(0, 1, 0); t.uv.push(p[0] / 3, p[1] / 3); t.layer.push(LAYER.plain); t.tint.push(...tint); }
}

const POINTS = { pos: ['position', 3], nor: ['normal', 3], uv: ['uv', 2], layer: ['layer', 1], tint: ['tint', 3] };

/**
 * Makes what buildings.js has decided on: bare walls, roofs and terraces. Nothing here asks for the ground or the fronts, so that a worker can do it
 * (shells_worker.js). `tiles`: the walls that stand already, by tile; `jobs`: in the order of the houses, each with the place of its tile.
 */
export function makeShells({ tiles, jobs, rooms, clay: made, photo, grid }) {
  const clay = Object.assign(new Roofs(), made), terraces = new Terraces(photo, grid);
  const DO = {
    bare: (t, a, e, lo, hi, tint) => bare(t, rooms, a, e, lo, hi, tint),
    floor: (t, rings, y, more) => terraces.add(rings, y, more),
    roof: (t, tiled, rims, y, tint, floor) => {
      if (tiled && clay.add(...tiled)) return;
      for (const [a, e, top] of rims) rim(t, a, e, y, top, tint);
      terraces.add(...floor);
    },
    house: (t, plain, tint, more) => House.again(plain).finish({ ...more, clay, terraces, blank: (a, e, lo, hi) => bare(t, rooms, a, e, lo, hi, tint), rim: (a, e, y, top) => rim(t, a, e, y, top, tint) }),
  };
  for (const [what, place, ...more] of jobs) DO[what](tiles[place], ...more);
  return {
    walls: tiles.map((t) => (t.pos.length ? measured(Object.fromEntries(Object.entries(POINTS).map(([k, [name, size]]) => [name, [new Float32Array(t[k]), size]]))) : null)),
    clay: clay.pos.length ? clay.pack() : [], ...terraces.pack(),
  };
}
