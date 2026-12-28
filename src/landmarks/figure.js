import * as THREE from 'three';
import { NOISE } from '../city/ground.js';

/**
 * Figures for statues. A figure is a list of soft volumes (limbs, ellipsoids, folds) that melt into each other like clay;
 * `sculpt` lays one skin over all of them. Metres, y up; a figure stands on y = 0, looks towards +z, and its LEFT hand is at +x.
 *
 *   const parts = person({ lWrist: [0.5, 1.6, 0.2] }, { dress: 'clothed', scale: 1.4 });   // joints one wants elsewhere, the rest stands at ease
 *   const g = carve(parts, 0.025);            // one geometry; the second number is the size of its facets: body 0.02-0.035, far version 0.07
 *   const m = new THREE.Mesh(g, bronze());    // or any material: the geometry has position, normal and `hollow` (0 deep in a fold, 1 open)
 *
 * Joints (life size, a man of 1.75 m, before `scale`): pelvis, waist, chest, neck, head, lShoulder, lElbow, lWrist, lTip, lHip, lKnee, lAnkle, lToe
 *   and the same with r. Left out, an elbow or a knee is found from its two ends; `lPole`/`rPole` (arms) and `lBend`/`rBend` (legs) say to which side it bends.
 *   `lPalm`/`rPalm`: where the inside of the hand looks; `lHand`/`rHand`: its shape when the two differ.
 *   `look` is the direction of the face, `crown` the top of the head. `standing()` returns the joints at ease, to start from.
 * Options: dress 'nude' | 'clothed' (shirt, sash, trousers) | 'robe' (long gown with folds, for saints); sex 'man' | 'woman'; hair 'short' | 'long' | 'tail' | 'bald' | 'cap';
 *   'casteller' is a dress too (shirt with rolled sleeves, broad sash, wide trousers), hair 'kerchief' goes with it, 'fringe' is a woman's; face: 'fine' for one seen close by; crisp (0 to 1) cuts the muscles deeper;
 *   loose (wide trousers, with 'clothed'); wrinkles (1); beard; head (1, its size); hands 'open' | 'fist' | 'none'; build (1, thicker or thinner); scale; at [x, y, z] and turn (about y), applied last; without: ['legs', 'head'].
 * Own volumes: tube(points, radii, side) for anything long, limb(a, b, ra, rb), blob(centre, radii, turn), slab(a, b, side, [half width, half depth], [the same at b]), block(centre, halves, round, turn),
 *   folds(tops, bottoms, r) for hanging cloth; or a thin slab with a `skin` of its own on its part, { shapes, skin: (x, y, z) => metres outwards }, which looks more like cloth. Give them a `group` of their own so that they do not melt into the figure. Mix: carve([...person(..), { name: 'cloth', shapes }]).
 * Slow: 0.1 to 0.4 s a figure at 0.022 (17,000 triangles), about 0.05 s at 0.05. For more than one or two bake them beforehand as `scripts/landmarks/monuments.mjs` does
 * (it runs in node; `pack` and `unpack` below), and repeat a few poses with InstancedMesh for a crowd.
 */

const V = (p) => new THREE.Vector3(...p), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vec = { sub, add, mix, dot, cross, len, unit };

// ---------------------------------------------------------------- volumes
// All are one kind: a stretch from a to b with an elliptic section; w along `side`, d across it. `k`: how softly it melts into the rest of its group.
/** Square axes from the way a stretch runs and roughly to which side it is wide. */
function frame(way, side) {
  const t = len(way) > 1e-6 ? unit(way) : [0, 1, 0];
  let s = add(side, t, -dot(side, t));
  if (len(s) < 1e-3) s = Math.abs(t[0]) < 0.8 ? add([1, 0, 0], t, -t[0]) : add([0, 0, 1], t, -t[2]);
  s = unit(s);
  return [s, t, cross(s, t)];
}
export function slab(a, b, side, [wa, da], [wb, db], k = 0.03, extra) { const [s, t, n] = frame(sub(b, a), side); return { a, s, t, n, l: len(sub(b, a)), wa, da, wb, db, k, ...extra }; }
export const limb = (a, b, ra, rb = ra, k = 0.02, extra) => slab(a, b, [1, 0, 0], [ra, ra], [rb, rb], k, extra);
/** An ellipsoid; `axes` [side, up] turn it. */
export function blob(c, [x, y, z], axes = [[1, 0, 0], [0, 1, 0]], k = 0.03, extra) {
  const t = unit(axes[1]), [s, , n] = frame(t, axes[0]);
  return { a: c, s, t, n, l: 0, round: [x, y, z], k, ...extra };
}
/** A box with round edges. */
export function block(c, half, round = 0.03, axes = [[1, 0, 0], [0, 1, 0]], k = 0.03, extra) {
  const t = unit(axes[1]), [s, , n] = frame(t, axes[0]);
  return { a: c, s, t, n, l: 0, box: half.map((h) => h - round), edge: round, k, ...extra };
}
let chains = 0;
/** One long volume through `points`, its half width and half depth (or one radius) given at each; smooth, and without swellings where the pieces meet. */
export function tube(points, radii, side = [1, 0, 0], k = 0.03, extra, fine = 3) {
  const R = radii.map((v) => (Array.isArray(v) ? v : [v, v])), n = points.length, at = (l, i) => l[Math.min(n - 1, Math.max(0, i))], chain = ++chains, P = [], Q = [];
  const spline = (l, i, t) => { const [a, b, c, d] = [-1, 0, 1, 2].map((j) => at(l, i + j)); return b.map((v, j) => v + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + t * (3 * (v - c[j]) + d[j] - a[j])))); };
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < fine; j++) { P.push(spline(points, i, j / fine)); Q.push(spline(R, i, j / fine)); }
  P.push(points[n - 1]); Q.push(R[n - 1]);
  return P.slice(1).map((b, i) => slab(P[i], b, side, Q[i], Q[i + 1], k, { ...extra, chain }));
}
const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Soft noise from 0 to 1, and ridges as cloth throws them. */
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (v) => v * v * (3 - 2 * v), u = e(x - i), v = e(y - j), w = e(z - k), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}
const ridge = (n) => 1 - Math.abs(2 * n - 1) * 2;
/** Wrinkles of worn clothes: long ones down the legs, crumpled above `belt`. */
export const crumple = (deep = 0.008, belt = 0.98, s = 1) => (x, y, z) => { x /= s; y /= s; z /= s; return deep * s * (y < belt ? ridge(noise(x * 21 + y * 3, y * 4.2, z * 21)) * 0.9 + ridge(noise(x * 13, y * 15 + x * 9, z * 13)) * 0.45 : ridge(noise(x * 11 + y * 7, y * 15 - x * 8, z * 11)) + 0.4 * ridge(noise(x * 24, y * 20, z * 24))); };
/** Hanging cloth: a fold from each of `tops` to the same place of `bottoms`, every other one deeper; `wave` lets them swing. */
export function folds(tops, bottoms, r = 0.03, wave = 0.02, k = 0.02, extra) {
  return tops.flatMap((a, i) => {
    const b = bottoms[i], across = unit(sub(tops[Math.min(i + 1, tops.length - 1)], tops[Math.max(i - 1, 0)])), out = cross(across, unit(sub(b, a))), q = r * (i % 2 ? 0.7 : 1.15);
    const p = [0, 0.33, 0.68, 1].map((t, j) => add(add(mix(a, b, t), across, Math.sin(i * 2.4 + j * 1.9) * wave * Math.min(1, j)), out, (i % 2 ? -0.5 : 0.5) * r));
    return [0, 1, 2].map((j) => limb(p[j], p[j + 1], q * (0.85 + j * 0.1), q * (0.95 + j * 0.1), k, extra));
  });
}

