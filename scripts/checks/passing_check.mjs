// node scripts/checks/passing_check.mjs — exercise the game driver without rendering.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scene } from '../../playground/passing.js';
import { Traffic } from '../../src/street/traffic.js';
import { Blocks } from '../../src/engine/blocks.js';

for (const eager of [.88,1,1.08]) for (const name of ['park','meet','bike','block','siren']) {
  const { traffic, lead, others, step } = scene(name,eager);
  const second = traffic.all[1];
  let clearance = Infinity, stopped = false, yielded = false;
  for (let i=0;i<540;i++) {
    step(.025);
    assert(Number.isFinite(lead.x+lead.z+lead.v));
    const obstacle = others[0] || second;
    if (Math.abs(lead.x-obstacle.x) < 2.2+(obstacle.long??2.2)) {
      clearance = Math.min(clearance,Math.abs(lead.z-obstacle.z)-.9-(obstacle.wide??.9));
    }
    if (name==='meet' && second.x>lead.x-4.4) {
      // Even the front corner must stay on our side of the centre marking.
      assert(lead.z-2.2*Math.abs(Math.cos(lead.yaw))-.9*Math.abs(Math.sin(lead.yaw))> -1.6);
      if (lead.v<.1) stopped=true;
    }
    if (lead.z>.4) yielded=true;
  }
  assert(Math.abs(lead.z)<.1,`${name}: did not return`);
  if (name==='block') {
    assert(lead.v===0 && lead.x<46 && second.lane===traffic.lanes[3]);
    others.length=0;
    for (let i=0;i<240;i++) step(.025);
    assert(lead.v>5 && lead.lane.closedUntil<traffic.time);
  } else {
    const margin=name==='bike' ? 1.5 : name==='siren' ? .25 : .3;
    assert(Number.isFinite(clearance) && clearance>=margin,`${name}: clearance ${clearance}`);
    if (name==='meet') assert(stopped);
    if (name==='siren') assert(yielded && second.x>lead.x);
    else assert(lead.x>others[0].x+8);
  }
}

for (const test of ['kerb','wall','crossing','short','red','person','late','one lane']) {
  const { traffic,lead,others,step }=scene('park');
  traffic.ground={ at:()=>0, top:(_x,z)=>test==='kerb' && z< -1.7 ? .12 : 0 };
  traffic.cars.blocks=new Blocks();
  if (test==='wall') traffic.cars.blocks.add([33,-2],[40,-2],2);
  if (test==='crossing') lead.lane.cross.push({s:60,zone:{}});
  if (test==='short') lead.lane.line.l=72;
  if (test==='red') { lead.lane.stop=[55]; traffic.light=()=>2; }
  if (test==='one lane') lead.lane.left=lead.lane.over=undefined;
  if (test==='late') {
    step(.025); assert(lead.path?.pass);
    others.push({x:64,z:-3.2,v:10,long:2.2,wide:.9,yaw:Math.PI/2});
  }
  const people=test==='person'?[{x:36,z:-1.9,yaw:0,v:0}]:[];
  for (let i=0;i<12;i++) { traffic.time+=.025; traffic.drive(lead,.025,others,people); }
  assert(!lead.path,test);
}

// At two seconds the rider accelerates alongside the car. With clear road,
// extend the pass; with a crossing ahead, slow down and tuck in behind.
for (const crossing of [false,true]) {
  const {lead,step,others}=scene('sprint');
  if (crossing) lead.lane.cross.push({s:89,zone:{}});
  let gap=Infinity, fellBack=false;
  for (let i=0;i<400;i++) {
    others[0]={...others[0]}; // the game supplies a fresh player record each frame
    step(.025);
    fellBack ||= !!lead.path?.pass?.fallBack;
    if (Math.abs(lead.x-others[0].x)<3.1) {
      gap=Math.min(gap,Math.abs(lead.z-others[0].z)-.35-.9*Math.abs(Math.sin(lead.yaw))-2.2*Math.abs(Math.cos(lead.yaw)));
    }
  }
  assert(fellBack===crossing && !lead.path && Math.abs(lead.z)<.1);
  assert(crossing ? lead.x<others[0].x-4 : lead.x>others[0].x+4);
  assert(gap>=1.5 && Number.isFinite(gap),`bike clearance: ${gap}`);
}

// A real pair of straight fitted lines, with the obstacle on the right.
const roads=JSON.parse(readFileSync('public/cars/roads.json'));
const game=new Traffic(null,{ kinds:{},wheels:{},stand(){} },roads);
const lane=game.lanes.find(q=>q.p.length===2 && q.line.l>100 && (q.left || q.over) && !q.stop);
const {lead,traffic}=scene('park');
game.kinds.test=traffic.kinds.test;
Object.assign(lead,{lane,s:10,next:lane.turns[0]});
game.pose(lead,1);
const point=lane.line.at(37,{});
const car={x:point.x+.94*Math.cos(lead.yaw),z:point.z-.94*Math.sin(lead.yaw),yaw:lead.yaw,v:0,wide:.9,long:2.15};
game.drive(lead,.025,[car],[]);
assert(lead.path?.pass?.offset<0);
console.log('15 runs, 2 cyclist speed changes, 8 refusals and fitted lane',lane.n,'passed');
