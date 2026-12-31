// node scripts/checks/zebras_check.mjs: ordinary choices of walkers on the ways of the town. The road is crossed where one may, and nowhere else.
import assert from 'node:assert/strict';
import { city } from './traffic_fixture.mjs';

const { crowd, traffic } = city(), across = crowd.edges.filter((e) => e.cross && !e.original), kinds = crowd.ground.kinds;
const wild = across.filter((e) => !e.marked && !e.detour && e.cross.some(({ lane, s }) => { const p = lane.line.at(s, {}); return lane.k !== 'living_street' && kinds.surveyed(p.x, p.z); }));
console.log({ ways: crowd.edges.length, across: across.length, marked: across.filter((e) => e.marked).length, wild: wild.map((e) => crowd.nodes[e.a].join()) });
assert(across.length > 300); assert.equal(wild.length, 0, 'a way over a surveyed road away from a crossing');
assert(across.every((e) => e.cross.every((c) => c.lane.cross.includes(c) && c.zone.list.includes(c))));

// Start on each pavement in both directions and go on for ten decisions
let painted = 0, other = 0, steps = 0; crowd.seed = 43148;
for (const e of crowd.edges) if (!e.cross && !e.original) for (const from of [e.a, e.b]) {
  const o = { e, from, to: e.a + e.b - from, side: 0 };
  for (let i = 0; i < 10; i++) { crowd.next(o); steps++; assert((o.e.a === o.from && o.e.b === o.to) || (o.e.b === o.from && o.e.a === o.to)); if (o.e.cross) { if (o.e.marked) painted++; else other++; } }
}
console.log({ steps, painted, other }); assert(painted > 1000 && other < painted * 0.05);
crowd.look(-451, 198); assert(crowd.near.length && crowd.near.every((e) => !e.cross && !e.original));
