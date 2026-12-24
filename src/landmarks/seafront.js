import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from '../buildings.js';
import { coverMaterial, gridMesh, loadKinds, reader } from './cover.js';
import { bushLeaf, bushShape, raisePalms } from './palms.js';

/**
 * What is seen from the railing of the Balcó: gardens and street under the rock, the slope with its parapet, the railway with its masts, the station,
 * the footbridge, the sea road with its red walk, rocks, beach, the marina and, far off, the harbour. Plain forms, for eyes 100 m and more away.
 * Measured by scripts/balco.py: ground, walls, palms, trees (laser); masts, roofs, jetties, sheds (orthophoto). Guessed: train, boats, cranes, ships.
 */
const base = import.meta.env.BASE_URL + 'city/', TAU = Math.PI * 2, lin = (t) => new THREE.Color().setRGB(...t.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
export async function loadSeafront() {
  const get = (n, k) => fetch(base + n).then((r) => { if (!r.ok) throw new Error(n); return r[k](); }), [s, raw, kinds] = await Promise.all([get('seafront.json', 'json'), get('seafront.bin', 'arrayBuffer'), loadKinds(base + 'seafront.png')]);
  s.h = Float32Array.from(new Int16Array(raw), (v) => v / 100); s.at = reader(s, s.h); s.kinds = kinds; return s;
}
export function prepareSeafront(s, city, ground) {
  const wide = ground.nx - 1, cells = new Uint8Array(wide * (ground.nz - 1)), before = ground.at.bind(ground);
  for (const c of s.cells) { cells[c] = 1; ground.holes[c] = 1; const i = c % wide, j = Math.floor(c / wide); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ground.h[(j + b) * ground.nx + i + a] = s.at(ground.x0 + (i + a) * ground.step, ground.z0 + (j + b) * ground.step); }
  const mine = (x, z) => cells[Math.floor((z - ground.z0) / ground.step) * wide + Math.floor((x - ground.x0) / ground.step)];
  ground.at = (x, z) => (mine(x, z) ? s.at(x, z) : before(x, z));
  city.walls = city.walls.filter((w) => !(w.p.length > 1 && w.p.every(([x, z]) => mine(x, z) || (x > 20 && x < 150 && z > 322 && z < 432))));
  city.trees = [...city.trees.filter(([x, z]) => !mine(x, z)), ...s.grove.map(([x, z, h, w]) => [x, z, h, 0, { k: h > 5.5 ? 'pine' : 'carob', at: [x, z], h, low: h * (h > 5.5 ? 0.32 : 0.12), w, full: 1, lean: [0, 0] }])];
}

/** Coloured faces gathered into one mesh. */
class Heap {
  constructor() { this.pos = []; this.col = []; }
  quad(a, b, c, d, t) { this.pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) this.col.push(...t); }
  bar(a, b, w, t, h = w) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[2]), s = flat > 0.01 * l ? [-d[2] / flat * w / 2, 0, d[0] / flat * w / 2] : [w / 2, 0, 0], u = flat > 0.01 * l ? [-d[0] * d[1] / flat / l * h / 2, flat / l * h / 2, -d[2] * d[1] / flat / l * h / 2] : [0, 0, h / 2]; const P = (p, i, j) => p.map((v, k) => v + s[k] * i + u[k] * j), Q = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; Q.forEach(([i, j], k) => { const [m, n] = Q[(k + 1) % 4]; this.quad(P(a, i, j), P(b, i, j), P(b, m, n), P(a, m, n), t); }); }
  /** Upright walls round a plan and a flat lid. */
  block(ring, y0, y1, side, top = side) { ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], side); }); for (const t of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) { this.pos.push(...t.flatMap((i) => [ring[i][0], y1, ring[i][1]])); for (let i = 0; i < 3; i++) this.col.push(...top); } }
  /** A long shed: `way` the turn of its ridge, a low gable, dark doors. */
  shed(x, z, long, wide, h, way, side, roof, y = 0, rise = 0.14) { const c = Math.cos(way), s = Math.sin(way), P = (u, v, k) => [x + u * c - v * s, y + k, z + u * s + v * c], L = long / 2, W = wide / 2, r = h + wide * rise; for (const v of [-W, W]) { this.quad(P(-L, v, 0), P(L, v, 0), P(L, v, h), P(-L, v, h), side); this.quad(P(-L, v, h), P(L, v, h), P(L, 0, r), P(-L, 0, r), roof); } for (const u of [-L, L]) { this.quad(P(u, -W, 0), P(u, W, 0), P(u, W, h), P(u, -W, h), side); this.quad(P(u, -W, h), P(u, W, h), P(u, 0, r), P(u, 0, r), side); } }
  mesh(material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m; }
}
const C = { steel: lin([152, 156, 156]), rail: lin([104, 88, 78]), stone: lin([176, 154, 128]), coping: lin([206, 190, 166]), brick: lin([128, 84, 70]), pale: lin([222, 218, 208]), white: lin([238, 238, 234]), glass: lin([96, 120, 128]), dark: lin([58, 60, 62]), ochre: lin([226, 184, 118]), grey: lin([162, 164, 162]), blue: lin([84, 108, 168]), red: lin([172, 62, 46]), orange: lin([226, 116, 44]), roof: lin([206, 210, 208]), quay: lin([188, 182, 170]), deck: lin([150, 152, 150]), wood: lin([170, 122, 92]), lattice: lin([172, 172, 164]) };
const MASTS = [[277.5, 310, 285.5, 326], [241.5, 329, 250.5, 344.5], [212.5, 345.5, 224.5, 366], [190, 358, 202.5, 381.5], [167, 371.8, 175.5, 389], [138.5, 388.5, 146.5, 400], [116.7, 402.5, 128.7, 418], [88.7, 421.7, 99.5, 437.7], [62.7, 439, 72.5, 452.7], [41, 461.7, 58, 485], [20, 487, 34, 506], [-2.5, 507.5, 11.7, 525.5], [-28, 526, -13, 546], [-58, 551, -43, 571], [-90, 576, -74, 597], [-122, 601, -105, 622], [-155, 627, -137, 648], [-190, 655, -172, 676], [-226, 682, -209, 705]];
const BRIDGE = [[32, 431, 23.6], [49, 418, 23.3], [78, 399, 22.4], [86, 397.6, 22], [91, 401, 21.6], [92, 406, 21.3], [89.5, 413.5, 20.9], [64, 430.5, 18.8], [39.5, 447, 16.4], [34, 453, 16.1], [32.3, 461, 16], [36, 468, 15.9], [56, 492, 15.7]], SPUR = [[33, 463, 16], [22, 460.5, 15.6], [10, 461, 14.6], [-8, 464, 13.4]];
const JETTIES = [[-202.5, 799, -112.5, 863.5], [-220.5, 826, -133.5, 890.5], [-240, 853, -151.5, 917.5], [-262.5, 886, -182, 944]];

