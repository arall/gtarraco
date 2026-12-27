import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

// Port Tarraco, west of the small craft already in seafront.
export function makeSite(city, ground) {
  const group = new THREE.Group(), parts = [];
  const white = 0xf0eee5, glass = 0x233944, steel = 0xaebabc, teak = 0xb99470;
  let frame;
  function place(g, color, x, y, z) {
    g.translate(x, y, z).applyMatrix4(frame);
    g.deleteAttribute('uv');
    const rgb = new THREE.Color(color), colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function box(x, y, z, l, h, w, color) {
    place(new THREE.BoxGeometry(l, h, w), color, x, y, z);
  }
  function axis(x, z, endX, endZ) {
    frame = new THREE.Matrix4().makeRotationY(-Math.atan2(endZ - z, endX - x)).setPosition(x, 0, z);
    return Math.hypot(endX - x, endZ - z);
  }
  for (const line of [[-947, 710, -974, 798], [-895, 726, -919, 807]]) {
    const length = axis(...line);
    box(length / 2, 0.48, 0, length, 1.25, 4, 0x777876);
    box(length / 2, 1.18, 0, length, 0.16, 4.2, teak);
    for (const side of [-1, 1]) {
      box(length / 2, 1.14, side * 2.1, length, 0.28, 0.15, steel);
      for (let i = length - 1; i > 0; i -= 10) {
        box(i, 0.75, side * 2.24, 0.55, 1.4, 0.32, glass);
        box(i, 1.42, side * 1.7, 0.26, 0.35, 0.26, steel);
        box(i, 1.62, side * 1.7, 0.56, 0.1, 0.25, steel);
        if (side > 0) {
          box(i, 1.86, 1.2, 0.62, 1.2, 0.48, white);
          box(i, 2.36, 1.2, 0.65, 0.18, 0.51, 0x226b93);
        }
      }
    }
  }

  function yacht(line, hull) {
    const l = axis(...line), w = l * 0.17;
    // Loft successive transverse sections, narrowing the stem and raking the transom.
    function tier(start, end, beam, bottom, height, paint, rake) {
      const g = new THREE.BufferGeometry(), points = [], indices = [];
      for (const [t, breadth] of [[0, 0.8], [0.07, 0.98], [0.55, 1], [0.78, 0.9], [0.93, 0.49], [1, 0.02]]) {
        const x = start + t * (end - start), b = beam * breadth / 2, k = points.length / 3;
        points.push(x, bottom, -b * 0.92, x, bottom, b * 0.92,
          x + rake, bottom + height, b, x + rake, bottom + height, -b);
        if (k) for (let j = 0; j < 4; j++) {
          const a = k + j, c = k + (j + 1) % 4;
          indices.push(a - 4, a, c, a - 4, c, c - 4);
        }
      }
      indices.push(0, 1, 2, 0, 2, 3, 20, 22, 21, 20, 23, 22);
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      place(g, paint, 0, 0, 0);
    }
    tier(0, l - 2, w, -0.8, 4.8, hull, 2);
    tier(2, l, w, 4, 0.35, white, 0);
    box(0, 1, 0, 3, 0.38, w * 0.7, teak);
    for (let i = 0; i < 3; i++) {
      const a = l * (0.13 + i * 0.09), b = l * (0.83 - i * 0.08), width = w * (0.88 - i * 0.12), y = 4.35 + i * 3;
      tier(a, b, width, y, 1, white, 0);
      tier(a, b, width, y + 1, 1.58, glass, -0.65);
      tier(a - 4, b, width + 0.7, y + 2.58, 0.42, white, 0);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) box(l * (0.15 + i * 0.052), 2.9, s * w * 0.475, 1.6, 0.54, 0.32, glass);
      place(new THREE.SphereGeometry(1.05, 10, 6), white, l * 0.43, 14.2, s * 2);
    }
    box(l * 0.48, 16, 0, 0.44, 6, 0.44, steel);
    box(l * 0.48, 17, 0, 0.5, 0.32, 5, white);
    box(l * 0.48, 19, 0, 0.14, 4, 0.14, glass);
  }
  yacht([-590, 893, -669, 858], 0x253d52);
  yacht([-935, 724, -956, 790], white);
  yacht([-885, 737, -902, 793], 0x576470);
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  group.add(mesh);
  return group;
}
