import { painted } from './cyclist.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const WHEEL = 0.34;

/** Sides of a round thing by its radius in metres: what is thin needs few, and light makes the rest round. */
const sides = (r) => (r < .0015 ? 3 : r < .0065 ? 5 : r < .0125 ? 6 : r < .025 ? 9 : 16);
/** `open`: without its ends, for those that lie inside something else. */
function tube(a, b, r, r2 = r, open = r < .0015) {
  const d = b.clone().sub(a);
  return new THREE.CylinderGeometry(r2, r, d.length(), sides(Math.max(r, r2)), 1, open).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate(...a.clone().addScaledVector(d, 0.5).toArray());
}

function saddle() {
  const shell=new THREE.SphereGeometry(1,16,9), p=shell.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const flare=THREE.MathUtils.smoothstep(z,-.35,.58);
    p.setXYZ(i,x*(.036+.069*flare),1+.025*y+.018*z*z-.007*(1-x*x),.29+.17*z);
  }
  shell.computeVertexNormals();
  return [shell];
}

function mesh(parts, material) {
  const m = new THREE.Mesh(Array.isArray(parts) ? mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute('uv'); return g; })) : parts, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Forward is -z, the ground is y = 0, the rear wheel stands at z = 0.52. */
export class Bike {
  constructor() {
    this.group = new THREE.Group();
    this.lean = new THREE.Group();
    this.group.add(this.lean);
    const red = new THREE.MeshStandardMaterial({ color: 0xb3262a, roughness: 0.35, metalness: 0.2 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, roughness: 0.35, metalness: 0.7 });
    const black = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.75 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x6b4327, roughness: 0.7 });

    const rear = V(0, WHEEL, 0.52), bottom = V(0, 0.3, 0.08), seat = V(0, 0.86, 0.26), head = V(0, 0.84, -0.32), neck = V(0, 0.68, -0.37);
    this.lean.add(mesh([tube(bottom, seat, .017, .017, true), tube(seat, head, .016, .016, true), tube(bottom, neck, .021, .021, true), tube(neck, V(0, 0.92, -0.3), .022, .022, true),
      ...[-0.06, 0.06].flatMap((x) => [tube(bottom, rear.clone().setX(x), .01, .01, true), tube(seat, rear.clone().setX(x), .009, .009, true)])], red));
    this.lean.add(mesh([tube(seat, V(0, 0.98, 0.3), 0.013)], steel));
    this.lean.add(mesh(saddle(), leather));

    this.rear = this.wheel(black, steel);
    this.rear.position.copy(rear);
    this.lean.add(this.rear);

    // Everything that turns with the handlebar, about the steering axis.
    this.steer = new THREE.Group();
    this.steer.position.copy(neck);
    this.steer.rotation.x = 0.3;
    this.lean.add(this.steer);
    this.bar = new THREE.Group();
    this.steer.add(this.bar);
    const fork = V(0, -0.375, -0.06);
    this.bar.add(mesh([-0.055, 0.055].map((x) => tube(V(x, 0, 0), fork.clone().setX(x), 0.013, 0.009)), red));
    const grip = (s) => [V(0, 0.36, -0.06), V(0.14 * s, 0.38, -0.07), V(0.25 * s, 0.4, 0), V(0.31 * s, 0.4, 0.09)];
    this.bar.add(mesh([tube(V(0, 0.2, 0), V(0, 0.36, 0), 0.014), tube(V(0, 0.35, 0), V(0, 0.36, -0.06), 0.017),
      ...[-1, 1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(grip(s)), 12, 0.012, 8))], steel));
    this.bar.add(mesh([-1, 1].map((s) => tube(V(0.262 * s, 0.4, 0.015), V(0.335 * s, 0.4, 0.14), 0.017)), leather));
    this.bar.add(mesh([-1, 1].map(s=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      V(.228*s,.396,-.036),V(.268*s,.385,-.051),V(.309*s,.38,-.019),V(.352*s,.38,.064),V(.36*s,.386,.073)
    ]),10,.005,5)), steel));
    this.bar.add(mesh(new THREE.SphereGeometry(0.028, 12, 5, 0, 6.3, 0, 1.6).translate(-0.1, 0.395, -0.065), steel));
    const lamp = mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.07, 14).rotateX(-Math.PI / 2).translate(0, 0.27, -0.09), black);
    this.bar.add(lamp);
    const trim = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.42, metalness:.34});
    const cable = (...p) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),22,.0027,3);
    const dark=0x202327, brass=0xd7a559;
    this.bar.add(painted([
      [dark,tube(V(-.06,0,0),V(.06,0,0),.017)],
      [dark,tube(V(0,.27,0),V(0,.27,-.071),.013)],
      [dark,tube(V(0,.24,0),V(0,.298,0),.018)],
      [brass,tube(V(0,.295,0),V(0,.301,0),.019)],
      [brass,tube(V(0,.27,-.118),V(0,.27,-.126),.041)],
      [dark,tube(V(0,.346,0),V(0,.366,0),.018)],
      [brass,tube(V(0,.366,0),V(0,.369,0),.014)],
      [dark,tube(V(0,.369,0),V(0,.37,0),.007)],
      [dark,tube(V(-.1,.39,-.065),V(-.1,.396,-.065),.029)],
      [brass,tube(V(-.1,.393,-.065),V(-.1,.397,-.065),.0285)],
      [dark,tube(V(-.1,.423,-.065),V(-.1,.426,-.065),.005)],
      [dark,tube(V(-.1,.385,-.065),V(-.137,.391,-.031),.005)],
      [dark,tube(V(-.137,.388,-.031),V(-.137,.397,-.031),.01)],
      [0xffedc4,tube(V(0,.27,-.124),V(0,.27,-.13),.039)],
      [dark,tube(V(-.026,.36,-.06),V(.026,.36,-.06),.019)],
      ...[-1,1].flatMap(s=>[
        [dark,tube(V(.207*s,.391,-.041),V(.244*s,.398,-.008),.017)],
        [brass,tube(V(.202*s,.39,-.045),V(.207*s,.391,-.041),.0174)],
        [dark,tube(V(.019*s,.36,-.062),V(.031*s,.36,-.062),.021)],
        [brass,tube(V(.031*s,.36,-.062),V(.034*s,.36,-.062),.018)],
        [0xadb2b8,tube(V(.024*s,.379,-.062),V(.024*s,.383,-.062),.005)],
        [dark,tube(V(.024*s,.383,-.062),V(.024*s,.384,-.062),.002)],
        [dark,tube(V(.24*s,.385,-.031),V(.24*s,.41,-.031),.012)],
        [0xa5abb1,tube(V(.24*s,.41,-.031),V(.24*s,.412,-.031),.007)],
        [dark,tube(V(.24*s,.412,-.031),V(.24*s,.413,-.031),.003)],
        [dark,tube(V(.26*s,.4,.012),V(.265*s,.4,.021),.018)],
        ...[.024,.03,.118,.123,.128].map(z=>[0x452713,tube(V((.253+z*.584)*s,.4,z),V((.254+z*.584)*s,.4,z+.002),.0176,.0176,true)]),
        [dark,tube(V(.337*s,.4,.143),V(.338*s,.4,.145),.014)],
        [brass,tube(V(.338*s,.4,.145),V(.339*s,.4,.146),.005)],
        [brass,tube(V(.331*s,.4,.133),V(.337*s,.4,.143),.018)],
        [dark,cable(V(.215*s,.39,-.055),V(.14*s,.35,-.16),V(-.064*s,.25,-.16),V(-.049*s,.04,-.042),V(-.049*s,-.067,-.06))],
        [dark,tube(V(.05*s,-.02,-.015),V(.026*s,-.07,-.06),.009)],
        [dark,tube(V(.019*s,-.07,-.08),V(.019*s,-.07,-.04),.007)],
      ])
    ],trim));
    this.lean.add(painted([
      [brass,tube(seat.clone().lerp(head,.7),seat.clone().lerp(head,.79),.0166)],
      [brass,tube(seat.clone().lerp(head,.81),seat.clone().lerp(head,.825),.0166)],
      [dark,tube(V(-.08,.3,.08),V(.08,.3,.08),.025)],
      [dark,tube(V(.059,.34,.52),V(.067,.34,.52),.04)],
      [dark,tube(V(0,.84,.254),V(0,.876,.265),.021)],
      [brass,tube(V(0,.86,.26),V(0,.866,.262),.0215)],
      [dark,tube(V(0,.885,-.311),V(0,.924,-.299),.024)],
      [brass,tube(V(0,.879,-.313),V(0,.887,-.31),.024)],
      [dark,tube(V(0,.91,.275),V(0,.95,.288),.026)],
      [0xed271e,tube(V(0,.929,.29),V(0,.929,.316),.019)],
      ...[-1,1].flatMap(s=>[
        [0x93989c,cable(V(.016*s,.99,.195),V(.021*s,.961,.282),V(.035*s,.957,.347),V(.052*s,.987,.398))],
        [brass,tube(V(.05*s,.997,.428),V(.05*s,.997,.437),.004)],
        [dark,tube(V(.041*s,.659,.36),V(.022*s,.615,.39),.008)],
        [dark,tube(V(.018*s,.62,.403),V(.018*s,.603,.367),.006)],
      ]),
      ...[-1,1].map(s=>[dark,tube(V(.063,.3+s*.09,.08),V(.063,.34+s*.04,.52),.005)])
    ],trim));
    this.front = this.wheel(black, steel);
    this.front.position.copy(fork);
    this.bar.add(this.front);

    this.crank = new THREE.Group();
    this.crank.position.copy(bottom);
    this.crank.add(mesh([new THREE.TorusGeometry(.082,.008,4,24).rotateY(Math.PI/2).translate(.06,0,0),
       ...Array.from({length:5},(_,i)=>tube(V(.06,0,0),V(.06,.082,0).applyAxisAngle(V(1,0,0),i*2*Math.PI/5),.016,.009,true)),
      tube(V(0.08, 0, 0), V(0.09, 0.17, 0), 0.01), tube(V(-0.08, 0, 0), V(-0.09, -0.17, 0), 0.01),
       ], black));
    this.pedals = [-1,1].map(s=>{
      const platform=painted([[dark,new THREE.BoxGeometry(.1,.02,.08)],
        [0xffa129,new THREE.BoxGeometry(.07,.012,.082)]],trim);
      platform.position.set(.14*s,.17*s,0); this.crank.add(platform); return platform;
    });
    this.lean.add(this.crank);
  }

  wheel(black, steel) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(WHEEL - 0.019, 0.019, 7, 40).rotateY(Math.PI / 2), black));
    g.add(painted([-1,1].flatMap(s=>[
      [0xab7849,new THREE.RingGeometry(.3125,.3195,40).rotateY(s*Math.PI/2).translate(.0194*s,0,0)],
      [0x303134,new THREE.TorusGeometry(.296,.005,3,28).rotateY(Math.PI/2).translate(.006*s,0,0)],
      [0x434547,tube(V(.03*s,0,0),V(.035*s,0,0),.022)],
    ])));
    const spokes = Array.from({ length: 28 }, (_, i) => {
      const a = i / 28 * Math.PI * 2, b = a + (i % 4 < 2 ? 1 : -1);
      return tube(V(i % 2 ? .032 : -.032, .016*Math.cos(b), .016*Math.sin(b)), V(0, Math.cos(a)*.304, Math.sin(a)*.304), .0011);
    });
    spokes.push(tube(V(0,.285,0),V(0,.303,0),.003));
    g.add(mesh([new THREE.TorusGeometry(WHEEL - 0.036, 0.009, 4, 32).rotateY(Math.PI / 2), new THREE.CylinderGeometry(0.018, 0.018, 0.09, 10).rotateZ(Math.PI / 2), ...spokes], steel));
    return g;
  }

  pose(rolled, pedal, steer, lean) {
    this.rear.rotation.x = this.front.rotation.x = -rolled / WHEEL;
    this.crank.rotation.x = -pedal;
    for (const platform of this.pedals) platform.rotation.x = pedal;
    this.bar.rotation.y = steer;
    this.lean.rotation.z = lean;
    this.lean.updateMatrixWorld(true);
  }
}
