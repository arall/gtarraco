import { aside } from './aside.js';
import { reels } from './tumble.js';
import * as THREE from 'three';
import { chance } from './cars.js';
import { card, neighbour } from './card.js';
import { quarter } from '../city/quarters.js';
import { preferZebra } from './zebras.js';
import { pavement, obstructed } from './footways.js';
import { Person as Walker } from './folk.js';
import { afraid, flee, flees, mown, pace, scare, shocked } from './fright.js';

const MOST = 40, REACH = 85, NEAR = 16, SHADOWS = 32, PER = 75;   // people at once, metres they are kept, drawn finely, throw shadows; busy metres for one of them
const SITTING = 14, CHAIRS = 0.22, BENCHES = 0.2;   // people who sit, at most; share of the seats that are taken (guessed)
const STARTLED = [0.25, 1.05], ALARM = 11;   // seconds until one sees that the player's car comes at him and jumps aside, at so many m/s and more; less when it is slower (guessed)
const TALK = 0.16, REST = 25;   // how often two who meet stop to talk, seconds until the next time
const BUMP = 0.9, APART = 1.2;   // m/s with which the player walks into somebody for it to count; seconds without touching until it is another bump (guessed)
const HELP = { near: 16, often: 0.6, lasts: 16, stands: 1.6 };   // who goes to somebody run over: metres away at most, how often, seconds he cares, metres he stops at (guessed)

