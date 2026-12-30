import { dimensions, DOOR_TIME, dwell } from './emt.js';
import { seats } from './boarding.js';
import { waitForGreen } from './signals.js';

// Passenger transfers happen one at a time. The terminus hold and the
// ordinary stop timer run concurrently with them. Allow time to close.
function pause(service,c,index,time,here) {
  const b=c.bus, left=here?b.wait:dwell(index);
  const hold=here && b.visiting?b.holdUntil-time:service.hold(index,time);
  const moving=here && b.moving;
  let work=moving ? moving.path.duration-moving.elapsed : Math.max(0,left-dwell(index)+DOOR_TIME);
  let aboard=0;
  for (const trip of service.trips) if (trip.car===c) {
    if (trip.to?.index===index) {
      if (trip!==moving && trip.phase==='riding') work+=4;
    } else aboard++;
  }
  const platform=service.stops[index], queue=platform?.queue.length ?? 0;
  work+=Math.min(queue,seats.length-aboard)*5.5;
  // Farther ahead the regular riders haven't set out yet. At a served
  // platform allow for one of them getting off as the next one boards.
  if (!here && time-service.traffic.time>60 && platform?.outbound && platform.inbound) work=Math.max(work,DOOR_TIME+4+5.5);
  return Math.max(left,Math.max(hold,work)+DOOR_TIME+.1);
}

// Time lost to accelerating from v at roughly 1 m/s².
const start=(cruise,v)=>Math.max(0,cruise-v)**2/(2*cruise);

// Follow the fitted route from the current lane or turn. Only inspect the
// live vehicles; another simulated driver would reserve actual turns.
function arrival(service,c,target,pace) {
  const b=c.bus, now=service.traffic.time;
  const eager=c.eager*pace;
  let time=now, lane=c.lane, s=c.s, speed=c.v, stop=b.stop;
  if (c.turn) {
    time+=(c.turn.line.l-s)/(c.turn.v*eager);
    lane=c.turn.to; s=0;
  }
  if (b.wait>0) {
    if (stop===target) return 0;
    time+=pause(service,c,stop,time,true);
    stop=(stop+1)%b.calls.length;
  }
  // Two calls can be on the same lane; a just-missed call needs a lap.
  for (let n=0;n<=b.turns.size+b.calls.length;n++) {
    const call=b.calls[stop], at=call.lane===lane, end=at?call.s:lane.line.l;
    const cruise=lane.v*eager;
    const light=lane.stop, line=light && light[0]-dimensions.L/2;
    if (light && line>=s-.25 && line<end) {
      const seconds=Math.max(0,line-s)/cruise;
      const atLine=time+seconds+Math.min(seconds,start(cruise,speed));
      const wait=waitForGreen(atLine,light[1],light[2]);
      if (wait) { time=atLine+wait; s=line; speed=0; }
    }
    const seconds=Math.max(0,end-s)/cruise;
    time+=seconds+Math.min(seconds,start(cruise,speed));
    if (at) {
      time+=Math.min(seconds,cruise/5);
      if (stop===target) return time-now;
      time+=pause(service,c,stop,time,false);
      stop=(stop+1)%b.calls.length; s=end; speed=0;
    } else {
      const turn=b.turns.get(lane);
      if (!turn) break;
      speed=turn.v*eager;
      time+=turn.line.l/speed;
      lane=turn.to; s=0;
    }
  }
  return Infinity;
}

export function nextArrival(service,index) {
  let seconds=Infinity;
  // A few seconds at a junction can cost a whole light cycle. Average
  // nearby speeds so the display doesn't jump between those cycles.
  for (const c of service.buses) if (c.lane) {
    let sum=0;
    for (let i=-2;i<=2;i++) sum+=arrival(service,c,index,1+i*.03);
    seconds=Math.min(seconds,sum/5);
  }
  return seconds;
}
