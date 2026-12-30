/** What can never be seen of the old ground, so that it is not built: docs/ground.md. */
const CELL = 8, DEEP = -3, EDGE = 0.15;   // metres: cells in which edges are looked for, depth at which the water hides its bed, half a pixel and more of the picture in clearing.js

/** Does the stretch a-b touch the convex shape `q`, made larger by `more`? */
function touches(ax, az, bx, bz, q, more) {
  let from = 0, to = 1, turn = 0;
  for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length]; turn += p[0] * r[1] - r[0] * p[1]; }
  for (let i = 0; i < q.length; i++) {
    const p = q[i], r = q[(i + 1) % q.length], ex = r[0] - p[0], ez = r[1] - p[1], l = Math.hypot(ex, ez);
    if (l < 1e-9) continue;
    const s = Math.sign(turn) / l, u = ((bz - p[1]) * ex - (bx - p[0]) * ez) * s + more, v = ((az - p[1]) * ex - (ax - p[0]) * ez) * s + more;   // over 0: on the inner side
    if (u < 0 && v < 0) return false;
    if (u < 0) to = Math.min(to, v / (v - u)); else if (v < 0) from = Math.max(from, v / (v - u));
    if (from > to) return false;
  }
  return true;
}

/** Polygons, each a list of rings of [x, z], the first the outer one. `holds(shape)`: does a convex shape lie wholly in one of them, and `more` away from its edges? */
export class Areas {
  constructor(list, more = 0) {
    this.more = more; this.cells = new Map();
    for (const rings of list) {
      const rim = rings[0], area = { rings, near: new Map(), mark: 0 }, xs = rim.map((p) => p[0]), zs = rim.map((p) => p[1]);
      for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const k = i * 65536 + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(area); }
      for (const r of rings) r.forEach((a, n) => {
        const b = r[(n + 1) % r.length];
        for (let i = Math.floor((Math.min(a[0], b[0]) - more) / CELL); i <= Math.floor((Math.max(a[0], b[0]) + more) / CELL); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - more) / CELL); j <= Math.floor((Math.max(a[1], b[1]) + more) / CELL); j++) { const k = i * 65536 + j; if (!area.near.has(k)) area.near.set(k, []); area.near.get(k).push(a, b); }
      });
    }
  }

  at(x, z) { return this.cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || []; }

  static within({ rings }, x, z) { let odd = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd; } return odd; }

  holds(shape) {
    const [x, z] = shape[0]; let x0 = x, x1 = x, z0 = z, z1 = z;
    for (const p of shape) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    areas: for (const area of this.at(x, z)) {
      if (!Areas.within(area, x, z)) continue;
      // With no edge in it, the whole shape lies on the side of its first point.
      for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const list = area.near.get(i * 65536 + j);
        if (list) for (let k = 0; k < list.length; k += 2) if (touches(list[k][0], list[k][1], list[k + 1][0], list[k + 1][1], shape, this.more)) continue areas;
      }
      return true;
    }
    return false;
  }
}

/** The surveyed stretches, where the mask of paving.js throws away every point of the old kerbs and paint, however far one is. */
export const surveyed = (list) => new Areas(list.flatMap((d) => d.outline), EDGE);

/**
 * Takes the bed of the sea out of the terrain where the water is opaque (`makeSea`: from 1.4 m). Heights and physics do not read these faces, and nobody gets his eye under water.
 * What lies under houses stays: it is little of what a picture sends, and through the cracks between roofs one would see the sky.
 */
export function bury(terrain, ground) {
  const { nx, nz, h, x0, z0, step } = ground, deep = new Uint8Array(nx * nz), left = [];
  // The picture of the bed that the water reads is shifted by up to half a cell: the neighbours must be deep too.
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let all = 1;
    for (let b = Math.max(0, j - 1); all && b <= Math.min(nz - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) if (h[b * nx + a] >= DEEP) { all = 0; break; }
    deep[j * nx + i] = all;
  }
  for (const m of [...terrain.children]) {
    const { index, attributes: { position: p } } = m.geometry; if (!index) continue;
    const old = index.array, keep = [], sunk = (i) => p.getY(i) < DEEP && deep[Math.round((p.getZ(i) - z0) / step) * nx + Math.round((p.getX(i) - x0) / step)];
    for (let t = 0; t < old.length; t += 3) if (!(sunk(old[t]) && sunk(old[t + 1]) && sunk(old[t + 2]))) keep.push(old[t], old[t + 1], old[t + 2]);
    if (keep.length === old.length) continue;
    if (keep.length) m.geometry.setIndex(keep); else left.push(m);
  }
  for (const m of left) { terrain.remove(m); m.geometry.dispose(); }
}