function away(s, x, y, z) {
  const px = x - s.a[0], py = y - s.a[1], pz = z - s.a[2];
  const u = px * s.s[0] + py * s.s[1] + pz * s.s[2], v = px * s.t[0] + py * s.t[1] + pz * s.t[2], w = px * s.n[0] + py * s.n[1] + pz * s.n[2];
  if (s.box) {
    const a = Math.abs(u) - s.box[0], b = Math.abs(v) - s.box[1], c = Math.abs(w) - s.box[2];
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - s.edge;
  }
  if (s.flat) { const a = (Math.hypot(u / s.wa, w / s.da) - 1) * Math.min(s.wa, s.da), b = Math.abs(v - s.l / 2) - s.l / 2; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)); }
  let rx, ry, rz, h = v;
  if (s.round) [rx, ry, rz] = s.round;
  else {
    const f = s.l > 0 ? Math.min(1, Math.max(0, v / s.l)) : 0;
    h = v - f * s.l; rx = s.wa + (s.wb - s.wa) * f; rz = s.da + (s.db - s.da) * f; ry = Math.min(rx, rz);
    if (rx === rz) return Math.sqrt(u * u + h * h + w * w) - rx;
  }
  const a = u / rx, b = h / ry, c = w / rz, k0 = Math.sqrt(a * a + b * b + c * c);
  if (k0 < 1e-4) return -Math.min(rx, ry, rz);
  return k0 * (k0 - 1) / Math.sqrt(a * a / (rx * rx) + b * b / (ry * ry) + c * c / (rz * rz));
}

// ---------------------------------------------------------------- skin
const BLOCK = 6;
/** One closed skin round `shapes`; what has different `group`s meets in a crease, `cut: true` takes away. `skin(x, y, z)` moves the surface out, for wrinkles. */
export function sculpt(shapes, cell, skin) {
  const reach = shapes.map((s) => { const e = add(s.a, s.t, s.l), r = s.box ? Math.hypot(...s.box) + s.edge : s.round ? Math.max(...s.round) : Math.max(s.wa, s.da, s.wb, s.db); return { m: mix(s.a, e, 0.5), r: r + s.l / 2, w: r }; });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  shapes.forEach((s, i) => { if (s.cut) return; const e = add(s.a, s.t, s.l), r = reach[i].w; for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], s.a[j] - r, e[j] - r); hi[j] = Math.max(hi[j], s.a[j] + r, e[j] + r); } });
  const n = lo.map((v, j) => Math.ceil((hi[j] - v + 0.04) / cell / BLOCK + 0.7) * BLOCK + 1), o = lo.map((v, j) => v - ((n[j] - 1) * cell - (hi[j] - v)) / 2);
  const names = [...new Set(shapes.map((s) => s.group || ''))], NX = n[0], NXY = n[0] * n[1], val = new Float32Array(NXY * n[2]).fill(1), at = new Int32Array(NXY * n[2]).fill(-1);
  const heap = new Float64Array(names.length), numbers = shapes.map((s) => names.indexOf(s.group || ''));
  const field = (list, x, y, z) => {
    heap.fill(9);
    let d = 9;
    for (let e = 0; e < list.length; e++) {
      const i = list[e], s = shapes[i]; if (s.cut) continue;
      let q = away(s, x, y, z);
      if (s.chain) while (e + 1 < list.length && shapes[list[e + 1]].chain === s.chain) q = Math.min(q, away(shapes[list[++e]], x, y, z));
      const g = numbers[i], p = heap[g], h = Math.max(s.k - Math.abs(p - q), 0); heap[g] = Math.min(p, q) - (h ? h * h / s.k / 4 : 0);
    }
    for (let g = 0; g < heap.length; g++) { const h = Math.max(0.006 - Math.abs(d - heap[g]), 0); d = Math.min(d, heap[g]) - h * h / 0.024; }
    for (const i of list) { const s = shapes[i]; if (!s.cut) continue; const q = -away(s, x, y, z), h = Math.max(s.k - Math.abs(d - q), 0); d = Math.max(d, q) + h * h / s.k / 4; }
    return skin && d < 0.06 ? d - skin(x, y, z) : d;
  };
  const lists = new Map(), half = BLOCK * cell * 0.87, key = (i, j, k) => (i * 1024 + j) * 1024 + k;
  for (let bk = 0; bk < (n[2] - 1) / BLOCK; bk++) for (let bj = 0; bj < (n[1] - 1) / BLOCK; bj++) for (let bi = 0; bi < (n[0] - 1) / BLOCK; bi++) {
    const c = [o[0] + (bi + 0.5) * BLOCK * cell, o[1] + (bj + 0.5) * BLOCK * cell, o[2] + (bk + 0.5) * BLOCK * cell], list = [];
    for (let i = 0; i < shapes.length; i++) { const { m, r } = reach[i], b = half + shapes[i].k + 0.05; if (Math.hypot(c[0] - m[0], c[1] - m[1], c[2] - m[2]) < r + b && away(shapes[i], ...c) < b * 1.6) list.push(i); }
    if (!list.length) continue;
    lists.set(key(bi, bj, bk), list);
    for (let k = 0; k <= BLOCK; k++) for (let j = 0; j <= BLOCK; j++) for (let i = 0; i <= BLOCK; i++) {
      const x = bi * BLOCK + i, y = bj * BLOCK + j, z = bk * BLOCK + k;
      val[x + y * NX + z * NXY] = field(list, o[0] + x * cell, o[1] + y * cell, o[2] + z * cell);
    }
  }
  const pos = [], nor = [], hollow = [], index = [], E = Math.max(0.004, cell * 0.3), corner = [0, 1, NX, NX + 1, NXY, NXY + 1, NXY + NX, NXY + NX + 1];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [id, list] of lists) {
    const bk = id % 1024, bj = Math.floor(id / 1024) % 1024, bi = Math.floor(id / 1048576);
    for (let k = 0; k < BLOCK; k++) for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) {
      const gx = bi * BLOCK + i, gy = bj * BLOCK + j, gz = bk * BLOCK + k, q = gx + gy * NX + gz * NXY;
      let inside = 0;
      for (const c of corner) if (val[q + c] < 0) inside++;
      if (!inside || inside === 8) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [a, b] of EDGES) { const u = val[q + corner[a]], v = val[q + corner[b]]; if (u < 0 === v < 0) continue; const f = u / (u - v), p = (s) => ((a >> s) & 1) + (((b >> s) & 1) - ((a >> s) & 1)) * f; x += p(0); y += p(1); z += p(2); m++; }
      x = o[0] + (gx + x / m) * cell; y = o[1] + (gy + y / m) * cell; z = o[2] + (gz + z / m) * cell;
      let g;
      for (let t = 0; t < 2; t++) {
        const a = field(list, x + E, y - E, z - E), b = field(list, x - E, y - E, z + E), c = field(list, x - E, y + E, z - E), d = field(list, x + E, y + E, z + E);
        g = [(a - b - c + d) / 2, (c + d - a - b) / 2, (b + d - a - c) / 2];
        const l = len(g) || 1; g = g.map((v) => v / l);
        if (t) break;
        const s = Math.max(-cell * 0.6, Math.min(cell * 0.6, field(list, x, y, z) * Math.min(1.5, 2 * E / l)));
        x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
      }
      at[q] = pos.length / 3;
      pos.push(x, y, z); nor.push(...g);
      hollow.push(Math.min(1, Math.max(0, 0.5 * field(list, x + g[0] * 0.03, y + g[1] * 0.03, z + g[2] * 0.03) / 0.03 + 0.5 * field(list, x + g[0] * 0.07, y + g[1] * 0.07, z + g[2] * 0.07) / 0.07)));
    }
  }
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const q = x + y * NX + z * NXY, v = val[q] < 0;
    for (const [step, s, t] of [[1, NX, NXY], [NX, NXY, 1], [NXY, 1, NX]]) {
      if (val[q + step] < 0 === v) continue;
      const a = at[q - s - t], b = at[q - t], c = at[q], d = at[q - s];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (v) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('hollow', new THREE.Float32BufferAttribute(hollow, 1));
  out.setIndex(index);
  return out;
}

