import * as THREE from 'three';

export const MATERIALS = ['stucco_smooth', 'stucco_rough', 'stucco_old', 'ashlar', 'ashlar_rough', 'rusticated', 'travertine', 'marble', 'granite', 'granite_polished',
  'brick_red', 'brick_brown', 'brick_yellow', 'brick_thin', 'concrete', 'concrete_board', 'tile_ceramic', 'tile_mosaic', 'panel', 'wood_varnished',
  'wood_painted', 'wood_old', 'metal_painted', 'metal_brushed', 'metal_rust', 'slats_roller', 'slats_wood', 'shutter_metal', 'fabric', 'roof_tile', 'plain', 'rubble', 'masonry_old', 'tile_variegated', 'tile_floral'];
/** Added to the layer of a skin with `turn`: its grain runs the other way. */
export const TURNED = 64;
/** Added once or more for rubble of a given size and shape of its stones; none is the first kind, round and large. */
export const STONES = 128;
const SIZES = ['small', 'medium', 'large'], SHAPES = ['round', 'flat', 'rough'], OLD_TOWN = ['major', 'part_alta'];
const stonesOf = (s, zone) => (s.m !== 'rubble' || !s.size && !s.shape && !OLD_TOWN.includes(zone) ? 0 : 1 + Math.max(0, SIZES.indexOf(s.size || 'medium')) + 3 * Math.max(0, SHAPES.indexOf(s.shape || 'flat')));
const LAYER = Object.fromEntries(MATERIALS.map((n, i) => [n, i]));
export const FACES = { solid: { position: 3, normal: 3, at: 2, tint: 3, layer: 1, drip: 2 }, glass: { position: 3, normal: 3, cell: 4, sort: 2, face: 3 }, clear: { position: 3, normal: 3, at: 2, tint: 3 }, net: { position: 3, normal: 3, at: 2, tint: 3, weave: 3 }, text: { position: 3, normal: 3, uv: 2, color: 3, page: 1 } };

export const skin = (s, m = 'plain', t = [200, 190, 175]) => ({ m: s?.m in LAYER ? s.m : m, t: s?.t || t, turn: s?.turn ? 1 : 0, wear: s?.wear, ...(s?.size && { size: s.size }), ...(s?.shape && { shape: s.shape }) });
export const shade = (s, k) => ({ m: s.m, turn: s.turn, wear: s.wear, size: s.size, shape: s.shape, t: s.t.map((v) => Math.min(255, v * k)) });

/** What a number needs: places to the millimetre, directions and colours in 16 bits. */
const PACKED = { normal: [Int16Array, 4, 32767], face: [Int16Array, 4, 32767], tint: [Uint16Array, 4, 65535] };

/** Points that are the same in everything are kept once. */
function pack(part, shape) {
  const n = part.position.length / 3, out = {}, words = [];
  for (const [k, size] of Object.entries(shape)) {
    const [Kind, wide, full] = PACKED[k] || [Float32Array, size, 0], a = new Kind(n * wide), from = part[k];
    if (full) for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) a[i * wide + j] = Math.round(Math.min(1, Math.max(-1, from[i * size + j])) * full);
    else a.set(from);
    out[k] = a; words.push([new Uint32Array(a.buffer), a.byteLength / 4 / n]);
  }
  let slots = 16;
  while (slots < n * 2) slots *= 2;
  const table = new Int32Array(slots).fill(-1), index = new Uint32Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    let h = 17;
    for (const [w, wide] of words) for (let j = i * wide, end = j + wide; j < end; j++) h = Math.imul(h ^ w[j], 0x9e3779b1) ^ (h >>> 15);
    for (h = (h ^ (h >>> 13)) & (slots - 1); ; h = (h + 1) & (slots - 1)) {
      const q = table[h];
      if (q < 0) { table[h] = count; for (const [w, wide] of words) if (count !== i) w.copyWithin(count * wide, i * wide, (i + 1) * wide); index[i] = count++; break; }
      if (words.every(([w, wide]) => { for (let j = 0; j < wide; j++) if (w[q * wide + j] !== w[i * wide + j]) return false; return true; })) { index[i] = q; break; }
    }
  }
  for (const k in out) out[k] = out[k].slice(0, count * out[k].length / n);
  return { points: out, index: count < 65536 ? Uint16Array.from(index) : index };
}

/** The geometry of one part, without its index. */
export function faces(part, k) {
  const g = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(part.points)) g.setAttribute(n, new THREE.BufferAttribute(a, PACKED[n]?.[1] ?? FACES[k][n], !!PACKED[n]));
  return g;
}

/** The meshes of a front from what `Yard.pack` made of it, here or in the worker. */
export function assemble({ parts, words }, materials, letters, far = false) {
  const group = new THREE.Group(), text = Object.fromEntries(Object.keys(FACES.text).map((n) => [n, []]));
  if (words.length) { group.userData.words = letters.fill(text, words, far); group.userData.asked = words.length; }
  for (const k of Object.keys(FACES)) {
    let g;
    if (k === 'text') {
      if (!text.position.length) continue;
      g = new THREE.BufferGeometry();
      for (const [n, size] of Object.entries(FACES.text)) g.setAttribute(n, new THREE.Float32BufferAttribute(text[n], size));
    } else {
      if (!parts[k]) continue;
      g = faces(parts[k], k);
      g.setIndex(new THREE.BufferAttribute(parts[k].index, 1));
    }
    const m = new THREE.Mesh(g, k === 'text' ? letters.material : materials[k]);
    m.castShadow = k === 'solid' || k === 'net'; m.receiveShadow = true;
    if (k === 'clear') m.renderOrder = 2;
    if (k === 'net') { m.renderOrder = 1; m.customDepthMaterial = materials.netShadow; }
    group.add(m);
  }
  return group;
}

/** Where the faces of many fronts gather; `build` turns them into three meshes. */
export class Yard {
  constructor() { this.parts = Object.fromEntries(Object.entries(FACES).map(([k, shape]) => [k, Object.fromEntries(Object.keys(shape).map((n) => [n, []]))])); this.words = []; }