function railway(s, city, blocks) {
  const h = new Heap(), wire = [], lattice = (a, b, wide, n, t) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], flat = Math.hypot(d[0], d[2]) > 0.5, o = flat ? [0, wide, 0] : [wide, 0, 0], P = (f, k) => a.map((v, i) => v + d[i] * f + o[i] * k); for (const k of [0, 1]) h.bar(P(0, k), P(1, k), 0.09, t); for (let i = 0; i < n; i++) h.bar(P(i / n, i % 2), P((i + 1) / n, (i + 1) % 2), 0.05, t); };
  for (const [x0, z0, x1, z1] of MASTS) { const [a, b] = [s.at(x0, z0), s.at(x1, z1)], top = Math.max(s.at((x0 + x1) / 2, (z0 + z1) / 2), Math.min(a, b)) + 6.9, low = Math.min(a, b, top - 7); lattice([x0, low, z0], [x0, top + 0.6, z0], 0.42, 8, C.lattice); lattice([x1, low, z1], [x1, top + 0.6, z1], 0.42, 8, C.lattice); lattice([x0, top, z0], [x1, top, z1], 0.6, 14, C.lattice); }
  // contact wire and the cable that carries it over the main tracks
  const long = city.rails.filter((r) => r.length > 7 && r.some(([x, z]) => x > -230 && z > 300 && z < 700));
  for (const r of long.slice(0, 6)) for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i], r[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 9)); for (let j = 0; j < n; j++) { const p = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], [u, v] = [p(j / n), p((j + 1) / n)], y = (q) => s.at(...q); if (u[0] < -230 || u[1] < 300) continue; for (const o of [5.4, 6.5]) wire.push(u[0], y(u) + o, u[1], v[0], y(v) + o, v[1]); } }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: 0x3a3c3c, transparent: true, opacity: 0.45 }));
  // roofs of the platforms
  const slab = (r, y, t, tone, foot) => { h.block(r, y, y + t, tone); const [a, b, c, d] = r, n = 9; for (let i = 0; i <= n; i++) { const f = i / n, p = [0, 1].map((k) => (a[k] + b[k]) / 2 * (1 - f) + (c[k] + d[k]) / 2 * f); h.bar([p[0], foot, p[1]], [p[0], y, p[1]], 0.28, C.steel); } };
  slab([[-65.5, 538], [-62.8, 543.5], [-127.8, 595], [-130.5, 589]], 10.2, 0.35, C.white, 6); slab([[-77.5, 527.5], [-73, 531.5], [-126.5, 574.5], [-131, 570]], 10.8, 0.3, C.pale, 6);
  // a commuter train at the platform
  const track = city.rails.filter((r) => r.some(([x, z]) => Math.hypot(x + 89, z - 552.5) < 60)).sort((a, b) => b.length - a.length)[0];
  if (track) {
    const p = [...track].sort((a, b) => a[0] - b[0]), at = (x) => { for (let i = 0; i + 1 < p.length; i++) if (p[i + 1][0] >= x) { const f = (x - p[i][0]) / (p[i + 1][0] - p[i][0] || 1); return [x, p[i][1] + (p[i + 1][1] - p[i][1]) * f]; } return p.at(-1); };
    for (let c = 0; c < 4; c++) { const [a, b] = [at(-104 + c * 20.6), at(-85 + c * 20.6)], y = s.at(...a) + 0.6, B = (y0, y1, w, t) => h.bar([a[0], (y0 + y1) / 2, a[1]], [b[0], (y0 + y1) / 2, b[1]], w, t, y1 - y0); B(y, y + 0.5, 2.4, C.dark); B(y + 0.5, y + 1.5, 2.9, C.white); B(y + 1.5, y + 2.35, 2.92, C.glass); B(y + 2.35, y + 3.2, 2.9, C.white); B(y + 1.2, y + 1.42, 2.95, C.orange); B(y + 3.2, y + 3.5, 2, C.grey); for (const e of [a, b]) void e; }
  }
  // the footbridge on slim posts, with its lift
  for (const line of [BRIDGE, SPUR]) for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], A = [a[0], a[2], a[1]], B = [b[0], b[2], b[1]], up = (p, k) => [p[0], p[1] + k, p[2]]; h.bar(A, B, 3, C.deck, 0.45); const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), o = [-d[1] / l * 1.4, d[0] / l * 1.4]; for (const e of [-1, 1]) { const S = (p, k) => [p[0] + o[0] * e, p[1] + k, p[2] + o[1] * e]; h.bar(S(A, 1.25), S(B, 1.25), 0.07, C.steel); h.bar(S(A, 0.7), S(B, 0.7), 0.05, C.steel); const n = Math.ceil(l / 2.2); for (let j = 0; j <= n; j++) { const q = A.map((v, k) => v + (B[k] - v) * j / n); h.bar(S(q, 0.2), S(q, 1.25), 0.05, C.steel); } } if (l > 9) for (const f of l > 20 ? [0.3, 0.8] : [0.6]) { const x = a[0] + d[0] * f, z = a[1] + d[1] * f; h.bar([x, s.at(x, z), z], [x, a[2] + (b[2] - a[2]) * f, z], 0.45, C.steel); } void up; }
  { const [x, z] = [57.5, 494], y = s.at(x, z), r = [[x - 2, z - 1], [x + 0.5, z - 3], [x + 2.6, z - 0.2], [x, z + 2]]; h.block(r, y, 19.4, C.glass, C.steel); for (const p of r) h.bar([p[0], y, p[1]], [p[0], 19.6, p[1]], 0.3, C.steel); blocks.add(r[0], r[2], y + 3); }
  return [h, lines];
}

