// Distances along the fitted lane, positive offsets to the driver's right.
// The 3.2 m lane width is the estimate in scripts/street/roads.py.
const WIDTH = 3.2, SCAN = .2;
// Seconds stood without a way past, and seconds for which Traffic.change and Traffic.round may then try.
const PATIENT = 8, YIELDS = 15;

function shifted(line, pass, s, out) {
  line.at(s,out);
  const t = Math.max(0,Math.min(1,(s-pass.start)/pass.ramp,(pass.end-s)/pass.ramp));
  return line.aside(s,pass.offset*t*t*(3-2*t),out);
}

// Only borrow an adjoining lane where the two fitted lines actually run together.
function alongside(lane,p) {
  if (!lane) return false;
  const points = lane.p;
  for (let i=1;i<points.length;i++) {
    const [x,z] = points[i-1], dx = points[i][0]-x, dz = points[i][1]-z;
    const t = Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1)));
    if ((x+t*dx-p.x)**2+(z+t*dz-p.z)**2 < 1.2**2) return true;
  }
  return false;
}

// Sweep the body on the same two axle samples used by Traffic.pose. A bend
// can bring a corner much closer than the centre-line offset suggests.
function clears(line,plan,k,o) {
  const a={}, b={}, cos=Math.cos(o.yaw), sin=Math.sin(o.yaw);
  const f=k.L/2-k.axles[0], r=k.L/2-k.axles[1], mid=-r/(f-r);
  for (let s=plan.start;s<=plan.end;s+=.5) {
    shifted(line,plan,s+f,a); shifted(line,plan,s+r,b);
    const x=b.x+(a.x-b.x)*mid-o.x, z=b.z+(a.z-b.z)*mid-o.z;
    const yaw=Math.atan2(b.x-a.x,b.z-a.z)-o.yaw;
    const along=Math.abs(Math.cos(yaw)), across=Math.abs(Math.sin(yaw));
    if (Math.abs(x*sin+z*cos)<o.long+k.L/2*along+k.W/2*across+.1 &&
        Math.abs(x*cos-z*sin)<o.wide+k.W/2*along+k.L/2*across+.15) return false;
  }
  return true;
}

function fits(traffic,c,plan,k) {
  const {lane} = c, {ground,cars} = traffic;
  const side = (plan.offset<0 ? lane.left ?? lane.over : lane.right)?.lane;
  const p = {}, a = {}, b = {};
  for (let s=plan.start;s<=plan.end;s+=1) {
    shifted(lane.line,plan,s,p);
    lane.line.at(s-.8,a); lane.line.at(s+.8,b);
    const dx = (b.x-a.x)/1.6, dz = (b.z-a.z)/1.6;
    const offset = Math.hypot(p.x-(a.x+b.x)/2,p.z-(a.z+b.z)/2);
    if (offset+k.W/2 > WIDTH/2 && !alongside(side,{ x:p.x-dz*Math.sign(plan.offset)*(WIDTH-offset), z:p.z+dx*Math.sign(plan.offset)*(WIDTH-offset) })) return false;
    if (ground?.at && ground.top) {
      const y = ground.at(p.x,p.z);
      if (cars.blocks?.push({x:p.x,z:p.z},k.W/2+.08,y)) return false;
      for (const w of [-k.W/2,0,k.W/2]) {
        const x = p.x-dz*w, z = p.z+dx*w;
        if (ground.top(x,z)-ground.at(x,z) > .045) return false;
      }
    }
  }
  return true;
}

// Constant-speed prediction for other traffic. Check the whole time the car
// would occupy the other lane, including the way back and a driver's margin.
function conflict(traffic,c,plan,k,others,people,target) {
  const {lane} = c, path = [];
  const buffer = 1.2 + (1-c.eager)*3;
  const speed = Math.max(3,Math.min(plan.speed,c.v+2));
  for (let s=c.s;s<=plan.end;s+=1) path.push(shifted(lane.line,plan,s,{}));
  function blocks(o,long,wide) {
    if (o===c || o===target || long<0) return false;
    const dx = -Math.sin(o.yaw), dz = -Math.cos(o.yaw), v = o.v || 0;
    const range = path.length*(1+Math.abs(v)/speed)+long+5;
    if (Math.abs(o.x-c.x)>range || Math.abs(o.z-c.z)>range) return false;
    for (let i=0;i<path.length;i++) {
      const time = i/speed, p=path[i];
      const x = p.x-o.x, z = p.z-o.z;
      if (Math.abs(x*dz-z*dx) > wide+k.W/2+.45) continue;
      const along = x*dx+z*dz;
      if (Math.abs(along-v*time) < long+k.L/2+1+Math.abs(v)*Math.min(time,buffer)) return true;
    }
    return false;
  }
  for (const o of traffic.all) if (o.lane) {
    const size = traffic.kinds[o.name].k;
    if (blocks(o,size.L/2,size.W/2)) return true;
  }
  for (const o of others) if (blocks(o,o.long,o.wide)) return true;
  for (const o of people) if (blocks(o,.35,.35)) return true;
  return false;
}

