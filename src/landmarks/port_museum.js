import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = ['85278365'];

// The east gable is shared with 85278397. landmarks.js keeps the survey collision ring.
export function makeSite(city, ground, blocks) {
  const parts = [], plaster = 0xe3d9be, brick = 0xa3573e, steel = 0x334550, glass = 0x496776;
  function put(g, x, y, z, tint) {
    const rgb = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(tint);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(g.translate(x, y, z));
  }
  function box(x, y, z, w, h, d, tint, pitch = 0) {
    put(new THREE.BoxGeometry(w, h, d).rotateX(pitch), x, y, z, tint);
  }
  box(0, 6, 0, 78.64, 9.4, 21.36, plaster);
  box(0, 2.12, 0, 78.74, 1.8, 21.5, 0x918d80);
  const gable = new THREE.CylinderGeometry(1, 1, 78.64, 3, 1, false, Math.PI / 2)
    .rotateZ(Math.PI / 2).scale(1, 3.5 / 1.5, 10.68 / Math.sin(Math.PI / 3));
  put(gable, 0, 10.7 + 3.5 / 3, 0, plaster);
  for (const s of [-1, 1]) {
    const pitch = s * Math.atan(3.5 / 10.68), run = 11.17;
    box(0, 12.44, s * run / 2, 78.7, .17, run / Math.cos(pitch), s > 0 ? 0x687681 : 0x93868b, pitch);
    for (let i = -39; i <= 39; i++) box(i, 12.53, s * run / 2, .045, .07, run / Math.cos(pitch), 0x899098, pitch);
    box(0, 10.49, s * run, 78.7, .22, .19, steel);
    box(0, 9.94, s * 10.73, 78.65, .31, .25, brick);
    for (let i = 0; i <= 16; i++) {
      const x = (i - 8) * 4.88;
      box(x, 6.26, s * 10.73, .48, 8.35, .32, brick);
      box(x, 9.62, s * 10.77, .72, .34, .4, plaster);
      if (!(i % 4)) box(x, 6.25, s * 10.98, .14, 8.4, .16, steel);
      if (i === 16) continue;
      const u = x + 2.44, door = i % 4 === 1;
      box(u, 8, s * 10.7, 3.86, 1.97, .13, steel);
      for (let j = -2; j <= 2; j++) box(u + j * .75, 8, s * 10.78, .69, 1.74, .045, glass);
      box(u, 7.99, s * 10.82, 3.85, .07, .06, steel);
      box(u, 6.95, s * 10.79, 4, .14, .28, brick);
      if (door) {
        box(u, 4.25, s * 10.79, 4.1, 4.65, .26, steel);
        for (let j = -4; j <= 4; j++) box(u + j * .43, 4.24, s * 10.93, .405, 4.39, .04, 0x496069);
        box(u, 6.55, s * 10.94, 4.28, .18, .23, 0x212e36);
      }
    }
  }
  box(0, 14.27, 0, 78.7, .16, .43, steel);
  // West entrance, facing the crane.
  box(-39.39, 6.15, 0, .2, 8.5, 12, steel);
  for (let i = -4; i <= 4; i++) {
    box(-39.51, 6.26, i * 1.3, .08, 8.12, 1.21, glass);
    box(-39.57, 6.16, i * 1.3, .08, .1, 1.3, steel);
  }
  box(-40.33, 5.61, 0, 2.04, .23, 9, steel);
  box(-39.65, 8, 0, .23, 1.78, 11.98, 0x164865);
  const letters = { M:[17,27,21,17,17], U:[17,17,17,17,14], S:[15,16,14,1,30], E:[31,16,30,16,31],
    D:[30,17,17,17,30], L:[16,16,16,16,31], P:[30,17,30,16,16], O:[14,17,17,17,14], R:[30,17,30,18,17], T:[31,4,4,4,4] };
  [...'MUSEU DEL PORT'].forEach((ch, i) => letters[ch]?.forEach((row, j) => {
    for (let k = 0; k < 5; k++) if (row & (16 >> k))
      box(-39.79, 8 + (2 - j) * .19, (i - 6.5) * .81 + (k - 2) * .13, .07, .191, .131, 0xfff6dd);
  }));
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.name = 'Museu del Port de Tarragona';
  mesh.position.set(-801.74, 0, 685.405);
  mesh.rotation.y = -Math.atan2(19.03, 76.31);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
