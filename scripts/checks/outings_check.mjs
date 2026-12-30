// node scripts/checks/outings_check.mjs — a day on the same streets as the shifts and the buses.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { city } from './traffic_fixture.mjs';
import { Routines } from '../../src/street/routines.js';
import { Riders } from '../../src/street/riders.js';
import { outings } from '../../src/street/outings.js';
import { RATE } from '../../src/street/timetable.js';

const {crowd,traffic}=city(), clock={minute:480}, minute=60/RATE;
const book=crowd.routines=new Routines(crowd,clock);
const places=['places','places_own'].flatMap(n=>JSON.parse(readFileSync(`public/city/${n}.json`)));
book.shops(new Map(places.filter(p=>!p.gone).map(p=>[p.id,p])).values());
const service=new Riders(crowd,traffic,null,traffic.fleet());
service.shifts();
const shifts=book.list.slice(), ids=new Set(book.ids), before=performance.now();
const visitors=outings(book,traffic.lanes), elapsed=performance.now()-before;
assert.equal(outings(book,traffic.lanes),visitors);
assert.equal(book.list.length,shifts.length+visitors.length);
assert.equal(book.ids.size,ids.size+visitors.length);
// Nobody walks or stands in a lane, except on a crossing.
const middle=traffic.lanes.flatMap(q=>[q,...q.turns]).flatMap(({line})=>Array.from({length:Math.ceil(line.l)},(_,d)=>line.at(d,{})));
const counts={};
for(const r of visitors) {
  counts[r.purpose]=(counts[r.purpose]??0)+1;
  assert(!ids.has(r.who.id) && !crowd.apart.has(r.who.id) && book.ids.has(r.who.id));
  assert.equal(r.who.schedule.purpose,r.purpose);
  const host=shifts.find(s=>s.who.id===r.who.schedule.host);
  if (r.purpose==='visit') {
    assert(host && !host.commute && host.home===r.work);
    assert(host.back+host.metres/host.who.look.pace<r.out);
  } else if (r.purpose!=='stroll') {
    const staff=shifts.find(s=>s.place===r.place);
    assert(staff.start<r.start && staff.end>r.end);
  }
  let n=r.home;
  for(const e of r.path) {
    assert((e.a===n || e.b===n) && (!e.cross || e.marked));
    n=e.a+e.b-n;
  }
  assert.equal(n,r.work);
  for(const e of r.path) if(!e.cross) {
    const [ax,az]=crowd.nodes[e.a], [bx,bz]=crowd.nodes[e.b];
    for(let t=0;t<=1;t+=.25) {
      const x=ax+(bx-ax)*t, z=az+(bz-az)*t;
      assert(middle.every(p=>Math.abs(p.x-x)>1.7 || Math.hypot(p.x-x,p.z-z)>1.7),`${r.place.id} in the road`);
    }
  }
  const duration=r.metres/r.who.look.pace;
  for(const [time,state] of [[r.out-1,'home'],[r.out+1,'out'],[r.start*minute+1,'stay'],[r.back+1,'return'],[r.back+duration+1,'home']]) {
    book.advance(r,time); assert.equal(r.activity,state);
  }
  assert(r.completed);
}
assert.deepEqual(Object.keys(counts).sort(),['coffee','shopping','stroll','visit']);
const shopper=visitors.find(r=>r.place.kind==='supermarket');
clock.minute=shopper.start+1; book.tick();
assert.equal(shopper.activity,'stay');
assert.equal(book.cashier(shopper.place),shifts.find(s=>s.place===shopper.place));
// Reaching the shop late must still allow the full stay.
clock.minute=shopper.out/minute+.01; book.tick();
const e=shopper.path.at(-1), o={routine:shopper,pace:shopper.who.look.pace,e,to:shopper.work,from:e.a+e.b-shopper.work};
book.time=shopper.back+3;
assert(book.arrive(o) && shopper.activity==='stay');
assert.equal(shopper.back,book.time+shopper.minStay);
book.time=shopper.back;
assert(!book.arrive(o) && shopper.activity==='return' && o.plan[1]===o.from);
clock.minute=320; book.tick();
assert(visitors.every(r=>r.activity==='home' && !r.completed));
console.log({counts,shifts:shifts.length,setupMs:elapsed});
