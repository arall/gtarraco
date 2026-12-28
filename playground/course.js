import * as THREE from 'three';

/**
 * The course of driving.html: ground, walls, things to knock over, a ring road with traffic and people. Only the place is made up here; what stands on it
 * and how it behaves is that of the game. Places are metres from the middle of the course, x to the right and z towards the starts, so that one drives up (-z).
 * It lies far from the town, for src/city/furniture.js also puts up what it knows of the Rambla.
 */
const AT = [3000, 3000], X0 = -190, X1 = 270, Z0 = -212, Z1 = 212, EDGE = 14;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

// ---------------------------------------------------------------- heights
/** Hills in the way of a lane: middle, start, grade, metres up, flat and down. */
const HILLS = [[-45, 150, 0.08, 30, 10, 30], [-27, 150, 0.15, 30, 10, 30], [-9, 150, 0.25, 30, 10, 30], [65, 130, 0.12, 12, 0, 0]], HALF = 4.5, SIDE = 1.5;
const TILTED = [12, 150, 70, 0.12];   // leans to its right: middle, start, metres, grade
const RING = { x: 220, w: 25, l: 140, r: 9, road: 3.6, walk: 6.8, kerb: 0.13 };
/** Lane of bumps, one after the other: [name, z where it begins, metres, height d metres on, e to the right of the middle]. */
const BUMPS = [
  ['Badén 7 cm', 140, 4, (d) => 0.07 * Math.sin(Math.PI * d / 4)],
  ['Paso elevado 10 cm', 122, 6, (d) => 0.1 * Math.min(1, d, 6 - d)],
  ['Bordillo 5 cm', 104, 8, () => 0.05],
  ['Bordillo 13 cm', 84, 8, () => 0.13],
  ['Bordillo 20 cm', 64, 8, () => 0.2],
  ['Bordillo a un lado', 46, 10, (d, e) => (e > 0 ? 0.13 : 0)],
  ['Baches', 28, 9, (d, e) => -0.09 * Math.max(0, 1 - ((d % 3 - 1.5) ** 2 + (e - (Math.floor(d / 3) % 2 ? 0.8 : -0.8)) ** 2) / 0.5)],
  ['Ondulado', 14, 14, (d) => 0.02 * (1 - Math.cos(TAU * d / 1.4))],
];
const BUMPY = 40;

/** Metres outside the middle line of the ring road. */
function ring(x, z) { const a = Math.abs(x - RING.x) - RING.w + RING.r, b = Math.abs(z) - RING.l + RING.r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - RING.r; }

function low(x, z) {
  for (const [mid, start, grade, up, flat, down] of HILLS) {
    const d = start - z, side = 1 - (Math.abs(x - mid) - HALF) / SIDE; if (side <= 0 || d <= 0 || d > up + flat + down) continue;
    return grade * Math.min(d, up, down ? up * (up + flat + down - d) / down : up) * Math.min(1, side);
  }
  const [mid, start, long, grade] = TILTED, d = start - z, e = x - mid;
  if (d > 0 && d < long && Math.abs(e) < HALF + SIDE) return grade * (HALF - clamp(e, -HALF, HALF)) * Math.min(1, d / 10, (long - d) / 10, 1 - (Math.abs(e) - HALF) / SIDE);
  return 0;
}
function step(x, z) {
  if (Math.abs(x - BUMPY) < HALF) for (const [, start, long, high] of BUMPS) { const d = start - z; if (d > 0 && d < long) return high(d, x - BUMPY); }
  if (x > RING.x - 40) { const e = Math.abs(ring(x, z)); if (e > RING.road && e < RING.walk) return RING.kerb; }
  return 0;
}
/** With the calls of Ground of src/city/ground.js: `at` without kerbs, `top` with them. */
export const ground = {
  at: (x, z) => low(x - AT[0], z - AT[1]),
  top: (x, z) => low(x - AT[0], z - AT[1]) + step(x - AT[0], z - AT[1]),
  inside: (x, z, pad = 0) => x > AT[0] + X0 + pad && x < AT[0] + X1 - pad && z > AT[1] + Z0 + pad && z < AT[1] + Z1 - pad,
};