/** Is a point well inside a part? For throwing away what other parts hide. */
export const within = (part, p, deep = 0.012) => !part.open && part.shapes.some((s) => !s.cut && away(s, ...p) < -deep) && !part.shapes.some((s) => s.cut && away(s, ...p) < deep);
/** `carve`, but without the faces that lie inside other parts; `hide(p, n)` may name more of them. `apart`: a geometry a part. */
export function shell(parts, cell, { hide, detail = true, apart = false } = {}) {
  const list = parts.filter((p) => p.shapes.length);
  const skins = list.map((part) => {
    const g = sculpt(part.shapes, detail ? cell * (part.fine || 1) : cell, part.skin), P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, gone = new Uint8Array(n), index = [];
    for (let i = 0; i < n; i++) { const p = [P[3 * i], P[3 * i + 1], P[3 * i + 2]]; if (hide?.(p, [N[3 * i], N[3 * i + 1], N[3 * i + 2]]) || list.some((q) => q !== part && within(q, p))) gone[i] = 1; }
    const old = g.index.array; for (let i = 0; i < old.length; i += 3) if (!(gone[old[i]] && gone[old[i + 1]] && gone[old[i + 2]])) index.push(old[i], old[i + 1], old[i + 2]);
    g.setIndex(index); return g;
  });
  return apart ? skins : join(skins);
}

/** The parts of one or more figures as one geometry. A part is { shapes, fine }: with `fine` its facets are that much smaller (heads, hands). */
export function carve(parts, cell, { skin, detail = true } = {}) {
  const list = parts.filter((p) => p.shapes.length).map((p) => sculpt(p.shapes, detail ? cell * (p.fine || 1) : cell, p.skin || skin));
  return join(list);
}
export function join(list) {
  const out = new THREE.BufferGeometry(), index = [];
  let n = 0;
  for (const g of list) { for (const i of g.index.array) index.push(i + n); n += g.attributes.position.count; }
  for (const [name, size] of [['position', 3], ['normal', 3], ['hollow', 1]]) { const all = new Float32Array(n * size); let at = 0; for (const g of list) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(all, size)); }
  out.setIndex(index);
  return out;
}

/** Baked figures: { name: geometry } to one buffer and back. Places to a sixteen-thousandth of the size, normals and `hollow` in bytes. */
/** What comes from `unpack` is in bytes already. */
const bytes = ({ array }, Kind, k) => (array instanceof Kind ? array : Kind.from(array, (v) => Math.round(v * k)));
export function pack(all) {
  const head = {}, chunks = []; let at = 0;
  const put = (a) => { const b = new Uint8Array(Math.ceil(a.byteLength / 4) * 4); b.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); chunks.push(b); at += b.length; return at - b.length; };
  for (const [name, g] of Object.entries(all)) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, o = min.toArray(), k = Math.max(max.x - min.x, max.y - min.y, max.z - min.z) / 65535, p = g.attributes.position, n = p.count;
    head[name] = { n, m: g.index.count, o, k, wide: n > 65535, p: put(Uint16Array.from(p.array, (v, i) => Math.round((v - o[i % 3]) / k))), q: put(bytes(g.attributes.normal, Int8Array, 127)), h: put(bytes(g.attributes.hollow, Uint8Array, 255)), i: put(n > 65535 ? Uint32Array.from(g.index.array) : Uint16Array.from(g.index.array)), ...(g.attributes.uv && { u: put(bytes(g.attributes.uv, Uint16Array, 65535)) }) };
  }
  let text = new TextEncoder().encode(JSON.stringify(head)); const pad = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(32); pad.set(text);
  const out = new Uint8Array(4 + pad.length + at); new DataView(out.buffer).setUint32(0, pad.length, true); out.set(pad, 4);
  let to = 4 + pad.length; for (const c of chunks) { out.set(c, to); to += c.length; }
  return out;
}
export function unpack(buffer) {
  const size = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), from = 4 + size, out = {};
  for (const [name, h] of Object.entries(head)) {
    const g = out[name] = new THREE.BufferGeometry(), raw = new Uint16Array(buffer, from + h.p, h.n * 3), p = new Float32Array(h.n * 3);
    for (let i = 0; i < p.length; i++) p[i] = h.o[i % 3] + raw[i] * h.k;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buffer, from + h.q, h.n * 3), 3, true)); g.setAttribute('hollow', new THREE.BufferAttribute(new Uint8Array(buffer, from + h.h, h.n), 1, true));
    if (h.u !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buffer, from + h.u, h.n * 2), 2, true));
    g.setIndex(new THREE.BufferAttribute(h.wide ? new Uint32Array(buffer, from + h.i, h.m) : new Uint16Array(buffer, from + h.i, h.m), 1));
  }
  return out;
}

// ---------------------------------------------------------------- body
/** The joint between a and c, `l` and `m` the two bones, bent towards `pole`. */
export function bend(a, c, l, m, pole) {
  const way = sub(c, a), d = Math.min(len(way), (l + m) * 0.999), u = unit(way), f = (l * l - m * m + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l * l - f * f));
  return add(add(a, u, f), unit(add(pole, u, -dot(pole, u))), h);
}
export const standing = () => ({
  pelvis: [0, 0.93, 0], waist: [0, 1.08, 0.005], chest: [0, 1.3, 0], neck: [0, 1.47, -0.01], head: [0, 1.635, 0.015], look: [0, 0, 1], crown: [0, 1, 0],
  lShoulder: [0.172, 1.41, -0.01], rShoulder: [-0.172, 1.41, -0.01], lWrist: [0.25, 0.86, 0.06], rWrist: [-0.25, 0.86, 0.06], lPole: [0.3, 0, -1], rPole: [-0.3, 0, -1],
  lHip: [0.09, 0.9, 0], rHip: [-0.09, 0.9, 0], lAnkle: [0.115, 0.075, -0.03], rAnkle: [-0.115, 0.075, -0.03], lBend: [0, 0, 1], rBend: [0, 0, 1],
});

/** A hand on wrist `w` stretched towards `tip`; `palm` is where its inside looks. */
export function hand(w, tip, palm, side, s = 1, shape = 'open', group = 'hand') {
  const t = unit(sub(tip, w)), p = unit(add(palm, t, -dot(palm, t))), a = cross(t, p), S = (v) => v * s, G = { group }, out = [slab(add(w, t, S(-0.03)), add(w, t, S(0.075)), a, [S(0.026), S(0.021)], [S(0.04), S(0.016)], S(0.02), G)];
  const curl = shape === 'fist' ? 1.9 : shape === 'soft' ? 0.75 : 0.28;
  for (let i = 0; i < 4; i++) {
    const across = (i - 1.5) * 0.0195, l = [0.068, 0.078, 0.074, 0.058][i];
    let at = add(add(w, t, S(0.078 - Math.abs(i - 1.3) * 0.004)), a, S(across * 1.02)), ang = curl * 0.35;
    for (let j = 0; j < 2; j++) { const d = add(add([0, 0, 0], t, Math.cos(ang)), p, Math.sin(ang)), to = add(add(at, d, S(l * (j ? 0.5 : 0.55))), a, S(across * 0.12)); out.push(limb(at, to, S(j ? 0.0092 : 0.0105), S(j ? 0.0075 : 0.0092), S(0.006), G)); at = to; ang += curl * 0.75; }
  }
  const root = add(add(w, t, S(0.025)), a, S(-0.03 * side)), mid = add(add(root, t, S(0.035)), add([0, 0, 0], a, -side), S(0.02));
  out.push(limb(root, add(mid, p, S(0.012)), S(0.015), S(0.0115), S(0.015), G), limb(add(mid, p, S(0.012)), add(add(mid, t, S(0.032)), p, S(0.022)), S(0.011), S(0.0085), S(0.006), G));
  return out;
}

