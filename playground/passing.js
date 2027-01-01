// Small, repeatable road layouts shared by the view and the headless checks.
import { Traffic } from '../src/street/traffic.js';
import { indicate } from '../src/street/indicators.js';

export function scene(name, eager = 1) {
  const lane = (a,b,p,next = []) => ({ a,b,p,next, v:36, k:'residential', i:0,n:1 });
  const lanes = [lane(0,1, [[-25,0],[160,0]]), lane(1,0, [[160,-3.2],[-25,-3.2]])];
  if (name === 'block') {
    lanes[0].p[0][0] = 28;
    lanes.push(lane(2,0,[[-25,0],[20,0]], [[0,[[20,0],[28,0]],0],[3,[[20,0],[22,0.3],[24,1.3],[26,3.3],[28,6]],0.9]]),
      lane(0,3,[[28,6],[80,70]]));
  }
  const traffic = new Traffic(null, { kinds:{}, wheels:{}, stand(c) { c.y = c.pitch = c.roll = 0; } }, { lanes });
  traffic.kinds.test = { k:{ L:4.4, W:1.8, axles:[0.9,3.5] } };
  traffic.debugPassing = true;
  const car = (x, id = 0, v = 9) => {
    const lane = traffic.lanes[id];
    const c = { name:'test', lane, s:Math.abs(x-lane.p[0][0]), v, eager, next:lane.turns[0],
      temper:(eager-.84)/.28, fear:0, more:[], way:0, calm:0, noside:0, presses:0, alarm:0, warned:0, flashes:0,
      rolled:0, steer:0, stuck:0, waits:0, rush:0, yields:new Set(), holds:new Set(), past:new Set(), dare:0 };
    traffic.pose(c,1); traffic.all.push(c); return c;
  };
  const others = [], west = -Math.PI/2;
  const lead = car(name === 'block' ? 36 : 9, 0, name === 'siren' ? 6 : 9);
  if (name === 'bike' || name === 'sprint') others.push({ x:26, z:0.55, yaw:west, long:0.9, wide:0.35, v:3.5 });
  else if (name === 'siren') car(-5,0,13).chase = { far:new Map(), siren:true };
  else if (name === 'block') {
    others.push({ x:50, z:-1.6, yaw:0, long:6, wide:1.25, v:0 });
    car(-19,2,6);
  } else {
    others.push({ x:36, z:0.94, yaw:west, long:2.15, wide:0.9, v:0 });
    if (name === 'meet') car(78,1,10);
  }
  function step(dt) {
    if (name === 'sprint' && traffic.time>=2-1e-8) others[0].v=8;
    traffic.time += dt;
    for (const o of others) o.x += o.v*dt;
    traffic.hear();
    for (const c of traffic.all) if (c.lane) { traffic.drive(c,dt,others,[]); if (c.lane) indicate(traffic,c); }
  }
  return { traffic, lead, others, step };
}
