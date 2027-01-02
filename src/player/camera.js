import * as THREE from 'three';

/** The camera: from behind, from the saddle, from the seat, flying, and the flight down to the street. */
export function setupCamera(my) {
  const { camera, ground, blocks, under, bike, me, look, fly } = my;

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), chase = new THREE.Vector3();
  /** Below the ground: the share of the way back to the camera that is free. */
  function behind() {
    const { roof } = under.space(me.x, me.z); let f = 0.12;
    for (let k = 3; k <= 20; k++) { const s = under.space(me.x + (chase.x - me.x) * k / 20, me.z + (chase.z - me.z) * k / 20, 0.15); if (!s || s.floor + 0.8 > roof) break; f = k / 20; }
    return f;
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** From high up nothing is near: what is far apart is then told apart better, and water and ground do not flicker through each other. */
  function range() {
    const near = Math.max(0.08, Math.min(20, (camera.position.y - ground.top(camera.position.x, camera.position.z) - 90) * 0.1));
    if (near !== camera.near) { camera.near = near; camera.updateProjectionMatrix(); }
  }

  /** The share of the way back that is free of walls: at once when one comes between, or the eye would stand in it; out again slowly, or it would jump at every corner. */
  let open = 1;
  function room(free, dt) { open = free < open || calm.matches || my.intro < 1 ? free : open + (free - open) * (1 - Math.exp(-dt * 3.2)); return open; }

  let drift = 0, away = 3.4;
  function film(dt) {
    if (my.play?.calls?.riding) {
      const yaw = me.yaw + look.yaw, r = my.third ? 7 : 3.6;
      aim.set(me.x,me.y+1.2,me.z);
      eye.set(me.x+Math.sin(yaw)*r,me.y+Math.max(1.8,3-look.pitch*2),me.z+Math.cos(yaw)*r);
      const clear = blocks.free(me.x,me.z,eye.x,eye.z,me.y+1.8);
      if (clear < 1) { eye.lerpVectors(aim,eye,Math.max(.1,clear-.06)); eye.y=Math.max(eye.y,me.y+2.4); }
      camera.position.copy(eye); camera.lookAt(aim); range(); return;
    }
    const trip=my.play?.transit?.trip;
    if (trip?.car) {
      const body=trip.car.bus.model.body, seated=trip.phase==='riding';
      if (!my.third) {
        eye.set(me.x,me.y+(seated?1.18:1.62),me.z);
        camera.position.copy(eye);
        camera.rotation.set(look.pitch,me.yaw+look.yaw,0,'YXZ');
      } else if (seated) {
        // Keep the eye in the aisle, clear of the seats and rear bulkhead.
        const local=body.worldToLocal(aim.set(me.x,me.y,me.z));
        eye.set(0,2.06,local.z+2.45);
        aim.set(local.x*.55,1.55,local.z-.8);
        camera.position.copy(body.localToWorld(eye)); camera.lookAt(body.localToWorld(aim));
        camera.rotateY(look.yaw); camera.rotateX(look.pitch);
      } else {
        const door=trip.path.door, local=body.worldToLocal(aim.set(me.x,me.y,me.z));
        const x=Math.max(1,local.x);
        eye.set(Math.max(6.2,x+2.4),2.55,door-1.9); aim.set(x,1.4,door);
        body.localToWorld(eye); body.localToWorld(aim);
        const clear=blocks.free(aim.x,aim.z,eye.x,eye.z,aim.y);
        if (clear<1) eye.lerpVectors(aim,eye,Math.max(.1,clear-.06));
        camera.position.copy(eye); camera.lookAt(aim);
      }
      range(); return;
    }
    if (fly.on) {
      camera.position.set(me.x, fly.y, me.z);
      camera.rotation.set(look.pitch, me.yaw, 0, 'YXZ'); range();
      return;
    }
    if (me.mode !== 'foot' && !look.held && Math.abs(me.v) > 1) { look.yaw *= Math.exp(-dt * 1.2); look.pitch *= Math.exp(-dt * 1.2); }
    drift += ((me.mode === 'car' && my.driving ? my.driving.slip : 0) - drift) * Math.min(1, dt * 4);
    const yaw = me.yaw + look.yaw + (my.behind ? drift * 0.6 : 0);   // in a slide it looks where the car goes
    const lift = me.mode === 'foot' ? (my.stride?.lift ?? 0) * 0.7 - (my.tumbles?.low ?? 0) * 0.5 : 0;   // he jumps or crouches
    if (my.behind) {
      const p = 0.16 - look.pitch * 0.8, want = { bike: 4.6, foot: 3.4, car: 6.6 }[me.mode]; if (me.mode === 'car' || away > 5) away = want; else away += (want - away) * Math.min(1, dt * 5); const r = away;   // on and off the bike it does not jump
      chase.set(me.x + Math.sin(yaw) * Math.cos(p) * r, 0, me.z + Math.cos(yaw) * Math.cos(p) * r);
      const f = room(me.low ? behind() : Math.max(0.12, blocks.free(me.x, me.z, chase.x, chase.z, me.y + 1.8) - 0.06), dt);
      eye.set(me.x + (chase.x - me.x) * f, me.y + 1.45 + lift + Math.sin(p) * r * f, me.z + (chase.z - me.z) * f);
      if (me.low) { const s = under.space(eye.x, eye.z), roof = Math.min(s?.roof ?? Infinity, under.space(me.x, me.z).roof); eye.y = Math.min(Math.max(eye.y, (s?.floor ?? me.y) + 0.5), roof - 0.2); } else eye.y = Math.max(eye.y, ground.at(eye.x, eye.z) + 0.4);
      aim.set(me.x - Math.sin(yaw), me.y + 1.5 + lift, me.z - Math.cos(yaw));
    } else if (me.mode !== 'bike') {
      if (me.mode === 'car') {
        // Lean forward when looking sideways, then between the seats to look back.
        const turn = my.car.leaf ? 1 - Math.cos(look.yaw) : 0;
        const lean = Math.max(0, Math.min(1, (turn - .55) / 1.1));
        my.car.group.localToWorld(eye.set(-.36 * (1 - lean), my.car.kind.H * .8, .1 - .22 * Math.min(1, turn * 2)));
      } else eye.set(me.x, me.y + 1.64 + (my.stride?.lift ?? 0) * 1.25 - (me.mode === 'foot' ? my.tumbles?.low ?? 0 : 0), me.z);
      const p = look.pitch + (me.mode === 'car' ? my.car.pitch - 0.04 : 0);
      aim.set(eye.x - Math.sin(yaw) * Math.cos(p), eye.y + Math.sin(p), eye.z - Math.cos(yaw) * Math.cos(p));
    } else {
      bike.lean.updateMatrixWorld(true);
      bike.lean.localToWorld(eye.set(0, 1.68, 0.42));
      const p = me.pitch * 0.75 - 0.27 + look.pitch;
      aim.set(eye.x - Math.sin(yaw) * Math.cos(p), eye.y + Math.sin(p), eye.z - Math.cos(yaw) * Math.cos(p));
    }
    if (!my.behind) open = 1;
    camera.up.set(0, 1, 0);
    if (my.intro < 1) {
      if (!my.waiting) my.intro = Math.min(1, my.intro + dt / (my.arriving ? 1.65 : 6)); else if (!calm.matches) my.waited += dt;
      const s = 1 - my.intro * my.intro * (3 - 2 * my.intro);
      const h = s ** 2 * (my.arriving ? 145 : 620), back = s * (my.arriving ? 3 : 560);
      const round = yaw + s * (0.9 + 0.15 * (1 - Math.cos(my.waited * 0.08)));
      if (my.intro === 1) { my.arriving = false; my.waited = 0; }
      eye.x += Math.sin(round) * back; eye.z += Math.cos(round) * back; eye.y += h;
      eye.y = Math.max(eye.y, ground.at(eye.x, eye.z) + 30 * Math.min(1, s * 8));
    }
    camera.position.copy(eye);
    camera.lookAt(aim); range();
    if (!my.third && me.mode === 'bike') camera.rotateZ(me.lean * 0.55);
  }

  Object.assign(my, { film });
}
