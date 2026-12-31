import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fetchModel } from '../engine/packed_model.js';
import { onApproach } from '../engine/preload.js';
import { carved as finely } from './carved.js';
import { Front, Yard } from '../fronts/core.js';
import { random } from '../city/buildings.js';
import { makePlants } from '../city/plants.js';
import { SHADOW } from '../engine/sight.js';
import { bronze, unpack } from './figure.js';
import { coverMaterial, gridMesh, loadKinds, reader } from './cover.js';
import { bushLeaf, bushShape, leafy, painted, raisePalms } from './palms.js';
import { loadSeafront, makeSeafront, prepareSeafront } from './seafront.js';

/**
 * The Balcó del Mediterrani, the monument to Roger de Llúria and the Passeig de les Palmeres, on the ground that scripts/landmarks/balco.py measured.
 * Measured: lines and heights of the edge (laser), the railing (panoramas 993, 997: bays of 2.88 m with six bars, rail 0.72 over its kerb), the steps of
 * the monument (laser and photographs), palms, beds, lamps. Read by eye: ornament. Guessed: what the crowns hide.
 */
const base = import.meta.env.BASE_URL + 'city/', TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const CENTRE = [154.43, 295.94], TURN = Math.atan2(-0.8348, -0.5505), BAY = 2.88;   // the front looks up the Rambla
const lin = (t) => new THREE.Color().setRGB(...t.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
const S = { white: { m: 'travertine', t: [216, 212, 202] }, stone: { m: 'travertine', t: [204, 187, 160] }, plain: { m: 'stucco_smooth', t: [208, 191, 164] }, kerb: { m: 'marble', t: [214, 200, 180] }, wall: { m: 'rubble', t: [172, 150, 128] }, course: { m: 'ashlar', t: [204, 194, 176] },
  rosy: { m: 'marble', t: [206, 170, 150] }, wood: { m: 'wood_painted', t: [112, 66, 48] }, dark: { m: 'plain', t: [38, 46, 42] }, rock: { m: 'stucco_rough', t: [186, 160, 134] }, slab: { m: 'ashlar', t: [196, 186, 168] }, golden: { m: 'rubble', t: [206, 172, 122] }, tile: { m: 'roof_tile', t: [176, 104, 78] }, step: { m: 'travertine', t: [186, 172, 152] } };
const IRON = lin([44, 58, 54]), CAST = lin([112, 114, 116]);

export async function loadBalco() {
  const [data, buffer, roger] = await Promise.all([['balco.json', 'json'], ['balco.bin', 'arrayBuffer'], ['roger.bin']].map(([n, k]) => (k ? fetch(base + n).then((r) => { if (!r.ok) throw new Error(n); return r[k](); }) : fetchModel(base + n))));
  const s = data.site, n = s.nx * s.nz, raw = new Int16Array(buffer), part = (i) => Float32Array.from(raw.subarray(i * n, (i + 1) * n), (v) => v / 100);
  [s.h, s.low, s.high] = [0, 1, 2].map(part);
  [s.kinds, data.shore] = await Promise.all([loadKinds(base + 'balco.png'), loadSeafront()]);
  s.at = reader(s, s.h); s.under = reader(s, s.low); s.over = reader(s, s.high); s.shapes = unpack(roger);
  return data;
}

export const inside = (ring, x, z) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; } return odd; };

/** Puts the measured ground and trees into the town. Before anything stands on it. */
export function prepareBalco(data, city, ground, street) {
  // Kerbs that the plan has in the garden with the pool
  const plot = [[144, 186], [196, 186], [214, 226], [213, 245], [204, 264], [194, 272], [172, 268], [136, 240]];
  if (street) street.kerbs = street.kerbs.flatMap((k) => { const runs = [[]]; for (const p of k) if (inside(plot, p[0], p[1])) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(p); return runs.filter((r) => r.length > 1); });
  const s = data.site, cells = new Uint8Array((ground.nx - 1) * (ground.nz - 1)), before = ground.at.bind(ground);
  for (const c of s.cells) cells[c] = 1;
  ground.holes ??= new Uint8Array(cells.length);
  for (const c of s.cells) ground.holes[c] = 1;
  const mine = (x, z) => cells[Math.floor((z - ground.z0) / ground.step) * (ground.nx - 1) + Math.floor((x - ground.x0) / ground.step)];
  ground.at = (x, z) => (mine(x, z) ? s.at(x, z) : before(x, z));
  data.city = city; prepareSeafront(data.shore, city, ground);
  const rnd = random(1889), kinds = { bed: ['kurrajong', 0.36], square: ['kurrajong', 0.4], east: ['elm', 0.3], garden: ['olive', 0.25] };
  const own = s.trees.map(([x, z, h, w, where]) => { const [k, low] = where === 'pool' ? (h > 8 ? ['pine', 0.35] : ['carob', 0.12]) : where === 'garden' && h > 7 ? ['pine', 0.4] : kinds[where]; return [x, z, h, 0, { k, at: [x, z], h, low: Math.max(0.5, h * low), w: Math.min(w, h * 1.15), full: where === 'bed' ? 0.85 : 1, lean: [(rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.4] }]; });
  // The paving clears its stretch of trees and plants those that its data name
  const onPaving = ([x, z]) => inside(s.paved, x, z); data.trees = own.filter(onPaving).map((t) => t[4]);
  city.trees = [...city.trees.filter(([x, z]) => !mine(x, z)), ...own.filter((t) => !onPaving(t))];
  city.walls = city.walls.filter((w) => !w.p.every(([x, z]) => x > 140 && x < 259 && z > 143 && z < 330));
}
/** Furniture of the map inside the square is replaced by what is built here. */
export const ownThings = (data, things) => things.filter(([k, x, z]) => !(inside(data.site.paved, x, z) && /lamp|bench|tap|bollard|bin/.test(k)));

// ---------------------------------------------------------------- lines on the ground
class Line {
  constructor(p) { this.p = p; this.s = [0]; p.slice(1).forEach((q, i) => this.s.push(this.s[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]))); this.len = this.s.at(-1); }
  at(s, out = 0) { let i = 0; while (i < this.p.length - 2 && this.s[i + 1] < s) i++; const [a, b] = [this.p[i], this.p[i + 1]], l = this.s[i + 1] - this.s[i], dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, f = s - this.s[i]; return [a[0] + dx * f - dz * out, a[1] + dz * f + dx * out, dx, dz]; }
}

// ---------------------------------------------------------------- the railing
/** Flat bars bent into curves: a strip of `wide` (across the railing) by `thick` along points [x, y]. */
function band(points, wide, thick, flat = false) {
  const z = 0, pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d), n = points.length, L = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const t = thick / 2 * (i === n - 1 ? 0.25 : 1); return [p[0] - (b[1] - a[1]) / l * t, p[1] + (b[0] - a[0]) / l * t, p[0] + (b[1] - a[1]) / l * t, p[1] - (b[0] - a[0]) / l * t]; }), w = wide / 2;
  if (flat) for (let i = 0; i + 1 < n; i++) quad([L[i][0], L[i][1], 0], [L[i][2], L[i][3], 0], [L[i + 1][2], L[i + 1][3], 0], [L[i + 1][0], L[i + 1][1], 0]);
  else for (let i = 0; i + 1 < n; i++) { const [a, b] = [L[i], L[i + 1]]; quad([a[0], a[1], z + w], [b[0], b[1], z + w], [b[0], b[1], z - w], [a[0], a[1], z - w]); quad([a[2], a[3], z - w], [b[2], b[3], z - w], [b[2], b[3], z + w], [a[2], a[3], z + w]); quad([a[2], a[3], z + w], [b[2], b[3], z + w], [b[0], b[1], z + w], [a[0], a[1], z + w]); quad([a[0], a[1], z - w], [b[0], b[1], z - w], [b[2], b[3], z - w], [a[2], a[3], z - w]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const bare = (g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; };
const box = (w, h, d, x, y, z = 0) => bare(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
const lathe = (p, x, n, turn = 0) => { const g = bare(new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), n).rotateY(turn).translate(x, 0, 0)); g.computeVertexNormals(); return g; };
const curve = (p, n) => { const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0))); return c.getPoints(n).map((v) => [v.x, v.y]); };

/** One bay from post to post, heights over the stone kerb: six round-headed bars, tulips between them, scrolls by the posts. */
function bay(fine) {
  const g = [], D = BAY / 7, N = fine ? 6 : 2, W = 0.034, T = 0.013, RAIL = 0.72;
  g.push(box(BAY - 0.1, 0.03, 0.05, BAY / 2, RAIL));
  for (let i = 1; i < 7; i++) {
    const x = i * D;
    g.push(box(0.034, 0.76, 0.034, x, 0.38)); if (fine) g.push(box(0.048, 0.1, 0.048, x, 0.05));
    if (fine) {
      g.push(lathe([[0.017, 0.74], [0.021, 0.765], [0.044, 0.8], [0.046, 0.808], [0.012, 0.83], [0.012, 0.842], [0, 0.85]], x, 8, Math.PI / 8), box(0.066, 0.042, 0.05, x, 0.3), box(0.024, 0.024, 0.064, x, 0.3));
      for (const s of [-1, 1]) g.push(band(curve([[x + s * 0.02, 0.24], [x + s * 0.024, 0.33], [x + s * 0.038, 0.4], [x + s * 0.064, 0.455]], 4), W * 0.8, T));
    } else g.push(box(0.085, 0.02, 0.085, x, 0.81), box(0.07, 0.05, 0.05, x, 0.31));
  }
  for (let i = 1; i < 6; i++) {
    const x = (i + 0.5) * D;
    g.push(box(0.022, 0.56, 0.022, x, 0.44));
    if (fine) g.push(box(0.06, 0.05, 0.05, x, 0.35), box(0.022, 0.022, 0.066, x, 0.35), lathe([[0.02, 0.735], [0.017, 0.747], [0, 0.752]], x, 6));
    for (const s of [-1, 1]) {
      g.push(band(curve([[x + s * 0.018, 0.33], [x + s * 0.03, 0.43], [x + s * 0.07, 0.55], [x + s * 0.145, 0.655]], N), W, fine ? T : 0.02, !fine));
      g.push(band(curve([[x + s * 0.016, 0.38], [x + s * 0.035, 0.24], [x + s * 0.09, 0.135], [x + s * (D / 2 - 0.04), 0.115], [x + s * (D / 2 - 0.018), 0.13]], N), W, fine ? T : 0.02, !fine));
    }
  }
  for (const [x0, s] of [[0, 1], [BAY, -1]]) {
    const X = (v) => x0 + s * v;
    g.push(band(curve([[X(D - 0.02), 0.135], [X(D * 0.72), 0.1], [X(D * 0.4), 0.13], [X(D * 0.2), 0.22], [X(0.062), 0.36]], N + 2), W, fine ? T : 0.02, !fine), box(0.022, 0.5, 0.022, X(D * 0.62), 0.47));
    g.push(band(curve([[X(0.06), 0.42], [X(0.08), 0.52], [X(D * 0.36), 0.585], [X(D * 0.55), 0.52], [X(D * 0.585), 0.38], [X(D * 0.52), 0.265], [X(D * 0.38), 0.255], [X(D * 0.3), 0.33], [X(D * 0.3), 0.43]], fine ? 18 : 6), W, fine ? T : 0.02, !fine));
    if (fine) g.push(box(0.055, 0.045, 0.05, X(D * 0.62), 0.41), band(curve([[X(0.06), 0.3], [X(D * 0.22), 0.2], [X(D * 0.3), 0.165]], 4), W, T));
  }
  const m = mergeGeometries(g); m.computeVertexNormals(); return m;
}
/** The post: octagonal, with a collar at the rail and a ribbed cap with a knob. */
function post(fine) {
  const n = fine ? 8 : 6, a = Math.PI / n, g = [lathe([[0.088, 0], [0.088, 0.12], [0.07, 0.145], [0.06, 0.64], [0.082, 0.685], [0.085, 0.705], [0.058, 0.735], [0.052, 0.86], [0.07, 0.885], [0.072, 0.9]], 0, n, a)];
  g.push(lathe([[0.06, 0.9], [0.118, 0.935], [0.12, 0.948], [0.03, 0.995], [0.02, 1.0], [0.024, 1.018], [0, 1.035]], 0, fine ? 16 : 8));
  if (fine) { for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; g.push(bare(new THREE.BoxGeometry(0.01, 0.01, 0.095).rotateX(0.48).translate(0, 0.976, 0.072).rotateY(t))); } for (const s of [-1, 1]) for (const y of [0.33, 0.44]) g.push(box(0.03, 0.05, 0.05, s * 0.068, y)); }
  const m = mergeGeometries(g); m.computeVertexNormals(); return m;
}