// ---------------------------------------------------------------- what stands where
const FELLED = ['flex', 'bin', 'litter', 'bincorsini', 'arrow', 'bollard', 'pilona', 'pilonaring', 'stoppole', 'meter', 'tap', 'lantern', 'lamp1', 'lamp2', 'globe', 'globes', 'hoop', 'hoop2', 'imperi', 'column', 'mast'];
const FIRM = ['bench', 'seat', 'slab', 'block', 'cube', 'chest', 'table', 'redtable', 'recycling', 'clothes', 'stop', 'fountain'];
const ROW = { x: -10, wide: 7, felled: -60, firm: -112, walls: -175 }, SLALOM = [-130, 150, 18, 10], ROUND = [-80, -115, [10, 20, 30]];
const rowX = (i) => ROW.x + i * ROW.wide, FIRMLY = 13;

const world = (x, z) => [x + AT[0], z + AT[1]];
/** For makeFurniture: [kind, x, z, turn, shade]. */
export const things = [
  ...Array.from({ length: SLALOM[3] }, (_, i) => ['flex', ...world(SLALOM[0], SLALOM[1] - i * SLALOM[2]), 0]),
  ...FELLED.map((kind, i) => [kind, ...world(rowX(i), ROW.felled), 0, 0]), ...FIRM.map((kind, i) => [kind, ...world(ROW.x + i * FIRMLY, ROW.firm), 0, 0]),
];
/** Parked cars to run into: x, z, yaw. */
export const parked = [[95, -170, 0], [110, -170, Math.PI / 2], [125, -164, 0], [125, -170, 0], [125, -176, 0], [142, -170, 0], [146.4, -170, 0]].map(([x, z, yaw]) => [...world(x, z), yaw]);

/** Where one can begin: name, x, z, yaw, what is there. */
export const ZONES = [
  ['Recta y frenada', -160, 185, 0, 'Líneas cada 10 m, números cada 50'],
  ['Eslalon', SLALOM[0], 180, 0, 'Postes flexibles cada 18 m'],
  ['Curvas enlazadas', -90, 185, 0, 'Cada vez más cerradas'],
  ['Círculos', ROUND[0] + 20, -85, 0, 'Radios de 10, 20 y 30 m'],
  ['Cuesta del 8 %', -45, 170, 0, ''], ['Cuesta del 15 %', -27, 170, 0, ''], ['Cuesta del 25 %', -9, 170, 0, ''],
  ['Peralte', 12, 170, 0, 'Inclinado un 12 % hacia la derecha'],
  ['Badenes y bordillos', BUMPY, 170, 0, 'También baches y firme ondulado'],
  ['Salto', 65, 180, 0, 'Rampa de 1,4 m de alto'],
  ['Peatones en medio', 100, 185, 0, 'Cruzan sin parar'],
  ['Objetos que caen', rowX(12), -8, 0, 'Uno de cada; el cartel dice a qué golpe cede'],
  ['Objetos firmes', ROW.x + 5 * FIRMLY, ROW.felled - 14, 0, 'No ceden nunca'],
  ['Muros', 5, -125, 0, 'De frente, en ángulo, a medias y pilar'],
  ['Coches parados', 95, -125, 0, 'Por detrás, de lado, en fila y hueco estrecho'],
  ['Calle con tráfico', RING.x + RING.w + 1.7, 110, 0, 'Semáforo, pasos de peatones y dos sentidos'],
].map(([name, x, z, yaw, note]) => { const [X, Z] = world(x, z); return { name, x: X, z: Z, yaw, note }; });

// ---------------------------------------------------------------- the ring road
const D = [[1, 0], [0, -1], [-1, 0], [0, 1]], C = [[1, -1], [-1, -1], [-1, 1], [1, 1]].map(([a, b]) => [RING.x + a * (RING.w - RING.r), b * (RING.l - RING.r)]);
const CROSSINGS = [[1, 0], [1, 70], [1, -70], [-1, 0]];   // side, z; the first has lights
const on = (i, k, r) => [C[i][0] + D[k][0] * r, C[i][1] + D[k][1] * r];
const arc = (i, r, n = 8) => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * Math.PI / 2, p = D[i], q = D[(i + 1) % 4]; return [C[i][0] + (p[0] * Math.cos(a) + q[0] * Math.sin(a)) * r, C[i][1] + (p[1] * Math.cos(a) + q[1] * Math.sin(a)) * r]; });

