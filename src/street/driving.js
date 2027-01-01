/**
 * How the driven car moves. Jolt (github.com/jrouwe/JoltPhysics.js) works out springs, tyres, gears and knocks; here is what the car is like, how it is
 * steered, and the small piece of town round it that Jolt gets to know: the ground in tiles, the walls of `Blocks`, the cars and trains that pass.
 * No three.js and no loading in this file, so that scripts/checks/drive_check.mjs can drive it in node. The game loads it with src/street/jolt.js.
 */
const TICK = 1 / 120;                                            // seconds; always the same, so that a car drives alike on every screen
export const LOOSE = 4;
const GROUND = 0, THING = 1, CAR = 2, WHEEL = 3, HELD = 5;   // layers: wheels feel only the ground; held is what a hard enough knock sets loose
const STEP = 0.25, SAMPLES = 128, TILE = STEP * (SAMPLES - 1);   // metres between heights, heights along a tile, metres along it
const NEAR = 18, FAR = 45;                                       // metres round the car that Jolt must know, metres after which it may forget
const SOON = 30, SPARE = 1.2;                                    // metres beyond which heights that were read and not used are forgotten; ms a frame to read them ahead
const MASS = 1200, POWER = 75;                                   // an ordinary car with front drive: kg and kW where its kind has none
const HEAVY = 1800;                                             // kg from which tyres hold less for every kilo, as those of vans do (guessed): a van needs longer to stop
const HANG = 0.25, PRESS = 0.18;                                 // the springs: length at rest, how far they go further: less than a kerb is high, and it throws the car into the air
/** How the cars feel. playground/driving.html changes these while one drives; a car takes most of them when it is built. */
export const FEEL = {
  power: 1, brakes: 1,         // times what the car has
  grip: 0.88, slide: 0.35,     // of the tyres of Jolt, and what locked rear wheels keep of it for the side
  nose: 0.58, tall: 0.345,     // share of the weight in front, height of the centre of gravity as a share of the car's own
  sag: 0.1, damping: 0.38,     // the springs: metres the weight presses them, how soon they come to rest
  lock: 0.6, hands: 1.8,       // radians the front wheels turn, and in a second
};

const SOFT = 3.9;                                                // m/s that a knock against a person counts for the car at most: one dent for all of him, no harm to engine, wheels or driver
const HUNTER = 7;                                                // m/s of a knock that a police car which hunts one stands without being thrown out: it pushes, that is no fault of who is pushed
const GIVES = 1.5, DENTS = 2.5, LANDS = 1.2;                     // m/s of a knock: takes a moving car out of its lane, leaves a dent, is heard on the ground

const BEARS = 4, PULLS = 0.05;                                   // m/s of a knock that harms nothing but the skin; radians that a front wheel quite bent steers by itself

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** What a knock does to how a car drives. `x` to the right of its middle, `z` behind it. `engine`: 0 to 1 of its power lost; `bent`: how far each wheel is, 0 to 1, front left first. */
export function harm(car, k, x, z, speed) {
  const much = speed - BEARS; if (much <= 0) return;
  const h = car.harm ??= { engine: 0, bent: [0, 0, 0, 0] };
  if (z < -k.L / 4) h.engine = Math.min(0.7, h.engine + much / 45);
  k.axles.forEach((a, back) => [-1, 1].forEach((q, i) => {
    const near = 1 - Math.hypot(x - q * k.track, z - (a - k.L / 2)) / 1.05; if (near > 0) h.bent[back * 2 + i] = Math.min(1, h.bent[back * 2 + i] + near * much / 9);
  }));
}

