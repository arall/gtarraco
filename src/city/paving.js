import { tighten, tightReady } from '../engine/tighten.js';
import { shed, shedTexture } from '../engine/lean.js';
import { ACROSS, PAGE, RIMMED, SHEET, drawClearing, sizeOf } from './clearing.js';
import * as THREE from 'three';
import { NOISE } from './ground.js';
import { stack } from './surfaces.js';
import { without } from '../fronts/floors.js';
import { random } from './buildings.js';

/** Every surface has a number; the shader draws its pattern in real metres. */
const KINDS = ['road', 'patch', 'gutter', 'promenade', 'white', 'yellow', 'slab', 'border', 'grid', 'grooved', 'panot', 'redtile', 'plate', 'concrete', 'mortar',
  'lawn', 'ivy', 'earth', 'gravel', 'pit', 'drain', 'cover', 'lid', 'hatch', 'sheet',
  'setts', 'band', 'flag', 'cobble', 'cobbles', 'strip', 'pale', 'row', 'block', 'slate', 'marble', 'yard', 'paver', 'veined', 'travertine', 'octo', 'blue', 'brick', 'rosy', 'lilac', 'sandy', 'red', 'ashen', 'matdark', 'matsky', 'matred', 'matwhite', 'even', 'evenpale', 'porphyry', 'cream', 'worn', 'ring', 'sage', 'flower', 'granite', 'lime', 'coping', 'redstone', 'bench'];
const K = Object.fromEntries(KINDS.map((k, i) => [k, i]));
/** One shader for all kinds takes a card many seconds to compile, so each family has its own; what is in none goes with the first. Kinds that lie side by side belong together: every family is a mesh more a tile. */
const FAMILIES = [
  ['road', 'patch', 'white', 'yellow', 'blue', 'red', 'gutter', 'concrete', 'mortar', 'drain', 'cover', 'lid', 'hatch', 'granite', 'lime', 'coping', 'redstone', 'bench'],
  ['panot', 'slab', 'border', 'grid', 'grooved', 'promenade', 'redtile', 'plate', 'brick', 'flower', 'ring', 'octo'],
  ['setts', 'band', 'flag', 'cobble', 'cobbles', 'strip', 'pale', 'row', 'rosy', 'lilac', 'sandy', 'even', 'evenpale', 'porphyry'],
  ['block', 'paver', 'ashen', 'slate', 'veined', 'marble', 'travertine', 'cream'],
  ['lawn', 'ivy', 'earth', 'pit', 'gravel', 'yard', 'worn', 'sage', 'sheet', 'matdark', 'matsky', 'matred', 'matwhite'],
];
const FAMILY = KINDS.map((k) => Math.max(0, FAMILIES.findIndex((f) => f.includes(k))));
const SCANS = ['tar', 'grain', 'pebble', 'grass', 'soil'].map((n) => `ground/${n}`);
/** The road lies this much under the old terrain, so that the pavements meet the doors; FADE: how fast it gets there; LIFT: how much the new ground
 *  stands over the old one where the two dissolve into each other. */
const SUNK = 0.12, FADE = 3, LIFT = 0.014;
/** Tiles of this size show every stone within SEEN, a plainer version up to REACH, and beyond it the old terrain comes back, in patches over RIM metres. */
const TILE = 32, SEEN = 40, REACH = 230, RIM = 25;
/** The stones of a tile are laid when the rider is AHEAD metres short of seeing them, SLICE ms a frame (LATE when they should be seen already, HURRY when he all but stands there), and taken up LEAVE metres after. */
const AHEAD = 28, LEAVE = 56, SLICE = 1.5, LATE = 2.5, HURRY = 4;
/** The plainer version of a stretch is begun when the eye is within SOON metres of it, FAR ms a frame, and must stand when it is within REACH + RIM:
 *  the old terrain has a hole there. */
const SOON = 700, FAR = 3;
const placeOf = (x, z) => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
/** In the plainer version these lie on the ground instead of being let into it. */
const OVER = new Set(['white', 'yellow', 'blue', 'cobble', 'setts']), LAID = 100;
/** Cross-sections of the kerbs: from the street inwards, and up. Stones: length and how much it varies. */
const STONES = {
  granite: { long: 0.8, vary: 0.02, cut: (h, w) => [[0, -0.1], [0.012, h - 0.022], [0.03, h], [w, h]] },
  lime: { long: 0.72, vary: 0.45, cut: (h, w) => [[0, -0.1], [0.012, h - 0.045], [0.05, h - 0.008], [0.1, h], [w, h]] },
  redstone: { long: 1.15, vary: 0.3, cut: (h, w) => [[0, -0.14], [0.006, h - 0.02], [0.018, h - 0.004], [0.034, h], [w, h]] },
  bench: { long: 1.95, vary: 0.2, cut: (h, w) => [[0, -0.1], [0, h - 0.012], [0.012, h], [w - 0.012, h], [w, h - 0.012], [w, -0.1]] },
  coping: { long: 0.75, vary: 0, cut: (h, w) => [[0, -0.08], [0, h - 0.11], [0.022, h - 0.045], [0.07, h - 0.008], [w / 2, h], [w - 0.06, h - 0.012], [w - 0.012, h - 0.05], [w, h - 0.13]] },
};
const ease = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

/** Heights over the old terrain: the sunken road, dropped kerbs, streets hollow in the middle, and the way back to the old ground at the ends. */
function levels(data, ground, step) {
  const { ends, dips, slopes = [], vales = [], sunk = SUNK, blend = 0 } = data;
  // Which dips reach into which cell of 4 m.
  const CELL = 4, dipsAt = new Map(), none = [];
  for (const dip of dips) { const [x, z, , , half, deep] = dip, r = Math.hypot(half + 0.9, Math.max(0.4, deep)) + 0.01; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const key = i * 65536 + j; if (!dipsAt.has(key)) dipsAt.set(key, []); dipsAt.get(key).push(dip); } }
  const sides = slopes.map(([x, z]) => x * slopes[0][2] + z * slopes[0][3]), middle = (sides[0] + sides[1]) / 2;
  const fall = (x, z) => { if (!slopes.length) return 0; const [sx, sz, dx, dz, wide, deep] = slopes[x * slopes[0][2] + z * slopes[0][3] < middle ? 0 : 1]; return deep * Math.min(1, Math.max(0, ((x - sx) * dx + (z - sz) * dz) / wide)); };
  /** Metres from the nearest end of the survey. */
  const E = Float64Array.from(ends.flatMap(([ex, ez, dx, dz, half = 999]) => [ex, ez, dx, dz, half]));   // asked for by the hundred thousand
  const way = (x, z) => {
    let f = 99;
    for (let i = 0; i < E.length; i += 5) {
      const u = x - E[i], w = z - E[i + 1], v = u * E[i + 2] + w * E[i + 3];
      if (v > -2.5 && v < f && Math.abs(u * E[i + 3] - w * E[i + 2]) < E[i + 4]) f = v;
    }
    return f;
  };
  const end = (x, z) => ease((way(x, z) - blend) / FADE);
  const dropped = (x, z, h) => {
    if (h < 0.05 || h > 0.2) return h;
    let low = h;
    for (const [cx, cz, dx, dz, half, deep, to] of dipsAt.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || none) {
      const u = Math.abs((x - cx) * dz - (z - cz) * dx), v = (x - cx) * dx + (z - cz) * dz;
      if (v < -0.4 || v > deep || u > half + 0.9) continue;
      low = Math.min(low, h + (to - h) * Math.min(1, (half + 0.9 - u) / 0.9) * Math.min(1, 1 - Math.max(0, v - 0.3) / (deep - 0.3)));
    }
    return low;
  };
  const hollow = (x, z, h) => {
    let most = 0;
    for (const [ax, az, bx, bz, left, right, deep, top] of vales) {
      const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, s = (x - ax) * ux + (z - az) * uz, t = (z - az) * ux - (x - ax) * uz;
      if (h <= top && s > 0 && s < l) most = Math.max(most, deep * ease(1 - Math.abs(t) / (t < 0 ? left : right)) * ease(s / 2.5) * ease((l - s) / 2.5));
    }
    return most;
  };
  return {
    way, hollow,
    area: (x, z, h) => { const e = end(x, z); return e ? (dropped(x, z, h) - (h > 0.19 ? fall(x, z) : 0) - hollow(x, z, h) - sunk) * e + (1 - e) * (LIFT + (h > 0.05 ? step(x, z) : 0)) : LIFT + (h > 0.05 ? step(x, z) : 0); },
    kerb: (x, z, h, foot, bed) => dropped(x, z, foot) + (h - foot) + 0.002 - (bed ? fall(x, z) : 0) - sunk * end(x, z),
  };
}

/** Cuts a convex polygon at every line n.p = k * step, so that it can bend there. */
function slice(polys, nx, nz, step, from) {
  const out = [];
  for (const poly of polys) {
    const d = poly.map(([x, z]) => (x * nx + z * nz - from) / step), last = Math.ceil(Math.max(...d) - 1e-5);
    let rest = poly, e = d;
    for (let k = Math.floor(Math.min(...d) + 1e-5) + 1; k < last; k++) {
      const a = [], b = [], eb = [];
      rest.forEach((p, i) => {
        const j = (i + 1) % rest.length, q = rest[j], u = e[i] - k, v = e[j] - k;
        if (u <= 0) a.push(p);
        if (u >= 0) { b.push(p); eb.push(e[i]); }
        if (u * v < 0) { const t = u / (u - v), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; a.push(m); b.push(m); eb.push(k); }
      });
      if (a.length > 2) out.push(a);
      rest = b; e = eb;
    }
    if (rest.length > 2) out.push(rest);
  }
  return out;
}

const SHAPE = [['position', 3], ['normal', 3], ['at', 2], ['extent', 2], ['sort', 4]];
/** Faces gathered by tile. `sort` is the kind, the tone, how far the old ground has gone, and the turn of the pattern. */
class Mould {
  /** `only`: the one tile that is wanted; faces of others are let go. */
  constructor(only = null) { this.tiles = new Map(); this.only = only; }
  open(x, z, fading = false) {
    const place = placeOf(x, z);
    this.now = this.only && place !== this.only ? null : `${place},${fading ? 'f' : ''}`; this.of = -1;
  }
  /** Where faces of this kind go: every family has a mesh of its own. */
  heap(kind) {
    const family = FAMILY[kind];
    if (family !== this.of) { const key = this.now + family; if (!this.tiles.has(key)) this.tiles.set(key, Object.fromEntries(SHAPE.map(([k]) => [k, []]))); this.of = family; this.list = this.tiles.get(key); }
    return this.list;
  }
  point(p, n, at, half, kind, tone, turn = 0, fade = 9) { if (!this.now) return; const t = this.heap(kind); t.position.push(p[0], p[1], p[2]); t.normal.push(n[0], n[1], n[2]); t.at.push(at[0], at[1]); t.extent.push(half[0], half[1]); t.sort.push(kind, tone, fade, turn); }
  /** Every face looks where its normal points. */
  turn() {
    for (const t of this.tiles.values()) for (let i = 0, { position: p, normal: n } = t; i < p.length; i += 9) {
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
      if ((ay * bz - az * by) * (n[i] + n[i + 3]) + (az * bx - ax * bz) * (n[i + 1] + n[i + 4]) + (ax * by - ay * bx) * (n[i + 2] + n[i + 5]) >= 0) continue;
      for (const [k, size] of SHAPE) for (let j = 0; j < size; j++) { const a = t[k], u = (i / 3 + 1) * size + j, v = u + size; [a[u], a[v]] = [a[v], a[u]]; }
    }
    return this;
  }
}

