import * as THREE from 'three';
import { makeCatenary } from './catenary.js';
import { NOISE } from './ground.js';
import { inStation, prepareStation } from '../landmarks/station.js';

/**
 * The railway: its level, the ground cut and bridged for it, ballast, sleepers and rails. The trains are in src/street/trains.js, wires in src/city/catenary.js, platforms in src/landmarks/station.js.
 * The laser saw the streets under the bridges, and the banks beside the line spill over it. So one level is worked out along the main line, without
 * those dips and bumps, and all tracks beside it take it. Guessed: that all tracks lie level with each other, and the look of the bridges.
 */
const STEP = 4, BUMP = 6, DIP = 18, BESIDE = 40, FADE = 15, TILE = 100, HALF = 2.6, FINE = 130;   // metres between heights; steps to each side in which a bump, a dip is levelled; metres from the main line; metres of a tile; to the edge of a bridge; metres within which rails and sleepers are bodies
/** Metres of the top of the rails over the ground they were laid on. */
export const RAIL = 0.36

/** A line with its length: `at(s)` gives the point s metres along it, also before its start and after its end. */
export class Track {
  constructor(p) { this.p = p; this.flat = Float64Array.from(p.flatMap((q) => [q[0], q[1]])); this.sums = [0]; for (let i = 1; i < p.length; i++) this.sums.push(this.sums[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.l = this.sums.at(-1); }
  at(s) {
    const { p, sums } = this; let a = 1, b = p.length - 1; while (a < b) { const m = (a + b) >> 1; if (sums[m] < s) a = m + 1; else b = m; }
    const t = (s - sums[a - 1]) / (sums[a] - sums[a - 1]), [u, v] = [p[a - 1], p[a]]; return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
  }
  /** The nearest spot: { s, d } metres along it and from it. */
  near(x, z) {
    const { flat: f, sums } = this; let least = Infinity, s = 0;   // asked by the hundred thousand while loading: no lists
    for (let i = 1, k = 0; i < sums.length; i++, k += 2) {
      const ax = f[k], az = f[k + 1], dx = f[k + 2] - ax, dz = f[k + 3] - az, l2 = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2)), u = x - ax - dx * t, v = z - az - dz * t, d2 = u * u + v * v;
      if (d2 < least) { least = d2; s = sums[i - 1] + t * Math.sqrt(l2); }
    }
    return { s, d: Math.sqrt(least) };
  }
}

export const loadRailway = async () => { const r = await fetch(`${import.meta.env.BASE_URL}city/railway.json`); if (!r.ok) throw new Error('railway.json'); return r.json(); };

const slide = (h, n, pick) => h.map((_, i) => pick(...h.slice(Math.max(0, i - n), i + n + 1)));

/** Before the ground is drawn: finds the level of the line, clears it of trees and cuts the banks that lie on it. `shore` is the finer ground of the seafront, `ground.fine` that of the amphitheatre. */
export function prepareRailway(plan, city, ground, shore, things) {
  const main = plan.main = new Track(plan.routes.east_1_reus), other = new Track(plan.routes.reus_2_east), inside = (p) => ground.inside(...p, 6);
  plan.tracks = [...city.rails, ...plan.more].map((p) => new Track(p));
  let h = Array.from({ length: Math.ceil(main.l / STEP) + 1 }, (_, i) => {
    const p = main.at(i * STEP); if (!inside(p)) return null;
    const { s, d } = other.near(...p); return Math.min(ground.at(...p), d < 14 ? ground.at(...other.at(s)) : Infinity);
  });
  const first = h.findIndex((v) => v !== null), last = h.findLastIndex((v) => v !== null); h = h.map((_, i) => h[Math.min(last, Math.max(first, i))]);
  h = slide(slide(h, BUMP, Math.min), BUMP, Math.max); h = slide(slide(h, DIP, Math.max), DIP, Math.min);
  for (let k = 0; k < 3; k++) h = slide(h, 5, (...v) => v.reduce((a, b) => a + b) / v.length);
  /** Height of the ground under the sleepers. */
  plan.level = (x, z) => {
    const { s, d } = main.near(x, z), i = Math.min(h.length - 2, Math.floor(s / STEP)), t = s / STEP - i, y = h[i] * (1 - t) + h[i + 1] * t;
    if (d < BESIDE) return y; const own = ground.at(x, z), k = Math.min(1, (d - BESIDE) / FADE); return y * (1 - k) + own * k;
  };
  const spots = plan.tracks.flatMap((t) => Array.from({ length: Math.ceil(t.l / 2) + 1 }, (_, i) => t.at(Math.min(t.l, i * 2)))).filter(inside).map(([x, z]) => [x, z, plan.level(x, z)]);
  for (const [g, reach] of [[ground, 6.5], [ground.fine, 4], [shore, 4]]) {
    const near = new Map();
    for (const [x, z, y] of spots) for (let j = Math.ceil((z - reach - g.z0) / g.step); j <= (z + reach - g.z0) / g.step; j++) for (let i = Math.ceil((x - reach - g.x0) / g.step); i <= (x + reach - g.x0) / g.step; i++) {
      if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue;
      const k = j * g.nx + i, d = Math.hypot(g.x0 + i * g.step - x, g.z0 + j * g.step - z); if (d < Math.min(reach, near.get(k)?.[0] ?? Infinity)) near.set(k, [d, y]);
    }
    // platforms beside a track stay, what is higher goes; small hollows are filled, for large ones there are bridges
    for (const [k, [d, y]] of near) { const up = g.h[k] - y; if (d < 2.4 ? up > -0.35 : up > 0.6) { g.h[k] = y; if (g.earlier) g.earlier[k] += up; } }   // houses stay where they were
  }
  prepareStation(plan, city, [ground, ground.fine, shore], things);
  // most of these are masts that the survey took for trees
  city.trees = city.trees.filter(([x, z]) => !plan.tracks.some((t) => t.near(x, z).d < 4) && !inStation(plan, x, z));
}

