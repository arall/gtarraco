/** How the player moves, a step at a time: riding, walking, driving, flying; `pose` puts bike, body or car in its place. */
import { underfoot } from '../audio/steps.js';
import { isOldTown } from '../city/buildings.js';
import { signs } from '../street/indicators.js';
import { Paces, Stride } from '../street/stride.js';
import { Tumbles } from '../street/tumble.js';
import { Mount } from '../street/mount.js';

const WALKS = 1.55, RUNS = 5.2, CREEPS = 1.1, FALLS = 1.5;   // m/s on foot; metres of drop behind a wall over which he does not jump

export function setupMoving(my) {
  const { scene, ground, blocks, cars, traffic, trains, under, bike, walker, mine, shade, me, look, touch, fly, down, ahead, back, push, run } = my;

  function ride(dt) {
    const pedalling = ahead(), braking = back();
    const want = (down('KeyA', 'ArrowLeft') ? 1 : 0) - (down('KeyD', 'ArrowRight') ? 1 : 0) - (touch.on ? touch.x : 0);
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    const slope = (ground.at(me.x + fx * 0.8, me.z + fz * 0.8) - ground.at(me.x - fx * 0.8, me.z - fz * 0.8)) / 1.6;
    const power = my.play.sprint(down('ShiftLeft', 'ShiftRight'), dt) ? 1000 : 520, strong = power * (1 + 0.3 * my.play.skill.legs);
    let a = -9.81 * Math.max(-0.35, Math.min(0.35, slope)) * 0.8 - 0.0042 * me.v * Math.abs(me.v) - 0.12 * Math.sign(me.v) * Math.min(1, Math.abs(me.v) * 4);
    if (pedalling) a += Math.min(3.4, strong / 88 / Math.max(me.v, 0.5));
    if (braking) a += me.v > 0.15 ? -6 : -1.2;
    else if (!pedalling && Math.abs(me.v) < 0.35) { a = 0; me.v = 0; }
    me.v = Math.max(braking ? -1.4 : pedalling ? 0.3 : -0.5, Math.min(18, me.v + a * dt));

    const most = 0.62 / (1 + (me.v / 4.2) ** 2 * 0.9);
    me.steer += (want * most - me.steer) * Math.min(1, dt * 6);
    const turn = me.v * Math.tan(me.steer) / 1.05;
    me.yaw += turn * dt;
    me.lean += (Math.atan(me.v * turn / 9.81) - me.lean) * Math.min(1, dt * 7);

    const steps = Math.max(1, Math.ceil(Math.abs(me.v) * dt / 0.25));
    for (let i = 0; i < steps; i++) {
      const p = { x: me.x - Math.sin(me.yaw) * me.v * dt / steps, z: me.z - Math.cos(me.yaw) * me.v * dt / steps };
      if (!ground.inside(p.x, p.z, 12) || ground.at(p.x, p.z) < -0.25) { me.v = 0; break; }
      const hit = push(p, 0.5, ground.top(p.x, p.z)), before = me.v; run(hit);
      if (hit) {
        const into = -(Math.sin(me.yaw) * hit.x + Math.cos(me.yaw) * hit.z);
        if (into * me.v < 0) me.v *= Math.max(0, 1 + into * Math.sign(me.v) * 0.35);
        my.play.hurt((Math.abs(before) * Math.abs(into) - 6) * 0.03);
      }
      me.x = p.x; me.z = p.z;
    }
    me.rolled += me.v * dt;
    if (pedalling) me.pedal += Math.max(me.v, 1) / 5.2 * 2 * Math.PI * dt * 0.75;

    const y = ground.top(me.x, me.z);
    me.y += (y - me.y) * Math.min(1, dt * 22);
    me.pitch += (Math.atan(slope) - me.pitch) * Math.min(1, dt * 8);
  }

  const floor = (x, z) => (me.low ? under.space(x, z)?.floor ?? me.y : ground.top(x, z));
  const stride = my.stride = walker && new Stride(walker, floor), paces = new Paces(), last = { x: 0, z: 0 };
  const tumbles = my.tumbles = stride && new Tumbles({ me, look, walker, stride, paces, ground, crowd: my.crowd, driving: () => my.driving, hurt: (harm) => my.play.hurt(harm), heard: (...q) => my.sound?.knock(...q) });
  const mount = my.mount = stride && new Mount({ me, look, walker, bike, stride, ground, blocks, floor });
  const afoot = () => !tumbles.on && !mount.on && me.mode === 'foot' && !fly.on && my.intro >= 1 && !my.waiting && !my.play.paused && !my.play.jack?.on && !my.play.transit?.trip && !my.play.calls?.riding;
  /** Tells the sound of each foot that comes down: on what, how hard. */
  const stands = [false, false]; let trod = NaN;
  function treads() {
    stride.motion?.legs.forEach((leg, i) => {
      const on = !leg.swinging, lands = on && !stands[i]; stands[i] = on; if (!lands || !afoot()) return;
      const y = floor(leg.x, leg.z), off = Math.abs(y - trod); trod = y; const v = Math.abs(me.v); if (v < 0.25 && !(off > 0.05)) return;   // who turns on the spot is not heard
      const kind = ground.kinds?.kind(leg.x, leg.z); my.sound?.step(underfoot(kind, { old: isOldTown(leg.x, leg.z), steps: off > 0.09 && off < 0.4, beach: kind === 'other' && y < 4 && leg.x > 150 && leg.z > 250 && !ground.hard(leg.x, leg.z) }), Math.min(1, v / 5) * (1 - 0.6 * stride.low), i ? 1 : -1);
    });
  }
  let ducks = false, asks = 0;   // m/s the keys ask for
  function leap() { if (!stride || !afoot()) return; ducks = false; stride.jump(); }
  function duck() { if (stride && afoot()) ducks = !ducks; }
  /** In a jump he gets over a low wall, but not down from a height; the walls of houses are too high for it. */
  function over(p) {
    const clears = stride?.clears ?? 0, l = Math.hypot(p.x - me.x, p.z - me.z); if (!clears || l < 1e-4) return 0;
    const x = p.x + (p.x - me.x) / l * 0.8, z = p.z + (p.z - me.z) / l * 0.8, free = { ...p }; if (!blocks.push(free, 0.28, me.y)) return 0;
    return ground.top(x, z) > me.y - FALLS ? clears : 0;
  }

  function walk(dt) {
    if (tumbles?.on) return;
    if (!drivingAsked && cars?.nearest(me.x, me.z, 20)) askDriving();
    my.driving?.prepare(me.x, me.z);   // he may get into a car here
    const on = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0) + touch.y, side = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0) + touch.x;
    const goes = on || side; if (mount?.on) { me.mode = mount.walk(dt, !!goes) ?? me.mode; return; } if (my.play.jack?.on) { my.play.jack.walk(dt, !!goes); return; }
    const runs = my.play.sprint(goes && down('ShiftLeft', 'ShiftRight'), dt); if (runs) { ducks = false; askDriving(); }   // whoever runs may fall
    // towards where one looks; the eye stays, the body turns
    asks = (runs ? RUNS : !goes ? 0 : ducks ? CREEPS : WALKS) * (tumbles?.holds ?? 1); const was = me.yaw, p = paces.go(me, asks, goes ? me.yaw + look.yaw - Math.atan2(side, on) : me.yaw, dt, stride?.grip); let hit = null;
    if (ground.inside(p.x, p.z, 12) && ground.at(p.x, p.z) > -0.25) { if (me.low) me.low = under.hold(p, 0.28); else { hit = push(p, 0.28, ground.top(p.x, p.z) + over(p)); run(hit); me.low = under.well(p.x, p.z); } } else { p.x = me.x; p.z = me.z; paces.halt(); }
    const { vx, vz } = paces; paces.went(me, p.x, p.z, p.yaw, hit); look.yaw -= me.yaw - was; if (!me.low && tumbles && !tumbles.bump(hit, vx, vz)) tumbles.meets(vx, vz);
    me.y += ((me.low ? under.space(me.x, me.z).floor : ground.top(me.x, me.z)) - me.y) * Math.min(1, dt * 18);
  }

  /** Springs, tyres and knocks: src/street/driving.js. It comes when the player first walks near a car; the car stands still until it is there. */
  let drivingAsked = null;
  function askDriving() {
    drivingAsked ??= Promise.all([import('../street/jolt.js'), import('../street/knocks.js'), import('../street/ragdoll.js')]).then(async ([{ loadDriving }, { Knocks }, { Falls }]) => {
      my.knocks = new Knocks({ ground, blocks, cars, traffic, trains, under, changed: () => shade.soon(), heard: (...q) => my.sound.knock(...q), struck: (c, speed) => { if (c === my.car) { my.play.hurt((speed - 6) * 0.03); my.play.crash(speed); } else if (me.mode === 'car') my.play.cries?.dented(c, speed); }, fell: () => my.play.wrong('thing'), rammed: (c) => my.play.rammed(c) }); scene.add(my.knocks.smoke.points, my.knocks.skids.mesh); my.driving = await loadDriving(my.knocks); if (my.crowd) my.crowd.falls = new Falls(my.driving, ground);
    }).catch((e) => { console.error('no driving', e); drivingAsked = null; });
  }
  /** What is left of a car, 1 to 0: `hurt` adds up the m/s of its knocks. */
  const condition = (c) => Math.max(0, 1 - (c.hurt ?? 0) / 120);
  function drive(dt) {
    if (!my.driving) { askDriving(); return; }
    const goes = condition(my.car) > 0;   // a dead engine still lets one brake
    my.driving.skill = my.play.skill.wheel;
    my.driving.update(me, my.car, { dead: !goes, gas: goes && ahead(), back: back() && (goes || me.v > 0.5), hand: down('Space'), want: (down('KeyA', 'ArrowLeft') ? 1 : 0) - (down('KeyD', 'ArrowRight') ? 1 : 0) - (touch.on ? touch.x : 0) }, dt);
    if (my.car.lamps) signs(my.car, 0, { brakes: !!my.driving.stops || down('Space'), back: me.v < -0.3 }, my.car.lamps);
  }

  /** Puts what the player moves in its place. */
  function pose(dt) {
    mine.visible = !fly.on; me.stamp++; if (!(me.mode === 'foot' && !fly.on && !my.play?.jack?.on && !my.play?.transit?.trip && !my.play?.calls?.riding)) { if (tumbles?.on || tumbles?.reel) tumbles.stop(); stride?.drop(); ducks = false; }
    tumbles?.update(dt);
    if (me.mode !== 'foot' || fly.on) mount?.stop();
    if (me.mode === 'bike') {
      bike.group.position.set(me.x, me.y, me.z); bike.group.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); bike.group.updateMatrixWorld(true);
      bike.pose(me.rolled, me.pedal, me.steer, me.lean); walker?.ride(bike, me, dt);
    } else if (me.mode === 'foot') {
      if (tumbles?.on) ducks = false; else if (mount?.close) { ducks = false; mount.pose(dt); } else if (walker && !my.play.transit?.trip) { walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0, 'YXZ'); 
        // Taking a car has poses of its own, laid over the plain walk; who flies or rides along is not seen walking.
        if (my.play?.jack?.on || fly.on || my.play?.calls?.riding) walker.move(me.v, dt);
        else { const gone = Math.hypot(me.x - last.x, me.z - last.z), k = dt > 0 && gone < 1 ? 1 / dt : 0; stride.crouch(ducks); stride.update(dt, { x: me.x, y: me.y, z: me.z, yaw: me.yaw, look: me.yaw + look.yaw, ...(me.v || asks ? { goal: asks, rest: paces.rests(me, asks, stride.grip) } : {}), vx: (me.x - last.x) * k, vz: (me.z - last.z) * k }); tumbles.pose(); treads(); }
        my.play?.jack?.pose(dt);
      }
    } else {
      my.car.group.position.set(me.x, my.car.y, me.z); my.car.group.rotation.set(my.car.pitch, me.yaw, my.car.roll, 'YXZ');
      my.car.wheels.forEach(({ hub, w, q, front }, i) => {
        const s = my.car.sprung?.[i]; if (front) hub.rotation.y = me.steer;
        hub.position.y = my.car.kind.radius + Math.min(0.06, s?.up ?? 0);   // no further up than the arch has room
        w.rotation.set((q < 0 ? 1 : -1) * (s?.turned ?? me.rolled / my.car.kind.radius), q < 0 ? Math.PI : 0, 0.13 * (my.car.harm?.bent[i] ?? 0), 'YXZ');   // one that is bent wobbles
      });
    }
    last.x = me.x; last.z = me.z;
    // From the saddle one sees one's arms and legs, on foot nothing of oneself.
    const own = !my.behind && my.intro >= 1; if (walker) { walker.group.visible = me.mode !== 'car' && !(own && me.mode === 'foot'); walker.headless(own); } if (me.mode === 'bike') bike.group.visible = true;
    if (walker && my.play.calls?.riding) walker.group.visible = false;
    // Crowd updates its own skeletons after pose(). Traffic uses world-space instances.
    mine.updateMatrixWorld(true);
  }

  function soar(dt) {
    me.yaw += ((down('ArrowLeft') ? 1 : 0) - (down('ArrowRight') ? 1 : 0)) * 1.6 * dt;
    const on = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0) + touch.y, side = (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0) + touch.x, up = (down('Space') ? 1 : 0) - (down('ControlLeft', 'ControlRight') ? 1 : 0);
    if (up) fly.rise = 0;
    // The higher, the faster: slow beside a roof, quick over the town.
    const speed = Math.min(160, 7 + 0.55 * (fly.y - me.y)) / Math.max(1, Math.hypot(on, side)), s = Math.sin(me.yaw), c = Math.cos(me.yaw), k = Math.min(1, dt * 6);
    fly.vx += ((-s * on + c * side) * speed - fly.vx) * k;
    fly.vz += ((-c * on - s * side) * speed - fly.vz) * k;
    fly.vy += ((up ? up * speed * 0.7 : Math.min(18, fly.rise * 2)) - fly.vy) * k;
    fly.rise = Math.max(0, fly.rise - Math.max(0, fly.vy) * dt);
    if (ground.inside(me.x + fly.vx * dt, me.z, 12)) me.x += fly.vx * dt;
    if (ground.inside(me.x, me.z + fly.vz * dt, 12)) me.z += fly.vz * dt;
    me.y = Math.max(0, ground.top(me.x, me.z));
    fly.y = Math.min(900, Math.max(me.y + 1.6, fly.y + fly.vy * dt));
  }

  Object.assign(my, { leap, duck, ride, walk, drive, soar, pose, condition });
}
