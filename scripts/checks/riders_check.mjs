// node scripts/checks/riders_check.mjs — one circuit with three buses and passengers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {city} from './traffic_fixture.mjs';
import {Riders} from '../../src/street/riders.js';
import {Routines} from '../../src/street/routines.js';
import {FRONT,EXIT,opening} from '../../src/street/emt.js';
import {sample,seats} from '../../src/street/boarding.js';

const {traffic,crowd}=city();
crowd.routines=new Routines(crowd,{minute:720});
const places=['places','places_own'].flatMap(n=>JSON.parse(readFileSync(`public/city/${n}.json`)));
crowd.routines.shops(new Map(places.filter(p=>!p.gone).map(p=>[p.id,p])).values());
const fleet=traffic.fleet(), service=new Riders(crowd,traffic,null,fleet);
assert.equal(traffic.fleet().length,3);
assert.equal(new Set(fleet.map(c=>c.bus.number)).size,3);
assert(service.valid.length>=8);
assert.equal(new Set(service.trips.map(o=>o.who.id)).size,service.trips.length);
const cards=service.trips.map(r=>r.who), calls=fleet.map(()=>[]), station=[], completed=new Set();
const boarded=new Map();
// The first render can precede the first nonzero traffic step.
service.update(0);
const first=service.trips.find(r=>r.from.index===0);
assert.equal(first.phase,'waiting');
// A blocked door must not claim a seat, or pin the bus to the kerb.
const bus=fleet[0], p=first.from.front;
bus.bus.wait=12;
const wall=crowd.blocks.add([p.x-.5,p.z+.1],[p.x+.5,p.z+.1],bus.y+2);
assert(!service.begin(bus,first,true) && !first.car && !bus.bus.holdDoors);
wall.top=-Infinity;
bus.bus.wait=0;
let total=0;
for(let i=0;i<20000;i++) {
  traffic.time+=.1;
  for(const [j,c] of fleet.entries()) {
    const b=c.bus, was=b.wait>0;
    traffic.drive(c,.1,[],[]);
    if(!was && b.wait>0) {
      if(calls[j].length) assert.equal(b.stop,(calls[j].at(-1)+1)%b.calls.length);
      calls[j].push(b.stop);
      if(!b.stop) station.push(traffic.time);
    }
  }
  service.update(.1);
  for(const c of fleet) {
    const occupied=service.trips.filter(r=>r.car===c).map(r=>r.seat);
    assert(occupied.every(i=>seats[i]) && new Set(occupied).size===occupied.length);
    const {moving:r}=c.bus;
    if (!r) continue;
    assert(c.v===0 && opening(c.bus)===1 && c.bus.holdDoors);
    const boarding=r.phase==='boarding', pos=sample(r.path,r.elapsed);
    if (pos.x>=1) assert.equal(pos.z,boarding?FRONT:EXIT);
    assert.equal(c.bus.stop,boarding?r.from.index:r.to.index);
    if (boarding) boarded.set(r,c); else assert.equal(boarded.get(r),c);
  }
  for(const [j,r] of service.trips.entries()) if(r.finished===traffic.time) {
    assert(r.who===cards[j] && !r.car && r.seat===null && boarded.has(r));
    const [x,z]=crowd.nodes[r.who.schedule.work];
    assert(Math.hypot(r.position.x-x,r.position.z-z)<.01);
    completed.add(r); total++;
  }
}
assert(calls.every(a=>a.length>=17));
assert.equal(completed.size,service.trips.length);
const intervals=station.slice(1).map((s,i)=>Math.round(s-station[i]));
assert(intervals.length>=3 && intervals.every(s=>s>360 && s<840));
console.log({intervals,stops:service.valid.length,passengers:completed.size,total});