function ironMaterial(color) { return new THREE.MeshStandardMaterial({ color: new THREE.Color(...color), roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide }); }

/** Near and far versions side by side; `update` shows one of them. Shadows always come from the far one, by a copy that no eye sees. */
export class Pairs {
  constructor(group) { this.group = group; this.list = []; this.shades = []; }
  add(near, far, reach) {
    const shade = (far || near).clone(), b = new THREE.Box3().setFromObject(near), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    for (const m of [near, far]) if (m) { this.group.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); }
    // Sight leaves alone what is not to be culled; from the first picture on the light culls it as it does the rest.
    shade.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.layers.mask = 1 << SHADOW; this.shades.push(o); } });
    this.group.add(shade); near.visible = !far; this.list.push({ near, far, c, r, reach });
  }
  update({ position }) {
    for (const o of this.shades) { o.frustumCulled = true; o.layers.mask = 1 << SHADOW; } this.shades.length = 0;
    for (const p of this.list) if (p.far) { const d = p.c.distanceTo(position) - p.r, near = !p.near.userData.waits?.(d) && d < p.reach + (p.near.visible ? 4 : 0); p.near.visible = near; p.far.visible = !near; }
  }
}
const instances = (g, material, places) => { const m = new THREE.InstancedMesh(g, material, places.length); places.forEach((p, i) => m.setMatrixAt(i, p)); m.computeBoundingSphere(); m.computeBoundingBox(); return m; };

function railing(lines, pairs, blocks, y, yard) {
  const iron = ironMaterial(IRON), shapes = { bay: [bay(true), bay(false)], post: [post(true), post(false)] };
  for (const { p, out = 0, kerb = true } of lines) {
    const L = new Line(p), n = Math.max(1, Math.round(L.len / BAY)), step = L.len / n, foot = (s) => { const [x, z] = L.at(s, out); return new THREE.Vector3(x, y(x, z) + 0.17, z); };
    for (let k = 0; k < n; k += 5) {
      const bays = [], posts = [];
      for (let i = k; i < Math.min(n, k + 5); i++) {
        const a = foot(i * step), b = foot((i + 1) * step), d = b.clone().sub(a), flat = Math.hypot(d.x, d.z);
        // Bars stay upright on a slope: the bay is sheared, not turned.
        bays.push(new THREE.Matrix4().set(d.x / BAY, 0, -d.z / flat, a.x, d.y / BAY, 1, 0, a.y, d.z / BAY, 0, d.x / flat, a.z, 0, 0, 0, 1));
        posts.push(new THREE.Matrix4().makeRotationY(-Math.atan2(d.z, d.x)).setPosition(a)); if (i === n - 1) posts.push(new THREE.Matrix4().makeRotationY(-Math.atan2(d.z, d.x)).setPosition(b));
        blocks.add([a.x, a.z], [b.x, b.z], 999);
      }
      const make = (j) => { const g = new THREE.Group(); g.add(instances(shapes.bay[j], iron, bays), instances(shapes.post[j], iron, posts)); return g; };
      pairs.add(make(0), make(1), 14);
    }
    if (kerb) for (let s = 0, m = Math.ceil(L.len / 1.1), i = 0; i < m; i++, s = i * L.len / m) {   // the kerb it stands on, block by block, and the moulded course outside
      const a = L.at(s, out), b = L.at(Math.min(L.len, s + L.len / m), out), f = yard.front([a[0], a[1]], [b[0], b[1]]), ya = y(a[0], a[1]), yb = y(b[0], b[1]), e = 0, l = f.len, N = [-0.15, 0.15];
      const P = (x, o, h) => [x, (x < l / 2 ? ya : yb) + h, o];
      f.quad(P(e, N[0], 0.17), P(l - e, N[0], 0.17), P(l - e, N[1], 0.17), P(e, N[1], 0.17), S.kerb, [0, 1, 0]);
      f.quad(P(e, N[0], -0.2), P(l - e, N[0], -0.2), P(l - e, N[0], 0.17), P(e, N[0], 0.17), S.kerb, [0, 0, -1]);
      f.quad(P(e, N[1], -0.16), P(l - e, N[1], -0.16), P(l - e, N[1], 0.17), P(e, N[1], 0.17), S.kerb, [0, 0, 1]);
    }
  }
}

// ---------------------------------------------------------------- walls and rock under the edge
/** What scripts/landmarks/balco.py read off the laser: how far the face stands out every half metre. The upper `built` metres are masonry, the rest rock:
 *  broken masses of limestone, each with a plane of its own, clefts between them. Nothing in it runs along a grid. */
