// Bakes how people of the street walk and run: the movement of the player (src/street/stride.js) at some speeds, one whole stride each, as turns of the bones. `Human.move` reads it,
// which costs a tenth of working it out. Run it again after a change in src/street/locomotion/ or in the skeletons. node scripts/street/gait.mjs -> public/people/folk/gait.bin
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { Human } from '../../src/street/human.js';
import { Stride } from '../../src/street/stride.js';

const SPEEDS = [0, 0.4, 0.7, 1, 1.3, 1.6, 1.9, 2.05, 2.2, 2.4, 2.6, 2.9, 3.2, 3.55, 3.9, 4.25, 4.6, 5, 5.4], PHASES = 32, DT = 1 / 120;
const b = readFileSync('public/people/folk/pieces.bin'), { skeletons } = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(0))), kinds = {}, data = [];
for (const [sex, K] of Object.entries(skeletons)) {
  const names = K.bones.map(([n]) => n), strides = [];
  for (const v of SPEEDS) {
    const man = new Human({ meshes: [], bones: K.bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: [] }, {}), stride = new Stride(man), log = []; let z = 0;
    for (let i = 0; i < 1400; i++) { z -= v * DT; man.group.position.z = z; stride.update(DT, { x: 0, y: 0, z, yaw: 0, vx: 0, vz: -v }); if (i > 900) log.push({ phase: stride.motion.phase, q: names.map((n) => man.bones[n].quaternion.clone()), p: man.bones.pelvis.position.clone().sub(man.rest) }); }
    strides.push(v ? v / stride.motion.gait.cadence : 1);
    for (let k = 0; k < PHASES; k++) {
      let one = log.at(-1), two = one, t = 0;
      if (v) for (let i = 1; i < log.length; i++) { const step = (log[i].phase - log[i - 1].phase + 1) % 1, on = (k / PHASES - log[i - 1].phase + 1) % 1; if (on < step) { [one, two, t] = [log[i - 1], log[i], on / step]; break; } }
      names.forEach((_, i) => data.push(...one.q[i].clone().slerp(two.q[i], t).toArray().map((x) => Math.round(x * 32767)))); data.push(...one.p.clone().lerp(two.p, t).toArray().map((x) => Math.round(x * 32767)));
    }
  }
  kinds[sex] = { names, strides: strides.map((s) => Math.round(s * 1e4) / 1e4) };
}
const head = Buffer.from(JSON.stringify({ speeds: SPEEDS, phases: PHASES, kinds })), pad = Buffer.alloc((4 - head.length % 4) % 4, 32), size = Buffer.alloc(4); size.writeUInt32LE(head.length + pad.length);
const out = Buffer.concat([size, head, pad, Buffer.from(Int16Array.from(data).buffer)]); writeFileSync('public/people/folk/gait.bin', out); console.log(`${(out.length / 1024).toFixed(0)} kB`, JSON.stringify(kinds.man.strides));
