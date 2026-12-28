import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tighten } from '../engine/tighten.js';

// Along the shop fronts from c3032914 to c3032913. Estimated widths and
// portal position; the camera car passed s=.9 and 5.8 at 31.16 and 30.17 m.
const x0 = -496.31, z0 = 144.84, length = Math.hypot(16.24, 10.38);
const dx = 16.24 / length, dz = -10.38 / length;
const at = (s, t) => [x0 + dx*s - dz*t, z0 + dz*s + dx*t];
// The Lleida crossing kerb runs from t=6.34 to 6.40 along the mouth.
// Meet its face with the outside of the 27 cm parapet.
const start = -1, end = 16, left = 3.15, right = 6.21;
export const marketCut = [at(start, left), at(end, left), at(end, right), at(start, right)];

export function marketRamp(ground, blocks) {
  const group = new THREE.Group(), top = ground.top.bind(ground), base = ground.at.bind(ground);
  group.name = 'Market ramp';
  const local = (x, z) => (x-x0)*dx + (z-z0)*dz;
  const across = (x, z) => (z-z0)*dx - (x-x0)*dz;
  const centre = (left+right)/2, mouth = top(...at(start, centre));
  const lip = Array.from({length: 17}, (_,i) => top(...at(start, left+i*(right-left)/16)));
  const floor = (s,t=centre) => {
    const u = Math.max(0,Math.min(16,(t-left)*16/(right-left))), i = Math.min(15,Math.floor(u));
    return mouth - .2*(s-start) + (THREE.MathUtils.lerp(lip[i],lip[i+1],u-i)-mouth)*Math.max(0,1-(s-start)/2);
  };
  const inside = (s, t) => s >= start && s < end && t > left && t < right;
  const point = (s,t,h) => { const [x,z] = at(s,t); return new THREE.Vector3(x,h,z); };
  const stone = [], steel = [], road = [], dark = [];
  function beam(parts, a, b, height, width) {
    const v = b.clone().sub(a), mid = a.clone().lerp(b,.5);
    const g = new THREE.BoxGeometry(v.length(), height, width);
    g.rotateZ(Math.atan2(v.y, Math.hypot(v.x,v.z))).rotateY(-Math.atan2(v.z,v.x)).translate(mid.x,mid.y,mid.z);
    parts.push(g);
  }
  function pipe(a,b,r) {
    const v = b.clone().sub(a), mid = a.clone().lerp(b,.5);
    const g = new THREE.CylinderGeometry(r,r,v.length(),10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    steel.push(g.translate(mid.x,mid.y,mid.z));
  }
  const crown = (s,t) => top(...at(s,t)) + .59;
  const deck = new THREE.PlaneGeometry(end-start,right-left,17,16), pos = deck.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const s = pos.getX(i)+(start+end)/2, t = centre-pos.getY(i);
    const p = point(s,t,floor(s,t));
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  deck.computeVertexNormals();
  road.push(deck);
  for (const t of [left,right]) {
    const n = 12, step = (end-start)/n;
    for (let i=0; i<=n; i++) {
      const s = start+i*step, y = crown(s,t);
      pipe(point(s,t,y),point(s,t,y+.39),.019);
      if (i===n) break;
      const e = s+step, h = crown(e,t);
      pipe(point(s,t,y+.39),point(e,t,h+.39),.032);
      beam(stone,point(s,t,y),point(e,t,h),.085,.32);
      const rows = Math.ceil((Math.max(y,h)-floor(e)+.15)/.42);
      for (let j=0;j<rows;j++) {
        const off = .21+j*.42;
        beam(stone,point(s,t,y-off),point(e,t,h-off),.42,.27);
      }
      blocks.add(at(s,t),at(e,t),Math.max(y,h)+.42);
    }
  }
  // The interior beyond the portal is unsurveyed. Stop at the dark gate.
  const y = crown(end,centre), foot = floor(end);
  beam(dark,point(end,left,foot+2),point(end,right,foot+2),4,.13);
  beam(stone,point(end,left,y-.56),point(end,right,y-.56),1.12,.28);
  pipe(point(end,left,y+.39),point(end,right,y+.39),.032);
  for (const t of [left,centre,right]) pipe(point(end,t,y),point(end,t,y+.39),.019);
  blocks.add(at(end,left),at(end,right),y+.45);
  for (const [pieces, color] of [[road,0x535358],[stone,0xc7af99],[steel,0x999d9e],[dark,0x171516]]) {
    const geometry = mergeGeometries(pieces);
    tighten(geometry); // makePaving has already awaited tightReady.
    const mesh = new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({ color }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Install only after sampling the parapets: the previous top() calls ground.at().
  for (const [key, old] of [['top', top], ['at', base]]) {
    ground[key] = (x,z) => {
      if (!ground.plain && x > -500 && x < -476 && z > 133 && z < 154) {
        const s = local(x,z), t = across(x,z);
        if (inside(s,t)) return floor(s,t);
      }
      return old(x,z);
    };
  }
  return group;
}
