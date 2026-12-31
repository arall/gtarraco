import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { isOldTown, random } from './buildings.js';
import { makeStands } from './stands.js';
import { makePlants } from './plants.js';
import { SHADOW } from '../engine/layers.js';
import { ROWS, layRow } from './containers.js';
import { MORE, makePieces, modelAt, shelterGlass } from './pieces.js';
import { steps } from '../engine/steps.js';

const TILE = 120, SEEN = 230, FINE = 28, STEP = 2;
/** While the thin versions are made, for what stands further off than FINE: round things have fewer sides. */
let thin = false;
const sides = (n) => (thin ? Math.max(5, Math.round(n * 0.4)) : n);
/** What scripts/ground/promenade_things.py read off the panoramas of the Rambla Nova. */
const [promenade, signs] = await Promise.all(['promenade', 'signs'].map((name) => fetch(`${import.meta.env.BASE_URL}city/${name}.json`).then((r) => r.json())));   // signs: scripts/city/signs_build.py
const paint = (g, r, gr, b) => {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const c = new THREE.Color().setRGB(r / 255, gr / 255, b / 255, THREE.SRGBColorSpace).toArray(), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c).flat(), 3));
  return g;
};
const box = (w, h, d, x, y, z, c, tilt = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), ...c);
const rod = (r0, r1, h, x, y, z, c, n = 10) => paint(new THREE.CylinderGeometry(r1, r0, h, sides(n)).translate(x, y + h / 2, z), ...c);
const turned = (p, x, z, c, n = 12) => paint(new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(r, h)), sides(n)).translate(x, 0, z), ...c);
const IRON = [38, 42, 42], GREY = [122, 126, 128], WOOD = [122, 82, 50], GLOBE = [236, 230, 214], STEEL = [168, 170, 170], WHITE = [226, 226, 220], OLD = [158, 146, 126], PALE = [196, 194, 186], ORANGE = [226, 142, 40];
// Cast iron under grey-black paint looks about [52, 54, 56] in the shade: the tone curve of the picture takes the rest away.
const CAST = [116, 116, 116], RAMBLA = -Math.atan2(111, 167);

