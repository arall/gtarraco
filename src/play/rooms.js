import * as THREE from 'three';
import { random } from '../buildings.js';

/**
 * Insides. Each is a scene of its own, shown instead of the town after a fade, so no house has to be cut open and nothing of it is there until one goes in.
 * x to the right as the customer sees it, z towards the customer, y up. A room gives { scene, spots, shots, things }.
 */
const M = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const add = (to, g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
const box = (to, w, h, d, x, y, z, m) => add(to, new THREE.BoxGeometry(w, h, d), m, x, y, z);
const tube = (to, r, h, x, y, z, m, r2 = r) => add(to, new THREE.CylinderGeometry(r2, r, h, 18), m, x, y, z);

/** A picture painted here and now: `draw(c, w, h)`. */
function painted(w, h, draw) {
  const s = document.createElement('canvas'); s.width = w; s.height = h; draw(s.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(s); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
}
const sign = (lines, ink = '#20242c', paper = '#f3efe4', font = 'Georgia, serif') => painted(512, 256, (c, w, h) => {
  c.fillStyle = paper; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 5; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  const size = Math.min(150 / lines.length * 1.05, 92); c.font = `700 ${size}px ${font}`; lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.2, w - 60));
});
const tiles = (nx, ny) => { const m = painted(256, 256, (c, w, h) => { c.fillStyle = '#b9b7ae'; c.fillRect(0, 0, w, h); c.fillStyle = '#ecebe4'; for (const x of [0, 1]) for (const y of [0, 1]) c.fillRect(x * 128 + 2, y * 128 + 2, 124, 124); }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(nx, ny); m.roughness = 0.35; return m; };

/** A loaf lying along x, with its cuts. */
export function loaf(long, wide) {
  const g = new THREE.Group(), shape = new THREE.SphereGeometry(1, 36, 14), p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), full = Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 5)) / (Math.sqrt(1 - x * x) || 1); p.setXYZ(i, x * long / 2, p.getY(i) * full * wide * 0.4, p.getZ(i) * full * wide / 2); }
  shape.computeVertexNormals(); add(g, shape, M(0xc98f4a, 0.75), 0, wide * 0.36, 0);
  const n = Math.max(2, Math.round(long / 0.11)), cut = M(0xecd3a0, 0.9);
  for (let i = 0; i < n; i++) { const c = add(g, new THREE.SphereGeometry(1, 12, 8), cut, long * ((i + 0.5) / n - 0.5) * 0.84, wide * 0.7, 0); c.scale.set(0.035, wide * 0.075, wide * 0.17); c.rotation.y = 0.7; }
  return g;
}
export const BREADS = { panet: [0.15, 0.09], barra: [0.5, 0.095], baguet: [0.72, 0.055] };

function shell(w, d, h, z0, wall, floor) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14110e);
  box(scene, w, 0.1, d, 0, -0.05, z0 + d / 2, floor); box(scene, w, 0.1, d, 0, h + 0.05, z0 + d / 2, M(0xd9d2c2));
  box(scene, w, h, 0.1, 0, h / 2, z0 - 0.05, wall); box(scene, w, h, 0.1, 0, h / 2, z0 + d + 0.05, wall);
  for (const q of [-1, 1]) box(scene, 0.1, h, d, q * (w / 2 + 0.05), h / 2, z0 + d / 2, wall);
  scene.add(new THREE.HemisphereLight(0xfff4e2, 0x8a7660, 1.5));
  return scene;
}
function lamp(scene, x, y, z, tx, ty, tz, power) {
  const l = new THREE.SpotLight(0xffe7c4, power, 0, 1.15, 0.7, 1.6); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.2; l.shadow.camera.far = 8; l.shadow.bias = -0.002; l.shadow.normalBias = 0.02;
  scene.add(l, l.target);
}