const dice = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const swell = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (dice(i, j) * (1 - a) + dice(i + 1, j) * a) * (1 - b) + (dice(i, j + 1) * (1 - a) + dice(i + 1, j + 1) * a) * b; };
/** The mass at a spot: how far its plane stands out, a number of its own, and how near the next one is. */
function mass(x, y, wide, high, seed) {
  const u = x / wide, v = y / high, i0 = Math.floor(u), j0 = Math.floor(v); let a = 9, b = 9, best = null;
  for (let i = i0 - 1; i < i0 + 2; i++) for (let j = j0 - 1; j < j0 + 2; j++) { const cx = i + 0.1 + 0.8 * dice(i + seed, j), cy = j + 0.1 + 0.8 * dice(i, j + seed), d = Math.hypot(u - cx, v - cy); if (d < a) { b = a; a = d; best = [i, j, u - cx, v - cy]; } else if (d < b) b = d; }
  const [i, j, dx, dy] = best, own = dice(i * 3 + seed, j * 7);
  return { out: (own - 0.5) + dx * (dice(i, j + 5 + seed) - 0.5) * 1.5 - dy * (0.15 + 0.9 * dice(i + 9, j + seed)), own, gap: b - a };
}
function rockAt(s, y) {
  const x = s + 1.8 * (swell(s * 0.31, y * 0.27) - 0.5) + y * 0.22, h = y + 1.5 * (swell(s * 0.23 + 40, y * 0.35) - 0.5), a = mass(x, h, 3.7, 2.3, 11), b = mass(x * 0.92 + h * 0.4, h * 0.92 - x * 0.4, 1.7, 1.25, 23), cleft = Math.max(0, 1 - a.gap / 0.13);
  return { out: 0.62 * a.out + 0.3 * b.out - 0.42 * cleft, own: a.own * 0.65 + b.own * 0.35, cleft };
}
function cliff(L, face, over, under, built) {
  const pos = [], tint = [], index = [], rows = face.length, cols = face[0].length;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const deep = built(Math.min(L.len, i * 0.5)), rock = j * 0.5 > deep, inner = rock && i && i < rows - 1, s = Math.min(L.len, Math.max(0, i * 0.5 + (inner ? (dice(i, j) - 0.5) * 0.42 : 0))), d = j * 0.5 + (inner ? (dice(j, i + 50) - 0.5) * 0.42 : 0), [x0, z0] = L.at(s), y = over(x0, z0) - 0.12 - d;
    const a = rock && rockAt(s, y), smooth = Math.max(0.4, (face[i][j] + face[Math.max(0, i - 2)][j] + face[Math.min(rows - 1, i + 2)][j]) / 3), o = rock ? Math.max(0.22, smooth + a.out) : 0.24 + d * 0.024 + (dice(i, j) - 0.5) * 0.05, [x, z] = L.at(s, o), low = under(x, z);
    pos.push(x, Math.max(y, low - 1.5), z); tint.push(rock ? a.own : 0.5, rock ? Math.min(1, Math.max(0, 1 - (y - low) / 9)) : 0, rock ? a.cleft : 0, rock ? 1 : 0);
    if (i + 1 < rows && j + 1 < cols) { const k = i * cols + j; if (dice(i + 3, j + 8) < 0.5) index.push(k, k + 1, k + cols, k + cols, k + 1, k + cols + 1); else index.push(k, k + 1, k + cols + 1, k, k + cols + 1, k + cols); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
function cliffMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec4 vRock; varying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = color; vSpot = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vRock; varying vec3 vSpot;
      float d3(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n3(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(d3(i), d3(i + vec2(1., 0.)), f.x), mix(d3(i + vec2(0., 1.)), d3(i + 1.), f.x), f.y); }
      const mat2 T1 = mat2(.80, .60, -.60, .80), T2 = mat2(.31, .95, -.95, .31), T3 = mat2(-.59, .81, -.81, -.59);
      float f3(vec2 p) { return n3(T1 * p) * .5 + n3(T2 * p * 2.1 + 7.) * .3 + n3(T3 * p * 4.3 + 3.) * .2; }
      vec2 seat; float rockness;
      /** Height of the small relief of the rock: chipped faces, pits, and clefts that wander and end. Every layer lies turned its own way. */
      float crag(vec2 p) {
        vec2 q = p + (vec2(f3(p * .6), f3(p * .6 + 31.)) - .5) * 1.6; float r1 = abs(f3(q * .42 + 3.) - .5), r2 = abs(f3(T2 * q * .95 + 60.) - .5), some = smoothstep(.45, .62, n3(T3 * p * .21 + 8.));
        return .20 * smoothstep(0., .11, r1) + .12 * mix(1., smoothstep(0., .09, r2), some) + .42 * f3(p * 1.3) + .36 * f3(p * 4.1 + 9.) + .18 * n3(T1 * p * 17.) - .14; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vec2(vSpot.x * .84 - vSpot.z * .54, vSpot.y); float wide = length(fwidth(p)), near = 1. - smoothstep(.1, .3, wide); seat = p;
        // rubble: rounded stones of all sizes in much mortar
        vec2 u = p / vec2(.34, .21), i = floor(u); float a = 9., b = 9.; vec2 id = i;
        for (int k = 0; k < 9; k++) { vec2 c = i + vec2(k % 3 - 1, k / 3 - 1); float d = length(c + .1 + .8 * vec2(d3(c), d3(c + 31.)) - u) - .25 * d3(c + 7.); if (d < a) { b = a; a = d; id = c; } else b = min(b, d); }
        float own = d3(id + 3.), joint = smoothstep(.04, .2, b - a);
        vec3 wall = mix(vec3(.30, .265, .225), mix(vec3(.36, .30, .245), mix(vec3(.42, .27, .18), vec3(.40, .385, .36), step(.62, own)), step(.35, own)) * (.7 + .6 * d3(id + 9.)), mix(.75, joint, near));
        // limestone: grey where the weather has been at it, cream where masses have broken away, red earth at the foot, black tears of water
        float h = mix(.62, crag(p), 1. - smoothstep(.12, .5, wide)), stain = f3(p * vec2(.30, .22) + 5.), red = smoothstep(.45, .75, f3(p * vec2(.26, .34) + 21.) * .75 + vRock.g * .55 - .08), tear = smoothstep(.56, .72, f3(vec2(p.x * 1.1, p.y * .12) + 77.));
        vec3 rock = mix(vec3(.415, .365, .305), vec3(.30, .28, .25), smoothstep(.36, .62, stain)); rock = mix(rock, vec3(.52, .455, .375), smoothstep(.62, .85, vRock.r) * .75); rock = mix(rock, vec3(.385, .225, .155), red * .62); rock *= 1. - .34 * tear;
        rock *= (.36 + .92 * h) * (1. - .62 * vRock.b);
        rockness = smoothstep(.35, .65, vRock.a + (n3(p * 1.2) - .5) * .7);
        diffuseColor.rgb = mix(wall * (.75 + .5 * n3(p * .4)), rock, rockness); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(flat_, normal) < 0.) flat_ = -flat_; normal = normalize(mix(normal, flat_, rockness * .85));
        float e = .035, far = 1. - smoothstep(20., 70., length(vViewPosition)), h = crag(seat); vec2 g = vec2(crag(seat + vec2(e, 0.)), crag(seat + vec2(0., e))) - h;
        normal = normalize(normal - (viewMatrix * vec4(vec3(.84 * g.x, g.y, -.54 * g.x) / e * .16, 0.)).xyz * rockness * far); }`);
  };
  return m;
}
// ---------------------------------------------------------------- the monument
/** The stages were read off photographs; the laser gives their ledges at 48.3, 49.7 and 52.2 m, which sets the scale. */
const HIGH = (h) => 0.2 + h * 1.045;
/** Outline of a stage: a square of half side `r` whose corners are cut in, so that each front, `a` wide each way, stands before the rest by `k`. */
const cross = (r, a, k) => { const q = r - k; return [[-a, r], [a, r], [a, q], [q, q], [q, a], [r, a], [r, -a], [q, -a], [q, -q], [a, -q], [a, -r], [-a, -r], [-a, -q], [-q, -q], [-q, -a], [-r, -a], [-r, a], [-q, a], [-q, q], [-a, q]]; };
const cut = (r, c) => [[-r + c, r], [r - c, r], [r, r - c], [r, -r + c], [r - c, -r], [-r + c, -r], [-r, -r + c], [-r, r - c]];
function monument(yard, foot) {
  const c = Math.cos(TURN), s = Math.sin(TURN), W = ([u, v], h) => [CENTRE[0] + u * c + v * s, foot + HIGH(h), CENTRE[1] - u * s + v * c], f = yard.f, fine = yard.fine;
  const ring = (A, B, h0, h1, skin) => A.forEach((p, i) => { const j = (i + 1) % A.length, q = A[j], P = B[i], Q = B[j], a = W(p, h0), b = W(q, h0), l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 1e-3) return; const g = yard.front([a[0], a[2]], [b[0], b[2]]), L = (w) => { const dx = w[0] - a[0], dz = w[2] - a[2]; return [dx * g.X[0] + dz * g.X[1], w[1], dx * g.O[0] + dz * g.O[1]]; }; g.quad(L(a), L(b), L(W(Q, h1)), L(W(P, h1)), skin, [0, 1e-3, 1]); });
  const lid = (A, h, skin) => { for (const t of THREE.ShapeUtils.triangulateShape(A.map(([x, y]) => new THREE.Vector2(x, y)), [])) f.tri(...t.map((i) => W(A[i], h)), skin, [0, 1, 0]); };
  const stage = (list, skin) => { for (let i = 0; i + 1 < list.length; i++) { const [h0, A] = list[i], [h1, B] = list[i + 1]; if (h1 - h0 > 1e-4) ring(A, B, h0, h1, skin); else lid(A, h0, skin); } lid(list.at(-1)[1], list.at(-1)[0], skin); };
  const X = (h, r, a, k = 0.34) => [h, cross(r, a, k)];
  // three steps with cut corners
  for (const [r, h0, h1] of [[4.05, -0.4, 0.2], [3.72, 0.2, 0.42], [3.4, 0.42, 0.64]]) { ring(cut(r, 0.95), cut(r, 0.95), h0, h1, S.white); lid(cut(r, 0.95), h1, S.white); }
  stage([X(0.64, 3.12, 2.62), X(1.5, 2.98, 2.5), X(1.56, 3.06, 2.58), X(1.66, 3.1, 2.62), X(1.78, 3.04, 2.56), X(1.94, 2.78, 2.34), X(2.04, 2.66, 2.26), X(2.1, 2.7, 2.28), X(2.18, 2.72, 2.3), X(2.28, 2.66, 2.24), X(2.38, 2.46, 2.02), X(2.42, 2.3, 1.86)], S.white);
  stage([X(2.42, 2.26, 1.82), X(4.42, 2.02, 1.62), X(4.44, 2.05, 1.65), X(4.49, 2.05, 1.65), X(4.51, 2.0, 1.6), X(4.9, 1.98, 1.58), X(4.98, 2.1, 1.68), X(5.06, 2.26, 1.86), X(5.1, 2.4, 1.98), X(5.2, 2.42, 2.0), X(5.21, 2.0, 1.6)], S.stone);
  stage([X(5.21, 1.98, 1.58), X(5.52, 1.98, 1.58), X(5.56, 2.02, 1.62), X(5.64, 2.02, 1.62), X(5.7, 1.94, 1.55), X(5.74, 1.78, 1.36), X(6.2, 1.74, 1.32), X(6.26, 1.86, 1.42), X(6.34, 1.9, 1.46), X(6.4, 1.8, 1.38), X(6.5, 1.36, 0.94)], S.stone);
  stage([X(6.5, 1.32, 0.78, 0.26), X(6.62, 1.32, 0.78, 0.26), X(6.7, 1.2, 0.66, 0.24), X(8.62, 1.16, 0.62, 0.24), X(8.74, 1.3, 0.74, 0.24), X(8.8, 1.42, 0.86, 0.24), X(8.92, 1.44, 0.88, 0.24), X(8.96, 1.2, 0.7, 0.24)], S.stone);
  stage([[8.96, cut(0.84, 0.02)], [9.18, cut(0.8, 0.02)]], S.white);
  // ornament of the four fronts
  for (let side = 0; side < 4; side++) {
    const t = side * Math.PI / 2, C = Math.cos(t), D = Math.sin(t), R = ([u, v]) => [u * C + v * D, v * C - u * D], a = W(R([-3, 0]), 0), b = W(R([3, 0]), 0), g = yard.front([a[0], a[2]], [b[0], b[2]]), y = (h) => foot + HIGH(h), m = g.len / 2, wall = (h) => 2.26 - (h - 2.42) * 0.12;
    const plate = (r, h0, h1, o, skin, thick) => { const w0 = wall(h0) + o, w1 = wall(h1) + o; g.quad([m - r, y(h0), w0], [m + r, y(h0), w0], [m + r, y(h1), w1], [m - r, y(h1), w1], skin, [0, 0, 1]); for (const [x, n] of [[m - r, -1], [m + r, 1]]) g.quad([x, y(h0), w0], [x, y(h1), w1], [x, y(h1), w1 - thick], [x, y(h0), w0 - thick], skin, [n, 0, 0]); for (const [h, w, n] of [[h0, w0, -1], [h1, w1, 1]]) g.quad([m - r, y(h), w], [m + r, y(h), w], [m + r, y(h), w - thick], [m - r, y(h), w - thick], skin, [0, n, 0]); };
    // bronze tablet in its frame
    plate(1.12, 2.86, 4.02, 0.045, S.plain, 0.05); plate(0.86, 3.12, 3.76, 0.056, S.dark, 0.02);
    if (fine) yard.words.push([side, g, m, y, wall]);
    // corbels under the cornice
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const x = m + q * (0.78 + i * 0.235); g.box(x - 0.055, x + 0.055, y(4.62), y(5.02), 1.9, 2.12, S.stone); if (fine) { g.box(x - 0.07, x + 0.07, y(4.94), y(5.03), 1.9, 2.2, S.stone); g.box(x - 0.04, x + 0.04, y(4.54), y(4.62), 1.9, 2.07, S.stone); } }
    // anchor, crossed oars and the lozenge with the arms
    const o = 2.32, H = 5.02, disc = (x, h, r, w, d = 0.07) => { const n = fine ? 10 : 6, P = Array.from({ length: n * 2 }, (_, i) => { const e = i / n * Math.PI, k = r * (i % 2 ? 0.74 : 1); return [x + Math.sin(e) * k, y(h) + Math.cos(e) * k]; }); g.plate(P, w, S.plain, d); if (fine) g.plate(P.map(([p, q]) => [x + (p - x) * 0.4, y(h) + (q - y(h)) * 0.4]), w + 0.025, S.stone, 0.03); };
    const loz = (r, w, skin, d) => g.plate([[m, y(H) - r], [m + r, y(H)], [m, y(H) + r], [m - r, y(H)]], w, skin, d);
    loz(0.62, o + 0.05, S.plain, 0.35); loz(0.53, o + 0.075, S.stone, 0.03); loz(0.45, o + 0.06, S.plain, 0.02);
    disc(m, H - 0.66, 0.17, o + 0.1); disc(m - 0.64, H, 0.17, o + 0.1); disc(m + 0.64, H, 0.17, o + 0.1); disc(m, H + 0.64, 0.12, o + 0.08);
    const arm = (pts, w, d) => { for (let i = 0; i + 1 < pts.length; i++) { const [p, q] = [pts[i], pts[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l * w, ny = (q[0] - p[0]) / l * w; g.plate([[m + p[0] - nx, y(p[1]) - ny], [m + q[0] - nx, y(q[1]) - ny], [m + q[0] + nx, y(q[1]) + ny], [m + p[0] + nx, y(p[1]) + ny]], o + d, S.plain, 0.16); } };
    for (const q of [-1, 1]) { arm([[q * 0.6, H - 0.1], [q * 0.68, H - 0.36], [q * 0.56, H - 0.62], [q * 0.32, H - 0.76], [0, H - 0.72]], 0.055, 0.02); arm([[q * 0.12, H - 0.42], [q * 0.52, H - 0.6]], 0.06, 0.0); arm([[q * 0.1, H + 0.62], [q * 0.46, H + 0.36]], 0.1, 0.02); if (fine) arm([[q * 0.5, H + 0.42], [q * 0.6, H + 0.28], [q * 0.56, H + 0.14]], 0.025, 0.04); }
    // rosettes of the upper frieze, palmette, sprigs, little columns
    for (const x of [-0.95, 0, 0.95]) { const n = fine ? 9 : 5, P = Array.from({ length: n + 1 }, (_, i) => { const e = i / n * Math.PI; return [m + x + Math.cos(e) * 0.14, y(6.12) - Math.sin(e) * 0.14]; }); g.plate(P.reverse(), 1.87, S.plain, 0.12) }
    if (fine) for (const x of [-0.48, 0.48]) g.box(m + x - 0.07, m + x + 0.07, y(6.06), y(6.12), 1.74, 1.86, S.plain);
    { const P = [[m - 0.2, y(8.56)], [m, y(8.4)], [m + 0.2, y(8.56)], [m + 0.24, y(8.84)]]; for (let i = 0; i <= 8; i++) { const e = i / 8 * Math.PI; P.push([m + Math.cos(e) * 0.24, y(8.86) + Math.sin(e) * 0.22]); } P.push([m - 0.24, y(8.84)]); g.plate(P, 1.5, S.plain, 0.34); }
    // the console under the shield, and the two scrolls beside it
    for (const [x, h0, h1, w, o0] of [[0, 8.02, 8.42, 0.15, 1.36], [-0.3, 8.3, 8.72, 0.085, 1.3], [0.3, 8.3, 8.72, 0.085, 1.3]]) { g.plate([[m + x, y(h0) - 0.1], [m + x + w, y(h0) + 0.08], [m + x + w * 1.15, y(h1)], [m + x - w * 1.15, y(h1)], [m + x - w, y(h0) + 0.08]], o0, S.plain, 0.22); }
    for (const q of [-1, 1]) g.add(new THREE.LatheGeometry([[0.13, 0], [0.13, 0.06], [0.1, 0.1], [0.092, 0.14], [0.086, 1.72], [0.1, 1.75], [0.1, 1.79], [0.13, 1.86], [0.13, 1.93]].map(([r, h]) => new THREE.Vector2(r, h * 1.045)), fine ? 10 : 6), m + q * 0.76, y(6.7), 1.03, S.plain);
  }
}
const shadeOf = (s, k) => ({ ...s, t: s.t.map((v) => v * k) });

/** Carving drawn as heights in grey: each sheet lies on the stone, lit by its own relief. */
function carving(draw, w, h, tone) {
  const map = painted(w, h, (k, rnd) => { k.fillStyle = '#808080'; k.fillRect(0, 0, w, h); draw(k, rnd); }, 9), c = document.createElement('canvas'), d = map.image.getContext('2d').getImageData(0, 0, w, h); c.width = w; c.height = h;
  // hollows hold the dirt
  for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i] / 128, f = v < 1 ? 0.34 + 0.66 * v : 1 + (v - 1) * 0.12; for (let j = 0; j < 3; j++) d.data[i + j] = Math.min(255, tone[j] * f); }
  c.getContext('2d').putImageData(d, 0, 0); const paint = new THREE.CanvasTexture(c); paint.colorSpace = THREE.SRGBColorSpace; paint.anisotropy = 8; map.colorSpace = THREE.NoColorSpace;
  return new THREE.MeshStandardMaterial({ map: paint, bumpMap: map, bumpScale: 7, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}
const star = (k, x, y, r, n = 6) => { k.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * 0.45 : r; k.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } k.closePath(); k.stroke(); };
const DRAWN = {
  // sprigs with stars at their ends, cut into the stone
  sprig: [(k) => { k.strokeStyle = k.fillStyle = '#1c1c1c'; for (const [a, l] of [[0, 330], [-0.42, 270], [0.42, 270], [-0.95, 250], [0.95, 250], [-1.4, 225], [1.4, 225]]) { const x = 256 + Math.sin(a) * l * 0.86, y = 40 + Math.cos(a) * l; k.lineWidth = 9; k.beginPath(); k.moveTo(256 + Math.sin(a) * 34, 40 + Math.cos(a) * 34); k.quadraticCurveTo(256 + Math.sin(a) * l * 0.5, 74 + Math.cos(a) * l * 0.52, x, y); k.stroke(); k.lineWidth = 10; if (Math.abs(a) < 1.2) star(k, x, y + 16, 25); else for (const e of [-0.6, 0, 0.6]) { k.beginPath(); k.ellipse(x + Math.sin(a + e) * 20, y - 14 + Math.cos(e) * -8, 17, 6, -1.2 + e, 0, 7); k.fill(); } } }, 512, 448],
  // palmette with two volutes
  shield: [(k) => { k.strokeStyle = k.fillStyle = '#202020'; k.lineWidth = 13; for (let i = -3; i < 4; i++) { const a = i * 0.42, l = 170 - Math.abs(i) * 18; k.beginPath(); k.ellipse(128 + Math.sin(a) * l * 0.55, 210 - Math.cos(a) * l * 0.55, 11, l * 0.4, a, 0, 7); k.fill(); } for (const e of [-1, 1]) { k.beginPath(); for (let t = 0; t < 9; t += 0.3) k.lineTo(128 + e * (52 + Math.cos(t) * (38 - t * 3.6)), 252 + Math.sin(t) * (38 - t * 3.6)); k.stroke(); } for (const [x, y] of [[128, 296], [104, 276], [152, 276]]) { k.beginPath(); k.arc(x, y, 9, 0, 7); k.fill(); } }, 256, 320],
  // the arms: waves of the chequer of Tarragona, the bars of Catalonia; a sunk border round them
  waves: [(k) => { k.strokeStyle = '#202020'; k.lineWidth = 11; k.strokeRect(38, 38, 436, 436); k.lineWidth = 10; k.save(); k.translate(256, 256); k.rotate(Math.PI / 4); for (let j = -5; j < 6; j++) { k.beginPath(); for (let i = -12; i < 13; i++) k.lineTo(i * 21, j * 38 + (i % 2 ? 11 : -11)); k.stroke(); } k.restore(); k.fillStyle = '#808080'; k.fillRect(0, 0, 32, 512); k.fillRect(480, 0, 32, 512); k.fillRect(0, 0, 512, 32); k.fillRect(0, 480, 512, 32); }, 512, 512],
  bars: [(k) => { k.strokeStyle = '#202020'; k.lineWidth = 11; k.strokeRect(38, 38, 436, 436); k.save(); k.translate(256, 256); k.rotate(Math.PI / 4); k.lineWidth = 9; k.beginPath(); k.moveTo(-95, -130); k.lineTo(95, -130); k.lineTo(95, 40); k.quadraticCurveTo(95, 140, 0, 165); k.quadraticCurveTo(-95, 140, -95, 40); k.closePath(); k.stroke(); for (let i = -1; i < 2; i++) { k.beginPath(); k.moveTo(-90, i * 62 - 20); k.lineTo(90, i * 62 - 20); k.stroke(); } k.restore(); }, 512, 512],
  // frieze: half roses with scrolls and buttons between
  frieze: [(k) => { for (let i = 0; i < 3; i++) { const x = 170 + i * 342; k.fillStyle = '#d8d8d8'; k.beginPath(); k.arc(x, 24, 82, 0, Math.PI); k.fill(); k.strokeStyle = '#383838'; k.lineWidth = 6; for (let j = 0; j < 9; j++) { const a = 0.17 + j * 0.35; k.beginPath(); k.moveTo(x + Math.cos(a) * 22, 24 + Math.sin(a) * 22); k.lineTo(x + Math.cos(a) * 72, 24 + Math.sin(a) * 72); k.stroke(); } if (i < 2) { k.fillStyle = '#cccccc'; k.beginPath(); k.arc(x + 171, 40, 27, 0, 7); k.fill(); k.fillStyle = '#303030'; k.beginPath(); k.arc(x + 171, 40, 9, 0, 7); k.fill(); } } k.fillStyle = '#404040'; k.fillRect(0, 0, 1024, 7); }, 1024, 128],
};
let carved = null;
/** What is carved or cast on one side of the monument: the tablet with its beads, arms, frieze, shield and sprigs. */
function ornament(side, g, m, y, wall) {
  const T = [204, 187, 160]; carved ??= Object.fromEntries(Object.entries(DRAWN).map(([k, [draw, w, h]]) => [k, carving(draw, w, h, T)]));
  const group = new THREE.Group(), sheet = (P, material, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => g.world(...P[i])), 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => uv[i]), 2)); G.computeVertexNormals(); group.add(new THREE.Mesh(G, material)); };
  const upright = (x0, x1, h0, h1, o) => [[m + x0, y(h0), o], [m + x1, y(h0), o], [m + x1, y(h1), o], [m + x0, y(h1), o]], H = 5.02, L = 0.6;
  sheet([[m, y(H) - L, 2.4], [m + L, y(H), 2.4], [m, y(H) + L, 2.4], [m - L, y(H), 2.4]], carved[side % 2 ? 'bars' : 'waves']);
  sheet(upright(-1.33, 1.33, 5.84, 6.19, 1.785), carved.frieze); sheet(upright(-0.21, 0.21, 8.5, 9.02, 1.506), carved.shield); sheet(upright(-0.55, 0.55, 7.36, 8.24, 1.232), carved.sprig);
  // the tablet: letters fore and aft, ships in low relief on the flanks
  const lines = side === 0 ? [['TARRAGONA', 92, 84], ['A', 180, 60], ['ROGER DE LAURIA', 280, 84]] : side === 2 ? [['MDCCCLXXXIX', 192, 112]] : [];
  const cast = carving((k, rnd) => {
    k.fillStyle = '#5a5a5a'; k.fillRect(0, 0, 1024, 384); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#d0d0d0';
    for (const [w, h, size] of lines) { k.font = `600 ${size}px "Luminari", "Old English Text MT", Georgia, serif`; k.fillText(w, 512, h, 940); }
    if (!lines.length) { for (let i = 0; i < 5; i++) { const x = 120 + i * 200 + rnd() * 40, z = 190 + rnd() * 80, l = 95 + rnd() * 30, v = 120 + i % 3 * 35; k.fillStyle = k.strokeStyle = `rgb(${v},${v},${v})`; k.beginPath(); k.moveTo(x - l, z); k.quadraticCurveTo(x, z + 62, x + l, z - 14); k.lineTo(x + l * 0.8, z + 28); k.quadraticCurveTo(x, z + 88, x - l * 0.8, z + 34); k.fill(); k.lineWidth = 7; k.beginPath(); k.moveTo(x, z + 20); k.lineTo(x + 6, 40); k.stroke(); k.beginPath(); k.moveTo(x - 70, 52 + rnd() * 20); k.lineTo(x + 6, 40); k.quadraticCurveTo(x + 60, 110, x + 40, z - 6); k.quadraticCurveTo(x - 20, z - 40, x - 70, 60); k.fill(); k.lineWidth = 4; for (let j = 0; j < 9; j++) { k.beginPath(); k.moveTo(x - l * 0.6 + j * l * 0.15, z + 40); k.lineTo(x - l * 0.75 + j * l * 0.15, z + 92); k.stroke(); } } k.strokeStyle = '#8c8c8c'; k.lineWidth = 5; for (let j = 0; j < 5; j++) { k.beginPath(); for (let x = 0; x <= 1024; x += 16) k.lineTo(x, 320 + j * 14 + Math.sin(x * 0.05 + j) * 6); k.stroke(); } }
  }, 1024, 384, side % 2 ? [92, 100, 88] : [96, 98, 84]); cast.metalness = 0.25; cast.roughness = 0.5;
  const e = 0.85; sheet([[m - e, y(3.13), wall(3.13) + 0.06], [m + e, y(3.13), wall(3.13) + 0.06], [m + e, y(3.75), wall(3.75) + 0.06], [m - e, y(3.75), wall(3.75) + 0.06]], cast);
  return group;
}

// ---------------------------------------------------------------- lamps, benches, telescopes
const LAMPS2 = [[151.9, 274.4], [146.4, 313.4], [159.7, 307.2], [166.7, 296.3], [152.4, 275.0]].slice(0, 4), LAMPS1 = [[179.1, 282.4], [184.2, 290.4], [189.7, 276.9], [195.1, 286.4], [197.8, 272.2], [203.4, 281.9], [209.2, 265.5], [212.8, 270.2], [220.5, 265.4], [216.2, 274.8], [221.4, 251.7], [226.6, 238.6], [233.6, 250.8], [236.6, 241.2]];
function lampShapes(round = 1) {
  const paint = (g, c) => { const f = bare(g), n = f.attributes.position.count; f.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c).flat(), 3)); return f; }, L = (p, x = 0, n = 14) => paint(new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), Math.max(5, Math.round(n * round))).translate(x, 0, 0), CAST);
  const post = [L([[0.22, 0], [0.22, 0.3], [0.185, 0.36], [0.15, 0.4], [0.155, 0.46], [0.12, 0.52], [0.1, 0.8], [0.115, 0.84], [0.11, 0.9], [0.088, 0.94], [0.07, 3.3], [0.09, 3.36], [0.085, 3.44], [0.06, 3.5]], 0, 16)];
  const holder = (x, y) => L([[0.05, y - 0.25], [0.06, y - 0.14], [0.11, y - 0.06], [0.12, y], [0.02, y + 0.02]], x), tip = (x, y) => L([[0.03, y + 0.6], [0.014, y + 0.62], [0.026, y + 0.66], [0, y + 0.72]], x, 8), globe = (x, y) => new THREE.LatheGeometry([[0.115, 0], [0.165, 0.14], [0.2, 0.27], [0.19, 0.37], [0.14, 0.43], [0.085, 0.45], [0.08, 0.52], [0.04, 0.58], [0.028, 0.61]].map(([r, h]) => new THREE.Vector2(r, h + y)), Math.max(6, Math.round(16 * round))).translate(x, 0, 0);
  const one = mergeGeometries([...post, L([[0.06, 3.5], [0.05, 3.7]]), holder(0, 3.85), tip(0, 3.85)]);
  const arms = [-1, 1].flatMap((s) => [paint(new THREE.TorusGeometry(0.24, 0.024, 6, 10, Math.PI / 2).rotateZ(s > 0 ? -Math.PI / 2 : Math.PI).translate(s * 0.22, 3.86, 0), CAST), holder(s * 0.46, 3.95), tip(s * 0.46, 3.95), L([[0.0, 3.36], [0.02, 3.46], [0.035, 3.62], [0.055, 3.7]], s * 0.46, 8)]);
  const two = mergeGeometries([...post, L([[0.06, 3.5], [0.1, 3.56], [0.1, 3.64], [0.05, 3.72], [0.045, 4.4], [0.07, 4.5], [0.03, 4.75], [0.05, 4.8], [0, 4.92]]), ...arms, paint(new THREE.CylinderGeometry(0.09, 0.075, 0.24, 10).rotateX(1.1).translate(0, 4.72, 0.14), CAST)]);
  for (const g of [one, two]) g.computeVertexNormals();
  return { one, two, panes1: globe(0, 3.85), panes2: mergeGeometries([globe(-0.46, 3.95), globe(0.46, 3.95)]) };
}
/** `lists`: those with one lantern, those with two. */
export function lamps(group, y, blocks, lists, pairs) {
  const cast = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }), glass = new THREE.MeshLambertMaterial({ color: 0xe9edee, transparent: true, opacity: 0.82, depthWrite: false }), turn = Math.atan2(0.5505, 0.8348), shapes = [lampShapes(), lampShapes(0.4)];
  lists.forEach((list, two) => {
    for (let i = 0; i < list.length; i += 5) {
      const at = list.slice(i, i + 5).map(([x, z]) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y(x, z), z));
      pairs.add(...shapes.map((s) => { const o = new THREE.Group(), panes = instances(two ? s.panes2 : s.panes1, glass, at); panes.renderOrder = 3; o.add(instances(two ? s.two : s.one, cast, at), panes); return o; }), 14);
    }
    for (const [x, z] of list) for (const q of [1, -1]) blocks.add([x - 0.2, z - 0.2 * q], [x + 0.2, z + 0.2 * q], y(x, z) + 2);
  });
}
const SCOPES = [[155.6, 317.5], [171.3, 306.0], [229.6, 271.6]];
function telescopes(group, y, blocks) {
  const blue = lin([40, 96, 168]), grey = lin([90, 96, 100]), c = (g, t) => { const f = bare(g); f.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: f.attributes.position.count }, () => t).flat(), 3)); return f; };
  const g = mergeGeometries([c(new THREE.CylinderGeometry(0.075, 0.1, 1.15, 12).translate(0, 0.575, 0), grey), c(new THREE.CylinderGeometry(0.2, 0.12, 0.09, 14).translate(0, 1.18, 0), grey), c(new THREE.CylinderGeometry(0.045, 0.06, 0.5, 12).rotateX(1.35).translate(0, 1.42, 0.05), blue), c(new THREE.BoxGeometry(0.13, 0.18, 0.16).translate(0, 1.33, 0), blue)]);
  const at = SCOPES.map(([x, z]) => new THREE.Matrix4().makeRotationY(0.55).setPosition(x, y(x, z), z)), m = instances(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), at); m.castShadow = true; group.add(m);
  for (const [x, z] of SCOPES) blocks.add([x - 0.1, z], [x + 0.1, z], y(x, z) + 1.2);
}

// ---------------------------------------------------------------- palms
const DWARF = [[193.2, 275.6, 1.5, 1.35, 0.5, 0.1], [194.4, 274.2, 2.3, 1.45, 0.2, -0.3], [195.6, 275.1, 1.1, 1.2, 0.3, 0.4], [192.4, 274.3, 1.9, 1.3, -0.5, -0.2], [194.1, 276.3, 0.5, 1.0, 0, 0.3], [199.2, 283.4, 1.9, 1.5, 0.2, 0], [200.6, 284.0, 2.7, 1.5, 0.4, 0.2], [198.6, 284.9, 1.2, 1.3, -0.4, 0.3], [199.9, 282.2, 0.8, 1.2, 0.1, -0.3]];
function palms(s, pairs, y, blocks) {
  const tiles = new Map();
  s.palms.forEach(([x, z, h]) => {
    // The laser gives the top of the feathers; the heart lies about two thirds of their length under it.
    const foot = inside(s.paved, x, z) ? y(x, z) : s.under(x, z), size = h > 9 ? 3.35 : 2.9, key = `${Math.floor(x / 18)},${Math.floor(z / 18)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push({ at: [x, foot, z], stem: Math.max(1.6, h - size * 0.66), size, girth: h > 9 ? 1.08 : 1.22, lean: [Math.sin(x * 7) * 0.18, Math.cos(z * 5) * 0.18] });
    for (const q of [1, -1]) blocks.add([x - 0.32, z - 0.32 * q], [x + 0.32, z + 0.32 * q], foot + 3);
  });
  let n = 50; for (const list of tiles.values()) pairs.add(...raisePalms('phoenix', list, n++), 16);
  pairs.add(...raisePalms('chamaerops', DWARF.map(([x, z, stem, size, a, b]) => ({ at: [x, y(x, z) + 0.1, z], stem, size, girth: 0.75, lean: [a, b] })), 5), 18);
}

