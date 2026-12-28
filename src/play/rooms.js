import * as THREE from 'three';
import { random } from '../city/buildings.js';
import { boada } from './boada.js';
import { bake } from './kit.js';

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
export const room = (name) => (made[name] ??= bake(MAKE[name]()));
export const CLERK = { body: 'passer', look: { sex: 'woman', age: 41, hair: 'tail', top: 'tee', low: 'trousers', bag: '', pattern: 'plain', skin: '#d3a07d', hairs: '#2e2018', tops: '#3c8a48', lows: '#1c1d20', shoes: '#1d1d1f', bags: '#000', second: '#000', rhythm: 0.6 } };
