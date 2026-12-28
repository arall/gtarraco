import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tighten, tightReady } from '../engine/tighten.js';

// Passage between c3634712CF5533D and c3634801CF5533D. Only the near
// jamb and bars are clear in the plate; height and spacing are estimates.
export async function palmaGate(ground, blocks) {
  await tightReady;
  const a = [91.77, -79.04], b = [90.89, -76.83];
  const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const base = ground.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const parts = [];
  function iron(x, y, w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
    g.deleteAttribute('uv');
    parts.push(g);
  }
  for (const x of [.03, width - .03]) iron(x, 1.02, .06, 2.36, .08);
  for (const y of [.09, 1.06, 2.17]) iron(width / 2, y, width - .12, .06, .06);
  for (let i = 1; i < 23; i++) iron(.06 + i * (width - .12) / 23, 1.13, .025, 2.02, .025);

  const geometry = mergeGeometries(parts);
  tighten(geometry);
  const gate = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x302e32, roughness: .68 }));
  gate.position.set(a[0], base, a[1]);
  gate.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
  gate.castShadow = gate.receiveShadow = true;
  blocks.add(a, b, base + 2.2);
  return gate;
}
