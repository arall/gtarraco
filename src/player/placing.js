import * as THREE from 'three';
import { PLACES } from './places.js';

/** Where the player is and what he is in: on and off the bike, in and out of cars, up in the air and down again, jumps. */
export function setupPlacing(my) {
  const { camera, city, ground, blocks, zone, roads, mapOnly, cars, traffic, trains, under, bike, mine, reflectStreet, me, look, fly } = my;

  /** Out of walls, moving cars and trains. */
  const push = (p, r, y) => { const wall = blocks.push(p, r, y); if (me.mode !== 'foot' && under.well(p.x, p.z)) { const x = me.x - p.x, z = me.z - p.z, l = Math.hypot(x, z) || 1; p.x = me.x; p.z = me.z; return { x: x / l, z: z / l }; } return trains?.push(p, r, y) || traffic?.push(p, r) || wall; };
  function put(x, z, yaw) {
    my.play?.jack?.stop(); my.tumbles?.stop(); my.mount?.stop();
    my.play?.transit?.clear();
    const taxi = my.play?.calls?.taxi;
    if (taxi) my.play.calls.finish(taxi);
    if (fly.on) fly.y += ground.top(x, z) - ground.top(me.x, me.z);   // as high over the new place as over the old one
    Object.assign(me, { x, z, yaw, v: 0, steer: 0, lean: 0, y: ground.top(x, z), low: false });
    look.yaw = look.pitch = 0;
  }

  function go(place) {
    put(place.x, place.z, Math.atan2(-(place.to[0] - place.x), -(place.to[1] - place.z)));
  }

  /** Down from the bike, into a car, out of it. */
  const doors = (x, z) => { my.sound.knock('open', 0.3, x, z); my.sound.knock('shut', 0.45, x, z, 0.62); };
  /** Into a car that stands there. Who takes one that is not his had better not be seen. */
  function board(c, quiet) {
    my.car = cars.take(c); reflectStreet(my.car.material); mine.add(my.car.group); put(c.x, c.z, c.yaw); me.mode = 'car'; if (!quiet) doors(c.x, c.z);
    if (!c.taken) { c.taken = true; my.play.wrong('steal'); }
  }
  /** What one on foot would get on here: { bike }, { car }, or { jack } for one that somebody drives; or null. */
  function offer() {
    if (mapOnly || me.low || me.mode !== 'foot' || my.tumbles?.on || my.mount?.on) return null;
    if (my.play?.jack?.on) return null;
    const c = cars.nearest(me.x, me.z), b = bike.group.position, jack = my.play?.jack?.near(), far = (o) => (o ? Math.hypot(o.x - me.x, o.z - me.z) : Infinity);
    if (bike.group.visible && far(b) < 2 && far(c) > 2.4 && far(jack) > 2.4) return { bike };
    if (jack && far(jack) < far(c)) return { jack };
    return c ? { car: c } : null;
  }
  /** `quick`: at once, without opening a door. */
  function change(quick) {
    if (mapOnly || me.low || my.tumbles?.on || my.mount?.on || my.play?.transit?.trip || my.play?.jack?.on || my.play?.calls?.riding) return;
    if (me.mode === 'foot') {
      const to = offer(), b = bike.group.position;
      if (to?.bike && !quick && my.mount?.begin()) return; if (to?.bike) { put(b.x, b.z, bike.group.rotation.y); me.mode = 'bike'; } else if (to?.jack) my.play.jack.begin(to.jack); else if (to) { if (quick || !my.play?.jack?.parked.begin(to.car)) board(to.car); } else return;
    } else {
      if (Math.abs(me.v) > 2.5) return;
      if (me.mode === 'bike' && !quick && !fly.on && my.mount?.leave()) { me.mode = 'foot'; return; }
      const wide = me.mode === 'car' ? my.car.kind.W / 2 + 0.45 : 0.6, yaw = me.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
      // on the left as one does, or on the right where a wall is
      const side = [-1, 1].find((q) => blocks.free(me.x, me.z, me.x + q * c * (wide + 0.3), me.z - q * s * (wide + 0.3), me.y + 0.5) === 1) ?? -1;
      const parked = !quick && me.mode === 'car' && side < 0 && !fly.on ? my.play?.jack?.parked : null, own = my.car;
      if (me.mode === 'car') Object.assign(own, { x: me.x, z: me.z, yaw });
      if (parked?.lets(own)) { my.driving?.remove(); cars.leave(own, true); my.car = null; me.mode = 'foot'; const [x, z] = [me.x, me.z]; put(x, z, yaw); parked.out(own); return; }
      if (me.mode === 'car') { my.driving?.remove(); cars.leave(own); my.car = null; doors(me.x, me.z); }
      put(me.x + side * c * wide, me.z - side * s * wide, yaw);
      me.mode = 'foot';
    }
  }

  /** Puts the player somewhere on foot, out of whatever he is in; without a place, where a new game begins. */
  function settle(x, z, yaw) {
    if (me.mode === 'car') { my.driving?.remove(); cars.leave(Object.assign(my.car, { x: me.x, z: me.z, yaw: me.yaw })); my.car = null; }
    fly.on = false; me.mode = 'foot'; my.third = true; bike.group.visible = false; if (x === undefined) go(zone?.place ?? PLACES[1]); else put(x, z, yaw);
  }
  /** What src/play/ does with the driven car. A car at home is kept as { name, year, colour, code, hurt, harm }. */
  const garage = {
    get car() { return me.mode === 'car' ? my.car : null; },
    mend() { cars.mend(my.car); }, paint(colour) { cars.paint(my.car, colour); },
    keep(x, z, yaw) {
      const c = my.car, { name, year, code, hurt = 0, harm = null } = c, kept = { name, year, colour: `#${c.colour.getHexString()}`, code: [code.x, code.y, code.say], hurt, harm };
      my.driving?.remove(); my.car = null; me.mode = 'foot'; cars.fold(c); settle(x, z, yaw); return kept;
    },
    /** Onto the nearest free piece of road, with the player in it; false when there is none. */
    out(kept, x, z) {
      const busy = [...cars.all, ...(traffic?.all.filter((c) => c.lane) ?? [])], spots = roads.lanes.flatMap(({ p }) => p.slice(1).map(([bx, bz], i) => ({ x: (p[i][0] + bx) / 2, z: (p[i][1] + bz) / 2, yaw: Math.atan2(p[i][0] - bx, p[i][1] - bz) })));
      const s = spots.map((q) => ({ ...q, d: Math.hypot(q.x - x, q.z - z) })).filter((q) => q.d < 120 && !busy.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < 6)).sort((a, b) => a.d - b.d)[0]; if (!s || !cars.kinds[kept.name]) return false;
      const c = cars.stand({ name: kept.name, year: kept.year, colour: new THREE.Color(kept.colour), code: Object.assign(new THREE.Vector2(kept.code[0], kept.code[1]), { say: kept.code[2] }), x: s.x, z: s.z, yaw: s.yaw, taken: true });
      cars.all.push(c); cars.stop(c); board(c); if (kept.hurt) Object.assign(c, { hurt: kept.hurt, harm: kept.harm ?? undefined }); my.third = true; return true;
    },
  };
  /** Metres to the nearest thing one could get on. */
  function reach() { const b = bike.group.position, c = [cars?.nearest(me.x, me.z), my.play?.jack?.near()].filter(Boolean).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0]; return Math.min(bike.group.visible ? Math.hypot(b.x - me.x, b.z - me.z) : Infinity, c ? Math.max(0, Math.hypot(c.x - me.x, c.z - me.z) - 0.8) : Infinity); }
  /** What a car or train that runs into one costs. */
  const run = (hit) => { if (hit?.into > 2) my.play.hurt((hit.into - 2) * 0.06); };

  function callBike() {
    if (me.mode !== 'foot' || me.low || my.tumbles?.on || my.mount?.on || my.play?.transit?.trip || my.play?.jack?.on || my.play?.calls?.riding) return;
    const x = me.x + Math.cos(me.yaw) * 0.9, z = me.z - Math.sin(me.yaw) * 0.9;
    bike.group.visible = true; bike.group.position.set(x, ground.top(x, z), z); bike.group.rotation.set(0, me.yaw, 0, 'YXZ');
  }

  /** For fingers: one button calls the bike and gets on it, or gets off whatever one is in. */
  function swap() { if (fly.on || my.intro < 1) return; if (me.mode === 'foot') callBike(); my.third = true; change(); }

  function rescue() {
    if (my.play?.calls?.taxi) { my.play.calls.finish(my.play.calls.taxi,'cabCancelled'); return; }
    if (my.play?.transit?.trip) {
      const {x,z,yaw}=my.play.transit.trip.origin;
      put(x,z,yaw); return;
    }
    let best = null;
    for (const r of city.roads) for (let i = 0; i + 1 < r.p.length; i++) {
      const [a, b] = [r.p[i], r.p[i + 1]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, d = Math.hypot(x - me.x, z - me.z);
      if (ground.inside(x, z, 20) && r.k !== 'motorway' && (!best || d < best.d)) best = { d, x, z, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) };
    }
    put(best.x, best.z, best.yaw);
  }

  function inHouse(x, z) {
    return city.buildings.some(({ gone, r: [r] }) => {
      let within = false;
      if (!gone) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) within = !within;
      return within;
    });
  }

  function takeOff() {
    if (my.play?.transit?.trip || my.play?.calls?.riding) return; my.play?.jack?.stop();
    Object.assign(fly, { on: true, y: camera.position.y, rise: 30, vx: 0, vy: 0, vz: 0 });
    Object.assign(me, { yaw: me.yaw + look.yaw, v: 0, steer: 0, lean: 0, low: false });
    look.yaw = 0; look.pitch = Math.min(look.pitch, -0.45); my.intro = 1;
  }

  function land() {
    const yaw = me.yaw;
    fly.on = false;
    if (inHouse(me.x, me.z) || !ground.inside(me.x, me.z, 12) || ground.at(me.x, me.z) < -0.25) rescue();
    put(me.x, me.z, yaw);
  }

  function teleport(x, z) {
    if (!ground.inside(x,z,12) || ground.at(x,z)<0) return false;
    const carMode = me.mode === 'car';
    const clear = (a,b) => ground.inside(a,b,12) && ground.at(a,b)>=0 &&
      Math.hypot(a+429.1,b+92.6)>8 && Math.hypot(a-154.43,b-295.94)>4 &&
      !push({x:a,z:b}, carMode ? 2.4 : .8, ground.top(a,b)+.5) && !inHouse(a,b);
    let yaw = me.yaw;
    if (carMode || !clear(x,z)) {
      const options = [];
      for (const road of carMode ? city.roads : [...city.streets,...city.roads]) {
        if (road.k?.startsWith('motorway')) continue;
        for (let i=1;i<road.p.length;i++) {
          const [a,b] = road.p[i-1], dx = road.p[i][0]-a, dz = road.p[i][1]-b;
          const u = Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1)));
          const X = a+u*dx, Z = b+u*dz, d = Math.hypot(X-x,Z-z);
          if (d<85) options.push({X,Z,d,yaw:carMode ? Math.atan2(-dx,-dz) : Math.atan2(X-x,Z-z)});
        }
      }
      const spot = options.sort((a,b)=>a.d-b.d).find(p=>clear(p.X,p.Z));
      if (!spot) return false;
      x=spot.X; z=spot.Z; yaw=spot.yaw;
    }
    fly.on=false; put(x,z,yaw);
    my.arriving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    my.intro = my.arriving ? 0 : 1;
    my.tick = 0;
    return true;
  }

  Object.assign(my, { push, put, go, offer, board, change, settle, garage, reach, run, callBike, swap, rescue, takeOff, land, teleport });
}