// ---------------------------------------------------------------- walls, beds, steps
class Wall extends Front { constructor(yard, a, b, fine) { super(yard, a, b, 0, fine); } }
export class Site {
  constructor(fine) { this.fine = fine; this.yard = new Yard(); this.words = []; this.f = this.front([0, 0], [1, 0]); }
  front(a, b) { return new Wall(this.yard, a, b, this.fine); }
}

/** A bench of planks: `d` is the side it is sat on from, its size the scale of its depth. */
export const bench = (k, g, x, h, d) => { for (const u of k.fine ? [-0.9, 0, 0.9] : []) g.box(x + u - 0.04, x + u + 0.04, h, h + 0.4, Math.min(d * 0.08, d * 0.44), Math.max(d * 0.08, d * 0.44), S.wood, 'tb'); if (!k.fine) { g.box(x - 1.2, x + 1.2, h + 0.1, h + 0.44, Math.min(d * 0.1, d * 0.5), Math.max(d * 0.1, d * 0.5), S.wood, 'b'); g.box(x - 1.2, x + 1.2, h + 0.44, h + 0.86, Math.min(d * 0.05, d * 0.1), Math.max(d * 0.05, d * 0.1), S.wood, 'b'); return; } for (let i = 0; i < 4; i++) g.box(x - 1.2, x + 1.2, h + 0.4, h + 0.445, Math.min(d * (0.1 + i * 0.105), d * (0.19 + i * 0.105)), Math.max(d * (0.1 + i * 0.105), d * (0.19 + i * 0.105)), S.wood, 'lr'); for (let i = 0; i < 3; i++) g.box(x - 1.2, x + 1.2, h + 0.5 + i * 0.125, h + 0.6 + i * 0.125, Math.min(d * 0.06, d * 0.1), Math.max(d * 0.06, d * 0.1), S.wood, 'lr'); };

