// node scripts/checks/platforms_check.mjs — signs, queue order and a full bus.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {city} from './traffic_fixture.mjs';
import {Riders} from '../../src/street/riders.js';
import {Routines} from '../../src/street/routines.js';
import {marker} from '../../src/street/platforms.js';
import {seats} from '../../src/street/boarding.js';

const {traffic,crowd}=city();
crowd.routines=new Routines(crowd,{minute:480});
crowd.ground.busStops=JSON.parse(readFileSync('public/city/furniture.json')).filter(t=>t[0]==='stop')
  .map(([,x,z,turn,shade])=>({x,z,turn,shelter:shade!=='pole'}));
const [car]=traffic.fleet(), service=new Riders(crowd,traffic,null,[car]);
const posts=new Map(service.valid.map(s=>[s.index,marker(s,crowd)]));
assert.equal(posts.get(0).shelter,false);
assert.equal(posts.get(6).shelter,true);
assert.equal(posts.get(15).shelter,true);
for(const s of service.valid) {
  const post=posts.get(s.index);
  if (!post?.estimated) continue;
  assert(Math.hypot(post.x-s.front.x,post.z-s.front.z)>1);
  assert(Math.hypot(post.x-s.exit.x,post.z-s.exit.z)>1);
}
const first=service.trips.find(o=>o.from.index===0), second={...first,who:service.trips[1].who};
const {queue}=first.from;
service.trips=[second,first];
service.prepare(first,true); service.prepare(second,true);
car.bus.wait=10;
const full=seats.map((_,seat)=>({car,seat,phase:'riding',from:first.from,to:first.to}));
service.trips.push(...full);
service.update(.05);
assert(queue[0]===first && queue[1]===second && !car.bus.holdDoors && !car.bus.moving);
service.trips.pop();
const p=first.from.front;
const wall=crowd.blocks.add([p.x-.5,p.z+.1],[p.x+.5,p.z+.1],car.y+2);
service.update(.05);
assert(queue.length===2 && !car.bus.holdDoors);
wall.top=-Infinity;
service.update(.05);
assert(car.bus.moving===first && queue[0]===second);
for(let i=0;i<200 && first.phase==='boarding';i++) service.update(.05);
assert(first.phase==='riding' && queue[0]===second && second.phase==='waiting');
service.trips.pop(); service.update(.05);
assert(car.bus.moving===second && queue.length===0 && first.seat!==second.seat);
console.log('Mapped Estació, Catalunya and Pl. Carros; FIFO preserved across full and blocked calls');
