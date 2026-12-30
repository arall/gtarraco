// node scripts/checks/commutes_check.mjs — real employees on the circular service.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {city} from './traffic_fixture.mjs';
import {Routines} from '../../src/street/routines.js';
import {Riders} from '../../src/street/riders.js';
import {RATE} from '../../src/street/timetable.js';

const {traffic,crowd}=city(), clock={minute:330}, minute=60/RATE;
const book=crowd.routines=new Routines(crowd,clock);
const places=['places','places_own'].flatMap(n=>JSON.parse(readFileSync(`public/city/${n}.json`)));
book.shops(new Map(places.filter(p=>!p.gone).map(p=>[p.id,p])).values());
const fleet=traffic.fleet(), service=new Riders(crowd,traffic,null,fleet);
service.shifts(); service.shifts();
const {workers,trips}=service;
assert(workers.length>=3 && workers.length<book.list.length);
assert.equal(new Set(trips.map(o=>o.who.id)).size,trips.length);
const stages=new Map(workers.map(o=>[o,[]]));
for (const r of workers) {
  const s=r.shift;
  assert(s.who===r.who && s.who.schedule.job===s.job && s.who.schedule.home===s.home);
  assert(s.activity==='home' && !s.completed && !s.actor);
  for (const [leg,start,end] of [[r.outbound,s.home,s.work],[r.inbound,s.work,s.home]]) {
    const a=leg.approach[0], b=leg.walk.at(-1);
    assert.deepEqual([a.x,a.z],crowd.nodes[start]);
    assert.deepEqual([b.x,b.z],crowd.nodes[end]);
    assert(leg.approach.at(-1)===leg.from.front && leg.walk[0]===leg.to.exit);
  }
}
function step(dt) {
  clock.minute+=dt/minute; book.tick(); traffic.time+=dt;
  for (const c of fleet) traffic.drive(c,dt,[],[]);
  service.update(dt);
}
function run(back) {
  const first=Math.min(...workers.map(o=>back?o.shift.back:o.shift.out));
  clock.minute=(first-1)/minute; book.tick();
  for (let i=0;i<75000;i++) {
    step(.1);
    for (const r of workers) {
      const s=r.shift, path=stages.get(r);
      assert(!s.position && !s.actor && r.who===s.who);
      if (r.phase==='away' || path.at(-1)===r.phase) continue;
      if (r.phase==='boarding') assert.equal(r.car.bus.stop,r.from.index);
      if (r.phase==='leaving') assert.equal(r.car.bus.stop,r.to.index);
      if (r.phase==='done') {
        assert.equal(s.activity,back?'home':book.time<s.start*minute?'early':'work');
        assert.equal(s.goal,back?s.home:s.work);
        assert.deepEqual([r.position.x,r.position.z].map(Math.round),crowd.nodes[s.goal].map(Math.round));
      } else {
        assert.equal(s.activity,back?'return':'out');
        assert(book.time>=(back?s.back:s.out));
      }
      path.push(r.phase);
    }
    if (workers.every(o=>back?o.shift.completed:o.shift.activity==='work')) break;
  }
  for (const r of workers) {
    assert.equal(r.shift.activity,back?'home':'work');
    assert.deepEqual(stages.get(r),['approach','waiting','boarding','riding','leaving','walk','done'],`${r.who.id}: ${r.phase}`);
    stages.set(r,[]);
    console.log(r.who.id,r.shift.job,r.from.name,'→',r.to.name,Math.round(r.shift.arrived/minute));
  }
}
run(false);
run(true);
// Start another morning, then sleep through a doorway transfer.
const r=workers.reduce((a,b)=>a.shift.out<b.shift.out?a:b);
clock.minute=(r.shift.out-2)/minute; book.tick();
assert(!r.shift.completed && r.shift.activity==='home');
for(let i=0;i<12000 && r.phase!=='boarding';i++) step(.1);
assert.equal(r.phase,'boarding');
const bus=r.car.bus;
clock.minute=r.shift.start+5; book.tick();
assert(!r.car && r.seat===null && !bus.moving && !bus.holdDoors && r.shift.activity==='work');
