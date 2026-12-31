import { chance } from './cars.js';
import { FRONT, EXIT, opening, stopNames } from './emt.js';
import { aboard, seats, transfer, sample } from './boarding.js';
import { walkFrom } from './routines.js';
import { commutes } from './commutes.js';
import { signs } from './platforms.js';

// The bus stops in lane. Find the projection of each door on an unobstructed
// footway on the right. Keep these attachments private to the trip: they must
// not become new shortcuts or change the numbering of the pedestrian graph.
function platform(crowd,c,door,nearby) {
  const cos=Math.cos(c.yaw), sin=Math.sin(c.yaw);
  const x=c.x+sin*door, z=c.z+cos*door;
  let best=null;
  for (const e of nearby) {
    const a=crowd.nodes[e.a], b=crowd.nodes[e.b];
    const dx=b[0]-a[0], dz=b[1]-a[1], den=dx*sin+dz*cos;
    if (Math.abs(den)<.6*e.l) continue;
    const t=((x-a[0])*sin+(z-a[1])*cos)/den;
    if (t<0 || t>1 || e.zones.some(q=>q.t0-1<t*e.l && q.t1+1>t*e.l)) continue;
    const px=a[0]+dx*t,pz=a[1]+dz*t,edge=(px-x)*cos-(pz-z)*sin;
    if (edge<2.3 || edge>15 || (best && best.way<=edge)) continue;
    // On a broad pavement the way runs far from the kerb: one waits this side of it, on the first ground for walkers, and `way` tells how far off the path is.
    const {kinds}=crowd.ground; let wait=2.3;
    if (kinds) while (wait<edge && !(kinds.walks(x+cos*wait,z-sin*wait) && kinds.walks(x+cos*(wait-.4),z-sin*(wait-.4)))) wait+=.2;
    wait=Math.min(edge,Math.max(wait,Math.min(edge,3))); const far=edge-wait;
    const p={x:px-cos*far,z:pz+sin*far,edge:wait,way:edge,e,t};
    if (accessible(crowd,c,p,door)) best=p;
  }
  return best;
}

function accessible({blocks,ground},c,p,door) {
  const cos=Math.cos(c.yaw), sin=Math.sin(c.yaw);
  const x=c.x+sin*door, z=c.z+cos*door;
  if (Math.hypot(x+cos*p.edge-p.x,z-sin*p.edge-p.z)>.6) return false;
  for (let d=1.45;d<=p.way+.25;d+=.25) {
    const q={x:x+cos*d,z:z-sin*d}, y=ground.top(q.x,q.z);
    if (Math.abs(y-c.y+door*Math.sin(c.pitch))>.45 || ground.bed?.(q.x,q.z) || blocks.push(q,.29,y)) return false;
  }
  return true;
}

const REACH=17;
export function stopsFor(crowd,traffic,bus) {
  // Only index cells containing a stop. Both doors and the broadest pavement fit within REACH metres.
  const cells=new Map(), key=(x,z)=>Math.floor(x/24)*4096+Math.floor(z/24);
  const calls=bus.bus.calls.map(({lane,s})=>{
    if (lane.i!==0 || lane.k==='round') return null;
    const c={...bus,lane,s,turn:null,next:bus.bus.turns.get(lane),more:[]};
    traffic.pose(c,1);
    cells.set(key(c.x,c.z),[]);
    return c;
  });
  for (const e of crowd.edges) {
    if (e.high || e.original || e.l<1) continue;
    const a=crowd.nodes[e.a], b=crowd.nodes[e.b];
    for(let i=Math.floor((Math.min(a[0],b[0])-REACH)/24);i<=Math.floor((Math.max(a[0],b[0])+REACH)/24);i++)
      for(let j=Math.floor((Math.min(a[1],b[1])-REACH)/24);j<=Math.floor((Math.max(a[1],b[1])+REACH)/24);j++)
        cells.get(i*4096+j)?.push(e);
  }
  return calls.map((c,index)=>{
    if (!c) return null;
    const nearby=cells.get(key(c.x,c.z));
    const front=platform(crowd,c,FRONT,nearby), exit=platform(crowd,c,EXIT,nearby);
    return front && exit ? {index,name:stopNames[index],front,exit,yaw:c.yaw+Math.PI/2,queue:[]} : null;
  });
}

// Both ends of the trip follow actual pavement edges. Prefer a destination
// near a business, otherwise use a reachable neighbourhood pavement.
function walk(crowd,p,places) {
  const {e,t}=p;
  const ends=t<.5?[e.a,e.b]:[e.b,e.a];
  for (const n of ends) {
    const [x,z]=crowd.nodes[n];
    const end=n===e.a?0:e.l;
    if (e.zones.some(q=>q.t1>=Math.min(end,t*e.l) && q.t0<=Math.max(end,t*e.l))) continue;
    const [u,v]=crowd.nodes[e.a], [i,j]=crowd.nodes[e.b], on={x:u+(i-u)*t,z:v+(j-v)*t};   // from the kerb to the way
    const points=p.way>p.edge ? [p,on,{x,z}] : [p,{x,z}], first=points.length;
    let goal=n;
    const route=walkFrom(crowd,n,(j,d)=>{
      if (places ? !places.has(j) : d+Math.abs(end-t*e.l)<14) return false;
      goal=j; return true;
    },places?135:35,e);
    if (route) {
      let at=n;
      for (const leg of route) {
        // Only use contiguous pavement for the passenger walks.
        if (leg.cross) { points.length=first; goal=n; break; }
        at=leg.a+leg.b-at;
        const [x,z]=crowd.nodes[at]; points.push({x,z});
      }
    }
    if (distance(points)>4 && clearWalk(crowd,points)) return {points,goal,place:places?.get(goal)};
  }
  return null;
}