/** Distance along the nearest kerb and away from it, for the stones that follow it round the corners. */
function along(kerbs) {
  const runs = kerbs.filter((k) => k.k !== 'coping').map(({ p }) => { let s = 0; return p.slice(1).map((q, i) => { const a = p[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]), r = [a, q, s, l]; s += l; return r; }); });
  const CELL = 6, cells = new Map(); let n = 0;
  for (const run of runs) for (const [a, b, , l] of run) { const q = { run, a, b, l, n: n++ }; for (let i = Math.floor(Math.min(a[0], b[0]) / CELL); i <= Math.floor(Math.max(a[0], b[0]) / CELL); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / CELL); j <= Math.floor(Math.max(a[1], b[1]) / CELL); j++) { const key = i * 65536 + j; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(q); } }
  let lastX, lastZ, last = null;
  /** The run whose kerb is nearest, the first of equals: looked for in rings of cells round the place. */
  const nearest = (cx, cz) => {
    if (cx === lastX && cz === lastZ) return last;
    const i = Math.floor(cx / CELL), j = Math.floor(cz / CELL); let best = null, near = 1e9;
    for (let r = 0; r < 400 && (!best || near > (r - 1) * CELL); r++) for (let u = i - r; u <= i + r; u++) for (let v = j - r; v <= j + r; v += u === i - r || u === i + r ? 1 : Math.max(1, 2 * r)) for (const q of cells.get(u * 65536 + v) || []) {
      const { a, b, l } = q, t = Math.min(1, Math.max(0, ((cx - a[0]) * (b[0] - a[0]) + (cz - a[1]) * (b[1] - a[1])) / l / l)), d = Math.hypot(cx - a[0] - (b[0] - a[0]) * t, cz - a[1] - (b[1] - a[1]) * t);
      if (d < near || (d === near && q.n < best.n)) { near = d; best = q; }
    }
    lastX = cx; lastZ = cz; last = best?.run || null;
    return last;
  };
  return (x, z, cx, cz) => {
    // The middle of the piece picks the kerb, so that its corners agree.
    const best = nearest(cx, cz);
    let at = [0, 0], near = 1e9;
    for (const [a, b, s, l] of best) {
      const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, t = Math.min(l, Math.max(0, (x - a[0]) * ux + (z - a[1]) * uz)), ox = x - a[0] - ux * t, oz = z - a[1] - uz * t, d = Math.hypot(ox, oz);
      if (d < near) { near = d; at = [s + t, d * Math.sign(ux * oz - uz * ox)]; }
    }
    return at;
  };
}

/** Lays the pieces of `list`; stops after each, so that a tile can be made over many frames. */
function* layAreas(mould, { data, ground, level, follow }, list, far) {
  const near = data.dips.map(([x, z, , , half, deep]) => [x, z, half + deep + 1]);
  // Of one tile only what reaches into it is cut up.
  const [tx, tz] = mould.only ? mould.only.split(',').map((v) => v * TILE) : [], mine = (polys) => (mould.only ? polys.filter((q) => q.some((v) => v[0] >= tx) && q.some((v) => v[0] <= tx + TILE) && q.some((v) => v[1] >= tz) && q.some((v) => v[1] <= tz + TILE)) : polys);
  // Corners belong to several pieces.
  const known = new Map(), once = (x, z, h, make) => {
    let row = known.get(x); if (!row) known.set(x, row = new Map());
    let list = row.get(z); if (!list) row.set(z, list = []);
    for (let i = 0; i < list.length; i += 2) if (list[i] === h) return list[i + 1];
    const v = make(x, z, h); list.push(h, v); return v;
  };
  const up = (x, z, h) => {
    const e = 0.12, w = 2.5, g = (dx, dz) => (ground.at(x + dx * w, z + dz * w) - ground.at(x - dx * w, z - dz * w)) / w / 2 + (level.area(x + dx * e, z + dz * e, h) - level.area(x - dx * e, z - dz * e, h)) / e / 2;
    const nx = -g(1, 0), nz = -g(0, 1), l = Math.hypot(nx, 1, nz);
    return [nx / l, 1 / l, nz / l];
  };
  for (const piece of list) {
    const { k, h, o, a, p, under = 0, laid = 0 } = piece;
    const kind = K[k], c = Math.cos(a), s = Math.sin(a), own = (x, z) => [(x - o[0]) * c + (z - o[1]) * s, (z - o[1]) * c - (x - o[0]) * s];
    const local = p[0].map(([x, z]) => own(x, z)), half = [0, 1].map((i) => Math.max(...local.map((q) => Math.abs(q[i]))));
    let polys = mine(piece.parts ??= split(p, data.cuts || []));
    // Along the creases of the terrain: every piece then lies flat on it, and neighbours share their edges.
    const st = ground.step;
    polys = mine(slice(mine(slice(mine(slice(polys, 1, 0, st, ground.x0)), 0, 1, st, ground.z0)), 1, 1, st, ground.x0 + ground.z0));
    const bends = (q) => (!far && !under && h > 0.05 && h < 0.2 && near.some(([x, z, r]) => Math.min(...q.map((v) => v[0])) < x + r && Math.max(...q.map((v) => v[0])) > x - r && Math.min(...q.map((v) => v[1])) < z + r && Math.max(...q.map((v) => v[1])) > z - r))
      || (data.ends.length && q.some((v) => level.way(v[0], v[1]) < FADE + (data.blend ?? 0)));
    const cutUp = (q, size) => slice(slice([q], 1, 0, size, 0), 0, 1, size, 0);
    // Where a landmark has brought finer ground of its own, cells of half a metre; `grain` times that where it is smooth.
    const cell = (far ? 1 : 0.5) * (data.grain ?? 1);
    const finer = (q) => { const x = q.reduce((n, v) => n + v[0], 0) / q.length, z = q.reduce((n, v) => n + v[1], 0) / q.length; return ground.holes?.[Math.floor((z - ground.z0) / st) * (ground.nx - 1) + Math.floor((x - ground.x0) / st)]; };
    if (ground.holes && data.fine !== 0 && !under) polys = polys.flatMap((q) => (finer(q) ? slice(slice(slice([q], 1, 0, cell, 0), 0, 1, cell, 0), 1, 1, cell, 0) : [q]));
    // The floor too, where a wall makes a step in that ground: a large piece would climb out of the paving there
    const uneven = (q) => { const g = q.map((v) => ground.at(...v)), n = q.length, c = [0, 1].map((i) => q.reduce((s, v) => s + v[i], 0) / n); return Math.abs(ground.at(...c) - g.reduce((s, v) => s + v, 0) / n) > 0.12 || q.some((v, i) => { const w = q[(i + 1) % n]; return [0.25, 0.5, 0.75].some((f) => Math.abs(ground.at(v[0] + (w[0] - v[0]) * f, v[1] + (w[1] - v[1]) * f) - g[i] - (g[(i + 1) % n] - g[i]) * f) > 0.12); }); }, fall = far ? 1 : 0.5 * Math.min(2, data.grain ?? 1);
    if (ground.holes && under) polys = polys.flatMap((q) => (finer(q) && uneven(q) ? slice(slice(slice([q], 1, 0, fall, 0), 0, 1, fall, 0), 1, 1, fall, 0) : [q]));
    polys = polys.flatMap((q) => (bends(q) ? cutUp(q, far || under ? 1.2 : 0.6) : !far && !under && data.fine && cutUp(q, 1.1).some((r) => r.some((v) => level.hollow(v[0], v[1], h) > 0)) ? cutUp(q, data.fine) : [q]));
    let batch = 0;
    for (const q of polys) {
      if (++batch === 64) { batch = 0; yield; }
      const cx = q.reduce((n, v) => n + v[0], 0) / q.length, cz = q.reduce((n, v) => n + v[1], 0) / q.length;
      if (mould.only && placeOf(cx, cz) !== mould.only) continue;
      const v = q.map(([x, z]) => { const [y, n] = once(x, z, h, (x, z, h) => [ground.at(x, z) + level.area(x, z, h), up(x, z, h)]); return [[x, y - under, z], n, kind === K.border || kind === K.gutter ? follow(x, z, cx, cz) : own(x, z)]; });
      // Where the old ground is still there, the new one comes in spot by spot.
      const fade = q.map(([x, z]) => (data.blend && !under ? level.way(x, z) / (data.blend - 0.6) * 1.15 - 0.1 : 9));
      mould.open(cx, cz, fade.some((f) => f < 1.05));
      for (let i = 1; i + 1 < v.length; i++) {
        const [A, B, C] = [q[0], q[i], q[i + 1]], turn = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (Math.abs(turn) < 1e-7) continue;
        for (const j of turn < 0 ? [0, i, i + 1] : [0, i + 1, i]) mould.point(...v[j], half, kind, 0.5, a, fade[j] + laid);
      }
    }
    yield;
    // The sides of what lies deeper or higher than its surroundings
    const other = { pit: 0.14, sheet: 0.2 }[k];
    if (far) continue;
    if (other !== undefined) mould.open(p[0][0][0], p[0][0][1]);
    if (other !== undefined) for (let i = 0; i < p[0].length; i++) {
      const A = p[0][i], B = p[0][(i + 1) % p[0].length], y = ([x, z], g) => [x, ground.at(x, z) + level.area(x, z, g), z], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const inward = (cross(p[0]) > 0 ? 1 : -1) * (other > h ? 1 : -1), n = [-(B[1] - A[1]) / l * inward, 0, (B[0] - A[0]) / l * inward];
      for (const [q, g] of [[A, h], [B, h], [B, other], [A, h], [B, other], [A, other]]) mould.point(y(q, g), n, [0, 0], [1, 1], K.concrete, 0.2);
    }
  }
}
/** A ring with its holes in triangles, less what the porches take out of them. */
function split(p, cuts) {
  const [outer, ...holes] = p.map((r) => r.map(([x, z]) => new THREE.Vector2(x, z))), all = p.flat();
  return without(THREE.ShapeUtils.triangulateShape(outer, holes).map((t) => t.map((i) => all[i])), cuts);
}
const cross = (r) => r.reduce((n, p, i) => { const q = r[(i + 1) % r.length]; return n + p[0] * q[1] - p[1] * q[0]; }, 0);

