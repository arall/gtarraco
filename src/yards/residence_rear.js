import * as THREE from 'three';

// Santa Tecla: the internal edge above the shed is not a perimeter front.
export function residenceRear(ground) {
  const parts = [];
  const box = (...part) => parts.push(part);
  // Estimated from the three visible rows in the shed views. Continue the
  // rhythm behind the crane; storey spacing follows the Rambla elevation.
  const bays = [1.8, 4.9, 8.0, 11.1, 14.4, 18.8, 22.0, 25.2, 28.4, 31.6];
  for (const [i, x] of bays.entries()) {
    for (const [j, h] of [17.9, 20.88, 23.86].entries()) {
      const w = i === 2 || i === 7 ? 0.79 : 1.15;
      box(x, h, 0.01, w + 0.15, 1.35, 0.12, 0x716c64);
      box(x, h, 0.078, w, 1.2, 0.034, [0x30373a, 0x454a4b, 0x36383a, 0x505555][(i * 3 + j) % 4]);
      box(x, h - 0.68, 0.06, w + 0.27, 0.09, 0.19, 0xd6d1c5);
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length);
  mesh.name = 'c3035705CF5533E_rear';
  parts.forEach(([x, y, z, w, h, d, colour], i) => {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, new THREE.Color(colour));
  });
  // Body 0, edge 2; same ground reference as wall 18 in makeBodies.
  mesh.position.set(-445.34, ground.at(-465.8, -143.52), -143.9);
  mesh.rotation.y = Math.atan2(18.5, -28.36);
  mesh.receiveShadow = true;
  return mesh;
}
