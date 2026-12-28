import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Courtyard between c3130115CF5533A and 88776115. The setback at the
// neighbouring building is estimated; the two leaves have 12 by 24 holes each.
export function latticeGate(ground, blocks) {
  const a = [-540.25, 323.5], b = [-538.7, 317.72];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const base = ground.at(-539.48, 320.61), parts = [];
  function box(x, y, w, h, d, tint, z = 0) {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const color = new THREE.Color(tint);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  const mid = length / 2, white = 0xeeeae1;
  for (const side of [-1, 1]) {
    const leaf = mid + side * .536;
    box(mid + side * .025, 1.16, .044, 2.12, .075, white);
    box(mid + side * 1.055, 1.16, .062, 2.12, .075, white);
    box(leaf, .16, .978, .12, .075, white);
    box(leaf, 2.18, .978, .08, .075, white);
    for (const y of [.36, 1.2, 2.02]) {
      box(mid + side * 1.095, y, .042, .14, .07, 0x999389, .05);
      box(mid + side * 1.063, y, .072, .045, .018, 0xc4bfb6, .046);
    }
    for (let i = -6; i <= 6; i++) box(leaf + i * .078, 1.18, .04, 1.92, .018, white);
    for (let i = -12; i <= 12; i++) box(leaf, 1.18 + i * .078, .98, .04, .022, white);
    const span = mid - 1.1, left = side < 0 ? 0 : mid + 1.1;
    box(left + span / 2, .95, span, 2.62, .19, 0x705244);
    for (let row = -1; row < 27; row++) {
      const stone = row < 2, step = stone ? .37 : .28;
      const height = stone ? .32 : .065;
      for (let start = 0, col = 0; start < span; col++) {
        const seed = row * 41 + col * 17 + side * 13;
        const width = step * (!col && row % 2 ? .5 : 1) + (stone ? .085 * Math.sin(seed) : 0);
        const end = span - start < width + .09 ? span : start + width;
        const tint = new THREE.Color(stone ? 0x947456 : 0xa56651);
        tint.multiplyScalar(1 + .34 * Math.sin(seed * 2.73));
        const depth = stone ? .247 + .024 * Math.cos(seed) : .202 + .003 * Math.cos(seed);
        box(left + (start + end) / 2, (stone ? 0 : .64) + (row + .5) * height,
          end - start - .011, height - .011, depth, tint);
        start = end;
      }
    }
  }
  // Street-facing latch plate, spindle and lever.
  box(mid + .027, 1.08, .04, .15, .016, 0x827365, .045);
  box(mid + .027, 1.12, .025, .025, .056, 0x544b43, .076);
  box(mid + .081, 1.12, .132, .022, .024, 0xa79b89, .105);
  box(mid + .027, 1.045, .014, .025, .008, 0x403b35, .056);
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.position.set(a[0], base, a[1]);
  mesh.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
  mesh.castShadow = mesh.receiveShadow = true;
  blocks.add(a, b, base + 2.26);
  return mesh;
}
