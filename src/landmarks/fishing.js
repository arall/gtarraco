import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

export function makeSite(city, ground, blocks) {
  const group = new THREE.Group(), parts = [];
  const ivory = 0xeeeadd, steel = 0x9fa9a6, glass = 0x243c46;
  const paint = [0x226587, 0xa64736, 0x247972, 0x364f72];
  const outline = new THREE.Shape();
  outline.moveTo(-10, -2.3);
  for (const [x, y] of [[-7,-2.9],[4,-2.9],[8,-1.7],[10,0],[8,1.7],[4,2.9],[-7,2.9],[-10,2.3]]) outline.lineTo(x, y);
  const hull = new THREE.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const cube = new THREE.BoxGeometry().toNonIndexed();
  let frame;
  function add(shape, color, x, y, z, l, h, w) {
    const g = shape.clone().scale(l, h, w).translate(x, y, z).applyMatrix4(frame);
    g.deleteAttribute('uv');
    const rgb = new THREE.Color(color), values = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    g.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(g);
  }
  function berth(x, z, ex, ez, lengths) {
    const angle = Math.atan2(ez - z, ex - x), dx = Math.cos(angle), dz = Math.sin(angle);
    frame = new THREE.Matrix4().makeRotationY(-angle).setPosition(x, 0, z);
    const span = Math.hypot(ex - x, ez - z);
    add(cube, 0x948d80, span / 2, 0.55, 0, span, 1.1, 2.5);
    let distance = 0;
    lengths.forEach((length, i) => {
      distance += length / 2 + 2;
      const side = i % 2 ? -1 : 1, trim = paint[(i + lengths.length) % paint.length];
      const offset = side * (2 + length * 0.145);
      frame = new THREE.Matrix4().makeRotationY(-angle + (side < 0 ? Math.PI : 0))
        .scale(new THREE.Vector3().setScalar(length / 20))
        .setPosition(x + distance * dx - offset * dz, 0, z + distance * dz + offset * dx);
      add(hull, trim, 0, -0.3, 0, 1, 2, 1);
      add(hull, ivory, 0, 1.7, 0, 1.01, 0.26, 1.01);
      add(hull, 0x998673, 0, 1.96, 0, 0.94, 0.04, 0.92);
      add(cube, ivory, 2, 2.9, 0, 6, 1.8, 4.3);
      add(cube, glass, 2.6, 4.35, 0, 4.2, 1.1, 4);
      add(cube, ivory, 2.6, 5, 0, 4.8, 0.22, 4.6);
      add(cube, steel, 2, 7, 0, 0.16, 4, 0.16);
      add(cube, ivory, 2, 7.6, 0, 0.4, 0.25, 2.6);
      for (const s of [-1, 1]) {
        add(cube, trim, -7, 4, s * 2.2, 0.24, 4, 0.24);
        add(cube, ivory, 3, 4.35, s * 2, 0.16, 1.1, 0.12);
      }
      add(cube, trim, -7, 6, 0, 0.3, 0.3, 4.7);
      add(cube, 0x456960, -4, 2.6, 0, 3.2, 1.2, 3.5);
      distance += length / 2;
    });
  }
  berth(-1196, 826, -1072, 876, [17, 20, 19, 16, 22, 20]);
  berth(-1227, 896, -1090, 946, [21, 19, 22, 18, 21, 16, 14]);
  berth(-1241, 937, -1148, 966, [16, 19, 17, 20, 14]);
  group.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return group;
}
