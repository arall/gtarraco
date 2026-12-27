import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

// West door at the origin. Local positive x runs towards the harbour.
export function makeSite(city, ground, blocks = null) {
  const group = new THREE.Group(), pieces = [];
  group.position.set(-1194, ground.at(-1194, 775), 775);
  group.rotation.y = -Math.PI / 2 - .085;
  if (blocks) {
    // Follow the buttress toes, stair projection and exposed octagonal apse.
    const outline = [
      [-5.77, .19], [-3.35, .19], [-3.35, 2.9], [3.35, 2.9], [3.35, .19], [5.77, .19],
      [5.77, -20.19], [4.32, -20.19], [3.29, -22.69], [0, -24.05],
      [-3.29, -22.69], [-4.32, -20.19], [-5.77, -20.19],
    ].map(([x, z]) => {
      const p = group.localToWorld(new THREE.Vector3(x, 0, z));
      return [p.x, p.z];
    });
    outline.forEach((a, i) => blocks.add(a, outline[(i + 1) % outline.length],
      group.position.y + (i >= 1 && i <= 3 ? 1.19 : 11.1)));
  }
  const stone = 0xcfb997, trim = 0xe4d4b9, base = 0xa5937f, tile = 0xa35940, dark = 0x282729;
  let frame = new THREE.Matrix4();
  function add(geo, color, x, y, z, angle = 0) {
    geo.rotateZ(angle).translate(x, y, z).applyMatrix4(frame);
    const c = new THREE.Color(color), colors = [];
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(c.r, c.g, c.b);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    pieces.push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(x, y, z, w, h, d, color, angle) {
    add(new THREE.BoxGeometry(w, h, d), color, x, y, z, angle);
  }
  function prism(points, z, depth, color) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), color, 0, 0, z);
  }
  function lancet(x, y, z, w, h, color) {
    for (const [margin, offset, tint] of [[.16, 0, trim], [.055, .055, base], [0, .075, color]]) {
      const r = w / 2 + margin, spring = y + h - w * .8;
      const s = new THREE.Shape();
      s.moveTo(-r, y - margin); s.lineTo(-r, spring);
      s.quadraticCurveTo(-r, spring + r, 0, spring + 1.6 * r);
      s.quadraticCurveTo(r, spring + r, r, spring); s.lineTo(r, y - margin);
      add(new THREE.ExtrudeGeometry(s, { depth: .09, bevelEnabled: false, curveSegments: 6 }), tint, x, 0, z + offset);
    }
  }
  function cross(x, y, z) {
    box(x, y, z, .095, 1.55, .095, dark);
    box(x, y + .22, z, .88, .095, .095, dark);
  }

  prism([[-4.8,-1],[4.8,-1],[4.8,11.1],[0,14.7],[-4.8,11.1]], -20, 20, stone);
  box(0, .18, -10, 9.95, 2, 20.2, base);
  for (let i = 0; i < 7; i++) box(0, .085 * i - .41, 1.45 - i * .16, 6.7, 1.16 + i * .17, 2.9 - i * .32, 0xbda993);
  for (const side of [-1, 1]) {
    const pitch = -side * Math.atan(.75);
    box(side * 2.43, 12.96, -10, 6.14, .18, 20.35, tile, pitch);
    box(side * 2.45, 13.05, .1, 6.28, .36, .52, trim, pitch);
    for (let i = 0; i < 10; i++) {
      const x = .25 + i * .47;
      lancet(side * x, 13.4 - .75 * x, .005, .28, .66, 0xad9474);
    }
    for (let i = 0; i < 25; i++) box(side * 4.53, .24 + i * .445, .04, i % 2 ? .56 : .79, .43, .29, trim);
    box(side * 4.8, 11, -10, .46, .33, 20, trim);
  }
  cross(0, 15.68, .1);
  lancet(0, 1.19, .02, 2.35, 5.2, 0x503429);
  for (let i = -5; i <= 5; i++) box(i * .21, 2.8, .21, .197, 3.2, .06, i % 2 ? 0x604032 : 0x674635);
  for (const y of [1.6, 3.85, 4.43]) box(0, y, .25, 2.32, .1, .06, dark);
  box(0, 2.8, .26, .06, 3.25, .08, dark);
  prism([[-.46,7.84],[.46,7.84],[.4,7.15],[0,6.86],[-.4,7.15]], .01, .28, trim);
  for (const x of [-.7, 0, .7]) lancet(x, 9, .01, .39, x ? 2.15 : 2.95, 0x48484a);

  // Polygonal sanctuary and bell stage at the east end.
  add(new THREE.CylinderGeometry(4.65, 4.65, 12, 8), stone, 0, 5, -19.4);
  add(new THREE.ConeGeometry(4.96, 3.6, 8), tile, 0, 12.8, -19.4);
  box(-3, 6, -18, 3.5, 14, 3.5, stone);
  for (const y of [13, 16.42]) box(-3, y, -18, 3.85, .32, 3.85, trim);
  for (const s of [-1, 1]) for (const t of [-1, 1]) box(-3 + s * 1.42, 14.7, -18 + t * 1.42, .66, 3.3, .66, trim);
  box(-3, 15.65, -18, .26, .24, 3.3, dark);
  add(new THREE.CylinderGeometry(.21, .61, 1.08, 16), 0x726047, -3, 15, -18);
  add(new THREE.SphereGeometry(.15, 8, 6), dark, -3, 14.41, -18);
  add(new THREE.ConeGeometry(2.7, 2.25, 4).rotateY(Math.PI / 4), tile, -3, 17.7, -18);
  cross(-3, 19.48, -18);
  for (const side of [-1, 1]) {
    frame = new THREE.Matrix4().makeRotationY(side * Math.PI / 2).setPosition(side * 4.8, 0, -10);
    for (let i = -2; i <= 2; i++) {
      const x = i * 3.9;
      lancet(x, 6.3, .01, 1.06, 3.68, 0x40454a);
      box(x, 7.86, .2, .075, 3.14, .09, trim);
      box(x, 6.14, .12, 1.62, .15, .46, trim);
    }
    for (let i = 0; i <= 5; i++) {
      const x = (i - 2.5) * 3.9;
      box(x, 4.7, .34, .68, 10.4, .88, stone);
      box(x, .32, .42, .88, 2, 1.1, base);
      box(x, 9.92, .38, .83, .26, 1, trim);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(pieces), new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