function beds(k, s, y, blocks) {
  const middle = (r) => [0, 1].map((i) => r.reduce((n, p) => n + p[i], 0) / r.length);
  const curb = (r, high, wide, skin, soil, open = false) => r.forEach((a, i) => {
    if (open && i === r.length - 1) return;
    const b = r[(i + 1) % r.length], c = middle(r), g0 = k.front(a, b), side = (c[0] - a[0]) * g0.O[0] + (c[1] - a[1]) * g0.O[1] > 0 ? 1 : -1, n = Math.max(1, Math.round(g0.len / (k.fine ? 2.4 : 9)));
    for (let j = 0; j < n; j++) {
      const at = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], p = at(j / n), q = at((j + 1) / n), g = k.front(p, q), h0 = y(...p), h1 = y(...q), e = k.fine ? 0.003 : 0, P = (x, h, o) => [x ? g.len - e : e, (x ? h1 : h0) + h, o * side], w = 0.03;
      g.quad(P(0, -0.2, 0), P(1, -0.2, 0), P(1, high - 0.06, 0), P(0, high - 0.06, 0), skin, [0, 0, -side]); g.quad(P(0, high - 0.06, -w), P(1, high - 0.06, -w), P(1, high, -w), P(0, high, -w), skin, [0, 0, -side]);
      g.quad(P(0, high, -w), P(1, high, -w), P(1, high, wide), P(0, high, wide), skin, [0, 1, 0]); g.quad(P(0, soil - 0.1, wide), P(1, soil - 0.1, wide), P(1, high, wide), P(0, high, wide), skin, [0, 0, side]);
    }
    if (k.fine) blocks?.add(a, b, Math.max(y(...a), y(...b)) + 0.7);
  });
  for (const r of s.beds) curb(r, 0.42, 0.3, S.rosy, 0.34);
  for (const r of s.lawns) curb(r, 0.2, 0.2, S.kerb, 0.12);
  curb(s.mound, 0.36, 0.22, S.course, 0.3); curb(s.fountain, 0.36, 0.34, S.kerb, 0);
  // the wall by the car park and the gardens of the west: rubble with a coping, as high as the ground it holds
  for (let i = 0; i + 1 < s.west.length; i++) {
    const [a, b] = [s.west[i], s.west[i + 1]], g = k.front(a, b), n = Math.ceil(g.len / (k.fine ? 2.5 : 5)), spot = (f) => { const p = g.world(g.len * f, 0, 0), q = [-1.1, 1.1].map((o) => { const v = g.world(g.len * f, 0, o); return s.at(v[0], v[2]); }); return [y(p[0], p[2]), Math.max(y(p[0], p[2]) + 1.2, Math.max(...q) + 0.35)]; };
    for (let j = 0; j < n; j++) {
      const [h0, t0] = spot(j / n), [h1, t1] = spot((j + 1) / n), x0 = g.len * j / n, x1 = g.len * (j + 1) / n;
      for (const o of [0, -0.4]) g.quad([x0, h0 - 0.5, o], [x1, h1 - 0.5, o], [x1, t1, o], [x0, t0, o], S.wall, [0, 0, o < 0 ? -1 : 1]);
      g.quad([x0, t0, 0.03], [x1, t1, 0.03], [x1, t1, -0.43], [x0, t0, -0.43], S.course, [0, 1, 0]); for (const [o, d] of [[0.03, 1], [-0.43, -1]]) g.quad([x0, t0 - 0.1, o], [x1, t1 - 0.1, o], [x1, t1, o], [x0, t0, o], S.course, [0, 0, d]);
    }
    if (k.fine) blocks?.add(a, b, y(...a) + 1.4);
  }
  // benches along the beds, backs to the lawn
  s.beds.forEach((r, i) => { const [a, b] = i < 3 ? [r[3], r[2]] : [r[0], r[1]], g = k.front(a, b), c = middle(r), out = (c[0] - a[0]) * g.O[0] + (c[1] - a[1]) * g.O[1] > 0 ? -1 : 1; for (let x = 2.6; x < g.len - 1.6; x += 2.95) { const p = g.world(x, 0, 0), h = y(p[0], p[2]) + 0.02; bench(k, g, x, h, out * 0.9); if (k.fine) { const q = g.world(x - 1.2, 0, out * 0.45), w = g.world(x + 1.2, 0, out * 0.45); blocks?.add([q[0], q[2]], [w[0], w[2]], h + 0.8); } } });
  // and one long bench at the back of the beds towards the sea
  s.beds.slice(0, 3).forEach((r) => { const g = k.front(r[0], r[1]), c = middle(r), out = (c[0] - r[0][0]) * g.O[0] + (c[1] - r[0][1]) * g.O[1] > 0 ? -1 : 1; for (let x = 1.6; x < g.len - 1.4; x += 2.42) { const p = g.world(x, 0, out * 0.4); bench(k, g, x, y(p[0], p[2]) + 0.02, out * 0.9); } if (k.fine) { const q = g.world(0.4, 0, out * 0.45), w = g.world(g.len - 0.4, 0, out * 0.45); blocks?.add([q[0], q[2]], [w[0], w[2]], y(...r[0]) + 0.8); } });
  // the two steps up to the rail
  const L = new Line(s.stepline), n = Math.ceil(L.len / (k.fine ? 1.6 : 4)); for (let i = 0; i < n; i++) for (const [o, h0, h1] of [[0, -0.1, 0.16], [-0.36, 0.16, 0.325]]) { const p = L.at(i * L.len / n, -o), q = L.at((i + 1) * L.len / n, -o), g = k.front([p[0], p[1]], [q[0], q[1]]), a = y(p[0], p[1]), b = y(q[0], q[1]), e = k.fine ? 0.003 : 0, P = (x, h, d) => [x ? g.len - e : e, (x ? b : a) + h, d]; g.quad(P(0, h0, 0), P(1, h0, 0), P(1, h1, 0), P(0, h1, 0), S.step, [0, 0, -1]); g.quad(P(0, h1, 0), P(1, h1, 0), P(1, h1, 0.4), P(0, h1, 0.4), S.step, [0, 1, 0]); }
}

