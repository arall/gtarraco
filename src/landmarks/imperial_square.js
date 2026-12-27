import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = [];

// East and south of the centre of the traffic island. The fountain is off axis.
export function makeSite(city, ground) {
  const root = new THREE.LOD();
  const X = -753.5, Z = -308.5, level = ground.at(X, Z);
  root.position.set(X, level, Z);
  const land = (x, z) => ground.at(X + x, Z + z) - level;
  root.addLevel(buildSquare(land, false), 0);
  root.addLevel(buildSquare(land, true), 180);
  return root;
}

function buildSquare(land, far) {
  const root = new THREE.Group(), parts = [], wet = [];
  root.visible = !far;
  const tau = 2 * Math.PI, stone = 0xd6c8ad, iron = 0x414847;
  function add(g, tint, x = 0, y = 0, z = 0, angle = 0, batch = parts) {
    g.rotateY(-angle).translate(x, y, z);
    const c = new THREE.Color(tint), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    batch.push(g.index ? g : g.setIndex(Array.from({ length: a.length / 3 }, (_, i) => i)));
  }
  const box = (x, y, z, l, h, w, angle, tint) => add(new THREE.BoxGeometry(l, h, w), tint, x, y, z, angle);
  const angle = 0.54, u = Math.cos(angle), v = Math.sin(angle);
  const axis = (s, t) => [s * u - t * v, s * v + t * u];
  function beam(s, t, y, l, h, w, tint) {
    const [x, z] = axis(s, t);
    box(x, y, z, l, h, w, angle, tint);
  }

  // The sauló clearing and the two flared approaches share one terrain skin.
  const garden = new THREE.RingGeometry(0, 35.45, far ? 64 : 192, far ? 18 : 70).rotateX(-Math.PI / 2);
  const pos = garden.attributes.position, colours = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), t = Math.abs(z * u - x * v);
    const path = t < 1.55 + r * 0.032;
    const lawn = Math.hypot((x - 3) / (z > 0 ? 21 : 23), (z + 1) / 28) > 1;
    const c = new THREE.Color(path ? 0xcac3b5 : lawn ? 0x728947 : 0xc9b79a);
    c.multiplyScalar(0.94 + 0.08 * Math.cos(x * 2 + z) + 0.035 * Math.sin(i * 53)).toArray(colours, i * 3);
    const bank = Math.hypot((x - 6) / 13, (z - 2) / 18);
    pos.setY(i, land(x, z) * THREE.MathUtils.smoothstep(bank, 1, 1.25) + 0.17 * Math.min(1, 35.46 - r));
  }
  add(garden, stone);
  garden.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  // Long red beds tucked against the perimeter. The city already supplies the trees.
  for (const a of [-2.31, -1.73, -0.68, 0.08, 0.78, 0.98, 1.9, 2.23]) {
    if (far) {
      const x = 33.9 * Math.cos(a), z = 33.9 * Math.sin(a);
      box(x, land(x, z) + 0.4, z, 1.1, 0.55, 6.8, a, 0xb43438);
      continue;
    }
    for (let i = -14; i <= 14; i++) {
      const b = a + i * 0.007, r = 33.9 + 0.42 * Math.sin(i * 4);
      const x = Math.cos(b) * r, z = Math.sin(b) * r, y = land(x, z);
      add(new THREE.IcosahedronGeometry(1, 0).scale(0.53, 0.32, 0.55), 0x465f32, x, y + 0.31, z);
      add(new THREE.IcosahedronGeometry(1, 0).scale(0.34, 0.17, 0.38), i % 3 ? 0xb43438 : 0xe76254, x, y + 0.55, z);
    }
  }

  // Probable seats along the north-west edge, facing into the clearing.
  for (const [x,z,a] of [[-9.4,-20.4,-1.13],[-11.6,-15.1,-1.3]]) {
    const base = land(x,z) + 0.17;
    function slat(s,t,y,l,h,w,c) {
      box(x+s*Math.cos(a)-t*Math.sin(a),base+y,z+s*Math.sin(a)+t*Math.cos(a),l,h,w,a,c);
    }
    for (const s of [-0.69,0.69]) {
      slat(s,0,0.37,0.065,0.08,0.53,iron);
      slat(s,0.18,0.14,0.065,0.46,0.065,iron);
      slat(s,-0.22,0.36,0.065,0.92,0.065,iron);
    }
    for (let i=-2;i<=2;i++) slat(0,i*0.1,0.435,1.9,0.05,0.088,0x76513d);
    for (const y of [0.62,0.76]) slat(0,-0.16,y,1.9,0.12,0.055,0x76513d);
  }

  const shore = new THREE.CatmullRomCurve3([
    [-1,-12],[1,-15],[4,-15],[8,-12],[10,-9],[16,-7],[18,-3],[16,4],
    [13,11],[10,18],[5,19],[-1,17],[-4,12],[-4,6],[-5,2],[-3,-2],[-1,-6],
  ].map(([x,z]) => new THREE.Vector3(x, 0, z)), true).getSpacedPoints(far ? 48 : 128);
  shore.pop();
  const pool = new THREE.Shape(shore.map(p => new THREE.Vector2(p.x, -p.z)));
  add(new THREE.ShapeGeometry(pool).rotateX(-Math.PI / 2), 0x547d77, 0, 0.32, 0, 0, wet);
  shore.forEach((p, i) => {
    const q = shore[(i + 1) % shore.length], d = q.clone().sub(p), m = p.clone().lerp(q, 0.5);
    const a = Math.atan2(d.z, d.x);
    if (far) return box(m.x, 0.27, m.z, d.length() + 0.2, 0.52, 0.72, a, stone);
    box(m.x, 0.23, m.z, d.length() + 0.12, 0.43, 0.55, a, 0x938675);
    box(m.x, 0.47, m.z, d.length() + 0.04, 0.12, 0.72, a, i % 3 ? stone : 0xc9bda7);
  });

  // Timber crossing, with a narrow gap between boards and continuous side rails.
  beam(5, 0, 0.51, 22, 0.18, 3.12, 0x604c3e);
  if (far) beam(5, 0, 0.63, 22, 0.07, 3.12, 0x937558);
  else for (let i = 0; i < 110; i++) beam(-5.9 + i * 0.2, 0, 0.63, 0.193, 0.07, 3.12, i % 4 ? 0x937558 : 0xa18368);
  for (const t of [-1.48, 1.48]) {
    for (let i = -6; i <= 16; i += far ? 2 : 1) beam(i, t, 1.13, 0.055, 1.06, 0.055, iron);
    for (const y of [0.85, 1.16, 1.48, 1.66]) beam(5, t, y, 22, 0.045, 0.06, iron);
  }
  for (const s of [-6, 16]) {
    const sign = Math.sign(s);
    const steps = far ? 6 : 30;
    for (let i = 0; i < steps; i++) {
      const k = (i + 0.5) / steps, at = s + sign * k * 6, [x,z] = axis(at, 0);
      const top = 0.665 * (1 - k) + (land(x,z) + 0.18) * k;
      beam(at, 0, top - 0.18, 6 / steps + 0.001, 0.36, 3.12, stone);
    }
  }

  const fx = 6.5, fz = -1.5;
  add(new THREE.CylinderGeometry(3.36, 3.4, 0.25, 64), stone, fx, 0.39, fz);
  add(new THREE.CylinderGeometry(3.16, 3.16, 0.03, 64), 0x71958b, fx, 0.51, fz, 0, wet);
  box(fx, 0.59, fz, 4.8, 0.18, 2.05, angle, stone);
  for (const s of [-1.25, 1.25]) {
    const x = fx + u * s, z = fz + v * s;
    box(x, 0.69, z, 1.71, 0.08, 1.52, angle, iron);
    // Pale crosspieces divide each dark grille into four panels.
    for (let i = -7; i <= 7; i++) {
      const offset = i * 0.11;
      box(x + u * offset, 0.746, z + v * offset, 0.026, 0.032, 1.48, angle, 0x788581);
    }
    for (const side of [-1,0,1]) {
      box(x + u*side*0.84, 0.77, z + v*side*0.84, 0.075, 0.08, 1.56, angle, 0xb2b19c);
      box(x - v*side*0.74, 0.77, z + u*side*0.74, 1.63, 0.08, 0.075, angle, 0xb2b19c);
    }
    for (let i = 0; i < 12; i += far ? 3 : 1) {
      const a = tau * i / 12, points = [];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10, r = 0.12 + t * 1.05;
        points.push(new THREE.Vector3(x + r * Math.cos(a), 0.74 + 7 * t * (1 - t) - 0.21 * t, z + r * Math.sin(a)));
      }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), far ? 6 : 16, 0.032, far ? 3 : 5), 0xc4e5e2, 0, 0, 0, 0, wet);
    }
  }
  for (const batch of [parts, wet]) {
    const mesh = new THREE.Mesh(mergeGeometries(batch), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: batch === wet ? 0.18 : 0.93 }));
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
