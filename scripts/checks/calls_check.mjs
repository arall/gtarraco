// node scripts/checks/calls_check.mjs: actual street graph and drivers, flat ground.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Traffic } from '../../src/street/traffic.js';
import { Calls } from '../../src/play/calls.js';
import { tightReady } from '../../src/engine/tighten.js';
import { distance } from '../../src/street/calls.js';
await tightReady;
const kind = { L:4.65, W:1.8, H:1.5, axles:[.9,3.58], radius:.32, track:.78, rim:'five', top:()=>1.5, bar:.4,
  levels:[1,2,3].map(()=>new THREE.BoxGeometry()), material:new THREE.MeshBasicMaterial() };
const ground = { top:()=>0, inside:()=>true }, blocks = { push:()=>null, free:()=>1 };
const cars = { kinds:{taxi_octavia:kind,sem_sprinter:kind,gut_corolla:kind}, blocks, wheels:{five:[]}, round:kind.material,
  stand:c=>Object.assign(c,{y:0,pitch:0,roll:0}), some:()=>({}), place:()=>new THREE.Matrix4() };
const traffic = new Traffic(ground,cars,JSON.parse(readFileSync('public/cars/roads.json')));
traffic.all.length=0; // The stationary EMT bus would block the test pickup at Estació.
const me = {mode:'foot', x:-141,z:552,y:0,yaw:0}, camera=new THREE.PerspectiveCamera();
const state = {cash:0,bank:0,pay(price){this.cash-=price;return 'cash';},save(){}};
const calls = new Calls({traffic,me,state,notify(){},doors(){},available:()=>true});
assert.equal(calls.offer().error,'cabMark');
state.mark={x:41,z:15,name:'Rambla Nova'};
assert.equal(calls.offer().error,'noMoney'); state.cash=30;
traffic.look(me.x,me.z);
await calls.request('taxi',me,calls.offer());
calls.cancel(); assert.ok(!calls.taxi && state.cash===30);
function run(kind,phase) {
  for(let i=0;i<30000;i++) {
    const call=calls.active.get(kind);
    if(!call || call.phase===phase) break;
    traffic.time+=.08;
    for(const c of traffic.all) if(c.lane) traffic.drive(c,.08,[],[]);
    calls.update(.08,camera);
  }
  assert.equal(calls.active.get(kind)?.phase,phase);
}
for(const [x,z] of [[-141,552],[-204,56],[-750,50],[-150,450]]) {
  Object.assign(me,{x,z}); traffic.look(x,z);camera.position.set(x,2,z);
  const fare=calls.offer(); assert.ok(fare.price,JSON.stringify({x,z,error:fare.error}));
  await calls.request('taxi',me,fare);
  assert.equal(await calls.request('taxi',me,fare),false);
  run('taxi','waiting'); Object.assign(me,fare.pickup.exit);
  assert.ok(calls.use()); const before=state.cash;
  run('taxi'); assert.ok(distance(me,fare.ride.goal.exit)<.1 && state.cash===before-fare.price);
  console.log(x,z,Math.round(fare.length),fare.price);
  for(const c of traffic.all) if(c.lane) traffic.gone(c);
}
{ // the rest of a ride left out: the same place, paid once, and not while a bus stands there
  Object.assign(me,{x:-141,z:552}); traffic.look(me.x,me.z); camera.position.set(me.x,2,me.z);
  const fare=calls.offer(); await calls.request('taxi',me,fare); run('taxi','waiting');
  Object.assign(me,fare.pickup.exit); assert.ok(calls.use());
  const call=calls.taxi, {goal}=call, before=state.cash, rest=calls.rest;
  assert.ok(rest>fare.length/5 && rest<fare.length/2,`${rest} s for ${fare.length} m`);
  const at=goal.lane.line.at(goal.s,{}), bus={lane:goal.lane,bus:{},x:at.x,z:at.z}; traffic.all.push(bus);
  assert.equal(calls.skip(),false); assert.equal(calls.riding,call); traffic.all.splice(traffic.all.indexOf(bus),1);
  call.car.holds.add({held:new Set([call.car])});
  assert.ok(calls.skip()); assert.ok(!call.car.holds.size && calls.rest<1);
  for(let i=0;i<50;i++) { traffic.time+=.08; for(const c of traffic.all) if(c.lane) traffic.drive(c,.08,[],[]); calls.update(.08,camera); }
  assert.ok(calls.riding===call && state.cash===before,'it waits for the picture');
  call.held=false; for(let i=0;i<50;i++) calls.update(.08,camera);
  assert.ok(!calls.taxi && distance(me,goal.exit)<.1 && state.cash===before-fare.price);
  for(const c of traffic.all) if(c.lane) traffic.gone(c);
}
traffic.look(me.x,me.z); camera.position.set(me.x,2,me.z);
for(const kind of ['ambulance','police']) {
  await calls.request(kind);
  assert.equal(await calls.request(kind,me,null,true),false);
  run(kind,'waiting'); assert.equal(calls.siren(null),null);
  run(kind); assert.equal(calls.active.size,0);
}
