import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { coach, approach } from '../src/street/emt.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { loadPeople } from '../src/street/walker.js';
import { Extras } from '../src/play/extras.js';
import { Blocks } from '../src/engine/blocks.js';
import { Crowd } from '../src/street/crowd.js';
import { Riders } from '../src/street/riders.js';

const $=s=>document.querySelector(s), canvas=$('canvas'), slider=$('input');
const renderer=new T.WebGLRenderer({canvas,antialias:true});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,2,.04,120);
const orbit=new OrbitControls(camera,canvas);
function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();}
resize(); window.onresize=resize;
renderer.setClearColor(0xdfe8ed);
const light=new T.DirectionalLight(0xfff6ed,2.1);light.position.set(4,8,-4);
scene.add(light,new T.HemisphereLight(0xffffff,0x93999d,2));
const [wardrobe]=await Promise.all([loadPeople(false),loadFolk(renderer)]);
const ground={at:()=>0,top:x=>x>2 ? .12 : 0};
const nodes=[[3,-24],[3,12],[3,-55],[3,-28]], edges=[[0,1,1,.6],[2,3,1,.6]];
const crowd=new Crowd(ground,new Blocks(),wardrobe,{nodes,edges});
for (const e of crowd.edges) e.zones=[];
crowd.routines={list:[],ids:new Set()};
const extras=new Extras(crowd), model=coach();
scene.add(model.root,crowd.group,throng());
function box(x,y,z,w,h,l,ink) {
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,l),new T.MeshStandardMaterial({color:ink}));
  mesh.position.set(x,y,z);scene.add(mesh);
}
box(0,-.06,-20,120,.12,130,0x747d85);
box(6,.06,-20,8,.12,130,0xbcc2c2);
for(let z=-60;z<32;z+=6)box(-2,.006,z,.13,.012,2.6,0xf5efde);
const calls=[0,40].map(s=>({s,lane:{i:0,k:'residential'}}));
const car={x:0,y:0,yaw:0,roll:0,pitch:0,steer:0,rolled:0,bus:{calls,turns:new Map(),model}};
const traffic={time:0,all:[car],pose(c){c.z=-c.s;}};
const riders=new Riders(crowd,traffic,extras), trip=riders.trips[0];
riders.platforms(scene);
const others=[.27,.74].map(seed=>{
  const who=crowd.meet(3,-11,seed); crowd.routines.ids.add(who.id);
  return {...trip,who};
});
const queue=new URLSearchParams(location.search).has('queue');
if (queue) {
  riders.trips=[trip,...others];
  $('#queue').textContent='Un viajero'; $('#queue').href='riders.html';
} else riders.trips=[trip];
const dt=.05;
let tick,playing=true,carry=0,last=performance.now();
function reset(){
  Object.assign(car.bus,{wait:0,stop:0,previousStop:null,moving:null,holdDoors:false,visiting:false});
  Object.assign(car,{s:-24,z:24,lane:calls[0].lane,v:6});
  trip.from.queue.length=0;
  for(const r of riders.trips) Object.assign(r,{phase:'away',seat:null,car:null});
  trip.approach=[{x:3,z:-11},trip.from.front];
  if (queue) for(const [i,r] of riders.trips.entries()) {
    r.approach=[{x:3,z:-6.7-i*1.35},trip.from.front];
    riders.prepare(r,false);
  }
  riders.lastVisit.clear(); tick=0; traffic.time=0;
}
function step(visual=true){
  const b=car.bus, call=calls[b.stop];
  if (!b.wait && call.s>=car.s) {
    car.lane=call.lane;
    const d=call.s-car.s;
    car.v=Math.min(7,car.v+2*dt,Math.sqrt(4*d));
    car.s+=Math.min(d,car.v*dt);
    if (call.s-car.s<.01) {car.s=call.s;car.v=0;}
  } else if (!b.wait && call.s<car.s) {
    car.v=Math.min(7,car.v+1.4*dt); car.s+=car.v*dt;
  }
  approach(car,dt); car.z=-car.s; car.rolled=car.s+24;
  tick++; traffic.time=tick*dt;
  if (visual) model.draw(car);
  riders.update(dt,visual?camera:null);
}
const labels={approach:'Camina a la parada',waiting:'Espera',boarding:'Sube',riding:'Viaja sentado',leaving:'Baja',walk:'Continúa a pie',done:'Ha llegado',away:'Fin'};
function view(interior=false){
  orbit.target.set(0,1.5,car.z); camera.position.set(13,4,car.z-12);
  if (interior) {camera.position.set(.24,2.03,car.z+1.8);orbit.target.set(-.52,1.51,car.z-1.7);}
  orbit.update();
}
function seek(t,inside=false){
  const frames=Math.max(1,Math.round(t/dt));
  reset();
  for(let i=0;i<frames;i++)step(false);
  view(inside); model.draw(car); riders.draw(0,camera);
  playing=false; carry=0; draw();
}
function draw(){
  slider.value=traffic.time; $('output').value=traffic.time.toFixed(1).replace('.',',')+' s';
  $('#state').textContent=`21 · Vecino ${trip.who.id} · ${labels[trip.phase]}`;
  if(queue) $('#state').textContent+=` · En cola: ${trip.from.queue.length}`;
  $('#run').textContent=playing?'Pausa':'Seguir';
  for(const button of document.querySelectorAll('#steps button')) button.classList.toggle('on',button.dataset.phase===trip.phase);
  orbit.update();renderer.render(scene,camera);
}
function frame(now){
  if(playing){
    carry+=Math.min(.1,(now-last)/1000)*+$('select').value;
    const z=car.z;
    while(carry>=dt){if(tick*dt>=+slider.max)reset();step();carry-=dt;}
    camera.position.z+=car.z-z;orbit.target.z+=car.z-z;
  }
  last=now;draw();requestAnimationFrame(frame);
}
slider.oninput=()=>seek(+slider.value);
$('#run').onclick=()=>{playing=!playing;};
reset();view();
const stages=[];
for(let i=0;i<1600;i++) {
  step(false);
  if (trip.phase!=='away' && trip.phase!==stages.at(-1)?.phase) stages.push({phase:trip.phase,t:traffic.time});
  if (riders.trips.every(r=>r.phase==='done' || r.phase==='away')) break;
}
slider.max=traffic.time+2;
for(const {phase,t} of stages) {
  const b=document.createElement('button');b.textContent=labels[phase];b.dataset.phase=phase;
  b.onclick=()=>seek(t+({boarding:1.25,leaving:3.1,riding:1}[phase]??.1),phase==='riding');
  $('#steps').append(b);
}
$('#loading').remove();
window.workshop={trip,car,riders,seek,stages,model,view,camera};
const query=new URLSearchParams(location.search);
seek(+(query.get('t')||0),query.has('inside')); playing=!query.has('t');
requestAnimationFrame(frame);