function tryPath(traffic,c,k,plan,others,people,target) {
  const {lane} = c;
  let reason;
  if (Math.abs(plan.offset)+k.W/2>WIDTH*1.5 || (Math.abs(plan.offset)+k.W/2>WIDTH/2 && !(plan.offset<0?lane.left ?? lane.over:lane.right))) reason='edge';
  else if (plan.end+k.L/2>lane.line.l-lane.hold ||
      (lane.stop && lane.stop[0]<plan.end+3) || lane.cross.some(q=>q.s>=c.s-3 && q.s<plan.end+3)) reason='junction';
  else if (target.long>=1.2 && !clears(lane.line,plan,k,target)) reason='clearance';
  else if (conflict(traffic,c,plan,k,others,people,target)) reason='traffic';
  else if (!fits(traffic,c,plan,k)) reason='edge';
  if (!reason) {
    const {start,end,ramp,offset}=plan, w=c.way-c.s;
    c.path=[[w+start,0],[w+start+ramp,offset],[w+end-ramp,offset],[w+end,0]];
    c.path.pass=plan; c.waitAt=null; return true;
  }
  if (traffic.debugPassing) {
    const points=[];
    for(let s=c.s;s<=Math.min(lane.line.l,plan.end);s+=.5) {
      const {x,z}=shifted(lane.line,plan,s,{}); points.push([x,z]);
    }
    c.trials.push({reason,points});
  }
  return false;
}

// Keep the car in the passing lane until its rear has cleared the bike.
// Player records are rebuilt every frame. Follow the bike by proximity.
function checkReturn(traffic,c,k,others,people) {
  const plan=c.path.pass, bike=plan.bike;
  const o=others.find(o=>o.long>.6 && o.long<1.2 && Math.hypot(o.x-bike.x,o.z-bike.z)<5);
  if (!o) { plan.fallBack=false; return; }
  plan.bike=o;
  const {line}=c.lane, a=line.at(c.s-1,{}), b=line.at(c.s+1,{});
  const dx=(b.x-a.x)/2, dz=(b.z-a.z)/2;
  const gap=(o.x-c.x)*dx+(o.z-c.z)*dz;
  const room=o.long+k.L/2+1;
  const left=plan.end-plan.ramp-c.s;
  if (plan.fallBack) {
    plan.followSpeed=gap<room+2 ? 0 : Math.max(0,o.v);
    return;
  }
  if (gap < -room || gap>room+10 || left>12 || left<k.L/2) return;
  const relative=plan.speed+o.v*(Math.sin(o.yaw)*dx+Math.cos(o.yaw)*dz);
  if (relative>0 && relative*left/plan.speed>=gap+room) return;
  const longer={...plan,end:plan.end+8};
  if (relative>1 && tryPath(traffic,c,k,longer,others,people,o)) return;
  // If the extension would cross a junction or meet someone, fall back
  // behind the bicycle while there is still room to brake on the parallel leg.
  plan.fallBack=true;
  plan.followSpeed=0;
}

/** Try a lateral manoeuvre a few times a second. The ordinary brakes and
 * junction rules still run every frame on the chosen curve. */