/** Stairs, landings and the sundial below the north end. Heights from the laser: 44.7, eight steps, 42.7, three steps, 42.4. */
function sundial(k, blocks) {
  const flat = (ring, h, skin) => { for (const t of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) k.f.tri(...t.map((i) => [ring[i][0], h, ring[i][1]]), skin, [0, 1, 0]); };
  const g = k.front([246.3, 255.0], [249.4, 255.4]), T = 44.72;
  for (let i = 0; i < 12; i++) g.box(0, g.len, 41.5, T - (i + 1) * 0.165, 3.35 - (i + 1) * 0.29, 3.35 - i * 0.29, S.step), g.quad([0, 41.5, 3.35 - (i + 1) * 0.29], [g.len, 41.5, 3.35 - (i + 1) * 0.29], [g.len, T - (i + 1) * 0.165, 3.35 - (i + 1) * 0.29], [0, T - (i + 1) * 0.165, 3.35 - (i + 1) * 0.29], S.step, [0, 0, -1]);
  flat([[245.7, 255.2], [249.5, 255.6], [251.6, 251.2], [250.2, 249.6], [246.3, 249.6]], 42.74, S.slab); flat([[246.2, 250], [250.4, 250], [250.6, 246.9], [246.6, 246.7]], 42.42, S.slab);
  const c = [251.0, 252.6], R = 2.35, n = k.fine ? 22 : 10, a0 = -1.5, a1 = 1.75, P = (i, r) => { const a = a0 + (a1 - a0) * i / n; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; };
  flat([[249.4, 255.2], ...Array.from({ length: n + 1 }, (_, i) => P(n - i, R)), [249.6, 249.6]], 42.75, S.slab);
  const arc = (r0, r1, h0, h1, skin, face) => { for (let i = 0; i < n; i++) { const [p, q, u, v] = [P(i, r0), P(i + 1, r0), P(i, r1), P(i + 1, r1)], w = k.front(p, q), z = k.front(u, v); w.quad([0, h0, 0], [w.len, h0, 0], [w.len, h1, 0], [0, h1, 0], face, [0, 0, 1]); z.quad([0, 38.2, 0], [z.len, 38.2, 0], [z.len, h1, 0], [0, h1, 0], face, [0, 0, -1]); k.f.quad([p[0], h1, p[1]], [q[0], h1, q[1]], [v[0], h1, v[1]], [u[0], h1, u[1]], skin, [0, 1, 0]); } };
  arc(R, R + 0.42, 42.7, 43.55, S.course, S.wall); arc(R - 0.45, R, 42.7, 43.16, S.slab, S.wall);
  const disc = (r, h0, h1, skin) => { const m = k.fine ? 28 : 10; for (let i = 0; i < m; i++) { const q = (j) => [c[0] + Math.cos(j / m * TAU) * r, c[1] + Math.sin(j / m * TAU) * r], [a, b] = [q(i), q(i + 1)], hint = [a[0] - c[0], 0, a[1] - c[1]]; k.f.quad([a[0], h0, a[1]], [b[0], h0, b[1]], [b[0], h1, b[1]], [a[0], h1, a[1]], skin, hint); k.f.tri([a[0], h1, a[1]], [b[0], h1, b[1]], [c[0], h1, c[1]], skin, [0, 1, 0]); } };
  disc(0.36, 42.7, 43.38, S.wall); disc(0.62, 43.38, 43.56, S.rock); if (k.fine) k.f.tri([c[0], 43.56, c[1] - 0.05], [c[0], 43.56, c[1] + 0.27], [c[0], 43.74, c[1] - 0.05], S.dark, [1, 0, 0]);
  if (k.fine) { for (let i = 0; i < n; i += 2) blocks?.add(P(i, R), P(Math.min(n, i + 2), R), 43.5); }
}

