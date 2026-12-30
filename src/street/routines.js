import { chance } from './cars.js';
import { RATE } from './timetable.js';
import { obstructed } from './footways.js';

// Estimated shifts in game minutes. The endpoints are pavement nodes.
const shifts = {
  bakery: ['baker', 360, 840], pharmacy: ['pharmacist', 540, 1080],
  bar: ['waiter', 690, 1290], food: ['cook', 630, 1170],
  supermarket: ['cashier', 510, 1050], corner_shop: ['clerk', 570, 1110],
  bank: ['teller', 480, 900], garage: ['mechanic', 510, 1020],
};
const SECONDS = 60/RATE;
const other = (e,n) => e.a===n ? e.b : e.a;
const length = path => path.reduce((d,e)=>d+e.l,0);

// Search outward from a shop. Stop at a home on this connected component.
// A marked detour is one choice in Crowd.ways, but several actual legs.
export function walkFrom(crowd, start, accept, limit=240, closed=null, checkCars=false) {
  const open=[[0,start]], cost=new Map([[start,0]]), back=new Map();
  for (let count=0;open.length && count<400;count++) {
    const [d,n]=open.pop();
    if (cost.get(n)!==d) continue;
    if (accept(n,d)) {
      const path=[];
      for (let at=n;at!==start;) {
        const {from,legs}=back.get(at);
        path.push(...legs.slice().reverse()); at=from;
      }
      return path.reverse();
    }
    for (const e of crowd.ways[n]) {
      if (e.high || e===closed || (e.cross && !e.marked && !e.detour)) continue;
      const to=other(e,n), legs=e.detour ? (n===e.a ? e.detour : e.detour.slice().reverse()) : [e];
      if (closed && legs.includes(closed)) continue;
      const next=d+length(legs);
      if (next>limit || next>=(cost.get(to)??Infinity)) continue;
      // Only check the live kerbs when rerouting. If two crossings are
      // blocked, sending someone back and forth between them is no help.
      if (checkCars && legs.some(leg=>leg.zones.some(z=>obstructed(crowd,leg,z)))) continue;
      cost.set(to,next); back.set(to,{from:n,legs});
      let i=open.length;
      while (i && open[i-1][0]<next) i--;
      open.splice(i,0,[next,to]);
    }
  }
  return null;
}

export class Routines {
  constructor(crowd, clock) {
    this.crowd=crowd; this.clock=clock; this.list=[]; this.ids=new Set();
    this.time=clock.minute*SECONDS;
  }

