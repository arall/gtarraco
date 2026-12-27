import * as THREE from 'three';
import { Walker } from '../street/walker.js';
import { human } from '../street/human.js';

const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
/** What one person alone wears, hung on a bone. Measures are those of the body at rest: y from the floor, z to the front. */
const EXTRAS = {
  glasses(at) {
    const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.35 }), g = at('head');
    for (const q of [-1, 1]) {
      for (const y of [1.637, 1.674]) g.add(box(0.052, y > 1.65 ? 0.007 : 0.004, 0.005, q * 0.034, y, 0.112, black));
      for (const x of [0.009, 0.059]) g.add(box(0.005, 0.035, 0.005, q * x, 1.6555, 0.112, black));
      const arm = box(0.004, 0.008, 0.105, q * 0.073, 1.668, 0.06, black); arm.rotation.y = -q * 0.2; g.add(arm);
    }
    g.add(box(0.018, 0.005, 0.005, 0, 1.664, 0.113, black));
  },
  /** Hair cut to some millimetres that has drawn back from the forehead: a soft skin over the bald head. */
  cropped(at, { mesh, look }) {
    const { position: P, normal: N, zone: Z } = mesh.geometry.attributes, I = mesh.geometry.index, out = [], ink = [], c = new THREE.Color(look.hairs), soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const grown = (x, y, z) => soft(1.6, 1.64, y + Math.max(0, -z) * 0.7) * soft(0.052, 0.012, z - Math.abs(x) * 0.25) * (1 - soft(0.0, 0.03, z) * soft(1.69, 1.66, y)) * (Math.abs(x) > 0.078 && y < 1.672 && z > -0.035 ? 0 : 1);
    for (let t = 0; t < I.count; t++) { const i = I.getX(t), x = P.getX(i), y = P.getY(i), z = P.getZ(i); out.push(x + N.getX(i) * 0.0016, y + N.getY(i) * 0.0016, z + N.getZ(i) * 0.0016); ink.push(c.r, c.g, c.b, Z.getX(i) === 1 && y > 1.58 ? 0.9 * grown(x, y, z) : 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); g.computeVertexNormals();
    at('head').add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1 })));
  },
  watch(at) { const g = at('lFore'), band = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.006, 8, 24), new THREE.MeshStandardMaterial({ color: 0x9a9a96, metalness: 0.8, roughness: 0.3 })); band.position.set(0.12, -0.262, 0.1); band.rotation.set(1.95, 0.42, 0); g.add(band); },
};
const REST = { head: 1.5, chest: 1.08 };
/** Fuller cheeks, jaw, nose and neck than the head all share: `face` of the character, 0 to 1 each. */
function fill(mesh, { cheeks = 0, jaw = 0, nose = 0, neck = 0 }) {
  const { position: P, zone: Z } = mesh.geometry.attributes, bump = (v, m, w) => Math.exp(-(((v - m) / w) ** 2));
  for (let i = 0; i < P.count; i++) {
    if (Z.getX(i) > 1) continue; let x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < 1.46) continue; const front = Math.min(1, Math.max(0, (z + 0.04) / 0.08)), side = Math.min(1, Math.abs(x) / 0.03);
    x *= 1 + 0.17 * cheeks * bump(y, 1.612, 0.03) * side + 0.3 * jaw * bump(y, 1.572, 0.026) * side; z += 0.006 * cheeks * bump(y, 1.615, 0.025) * front * bump(Math.abs(x), 0.045, 0.02);
    x *= 1 + 0.42 * nose * bump(y, 1.628, 0.013) * bump(x, 0, 0.018) * (z > 0.09 ? 1 : 0); if (y < 1.575) { z += 0.024 * neck * bump(y, 1.545, 0.022) * front; x *= 1 + 0.3 * neck * bump(y, 1.53, 0.035); } P.setXYZ(i, x, y, z);
  }
  P.needsUpdate = true; mesh.geometry.computeVertexNormals();
}

/** Somebody with a name: public/characters/<id>.json. Its mouth moves when it talks. */
export class Actor {
  constructor(sheet) {
    this.sheet = sheet; this.walker = new Walker(sheet.look); this.group = this.walker.group; this.time = 0;
    if (sheet.face) fill(this.walker.meshes[0], sheet.face);
    if (sheet.head) this.walker.bones.head.scale.set(...sheet.head);
    const at = (bone) => { const g = new THREE.Group(); if (REST[bone]) g.position.y = -REST[bone]; this.walker.bones[bone].add(g); return g; };
    for (const e of sheet.extras || []) EXTRAS[e](at, { mesh: this.walker.meshes[0], look: sheet.look });
    // The lips are painted on the head: the opening lies just before them.
    const P = this.walker.meshes[0].geometry.attributes.position; let z = 0;
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.012 && Math.abs(P.getY(i) - 1.589) < 0.008) z = Math.max(z, P.getZ(i));
    this.mouth = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshStandardMaterial({ color: 0x2a0d0c, roughness: 0.8 }));
    this.mouth.position.set(0, 1.588, z + 0.0015); this.mouth.visible = false; at('head').add(this.mouth);
    this.group.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  update(dt, says) {
    this.time += dt; this.walker.move(0, dt); this.walker.talk(says);
    const t = this.time, open = says ? Math.max(0, 0.35 + 0.45 * Math.sin(t * 17) * Math.sin(t * 6.1 + 1) + 0.3 * Math.sin(t * 11.3)) : 0;
    this.mouth.visible = open > 0.08; this.mouth.scale.set(0.013 - 0.003 * open, 0.0095 * open + 0.0005, 1);
  }
}

/** The same with a real body, for those who have one: `body` of the character. */
export class Living {
  constructor(sheet, body) { this.sheet = sheet; this.walker = body; this.group = body.group; this.time = 0; this.group.traverse((o) => { if (o.isMesh) o.layers.enable(0); }); }
  static async make(sheet) { return new Living(sheet, await human(sheet.body, { rhythm: sheet.look.rhythm, old: sheet.look.age > 60 ? 0.7 : 0 })); }
  update(dt, says) {
    const t = this.time += dt, w = this.walker; w.move(0, dt); w.talk(says); const syllable = Math.max(0, Math.sin(t * 15 + 2 * Math.sin(t * 3.7))), vowel = Math.sin(t * 5.3) + Math.sin(t * 8.9 + 1);
    w.face(says ? { open: 0.6 * syllable, wide: 0.16 * Math.max(0, vowel) * syllable, round: 0.45 * Math.max(0, -vowel) * syllable, press: syllable < 0.05 ? 0.3 : 0, brows: 0.5 * Math.max(0, Math.sin(t * 1.3)) } : { smile: 0.12 }, dt);
  }
}
