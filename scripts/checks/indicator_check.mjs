// Do the cars of the traffic indicate what they then do? node scripts/checks/indicator_check.mjs        some seconds, without the game
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Traffic } from '../../src/street/traffic.js';
import { tightReady } from '../../src/engine/tighten.js';
import { scene } from '../../playground/passing.js';
await tightReady;
const kind = { L: 4.1, W: 1.78, H: 1.45, axles: [0.8, 3.35], radius: 0.31, track: 0.75, rim: 'five', levels: [1, 2, 3].map(() => new THREE.BoxGeometry()), material: new THREE.MeshBasicMaterial() };
const roads = JSON.parse(readFileSync('public/cars/roads.json')), camera = new THREE.PerspectiveCamera(), DT = 1 / 30;
const n = { turns: 0, told: 0, late: 0, forgot: 0, against: 0, out: 0, outTold: 0, changes: 0, changesTold: 0, idle: 0, bus: 0, all: 0, on: 0 }; let longest = 0;
for (const [x, z] of [[-204, 56], [-515, -151], [-750, 50], [-150, 450]]) {
  const t = new Traffic({}, { kinds: { a: kind }, wheels: { five: [] }, round: kind.material, stand: (c) => Object.assign(c, { y: 0, pitch: 0, roll: 0 }), some: () => ({ name: 'a', colour: new THREE.Color(), code: { x: 0, y: 0 } }), place: (c, m) => m }, structuredClone(roads));
  t.draw = () => {}; camera.position.set(x, 60, z); camera.lookAt(x, 60, z - 1); camera.updateMatrixWorld(); const was = new Map(), player = { x, z, yaw: 0, v: 0, long: -9, wide: -9 };
  for (let i = 0; i < 300 / DT; i++) {
    t.update(DT, [player], [], camera);
    for (const c of t.all) {
      if (!c.lane) { was.delete(c); continue; } const tells = c.tells ?? 0, o = was.get(c); n.all++; if (tells) n.on++;
      if (o && o.life === c.holds) {
        // into a turn: was it told for a second before?
        if (c.turn && c.turn !== o.turn) {
          const { turn, from, to } = c.turn, way = Math.sign(turn);
          if (from.k === 'round' && to.k !== 'round') { n.out++; if (tells === 1) n.outTold++; }
          else if (from.k !== 'round' && to.k !== 'round' && Math.abs(turn) >= 0.5 && from.turns.length > 1) {
            n.turns++; if (tells === way) { n.told++; if (t.time - c.told < 1 && o.v > 1) n.late++; } else if (tells === 0) n.forgot++; else { n.against++; console.log('against', from.n, to.n, turn.toFixed(2), tells); }
          }
        } else if (!c.turn && !o.turn && c.lane !== o.lane) { n.changes++; if (c.tells === Math.sign(c.path?.[0]?.[1] ? -c.path[0][1] : 0)) n.changesTold++; }
        if (c.bus?.wait > 0 && tells) n.bus++;
        // on, though he neither turns, goes aside nor stands at a stop
        const busy = c.turn || c.path || c.bus || c.holds.size || (c.lane.line.l - c.s < Math.max(34, c.v * 3.3)) || c.v < 0.5; o.idle = tells && !busy ? o.idle + DT : 0; if (o.idle > 1) { n.idle++; longest = Math.max(longest, o.idle); }
      }
      was.set(c, { turn: c.turn, lane: c.lane, v: c.v, life: c.holds, idle: o?.life === c.holds ? o.idle : 0 });
    }
  }
}
console.log({ ...n, longest, on: `${Math.round(100 * n.on / n.all)} % of the time` });
assert.equal(n.against, 0, 'nobody turns to the side opposite to the one he tells');
assert(n.turns > 60 && n.told > n.turns * 0.85, 'turns are told'); assert(n.late < n.turns * 0.1, 'in time'); assert(n.outTold > n.out * 0.85, 'so is the way out of a roundabout'); assert(longest < 1.5, 'none is left on');

// Round a parked car: out to the left, back to the right, then off. A siren behind: to the right.
const seen = (name) => { const { lead, step } = scene(name), list = []; for (let i = 0; i < 540; i++) { step(0.025); if (list.at(-1) !== lead.tells) list.push(lead.tells); } return list.filter((v) => v !== undefined).join(' '); };
for (const [name, want] of [['park', '-1 0 1 0'], ['bike', '-1 0 1 0'], ['siren', '1']]) { const got = seen(name); console.log(name.padEnd(6), got); assert(got.includes(want), `${name}: ${got}`); }
