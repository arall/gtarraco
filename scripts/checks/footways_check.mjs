// node scripts/checks/footways_check.mjs — parked car on a zebra and raised beds.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera} from 'three';
import {city} from './traffic_fixture.mjs';
import {Cars} from '../../src/street/cars.js';
import {Traffic} from '../../src/street/traffic.js';
import {Routines} from '../../src/street/routines.js';
import {Blocks} from '../../src/engine/blocks.js';
import {planting,pavement} from '../../src/street/footways.js';

const {crowd:base}=city(), ground={at:()=>0,top:()=>0}, camera=new PerspectiveCamera();
const read=name=>JSON.parse(readFileSync(`public/${name}.json`));
const {nodes,edges}=read('people/walks');
const bed=planting(['rambla','rambla_east','rambla_west'].map(n=>read('city/ground/'+n)));
const fitted=pavement(nodes,edges,bed);
function inside(graph) {
  let hits=0;
  for (const [i,j] of graph.edges) {
    const a=graph.nodes[i],b=graph.nodes[j];
    if (a.length>2 || b.length>2 || !bed.near(a,b)) continue;
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*5)||1;
    for(let k=0;k<=n;k++) if (bed(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,0)) {hits++;break;}
  }
  return hits;
}
const original=inside({nodes,edges}), remaining=inside(fitted);
console.log({original,remaining});
assert(original>0 && remaining===0);
assert(fitted.edges.some(e=>e[0]===1625 && e[1]===1626));

// Only one exit. The pedestrian must wait at the kerb until the car is removed.
for (const sign of [1,-1]) {
  const blocks=new Blocks(), cars={blocks,kinds:{test:{L:4.4,W:1.8}}};
  const car={x:0,y:0,z:0,yaw:Math.PI/2,name:'test',left:true};
  Cars.prototype.stop.call(cars,car);
  const graph={nodes:[[0,-5],[0,5]],edges:[[0,1,1,.4]]};
  const crowd=new base.constructor(ground,blocks,base.wardrobe,graph);
  crowd.group.add=()=>{};
  const traffic=crowd.traffic=new Traffic(null,{kinds:{},wheels:{}},{lanes:[{k:'residential',v:30,p:[[-20,0],[20,0]],a:0,b:1,next:[]}]});
  traffic.meet(crowd,[[0,0,1,0,4]]);
  const player={x:10,z:0,y:0,v:0,yaw:0,long:.25,wide:.3};
  crowd.at=player;
  const o=crowd.body(null,crowd.meet(0,0,.4));
  Object.assign(o,{x:0,z:-4*sign,y:0,e:crowd.edges[0],from:sign===1?0:1,to:sign===1?1:0,side:0,v:1.3,pace:1.3,yaw:sign===1?Math.PI:0});
  const step=()=>{traffic.time+=.05;crowd.update(.05,player,camera);};
  let closest=Infinity;
  for(let i=0;i<140;i++) { step(); closest=Math.min(closest,Math.abs(o.z)); }
  console.log({sign,closest,turns:o.tries,waiting:o.held});
  assert(closest>2.1 && !o.tries && o.v<.1 && !o.zone);
  Cars.prototype.free.call(cars,car);
  for(let i=0;i<140 && o.z*sign<3;i++) step();
  assert(o.z*sign>2.9,'did not resume after removal');
}

// A detour must not send someone to another occupied zebra.
{
  const blocks=new Blocks(), cars={blocks,kinds:{test:{L:4.4,W:1.8}}};
  const graph={nodes:[[0,-5],[0,5],[12,-5],[12,5]],edges:[[0,1],[0,2],[2,3],[3,1]].map(pair=>[...pair,1,.4])};
  const crowd=new base.constructor(ground,blocks,base.wardrobe,graph);
  const traffic=new Traffic(null,{kinds:{},wheels:{}},{lanes:[{k:'residential',v:30,p:[[-20,0],[20,0]],a:0,b:1,next:[]}]});
  traffic.meet(crowd,[[0,0,1,0,4],[12,0,1,0,4]]);
  const car={x:12,y:0,z:0,yaw:Math.PI/2,name:'test',left:true};
  Cars.prototype.stop.call(cars,car);
  const routines=new Routines(crowd,{minute:720}), o={e:crowd.edges[0],from:0,to:1,routine:{goal:1}};
  assert.equal(routines.avoid(o,o.e),null);
  Cars.prototype.free.call(cars,car);
  assert.equal(routines.avoid(o,o.e)[1],2);
}
