/** Rows of containers: what stands in them, and how each one lies on a street that is not level. */
export const ROWS = { recycling: ['hooded', 'blue', 'brown', 'green', 'yellow', 'grey'], recyclinground: ['rounded', 'green', 'brown', 'yellow', 'blue', 'grey'], recycling3: ['hooded', 'grey', 'blue', 'yellow'] };
export const WIDE = { blue: 1.82, yellow: 1.82, grey: 1.82, brown: 1.22, green: 1.22 };
const GAP = 0.09, FOOT = 0.03, DEEP = 0.74, SUNK = 0.01;   // the foot of a model is 3 cm over its origin; it is pressed 1 cm into the ground
const FLAT = 0.03, STEEP = 0.3, BACK = 2, AHEAD = 0.6, STEP = 0.1;
/** Half its depth, for who bumps into it. */
export const THICK = 0.75;

/** The plane under one container, `m` along the row and `d` before it: height in its middle, rise along and across, and how far the ground leaves it at worst. */
function plane(ground, at, m, d, wide) {
  const h = wide / 2 - FOOT, f = (a, b) => ground.top(...at(m + a * h, d + b * DEEP)), [p, q, r, s] = [f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)];
  const y = (p + q + r + s) / 4, along = (q + r - p - s) / 4, across = (r + s - p - q) / 4; let off = 0;
  for (let i = -4; i <= 4; i++) for (const [a, b] of [[i / 4, -1], [i / 4, 1], [-1, i / 4], [1, i / 4]]) off = Math.max(off, Math.abs(f(a, b) - y - along * a - across * b));
  return { m, wide, y, along: along / h, across: across / DEEP, off };
}

/**
 * Lays the row `kind` with its middle at x, z: each container by itself, leaning with the ground. The map gives the place to a metre or so. Where a kerb or a bank runs under the row,
 * it moves back from the road, or a little towards it, until every one lies flat; `free(x, z)` tells where something stands already.
 * Gives x, z, how far it `moved`, whether it is `well` laid, and the `cans`: name of the model, `matrix` as three.js has it, `ring` of its foot and `y`.
 */
export function layRow(kind, x, z, turn, ground, free = () => true) {
  const [style, ...tints] = ROWS[kind], c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], half = (tints.reduce((n, t) => n + WIDE[t] + GAP, -GAP)) / 2;
  const row = (d) => { let u = -half; return tints.map((t) => { const p = plane(ground, at, u + WIDE[t] / 2, d, WIDE[t]); u += WIDE[t] + GAP; return p; }); };
  const cost = (planes) => planes.reduce((n, p) => Math.max(n, p.off / FLAT, Math.hypot(p.along, p.across) / STEEP), 0);
  let best = null;
  for (let i = 0; i <= BACK / STEP; i++) for (const d of i ? [-i * STEP, i * STEP] : [0]) {
    if (d > AHEAD + 1e-6 || best?.cost <= 1 || (d && ![-1, -0.5, 0, 0.5, 1].every((u) => [-1, 1].every((v) => free(...at(u * half, d + v * THICK)))))) continue;
    const planes = row(d), n = cost(planes); if (!best || n < best.cost - 0.1) best = { cost: n, planes, d };
  }
  const [X, Z] = at(0, best.d);
  return { kind, x: X, z: Z, turn, moved: best.d, well: best.cost <= 1, half, cans: best.planes.map((p, i) => {
    // right, up and front of the container, square to each other
    const l = Math.hypot(1, p.along), r = [c / l, p.along / l, -s / l], n = Math.hypot(p.along, 1, p.across), up = [(-p.along * c - p.across * s) / n, 1 / n, (p.along * s - p.across * c) / n], f = [r[1] * up[2] - r[2] * up[1], r[2] * up[0] - r[0] * up[2], r[0] * up[1] - r[1] * up[0]];
    const [px, pz] = at(p.m, best.d), sink = FOOT + SUNK, o = [px - up[0] * sink, p.y - up[1] * sink, pz - up[2] * sink], h = p.wide / 2;
    return { name: `${style}_${tints[i]}`, wide: p.wide, y: p.y, off: p.off, matrix: [...r, 0, ...up, 0, ...f, 0, ...o, 1], ring: [[-h, -THICK], [h, -THICK], [h, THICK], [-h, THICK]].map(([u, v]) => at(p.m + u, best.d + v)) };
  }) };
}