/** A head about its middle. */
export function head(c, look, crown, { hair = 'short', beard = false, sex = 'man', s = 1, neck, face } = {}) {
  const [x, y, z0] = frame(crown, cross(crown, look)), z = dot(z0, look) < 0 ? z0.map((v) => -v) : z0, P = (a, b, d) => add(add(add(c, x, a * s), y, b * s), z, d * s), A = [x, y], G = { group: 'head' }, R = (...r) => r.map((v) => v * s), w = sex === 'woman' ? 0.95 : 1, out = [];
  const B = (p, r, k, more) => out.push(blob(P(...p), R(...r), A, k * s, { ...G, ...more })), L = (p, q, a, b, k, more) => out.push(limb(P(...p), P(...q), a * s, b * s, k * s, { ...G, ...more }));
  if (face === 'fine') {   // a straight nose from the brow, lids over the eyes, a firm jaw
    B([0, 0.028, -0.012], [0.074 * w, 0.088, 0.092], 0.01); B([0, -0.028, 0.03], [0.054 * w, 0.082, 0.056], 0.035); B([0, -0.09, 0.052], [0.019 * w, 0.015, 0.018], 0.03);
    for (const e of [-1, 1]) {
      L([e * 0.012, 0.036, 0.077], [e * 0.052, 0.034, 0.055], 0.0105, 0.008, 0.012); B([e * 0.04, -0.022, 0.06], [0.017, 0.02, 0.014], 0.025); L([e * 0.05 * w, -0.048, 0.015], [e * 0.022, -0.085, 0.043], 0.009, 0.009, 0.03);
      B([e * 0.0305, 0.013, 0.085], [0.0185, 0.0105, 0.013], 0.007, { cut: true }); B([e * 0.0295, 0.0115, 0.0665], [0.0145, 0.011, 0.0125], 0.002);
      out.push(...tube([P(e * 0.0135, 0.0125, 0.0765), P(e * 0.029, 0.021, 0.0775), P(e * 0.046, 0.0125, 0.0665)], [0.0026, 0.0034, 0.0026].map((v) => v * s), x, 0.003 * s, G)); L([e * 0.0145, 0.0045, 0.076], [e * 0.045, 0.004, 0.067], 0.0022, 0.0022, 0.004);
      B([e * 0.0095, -0.0255, 0.0855], [0.0062, 0.0055, 0.008], 0.005);
    }
    out.push(...tube([P(0, 0.042, 0.0765), P(0, 0.018, 0.084), P(0, -0.004, 0.0925), P(0, -0.0225, 0.099)], [0.0085, 0.0068, 0.0076, 0.0082].map((v) => v * s), x, 0.007 * s, G));
    B([0, -0.052, 0.072], [0.024, 0.017, 0.011], 0.02); out.push(...tube([P(-0.022, -0.0535, 0.0765), P(-0.007, -0.0485, 0.087), P(0, -0.0495, 0.0875), P(0.007, -0.0485, 0.087), P(0.022, -0.0535, 0.0765)], [0.002, 0.0046, 0.0044, 0.0046, 0.002].map((v) => v * s), y, 0.0025 * s, G));
    out.push(...tube([P(-0.018, -0.0565, 0.0775), P(0, -0.0605, 0.0855), P(0.018, -0.0565, 0.0775)], [0.0022, 0.0056, 0.0022].map((v) => v * s), y, 0.0015 * s, G));
  } else {
    B([0, 0.028, -0.012], [0.074 * w, 0.088, 0.093], 0.01); B([0, -0.03, 0.025], [0.056 * w, 0.08, 0.064], 0.04); B([0, -0.088, 0.056], [0.024, 0.018, 0.022], 0.03);   // skull, face, chin
    B([0, 0.037, 0.063], [0.052, 0.015, 0.022], 0.02); for (const e of [-1, 1]) { B([e * 0.036, -0.018, 0.063], [0.02, 0.017, 0.016], 0.025); B([e * 0.0285, 0.0125, 0.089], [0.0175, 0.0105, 0.012], 0.01, { cut: true }); B([e * 0.028, 0.012, 0.072], [0.0125, 0.0095, 0.012], 0.003); }
    L([0, 0.03, 0.08], [0, -0.02, 0.097], 0.008, 0.0105, 0.012); B([0, -0.024, 0.09], [0.0145, 0.007, 0.01], 0.008); B([0, -0.049, 0.081], [0.0215, 0.005, 0.0085], 0.007); B([0, -0.059, 0.08], [0.0175, 0.0055, 0.0085], 0.006);
  }
  for (const e of [-1, 1]) if (hair !== 'long' && hair !== 'fringe' && hair !== 'kerchief') B([e * 0.075 * w, -0.004, -0.008], [0.009, 0.031, 0.019], 0.006);
  if (neck) out.push(limb(neck, P(0, -0.05, -0.02), 0.057 * s * w, 0.054 * s * w, 0.03 * s, G));
  if (hair === 'kerchief') {   // tied tight round the head, the knot and its two ends behind
    B([0, 0.043, -0.018], [0.085, 0.091, 0.099], 0.006); const ring = (a, o = 0) => P(Math.sin(a) * (0.083 + o), 0.05 - 0.034 * (1 - Math.cos(a)) / 2 - 0.012, -0.018 + Math.cos(a) * (0.097 + o));
    out.push(...tube(Array.from({ length: 13 }, (_, i) => ring(i / 12 * 2 * Math.PI)), Array(13).fill([0.017 * s, 0.0085 * s]), y, 0.003 * s, { group: 'band' }, 1));
    B([0, 0.0, -0.122], [0.017, 0.015, 0.014], 0.004, { group: 'band' }); for (const e of [-1, 1]) out.push(slab(P(e * 0.006, 0, -0.124), P(e * 0.034, -0.075, -0.128), x, [0.008 * s, 0.005 * s], [0.02 * s, 0.004 * s], 0.004 * s, { group: 'band' }));
    B([0, -0.03, -0.055], [0.062, 0.05, 0.04], 0.015); for (const e of [-1, 1]) B([e * 0.074, -0.012, -0.004], [0.009, 0.026, 0.017], 0.006);
  } else if (hair === 'fringe') {   // smooth over the skull, a short fringe, waves before the ears and a mass of curls on the neck
    B([0, 0.042, -0.02], [0.084 * w, 0.09, 0.097], 0.008); const H = { group: 'hair' }, on = (a, e, o) => P(Math.sin(a) * Math.cos(e) * (0.084 * w + o), 0.042 + Math.sin(e) * (0.09 + o), -0.02 + Math.cos(a) * Math.cos(e) * (0.097 + o));
    for (let i = 0; i < 15; i++) { const a = -0.84 + i * 0.12; out.push(...tube([on(a, 0.75, -0.005), on(a, 0.4, 0.001), on(a + (i % 2 ? 0.02 : -0.02), 0.1 + (i % 3) * 0.02, 0.002)], [0.006, 0.0088, 0.0062].map((v) => v * s), x, 0.003 * s, H)); }
    for (const e of [-1, 1]) for (let j = 0; j < 4; j++) { const q = 0.95 + j * 0.27, low = [-0.085, -0.1, -0.11, -0.12][j]; out.push(...tube([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const f = i / 8, h = 0.075 + (low - 0.075) * f, wide = (h > 0.04 ? Math.cos(Math.asin(Math.min(1, (h - 0.04) / 0.095))) : 1) - 0.2 * f, v = 0.007 * Math.sin(i * 1.9 + j * 1.7); return P(e * Math.sin(q) * 0.086 * wide, h, -0.02 + Math.cos(q) * 0.098 * wide + v); }), [0.01, 0.0125, 0.0135, 0.0175, 0.0125, 0.0185, 0.0125, 0.018, 0.009].map((v) => v * s), x, 0.004 * s, H, 2)); }
    B([0, -0.04, -0.078], [0.066, 0.05, 0.036], 0.012, H);
    for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.021; out.push(...tube([P(u * 0.9, 0.0, -0.103 + Math.abs(u) * 0.35), P(u * 1.05 + 0.006 * (i % 2 ? 1 : -1), -0.05, -0.12 + Math.abs(u) * 0.4), P(u * 1.05 - 0.006 * (i % 2 ? 1 : -1), -0.095, -0.106 + Math.abs(u) * 0.35), P(u * 0.9, -0.14 - (i % 3) * 0.012, -0.112 + Math.abs(u) * 0.3)], [0.011, 0.0165, 0.0155, 0.007].map((v) => v * s), x, 0.006 * s, H)); }
  } else if (hair !== 'bald') {
    B([0, 0.043, -0.02], [0.084 * w, 0.09, 0.097], 0.008);
    const on = (a, e, o) => P(Math.sin(a) * Math.cos(e) * (0.084 * w + o), 0.043 + Math.sin(e) * (0.09 + o), -0.02 + Math.cos(a) * Math.cos(e) * (0.097 + o));
    for (let i = 0; i < 11; i++) { const a = -1.4 + i * 0.28; out.push(...tube([on(a * 0.9, 1.25, -0.008), on(a, 0.8, -0.005), on(a, 0.35, -0.004), on(a, -0.02 - Math.abs(a) * 0.14, -0.003)], [0.008, 0.0105, 0.011, 0.009].map((v) => v * s), [1, 0, 0], 0.006 * s, G)); }
    if (hair === 'short' || hair === 'tail') B([0, -0.012, -0.066], [0.068, 0.056, 0.034], 0.015);
    if (hair === 'tail') { B([0, 0.0, -0.112], [0.02, 0.02, 0.02], 0.008); L([0, 0, -0.115], [0, -0.075, -0.142], 0.02, 0.026, 0.01); L([0, -0.075, -0.142], [0, -0.17, -0.122], 0.026, 0.01, 0.01); }
    if (hair === 'long') {   // falling in curls behind the ears, gathered low on the neck
      for (const e of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const f = i / 4; B([e * (0.079 - 0.012 * f - j * 0.013), 0.035 - 0.145 * f + (j % 2) * 0.014, -0.006 - j * 0.032 - 0.012 * f], [0.02, 0.021, 0.022], 0.012); }
      B([0, -0.04, -0.075], [0.062, 0.075, 0.034], 0.02); for (let i = -2; i < 3; i++) for (let j = 0; j < 2; j++) B([i * 0.026, -0.085 - j * 0.034, -0.098 + Math.abs(i) * 0.01], [0.021, 0.021, 0.022], 0.012);
    }
  }
  if (hair === 'cap') B([0, 0.075, -0.015], [0.092, 0.058, 0.105], 0.006);
  if (beard) { B([0, -0.085, 0.05], [0.05, 0.045, 0.045], 0.012); for (let i = -2; i < 3; i++) L([i * 0.016, -0.075, 0.075], [i * 0.01, -0.155 + Math.abs(i) * 0.012, 0.062], 0.013, 0.008, 0.006); }
  return out;
}

