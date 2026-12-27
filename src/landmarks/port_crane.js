import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

// Historic portal crane by the Museu del Port.
export function makeSite(city, ground, blocks) {
  const x = -840.47, z = 667.63, y = ground.at(x, z), parts = [];
  const red = 0xa24230, iron = 0x383f42, trim = 0xe3bc62;
  function add(g, color) {
    const rgb = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) rgb.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  }
  function box(u, h, v, w, height, depth, color) {
    add(new THREE.BoxGeometry(w, height, depth).translate(u, h, v), color);
  }
  function beam(a, b, width, color = red) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    const g = new THREE.BoxGeometry(width, width, d.length());
    g.lookAt(d);
    add(g.translate(...p.lerp(q, 0.5).toArray()), color);
  }
  const angle = -Math.atan2(19.03, 76.31);
  for (const side of [-1, 1]) {
    const u = side * 1.55;
    for (const v of [-1.8, 1.8]) {
      box(u, 0.25, v, 0.68, 0.72, 1.2, iron);
      beam([u, 0.5, v], [side * 0.95, 5, v / 2], 0.43);
      const foot = t => [x + u * Math.cos(angle) + t * Math.sin(angle), z - u * Math.sin(angle) + t * Math.cos(angle)];
      blocks.add(foot(v - 0.6), foot(v + 0.6), y + 5);
    }
    beam([u, 3, -1.3], [u, 3, 1.3], 0.2);
    const s = side * 0.52;
    beam([s, 7, 1], [s, 18, 8], 0.16);
    beam([s, 8.6, 1], [s, 18, 8], 0.16);
    for (let i = 0; i < 10; i++) {
      const point = k => [s, 18 - (k % 2 ? 9.4 : 11) * (1 - k / 10), 1 + k * 0.7];
      beam(point(i), point(i + 1), 0.085);
      beam(point(i), [-s, ...point(i).slice(1)], 0.08);
    }
    beam([s, 8, -2.4], [s, 12, -1], 0.17);
    beam([s, 12, -1], [s, 8, 0.7], 0.17);
    beam([s, 12, -1], [s, 18, 8], 0.05, iron);
    beam([s, 18, 8], [s / 3, 6, 8], 0.045, iron);
  }
  box(0, 5, 0, 3.1, 0.5, 3, red);
  add(new THREE.CylinderGeometry(1, 1.25, 1.4, 16).translate(0, 5.9, 0), iron);
  box(0, 6.65, -0.8, 3.4, 0.35, 5, red);
  box(0, 7.55, -2, 2.8, 1.55, 2.3, red);
  box(-1.17, 7.4, 0.6, 1.1, 1.2, 1.85, red);
  box(-1.17, 8.37, 0.6, 1.07, 0.76, 1.8, 0x304950);
  box(-1.17, 8.8, 0.6, 1.24, 0.12, 2, trim);
  box(0, 18, 8, 1.28, 0.42, 0.44, iron);
  box(0, 6, 8, 0.55, 0.64, 0.4, trim);
  add(new THREE.TorusGeometry(0.25, 0.065, 6, 14, 5).rotateZ(1.5).translate(0, 5.48, 8), iron);
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = angle;
  mesh.name = 'Grua del Museu del Port';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
