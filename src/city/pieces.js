import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { WIDE } from './containers.js';

/**
 * The models of street furniture that are really found in Tarragona, and which of them stands where (`modelAt`).
 * Read off the panoramas with scripts/city/furniture_views.py; sizes of the bins, benches, containers and meters after the sheets of like products
 * (bin of Barcelona 0.95 m, NeoBarcino bench 1.8 m, side loaded container of 3200 l, Strada meter 1.57 m).
 * Guessed: the backs of what is seen from one side only, the reliefs of the iron fountains, and every model in a place no panorama shows.
 */
const IRON = [44, 48, 50], CAST = [104, 106, 106], POLE = [112, 122, 128], GREEN = [74, 112, 104], BRASS = [178, 142, 74], WOOD = [128, 88, 68], DARKWOOD = [94, 74, 64], WHITE = [228, 228, 224], GLOW = [236, 234, 224], STEEL = [168, 172, 174], BODY = [112, 116, 120], BLACK = [30, 32, 33], RED = [204, 52, 40], STONE = [182, 176, 164], YELLOW = [224, 182, 66];
const LIDS = { blue: [58, 76, 118], yellow: [212, 180, 84], brown: [112, 80, 70], green: [84, 142, 142], grey: [176, 184, 182] }, PANELS = { ...LIDS, green: [68, 122, 94], grey: [138, 148, 150] };