function walls(s, blocks) {
  const h = new Heap(), run = (line, make) => { for (let i = 0; i + 1 < line.length; i++) make(line[i], line[i + 1], i); };
  // stone parapet of the street, wall and railings by the tracks, wall of the red walk
  run(s.parapet, (a, b) => { h.bar([a[0], a[2] - 0.1, a[1]], [b[0], b[2] - 0.1, b[1]], 0.45, C.stone, 2); h.bar([a[0], a[2] + 0.95, a[1]], [b[0], b[2] + 0.95, b[1]], 0.6, C.coping, 0.14); blocks.add([a[0], a[1]], [b[0], b[1]], Math.max(a[2], b[2]) + 1); });
  run(s.fence, (a, b) => { h.bar([a[0], a[2] + 0.35, a[1]], [b[0], b[2] + 0.35, b[1]], 0.25, C.brick, 1.3); for (const k of [1.35, 1.9]) h.bar([a[0], a[2] + k, a[1]], [b[0], b[2] + k, b[1]], 0.05, C.steel); for (const f of [0, 0.5]) { const p = a.map((v, k) => v + (b[k] - v) * f); h.bar([p[0], p[2] + 1, p[1]], [p[0], p[2] + 2, p[1]], 0.07, C.steel); } blocks.add([a[0], a[1]], [b[0], b[1]], Math.max(a[2], b[2]) + 1.5); });
  run(s.wall, (a, b, i) => { h.bar([a[0], a[2] + 0.1, a[1]], [b[0], b[2] + 0.1, b[1]], 0.4, C.coping, 1.1); blocks.add([a[0], a[1]], [b[0], b[1]], Math.max(a[2], b[2]) + 0.8); if (i % 2) { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), x = a[0] + d[1] / l * 1.6, z = a[1] - d[0] / l * 1.6; h.bar([x, a[2] + 0.45, z], [x + d[0] / l * 1.8, a[2] + 0.45, z + d[1] / l * 1.8], 0.5, C.wood, 0.12); } });
  // the high wall under the Baixada del Toro
  run(s.baixada, (a, b) => { const top = (p) => Math.max(p[3], p[2] + 1) + 0.9, n = Math.max(1, Math.ceil((top(a) - a[2]) / 5)); for (let j = 0; j < n; j++) { const f = (p, k) => p[2] - 0.6 + (top(p) - p[2] + 0.6) * k, t = C.stone.map((v) => v * (0.92 + 0.12 * ((j * 5 + Math.round(a[0])) % 3) / 2)); h.quad([a[0], f(a, j / n), a[1]], [b[0], f(b, j / n), b[1]], [b[0], f(b, (j + 1) / n), b[1]], [a[0], f(a, (j + 1) / n), a[1]], t); } h.bar([a[0], top(a), a[1]], [b[0], top(b), b[1]], 0.5, C.coping, 0.2); blocks.add([a[0], a[1]], [b[0], b[1]], 999); });
  // breakwater of the marina
  run(s.mole, (a, b) => h.block([[a[0], a[1]], [b[0], b[1]], [b[0] - 1.2, b[1] + 0.4], [a[0] - 1.2, a[1] + 0.4]], 1, 5.6, C.coping));
  return h;
}

