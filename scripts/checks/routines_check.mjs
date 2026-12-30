// node scripts/checks/routines_check.mjs — schedules, reachability and reusing bodies.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {city} from './traffic_fixture.mjs';
import {Routines,walkFrom} from '../../src/street/routines.js';

const {crowd}=city(), clock={minute:480}, camera=new PerspectiveCamera();
const book=crowd.routines=new Routines(crowd,clock);
const places=['places','places_own'].flatMap(name=>JSON.parse(readFileSync(`public/city/${name}.json`)));
book.shops(new Map(places.filter(p=>!p.gone).map(p=>[p.id,p])).values());
assert(book.list.length>0 && book.list.length===book.ids.size);
let marked=0;
for (const r of book.list) {
  assert(r.who.age>=18 && r.who.schedule.job && r.start<r.end);
  let n=r.home;
  for (const e of r.path) {
    assert(e.a===n || e.b===n);
    if (e.cross) { assert(e.marked); marked++; }
    n=e.a+e.b-n;
  }
  assert.equal(n,r.work);
  assert(walkFrom(crowd,n,j=>j===r.home));
  for (const [t,phase] of [[r.out-2,'home'],[r.out+1,'out'],[r.start*15+1,'work'],[r.back+1,'return'],[r.back+r.metres/r.who.look.pace+1,'home']]) {
    book.time=t; book.advance(r); assert.equal(r.activity,phase);
  }
}
console.log({schedules:book.list.length,marked});
const shift=book.list.find(q=>q.job==='cashier');
assert(shift);
clock.minute=shift.start-1; book.tick();
assert.equal(book.cashier(shift.place),null);
clock.minute=shift.start+2; book.tick();
assert.equal(book.cashier(shift.place),shift);
for (const state of [{fallen:1},{phones:true},{dread:{}}]) {
  shift.actor=state;
  assert.equal(book.cashier(shift.place),null);
}
shift.actor=null;
clock.minute=shift.end; book.tick();
assert.equal(book.cashier(shift.place),null);
assert.equal(book.cashier({id:'missing'}),null);
const r=book.list[0], [x,z]=crowd.nodes[r.home];
book.list=[r]; clock.minute=(r.out+1)/15; book.tick();
crowd.look(x+10,z); camera.position.set(x+10,2,z);
assert(crowd.come(null,camera,true));
const o=r.actor; assert(o && o.card===r.who);
const first={x:o.x,z:o.z};
crowd.leave(o); o.walker.group.visible=false;
crowd.look(x+200,z); assert(!book.nearby(camera,true));
assert(crowd.come(o,camera,true) && o.card!==r.who);
clock.minute+=3/15; book.tick(); crowd.look(x+10,z); crowd.leave(o);
assert(crowd.come(o,camera,true) && r.actor===o && o.card===r.who);
assert(Math.hypot(o.x-first.x,o.z-first.z)>1);
clock.minute=r.start+5; book.tick();
assert(!r.actor && !o.walker.group.visible && r.activity==='work');
clock.minute=r.end+1/15; book.tick();
assert(r.activity==='return' && r.goal===r.home);
clock.minute=320; book.tick();
assert(r.activity==='home' && !r.completed);
console.log('Same identity after model reuse, offscreen progress, shift change and day reset passed');