function clearWalk({blocks,ground},points) {
  for (let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*2)||1;
    for(let j=0;j<=n;j++) {
      const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
      if (ground.bed?.(x,z) || blocks.push({x,z},.24,ground.at(x,z))) return false;
    }
  }
  return true;
}

function pointAlong(points,metres) {
  for (let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
    if (metres<=l || i===points.length-1) {
      const f=Math.min(1,metres/(l||1));
      return {x:a.x+dx*f,z:a.z+dz*f,yaw:Math.atan2(-dx,-dz),done:i===points.length-1 && f===1};
    }
    metres-=l;
  }
}

const distance=points=>points.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-points[i].x,p.z-points[i].z),0);

// A small set of trips per circuit. Riders keep their card between the two
// walks and the ride. Their bodies come from Extras only within sight.
export class Riders {
  constructor(crowd,traffic,extras,buses=traffic.all.filter(c=>c.bus)) {
    this.crowd=crowd; this.traffic=traffic; this.extras=extras;
    this.buses=buses; this.trips=[]; this.lastVisit=new Map(); this.workers=[];
    if (!buses.length) return;
    this.stops=stopsFor(crowd,traffic,buses[0]);
    const places=new Map(crowd.routines.list.map(r=>[r.work,r.place]));
    for (const stop of this.stops) if (stop) {
      stop.inbound=walk(crowd,stop.front);
      stop.outbound=walk(crowd,stop.exit,places);
    }
    this.valid=this.stops.filter(s=>s?.inbound && s.outbound);
    if (this.valid.length<2) return;
    for (const [i,from] of this.valid.entries()) {
      const to=this.valid[(i+(this.valid.length>2?2:1))%this.valid.length];
      const approach=from.inbound.points.slice().reverse();
      const home=approach[0], who=crowd.meet(home.x,home.z,chance(from.index,21));
      crowd.routines.ids.add(who.id);
      who.schedule={job:'passenger',line:21,home:from.inbound.goal,work:to.outbound.goal,
        place:to.outbound.place?.id,from:from.index,to:to.index};
      this.trips.push({who,from,to,approach,walk:to.outbound.points,phase:'away',seat:null,car:null});
    }
  }

  shifts() {
    if (this.workers.length || !this.trips.length) return;
    this.workers=commutes(this,clearWalk);
    this.trips.unshift(...this.workers);
  }

  platforms(group) {
    if (!this.valid?.length) return;
    signs(this.valid,this.crowd,group);
  }

  // A passenger is already at the kerb for buses starting at their stop.
  prepare(trip,initial) {
    trip.phase='approach'; trip.length=distance(trip.approach); trip.metres=0; trip.waiting=false;
    if (initial) {
      const rank=trip.from.queue.push(trip)-1;
      trip.metres=Math.max(0,trip.length-rank*.95);
      if (!rank) trip.phase='waiting';
    }
    trip.position=pointAlong(trip.approach,trip.metres);
  }

  begin(c,trip,boarding) {
    const b=c.bus;
    if (b.moving || Math.abs(c.v)>.01 || opening(b)<1 || b.wait<.9) return false;
    if (boarding ? trip.phase!=='waiting' || trip.from.index!==b.stop : trip.phase!=='riding' || trip.to?.index!==b.stop || trip.car!==c) return false;
    const platform=boarding?trip.from.front:trip.to.exit;
    if (!accessible(this.crowd,c,platform,boarding?FRONT:EXIT)) return false;
    if (boarding) {
      if (trip.from.queue[0]!==trip) return false;
      const seat=seats.findIndex((_,i)=>!this.trips.some(o=>o.car===c && o.seat===i));
      if (seat<0) return false;
      trip.from.queue.shift();
      trip.seat=seat; trip.car=c;
    }
    trip.phase=boarding?'boarding':'leaving'; trip.elapsed=0;
    trip.path=transfer(trip.seat,platform.edge,boarding);
    b.moving=trip; b.holdDoors=true;
    return true;
  }