/** Casa Boada, read from published photographs (docs/missions.md). Guessed: all measures, and the side where the table stands. The pictures on the walls are made up. */
function boada() {
  const dice = random(1947), wood = M(0xa8662f, 0.55), dark = M(0x2a1c16, 0.45), steel = M(0xb9bcc0, 0.32, 0.7), black = M(0x17171a, 0.5), glass = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.12 });
  const scene = shell(5, 5.4, 2.8, -2.3, M(0xcdb893, 0.95), M(0x8d5b45, 0.7)), B = -2.3;
  lamp(scene, 0.4, 2.7, 0.2, 0, 1.1, -1.2, 26); lamp(scene, 0.6, 2.7, 0.3, 0.2, 1, 1.4, 20);
  // White tiles behind the hob and below the shelves
  box(scene, 2.55, 1.6, 0.02, -1.22, 0.8, B + 0.011, tiles(9, 5.5)); box(scene, 0.02, 2.0, 2, -2.489, 1.0, -1.3, tiles(7, 7)); box(scene, 2.45, 1.3, 0.02, 1.27, 0.65, B + 0.012, tiles(8, 4.5));
  // The bar and its brick foot
  box(scene, 4.1, 0.06, 0.52, 0.45, 1.05, -0.2, dark); box(scene, 4.0, 1.02, 0.34, 0.45, 0.51, -0.24, M(0x9a4a34, 0.9));
  for (let i = 0; i < 12; i++) box(scene, 4.0, 0.008, 0.345, 0.45, 0.06 + i * 0.085, -0.24, M(0xc7b7a4, 0.95));
  // Hob, its hood, bottles of oil
  box(scene, 0.75, 0.86, 1.3, -2.1, 0.43, -1.35, steel); box(scene, 0.6, 0.16, 0.72, -2.1, 0.95, -1.25, steel); box(scene, 0.62, 0.035, 0.74, -2.1, 1.05, -1.25, black); for (const z of [-1.45, -1.05]) tube(scene, 0.022, 0.03, -1.785, 0.95, z, black).rotation.z = Math.PI / 2;
  box(scene, 0.85, 0.22, 1.2, -2.05, 1.95, -1.4, steel); box(scene, 0.7, 0.75, 1.1, -2.14, 2.42, -1.4, M(0xe8e5da, 0.6));
  // Shelves with jars, tins, microwave
  for (const [y, w] of [[1.28, 1.05], [1.62, 1.35]]) box(scene, w, 0.025, 0.28, -0.95, y, B + 0.16, steel);
  box(scene, 0.46, 0.27, 0.3, -0.55, 1.43, B + 0.18, M(0xf0f0ec, 0.4)); box(scene, 0.3, 0.19, 0.01, -0.6, 1.43, B + 0.335, black);
  for (let i = 0; i < 12; i++) { const c = [0x7c8c3a, 0xb0392c, 0xd9a441, 0xc9c6bb, 0x7a4a2a][Math.floor(dice() * 5)], h = 0.1 + 0.07 * dice(), x = -1.55 + i * 0.108; tube(scene, 0.036, h, x, 1.635 + h / 2, B + 0.15, glass(c)); tube(scene, 0.037, 0.016, x, 1.643 + h, B + 0.15, M(dice() < 0.5 ? 0xc33b7a : 0x2f7d4a)); }
  for (let i = 0; i < 4; i++) tube(scene, 0.04, 0.12, -1.4 + i * 0.1, 1.355, B + 0.15, M([0xb5332a, 0xd6a03c][i % 2], 0.4, 0.3));
  for (let i = 0; i < 3; i++) { tube(scene, 0.036, 0.2, -2.3 + i * 0.09, 1.32, B + 0.12, glass(i % 2 ? 0xd9b93a : 0x4e6b2a)); tube(scene, 0.013, 0.08, -2.3 + i * 0.09, 1.46, B + 0.12, glass(0x4e6b2a)); }
  // Chest of drawers, coffee machine, bottles above it
  box(scene, 2.3, 0.86, 0.5, 1.28, 0.43, B + 0.27, wood); box(scene, 2.34, 0.04, 0.54, 1.28, 0.88, B + 0.27, M(0x6a3d22, 0.5));
  for (let i = 0; i < 4; i++) for (const y of [0.66, 0.34]) { box(scene, 0.52, 0.26, 0.015, 0.43 + i * 0.57, y, B + 0.525, M(0xb87435, 0.5)); box(scene, 0.13, 0.02, 0.03, 0.43 + i * 0.57, y, B + 0.545, steel); }
  box(scene, 0.62, 0.42, 0.4, 0.62, 1.11, B + 0.25, steel); box(scene, 0.5, 0.12, 0.02, 0.62, 1.2, B + 0.455, black); for (const x of [0.48, 0.76]) { tube(scene, 0.03, 0.05, x, 1.09, B + 0.48, black); box(scene, 0.025, 0.025, 0.14, x, 1.07, B + 0.54, black); }
  for (let i = 0; i < 6; i++) tube(scene, 0.032, 0.055, 0.4 + i * 0.09, 1.35, B + 0.22, M(0xf2f0ea, 0.3));
  box(scene, 2.2, 0.03, 0.2, 1.32, 1.52, B + 0.11, wood);
  for (let i = 0; i < 11; i++) { const x = 0.35 + i * 0.075; tube(scene, 0.028, 0.19, x, 1.63, B + 0.11, glass([0x23331c, 0x8a5a1c, 0x1b1b22, 0x6b1f22][Math.floor(dice() * 4)])); tube(scene, 0.011, 0.08, x, 1.765, B + 0.11, glass(0x1b1b22)); }
  // The wall of frames: cuttings and diplomas that only look like it
  const paper = Array.from({ length: 6 }, (_, k) => painted(192, 256, (c, w, h) => {
    c.fillStyle = ['#efe9d8', '#f6f4ee', '#e6dcc0', '#f1ece0', '#dfe6ea', '#f3ead2'][k]; c.fillRect(0, 0, w, h); c.fillStyle = '#33302b'; c.fillRect(22, 24, w - 44, 14); c.fillStyle = '#77726a';
    if (k % 2) { c.fillStyle = ['#a9a294', '#8b9299', '#b69a78'][k >> 1]; c.fillRect(22, 52, w - 44, 84); c.fillStyle = '#77726a'; for (let y = 150; y < h - 20; y += 11) c.fillRect(22, y, (w - 44) * (0.7 + 0.3 * dice()), 4); } else for (let y = 56; y < h - 20; y += 11) for (const x of [22, 100]) c.fillRect(x, y, 70 * (0.75 + 0.25 * dice()), 4);
  }));
  const frame = (x, y, w, h, m, rim = [0x2c1d14, 0x6e4526, 0x1b1b1d, 0x8a2f2a][Math.floor(dice() * 4)]) => { box(scene, w + 0.03, h + 0.03, 0.02, x, y, B + 0.012, M(rim, 0.5)); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, B + 0.0235); p.receiveShadow = true; scene.add(p); };
  for (let r = 0; r < 3; r++) { let x = -1.62; const y = [1.98, 2.3, 2.62][r]; while (x < 2.35) { const w = 0.16 + 0.12 * dice(), h = 0.19 + 0.07 * dice(); x += w / 2; if (!(r < 2 && x > 0.88 && x < 1.52) && !(r === 0 && x > -0.78 && x < 0.8)) frame(x, y, w, h, paper[Math.floor(dice() * 6)]); x += w / 2 + 0.05; } }
  frame(-0.58, 1.98, 0.3, 0.19, sign(['SLOW FOOD']), 0x24345a); frame(-0.2, 1.98, 0.34, 0.2, sign(["SI TROBA L'ENTREPÀ", 'MASSA GROS…', "PEL MATEIX PREU N'HI", 'FEM UN MÉS PETIT']), 0x1b1b1d); frame(0.18, 1.98, 0.28, 0.17, sign(['LLOM'])); frame(0.55, 1.98, 0.32, 0.19, sign(['TRUITA', 'DE XIPS']));
  // The loaf that says how long bread is
  const mida = loaf(...BREADS.barra); mida.rotation.set(0, 0, Math.PI / 2); mida.position.set(1.27, 2.13, B + 0.05); mida.rotation.y = -Math.PI / 2; mida.rotation.order = 'YXZ'; scene.add(mida);
  const says = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.085), painted(512, 160, (c, w, h) => { c.fillStyle = '#f4f0e2'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1b1d'; c.font = '700 104px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LA MIDA', w / 2, h / 2 + 6, w - 40); })); says.position.set(1.27, 2.2, B + 0.125); scene.add(says);
  const clock = tube(scene, 0.1, 0.03, 1.46, 1.98, B + 0.03, steel); clock.rotation.x = Math.PI / 2; const face = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), M(0xfafaf6)); face.position.set(1.46, 1.98, B + 0.047); scene.add(face); for (const [l, a] of [[0.05, 0.6], [0.07, -1.9]]) { const o = box(scene, 0.007, l, 0.004, 1.46 + Math.sin(a) * l / 2, 1.98 + Math.cos(a) * l / 2, B + 0.05, black); o.rotation.z = -a; }
  // Before the bar: stools, the only table, the door
  for (const x of [-1.1, 0.95, 1.7]) { tube(scene, 0.16, 0.04, x, 0.74, 0.42, M(0x6a2a22, 0.6)); tube(scene, 0.02, 0.72, x, 0.37, 0.42, steel); tube(scene, 0.17, 0.02, x, 0.01, 0.42, steel); }
  box(scene, 1.1, 0.04, 0.7, 1.75, 0.74, 2.1, wood); for (const x of [1.3, 2.2]) for (const z of [1.82, 2.38]) box(scene, 0.05, 0.72, 0.05, x, 0.36, z, wood);
  for (const [x, z, a] of [[1.45, 1.55, 0], [2.05, 1.55, 0], [1.45, 2.68, Math.PI], [2.05, 2.68, Math.PI], [0.95, 2.1, Math.PI / 2]]) { const g = new THREE.Group(); box(g, 0.38, 0.03, 0.38, 0, 0.45, 0, wood); box(g, 0.36, 0.2, 0.025, 0, 0.75, -0.18, wood); for (const p of [-0.16, 0.16]) { box(g, 0.03, 0.45, 0.03, p, 0.22, 0.16, wood); box(g, 0.03, 0.85, 0.03, p, 0.42, -0.18, wood); } g.position.set(x, 0, z); g.rotation.y = a; scene.add(g); }
  const F = 3.1, day = new THREE.MeshBasicMaterial({ color: 0xe9efe9 }); for (const x of [-1.05, -0.35, 0.35]) { box(scene, 0.68, 2.2, 0.05, x, 1.1, F - 0.03, dark); box(scene, 0.5, 1.7, 0.02, x, 1.25, F - 0.06, day); for (let k = -4; k <= 4; k++) for (const q of [-1, 1]) { const o = box(scene, 0.012, 0.66, 0.012, x, 1.25 + k * 0.2, F - 0.08, dark); o.rotation.z = q * 0.86; } }
  // On the bar
  const pad = new THREE.Group(); box(pad, 0.17, 0.012, 0.25, 0, 0, 0, M(0xb5702f, 0.6)); box(pad, 0.14, 0.006, 0.19, 0, 0.009, 0.015, M(0xf7f5ee)); box(pad, 0.1, 0.02, 0.02, 0, 0.014, -0.1, steel); const pen = tube(pad, 0.004, 0.15, 0.05, 0.018, 0.02, M(0x2a4a9a)); pen.rotation.set(Math.PI / 2, 0, 0.5); pad.position.set(0.42, 1.088, -0.1); pad.rotation.y = -0.25; scene.add(pad);
  const basket = new THREE.Group(); tube(basket, 0.15, 0.1, 0, 0.05, 0, M(0xb98a4c, 0.95), 0.2); tube(basket, 0.17, 0.012, 0, 0.098, 0, M(0x4a3018, 1), 0.17); basket.position.set(-0.62, 1.08, -0.22); scene.add(basket);
  const bread = loaf(...BREADS.barra); bread.position.set(0, 1.08, -0.2); bread.rotation.y = 0.12; scene.add(bread);
  const dish = new THREE.Group(); box(dish, 0.66, 0.006, 0.3, 0, 0, 0, M(0xfbfaf5, 0.9)); for (const [y, m] of [[0.03, M(0xd09a55, 0.75)], [0.105, M(0xc98f4a, 0.75)]]) { const o = add(dish, new THREE.CapsuleGeometry(0.052, 0.46, 6, 18), m, 0, y, 0); o.rotation.z = Math.PI / 2; o.scale.set(0.62, 1, 1.15); }
  for (let i = 0; i < 46; i++) { const c = [0x5b3422, 0xb0432c, 0xf0e2b4, 0x4c7a34, 0xe0b04a][Math.floor(dice() * 5)], o = add(dish, new THREE.SphereGeometry(1, 8, 6), M(c, 0.6), (dice() - 0.5) * 0.5, 0.062 + dice() * 0.02, (dice() - 0.4) * 0.13); o.scale.set(0.014 + 0.022 * dice(), 0.01, 0.014 + 0.018 * dice()); } dish.position.set(0, 1.085, -0.18); scene.add(dish);
  return { scene, things: { bread, serve: dish }, start: { bread: false, serve: false }, spots: { boada: [0, -0.86, Math.PI], player: [0.05, 0.62, 0] },
    shots: { wide: [[1.95, 1.8, 2.3], [-0.05, 1.2, -0.9], 46], boada: [[0.42, 1.6, 0.42], [0.03, 1.5, -0.86], 34], player: [[-0.42, 1.62, -0.62], [0.05, 1.5, 0.62], 36], over: [[0.85, 1.78, 1.55], [0, 1.35, -0.9], 38], mida: [[0.95, 1.8, -0.75], [1.27, 2.1, -2.3], 36], sandwich: [[0.32, 1.72, 0.55], [0, 1.1, -0.2], 38] } };
}

