// node scripts/checks/passing_city.mjs — local traffic only. Needs Python with Pillow.
import assert from 'node:assert/strict';
import { city } from './traffic_fixture.mjs';
import { scene } from '../../playground/passing.js';

const {traffic}=city();
function place(lane,s) {
  const {lead:c}=scene('park');
  Object.assign(c,{lane,s,next:lane.turns[0],v:Math.min(lane.v,9)});
  traffic.pose(c,1);
  return c;
}
const lanes=traffic.lanes.filter(q=>(q.left || q.over) && q.line.l>75 && q.k!=='round');
let passed=0, refused=0, cancelled=0;
const faults=[];
for (const q of lanes) {
  const c=place(q,10), p=q.line.at(37,{}), a=q.line.at(36,{}), b=q.line.at(38,{});
  const yaw=Math.atan2(a.x-b.x,a.z-b.z), cos=Math.cos(yaw), sin=Math.sin(yaw);
  const o={x:p.x+.94*cos,z:p.z-.94*sin,yaw,v:0,long:2.15,wide:.9};
  traffic.all=[c]; traffic.time=0;
  let started=false, clearance=Infinity;
  for(let i=0;i<360 && c.s<63;i++) {
    traffic.time+=.05; traffic.drive(c,.05,[o],[]);
    started ||= !!c.path;
    const x=c.x-o.x,z=c.z-o.z;
    const turn=c.yaw-yaw, across=Math.abs(Math.sin(turn)), along=Math.abs(Math.cos(turn));
    const longitudinal=Math.abs(x*sin+z*cos)-o.long-2.2*along-.9*across;
    const lateral=Math.abs(x*cos-z*sin)-o.wide-.9*along-2.2*across;
    clearance=Math.min(clearance,Math.max(longitudinal,lateral));
  }
  if (started && c.s>45 && !c.path) passed++;
  else if (started) {
    // Standing at a red light halfway round is fine.
    assert(c.v<.1 && (c.why===1 || (!c.path && c.s<37)),`unfinished pass on ${q.n}`);
    cancelled++;
  }
  else refused++;
  if (clearance<0) faults.push([q.n,clearance.toFixed(2),started]);
}
console.log({lanes:lanes.length,passed,refused,cancelled,faults});
assert(passed>0);
assert.equal(faults.length,0);

// Isolate the cost of driving, excluding geometry setup, drawing and spawning.
const fleet=lanes.slice(0,24).map(q=>place(q,10));
traffic.all=fleet;
const player=lanes[0].line.at(37,{});
Object.assign(player,{yaw:fleet[0].yaw,v:0,wide:.9,long:2.15});
traffic.look(player.x,player.z);
const samples=[];
for (let i=0;i<150;i++) {
  traffic.time+=1/60;
  const t=performance.now();
  for (const c of fleet) traffic.drive(c,1/60,[player],[]);
  if(i>=30) samples.push(performance.now()-t);
}
samples.sort((a,b)=>a-b);
console.log(`${fleet.length} cars, ${samples.length} frames: median ${samples[60].toFixed(3)} ms, p95 ${samples[113].toFixed(3)} ms`);