  /** Plain arrays, which a worker can hand over. A word lies in a plane: `at` becomes a corner and two directions. */
  pack() {
    const parts = {};
    for (const [k, shape] of Object.entries(FACES)) if (k !== 'text' && this.parts[k].position.length) parts[k] = pack(this.parts[k], shape);
    const words = this.words.map(({ at, ...w }) => { const o = at(0, 0), x = at(1, 0), h = at(0, 1); return { ...w, o, dx: x.map((v, i) => v - o[i]), dh: h.map((v, i) => v - o[i]) }; });
    return { parts, words };
  }

  build(materials, letters, far) { return assemble(this.pack(), materials, letters, far); }
}

export const OUT = 0, LIFT = 1, SWING = 2, bearing = (x, z) => (Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI);

const PRIMES = [12.9898, 78.233, 37.719, 4.1414, 9.77], FLAT = [0, 0, 0];

/** One wall: `left` and `right` are its ends [x, z] seen from the street, `foot` the height of the pavement. */
export class Front {
  /** `mid`: the fine version made coarsely, for some 25 to 60 m. */
  constructor(yard, left, right, foot, fine = true, seed = 1, mid = false) {
    Object.assign(this, { yard, foot, fine, seed, mid });
    this.len = Math.hypot(right[0] - left[0], right[1] - left[1]);
    this.X = [(right[0] - left[0]) / this.len, (right[1] - left[1]) / this.len];
    this.O = [-this.X[1], this.X[0]];
    this.left = left;
  }

  /** Always the same number, 0 to 1, for the same arguments. */
  dice() { let s = this.seed * 3.17; for (let i = 0; i < arguments.length; i++) s += arguments[i] * PRIMES[i % 5]; const v = Math.sin(s) * 43758.5453; return v - Math.floor(v); }

  world(x, h, o) { return [this.left[0] + this.X[0] * x + this.O[0] * o, this.foot + h, this.left[1] + this.X[1] * x + this.O[1] * o]; }
  turn(x, h, o) { return [this.X[0] * x + this.O[0] * o, h, this.X[1] * x + this.O[1] * o]; }

  /** A triangle of the solid: corners [x, h, o]; its normal is worked out unless given (one, or one a corner). Millions are made while loading, so it makes no lists of its own. */
  tri(a, b, c, s, normals) {
    const t = this.yard.parts.solid;
    let n = normals;
    if (!n || typeof n[0] === 'number') {
      const u0 = b[0] - a[0], u1 = b[1] - a[1], u2 = b[2] - a[2], v0 = c[0] - a[0], v1 = c[1] - a[1], v2 = c[2] - a[2];
      let x = u1 * v2 - u2 * v1, h = u2 * v0 - u0 * v2, o = u0 * v1 - u1 * v0;
      const l = Math.hypot(x, h, o);
      if (l < 1e-9) return;
      x /= l; h /= l; o /= l;
      if (n && x * n[0] + h * n[1] + o * n[2] < 0) { x = -x; h = -h; o = -o; }   // a single normal is a hint of the side
      FLAT[0] = x; FLAT[1] = h; FLAT[2] = o; n = null;
    }
    if (!s.lin) s.lin = new THREE.Color().setRGB(...s.t.map((k) => k / 255), THREE.SRGBColorSpace).toArray();
    const layer = STONES * stonesOf(s, this.zone) + (LAYER[s.m] ?? LAYER.plain) + (s.turn ? TURNED : 0) + (typeof s.wear === 'number' ? 0.05 + 0.9 * Math.min(1, Math.max(0, s.wear)) : 0);
    const { X, O, left } = this, { lin } = s;
    for (let i = 0; i < 3; i++) {
      const p = i === 0 ? a : i === 1 ? b : c, m = n ? n[i] : FLAT, ax = Math.abs(m[0]), ah = Math.abs(m[1]), ao = Math.abs(m[2]), top = ah > ax && ah > ao, side = !top && ax > ao;
      t.position.push(left[0] + X[0] * p[0] + O[0] * p[2], this.foot + p[1], left[1] + X[1] * p[0] + O[1] * p[2]);
      t.normal.push(X[0] * m[0] + O[0] * m[2], m[1], X[1] * m[0] + O[1] * m[2]);
      t.at.push(side ? p[2] : p[0], top ? p[2] : p[1]);
      t.tint.push(lin[0], lin[1], lin[2]); t.layer.push(layer);
      if (this.under) t.drip.push(this.under - p[1], this.runs); else if (this.blows) t.drip.push(this.blows.how, -this.blows.at(p)); else t.drip.push(99, 0);
    }
  }

  /**
   * What `make` draws is cloth that moves in the wind, `at(p)` metres at a corner [x, h, o], 0 where it is held; `how`: OUT one way, LIFT up and down, SWING to whichever side the wind blows.
   * `way`: [x, o] along which it moves, one for the whole cloth, or its seams would open.
   * It travels in `drip`, which only walls use: no number more for a point. Words on a cloth do not move with it: then leave it still.
   */
  cloth(how, at, make, way = [0, 1]) { this.blows = { how: 10 * how + bearing(this.X[0] * way[0] + this.O[0] * way[1], this.X[1] * way[0] + this.O[1] * way[1]), at }; make(); this.blows = null; }

  /** Four corners in turn; `hint` is a rough direction [x, h, o] towards the side it is seen from. */
  quad(a, b, c, d, s, hint) { this.tri(a, b, c, s, hint); this.tri(a, c, d, s, hint); }