export class Driving {
  /** `town`: { ground, blocks, stand(car), stays(x, z), passing() }; `passing` gives [{ who, x, y, z, yaw, v, long, wide, high, car }], halves of length and width.
   * Lines of `blocks` with `car` are parked cars, those with `thing` { x, y, z, turn, r, high, weight: [kg, m/s that fell it, m/s it costs] } may fall.
   * It is told: knocked(who) gives the car that was in the traffic, felled(thing), landed(thing, point, speed) when it strikes the ground, moved(what, place, turn, rests), dented(car, point, way, speed). */
  constructor(Jolt, town) {
    const pairs = new Jolt.ObjectLayerPairFilterTable(6), broad = new Jolt.BroadPhaseLayerInterfaceTable(6, 2), settings = new Jolt.JoltSettings();
    for (const l of [CAR, WHEEL]) pairs.EnableCollision(l, GROUND);
    for (const l of [THING, LOOSE, HELD]) pairs.EnableCollision(CAR, l);
    for (const l of [GROUND, THING, LOOSE, HELD]) pairs.EnableCollision(LOOSE, l);
    for (const l of [GROUND, THING, CAR, WHEEL, LOOSE, HELD]) broad.MapObjectToBroadPhaseLayer(l, new Jolt.BroadPhaseLayer(l === GROUND || l === THING ? 0 : 1));
    settings.mMaxWorkerThreads = 0; settings.mMaxBodies = 4096; settings.mMaxBodyPairs = 4096; settings.mMaxContactConstraints = 2048;
    settings.mObjectLayerPairFilter = pairs; settings.mBroadPhaseLayerInterface = broad;
    settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pairs, 6);
    const world = new Jolt.JoltInterface(settings); Jolt.destroy(settings);
    Object.assign(this, { Jolt, town, world, system: world.GetPhysicsSystem(), tiles: new Map(), heights: new Map(), walls: new Map(), movers: new Map(), loose: new Map(), known: new Map(), dolls: new Set(), shapes: new Map(), count: 1, hits: [], falls: new Map(), ticks: 0, touched: new Set(), left: {}, rpm: 0, load: 0, skid: 0, braked: 0, owed: 0, ahead: 0, slip: 0, speed: 0 });
    this.bodies = this.system.GetBodyInterface();
    this.v = new Jolt.Vec3(); this.p = new Jolt.RVec3(); this.q = new Jolt.Quat();
    this.listen();
  }

  at(x, y, z) { this.p.Set(x, y, z); return this.p; }
  vec(x, y, z) { this.v.Set(x, y, z); return this.v; }
  /** Turned as three.js does it in the order YXZ. */
  turned(yaw, pitch = 0, roll = 0) {
    const [sy, sx, sz] = [yaw, pitch, roll].map((a) => Math.sin(a / 2)), [cy, cx, cz] = [yaw, pitch, roll].map((a) => Math.cos(a / 2));
    this.q.Set(sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz); return this.q;
  }

  add(shape, kind, layer, { friction = 0.3, tune } = {}) {
    const { Jolt } = this, s = new Jolt.BodyCreationSettings(shape, this.p, this.q, kind, layer); s.mFriction = friction; tune?.(s);
    const body = this.bodies.CreateBody(s); Jolt.destroy(s);
    this.bodies.AddBody(body.GetID(), kind === Jolt.EMotionType_Static ? Jolt.EActivation_DontActivate : Jolt.EActivation_Activate);
    return body;
  }
  drop(body) { const id = body.GetID(); this.bodies.RemoveBody(id); this.bodies.DestroyBody(id); }
  box(x, y, z) { return new this.Jolt.BoxShape(this.vec(x, y, z), Math.min(0.02, x / 2, y / 2, z / 2)); }

  // ---------------------------------------------------------------- knocks
  /** Jolt calls this within a step, before it works out the knock: here it is decided whether what is held gives way. */
  listen() {
    const { Jolt } = this, ear = this.ear = new Jolt.ContactListenerJS();
    const touch = (first) => (one, two, manifold, settings) => {
      const a = Jolt.wrapPointer(one, Jolt.Body), b = Jolt.wrapPointer(two, Jolt.Body), layers = [a.GetObjectLayer(), b.GetObjectLayer()]; const A = this.known.get(a.GetUserData()), B = this.known.get(b.GetUserData()), ground = layers.includes(GROUND), falls = ground && first && [A, B].find((e) => e?.thing && !e.held);
      if (ground && !falls) return;
      const held = [A, B].map((e) => e?.held && !e.gave); if (!first && !held[0] && !held[1]) return;
      const m = Jolt.wrapPointer(manifold, Jolt.ContactManifold), many = m.mRelativeContactPointsOn1.size(), p = [0, 0, 0];
      for (let i = 0; i < many; i++) { const at = m.GetWorldSpaceContactPointOn1(i); p[0] += at.GetX() / many; p[1] += at.GetY() / many; p[2] += at.GetZ() / many; }   // the middle of what touches
      const w = m.mWorldSpaceNormal, n = [w.GetX(), w.GetY(), w.GetZ()];
      const speed = (o) => {
        if (o.IsStatic()) return 0;
        const c = o.GetCenterOfMassPosition(), r = [p[0] - c.GetX(), p[1] - c.GetY(), p[2] - c.GetZ()], v = o.GetLinearVelocity(), l = [v.GetX(), v.GetY(), v.GetZ()], s = o.GetAngularVelocity(), t = [s.GetX(), s.GetY(), s.GetZ()];
        return (l[0] + t[1] * r[2] - t[2] * r[1]) * n[0] + (l[1] + t[2] * r[0] - t[0] * r[2]) * n[1] + (l[2] + t[0] * r[1] - t[1] * r[0]) * n[2];
      };
      const into = speed(a) - speed(b); if (ground) { if (into > (this.falls.get(falls)?.speed ?? LANDS)) this.falls.set(falls, { p, speed: into }); return; }
      const set = Jolt.wrapPointer(settings, Jolt.ContactSettings);
      [A, B].forEach((e, i) => {
        if (!held[i]) return;
        if (into > e.needs && !(i ? A : B)?.doll) { e.gave = true; return; }   // a body thrown against it takes no car out of its lane and fells no lamp
        this.touched.add(e); if (i) { set.mInvMassScale2 = 0; set.mInvInertiaScale2 = 0; } else { set.mInvMassScale1 = 0; set.mInvInertiaScale1 = 0; }
      });
      if (into > DENTS) [[A, B, -1], [B, A, 1]].forEach(([e, o, way]) => { if (o?.doll) { if (o.doll.told) return; if (e?.car) o.doll.told = true; } if (e?.car) this.hits.push({ e, p, way: n.map((v) => v * way), speed: o?.doll ? Math.min(into * 0.25, SOFT) : into * (o ? clamp(0.4 + 0.6 * o.mass / e.mass, 0.4, 1.25) : 1) }); });
    };
    ear.OnContactValidate = () => Jolt.ValidateResult_AcceptAllContactsForThisBodyPair; ear.OnContactAdded = touch(true); ear.OnContactPersisted = touch(false); ear.OnContactRemoved = () => {};
    this.system.SetContactListener(ear);
  }

  /** Gives a body a number by which `listen` knows it. */
  know(e) { e.n = this.count++; this.known.set(e.n, e); e.body.SetUserData(e.n); return e; }
  forget(e) { this.known.delete(e.n); this.touched.delete(e); this.drop(e.body); }

  /** What the last step has set loose, moved and dented. */
  settle() {
    const { Jolt, bodies } = this;
    for (const e of this.touched) if (e.held && !e.gave && e.home) {   // it held: back to where it stands
      this.at(...e.home); this.turned(e.home[3]); const id = e.body.GetID(); bodies.SetPositionAndRotation(id, this.p, this.q, Jolt.EActivation_DontActivate);
      bodies.SetLinearVelocity(id, this.vec(0, 0, 0)); bodies.SetAngularVelocity(id, this.vec(0, 0, 0)); bodies.DeactivateBody(id);
    }
    this.touched.clear();
    for (const e of this.known.values()) if (e.gave && e.held) {
      e.held = false; const id = e.body.GetID(); bodies.SetObjectLayer(id, LOOSE); bodies.SetGravityFactor(id, 1); bodies.ActivateBody(id);
      if (e.thing) {
        this.town.felled?.(e.thing); const cost = e.thing.weight[2] * MASS / (this.own?.mass ?? MASS);
        if (this.body && this.speed > 1) { const v = this.body.GetLinearVelocity(), f = Math.max(0.4, 1 - cost / this.speed); bodies.SetLinearVelocity(this.body.GetID(), this.vec(v.GetX() * f, v.GetY(), v.GetZ() * f)); }
      } else { this.movers.delete(e.who); e.car = this.town.knocked(e.who); this.loose.set(e.car, e); }
    }
    this.ticks++;
    for (const [e, { p, speed }] of this.falls) if (this.ticks - (e.rang ?? -99) > 24 || speed > e.loud * 1.6) { e.rang = this.ticks; e.loud = speed; this.town.landed?.(e.thing, p, speed); }   // it rings once, not at every joint of the road
    this.falls.clear();
    for (const { e, p, way, speed } of this.hits.splice(0)) if (e.car && !e.held) {
      const [x, , z, a, b, c, w] = this.where(e.body), yaw = Math.atan2(2 * (a * c + w * b), 1 - 2 * (a * a + b * b)), dx = p[0] - x, dz = p[2] - z;
      harm(e.car, this.town.kind(e.car), dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw), speed);
      this.town.dented?.(e.car, p, way, speed);
    }
  }

  /** Tells the town where loose things have got to. */
  tell() {
    for (const [what, e] of this.loose) {
      const on = e.body.IsActive(); if (e.held || (!on && !e.on)) continue;
      e.on = on; const [x, y, z, ...q] = this.where(e.body); Object.assign(e, { x, z }); this.town.moved?.(what, [x, y, z], q, !on);
    }
  }

  /** While nobody drives: lets fall and roll what still does. */
  rest(dt) {
    if (!this.dolls.size && ![...this.loose.values()].some((e) => !e.held && e.body.IsActive())) { this.tell(); return; }
    this.owed += Math.min(dt, 0.05); for (; this.owed >= TICK; this.owed -= TICK) { this.world.Step(TICK, 1); this.settle(); }
    this.tell();
  }

  /** The outline of a car, down to the road, with its weight low down. */
  hull(name, L, W, H) {
    const { Jolt } = this; if (this.shapes.has(name)) return this.shapes.get(name);
    const high = H * 0.36, box = new Jolt.BoxShapeSettings(this.vec(W / 2 - 0.03, high, L / 2 - 0.02), 0.02); this.turned(0);
    const raised = new Jolt.RotatedTranslatedShapeSettings(this.vec(0, high, 0), this.q, box), shape = new Jolt.OffsetCenterOfMassShapeSettings(this.vec(0, FEEL.tall * H - high, 0), raised).Create().Get();
    shape.AddRef(); this.shapes.set(name, shape); return shape;
  }

  /** A body that a knock can move. Held, it hangs where it is until then. */
  free(shape, mass, held) {
    const { Jolt } = this, s = new Jolt.BodyCreationSettings(shape, this.p, this.q, Jolt.EMotionType_Dynamic, held ? HELD : LOOSE);
    s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = mass; s.mFriction = 0.75; s.mRestitution = 0.1; s.mLinearDamping = 0.1; s.mAngularDamping = 0.4; s.mGravityFactor = held ? 0 : 1;
    const body = this.bodies.CreateBody(s); Jolt.destroy(s); this.bodies.AddBody(body.GetID(), Jolt.EActivation_DontActivate); return body;
  }

  parked(c) {
    const { L, W, H, kg = MASS } = this.town.kind(c); this.at(c.x, c.y, c.z); this.turned(c.yaw, c.pitch, c.roll);
    this.loose.set(c, this.know({ body: this.free(this.hull(c.name, L, W, H), kg), car: c, mass: kg, x: c.x, z: c.z }));
  }

  upright(t) {
    const { Jolt } = this, r = Math.max(0.05, t.r * 0.8), box = new Jolt.BoxShapeSettings(this.vec(r, t.high / 2 - 0.02, r), 0.02); this.turned(0);
    let shape;
    if (t.plates) {      // the boards of a sign too, or they would lie half in the road
      const all = new Jolt.StaticCompoundShapeSettings(); all.AddShapeShapeSettings(this.vec(0, t.high / 2 + 0.02, 0), this.q, box, 0);
      for (const [way, y, wide, tall] of t.plates) { const plate = new Jolt.BoxShapeSettings(this.vec(wide / 2, tall / 2, 0.025), 0.01); this.turned(way); all.AddShapeShapeSettings(this.vec(Math.sin(way) * 0.12, y, Math.cos(way) * 0.12), this.q, plate, 0); }
      shape = all.Create().Get();
    } else shape = new Jolt.RotatedTranslatedShapeSettings(this.vec(0, t.high / 2 + 0.02, 0), this.q, box).Create().Get();
    this.at(t.x, t.y, t.z); this.turned(t.turn);
    this.loose.set(t, this.know({ body: this.free(shape, t.weight[0], true), thing: t, mass: t.weight[0], held: true, needs: t.weight[1], home: [t.x, t.y, t.z, t.turn], x: t.x, z: t.z }));
  }

  // ---------------------------------------------------------------- the town round the car
  /** Is the ground there known, so that something can fall on it? */
  holds(x, z) { return this.tiles.has(`${Math.floor(x / TILE)},${Math.floor(z / TILE)}`); }
  /** The heights of a tile, row by row until so many ms on the clock; `rows` says how far they are. 16,384 questions to the ground take many times what a frame has. */
  read(i, j, until = Infinity) {
    const key = `${i},${j}`, x0 = i * TILE, z0 = j * TILE; let t = this.heights.get(key);
    if (!t) this.heights.set(key, t = { x: x0 + TILE / 2, z: z0 + TILE / 2, mid: this.town.ground.top(x0 + TILE / 2, z0 + TILE / 2), h: new Float32Array(SAMPLES * SAMPLES), rows: 0 });
    while (t.rows < SAMPLES && (until === Infinity || performance.now() < until)) { for (let a = 0, b = t.rows++; a < SAMPLES; a++) t.h[b * SAMPLES + a] = this.town.ground.top(x0 + a * STEP, z0 + b * STEP) - t.mid; }
    return t;
  }

  /** Reads what will be needed soon round there, the nearest first, for some ms: while the car drives, and before somebody gets in. */
  prepare(x, z, ms = SPARE, reach = NEAR) {
    const until = performance.now() + ms, list = [];
    for (let i = Math.floor((x - reach) / TILE); i <= Math.floor((x + reach) / TILE); i++) for (let j = Math.floor((z - reach) / TILE); j <= Math.floor((z + reach) / TILE); j++) {
      const key = `${i},${j}`; if (this.tiles.has(key) || this.heights.get(key)?.rows === SAMPLES) continue;
      list.push({ i, j, d: Math.max(Math.abs((i + 0.5) * TILE - x), Math.abs((j + 0.5) * TILE - z)) });
    }
    for (const { i, j } of list.sort((a, b) => a.d - b.d)) { if (performance.now() >= until) break; this.read(i, j, until); }
    for (const [key, t] of this.heights) if (Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) > TILE / 2 + FAR + SOON) this.heights.delete(key);
  }

  tile(i, j) {
    const { Jolt } = this, x0 = i * TILE, z0 = j * TILE, { mid, h } = this.read(i, j); this.heights.delete(`${i},${j}`);
    const s = new Jolt.HeightFieldShapeSettings(); s.mSampleCount = SAMPLES; s.mBlockSize = 4; s.mScale = this.vec(STEP, 1, STEP);
    s.mHeightSamples.resize(h.length); Jolt.HEAPF32.set(h, Jolt.getPointer(s.mHeightSamples.data()) >> 2);
    const made = s.Create(); if (made.HasError()) throw new Error(made.GetError().c_str());
    this.at(x0, mid, z0); this.turned(0);
    const body = this.add(made.Get(), Jolt.EMotionType_Static, GROUND, { friction: 1 }); Jolt.destroy(s); return body;
  }

  wall({ a, b, top }) {
    const { Jolt, town: { ground } } = this, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), foot = Math.min(ground.at(...a), ground.at(...b), ground.at(x, z)) - 1;
    this.at(x, (top + foot) / 2, z); this.turned(Math.atan2(a[1] - b[1], b[0] - a[0]));
    return this.add(this.box(l / 2 + 0.03, (top - foot) / 2, 0.03), Jolt.EMotionType_Static, THING);
  }

  around(x, z, dt) {
    const { ground, blocks } = this.town, { Jolt } = this;
    for (let i = Math.floor((x - NEAR) / TILE); i <= Math.floor((x + NEAR) / TILE); i++) for (let j = Math.floor((z - NEAR) / TILE); j <= Math.floor((z + NEAR) / TILE); j++) {
      const key = `${i},${j}`; if (!this.tiles.has(key)) this.tiles.set(key, { x: (i + 0.5) * TILE, z: (j + 0.5) * TILE, body: this.tile(i, j) });
    }
    // where it will be in a second and a half, and the faster it goes the more is read a frame
    const v = this.body?.GetLinearVelocity(), s = Math.min(1.5, 40 / (this.speed || 1)); this.prepare(x + (v ? v.GetX() * s : 0), z + (v ? v.GetZ() * s : 0), SPARE * (1 + this.speed / 14), NEAR + 4);
    for (const [key, t] of this.tiles) if (Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) > TILE / 2 + FAR) { this.drop(t.body); this.tiles.delete(key); }
    for (const s of blocks.near(x, z, NEAR)) {
      if (s.car || s.thing) { if (s.top !== -Infinity && !this.loose.has(s.car ?? s.thing)) { if (s.car) this.parked(s.car); else this.upright(s.thing); } continue; }
      if (this.walls.has(s) || this.walls.size > 3500 || Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 0.02) continue;
      // what is no higher than a kerb stops nobody
      if (s.top > ground.at((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2) + 0.3) this.walls.set(s, this.wall(s));
    }
    for (const [s, body] of this.walls) if (s.top === -Infinity || Math.hypot((s.a[0] + s.b[0]) / 2 - x, (s.a[1] + s.b[1]) / 2 - z) > FAR + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) / 2) { this.drop(body); this.walls.delete(s); }

    for (const [what, e] of this.loose) if (!e.body.IsActive() && Math.hypot(e.x - x, e.z - z) > FAR) { this.forget(e); this.loose.delete(what); }

    const here = new Set();
    for (const o of this.town.passing()) {
      if (Math.hypot(o.x - x, o.z - z) > FAR + o.long) continue;
      here.add(o.who); let m = this.movers.get(o.who);
      if (m && Math.hypot(o.x - m.x, o.z - m.z) > 4) { this.forget(m); m = null; }   // another car now, elsewhere
      if (o.car) {   // it follows its lane, with all its weight, until something knocks it out
        this.at(o.x, o.y, o.z); this.turned(o.yaw);
        if (!m) this.movers.set(o.who, m = this.know({ body: this.free(this.hull(o.car.name, o.car.L, o.car.W, o.car.H), o.car.kg ?? MASS, true), who: o.who, mass: o.car.kg ?? MASS, held: true, needs: GIVES, car: true }));
        m.needs = o.hunts ? HUNTER : GIVES; const id = m.body.GetID(); this.bodies.SetPositionAndRotation(id, this.p, this.q, Jolt.EActivation_Activate);
        this.bodies.SetLinearVelocity(id, this.vec(-Math.sin(o.yaw) * o.v, 0, -Math.cos(o.yaw) * o.v)); this.bodies.SetAngularVelocity(id, this.vec(0, 0, 0));
        m.x = o.x; m.z = o.z; continue;
      }
      this.at(o.x, o.y + o.high / 2 + 0.2, o.z); this.turned(o.yaw);
      if (!m) this.movers.set(o.who, m = this.know({ body: this.add(this.box(o.wide, o.high / 2, o.long), Jolt.EMotionType_Kinematic, THING), mass: 4e4 }));
      else this.bodies.MoveKinematic(m.body.GetID(), this.p, this.q, dt);
      m.x = o.x; m.z = o.z;
    }
    for (const [who, m] of this.movers) if (!here.has(who)) { this.forget(m); this.movers.delete(who); }
  }

  // ---------------------------------------------------------------- the car
  build(car) {
    const { Jolt } = this, k = car.kind, { kg = MASS, kw = POWER } = k, middle = k.axles[0] - k.L / 2 + k.base * (1 - FEEL.nose), low = 0.24, high = k.H * 0.72;
    // the body, with its weight low down
    const box = new Jolt.BoxShapeSettings(this.vec(k.W / 2 - 0.02, (high - low) / 2, k.L / 2), 0.02); this.turned(0);
    const raised = new Jolt.RotatedTranslatedShapeSettings(this.vec(0, (low + high) / 2, 0), this.q, box), whole = new Jolt.OffsetCenterOfMassShapeSettings(this.vec(0, FEEL.tall * k.H - (low + high) / 2, middle), raised), shape = whole.Create().Get();
    this.at(car.x, car.y, car.z); this.turned(car.yaw, car.pitch, car.roll);
    this.body = this.add(shape, Jolt.EMotionType_Dynamic, CAR, { tune: (s) => {
      s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = kg;
      s.mLinearDamping = 0; s.mAngularDamping = 0.05; s.mAllowSleeping = false; s.mMotionQuality = Jolt.EMotionQuality_LinearCast; s.mEnhancedInternalEdgeRemoval = true; s.mRestitution = 0.1;
    } });

    this.own = this.know({ body: this.body, car, mass: kg });

    const set = new Jolt.VehicleConstraintSettings(); set.mUp = this.vec(0, 1, 0); set.mForward = this.vec(0, 0, -1); set.mMaxPitchRollAngle = Math.PI / 3; set.mWheels.clear();
    k.axles.forEach((a, back) => { for (const q of [-1, 1]) {
      const w = new Jolt.WheelSettingsWV(), load = kg * (back ? 1 - FEEL.nose : FEEL.nose) / 2;
      w.mPosition = this.vec(q * k.track, k.radius + HANG, a - k.L / 2); w.mSuspensionDirection = this.vec(0, -1, 0); w.mSteeringAxis = this.vec(0, 1, 0); w.mWheelUp = this.vec(0, 1, 0); w.mWheelForward = this.vec(0, 0, -1);
      w.mEnableSuspensionForcePoint = true; w.mSuspensionForcePoint = this.vec(q * k.track, 0, a - k.L / 2);   // tyres pull at the road: this makes it lean
      w.mRadius = k.radius; w.mWidth = 0.19; w.mSuspensionMinLength = HANG - PRESS; w.mSuspensionMaxLength = HANG + FEEL.sag;
      const stiff = load * 9.81 / FEEL.sag; w.mSuspensionSpring.mMode = Jolt.ESpringMode_StiffnessAndDamping; w.mSuspensionSpring.mStiffness = stiff; w.mSuspensionSpring.mDamping = 2 * FEEL.damping * Math.sqrt(stiff * load);
      w.mMaxSteerAngle = back ? 0 : FEEL.lock; w.mMaxBrakeTorque = (back ? 0.75 : 1.67) * kg * FEEL.brakes; w.mMaxHandBrakeTorque = back ? 3.33 * kg : 0;
      set.mWheels.push_back(w);
    } });
    set.mAntiRollBars.clear();   // those of Jolt keep it all but level, whatever their number

    const c = new Jolt.WheeledVehicleControllerSettings(), d = new Jolt.VehicleDifferentialSettings(), { mEngine: engine, mTransmission: gears } = c;
    engine.mMaxTorque = 2.2 * kw * FEEL.power; engine.mMinRPM = 900; engine.mMaxRPM = 6000; engine.mInertia = 0.2;
    for (const [list, ratios] of [[gears.mGearRatios, [3.4, 1.95, 1.32, 0.97, 0.76]], [gears.mReverseGearRatios, [-3.2]]]) { list.clear(); for (const r of ratios) list.push_back(r); }
    gears.mSwitchTime = 0.25; gears.mClutchReleaseTime = 0.15; gears.mShiftUpRPM = 5200; gears.mShiftDownRPM = 2300;
    d.mLeftWheel = 0; d.mRightWheel = 1; d.mDifferentialRatio = 3.9; c.mDifferentials.clear(); c.mDifferentials.push_back(d); Jolt.destroy(d);
    set.mController = c;

    this.vehicle = new Jolt.VehicleConstraint(this.body, set); Jolt.destroy(set);
    this.vehicle.SetVehicleCollisionTester(new Jolt.VehicleCollisionTesterCastCylinder(WHEEL, 0.05));
    this.system.AddConstraint(this.vehicle); this.system.AddStepListener(this.listener = new Jolt.VehicleConstraintStepListener(this.vehicle));
    this.controller = Jolt.castObject(this.vehicle.GetController(), Jolt.WheeledVehicleController);
    this.engine = this.controller.GetEngine(); this.gears = this.controller.GetTransmission();
    // Jolt keeps the grip ahead and the grip aside of a tyre apart; in truth they share one, and a locked wheel has little left for the side.
    this.grip = new Jolt.WheeledVehicleControllerCallbacksJS(); const wheels = [0, 1, 2, 3].map((i) => this.vehicle.GetWheel(i)), tyres = Math.min(1, (HEAVY / kg) ** 0.5);
    this.grip.OnTireMaxImpulseCallback = (i, out, press, ahead, aside) => {
      const o = Jolt.wrapPointer(out, Jolt.TireMaxImpulseCallbackResult), sound = 1 - 0.4 * (car.harm?.bent[i] ?? 0), grip = FEEL.grip * tyres * sound * (1 + 0.12 * (this.skill ?? 0)), most = grip * aside * press, used = Math.min(0.9 * most, Math.abs(wheels[i].GetLongitudinalLambda()));
      o.mLongitudinalImpulse = grip * ahead * press; o.mLateralImpulse = this.hand && i > 1 ? FEEL.slide * most : Math.sqrt(most * most - used * used);
    };
    this.grip.SetWheeledVehicleController(this.controller);
  }

  /** Takes the car out of the world of Jolt. */
  remove() {
    if (!this.body) return;
    this.system.RemoveStepListener(this.listener); this.Jolt.destroy(this.listener); this.system.RemoveConstraint(this.vehicle); this.Jolt.destroy(this.grip); this.forget(this.own);
    for (const m of this.movers.values()) this.forget(m); this.movers.clear();
    this.body = this.vehicle = null; this.left = {}; this.ahead = this.slip = this.speed = 0;
  }

  /** The whole world of Jolt, when no car will be driven any more. */
  end() { this.remove(); this.Jolt.destroy(this.world); this.Jolt.destroy(this.ear); }

  /** How loud the tyres squeal, 0 to 1: only under the hand brake, when the brake is stood on at speed, and in a real slide; not in a bend or at the start. */
  squeal(stops, hand, dt) {
    this.braked = stops ? this.braked + dt : 0;
    const v = this.speed, some = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
    return Math.max(hand ? some(v, 3, 11) : 0, 0.7 * some(this.braked, 0.2, 0.5) * some(v, 6, 14), some(Math.abs(this.slip), 0.2, 0.5) * some(v, 4, 9));
  }

  /** Place and turn of the body, seven numbers. */
  where(body = this.body) { const p = body.GetPosition(), [x, y, z] = [p.GetX(), p.GetY(), p.GetZ()], r = body.GetRotation(), q = [r.GetX(), r.GetY(), r.GetZ(), r.GetW()], f = body === this.body && this.now && q.reduce((s, v, i) => s + v * this.now[i + 3], 0) < 0 ? -1 : 1; return [x, y, z, ...q.map((v) => v * f)]; }

  step(me, k, { gas, back, hand, want, harm: h }, dt) {
    // The hands: no more lock than the tyres can use, and into the slide when the tail comes round
    const v = this.ahead, most = Math.min(FEEL.lock, Math.atan(k.base * 9 / Math.max(1, v * v)) + 0.04), over = hand || v < 3 ? 0 : Math.sign(this.slip) * Math.max(0, Math.abs(this.slip) - 0.1);
    const rate = (over ? 2 : 1) * FEEL.hands * dt; me.steer += clamp(clamp(want * most + over * 0.8, -FEEL.lock, FEEL.lock) - me.steer, -rate, rate);
    // The feet: who lets go of everything stands still in the end, also on a slope
    const stops = (gas && v < -0.5) || (back && v > 0.5), rests = !gas && !back && this.speed < 0.5;
    // A broken engine pulls less, and misses now and then; bent wheels steer to their side and hold it back
    const lost = h?.engine ?? 0, misses = lost > 0.3 && Math.sin(this.ticks * 0.05) + Math.sin(this.ticks * 0.131) > 2.4 - 1.6 * lost, power = misses ? 0 : 1 - lost, pull = h ? PULLS * (h.bent[0] - h.bent[1]) : 0, bends = h ? h.bent.reduce((s, b) => s + b, 0) : 0;
    this.stops = stops || rests; this.hand = hand; this.controller.SetDriverInput(stops ? 0 : gas ? power : back ? -0.7 * power : 0, clamp(-(me.steer + pull) / FEEL.lock, -1, 1), stops || rests ? 1 : 0, hand ? 1 : 0);
    let m = this.body.GetLinearVelocity(); const drag = this.speed < 0.5 ? 0 : 0.163 * k.W * k.H * this.speed + (0.142 * (k.kg ?? MASS) + 260 * bends) / this.speed;   // of the air, of rolling
    this.bodies.AddForce(this.body.GetID(), this.vec(-m.GetX() * drag, -m.GetY() * drag, -m.GetZ() * drag), this.Jolt.EActivation_Activate);
    this.world.Step(dt, 1); this.settle();
    this.rpm = this.engine.GetCurrentRPM(); this.load = !stops && (gas || back) && !this.gears.IsSwitchingGear() && !misses ? 1 : 0; this.skid = this.squeal(stops, hand, dt);
    m = this.body.GetLinearVelocity(); const vx = m.GetX(), vz = m.GetZ(), r = this.body.GetRotation(), [a, b, c, w] = [r.GetX(), r.GetY(), r.GetZ(), r.GetW()], fx = -2 * (a * c + w * b), fz = 2 * (a * a + b * b) - 1, l = Math.hypot(fx, fz) || 1;
    this.ahead = (vx * fx + vz * fz) / l; this.speed = Math.hypot(vx, vz); this.slip = this.ahead > 3 ? Math.atan2((vx * fz - vz * fx) / l, this.ahead) : 0;
  }

  /** `skill`, 0 to 1, of who drives gives the tyres a little more grip. `keys`: { gas, back, hand, want }, `want` 1 for left, -1 for right; `dead`: the engine is silent. Moves `me` and `car`. */
  update(me, car, { gas, back, hand, want, dead = false }, dt) {
    this.dead = dead;
    if (dt <= 0) return;
    // Somebody else has put the car elsewhere: a jump over the map, a flight, another car.
    if (this.left.car !== car || ['x', 'z', 'yaw'].some((n) => me[n] !== this.left[n])) { this.remove(); if (this.loose.has(car)) { this.forget(this.loose.get(car)); this.loose.delete(car); } this.now = null; this.town.stand(Object.assign(car, { x: me.x, z: me.z, yaw: me.yaw })); this.build(car); me.v = this.owed = 0; this.before = this.now = this.where(); }
    this.owed += dt; const n = Math.floor(this.owed / TICK + 1e-6); this.owed = Math.max(0, this.owed - n * TICK);
    if (n) this.around(me.x, me.z, n * TICK);
    for (let i = 0; i < n; i++) { this.before = this.now; this.step(me, car.kind, { gas, back, hand, want, harm: car.harm }, TICK); this.now = this.where(); }

    this.tell();
    // drawn between the last two steps
    const t = this.owed / TICK, mix = this.now.map((v, i) => this.before[i] + (v - this.before[i]) * t), at = mix.slice(0, 3), l = Math.hypot(...mix.slice(3)), [a, b, c, w] = mix.slice(3).map((v) => v / l), yaw = Math.atan2(2 * (a * c + w * b), 1 - 2 * (a * a + b * b));
    const id = this.body.GetID(), s = Math.sin(yaw), k = Math.cos(yaw), half = car.kind.L / 2;
    if (![-half, 0, half].every((o) => this.town.stays(at[0] + s * o, at[2] + k * o))) {   // the edge of the town, the sea
      this.at(me.x, car.y + 0.02, me.z); this.turned(me.yaw, car.pitch, car.roll); this.bodies.SetPositionAndRotation(id, this.p, this.q, this.Jolt.EActivation_Activate);
      this.bodies.SetLinearVelocity(id, this.vec(0, 0, 0)); this.bodies.SetAngularVelocity(id, this.vec(0, 0, 0)); this.before = this.now = this.where(); me.v = this.ahead = this.slip = this.speed = 0; return;
    }
    const ahead = this.ahead;
    Object.assign(me, { x: at[0], y: at[1], z: at[2], yaw, v: ahead }); me.rolled += ahead * dt;
    Object.assign(car, { x: at[0], y: at[1], z: at[2], yaw, pitch: Math.asin(clamp(2 * (w * a - b * c), -1, 1)), roll: Math.atan2(2 * (a * b + w * c), 1 - 2 * (a * a + c * c)) });
    // for who draws them: how far each wheel is pressed up, and how far it has turned
    car.sprung = [0, 1, 2, 3].map((i) => { const o = this.vehicle.GetWheel(i); return { up: HANG - o.GetSuspensionLength(), turned: o.GetRotationAngle(), down: o.HasContact() }; });
    this.left = { car, x: me.x, z: me.z, yaw };
  }
}