/** Lanes, ways of the people and lights, in the form of roads.json, walks.json and signals.json. */
export function ways() {
  const all = (p) => p.map((q) => world(...q)), out = RING.r + 1.7, back = RING.r - 1.7, lane = (n, a, b, p, to, turn, curve, stop) => ({ k: 'residential', v: 40, a, b, i: 0, n: 1, p: all(p), ...(stop && { stop }), next: [[to, all(curve), turn]] });
  const stop = [2 * (RING.l - RING.r) / 2 - 4, 0, 0];
  const lanes = [
    ...D.map((_, i) => lane(i, i, i + 1 & 3, [on((i + 3) % 4, i, out), on(i, i, out)], (i + 1) % 4, Math.PI / 2, arc(i, out), !i && stop)),
    ...D.map((_, i) => lane(4 + i, 10 + (i + 1 & 3), 10 + i, [on(i, i, back), on((i + 3) % 4, i, back)], 4 + (i + 3) % 4, -Math.PI / 2, arc((i + 3) % 4, back).reverse(), !i && stop)),
  ];
  const nodes = [], edges = [], node = (p) => nodes.push(world(...p)) - 1, walk = (RING.road + RING.walk) / 2, ends = CROSSINGS.map(() => []);
  for (const side of [walk, -walk]) {
    const r = RING.r + side, first = nodes.length;
    for (let i = 0; i < 4; i++) {
      const at = CROSSINGS.map(([s, z], n) => [s, z, n]).filter(([s]) => i === (s > 0 ? 0 : 2)).sort((a, b) => (i ? a[1] - b[1] : b[1] - a[1]));
      for (const [s, z, n] of at) ends[n].push(node([RING.x + s * (RING.w + side), z]));
      for (const p of arc(i, r, 2)) node(p);
    }
    for (let n = first; n < nodes.length; n++) edges.push([n, n + 1 < nodes.length ? n + 1 : first, 3, 1]);
  }
  for (const [a, b] of ends) edges.push([a, b, 6, 1.2]);
  for (const z of [112, 102, 92]) edges.push([node([88, z]), node([112, z]), 14, 1.5]);
  const post = (x, z, yaw, walks) => ({ p: world(x, z), k: 'cw', low: 2.3, g: 0, axis: 0, yaw, walk: walks, cross: 0 }), east = RING.x + RING.w, d = RING.road + 0.5;
  return { roads: { groups: [], lanes }, walks: { nodes, edges }, lights: { posts: [post(east + d, 3.2, 0, -Math.PI / 2), post(east - d, -3.2, Math.PI, Math.PI / 2), post(rowX(FELLED.length), ROW.felled, 0, -Math.PI / 2)] } };
}

// ---------------------------------------------------------------- what is drawn
const WHITE = 0xe6e6e0, YELLOW = 0xe3b23a;

/** The ground as src/street/driving.js feels it: heights every quarter of a metre, and one square where eight metres are level. */
function floor(texture) {
  const S = 0.25, B = 8, pos = [], col = [], index = [], road = [0.46, 0.46, 0.47], raised = [0.8, 0.77, 0.72];
  const put = (x, z) => { pos.push(x, low(x, z) + step(x, z), z); col.push(...(step(x, z) > 0.03 ? raised : road)); };
  const patch = (x0, z0, n, s) => { const at = pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(x0 + i * s, z0 + j * s); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = at + j * (n + 1) + i; index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } };
  for (let x = X0; x < X1; x += B) for (let z = Z0; z < Z1; z += B) {
    let level = true; for (let i = 0; level && i <= B / S; i++) for (let j = 0; level && j <= B / S; j++) level = low(x + i * S, z + j * S) === 0 && step(x + i * S, z + j * S) === 0;
    if (level) patch(x, z, 1, B); else patch(x, z, B / S, S);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((v, i) => (i % 3 === 0 ? [v / 3, pos[i + 2] / 3] : [])), 2)); g.setIndex(index); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.95 })); m.receiveShadow = true; m.castShadow = true; return m;
}

