/**
 * How the driven car moves. Jolt (github.com/jrouwe/JoltPhysics.js) works out springs, tyres, gears and knocks; here is what the car is like, how it is
 * steered, and the small piece of town round it that Jolt gets to know: the ground in tiles, the walls of `Blocks`, the cars and trains that pass.
 * No three.js and no loading in this file, so that scripts/drive_check.mjs can drive it in node. The game loads it with src/street/jolt.js.
 */
const TICK = 1 / 120;                                            // seconds; always the same, so that a car drives alike on every screen
const GROUND = 0, THING = 1, CAR = 2, WHEEL = 3;                 // layers: wheels feel only the ground, the body also what stands on it
const STEP = 0.25, SAMPLES = 128, TILE = STEP * (SAMPLES - 1);   // metres between heights, heights along a tile, metres along it
const NEAR = 18, FAR = 45;                                       // metres round the car that Jolt must know, metres after which it may forget
const MASS = 1200, NOSE = 0.58, TALL = 0.5;                      // an ordinary car with front drive: kg, share of the weight in front, height of the centre of gravity
const HANG = 0.25, SAG = 0.1, PRESS = 0.09, DAMPING = 0.38;      // the springs: length at rest, how far the weight presses them, how far they go further
const MOST = 0.6;                                                // radians the front wheels turn
const GRIP = 0.88, SLIDE = 0.35;                                 // of the tyres of Jolt, and what locked rear wheels keep of it for the side

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Driving {
  /** `town`: { ground, blocks, stand(car), stays(x, z), passing() }; `passing` gives [{ who, x, y, z, yaw, long, wide, high }], halves of length and width. */
  constructor(Jolt, town) {
    const pairs = new Jolt.ObjectLayerPairFilterTable(4), broad = new Jolt.BroadPhaseLayerInterfaceTable(4, 2), settings = new Jolt.JoltSettings();
    for (const l of [CAR, WHEEL]) pairs.EnableCollision(l, GROUND);
    pairs.EnableCollision(CAR, THING);
    for (const l of [GROUND, THING, CAR, WHEEL]) broad.MapObjectToBroadPhaseLayer(l, new Jolt.BroadPhaseLayer(l === CAR ? 1 : 0));
    settings.mMaxWorkerThreads = 0; settings.mMaxBodies = 4096; settings.mMaxBodyPairs = 4096; settings.mMaxContactConstraints = 2048;
    settings.mObjectLayerPairFilter = pairs; settings.mBroadPhaseLayerInterface = broad;
    settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pairs, 4);
    const world = new Jolt.JoltInterface(settings); Jolt.destroy(settings);
    Object.assign(this, { Jolt, town, world, system: world.GetPhysicsSystem(), tiles: new Map(), walls: new Map(), movers: new Map(), left: {}, owed: 0, ahead: 0, slip: 0, speed: 0 });
    this.bodies = this.system.GetBodyInterface();
    this.v = new Jolt.Vec3(); this.p = new Jolt.RVec3(); this.q = new Jolt.Quat();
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

  // ---------------------------------------------------------------- the town round the car
  tile(i, j) {
    const { Jolt } = this, x0 = i * TILE, z0 = j * TILE, mid = this.town.ground.top(x0 + TILE / 2, z0 + TILE / 2), h = new Float32Array(SAMPLES * SAMPLES);
    for (let b = 0; b < SAMPLES; b++) for (let a = 0; a < SAMPLES; a++) h[b * SAMPLES + a] = this.town.ground.top(x0 + a * STEP, z0 + b * STEP) - mid;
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
    for (const [key, t] of this.tiles) if (Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) > TILE / 2 + FAR) { this.drop(t.body); this.tiles.delete(key); }
    for (const s of blocks.near(x, z, NEAR)) {
      if (this.walls.has(s) || this.walls.size > 3500 || Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 0.02) continue;
      // what is no higher than a kerb stops nobody
      if (s.top > ground.at((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2) + 0.3) this.walls.set(s, this.wall(s));
    }
    for (const [s, body] of this.walls) if (s.top === -Infinity || Math.hypot((s.a[0] + s.b[0]) / 2 - x, (s.a[1] + s.b[1]) / 2 - z) > FAR + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) / 2) { this.drop(body); this.walls.delete(s); }

    const here = new Set();
    for (const o of this.town.passing()) {
      if (Math.hypot(o.x - x, o.z - z) > FAR + o.long) continue;
      here.add(o.who); let m = this.movers.get(o.who);
      if (m && Math.hypot(o.x - m.x, o.z - m.z) > 4) { this.drop(m.body); m = null; }   // another car now, elsewhere
      this.at(o.x, o.y + o.high / 2 + 0.2, o.z); this.turned(o.yaw);
      if (!m) this.movers.set(o.who, m = { body: this.add(this.box(o.wide, o.high / 2, o.long), Jolt.EMotionType_Kinematic, THING) });
      else this.bodies.MoveKinematic(m.body.GetID(), this.p, this.q, dt);
      m.x = o.x; m.z = o.z;
    }
    for (const [who, m] of this.movers) if (!here.has(who)) { this.drop(m.body); this.movers.delete(who); }
  }

  // ---------------------------------------------------------------- the car
  build(car) {
    const { Jolt } = this, k = car.kind, middle = k.axles[0] - k.L / 2 + k.base * (1 - NOSE), low = 0.24, high = k.H * 0.72;
    // the body, with its weight low down
    const box = new Jolt.BoxShapeSettings(this.vec(k.W / 2 - 0.02, (high - low) / 2, k.L / 2), 0.02); this.turned(0);
    const raised = new Jolt.RotatedTranslatedShapeSettings(this.vec(0, (low + high) / 2, 0), this.q, box), whole = new Jolt.OffsetCenterOfMassShapeSettings(this.vec(0, TALL - (low + high) / 2, middle), raised), shape = whole.Create().Get();
    this.at(car.x, car.y, car.z); this.turned(car.yaw, car.pitch, car.roll);
    this.body = this.add(shape, Jolt.EMotionType_Dynamic, CAR, { tune: (s) => {
      s.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = MASS;
      s.mLinearDamping = 0; s.mAngularDamping = 0.05; s.mAllowSleeping = false; s.mMotionQuality = Jolt.EMotionQuality_LinearCast; s.mEnhancedInternalEdgeRemoval = true; s.mRestitution = 0.1;
    } });

    const set = new Jolt.VehicleConstraintSettings(); set.mUp = this.vec(0, 1, 0); set.mForward = this.vec(0, 0, -1); set.mMaxPitchRollAngle = Math.PI / 3; set.mWheels.clear();
    k.axles.forEach((a, back) => { for (const q of [-1, 1]) {
      const w = new Jolt.WheelSettingsWV(), load = MASS * (back ? 1 - NOSE : NOSE) / 2;
      w.mPosition = this.vec(q * k.track, k.radius + HANG, a - k.L / 2); w.mSuspensionDirection = this.vec(0, -1, 0); w.mSteeringAxis = this.vec(0, 1, 0); w.mWheelUp = this.vec(0, 1, 0); w.mWheelForward = this.vec(0, 0, -1);
      w.mEnableSuspensionForcePoint = true; w.mSuspensionForcePoint = this.vec(q * k.track, 0, a - k.L / 2);   // tyres pull at the road: this makes it lean
      w.mRadius = k.radius; w.mWidth = 0.19; w.mSuspensionMinLength = HANG - PRESS; w.mSuspensionMaxLength = HANG + SAG;
      const stiff = load * 9.81 / SAG; w.mSuspensionSpring.mMode = Jolt.ESpringMode_StiffnessAndDamping; w.mSuspensionSpring.mStiffness = stiff; w.mSuspensionSpring.mDamping = 2 * DAMPING * Math.sqrt(stiff * load);
      w.mMaxSteerAngle = back ? 0 : MOST; w.mMaxBrakeTorque = back ? 900 : 2000; w.mMaxHandBrakeTorque = back ? 4000 : 0;
      set.mWheels.push_back(w);
    } });
    set.mAntiRollBars.clear();   // those of Jolt keep it all but level, whatever their number

    const c = new Jolt.WheeledVehicleControllerSettings(), d = new Jolt.VehicleDifferentialSettings(), { mEngine: engine, mTransmission: gears } = c;
    engine.mMaxTorque = 165; engine.mMinRPM = 900; engine.mMaxRPM = 6000; engine.mInertia = 0.2;
    for (const [list, ratios] of [[gears.mGearRatios, [3.4, 1.95, 1.32, 0.97, 0.76]], [gears.mReverseGearRatios, [-3.2]]]) { list.clear(); for (const r of ratios) list.push_back(r); }
    gears.mSwitchTime = 0.25; gears.mClutchReleaseTime = 0.15; gears.mShiftUpRPM = 5200; gears.mShiftDownRPM = 2300;
    d.mLeftWheel = 0; d.mRightWheel = 1; d.mDifferentialRatio = 3.9; c.mDifferentials.clear(); c.mDifferentials.push_back(d); Jolt.destroy(d);
    set.mController = c;

    this.vehicle = new Jolt.VehicleConstraint(this.body, set); Jolt.destroy(set);
    this.vehicle.SetVehicleCollisionTester(new Jolt.VehicleCollisionTesterCastCylinder(WHEEL, 0.05));
    this.system.AddConstraint(this.vehicle); this.system.AddStepListener(this.listener = new Jolt.VehicleConstraintStepListener(this.vehicle));
    this.controller = Jolt.castObject(this.vehicle.GetController(), Jolt.WheeledVehicleController);
    // Jolt keeps the grip ahead and the grip aside of a tyre apart; in truth they share one, and a locked wheel has little left for the side.
    this.grip = new Jolt.WheeledVehicleControllerCallbacksJS(); const wheels = [0, 1, 2, 3].map((i) => this.vehicle.GetWheel(i));
    this.grip.OnTireMaxImpulseCallback = (i, out, press, ahead, aside) => {
      const o = Jolt.wrapPointer(out, Jolt.TireMaxImpulseCallbackResult), most = GRIP * aside * press, used = Math.min(0.9 * most, Math.abs(wheels[i].GetLongitudinalLambda()));
      o.mLongitudinalImpulse = GRIP * ahead * press; o.mLateralImpulse = this.hand && i > 1 ? SLIDE * most : Math.sqrt(most * most - used * used);
    };
    this.grip.SetWheeledVehicleController(this.controller);
  }

  /** Takes the car out of the world of Jolt. */
  remove() {
    if (!this.body) return;
    this.system.RemoveStepListener(this.listener); this.Jolt.destroy(this.listener); this.system.RemoveConstraint(this.vehicle); this.Jolt.destroy(this.grip); this.drop(this.body);
    this.body = this.vehicle = null; this.left = {}; this.ahead = this.slip = this.speed = 0;
  }

  /** The whole world of Jolt, when no car will be driven any more. */
  end() { this.remove(); this.Jolt.destroy(this.world); }

  /** Place and turn of the body, seven numbers. */
  where() { const p = this.body.GetPosition(), [x, y, z] = [p.GetX(), p.GetY(), p.GetZ()], r = this.body.GetRotation(), q = [r.GetX(), r.GetY(), r.GetZ(), r.GetW()], f = this.now && q.reduce((s, v, i) => s + v * this.now[i + 3], 0) < 0 ? -1 : 1; return [x, y, z, ...q.map((v) => v * f)]; }

  step(me, k, { gas, back, hand, want }, dt) {
    // The hands: no more lock than the tyres can use, and into the slide when the tail comes round
    const v = this.ahead, most = Math.min(MOST, Math.atan(k.base * 9 / Math.max(1, v * v)) + 0.04), over = hand || v < 3 ? 0 : Math.sign(this.slip) * Math.max(0, Math.abs(this.slip) - 0.1);
    const rate = (over ? 3.6 : 1.8) * dt; me.steer += clamp(clamp(want * most + over * 0.8, -MOST, MOST) - me.steer, -rate, rate);
    // The feet: who lets go of everything stands still in the end, also on a slope
    const stops = (gas && v < -0.5) || (back && v > 0.5), rests = !gas && !back && this.speed < 0.5;
    this.hand = hand; this.controller.SetDriverInput(stops ? 0 : gas ? 1 : back ? -0.7 : 0, -me.steer / MOST, stops || rests ? 1 : 0, hand ? 1 : 0);
    let m = this.body.GetLinearVelocity(); const drag = this.speed < 0.5 ? 0 : 0.42 * this.speed + 170 / this.speed;   // of the air, of rolling
    this.bodies.AddForce(this.body.GetID(), this.vec(-m.GetX() * drag, -m.GetY() * drag, -m.GetZ() * drag), this.Jolt.EActivation_Activate);
    this.world.Step(dt, 1);
    m = this.body.GetLinearVelocity(); const vx = m.GetX(), vz = m.GetZ(), r = this.body.GetRotation(), [a, b, c, w] = [r.GetX(), r.GetY(), r.GetZ(), r.GetW()], fx = -2 * (a * c + w * b), fz = 2 * (a * a + b * b) - 1, l = Math.hypot(fx, fz) || 1;
    this.ahead = (vx * fx + vz * fz) / l; this.speed = Math.hypot(vx, vz); this.slip = this.ahead > 3 ? Math.atan2((vx * fz - vz * fx) / l, this.ahead) : 0;
  }

  /** `keys`: { gas, back, hand, want }, `want` 1 for left, -1 for right. Moves `me` and `car`. */
  update(me, car, { gas, back, hand, want }, dt) {
    if (dt <= 0) return;
    // Somebody else has put the car elsewhere: a jump over the map, a flight, another car.
    if (this.left.car !== car || ['x', 'z', 'yaw'].some((n) => me[n] !== this.left[n])) { this.remove(); this.town.stand(Object.assign(car, { x: me.x, z: me.z, yaw: me.yaw })); this.build(car); me.v = this.owed = 0; this.before = this.now = this.where(); }
    this.owed += dt; const n = Math.floor(this.owed / TICK + 1e-6); this.owed = Math.max(0, this.owed - n * TICK);
    if (n) this.around(me.x, me.z, n * TICK);
    for (let i = 0; i < n; i++) { this.before = this.now; this.step(me, car.kind, { gas, back, hand, want }, TICK); this.now = this.where(); }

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