function harbour() {
  const h = new Heap();
  // by the marina: the arc with its yellow roof, the black wedge, towers
  h.block([[-253.5, 815.5], [-252, 790], [-243, 769], [-228, 751], [-210, 740.5], [-192, 737.5], [-196, 744], [-243, 806]], 3, 11.4, C.pale, C.ochre); h.block([[-153, 730], [-87, 802], [-93, 811], [-168, 751]], 3, 11, C.dark, lin([92, 92, 90]));
  for (const [x0, z0, x1, z1, y] of [[-396, 781, -377, 807, 24], [-352, 832, -318, 863, 32], [-398, 884, -348, 933, 19.6], [-350, 966, -315, 1000, 11]]) { h.block([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 3, y, C.pale, C.grey); for (let k = 6; k < y - 1; k += 3.2) h.block([[x0 - 0.2, z0 - 0.2], [x1 + 0.2, z0 - 0.2], [x1 + 0.2, z1 + 0.2], [x0 - 0.2, z1 + 0.2]], k, k + 1.4, C.glass); }
  for (const [a, b, c, d] of JETTIES) h.bar([a, 0.55, b], [c, 0.55, d], 2, C.brick, 0.35);
  // the commercial harbour behind: land, sheds, silos, cranes
  h.block([[-440, 960], [-470, 1010], [-590, 1262], [-650, 1320], [-660, 1450], [-670, 1640], [-700, 1720], [-800, 1790], [-1000, 1870], [-1400, 2060], [-1800, 2270], [-1990, 2400], [-2000, 2180], [-1780, 1810], [-1700, 1760], [-1200, 1570], [-830, 1400], [-820, 1330], [-870, 1150], [-630, 1205], [-600, 1190], [-480, 970]], -3, 3.6, C.quay);
  const W = -0.41; for (const [x, z, l, w, y, side, roof] of [[-800, 1487, 100, 58, 12, C.blue, C.blue], [-712, 1450, 72, 60, 12, C.white, C.roof], [-856, 1612, 370, 45, 13, C.grey, C.roof], [-1012, 1762, 270, 40, 12, C.white, C.roof], [-812, 1675, 150, 38, 10, C.pale, C.roof], [-1162, 1687, 150, 80, 13, C.white, C.roof], [-1325, 1750, 160, 75, 13, C.pale, C.roof], [-1320, 1830, 160, 45, 11, C.grey, C.roof], [-1531, 1887, 250, 120, 15, C.white, C.roof], [-1456, 2012, 230, 100, 15, C.grey, C.roof], [-1244, 1906, 130, 110, 14, C.white, C.roof], [-1690, 2110, 140, 90, 13, C.blue, C.grey], [-900, 1530, 90, 60, 11, C.white, C.roof], [-740, 1355, 80, 28, 9, C.white, C.roof], [-1180, 1105, 110, 80, 16, C.white, C.roof], [-1290, 1075, 90, 50, 14, C.ochre, C.roof]]) h.shed(x, z, l, w, y, W, side, roof, 3.6, 0.08);
  for (let i = 0; i < 8; i++) { const a = -0.41, u = (i % 4) * 25 - 38, v = i < 4 ? -13 : 13, x = -969 + u * Math.cos(a) - v * Math.sin(a), z = 1562 + u * Math.sin(a) + v * Math.cos(a), r = 11.5, R = Array.from({ length: 12 }, (_, k) => [x + Math.cos(k / 12 * TAU) * r, z + Math.sin(k / 12 * TAU) * r]); h.block(R, 3.6, 31, C.roof, C.grey); }
  h.shed(-1072, 1528, 85, 24, 52, W, C.grey, C.grey, 3.6, 0.02); h.shed(-1048, 1518, 22, 20, 64, W, C.pale, C.grey, 3.6, 0.02);
  for (const [x, z, turn, tone] of [[-912, 1425, 0.6, C.grey], [-1069, 1475, 2.2, C.blue], [-1187, 1537, 0.3, C.red], [-1215, 1545, 1.4, C.grey], [-1250, 1562, 2.6, C.grey], [-1456, 1650, 0.9, C.blue], [-1500, 1672, 2, C.red], [-1125, 1150, 1, C.grey], [-1200, 1175, 0.2, C.grey], [-1530, 1300, 2.4, C.blue]]) { const c = Math.cos(turn), s = Math.sin(turn); for (const [u, v] of [[5, 5], [-5, 5], [-5, -5], [5, -5]]) h.bar([x + u, 3.6, z + v], [x + u * 0.4, 20, z + v * 0.4], 0.9, tone); h.bar([x, 20, z], [x, 31, z], 3.4, tone); h.bar([x, 27, z], [x + c * 30, 52, z + s * 30], 1.3, tone); h.bar([x, 36, z], [x + c * 30, 52, z + s * 30], 0.4, tone); h.bar([x, 31, z], [x, 37, z], 1, tone); h.bar([x, 28, z], [x - c * 8, 28, z - s * 8], 2.6, tone); h.bar([x + c * 30, 52, z + s * 30], [x + c * 30, 12, z + s * 30], 0.25, C.dark); }
  // ships: one at the quay, the others at anchor before the town
  const ship = (x, z, l, turn, hull, house = C.white) => { const c = Math.cos(turn), s = Math.sin(turn), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], w = l * 0.075; h.block([P(-l / 2, -w), P(l * 0.36, -w), P(l / 2, 0), P(l * 0.36, w), P(-l / 2, w)], -1, l * 0.045, hull); h.block([P(-l * 0.44, -w * 0.9), P(-l * 0.32, -w * 0.9), P(-l * 0.32, w * 0.9), P(-l * 0.44, w * 0.9)], l * 0.045, l * 0.15, house); h.block([P(-l * 0.28, -w * 0.7), P(l * 0.3, -w * 0.7), P(l * 0.3, w * 0.7), P(-l * 0.28, w * 0.7)], l * 0.045, l * 0.06, C.brick); };
  ship(-1444, 1615, 125, W, C.red); ship(1500, 3300, 170, 0.35, C.red); ship(520, 3900, 190, 0.2, C.dark); ship(-250, 4200, 180, -0.1, C.dark); ship(2600, 3100, 160, 0.5, C.blue); ship(900, 4600, 200, 0.3, C.brick);
  return h;
}