  /** A block. `skip`: string of sides not to draw, of 'lrtbfk' (left right top bottom front back); the back is never drawn. */
  box(x0, x1, h0, h1, o0, o1, s, skip = '') {
    if (x1 - x0 < 1e-4 || h1 - h0 < 1e-4) return;
    const P = (i, j, k) => [i ? x1 : x0, j ? h1 : h0, k ? o1 : o0];
    if (!skip.includes('f')) this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), s, [0, 0, 1]);
    if (!skip.includes('t')) this.quad(P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), s, [0, 1, 0]);
    if (!skip.includes('b')) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), s, [0, -1, 0]);
    if (!skip.includes('l')) this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), s, [-1, 0, 0]);
    if (!skip.includes('r')) this.quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), s, [1, 0, 0]);
  }

  /** A moulding: the profile [[o, h], ...] from top to bottom, drawn along x; its ends are closed back to the wall. */
  profile(points, x0, x1, s, ends = true) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [o0, h0] = points[i], [o1, h1] = points[i + 1];
      this.quad([x0, h0, o0], [x1, h0, o0], [x1, h1, o1], [x0, h1, o1], s, [0, o1 - o0, h0 - h1 + 1e-6]);
      if (ends) for (const [x, n] of [[x0, -1], [x1, 1]]) this.quad([x, h0, 0], [x, h0, o0], [x, h1, o1], [x, h1, 0], s, [n, 0, 0]);
    }
  }

  /** A flat shape [[x, h], ...] at `o`, with holes, standing `thick` proud of what is behind it. */
  plate(outline, o, s, thick = 0, holes = []) {
    const v = (r) => r.map(([x, h]) => new THREE.Vector2(x, h)), rings = [v(outline), ...holes.map(v)], all = rings.flat();
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))) this.tri(...[a, b, c].map((i) => [all[i].x, all[i].y, o]), s, [0, 0, 1]);
    if (!thick) return;
    rings.forEach((r, k) => {
      const way = (THREE.ShapeUtils.area(r) > 0 ? 1 : -1) * (k ? -1 : 1);
      r.forEach((p, i) => { const q = r[(i + 1) % r.length]; this.quad([p.x, p.y, o], [q.x, q.y, o], [q.x, q.y, o - thick], [p.x, p.y, o - thick], s, [(q.y - p.y) * way, (p.x - q.x) * way, 0]); });
    });
  }

  /** Any three.js geometry, modelled in the local frame (x right, y up, z out), moved to x, h, o. Smooth normals are kept. */
  add(geometry, x, h, o, s) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i += 3) this.tri(...[0, 1, 2].map((j) => [p.getX(i + j) + x, p.getY(i + j) + h, p.getZ(i + j) + o]), s, [0, 1, 2].map((j) => [n.getX(i + j), n.getY(i + j), n.getZ(i + j)]));
  }

  /** A pane with a room behind it. kind: 0 home, 1 shop, 2 curtain. room: [x0, x1, floor h, height] of what is behind; same seed, same room. */
  glass(x0, x1, h0, h1, o, kind = 0, seed = 0, room = [x0 - 0.9, x1 + 0.9, h0 - 0.9, 2.8]) {
    const t = this.yard.parts.glass, c = [[x0, h0], [x1, h0], [x1, h1], [x0, h1]], n = this.turn(0, 0, 1);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      t.position.push(...this.world(...c[i], o)); t.normal.push(...n); t.face.push(...n);
      t.cell.push(c[i][0] - room[0], c[i][1] - room[2], room[1] - room[0], room[3]); t.sort.push(seed, kind);
    }
  }

  /** See-through glass, for railings and in front of displays; any four corners [x, h, o]. */
  clear(a, b, c, d, t = [214, 230, 226]) {
    const p = this.yard.parts.clear, col = new THREE.Color().setRGB(...t.map((k) => k / 255), THREE.SRGBColorSpace).toArray();
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const q of [a, b, c, a, c, d]) { p.position.push(...this.world(...q)); p.normal.push(...this.turn(...n.map((k) => k / l))); p.at.push(q[0], q[1]); p.tint.push(...col); }
  }

  /** A sheet of mesh or netting with corners `P` [x, h, o], three or more in turn; `at` their places [u, v] in metres on the sheet.
   *  weave: [pitch, share of it that is thread, 1 if the threads run aslant]; or one a corner, [1, how thick it lies, 2] for a crumbling edge; `n` the side [x, h, o] it is lit from. */
  mesh(P, at, s, weave, n = [0, 0, 1]) {
    const t = this.yard.parts.net, l = Math.hypot(...n) || 1, way = this.turn(...n.map((k) => k / l)), col = new THREE.Color().setRGB(...s.t.map((k) => k / 255), THREE.SRGBColorSpace).toArray();
    for (let i = 1; i + 1 < P.length; i++) for (const j of [0, i, i + 1]) { t.position.push(...this.world(...P[j])); t.normal.push(...way); t.at.push(...at[j]); t.tint.push(...col); t.weave.push(...(weave[0].length ? weave[j] : weave)); }
  }

  /** Letters, fitted into the box and centred. font: sans | serif | script | condensed */
  text(words, x0, x1, h0, h1, o, ink, font = 'sans') {
    if (words) this.yard.words.push({ words: String(words).slice(0, 60), font, ink, box: [x0, x1, h0, h1], at: (x, h) => this.world(x, h, o), n: this.turn(0, 0, 1) });
  }
}

/** Outline of an opening [[x, h], ...], from its foot at the right, over the head, to its foot at the left. */
export function opening({ x0, x1, h0, h1, head = 'flat', rise: high }, n = 12) {
  const m = (x0 + x1) / 2, w = (x1 - x0) / 2, out = [[x1, h0]];
  if (head === 'flat' || h1 - h0 < w * 0.4) out.push([x1, h1], [x0, h1]);
  else if (head === 'chamfered') { const c = Math.min(high || w * 0.2, w * 0.9, (h1 - h0) * 0.5); out.push([x1, h1 - c], [x1 - c, h1], [x0 + c, h1], [x0, h1 - c]); }
  else if (head === 'pointed') {
    const rise = Math.min(Math.max(w * 1.01, high || w * 1.7), (h1 - h0) * 0.8), c = (rise * rise - w * w) / (2 * w), R = w + c, end = Math.acos(c / R), s = h1 - rise;
    for (let i = 0; i <= n / 2; i++) out.push([m - c + R * Math.cos(end * i / (n / 2)), s + R * Math.sin(end * i / (n / 2))]);
    for (let i = n / 2 - 1; i >= 0; i--) out.push([m + c - R * Math.cos(end * i / (n / 2)), s + R * Math.sin(end * i / (n / 2))]);
  } else if (head === 'parabolic') {   // steep, as brick builders of 1900 liked it: straight below, all of the curve above
    const rise = Math.min(w * 1.9, (h1 - h0) * 0.92);
    for (let i = 0; i <= n; i++) { const t = Math.sin(Math.PI / 2 * (1 - 2 * i / n)); out.push([m + w * t, h1 - rise * t * t]); }
  } else if (head === 'circle') {   // a whole round (or oval) one, begun and ended at its foot
    const c = (h0 + h1) / 2, r = (h1 - h0) / 2, k = n + 2;
    return Array.from({ length: k + 1 }, (_, i) => { const t = 2 * Math.PI * (i + 0.5) / (k + 1); return [m + w * Math.sin(t), c - r * Math.cos(t)]; });
  } else {
    const rise = head === 'segment' ? Math.min(high ? Math.min(high, w) : w * 0.35, (h1 - h0) * (high ? 0.8 : 0.3)) : Math.min(w, (h1 - h0) * 0.8), R = (w * w + rise * rise) / (2 * rise), end = Math.asin(Math.min(1, w / R)), a = rise > w - 1e-6 ? Math.PI / 2 : end;
    for (let i = 0; i <= n; i++) { const t = a - 2 * a * i / n; out.push([m + R * Math.sin(t), h1 - R + R * Math.cos(t)]); }
  }
  out.push([x0, h0]);
  return out;
}

