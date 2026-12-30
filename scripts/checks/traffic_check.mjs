// Traffic by itself, without the game, people or walls: how it flows, what cars wait for, whether they go through each other, and what a car left in the lane does.
// usage: node scripts/checks/traffic_check.mjs        about a minute; fails when many are taken away for being stuck or go through each other
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { Traffic } from '../../src/street/traffic.js';
import { tightReady } from '../../src/engine/tighten.js';
await tightReady;
const RIM = 'five'; let removed = 0, laps = 0; const roads = JSON.parse(readFileSync('public/cars/roads.json'));
const kind = { L: 4.1, W: 1.78, H: 1.45, axles: [0.8, 3.35], radius: 0.31, track: 0.75, rim: RIM, levels: [1, 2, 3].map(() => new THREE.BoxGeometry()), material: new THREE.MeshBasicMaterial() };
const make = () => new Traffic({}, { kinds: { a: kind }, wheels: { [RIM]: [] }, round: new THREE.MeshBasicMaterial(), stand: (c) => Object.assign(c, { y: 0, pitch: 0, roll: 0 }), some: () => ({ name: 'a', colour: new THREE.Color(), code: { x: 0, y: 0 } }), place: (c, m) => m }, structuredClone(roads));
const camera = new THREE.PerspectiveCamera(), far = { long: -9, wide: -9, v: 0, yaw: 0 }, DT = 1 / 30, corners = (c) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c.x + a * 0.85 * Math.cos(c.yaw) + b * 2 * Math.sin(c.yaw), c.z - a * 0.85 * Math.sin(c.yaw) + b * 2 * Math.cos(c.yaw)]);
const apart = (p, q) => [p, q].some((r) => r.some((a, i) => { const b = r[(i + 1) % 4], n = [b[1] - a[1], a[0] - b[0]], f = (s) => s.map((o) => o[0] * n[0] + o[1] * n[1]), u = f(p), v = f(q); return Math.max(...u) < Math.min(...v) || Math.max(...v) < Math.min(...u); }));
const run = (spot, seconds, blocked) => {
  const t = make(); t.draw = () => {}; let still = [], why = {}, stand = 0, all = 0, v = 0, want = 0, longest = 0, lost = 0, waited = 0, passed = 0, hits = new Set(), n = 0; const gone = t.gone; t.gone = function (c) { if (c.stuck > 25) lost++; return gone.call(this, c); };
  camera.position.set(spot[0], 60, spot[1]); camera.lookAt(spot[0], 60, spot[1] - 1); camera.updateMatrixWorld(); const p = { x: spot[0], z: spot[1], ...far }; t.update(DT, [p], [], camera);
  if (blocked) { const q = t.near.filter((l) => l.line.l > 60 && l.k !== 'service').sort((a, b) => b.rank - a.rank)[0]; if (!q) return 'no lane that long'; const a = q.line.at(35, {}), b = q.line.at(36, {}), yaw = Math.atan2(a.x - b.x, a.z - b.z); still = [{ x: a.x, z: a.z, yaw, v: 0, long: 2.05, wide: 0.89 }]; }
  const t0 = performance.now();
  for (let i = 0; i < seconds / DT; i++) { t.update(DT, [p, ...still], [], camera); if (i % 15 || i < 300) continue; n++;
    const on = t.all.filter((c) => c.lane); for (const c of on) { all++; v += c.v; want += c.turn ? c.turn.v : c.lane.v; longest = Math.max(longest, c.stuck); c.stood = c.v < 0.3 && c.why !== 1 ? (c.stood || 0) + 0.5 : c.v > 2 ? 0 : c.stood || 0; waited = Math.max(waited, c.stood); if (c.v < 0.3) { stand++; why[c.why] = (why[c.why] || 0) + 1; } }
    for (let a = 0; a < on.length; a++) for (let b = a + 1; b < on.length; b++) if (Math.hypot(on[a].x - on[b].x, on[a].z - on[b].z) < 4.6 && !apart(corners(on[a]), corners(on[b]))) hits.add(`${t.all.indexOf(on[a])}-${t.all.indexOf(on[b])}-${Math.floor(i * DT / 20)}`); }
  removed += lost; laps += hits.size;
  return `cars ${(all / n).toFixed(1)}  mean ${(v / all * 3.6).toFixed(0)} km/h of ${(want / all * 3.6).toFixed(0)}  standing ${(100 * stand / all).toFixed(0)} %  why ${JSON.stringify(why)}  longest stuck ${longest.toFixed(0)} s  longest standing ${waited.toFixed(0)} s  removed stuck ${lost}  overlaps ${hits.size}  ${((performance.now() - t0) / (seconds / DT)).toFixed(2)} ms/frame`;
};
const SPOTS = { Rambla: [-204, 56], Imperial: [-515, -151], Corsini: [-120, 30], Port: [-150, 450], 'Ramon y Cajal': [-750, 50], 'Part Alta': [250, -200], Prat: [-900, -300] };
console.log('why: 0 free/bend, 1 light, 2 gives way, 3 people, 4 something ahead');
for (const [n, s] of Object.entries(SPOTS)) console.log(n.padEnd(14), run(s, 600));
for (const [n, s] of Object.entries(SPOTS).slice(0, 5)) console.log(`${n} + car left in lane`.padEnd(34), run(s, 300, true));
const ok = removed <= 5 && laps <= 15; console.log(ok ? 'ok  ' : 'BAD ', `taken away for being stuck ${removed}, through each other ${laps}`); process.exit(ok ? 0 : 1);
