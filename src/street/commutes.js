import { RATE } from './timetable.js';

// Elapsed seconds at the 16 calls on an unimpeded test lap, rounded.
// Used to choose homes and estimate departures. Actual rides follow traffic.
const calls=[0,440,505,570,635,705,815,1150,1200,1245,1400,1490,1535,1590,1635,1675];
const LAP=1730, WAIT=640, MINUTE=60/RATE;
const duration=(a,b)=>(calls[b.index]-calls[a.index]+LAP)%LAP;
const metres=points=>points.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-points[i].x,p.z-points[i].z),0);

// The return uses the other door at each end. Only move the attachment
// along the very same uninterrupted stretch of pavement.
function reattach(points,door) {
  return [door,...points.slice(1)];
}

export function commutes(service,clearWalk) {
  const {crowd,valid}=service, book=crowd.routines;
  const stops=valid.filter(s=>s.front.e===s.exit.e && !s.front.e.cross);
  const used=new Set(), trips=[];
  for (const work of stops) {
    const shift=book.list.find(r=>r.work===work.outbound.goal && r.place===work.outbound.place);
    if (!shift || shift.commute || shift.actor) continue;
    const back=reattach(work.outbound.points,work.front).reverse();
    if (!clearWalk(crowd,back)) continue;
    // A short hop out can mean nearly a whole loop home on this line.
    // Prefer two comparable rides and keep the estimated home well away.
    const homes=stops.filter(s=>s!==work && !used.has(s.inbound.goal) &&
      Math.hypot(work.front.x-s.front.x,work.front.z-s.front.z)>500);
    const cost=s=>Math.abs(duration(s,work)-LAP/2);
    for (const home of homes.sort((a,b)=>cost(a)-cost(b))) {
      const walk=reattach(home.inbound.points,home.exit);
      if (!clearWalk(crowd,walk)) continue;
      const out={from:home,to:work,approach:home.inbound.points.slice().reverse(),walk:work.outbound.points};
      const inbound={from:work,to:home,approach:back,walk};
      const trip=new Commute(shift,out,inbound);
      shift.commute=trip;
      shift.home=home.inbound.goal;
      // The old short walking route belongs to the previous estimated home.
      shift.path=[]; shift.metres=metres(out.approach)+metres(out.walk);
      Object.assign(shift.who.schedule,{home:shift.home,line:21,from:home.index,to:work.index});
      used.add(shift.home);
      book.reset(shift);
      trips.push(trip);
      break;
    }
  }
  return trips;
}

// The employee has one card, one trip and at most one visible body. A
// clock jump (sleep, loading, next day) also releases a transfer in progress.
export class Commute {
  constructor(shift,outbound,inbound) {
    this.shift=shift; this.who=shift.who;
    this.outbound=outbound; this.inbound=inbound;
    Object.assign(this,outbound);
  }

  reset(t) {
    const r=this.shift, b=this.car?.bus;
    const queue=this.from.queue, index=queue.indexOf(this);
    if (index>=0) queue.splice(index,1);
    if (b?.moving===this) { b.moving=null; b.holdDoors=false; }
    this.car=null; this.seat=null; this.phase='away'; this.position=null;
    this.finished=null;
    const estimate=leg=>duration(leg.from,leg.to)+WAIT+(metres(leg.approach)+metres(leg.walk))/this.who.look.pace;
    r.out=r.start*MINUTE-estimate(this.outbound); r.back=r.end*MINUTE;
    r.completed=t>=r.back+estimate(this.inbound);
    r.activity=t>=r.start*MINUTE && !r.completed?'work':'home';
    r.goal=r.activity==='home'?r.home:r.work;
    r.position=null; r.arrived=null;
  }

  depart(service,t) {
    const r=this.shift;
    if (r.activity==='early') {
      if (t<r.start*MINUTE) return;
      r.activity='work';
    }
    if (r.completed || r.activity==='out' || r.activity==='return') return;
    const back=r.activity==='work';
    if (t<(back?r.back:r.out)) return;
    Object.assign(this,back?this.inbound:this.outbound);
    r.activity=back?'return':'out'; r.goal=back?r.home:r.work; r.arrived=null;
    service.prepare(this,false);
  }

  arrive(t) {
    const r=this.shift;
    r.completed=r.activity==='return'; r.arrived=t;
    r.activity=r.completed?'home':t<r.start*MINUTE?'early':'work';
  }
}