/** A shaft with flutes: every other edge stands back. */
const fluted = (r0, r1, h0, h1, c, n = 32) => {
  if (thin) return rod(r0 * 0.94, r1 * 0.94, h1 - h0, 0, h0, 0, c.map((v) => v * 0.86), 16);
  const g = new THREE.CylinderGeometry(r1, r0, h1 - h0, n, 1, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (i % (n + 1) % 2) { p.setX(i, p.getX(i) * 0.86); p.setZ(i, p.getZ(i) * 0.86); }
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  paint(flat.translate(0, (h0 + h1) / 2, 0), ...c);
  // little light falls into the grooves
  const q = flat.attributes.position, t = flat.attributes.color;
  for (let i = 0; i < q.count; i++) { const f = (q.getY(i) - h0) / (h1 - h0); if (Math.hypot(q.getX(i), q.getZ(i)) < (r0 + (r1 - r0) * f) * 0.93) t.setXYZ(i, t.getX(i) * 0.42, t.getY(i) * 0.42, t.getZ(i) * 0.42); }
  return flat;
};
/** The lamps of the Rambla: the same post for one and for two lanterns. */
const lampPost = () => [turned([[0.215, 0], [0.212, 0.3], [0.19, 0.345], [0.155, 0.36], [0.17, 0.39], [0.165, 0.42], [0.13, 0.45]], 0, 0, CAST, 20), fluted(0.132, 0.096, 0.44, 0.6, CAST), fluted(0.096, 0.09, 0.6, 0.82, CAST),
  turned([[0.09, 0.81], [0.111, 0.83], [0.108, 0.86], [0.113, 0.89], [0.085, 0.91]], 0, 0, CAST, 16), fluted(0.083, 0.068, 0.9, 3.28, CAST)];
/** What holds a lantern, and the works that show through its glass; y is the foot of the glass. */
const holder = (x, y) => (thin ? [turned([[0.058, y - 0.27], [0.116, y - 0.06], [0.119, y]], x, 0, CAST, 14), rod(0.05, 0.05, 0.44, x, y, 0, [150, 152, 152], 12), turned([[0.03, y + 0.6], [0.03, y + 0.65], [0, y + 0.7]], x, 0, CAST, 12)] : [turned([[0.058, y - 0.27], [0.062, y - 0.14], [0.1, y - 0.1], [0.116, y - 0.06], [0.112, y - 0.03], [0.119, y], [0.05, y + 0.01]], x, 0, CAST, 16), rod(0.075, 0.07, 0.09, x, y, 0, [188, 190, 188], 12), rod(0.008, 0.008, 0.36, x, y + 0.09, 0, [120, 122, 122], 5),
  turned([[0.03, y + 0.34], [0.09, y + 0.36], [0.07, y + 0.42], [0.02, y + 0.44]], x, 0, [112, 114, 114], 10), turned([[0.03, y + 0.6], [0.016, y + 0.615], [0.03, y + 0.65], [0.012, y + 0.69], [0, y + 0.7]], x, 0, CAST, 8)]);
const lantern = (x, y) => new THREE.LatheGeometry([[0.115, 0], [0.16, 0.14], [0.19, 0.25], [0.196, 0.31], [0.18, 0.37], [0.14, 0.415], [0.085, 0.435], [0.075, 0.455], [0.084, 0.49], [0.075, 0.53], [0.045, 0.57], [0.03, 0.605]].map(([r, h]) => new THREE.Vector2(r, h + y)), sides(18)).translate(x, 0, 0);
const LANTERNS = { lamp1: [[0, 3.85]], lamp2: [[-0.45, 3.95], [0.45, 3.95]] };

/** A small square table and four chairs with arms. */
const cafe = (top, seat, legs) => [rod(0.2, 0.2, 0.03, 0, 0, 0, legs, 10), rod(0.03, 0.03, 0.7, 0, 0.02, 0, legs, 6), box(0.68, 0.03, 0.68, 0, 0.73, 0, top),
  ...[0, 1, 2, 3].flatMap((i) => [box(0.42, 0.035, 0.42, 0, 0.45, 0, seat), box(0.42, 0.3, 0.03, 0, 0.7, 0.21, seat, -0.14), ...[-1, 1].flatMap((x) => [box(0.035, 0.03, 0.4, x * 0.215, 0.65, 0.02, seat), ...[-0.18, 0.18].map((z) => rod(0.012, 0.012, 0.65, x * 0.2, 0, z, legs, 5))])].map((g) => g.translate(0, 0, 0.7).rotateY(i * Math.PI / 2 + 0.12 * (i % 3 - 1))))];
/** Every piece stands at the origin and faces +z, the street. */
const PIECES = {
  ...makePieces({ box, rod, turned, paint, thin: () => thin }),
  // The cast-iron lamp of the Rambla, with its globes
  globe: () => [turned([[0.24, 0], [0.24, 0.12], [0.17, 0.2], [0.15, 0.7], [0.19, 0.76], [0.09, 0.9], [0.065, 3], [0.09, 3.05], [0.05, 3.2]], 0, 0, IRON),
    ...[-1, 1].flatMap((s) => [paint(new THREE.TorusGeometry(0.26, 0.022, 6, 14, Math.PI).rotateZ(Math.PI).translate(s * 0.28, 3.12, 0), ...IRON), paint(new THREE.SphereGeometry(0.19, 14, 10).translate(s * 0.54, 3.34, 0), ...GLOBE)]),
    rod(0.035, 0.03, 0.4, 0, 3.2, 0, IRON), paint(new THREE.SphereGeometry(0.22, 14, 10).translate(0, 3.8, 0), ...GLOBE)],
  // A lantern on a short post, for the old town
  lantern: () => [turned([[0.16, 0], [0.16, 0.15], [0.08, 0.3], [0.05, 0.5], [0.045, 3.1], [0.09, 3.16]], 0, 0, IRON), paint(new THREE.CylinderGeometry(0.2, 0.12, 0.42, 6).translate(0, 3.4, 0), ...GLOBE),
    paint(new THREE.ConeGeometry(0.26, 0.24, 6).translate(0, 3.73, 0), ...IRON), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.018, 0.44, 0.018, Math.sin(i * 1.047) * 0.17, 3.4, Math.cos(i * 1.047) * 0.17, IRON))],
  // The plain street lamp, its arm over the road
  mast: () => [rod(0.12, 0.12, 0.35, 0, 0, 0, GREY), rod(0.075, 0.045, 7.2, 0, 0.3, 0, GREY), paint(new THREE.CylinderGeometry(0.03, 0.035, 1.5, 8).rotateX(1.42).translate(0, 7.55, 0.72), ...GREY), box(0.26, 0.1, 0.62, 0, 7.66, 1.6, [92, 96, 98]), box(0.2, 0.02, 0.5, 0, 7.6, 1.6, GLOBE)],
  bollard: () => [turned([[0.09, 0], [0.09, 0.1], [0.055, 0.16], [0.05, 0.75], [0.075, 0.79], [0.07, 0.86], [0, 0.91]], 0, 0, IRON)],
  tap: () => [turned([[0.2, 0], [0.18, 0.1], [0.11, 0.2], [0.1, 0.8], [0.2, 0.92], [0.2, 0.98], [0.02, 0.94]], 0, 0, [70, 82, 76]), box(0.03, 0.12, 0.12, 0, 1.0, -0.1, STEEL)],
  redtable: () => cafe([44, 44, 46], [184, 30, 36], [70, 72, 74]), darktable: () => cafe([48, 46, 46], [44, 46, 48], [52, 54, 56]), canetable: () => cafe([146, 108, 66], [172, 122, 74], [128, 88, 52]), steeltable: () => cafe([186, 188, 188], [196, 198, 198], STEEL),
  table: () => [rod(0.2, 0.2, 0.03, 0, 0, 0, STEEL, 12), rod(0.03, 0.03, 0.7, 0, 0.02, 0, STEEL, 8), rod(0.36, 0.36, 0.03, 0, 0.72, 0, [196, 192, 184], 18),
    ...[0, 1, 2, 3].flatMap((i) => { const a = i * Math.PI / 2 + 0.4, r = 0.74; return [box(0.42, 0.04, 0.42, 0, 0.45, 0, WOOD), box(0.42, 0.34, 0.03, 0, 0.74, 0.21, WOOD), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.03, z > 0 ? 0.9 : 0.45, 0.03, x * 0.19, z > 0 ? 0.45 : 0.225, z * 0.19, STEEL))].map((g) => g.translate(0, 0, r).rotateY(a)); })],
  shade: () => [rod(0.025, 0.025, 2.4, 0, 0, 0, STEEL, 8), rod(0.28, 0.28, 0.08, 0, 0, 0, [120, 118, 112], 12), paint(new THREE.ConeGeometry(1.75, 0.5, 4, 1, true).rotateY(Math.PI / 4).translate(0, 2.5, 0), ...[226, 214, 188]),
    ...[0, 1, 2, 3].map((i) => box(2.46, 0.16, 0.015, 0, 2.18, 1.235, [214, 200, 172]).rotateY(i * Math.PI / 2))],
  lamp1: () => [...lampPost(), turned([[0.068, 3.27], [0.085, 3.34], [0.127, 3.47], [0.128, 3.5], [0.07, 3.53], [0.06, 3.6]], 0, 0, CAST, 16), ...holder(0, 3.85)],
  lamp2: () => [...lampPost(), turned([[0.068, 3.27], [0.08, 3.36], [0.122, 3.42], [0.122, 3.45], [0.07, 3.48], [0.075, 3.52], [0.1, 3.58], [0.1, 3.67], [0.065, 3.73], [0.06, 3.78], [0.092, 3.85], [0.088, 3.9], [0.04, 3.93], [0.03, 3.96], [0.036, 3.98], [0, 4.02]], 0, 0, CAST, 16),
    ...[-1, 1].flatMap((s) => [paint(new THREE.CylinderGeometry(0.024, 0.036, 0.34, 8).rotateZ(-s * Math.PI / 2).translate(s * 0.25, 3.63, 0), ...CAST), paint(new THREE.CylinderGeometry(0.012, 0.03, 0.1, 8).rotateZ(-s * Math.PI / 2).translate(s * 0.55, 3.63, 0), ...CAST),
      turned([[0.006, 3.28], [0.022, 3.42], [0.034, 3.54], [0.058, 3.58], [0.07, 3.63], [0.058, 3.69]], s * 0.45, 0, CAST, 10), ...holder(s * 0.45, 3.95)])],
  // The Rambla Nova: white slatted seat, old stone bench, blocks of granite
  seat: () => [...[0.24, 0.13, 0.02, -0.09].map((z) => box(2.06, 0.03, 0.085, 0, 0.44, z, WHITE)), ...[0.53, 0.63, 0.73, 0.83].map((y, i) => box(2.06, 0.075, 0.025, 0, y, -0.19 - i * 0.035, WHITE, -0.33)),
    ...[-0.86, 0.86].flatMap((x) => [box(0.045, 0.045, 0.5, x, 0.405, 0.05, WHITE), box(0.045, 0.5, 0.045, x, 0.62, -0.25, WHITE, -0.33), box(0.045, 0.44, 0.05, x, 0.2, 0.24, WHITE, -0.2), box(0.045, 0.44, 0.05, x, 0.2, -0.2, WHITE, 0.3), box(0.05, 0.05, 0.36, x, 0.64, 0.08, WHITE)])],
  slab: () => [box(1.62, 0.13, 0.5, 0, 0.4, 0, OLD), box(1.54, 0.05, 0.42, 0, 0.31, 0, OLD), box(0.26, 0.34, 0.4, -0.52, 0.15, 0, OLD), box(0.26, 0.34, 0.4, 0.52, 0.15, 0, OLD)],
  block: () => [box(1.95, 0.49, 0.5, 0, 0.265, 0, PALE), box(1.8, 0.1, 0.36, 0, 0, 0, IRON)],
  longblock: () => [box(2.5, 0.5, 0.72, 0, 0.3, 0, [150, 154, 152]), box(2.3, 0.1, 0.55, 0, 0.02, 0, IRON)],
  cube: () => [box(0.5, 0.49, 0.5, 0, 0.265, 0, PALE), box(0.38, 0.1, 0.38, 0, 0, 0, IRON)],
  arrow: () => [rod(0.03, 0.03, 2.66, 0, 0, 0, STEEL, 8), paint(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24).rotateX(Math.PI / 2).translate(0, 2.37, 0.045), ...WHITE), paint(new THREE.CircleGeometry(0.282, 24).translate(0, 2.37, 0.058), 34, 92, 168),
    box(0.26, 0.055, 0.004, -0.05, 2.37, 0.062, WHITE), paint(new THREE.CircleGeometry(0.1, 3).translate(0.12, 2.37, 0.064), ...WHITE)],
  chest: () => [box(0.62, 1.02, 0.5, 0, 0.51, 0, [98, 58, 40]), box(0.8, 0.05, 0.72, 0, 1.12, 0, [84, 48, 34], 0.32)],
  // Blue plastic post in the road
  flex: () => [rod(0.1, 0.1, 0.03, 0, 0, 0, [40, 78, 108], 12), rod(0.045, 0.045, 0.86, 0, 0.02, 0, [44, 96, 134], 10), ...[0.55, 0.72].map((y) => rod(0.047, 0.047, 0.07, 0, y, 0, [206, 212, 212], 10))],
};
const WALLED = { clothes: [1.12, 1.12, 1.6], bench: [1.8, 0.6, 0.8], benchtube: [1.8, 0.6, 0.8], benchwhite: [1.95, 0.6, 0.8], benchcorsini: [1.75, 0.6, 0.8], benchmosaic: [2.1, 0.55, 0.9], fountain4: [1.5, 1.5, 2], fountainarch: [0.6, 0.9, 1.2], fountainwall: [1.4, 1, 2], fountainpillar: [0.85, 0.85, 2], fountainblue: [0.4, 0.4, 1.4], meter: [0.32, 0.32, 1.7], seat: [2.06, 0.6, 0.6], slab: [1.62, 0.5, 0.6], block: [1.95, 0.5, 0.6], longblock: [2.5, 0.72, 0.6], cube: [0.5, 0.5, 0.6], chest: [0.65, 0.5, 1.2], fountain: [1.6, 0.8, 2] };
const SOLID = { hoop: 0.1, hoop2: 0.1, globes: 0.1, imperi: 0.2, column: 0.12, bincorsini: 0.22, pilona: 0.08, pilonaring: 0.08, stoppole: 0.08, flex: 0.05, lamp1: 0.22, lamp2: 0.22, litter: 0.22, lights: 0.1, arrow: 0.05,  globe: 0.2, lantern: 0.12, mast: 0.14, bollard: 0.1, signal: 0.1, bin: 0.2, tap: 0.18, post: 0.24, table: 0.55, redtable: 0.55, darktable: 0.55, canetable: 0.55, steeltable: 0.55 };

