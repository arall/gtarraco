// Drives src/street/driving.js without the game, on a flat place, a kerb, a slope and against a wall, and says how the car behaves.
// usage: node scripts/checks/drive_check.mjs
import { readFileSync } from 'node:fs';
import start from 'jolt-physics/wasm-compat';
import { Blocks } from '../../src/engine/blocks.js';
import { Driving, harm } from '../../src/street/driving.js';

const Jolt = await start(), kind = { L: 4.2, W: 1.78, H: 1.45, base: 2.6, axles: [0.85, 3.45], track: 0.778, radius: 0.31 }, deg = 180 / Math.PI;
let bad = 0; const check = (name, ok, more) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };

let last = null;
function place({ top = () => 0, walls = [], passing = () => [], more = {}, fps = 60, stays = () => true, kind: own = kind } = {}) {
  const blocks = new Blocks(); for (const [a, b, h, own] of walls) Object.assign(blocks.add(a, b, h), own);
  const stand = (c) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), at = (x, z) => top(c.x + x * k + z * s, c.z - x * s + z * k), [a, b, d, e] = [at(-0.75, -1.27), at(0.75, -1.27), at(-0.75, 1.27), at(0.75, 1.27)]; c.y = (a + b + d + e) / 4; c.pitch = Math.atan((a + b - d - e) / 4 / 1.27); c.roll = Math.atan((b + e - a - d) / 4 / 0.75); };
  last?.end();
  const me = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, rolled: 0 }, car = { kind: own }, d = last = new Driving(Jolt, { ground: { top, at: top }, blocks, stand, stays, passing, kind: () => kind, ...more });
  /** Until `each` gives false; the seconds it took. */
  const run = (seconds, keys = {}, each) => { for (let i = 0; i < Math.round(seconds * fps); i++) { d.update(me, car, { want: 0, ...keys }, 1 / fps); if (each?.(i / fps) === false) return i / fps; } return seconds; };
  return { me, car, d, run };
}

{ const { me, car, run } = place(); run(3); check('stands level and still', Math.abs(car.y) < 0.02 && Math.abs(car.pitch * deg) < 0.4 && Math.hypot(me.x, me.z) < 0.02, `${(car.y * 100).toFixed(1)} cm, nose ${(car.pitch * deg).toFixed(2)} degrees`); }

{ const { me, car, d, run } = place(), t = run(40, { gas: true }, () => me.v < 100 / 3.6); check('0 to 100 km/h', t > 9 && t < 15, `${t.toFixed(1)} s`);
  check('wheels turn with the road', Math.abs(d.vehicle.GetWheel(2).GetAngularVelocity() * kind.radius - me.v) < 1, `${(d.vehicle.GetWheel(2).GetAngularVelocity() * kind.radius).toFixed(1)} and ${me.v.toFixed(1)} m/s`);
  const z = me.z; let dive = 0; run(10, { back: true }, () => { dive = Math.min(dive, car.pitch); return me.v > 0.6; }); check('and to a stop', z - me.z > 33 && z - me.z < 60 && dive * deg < -0.5, `${(z - me.z).toFixed(1)} m, nose ${(dive * deg).toFixed(1)} degrees`);
  run(3, { back: true }); check('goes back', me.v < -2, `${(me.v * 3.6).toFixed(0)} km/h`); }

{ const stops = (own) => { const { me, run } = place({ kind: own }); run(90, { gas: true }, () => me.v < 100 / 3.6); const z = me.z; run(12, { back: true }, () => me.v > 0.6); return z - me.z; }, car = stops({ ...kind, kg: 1300, kw: 85 }), van = stops({ L: 5.932, W: 2.02, H: 2.62, base: 3.665, axles: [1.2, 4.865], track: 0.898, radius: 0.328, kg: 3500, kw: 120 });
  check('a van needs longer to stop than a car', van > car * 1.05 && van < car * 1.5, `${van.toFixed(1)} and ${car.toFixed(1)} m`); }

{ const { me, run } = place(); let x0 = 9, x1 = -9; run(1, { gas: true }); run(30, { want: 1 }, (t) => { x0 = Math.min(x0, me.x); x1 = Math.max(x1, me.x); return t < 1 || me.x < x0 + 0.5 || true; }); check('A goes to the left', x0 < -2 && x1 < 1, `${x0.toFixed(1)} to ${x1.toFixed(1)} m`); }

