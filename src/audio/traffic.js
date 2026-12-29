const VOICES = 4, HEARD = 75, KEEP = 8;          // cars heard at once, metres they are heard, metres another must be nearer to take the place of one
const REF = 1500;                                // rpm at which the buffer of the engine plays at its own speed (car.js)
const LOUD = 2, SHUT = 0.55;                   // of all of it; what is left of it inside a car
const GEARS = [[4.2, 330], [8.3, 205], [13.5, 140], [99, 104]];   // up to so many m/s, rpm for every m/s

/** Always the same for the same car: no two sound alike. */
const own = (c) => { let h = 7; for (const s of `${c.name}${c.code?.x}${c.code?.y}`) h = Math.imul(h ^ s.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

/** The cars that drive by: engine and tyres of the nearest ones. `blows` is the buffer of the engine in car.js. */
export function createTraffic(ctx, output, noise, blows) {
  const all = ctx.createGain(); all.gain.value = 0; all.connect(output);
  const set = (param, v, soft = 0.08) => param.setTargetAtTime(v, ctx.currentTime, soft);
  const node = (type, hz, q) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
  const silent = () => { const g = ctx.createGain(); g.gain.value = 0; return g; };
  const voices = Array.from({ length: VOICES }, (_, i) => {
    const engine = ctx.createBufferSource(), road = ctx.createBufferSource(), motor = silent(), tyres = silent(), level = silent(), pipe = node('lowpass', 300, 0.5), hum = node('bandpass', 600, 0.5), wall = node('lowpass', 6000, 0.4), pan = ctx.createStereoPanner();
    engine.buffer = blows; road.buffer = noise; engine.loop = road.loop = true; engine.start(0, i * 0.13); road.start(0, i * 0.61);
    engine.connect(pipe).connect(motor).connect(level); road.connect(hum).connect(tyres).connect(level); level.connect(wall).connect(pan).connect(all);
    return { engine, motor, tyres, level, pipe, hum, wall, pan, car: null, free: 0 };
  });
  let last = null;
  function air(v, opening) {
    const source = ctx.createBufferSource(), envelope = silent(), filter = node('bandpass', opening ? 2100 : 1250, .7);
    const now = ctx.currentTime;
    source.buffer = noise;
    source.connect(filter).connect(envelope).connect(v.level);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(.38, now + .04);
    envelope.gain.exponentialRampToValueAtTime(.001, now + .76);
    source.start(now, opening ? 0 : 1, .8);
  }

  function leave(v) { v.car = null; v.free = ctx.currentTime + 0.4; set(v.level.gain, 0, 0.1); }

  /** `ear`: { x, z, up, rightX, rightZ, inside }, `up` metres over the road; `cars`: { x, y, z, v, lane }; `clear(car)`: is no house between? */
  return function update(ear, cars, clear) {
    const now = ctx.currentTime, dt = last ? now - last.now : 0, far = (c) => Math.hypot(c.x - ear.x, c.z - ear.z, ear.up);
    all.gain.cancelScheduledValues(now); set(all.gain, LOUD * (ear.inside ? SHUT : 1), 0.1); all.gain.setTargetAtTime(0, now + 0.4, 0.15);   // silent when the game stands still
    // One that is gone, or is another car now somewhere else
    for (const v of voices) if (v.car && (!v.car.lane || Math.hypot(v.car.x - v.x, v.car.z - v.z) > 6 + 40 * dt)) leave(v);
    const near = cars.filter((c) => c.lane && far(c) < HEARD).map((c) => [far(c) - (voices.some((v) => v.car === c) ? KEEP : 0), c]).sort((a, b) => a[0] - b[0]).slice(0, VOICES).map(([, c]) => c);
    for (const v of voices) if (v.car && !near.includes(v.car)) leave(v);
    for (const c of near) {
      if (voices.some((v) => v.car === c)) continue;
      const v = voices.find((o) => !o.car && o.free <= now); if (!v) continue;
      Object.assign(v, { car: c, x: c.x, z: c.z, d: far(c), was: c.v, push: 0, gear: 0, own: own(c), look: 0, open: 1, doors: c.bus?.wait > .85 });
    }
    for (const v of voices) {
      const c = v.car; if (!c) continue;
      const d = far(c), dx = c.x - ear.x, dz = c.z - ear.z, ease = Math.min(1, dt * 5);
      if (dt > 0) v.push += (Math.min(1, Math.max(0, (c.v - v.was) / dt / 1.6)) - v.push) * ease;
      if (now >= v.look) { v.open = clear(c) ? 1 : 0; v.look = now + 0.25; }
      // up a gear at once, down only when well below it
      while (c.v > GEARS[v.gear][0]) v.gear++; while (v.gear && c.v < GEARS[v.gear - 1][0] * 0.8) v.gear--;
      const rpm = Math.max(820 + 90 * v.own, c.v * GEARS[v.gear][1] * (0.93 + 0.14 * v.own)), closing = dt > 0 ? Math.max(-40, Math.min(40, (v.d - d) / dt)) : 0, bent = 343 / (343 - closing), fast = Math.min(1, Math.abs(c.v) / 14);
      if (c.bus) {
        const doors = c.bus.wait > .85;
        if (doors !== v.doors) air(v, doors);
        v.doors = doors;
        set(v.engine.playbackRate, (620 + 300*v.push + 65*c.v) / REF * bent, .16);
        set(v.pipe.frequency, 190 + 180*v.push); set(v.motor.gain, .24 + .16*v.push);
      } else {
        set(v.engine.playbackRate, rpm / REF * bent * (0.92 + 0.16 * v.own)); set(v.pipe.frequency, 210 + 90 * v.own + 260 * v.push + 120 * fast); set(v.motor.gain, 0.14 + 0.08 * v.push);
      }
      set(v.hum.frequency, (480 + 520 * fast) * bent); set(v.tyres.gain, 0.3 * fast ** 1.4);
      set(v.wall.frequency, (v.open ? 7000 : 750) / (1 + d / 60), 0.2); set(v.level.gain, (v.open ? 1 : 0.5) * Math.max(0, 1 - d / HEARD) / (1 + (d / 7) ** 1.5), 0.1);
      set(v.pan.pan, 0.85 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 4));
      Object.assign(v, { x: c.x, z: c.z, d, was: c.v });
    }
    last = { now };
    return voices.filter((v) => v.car).length;
  };
}
