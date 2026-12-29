import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tighten } from '../engine/tighten.js';

// 1437717154.71 and 1437717153.64: estimated bay divisions, heights,
// blind arch profiles and colours. The ortho only suggests the depth of
// the service canopy. The upper grille is backed in shadow for opacity.
export function trinquetParking(ground, b) {
  const parts = [], ring = b.r[0], iron = 0x383439, gold = 0xd2b171;
  const base = ground.at(ring[8], ring[9]), h = b.t - base;
  function face(i) {
    const [x, z, u, v] = ring.slice(i * 2, i * 2 + 4);
    const angle = Math.atan2(v - z, x - u), w = Math.hypot(x - u, z - v);
    // Local x runs left to right from the street; positive depth faces out.
    function box(a, y, d, width, height, depth, tint, tilt = 0) {
      const g = new THREE.BoxGeometry(width, height, depth).rotateZ(tilt)
        .translate(a, y, d).rotateY(angle).translate(u - ring[8], 0, v - ring[9]);
      g.deleteAttribute('uv');
      const colors = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(tint);
      for (let j = 0; j < colors.length; j += 3) c.toArray(colors, j);
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(g);
    }
    return { box, w };
  }
  const { box, w } = face(3), gate = 4.45, mid = gate / 2;
  box(gate + .18, (h - 1) / 2, -.22, .36, h + 1, .44, 0xb89981);
  box(mid, (h - 1) / 2, -.16, gate, h + 1, .14, 0x28262a);
  for (let i = 0; i < 56; i++) box((i + .5) * gate / 56, .76, -.073, .046, 3.1, .045, iron);
  for (const x of [.06, mid, gate - .06]) box(x, 1.52, -.05, .12, 3.5, .1, iron);
  for (const y of [.18, 2.32, h - .48]) box(mid, y, -.04, gate, .09, .09, iron);
  for (let i = 1; i < 74; i++) box(i * gate / 74, (h + 1.84) / 2, -.08, .009, h - 2.8, .012, 0x655f58);
  box(mid - .28, 2.58, -.03, .29, .46, .035, 0xd6cbb7);
  box(mid - .28, 2.58, -.005, .025, .25, .02, 0xb85b43, .7);
  box(mid, h - .22, .015, gate, .44, .22, iron);
  // Gold fascia lettering and pine.
  const strokes = [[[1,1],[0,1],[0,.5],[1,.5],[1,0],[0,0]],
    [[0,0],[0,1],[1,1],[1,.5],[0,.5]], [[0,0],[.5,1],[1,0]],
    [[0,0],[0,1],[1,1],[1,.5],[0,.5],[.5,.5],[1,0]]];
  strokes.forEach((path, i) => {
    const x = 1.12 + i * .43;
    for (let j = 1; j < path.length; j++) {
      const [a, y] = path[j - 1], [c, t] = path[j];
      box(x + .15 * (a + c), h - .33 + .11 * (y + t), .134,
        Math.hypot(.3 * (a - c), .22 * (y - t)) + .035, .046, .018, gold, Math.atan2(.22 * (t - y), .3 * (c - a)));
    }
  });
  box(2.13, h - .25, .134, .19, .04, .018, gold);
  for (let i = 0; i < 20; i++) {
    const t = i * Math.PI / 10;
    box(3.1 + .16 * Math.cos(t), h - .22 + .16 * Math.sin(t), .134, .053, .027, .018, gold, t + Math.PI / 2);
  }
  for (let i = 0; i < 8; i++) box(3.1, h - .12 - i * .022, .134, .025 + i * .023, .023, .018, gold);
  box(3.1, h - .31, .134, .035, .08, .018, gold);
  box(.1, h - .32, .43, .12, .57, .78, iron);
  // Recessed utility cupboards under the concrete slab.
  // The return of c3633720CF5533D_3 is the right wall and carries the
  // waste notice. Its street corner (165.28, 19.57) is 1.04 m past the ring.
  const start = gate + .36, span = w + 1.05 - start, center = start + span / 2;
  box(center, 2.79, -.94, span, .29, 1.88, 0x928679);
  box(center, .85, -1.79, span, 3.7, .18, 0x403b39);
  box(start + .08, .85, -.91, .16, 3.68, 1.82, 0x615953);
  for (let i = 0; i < 4; i++) {
    const x = start + .2 + (i + .5) * (span - .4) / 4;
    box(x, 1.06, -1.54, (span - .4) / 4 - .024, 2.45, .34, i < 2 ? 0x817467 : 0x514a46);
    for (let j = 0; j < 6; j++) box(x, 2 + j * .037, -1.36, .59, .018, .025, iron);
    // Overlapping spray loops on the metal leaves, below the vents.
    const inks = [0xb6aba0, 0x995354, 0x7498a2, 0xb09a72, 0x918588];
    for (let row = 0; row < 4; row++) {
      const k = i * 4 + row, y = .29 + row * .43 + .07 * Math.sin(k);
      const ink = inks[(i + row * 2) % inks.length];
      const point = t => [x + .83 * (t - .5) + .125 * Math.sin(20 * t + k),
        y + .21 * Math.cos(20 * t + k) + .17 * (t - .5)];
      for (let j = 0; j < 24; j++) {
        const [a, p] = point(j / 24), [c, q] = point((j + 1) / 24);
        box((a + c) / 2, (p + q) / 2, -1.366 + row * .001,
          Math.hypot(c - a, q - p) + .013, .022, .002, ink, Math.atan2(q - p, c - a));
      }
    }
  }
  const side = face(4);
  side.box(side.w / 2, (h - 1.5) / 2, -.16, side.w, h + 1.5, .32, 0xcbbba4);
  for (const [x, radius, spring] of [[2.3, 1.03, 2.59], [6.15, .72, 2.08], [10.31, .83, 2.06]]) {
    const stone = x < 3 ? 0x907962 : 0xb4957a;
    for (const sign of [-1, 1]) side.box(x + sign * radius, (spring - 1) / 2, .015, .16, spring + 1, .06, stone);
    const arc = t => [x + radius * t, spring + .46 * (1 - t * t)];
    for (let i = -6; i < 6; i++) {
      const [a, y] = arc(i / 6), [c, t] = arc((i + 1) / 6);
      side.box((a + c) / 2, (y + t) / 2, .02, Math.hypot(c - a, t - y) + .01, .2, .065, stone, Math.atan2(t - y, c - a));
    }
  }
  const geometry = mergeGeometries(parts);
  tighten(geometry);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.position.set(ring[8], base, ring[9]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
