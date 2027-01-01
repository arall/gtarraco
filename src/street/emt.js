import * as THREE from 'three';
import { livery } from './citaro.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// https://mou.cat/linies/bus/bus-tar-emt/21. Approximate centre positions along lanes.
// The cemetery spur is outside the connected network. Detours at Catalunya and the station.
const loop = [242,467,172,381,482,17,501,0,254,567,171,180,182,184,568,561,263,264,510,463,320,321,400,402,404,262,483,478,23,24,
  552,554,480,484,530,514,47,513,432,384,70,503,504,385,386,369,273,275,277,57,55,53,51,642,665,50,52,54,56,299,271,58,276,278,268,
  269,270,623,363,364,365,796,910,820,906,900,929,883,879,875,914,421,423,440,428,416,460,219,221,223,225,306,307,308,309,327,333,324,399,66,64,62,60,547,392,394,195,197,525];
// At Catalunya the centre door must clear the glass and bench.
const stops = [[242,16],[24,133],[554,74],[47,130],[47,-18],[503,46],[275,37.5],[268,148],[363,41],[364,120],[875,21],[219,56],[225,37],[308,36],[66,26],[547,16]];
export const stopNames=['Estació','Pilats','Sant Antoni','Pg. Torroja, 52','Pg. Torroja, 1','Cap Muralles','Catalunya','Campus Catalunya','Montoliu','Claret','Pl. Imperial Tàrraco','Rambla Nova','Rambla Nova, 64','Prim','Apodaca, 11','Pl. Carros'];
export const FRONT=-5.18, EXIT=.74, DOOR_TIME=.85;
export const dwell=stop=>stop===0 ? 18 : 7;
export const opening=b=>THREE.MathUtils.smoothstep(Math.min(b.wait,dwell(b.stop)-b.wait),0,DOOR_TIME);

// Staggered by travel time on the fitted loop, including stops and lights.
export const starts=[0,3,8];
export function service(lanes,stop=0) {
  const turns = loop.map((id,i) => lanes[id]?.turns.find(t => t.to === lanes[loop[(i+1)%loop.length]]));
  if (turns.some(t => !t)) return null;
  const calls = stops.map(([id,s]) => ({ lane: lanes[id], s: s < 0 ? lanes[id].line.l + s : s }));
  const {lane,s}=calls[stop], route=new Map(turns.map(t=>[t.from,t]));
  return { name:'emt', bus:{ turns:route,calls,stop,wait:0 }, lane,next:route.get(lane),s,
    fear:0, temper:.2, more:[], way:0, calm:0, dodges:0, warned:0, flashes:0, behind:0, alarm:0, noside:0, presses:0,
    v:0, eager:.84, steer:0, rolled:0, waits:0, stuck:0, dare:0, rush:0, yields:new Set(), holds:new Set(), past:new Set() };
}

export function approach(c,dt) {
  const b = c.bus, call = b.calls[b.stop];
  if (b.wait > 0) {
    b.wait = Math.max(b.holdDoors ? DOOR_TIME+.1 : 0,b.wait-dt);
    if (b.wait <= 0) b.stop = (b.stop+1)%b.calls.length;
    return 0;
  }
  if (c.turn || c.lane !== call.lane) return Infinity;
  const d = call.s-c.s;
  if (d < .35 && c.v < .1) b.wait = dwell(b.stop);
  return d;
}