const DEFAULT = { dress: 'nude', sex: 'man', hair: 'short', hands: 'open', build: 1, scale: 1, at: [0, 0, 0], turn: 0, without: [] };
/** A wrinkle function given for a figure at the origin, for the same one enlarged, turned and moved. */
const worn = (f, o) => { const c = Math.cos(o.turn), s = Math.sin(o.turn), k = o.scale; return (x, y, z) => { const u = (x - o.at[0]) / k, w = (z - o.at[2]) / k; return k * f(u * c - w * s, (y - o.at[1]) / k, u * s + w * c); }; };
/** Shirt, sash, trousers and shoes as things of their own, each with the folds that such cloth throws. */
function castellerClothes(J, o, { P, across, front, hips, belly, up, chestUp }) {
  const b = o.build, k = o.wrinkles ?? 1, leg = [], shirt = [], bare = [], cuffs = [], shoes = [], low = (y) => P(J.pelvis, 0, y, 0, up, hips, belly), legs = !o.without.includes('legs');
  shirt.push(...tube([P(J.chest, 0, 0.125, -0.012, chestUp), P(J.chest, 0, 0.06, -0.006, chestUp), P(J.chest, 0, -0.03, 0, chestUp), mix(J.chest, J.waist, 0.6), P(J.waist, 0, 0.075, 0), P(J.waist, 0, 0.035, 0)], [[0.12, 0.078], [0.168, 0.106], [0.172, 0.118], [0.162, 0.12], [0.168, 0.13], [0.145, 0.11]].map((v) => v.map((q) => q * b)), across, 0.03));
  for (const q of [-1, 1]) cuffs.push(slab(P(J.neck, q * 0.014, -0.014, 0.082, chestUp), P(J.neck, q * 0.078, 0.03, -0.01, chestUp), chestUp, [0.027, 0.009], [0.028, 0.009], 0.004, { group: 'c' }), slab(P(J.neck, q * 0.078, 0.03, -0.01, chestUp), P(J.neck, 0, 0.042, -0.074, chestUp), chestUp, [0.028, 0.009], [0.026, 0.009], 0.004, { group: 'c' }));
  bare.push(limb(mix(J.neck, J.chest, 0.15), mix(J.neck, J.head, 0.6), 0.058, 0.052, 0.05));
  for (const e of ['l', 'r']) {
    const [s, m, h] = [J[`${e}Shoulder`], J[`${e}Elbow`], J[`${e}Wrist`]], g = { group: e }, end = mix(m, h, 0.12), way = unit(sub(h, m));
    shirt.push(blob(mix(s, m, 0.06), [0.066, 0.076, 0.066], [across, sub(s, m)], 0.04), ...tube([s, mix(s, m, 0.4), mix(s, m, 0.8), m, end], [0.066, 0.064, 0.063, 0.06, 0.056], across, 0.025));
    for (let i = 0; i < 2; i++) cuffs.push({ ...slab(add(end, way, -0.03 + i * 0.024), add(end, way, -0.004 + i * 0.024), across, [0.0655 - i * 0.004, 0.0655 - i * 0.004], [0.0655 - i * 0.004, 0.0655 - i * 0.004], 0.005, { group: `${e}${i}` }), flat: true });   // the sleeve rolled twice
    bare.push(...tube([m, mix(m, h, 0.28), mix(m, h, 0.5), mix(m, h, 0.8), h], [0.039, 0.045, 0.041, 0.031, 0.027], across, 0.02, g));
    if (!legs) continue;
    const [t, n, a, c] = [J[`${e}Hip`], J[`${e}Knee`], J[`${e}Ankle`], J[`${e}Toe`]], down = unit(sub(a, n)), hem = add(a, down, -0.035);
    leg.push(...tube([t, mix(t, n, 0.35), mix(t, n, 0.75), n, mix(n, a, 0.4), hem], [0.102, 0.098, 0.088, 0.083, 0.084, 0.088].map((v) => v * b), hips, 0.03, g), { ...slab(add(hem, down, -0.12), add(hem, down, 0.035), hips, [0.09 * b, 0.09 * b], [0.09 * b, 0.09 * b], 0.02, g), flat: true });
    const d = unit(sub(c, a)), foot = add(a, [0, -1, 0], 0.036); shoes.push(blob(add(foot, d, -0.02), [0.04, 0.036, 0.045], undefined, 0.02, g), slab(add(foot, d, 0.02), add(c, d, 0.01), cross(d, [0, 1, 0]), [0.041, 0.034], [0.045, 0.021], 0.02, g));
  }
  if (legs) leg.push(slab(low(0.05), low(-0.1), hips, [0.142 * b, 0.112 * b], [0.158 * b, 0.118 * b], 0.045));
  const c0 = low(-0.012), c1 = P(J.waist, 0, 0.05, 0), way = unit(sub(c1, c0)), turns = (x, y, z) => { const p = sub([x, y, z], c0), t = dot(p, way), a = Math.atan2(dot(p, across), dot(p, front)); return 0.0055 * Math.abs(Math.sin((t + 0.012 * Math.sin(a)) * Math.PI / 0.036)) - 0.003; };
  const sash = [{ ...slab(c0, c1, across, [0.163 * b, 0.131 * b], [0.163 * b, 0.131 * b], 0.01), flat: true }];
  const cloth = (x, y, z) => { const n = noise(x * 5, y * 4, z * 5); return k * (0.0095 * ridge(noise(x * 10 + z * 6 + y * 5, y * 9 - Math.abs(x) * 9, z * 10)) + 0.005 * ridge(noise(x * 19, y * 13 + x * 9, z * 19)) + 0.006 * (n - 0.5)); };
  const pleats = (x, y, z) => k * (0.0105 * ridge(noise(x * 17 + y * 1.3, y * 2.3, z * 17)) + 0.0055 * ridge(noise(x * 9, y * 12 + z * 8, z * 9)) * (y < 0.32 || Math.abs(y - 0.5) < 0.1 ? 1.5 : 0.7));
  return [{ name: 'body', shapes: bare }, { name: 'shirt', shapes: shirt, skin: worn(cloth, o) }, { name: 'rolls', shapes: cuffs, fine: 0.7 }, { name: 'sash', shapes: sash, fine: 0.55, skin: worn(turns, o) }, ...(legs ? [{ name: 'trousers', shapes: leg, skin: worn(pleats, o) }, { name: 'shoes', shapes: shoes }] : [])];
}