for (const v of [50, 90]) {
  const { me, d, car, run } = place(); run(60, { gas: true }, () => me.v < v / 3.6);
  let slip = 0, lean = 0; run(3, { want: 1, gas: true }, () => { slip = Math.max(slip, Math.abs(d.slip)); lean = Math.min(lean, car.roll); });
  check(`bend at ${v} km/h`, slip * deg < 14 && lean * deg < -1 && lean * deg > -8 && Math.abs(me.yaw) > 0.5, `slips ${(slip * deg).toFixed(1)}, leans ${(lean * deg).toFixed(1)} degrees`);
}

{ const { me, d, run } = place(); run(60, { gas: true }, () => me.v < 60 / 3.6); let slip = 0;
  run(0.9, { want: 1, hand: true }, () => { slip = Math.max(slip, Math.abs(d.slip)); }); check('hand brake: the tail comes round', slip * deg > 20, `${(slip * deg).toFixed(0)} degrees`);
  run(2.5, { gas: true }); check('and it is caught again', Math.abs(d.slip) * deg < 6 && me.v > 2, `${(d.slip * deg).toFixed(1)} degrees, ${(me.v * 3.6).toFixed(0)} km/h`); }

{ const kerb = (x, z) => 0.13 * Math.min(1, Math.max(0, (-z - 20) * 2)), { me, car, run } = place({ top: kerb }); let high = 0, drawn = 0;
  run(12, { gas: true }, () => { high = Math.max(high, car.y); drawn = Math.max(drawn, ...car.sprung.map((w) => Math.abs(w.up))); return me.z > -35; }); run(6, { back: true }, () => me.v > 0.6); run(3);
  check('up a kerb', high > 0.13 && high < 0.35 && drawn > 0.01 && Math.abs(car.y - 0.13) < 0.02, `up to ${high.toFixed(2)} m, wheels move ${(drawn * 100).toFixed(1)} cm`); }

{ const fleet = JSON.parse(readFileSync('public/cars/catalogue.json')), sizes = Object.values(fleet).map((c) => c.size).sort((a, b) => a[0] - b[0]), worst = { high: 0, tilt: 0 };
  for (const [L, W, H, base] of [sizes[0], [4.2, 1.78, 1.45, 2.6], sizes.at(-1)]) for (const kerb of [0.13, 0.2]) for (const v of [20, 30, 40, 50, 60, 80, 100]) for (const slant of [0, 0.6]) {
    const own = { ...kind, L, W, H, base, axles: [(L - base) / 2, (L + base) / 2] }, { me, car, d, run } = place({ kind: own, top: (x, z) => (-z - x * slant > 25 ? kerb : 0) }); run(0.5);
    d.bodies.SetLinearVelocity(d.body.GetID(), d.vec(0, 0, -v / 3.6)); for (let i = 0; i < 4; i++) d.vehicle.GetWheel(i).SetAngularVelocity(v / 3.6 / own.radius); d.gears.Set(v < 35 ? 1 : v < 65 ? 2 : 3, 1); d.engine.SetCurrentRPM(3000);
    run(9, { gas: true }, () => { worst.high = Math.max(worst.high, car.y - kerb); worst.tilt = Math.max(worst.tilt, Math.abs(car.pitch), Math.abs(car.roll)); return me.z > -45; }); if (me.z > -45) worst.high = Infinity;
  }
  check('no kerb throws it into the air, at 20 to 100 km/h', worst.high < 0.15 && worst.tilt * deg < 12, `${(worst.high * 100).toFixed(0)} cm, ${(worst.tilt * deg).toFixed(0)} degrees at worst`); }

{ const { me, car, run } = place({ top: (x, z) => -0.1 * z + 0.05 * x }); run(1); const x = me.x, z = me.z; run(5); check('stands on a slope', Math.hypot(me.x - x, me.z - z) < 0.05 && Math.abs(car.pitch - 0.0997) < 0.01, `${Math.hypot(me.x - x, me.z - z).toFixed(3)} m, nose ${(car.pitch * deg).toFixed(1)} degrees`); }

{ const { me, d, run } = place({ walls: [[[-20, -40], [20, -40], 5]] }); let v = 0; run(8, { gas: true }, () => { v = Math.max(v, me.v); return me.z > -37; }); run(0.5);
  check('stops at a wall', me.z > -38.2 && d.speed < v * 0.3 + 1, `${(v * 3.6).toFixed(0)} km/h before, ${(d.speed * 3.6).toFixed(0)} after, nose at ${(me.z - 2.1).toFixed(2)}`); }

{ const post = [[[0.6, -30.1], [0.8, -29.9], 1.2], [[0.6, -29.9], [0.8, -30.1], 1.2]], { me, run } = place({ walls: post }); run(6, { gas: true }); check('a post at one side turns it', Math.abs(me.yaw) > 0.05, `${(me.yaw * deg).toFixed(0)} degrees`); }