/** What a car can knock over: [kg, m/s of the knock that fells it, m/s that it costs the car]. All guessed. Tables and benches stay: people sit there. */
const LAMP = [110, 7, 2.2], POST = [22, 4.5, 0.7], FALLS = { hoop: LAMP, hoop2: LAMP, globes: LAMP, globe: LAMP, imperi: LAMP, column: LAMP, lamp1: LAMP, lamp2: LAMP, lantern: [70, 6, 1.6], mast: [140, 8, 2.6],
  bollard: POST, pilona: POST, pilonaring: POST, flex: [3, 0.8, 0], arrow: [18, 3.5, 0.4], stoppole: [25, 4, 0.6], litter: [18, 2, 0.3], bin: [18, 2, 0.3], bincorsini: [30, 2.5, 0.4], tap: [90, 5, 1.4], meter: [60, 4.5, 1] };

/** The map and the surveys have a point for every container; here a row is one thing, so points close together make one, in their middle. */
function oneRow(list) {
  const rows = [], rest = [];
  for (const t of list) {
    if (t[0] !== 'recycling') { rest.push(t); continue; }
    const row = rows.find((r) => r.some((o) => Math.hypot(o[1] - t[1], o[2] - t[2]) < 4));
    if (row) row.push(t); else rows.push([t]);
  }
  const mean = (r, i) => r.reduce((n, t) => n + t[i], 0) / r.length;
  return [...rest, ...rows.map((r) => ['recycling', mean(r, 1), mean(r, 2), r[0][3]])];
}

