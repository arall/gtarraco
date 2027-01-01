import * as THREE from 'three';
import { SHADOW } from '../engine/sight.js';
import { Skids, rubs } from './skids.js';

const FALLEN = 40, STEAMS = 14;   // things that lie about at most; m/s of knocks at the nose before it smokes

/** What it sounds like when a car strikes it. */
const sort = ({ kind }) => (/^(bollard|pilona|pilonaring|flex|arrow|stoppole|sign)$/.test(kind) ? 'post' : /^(bin|litter|bincorsini|meter)$/.test(kind) ? 'bin' : 'strike');

/** Puffs that rise, grow and fade: from tyres that slide and from a broken nose. */
class Smoke {
  constructor(most = 90) {
    const g = new THREE.BufferGeometry(), list = (n) => new THREE.BufferAttribute(new Float32Array(most * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', list(3)); g.setAttribute('look', list(3));   // size, how much is seen, tone
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tall: { value: 1 } },
      vertexShader: 'attribute vec3 look; uniform float tall; varying vec2 v; void main() { v = look.yz; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = min(400., look.x * tall / max(.5, -e.z)); }',
      fragmentShader: 'varying vec2 v; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(v.y), v.x * pow(max(0., 1. - r), 1.6)); }' }));
    this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 4;
    this.puffs = Array.from({ length: most }, () => ({ age: 1, life: 1 })); this.next = 0;
  }

  puff(x, y, z, { life = 1.4, size = 0.5, thick = 0.3, tone = 0.8, up = 0.5 } = {}) { const n = this.next = (this.next + 1) % this.puffs.length; Object.assign(this.puffs[n], { x, y, z, age: 0, life, size, thick, tone, up, aside: Math.sin(n * 2.4) * 0.25 }); }

  update(dt, camera) {
    const { position, look } = this.points.geometry.attributes; let any = false;
    this.puffs.forEach((p, i) => {
      if (p.age >= p.life) { look.setXYZ(i, 0, 0, 0); return; }
      any = true; p.age += dt; p.y += p.up * dt; p.x += p.aside * dt; const t = Math.min(1, p.age / p.life);
      position.setXYZ(i, p.x, p.y, p.z); look.setXYZ(i, p.size * (1 + 2.4 * t), p.thick * (1 - t) * Math.min(1, t * 8), p.tone);
    });
    if (any || this.points.visible) position.needsUpdate = look.needsUpdate = true;
    this.points.visible = any; this.points.material.uniforms.tall.value = innerHeight * Math.min(2, devicePixelRatio) / 2 / Math.tan(camera.fov * Math.PI / 360);
  }
}

/** The town as src/street/driving.js sees it, and what becomes of it when a car knocks against it. */
export class Knocks {
  constructor(own) { Object.assign(this, own, { fallen: new Map(), smoke: new Smoke(), skids: new Skids(), at: new THREE.Vector3(), wait: 0, quiet: 0 }); }

  stand(c) { return this.cars.stand(c); }
  stays(x, z) { return this.ground.inside(x, z, 12) && this.ground.at(x, z) > -0.25 && !this.under.well(x, z); }
  kind(c) { return this.cars.kinds[c.name]; }

  passing() {
    const { cars, traffic, trains } = this;
    return [...(traffic?.all.filter((c) => c.lane).map((c) => {
      if (c.bus) return { who:c, x:c.x, y:c.y, z:c.z, yaw:c.yaw, v:c.v, long:6, wide:1.25, high:3.2 };
      const { L, W, H, kg } = cars.kinds[c.name]; return { who: c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, v: c.v, hunts: !!c.chase?.hunt, long: L / 2, car: { name: c.name, L, W, H, kg } };
    }) ?? []),
      ...(trains?.cars.map((c, i) => ({ who: `train ${i}`, x: c.x, y: c.y, z: c.z, yaw: c.yaw, long: c.half, wide: 1.5, high: 3.6 })) ?? [])];
  }

  /** A car of the traffic leaves its lane for good and is one like the parked ones. */
  knocked(c) {
    const { name, year, colour, code, x, y, z, yaw, pitch, roll, temper, throat, card } = c, { chase } = c, own = { name, year, colour, code, x, y, z, yaw, pitch, roll, left: true, edges: [], ...(!chase && !c.bus && { temper, throat, card }) };
    this.traffic.gone(c); this.cars.all.push(own); this.cars.raise(own); if (chase) this.rammed?.(own); return own;
  }