/** Any supermarket: a table with the bread before the shelves and the till. Made up. */
function supermarket() {
  const dice = random(77), white = M(0xf2f2ee, 0.6), steel = M(0xc4c7ca, 0.35, 0.6), scene = shell(7, 6, 3, -4, M(0xe9e8e2, 0.9), M(0xc9c6bd, 0.35)), hues = [0xc23a30, 0xe0a52e, 0x2f6fb0, 0x3c8a48, 0xf0ede2, 0x7a4a9a, 0xd8702c].map((c) => M(c, 0.6));
  lamp(scene, 0.2, 2.9, 1.2, 0, 0.9, -0.6, 34); for (const x of [-1.8, 0, 1.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.position.set(x, 2.97, -1.5); scene.add(l); }
  for (const z of [-3.75, -2.6]) for (let s = 0; s < 5; s++) { const wide = z < -3 ? 6.6 : 2.7, x0 = z < -3 ? 0 : -1.9; box(scene, wide, 0.03, 0.42, x0, 0.2 + s * 0.4, z, white); for (let x = x0 - wide / 2 + 0.1; x < x0 + wide / 2 - 0.08; x += 0.15) { const h = 0.16 + 0.14 * dice(); box(scene, 0.12, h, 0.2, x, 0.215 + s * 0.4 + h / 2, z + 0.08, hues[Math.floor((x + 9) * 1.6 + s * 3) % 7]); } }
  box(scene, 1.7, 0.9, 0.6, 1.9, 0.45, -1.5, white); box(scene, 1.74, 0.04, 0.64, 1.9, 0.92, -1.5, M(0x2b2d30, 0.4)); box(scene, 0.34, 0.26, 0.05, 1.45, 1.12, -1.55, M(0x1b1c1f)); 
  box(scene, 2.5, 0.82, 0.75, 0, 0.41, 0, M(0x9a6a3c, 0.7)); box(scene, 2.54, 0.03, 0.79, 0, 0.835, 0, M(0xd9b98a, 0.8)); box(scene, 1.1, 0.24, 0.03, 0, 1.72, -0.35, sign(['PA DEL DIA'], '#7a3b1c', '#f7edd8')); for (const x of [-0.5, 0.5]) box(scene, 0.02, 0.8, 0.02, x, 1.24, -0.36, steel);
  Object.entries({ barra: 0, panet: -0.86, baguet: 0.86 }).forEach(([k, x]) => { const [l, w] = BREADS[k]; for (const z of [-0.2, -0.02, 0.16]) for (const d of l < 0.2 ? [-0.18, 0, 0.18] : [0]) { const b = loaf(l, w); b.position.set(x + d, 0.85, z); b.rotation.y = (dice() - 0.5) * 0.08; scene.add(b); } });
  return { scene, things: {}, start: {}, spots: { clerk: [1.85, -2.0, Math.PI] }, shots: { wide: [[0, 1.85, 2.0], [0.1, 1.0, -0.6], 48] } };
}

const MAKE = { boada, supermarket }, made = {};
export const room = (name) => (made[name] ??= MAKE[name]());
export const CLERK = { look: { sex: 'woman', age: 41, hair: 'tail', top: 'tee', low: 'trousers', bag: '', pattern: 'plain', skin: '#d3a07d', hairs: '#2e2018', tops: '#3c8a48', lows: '#1c1d20', shoes: '#1d1d1f', bags: '#000', second: '#000', rhythm: 0.6 } };