/** The parts of a figure: body, head, two hands. */
export function person(joints = {}, options = {}) {
  const o = { ...DEFAULT, ...options }, J = { ...standing(), ...joints }, b = o.build, woman = o.sex === 'woman', cloth = o.dress !== 'nude', S = [], leave = new Set(o.without);
  const up = unit(sub(J.neck, J.pelvis)), across = unit(sub(J.lShoulder, J.rShoulder)), front = unit(cross(across, unit(sub(J.neck, J.waist)))), hips = unit(sub(J.lHip, J.rHip)), belly = unit(cross(hips, unit(sub(J.waist, J.pelvis))));
  const P = (c, x, y, z, u = up, a = across, f = front) => add(add(add(c, a, x), u, y), f, z), chestUp = unit(sub(J.neck, J.chest)), G = (g) => ({ group: g });
  for (const [e, q] of [['l', 1], ['r', -1]]) {
    J[`${e}Elbow`] ||= bend(J[`${e}Shoulder`], J[`${e}Wrist`], 0.29, 0.265, J[`${e}Pole`]);
    J[`${e}Knee`] ||= bend(J[`${e}Hip`], J[`${e}Ankle`], 0.425, 0.41, J[`${e}Bend`]);
    J[`${e}Tip`] ||= add(J[`${e}Wrist`], unit(sub(J[`${e}Wrist`], J[`${e}Elbow`])), 0.17);
    J[`${e}Toe`] ||= add(J[`${e}Ankle`], unit(add([belly[0], 0, belly[2]], [q * 0.25, 0, 0])), 0.19);
    if (!joints[`${e}Toe`]) J[`${e}Toe`][1] -= 0.045;
  }
  const hands = () => (o.hands === 'none' || leave.has('arms') ? [] : [['l', 1], ['r', -1]].map(([e, q]) => {
    const h = J[`${e}Wrist`], palm = J[`${e}Palm`] || cross(unit(sub(J[`${e}Tip`], h)), front).map((v) => v * q);
    return { name: `${e}Hand`, fine: 0.42, shapes: hand(h, J[`${e}Tip`], palm, q, 1.08 * (woman ? 0.92 : 1), J[`${e}Hand`] || o.hands) };
  }));
  if (o.dress === 'casteller') {
    const parts = castellerClothes(J, o, { P, across, front, hips, belly, up, chestUp });
    parts.push({ name: 'head', fine: 0.5, shapes: head(J.head, J.look, J.crown, { hair: o.hair, sex: o.sex, s: o.head || 1, neck: mix(J.neck, J.chest, 0.05), face: o.face }) });
    return move([...parts, ...hands()], o);
  }
  // trunk
  const w = woman ? 0.88 : 1, T = cloth ? 0.012 : 0, q2 = (x, d) => [x * b + T, d * b + T], low = (y) => P(J.pelvis, 0, y, 0, up, hips, belly);
  S.push(...tube([P(J.chest, 0, 0.115, -0.012, chestUp), P(J.chest, 0, 0.06, -0.006, chestUp), P(J.chest, 0, -0.02, 0, chestUp), mix(J.chest, J.waist, 0.6), J.waist, low(0.045), low(-0.02), low(-0.07)],
    woman ? [q2(0.095, 0.065), q2(0.125, 0.084), q2(0.124, 0.09), q2(0.112, 0.082), q2(0.108, 0.078), q2(0.14, 0.09), q2(0.155, 0.1), q2(0.13, 0.085)]
      : [q2(0.115, 0.07), q2(0.158, 0.09), q2(0.16, 0.1), q2(0.14, 0.095), q2(0.124, 0.086), q2(0.134, 0.09), q2(0.138, 0.096), q2(0.115, 0.08)], across, 0.05));
  if (o.loose) S.push(slab(P(J.pelvis, 0, 0.03, -0.012, up, hips, belly), P(J.pelvis, 0, -0.13, -0.014, up, hips, belly), hips, [0.152 * b, 0.118 * b], [0.158 * b, 0.112 * b], 0.05));   // the seat of wide trousers
  else for (const q of [-1, 1]) S.push(blob(P(J.pelvis, q * 0.064, -0.045, -0.052, up, hips, belly), [0.074 * b, 0.084, 0.07 * b], [hips, up], 0.03));
  S.push(limb(mix(J.neck, J.chest, 0.15), mix(J.neck, J.head, 0.6), 0.058 * w, 0.052 * w, 0.05));
  for (const e of ['l', 'r']) S.push(limb(mix(J.neck, J.head, 0.2), mix(J.neck, J[`${e}Shoulder`], 0.86), 0.03 * w, 0.038 * w, 0.045));
  if (o.crisp) {   // the edge under the breast muscles, the middle line, the arch of the ribs
    const c = o.crisp * 0.8, C = (p, q, a, d, k = 0.02) => S.push({ ...slab(p, q, across, [a, d], [a, d], k), cut: true });
    for (const q of [-1, 1]) {
      C(P(J.chest, q * 0.022 * b, -0.018, 0.125 * b, chestUp), P(J.chest, q * 0.1 * b, -0.004, 0.104 * b, chestUp), 0.007, 0.011 * c);
      C(P(J.chest, q * 0.012, -0.085, 0.124 * b, chestUp), P(J.waist, q * 0.1 * b, 0.075, 0.093 * b), 0.007, 0.0095 * c); C(P(J.waist, q * 0.066 * b, 0.07, 0.104 * b), P(J.pelvis, q * 0.066 * b, 0.05, 0.1 * b), 0.007, 0.007 * c);
      C(P(J.pelvis, q * 0.13 * b, 0.028, 0.075 * b, up, hips, belly), P(J.pelvis, q * 0.04, -0.075, 0.115 * b, up, hips, belly), 0.007, 0.0085 * c);
    }
    C(P(J.chest, 0, 0.09, 0.106 * b, chestUp), P(J.waist, 0, 0.01, 0.112 * b), 0.006, 0.008 * c);
    for (let i = 0; i < 3; i++) { const m = mix(P(J.chest, 0, -0.105, 0.118 * b, chestUp), P(J.waist, 0, 0.02, 0.107 * b), i / 2); C(add(m, across, -0.055), add(m, across, 0.055), 0.005, 0.006 * c); }
  }
  if (!cloth) {
    for (const q of [-1, 1]) {
      if (woman) S.push(blob(P(J.chest, q * 0.07, 0.005, 0.082, chestUp), [0.056, 0.058, 0.044], [across, chestUp], 0.045), blob(P(J.chest, q * 0.076, 0.0, 0.127, chestUp), [0.009, 0.009, 0.007], undefined, 0.006));
      else {
        S.push(blob(P(J.chest, q * 0.066 * b, 0.036, 0.08 * b, chestUp), [0.088 * b, 0.06, 0.026], [add(across, chestUp, q * 0.2), chestUp], 0.022), blob(P(J.chest, q * 0.082 * b, 0.022, 0.111 * b, chestUp), [0.008, 0.008, 0.005], undefined, 0.004));
        S.push(...tube([P(J.chest, q * 0.012, -0.045, 0.096 * b, chestUp), P(J.chest, q * 0.062 * b, -0.085, 0.088 * b, chestUp), P(J.waist, q * 0.106 * b, 0.05, 0.05)], [0.012, 0.014, 0.01], across, 0.026));   // the arch of the ribs
        for (let i = 0; i < 4; i++) S.push(blob(add(mix(P(J.chest, 0, -0.075, 0.093 * b, chestUp), P(J.pelvis, 0, 0.055, 0.084 * b), i / 3), across, q * 0.031), [0.036, i === 3 ? 0.052 : 0.03, 0.017], [across, chestUp], 0.024));
        for (let i = 0; i < 4; i++) S.push(limb(P(J.chest, q * 0.108 * b, -0.02 - i * 0.03, 0.062 * b, chestUp), P(J.chest, q * 0.138 * b, 0.012 - i * 0.03, -0.005, chestUp), 0.014, 0.011, 0.018));
        S.push(limb(P(J.neck, q * 0.02, -0.03, 0.05, chestUp), mix(P(J.neck, 0, -0.02, 0.05, chestUp), J[`${q > 0 ? 'l' : 'r'}Shoulder`], 0.8), 0.012, 0.013, 0.014), limb(P(J.neck, q * 0.014, -0.045, 0.052, chestUp), P(J.head, q * 0.055, -0.04, -0.025, up), 0.014, 0.016, 0.014));   // collar bone, throat
        S.push(...tube([P(J.pelvis, q * 0.13 * b, 0.04, 0.04, up, hips, belly), P(J.pelvis, q * 0.085 * b, -0.02, 0.078 * b, up, hips, belly), P(J.pelvis, q * 0.03, -0.075, 0.08 * b, up, hips, belly)], [0.02, 0.014, 0.008], hips, 0.04));   // groin
        S.push(blob(P(J.waist, q * 0.09, -0.03, 0.035), [0.036, 0.05, 0.042], [across, up], 0.03));
      }
      S.push(blob(P(J.chest, q * 0.075, 0.06, -0.068, chestUp), [0.06, 0.075, 0.032], [across, chestUp], 0.035));
    }
    S.push(blob(P(J.waist, 0, 0.0, 0.092), [0.008, 0.01, 0.012], undefined, 0.006, { cut: true }));
    if (!woman) S.push(limb(P(J.pelvis, 0, -0.07, 0.092, up, hips, belly), P(J.pelvis, 0, -0.122, 0.112, up, hips, belly), 0.018, 0.014, 0.012), blob(P(J.pelvis, 0, -0.115, 0.082, up, hips, belly), [0.032, 0.03, 0.024], undefined, 0.012));
  }
  if (o.loose) for (let i = 0; i < 5; i++) S.push(slab(P(J.waist, 0, -0.1 + i * 0.04, 0), P(J.waist, 0, -0.094 + i * 0.04, 0.001), across, [0.176 * b + (i % 2) * 0.006, 0.139 * b], [0.176 * b + (i % 2) * 0.006, 0.139 * b], 0.004, G(`sash${i}`)));
  if (o.dress === 'clothed') {   // sash of several turns, the shirt loose over it, collar
    for (let i = 0; i < 4; i++) S.push(slab(P(J.waist, 0, -0.075 + i * 0.036, 0), P(J.waist, 0, -0.071 + i * 0.036, 0.001), across, [0.157 * b + (i % 2) * 0.004, 0.12 * b + (i % 2) * 0.004], [0.157 * b + (i % 2) * 0.004, 0.12 * b + (i % 2) * 0.004], 0.006, G(`sash${i}`)));
    S.push(slab(P(J.waist, 0, 0.1, 0), P(J.waist, 0, 0.12, 0), across, [0.15 * b, 0.112 * b], [0.147 * b, 0.11 * b], 0.04));
    for (const q of [-1, 1]) S.push(slab(P(J.neck, q * 0.014, -0.012, 0.078, chestUp), P(J.neck, q * 0.076, 0.03, -0.01, chestUp), chestUp, [0.026, 0.011], [0.028, 0.011], 0.004, G('collar')), slab(P(J.neck, q * 0.076, 0.03, -0.01, chestUp), P(J.neck, 0, 0.04, -0.072, chestUp), chestUp, [0.028, 0.011], [0.026, 0.011], 0.004, G('collar')));
  }
  // arms
  const sleeve = cloth ? 0.011 : 0;
  for (const [e, q] of [['l', 1], ['r', -1]]) {
    const [s, m, h] = [J[`${e}Shoulder`], J[`${e}Elbow`], J[`${e}Wrist`]], g = 'arm' + e, r = b * (woman ? 0.86 : 1);
    if (leave.has('arms')) break;
    const A = [0.05, 0.054, 0.049, 0.043, 0.0395, 0.0445, 0.041, 0.031, 0.0265], C = [0.066, 0.068, 0.062, 0.058, 0.054, 0.056, 0.051, 0.046, 0.043];
    S.push(blob(mix(s, m, 0.06), [0.053 * r + sleeve, 0.066 * r + sleeve, 0.055 * r + sleeve], [across, sub(s, m)], 0.04));
    S.push(...tube([s, mix(s, m, 0.25), mix(s, m, 0.55), mix(s, m, 0.82), m, mix(m, h, 0.25), mix(m, h, 0.48), mix(m, h, 0.8), h], (cloth ? C : A).map((v) => v * r), across, 0.03));
    const G2 = G(g), inner = unit(sub(mix(s, h, 0.5), m)), fore = len(sub(mix(s, h, 0.5), m)) > 0.02 ? inner : front;
    if (!cloth) S.push(blob(add(mix(s, m, 0.55), fore, 0.014), [0.033 * r, 0.09, 0.034 * r], [across, sub(m, s)], 0.03), blob(add(mix(s, m, 0.5), fore, -0.016), [0.032 * r, 0.09, 0.03 * r], [across, sub(m, s)], 0.03));
    if (cloth) S.push(slab(add(h, unit(sub(m, h)), 0.055), add(h, unit(sub(m, h)), 0.02), across, [0.048 * r, 0.044 * r], [0.049 * r, 0.045 * r], 0.006, G2));
  }
  // legs
  if (!leave.has('legs') && o.dress !== 'robe') for (const [e, q] of [['l', 1], ['r', -1]]) {
    const [h, m, a, t] = [J[`${e}Hip`], J[`${e}Knee`], J[`${e}Ankle`], J[`${e}Toe`]], g = 'leg' + e, r = b * (woman ? 1.04 : 1), fore = len(sub(m, mix(h, a, 0.5))) > 0.03 ? unit(sub(m, mix(h, a, 0.5))) : belly;
    const N = [0.086, 0.088, 0.078, 0.062, 0.053, 0.053, 0.056, 0.044, 0.033], C = [0.096, 0.098, 0.09, 0.08, 0.074, 0.073, 0.072, 0.071, 0.07], calf = (f, o) => add(mix(m, a, f), fore, -o);
    S.push(...tube([h, mix(h, m, 0.25), mix(h, m, 0.5), mix(h, m, 0.8), m, calf(0.14, 0.004), calf(0.34, 0.012), calf(0.66, 0.006), add(a, unit(sub(m, a)), cloth ? 0.02 : 0)], (cloth ? C : N).map((v) => v * r), hips, 0.03));
    if (!cloth) S.push(blob(add(mix(h, m, 0.52), fore, 0.018), [0.064 * r, 0.17, 0.058 * r], [hips, sub(m, h)], 0.04), blob(add(m, fore, 0.02), [0.034, 0.042, 0.032], [hips, sub(h, m)], 0.022));
    if (o.loose) { const w = unit(sub(m, a)); S.push({ ...slab(add(a, w, -0.035), add(a, w, 0.13), hips, [0.083 * r, 0.083 * r], [0.074 * r, 0.074 * r], 0.012, G(g)), flat: true }); }   // the hem, cut straight over the shoe
    const d = unit(sub(t, a)), L = cloth ? G(g) : undefined, sole = add(a, [0, -1, 0], 0.03), side = cross(d, [0, 1, 0]);
    S.push(blob(add(sole, d, -0.022), [0.035, 0.034, 0.04], undefined, 0.02, L), slab(add(sole, d, 0.02), mix(a, t, 0.72), side, [0.037, 0.036], [0.046, 0.024], 0.025, L), slab(mix(a, t, 0.72), t, side, [0.046, 0.022], [0.036, 0.015], 0.015, L), limb(a, mix(a, t, 0.35), 0.034, 0.03, 0.03, L));
  }
  if (o.dress === 'robe') {   // a gown to the feet with deep folds, and a cloak over the left shoulder
    const foot = mix(J.lAnkle, J.rAnkle, 0.5), ring = (c, x, z, a) => add(add(c, across, Math.cos(a) * x), front, Math.sin(a) * z), n = 15, turn = (i) => i / n * 2 * Math.PI, base = [foot[0], foot[1] - 0.055, foot[2]];
    S.push(slab(J.waist, base, across, [0.14 * b, 0.105 * b], [0.2 * b, 0.155 * b], 0.05));
    S.push(...folds(Array.from({ length: n }, (_, i) => ring(J.waist, 0.13 * b, 0.095 * b, turn(i))), Array.from({ length: n }, (_, i) => ring(base, 0.215 * b, 0.17 * b, turn(i))), 0.026, 0.02, 0.018));
    const ls = P(J.lShoulder, -0.05, 0.045, 0.02), rh = P(J.pelvis, -0.13, 0.05, 0.07);
    S.push(...folds([0, 1, 2, 3, 4].map((i) => add(ls, across, (i - 2) * 0.03)), [0, 1, 2, 3, 4].map((i) => add(add(rh, up, -i * 0.07), across, i * 0.02)), 0.026, 0.01, 0.018, G('cloak')));
    S.push(...folds([0, 1, 2, 3].map((i) => add(ls, across, (i - 1.5) * 0.045)), [0, 1, 2, 3].map((i) => P(J.lKnee, (i - 0.5) * 0.045, -0.1, -0.02 + i * 0.02)), 0.028, 0.012, 0.018, G('cloak')));
    for (const e of ['l', 'r']) S.push(slab(add(J[`${e}Ankle`], [0, -0.045, 0]), add(J[`${e}Toe`], [0, 0.005, 0]), across, [0.04, 0.025], [0.035, 0.016], 0.01, G('feet')));
  }
  const parts = [{ name: 'body', shapes: S, skin: o.dress === 'clothed' ? crumple(0.0075 * (o.wrinkles ?? 1), o.at[1] / o.scale + 0.98, o.scale) : undefined }];
  if (!leave.has('head')) parts.push({ name: 'head', fine: o.face ? 0.3 : 0.5, shapes: head(J.head, J.look, J.crown, { hair: o.hair, beard: o.beard, sex: o.sex, s: o.head || 1, neck: mix(J.neck, J.chest, 0.05), face: o.face }) });
  parts.push(...hands());
  return move(parts, o);
}

