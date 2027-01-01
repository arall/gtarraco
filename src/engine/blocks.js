const CELL = 8;

/** Wall segments that stop the bike and the camera, in a grid. */
export class Blocks {
  constructor() { this.cells = new Map(); this.mark = 0; }

  add(a, b, top) {
    const s = { a, b, top, seen: 0 };
    const x0 = Math.floor(Math.min(a[0], b[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0]) / CELL);
    const z0 = Math.floor(Math.min(a[1], b[1]) / CELL), z1 = Math.floor(Math.max(a[1], b[1]) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const key = i * 4096 + j;
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(s);
    }
    return s;
  }

  *near(x, z, r) {
    const mark = ++this.mark;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const s of this.cells.get(i * 4096 + j) || []) if (s.seen !== mark) { s.seen = mark; yield s; }
  }

  /** Moves the point `p` {x, z} out of the walls; returns the push direction and the height of that wall, or null. */
  push(p, r, y) {
    let hit = null;
    for (let turn = 0; turn < 3; turn++) {
      let moved = false;
      for (const { a, b, top } of this.near(p.x, p.z, r)) {
        if (top < y + 0.3) continue;
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / l2));
        const ox = p.x - a[0] - dx * t, oz = p.z - a[1] - dz * t, d = Math.hypot(ox, oz);
        if (d >= r || d < 1e-6) continue;
        p.x += ox / d * (r - d); p.z += oz / d * (r - d);
        hit = { x: ox / d, z: oz / d, top }; moved = true;
      }
      if (!moved) break;
    }
    return hit;
  }

  /** Fraction of the way from p to q that is free, at height y. */
  free(px, pz, qx, qz, y) {
    let best = 1;
    const rx = qx - px, rz = qz - pz, r = Math.hypot(rx, rz) / 2;
    for (const { a, b, top } of this.near((px + qx) / 2, (pz + qz) / 2, r)) {
      if (top < y) continue;
      const sx = b[0] - a[0], sz = b[1] - a[1], den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - px) * sz - (a[1] - pz) * sx) / den, u = ((a[0] - px) * rz - (a[1] - pz) * rx) / den;
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    return best;
  }
}
