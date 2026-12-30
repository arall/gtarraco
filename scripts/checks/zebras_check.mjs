// node scripts/checks/zebras_check.mjs — ordinary pedestrian choices on the fitted city graph.
import assert from 'node:assert/strict';
import { city } from './traffic_fixture.mjs';

const { crowd }=city();
const shortcuts=crowd.edges.filter(e=>e.detour);
assert(shortcuts.some(e=>e.a===2148 && e.b===2149),'missing Soler detour');
let marked=0, direct=0;
for (const e of shortcuts) {
  assert.equal(e.detour.filter(leg=>leg.cross).length,1);
  const crossing=e.detour.find(leg=>leg.marked);
  assert(crossing.cross.every(c=>c.lane.cross.includes(c) && c.zone.list.includes(c)));
  for (const start of [e.a,e.b]) {
    const end=start===e.a ? e.b : e.a;
    const incoming=crowd.ways[start].find(q=>q!==e);
    if (!incoming) continue;
    for(let i=0;i<200;i++) {
      const o={e:incoming,from:incoming.a+incoming.b-start,to:start,side:0};
      crowd.next(o);
      if(o.e===e) { direct++; continue; }
      if(o.e.original!==e) continue;
      let crossed=false;
      for(let j=0;j<e.detour.length;j++) {
        assert(o.e.original===e);
        crossed ||= o.e===crossing;
        if (o.to===end) break;
        crowd.next(o);
      }
      assert(crossed && o.to===end,'wrong exit from crossing');
      marked++;
    }
  }
}
assert(direct>0 && marked>direct*10);
console.log({detours:shortcuts.length,marked,direct});

// Start on each pavement in both directions. Count crossing edges reached in
// ten decisions, including streets where the graph has no other exit.
let painted=0,other=0;
crowd.seed=43148;
for(const e of crowd.edges) if (!e.cross && !e.original) {
  for(const from of [e.a,e.b]) {
    const o={e,from,to:e.a+e.b-from,side:0};
    for(let i=0;i<10;i++) {
      crowd.next(o);
      assert((o.e.a===o.from && o.e.b===o.to) || (o.e.b===o.from && o.e.a===o.to));
      if(o.e.cross) { if(o.e.marked) painted++; else other++; }
    }
  }
}
console.log({painted,other,percent:100*painted/(painted+other)});
assert(painted>other*5 && other>0);
crowd.look(-451,198);
assert(crowd.near.length && crowd.near.every(e=>!e.cross && !e.original));