/** Lines painted on the ground: [points, width, colour]. */
function paint(lines) {
  const pos = [], col = [], c = new THREE.Color();
  for (const [p, wide, colour] of lines) {
    c.set(colour);
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.5), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      const at = (t, s) => { const x = a[0] + ux * t - uz * s * wide / 2, z = a[1] + uz * t + ux * s * wide / 2; return [x, low(x, z) + step(x, z) + 0.012, z]; };
      for (let k = 0; k < n; k++) { const [t, u] = [l * k / n, l * (k + 1) / n]; for (const q of [at(t, -1), at(u, 1), at(u, -1), at(t, -1), at(t, 1), at(u, 1)]) { pos.push(...q); col.push(c.r, c.g, c.b); } }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; return m;
}

/** Words that always face the eye. */
function sign(text, x, y, z, high = 0.5) {
  const c = document.createElement('canvas'), k = c.getContext('2d'), lines = text.split('\n'), font = '600 44px system-ui'; k.font = font;
  c.width = Math.ceil(Math.max(...lines.map((l) => k.measureText(l).width))) + 36; c.height = lines.length * 54 + 20;
  k.font = font; k.fillStyle = 'rgba(20,24,28,.82)'; k.beginPath(); k.roundRect(0, 0, c.width, c.height, 14); k.fill(); k.fillStyle = '#fff'; k.textBaseline = 'middle'; k.textAlign = 'center'; lines.forEach((l, i) => k.fillText(l, c.width / 2, 38 + i * 54));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, toneMapped: false })), size = high * lines.length; s.scale.set(size * c.width / c.height, size, 1); s.position.set(x, y, z); return s;
}

/** All that is drawn once and never breaks. */
export function draw(texture) {
  const group = new THREE.Group(), lines = [], circle = (x, z, r) => Array.from({ length: 73 }, (_, i) => [x + Math.cos(i / 72 * TAU) * r, z + Math.sin(i / 72 * TAU) * r]), say = (...q) => group.add(sign(...q));
  group.position.set(AT[0], 0, AT[1]);
  for (let d = 0; d <= 350; d += 10) lines.push([[[-164, 180 - d], [-156, 180 - d]], d % 50 ? 0.12 : 0.4, d % 50 ? WHITE : YELLOW]);
  for (let d = 50; d <= 350; d += 50) say(`${d} m`, -152, 1.6, 180 - d, 1);
  for (let i = 0; i < SLALOM[3]; i++) lines.push([circle(SLALOM[0], SLALOM[1] - i * SLALOM[2], 0.5), 0.25, YELLOW]);
  // bends that tighten
  const way = Array.from({ length: 111 }, (_, i) => { const d = i * 2, f = d / 220; return [-90 + 9 * Math.min(1, d / 20) * Math.sin(TAU * (d / 90 + 1.6 * f * f)), 180 - d]; });
  for (const s of [-3, 3]) lines.push([way.map(([x, z], i) => { const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - (b[1] - a[1]) / l * s, z + (b[0] - a[0]) / l * s]; }), 0.15, WHITE]);
  for (const r of ROUND[2]) { lines.push([circle(ROUND[0], ROUND[1], r), 0.15, WHITE]); say(`${r} m`, ROUND[0], 1.2, ROUND[1] - r, 0.8); }
  for (const [x, start, grade, up, flat, down] of HILLS) { for (const s of [-HALF, HALF]) lines.push([[[x + s, start + 8], [x + s, start - up - flat - down]], 0.12, WHITE]); if (down) say(`${Math.round(grade * 100)} %`, x + HALF + 1.5, 2, start, 1); }
  for (const s of [-HALF, HALF]) { lines.push([[[TILTED[0] + s, 158], [TILTED[0] + s, 80]], 0.12, WHITE]); lines.push([[[BUMPY + s, 150], [BUMPY + s, -2]], 0.12, WHITE]); }
  for (const [name, z] of BUMPS) say(name, BUMPY + HALF + 3, 1.3, z - 1, 0.7);
  for (const x of [96, 104]) lines.push([[[x, 170], [x, 60]], 0.12, WHITE]);
  // the ring road
  const e = RING.x + RING.w; for (let i = 0; i < 4; i++) { const whole = [on((i + 3) % 4, i, RING.r), ...arc(i, RING.r, 16)]; for (let j = 1; j < whole.length; j++) { const [a, b] = [whole[j - 1], whole[j]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5)); for (let k = 0; k < n; k++) if (n === 1 ? j % 2 : 1) { const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; lines.push([[at(k / n), at((k + (n === 1 ? 1 : 0.5)) / n)], 0.12, WHITE]); } } }
  for (const [s, z] of CROSSINGS) for (let k = -3; k <= 3; k++) lines.push([[[RING.x + s * RING.w + k - 0.25, z], [RING.x + s * RING.w + k + 0.25, z]], 3.2, WHITE]);
  lines.push([[[e, 4.6], [e + RING.road, 4.6]], 0.4, WHITE], [[[e - RING.road, -4.6], [e, -4.6]], 0.4, WHITE]);
  group.add(floor(texture), paint(lines)); return group;
}

