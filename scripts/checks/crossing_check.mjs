// node scripts/checks/crossing_check.mjs — pedestrians and vehicles together on the city graphs.
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { city } from './traffic_fixture.mjs';
import { PLACES } from '../../src/player/places.js';
import { scene } from '../../playground/passing.js';
import { writeFileSync } from 'node:fs';

const times=[];
let crossings=0, stops=0, contacts=0;
for (const {name,x,z,to} of PLACES) {
  const {traffic,crowd}=city(), camera=new PerspectiveCamera();
  if (name===PLACES[0].name) {
    for (const q of traffic.lanes) {
      const unique=new Set(q.cross.map(k=>`${k.e.a}/${k.e.b}/${k.s}`));
      assert.equal(unique.size,q.cross.length,`duplicate crossing on lane ${q.n}`);
    }
  }
  camera.position.set(x,2,z); camera.lookAt(to[0],0,to[1]);
  const player={x,z,y:traffic.ground.top(x,z),v:0,yaw:0,long:.25,wide:.3};
  const crossed=new Set(), yielded=new Set(), touched=new Set();
  for(let tick=0;tick<240;tick++) {
    const t=performance.now();
    crowd.update(.05,player,camera);
    const people=crowd.all.filter(p=>p.walker.group.visible);
    traffic.update(.05,[player],people,camera);
    if (tick>=45) times.push(performance.now()-t);
    for (const p of people) {
      assert(Number.isFinite(p.x+p.z+p.v));
      if (p.zone && p.v>.3) crossed.add(p);
    }
    for (const c of traffic.all) if (c.lane) {
      assert(Number.isFinite(c.x+c.z+c.v));
      if (c.why===3 && c.v<.3) yielded.add(c);
      const {L,W}=traffic.kinds[c.name].k, a=Math.cos(c.yaw), b=Math.sin(c.yaw);
      for (const p of people) {
        const u=p.x-c.x,v=p.z-c.z;
        if (Math.abs(p.y-c.y)>1.8 || Math.abs(u)>8 || Math.abs(v)>8) continue;
        const side=Math.max(0,Math.abs(u*a-v*b)-W/2), end=Math.max(0,Math.abs(u*b+v*a)-L/2);
        if (side*side+end*end<.24**2) {
          if (!touched.has(p)) console.log('contact',name,tick,c.lane.n,c.v,p.x,p.z,p.zone!=null);
          touched.add(p);
        }
      }
    }
  }
  console.log(name,traffic.all.filter(c=>c.lane).length,crowd.all.length,crossed.size,yielded.size,touched.size);
  crossings+=crossed.size; stops+=yielded.size; contacts+=touched.size;
}
times.sort((a,b)=>a-b);
const ms=q=>times[Math.floor(times.length*q)].toFixed(3);
console.log({crossings,stops,contacts,median:ms(.5),p95:ms(.95)});
assert(crossings>0);
assert.equal(contacts,0);

// Force two arrival orders at the same unsignalled crossing. Keep the full
// networks and both update loops, but disable unrelated arrivals here.
const single=(q,k)=>k.e.may && k.zone.list.length===1 && !q.stop && k.s>25 && k.s<q.line.l-6 && k.e.l<14 && q.k==='residential';
function encounter(distance,reverse=false) {
  const {traffic,crowd}=city(), camera=new PerspectiveCamera();
  const lane=traffic.lanes.find(q=>q.cross.some(k=>single(q,k)));
  const {s,e,zone}=lane.cross.find(k=>single(lane,k));
  const {lead:c}=scene('park');
  Object.assign(c,{lane,s:s-distance,v:lane.v,next:lane.turns[0]});
  traffic.all=[c]; traffic.pose(c,1);
  const [ax,az]=crowd.nodes[e.a], [bx,bz]=crowd.nodes[e.b];
  const dx=(bx-ax)/e.l, dz=(bz-az)/e.l, sign=reverse?-1:1;
  const at=reverse ? zone.t1+.65 : zone.t0-.65;
  const x=ax+dx*at, z=az+dz*at;
  const player={x:x+14,z:z+14,v:0,yaw:0,long:.25,wide:.3};
  camera.position.set(player.x,2,player.z);
  crowd.at=traffic.where=player;
  crowd.want=1; crowd.near=[e]; crowd.sum=e.busy*e.l;
  assert(crowd.come(null,camera,true));
  const [p]=crowd.all;
  Object.assign(p,{x,z,y:traffic.ground.top(x,z),from:reverse?e.b:e.a,to:reverse?e.a:e.b,
    side:0,yaw:Math.atan2(-sign*dx,-sign*dz),pace:1.3,v:1.3});
  let min=Infinity, slowest=Infinity, waited=0, entered, passed;
  const trace=[];
  for (let tick=0;tick<240;tick++) {
    crowd.update(.05,player,camera);
    traffic.update(.05,[player],[p],camera);
    const u=p.x-c.x,v=p.z-c.z, a=Math.cos(c.yaw), b=Math.sin(c.yaw);
    const clearance=Math.hypot(Math.max(0,Math.abs(u*a-v*b)-.9),Math.max(0,Math.abs(u*b+v*a)-2.2))-.24;
    min=Math.min(min,clearance);
    if (c.s<s && !c.turn) slowest=Math.min(slowest,c.v);
    if (zone.wait) waited+=.05;
    if (p.zone===zone) entered??=tick;
    if (c.s>s+2.2) passed??=tick;
    const along=sign*((p.x-ax)*dx+(p.z-az)*dz-at);
    trace.push([traffic.time,c.s-s,c.v,along,p.v,clearance]);
    if (passed!=null && along>zone.t1-zone.t0+1) break;
  }
  console.log(`${distance} m, direction ${sign}: clearance ${min.toFixed(2)} m, wait ${waited.toFixed(2)} s`);
  if (process.argv[2]) writeFileSync(`${process.argv[2]}-${distance}-${sign}.json`,JSON.stringify(trace));
  return {min,slowest,waited,entered,passed};
}
for (const reverse of [false,true]) {
  const early=encounter(19,reverse), late=encounter(12,reverse);
  for (const result of [early,late]) {
    assert(result.min>0,'car touched pedestrian');
    assert(result.entered!=null && result.passed!=null,'crossing blocked');
  }
  assert(early.entered<early.passed && early.slowest<.1,'driver did not yield');
  assert(late.passed<late.entered && late.slowest>7,'pedestrian stepped out too late');
}
