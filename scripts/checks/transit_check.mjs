// node scripts/checks/transit_check.mjs — share a bus with the street crowd.
import assert from 'node:assert/strict';
import {city} from './traffic_fixture.mjs';
import {Routines} from '../../src/street/routines.js';
import {Riders} from '../../src/street/riders.js';
import {Transit} from '../../src/player/transit.js';
import {EXIT,opening} from '../../src/street/emt.js';
import {seats} from '../../src/street/boarding.js';

const {traffic,crowd}=city();
crowd.routines=new Routines(crowd,{minute:480});
const [bus]=traffic.fleet(), service=new Riders(crowd,traffic,null,[bus]);
const origin=service.valid[0], p=origin.front;
const me={mode:'foot',x:p.x+1,z:p.z+1,yaw:0,y:crowd.ground.top(p.x,p.z)};
const ride=new Transit(service,me,{group:{position:bus}});
const step=()=>{
  traffic.time+=.1; traffic.drive(bus,.1,[],[]); service.update(.1); ride.follow();
};
const until=done=>{
  for(let i=0;i<10000 && !done();i++) step();
  assert(done(),`stalled at ${ride.trip?.phase}, stop ${bus.bus.stop}`);
};
step();
const count=service.trips.length;
me.mode='bike'; assert(!ride.use()); me.mode='foot';
me.low=true; assert(!ride.use()); me.low=false;
const wall=crowd.blocks.add([p.x,p.z+.5],[p.x+1,p.z+.5],me.y+2);
assert(!ride.use()); wall.top=-Infinity;
assert(ride.use()); step();
assert.equal(origin.queue.indexOf(ride.trip),1);
assert(ride.use() && !ride.trip && origin.queue.length===1 && service.trips.length===count);
assert(ride.use());
until(()=>ride.trip.phase==='boarding');
const r=ride.trip;
assert(bus.bus.moving===r && bus.v===0 && opening(bus.bus)===1);
assert.equal(r.seat,1);
until(()=>r.phase==='riding');
assert(!r.to && r.next!==origin);
ride.use(); assert.equal(r.to,r.next);
ride.use(); assert(!r.to && !r.requested);
until(()=>bus.v>1);
ride.use();
const blocked=r.to, q=blocked.exit;
const obstruction=crowd.blocks.add([q.x-.6,q.z+.1],[q.x+.6,q.z+.1],crowd.ground.top(q.x,q.z)+2);
until(()=>r.missed);
assert(r.phase==='riding' && r.missed===blocked && r.next!==blocked && r.requested);
obstruction.top=-Infinity;
until(()=>r.phase==='leaving');
assert(r.path.door===EXIT && bus.v===0 && opening(bus.bus)===1);
const exit=r.to.exit;
until(()=>!ride.trip);
assert(Math.hypot(me.x-exit.x,me.z-exit.z)<.01 && me.mode==='foot');
assert(!service.trips.includes(r) && !r.car && r.seat===null);

// A full bus leaves the player in line. Resetting during boarding must
// immediately release the door and seat without taking another rider out.
Object.assign(me,{x:p.x,z:p.z,y:crowd.ground.top(p.x,p.z)});
const single=service.trips.find(o=>o.from===origin);
service.trips=seats.map((_,seat)=>({...single,phase:'riding',seat,car:bus}));
origin.queue.length=0;
bus.bus.stop=origin.index; bus.bus.wait=10; bus.bus.moving=null; bus.v=0;
Object.assign(bus,bus.bus.calls[origin.index],{turn:null});traffic.pose(bus,1);
assert(ride.use()); service.update(.1); ride.follow();
assert(ride.trip.phase==='waiting' && !ride.trip.car && origin.queue[0]===ride.trip);
service.trips.splice(0,1); service.update(.1);
assert.equal(ride.trip.phase,'boarding'); ride.clear();
assert(!bus.bus.moving && !bus.bus.holdDoors && service.trips.length===seats.length-1);
console.log(`Player: ${origin.name} → ${blocked.name} blocked → ${r.to.name}, queue, full bus and reset passed`);