/** Where one sits on a piece: [to the right, out, turn against its front, height]. */
const cafeSeats = (r, a) => [0, 1, 2, 3].map((i) => { const t = a(i); return [Math.sin(t) * r, Math.cos(t) * r, t + Math.PI, 0.47]; });
const SEATS = { bench: [[-0.45, 0.02, 0, 0.47], [0.45, 0.02, 0, 0.47]], seat: [[-0.55, 0.04, 0, 0.46], [0.55, 0.04, 0, 0.46]], slab: [[-0.4, 0.05, 0, 0.46], [0.4, 0.05, 0, 0.46]], table: cafeSeats(0.74, (i) => i * Math.PI / 2 + 0.4) };
for (const k of ['benchtube', 'benchwhite', 'benchcorsini', 'benchmosaic']) SEATS[k] = SEATS.bench;
for (const k of ['redtable', 'darktable', 'canetable', 'steeltable']) SEATS[k] = cafeSeats(0.7, (i) => i * Math.PI / 2 + 0.12 * (i % 3 - 1));

/** Every piece as one shape, and a thinner one of those that are worth it. */
export function pieceShapes() {
  const shapes = Object.fromEntries(Object.entries(PIECES).map(([k, make]) => [k, mergeGeometries(make())])), slim = {};
  thin = true; for (const [k, make] of Object.entries(PIECES)) { const g = mergeGeometries(make()); if (shapes[k].attributes.position.count > 900 && g.attributes.position.count < shapes[k].attributes.position.count * 0.75) slim[k] = g; } thin = false;
  return { shapes, slim };
}

