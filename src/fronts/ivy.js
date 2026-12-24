import { shade, skin } from './core.js';

/** Close sprays on a wall, thinning towards the outline; the lowest shoots keep their bare wood. */
export function ivy(f, e, o, c) {
  const { x0, x1, h0, h1 } = e, w = x1 - x0, H = h1 - h0, s = skin(e.skin, 'plain', [58, 86, 43]), poly = e.poly || [[x0, h0], [x1, h0], [x1, h1], [x0, h1]], drop = Math.max(0, Math.min(1.5, e.drop ?? 0.55));
  const inside = (x, h) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > h) !== (b[1] > h) && x < (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
  const edge = (x, h) => Math.min(...poly.map((a, i) => { const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dh = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (h - a[1]) * dh) / (dx * dx + dh * dh || 1))); return Math.hypot(x - a[0] - dx * t, h - a[1] - dh * t); }));
  const wall = (x, h) => c.outAt(x, h) + 0.045;
  if (!f.fine) {
    const rim = poly.flatMap((a, i) => { const b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9)); return Array.from({ length: n }, (_, j) => { const t = j / n, off = j ? (f.dice(x0, i, j + 92) - 0.5) * 0.2 : 0; return [a[0] + (b[0] - a[0]) * t + off, a[1] + (b[1] - a[1]) * t - off]; }); });
    f.plate(rim, o + 0.08, shade(s, 0.78)); return;
  }
  const density = Math.max(0.1, Math.min(1.4, e.density ?? 1)), step = (f.mid ? 0.38 : 0.215) / Math.sqrt(density), nx = Math.ceil(w / step), ny = Math.ceil(H / step), d = (...v) => f.dice(x0, h0, ...v);
  const spray = (x, h, size, id, sparse = false) => {
    const z = wall(x, h) + 0.035 + d(id, 4) * 0.09, a = (d(id, 5) - 0.5) * 1.6, C = Math.cos(a), S = Math.sin(a), width = size * (0.85 + d(id, 6) * 0.3), high = size * 1.05;
    const at = (u, v) => { const X = (u - 0.5) * width, Y = (v - 0.5) * high; return [x + X * C - Y * S, h + X * S + Y * C, z + (1 - v) * 0.07]; };
    f.mesh([[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => at(u, v)), [[0, 0], [1, 0], [1, 1], [0, 1]], shade(s, 0.82 + d(id, 7) * 0.36), [f.mid ? 6 : 4, sparse ? 0.55 : 1, 3], [0, 0.18, 1]);
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const id = i * ny + j, x = x0 + (i + 0.15 + d(id, 1) * 0.7) * w / nx, h = h0 + (j + 0.15 + d(id, 2) * 0.7) * H / ny;
    if (!inside(x, h)) continue;
    const rim = edge(x, h), patch = 0.5 + 0.5 * Math.sin(x * 3.1 + Math.sin(h * 1.7)) * Math.sin(h * 2.3 + x);
    if (patch < 0.035 || d(id, 3) > Math.min(1, 0.32 + rim * 2.5) * (0.82 + patch * 0.18)) continue;
    spray(x, h, f.mid ? 0.82 : 0.54, id);
  }
  const wood = { m: 'plain', t: [88, 75, 49] };
  for (let i = 0, n = Math.ceil(w / 0.65); i < n; i++) {
    const x = x0 + (i + 0.25 + d(i, 81) * 0.5) * w / n;
    let foot = h1;
    for (let h = h0; h < h1; h += 0.08) if (inside(x, h)) { foot = h; break; }
    if (foot === h1) continue;
    const length = drop * (0.4 + d(i, 82)), bend = (d(i, 83) - 0.5) * 0.28, z = wall(x, foot), end = foot - length;
    f.quad([x - 0.009, foot + 0.25, z], [x + 0.009, foot + 0.25, z], [x + bend + 0.004, end, z + 0.025], [x + bend - 0.004, end, z + 0.025], wood, [0, 0, 1]);
    if (!f.mid) for (let j = 0; j < 3; j++) spray(x + bend * j / 3, foot - length * j / 4, 0.2, 100000 + i * 3 + j, true);
  }
  if (!f.mid) poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dh = b[1] - a[1], length = Math.hypot(dx, dh) || 1, n = Math.floor(length / 1.15);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n, x = a[0] + dx * t, h = a[1] + dh * t, side = inside(x + dh / length * 0.08, h - dx / length * 0.08) ? -1 : 1;
      for (let k = 1; k < 4; k++) spray(x + side * dh / length * k * 0.09, h - side * dx / length * k * 0.09 - k * 0.025, 0.21 - k * 0.018, 200000 + i * 100 + j * 4 + k, true);
    }
  });
}