/** The same volumes elsewhere: larger, turned about y, then moved. */
export function move(parts, { scale = 1, turn = 0, at = [0, 0, 0] }) {
  const c = Math.cos(turn), s = Math.sin(turn), R = ([x, y, z]) => [x * c + z * s, y, z * c - x * s];
  const shape = (v) => ({ ...v, a: add(at, R(v.a), scale), s: R(v.s), t: R(v.t), n: R(v.n), l: v.l * scale, k: v.k * scale, ...(v.round ? { round: v.round.map((r) => r * scale) } : v.box ? { box: v.box.map((r) => r * scale), edge: v.edge * scale } : { wa: v.wa * scale, da: v.da * scale, wb: v.wb * scale, db: v.db * scale }) });
  return parts.map((p) => ({ ...p, shapes: p.shapes.map(shape) }));
}

// ---------------------------------------------------------------- bronze
/** Bronze out of doors. `tone` sRGB of the metal, `green` how much patina lies in the hollows and runs down, `worn` how far edges are rubbed brown,
 *  `cloth`: castellers standing on their own origin, whose folds and turns of the sash are too fine for few triangles;
 *  `rough` the strokes of the tools, `foot` turquoise bloom up to so many metres over the lowest point `base` (dogs, rain and time). */
export function bronze({ tone = [58, 53, 47], green = 0.35, worn = 0.4, rough = 0.5, foot = 0, base = 0, cloth = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...tone.map((v) => v / 255), THREE.SRGBColorSpace), metalness: 0.35, roughness: 0.5 });
  const f = (v) => v.toFixed(3);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hollow; varying float vHollow; varying vec3 vClay, vAt, vWay, vOwn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vHollow = hollow; vClay = vOwn = position; vec4 spot = vec4(position, 1.); vec3 way = normal;
      #ifdef USE_INSTANCING
        spot = instanceMatrix * spot; way = mat3(instanceMatrix) * way; vClay += instanceMatrix[3].xyz * 1.7;
      #endif
      vAt = (modelMatrix * spot).xyz; vWay = normalize(mat3(modelMatrix) * way);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vHollow; varying vec3 vClay, vAt, vWay, vOwn; ${NOISE}
      float grain3(vec3 p) { return (noise2(p.xy + p.z * .7) + noise2(p.zy * 1.03 + p.x * .6 + 17.) + noise2(p.xz + p.y * .5 + 31.)) / 3.; }
      float crease(vec2 p) { return 1. - 2. * abs(2. * noise2(p) - 1.); }
      float folds(vec3 p, vec3 q) { // height in metres: trousers, the turns of the sash, the shirt
        float a = atan(p.x, p.z), waist = smoothstep(.905, .92, p.y) * (1. - smoothstep(1.12, 1.135, p.y)), legs = 1. - smoothstep(.9, .915, p.y), top = smoothstep(1.125, 1.14, p.y) * (1. - smoothstep(1.42, 1.47, p.y));
        return waist * .0045 * abs(sin((p.y + .012 * sin(a + q.x)) * 87.3)) + legs * step(.09, p.y) * (.0055 * crease(vec2((q.x + q.z * .8) * 15., q.y * 2.6)) + .003 * crease(vec2(q.z * 13. - q.x * 9., q.y * 9.))) + top * (.0045 * crease(vec2(q.x * 11. + q.z * 7. + q.y * 6., q.y * 9.)) + .002 * crease(q.zy * 21.)); }
      float clay(vec3 p) { return grain3(p * vec3(26., 9., 26.)) * .6 + grain3(p * vec3(70., 34., 70.)) * .4; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float spots = grain3(vClay * 7.), fine = grain3(vClay * 45.), open_ = clamp(vHollow, 0., 1.);
      float moss = clamp((1. - open_) * .9 + (spots - .5) * 1.3 + max(vWay.y, 0.) * .35 + (grain3(vClay * vec3(22., 2., 22.)) - .5) * .8, 0., 1.) * ${f(green)};
      float rub = smoothstep(.97, 1.03, vHollow * (.94 + .12 * fine)) * smoothstep(.4, .75, spots) * ${f(worn)};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.155, .21, .17), moss);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 1.45, 1.05), rub);
      ${foot ? `float bloom = smoothstep(${f(foot)}, ${f(foot * 0.25)}, vAt.y - ${f(base)} + (spots - .5) * .9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .150, .148), bloom * (.25 + .6 * fine));` : ''}
      diffuseColor.rgb *= (.42 + .58 * open_) * (.8 + .4 * fine);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + moss * .5 - rub * .18 + (fine - .5) * .25, .22, .95);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // strokes left in the clay; they fade out where they would only shimmer
        float e = .004, far = 1. - smoothstep(9., 26., length(vViewPosition));
        ${cloth ? `if (far > 0.) { float g = .006, h = folds(vOwn, vClay); vec3 d = vec3(folds(vOwn + vec3(g, 0., 0.), vClay + vec3(g, 0., 0.)), folds(vOwn + vec3(0., g, 0.), vClay + vec3(0., g, 0.)), folds(vOwn + vec3(0., 0., g), vClay + vec3(0., 0., g))) - h; normal = normalize(normal - (viewMatrix * vec4(d / g * .85, 0.)).xyz * far); }` : ''}
        if (far > 0.) { float h = clay(vClay); vec3 g = vec3(clay(vClay + vec3(e, 0., 0.)), clay(vClay + vec3(0., e, 0.)), clay(vClay + vec3(0., 0., e))) - h;
          normal = normalize(normal - (viewMatrix * vec4(g / e * .0042 * ${f(rough)}, 0.)).xyz * far); }
      }`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { // the sky and the street in the metal
        vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        radiance += mix(vec3(.16, .145, .125), mix(vec3(.62, .66, .70), vec3(.34, .46, .66), smoothstep(.1, .8, r.y)), smoothstep(-.15, .2, r.y)) * open_ * 1.1;
      }`);
  };
  m.customProgramCacheKey = () => `bronze${[green, worn, rough, foot, base].map(f)}${cloth}`;
  return m;
}