export function makeFurniture(list, ground, blocks) {
  ground.busStops=[];
  const group = new THREE.Group(), material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const { shapes, slim } = pieceShapes(), tiles = new Map(), rnd = random(77), seats = [], rows = [];
  // Metres along the Rambla Nova and to its right hand, as in scripts/ground/promenade_things.py
  const along = (x, z) => [(x + 270) * 0.83282 + (z - 28) * 0.55355, (z - 28) * 0.83282 - (x + 270) * 0.55355];
  const put = (kind, x, z, turn, surveyed) => {
    if (ROWS[kind]) {
      const row = layRow(kind, x, z, turn, ground, (a, b) => !blocks.push({ x: a, z: b }, 0.05, ground.top(a, b))); rows.push(row);
      row.cans.forEach(({ ring: [a, b, c, d], y }, i) => { blocks.add(a, b, y + 1.6); blocks.add(c, d, y + 1.6); if (!i) blocks.add(d, a, y + 1.6); if (i === row.cans.length - 1) blocks.add(b, c, y + 1.6); });
      return;
    }
    const key = `${kind},${Math.floor(x / TILE)},${Math.floor(z / TILE)},${surveyed ? 1 : 0}`;
    if (!tiles.has(key)) tiles.set(key, []);
    const r = SOLID[kind], thing = FALLS[kind] && { kind, x, z, turn, r: r ?? WALLED[kind][0] / 2, weight: FALLS[kind], lines: [] }, line = (...q) => { const s = blocks.add(...q); if (thing) { s.thing = thing; thing.lines.push(s); } };
    tiles.get(key).push([x, z, turn, thing]);
    if (kind==='stop' || kind==='stoppole') {
      ground.busStops.push({x,z,turn,shelter:kind==='stop',thing});
      if (kind==='stop') {
        const c=Math.cos(turn),s=Math.sin(turn),at=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
        line(at(-1.9,-.5),at(1.9,-.5),ground.top(x,z)+2.3);
        line(at(-1,-.12),at(1,-.12),ground.top(x,z)+.5);
      }
    }
    if (r) { const top = ground.at(x, z) + 1.2; line([x - r, z - r], [x + r, z + r], top); line([x - r, z + r], [x + r, z - r], top); }
    if (WALLED[kind]) {
      const [w, d, h] = WALLED[kind], c = Math.cos(turn), s = Math.sin(turn), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * w / 2 * c + v * d / 2 * s, z - u * w / 2 * s + v * d / 2 * c]);
      q.forEach((p, i) => line(p, q[(i + 1) % 4], ground.at(x, z) + h));
    }
  };
  const fountains = promenade.things.filter(([kind]) => kind === 'fountain');
  // The rows of the Rambla were noted with their fronts to the houses; the order of the colours is the one seen from the road.
  for (const [kind, x, z, turn] of promenade.things) { if (kind === 'lights') continue; const model = modelAt(kind, x, z) ?? kind; if (model) put(model, x, z, kind === 'recycling' ? turn + Math.PI : turn, true); }
  for (const thing of MORE) put(...thing);
  for (const [kind, x, z, turn, shade] of oneRow(list)) {
    if (kind === 'signal' || kind === 'lights') continue;   // src/street/signals.js has them all
    const model = modelAt(kind, x, z);
    if (model === '') continue;
    if (kind === 'tap' && fountains.some((f) => Math.hypot(f[1] - x, f[2] - z) < 2)) continue;
    const rambla = Math.abs((x + 541) * 0.548 - (z + 167) * 0.837) < 26 && x > -900 && x < 190, [s, t] = along(x, z);
    if (s > 215 && s < 480 && t > -31 && t < 6 && ['bench', 'bin', 'recycling'].includes(kind)) continue;
    if (kind === 'lamp') {
      if (s > -15 && s < 390 && t > -34 && t < 14) continue;   // surveyed
      // The panoramas show the same two lamps all along: two lanterns on the walk, one on the pavements. West of it none was looked at.
      if (rambla && s > -525) put(t > -20 && t < -4 ? 'lamp2' : 'lamp1', x, z, RAMBLA);
      else put(model ?? (isOldTown(x, z) ? 'lantern' : rambla ? 'globe' : x > -700 && x < 230 ? 'hoop' : 'mast'), x, z, turn);
    }
    else put(model ?? (kind === 'stop' && shade === 'pole' ? 'stoppole' : kind), x, z, turn);
    if (kind === 'table' && rnd() < 0.7 && shade !== 0) put('shade', x + 0.1, z + 0.1, turn);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), all = [], pairs = [], glasses = {}, thinGlasses = {}, last = new THREE.Vector3(NaN, 0, 0);
  // Frosted glass, unlit by day
  const glass = new THREE.MeshLambertMaterial({ color: 0xdfe5e6, transparent: true, opacity: 0.62, depthWrite: false });
  const clear = new THREE.MeshLambertMaterial({ color: 0xc4d4d6, transparent: true, opacity: 0.2, depthWrite: false });
  for (const [key, spots] of tiles) {
    // Surveyed ones stand by the copings of the beds but on the walk, which is as high as the terrain.
    const foot = key.endsWith(',1') && !/^(lamp|mast)/.test(key) ? (x, z) => (along(x, z)[0] < 209.5 ? ground.at(x, z) : ground.top(x, z)) : (x, z) => ground.top(x, z);
    const inst = new THREE.InstancedMesh(shapes[key.split(',')[0]], material, spots.length);
    spots.forEach(([x, z, turn], i) => inst.setMatrixAt(i, m.compose(new THREE.Vector3(x, foot(x, z) - 0.01, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(1, 1, 1))));
    inst.castShadow = inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst); all.push(inst);
    for (const [x, z, turn] of spots) for (const [u, v, a, high] of SEATS[key.split(',')[0]] || []) seats.push({ x: x + u * Math.cos(turn) + v * Math.sin(turn), z: z - u * Math.sin(turn) + v * Math.cos(turn), y: foot(x, z) - 0.01, yaw: turn + a + Math.PI, high, table: /table/.test(key) });
    // The same places once more with the thin shape: `update` shares them out.
    const kind = key.split(',')[0], twin = slim[kind] && new THREE.InstancedMesh(slim[kind], material, spots.length);
    if (twin) { inst.castShadow = false; twin.instanceMatrix.copy(inst.instanceMatrix); twin.receiveShadow = true; twin.computeBoundingSphere(); group.add(twin); all.push(twin); }
    const pair = twin && { places: inst.instanceMatrix.array.slice(), fine: [inst], thin: [twin] };
    if (pair) pairs.push(pair);
    // The thin shape throws the shadow of all of a row, wherever they stand
    const cast = twin && new THREE.InstancedMesh(slim[kind], material, spots.length);
    if (cast) { cast.instanceMatrix.copy(inst.instanceMatrix); cast.castShadow = true; cast.userData.only = 1 << SHADOW; cast.computeBoundingSphere(); group.add(cast); all.push(cast); }
    if (kind === 'stop') {
      const panes = new THREE.InstancedMesh(shelterGlass(), clear, spots.length);
      panes.instanceMatrix = inst.instanceMatrix; panes.renderOrder = 3; panes.computeBoundingSphere();
      group.add(panes); all.push(panes);
      if (pair) { const far = new THREE.InstancedMesh(panes.geometry, clear, spots.length); far.instanceMatrix = twin.instanceMatrix; far.renderOrder = 3; far.computeBoundingSphere(); group.add(far); all.push(far); pair.fine.push(panes); pair.thin.push(far); }
    }
    const bulbs = LANTERNS[key.split(',')[0]];
    // Felled: gone from the row; what falls is a mesh of its own.
    spots.forEach(([x, z, , thing], i) => {
      if (!thing) return;
      if (!shapes[kind].boundingBox) shapes[kind].computeBoundingBox();
      Object.assign(thing, { y: foot(x, z) - 0.01, high: shapes[kind].boundingBox.max.y, fell() {
        if (thing.stopPanel) thing.stopPanel.visible=false;
        for (const l of thing.lines) l.top = -Infinity;
        m.makeScale(0, 0, 0).setPosition(x, thing.y, z); if (pair) { m.toArray(pair.places, i * 16); pair.near = null; last.x = NaN; cast.setMatrixAt(i, m); cast.instanceMatrix.needsUpdate = true; } else { inst.setMatrixAt(i, m); inst.instanceMatrix.needsUpdate = true; }
        const o = new THREE.Group(); o.add(new THREE.Mesh(shapes[kind], material)); if (bulbs) o.add(new THREE.Mesh(glasses[bulbs.length], glass)); return o;
      } });
    });
    if (bulbs) {
      glasses[bulbs.length] ??= mergeGeometries(bulbs.map(([x, y]) => lantern(x, y)));
      const panes = new THREE.InstancedMesh(glasses[bulbs.length], glass, spots.length);
      panes.instanceMatrix = inst.instanceMatrix; panes.receiveShadow = true; panes.renderOrder = 3; panes.computeBoundingSphere();
      group.add(panes); all.push(panes);
      if (pair) {
        thin = true; thinGlasses[bulbs.length] ??= mergeGeometries(bulbs.map(([x, y]) => lantern(x, y))); thin = false;
        const far = new THREE.InstancedMesh(thinGlasses[bulbs.length], glass, spots.length);
        far.instanceMatrix = twin.instanceMatrix; far.receiveShadow = true; far.renderOrder = 3; far.computeBoundingSphere();
        group.add(far); all.push(far); pair.fine.push(panes); pair.thin.push(far);
      }
    }
  }
  // Near by every container is a model of its own; from further off, and for the shadow, a row is one shape.
  for (const row of rows) {
    const one = (g) => { const o = new THREE.InstancedMesh(g, material, 1); o.setMatrixAt(0, m); return o; }, add = (o) => { o.computeBoundingSphere(); group.add(o); return o; }, y = row.cans[0].y;
    row.fine = row.cans.map(({ name, matrix }) => { m.fromArray(matrix); const o = one(shapes[name]); o.receiveShadow = true; return add(o); });
    const whole = mergeVertices(mergeGeometries(row.cans.map(({ name, matrix }) => (slim[name] ?? shapes[name]).clone().applyMatrix4(m.fromArray(matrix)).translate(-row.x, -y, -row.z)))); m.makeTranslation(row.x, y, row.z);
    row.thin = one(whole); row.thin.receiveShadow = true; add(row.thin); row.cast = one(whole); row.cast.castShadow = true; row.cast.userData.only = 1 << SHADOW; add(row.cast);
  }
  const showRows = (eye) => { for (const { x, z, fine, thin, cast } of rows) { const d = Math.hypot(x - eye.x, z - eye.z), near = d < FINE; for (const o of fine) o.visible = near; thin.visible = !near && d < SEEN; cast.visible = d < SEEN; } };
  group.userData.rows = rows;
  // Every single piece is fine or thin by its own distance.
  let classify, pending = false, ready;
  if (new URLSearchParams(location.search).get('lod') === 'gpu' && navigator.gpu) {
    const points = [];
    for (const p of pairs) for (let i=0; i<p.places.length; i+=16) points.push(p.places[i+12],p.places[i+14]);
    import('./furniture_gpu.js').then(m => m.classifyOnGPU(new Float32Array(points)))
      .then(fn => { classify = fn; }).catch(() => { classify = null; });
  }
  const share = (eye) => {
    let moved = !(eye.distanceToSquared(last) < STEP * STEP), flags;
    if (ready) {
      if (eye.distanceToSquared(ready.eye) < STEP * STEP) {
        flags = ready.flags; last.copy(ready.eye); moved = true;
      }
      ready = null;
    }
    if (moved && !flags && classify && eye.distanceToSquared(last) < 4 * STEP * STEP) {
      if (!pending) {
        pending = true;
        const at = eye.clone();
        classify(at.x,at.z,FINE).then(flags => { ready = { flags, eye: at }; })
          .catch(() => { classify = null; }).finally(() => { pending = false; });
      }
      moved = false;
    }
    if (moved && !flags) last.copy(eye);
    let offset = 0;
    for (const p of pairs) {
      if (moved) {
        let changed = !p.near;
        p.near ??= new Uint8Array(p.places.length / 16);
        for (let j = 0; j < p.near.length; j++) {
          const fine = flags ? flags[offset+j] : +((p.places[j*16+12]-eye.x)**2 + (p.places[j*16+14]-eye.z)**2 < FINE*FINE);
          if (p.near[j] !== fine) { p.near[j] = fine; changed = true; }
        }
        offset += p.near.length;
        if (changed) {
          const n = [0, 0];
          for (let i = 0; i < p.places.length; i += 16) { const k = 1-p.near[i/16]; (k ? p.thin : p.fine)[0].instanceMatrix.array.set(p.places.subarray(i, i + 16), 16 * n[k]++); }
          [p.fine, p.thin].forEach((l, k) => { l[0].instanceMatrix.needsUpdate = true; for (const m of l) m.count = n[k]; });
        }
      }
      for (const l of [p.fine, p.thin]) for (const m of l) m.visible &&= m.count > 0;
    }
  };
  group.userData.seats = seats;
  const stands = makeStands([...promenade.stands, ...signs], ground, blocks); stands.name = 'signs'; group.add(stands); group.userData.hang = stands.userData.hang;
  const plants = makePlants(promenade.plants, promenade.soil, ground);
  group.add(plants);
  const gone = steps(), close = new Uint8Array(all.length);
  group.userData.update = (camera) => {
    plants.userData.update(camera);
    if (gone(camera.position)) all.forEach((i, n) => { close[n] = +(i.boundingSphere.center.distanceTo(camera.position) - i.boundingSphere.radius < SEEN); });
    for (let n = 0; n < all.length; n++) all[n].visible = close[n] === 1;
    showRows(camera.position); share(camera.position);   // which also hides those that have none to draw
  };
  return group;
}
