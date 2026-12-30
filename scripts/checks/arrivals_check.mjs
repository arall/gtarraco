// node scripts/checks/arrivals_check.mjs — compare the next arrival with the actual fleet.
import assert from 'node:assert/strict';
import {city} from './traffic_fixture.mjs';
import {Routines} from '../../src/street/routines.js';
import {Riders} from '../../src/street/riders.js';
import {nextArrival} from '../../src/street/arrivals.js';

const {traffic,crowd}=city();
crowd.routines=new Routines(crowd,{minute:480});
const fleet=traffic.fleet(), service=new Riders(crowd,traffic,null,fleet);
const pending=service.stops.map(()=>[]), errors=[];
const step=(others=[])=>{
  traffic.time+=.1;
  for (const c of fleet) {
    const before=c.bus.wait;
    traffic.drive(c,.1,others,[]);
    if (c.bus.wait && !before) {
      const {stop}=c.bus;
      for (const predicted of pending[stop]) errors.push(Math.abs(predicted-traffic.time));
      pending[stop]=[];
      assert.equal(nextArrival(service,stop),0);
    }
  }
  service.update(.1);
};
// Delay the departure from Torroja 52 by 90 seconds in the lane. The
// estimate for Torroja 1 must slip with it, even on the same stretch.
step();
const c=fleet[1], target=c.bus.stop+1;
const station=fleet[0].bus, torroja=c.bus;
const noHold=nextArrival(service,1);
station.holdUntil=traffic.time+40;
assert(nextArrival(service,1)>noHold);
station.holdUntil=traffic.time;
const ordinary=nextArrival(service,target);
torroja.moving={elapsed:1,path:{duration:18}};
assert(nextArrival(service,target)>ordinary+10);
torroja.moving=null;
while (c.bus.wait && traffic.time<60) step();
const first=nextArrival(service,target);
const car={...c.lane.line.at(c.s+10,{}),yaw:c.yaw,v:0,long:2,wide:1};
for (let i=0;i<900;i++) step([car]);
const revised=nextArrival(service,target), released=traffic.time;
assert(Math.abs(first-revised)<1 && first>45);
while (!c.bus.wait && traffic.time<released+150) step();
assert(c.bus.wait && c.bus.stop===target);
const lateError=Math.abs(traffic.time-released-revised);
assert(lateError<10);
for (let i=0;i<20000;i++) {
  step();
  if (i%100) continue;
  for (const {index} of service.valid) {
    const seconds=nextArrival(service,index);
    assert(Number.isFinite(seconds) && seconds>=0);
    if (seconds>0) pending[index].push(traffic.time+seconds);
  }
}
errors.sort((a,b)=>a-b);
const p95=errors[Math.floor(errors.length*.95)];
console.log({samples:errors.length,median:errors[errors.length>>1],p95,max:errors.at(-1),lateError});
assert(errors.length>1500 && p95<60);