function unroll(list = []) {
  return list.flatMap((item) => {
    const x = item.x0 ?? item.x ?? (item.line || item.points)?.[0][0], h = item.h0 ?? item.h ?? (item.line || item.points)?.[0][1], xs = item.xs?.length ? item.xs : [x], hs = item.hs?.length ? item.hs : [h];
    return hs.flatMap((q) => xs.map((p) => {
      const dx = (p ?? 0) - (x ?? 0), dh = (q ?? 0) - (h ?? 0), c = { ...item };
      for (const k of ['x', 'x0', 'x1']) if (typeof c[k] === 'number') c[k] += dx;
      for (const k of ['h', 'h0', 'h1']) if (typeof c[k] === 'number') c[k] += dh;
      for (const k of ['line', 'points', 'poly']) if (c[k]) c[k] = c[k].map(([a, b, ...r]) => [a + dx, b + dh, ...r]);
      if (c.sign) c.sign = { ...c.sign, x0: c.sign.x0 + dx, x1: c.sign.x1 + dx, h0: c.sign.h0 + dh, h1: c.sign.h1 + dh };
      if (c.closed?.h1) c.closed = { ...c.closed, h1: c.closed.h1 + dh };
      delete c.xs; delete c.hs;
      return c;
    }));
  });
}

const LISTS = ['bands', 'trims', 'windows', 'balconies', 'ground', 'extras'];