  update(dt,camera) {
    if (!this.trips.length) return;
    for (const worker of this.workers) worker.depart(this,this.crowd.routines.time);
    for (const c of this.buses) {
      const b=c.bus;
      if (b.previousStop===b.stop) continue;
      const r=this.trips.find(o=>!o.shift && o.from.index===b.stop && o.phase==='away');
      const call=b.calls[b.stop];
      if (r) this.prepare(r,b.previousStop==null && c.lane===call.lane && Math.abs(c.s-call.s)<.35 && !c.v);
      b.previousStop=b.stop;
    }
    for (const r of this.trips) {
      if (r.phase==='approach' || r.phase==='walk') {
        const inbound=r.phase==='approach', path=inbound?r.approach:r.walk;
        let next=r.metres+r.who.look.pace*dt;
        if (inbound && r.length-next<=3.2) {
          // Join in arrival order. Keep each gap on the validated approach,
          // even when it turns a corner. Let the leader step clear first.
          const q=r.from.queue;
          if (!q.includes(r)) q.push(r);
          const rank=q.indexOf(r), ahead=q[rank-1];
          const leaving=this.buses.some(c=>c.bus.moving?.phase==='boarding' && c.bus.moving.from===r.from && c.bus.moving.elapsed<.65);
          const gap=ahead ? Math.max(rank*.95,ahead.length-ahead.metres+.95) : leaving ? .95 : 0;
          if (gap) next=Math.max(r.metres,Math.min(next,r.length-gap));
          if (next===r.metres && gap) { r.waiting=true; r.position.yaw=r.from.yaw; continue; }
        }
        const position=pointAlong(path,next);
        const {ground,blocks}=this.crowd;
        const blocked=blocks.push({x:position.x,z:position.z},.24,ground.at(position.x,position.z));
        if (blocked) { r.waiting=true; continue; }
        r.waiting=false; r.metres=next; r.position=position;
        if (r.position.done || (inbound && next>=r.length)) r.phase=inbound?'waiting':'arrived';
      }
      if (r.phase==='waiting') r.position.yaw=r.from.yaw;
    }
    for (const c of this.buses) this.exchange(c,dt);
    for (const r of this.trips) {
      if (r.phase==='arrived') {
        r.finished=this.traffic.time; r.phase='done';
        if (r.shift) r.arrive(this.crowd.routines.time);
      }
      if (r.phase==='done' && this.traffic.time-r.finished>6 && (!r.actor || !camera || !inView(camera,r.position))) r.phase='away';
    }
    if (this.extras && camera) this.draw(dt,camera);
  }

  hold(stop,arrival) {
    const gap=arrival-(this.lastVisit.get(stop) ?? -Infinity);
    return stop===0 ? Math.min(40,Math.max(0,540-gap)) : 0;
  }

  exchange(c,dt) {
    const b=c.bus;
    if (b.wait<=0) { b.visiting=false; return; }
    if (!b.visiting) {
      b.visiting=true;
      // A short hold at the terminus helps separate late buses without
      // indefinitely blocking the lane. Keep the doors open during the hold.
      b.holdUntil=this.traffic.time+this.hold(b.stop,this.traffic.time);
      this.lastVisit.set(b.stop,this.traffic.time);
    }
    if (b.moving) {
      const r=b.moving;
      r.elapsed+=dt;
      if (r.elapsed>=r.path.duration) {
        if (r.phase==='boarding') r.phase='riding';
        else { r.phase='walk'; r.car=null; r.seat=null; r.metres=0; r.position=pointAlong(r.walk,0); }
        b.moving=null;
      }
    }
    if (!b.moving && opening(b)===1) {
      const out=this.trips.find(r=>r.car===c && r.phase==='riding' && r.to?.index===b.stop);
      const into=this.stops[b.stop]?.queue[0];
      if (out) this.begin(c,out,false);
      else if (into?.phase==='waiting') this.begin(c,into,true);
    }
    b.holdDoors=!!b.moving || this.traffic.time<b.holdUntil;
  }

  draw(dt,camera) {
    const drawn=[];
    for (const r of this.trips) {
      const riding=r.seat!=null, p=r.car ?? r.position;
      const d=r.phase==='away'?Infinity:Math.hypot(camera.position.x-p.x,camera.position.z-p.z);
      if (!r.player && d>85) {
        if (r.actor) {
          r.actor.walker.group.rotation.set(0,0,0);
          this.extras.free(r.actor); r.actor=null;
        }
        continue;
      }
      if (!r.actor && d<65) r.actor=this.extras.get(r.who.look,r.who);
      if (!r.actor) continue;
      const w=r.actor.walker, g=w.group;
      if (!r.player) w.detail(d>16,d<30,d);
      if (riding) {
        const body=r.car.bus.model.body;
        body.updateWorldMatrix(true,false);
        const [x,z]=seats[r.seat];
        const local=r.phase==='riding'?{x,z,yaw:0,sit:1,speed:0}:sample(r.path,r.elapsed);
        aboard(w,body,local,this.crowd.ground,dt);
      } else {
        g.position.set(p.x,this.crowd.ground.top(p.x,p.z),p.z);
        g.rotation.set(0,p.yaw,0);
        w.move(r.waiting || r.phase==='waiting' || r.phase==='done'?0:r.who.look.pace,dt);
      }
      g.updateMatrixWorld(true); drawn.push(w);
    }
    if (drawn.length) drawn[0].constructor.write(drawn);
  }
}

function inView(camera,p) {
  const dir=camera.getWorldDirection(camera.position.clone());
  return (p.x-camera.position.x)*dir.x+(p.z-camera.position.z)*dir.z>=0;
}