{ const at = (weight) => { const thing = { x: 0, y: 0, z: -30, turn: 0, r: 0.12, high: 4, weight }; return [[[-0.1, -30.1], [0.1, -29.9], 1.2, { thing }], [[-0.1, -29.9], [0.1, -30.1], 1.2, { thing }]]; };
  const knock = (weight, until) => { const down = []; let last = null, v = 0; const p = place({ walls: at(weight), more: { felled: (t) => { down.push(t); down.lands = []; down.at = p.d.ticks; }, landed: (t, x, s) => down.lands.push([(p.d.ticks - down.at) / 120, s]), moved: (t, x, q, rests) => { last = { q, x, rests }; }, dented: (c, x, w, s) => { down.dent = s; } } }); for (let i = 0; i < 900; i++) { p.run(1 / 60, { gas: p.me.v < until }); v = Math.max(v, p.me.v); } return { ...p, down, last, v }; };
  const lamp = knock([110, 7, 2.2], 60); check('a lamp falls', lamp.down.length === 1 && lamp.me.z < -31 && Math.abs(lamp.last.q[0]) + Math.abs(lamp.last.q[2]) > 0.4 && lamp.down.dent > 3, `${lamp.down.length}, dent of ${lamp.down.dent?.toFixed(1)} m/s, car at ${lamp.me.z.toFixed(0)}`);
  check('and is heard on the ground', lamp.down.lands.length > 0 && lamp.down.lands.length < 9 && Math.max(...lamp.down.lands.map((l) => l[1])) > 3, lamp.down.lands.map(([t, s]) => `${t.toFixed(2)} s ${s.toFixed(1)} m/s`).join(', '));
  const slow = knock([110, 7, 2.2], 3); check('but not at a walk', slow.down.length === 0 && slow.me.z > -28.5 && slow.me.z < -27, `car at ${slow.me.z.toFixed(1)}`); }

{ const c = { name: 'a', x: 0, y: 0, z: -20, yaw: 0, pitch: 0, roll: 0 }, walls = [[[-0.9, -22.1], [-0.9, -17.9], 1.4, { car: c }]]; let to = null, dents = 0; const { me, run, d } = place({ walls, more: { moved: (w, p, q, rests) => { to = p; to.rests = rests; }, dented: () => { dents++; } } });
  run(3.5, { gas: true }); run(6, { back: true }, () => me.v > 0.3); d.remove(); for (let i = 0; i < 300; i++) d.rest(1 / 60); check('a parked car is pushed away and comes to rest', to && to[2] < -20.5 && Math.abs(to[1]) < 0.1 && to.rests && dents > 1, `to ${to?.map((v) => v.toFixed(2))}, ${dents} dents`); }

{ let gone = 0; const w = {}, car = { name: 'a', ...kind }, own = { name: 'a' }; let z = -40; const { me, run } = place({ passing: () => (gone ? [] : [{ who: w, x: 0, y: 0, z: z += 5 / 60, yaw: Math.PI, v: 5, long: 2.1, car }]), more: { knocked: () => { gone++; return own; } } }); run(6, { gas: true }); check('a car of the traffic is knocked out of its lane', gone === 1, `${gone}, ${me.z.toFixed(1)}`); }

{ const other = { who: {}, x: 0, y: 0, z: -12, yaw: 0, long: 2, wide: 0.9, high: 1.4 }, { me, run } = place({ passing: () => [other] }); run(4, { gas: true }); check('stops at a car', me.z > -8.2, `at ${me.z.toFixed(1)}`); }

{ const { me, run } = place({ stays: (x, z) => z > -30 }); run(6, { gas: true }); const z = me.z; run(3, { back: true }); check('stays in the town and comes back', z > -28 && me.z > z + 1, `${z.toFixed(1)}, then ${me.z.toFixed(1)}`); }

{ const ends = [30, 60, 144].map((fps) => { const { me, run } = place({ fps }); run(4, { gas: true }); run(0.5, { want: 1, hand: true }); run(1, { gas: true }); return me; });
  const off = Math.max(...ends.map((m) => Math.hypot(m.x - ends[1].x, m.z - ends[1].z))); check('the same at 30, 60 and 144 frames', off < 1.5, `${off.toFixed(2)} m apart: ${ends.map((m) => `${m.x.toFixed(2)},${m.z.toFixed(2)}`).join('  ')}`); }