/** The head of the Baixada del Toro: flights beside each other with landings between, down to the ramp of the car park. Its foot is measured, the landings are the map's. */
function toro(k, blocks) {
  const g = k.front([142.3, 317.6], [148.8, 323.7]), top = 41.98, flights = [[0, 9], [4.2, 9], [8.4, 5]]; let y = top, last = 0;
  for (const [o, n] of flights) { g.box(0, g.len, y - 2.2, y, last - 0.02, o + 0.02, S.step); for (let i = 0; i < n; i++) { y -= 0.16; g.box(0, g.len, y - 1.8, y, o + i * 0.33, o + (i + 1) * 0.33, S.step); } last = o + n * 0.33; }
  for (const x of [0, g.len]) { let h = top; const P = (o, q) => g.world(x, q, o); for (const [o0, o1, d] of [[0, 3, 1.44], [3, 4.2, 0], [4.2, 7.2, 1.44], [7.2, 8.4, 0], [8.4, 10, 0.8]]) { const w = k.front([P(o0, 0)[0], P(o0, 0)[2]], [P(o1, 0)[0], P(o1, 0)[2]]), a = h, b = h - d; for (const [o, n] of [[0.15, 1], [-0.15, -1]]) w.quad([0, a - 3, o], [w.len, b - 3, o], [w.len, b + 0.5, o], [0, a + 0.5, o], S.course, [0, 0, n]); w.quad([0, a + 0.5, 0.15], [w.len, b + 0.5, 0.15], [w.len, b + 0.5, -0.15], [0, a + 0.5, -0.15], S.course, [0, 1, 0]); h = b; } if (k.fine) { const a = P(0, 0), b = P(10, 0); blocks?.add([a[0], a[2]], [b[0], b[2]], 43); } }
}

/** A band of rubble under the landings, so that no ground shows through. */
function under(k) { { const g = k.front([246.05, 258.6], [247.15, 246.4]); g.quad([0, 41.5, 0.1], [g.len, 41.5, 0.1], [g.len, 44.75, 0.1], [0, 44.72, 0.1], S.wall, [0, 0, 1]); g.quad([0, 41.5, -0.1], [g.len, 41.5, -0.1], [g.len, 44.75, -0.1], [0, 44.72, -0.1], S.wall, [0, 0, -1]); } for (const [a, b] of [[[249.5, 262.4], [249.5, 255.5]], [[250.6, 246.9], [247.4, 246.3]]]) { const g = k.front(a, b); for (const [o, n] of [[0, 1], [-0.35, -1]]) g.quad([0, 38, o], [g.len, 38, o], [g.len, 43.3, o], [0, 43.3, o], S.wall, [0, 0, n]); g.quad([0, 43.3, 0], [g.len, 43.3, 0], [g.len, 43.3, -0.35], [0, 43.3, -0.35], S.course, [0, 1, 0]); } }

/** The garden five metres over the walk: walls of golden rubble with a balustrade, the terrace with its pools, the house with the tiled roof in the dell. */
function garden(k, s, y, blocks) {
  for (const [line, rail] of [[s.rubble, 4], [s.rubble2, 0]]) for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], g = k.front(a, b), high = (x) => { const f = Math.min(1, Math.max(0, x / g.len)); return Math.max(...[1.6, -1.6].map((o) => { const p = g.world(g.len * (0.12 + f * 0.76), 0, o); return s.at(p[0], p[2]); })); }, low = 43.6, n = Math.max(1, Math.round(g.len / 4)), top = Math.max(high(0), high(g.len));
    for (const [o, d] of [[0.02, 1], [-0.42, -1]]) for (let j = 0; j < n; j++) g.quad([g.len * j / n, low, o], [g.len * (j + 1) / n, low, o], [g.len * (j + 1) / n, top, o], [g.len * j / n, top, o], S.golden, [0, 0, d]);
    g.box(0, g.len, top, top + 0.16, -0.5, 0.1, S.course, 'b'); g.quad([0, top + 0.16, -0.5], [g.len, top + 0.16, -0.5], [g.len, top, -0.5], [0, top, -0.5], S.course, [0, 0, -1]);
    if (i < rail) { g.box(0, g.len, top + 0.86, top + 1.0, -0.34, -0.06, S.course); const m = Math.max(1, Math.round(g.len / 2.6)); for (let j = 0; j <= m; j++) g.box(g.len * j / m - 0.17, g.len * j / m + 0.17, top + 0.16, top + 0.9, -0.36, -0.04, S.course, 'b'); if (k.fine) for (let j = 0; j < m; j++) for (let q = 1; q < 9; q++) { const x = g.len * (j + q / 9) / m; for (const [h0, h1, r] of [[0.16, 0.3, 0.055], [0.3, 0.55, 0.085], [0.55, 0.86, 0.045]]) g.box(x - r, x + r, top + h0, top + h1, -0.2 - r, -0.2 + r, S.course, 'tb'); } else g.box(0, g.len, top + 0.2, top + 0.86, -0.24, -0.16, S.course, 'tb'); }
    if (k.fine) blocks?.add(a, b, 60);
  }
  const T = s.terrace, H = 51.2; T.forEach((a, i) => { const b = T[(i + 1) % T.length], g = k.front(a, b); if (i > 9 && i < 18) for (const [o, d] of [[0, 1], [-0.22, -1]]) g.quad([0, H - 2.4, o], [g.len, H - 2.4, o], [g.len, H + 0.95, o], [0, H + 0.95, o], S.white, [0, 0, d]); if (i > 9 && i < 18) g.quad([0, H + 0.95, 0], [g.len, H + 0.95, 0], [g.len, H + 0.95, -0.22], [0, H + 0.95, -0.22], S.white, [0, 1, 0]); });
  const rim = (r, w) => r.forEach((a, i) => { const b = r[(i + 1) % r.length], g = k.front(a, b); g.box(-w, g.len + w, H, H + 0.09, -w / 2, w / 2, S.white, 'b'); }); rim(POOL, 0.45); rim(PADDLE, 0.3);
  for (const [cx, cz, r] of [[168.5, 222.4, 2.1], [174.8, 231.8, 2.2]]) { const n = k.fine ? 16 : 8; for (let i = 0; i < n; i++) { const q = (j) => [cx + Math.cos(-j / n * TAU) * r, cz + Math.sin(-j / n * TAU) * r]; k.front(q(i), q(i + 1)).box(0, 2 * r * Math.sin(Math.PI / n), H, H + 0.5, -0.12, 0.12, S.white, 'b'); } }
  if (k.fine) for (const [x, z, t] of [[184, 206.5, 0.5], [185.4, 207.4, 0.5], [189, 209.6, 0.6], [190.2, 210.6, 0.6], [174.5, 210.8, -1.1], [174.2, 212, -1.1], [175.4, 220.4, 0.5], [176.4, 221.2, 0.5], [189.3, 220.8, 0.55], [190.4, 221.4, 0.55]]) { const c = Math.cos(t), d = Math.sin(t), g = k.front([x - d * 0.95, z - c * 0.95], [x + d * 0.95, z + c * 0.95]); g.box(0, 1.35, H + 0.26, H + 0.32, -0.32, 0.32, S.white); g.quad([1.35, H + 0.3, -0.32], [1.35, H + 0.3, 0.32], [1.9, H + 0.75, 0.32], [1.9, H + 0.75, -0.32], S.white, [-1, 1, 0]); }
  const h = k.front([192.4, 228.4], [199.0, 223.6]), E = 48.3, R = 49.9, D = 5.4; h.box(0, h.len, 45, E, 0, D, S.plain); for (const [o, q] of [[-0.35, -1], [D + 0.35, 1]]) h.quad([-0.4, E - 0.1, o], [h.len + 0.4, E - 0.1, o], [h.len + 0.4, R, D / 2], [-0.4, R, D / 2], S.tile, [0, 1, q]); for (const x of [0, h.len]) h.tri([x, E, 0], [x, E, D], [x, R - 0.1, D / 2], S.plain, [x ? 1 : -1, 0, 0]);
}
const POOL = [[180.2, 209.8], [188.9, 215.4], [185.2, 222.0], [176.3, 216.0]], PADDLE = Array.from({ length: 12 }, (_, i) => { const a = -i / 12 * TAU, u = Math.cos(a) * 2, v = Math.sin(a) * 1.25; return [168.6 + u * 0.52 - v * 0.85, 207 - u * 0.85 - v * 0.52]; });

