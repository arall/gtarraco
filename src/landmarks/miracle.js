import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

// Sources: seafront.json (wall), seafront.bin and ground.bin (approaches).
// Walking slopes approximate the modelled treads. Keep the coping continuous;
// only trim its collision line between the two rails of each built flight.
const crossings = new WeakMap();
export function addSeaWall(blocks, a, b, height) {
  for (const { x, z, c, s, half } of crossings.get(blocks) ?? []) {
    const side = p => (p[1] - z) * c - (p[0] - x) * s;
    const u = side(a), v = side(b);
    if (Math.abs(u - v) < 1e-8) continue;
    const point = t => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    const [px, pz] = point(u / (u - v));
    if (Math.hypot(px - x, pz - z) > 1) continue;
    const mid = u / (u - v), span = half / Math.abs(u - v);
    if (mid - span >= 1 || mid + span <= 0) continue;
    if (mid > span) blocks.add(a, point(mid - span), height);
    if (mid + span < 1) blocks.add(point(mid + span), b, height);
    return;
  }
  blocks.add(a, b, height);
}

export function makeSite(city, ground, blocks) {
  const paths = [], before = ground.top.bind(ground);
  crossings.set(blocks, paths);
  const group = new THREE.Group(), parts = [];
  group.name = 'Miracle';
  function paint(g, tone) {
    const colors = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    const c = new THREE.Color(tone);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute('color', colors);
    parts.push(g);
  }
  // Two seats on the widening east of the second stair (ICGC 5 cm).
  for (const [x, z, yaw, tone] of [[312.2, 332.2, 0.46, 0xe4e1d9], [336.7, 323.8, 0.37, 0x998977]]) {
    const y = ground.at(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
    const point = u => [x + u * c, z - u * s];
    function box(u, h, d, w, height, depth, color) {
      paint(new THREE.BoxGeometry(w, height, depth).translate(u, h, d).rotateY(yaw).translate(x, y, z), color);
    }
    for (const u of [-0.65, 0.65]) {
      const base = ground.at(...point(u)) - y - 0.08;
      box(u, (base + 0.42) / 2, 0, 0.12, 0.42 - base, 0.44, 0x53575a);
      box(u, 0.61, -0.24, 0.06, 0.47, 0.06, 0x53575a);
    }
    box(0, 0.44, 0.03, 1.85, 0.08, 0.5, tone);
    box(0, 0.73, -0.18, 1.85, 0.29, 0.07, tone);
    blocks.add(point(-0.92), point(0.92), y + 0.88);
  }
  function flight(x, z, endX, endZ, level, width) {
    const length = Math.hypot(endX - x, endZ - z);
    const yaw = Math.atan2(z - endZ, endX - x);
    const top = level + 0.74, bottom = ground.at(endX, endZ);
    const count = Math.round(length / 0.32), run = length / count;
    const rise = (top - bottom) / count;
    const c = (endX - x) / length, s = (endZ - z) / length, half = width / 2 - 0.08;
    const point = (a, d) => [x + c * a - s * d, z + s * a + c * d];
    paths.push({ x, z, c, s, half, length, top, bottom });
    function beam(a, h, b, k, offset, depth, span, tone) {
      const g = new THREE.BoxGeometry(Math.hypot(b - a, k - h), depth, span);
      g.rotateZ(Math.atan2(k - h, b - a)).translate((a + b) / 2, (h + k) / 2, offset);
      g.rotateY(yaw).translate(x, 0, z);
      paint(g, tone);
    }
    const tread = (a, b, y) => {
      beam(a, y - 0.17, b, y - 0.17, 0, 0.34, width, 0xaba9a1);
      beam(b - 0.05, y + 0.003, b, y + 0.003, 0, 0.009, width, 0xded9ca);
    };
    for (let i = 0; i < count; i++) tread(i * run, (i + 1) * run, top - i * rise);
    for (let i = 1; i <= 4; i++) tread(-i * 0.32, (1 - i) * 0.32, top - i * 0.15);
    for (const side of [-1, 1]) {
      const d = side * (width / 2 - 0.08);
      blocks.add(point(-1.28, d), point(length, d), top + 1);
      beam(0, top - 0.22, length, bottom - 0.22, d, 0.35, 0.13, 0x747979);
      for (const h of [0.52, 1]) {
        beam(-1.28, top + h - 0.6, 0, top + h, d, 0.052, 0.052, 0xb3baba);
        beam(0, top + h, length, bottom + h, d, 0.052, 0.052, 0xb3baba);
      }
      const posts = Math.ceil(length / 1.45);
      for (let i = -1; i <= posts; i++) {
        const a = i < 0 ? -1.28 : length * i / posts;
        const y = i < 0 ? top - 0.6 : top - a * rise / run;
        beam(a, y - 0.16, a, y + 1, d, 0.054, 0.054, 0x858f90);
      }
    }
  }
  flight(167.4, 427.6, 180, 429.1, 8.02, 1.65);
  flight(289.4, 347.5, 305.5, 348, 9.3, 1.8);
  ground.top = (px, pz) => {
    const floor = before(px, pz);
    for (const { x, z, c, s, half, length, top, bottom } of paths) {
      const dx = px - x, dz = pz - z, a = dx * c + dz * s;
      if (a < -1.28 || a > length || Math.abs(dz * c - dx * s) > half) continue;
      return Math.max(floor, a < 0 ? top + (top - floor) * a / 1.28 : top + (bottom - top) * a / length);
    }
    return floor;
  };
  const stairs = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  stairs.receiveShadow = true;
  group.add(stairs);
  return group;
}