/** Walls and the edge of the course: drawn once, but the outlines are given to `blocks` whenever the course is put up again. */
const WALLS = [
  ['De frente', [[1, -175], [9, -175]]], ['45°', [[22, -179], [28, -173]]], ['A medias', [[46, -175], [51, -175]]], ['20°', [[62.6, -185], [66.2, -175]]], ['Pilar', [[79.8, -175.2], [80.2, -175.2], [80.2, -174.8], [79.8, -174.8], [79.8, -175.2]]],
  ['', [[X0 + EDGE, Z0 + EDGE], [X1 - EDGE, Z0 + EDGE], [X1 - EDGE, Z1 - EDGE], [X0 + EDGE, Z1 - EDGE], [X0 + EDGE, Z0 + EDGE]]],
];
export function walls() {
  const group = new THREE.Group(), plain = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.9 }), edge = new THREE.MeshStandardMaterial({ color: 0xc8553a, roughness: 0.8 }); group.position.set(AT[0], 0, AT[1]);
  for (const [name, p] of WALLS) {
    const high = name ? 2.5 : 1;
    p.slice(1).forEach((b, i) => { const a = p[i], m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.06, high, 0.08), name ? plain : edge); m.position.set((a[0] + b[0]) / 2, high / 2, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]); m.castShadow = m.receiveShadow = true; group.add(m); });
    if (name) group.add(sign(name, (p[0][0] + p[1][0]) / 2, 3.3, p[0][1], 0.9));
  }
  return group;
}
export const stops = (blocks) => { for (const [name, p] of WALLS) p.slice(1).forEach((b, i) => blocks.add(world(...p[i]), world(...b), name ? 2.5 : 1)); };

/** A sign over each thing of the rows: the knock that fells it, as `weight` of the game says. */
export function labels(blocks) {
  const group = new THREE.Group(), falls = new Set(); for (const list of blocks.cells.values()) for (const { thing } of list) if (thing) falls.add(thing);
  for (const t of falls) if (Math.abs(t.z - AT[1] - ROW.felled) < 1) group.add(sign(`${t.kind}\n${t.weight[0]} kg · ${Math.round(t.weight[1] * 3.6)} km/h`, t.x, t.y + t.high + 0.8, t.z, 0.5));
  FIRM.forEach((kind, i) => { const [x, z] = world(ROW.x + i * FIRMLY, ROW.firm); group.add(sign(kind, x, 3.4, z, 0.8)); });
  const known = new Set([...falls].map((t) => t.kind)), missing = FELLED.filter((k) => !known.has(k)); if (missing.length) console.warn('these no longer fall in src/city/furniture.js:', missing.join(', '));
  return group;
}