export function passing(traffic,c,k,others,people) {
  const {lane} = c;
  if (c.bus || c.turn || c.chase || c.fear>0 || c.gives || lane.k==='round' || c.s<2 || (c.path && !c.path.pass)) {
    c.waitAt=null; c.considered=false; return;
  }
  const pass=c.path?.pass;
  if (pass?.bike && c.s+k.L/2>=pass.start) {
    checkReturn(traffic,c,k,others,people);
    return;
  }
  if (!pass && c.stuck>PATIENT) c.roundUntil=traffic.time+YIELDS;
  if (!pass && c.roundUntil>traffic.time) { c.waitAt=null; c.considered=false; return; }
  if (traffic.time<c.scanAt) return;
  const distant=traffic.near.length && Math.hypot(c.x-traffic.where.x,c.z-traffic.where.z)>95;
  c.scanAt=traffic.time+(distant ? .65 : SCAN); c.waitAt=null;
  if (traffic.debugPassing) c.trials=[];
  if (pass) {
    // Reconsider while the axles are still on the centre line.
    if (c.s+k.L/2>=pass.start) return;
    c.path=null;
  }
  const dx=-Math.sin(c.yaw), dz=-Math.cos(c.yaw);
  const along = o=>(o.x-c.x)*dx+(o.z-c.z)*dz;
  const across = o=>(o.z-c.z)*dx-(o.x-c.x)*dz;
  let target, gap=32, offset, otherSide, speed, length, bike=false, blocked=false;
  for (const o of others) {
    if (o.long<.6 || Math.abs(o.x-c.x)>36 || Math.abs(o.z-c.z)>36) continue;
    const cycle=o.long<1.2, d=along(o), side=across(o);
    const cos=Math.cos(o.yaw-c.yaw), sin=Math.sin(o.yaw-c.yaw);
    if (d<=0 || d>=gap || c.s+d>lane.line.l || (Math.abs(o.v)>.25 && (!cycle || cos<.97 || o.v<0))) continue;
    const wide=Math.abs(cos)*o.wide+Math.abs(sin)*o.long;
    if (Math.abs(side)>wide+k.W/2+(cycle?1.5:.14)) continue;
    const centre=lane.line.at(c.s+d,{});
    if (Math.abs(across(centre))>.25) {
      if (cycle) continue;
      const near=lane.line.beside(o.x,o.z);
      if (Math.abs(near.off)>wide+k.W/2+.14 || near.s<c.s || near.s-c.s>gap) continue;
      target=o; gap=near.s-c.s; length=o.long; speed=0; bike=false; blocked=false;
      offset=near.off+(near.off>=0?-1:1)*(k.W/2+o.wide+.55);
      otherSide=2*near.off-offset;
      continue;
    }
    const margin=cycle?1.65:.46+(1-c.eager)*.5;
    target=o; bike=cycle; gap=d; speed=Math.max(0,o.v*cos);
    length=Math.abs(cos)*o.long+Math.abs(sin)*o.wide;
    const clearance=k.W/2+wide+margin;
    offset=side+(cycle || side>=0?-clearance:clearance);
    otherSide=2*side-offset;
    const left=lane.left || lane.over ? 1.5:.5, right=lane.right?1.5:.5;
    blocked=!cycle && side-wide+WIDTH*left<k.W && WIDTH*right-side-wide<k.W;
  }
  if (!blocked) c.closure=null;
  c.considered=!!target;
  if (!target) return;
  // Confirm the same stationary obstruction over successive scans. Object
  // identities change each frame when the player gets out of a car.
  if (blocked) {
    if (!c.closure || Math.abs(c.closure.s-c.s-gap)>.5) c.closure={s:c.s+gap,since:traffic.time};
    if (traffic.time-c.closure.since>1) lane.closedUntil=traffic.time+5;
    return;
  }
  const cruise=Math.min(lane.v*c.eager,bike?10:8);
  if (speed>=cruise-2 || (bike && c.v<speed+1)) return;
  const room=k.L/2+length+.65;
  for (const side of bike ? [offset] : [offset,otherSide]) {
    const ramp=Math.max(7,Math.sqrt(60*Math.abs(side)));
    const start=c.s+Math.max(1.7,gap-room-ramp-1);
    const end=c.s+(gap+room+2)*cruise/(cruise-speed)+ramp+2;
    if (gap<room+ramp*.7 || end-start<2*ramp) continue;
    if (tryPath(traffic,c,k,{start,end,ramp,offset:side,speed:cruise,bike:bike?target:null},others,people,target)) return;
  }
  if (!bike) c.waitAt=c.s+gap-room-Math.max(7,Math.sqrt(60*Math.abs(offset)))-2;
}
