/**
 * All that the modules of the player share. `world` is what stands about: ground, cars, camera and so on. What changes hands while one plays is always read as
 * `my.car`, `my.third`..., never kept: car (the driven one), driving and knocks (once fetched), third (seen from behind), intro (0 to 1, the flight down to the
 * street), arriving (after a jump over the map), tick (of the screen), play and sound (made after the player).
 * One begins on foot; the bike comes when it is called. ?bike begins in the saddle, as some scripts want.
 */
export function playerState(world, quick) {
  const saddled = new URLSearchParams(location.search).has('bike'), keys = new Set();
  return {
    ...world, keys, down: (...codes) => codes.some((c) => keys.has(c)),
    me: { mode: saddled ? 'bike' : 'foot', stamp: 0, x: 0, z: 0, y: 0, yaw: 0, v: 0, steer: 0, pitch: 0, lean: 0, rolled: 0, pedal: 0 },
    look: { yaw: 0, pitch: 0, held: false }, touch: { on: false, x: 0 }, fly: { on: false, y: 0, rise: 0, vx: 0, vy: 0, vz: 0 },
    third: !saddled, intro: quick || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0, arriving: false,
    car: null, driving: null, knocks: null, tick: 0, play: null, sound: null,
  };
}