function boats(group, rnd) {
  const c = (g, t) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); f.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: f.attributes.position.count }, () => t).flat(), 3)); return f; };
  const hull = new THREE.CylinderGeometry(1, 0.7, 0.16, 5, 1).scale(0.5, 1, 0.17), shape = (mast) => mergeGeometries([c(hull.clone().translate(0, 0.06, 0), C.white), c(new THREE.BoxGeometry(0.36, 0.09, 0.2).translate(-0.06, 0.18, 0), C.white), c(new THREE.BoxGeometry(0.37, 0.04, 0.205).translate(-0.06, 0.18, 0), C.dark), ...(mast ? [c(new THREE.BoxGeometry(0.014, 1.35, 0.014).translate(0.06, 0.8, 0), C.steel), c(new THREE.BoxGeometry(0.42, 0.045, 0.035).translate(-0.16, 0.32, 0), C.blue)] : [])]);
  const lists = [[], []], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const row = (x0, z0, x1, z1, sides) => { const l = Math.hypot(x1 - x0, z1 - z0), d = [(x1 - x0) / l, (z1 - z0) / l]; for (const e of sides) for (let t = 2; t < l - 1; t += 3.9) { if (rnd() < 0.08) continue; const size = 7.5 + rnd() * 3.5, o = (1.6 + size / 2) * e, x = x0 + d[0] * t - d[1] * o, z = z0 + d[1] * t + d[0] * o; lists[rnd() < 0.42 ? 1 : 0].push(m.compose(new THREE.Vector3(x, 0.35, z), q.setFromAxisAngle(up, Math.atan2(-d[0] * e, -d[1] * e)), new THREE.Vector3(size, size, size)).clone()); } };
  for (const j of JETTIES) row(...j, [1, -1]); row(-180, 781, -76, 860, [1]); row(-74, 866, -128, 944, [1]);
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true }); lists.forEach((l, k) => { const o = new THREE.InstancedMesh(shape(k === 1), paint, l.length); l.forEach((v, i) => o.setMatrixAt(i, v)); o.computeBoundingSphere(); o.computeBoundingBox(); group.add(o); });
}

