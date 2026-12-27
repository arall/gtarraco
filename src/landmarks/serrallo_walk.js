import * as THREE from 'three';

export const skip = [];

// Follow the diagonal quay, leaving the water's edge and the tree row clear.
export function makeSite(city, ground, blocks) {
  const group = new THREE.Group();
  const positions = [], colors = [];
  const stone = [0xcabfae, 0xccc3b6, 0xc5bbac, 0xc8beaf].map(c => new THREE.Color(c));
  const border = new THREE.Color(0xe0d6c4), stripe = new THREE.Color(0xa69f94);
  const length = Math.hypot(42, 15), dx = 42 / length, dz = -15 / length;
  function vertex(s, t, color) {
    const x = -1194 + dx * s + dz * t, z = 818 + dz * s - dx * t;
    positions.push(x, ground.top(x, z) + .018, z);
    colors.push(color.r, color.g, color.b);
  }
  for (let i = 0; i < 45; i++) {
    const a = length * i / 45, b = length * (i + 1) / 45;
    for (let j = 0; j < 12; j++) {
      const t = j * .5;
      const color = j === 0 || j === 11 ? border : j === 10 ? stripe : stone[(i * 7 + j * 3 + i * j) % 4];
      vertex(a, t, color); vertex(b, t, color); vertex(b, t + .5, color);
      vertex(a, t, color); vertex(b, t + .5, color); vertex(a, t + .5, color);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const paving = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true }));
  paving.receiveShadow = true;
  group.add(paving);
  return group;
}
