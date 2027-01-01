import * as THREE from 'three';
import { FRONT, EXIT } from './emt.js';

// Coordinates in the sprung body, shared by the street and the EMT workshop.
export const seats=[[-.86,-1.1],[.86,-1.9],[-.86,-2.7],[.86,-1.1]];
const FLOOR=.45, STEP=1.25, smooth=THREE.MathUtils.smoothstep;
const facing=new THREE.Quaternion(), rotation=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0);
const point=new THREE.Vector3();

// A path is timed by distance. The first and last half metre at a seat are
// reserved for turning and bending the knees. x is positive to the right.
export function transfer(seat,edge,boarding) {
  const [x,z]=seats[seat], door=boarding?FRONT:EXIT;
  const path=[[edge,door],[STEP+.32,door],[STEP-.25,door],[0,door],[0,z],[x,z]];
  if (!boarding) path.reverse();
  const legs=[];
  let time=boarding?0:.55;
  for(let i=1;i<path.length;i++) {
    const [x0,z0]=path[i-1], dx=path[i][0]-x0,dz=path[i][1]-z0;
    const speed=Math.abs(x0-STEP)<.4 && Math.abs(path[i][0]-STEP)<.4 ? .95 : 1.55;
    const end=time+Math.hypot(dx,dz)/speed;
    legs.push({x0,z0,dx,dz,speed,start:time,end,yaw:Math.atan2(-dx,-dz)});
    time=end;
  }
  return {legs,duration:time+(boarding ? .55 : 0),boarding,seat,door};
}

export function sample(path,t) {
  const {legs,boarding,duration}=path;
  const leg=legs.find(l=>t<l.end) ?? legs.at(-1);
  const f=THREE.MathUtils.clamp((t-leg.start)/(leg.end-leg.start),0,1);
  const sit=boarding?smooth(t,duration-.55,duration):1-smooth(t,0,.55);
  return {x:leg.x0+f*leg.dx,z:leg.z0+f*leg.dz,yaw:leg.yaw*(1-sit),speed:sit?0:leg.speed,sit};
}

// Blend with the existing street sitting pose, keeping the feet on the bus floor.
function pose(w,sit,speed,dt) {
  if (!sit) { w.move(speed,dt); return; }
  if (sit===1) { w.sit(.49,.5,dt); return; }
  w.move(0,dt);
  const bones=w.skeleton.bones;
  const cache=w.busPose ??= bones.map(b=>b.quaternion.clone());
  bones.forEach((b,i)=>cache[i].copy(b.quaternion));
  const hip=w.bones.pelvis.position.clone();
  w.sit(.49,.5,0);
  bones.forEach((b,i)=>b.quaternion.slerp(cache[i],1-sit));
  w.bones.pelvis.position.lerp(hip,1-sit);
  w.settle?.(sit);
}

export function aboard(w,body,local,ground,dt) {
  const {x,z,yaw,speed,sit}=local;
  const g=w.group;
  point.set(x,FLOOR,z).applyMatrix4(body.matrixWorld);
  const street=smooth(x,STEP-.25,STEP+.32);
  if (street) point.y=THREE.MathUtils.lerp(point.y,ground.top(point.x,point.z),street);
  g.position.copy(point);
  body.getWorldQuaternion(rotation);
  rotation.multiply(facing.setFromAxisAngle(up,yaw));
  if (sit===1 || dt===0) g.quaternion.copy(rotation);
  else g.quaternion.slerp(rotation,1-Math.exp(-dt*15));
  pose(w,sit,speed,dt);
  if (street>0 && street<1) {
    const lift=Math.sin(street*Math.PI)*.48;
    w.bones.rThigh.rotation.x-=lift; w.bones.rShin.rotation.x+=lift;
  }
}