export const makePieces = ({ box, rod, turned, paint, thin }) => {
  /** A bar bent through points. */
  const tube = (points, r, c, n = 14) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), thin() ? Math.ceil(n / 2) : n, r, thin() ? 4 : 7), ...c);
  const ball = (r, x, y, z, c, flat = 1) => paint(new THREE.SphereGeometry(r, thin() ? 8 : 18, thin() ? 6 : 12).scale(1, flat, 1).translate(x, y, z), ...c);
  /** A sheet that looks to +z; `back` turns it to the other side. */
  const sheet = (w, h, x, y, z, c, tilt = 0, back = false) => { const g = new THREE.PlaneGeometry(w, h).rotateX(tilt).translate(x, y, z); return paint(back ? g.rotateY(Math.PI) : g, ...c); };
  const disc = (r, x, y, z, c, back = false) => { const g = new THREE.CircleGeometry(r, thin() ? 8 : 20).translate(x, y, z); return paint(back ? g.rotateY(Math.PI) : g, ...c); };
  /** A body through rings [height, half width, half depth, radius of the corners]. */
  const loft = (rings, c, crease = 0.55) => {
    const k = thin() ? 1 : 4, n = 4 * (k + 1), p = [], index = [];
    for (const [y, a, b, r] of rings) for (let q = 0; q < 4; q++) for (let i = 0; i <= k; i++) { const w = (q + i / k) * Math.PI / 2; p.push(Math.cos(w) * r + (q === 0 || q === 3 ? a - r : r - a), y, Math.sin(w) * r + (q < 2 ? b - r : r - b)); }
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const u = j * n + i, v = j * n + (i + 1) % n; index.push(u, u + n, v, v, u + n, v + n); }
    const top = (rings.length - 1) * n; for (let i = 1; i + 1 < n; i++) index.push(top, top + i + 1, top + i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index);
    return paint(toCreasedNormals(g, crease), ...c);
  };
  /** Laid round an upright cylinder of radius r. */
  const wrap = (g, r) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, q = r + p.getZ(i); p.setXYZ(i, Math.sin(a) * q, p.getY(i), Math.cos(a) * q); } g.computeVertexNormals(); return g; };

  // ---------------------------------------------------------------- containers
  const stickers = (w, z, round) => [false, true].flatMap((back) => {
    const s = [sheet(0.3, 0.36, -w * 0.12, 0.83, z, WHITE, 0, back), disc(0.105, -w * 0.12, 0.88, z + 0.004, [36, 118, 76], back), sheet(0.13, 0.03, -w * 0.12, 0.88, z + 0.007, WHITE, 0, back), sheet(0.2, 0.035, -w * 0.12, 0.71, z + 0.004, RED, 0, back)];
    for (const x of [-1, 1]) for (let i = 0; i < 5; i++) s.push(sheet(0.12, 0.09, x * (w / 2 - (round ? 0.2 : 0.13)), 0.34 + i * 0.09, z, i % 2 ? WHITE : RED, 0, back));
    return s;
  });
  /** The older kind: a hood of its own colour on both sides. */
  const hooded = (tint) => {
    const w = WIDE[tint] / 2, c = LIDS[tint];
    return [loft([[0.03, w - 0.02, 0.74, 0.1], [0.2, w, 0.76, 0.1], [0.24, w - 0.03, 0.72, 0.09], [1.08, w - 0.01, 0.75, 0.1]], BODY),
      loft([[1.03, w, 0.79, 0.1], [1.09, w, 0.79, 0.1], [1.12, w - 0.03, 0.76, 0.1], [1.3, w - 0.07, 0.7, 0.12], [1.5, w - 0.16, 0.52, 0.12], [1.56, w - 0.2, 0.44, 0.1]], c), box(w * 1.5, 0.025, 0.84, 0, 1.565, 0, [142, 148, 150]),
      ...[1, -1].map((s) => ball(0.17, 0, 1.24, s * 0.7, c.map((v) => v * 0.72), 0.24)), rod(0.075, 0.075, 0.03, 0, 1.575, 0, STEEL), rod(0.035, 0.035, 0.1, 0, 1.6, 0, STEEL), rod(0.055, 0.055, 0.03, 0, 1.69, 0, STEEL), ...stickers(w * 2, 0.752)];
  };
  /** The newer kind: a round grey back, the colour only on the flap. */
  const rounded = (tint) => {
    const w = WIDE[tint] / 2, line = [[1, 0.75], [1.15, 0.735], [1.3, 0.69], [1.43, 0.61], [1.54, 0.48], [1.61, 0.32]], c = PANELS[tint];
    const flap = (s) => line.slice(0, -1).map(([y, z], i) => { const [y1, z1] = line[i + 1], l = Math.hypot(y1 - y, z1 - z), a = Math.atan2(z - z1, y1 - y); return sheet(w * 1.42, l + 0.01, 0, (y + y1) / 2 + Math.sin(a) * 0.016, (z + z1) / 2 + Math.cos(a) * 0.016, c, -a, s < 0); });
    return [loft([[0.03, w - 0.03, 0.76, 0.12], [0.16, w, 0.78, 0.14], [0.22, w - 0.04, 0.74, 0.14], ...line.map(([y, z], i) => [y, w - 0.04 - i * i * 0.006, z, 0.16 + i * 0.01]), [1.63, w - 0.26, 0.22, 0.12]], BODY, 0.7),
      ...flap(1), ...flap(-1), rod(0.075, 0.075, 0.03, 0, 1.63, 0, STEEL), rod(0.035, 0.035, 0.1, 0, 1.65, 0, STEEL), rod(0.055, 0.055, 0.03, 0, 1.74, 0, STEEL), ...stickers(w * 2, 0.762, true)];
  };
  /** For clothes: an orange case with a hatch under a pitched roof. */
  const clothes = () => { const O = [190, 98, 62], D = [120, 46, 26]; return [loft([[0.05, 0.56, 0.56, 0.02], [1.68, 0.56, 0.56, 0.02], [1.86, 0.56, 0.3, 0.02]], O, 0.2), box(0.86, 0.3, 0.03, 0, 1.42, 0.565, D), box(0.7, 0.03, 0.06, 0, 1.3, 0.59, STEEL), ...[-0.26, 0, 0.26].map((x) => disc(0.075, x, 1.08, 0.564, D)), ...[0.92, 0.84, 0.76, 0.6, 0.52].map((y, i) => sheet(0.62 - i % 3 * 0.12, 0.025, 0, y, 0.564, D))]; };

  // ---------------------------------------------------------------- lamps
  /** The green hoop that holds a flat hood, the lamp of most streets; y is where it leaves the post. */
  const hoop = (x, y) => [rod(0.045, 0.045, 0.2, x, y - 0.06, 0, GREEN), tube([-1, -0.92, -0.7, -0.38, 0, 0.38, 0.7, 0.92, 1].map((u) => [x + u * 0.3, y + 0.46 - Math.sqrt(1 - u * u) * 0.34, 0]), 0.024, GREEN, 20), rod(0.024, 0.024, 0.07, x - 0.3, y + 0.44, 0, GREEN, 6), rod(0.024, 0.024, 0.07, x + 0.3, y + 0.44, 0, GREEN, 6),
    turned([[0, 0.51], [0.25, 0.51], [0.26, 0.49], [0.33, 0.49], [0.335, 0.53], [0.29, 0.6], [0.17, 0.66], [0, 0.68]].map(([r, h]) => [r, h + y]), x, 0, GREEN, 22), turned([[0, 0.47], [0.16, 0.48], [0.25, 0.508]].map(([r, h]) => [r, h + y]), x, 0, GLOW, 18)];
  const post = (h, c = POLE) => [rod(0.1, 0.1, 0.03, 0, 0, 0, c), rod(0.075, 0.07, 1.4, 0, 0, 0, c, 12), turned([[0.07, 1.38], [0.085, 1.4], [0.085, 1.44], [0.05, 1.47]], 0, 0, BRASS, 12), rod(0.052, 0.045, h - 1.42, 0, 1.42, 0, c, 10)];
  /** The arm of a lamp with two heads: down from the collar and up again. */
  const arms = (y, reach, c) => [-1, 1].map((s) => tube([[s * 0.09, y + 0.42, 0], [s * 0.09, y + 0.08, 0], [s * 0.15, y - 0.07, 0], [s * 0.3, y - 0.12, 0], [s * reach, y - 0.05, 0]], 0.024, c));
  const globes = () => { const c = [186, 192, 188]; return [...post(4.1, c), ...arms(3.55, 0.52, c), rod(0.03, 0.02, 0.3, 0, 4.08, 0, c, 8), box(0.2, 0.07, 0.07, 0, 3.86, 0, c), ...[-0.52, 0.52].flatMap((x) => [rod(0.09, 0.11, 0.1, x, 3.48, 0, GREEN), ball(0.27, x, 3.82, 0, GLOW)])]; };
  /** Six-sided lantern on a thick column: Via de l'Imperi Romà. */
  const imperi = () => { const R = 0.21, r = 0.12, y = 4.12, six = [0, 1, 2, 3, 4, 5].map((i) => i * Math.PI / 3); return [turned([[0.2, 0], [0.2, 0.25], [0.16, 0.32], [0.15, 0.9], [0.17, 0.94], [0.17, 1], [0.115, 1.06], [0.105, 3.9], [0.135, 3.93], [0.135, 4.02], [0.08, 4.1]], 0, 0, IRON, 16),
    paint(new THREE.CylinderGeometry(R, r, 0.62, 6, 1, true).translate(0, y + 0.43, 0), 206, 212, 210), paint(new THREE.CylinderGeometry(r, 0.07, 0.12, 6).translate(0, y + 0.06, 0), ...IRON), paint(new THREE.CylinderGeometry(0.06, R + 0.04, 0.16, 6).translate(0, y + 0.82, 0), ...IRON), rod(0.02, 0.005, 0.14, 0, y + 0.88, 0, IRON, 6),
    ...six.map((a) => tube([[Math.sin(a) * r, y + 0.12, Math.cos(a) * r], [Math.sin(a) * R, y + 0.74, Math.cos(a) * R]], 0.014, IRON, 1))]; };
  /** Plain dark column with a band of light and a spotlight on its head: Plaça Corsini. */
  const column = () => [rod(0.14, 0.14, 0.02, 0, 0, 0, [84, 92, 98]), rod(0.085, 0.085, 4.2, 0, 0, 0, [84, 92, 98], 14), rod(0.078, 0.078, 0.62, 0, 4.2, 0, GLOW, 14), rod(0.085, 0.085, 0.3, 0, 4.82, 0, [84, 92, 98], 14), tube([[0, 5.1, 0], [0, 5.25, 0.05], [0, 5.32, 0.16]], 0.03, [84, 92, 98], 6), box(0.2, 0.1, 0.34, 0, 5.34, 0.3, [84, 92, 98], 0.45), box(0.15, 0.01, 0.26, 0, 5.285, 0.28, GLOW, 0.45)];

  // ---------------------------------------------------------------- seats
  const ends = (x, make) => x.flatMap(make);
  /** Cast iron with scrolls and six planks. */
  const barcino = () => [...[0.27, 0.145, 0.02].map((z) => box(1.8, 0.035, 0.11, 0, 0.44 + z * 0.06, z, DARKWOOD)), ...[[0.56, -0.12], [0.685, -0.155], [0.81, -0.19]].map(([y, z]) => box(1.8, 0.11, 0.035, 0, y, z, DARKWOOD, -0.27)),
    ...ends([-0.76, 0.76], (x) => [tube([[x, 0.02, 0.36], [x, 0.12, 0.27], [x, 0.28, 0.3], [x, 0.41, 0.26]], 0.026, IRON, 10), tube([[x, 0.02, -0.34], [x, 0.14, -0.22], [x, 0.3, -0.16], [x, 0.42, -0.1], [x, 0.64, -0.17], [x, 0.87, -0.25]], 0.026, IRON, 14), tube([[x, 0.41, 0.3], [x, 0.4, 0.1], [x, 0.4, -0.1]], 0.024, IRON, 6), tube([[x, 0.2, -0.2], [x, 0.27, 0.02], [x, 0.2, 0.27]], 0.02, IRON, 10),
      tube([[x, 0.41, 0.28], [x, 0.54, 0.36], [x, 0.65, 0.28], [x, 0.6, 0.18], [x, 0.54, 0.24]], 0.02, IRON, 14), tube([[x, 0.65, 0.28], [x, 0.66, 0.08], [x, 0.62, -0.16]], 0.024, IRON, 8), tube([[x, 0.43, 0.02], [x, 0.53, 0.09], [x, 0.6, 0.01], [x, 0.53, -0.07], [x, 0.45, 0]], 0.014, IRON, 12)])];
  /** Red-brown planks between bent grey tubes. */
  const tubular = () => [...[0.25, 0.125, 0].map((z) => box(1.8, 0.035, 0.11, 0, 0.44 + z * 0.08, z, WOOD)), ...[[0.55, -0.12], [0.675, -0.16], [0.8, -0.2]].map(([y, z]) => box(1.8, 0.11, 0.035, 0, y, z, WOOD, -0.3)),
    ...ends([-0.86, 0.86], (x) => [tube([[x, 0, 0.36], [x, 0.45, 0.33], [x, 0.62, 0.27], [x, 0.67, 0.1], [x, 0.66, -0.14]], 0.022, STEEL, 16), tube([[x, 0, -0.3], [x, 0.4, -0.1], [x, 0.62, -0.13], [x, 0.86, -0.22]], 0.022, STEEL, 12), tube([[x, 0.42, 0.34], [x, 0.4, 0.1], [x, 0.41, -0.1]], 0.02, STEEL, 6)])];
  /**
   * White slats along one curve that rolls over at both ends, on cast legs like branches: the Rambla Nova and Via de l'Imperi Romà.
   * Measured on the Rambla from four panoramas, 2 cm sure: 2.0 m long, 0.75 high, feet 0.52 apart, the curve and the legs from the side.
   * Counted to one more or less: 17 slats. Guessed: how thick the slats and the iron are.
   */
  const rolled = () => {
    const curve = new THREE.CatmullRomCurve3([[0.33, 0.35], [0.285, 0.385], [0.2, 0.39], [0.08, 0.37], [0, 0.368], [-0.075, 0.41], [-0.13, 0.5], [-0.175, 0.6], [-0.215, 0.69], [-0.26, 0.735], [-0.31, 0.74], [-0.345, 0.705]].map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
    const bar = (points, r, n, far, round = 5) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), thin() ? far : n, r, thin() ? 3 : round), ...WHITE);
    const foot = (x, z) => paint(new THREE.CylinderGeometry(0.02, 0.04, 0.07, thin() ? 3 : 7, 1, true).translate(x, 0.035, z), ...WHITE);
    // From afar a slat is its broad side and one edge
    const slat = (w, h, d) => (thin() ? mergeGeometries([new THREE.PlaneGeometry(w, h).translate(0, 0, d / 2), new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, h / 2, 0)]) : new THREE.BoxGeometry(w, h, d));
    const slats = Array.from({ length: 17 }, (_, i) => { const p = curve.getPointAt(i / 16), t = curve.getTangentAt(i / 16); return paint(slat(i === 0 || i === 16 ? 2.04 : 2, 0.043, 0.03).rotateX(Math.atan2(t.z, t.y)).translate(0, p.y, p.z), ...WHITE); });
    return [...slats, bar([[0, 0.4, -0.09], [0, 0.5, -0.15], [0, 0.6, -0.195], [0, 0.7, -0.24]], 0.009, 3, 1, 4),
      ...ends([-0.885, 0.885], (x) => [foot(x, 0.265), foot(x, -0.26),
        bar([[x, 0.03, 0.262], [x, 0.12, 0.225], [x, 0.21, 0.15], [x, 0.265, 0.06], [x, 0.28, 0.01], [x, 0.3, -0.05], [x, 0.345, -0.13], [x, 0.42, -0.165], [x, 0.58, -0.215], [x, 0.7, -0.26], [x, 0.71, -0.31]], 0.02, 13, 7, 6),
        bar([[x, 0.03, -0.258], [x, 0.12, -0.205], [x, 0.205, -0.13], [x, 0.255, -0.05], [x, 0.28, 0.01], [x, 0.3, 0.09], [x, 0.345, 0.19], [x, 0.355, 0.27], [x, 0.33, 0.3]], 0.02, 10, 6, 6),
        bar([[x, 0.2, 0.165], [x, 0.26, 0.168], [x, 0.34, 0.185]], 0.013, 2, 1), bar([[x, 0.2, -0.135], [x, 0.27, -0.14], [x, 0.35, -0.135]], 0.013, 2, 1),
        ...(thin() ? [] : [bar([[x, 0.35, 0.15], [x, 0.345, 0.05], [x, 0.345, 0], [x, 0.39, -0.08], [x, 0.44, -0.15]], 0.012, 6, 1, 4), ...[[0.02, 0.318, 0.03], [0.255, 0.318, 0.028]].map(([z, y, r]) => paint(new THREE.TorusGeometry(r, 0.008, 3, 9).rotateY(Math.PI / 2).translate(x, y, z), ...WHITE))])])];
  };
  /** Iron back like a web and a seat of blue tiles. */
  const mosaic = () => [...Array.from({ length: 14 }, (_, i) => box(0.142, 0.035, 0.42, (i - 6.5) * 0.145, 0.45, 0.02, [[88, 104, 130], [122, 134, 142], [76, 88, 112], [132, 136, 124]][(i * 5) % 4])), box(2.08, 0.05, 0.02, 0, 0.44, 0.24, IRON), box(2.08, 0.05, 0.02, 0, 0.44, -0.2, IRON),
    tube([[-1.03, 0.86, -0.24], [-0.5, 0.92, -0.25], [0, 0.94, -0.25], [0.5, 0.92, -0.25], [1.03, 0.86, -0.24]], 0.02, IRON, 16), tube([[-1.02, 0.54, -0.21], [0, 0.54, -0.21], [1.02, 0.54, -0.21]], 0.014, IRON, 4),
    ...[-1, 1].flatMap((s) => [...[0.16, 0.34, 0.52, 0.7, 0.88].map((u) => tube([[s * 0.06, 0.55, -0.21], [s * u * 0.6, 0.62 + (0.9 - u) * 0.12, -0.225], [s * u, 0.905 - u * u * 0.06, -0.245]], 0.009, IRON, 8)), ...[0.3, 0.55, 0.8].map((u) => tube([[s * u, 0.55, -0.21], [s * u * 0.86, 0.7, -0.23], [s * u * 0.5, 0.8, -0.235], [0, 0.6 + u * 0.36, -0.24]], 0.009, IRON, 10)), tube([[s * 0.92, 0.56, -0.21], [s * 0.99, 0.68, -0.225], [s * 0.9, 0.78, -0.235], [s * 0.84, 0.7, -0.23]], 0.012, IRON, 10),
      tube([[s * 1.03, 0, -0.27], [s * 1.03, 0.45, -0.2], [s * 1.03, 0.92, -0.25]], 0.022, IRON, 8), tube([[s * 1.03, 0, 0.27], [s * 1.03, 0.2, 0.22], [s * 1.03, 0.45, 0.23]], 0.022, IRON, 8), tube([[s * 1.03, 0.22, 0], [s * 0.6, 0.36, 0], [s * 0.1, 0.42, 0]], 0.014, IRON, 8), box(0.03, 0.03, 0.5, s * 1.03, 0.22, 0, IRON)])];
  /** Dark flat steel and brown boards: Plaça Corsini. */
  const corsini = () => [...[0.24, 0.12, 0].map((z) => box(1.75, 0.035, 0.11, 0, 0.44 + z * 0.06, z, DARKWOOD)), ...[[0.55, -0.12], [0.67, -0.165], [0.79, -0.21]].map(([y, z]) => box(1.75, 0.11, 0.03, 0, y, z, DARKWOOD, -0.36)),
    ...ends([-0.83, 0.83], (x) => [box(0.05, 0.63, 0.05, x, 0.315, 0.29, IRON), box(0.05, 0.03, 0.42, x, 0.635, 0.1, IRON), box(0.05, 0.04, 0.4, x, 0.405, 0.1, IRON), box(0.05, 0.5, 0.05, x, 0.63, -0.175, IRON, -0.36), box(0.05, 0.45, 0.05, x, 0.205, -0.17, IRON, 0.36)])];

  // ---------------------------------------------------------------- bins: the Barcelona one, with its bands of holes and the bag over the rim
  const barcelona = (foot) => [turned([[0, 0.35], [0.17, 0.35], [0.175, 0.37], [0.186, 0.52]], 0, 0, [62, 72, 72], 20), turned([[0.183, 0.52], [0.192, 0.64]], 0, 0, [40, 46, 47], 20), turned([[0.189, 0.64], [0.2, 0.78]], 0, 0, [62, 72, 72], 20), turned([[0.197, 0.78], [0.203, 0.86]], 0, 0, [40, 46, 47], 20), turned([[0.208, 0.84], [0.216, 0.87], [0.214, 0.905], [0.19, 0.9], [0.17, 0.7], [0, 0.66]], 0, 0, BLACK, 20),
    ...[-1, 1].flatMap((s) => [foot ? box(0.025, 0.86, 0.075, s * 0.245, 0.43, 0, IRON) : rod(0.02, 0.02, 0.9, s * 0.245, 0, 0, IRON, 8), box(0.09, 0.012, 0.09, s * 0.245, 0.006, 0, IRON), rod(0.012, 0.012, 0.05, s * 0.222, 0.76, 0, STEEL, 6)]), box(0.49, foot ? 0.06 : 0.03, 0.02, 0, 0.27, 0, IRON)];

  // ---------------------------------------------------------------- fountains
  const spout = (x, y, z, turn) => { const g = [tube([[0, y, z], [0, y + 0.01, z + 0.12], [0, y - 0.03, z + 0.16]], 0.018, BRASS, 6), ball(0.03, 0, y, z + 0.05, BRASS), rod(0.01, 0.01, 0.06, 0, y, z + 0.1, BRASS, 6)]; return g.map((q) => q.rotateY(turn).translate(x, 0, 0)); };
  /** Cast iron after the one of Canaletes: bowls on lion's feet about a square case, and a column with a crown. */
  const canaletes = (n) => {
    const each = Array.from({ length: n }, (_, i) => i * Math.PI * 2 / n + (n === 2 ? Math.PI / 2 : Math.PI / 4)), D = CAST.map((v) => v * 0.72);
    return [loft([[0, 0.36, 0.36, 0.12], [0.1, 0.36, 0.36, 0.12], [0.16, 0.29, 0.29, 0.06], [0.28, 0.25, 0.25, 0.02], [0.86, 0.22, 0.22, 0.02]], CAST), loft([[0.86, 0.27, 0.27, 0.01], [0.9, 0.27, 0.27, 0.01], [0.93, 0.225, 0.225, 0.01], [1.14, 0.225, 0.225, 0.01], [1.17, 0.255, 0.255, 0.01], [1.21, 0.255, 0.255, 0.01], [1.24, 0.215, 0.215, 0.01], [1.6, 0.205, 0.205, 0.01], [1.63, 0.25, 0.25, 0.01], [1.69, 0.27, 0.27, 0.01], [1.72, 0.24, 0.24, 0.02], [1.84, 0.13, 0.13, 0.04]], CAST),
      ...[0, 1, 2, 3].flatMap((i) => [box(0.3, 0.13, 0.012, 0, 1.035, 0.226, D), ball(0.05, 0, 1.035, 0.225, CAST), ball(0.035, 0.09, 1.035, 0.225, CAST), ball(0.035, -0.09, 1.035, 0.225, CAST), box(0.28, 0.27, 0.012, 0, 1.42, 0.211, D), ball(0.075, 0, 1.43, 0.2, CAST), ...spout(0, 1.4, 0.23, 0)].map((g) => g.rotateY(i * Math.PI / 2)).concat([ball(0.045, 0.23, 1.74, 0.23, CAST), tube([[0.23, 1.75, 0.23], [0.26, 1.82, 0.26], [0.22, 1.86, 0.22]], 0.016, CAST, 6)].map((g) => g.rotateY(i * Math.PI / 2)))),
      ...each.flatMap((a) => [turned([[0, 0.8], [0.12, 0.8], [0.22, 0.84], [0.29, 0.9], [0.31, 0.96], [0.33, 0.97], [0.33, 1.0], [0.29, 1.0], [0.25, 0.93], [0, 0.91]], 0, 0, CAST, 24), tube([[0, 0.84, 0.03], [0, 0.66, 0.12], [0, 0.44, 0.06], [0, 0.22, -0.02], [0, 0.1, 0.04]], 0.09, CAST, 12), ball(0.15, 0, 0.72, 0.06, CAST), ball(0.1, 0, 0.09, 0.05, CAST, 0.7), turned([[0.19, 0], [0.19, 0.06], [0.12, 0.1]], 0, 0, CAST, 14)].map((g) => g.translate(0, 0, 0.44).rotateY(a))),
      turned([[0.17, 1.8], [0.19, 1.88], [0.12, 1.94], [0.085, 2.02], [0.13, 2.1], [0.14, 2.17], [0.08, 2.25], [0.075, 2.34], [0.105, 2.38], [0.075, 2.43], [0.055, 3], [0.09, 3.05], [0.1, 3.12], [0.05, 3.18], [0.06, 3.3], [0.115, 3.38], [0.12, 3.44], [0.05, 3.5], [0.03, 3.6], [0.055, 3.67], [0, 3.76]], 0, 0, CAST, 14)];
  };
  /** A round-headed iron slab with its tap over a trough, in a ring of kerbs. */
  const arched = () => { const c = [72, 78, 80], shape = new THREE.Shape(); shape.moveTo(-0.2, 0.55); shape.lineTo(0.2, 0.55); shape.lineTo(0.2, 1.05); shape.absarc(0, 1.05, 0.2, 0, Math.PI); shape.lineTo(-0.2, 0.55); const slab = (s, d, z, t) => paint(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: thin() ? 4 : 14 }).translate(0, -0.85, 0).scale(s, s, 1).translate(0, 0.85, z), ...t);
    return [slab(1, 0.2, -0.3, c), slab(0.78, 0.012, -0.1, c.map((v) => v * 0.7)), loft([[0, 0.27, 0.17, 0.01], [0.42, 0.27, 0.17, 0.01], [0.44, 0.25, 0.15, 0.01], [0.55, 0.24, 0.14, 0.01], [0.6, 0.21, 0.11, 0.01]], c).translate(0, 0, -0.2), loft([[0, 0.25, 0.26, 0.02], [0.36, 0.26, 0.27, 0.02], [0.39, 0.24, 0.25, 0.02]], c).translate(0, 0, 0.18), box(0.36, 0.012, 0.36, 0, 0.392, 0.18, BLACK), ball(0.06, 0, 1.04, -0.08, c), ...spout(0, 0.98, -0.08, 0),
      paint(new THREE.TorusGeometry(0.95, 0.075, 5, 28).rotateX(Math.PI / 2).translate(0, 0.02, 0), 176, 150, 112), paint(new THREE.CircleGeometry(0.93, 24).rotateX(-Math.PI / 2).translate(0, 0.03, 0), 112, 112, 106)]; };
  /** Grey stone against a house: a fluted bowl, an eight-sided case with two taps, a small roof. */
  const walled = () => [paint(new THREE.CylinderGeometry(0.98, 1.02, 0.1, 24, 1, false, -Math.PI / 2, Math.PI).translate(0, 0.05, -0.4), 146, 142, 134), ...[turned([[0.42, 0.08], [0.44, 0.14], [0.36, 0.24], [0.36, 0.32], [0.5, 0.42], [0.58, 0.68], [0.68, 0.72], [0.68, 0.8], [0.58, 0.8], [0.5, 0.74], [0, 0.72]], 0, 0, STONE, 28), ...(thin() ? [] : Array.from({ length: 16 }, (_, i) => tube([[0, 0.45, 0.5], [0, 0.64, 0.575]], 0.03, STONE, 2).rotateY((i - 7.5) * 0.19))), turned([[0.3, 0.72], [0.25, 0.86], [0.24, 1], [0.32, 1.04]], 0, 0, STONE, 20), paint(new THREE.CylinderGeometry(0.33, 0.33, 0.5, 8).rotateY(Math.PI / 8).translate(0, 1.29, 0), ...STONE), paint(new THREE.CylinderGeometry(0.39, 0.39, 0.09, 8).rotateY(Math.PI / 8).translate(0, 1.58, 0), ...STONE), turned([[0.36, 1.62], [0.25, 1.72], [0.19, 1.86], [0.18, 1.96], [0.23, 2], [0.23, 2.05], [0.12, 2.08], [0.15, 2.2], [0, 2.32]], 0, 0, STONE, 8), ...[-1, 1].flatMap((s) => [tube([[0, 1.17, 0.29], [0, 1.17, 0.42], [0, 1.12, 0.45]], 0.02, [120, 112, 88], 6), box(0.1, 0.014, 0.014, 0, 1.22, 0.4, [120, 112, 88])].map((g) => g.rotateY(s * Math.PI / 4)))].map((g) => g.scale(1, 1, 0.86).translate(0, 0, -0.36))];
  /** Blue steel post with a small basin, for the walkers of the Rambla. */
  const blue = () => { const c = [60, 104, 156]; return [box(0.42, 0.12, 0.42, 0, 0.06, 0, STONE), box(0.3, 0.12, 0.3, 0, 0.18, 0, STONE), box(0.17, 1.25, 0.13, 0, 0.86, -0.03, c), box(0.3, 0.2, 0.32, 0, 0.82, 0.1, c), box(0.24, 0.01, 0.24, 0, 0.922, 0.12, [18, 52, 96]), tube([[0, 1.02, 0.03], [0, 1.05, 0.12], [0, 1, 0.14]], 0.013, STEEL, 6), rod(0.018, 0.018, 0.03, 0.04, 0.3, 0.04, STEEL, 6)]; };
  /** An iron pillar with a small lamp-like crown on a round block of stone. */
  const pillar = () => [rod(0.44, 0.42, 0.48, 0, 0, 0, STONE, 22), turned([[0.34, 0.48], [0.34, 0.53], [0.29, 0.6], [0.24, 0.78], [0.19, 0.9], [0.18, 1.3], [0.23, 1.34], [0.23, 1.4], [0.15, 1.46], [0.13, 1.6], [0.2, 1.68], [0.16, 1.76], [0.08, 1.86], [0.1, 1.95], [0, 2.08]], 0, 0, CAST, 18), ...[0, 1, 2, 3].flatMap((i) => [tube([[0, 1.42, 0.17], [0, 1.52, 0.32], [0, 1.66, 0.3], [0, 1.62, 0.22]], 0.016, CAST, 10), ...(i % 2 ? [] : spout(0, 1.12, 0.17, 0))].map((g) => g.rotateY(i * Math.PI / 2)))];

  // ---------------------------------------------------------------- signs, signals and boxes
  /** A round lens under its hood. */
  const eye = (x, y, z, r, c, hood) => [disc(r, x, y, z, c), paint(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.17, thin() ? 6 : 14, 1, true, Math.PI * 0.42, Math.PI * 1.16).rotateX(Math.PI / 2).translate(x, y, z + 0.085), ...hood)];
  const AMBER = [208, 150, 78], lit = [[206, 40, 32], [104, 74, 24], [26, 70, 50]];
  const signal = () => [rod(0.11, 0.11, 0.02, 0, 0, 0, POLE), rod(0.062, 0.062, 0.55, 0, 0, 0, [74, 96, 118], 12), rod(0.055, 0.055, 1.85, 0, 0.55, 0, [158, 164, 164], 12), tube([[0, 2.36, 0], [0.13, 2.38, 0], [0.13, 2.5, 0]], 0.02, POLE, 6),
    loft([[2.32, 0.14, 0.085, 0.04], [3.14, 0.14, 0.085, 0.04]], AMBER).translate(0.13, 0, 0.02), ...[3.0, 2.73, 2.46].flatMap((y, i) => eye(0.13, y, 0.108, 0.095, lit[i], AMBER)), box(0.02, 0.5, 0.02, -0.08, 2.1, 0, POLE),
    ...[2.28, 2.0].flatMap((y, i) => [box(0.25, 0.27, 0.17, -0.22, y, 0.02, AMBER), sheet(0.2, 0.21, -0.22, y, 0.107, BLACK), box(0.25, 0.015, 0.14, -0.22, y + 0.13, 0.17, AMBER), ...(i ? [] : [disc(0.018, -0.22, y + 0.07, 0.11, lit[0]), sheet(0.05, 0.07, -0.22, y + 0.012, 0.11, lit[0]), sheet(0.016, 0.07, -0.237, y - 0.055, 0.11, lit[0]), sheet(0.016, 0.07, -0.203, y - 0.055, 0.11, lit[0])])])];
  const letterP = (x, y, z, h, c) => [sheet(h * 0.2, h, x - h * 0.24, y, z, c), ...[0.41, 0.05].map((v) => sheet(h * 0.42, h * 0.18, x + h * 0.02, y + h * v, z, c)), sheet(h * 0.18, h * 0.4, x + h * 0.26, y + h * 0.23, z, c)];
  const meter = () => { const c = [44, 50, 56]; return [box(0.32, 0.05, 0.32, 0, 0.025, 0, BLACK), loft([[0.04, 0.14, 0.14, 0.02], [1.4, 0.145, 0.145, 0.02]], c), loft([[1.36, 0.15, 0.17, 0.02], [1.6, 0.15, 0.15, 0.02], [1.68, 0.15, 0.11, 0.02]], c, 0.3), box(0.26, 0.012, 0.2, 0, 1.69, -0.01, [26, 34, 58], 0.1), sheet(0.24, 0.06, 0, 1.62, 0.158, YELLOW, -0.2), sheet(0.18, 0.11, 0, 1.48, 0.172, [128, 146, 130]), sheet(0.2, 0.18, 0, 1.24, 0.149, [196, 200, 200]), ...[-0.05, 0, 0.05].flatMap((x) => [1.29, 1.24, 1.19].map((y) => sheet(0.03, 0.03, x, y, 0.152, IRON))), sheet(0.14, 0.12, 0, 0.92, 0.149, BLACK),
    ...[1, -1].flatMap((s) => [sheet(0.17, 0.26, 0, 1.32, 0.15, [40, 104, 176]), ...letterP(0, 1.32, 0.153, 0.17, WHITE)].map((g) => g.rotateY(s * Math.PI / 2)))]; };
  const letters = () => { const B = [38, 62, 140], arc = (r, a, l, x, y, w = 0.011) => paint(new THREE.TorusGeometry(r, w, 4, thin() ? 8 : 20, l).rotateZ(a).translate(x, y, 0.004), ...B);
    return [turned([[0.275, 0], [0.275, 0.16], [0.25, 0.2], [0.24, 0.22], [0.24, 0.5], [0.243, 0.5], [0.243, 0.51], [0.24, 0.51], [0.24, 1.12], [0.258, 1.13], [0.258, 1.16], [0.24, 1.17], [0.24, 1.28], [0.285, 1.31], [0.285, 1.345], [0.25, 1.4], [0.16, 1.45], [0, 1.47]], 0, 0, YELLOW, 28),
      ...[arc(0.085, Math.PI, Math.PI * 1.75, 0.02, 0.8), arc(0.04, 0, Math.PI * 2, 0.02, 0.8), arc(0.14, Math.PI * 1.02, Math.PI * 0.5, 0.02, 0.83), sheet(0.09, 0.016, -0.1, 0.835, 0.012, B), sheet(0.13, 0.016, 0.02, 0.925, 0.012, B), ...[-0.045, 0.02, 0.085].map((x) => sheet(0.015, 0.05, x, 0.96, 0.012, B)), sheet(0.13, 0.014, 0.02, 0.99, 0.012, B)].map((g) => wrap(g, 0.241)), wrap(box(0.26, 0.05, 0.02, 0, 1.225, 0.005, BLACK), 0.24)]; };

  // ---------------------------------------------------------------- stops
  const emt = (y) => [sheet(0.8, 0.95, 0, y, 0.012, WHITE), sheet(0.8, 0.95, 0, y, 0.012, WHITE, 0, true), ...[0.36, 0.1].flatMap((d) => [sheet(0.18, 0.05, -0.25, y + d, 0.016, RED), sheet(0.28, 0.12, 0.2, y + d, 0.016, [52, 58, 60]), sheet(0.06, 0.07, 0.12, y + d, 0.02, [60, 156, 92]), sheet(0.06, 0.07, 0.26, y + d, 0.02, RED)]), ...[-0.08, -0.15, -0.22, -0.29, -0.36].map((d) => sheet(0.68, 0.018, 0, y + d, 0.016, [150, 154, 156]))];
  const shelter = () => { const c = [58, 62, 64]; return [...[-1.88, -0.94, 0, 0.94, 1.88].map((x) => box(0.06, 2.36, 0.06, x, 1.18, -0.5, c)), ...[0.42, 2.3].map((y) => box(3.8, 0.04, 0.04, 0, y, -0.5, c)), box(4.6, 0.05, 1.5, 0, 2.47, 0.08, [140, 144, 144], 0.05), box(4.6, 0.09, 0.03, 0, 2.44, 0.83, [168, 172, 172]), ...[-1.88, -0.94, 0, 0.94, 1.88].map((x) => box(0.05, 0.07, 1.25, x, 2.4, 0.08, c, 0.05)),
    ...[0, 1, 2].map((i) => box(1.96, 0.03, 0.1, 0, 0.47, -0.36 + i * 0.12, [120, 146, 158])), ...[-0.94, 0, 0.94].map((x) => box(0.05, 0.05, 0.4, x, 0.43, -0.3, c)), ...[-0.94, 0.94].map((x) => box(0.05, 0.43, 0.05, x, 0.215, -0.16, c)), ...emt(1.65).map((g) => g.translate(-1.41, 0, -0.46))]; };
  const pole = () => [rod(0.1, 0.1, 0.02, 0, 0, 0, IRON), rod(0.035, 0.035, 2.6, 0, 0, 0, [96, 102, 104], 10), ...emt(1.6).map((g) => g.scale(0.55, 0.8, 1).translate(0.27, 0.55, 0)), box(0.46, 0.3, 0.025, 0.27, 2.42, 0, RED), sheet(0.32, 0.09, 0.27, 2.42, 0.014, WHITE), sheet(0.32, 0.09, -0.27, 2.42, 0.014, WHITE, 0, true)];
  /** Bent steel tubes to lock a bicycle to. */
  const rack = () => [-1.8, -0.9, 0, 0.9, 1.8].flatMap((x) => [tube([[x, 0, 0.38], [x, 0.4, 0.38], [x, 0.7, 0.375], [x, 0.78, 0.3], [x, 0.79, 0], [x, 0.78, -0.3], [x, 0.7, -0.375], [x, 0.4, -0.38], [x, 0, -0.38]], 0.024, STEEL, 28), ...[-0.38, 0.38].map((z) => rod(0.05, 0.05, 0.01, x, 0, z, STEEL, 8))]);
  const pilona = (rings) => [rod(0.075, 0.075, 0.02, 0, 0, 0, BLACK), rod(0.055, 0.055, 0.9, 0, 0, 0, [48, 48, 50], 14), ...(rings ? [0.7, 0.8].map((y) => rod(0.057, 0.057, 0.045, 0, y, 0, WHITE, 14)) : [rod(0.057, 0.057, 0.03, 0, 0.88, 0, [206, 208, 206], 14), ...(thin() ? [] : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(0.012, 0.08, 0.004, 0, 0.79, 0.056, [150, 152, 150]).rotateY(i * Math.PI / 4)))])];

  return { ...Object.fromEntries(Object.keys(WIDE).flatMap((t) => [[`hooded_${t}`, () => hooded(t)], [`rounded_${t}`, () => rounded(t)]])), clothes,
    hoop: () => [...post(3.62), ...hoop(0, 3.66)], hoop2: () => [...post(3.95), ...arms(3.5, 0.5, GREEN), box(0.24, 0.07, 0.08, 0, 3.84, 0, BRASS), ...[-0.5, 0.5].flatMap((x) => hoop(x, 3.5))], globes, imperi, column,
    bench: barcino, benchtube: tubular, benchwhite: rolled, seat: rolled, benchmosaic: mosaic, benchcorsini: corsini, bin: () => barcelona(false), litter: () => barcelona(false), bincorsini: () => barcelona(true),
    fountain: () => canaletes(2), fountain4: () => canaletes(4), fountainarch: arched, fountainwall: walled, fountainblue: blue, fountainpillar: pillar, signal, lights: signal, meter, post: letters, stop: shelter, stoppole: pole, rack, pilona: () => pilona(false), pilonaring: () => pilona(true) };
};

