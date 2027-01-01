/** The wind, one for all that moves in it: `time` in seconds, told anew each frame by the trees. All it does follows from the time and the place. */
export const wind = { time: { value: 0 } };

/**
 * `gust(p)`: how hard it blows at x, z, 0 to 1; gusts run over the town along BLOWS. `flap(p)`: a quick tremble, -1 to 1, stronger in a gust.
 * Needs `uniform float time`, which is `wind.time`. Numbers are guessed.
 */
export const WIND = `
uniform float time;
const vec2 BLOWS = vec2(.83, .56);
float gust(vec2 p) {
  float a = time * .62 - dot(p, BLOWS) * .055 + .9 * sin(dot(p, vec2(-.56, .83)) * .021), s = .5 + .32 * sin(a) + .18 * sin(a * 2.3 + 1.7);
  return s * s * (.72 + .28 * sin(time * .17));
}
float flap(vec2 p, float own) { float g = gust(p); return (.25 + .75 * g) * (.65 * sin(time * 5.3 + own) + .35 * sin(time * 8.9 + own * 1.7)); }
`;