export function makeBalco(data, ground, blocks, terrain, materials) {
  const s = data.site, group = new THREE.Group(), pairs = new Pairs(group), up = (x, z) => s.over(x, z), rail = new Line(s.rail), east = new Line(s.east), rise = (x) => (x < 181 ? s.rise : x < 188 ? s.rise * (188 - x) / 7 : 0);
  group.name = 'balco';
  // the ends of the lift go over into the slope of the square
  const edge = (x, z) => up(x, z) + rise(x);
  const foot = up(165, 296) - 0.02, site = (make, reach) => {
    const [N, F] = [true, false].map((fine) => {
      const k = new Site(fine); make(k, fine ? blocks : null);
      const g = k.yard.build(materials, null);
      if (k.words.length) {
        const reliefs = k.words.map(w => ornament(...w));
        g.add(...reliefs);
        group.userData.approach = renderer => onApproach(renderer, CENTRE, 72,
          reliefs.flatMap(side => side.children.flatMap(({ material }) => [material.map, material.bumpMap])));
      }
      return g;
    });
    pairs.add(N, F, reach);
  };
  site((k) => monument({ f: k.f, fine: k.fine, front: k.front.bind(k), words: k.words }, foot), 30);
  site((k, b) => beds(k, s, up, b), 34); site((k, b) => { sundial(k, b); under(k); }, 25); site((k, b) => toro(k, b), 25); site((k, b) => garden(k, s, up, b), 25);
  const kerbs = new Yard();
  railing([{ p: s.rail.slice(1) }, { p: s.east }, { p: [[249.2, 262.3], [249.4, 257.2]], kerb: false }, { p: [[246.2, 258.4], [247.2, 246.6]] }], pairs, blocks, edge, { front: (a, b) => new Wall(kerbs, a, b, true) });
  group.add(kerbs.build(materials, null));
  // The stairs of the Baixada del Toro are not ridden: nor is the gap between them and the first post.
  blocks.add([142.2, 317.4], [149.2, 324.1], 999); blocks.add([149.2, 324.1], s.rail[1], 999);
  // monument, rider kept off the steps
  const ring = s.mound; ring.forEach((a, i) => blocks.add(a, ring[(i + 1) % ring.length], foot + 1));
  const statue = (n) => { const m = new THREE.Mesh(s.shapes[n], bronze({ tone: [66, 86, 76], green: 0.6, worn: 0.15 })); m.position.set(CENTRE[0], foot + HIGH(9.18) + 0.12, CENTRE[1]); m.rotation.y = TURN + 0.12; return m; };
  pairs.add(finely(statue('admiral'), 'admiral', 22), statue('admiral_far'), 22);
  const marble = new THREE.MeshStandardMaterial({ color: new THREE.Color(...lin([226, 216, 198])), roughness: 0.7 }), boy = new THREE.Mesh(s.shapes.gooseboy, marble), [bx, bz] = [187.1, 284.7], by = up(bx, bz); boy.position.set(bx, by + 0.42, bz); boy.rotation.y = 0.55; pairs.add(boy, null, 70);
  const water = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(s.fountain.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, by + 0.24, 0), new THREE.MeshStandardMaterial({ color: 0x5d7a72, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86 })); group.add(water);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.4, 0.75).translate(bx, by + 0.18, bz), marble); group.add(plinth);
  // under the edge
  const below = [], skin = cliffMaterial(), built = (q) => (q < 12 ? 11 : q < 32 ? 11 - (q - 12) * 0.3 : q < 60 ? 5 - (q - 32) * 0.12 : 1.5 + Math.sin(q) * 0.4);
  for (const g of [cliff(rail, s.faces.rail, edge, s.under, built), cliff(east, s.faces.east, up, s.under, () => 99)]) { const m = new THREE.Mesh(g, skin); m.castShadow = m.receiveShadow = true; group.add(m); below.push(m); }
  // Nobody sees the ground under the paving. Under the edge the low level is drawn, up to and under the wall; the high one ends with the paving.
  const known = new Map(), paved = (i, j) => { const k = (j + 1) * (s.nx + 2) + i + 1; if (!known.has(k)) known.set(k, inside(s.paved, s.x0 + i * s.step, s.z0 + j * s.step)); return known.get(k); }, dry = (i, j) => paved(i - 1, j - 1) && paved(i + 1, j - 1) && paved(i + 1, j + 1) && paved(i - 1, j + 1), corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
  const level = (i, j) => (corners.every(([a, b]) => dry(i + a, j + b)) ? null : corners.some(([a, b]) => { const q = (j + b) * s.nx + i + a; return Math.abs(s.h[q] - s.low[q]) > 0.5; }) && !inside(s.paved, s.x0 + (i + 0.5) * s.step, s.z0 + (j + 0.5) * s.step) ? 1 : 0);
  group.add(gridMesh(s, ground, [s.h, s.low], level, coverMaterial(terrain, s.kinds, s)));
  const pool = new THREE.MeshStandardMaterial({ color: 0x2fa6b4, roughness: 0.12, metalness: 0.05 }); for (const r of [POOL, PADDLE]) group.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, 51.25, 0), pool));
  group.add(makeSeafront(data.shore, data.city, ground, blocks, terrain, pairs));
  lamps(group, (x, z) => ground.top(x, z), blocks, [LAMPS1, LAMPS2], pairs); telescopes(group, (x, z) => ground.top(x, z), blocks); palms(s, pairs, up, blocks);
  // planting: the bed of the monument as in 2022, shrubs of the lawns, oleander and ivy under the walls
  const list = [], rnd = random(1304), put = (kind, x, z, w, h) => list.push([kind, x, z, rnd() * TAU, w, h]), mid = CENTRE;
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 5.0 + rnd() * 3.4, x = mid[0] + Math.cos(a) * r, z = mid[1] + Math.sin(a) * r, c = Math.cos(TURN), q = Math.sin(TURN), u = (x - mid[0]) * c - (z - mid[1]) * q, v = (x - mid[0]) * q + (z - mid[1]) * c; if (Math.max(Math.abs(u), Math.abs(v)) < 4.45 || !inside(s.mound.map(([X, Z]) => [mid[0] + (X - mid[0]) * 0.93, mid[1] + (Z - mid[1]) * 0.93]), x, z)) continue; const k = ['low', 'flax', 'low', 'grey', 'low', 'copper', 'bronze'][Math.floor(rnd() * 7)]; if (k === 'copper' && i % 3) continue; put(k, x, z, k === 'flax' ? 0.75 : 0.62, k === 'flax' ? 0.85 : 0.62); }
  for (const r of s.lawns) { const c = [0, 1].map((i) => r.reduce((n, p) => n + p[i], 0) / 4); for (let i = 0; i < 7; i++) put(i < 3 ? 'flax' : 'green', c[0] + (rnd() - 0.5) * 3, c[1] + (rnd() - 0.5) * 3, 1, 1.15); }
  const bush = makePlants(list, [], { top: (x, z) => up(x, z) + (inside(s.mound, x, z) ? 0.3 : 0.12), at: up }, { tile: 9, reach: 7 }); group.add(bush);
  // Marigolds in a band behind the kerb; oleanders, scrub and dry tufts below and on the ledges of the rock
  const bloom = leafy(painted(256, 256, (k, q) => { for (let i = 0; i < 190; i++) { const a = q() * TAU, o = 112 * q() ** 0.6; k.fillStyle = `hsl(${88 + q() * 16} 34% ${20 + q() * 14}%)`; k.beginPath(); k.ellipse(128 + Math.cos(a) * o, 128 + Math.sin(a) * o, 13, 5, a, 0, 7); k.fill(); } for (let i = 0; i < 34; i++) { const a = q() * TAU, o = 100 * q() ** 0.55, x = 128 + Math.cos(a) * o, y = 128 + Math.sin(a) * o, h = q() < 0.6 ? 46 : 28; for (let j = 0; j < 9; j++) { k.fillStyle = `hsl(${h} 92% ${50 + (j % 2) * 9}%)`; k.beginPath(); k.ellipse(x + Math.cos(j * 0.7) * 6, y + Math.sin(j * 0.7) * 6, 6.5, 4, j * 0.7, 0, 7); k.fill(); } k.fillStyle = `hsl(${h - 10} 90% 40%)`; k.beginPath(); k.arc(x, y, 3.6, 0, 7); k.fill(); } }, 21), 256, 0.25);
  const strew = (list, material, cards, seed) => { const o = new THREE.InstancedMesh(bushShape(seed, cards), material, list.length), c = new THREE.Color(); list.forEach(([x, y, z, w, h, t = [1, 1, 1]], i) => { o.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rnd() * TAU), new THREE.Vector3(w, h, w))); o.setColorAt(i, c.setRGB(...t)); }); o.computeBoundingSphere(); o.computeBoundingBox(); o.receiveShadow = true; group.add(o); return o; };
  const flowers = []; s.mound.forEach((a, i) => { const b = s.mound[(i + 1) % s.mound.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let q = 0.3; q < l; q += 0.42) for (const o of [0.09, 0.16, 0.225]) { const x = a[0] + (b[0] - a[0]) * q / l, z = a[1] + (b[1] - a[1]) * q / l, f = o + (rnd() - 0.5) * 0.03, X = x + (mid[0] - x) * f, Z = z + (mid[1] - z) * f; flowers.push([X, up(X, Z) + 0.28, Z, 0.42 + rnd() * 0.1, 0.4 + rnd() * 0.12]); } }); strew(flowers, bloom, 6, 4);
  const thicket = [], GREEN = [1.25, 1.2, 0.95], DRY = [2.3, 1.8, 1.15], GREY = [1.55, 1.55, 1.35], IVY = [0.8, 0.95, 0.7];
  for (let q = 62; q < rail.len; q += 0.9) for (let i = 0; i < 3; i++) { const [x, z] = rail.at(q, 1.6 + rnd() * 9); thicket.push([x, s.under(x, z) - 0.15, z, 1.4 + rnd() * 1.3, 1.6 + rnd() * 1.6, rnd() < 0.7 ? GREEN : GREY]); }
  // At the foot, in clumps with gaps between them
  for (const [a, b] of [[4, 11], [15, 19], [26, 37], [44, 47], [52, 61]]) for (let q = a; q < b; q += 0.8) { const [x, z] = rail.at(q, 4.6 + rnd() * 3), k = 0.8 + 1.3 * Math.sin((q - a) / (b - a) * Math.PI) * rnd(); thicket.push([x, s.under(x, z) - 0.15, z, k, k * 1.15, rnd() < 0.75 ? GREEN : GREY]); }
  /** On the face itself: a spot `q` along the rail and `d` under it. */
  const cling = (q, d, w, h, tone) => { const i = Math.min(s.faces.rail.length - 1, Math.max(0, Math.round(q * 2))), [x0, z0] = rail.at(q), y = edge(x0, z0) - 0.12 - d, o = Math.max(0.3, s.faces.rail[i][Math.min(51, Math.round(d * 2))] + rockAt(q, y).out), [x, z] = rail.at(q, o - 0.1); if (y > s.under(x, z) + 0.2) thicket.push([x, y - 0.1, z, w, h, tone]); };
  // dry grass on the ledge where the masonry ends, only in stretches of it
  for (const [a, b, n] of [[17, 22, 16], [30, 39, 46], [46, 50, 14]]) for (let i = 0; i < n; i++) { const q = a + (b - a) * rnd(); cling(q, built(q) + 0.35 + rnd() * rnd() * 1.4, 0.3 + rnd() * 0.35, 0.35 + rnd() * 0.4, rnd() < 0.8 ? DRY : GREY); }
  // ivy that hangs down damp clefts in strands of unequal length, bare rock between them
  for (const [q0, top, low, wide, n] of [[25.5, 9.5, 21, 2.6, 85], [41.5, 12.5, 22, 1.7, 48], [56, 6, 15, 1.4, 34]]) for (let i = 0; i < n; i++) { const strand = Math.floor(rnd() * 5), from = top + (low - top) * 0.55 * dice(strand, q0), f = rnd(), d = from + (low * (0.8 + 0.2 * dice(strand, q0 + 3)) - from) * f, q = q0 + (strand - 2) * wide * 0.55 + Math.sin(d * 0.8 + strand * 2.1) * 0.6 + (rnd() + rnd() - 1) * 0.55; if (swell(q * 0.9, d * 0.5) < 0.3) continue; cling(q, d, 0.6 + rnd() * 0.75, 0.75 + rnd() * 0.8, rnd() < 0.85 ? IVY : GREEN); }
  // and a few bushes that found a crack, alone or two together
  for (const [q, d, k] of [[13.5, 13.2, 0.9], [14.1, 13.6, 0.6], [20.5, 11.5, 0.5], [33.5, 9.8, 1.1], [34.3, 10.1, 0.7], [36.8, 15.4, 0.55], [47.2, 8.2, 0.85], [52.5, 5.1, 0.7], [53.1, 5.4, 1.0]]) cling(q, d, k, k, GREEN);
  strew(thicket, bushLeaf(), 7, 2);
  group.userData.update = (camera) => { const p = camera.position, over = inside(s.paved, p.x, p.z) && p.y > up(p.x, p.z) && p.y < up(p.x, p.z) + 6; for (const m of below) m.userData.off = over; bush.userData.update(camera); pairs.update(camera); return false; };
  return group;
}