/** Gravel, seen from near as single stones. */
function gravel(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vG;\n${NOISE}
      float pebble(vec2 p) { return fract(sin(dot(mod(p, 251.), vec2(127.1, 311.7))) * 43758.5453); }
      vec3 stones(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; vec2 id = i; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) { vec2 g = vec2(x, y), o = vec2(pebble(i + g), pebble(i + g + 37.)); float d = length(g + o - f); if (d < a) { b = a; a = d; id = i + g; } else if (d < b) b = d; } return vec3(b - a, pebble(id + 5.), pebble(id + 11.)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float away = length(vViewPosition), near = 1. - smoothstep(9., 34., away), wide = noise2(vG.xz * .23) * .6 + noise2(vG.xz * 1.7) * .4; vec3 c = diffuseColor.rgb * (.72 + .5 * wide);
        if (near > 0.) { vec3 t = stones(vG.xz * 23.); vec3 one = mix(vec3(.62, .58, .55), vec3(1.5, 1.42, 1.32), t.y * t.y); one = mix(one, vec3(1.25, .92, .7), step(.86, t.z)); c = mix(c, c * one * mix(.62, 1.14, smoothstep(0., .3, t.x)), near); }
        diffuseColor.rgb = c; }`);
  };
  return m;
}

/** Each quad has one paint and two flat triangles ABC, ACD. Along a bend the triangles can face different ways.
 * Work out both normals first. Share A and C only when the stored normals are bit for bit alike. */
export function railMesh(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const { position, normal } = g.attributes, n = position.count, bits = new Uint32Array(normal.array.buffer);
  const flat = (i) => bits[i] === bits[i + 9] && bits[i + 1] === bits[i + 10] && bits[i + 2] === bits[i + 11];
  let count = n;
  for (let i = 0; i < n * 3; i += 18) if (flat(i)) count -= 2;
  const Index = count < 65536 ? Uint16Array : Uint32Array, stride = col.length ? 36 : 24;
  const share = (n - count) * stride > n * Index.BYTES_PER_ELEMENT;
  const index = share ? new Index(n) : null, size = (share ? count : n) * 3;
  const paint = col.length ? new Float32Array(size) : null;
  let next = 0;
  for (let i = 0; i < n; i += 6) {
    const same = share && flat(i * 3), start = next;
    for (let j = 0; j < 6; j++) {
      if (same && (j === 3 || j === 4)) { index[i + j] = start + (j === 3 ? 0 : 2); continue; }
      if (share) {
        index[i + j] = next;
        if (next !== i + j) { position.copyAt(next, position, i + j); normal.copyAt(next, normal, i + j); }
      }
      if (paint) { const c = i / 2; paint[3 * next] = col[c]; paint[3 * next + 1] = col[c + 1]; paint[3 * next + 2] = col[c + 2]; }
      next++;
    }
  }
  if (share) {
    for (const name of ['position', 'normal']) g.setAttribute(name, new THREE.BufferAttribute(g.attributes[name].array.slice(0, size), 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
  }
  if (paint) g.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  g.computeBoundingSphere();
  return g;
}

export function makeRailway(plan, ground, blocks) {
  const group = new THREE.Group(), { level, main } = plan, tiles = new Map(), up = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const tone = (h) => new THREE.Color(h).toArray(), C = { concrete: tone(0xa39a8c), seat: tone(0x7b6f62), wood: tone(0x4d4038), shine: tone(0xb6b4b0), worn: tone(0x8c6c55), rust: tone(0x5e3f2d), clip: tone(0x3a2f28), stone: tone(0x9c958a), mast: tone(0x8f8f88), foot: tone(0xa7a197), glass: tone(0x4b2f26) };
  const open = (kind, x, z) => { const key = `${kind},${Math.floor(x / TILE)},${Math.floor(z / TILE)}`; if (!tiles.has(key)) tiles.set(key, { kind, pos: [], col: [] }); return tiles.get(key); };
  const quad = (kind, a, b, c, d, t) => { const m = open(kind, a[0], a[2]); m.pos.push(...a, ...b, ...c, ...a, ...c, ...d); if (t) m.col.push(...t); };
  group.name = 'railway';
  // concrete under the two main lines and the way to Salou, old wood and rusty rails in the sidings
  const busy = ['east_1_reus', 'reus_2_east', 'salou_2_east', 'salou_6'].map((n) => new Track(plan.routes[n])), used = (t) => busy.some((b) => b.near(...t.at(t.l / 2)).d < 0.6 && b.near(...t.at(t.l * 0.2)).d < 0.6);
  plan.tracks.forEach((t, own) => {
    const good = used(t), bed = good ? 'bed' : 'dirt', parts = Math.max(1, Math.round(t.l / 2.5)), long = t.l / parts, lift = (own % 7) * 0.0012;
    const at = (s) => { const p = t.at(s), a = t.at(Math.max(0, s - 0.6)), b = t.at(Math.min(t.l, s + 0.6)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p, y: level(...p) + lift, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], w: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; };
    const P = (e, o, h, s = 0) => [e.p[0] + e.n[0] * o + e.w[0] * s, e.y + h, e.p[1] + e.n[1] * o + e.w[1] * s];
    let was = null, a = at(0);
    for (let i = 0; i < parts; i++) {
      const b = at((i + 1) * long), run = (kind, o0, h0, o1, h1, c) => quad(kind, P(a, o0, h0), P(b, o0, h0), P(b, o1, h1), P(a, o1, h1), c);
      run(bed, -1.7, 0.15, 1.7, 0.15); for (const e of [-1, 1]) run(bed, 1.7 * e, 0.15, 2.55 * e, -0.12);
      for (const e of [-0.87, 0.87]) {
        run('far', e - 0.06, 0.3, e + 0.06, 0.3, good ? C.shine : C.worn);
        run('near', e - 0.036, RAIL, e + 0.036, RAIL, good ? C.shine : C.worn); run('near', e - 0.075, 0.215, e + 0.075, 0.215, C.rust);
        for (const o of [-1, 1]) { run('near', e + 0.036 * o, RAIL, e + 0.036 * o, RAIL - 0.04, C.rust); run('near', e + 0.036 * o, RAIL - 0.04, e + 0.011 * o, RAIL - 0.055, C.rust); run('near', e + 0.011 * o, RAIL - 0.055, e + 0.011 * o, 0.225, C.rust); run('near', e + 0.011 * o, 0.225, e + 0.075 * o, 0.212, C.rust); }
      }
      // a wall on both sides where the ground lies lower, a deck where the hollow is deep enough for a street
      const y = [level(...a.p), level(...b.p)], foot = [ground.at(...a.p), ground.at(...b.p)], deep = Math.max(y[0] - foot[0], y[1] - foot[1]);
      if (deep < 0.35 || !ground.inside(...a.p, 6)) was = null; else {
        const free = deep > 3, Q = (e, o, h) => [e.p[0] + e.n[0] * HALF * o, h, e.p[1] + e.n[1] * HALF * o], low = free ? y.map((v) => v - 0.9) : foot.map((v) => v - 1.5), S = C.stone;
        quad('stone', Q(a, -1, y[0] - 0.02), Q(b, -1, y[1] - 0.02), Q(b, 1, y[1] - 0.02), Q(a, 1, y[0] - 0.02), S);
        for (const o of [-1, 1]) { quad('stone', Q(a, o, low[0]), Q(b, o, low[1]), Q(b, o, y[1]), Q(a, o, y[0]), S); if (!free && deep > 0.8) blocks.add([a.p[0] + a.n[0] * HALF * o, a.p[1] + a.n[1] * HALF * o], [b.p[0] + b.n[0] * HALF * o, b.p[1] + b.n[1] * HALF * o], Math.min(...y)); }
        if (free) quad('stone', Q(a, -1, low[0]), Q(b, -1, low[1]), Q(b, 1, low[1]), Q(a, 1, low[0]), S);
        if (was !== null && was !== free) { quad('stone', Q(a, -1, foot[0] - 1.5), Q(a, 1, foot[0] - 1.5), Q(a, 1, y[0]), Q(a, -1, y[0]), S); const [p, q] = [Q(a, -1, 0), Q(a, 1, 0)]; blocks.add([p[0], p[2]], [q[0], q[2]], y[0]); }
        was = free;
      }
      a = b;
    }
    const each = good ? 0.6 : 0.68; for (let s = 0.25, i = 0; s < t.l; s += each, i++) {
      const c = at(s), w = good ? 0.13 : 0.12, L = 1.3, k = good ? C.concrete : C.wood, v = 0.85 + 0.3 * Math.abs(Math.sin(i * 12.9 + own)), tint = k.map((q) => q * v), h = 0.205;
      quad('far', P(c, -L, h - 0.01, -w), P(c, -L, h - 0.01, w), P(c, L, h - 0.01, w), P(c, L, h - 0.01, -w), tint); quad('near', P(c, -L, h, -w), P(c, -L, h, w), P(c, L, h, w), P(c, L, h, -w), tint);
      for (const o of [-1, 1]) { quad('near', P(c, -L, h, w * o), P(c, L, h, w * o), P(c, L, 0.08, (w + 0.03) * o), P(c, -L, 0.08, (w + 0.03) * o), tint); quad('near', P(c, L * o, h, -w), P(c, L * o, h, w), P(c, (L + 0.03) * o, 0.08, w), P(c, (L + 0.03) * o, 0.08, -w), tint); }
      for (const e of [-0.87, 0.87]) for (const o of [-1, 1]) quad('near', P(c, e + o * 0.05, 0.25, -0.05), P(c, e + o * 0.05, 0.25, 0.05), P(c, e + o * 0.15, 0.212, 0.05), P(c, e + o * 0.15, 0.212, -0.05), C.clip);
    }
  });
  // masts, beams, wires
  const paints = [C.mast, C.foot, C.glass], bar = (heap, a, b, w, t) => heap.push([a, b, w, t]), { heap, lines } = makeCatenary(plan, ground, blocks, RAIL, bar);
  for (const [a, b, w, t] of heap) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[2]), s = flat > 0.02 * l ? [-d[2] / flat * w / 2, 0, d[0] / flat * w / 2] : [w / 2, 0, 0], u = flat > 0.02 * l ? [-d[0] * d[1] / flat / l * w / 2, flat / l * w / 2, -d[2] * d[1] / flat / l * w / 2] : [0, 0, w / 2], Q = (p, i, j) => p.map((v, k) => v + s[k] * i + u[k] * j), R = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; R.forEach(([i, j], k) => { const [m, n] = R[(k + 1) % 4]; quad('mast', Q(a, i, j), Q(b, i, j), Q(b, m, n), Q(a, m, n), paints[t]); }); if (t === 1) quad('mast', Q(b, 1, 1), Q(b, -1, 1), Q(b, -1, -1), Q(b, 1, -1), paints[t]); }
  group.add(lines);
  const materials = { bed: gravel(0x776e64), dirt: gravel(0x857866), near: up, far: up, stone: up, mast: up }, swap = [];
  for (const { kind, pos, col } of tiles.values()) {
    const g = railMesh(pos, col);
    const mesh = new THREE.Mesh(g, materials[kind]); mesh.receiveShadow = true; mesh.castShadow = kind === 'stone' || kind === 'mast'; group.add(mesh); if (kind === 'near' || kind === 'far') { swap.push([mesh, kind === 'near', g.boundingSphere]); mesh.visible = kind === 'far'; }
  }
  // The frame callback keeps this scope alive. The attributes now own copies of the coordinates and colours.
  tiles.clear();
  // close by rails and sleepers are bodies, from afar two stripes and flat boards
  group.userData.update = ({ position }) => { for (const [m, near, { center, radius }] of swap) m.visible = (Math.hypot(center.x - position.x, center.y - position.y, center.z - position.z) - radius < FINE - 60) === near; };
  return group;
}