  felled(thing) {
    this.fell?.(thing);
    this.heard(sort(thing), 0.8, thing.x, thing.z); if (thing.kind === 'signal') this.heard('crack', 0.5, thing.x, thing.z);
    const o = thing.fell(); o.traverse((m) => { m.castShadow = m.receiveShadow = true; m.layers.enable(SHADOW); });
    this.cars.loose.add(o); this.fallen.set(thing, o); this.moved(thing, [thing.x, thing.y, thing.z], [0, Math.sin(thing.turn / 2), 0, Math.cos(thing.turn / 2)]); this.changed();
    if (this.fallen.size > FALLEN) { const [old, mesh] = this.fallen.entries().next().value; mesh.removeFromParent(); this.fallen.delete(old); }
  }

  landed(thing, [x, , z], speed) {
    const kind = sort(thing), loud = Math.min(1, speed / 9);
    this.heard(kind === 'strike' ? 'land' : kind, (kind === 'strike' ? 0.85 : 0.4) * loud, x, z);
    if (kind === 'strike' && thing.kind !== 'tap' && speed > 3 && !thing.broken) { thing.broken = true; if (thing.kind === 'signal') this.heard('crack', 0.7 * loud, x, z, 0.02); this.heard('glass', (thing.kind === 'signal' ? 0.18 : 0.45) * loud, x, z, 0.03); }
  }

  moved(what, [x, y, z], q, rests) {
    const o = this.fallen.get(what);
    if (o) { o.position.set(x, y, z); o.quaternion.set(...q); o.updateMatrixWorld(true); return; }
    if (!what.name) return;
    const c = this.cars.raise(what); c.left = true; if (c.edges.length) this.cars.free(c);
    c.group.position.set(x, y, z); c.group.quaternion.set(...q); c.group.updateMatrixWorld(true);
    const e = new THREE.Euler().setFromQuaternion(c.group.quaternion, 'YXZ'); Object.assign(c, { x, y, z, yaw: e.y, pitch: e.x, roll: e.z });
    if (rests) this.cars.stop(c);
  }

  dented(c, p, way, speed) {
    this.cars.dent(c, p, way, speed); this.struck?.(c, speed);
    // Two cars that meet are one blow, and a car that scrapes along is not a hundred
    if (this.quiet <= 0 || speed > this.last * 1.5) { this.heard(speed > 7 ? 'hard' : 'soft', Math.min(1, 0.15 + speed / 14), p[0], p[2]); this.quiet = 0.18; this.last = speed; }
  }

  update(dt, car, driving, camera) {
    this.wait -= dt; this.quiet -= dt;
    if (this.wait <= 0) {
      this.wait = 0.06; const at = new THREE.Vector3();
      if (car && driving && (Math.abs(driving.slip) > 0.2 || driving.hand) && driving.speed > 4) for (const i of [2, 3]) if (car.sprung?.[i].down) { car.group.localToWorld(at.copy(car.wheels[i].hub.position)); this.smoke.puff(at.x, at.y - 0.2, at.z, { thick: 0.12, size: 0.35, tone: 0.7 }); }
      for (const c of this.cars.raised) if (c.steam > STEAMS && camera.position.distanceTo(c.group.position) < 80) { c.group.localToWorld(at.set(0, c.kind.H * 0.62, -c.kind.L * 0.36)); this.smoke.puff(at.x, at.y, at.z, { life: 2.2, size: 0.35, thick: 0.26, tone: c.steam > STEAMS * 2 ? 0.12 : 0.6, up: 1.1 }); }
    }
    if (car && driving) { const dark = rubs(driving); for (const i of [2, 3]) { const { x, y, z } = car.group.localToWorld(this.at.copy(car.wheels[i].hub.position)); this.skids.touch(i, x, y - car.kind.radius + 0.012, z, dark && car.sprung?.[i].down && (this.ground.hard?.(x, z) ?? true) ? dark : 0); } }
    else this.skids.last.clear();
    this.skids.update(dt); this.smoke.update(dt, camera);
  }
}