/** The kerbs, ready to be laid: `stone` lays one of a kerb's `stones`, `bed` the mortar under them all, `far` the plainer version; `places` are the tiles it runs through. */
function kerbsOf({ data, ground, level }) {
  const rnd = random(41);
  return data.kerbs.map(({ k, h, w, p, flat }) => {
    const { long, vary, cut } = STONES[k], kind = K[k], ring = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.01;
    const foot = k === 'coping' ? 0.12 : h, section = cut(h, w), low = section.map(([o, y]) => [o + (o < w / 2 ? 0.007 : -0.002), y - 0.014]);
    const dir = p.slice(1).map((q, i) => { const l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); return [(q[0] - p[i][0]) / l, (q[1] - p[i][1]) / l, l]; });
    const start = [0]; dir.forEach((d) => start.push(start[start.length - 1] + d[2]));
    const total = start[start.length - 1];
    /** A point of the line with its inward direction, mitred at the corners. */
    const post = (s) => {
      let i = 0; while (i < dir.length - 1 && start[i + 1] < s - 1e-6) i++;
      const [dx, dz, l] = dir[i], f = s - start[i];
      let ox = -dz, oz = dx;
      const j = f < 1e-4 ? (i ? i - 1 : ring ? dir.length - 1 : -1) : l - f < 1e-4 ? (i < dir.length - 1 ? i + 1 : ring ? 0 : -1) : -1;
      if (j >= 0) { const m = [ox - dir[j][1], oz + dir[j][0]], n = 2 / Math.max(0.6, m[0] ** 2 + m[1] ** 2); ox = m[0] * n; oz = m[1] * n; }
      return { x: p[i][0] + dx * f, z: p[i][1] + dz * f, ox, oz, dx, dz };
    };
    const turn = section.map((_, i) => {
      const a = section[Math.max(0, i - 1)], b = section[Math.min(section.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const spot = (at, o, y) => { const x = at.x + at.ox * o, z = at.z + at.oz * o; return [x, ground.at(x, z) + level.kerb(at.x, at.z, y, foot, k === 'coping' && !flat), z]; };
    // Where the terrain turns within a metre the walk behind bends there; the stones have to follow it, or a gap opens between the two.
    const back = (s) => { const q = post(s); return ground.at(q.x + q.ox * w, q.z + q.oz * w); };
    const bent = Array.from({ length: Math.ceil(total) }, (_, i) => { const u = Math.min(total, i + 1), a = back(i), b = back(u); return [0.25, 0.5, 0.75].some((f) => Math.abs(back(i + (u - i) * f) - a - (b - a) * f) > 0.008); });
    const body = (mould, from, to, shape, tone, caps, far, apart = far) => {
      const stops = [from, ...start.filter((s) => s > from + 0.01 && s < to - 0.01), to];
      if (far) { for (let i = 1; i * 0.5 < to; i++) { const s = i * 0.5; if ((i % 4 === 0 || bent[Math.floor(s)]) && stops.every((v) => Math.abs(v - s) > (bent[Math.floor(s)] ? 0.02 : 0.4))) stops.push(s); } }
      else for (let i = Math.ceil(from / 0.25); i * 0.25 < to; i++) { const s = i * 0.25, at = post(s); if ((i % 4 === 0 || bent[Math.floor(s)] || (foot < 0.2 && Math.abs(level.kerb(at.x, at.z, 0, foot) - level.kerb(at.x, at.z, 0, 0.3)) > 1e-6)) && stops.every((v) => Math.abs(v - s) > 0.02)) stops.push(s); }
      stops.sort((a, b) => a - b);
      const posts = stops.map((s) => [s, post(s)]), m = post((from + to) / 2);
      mould.open(m.x, m.z);
      let run = 0;
      for (let r = 0; r + 1 < shape.length; r++) {
        const next = run + Math.hypot(shape[r + 1][0] - shape[r][0], shape[r + 1][1] - shape[r][1]);
        for (let i = 0; i + 1 < posts.length; i++) {
          const v = (n, q, d) => { const [s, at] = posts[n]; return [spot(at, ...shape[q]), [at.ox * turn[q][0], turn[q][1], at.oz * turn[q][0]], [s, d]]; };
          const a = v(i, r, run), b = v(i + 1, r, run), c = v(i + 1, r + 1, next), d = v(i, r + 1, next);
          if (apart) mould.open(a[0][0], a[0][2]);
          for (const q of [a, b, c, a, c, d]) mould.point(...q, [from, to], kind, tone);
        }
        run = next;
      }
      if (caps) for (const [end, side] of [[posts[0], -1], [posts[posts.length - 1], 1]]) for (let r = 1; r + 1 < shape.length; r++) {
        const fan = [0, r, r + 1];
        if (apart) mould.open(end[1].x, end[1].z);
        for (const q of side > 0 ? fan : fan.reverse()) mould.point(spot(end[1], ...shape[q]), [end[1].dx * side, 0, end[1].dz * side], [end[0], shape[q][1]], [from, to], kind, tone);
      }
    };
    const n = Math.max(1, Math.round(total / long)), cuts = Array.from({ length: n + 1 }, (_, i) => (i && i < n ? (i + (rnd() - 0.5) * vary) : i) * total / n);
    const stones = Array.from({ length: n }, (_, i) => { const from = cuts[i] + 0.004, to = cuts[i + 1] - 0.004, m = post((from + to) / 2); return { from, to, tone: rnd(), place: placeOf(m.x, m.z) }; });
    // The top of it for the wheels, one for each stretch between two corners: how high it stands at x, z over the old terrain, or -9.
    const tops = dir.map(([dx, dz, l], i) => (x, z) => {
      const s = (x - p[i][0]) * dx + (z - p[i][1]) * dz, o = (z - p[i][1]) * dx - (x - p[i][0]) * dz;
      if (o < 0 || o > w || s < -w || s > l + w) return -9;
      // Between the mitres at both ends
      const [a, b] = ends[i];
      if (s < a * o - 1e-3 || s > l + b * o + 1e-3) return -9;
      let r = 0; while (r < section.length - 2 && section[r + 1][0] < o) r++;
      const [[o0, y0], [o1, y1]] = [section[r], section[r + 1]], t = o1 > o0 ? Math.min(1, Math.max(0, (o - o0) / (o1 - o0))) : 1, f = Math.min(l, Math.max(0, s));
      return level.kerb(p[i][0] + dx * f, p[i][1] + dz * f, y0 + (y1 - y0) * t, foot, k === 'coping' && !flat);
    });
    const lean = (s, i) => { const q = post(s); return q.ox * dir[i][0] + q.oz * dir[i][1]; }, ends = dir.map((_, i) => [lean(start[i], i), lean(start[i + 1] - 1e-5, i)]);
    return {
      p, w, stones, tops, places: new Set(Array.from({ length: Math.ceil(total) + 1 }, (_, i) => { const q = post(Math.min(total, i)); return placeOf(q.x, q.z); })),
      stone: (mould, { from, to, tone }) => body(mould, from, to, section, tone, true, false),
      bed: (mould) => body(mould, 0, total, low, -1, !ring, false, true),
      far: (mould) => body(mould, 0, total, k === 'bench' ? section : [section[0], section[section.length > 5 ? 3 : 2], section[section.length - 1]], 0.5, false, true),
    };
  });
}

/** The stone seats. */
function layCubes(mould, { data, ground, level }) {
  for (const [x, z, w, h, d] of data.cubes) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().rotateY(-data.angle), q = g.attributes.position, n = g.attributes.normal, y = ground.at(x, z) + level.area(x, z, 0.12) + h / 2 - 0.02;
    mould.open(x, z);
    for (let i = 0; i < q.count; i++) mould.point([x + q.getX(i), y + q.getY(i), z + q.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], [q.getX(i) + q.getY(i), q.getZ(i) + q.getY(i)], [1, 1], K.concrete, 0.9);
  }
}

async function pavingMaterials() {
  const [scans, bumps] = await Promise.all([stack(SCANS, 'c'), stack(SCANS, 'n')]);
  return FAMILIES.map((_, family) => familyMaterials(family, scans, bumps));
}

function familyMaterials(family, scans, bumps) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }), fading = new THREE.MeshStandardMaterial({ roughness: 0.9, alphaToCoverage: true });
  for (const q of [m, fading]) q.defines.FAMILY = family;   // tells three the shaders apart
  fading.defines.FADING = '';
  const rim = m.clone(), fadingRim = fading.clone();
  for (const q of [rim, fadingRim]) q.defines.RIM = '';
  m.onBeforeCompile = fading.onBeforeCompile = rim.onBeforeCompile = fadingRim.onBeforeCompile = (s) => {
    s.uniforms.scans = { value: scans }; s.uniforms.bumps = { value: bumps };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at, extent; attribute vec4 sort; varying vec2 vAt, vHalf; varying vec3 vW; varying float vTone, vFade; flat varying int vKind; flat varying vec2 vWay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vHalf = extent; vW = position; vTone = sort.y; vKind = int(sort.x + .5); vFade = mod(sort.z, 100.); vWay = vec2(cos(sort.w), sin(sort.w));')
      // What lies on the ground comes a hair nearer than the ground itself.
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (sort.z > 50.) gl_Position.z -= 2.5e-6 * gl_Position.w;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      uniform sampler2DArray scans, bumps;
      varying vec2 vAt, vHalf; varying vec3 vW; varying float vTone, vFade; flat varying int vKind; flat varying vec2 vWay;
      ${NOISE}
      ${KINDS.map((k, i) => `#define K_${k.toUpperCase()} ${i}`).join('\n')}
      vec2 wide, tilt = vec2(0.), rub = vec2(0.); vec2 spot;
      float rough = .92;
      /** Share of the pixel that stripes cover: 'part' of every metre-step; exact, so it never flickers. */
      float bars(float x, float part, float f) {
        f = max(f, 1e-4); float a = x + .5 * f + part * .5, b = x - .5 * f + part * .5;
        return clamp((floor(a) * part + min(fract(a), part) - floor(b) * part - min(fract(b), part)) / f, 0., 1.);
      }
      /** Joints 'gap' wide every 'step' metres along x; also leans the surface into them. */
      float joint(float x, float step, float gap, float f, vec2 way) {
        float c = bars(x / step, gap / step, f / step), d = (fract(x / step + .5) - .5) * step;
        tilt += way * clamp(d / gap, -1., 1.) * (1. - smoothstep(gap * .5, gap * 1.4, abs(d))) * (1. - smoothstep(gap * .4, gap * 1.6, f));
        return c;
      }
      float fine(float size) { return 1. - smoothstep(.25, 1., max(wide.x, wide.y) / size); }
      vec3 scan(int layer, float metres) {
        vec2 p = spot / metres, q = mat2(.8, .6, -.6, .8) * spot / (metres * 1.37) + .37;
        vec3 b = texture(bumps, vec3(p, float(layer))).xyz * 2. - 1.;
        rub += b.xy;
        return mix(texture(scans, vec3(p, float(layer))).rgb, texture(scans, vec3(q, float(layer))).rgb, .4) * 2.;
      }
      /** Black spots of chewing gum, trodden flat. */
      float gum(float often) {
        vec2 g = spot * 2.3, i = floor(g), c = vec2(hash21(i), hash21(i + 9.)) * .7 + .15; float r = .03 + .035 * hash21(i + 4.);
        return step(1. - often, hash21(i + 21.)) * (1. - smoothstep(r * .8, r + fwidth(g.x), length(fract(g) - c))) * fine(.06);
      }
      float crack(vec2 p, float w) {
        float where = smoothstep(.52, .66, noise2(p * .17 + 7.)); if (where < .01) return 0.;
        p += (vec2(noise2(p * 7.), noise2(p * 7. + 40.)) - .5) * .1 + (vec2(noise2(p * 1.7), noise2(p * 1.7 + 20.)) - .5) * .3;
        vec2 q = p * 1.3, i = floor(q); float a = 9., b = 9.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = i + vec2(x, y); float d = length(c + vec2(hash21(c), hash21(c + 31.)) - q); if (d < a) { b = a; a = d; } else b = min(b, d); }
        float n = (b - a) * .7, f = max(fwidth(p.x), fwidth(p.y));
        return (1. - smoothstep(w * .5, w + f, n)) * min(1., w / max(f, 1e-5)) * where * step(.35, noise2(p * .9 + 3.));
      }
      /** Pebbles set on edge in rows: x along the stone, y across. Gives its cover and its number; leans the surface over its back. */
      vec2 pebbles(vec2 p, vec2 size, vec2 way) {
        float row = floor(p.y / size.y), x = p.x / size.x + hash21(vec2(row, 3.)) * 7.; vec2 id = vec2(floor(x), row);
        vec2 e = vec2(fract(x), fract(p.y / size.y)) - .5 - (vec2(hash21(id), hash21(id + 5.)) - .5) * vec2(.16, .22);
        float grow = .84 + .3 * hash21(id + 9.), d = length(e * vec2(1.02, 1.12)) / grow, near = 1. - smoothstep(.14, .55, max(wide.x, wide.y) / size.y);
        float aa = max(wide.x, wide.y) / size.y * .5;
        tilt += (way * e.x * .5 + vec2(-way.y, way.x) * e.y) * 2.4 * step(d, .5) * near;
        return vec2(mix(.62, 1. - smoothstep(.44 - aa * .5, .5 + aa, d), near), hash21(id + 13.));
      }
      vec3 tar(vec3 c) {
        float blot = fbm(vW.xz * .3), worn = fbm(vec2(dot(vW.xz, vWay) * .06, dot(vW.xz, vec2(-vWay.y, vWay.x)) * .8));
        vec3 g = mix(vec3(1.), scan(2, .85), 1.15) * mix(vec3(1.), scan(0, 2.3), .7); rub *= 1.3;
        return c * max(g, .15) * (.82 + .24 * blot + .16 * worn);
      }`)
      .replace('#include <map_fragment>', `
      #ifdef RIM
        if (length(vW - cameraPosition) > ${REACH.toFixed(1)} + ${RIM.toFixed(1)} * noise2(vW.xz * .12)) discard;
      #endif
      wide = fwidth(vAt); spot = vKind >= K_GRANITE || vTone > .8 ? vAt : vW.xz;
      vec2 p = vAt; vec3 col = vec3(.3); float seam = 0.; vec2 cell;
      float blotch = fbm(vW.xz * .45 + 3.), stain = smoothstep(.55, .8, fbm(vW.xz * 1.1 + 13.));
      if (vKind == K_ROAD || vKind == K_PATCH || vKind == K_WHITE || vKind == K_YELLOW || vKind == K_BLUE || vKind == K_RED) {
        col = tar(vec3(.112, .110, .112)) * (vKind == K_PATCH ? .74 : 1.);
        float split = crack(vW.xz, .0045);
        col *= 1. - .5 * split; col *= 1. - .22 * smoothstep(.62, .8, fbm(vW.xz * .8 + 9.));
        rough = .88;
        if (vKind != K_ROAD && vKind != K_PATCH) {
          // Paint goes first from the tips of the stones, and in whole flakes where wheels run.
          float wear = fbm(mat2(.8, .6, -.6, .8) * vW.xz * 9.) * .5 + clamp(1. - texture(scans, vec3(vW.xz / .85, 2.)).g, 0., 1.) * .38 + .4 * (fbm(vW.xz * .7 + 50.) - .5);
          float gone = smoothstep(.45, .56, wear) * .88; gone = max(gone, split * .8);
          vec3 paint = vKind == K_WHITE ? vec3(.60, .60, .575) : vKind == K_BLUE ? vec3(.07, .16, .34) : vKind == K_RED ? vec3(.40, .055, .042) : vec3(.55, .33, .055);
          if (vKind == K_YELLOW) gone = max(gone, smoothstep(.34, .48, wear) * .85);
          if (vKind == K_RED) gone *= .22;
          col = mix(paint * (.84 + .2 * blotch), col, gone); rub *= mix(.35, 1., gone); rough = mix(.62, .88, gone);
        }
      } else if (vKind == K_PROMENADE) {
        col = tar(vec3(.222, .189, .163));  col *= 1. - .32 * gum(.3); col *= 1. - .14 * stain;
        rub *= .7;
      } else if (vKind == K_GUTTER) {
        seam = joint(p.x, .5, .006, wide.x, vec2(1., 0.));
        col = vec3(.255, .245, .225) * scan(1, 1.1) * (.8 + .3 * blotch) * (1. - .3 * stain);
      } else if (vKind == K_SLAB) {
        // Slabs of 39 by 60, their long side across the street, every row shifted
        float row = floor(p.x / .39); p.y += .6 * fract(row * .5) + (hash21(vec2(row, 5.)) - .5) * .16;
        cell = vec2(row, floor(p.y / .6)); vec2 e = p / vec2(.39, .6) - .5;
        seam = max(joint(p.x, .39, .005, wide.x, vec2(1., 0.)), joint(p.y, .6, .006, wide.y, vec2(0., 1.)));
        float own = hash21(cell + 2.);
        col = mix(vec3(.365, .350, .325), vec3(.318, .315, .305), hash21(cell)) * (1. + (own - .5) * .2 * fine(.4)) * scan(1, 1.3);
        col *= .88 + .22 * blotch; col *= 1. - .16 * stain; col *= 1. - .4 * gum(.32); rough = .84;
      } else if (vKind == K_BORDER) {
        cell = vec2(floor(p.x / .5), 1.);
        seam = max(joint(p.x, .5, .006, wide.x, vec2(1., 0.)), 1. - smoothstep(0., .006 + wide.y, abs(p.y - .795)));
        col = mix(vec3(.300, .295, .285), vec3(.255, .252, .25), hash21(cell)) * scan(1, 1.3) * (.86 + .24 * blotch) * (1. - .18 * stain) * (1. - .35 * gum(.3));
      } else if (vKind == K_GRID) {
        cell = floor(p / .4);
        seam = max(joint(p.x, .08, .010, wide.x, vec2(1., 0.)), joint(p.y, .08, .010, wide.y, vec2(0., 1.))) * .8;
        col = mix(vec3(.355, .335, .305), vec3(.325, .312, .29), hash21(cell)) * (1. + (hash21(cell + 3.) - .5) * .16 * fine(.4)) * scan(1, 1.3) * (.9 + .2 * blotch) * (1. - .3 * gum(.3));
      } else if (vKind == K_GROOVED) {
        // Cream tiles of forty with five grooves across the walk; some have been changed for whiter ones
        cell = floor(p / .4); float own = hash21(cell + 1.);
        seam = max(joint(p.x, .08, .011, wide.x, vec2(1., 0.)) * .85, joint(p.y, .4, .009, wide.y, vec2(0., 1.)));
        col = mix(vec3(.42, .350, .272), vec3(.375, .318, .255), own) * scan(1, 1.2);
        col = mix(col, vec3(.47, .45, .41), step(.965, hash21(floor(cell / vec2(2., 1.)) + 8.)) * .8);
        col *= (.84 + .28 * blotch) * (1. - .2 * stain) * (1. - .38 * gum(.3));
      } else if (vKind == K_PANOT) {
        cell = floor(p / .2); vec2 q = (fract(p / .2) - .5) * .2; float px = max(wide.x, wide.y), ring = abs(length(q) - .058), spoke = min(abs(q.x), abs(q.y)) + step(length(q), .058);
        seam = max(joint(p.x, .2, .006, wide.x, vec2(1., 0.)), joint(p.y, .2, .006, wide.y, vec2(0., 1.)));
        seam = max(seam, mix(.22, .7 * (1. - smoothstep(.003, .005 + px, min(min(ring, spoke), abs(length(q) - .02)))), fine(.05)));
        col = vec3(.215, .22, .225) * (.9 + .2 * hash21(cell)) * scan(1, 1.) * (.86 + .24 * blotch);
      } else if (vKind == K_RING) {
        // Carrer d'August: old pressed tiles, a small ring in every square of 11 cm, four squares to a tile
        cell = floor(p / .432); vec2 q = (fract(p / .108) - .5) * .108; float px = max(wide.x, wide.y), ring = abs(length(q) - .033);
        seam = max(joint(p.x, .108, .006, wide.x, vec2(1., 0.)), joint(p.y, .108, .006, wide.y, vec2(0., 1.))) * .75;
        seam = max(seam, mix(.24, .8 * (1. - smoothstep(.003, .005 + px, ring)), fine(.04)));
        col = mix(vec3(.235, .232, .220), vec3(.205, .212, .208), hash21(cell)) * scan(1, 1.) * (.84 + .28 * blotch) * (1. - .18 * stain);
      } else if (vKind == K_FLOWER) {
        // Carrer Unió: pressed tiles of 40 cm, bluish; a ring in the middle, four small ones about it, and lines from these to the rim
        cell = floor(p / .4); vec2 q = abs(fract(p / .4) - .5) * .4; float px = max(wide.x, wide.y), small = length(q - .074), ring = min(abs(length(q) - .061), abs(small - .036));
        float line = min(abs(q.x - .074) + step(q.y, .1), abs(q.y - .074) + step(q.x, .1));
        seam = max(joint(p.x, .4, .007, wide.x, vec2(1., 0.)), joint(p.y, .4, .007, wide.y, vec2(0., 1.))) * .8;
        seam = max(seam, mix(.14, .62 * (1. - smoothstep(.004, .006 + px, min(ring, line))), fine(.05)));
        col = mix(vec3(.188, .192, .204), vec3(.160, .168, .184), hash21(cell)) * (1. + (hash21(cell + 3.) - .5) * .22 * fine(.4)) * scan(1, 1.) * (.84 + .28 * blotch) * (1. - .16 * stain) * (1. - .25 * gum(.3));
      } else if (vKind == K_OCTO) {
        // Pressed grey tiles laid aslant: large rounded squares and small ones by turns, every 35 cm, and the joints of the tiles through the small ones
        vec2 q = p / .35, c = floor(q + .5), e = abs(q - c) * .35; bool little = mod(c.x + c.y, 2.) < .5; float px = max(wide.x, wide.y);
        vec2 b = e - (little ? .085 : .115); float edge = abs(length(max(b, 0.)) + min(max(b.x, b.y), 0.) - (little ? .02 : .055));
        vec2 d = vec2(p.x + p.y, p.x - p.y) * .70711; cell = floor(d / .495 + .5);
        float line = max(joint(d.x, .495, .006, max(px, wide.x), vec2(.707, .707)), joint(d.y, .495, .006, max(px, wide.y), vec2(.707, -.707)));
        seam = max(line, mix(.10, .75 * (1. - smoothstep(.003, .005 + px, edge)), 1. - smoothstep(.004, .02, px)));
        col = mix(vec3(.268, .262, .245), vec3(.236, .234, .224), hash21(cell)) * (1. + (hash21(cell + 3.) - .5) * .14 * fine(.4)) * scan(1, 1.2) * (.84 + .28 * blotch) * (1. - .18 * stain) * (1. - .34 * gum(.3));
      } else if (vKind == K_BRICK) {
        float n = floor(p.y / .1); p.x += .1 * mod(n, 2.); cell = vec2(floor(p.x / .2), n);
        seam = max(joint(p.x, .2, .005, wide.x, vec2(1., 0.)), joint(p.y, .1, .005, wide.y, vec2(0., 1.)));
        col = mix(vec3(.255, .245, .225), vec3(.215, .212, .205), hash21(cell)) * scan(1, 1.) * (.84 + .28 * blotch) * (1. - .18 * stain);
      } else if (vKind == K_REDTILE) {
        cell = floor(p / .2);
        seam = max(joint(p.x, .2, .005, wide.x, vec2(1., 0.)), joint(p.y, .2, .005, wide.y, vec2(0., 1.)));
        col = mix(vec3(.265, .135, .105), vec3(.215, .125, .11), hash21(cell)) * scan(1, 1.) * (.82 + .3 * blotch);
      } else if (vKind == K_PLATE) {
        cell = floor(p / vec2(.4, .7));
        seam = max(joint(p.x, .4, .005, wide.x, vec2(1., 0.)), joint(p.y, .7, .006, wide.y, vec2(0., 1.)));
        col = vec3(.150, .158, .168) * (.92 + .16 * hash21(cell)) * scan(1, 1.3) * (.88 + .2 * blotch);
      } else if (vKind == K_MORTAR) {
        col = vec3(.185, .165, .150) * scan(1, .9) * (.7 + .5 * blotch); 
      } else if (vKind == K_CONCRETE) {
        col = vec3(.33, .315, .285) * scan(1, 1.2) * (.8 + .3 * blotch) * (vTone < .3 ? .4 : 1.);
      } else if (vKind == K_WORN) {
        // Coques, by the holm oaks: old mortar and asphalt trodden to one dull grey
        col = vec3(.180, .158, .130) * mix(vec3(1.), scan(0, 1.9), .7) * scan(1, 1.2) * (.76 + .4 * blotch) * (1. - .2 * stain) * (1. - .45 * crack(vW.xz, .006)); rough = .92;
      } else if (vKind == K_LAWN || vKind == K_IVY) {
        // Grass and clover: brighter crowns, bare and dry patches
        vec3 g = max(scan(3, vKind == K_LAWN ? .8 : 1.6), .05); float dry = smoothstep(.56, .78, fbm(vW.xz * .8 + 70.));
        // Tufts: the scan again, turned and finer, so that no row shows
        vec2 t = mat2(.28, .96, -.96, .28) * vW.xz; float tuft = texture(scans, vec3(t / .53, 3.)).g + texture(scans, vec3(t.yx / 2.9 + .3, 3.)).g, blades = clamp(tuft - .5, 0., 1.);
        col = vKind == K_LAWN ? mix(vec3(.100, .150, .052), vec3(.150, .200, .078), blotch) : mix(vec3(.028, .062, .022), vec3(.055, .095, .035), blotch);
        col = mix(col, vec3(.21, .16, .085), dry * (vKind == K_LAWN ? .42 : .2)) * mix(vec3(1.), g, 1.25) * (.35 + 1.3 * blades);
        rub *= .8; rough = 1.;
      } else if (vKind == K_EARTH || vKind == K_PIT) {
        col = vec3(.150, .095, .062) * scan(4, 1.) * (.75 + .5 * blotch); rough = 1.;
        if (vKind == K_PIT) { vec2 e = vHalf - abs(p); col *= mix(.35, .8, smoothstep(0., .1, min(e.x, e.y))); }
      } else if (vKind == K_GRAVEL) {
        col = vec3(.33, .255, .165) * scan(2, 1.4) * (.85 + .3 * blotch); rough = 1.;
      } else if (vKind == K_DRAIN) {
        vec2 e = vHalf - abs(p); float rim = 1. - smoothstep(.025, .028 + wide.x, min(e.x, e.y));
        float hole = bars(p.x / .06 + .5, .55, wide.x / .06) * bars(vHalf.y > .15 ? p.y / .11 + .5 : p.y / .2, vHalf.y > .15 ? .72 : .6, wide.y / (vHalf.y > .15 ? .11 : .2));
        col = mix(vec3(.105, .098, .092) * scan(1, .7), vec3(.006), hole * (1. - rim)); rough = .6;
      } else if (vKind == K_COVER || vKind == K_LID) {
        bool round_ = vKind == K_LID; float r = length(p), e = round_ ? vHalf.x - r : min(vHalf.x - abs(p.x), vHalf.y - abs(p.y));
        vec2 d = mat2(.7071, .7071, -.7071, .7071) * p / .034; vec2 f = wide / .034;
        float knob = abs(bars(d.x, .5, f.x) - bars(d.y, .5, f.y));
        float gap = smoothstep(.026 + wide.x, .024, abs(e - .032) + .02), plain = step(e, .04) + (round_ ? step(r, vHalf.x * .3) * step(vHalf.x * .22, r) : step(abs(p.x), .09) * step(abs(p.y), .05));
        col = vec3(.115, .098, .088) * mix(.62, 1.25, plain > 0. ? .6 : knob) * scan(1, .7) * (.8 + .4 * blotch);
        col = mix(col, vec3(.012), gap * .9); rough = .55;
        if (plain < .5) tilt += (fract(d) - .5) * .5 * fine(.03);
      } else if (vKind == K_HATCH) {
        float b = bars((p.x + p.y) / .3, .5, (wide.x + wide.y) / .3), wear = smoothstep(.45, .6, fbm(vW.xz * 6.));
        col = mix(vec3(.09), vec3(.5, .33, .05), b * (1. - .7 * wear)); rough = .7;
      } else if (vKind == K_SETTS) {
        // Sawn blue setts of twelve and a half centimetres, joint over joint
        cell = floor(p / .125); float own = hash21(cell);
        seam = max(joint(p.x, .125, .0085, wide.x, vec2(1., 0.)), joint(p.y, .125, .0085, wide.y, vec2(0., 1.)));
        col = mix(vec3(.132, .136, .144), vec3(.172, .172, .172), own) * (1. + (hash21(cell + 4.) - .5) * .3 * fine(.125)) * scan(1, .9);
        col *= mix(1., .5, step(.985, own) * fine(.125)) * (.82 + .34 * blotch) * (1. - .12 * stain); rough = .62; rub *= .6;
      } else if (vKind == K_BAND) {
        cell = vec2(floor(p.x / .52 + .3), 1.);
        seam = joint(p.x + .156, .52, .007, wide.x, vec2(1., 0.));
        float own = hash21(cell + floor(vW.xz / 3.));
        col = mix(vec3(.445, .375, .282), vec3(.40, .36, .30), own) * scan(1, 1.) * (.78 + .36 * blotch) * (1. - .26 * stain) * (1. - .3 * gum(.3)); rough = .74;
      } else if (vKind == K_FLAG) {
        // Slabs of 43 across the walk: a deep one at the edge, the rest to the wall
        float n = floor(p.x / .43), cut = .58 + .22 * hash21(vec2(n, 7.)), at = abs(p.y); cell = vec2(n, step(cut, at) + step(0., p.y) * 2.);
        seam = max(joint(p.x, .43, .008, wide.x, vec2(1., 0.)), (1. - smoothstep(.004, .005 + wide.y, abs(at - cut))) * min(1., .008 / max(wide.y, 1e-4)));
        float own = hash21(cell), warm = hash21(cell + 6.);
        col = mix(vec3(.355, .305, .230), vec3(.315, .285, .238), own); col = mix(col, vec3(.385, .280, .165), smoothstep(.6, 1., warm) * .8);
        col *= (1. + (hash21(cell + 2.) - .5) * .28 * fine(.5)) * scan(1, 1.2) * (.8 + .34 * blotch) * (1. - .3 * stain) * (1. - .45 * gum(.4)); rough = .78;
      } else if (vKind == K_COBBLE || vKind == K_COBBLES || vKind == K_STRIP || vKind == K_PALE) {
        vec2 lw = p.yx, size = vec2(.085, .038), way = vec2(0., 1.); float ribs = 0.;
        if (vKind == K_COBBLE) {
          // Four fields lie along the sides of the square, and a line of stones runs along its diagonals.
          vec2 q = abs(p) / vHalf; float off = (q.x - q.y) * .7 * min(vHalf.x, vHalf.y);
          if (q.x < q.y) { lw = p; way = vec2(1., 0.); }
          if (abs(off) < .021) { lw = vec2(length(p), off + .021); size = vec2(.1, .042); ribs = 1.; }
        } else if (vKind != K_COBBLES) size = vec2(.052, .027);
        vec2 s = pebbles(lw, size, way);
        vec3 stone, bed = vec3(.185, .172, .155);
        if (vKind == K_PALE) { stone = mix(vec3(.34, .305, .25), vec3(.21, .195, .175), s.y); s.x *= mix(.25, 1., smoothstep(.42, .56, noise2(vW.xz * 1.9))); }
        else if (vKind == K_STRIP) { stone = mix(vec3(.115, .112, .110), vec3(.215, .20, .18), s.y); bed = vec3(.190, .176, .158); s.x *= mix(.45, 1., smoothstep(.35, .65, blotch)); }
        else stone = mix(vec3(.056, .057, .062), vec3(.122, .120, .122), s.y);
        if (vKind == K_COBBLE) stone = mix(stone, vec3(.21, .185, .15), step(.965, s.y) * fine(.04)) * (1. - .25 * ribs * fine(.1));
        col = mix(bed * (.75 + .4 * blotch), stone, s.x) * mix(vec3(1.), scan(1, .8), .6) * (.8 + .36 * blotch) * (1. - .15 * stain); rough = mix(.95, .58, s.x * fine(.05)); rub *= .5;
      } else if (vKind == K_ROW) {
        cell = vec2(floor(p.x / .2), 0.); seam = max(joint(p.x, .2, .012, wide.x, vec2(1., 0.)), 1. - smoothstep(0., .012 + wide.y, .07 - abs(p.y)));
        col = mix(vec3(.185, .175, .163), vec3(.245, .225, .20), hash21(cell)) * scan(1, .8) * (.8 + .3 * blotch); rough = .75;
      } else if (vKind == K_BLOCK || vKind == K_PAVER || vKind == K_ASHEN) {
        // Old blocks cut by hand, in courses across the street, their edges worn round
        vec2 w = p + (vec2(noise2(p * 5.), noise2(p * 5. + 30.)) - .5) * .018 + (vec2(noise2(p * 14.), noise2(p * 14. + 30.)) - .5) * .014; float deep = vKind != K_BLOCK ? .36 : .265, n = floor(w.x / deep), span = mix(.24, .40, hash21(vec2(n, 1.))) * (vKind != K_BLOCK ? 1.45 : 1.);
        w.y += hash21(vec2(n, 2.)) * span; cell = vec2(n, floor(w.y / span));
        seam = max(joint(w.x, deep, .012, wide.x, vec2(1., 0.)), joint(w.y, span, .012, wide.y, vec2(0., 1.))); tilt *= 1.6;
        float own = hash21(cell), warm = hash21(cell + 6.);
        col = mix(vec3(.275, .205, .150), vec3(.242, .200, .160), own); col = mix(col, vec3(.200, .185, .165), smoothstep(.7, .76, warm)); col = mix(col, vec3(.285, .205, .130), smoothstep(.14, .08, warm));
        if (vKind != K_BLOCK) { col = mix(vec3(.235, .178, .130), vec3(.205, .172, .135), own); col = mix(col, vec3(.238, .155, .118), smoothstep(.62, .85, warm) * .8); col = mix(col, vec3(.188, .166, .140), smoothstep(.22, .12, warm)); }
        if (vKind == K_ASHEN) {
          // Pla de la Seu, down its middle: the same worn blocks in greyer stone, warm ones among them; the edge follows the joints, block by block
          float mid = abs((cell.y + .5 - hash21(vec2(n, 2.))) * span), pick = hash21(cell + 11.); vec3 grey = mix(vec3(.172, .164, .152), vec3(.208, .194, .174), own);
          grey = mix(grey, vec3(.142, .142, .142), smoothstep(.72, .80, warm)); grey = mix(grey, vec3(.236, .222, .198), smoothstep(.16, .08, warm));
          col = mix(col, grey, step(mid, .72 + .3 * hash21(cell + 17.)) * (pick > .86 ? .25 : .9));
        }
        col *= (1. + (hash21(cell + 2.) - .5) * .36 * fine(.3)) * scan(1, .9) * (.8 + .34 * blotch) * (1. - .25 * stain); rough = .7; rub *= 1.4;
      } else if (vKind == K_SLATE || vKind == K_VEINED) {
        // Dark slabs in courses of two widths
        float y = p.y / .58, n = floor(y) * 2. + step(.362, fract(y)), span = .46 + .3 * hash21(vec2(n, 1.)); p.x += hash21(vec2(n, 2.)) * span; cell = vec2(floor(p.x / span), n);
        seam = max(joint(p.x, span, .006, wide.x, vec2(1., 0.)), max(joint(p.y, .58, .006, wide.y, vec2(0., 1.)), joint(p.y - .21, .58, .006, wide.y, vec2(0., 1.))));
        col = mix(vec3(.142, .136, .130), vec3(.178, .160, .142), hash21(cell)) * (1. + (hash21(cell + 2.) - .5) * .34 * fine(.4)) * scan(1, 1.1) * (.8 + .36 * blotch) * (1. - .24 * stain) * (1. - .2 * gum(.3)); rough = .6; rub *= .7;
        if (vKind == K_VEINED) {
          // Black limestone: white veins, each within its own slab
          vec2 v = p + hash21(cell + 9.) * 37.; float turn = hash21(cell + 4.) * 1.4 + .3, line = (v.x * cos(turn) + v.y * sin(turn)) * 2.1 + (noise2(v * 5.) - .5) * .35, f = fwidth(line) + .001, w = .016 + .035 * hash21(floor(vec2(line + .5, 3.)) + cell);
          float vein = min(1., w / f) * (1. - smoothstep(w * .5, w * .5 + f, abs(fract(line + .5) - .5))) * step(.42, hash21(cell + 6.)) * smoothstep(.35, .6, noise2(v * 2.6 + 5.));
          col = mix(col * vec3(.80, .83, .88), vec3(.46, .45, .43), vein * fine(.25) * .85); rough = .74;
        }
      } else if (vKind == K_TRAVERTINE || vKind == K_CREAM) {
        // Travertine sawn along its bed: long fine pores, slabs of 40 in courses
        float n = floor(p.y / .4), span = .55 + .5 * hash21(vec2(n, 1.)); p.x += hash21(vec2(n, 2.)) * span; cell = vec2(floor(p.x / span), n);
        seam = max(joint(p.x, span, .005, wide.x, vec2(1., 0.)), joint(p.y, .4, .006, wide.y, vec2(0., 1.))) * .8;
        float grain = noise2(vec2(p.x * 3., p.y * 70.) + cell * 7.) * .6 + noise2(vec2(p.x * 7., p.y * 160.) + cell * 3.) * .4, own = hash21(cell);
        col = mix(vec3(.385, .345, .290), vec3(.325, .300, .265), own) * mix(1., .72 + .52 * grain, 1. - smoothstep(.2, .8, wide.y * 70.));
        col = mix(col, vec3(.42, .295, .17), step(.985, hash21(cell + 5.)) * .7) * scan(1, 1.3) * (.82 + .32 * blotch) * (1. - .2 * stain) * (1. - .3 * gum(.3)); rough = .7; rub *= .5;
        if (vKind == K_CREAM) col *= vec3(1.33, 1., .75);        // before the old hospital in Coques: warm, nearly without grey
      } else if (vKind == K_MARBLE) {
        // Red marble in narrow strips across the porch
        float n = floor(p.x / .115); p.y += hash21(vec2(n, 2.)) * .7; cell = vec2(n, floor(p.y / .7)); float own = hash21(cell);
        seam = max(joint(p.x, .115, .005, wide.x, vec2(1., 0.)), joint(p.y, .7, .005, wide.y, vec2(0., 1.)));
        float vein = 1. - smoothstep(.0, .035 + fwidth(p.x) * 2., abs(noise2(p * vec2(9., 6.) + own * 40.) - .5));
        col = mix(vec3(.255, .098, .072), vec3(.32, .165, .115), own) * mix(vec3(1.), scan(1, 1.), .7); col = mix(col, vec3(.36, .27, .235), step(.93, hash21(cell + 3.)));
        col = mix(col, vec3(.44, .34, .30), vein * .4 * fine(.12)) * (.8 + .34 * blotch); rough = .55; rub *= .5;
      } else if (vKind == K_ROSY || vKind == K_LILAC) {
        // Passeig de les Palmeres: setts of thirty by twenty in rows, and long slabs across the walk by the rail
        vec2 size = vKind == K_ROSY ? vec2(.30, .20) : vec2(1.2, .4); if (vKind == K_LILAC) p = p.yx; float n = floor(p.y / size.y); p.x += .5 * size.x * mod(n, 2.); cell = vec2(floor(p.x / size.x), n);
        seam = max(joint(p.x, size.x, .007, wide.x + wide.y, vec2(1., 0.)), joint(p.y, size.y, vKind == K_ROSY ? .009 : .005, wide.x + wide.y, vec2(0., 1.)));
        col = vKind == K_ROSY ? mix(vec3(.285, .225, .200), vec3(.250, .212, .198), hash21(cell)) : mix(vec3(.345, .262, .235), vec3(.300, .245, .228), hash21(cell));
        col *= (1. + (hash21(cell + 2.) - .5) * .16 * fine(.2)) * scan(1, 1.2) * (.84 + .3 * blotch) * (1. - .22 * stain) * (1. - .35 * gum(.32)); rough = .82; rub *= .6;
      } else if (vKind == K_SANDY) {
        // Placa de la Font: worn slabs of sandy limestone, 46 wide in courses, one in five greyer, some nearly orange
        float n = floor(p.x / .46), span = .58 + .5 * hash21(vec2(n, 1.)); p.y += hash21(vec2(n, 2.)) * span; cell = vec2(n, floor(p.y / span));
        seam = max(joint(p.x, .46, .006, wide.x, vec2(1., 0.)), joint(p.y, span, .006, wide.y, vec2(0., 1.))) * .85; float own = hash21(cell), warm = hash21(cell + 6.);
        col = mix(vec3(.292, .244, .186), vec3(.262, .230, .190), own); col = mix(col, vec3(.232, .214, .186), smoothstep(.78, .84, warm)); col = mix(col, vec3(.300, .234, .166), smoothstep(.12, .06, warm));
        col *= (1. + (hash21(cell + 2.) - .5) * .18 * fine(.45)) * scan(1, 1.1) * (.8 + .36 * blotch) * (1. - .24 * stain) * (1. - .4 * gum(.34)); rough = .74; rub *= .7;
      } else if (vKind == K_MATDARK || vKind == K_MATSKY || vKind == K_MATRED || vKind == K_MATWHITE) {
        // Rubber of a playground, grain on grain
        col = vKind == K_MATDARK ? vec3(.072, .083, .096) : vKind == K_MATSKY ? vec3(.225, .325, .470) : vKind == K_MATRED ? vec3(.330, .105, .072) : vec3(.47, .45, .40);
        col *= (.84 + .32 * noise2(p * 160.) * fine(.02)) * (.84 + .28 * blotch) * (1. - .2 * stain); rough = .92;
      } else if (vKind == K_SAGE) {
        // The garden at the corner of Pau Casals: a smooth floor of dull green
        col = vec3(.205, .208, .135) * scan(1, 1.4) * (.86 + .24 * blotch) * (1. - .2 * stain); rough = .9;
      } else if (vKind == K_EVEN || vKind == K_EVENPALE) {
        // Placa Verdaguer: small grey slabs of 60 by 30 in rows, all but of one tone
        float n = floor(p.y / .3); p.x += .3 * mod(n, 2.); cell = vec2(floor(p.x / .6), n);
        seam = max(joint(p.x, .6, .005, wide.x, vec2(1., 0.)), joint(p.y, .3, .006, wide.y, vec2(0., 1.))) * .75; tilt *= .5;
        col = (vKind == K_EVEN ? vec3(.292, .276, .254) : vec3(.365, .322, .268)) * (1. + (hash21(cell) - .5) * .075 * fine(.4)) * scan(1, 1.2) * (.92 + .13 * blotch) * (1. - .14 * stain) * (1. - .3 * gum(.34)); rough = .86;
      } else if (vKind == K_PORPHYRY) {
        // The round step of the monument: red setts
        float n = floor(p.y / .1); p.x += .05 * mod(n, 2.); cell = vec2(floor(p.x / .1), n);
        seam = max(joint(p.x, .1, .008, wide.x, vec2(1., 0.)), joint(p.y, .1, .008, wide.y, vec2(0., 1.)));
        col = mix(vec3(.215, .095, .080), vec3(.165, .088, .080), hash21(cell)) * (1. + (hash21(cell + 4.) - .5) * .3 * fine(.1)) * scan(1, 1.) * (.82 + .3 * blotch); rough = .85;
      } else if (vKind == K_YARD) {
        col = vec3(.225, .208, .188) * mix(vec3(1.), scan(0, 1.9), .8) * (.8 + .34 * blotch) * (1. - .18 * stain);
      } else if (vKind == K_SHEET) {
        seam = joint(p.x, vHalf.x > 1.2 ? .58 : .9, .008, wide.x, vec2(1., 0.));
        col = vec3(.24, .235, .232) * (.94 + .08 * bars(p.y / .03, .5, wide.y / .03)) * scan(1, 1.5) * (.85 + .25 * blotch); rough = .6;
      } else {
        // Kerbs: p runs along them, up the face and over the top
        col = vKind == K_GRANITE ? mix(vec3(.300, .292, .278), vec3(.245, .243, .24), vTone) : vKind == K_BENCH ? mix(vec3(.41, .36, .295), vec3(.35, .315, .265), vTone) * (.92 + .14 * noise2(vec2(p.x * 9., p.y * 60.))) : vKind == K_LIME ? mix(vec3(.44, .395, .335), vec3(.335, .318, .295), vTone) : vKind == K_REDSTONE ? mix(vec3(.34, .185, .15), vec3(.29, .195, .165), vTone) : mix(vec3(.170, .128, .118), vec3(.142, .112, .106), vTone);
        if (vKind == K_COPING) { col *= mix(vec3(1.), scan(2, .75) * 1.05, .85); rub *= 1.2; } else col *= scan(1, 1.1);
        col *= (.82 + .3 * blotch) * (1. - .25 * stain);
        if (vKind != K_COPING) col *= mix(.72, 1., smoothstep(.06, .24, p.y));
        if (vTone < 0.) col = vKind == K_COPING ? vec3(.30, .265, .24) : vec3(.05, .046, .042);
      }
      col *= 1. - .66 * seam;
      diffuseColor.rgb = col;
      #ifdef FADING
        diffuseColor.a = smoothstep(.35, .65, vFade + (noise2(vW.xz * 1.7) - .5) * .5 + (noise2(vW.xz * 17.) - .5) * .3);
      #endif`)
      // Stone in the shade: the light there comes off the walls across the street as much as from the sky, and is less blue than the sky's.
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vec3(1.16, 1., .84);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      {
        float close = 1. - smoothstep(10., 45., length(vW - cameraPosition));
        vec2 d = vWay, lean = -(d * tilt.x + vec2(-d.y, d.x) * tilt.y) * .5;
        normal = normalize(normal + (viewMatrix * vec4(lean.x + rub.x * .55 * close, 0., lean.y - rub.y * .55 * close, 0.)).xyz);
      }`)
      // The compiler leaves out the patterns of all other families.
      .replace(/vKind == K_(\w+)/g, (all, k) => (FAMILY[K[k.toLowerCase()]] === family ? all : 'false'));
  };
  return [m, fading, rim, fadingRim];
}

/** How high the new ground stands, for wheels and feet: on a fine grid whose points are worked out when they are asked for. */
function standing({ data, level, kerbs, pieces }) {
  const CELL = 0.12, c = Math.cos(data.angle), s = Math.sin(data.angle), [ax, az] = data.axis, rim = data.outline.flatMap((p) => p[0]);
  const local = (x, z) => [(x - ax) * c + (z - az) * s, (z - az) * c - (x - ax) * s], world = (u, v) => [ax + u * c - v * s, az + u * s + v * c];
  let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
  for (const [x, z] of rim) { const [u, v] = local(x, z); u0 = Math.min(u0, u); v0 = Math.min(v0, v); u1 = Math.max(u1, u); v1 = Math.max(v1, v); }
  const nu = Math.ceil((u1 - u0) / CELL) + 2, nv = Math.ceil((v1 - v0) / CELL) + 2;
  // What reaches into which cell of 4 m
  const WIDE = 4, cells = new Map(), none = [];
  const put = (points, pad, what) => {
    const [xs, zs] = [0, 1].map((i) => points.map((p) => p[i])), [x0, x1, z0, z1] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad];
    for (let i = Math.floor(x0 / WIDE); i <= Math.floor(x1 / WIDE); i++) for (let j = Math.floor(z0 / WIDE); j <= Math.floor(z1 / WIDE); j++) { const key = i * 65536 + j; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(what); }
  };
  /** Is x, z within the rings? Only the edges of its own row of 4 m are looked at. */
  const filled = (rings) => {
    const rows = new Map();
    for (const r of rings) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (let v = Math.floor(Math.min(a[1], b[1]) / WIDE); v <= Math.floor(Math.max(a[1], b[1]) / WIDE); v++) { if (!rows.has(v)) rows.set(v, []); rows.get(v).push([a, b]); } });
    return (x, z) => { let odd = false; const row = rows.get(Math.floor(z / WIDE)) || none; for (let i = 0; i < row.length; i++) { const a = row[i][0], b = row[i][1], ax = a[0], az = a[1], bx = b[0], bz = b[1]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; } return odd; };
  };
  // What the porches take out
  const gone = new Map();
  for (const r of data.cuts || []) { const f = filled([r]), [xs, zs] = [0, 1].map((i) => r.map((q) => Math.floor(q[i] / WIDE))); for (let i = Math.min(...xs); i <= Math.max(...xs); i++) for (let j = Math.min(...zs); j <= Math.max(...zs); j++) { const key = i * 65536 + j; if (!gone.has(key)) gone.set(key, []); gone.get(key).push(f); } }
  const cut = (x, z) => { const list = gone.get(Math.floor(x / WIDE) * 65536 + Math.floor(z / WIDE)) || none; for (let i = 0; i < list.length; i++) if (list[i](x, z)) return true; return false; };
  for (const { p, h, under = 0 } of pieces) { const f = filled(p); put(p[0], 0, (x, z) => (f(x, z) && !cut(x, z) ? level.area(x, z, h) - under : -9)); }
  for (const k of kerbs) k.p.slice(1).forEach((q, i) => put([k.p[i], q], k.w * 1.7, k.tops[i]));
  for (const [x, z, w, h, d] of data.cubes) put([[x, z]], Math.hypot(w, d) / 2, (px, pz) => (Math.abs((px - x) * c + (pz - z) * s) < w / 2 && Math.abs((pz - z) * c - (px - x) * s) < d / 2 ? level.area(x, z, 0.12) + h - 0.02 : -9));
  const SIDE = 64, blocks = new Map();
  const liftAt = (i, j) => {
    const key = Math.floor(j / SIDE) * 65536 + Math.floor(i / SIDE), k = (j % SIDE) * SIDE + i % SIDE;
    let block = blocks.get(key);
    if (!block) blocks.set(key, block = new Float32Array(SIDE * SIDE).fill(NaN));
    if (block[k] !== block[k]) { const u = u0 + i * CELL, v = v0 + j * CELL, x = ax + u * c - v * s, z = az + u * s + v * c, list = cells.get(Math.floor(x / WIDE) * 65536 + Math.floor(z / WIDE)) || none; let most = -9; for (let q = 0; q < list.length; q++) most = Math.max(most, list[q](x, z)); block[k] = most; }
    return block[k];
  };
  /** Height over the old terrain, or null outside. Asked for so often while loading that it must make no lists: Safari is very slow at throwing them away. */
  const height = (x, z) => {
    const u = (x - ax) * c + (z - az) * s, v = (z - az) * c - (x - ax) * s, fu = (u - u0) / CELL, fv = (v - v0) / CELL, i = Math.floor(fu), j = Math.floor(fv), a = fu - i, b = fv - j;
    if (i < 0 || j < 0 || i > nu - 2 || j > nv - 2) return null;
    let sum = 0, all = 0;
    for (let k = 0; k < 4; k++) { const p = k & 1, q = k >> 1, w = (p ? a : 1 - a) * (q ? b : 1 - b), l = liftAt(i + p, j + q); if (l > -5) { sum += l * w; all += w; } }
    return all > 0.4 ? sum / all : null;
  };
  // Beyond these four corners `height` is null.
  const ends = [[u0, v0], [u0 + nu * CELL, v0], [u0 + nu * CELL, v0 + nv * CELL], [u0, v0 + nv * CELL]].map((q) => world(...q)), bounds = [0, 1].flatMap((i) => [Math.min(...ends.map((q) => q[i])) - 0.5, Math.max(...ends.map((q) => q[i])) + 0.5]);
  return { height, local, world, bounds, inside: (x, z) => height(x, z) !== null };
}

const drawBeside = (list, size) => new Promise((done) => {
  const here = (e) => { console.error('clearing worker', e?.message); done(drawClearing(list, size)); };
  try {
    const w = new Worker(new URL('./clearing_worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { w.terminate(); done(data); };
    w.onerror = (e) => { w.terminate(); here(e); };
    w.postMessage({ list, size });
  } catch (e) { here(e); }
});

/** Keeps the old ground out of the surveyed stretches, by a picture of them. `ready`: it has been drawn; nothing may be shown before. */
function clearing(list) {
  const size = sizeOf(list), { x0, z0, PX, cols, rows } = size, mask = new THREE.DataArrayTexture(null, SHEET, SHEET, 1), index = new THREE.DataTexture(null, cols, rows, THREE.RedIntegerFormat, THREE.UnsignedShortType);
  mask.format = THREE.RGFormat; mask.minFilter = mask.magFilter = THREE.LinearFilter; mask.unpackAlignment = 1; shedTexture(mask);
  index.internalFormat = 'R16UI'; index.unpackAlignment = 2;
  const ready = drawBeside(list.map(({ outline, clear }) => ({ outline, clear })), size).then((made) => {
    mask.image = { data: made.data, width: SHEET, height: SHEET, depth: made.data.length / SHEET / SHEET / 2 }; mask.needsUpdate = true;
    index.image.data = made.index; index.needsUpdate = true;
  });
  const place = new THREE.Vector4(x0, z0, 1 / PX, 1 / PX), done = new Set();
  const clear = (object, terrain = false) => object.traverse(({ material: m }) => {
    if (!m || done.has(m)) return;
    done.add(m);
    const before = m.onBeforeCompile, key = `clear${terrain}${before}`;
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      shader.uniforms.goneMask = { value: mask }; shader.uniforms.goneIndex = { value: index }; shader.uniforms.gonePlace = { value: place };
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 vGone; uniform vec4 gonePlace;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        vGone = ((modelMatrix * w).xz - gonePlace.xy) * gonePlace.zw; }`);
      if (terrain) shader.vertexShader = shader.vertexShader.replace('varying vec2 vGone;', 'varying vec2 vGone; varying vec3 vSpot;').replace('vGone = ((', 'vSpot = (modelMatrix * w).xyz; vGone = ((');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec2 vGone; precision highp sampler2DArray; precision highp usampler2D; uniform sampler2DArray goneMask; uniform usampler2D goneIndex;${terrain ? ' varying vec3 vSpot;' : ''}
