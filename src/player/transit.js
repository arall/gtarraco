import { nextArrival } from '../street/arrivals.js';

// A ride uses the player's own body and the same queue, seats and doors as
// any other passenger. The street remains in charge of driving the bus.
export class Transit {
  constructor(service,me,walker) {
    this.service=service; this.me=me; this.walker=walker; this.trip=null;
  }

  nearby() {
    const {me,service}=this;
    if (me.mode!=='foot' || me.low || this.trip) return null;
    const {blocks,ground}=service.crowd;
    for (const stop of service.valid) {
      const p=stop.front, dx=me.x-p.x, dz=me.z-p.z, d=Math.hypot(dx,dz);
      const m=stop.marker;
      if (d>3.5 && (!m || Math.hypot(me.x-m.x,me.z-m.z)>2.5)) continue;
      if (Math.abs(ground.top(p.x,p.z)-me.y)>.65) continue;
      if (dx*Math.sin(stop.yaw)+dz*Math.cos(stop.yaw)<-.75) continue;
      if (blocks.free(me.x,me.z,p.x,p.z,me.y+.3)<1) continue;
      let clear=true;
      const n=Math.ceil(d/.2)||1;
      for(let i=1;i<=n;i++) {
        const x=me.x-dx*i/n,z=me.z-dz*i/n;
        if (ground.bed?.(x,z) || blocks.push({x,z},.28,ground.at(x,z))) { clear=false; break; }
      }
      if (clear) return stop;
    }
    return null;
  }

  use() {
    const r=this.trip;
    if (!r) {
      const from=this.nearby(); if (!from) return false;
      const {x,z,yaw}=this.me;
      const trip=this.trip={player:true,actor:{walker:this.walker},who:{look:{pace:1.4}},
        from,approach:[{x,z},from.front],car:null,seat:null,to:null,origin:{x,z,yaw}};
      this.me.v=0;
      this.service.prepare(trip,false);
      this.service.trips.push(trip);
    } else if (!r.car) this.clear();
    else if (r.phase==='riding') {
      r.requested=!r.requested;
      this.destination();
    }
    return true;
  }

  // Before departure the next call is still the boarding stop. Once the
  // bus has moved on, an open door here is also a valid last-minute exit.
  destination() {
    const r=this.trip, b=r.car.bus;
    if (b.stop!==r.from.index) r.departed=true;
    const skip=!r.departed || (b.wait>0 && b.wait<.9);
    const first=(b.stop+Number(skip))%b.calls.length;
    const stops=this.service.valid;
    const next=stops.find(s=>s.index>=first) ?? stops[0];
    if (r.requested && r.to && next!==r.to) r.missed=r.to;
    r.next=next;
    r.to=r.requested?r.next:null;
    if (r.to) r.walk=r.to.outbound.points;
  }

  // Called after the fleet has moved and the skeleton has been posed.
  follow() {
    const r=this.trip; if (!r) return;
    const {me}=this;
    if (r.car) {
      if (r.phase!=='leaving') this.destination();
      const {x,y,z}=this.walker.group.position;
      Object.assign(me,{x,y,z,yaw:r.car.yaw,v:0});
    } else {
      const {x,z,yaw}=r.position;
      Object.assign(me,{x,z,yaw,y:this.service.crowd.ground.top(x,z),v:0});
      if (r.phase==='walk') this.clear();
    }
  }

  clear() {
    const r=this.trip; if (!r) return;
    const queue=r.from.queue, at=queue.indexOf(r);
    if (at>=0) queue.splice(at,1);
    const b=r.car?.bus;
    if (b?.moving===r) { b.moving=null; b.holdDoors=this.service.traffic.time<b.holdUntil; }
    const i=this.service.trips.indexOf(r);
    if (i>=0) this.service.trips.splice(i,1);
    this.trip=null;
  }

  label(t) {
    const r=this.trip;
    if (!r?.car) {
      const stop=r?.from ?? this.nearby();
      if (!stop) return '';
      const now=this.service.traffic.time;
      if (this.forecast?.stop!==stop || now-this.forecast.time>=1 || now<this.forecast.time) {
        this.forecast={stop,time:now,seconds:nextArrival(this.service,stop.index)};
      }
      const {seconds}=this.forecast, action=t(r?'busCancel':'busJoin',{stop:stop.name});
      if (!Number.isFinite(seconds)) return action;
      const wait=seconds===0?t('busHere'):seconds<60?t('busSoon'):t('busETA',{minutes:Math.round(seconds/60)});
      return `${action} · ${wait}`;
    }
    if (r.phase==='boarding') return t('busBoard');
    if (r.phase==='leaving') return t('busLeave',{stop:r.to.name});
    return t(r.requested?'busRequested':'busNext',{stop:r.next.name});
  }
}