/** People on the pavements about the player, along public/people/walks.json. Who leaves the reach comes back as somebody else elsewhere. */
export class Crowd {
  constructor(ground, blocks, wardrobe, { nodes, edges }) {
    ({nodes,edges}=pavement(nodes,edges,ground?.bed));
    Object.assign(this, { ground, blocks, wardrobe, nodes, group: new THREE.Group(), all: [], near: [], at: { x: 1e9, z: 0 }, want: 0, seed: 43148, on: true, seats: [], sitting: [], traffic: null, falls: null, marked: new Set(), apart: new Set() });
    this.ways = nodes.map(() => []);
    /** `high`: on a bridge or below the ground, where the nodes say how high; nothing there is asked of the ground. */
    this.edges = edges.map(([a, b, busy, half, may = 0]) => { const e = { a, b, busy, half, may: !!may, high: nodes[a].length > 2 && nodes[b].length > 2, l: Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]) || 0.01 }; this.ways[a].push(e); this.ways[b].push(e); return e; });
    this.dice = () => { this.seed = (this.seed + 0x6d2b79f5) | 0; let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /** The card of a neighbour of that quarter whom one does not see already; `apart` are those with a part of their own (src/play/extras.js). */
  meet(x, z, v) {
    const about = new Set(this.apart); for (const o of this.all) if (o.walker.group.visible) about.add(o.card.id); for (const o of this.sitting) if (o.seat) about.add(o.card.id);
    if (this.routines) for (const id of this.routines.ids) about.add(id);
    for (const c of this.traffic?.all ?? []) if (c.lane && c.card) about.add(c.card.id);
    return card(this.wardrobe, neighbour(quarter(x, z), v, about));
  }

  look(x, z) {
    this.at = { x, z };
    const nearby = this.edges.filter((e) => {
      if (e.original) return false;
      const [p, q] = [this.nodes[e.a], this.nodes[e.b]];
      return Math.min(Math.hypot(p[0] - x, p[1] - z), Math.hypot(q[0] - x, q[1] - z)) < REACH - 8;
    });
    // Count the same street length for population, but spawn on pavements.
    const weight=(s,e)=>s+e.busy*e.l;
    this.near=nearby.filter(e=>!e.cross);
    this.sum=this.near.reduce(weight,0);
    this.want=Math.min(MOST,Math.round(nearby.reduce(weight,0)/PER));
    this.settle(x, z);
  }

  /** Who sits near by: the same seats are always taken. */
  settle(x, z) {
    const d = (s) => Math.hypot(s.x - x, s.z - z), want = new Set(this.seats.filter((s) => d(s) < 60 && !this.fled?.has(s) && chance(s.x, s.z, 7) < (s.table ? CHAIRS : BENCHES)).sort((a, b) => d(a) - d(b)).slice(0, SITTING)), free = [];
    for (const o of this.sitting) if (want.has(o.seat)) want.delete(o.seat); else { o.seat = null; o.walker.group.visible = false; free.push(o); }
    for (const s of want) {
      const who = this.meet(s.x, s.z, chance(s.x, s.z, 11)), look = { ...who.look, bag: '' };
      let o = free.pop(); if (o) o.walker.dress(look); else { o = { walker: new Walker(look) }; this.sitting.push(o); this.group.add(o.walker.group); }
      Object.assign(o, { card: who, seat: s, x: s.x, z: s.z, way: chance(s.x, s.z, 9) }); o.walker.time = o.way * 30;
      o.walker.group.position.set(s.x, s.y, s.z); o.walker.group.rotation.y = s.yaw; o.walker.group.visible = true;
    }
  }

  /** Somebody new on a stretch in reach; from the second time on only where the camera does not see it happen. */
  come(old, camera, first, routine=this.routines?.nearby(camera,first)) {
    if (routine) {
      const {who,position:p}=routine;
      const one=this.body(old,who);
      Object.assign(one,p,{routine,side:0,v:one.pace,y:this.ground.top(p.x,p.z)});
      routine.actor=one;
      return true;
    }
    for (let turn = 0; turn < 12; turn++) {
      let at = this.dice() * this.sum, e = this.near[0];
      for (e of this.near) if ((at -= e.busy * e.l) < 0) break;
      const back = this.dice() < 0.5, from = back ? e.b : e.a, to = back ? e.a : e.b, t = this.dice(), [p, q] = [this.nodes[from], this.nodes[to]], x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t, d = Math.hypot(x - this.at.x, z - this.at.z);
      const way = camera.getWorldDirection(new THREE.Vector3()), ahead = ((x - camera.position.x) * way.x + (z - camera.position.z) * way.z) / (Math.hypot(x - camera.position.x, z - camera.position.z) || 1);
      if (d > REACH || d < 3 || (!first && d < 55 && ahead > 0.35) || (!e.high && this.ground.bed?.(x,z))) continue;
      const who = this.meet(x, z, this.dice()), side=(this.dice()*1.4-.4)*e.half;
      const one=this.body(old,who);
      Object.assign(one, {e,from,to,x,z,side,yaw:Math.atan2(p[0]-q[0],p[1]-q[1]),v:one.pace,y:e.high ? p[2]+(q[2]-p[2])*t : this.ground.top(x,z)});
      return true;
    }
    return false;
  }

  body(old,who) {
    const one=old || {walker:new Walker(who.look)};
    if (old) old.walker.dress(who.look); else { this.group.add(one.walker.group); this.all.push(one); }
    Object.assign(one,this.fresh(who.look),{card:who,tries:0,routine:null,retryAt:0});
    one.walker.phase=this.dice()*6; one.walker.group.rotation.x=0; one.walker.group.visible=true;
    return one;
  }

  /** How somebody is who has just come. */
  fresh(look) { return { pace: look.pace, stuck: 0, plan: null, zone: null, mate: null, heed: null, aside: null, touch: 0, fallen: 0, lies: false, up: null, shoved: false, glare: 0, phones: false, dread: null, alarm: 0, nerve: STARTLED[0] + this.dice() * (STARTLED[1] - STARTLED[0]), rest: this.dice() * REST, held: 0, pause: 0, stroll: 18 + 48 * (look.rhythm ?? 0.5) }; }
  /** Something terrible happens there, a shot: src/street/fright.js. */
  scare(x, z, most) { return scare(this, x, z, most); }
  flees(o, x, z) { flees(this, o, x, z); }
  /** Turns to the player for so many seconds, when he can. */
  faces(o, left) { if (o.zone || o.dread || o.fallen || o.phones) return; this.part(o); o.heed = { to: null, near: Infinity, left }; }
  /** One of those near by who will look after somebody run over: not the nearest, who calls the police. */
  helper(o) {
    const d = (p) => Math.hypot(p.x - o.x, p.z - o.z), able = this.all.filter((p) => p !== o && p.walker.group.visible && !p.fallen && !p.dread && !p.zone && !p.phones && !p.routine && p.card?.temper !== 'timid' && d(p) < HELP.near).sort((a, b) => d(a) - d(b)), p = able[1] ?? able[0];
    if (!p || this.dice() > HELP.often) return null;
    this.part(p); p.heed = { to: o, near: HELP.stands, left: HELP.lasts, helps: true }; return p;
  }

  /** Where to at the end of the stretch: [stretch, node]. */
  plan(o) {
    if (o.dread?.turned) return flee(this, o);
    if (o.routine) {
      const leg=this.routines.next(o);
      if (leg) return leg;
    }
    const [px, pz] = this.nodes[o.from], [x, z] = this.nodes[o.to], dx = x - px, dz = z - pz, l = Math.hypot(dx, dz) || 1;
    const all = this.ways[o.to].filter(e => e!==o.e && e!==o.e.original).map((e) => { const n = e.a === o.to ? e.b : e.a, [qx, qz] = this.nodes[n], c = ((qx - x) * dx + (qz - z) * dz) / l / e.l; return [e, n, e.busy * (0.06 + Math.max(0, c + 0.3) ** 2)]; });
    return preferZebra(this,o,all);
  }

  next(o) {
    const pick = o.plan || this.plan(o); o.plan = null;
    o.from = o.to; [o.e, o.to] = pick; if (!o.e.zones?.includes(o.zone)) o.zone = null;
    const half=o.e.marked ? Math.min(.45,o.e.half) : o.e.half;
    o.side = Math.max(-half, Math.min(half, o.side));
  }

  /** Must one wait at the kerb? Looks for lanes ahead on this stretch and the next; notes in the zones who waits and who crosses. */
  waits(o, along, dt) {
    if (!this.traffic) return false;
    const see = (e, from, off) => {
      for (const z of e.zones) {
        const [t0, t1] = from === e.a ? [z.t0, z.t1] : [e.l - z.t1, e.l - z.t0], a = off + t0, b = off + t1;
        if (!o.zone && a>-.9 && a<1.1 && !o.dread?.turned && obstructed(this,e,z)) {
          if (o.held>1 && (o.retryAt??0)<=this.traffic.time) {
            o.retryAt=this.traffic.time+2;
            const n=e===o.e?o.from:o.to;
            const sidewalk=this.ways[n].find(q=>q!==e && !q.cross && !q.original);
            const alternate=o.routine?this.routines.avoid(o,e):sidewalk && [sidewalk,sidewalk.a+sidewalk.b-n];
            if (alternate) {
              o.held=0; o.plan=alternate;
              if (e===o.e) { [o.from,o.to]=[o.to,o.from]; o.side=-o.side; }
              return true;
            }
          }
          o.held+=dt;
          return true;
        }
        if (o.zone === z) { if (b < 0) o.zone = null; else { z.on++; this.marked.add(z); return false; } } else if (a > -0.9 && a < 0.45) {
          if (o.zone || o.dread?.turned) { o.zone = z; z.on++; this.marked.add(z); return false; }   // nobody stops between two lanes
          if (o.held < 0.4 ? this.traffic.free(z, (b - a) / o.pace, o.held) && (o.held += dt) > 0.3 : this.traffic.free(z, (b - a) / o.pace, o.held)) { o.zone = z; o.held = 0; z.on++; this.marked.add(z); return false; }
          o.held += dt; z.wait++; this.marked.add(z); return true;
        }
      }
      return null;
    };
    const here = see(o.e, o.from, -along); if (here !== null) return here;
    if (o.e.l - along > 4 || (o.routine && o.to===o.routine.goal && !o.dread)) return false;
    o.plan ??= this.plan(o);
    return see(o.plan[0], o.to, o.e.l - along) ?? false;
  }

  /** Two who meet may stop for a word. */
  greet(o, p) {
    o.rest = p.rest = REST * (0.6 + this.dice()); if (this.dice() > TALK || o.e.zones?.length || p.e.zones?.length) return;
    const time = 8 + this.dice() * 22; Object.assign(o, { mate: p, chat: time, says: true, leads: true, turns: 0 }); Object.assign(p, { mate: o, chat: time, says: false, leads: false }); this.says?.('chat', o, 0);
  }
  /** Out of the street: nothing holds him any more. */
  leave(o) { this.routines?.release(o); this.part(o); this.falls?.free(o); o.fallen = 0; o.lies = false; o.up = o.heed = o.aside = o.reel = null; }
  part(o) { if (o.mate) { o.mate.mate = null; o.mate = null; } }

  /** Is this one struck by what the player drives? Then he falls; `hit` is told. */
  struck(o, p) {
    if (!p.strikes || Math.abs(p.v) < 4.5 || Math.abs(o.y - p.y) > 1.5) return;
    const rx = o.x - p.x, rz = o.z - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw), ahead = -(rx * s + rz * c) * Math.sign(p.v), soon = this.falls ? 0.25 + Math.abs(p.v) * 0.03 : 0.3;   // the physics need him before the car is in him
    if (Math.abs(rx * c - rz * s) > p.wide + 0.15 || ahead > p.long + soon || ahead < -p.long - 0.3) return;
    o.fallen = 9 + this.dice() * 5; o.time = 0; o.shoved = false; o.v = Math.min(7, Math.abs(p.v) * 0.45); o.way = p.yaw + (p.v < 0 ? Math.PI : 0); this.part(o); const own = o.v; o.v = Math.min(own, 1.5); if (!this.falls?.take(o)) o.v = own; o.dread = o.heed = null; this.hit?.(o, Math.abs(p.v)); shocked(this, o, this.helper(o));
  }

  /** He is thrown a little, lies, and gets up again. */
  lie(o, dt) {
    if (o.lies) { this.falls.move(o, dt); return; }
    o.fallen = Math.max(0, o.fallen - dt); o.time += dt; o.v *= Math.exp(-3 * dt); const q = { x: o.x - Math.sin(o.way) * o.v * dt, z: o.z - Math.cos(o.way) * o.v * dt }; this.blocks.push(q, 0.3, this.ground.at(q.x, q.z)); o.x = q.x; o.z = q.z;
    const down = Math.min(1, o.time / 0.45, o.fallen / 1.3), { group } = o.walker; o.y = this.ground.top(o.x, o.z); o.walker.move(0, dt); group.position.set(o.x, o.y + 0.13 * down, o.z); group.rotation.set(down * Math.PI / 2, o.yaw, 0, 'YXZ');
    if (!o.fallen) { group.rotation.x = o.v = 0; }
  }

  /** `player`: { x, z, yaw, v, long, wide } half sizes of what he moves; `strikes`: it is a car. */
  update(dt, player, camera) {
    if (Math.hypot(player.x - this.at.x, player.z - this.at.z) > 15) this.look(player.x, player.z);
    if (this.routines?.tick() && this.full && this.want && this.all.length>=this.want) {
      const r=this.routines.nearby(camera,false);
      if (r) {
        const dir=camera.getWorldDirection(new THREE.Vector3());
        const spare=this.all.find(o=>!o.routine && !o.zone && !o.fallen && !o.phones && !o.mate && !o.dread &&
          Math.hypot(o.x-player.x,o.z-player.z)>35 && (o.x-camera.position.x)*dir.x+(o.z-camera.position.z)*dir.z<0);
        if (spare) { this.leave(spare); this.come(spare,camera,false,r); }
      }
    }
    if (this.last && Math.hypot(player.x - this.last.x, player.z - this.last.z) > 40) this.jumped = MOST;
    const first = !this.all.length || this.jumped > 0;
    this.last = { x: player.x, z: player.z };
    for (let k = first ? 3 : 1; k > 0 && this.near.length; k--) {
      // those left behind first: they count as people who are about, and nobody would come here
      const seen = (o) => o.walker.group.visible, gone = this.all.find((o) => seen(o) && Math.hypot(o.x - player.x, o.z - player.z) > REACH) ?? this.all.find((o) => !seen(o)), out = this.all.filter((o) => o.walker.group.visible).length;
      if (gone) {
        const remaining=out-(seen(gone)?1:0);
        this.leave(gone); gone.walker.group.visible=false;
        if (remaining<this.want) this.come(gone,camera,first || !this.full);
        else if (out<=this.want) break;
      } else if (this.all.length < this.want) this.come(null,camera,first || !this.full);
      else { this.full=true; break; }
    }
    if (this.jumped) this.jumped--;
    const movers = [player, ...(this.traffic?.movers() || [])];
    for (const z of this.marked) z.on = z.wait = 0;
    this.marked.clear(); mown(this, player, dt);
    for (const { seat, walker, way, x, z } of this.sitting) if (seat) { const d = Math.hypot(x - camera.position.x, z - camera.position.z); walker.detail(d > NEAR, d < SHADOWS, d); walker.sit(seat.high, way, dt); }
    for (const o of this.all) {
      if (!o.walker.group.visible) continue;
      if (!o.fallen) this.struck(o, player); if (o.fallen) { this.lie(o, dt); continue; }
      const runs = afraid(this, o, dt), [ax, az] = this.nodes[o.from], [bx, bz] = this.nodes[o.to], l = o.e.l, dx = (bx - ax) / l, dz = (bz - az) / l, along = (o.x - ax) * dx + (o.z - az) * dz;
      const end=along>l-.5 && !o.mate && !o.heed;
      const staying=end && o.routine && !runs && this.routines.arrive(o);
      if (staying && !o.routine.stayVisible && !o.phones && !o.dread && this.routines.time-o.routine.arrived>5 &&
          (o.routine.completed || o.routine.back-this.routines.time>15)) {
        const dir=camera.getWorldDirection(this.eye ??= new THREE.Vector3());
        if ((o.x-camera.position.x)*dir.x+(o.z-camera.position.z)*dir.z<0) {
          o.walker.group.visible=false; this.leave(o); continue;
        }
      }
      const wait = staying || (!o.mate && !o.heed && this.waits(o, along, dt)); o.rest -= dt; o.touch -= dt;
      if (end && !wait) { this.next(o); continue; }
      // a little ahead on the line, kept to one's side of it
      const s = Math.min(l, along + 2.2); let gx = ax + dx * s - dz * o.side - o.x, gz = az + dz * s + dx * o.side - o.z;
      const g = Math.hypot(gx, gz) || 1; gx /= g; gz /= g;
      let slow = 1;
      for (const p of this.all) {
        if (p === o || p.fallen || !p.walker.group.visible) continue;
        const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz);
        if (d < 1.5 && o.rest < 0 && p.rest < 0 && !o.dread && !p.dread && !o.mate && !p.mate && !wait && !o.zone && !p.zone && Math.cos(o.yaw - p.yaw) < 0) this.greet(o, p);
        if (d < 1.3 && ox * gx + oz * gz > 0) { gx += gz * 0.7 * (1.3 - d); gz -= gx * 0.7 * (1.3 - d); if (d < 0.6) slow = 0.5; }
      }
      // out of the way of the player and of cars, and quickly if they come with speed
      let hurry = 0, danger = false; const pushed = [0, 0];
      for (const c of movers) {
        if (c.y === undefined ? o.e.high : Math.abs(c.y - o.y) > 1.8) continue;
        const rx = o.x - c.x, rz = o.z - c.z; if (Math.abs(rx) > 24 || Math.abs(rz) > 24) continue;
        const cs = Math.sin(c.yaw), cc = Math.cos(c.yaw), side = rx * cc - rz * cs, ahead = -(rx * cs + rz * cc), reach = c.long + 0.7 + Math.max(0, c.v) * 1.1, wide = c.wide + 0.5, q = side < 0 ? -1 : 1;
        const afoot = c === player && !c.strikes && c.long > 0 && c.long < 0.5;   // for him there is aside.js
        if (!afoot && ahead > -c.long - 0.4 && ahead < reach && Math.abs(side) < wide + 0.3 && !(o.zone && c.yields?.has(o.zone)) && !(wait && Math.abs(side) > c.wide + 0.3) && !(c.strikes && Math.abs(c.v) > 4.5 && (danger = true) && o.alarm < o.nerve * Math.min(1, Math.abs(c.v) / ALARM))) { gx = q * cc + gx * 0.3; gz = -q * cs + gz * 0.3; hurry = Math.max(hurry, Math.abs(c.v) > 3 ? 2.6 : 1.1); }
        if (Math.abs(side) < c.wide + 0.25 && Math.abs(ahead) < c.long + 0.25) {
          const d = q * (c.wide + 0.27 - Math.abs(side)); pushed[0] += d * cc; pushed[1] -= d * cs;
          if (c === player && !c.strikes && c.long > 0) { if (o.touch <= 0 && Math.abs(c.v) > BUMP && !o.dread) this.says?.('bump', o, Math.abs(c.v)); o.touch = APART; }
        }
      }
      o.alarm = danger ? o.alarm + dt : Math.max(0, o.alarm - dt);
      if (runs || hurry || wait || o.mate || o.zone) o.pause = 0;
      else if ((o.stroll -= dt) <= 0 && o.e.half > 1 && along > 4 && along < l - 5) {
        o.pause = 1.4 + this.dice() * 3; o.stroll = 35 + this.dice() * 55;
      }
      if (o.pause > 0) { o.pause -= dt; slow = 0; }
      if (hurry) this.part(o); else if (wait) slow = 0; else if (o.mate) {
        // face to face, an arm's length apart
        const p = o.mate, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1; gx = dx / d; gz = dz / d; slow = d > 1.15 ? 0.5 : 0;
        if ((o.chat -= dt) < 0 || d > 4 || !p.walker.group.visible) this.part(o); else if (Math.floor(o.chat / 4.3) % 2 !== Math.floor((o.chat + dt) / 4.3) % 2) { if (o.leads) { o.says = !(p.says = o.says); this.says?.('chat', o.says ? o : p, ++o.turns); } }
      } else if (o.zone) slow = Math.max(slow, 1.12);
      if (o.heed) {
        const h = o.heed, to = h.to ?? this.last, dx = to.x - o.x, dz = to.z - o.z, d = Math.hypot(dx, dz) || 1; h.left -= dt;
        if (h.left < 0 || runs || hurry > 2 || o.zone) o.heed = null;
        else if (!o.phones) {
          gx = dx / d; gz = dz / d; slow = d > h.near ? 1.15 : 0; o.pause = 0;
          if (h.helps) { if (!h.said && (d < h.near + 1 || h.left < HELP.lasts / 2)) { h.said = true; if (d < 9) this.says?.('okay', o); } if (!to.fallen) h.left = Math.min(h.left, 2); }
        }
      }
      if (o.phones && !hurry) { slow = 0; this.part(o); }   // he calls the police (src/play/police.js)
      if (staying && !hurry && !o.phones && (o.routine.activity==='work' || o.routine.activity==='stay')) {
        const p=o.routine.place, [x,z]=p.door ?? [p.x,p.z];
        if (Number.isFinite(x) && Number.isFinite(z)) { gx=x-o.x; gz=z-o.z; }
      }
      if (!runs && !hurry && !player.strikes && player.long > 0 && player.long < 0.5) { const way = aside(this, o, player, gx, gz, slow * o.pace, dt); if (way) { gx = way.x; gz = way.z; slow = way.slow; } } else o.aside = null;
      if (o.glare > 0) {   // at who ran into him
        o.glare -= dt; const dx = player.x - o.x, dz = player.z - o.z; if (!runs && !danger && Math.hypot(dx, dz) < 12) { gx = dx; gz = dz; slow = hurry = 0; } else o.glare = 0;
      }
      hurry ||= 1;
      const turn = Math.atan2(-gx, -gz) - o.yaw; o.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * (hurry > 2 ? 14 : runs ? 9 : 5));
      if (o.reel) slow *= 0.3; o.v += ((runs ? Math.max(pace(o) * (slow < 1 ? 0.7 : 1), o.pace * hurry) : o.pace * slow * hurry) - o.v) * Math.min(1, dt * 6);
      const p = { x: o.x - Math.sin(o.yaw) * o.v * dt, z: o.z - Math.cos(o.yaw) * o.v * dt };
      p.x += pushed[0]; p.z += pushed[1];
      if (!o.e.high) {
        this.blocks.push(p, 0.24, this.ground.at(p.x, p.z));
        // Who is pushed aside comes back before he steps on the road or on green, unless he runs for his life.
        const {kinds}=this.ground, off=kinds && !runs && !o.e.may && !kinds.walks(p.x,p.z) && kinds.walks(o.x,o.z);
        if (o.heed && (off || this.ground.bed?.(p.x,p.z))) { p.x=o.x; p.z=o.z; o.heed.near=Infinity; }   // from the kerb, he does not step on the road
        else if (off || this.ground.bed?.(p.x,p.z)) {
          p.x=o.x; p.z=o.z; o.side=0;
          const centre={x:ax+dx*along,z:az+dz*along};
          const f=Math.min(1,dt*4);
          centre.x=o.x+f*(centre.x-o.x); centre.z=o.z+f*(centre.z-o.z);
          if (!this.ground.bed?.(centre.x,centre.z) && !this.blocks.push(centre,.24,this.ground.at(centre.x,centre.z))) Object.assign(p,centre);
        }
      }
      const step = Math.hypot(p.x - o.x, p.z - o.z); o.x = p.x; o.z = p.z;
      if ((o.stuck = o.v > 0.2 && step < o.v * dt * 0.35 ? o.stuck + dt : Math.max(0, o.stuck - dt)) > 1.2) {
        if (o.routine) o.routine.blocked=o.e;
        [o.from, o.to] = [o.to, o.from]; o.side = -o.side; o.stuck = 0;
        if ((o.tries=(o.tries || 0)+1)>3) { o.tries = 0; this.routines?.release(o); o.x = 1e6; this.part(o); continue; }
        o.plan = o.zone = null;
      }
      const [ya, yb] = [this.nodes[o.from][2], this.nodes[o.to][2]], t = Math.min(1, Math.max(0, along / l)); o.y += ((o.e.high ? ya + (yb - ya) * t : this.ground.top(o.x, o.z)) - o.y) * Math.min(1, dt * 14);
      const far = Math.hypot(o.x - camera.position.x, o.z - camera.position.z), w = o.walker;
      w.group.position.set(o.x, o.y, o.z); w.group.rotation.y = o.yaw; w.detail(far > NEAR, far < SHADOWS, far); w.move(step > 1e-5 ? o.v : 0, dt); if (o.reel) { reels(w, o.reel.t += dt, o.reel); if (o.reel.t > 1) o.reel = null; } else if (o.glare > 0) w.talk(true); if (o.phones) { const { rArm, rFore } = w.bones; rArm.rotation.set(-0.75, 0, -0.35); rFore.rotation.set(-2.25, 0, 0); } else if (o.mate && o.v < 0.3) w.talk(o.says);
    }
    this.group.updateMatrixWorld(true);
    Walker.write();
  }
}

export const loadWalks = async () => (await fetch(`${import.meta.env.BASE_URL}people/walks.json`)).json();
