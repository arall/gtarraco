import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = new Set(Array.from({ length: 23 }, (_, i) => `83100031_${i}`));

// Centre of the two diagonals; local X follows the long nave.
export function makeSite(city, ground, blocks) {
  const group = new THREE.Group(), pieces = [];
  group.name = 'Mercat Central';
  group.position.set(-462.815, 0, 52.68);
  group.rotation.y = -Math.atan2(44.14, 73.52);
  const stone = 0xe3cdab, brick = 0xaa6048, iron = 0x354744, glass = 0x486166, tile = 0x887567;
  let yaw = 0;
  function add(g, color, x, y, z, turn = 0) {
    if (g.index) g = g.toNonIndexed();
    g.rotateZ(turn).translate(x, y, z).rotateY(yaw);
    const c = new THREE.Color(color), rgb = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute('color', rgb);
    pieces.push(g);
  }
  function box(c, x, y, z, w, h, d, turn) {
    add(new THREE.BoxGeometry(w, h, d), c, x, y, z, turn);
  }
  function arch(c, x, y, z, r, depth, rise = r) {
    const s = new THREE.Shape();
    s.absellipse(0, 0, r, rise, 0, Math.PI, false);
    s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 12 }), c, x, y, z);
  }
  box(stone, 0, 35.9, 0, 73.8, 11.8, 34.2);
  // Vaults and raised clerestory. Each profile is extruded along its nave.
  yaw = Math.PI / 2;
  for (const side of [-1, 1]) arch(tile, side * 10.7, 41.8, -36.8, 6.4, 73.6, 1.55);
  box(iron, 0, 43, 0, 9.7, 2.5, 73.7);
  arch(tile, 0, 44.25, -36.85, 5, 73.7, 4.75);
  for (const side of [-1, 1]) for (let i = -18; i <= 18; i++)
    box(glass, i * 2, 43.8, side * 4.87, 1.8, 0.76, 0.08);
  yaw = 0;
  box(brick, 0, 43, 0, 11.4, 2.6, 34.1);
  arch(tile, 0, 44.3, -17, 5.7, 34, 5.75);

  function portal(x, z, r, main) {
    const spring = main ? 44.3 : 42.35;
    box(brick, x, (spring + 30) / 2, z - 0.35, r * 2, spring - 30, 1.2);
    arch(brick, x, spring, z - 1, r, 1.27);
    arch(stone, x, spring, z + 0.26, r - 0.32, 0.12);
    arch(iron, x, spring, z + 0.37, r - 0.7, 0.06);
    box(iron, x, (spring + 37) / 2, z + 0.33, 2 * r - 1.4, spring - 37, 0.17);
    for (let h = 37.3; h < spring + r - 0.85; h += 0.36) {
      const half = Math.sqrt((r - 0.72) ** 2 - Math.max(0, h - spring) ** 2);
      box(0x71817a, x, h, z + 0.45, half * 2, 0.13, 0.09);
    }
    for (let i = -2; i <= 2; i++) {
      const u = i * (r - 0.75) / 3, h = spring - 37 + Math.sqrt((r - 0.75) ** 2 - u * u);
      box(iron, x + u, 37 + h / 2, z + 0.51, 0.13, h, 0.1);
    }
    for (const sign of [-1, 1]) {
      const u = x + sign * (r - 0.44);
      box(stone, u, (spring + 30) / 2, z + 0.38, 0.62, spring - 30, 0.42);
      box(stone, u, spring, z + 0.41, 0.95, 0.42, 0.56);
    }
    const w = r * 1.36;
    box(glass, x, 33.5, z + 0.32, w, 7, 0.18);
    for (let i = -2; i <= 2; i++) box(iron, x + w * i / 4, 33.5, z + 0.46, 0.11, 7, 0.12);
    box(stone, x, 37, z + 0.5, r * 2, 0.42, 0.48);
    box(iron, x, 36.55, z + 0.8, w + 0.6, 0.16, 1.16);
  }
  for (let face = 0; face < 4; face++) {
    yaw = face * Math.PI / 2;
    const long = face % 2 === 0, z = long ? 17.1 : 36.9, half = long ? 36.9 : 17.1;
    box(brick, 0, 41.65, z, half * 2, 0.44, 0.36);
    box(0x988574, 0, 31.8, z, half * 2, 3.6, 0.19);
    portal(0, z, long ? 6.15 : 5.45, true);
    for (const side of [-1, 1]) {
      portal(side * (half - 4.25), z, 4, false);
      const count = long ? 7 : 1, start = long ? 6.2 : 5.5, pitch = (half - 8.25 - start) / count;
      for (let i = 0; i < count; i++) {
        const x = side * (start + pitch * (i + 0.5));
        box(brick, x, 37.4, z + 0.08, pitch - 0.32, 6.85, 0.18);
        box(iron, x, 37.4, z + 0.2, pitch - 0.72, 6.3, 0.09);
        for (let j = 0; j < 16; j++) box(0x77857a, x, 34.55 + j * 0.38, z + 0.27, pitch - 0.76, 0.17, 0.12);
        box(stone, x, 34, z + 0.18, pitch - 0.12, 0.25, 0.43);
      }
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(pieces), new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