/** The bare walls of a section with its openings cut out, and the cheeks of the openings. */
function walls(f, c) {
  const low = c.low ?? -1.5, holes = [...c.windows, ...c.ground].filter((q) => q.x1 - q.x0 > 0.05 && q.h1 - q.h0 > 0.05).map((q) => ({ ...q, x0: Math.max(q.x0, c.x0), x1: Math.min(q.x1, c.x1) })).filter((q) => q.x1 > q.x0);
  const areas = [{ x0: c.x0, x1: c.x1, h0: c.base ? c.base.top : low, h1: c.top, out: 0, skin: c.skin }];
  if (c.base) areas.push({ x0: c.x0, x1: c.x1, h0: low, h1: c.base.top, out: 0, skin: c.base.skin });
  for (const b of c.bands) areas.push({ ...b, x0: Math.max(b.x0 ?? c.x0, c.x0), x1: Math.min(b.x1 ?? c.x1, c.x1), out: (b.out || 0) + 0.004, band: true });
  c.skinAt = (x, h) => { let s = c.skin; for (const a of areas) if (x >= a.x0 && x <= a.x1 && h >= a.h0 && h <= a.h1) s = skin(a.skin, 'stucco_smooth'); return s; };
  c.outAt = (x, h) => { let o = 0; for (const a of areas) if (x >= a.x0 && x <= a.x1 && h >= a.h0 && h <= a.h1) o = a.out; return o; };
  // What throws water and soot on the wall under it: [x0, x1, h, how much]
  const ledges = [
    ...c.trims.filter((t) => ['cornice', 'string', 'slab_edge', 'pediment'].includes(t.type)).map((t) => [t.x0, t.x1, t.h0, t.type === 'cornice' ? 1 : 0.6]),
    ...c.balconies.map((t) => [t.x0, t.x1, t.h - (t.slab?.thick ?? 0.15), 0.8]),
    ...c.windows.filter((t) => t.sill && !(t.h0 < 0.5)).map((t) => [t.x0 - 0.1, t.x1 + 0.1, t.h0 - 0.05, 0.9]),
  ].filter((l) => l.every(Number.isFinite));
  for (const a of areas) {
    const s = skin(a.skin, 'stucco_smooth'), inside = holes.filter((q) => q.x0 < a.x1 && q.x1 > a.x0 && q.h0 < a.h1 && q.h1 > a.h0);
    const over = ledges.filter((l) => l[0] < a.x1 && l[1] > a.x0 && l[2] > a.h0 && l[2] < a.h1 + 1);
    const xs = [...new Set([a.x0, a.x1, ...inside.flatMap((q) => [q.x0, q.x1]), ...over.flatMap((l) => [l[0], l[1]])].map((x) => Math.round(x * 1e4) / 1e4))].filter((x) => x > a.x0 - 1e-3 && x < a.x1 + 1e-3).sort((p, q) => p - q);
    const open = new Map(), lay = (r) => { f.under = r.under; f.runs = r.runs; f.quad([r.x0, r.h0, a.out], [r.x1, r.h0, a.out], [r.x1, r.h1, a.out], [r.x0, r.h1, a.out], s, [0, 0, 1]); f.under = 0; };   // pieces side by side that are alike become one
    for (let i = 0; i + 1 < xs.length; i++) {
      const m = (xs[i] + xs[i + 1]) / 2, above = over.filter((l) => l[0] < m && l[1] > m).sort((p, q) => p[2] - q[2]);
      const wall = (from, to) => {
        const cuts = [from, ...above.map((l) => l[2]).filter((h) => h > from + 0.01 && h < to - 0.01), to];
        for (let j = 0; j + 1 < cuts.length; j++) {
          const l = above.find((q) => q[2] >= cuts[j + 1] - 0.01);
          const r = { x0: xs[i], x1: xs[i + 1], h0: cuts[j], h1: cuts[j + 1], under: l && l[2] - cuts[j] < 40 ? l[2] : 0, runs: l ? l[3] : 0 }, key = [r.h0, r.h1, r.under, r.runs].join(), was = open.get(key);
          if (was && was.x1 === r.x0) was.x1 = r.x1; else { if (was) lay(was); open.set(key, r); }
        }
      };
      let h = a.h0;
      for (const q of inside.filter((k) => k.x0 < m && k.x1 > m).sort((p, k) => p.h0 - k.h0)) { if (q.h0 > h) wall(h, q.h0); h = Math.max(h, q.h1); }
      if (h < a.h1) wall(h, a.h1);
    }
    for (const r of open.values()) lay(r);
    if (a.out > 0.01) f.box(a.x0, a.x1, a.h0, a.h1, 0, a.out, s, 'f');
  }
  for (const q of holes) {
    const line = opening(q, f.fine ? f.mid ? 8 : 14 : 6), o = c.outAt((q.x0 + q.x1) / 2, q.h1 - 0.05), s = c.skinAt((q.x0 + q.x1) / 2, q.h1 + 0.02), cheek = q.surround?.style === 'stone' ? skin(q.surround.skin, 'stucco_smooth') : s, deep = o - (q.depth ?? 0.2);
    if (q.head === 'circle') {   // all four corners
      const cx = (q.x0 + q.x1) / 2, cy = (q.h0 + q.h1) / 2, hole = line.map((p) => [...p]);
      for (const [x, h, sx, sh] of [[q.x1, q.h0, 1, -1], [q.x1, q.h1, 1, 1], [q.x0, q.h1, -1, 1], [q.x0, q.h0, -1, -1]]) {
        const arc = [[cx, h], ...hole.filter((p) => (p[0] - cx) * sx > 1e-6 && (p[1] - cy) * sh > 1e-6).sort((u, v) => sx * (u[0] - v[0])), [x, cy]];
        for (let i = 0; i + 1 < arc.length; i++) f.tri([x, h, o], [...arc[i], o], [...arc[i + 1], o], s, [0, 0, 1]);
      }
    } else if (line.length > 4) {   // the corners over an arch
      const m = (q.x0 + q.x1) / 2, right = line.slice(1, -1).filter((p) => p[0] >= m - 1e-6), left = line.slice(1, -1).filter((p) => p[0] <= m + 1e-6);
      for (let i = 0; i + 1 < right.length; i++) f.tri([q.x1, q.h1, o], [...right[i], o], [...right[i + 1], o], s, [0, 0, 1]);
      for (let i = 0; i + 1 < left.length; i++) f.tri([q.x0, q.h1, o], [...left[i], o], [...left[i + 1], o], s, [0, 0, 1]);
    }
    if (!f.fine && q.kind !== 'porch' || q.bare) continue;
    const cx = (q.x0 + q.x1) / 2, ch = (q.h0 + q.h1) / 2;
    // Where another opening lies right beside, there is no cheek but behind it.
    const others = holes.filter((k) => k !== q && k.x0 < q.x1 + 0.03 && k.x1 > q.x0 - 0.03 && k.h0 < q.h1 + 0.03 && k.h1 > q.h0 - 0.03);
    line.flatMap((p, i) => { const r = line[(i + 1) % line.length], cuts = [0, 1], d = [r[0] - p[0], r[1] - p[1]], l = Math.hypot(...d); if (l > 0.05) for (const k of others) for (const [a, vs] of [[0, [k.x0, k.x1]], [1, [k.h0, k.h1]]]) if (Math.abs(d[a]) > 0.05) for (const v of vs) { const t = (v - p[a]) / d[a]; if (t > 0.01 && t < 0.99) cuts.push(t); } cuts.sort((a, b) => a - b); return cuts.slice(1).map((t, k) => ({ p: [p[0] + d[0] * cuts[k], p[1] + d[1] * cuts[k]], r: [p[0] + d[0] * t, p[1] + d[1] * t], i })); }).forEach(({ p, r, i }) => { if (q.jamb && (i === line.length - 1 || !q.jamb[1] && !i || !q.jamb[0] && i === line.length - 2 || q.gap)) return; const mx = (p[0] + r[0]) / 2, mh = (p[1] + r[1]) / 2, dx = r[0] - p[0], dh = r[1] - p[1], l = Math.hypot(dx, dh) || 1, sx = Math.sign((mx - cx) * dh / l - (mh - ch) * dx / l) || 1, ox = mx + dh / l * sx * 0.03, oh = mh - dx / l * sx * 0.03, next = others.filter((k) => ox > k.x0 && ox < k.x1 && oh > k.h0 && oh < k.h1).map((k) => o - (k.depth ?? 0.2)); const from = Math.min(o, ...next); if (from <= deep + 0.001) return; f.quad([...p, from], [...r, from], [...r, deep], [...p, deep], cheek, [cx - (p[0] + r[0]) / 2, ch - (p[1] + r[1]) / 2, 0]); });
  }
}

const PARTS = {};
/** Part modules load on their own, so that one that is broken does not take the others with it. */
export async function loadParts() {
  for (const [name, load] of Object.entries({ openings: () => import('./openings.js'), more: () => import('./more.js'), ground: () => import('./ground.js'), trims: () => import('./trims.js') })) {
    try { Object.assign(PARTS, await load()); } catch (e) { console.error('front part', name, e.message); }
  }
}

export function buildFront(f, spec) {
  f.zone ??= spec.zone;
  for (const raw of spec.sections) buildSection(f, raw, spec.wall);
  for (const u of spec.upper || []) PARTS.upper?.(f, u, spec.wall);
}

// A facet's endpoints are [x, out] on the parent wall. Openings and trims
// use metres along the facet, so even the reveals turn with the brickwork.
function facet(f, raw, name) {
  const { from: [x0, o0], to: [x1, o1], low, top } = raw;
  const end = (x, o) => { const [a, , b] = f.world(x, 0, o); return [a, b]; };
  const face = new Front(f.yard, end(x0, o0), end(x1, o1), f.foot, f.fine, f.seed, f.mid);
  face.zone = f.zone;
  buildSection(face, { ...raw, x0: 0, x1: face.len }, name);
  const s = skin(raw.skin, 'stucco_smooth');
  for (const [h, sign] of [[low, -1], [top, 1]])
    f.quad([x0, h, 0], [x1, h, 0], [x1, h, o1], [x0, h, o0], s, [0, sign, 0]);
  for (const [x, o, sign] of [[x0, o0, -1], [x1, o1, 1]])
    if (raw.return === (sign < 0 ? 'left' : 'right'))
      f.quad([x, low, 0], [x, low, o], [x, top, o], [x, top, 0], s, [sign, 0, 0]);
}