export function makeSeafront(s, city, ground, blocks, terrain, pairs) {
  const group = new THREE.Group(), rnd = random(88), paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  group.name = 'seafront';
  // drawn a little low, so that the paint of the roads and the sleepers, laid on the measured heights, stay over it
  const floor = gridMesh(s, ground, [s.h], () => 0, coverMaterial(terrain, s.kinds, s), 120); floor.position.y = -0.05; group.add(floor);
  const [rails, wires] = railway(s, city, blocks); group.add(rails.mesh(paint), wires, walls(s, blocks).mesh(paint), harbour().mesh(paint)); boats(group, rnd);
  // rocks before the beach and round the marina
  const stone = new THREE.IcosahedronGeometry(1, 0), p = stone.attributes.position, k = random(3), moved = new Map(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); if (!moved.has(key)) moved.set(key, [0.75 + k() * 0.5, 0.65 + k() * 0.4, 0.75 + k() * 0.5]); const f = moved.get(key); p.setXYZ(i, p.getX(i) * f[0], p.getY(i) * f[1], p.getZ(i) * f[2]); } stone.computeVertexNormals();
  const heaps = new Map(), rock = new THREE.MeshLambertMaterial({ color: 0xffffff }), drop = (x, z, y, r) => { const key = `${Math.floor(x / 90)},${Math.floor(z / 90)}`; if (!heaps.has(key)) heaps.set(key, []); heaps.get(key).push([new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3(r, r * 0.85, r)), 0.42 + rnd() * 0.24]); };
  const strewn = (A, B, each, size, y) => { for (let i = 0; i + 1 < Math.min(A.length, B.length); i++) for (let j = 0; j < each; j++) { const f = rnd(), t = rnd(), P = (L, u) => [L[i][0] + (L[i + 1][0] - L[i][0]) * u, L[i][1] + (L[i + 1][1] - L[i][1]) * u], [a, b] = [P(A, f), P(B, f)], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, r = size * (0.7 + 0.6 * rnd()); drop(x, z, y ? y(t) : s.at(x, z) + r * 0.2, r); } };
  strewn(s.rocks[0], s.rocks[1], 7, 0.95); const mole = []; s.mole.slice(0, -1).forEach((a, i) => { const b = s.mole[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let j = 0; j < n; j++) mole.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }); const out = mole.map((q, i) => { const n = mole[Math.min(i + 1, mole.length - 1)], m = mole[Math.max(i - 1, 0)], l = Math.hypot(n[0] - m[0], n[1] - m[1]); return [q[0] + (n[1] - m[1]) / l * 13, q[1] - (n[0] - m[0]) / l * 13]; }); strewn(mole, out, 9, 1.35, (t) => 3.8 - 4.2 * t);
  for (const l of heaps.values()) { const o = new THREE.InstancedMesh(stone, rock, l.length), c = new THREE.Color(); l.forEach(([m, v], i) => { o.setMatrixAt(i, m); o.setColorAt(i, c.setRGB(v, v * 0.88, v * 0.72)); }); o.computeBoundingSphere(); o.computeBoundingBox(); o.receiveShadow = true; group.add(o); }
  // scrub on the slope over the tracks, hedges of the red walk
  const wild = [], put = (x, z, r, tone) => wild.push([new THREE.Matrix4().compose(new THREE.Vector3(x, s.at(x, z) - 0.1, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * TAU), new THREE.Vector3(r, r * (0.8 + 0.4 * rnd()), r)), tone]);
  { const [A, B] = s.talus, at = (L, f) => { const u = f * (L.length - 1), i = Math.min(L.length - 2, Math.floor(u)); return [0, 1].map((k2) => L[i][k2] + (L[i + 1][k2] - L[i][k2]) * (u - i)); }; const clump = Array.from({ length: 46 }, () => [rnd(), 0.1 + 0.8 * rnd()]); for (let i = 0; i < 640; i++) { const [cf, ct] = clump[Math.floor(rnd() * 46)], f = Math.min(0.999, Math.max(0, cf + (rnd() + rnd() - 1) * 0.03)), t = Math.min(0.92, Math.max(0.06, ct + (rnd() + rnd() - 1) * 0.3)), [a, b] = [at(A, f), at(B, f)]; put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.6 + rnd() * 1.2, [[2.0, 1.95, 1.65], [2.1, 1.65, 1.1], [1.2, 1.15, 0.9]][Math.floor(rnd() * 2.6)]); } }
  s.wall.forEach((a, i) => { if (i % 3 === 0 && i + 1 < s.wall.length) { const b = s.wall[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let j = 0; j < 3; j++) put(a[0] + (b[0] - a[0]) * j / 3 + (b[1] - a[1]) / l * 3.6, a[1] + (b[1] - a[1]) * j / 3 - (b[0] - a[0]) / l * 3.6, 0.9, [1.2, 1.15, 0.9]); } });
  const shrub = new THREE.InstancedMesh(bushShape(2, 7), bushLeaf(), wild.length), tone = new THREE.Color(); wild.forEach(([m, t], i) => { shrub.setMatrixAt(i, m); shrub.setColorAt(i, tone.setRGB(...t)); }); shrub.computeBoundingSphere(); shrub.computeBoundingBox(); shrub.receiveShadow = true; group.add(shrub);
  // Washingtonias of the street
  for (let i = 0; i < s.fans.length; i += 6) { const list = s.fans.slice(i, i + 6).map(([x, z, y, h]) => { for (const e of [1, -1]) blocks.add([x - 0.25, z - 0.25 * e], [x + 0.25, z + 0.25 * e], y + 3); return { at: [x, y, z], stem: Math.max(3, h - 1.3), size: 1.75, girth: 1.15, lean: [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5] }; }), [near, far] = raisePalms('washingtonia', list, 31 + i); pairs.add(near, far, 22); }
  return group;
}
