// How people of the street walk, from the baked table (scripts/street/gait.mjs): the foot that bears stays where it is, none sinks. node scripts/checks/gait_check.mjs [-v]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Human, readGait } from '../../src/street/human.js';

const b = readFileSync('public/people/folk/pieces.bin'), { skeletons } = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(0))), P = new THREE.Vector3();
const body = (sex, look, scale) => { const K = skeletons[sex], h = new Human({ meshes: [], bones: K.bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: [] }, { sex, ...look }); h.root.scale.setScalar(scale); return h; };
/** Metres a second that the lowest point of the lowest foot moves over the ground, on the mean; how deep a sole gets. Within 5 mm of the ground, for who runs is in the air too. */
function walks(sex, v, scale = 1, look = {}) {
  const h = body(sex, look, scale), dt = 1 / 120, sole = h.leg[2], toe = h.bones.lToe.position.y; let z = 0, slide = 0, n = 0, low = 1, was = null;
  for (let i = 0; i < 720; i++) {
    z -= v * dt; h.group.position.z = z; h.move(v, dt); h.group.updateMatrixWorld(true); if (i < 240) continue;
    const spots = ['l', 'r'].flatMap((e) => [[`${e}Foot`, [0, -sole, -0.045]], [`${e}Foot`, [0, -sole, 0.1]], [`${e}Toe`, [0, -sole - toe, 0]], [`${e}Toe`, [0, -sole - toe, 0.045]]].map(([bone, at]) => h.bones[bone].localToWorld(P.set(...at)).toArray()));
    const k = spots.reduce((a, s, j) => (s[1] < spots[a][1] ? j : a), 0); low = Math.min(low, spots[k][1]); if (was && spots[k][1] < 0.005 && was[k][1] < 0.005) { slide += Math.abs(spots[k][2] - was[k][2]); n += dt; } was = spots;
  }
  return { slide: slide / n, low };
}
const cases = [['man', 0.5], ['man', 1.1], ['man', 1.36], ['woman', 1.36], ['man', 1.36, 1.08], ['woman', 1.2, 0.92], ['man', 2.1], ['man', 3.4], ['woman', 4.3], ['man', 5.2]];
const before = process.argv.includes('-v') ? cases.map((c) => walks(...c)) : null;
const g = readFileSync('public/people/folk/gait.bin'); readGait(g.buffer.slice(g.byteOffset, g.byteOffset + g.length));
cases.forEach((c, i) => { const r = walks(...c), line = `${c.join(' ')}: slides ${r.slide.toFixed(2)} m/s, lowest ${(r.low * 1000).toFixed(0)} mm`; if (before) console.log(line, `| worked out: ${before[i].slide.toFixed(2)}, ${(before[i].low * 1000).toFixed(0)}`); else { assert(r.slide < (c[1] > 4 ? 1 : 0.12 * Math.max(1, c[1])), line);   // at a fast run the moment of landing counts too: the player himself, whose feet are locked, has 0.9 there
    assert(r.low > -0.015, line); } });
if (!before) console.log('gait: the people of the street walk and run on feet that hold the ground');