/** One section; the walls of a porch are sections of their own. */
export function buildSection(f, raw, name) {
  const c = { ...raw, skin: skin(raw.skin, 'stucco_smooth') };
  for (const k of LISTS) c[k] = unroll(k === 'ground' && PARTS.gathered ? PARTS.gathered(raw[k]) : raw[k]);
  c.x1 = Math.min(c.x1, f.len); c.x0 = Math.max(0, c.x0);
  PARTS.split?.(c);
  walls(f, c);
  for (const panel of raw.facets || []) facet(f, panel, name);
  for (const part of ['trims', 'windows', 'balconies', 'ground', 'extras']) {
    try { PARTS[part]?.(f, c); } catch (e) { console.error(name, part, e.message); }
  }
}

/** A number of its own for every wall name. */
export const seedOf = (name) => [...String(name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) + 1;

const FAMILY = { sans: '500 60px Avenir, Helvetica, sans-serif', bold: '800 60px Avenir, Helvetica, sans-serif', serif: '400 60px Georgia, serif', script: 'italic 60px "Snell Roundhand", cursive', condensed: '600 62px "Avenir Next Condensed", "Arial Narrow", sans-serif' };
/** Sets a canvas to write a font, given by name or as `name@weight@spacing@slant` (see fontOf in ground.js). */
export function dressPen(k, font) {
  const [name, weight, gap, slant] = String(font).split('@'), base = FAMILY[name] || FAMILY.sans;
  k.font = weight || slant ? `${slant || base.startsWith('italic') ? 'italic ' : ''}${weight || base.match(/^\d+/)?.[0] || 400} ${base.replace(/^(italic|\d+) /, '')}` : base;
  k.letterSpacing = `${gap || 0}px`;
}

/** A drawing made of strokes goes into the pages like a word, 80 high: its font is STROKES and its words are `width:thick~x,y x,y ...|thick~...`; `f` in place of `thick` fills the outline; `width/pitch,first:` leaves of them only the shade under the laths of a shutter. */
export const STROKES = 'strokes', FILLED = 'filled';
const isDrawn = (font) => font === STROKES || font === FILLED;
function drawStrokes(k, words) {
  k.strokeStyle = k.fillStyle = '#fff'; k.lineCap = k.lineJoin = 'round';
  for (const one of words.slice(words.indexOf(':') + 1).split('|')) {
    const [thick, line] = one.split('~'), pts = line.split(' ').map((p) => p.split(',').map(Number));
    k.beginPath(); pts.forEach((p, i) => (i ? k.lineTo(...p) : k.moveTo(...p))); if (thick === 'f') { k.fill(); continue; }
    k.lineWidth = +thick; if (pts.length === 1) k.lineTo(...pts[0]); k.stroke();
  }
  const ribs = /^\d+\/([\d.]+),([\d.]+):/.exec(words); if (!ribs) return;
  const [pitch, first] = [+ribs[1], +ribs[2]], wide = parseFloat(words); k.save(); k.globalCompositeOperation = 'destination-in'; k.fillStyle = 'rgba(255,255,255,.42)'; k.beginPath();
  for (let y = first; y < PLAIN + pitch; y += pitch) k.rect(-8, y - pitch * 0.16, wide + 16, pitch * 0.16);
  k.fill(); k.restore();
}

/** The paint of a stroke beside that of a wall: `seen` of materials.js, for one colour. */
function seenAs(tint) {
  const by = (m, v) => [0, 1, 2].map((i) => m[i] * v[0] + m[i + 3] * v[1] + m[i + 6] * v[2]), held = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const y = by([0.64304, 0.05927, 0.00596, 0.31119, 0.93144, 0.06393, 0.04578, 0.00929, 0.93012], tint).map((v) => held(v, 1e-4, 0.9));
  const v = y.map((q) => { const a = 1 - 0.983729 * q, b = 0.0245786 - 0.432951 * q, c = -0.000090537 - 0.238081 * q; return (Math.sqrt(b * b - 4 * a * c) - b) / (2 * a); });
  return by([1.76474, -0.14703, -0.03634, -0.67578, 1.16025, -0.16244, -0.08896, -0.01322, 1.19877], v).map((q, i) => held(q / 1.75 / [1.5, 1.4, 1.24][i], tint[i] * 0.12, 0.95));
}

/** How high a word is drawn, in pixels: for the distance, as a rule, and for large letters that one may stand before. */
const SMALL = 28, PLAIN = 80, LARGE = 160, HUGE = 256, BIG = 0.4;

/** Metres from lath to lath of a shutter: `shutter_metal` of materials.js. */
const LATH = 0.08;
/** Strokes [[x, h] points, thick] of one colour as a drawing in the pages of the letters: two triangles, however many strokes. `ribs`: only the shade that the laths of a shutter throw on them. */
export function drawn(f, strokes, o, ink, ribs) {
  if (!strokes.length) return;
  let x0 = Infinity, x1 = -Infinity, h0 = Infinity, h1 = -Infinity; for (const [pts, w] of strokes) for (const [x, h] of pts) { x0 = Math.min(x0, x - w); x1 = Math.max(x1, x + w); h0 = Math.min(h0, h - w); h1 = Math.max(h1, h + w); }
  const k = 80 / (h1 - h0), n = (v) => +(v * k).toFixed(1), wide = Math.ceil((x1 - x0) * k);
  f.yard.words.push({ words: `${wide}${ribs ? `/${n(LATH)},${n(h1 % LATH)}` : ''}:${strokes.map(([pts, w]) => `${w ? n(w) : 'f'}~${pts.map(([x, h]) => `${n(x - x0)},${n(h1 - h)}`).join(' ')}`).join('|')}`, font: STROKES, ink, box: [x0, x0 + wide / k, h0, h1], at: (x, h) => f.world(x, h, o), n: f.turn(0, 0, 1) });
}

/** Metres: what is higher would have fewer than 128 dots a metre in a page (docs/game_standards.md) and is built. SAVES: triangles that a drawn colour must save, on average; with less, room in the pages is dearer: all drawn, they were 96 % full. */
const DRAWN = 2, SAVES = 20;
/**
 * Flat shapes { pts: [[x, h] ...], s: skin } one over the other, from `o` outwards by `step`: built while a colour is a quad or less, and drawn, a quad a colour, from the first
 * that would cost more, if that saves enough. `ribbed`: they lie on a shutter, whose laths show.
 */
export function shapes(f, list, o, step, ribbed) {
  const layers = [];
  for (const { pts, s } of list) {
    if (pts.length < 3) continue;
    const xs = pts.map((p) => p[0]), hs = pts.map((p) => p[1]), box = [Math.min(...xs), Math.max(...xs), Math.min(...hs), Math.max(...hs)], key = `${s.m} ${s.t}`, meets = (l) => l.box[0] < box[1] && l.box[1] > box[0] && l.box[2] < box[3] && l.box[3] > box[2];
    let at = -1; for (let i = layers.length - 1; i >= 0; i--) { if (layers[i].key === key) { at = i; break; } if (meets(layers[i])) break; }   // paint goes to its own colour as long as nothing that covers it lies between
    if (at < 0) { layers.push({ key, s, box, list: [pts] }); continue; }
    const l = layers[at]; l.list.push(pts); l.box = [Math.min(l.box[0], box[0]), Math.max(l.box[1], box[1]), Math.min(l.box[2], box[2]), Math.max(l.box[3], box[3])];
  }
  const cost = (l) => l.list.reduce((n, p) => n + p.length - 2, 0), high = layers.some((l) => l.box[3] - l.box[2] > DRAWN); let first = !f.fine || high ? -1 : layers.findIndex((l) => cost(l) > 2); const saved = first < 0 ? 0 : layers.slice(first).reduce((n, l) => n + cost(l) - 2, 0) / (layers.length - first);
  if (saved < SAVES) first = -1;
  layers.forEach((l, i) => {
    const z = o + i * step; if (first < 0 || i < first) { l.list.forEach((p) => f.plate(p, z, l.s)); return; }
    const [x0, x1, h0, h1] = l.box, e = (h1 - h0) * 0.02, k = PLAIN / (h1 - h0 + 2 * e), n = (v) => +(v * k).toFixed(1), wide = Math.ceil((x1 - x0 + 2 * e) * k), a = x0 - e, top = h1 + e;
    f.yard.words.push({ words: `${wide}:${l.list.map((p) => `f~${p.map(([x, h]) => `${n(x - a)},${n(top - h)}`).join(' ')}`).join('|')}`, font: FILLED, ink: l.s.t, box: [a, a + wide / k, h0 - e, top], at: (x, h) => f.world(x, h, z), n: f.turn(0, 0, 1) });
  });
  if (ribbed && first >= 0) drawn(f, layers.slice(first).flatMap((l) => l.list.map((p) => [p, 0])), o + layers.length * step, [0, 0, 0], true);
}

/**
 * The words of the fronts, as shares of ink on the pages of one texture. Equal words are kept once and counted; what no front uses any
 * more makes room when it is needed. Words lie on shelves of their own height. One that finds no room is drawn smaller, and if even that
 * fails it is written down in `missing` and said aloud: never left out in silence.
 */
export class Letters {
  constructor(size = 2048, pages = size > 1024 ? 8 : 2) {
    Object.assign(this, { size, pages: Array.from({ length: pages }, () => ({ next: 0, shelves: [] })), known: new Map(), wide: new Map(), missing: new Map(), coarse: 0, clock: 0, dirty: new Set() });
    this.canvas = document.createElement('canvas'); this.canvas.width = size; this.canvas.height = HUGE;
    this.k = this.canvas.getContext('2d', { willReadFrequently: true });
    this.data = new Uint8Array(size * size * pages);
    this.map = Object.assign(new THREE.DataArrayTexture(this.data, size, size, pages), { format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1 });
    this.map.needsUpdate = true;
    // no depth: the clear part of a sheet would count as a surface where src/engine/finish.js looks for corners, and stand round the words as a pale square
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.material.onBeforeCompile = (s) => {
      s.uniforms.pages = { value: this.map };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float page; varying vec3 vInk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = vec3(uv, page);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray pages; varying vec3 vInk;').replace('#include <map_fragment>', 'diffuseColor.a *= texture(pages, vec3(vInk.xy, floor(vInk.z + .5))).r;')
        // strokes of paint, told by a quarter more than their page, shine in the shade as the wall under them does: materials.js
        .replace('#include <emissivemap_fragment>', 'if (fract(vInk.z) > .1) totalEmissiveRadiance += diffuseColor.rgb * .22 + .01;');
    };
    this.material.customProgramCacheKey = () => 'letters';
  }

  /** Width of a word when it is 80 high, 6 clear at both ends. */
  widthOf(words, font) {
    if (isDrawn(font)) return parseFloat(words);
    const key = `${font}|${words}`;
    if (!this.wide.has(key)) { this.k.setTransform(1, 0, 0, 1, 0, 0); dressPen(this.k, font); this.wide.set(key, Math.ceil(this.k.measureText(words).width) + 12); }
    return this.wide.get(key);
  }

  /** Free room `w` wide on a shelf `H` high: {page, x, y}, or null. */
  room(w, H) {
    const fit = (shelf) => {
      let x = 0;
      for (const q of shelf.words) { if (q.x - x >= w) break; x = q.x + q.w; }
      return x + w <= this.size ? x : -1;
    };
    const all = this.pages.flatMap((p, page) => p.shelves.filter((s) => s.H === H).map((shelf) => ({ page, shelf })));
    for (const { page, shelf } of all) { const x = fit(shelf); if (x >= 0) return { page, shelf, x }; }
    for (const [page, p] of this.pages.entries()) if (p.next + H <= this.size) { const shelf = { y: p.next, H, words: [] }; p.next += H; p.shelves.push(shelf); return { page, shelf, x: 0 }; }
    const forget = (shelf) => { shelf.words = shelf.words.filter((q) => { if (!q.used && this.known.get(q.key)?.includes(q)) this.known.delete(q.key); return q.used; }); };
    for (const { page, shelf } of all.sort((a, b) => Math.max(...a.shelf.words.map((q) => q.last)) - Math.max(...b.shelf.words.map((q) => q.last)))) { forget(shelf); const x = fit(shelf); if (x >= 0) return { page, shelf, x }; }
    // Shelves of another height that nobody needs any more: a whole run of them is laid out anew.
    for (const [page, p] of this.pages.entries()) {
      p.shelves.sort((a, b) => a.y - b.y);
      for (let i = 0; i < p.shelves.length; i++) {
        let j = i, tall = 0;
        while (j < p.shelves.length && tall < H && p.shelves[j].words.every((q) => !q.used)) tall += p.shelves[j++].H;
        if (tall < H) continue;
        const y = p.shelves[i].y, made = []; p.shelves.slice(i, j).forEach(forget);
        for (let h = 0; h + H <= tall; h += H) made.push({ y: y + h, H, words: [] });
        const rest = tall - made.length * H; if (rest) made.push({ y: y + tall - rest, H: rest, words: [] });
        p.shelves.splice(i, j - i, ...made);
        return { page, shelf: made[0], x: 0 };
      }
    }
    return null;
  }

  /** The pieces of a word, each {page, u0, u1, v0, v1, from, to} (shares of its length); asks for room if it is new. */
  place(words, font, H = PLAIN) {
    const key = `${H}|${font}|${words}`, old = this.known.get(key);
    if (old) { old.forEach((q) => { q.used++; q.last = ++this.clock; }); return old; }
    const { size, k } = this, scale = H / PLAIN, whole = Math.ceil(this.widthOf(words, font) * scale), most = size - 4, n = Math.ceil(whole / most), list = [];
    for (let i = 0; i < n; i++) {   // one longer than a page goes on in a second piece
      const from = Math.round(whole * i / n), to = Math.round(whole * (i + 1) / n), pad = n > 1 ? 2 : 0, w = to - from + 2 * pad, at = this.room(w, H);
      if (!at) { this.known.set(key, list); this.free([list]); this.known.delete(key); list.forEach((q) => { q.shelf.words = q.shelf.words.filter((v) => v !== q); }); return null; }
      const { page, shelf, x } = at, y = shelf.y;
      k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, w, H); k.setTransform(scale, 0, 0, scale, pad - from, 0);
      if (isDrawn(font)) drawStrokes(k, words); else { dressPen(k, font); k.fillStyle = '#fff'; k.textBaseline = 'middle'; k.fillText(words, 6, PLAIN / 2 + 3); }
      const px = k.getImageData(0, 0, w, H).data;
      const { data } = this; for (let r = 0; r < H; r++) for (let a = (page * size + y + r) * size + x, end = a + w, b = r * w * 4 + 3; a < end; a++, b += 4) data[a] = px[b];
      const q = { key, page, shelf, x, w, used: 1, last: ++this.clock, u0: (x + pad) / size, u1: (x + pad + to - from) / size, v0: (y + H) / size, v1: y / size, from: from / whole, to: to / whole };
      shelf.words.push(q); shelf.words.sort((a, b) => a.x - b.x); list.push(q);
      this.dirty.add(page);
      this.uploads?.mark(page, x, y, w, H);
    }
    this.known.set(key, list);
    return list;
  }

  /** Sends the pages that were drawn on to the card, each once. */
  send() {
    if (!this.dirty.size) return;
    if (!this.uploads?.send(this.dirty)) {
      for (const page of this.dirty) this.map.addLayerUpdate(page);
      this.map.needsUpdate = true;
    }
    this.dirty.clear();
  }

  /** How high a word of a front should be drawn. */
  height({ words, font, box: [x0, x1, h0, h1] }, far) { const long = this.widthOf(words, font) / PLAIN; return far ? SMALL : font === STROKES ? (h1 - h0 > 1 ? HUGE : LARGE) : font === FILLED ? [SMALL, PLAIN, LARGE, HUGE].find((H) => H >= (h1 - h0) * 256) ?? HUGE : Math.min(h1 - h0, (x1 - x0) / long) > BIG && long * LARGE < this.size ? LARGE : PLAIN; }

  /** Draws the words of a front that is about to come, for at most `ms`; true when all are there. `made.held` keeps them until `fill` has taken them. */
  prepare(made, ms = 4, far = false) {
    const until = performance.now() + ms; made.held ??= []; made.drawn ??= 0;
    while (made.drawn < made.words.length) {
      const w = made.words[made.drawn++], p = this.place(w.words, w.font, this.height(w, far)); if (p) made.held.push(p);
      if (performance.now() > until) return made.drawn >= made.words.length;
    }
    return true;
  }

  /** Fronts that are taken down give back their words. */
  free(held = []) { for (const list of held) for (const q of list) q.used--; }

  /** Lays the words of a front into `part`; returns what it holds, for `free`. `far`: only ever seen from a distance. */
  fill(part, list, far = false) {
    const held = [];
    for (const { words, font, ink, box: [x0, x1, h0, h1], o, dx, dh, n } of list) {
      const long = this.widthOf(words, font) / PLAIN, tall = Math.min(h1 - h0, (x1 - x0) / long), want = this.height({ words, font, box: [x0, x1, h0, h1] }, far);
      let p = null;
      for (const H of [HUGE, LARGE, PLAIN, SMALL]) if (H <= want && (p = this.place(words, font, H))) { if (H < want) this.coarse++; break; }
      if (!p) { const key = `${font}|${words}`; if (!this.missing.has(key)) console.error('no room for the letters of', JSON.stringify(words), this.state()); this.missing.set(key, (this.missing.get(key) || 0) + 1); continue; }
      held.push(p);
      const w = tall * long, a = (x0 + x1) / 2 - w / 2, h = (h0 + h1) / 2, c = new THREE.Color().setRGB(...ink.map((v) => v / 255), THREE.SRGBColorSpace).toArray(), paint = isDrawn(font) ? seenAs(c) : c;
      for (const s of p) {
        const l = a + w * s.from, r = a + w * s.to, q = [[l, h - tall / 2, s.u0, s.v0], [r, h - tall / 2, s.u1, s.v0], [r, h + tall / 2, s.u1, s.v1], [l, h + tall / 2, s.u0, s.v1]];
        for (const i of [0, 1, 2, 0, 2, 3]) { part.position.push(...o.map((v, e) => v + dx[e] * q[i][0] + dh[e] * q[i][1])); part.normal.push(...n); part.uv.push(q[i][2], q[i][3]); part.color.push(...paint); part.page.push(s.page + (isDrawn(font) ? 0.25 : 0)); }
      }
    }
    this.send();
    return held;
  }

  /** How full the pages are. */
  state() {
    const all = [...this.known.values()].flat(), area = (l) => l.reduce((n, q) => n + q.w * q.shelf.H, 0) / (this.size ** 2 * this.pages.length);
    return { words: this.known.size, held: +area(all.filter((q) => q.used > 0)).toFixed(3), laid: +area(all).toFixed(3), coarse: this.coarse, missing: this.missing.size };
  }
}