/** Clear glass between the posts of a shelter. */
export const shelterGlass = () => new THREE.BoxGeometry(2.76, 1.82, 0.01).translate(0.47, 1.36, -0.5);

/** Seen in the panoramas: [kind on the map, x, z, how far round it holds, model]; '' where the photographs show that nothing stands there. */
const SEEN = [
  ['bench', 213, -204, 8, 'benchmosaic'], ['bench', -175, -187, 52, 'benchtube'],
  ['tap', -560, -190, 4, 'fountain4'], ['tap', -258, -363, 4, 'fountain4'], ['tap', 391, -178, 4, 'fountainarch'], ['tap', 503, -230, 4, 'fountainwall'], ['tap', -684, -269, 4, 'fountainblue'], ['tap', -290, 355, 4, 'fountainpillar'],
  ['recycling', -247.5, 8, 4, ''], ['recycling', -633, 90, 4, 'recycling3'], ['recycling', -150, -99, 3, ''], ['recycling', -617, -239, 3, ''], ['recycling', -677, -235, 3, ''], ['recycling', -50, 139, 6, 'recyclinground'], ['recycling', -303, 12, 4, 'recyclinground'], ['recycling', -65, 167, 4, 'recyclinground'], ['recycling', 650.1, 204.3, 3, ''], ['recycling', 846, -451.9, 3, ''],
  ['bollard', 38, -228, 12, 'pilona'], ['bollard', 228, -158, 6, 'pilona'], ['bollard', -273, -93, 12, 'pilonaring'],
  ['lamp', -196, -137, 25, 'hoop2'], ['lamp', -449, -66, 25, 'column'], ['lamp', -415, 85, 48, 'column'], ['lamp', 278, 114, 25, 'lamp2'], ['lamp', 300, 96, 25, 'lamp2'], ['lamp', -670, -3, 40, 'mast'], ['lamp', -658, -462, 60, 'mast'],
];
/** Along a line: [kind, from, to, how far beside it, model]. */
const LINES = [['bench', [-84, -152], [16, -222], 14, 'benchwhite'], ['lamp', [-84, -152], [16, -222], 14, 'imperi'], ['lamp', [-40, 440], [215, 318], 26, 'globes'], ['recycling', [-300, 8], [110, 281], 24, 'recyclinground']];
/** Things the map does not have, their feet read off a panorama. */
export const MORE = [['fountain4', 115.41, -25.99, -0.57], ['clothes', -248.7, 9.9, -0.57], ['bincorsini', -403.62, 115.41, 0.9], ['benchcorsini', -403.1, 114.0, 0.9], ['meter', -278.61, -93.28, -2.2],
  // The map has these two askew: along the wall, as the orthophoto shows it, and in the parking strip, where the LiDAR has things 1.1 m high
  ['recycling', 650.4, 204.7, Math.PI], ['recycling', 846.6, -450.94, 0.486]];

export function modelAt(kind, x, z) {
  for (const [k, a, b, r, model] of SEEN) if (k === kind && Math.hypot(x - a, z - b) < r) return model;
  for (const [k, a, b, r, model] of LINES) {
    if (k !== kind) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1], f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f) < r) return model;
  }
  return null;
}