  // Index available pavement nodes once. Only one worker per shop approach.
  shops(places) {
    const {crowd}=this, cells=new Map(), used=new Set();
    const key=(x,z)=>Math.floor(x/16)*4096+Math.floor(z/16);
    crowd.nodes.forEach(([x,z,y],n)=>{
      if (y!==undefined || !crowd.ways[n].length || crowd.ways[n].some(e=>e.high || e.cross || e.original)) return;
      const k=key(x,z);
      if (!cells.has(k)) cells.set(k,[]);
      cells.get(k).push(n);
    });
    for (const p of places) {
      const shift=shifts[p.kind]; if (!shift || p.gone) continue;
      const [x,z]=p.door ?? [p.x,p.z], cell=key(x,z);
      let work, best=16;
      for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
        for (const n of cells.get(cell+i*4096+j) ?? []) {
          const [u,v]=crowd.nodes[n], d=Math.hypot(u-x,v-z);
          if (d<best) { work=n; best=d; }
        }
      }
      if (work===undefined || used.has(work)) continue;
      const [wx,wz]=crowd.nodes[work], min=35+chance(wx,wz,1)*60;
      let home;
      const path=walkFrom(crowd,work,(n,d)=>{
        if (d<min || used.has(n) || crowd.ways[n].some(e=>e.cross || e.original)) return false;
        const [a,b]=crowd.nodes[n];
        if (Math.hypot(a-wx,b-wz)<min*.65) return false;
        home=n; return true;
      });
      if (!path) continue;
      const [hx,hz]=crowd.nodes[home];
      let who;
      for (let k=0;k<6;k++) {
        who=crowd.meet(hx,hz,chance(wx,wz,2,k));
        if (who.age>=18 && who.age<70) break;
      }
      if (who.age<18 || who.age>=70 || this.ids.has(who.id)) continue;
      const [job,start,end]=shift, offset=Math.floor(30*chance(who.id,7));
      this.add(who,home,work,path.reverse(),job,p,start+offset,end+offset);
      used.add(work); used.add(home);
    }
  }

  add(who,home,work,path,job,place,start,end,purpose=null) {
    const r={who,home,work,job,place,start,end,purpose,path,metres:length(path),actor:null};
    who.schedule=purpose ? {purpose,home,destination:work,place:place.id,start,end} : {job,home,work,place:place.id,start,end};
    this.ids.add(who.id); this.list.push(r); this.reset(r);
    return r;
  }

  // A late arrival or an interruption leaves the relief clerk on duty.
  cashier(place) {
    const r=this.list.find(r=>r.place.id===place.id && r.job==='cashier');
    if (!r || this.clock.minute<r.start || this.clock.minute>=r.end) return null;
    if (!r.actor) this.advance(r,this.clock.minute*SECONDS);
    if (r.activity!=='work' || r.actor?.fallen || r.actor?.phones || r.actor?.dread) return null;
    return r;
  }

  reset(r) {
    if (r.commute) return r.commute.reset(this.time);
    const travel=r.metres/r.who.look.pace;
    r.out=r.start*SECONDS-travel; r.back=r.end*SECONDS;
    r.activity='home'; r.goal=r.home; r.completed=false; r.blocked=null; r.arrived=null;
    this.advance(r);
  }

  // Outside the active crowd only the schedule, route and progress survive.
  // The next query advances directly to the right leg without ticking a body.
  advance(r,t=this.time) {
    if (r.commute) return; // the bus, including delays, determines arrival
    const pace=r.who.look.pace;
    const returning=t>=r.back, distance=(t-(returning?r.back:r.out))*pace;
    if (distance<0 || distance>=r.metres-1e-6) {
      r.activity=returning || distance<0 ? 'home':r.purpose?'stay':'work';
      r.goal=r.activity==='home'?r.home:r.work;
      r.completed=returning; r.position=null;
      return;
    }
    r.activity=returning?'return':'out'; r.goal=returning?r.home:r.work;
    let left=distance, from=returning?r.work:r.home;
    for (let j=0;j<r.path.length;j++) {
      const e=r.path[returning?r.path.length-1-j:j], to=other(e,from);
      if (left<e.l) {
        const [x,z]=this.crowd.nodes[from], [a,b]=this.crowd.nodes[to];
        r.position={e,from,to,x:x+(a-x)*left/e.l,z:z+(b-z)*left/e.l,yaw:Math.atan2(x-a,z-b)};
        return;
      }
      left-=e.l; from=to;
    }
  }

  tick() {
    const next=this.clock.minute*SECONDS, jump=next<this.time || next-this.time>5;
    this.time=next;
    if (jump) for (const r of this.list) {
      if (r.actor) { r.actor.walker.group.visible=false; this.crowd.leave(r.actor); }
      this.reset(r);
    }
    // Check departures even in a full street. Keep the existing population
    // limit by reusing only a distant walker behind the camera.
    if (jump || this.check==null || this.time>=this.check) {
      this.check=this.time+1;
      this.due=false;
      for (const r of this.list) if (!r.actor) {
        this.advance(r);
        if (r.position) this.due=true;
      }
      return this.due;
    }
    return false;
  }

  // Prefer returning neighbours to anonymous arrivals. Never create a body
  // halfway across a carriageway, or close in front of the camera.
  nearby(camera,first) {
    for (const r of this.list) {
      if (r.actor || this.crowd.apart.has(r.who.id)) continue;
      this.advance(r);
      const p=r.position;
      if (!p || p.e.cross) continue;
      const d=Math.hypot(p.x-this.crowd.at.x,p.z-this.crowd.at.z);
      if (d>65 || d<3) continue;
      if (!first && d<55) {
        const dir=camera.getWorldDirection(camera.position.clone());
        if ((p.x-camera.position.x)*dir.x+(p.z-camera.position.z)*dir.z>0) continue;
      }
      return r;
    }
  }

  release(o) {
    const r=o.routine;
    if (!r) return;
    if (r.activity==='out' || r.activity==='return') {
      const index=r.path.indexOf(o.e);
      if (index>=0) {
        const [x,z]=this.crowd.nodes[o.from];
        const previous=r.activity==='out'?r.path.slice(0,index):r.path.slice(index+1);
        const done=length(previous)+Math.min(o.e.l,Math.hypot(o.x-x,o.z-z));
        const departure=this.time-done/o.pace;
        if (r.activity==='out') {
          r.out=departure;
          if (r.purpose) r.back=Math.max(r.back,departure+r.metres/r.who.look.pace+r.minStay);
        } else r.back=departure;
      }
    }
    o.routine=null; r.actor=null;
  }

  avoid(o,blocked) {
    const r=o.routine, n=blocked===o.e?o.from:o.to;
    const route=walkFrom(this.crowd,n,j=>j===r.goal,350,blocked,true);
    if (!route?.length) return null;
    r.blocked=blocked;
    return [route[0],other(route[0],n)];
  }

  // Looking ahead before a crossing must never consume a leg.
  next(o) {
    const r=o.routine;
    if (o.to===r.goal) return null;
    const index=r.path.indexOf(o.e), step=r.activity==='out'?1:-1;
    const e=index<0?null:r.path[index+step];
    if (e && !r.blocked && (e.a===o.to || e.b===o.to)) return [e,other(e,o.to)];
    const path=walkFrom(this.crowd,o.to,n=>n===r.goal,350,r.blocked,!!r.blocked);
    if (!path?.length) return null;
    return [path[0],other(path[0],o.to)];
  }

  arrive(o) {
    const r=o.routine;
    if (o.to!==r.goal || o.dread) return false;
    if (o.phones) return true;
    if (r.activity==='out') {
      r.activity=r.purpose?'stay':'work'; r.out=this.time-r.metres/o.pace; r.arrived=this.time;
      r.back=Math.max(r.back,this.time+(r.minStay ?? 0));
    }
    if ((r.activity==='work' || r.activity==='stay') && this.time>=r.back) {
      r.activity='return'; r.goal=r.home; r.back=this.time; r.blocked=null;
      o.plan=[o.e,o.from]; return false;
    }
    if (r.activity==='return') { r.activity='home'; r.completed=true; r.back=this.time-r.metres/o.pace; r.arrived=this.time; }
    o.v=0; o.plan=null; o.zone=null; o.held=0;
    return true;
  }
}
