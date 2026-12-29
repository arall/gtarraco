// node scripts/checks/emt_check.mjs — one lap with signals, without other traffic.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Traffic } from '../../src/street/traffic.js';
const traffic = new Traffic(null,{ kinds:{}, wheels:{}, stand(){} },JSON.parse(readFileSync('public/cars/roads.json')));
const [bus] = traffic.all;
assert(bus?.bus);
let count=0;
for(let i=0;i<60000;i++) {
  const waiting=bus.bus.wait>0;
  traffic.time+=.05;
  traffic.drive(bus,.05,[],[]);
  if(!waiting && bus.bus.wait>0) {
    assert(Math.abs(bus.s-bus.bus.calls[bus.bus.stop].s)<1);
    if(++count===17) break;
  }
}
console.log({count,seconds:traffic.time,metres:bus.rolled,lane:bus.lane.n});
assert.equal(count,17);