{ const { me, run, d } = place(); run(1); const t = performance.now(); run(10, { gas: true, want: 0.3 }); console.log(`a frame: ${((performance.now() - t) / 600).toFixed(2)} ms`); const x = me.x; for (let i = 0; i < 40; i++) { me.x += 0.5; d.update(me, { kind }, { want: 0 }, 1 / 60); } check('takes forty cars one after the other', me.x > x + 15, ''); }

{ const { me, d, run } = place(); let most = 0; const loud = (s, k) => { most = 0; run(s, k, () => { most = Math.max(most, d.skid); }); return most; };
  const calm = [loud(5, { gas: true }), loud(2, { gas: true, want: 1 }), loud(1, {}), loud(0.15, { back: true })], hard = loud(1, { back: true }); loud(4, { gas: true }); const hand = loud(0.8, { want: 1, hand: true });
  check('tyres squeal only when they should', Math.max(...calm) < 0.05 && hard > 0.3 && hand > 0.6, `start, bend, rolling, a touch of the brake ${calm.map((v) => v.toFixed(2))}; hard brake ${hard.toFixed(2)}, hand brake ${hand.toFixed(2)}`); }

{ const after = (hits, v = 0) => { const p = place(); for (const h of hits) harm(p.car, kind, ...h); const t = p.run(60, { gas: true }, () => p.me.v < (v || 80) / 3.6); return { ...p, t }; };
  const whole = after([]), nose = after([[0, -2.1, 14], [0, -2.1, 14]]), corner = after([[-0.8, -1.6, 14]], 50), other = after([[0.8, -1.6, 14]], 50), pulled = other.me.yaw; other.run(2, { gas: true, want: 1 }); const touch = after([[0.8, -1.6, 3.5]]);
  check('a broken nose costs power', nose.t > whole.t * 1.3 && nose.t < 45, `0 to 80 in ${whole.t.toFixed(1)} s, then in ${nose.t.toFixed(1)} s`);
  check('and nothing else', Math.abs(nose.me.yaw) < 0.01, `${(nose.me.yaw * deg).toFixed(1)} degrees`);
  check('a bent wheel pulls to its side', corner.me.yaw > 0.1 && pulled < -0.1, `${(corner.me.yaw * deg).toFixed(0)} and ${(pulled * deg).toFixed(0)} degrees on the way to 50`);
  check('but one can steer against it', other.me.yaw > pulled + 0.3, `${((other.me.yaw - pulled) * deg).toFixed(0)} degrees back`);
  check('a light knock harms nothing', !touch.car.harm, ''); }

{ const hit = (x) => { const p = place({ walls: [[[x - 0.4, -40], [x + 0.4, -40], 5]] }); p.run(8, { gas: true }, () => p.me.z > -37.6); p.run(0.5); return p.car.harm; }, left = hit(-0.9), flat = hit(0);
  check('a wall bends the wheel it strikes', left?.bent[0] > 0.2 && left.bent[1] === 0 && flat?.engine > 0.1 && Math.abs(flat.bent[0] - flat.bent[1]) < 0.05, JSON.stringify([left, flat])); }

{ const read = (n) => JSON.parse(readFileSync(`public/cars/${n}.json`)), catalogue = read('catalogue'), { cars } = read('fleet'), times = {};
  for (const [name, { size: [L, W, H, base], body }] of Object.entries(catalogue)) {
    const { kg, kw } = cars[name], first = (L - base) * 0.53, own = { L, W, H, base, axles: [first, first + base], track: W / 2 - 0.112, radius: Math.min(0.328, Math.max(0.294, W * 0.18)) + (body === 'suv' ? 0.027 : 0), kg, kw };
    const { me, car, run } = place({ kind: own }); run(1); const still = Math.abs(car.y); times[name] = run(60, { gas: true }, () => me.v < 100 / 3.6); let lean = 0; run(2, { gas: true, want: 1 }, () => { lean = Math.min(lean, car.roll); });
    if (!(kg > 800 && kw > 30 && still < 0.03 && lean * deg > -8 && lean * deg < -2 && times[name] < 25)) check(name, false, `${kg} kg, ${kw} kW, ${still.toFixed(2)} m, leans ${(lean * deg).toFixed(1)}, ${times[name].toFixed(1)} s`);
  }
  const list = Object.entries(times).sort((a, b) => a[1] - b[1]); check('every model drives in its own way', list.at(-1)[1] > list[0][1] * 1.25, `0 to 100: ${list.map(([n, t]) => `${n} ${t.toFixed(1)}`).join(', ')}`); }

process.exit(bad ? 1 : 0);
