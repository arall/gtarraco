import * as THREE from 'three';
import { SHADOW } from '../engine/sight.js';
import { chance } from './cars.js';

/**
 * When the traffic indicates, and the lamps of it. Sides: -1 left, 1 right, 2 both. All numbers are guessed.
 * A driver tells the turn he has chosen, not that the lane bends: only where he has a choice or others join him.
 */
const AHEAD = 30, SECONDS = 3, BEND = 0.5, ASIDE = 0.6, LEAST = 0.7;   // metres or seconds before a turn; radians that count as one; metres aside that one tells; seconds it stays on at least
const BEAT = 60 / 90, LIT = 0.55, SEEN = 110, MOST = 64;                // seconds between two flashes, share of that it is lit; metres it is drawn; lamps at once

/** The side of a turn that one tells, or 0. Into a roundabout nobody tells anything, out of it to the right. */
function side(traffic, { from, to, turn }) {
  if (to.k === 'round') return 0;
  if (from.k === 'round') return 1;
  return Math.abs(turn) >= BEND && (from.turns.length > 1 || traffic.into[to.n].length > 1) ? Math.sign(turn) : 0;
}

/** The turn he is in, or comes to soon; never one beyond a junction that lies before it, which others would take it for. */
function turning(traffic, c) {
  const list = c.turn ? [c.turn, ...c.more] : c.next ? [c.next, ...c.more] : [], far = Math.max(AHEAD, c.v * SECONDS);
  let d = c.turn ? -c.s : c.lane.line.l - c.s;
  for (const t of list) {
    if (d > far) return 0;
    const to = side(traffic, t);
    if (to) return chance(c.temper ?? 0, t.from.n, t.to.n) < 0.02 + 0.08 * (c.temper ?? 0) ? 0 : to;   // some forget
    if (t.from.turns.length > 1 && !(t === c.turn)) return 0;
    d += t.line.l + t.to.line.l;
  }
  return 0;
}

function wants(traffic, c) {
  const { bus, call, path } = c;
  if (c.chase || c.fear > 0 || c.free) return 0;
  if (bus?.wait > 0) return bus.wait < 2.5 && !bus.holdDoors ? -1 : 1;
  if (bus && !c.turn) { const stop = bus.calls[bus.stop]; if (stop.lane === c.lane && stop.s > c.s && stop.s - c.s < AHEAD) return 1; }
  if (call?.halt) return 2;
  if (call?.goal.lane === c.lane && !c.turn && call.goal.s - c.s < AHEAD && call.goal.s > c.s) return 1;
  if (path && !path.dodges) {
    const aside = traffic.off(path, c.way + Math.max(6, c.v * 1.5)) - traffic.off(path, c.way);
    if (Math.abs(aside) > ASIDE) return Math.sign(aside);
  }
  return turning(traffic, c);
}

/** After a car has driven: what it tells the others, in `c.tells`, since `c.told`. */
export function indicate(traffic, c) {
  const want = wants(traffic, c), { time } = traffic;
  if (want === (c.tells ?? 0) || (!want && time - c.told < LEAST)) return;
  c.tells = want; c.told = time;
}
export const lit = (c, time) => !!c.tells && ((time - c.told) / BEAT) % 1 < LIT;

/** The lamps that are lit, all in one draw: `begin`, `add` for each car, `sent`. */
export class Lamps {
  constructor(group) {
    const m = this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: `varying vec2 at; varying float lit; void main() { at = position.xy;
        vec4 e = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); vec3 way = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(0., 0., -1.));
        lit = smoothstep(-.35, .1, dot(way, normalize(-e.xyz))); float d = length(e.xyz); e.xyz *= 1. - .2 / max(d, 1.);
        gl_Position = projectionMatrix * (e + vec4(position.xy * (.12 + d * .0045), 0., 0.)); }`,
      fragmentShader: `varying vec2 at; varying float lit; void main() { float r = length(at), core = smoothstep(.5, .34, r), halo = pow(max(0., 1. - r), 2.) * .55;
        gl_FragColor = vec4(mix(vec3(1., .3, .01), vec3(1.5, .72, .12), core), max(core, halo) * lit); }` }), MOST);
    m.count = 0; m.visible = m.frustumCulled = false; m.renderOrder = 5; m.name = 'indicators'; m.layers.disable(SHADOW); group.add(m);
    this.one = new THREE.Matrix4(); this.turns = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z)));
  }
  begin() { this.mesh.count = 0; }
  /** `at`: where the car stands; `corners`: { front, rear }, each [x, y, z] of the lamp on its right. */
  add(tells, at, corners, far) {
    const { mesh, one, turns } = this; if (far > SEEN) return;
    for (const [i, x] of [-1, 1].entries()) if (tells === 2 || tells === x) for (const [j, [side, y, z]] of [corners.front, corners.rear].entries()) {
      if (mesh.count < MOST) mesh.setMatrixAt(mesh.count++, one.copy(turns[2 * j + i]).setPosition(x * side, y, z).premultiply(at));
    }
  }
  sent() { const { mesh } = this; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; }
}
