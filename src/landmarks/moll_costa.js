import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

// Along the quay, with positive local z towards the water.
export function makeSite(city, ground, blocks) {
  const group = new THREE.Group();
  group.position.set(-802, 2, 685);
  group.rotation.y = -Math.atan2(19.03, 76.31);
  const brick = 0xa45539, stone = 0xd7c09d, iron = 0x364847, glass = 0x536969;
  const parts = [];
  function add(g, x, y, z, tint) {
    const c = new THREE.Color(tint), n = g.attributes.position.count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(g.translate(x, y, z));
  }
  function box(x, y, z, w, h, d, tint, pitch = 0) {
    add(new THREE.BoxGeometry(w, h, d).rotateX(pitch), x, y, z, tint);
  }

  for (const [cx, z, roof] of [[-9, 41, 0xac6446], [72, 42, 0xb57254], [152, 42, 0x996147], [232, 42, 0xb96e4c]]) {
    box(cx, 2.42, z, 60, 5.6, 18, stone);
    box(cx, 0.2, z, 60.18, 0.84, 18.18, 0x948675);
    if (blocks) {
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
        const p = group.localToWorld(new THREE.Vector3(cx + u * 30.09, 0, z + v * 9.09));
        return [p.x, p.z];
      });
      for (let i = 0; i < 4; i++) blocks.add(corners[i], corners[(i + 1) % 4], group.position.y + 5.22);
    }
    const slope = Math.atan(0.35);
    const gable = new THREE.CylinderGeometry(1, 1, 60, 3, 1, false, Math.PI / 2)
      .rotateZ(Math.PI / 2).scale(1, 2.1, 9 / Math.sin(Math.PI / 3));
    add(gable, cx, 6.32, z, stone);
    for (const s of [-1, 1]) {
      box(cx, 6.67, z + s * 5, 61, 0.2, 10 / Math.cos(slope), roof, s * slope);
      box(cx, 4.94, z + s * 10, 61, 0.21, 0.18, iron);
      const end = cx + s * 30;
      for (const k of [-1, 1]) {
        box(end, 6.67, z + k * 5, 0.36, 0.38, 10.6, brick, k * slope);
        box(end, 2.54, z + k * 3, 0.52, 5.4, 0.54, brick);
      }
      box(end, 2.2, z, 0.24, 4.4, 5.5, iron);
      box(end, 4.55, z, 0.55, 0.32, 6.5, brick);
      box(end, 5.8, z, 0.42, 1.35, 4.8, glass);
      for (let k = -2; k <= 2; k++) box(end, 5.8, z + k, 0.49, 1.4, 0.09, iron);

      const face = z + s * 9;
      for (let i = 0; i <= 10; i++) {
        const x = cx - 30 + 6 * i;
        box(x, 2.42, face, 0.45, 5.36, 0.48, brick);
        box(x, 4.62, face, 0.68, 0.23, 0.62, stone);
        if (i === 10) break;
        const door = i % 3 === 0;
        box(x + 3, door ? 2 : 3, face + s * 0.05, 4.34, door ? 4 : 2, 0.12, door ? iron : glass);
        box(x + 3, 4.13, face, 4.8, 0.26, 0.35, brick);
        if (!door) box(x + 3, 1.92, face, 4.65, 0.18, 0.33, brick);
        for (let k = -2; k <= 2; k++) box(x + 3 + k * 1.1, door ? 2 : 3, face + s * 0.13,
          Math.abs(k) === 2 ? 0.21 : 0.065, door ? 4 : 2, 0.12, Math.abs(k) === 2 ? brick : 0x293634);
        box(x + 3, 3.4, face + s * 0.14, 4.3, 0.09, 0.12, iron);
      }
    }
    box(cx, 8.44, z, 61.2, 0.22, 0.38, brick);
    for (const dx of [-24, 0, 24]) {
      box(cx + dx, 0.04, z + 14, 0.78, 0.32, 0.62, iron);
      add(new THREE.CylinderGeometry(0.21, 0.26, 0.48, 10), cx + dx, 0.41, z + 14, iron);
      box(cx + dx, 0.64, z + 14, 0.68, 0.14, 0.5, 0xb68138);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