vec2 goneAt(vec2 p) {
  ivec2 cell = ivec2(floor(p / ${PAGE}.)), all = textureSize(goneIndex, 0);
  if (min(cell.x, cell.y) < 0 || cell.x >= all.x || cell.y >= all.y) return vec2(0.);
  uint page = texelFetch(goneIndex, cell, 0).r;
  if (page == 0u) return vec2(0.);
  uint k = page - 1u; vec2 corner = vec2(float(k % ${ACROSS}u), float(k / ${ACROSS}u % ${ACROSS}u)) * ${RIMMED}.;
  return textureLod(goneMask, vec3((corner + p - vec2(cell) * ${PAGE}. + 1.) / ${SHEET}., float(k / ${ACROSS ** 2}u)), 0.).rg;
}
void main() {
  if (goneAt(vGone).${terrain ? 'g' : 'r'} > .5${terrain ? ` && length(vSpot - cameraPosition) <= ${REACH.toFixed(1)} + ${RIM.toFixed(1)} * noise2(vSpot.xz * .12)` : ''}) discard;`);
    };
    m.needsUpdate = true;
  });
  return { clear, ready };
}

const within = (ring, x, z) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; } return odd; };

const boxes = new WeakMap(), boxOf = (ring) => { if (!boxes.has(ring)) boxes.set(ring, [0, 1].flatMap((i) => [Math.min(...ring.map((p) => p[i])), Math.max(...ring.map((p) => p[i]))])); return boxes.get(ring); };

/**
 * The real ground of the surveyed stretches, from the plans that scripts/ground/*_ground.py write. Call it before anything is stood on
 * the ground: it teaches ground.top the new heights. `userData.clear(object)` keeps the old ground out of them all,
 * `userData.update(camera)` picks for every tile the version with all its stones or the plain one.
 */
export async function makePaving(list, ground, cuts = []) {
  await tightReady;
  // Porches have floors of their own.
  list = list.map((d) => ({ ...d, cuts }));
  const group = new THREE.Group(), materials = await pavingMaterials(), tiles = new Map(), top = ground.top.bind(ground);
  const tileAt = (place) => { if (!tiles.has(place)) { const [i, j] = place.split(','); tiles.set(place, { place, x: (+i + 0.5) * TILE, z: (+j + 0.5) * TILE, near: null, far: [], parts: new Map() }); } return tiles.get(place); };
  function* raise(mould) {
    for (const [key, t] of mould.turn().tiles) {
    const g = new THREE.BufferGeometry(), fades = key.includes('f'), [solid, fading, rim, fadingRim] = materials[+key.at(-1)];
    for (const [k, size] of SHAPE) g.setAttribute(k, new THREE.Float32BufferAttribute(t[k], size));
    tighten(g);
    const m = new THREE.Mesh(g, fades ? fading : solid);
    m.receiveShadow = true; m.visible = false; m.matrixAutoUpdate = false; m.userData.looks = fades ? [fading, fadingRim] : [solid, rim];
    yield [key.slice(0, key.lastIndexOf(',')), m];
    }
  }
  // Landmarks may change `ground.at` later; the stones go on lying on the ground as it is now.
  const still = { at: ground.at.bind(ground), step: ground.step, x0: ground.x0, z0: ground.z0, nx: ground.nx, holes: ground.holes };
  const waiting = new Set();
  const stretches = list.map((data) => {
    const level = levels(data, still, (x, z) => top(x, z) - ground.at(x, z)), book = { data, ground: still, level, follow: along(data.kerbs) };
    book.kerbs = kerbsOf(book);
    // A floor under it all, so that no light comes through the seams
    book.pieces = [...data.outline.map((p) => ({ k: 'mortar', h: 0, o: [0, 0], a: 0, p, under: 0.2 })), ...data.areas.map((q) => ({ ...q }))];
    book.rim = [0, 1].map((i) => { const v = data.outline.flatMap((p) => p[0].map((q) => q[i])); return [Math.min(...v), Math.max(...v)]; });
    book.y = still.at((book.rim[0][0] + book.rim[0][1]) / 2, (book.rim[1][0] + book.rim[1][1]) / 2);
    waiting.add(book);
    // What belongs to which tile
    const share = (place) => { const { parts } = tileAt(place); if (!parts.has(book)) parts.set(book, { pieces: [], kerbs: [], cubes: false }); return parts.get(book); };
    for (const piece of book.pieces) {
      const [xs, zs] = [0, 1].map((i) => piece.p[0].map((q) => q[i]));
      for (let i = Math.floor(Math.min(...xs) / TILE); i <= Math.floor(Math.max(...xs) / TILE); i++) for (let j = Math.floor(Math.min(...zs) / TILE); j <= Math.floor(Math.max(...zs) / TILE); j++) share(`${i},${j}`).pieces.push(piece);
    }
    for (const k of book.kerbs) for (const place of new Set([...k.places, ...k.stones.map((q) => q.place)])) share(place).kerbs.push(k);
    for (const [x, z] of data.cubes) share(placeOf(x, z)).cubes = true;
    return { data, beds: [], ...standing(book) };
  });
  /** The plainer version of a whole stretch, a little at a time. */
  function* layFar(book) {
    const { data } = book, far = new Mould(), areas = book.pieces.slice(data.outline.length);
    yield* layAreas(far, book, data.plain ? [...data.plain, ...areas.filter((q) => OVER.has(q.k)).map((q) => ({ ...q, laid: LAID }))] : areas, true);
    for (const k of book.kerbs) { k.far(far); yield; }
    layCubes(far, book);
    for (const [place, m] of raise(far)) {
      group.add(m);
      const t = tileAt(place); t.y ??= still.at(t.x, t.z);
      t.far.push(m); group.userData.changed?.(m, null); shed(m);
      yield;
    }
    waiting.delete(book);
  }
  const awayFrom = ({ rim: [[x0, x1], [z0, z1]], y }, p) => Math.hypot(Math.max(x0 - p.x, p.x - x1, 0), p.y - y, Math.max(z0 - p.z, p.z - z1, 0));
  /** Lays the stretches that come near. Heights differ within a stretch: 40 m to spare. */
  const approach = (p) => {
    let next = null, near = SOON;
    for (const book of waiting) {
      const d = awayFrom(book, p);
      if (d < REACH + RIM + 40) { book.steps ??= layFar(book); while (!book.steps.next().done); } else if (d < near) { near = d; next = book; }
    }
    if (!next) return;
    next.steps ??= layFar(next);
    const until = performance.now() + FAR;
    while (!next.steps.next().done && performance.now() < until);
  };
  /** Lays the stones of a tile, a little at a time. */
  function* lay(t) {
    const meshes = [];
    for (const [book, { pieces, kerbs, cubes }] of t.parts) {
      const mould = new Mould(t.place);
      yield* layAreas(mould, book, pieces, false);
      for (const k of kerbs) { k.bed(mould); yield; for (const q of k.stones) if (q.place === t.place) { k.stone(mould, q); yield; } }
      if (cubes) layCubes(mould, book);
      // Keep unfinished tiles out of the scene, including when a jump cancels the work.
      for (const [, mesh] of raise(mould)) { meshes.push(mesh); yield; }
    }
    return meshes;
  }
  // Which stretches reach into which cell, in the order of the list: heights are asked for by the ten thousand, and most are not near any.
  const cellOf = (v) => Math.floor(v / TILE), about = new Map(), nobody = [], near = (x, z) => about.get(cellOf(x) * 65536 + cellOf(z)) || nobody;
  for (const s of stretches) for (let i = cellOf(s.bounds[0]); i <= cellOf(s.bounds[1]); i++) for (let j = cellOf(s.bounds[2]); j <= cellOf(s.bounds[3]); j++) { const key = i * 65536 + j; if (!about.has(key)) about.set(key, []); about.get(key).push(s); }
  ground.top = (x, z) => { for (const s of near(x, z)) { const h = s.height(x, z); if (h !== null) return ground.at(x, z) + h; } return top(x, z); };
  const at = (x, z) => near(x, z).find((s) => s.inside(x, z));

  const copings = list.flatMap((d) => d.kerbs.filter((k) => k.k === 'coping' || k.k === 'bench').map((k) => k.p));
  for (const s of stretches) s.beds = s.data.kerbs.filter((k) => k.k === 'coping').map((k) => { const q = k.p.map(([x, z]) => s.local(x, z)); return [0, 1].flatMap((i) => [Math.min(...q.map((v) => v[i])), Math.max(...q.map((v) => v[i]))]); });
  /** The surveyed trees take the place of those that the aerial survey saw in the stretch. */
  const plant = (trees) => [...trees.filter(([x, z]) => stretches.every(({ data, local, inside }) => {
    if (data.bare) return !data.bare.some((r) => { const b = boxOf(r); return x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && within(r, x, z); });
    const [u, v] = local(x, z), r = data.rows;
    return !inside(x, z) && !(r && u > r[0] && u < r[1] && v > r[2] && v < r[3]);
  })), ...list.flatMap((d) => (d.trees || []).map((t) => [...t.at, t.h, 0, t]))];
  /** Furniture that the map has in a bed stands on the tiles beside it; surveyed posts take the place of the map's. */
  const shift = (things) => [...things.flatMap((f) => {
    const s = at(f[1], f[2]);
    if (!s) return [f];
    if (s.data.drop?.includes(f[0])) return [];
    const [u, v] = s.local(f[1], f[2]), bed = s.beds.find(([a, b, e, g]) => u > a - 0.2 && u < b + 0.2 && v > e - 0.2 && v < g + 0.2);
    return [bed ? [f[0], ...s.world(u, v < -12 ? bed[3] + 0.3 : bed[2] - 0.3), ...f.slice(3)] : f];
  }), ...list.flatMap((d) => d.things || [])];
  for (const t of tiles.values()) t.y = ground.at(t.x, t.z);
  let work = null;
  const show = (camera) => {
    let next = null;
    for (const t of tiles.values()) {
      const dx = Math.abs(t.x - camera.position.x), dz = Math.abs(t.z - camera.position.z), dy = camera.position.y - t.y, wide = Math.max(dx, dz) - TILE / 2, low = dy < 60;
      if (t.near && wide > SEEN + LEAVE) { for (const m of t.near) { group.remove(m); group.userData.changed?.(null, m); m.geometry.dispose(); } t.near = null; }
      if (!t.near && t.parts.size && low && wide < SEEN + AHEAD && (!next || wide < next.wide)) next = { t, wide };
      // Until its stones lie, a tile keeps the plainer version.
      const close = wide < SEEN && low && t.near?.length > 0;
      if (t.near) for (const m of t.near) m.visible = close;
      const off2 = Math.max(0,dx-TILE/2)**2 + dy*dy + Math.max(0,dz-TILE/2)**2;
      const end2 = (dx+TILE/2)**2 + dy*dy + (dz+TILE/2)**2;
      for (const m of t.far) { m.visible = !close && off2 < (REACH+RIM)**2; m.material = m.userData.looks[end2 > REACH*REACH ? 1 : 0]; }
    }
    return next;
  };
  /** Goes on with the nearest tile that is wanted; one tile at most is finished in a frame. */
  const build = (next, until) => {
    if (work && next && work.t !== next.t && next.wide < 0) work = null;   // the rider has been put somewhere else
    work ??= next && { t: next.t, steps: lay(next.t) };
    if (!work) return;
    let step;
    do step = work.steps.next(); while (!step.done && performance.now() < until);
    if (!step.done) return;
    const { t } = work; work = null;
    t.near = step.value;
    for (const m of t.near) { group.add(m); group.userData.changed?.(m, null); }
  };
  const update = (camera) => {
    approach(camera.position);
    const next = show(camera);
    // Keep the coarse paving visible during startup and after jumps. Drop obsolete work.
    if (!next) { work = null; return; }
    if (work && Math.max(Math.abs(work.t.x-camera.position.x),Math.abs(work.t.z-camera.position.z)) > TILE/2+SEEN+AHEAD) work = null;
    build(next, performance.now() + (next.wide < 8 ? HURRY : next.wide < SEEN ? LATE : SLICE));
  };
  Object.assign(group.userData, clearing([...list, ...cuts.map((r) => ({ outline: [[r]], clear: [[r]] }))]), { materials: materials.flat(), inside: (x, z) => !!at(x, z), plant, shift, update, walls: copings, cubes: list.flatMap((d) => d.cubes) });
  return group;
}