// Approximate 12 m low-floor body, dimensions and paint estimated.
export const dimensions = { L:12, W:2.5, H:3.2, axles:[3,9], corners:{ front:[1.08,.87,-6.02], rear:[1.08,1.07,6.03] } };
export function coach(number=349) {
  const root = new THREE.Group(), body = new THREE.Group(), parts = [], red=0xcb192d, black=0x171c23, glass=0x304452, white=0xf2f2ee;
  root.add(body);
  const paint = new THREE.MeshStandardMaterial({vertexColors:true});
  function tint(g,ink) {
    const colour = new THREE.Color(ink);
    g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:g.attributes.position.count},()=>colour.toArray()).flat(),3));
    parts.push(g);
  }
  function box(x,y,z,w,h,l,ink,angle=0) {
    tint(new THREE.BoxGeometry(w,h,l).rotateZ(angle).translate(x,y,z),ink);
  }
  box(0,2.76,0,2.48,.32,11.97,black);
  box(0,1.84,5.92,2.47,1.6,.12,black);
  box(0,.4,0,2.35,.1,11.92,0x485057);
  for (const x of [-.88,.88]) {
    for (const z of [-3.5,-2.7,-1.9,-1.1,1.9,2.7,3.5]) {
      const seat=z< -2 ? 0x408ac4 : 0x93223c;
      box(x,.88,z,.55,.12,.48,seat);
      box(x,1.18,z+.22,.55,.65,.08,seat);
      box(x,1.52,z+.22,.48,.05,.06,0xbfc6cb);
    }
    for(const z of [-4.31,-.1,1.56,4.33])box(x,1.52,z,.04,2.17,.04,red);
    box(x,2.22,0,.04,.04,11.7,red);
  }
  box(-.66,1.03,-5.55,1.05,.28,.72,black);
  box(-.66,1.1,-4.65,.61,.91,.12,black);
  box(0,2.96,0,2.31,.14,11.95,white);
  for(const side of [-1,1]) {
    tint(new THREE.CylinderGeometry(.093,.093,11.93,12).rotateX(Math.PI/2).translate(side*1.15,2.936,0),white);
    box(side*1.24,2.875,0,.026,.042,11.94,black);
  }
  box(0,3.12,1,1.7,.18,4.6,0xbfc3c6);
  box(-1.2,1.06,0,.1,.23,12,red);
  box(0,.36,0,1.85,.12,11.98,red);
  for (const [z,l] of [[-4.82,2.36],[0,4.72],[4.82,2.36]]) box(-1.19,.63,z,.1,.67,l,red);
  for (const [z,l] of [[-2.22,4.44],[2.96,2.96]])box(1.2,1.06,z,.1,.23,l,red);
  for (const [z,l] of [[-4.04,.8],[-1.18,2.36],[1.92,.88],[4.04,.8]])box(1.2,.63,z,.1,.67,l,red);
  for(const z of [-5.94,5.94])box(0,.74,z,2.48,.88,.12,red);
  for (const side of [-1,1]) {
    for(let j=0;j<=8;j++)box(side*1.21,1.87,j*1.48-5.92,.08,1.53,.09,black);
    if(side<0)box(side*1.24,1.25,0,.03,.12,11.95,white);
    else for(const [z,l] of [[-2.22,4.44],[2.96,2.96]])box(1.24,1.25,z,.03,.12,l,white);
    box(side*1.32,2.43,-5.72,.45,.06,.08,black);
    box(side*1.5,2.19,-5.72,.18,.45,.23,side<0?red:black);
    for(let j=0;j<8;j++)if(side<0 || ![0,4,7].includes(j))box(side*1.244,2.24,j*1.48-5.18,.024,.046,1.43,black);
    box(side*1.08,.74,6,.18,.52,.04,0xff4332);
  }
  for(const x of [-1.19,1.19])box(x,1.86,-5.95,.12,1.56,.1,black);
  box(0,1.17,-6.015,2.43,.14,.045,black);
  box(0,.32,-6,2.42,.085,.08,black);
  for(const x of [-.55,.55]){
    box(x,1.36,-6.03,.94,.028,.035,black,.13);
    box(x-.2,1.27,-6.05,.49,.025,.025,black,.36);
  }
  for(let i=0;i<23;i++)box(-1.266,1.35+i*.049,5.38,.024,.036,.83,black);
  for(const x of [-1,1])for(const z of [-3,3]) {
    // Extend the side skirts around the tyres, leaving room for kneeling.
    box(x*.98,.72,z,.05,.77,1.28,black);
    for(let j=0;j<12;j++){
      const a=(j+.5)*Math.PI/12;
      tint(new THREE.BoxGeometry(.08,.075,.169).rotateX(Math.PI/2-a).translate(x*1.225,.51+.6*Math.sin(a),z+.6*Math.cos(a)),black);
    }
  }
  box(0,2,5.99,2.27,1.1,.04,glass);
  for(let j=0;j<6;j++) box(0,.48+j*.08,6,1.52,.04,.03,black);
  for(const z of [FRONT,EXIT,5.18]) {
    box(1.28,.36,z,.06,.08,1.45,0xffbf32);
  }
  for(const side of [-1,1])for(const z of [-4.2,-2,2,4.2])box(side*1.25,.57,z,.025,.07,.19,0xffaf31);
  body.add(new THREE.Mesh(mergeGeometries(parts.splice(0)),paint));
  for(const side of [-1,1])for(let j=0;j<8;j++){
    if(side===1&&[0,4,7].includes(j))continue;
    box(side*1.24,1.94,j*1.48-5.18,.025,1.36,1.4,glass);
  }
  box(0,1.88,-5.99,2.32,1.46,.04,glass);
  body.add(new THREE.Mesh(mergeGeometries(parts.splice(0)),new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false})));
  // Estimated inward pivot doors. Each leaf turns about its own jamb.
  const doors=[];
  for(const y of [.46,2.51])box(0,y,0,.06,.23,.71,black);
  for(const z of [-.32,.32])box(0,1.48,z,.065,2.27,.07,black);
  box(-.04,1.47,.21,.035,1.44,.035,red);
  box(0,1.47,0,.024,1.82,.57,glass);
  const leaf=mergeGeometries(parts.splice(0));
  for(const z of [FRONT,EXIT,5.18])for(const side of [-1,1]){
    const hinge=new THREE.Group(),door=new THREE.Mesh(leaf,paint);
    hinge.position.set(1.224,0,z+side*.71);door.position.z=-side*.355;
    hinge.add(door);body.add(hinge);doors.push({hinge,side});
  }
  const wheels=[];
  for(const x of [-1.1,1.1]) for(const z of [-3,3]) {
    const wheel=new THREE.Group(); wheel.position.set(x,.51,z);
    for(const [r,w,color] of [[.51,.29,black],[.32,.31,red],[.14,.33,0xe91b36]]) wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,24).rotateZ(Math.PI/2),new THREE.MeshStandardMaterial({color})));
    for(let j=0;j<8;j++)box(Math.sign(x)*.158,.215*Math.cos(j*Math.PI/4),.215*Math.sin(j*Math.PI/4),.012,.05,.05,black);
    wheel.add(new THREE.Mesh(mergeGeometries(parts.splice(0)),paint));
    root.add(wheel); wheels.push(wheel);
  }
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=64;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='#101214'; ctx.fillRect(0,0,512,64);
  ctx.font='bold 54px monospace'; ctx.fillStyle='#ffb52e'; ctx.fillText('21  ESTACIÓ',25,52);
  const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.25,.32),new THREE.MeshBasicMaterial({map}));
  sign.position.set(0,2.73,6); body.add(sign);
  livery(body,number);
  const brakes=new THREE.MeshBasicMaterial({color:0xff2727});
  for(const x of [-1.08,1.08]){
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.16,.17,.05),brakes);lamp.position.set(x,.87,6.01);body.add(lamp);
  }
  root.traverse(o=>{if(o.isMesh) o.castShadow=o.receiveShadow=true;});
  return { root, body, draw(c) {
    root.position.set(c.x,c.y,c.z); root.rotation.set(c.pitch,c.yaw,c.roll,'YXZ');
    const open=opening(c.bus);
    body.rotation.x=.004*(c.acceleration??0);
    body.rotation.z=-.028*open+THREE.MathUtils.clamp(c.steer*c.v*c.v*.001,-.025,.025);
    body.position.y=-.045*open;
    brakes.color.setHex(c.acceleration<-.35 || c.v<.1 ? 0xff3322 : 0x851f1a);
    for(const {hinge,side} of doors)hinge.rotation.y=side*open*Math.PI/2;
    for(const w of wheels) w.rotation.set(-c.rolled/.51,w.position.z<0?c.steer:0,0,'YXZ');
    // The city disables automatic world matrices. Doors must follow the bus
    // even on a call where all seats are empty.
    root.updateMatrixWorld(true);
  }};
}
