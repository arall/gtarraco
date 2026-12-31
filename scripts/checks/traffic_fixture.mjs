// Shared road network for the headless traffic checks. Requires Python with Pillow.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Traffic } from '../../src/street/traffic.js';
import { Ground } from '../../src/city/ground.js';
import { Blocks } from '../../src/engine/blocks.js';
import { readPalette } from '../../src/city/ground_kinds.js';
import { scene } from '../../playground/passing.js';
import { registerHooks } from 'node:module';
import { Cars } from '../../src/street/cars.js';

// Load the actual crowd logic with just its graphics replaced.
const hook=registerHooks({ resolve(id,context,next) {
  if (id.endsWith('.json')) return {...next(id,context),importAttributes:{type:'json'}};
  if (id==='./folk.js' && context.parentURL.endsWith('/street/crowd.js')) {
    return {url:'data:text/javascript,'+encodeURIComponent(`export class Person {
      group={visible:true,position:{set(){}},rotation:{}};
      detail(){} move(){} talk(){} dress(){} static write(){}
    }`),shortCircuit:true};
  }
  return next(id,context);
} });
const { Crowd }=await import('../../src/street/crowd.js');
hook.deregister();

const read = name => JSON.parse(readFileSync(`public/${name}.json`));
const walks=read('people/walks'), wardrobe=read('people/wardrobe');
const roads = read('cars/roads');
const {crossings}=read('city/street');
const { grid } = read('city/city');
const ground = new Ground(grid,readFileSync('public/city/ground.bin').buffer);
const w=(grid.nx-1)*grid.step, h=(grid.nz-1)*grid.step;
const d=execFileSync('python3',['-c',`from PIL import Image
import sys
sys.stdout.buffer.write(Image.open('public/city/step.webp').convert('RGB').getchannel(0).tobytes())`],{maxBuffer:w*h+1024});
assert.equal(d.length,w*h);
ground.steps={w,h,d};
ground.kinds = await readPalette(new Uint8Array(readFileSync('public/city/ground_kinds.png')).buffer);
const blocks = new Blocks();
// Approximate each parked car by the same 4.4 by 1.8 m test body.
for (const [x,z,yaw] of read('cars/parking')) {
  const s=Math.sin(yaw), c=Math.cos(yaw);
  const corners=[[-.9,-2.2],[.9,-2.2],[.9,2.2],[-.9,2.2]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]);
  corners.forEach((a,i)=>blocks.add(a,corners[(i+1)%4],ground.at(x,z)+1.4));
}
export function city() {
  const cars={ground,kinds:{},wheels:{},blocks,stand:Cars.prototype.stand,some:()=>({name:'test'})};
  const traffic=new Traffic(ground,cars,roads);
  traffic.kinds.test=scene('park').traffic.kinds.test;
  traffic.draw=()=>{};
  const crowd=new Crowd(ground,blocks,wardrobe,{...walks,nodes:walks.nodes.slice()});
  crowd.group.add=()=>{};
  traffic.meet(crowd,crossings);
  crowd.traffic=traffic;
  return {traffic,crowd};
}
