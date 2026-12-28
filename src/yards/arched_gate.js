import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tighten } from '../engine/tighten.js';

// Catastro 3835108CF5533F. The last 40 cm of the right leaf and arch
// occupy the opening reserved in c3835107CF5533F_1. Heights,
// recess, scroll spacing and the division of the leaves are photo estimates.
export function archedGate(ground, top) {
  const a = [288.73, -161.05], b = [289.83, -162.82];
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]) + .4;
  const base = ground.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const parts = [], iron = 0x302d2c, sand = 0xad906c;
  function add(shape, tint) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    const colors = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(tint);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function box(x, y, width, height, depth, z, tint = iron) {
    add(new THREE.BoxGeometry(width, height, depth).translate(x, y, z), tint);
  }
  const jamb = .14, mid = (jamb + w) / 2;
  const arch = x => 2.43 - .22 * ((x - mid) / (mid - jamb)) ** 2;
  const head = new THREE.Shape();
  head.moveTo(0, top - base);
  head.lineTo(w, top - base);
  for (let i = 20; i >= 0; i--) {
    const x = jamb + (w - jamb) * i / 20;
    head.lineTo(x, arch(x));
  }
  head.lineTo(0, arch(jamb));
  add(new THREE.ExtrudeGeometry(head, { depth: .3, bevelEnabled: false }).translate(0, 0, -.3), sand);
  box(jamb / 2, (arch(jamb) - .3) / 2, jamb, arch(jamb) + .3, .3, -.15, 0x977a56);
  for (let i = -1; i < 9; i++) {
    box(jamb / 2, (i + .5) * arch(jamb) / 9, jamb, arch(jamb) / 9 - .013, .035, 0,
      [0xa08155, 0xb59972, 0x98774f][(i + 1) % 3]);
  }
  box(w / 2, .005, w, .11, .34, -.16, 0x968675);
  for (const [l, r] of [[jamb, mid], [mid, w]]) {
    const n = 9;
    const centre = (l + r) / 2, span = r - l;
    box(centre, .415, span - .046, .65, .026, -.196, 0x393532);
    for (const y of [.105, .74, .8, 2.06]) box(centre, y, span - .05, .04, .058, -.19);
    for (const x of [l + .025, r - .025]) box(x, (arch(x) + .07) / 2, .043, arch(x) - .07, .068, -.19);
    for (let i = 0; i < n; i++) {
      const x = l + .045 + (i + .5) * (span - .09) / n;
      box(x, 1.46, .017, 1.32, .019, -.19);
      add(new THREE.OctahedronGeometry(1).scale(.029, .075, .02).translate(x, 2.138, -.19), iron);
      // Paired vertical scrolls on alternate bars, leaving clear bays between them.
      if (i % 2) for (const side of [-1, 1]) {
        box(x + side * .075, 1.42, .012, .42, .012, -.19);
        for (const end of [-1, 1]) {
          const curl = new THREE.TorusGeometry(.0375, .006, 4, 12, Math.PI * 1.7);
          curl.scale(side, end * 2.2, side * end);
          add(curl.translate(x + side * .0375, 1.42 + end * .21, -.19), iron);
        }
      }
    }
  }
  box(mid - .043, 1.09, .085, .2, .02, -.145);
  box(mid - .089, 1.13, .13, .022, .04, -.117, 0x776453);
  // The plaque is too blurred to read.
  box(mid, 2.66, .12, .14, .018, .01, 0x413832);
  const geometry = mergeGeometries(parts);
  tighten(geometry);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.position.set(a[0], base, a[1]);
  mesh.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
