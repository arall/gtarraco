import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Panoramas 2475 and 2572. Simplified paint and estimated post depths.
export function schoolLotFence(ground, blocks) {
  const a = [-496.58, -58.43], b = [-502.43, -56.32];
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  const start = ground.top(...a), end = ground.top(...b), parts = [];
  function add(g, tint) {
    const c = new THREE.Color(tint), p = g.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      p.setY(i, p.getY(i) + (end - start) * p.getX(i) / length);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  function box(x, y, z, w, h, d, tint) {
    add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint);
  }
  for (const [l, r] of [[0, 1.03], [1.83, length]]) {
    const x = (l + r) / 2;
    box(x, 1, 0, r - l, 2.18, .04, 0x175231);
    for (let i = 0; i < 16; i++) box(x, .1 + i * .13, 0, r - l, .053, .075, 0x256641);
  }
  for (const x of [1.03, 1.83, 3.13, 4.96]) box(x, 1.15, -.07, .075, 2.55, .09, 0x41444a);
  box(1.43, 1, -.025, .8, 1.97, .05, 0x95999a);
  for (const x of [1.03, 1.83]) box(x, 1.01, .01, .04, 2.05, .065, 0xb6b6ab);
  box(1.43, 2, .01, .8, .04, .06, 0xb6b6ab);
  box(1.73, .98, .04, .11, .035, .08, 0x343637);

  const ink = 0x251f29;
  function stroke(x, y, u, v, z, color = ink) {
    add(new THREE.PlaneGeometry(Math.hypot(u - x, v - y) + .02, .035)
      .rotateZ(Math.atan2(v - y, u - x)).translate((x + u) / 2, (y + v) / 2, z), color);
  }
  function oval(x, y, z, w, h, color) {
    add(new THREE.CircleGeometry(1, 16).scale(w, h, 1).translate(x, y, z), color);
  }
  const shirts = [0x5296a8, 0xc13b44, 0x498e91, 0xd0aa37, 0xac3030, 0x495fa5];
  [2.42, 3.04, 3.63, 4.42, 4.97, 5.51].forEach((x, i) => {
    const y = i < 3 ? 1.24 : 1.15;
    for (const side of [-1, 1]) {
      const foot = x + side * (i === 3 ? .09 : .24);
      stroke(x + side * .07, y - .2, foot, .56, .045);
      stroke(foot, .56, foot + .09, .54, .046);
      stroke(x + side * .13, y + .08, x + side * .29, y + (i % 2 ? .24 : -.15), .045);
    }
    oval(x, y, .048, .18, .26, ink);
    oval(x, y, .052, .155, .234, shirts[i]);
    oval(x, y + .34, .049, .123, .158, ink);
    oval(x, y + .32, .053, .086, .096, 0xd1c7b7);
  });
  for (let i = 0; i < 7; i++) {
    const y = .64 + i * .145;
    stroke(.3, y, .65, y + .19, .045, 0xadbdb2);
    stroke(1.14, y - .35, 1.64, y - .17, .015, 0x85305b);
    stroke(1.64, y - .17, 1.27, y - .44, .017, 0x85305b);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68 }));
  mesh.rotation.y = -Math.atan2(dz, dx);
  mesh.position.set(a[0], start, a[1]);
  mesh.castShadow = mesh.receiveShadow = true;
  blocks.add(a, b, Math.max(start, end) + 2.09);
  return mesh;
}
