import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The sheet fence seen across the lot from c2930435. Triangulated from
// views 552, 554 and 556; the gate width and sheet heights are estimates.
export function lotFence(ground, blocks) {
  const a = [-582.95, 294.53], b = [-576.88, 277.12];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const at = s => [a[0] + dx * s, a[1] + dz * s];
  const base = s => ground.top(...at(s));
  const parts = [];
  function panel(s, y, w, h, depth, offset, tint) {
    const g = new THREE.BoxGeometry(w, h, depth).translate(s, y + h / 2, offset);
    const color = new THREE.Color(tint), colors = [];
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(color.r, color.g, color.b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  const gate = .96, foot = base(gate / 2);
  panel(gate / 2, foot + .025, gate, 2.07, .055, 0, 0x858e98);
  for (const s of [0, gate]) panel(s, foot - .1, .055, 2.25, .09, 0, 0x596470);
  panel(gate / 2, foot + 2.08, gate, .055, .09, 0, 0xb4b9bb);
  panel(.14, foot + .86, .052, .23, .025, -.04, 0x303336);
  panel(.2, foot + 1, .16, .028, .055, -.06, 0x262b30);
  const count = Math.ceil((length - gate) / 1.45), width = (length - gate) / count;
  for (let i = 0; i < count; i++) {
    const s = gate + i * width, x = s + width / 2, y = base(x);
    panel(x, y - .18, width, 2.36, .04, 0, 0x949da5);
    for (let j = 0; j < 19; j++) {
      panel(x, y + j * .116, width, .048, .075, 0, 0xbac1c5);
    }
    panel(s, y - .1, .035, 2.3, .086, 0, 0x7d848b);
    panel(x, y + 2.18, width, .035, .09, 0, 0xc0c4c7);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .25, roughness: .52 }));
  mesh.rotation.y = -Math.atan2(dz, dx);
  mesh.position.set(a[0], 0, a[1]);
  mesh.castShadow = mesh.receiveShadow = true;
  blocks.add(a, b, Math.max(foot, base(length)) + 2.2);
  return mesh;
}
