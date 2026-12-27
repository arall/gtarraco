import * as THREE from 'three';
import { Walker } from '../street/walker.js';

const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
/** What one person alone wears, hung on a bone. Measures are those of the body at rest: y from the floor, z to the front. */
const EXTRAS = {
  glasses(at) {
    const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.35 }), g = at('head');
    for (const q of [-1, 1]) {
      for (const y of [1.639, 1.672]) g.add(box(0.052, y > 1.65 ? 0.007 : 0.004, 0.005, q * 0.034, y, 0.112, black));
      for (const x of [0.009, 0.059]) g.add(box(0.005, 0.035, 0.005, q * x, 1.6555, 0.112, black));
      const arm = box(0.004, 0.008, 0.105, q * 0.073, 1.668, 0.06, black); arm.rotation.y = -q * 0.2; g.add(arm);
    }
    g.add(box(0.018, 0.005, 0.005, 0, 1.664, 0.113, black));
  },
  /** Very short hair that has drawn back from the forehead: a skin over the bald head. */
  cropped(at, { mesh, look }) {
    const { position: P, normal: N } = mesh.geometry.attributes, I = mesh.geometry.index, out = [];
    const grows = (i) => { const x = Math.abs(P.getX(i)), y = P.getY(i), z = P.getZ(i); return y > 1.725 ? z < 0.035 + x * 0.35 : y > 1.69 ? z < 0.03 : y > 1.57 && z < -0.025; };
    for (let t = 0; t < I.count; t += 3) { const tri = [0, 1, 2].map((k) => I.getX(t + k)); if (tri.every((i) => P.getY(i) > 1.55 && grows(i))) for (const i of tri) out.push(P.getX(i) + N.getX(i) * 0.004, P.getY(i) + N.getY(i) * 0.004, P.getZ(i) + N.getZ(i) * 0.004); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals();
    at('head').add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: look.hairs, roughness: 1, side: THREE.DoubleSide })));
  },
};
const REST = { head: 1.5, chest: 1.08 };

/** Somebody with a name: public/characters/<id>.json. Its mouth moves when it talks. */
export class Actor {
  constructor(sheet) {
    this.sheet = sheet; this.walker = new Walker(sheet.look); this.group = this.walker.group; this.time = 0;
    if (sheet.head) this.walker.bones.head.scale.set(...sheet.head);
    const at = (bone) => { const g = new THREE.Group(); g.position.y = -REST[bone]; this.walker.bones[bone].add(g); return g; };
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
