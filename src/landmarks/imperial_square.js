import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { growAll } from '../city/trees.js';

export const skip = [];

// East and south of the centre of the traffic island. The fountain is off axis.
export function makeSite(city, ground) {
  const root = new THREE.LOD();
  const X = -753.5, Z = -308.5, level = ground.at(X, Z);
  // The five mapped boundaries follow the low Roma kerb, including its west inset.
  city.walls = city.walls.filter(w => w.c || w.h !== 1.4 || !w.p.every(([x,z]) => {
    const r = Math.hypot(x-X,z-Z);
    return r > 33 && r < 37;
  }));
  root.position.set(X, level, Z);
  const land = (x, z) => ground.at(X + x, Z + z) - level;
  root.addLevel(buildSquare(land, false), 0);
  root.addLevel(buildSquare(land, true), 180);
  plant(root, city, land, X, Z);
  return root;
}

// Roma's paving clears the generic trees before the landmarks are built.
// Retain the breaks in the canopy over both approaches and the north bank.
function plant(root, city, land, X, Z) {
  const grove = [
    [-32,-2,7,8],[-27,0,7,9],[-22,4,7,9],[-29,5,8,9],[-28,11,7,8],
    [-22,19,7,8],[-19,23,9,9],[-16,31,15,8],[-13,29,14,9],[-6,32,10,9],
    [-1,27,10,10],[4,31,8,9],[10,32,11,9],[14,29,11,10],[19,24,7,10],
    [21,20,5.6,11],[28,11,7,9],[31,-1,5,7],[29,-10,7,8],[17,-10,8,7],
    [24,-19,12,2.8,'cypress'],[21,-22,13,3,'cypress'],[18,-18,11,2.7,'cypress'],
    [18,-24,9,9],[13,-28,11,9],[7,-29,11,10],[1,-28,9,8],[-6,-25,7,9],
    [-9,-30,8,8],[-14,-28,10,9],[-17,-22,9,9],[-21,-18,5,10],[-26,-19,5,8],
  ].filter(([x,z]) => !city.trees.some(([a,b]) => Math.hypot(a-X-x,b-Z-z)<2));
  if (!grove.length) return;
  const trees = grove.map(([x,z,h,w,k='carob'],i) => {
    city.trees.push([X+x,Z+z,h,0]); // the main collision pass still follows
    const low = k==='cypress' ? 0.65 : Math.max(2.15,h*0.26);
    return [{k,at:[x,z],h,w,low,full:1,lean:[0,0]},land(x,z)+0.16,107+i*11];
  });
  // A spray of oval leaves; cutouts let the sky show through the canopy.
  const pixels = new Uint8Array(128*128*4);
  for (let i=0;i<90;i++) {
    const a=i*2.4, r=51*Math.sqrt(i/90), u=Math.cos(a), v=Math.sin(a);
    const cx=64+r*u, cy=64+r*v;
    for (let y=Math.floor(cy)-10;y<=cy+10;y++) for (let x=Math.floor(cx)-10;x<=cx+10;x++) {
      const dx=x-cx, dy=y-cy;
      if (((u*dx+v*dy)/10)**2+((u*dy-v*dx)/5)**2<1)
        pixels.set([49+i%22,86+i%33,33+i%20,255],4*(y*128+x));
    }
  }
  const leaves = new THREE.DataTexture(pixels,128,128);
  leaves.colorSpace=THREE.SRGBColorSpace;
  leaves.generateMipmaps=true;
  leaves.minFilter=THREE.LinearMipmapLinearFilter;
  leaves.magFilter=THREE.LinearFilter;
  leaves.needsUpdate=true;
  const [grown] = growAll([trees]);
  for (const [kind,{points,index}] of grown.far) {
    const geometry=new THREE.BufferGeometry();
    for (const [name,[data,size]] of Object.entries(points)) geometry.setAttribute(name,new THREE.BufferAttribute(data,size));
    geometry.setIndex(new THREE.BufferAttribute(index,1));
    const material=new THREE.MeshLambertMaterial(kind==='wood' ? {vertexColors:true} :
      {vertexColors:true,map:leaves,alphaTest:0.32,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    root.levels[0].object.add(mesh);
    root.levels[1].object.add(mesh.clone());
  }
}

function buildSquare(land, far) {
  const root = new THREE.Group(), parts = [], wet = [];
  root.visible = !far;
  const tau = 2 * Math.PI, stone = 0xd6c8ad, iron = 0x414847;
  function add(g, tint, x = 0, y = 0, z = 0, angle = 0, batch = parts) {
    g.rotateY(-angle).translate(x, y, z);
    const c = new THREE.Color(tint), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    batch.push(g.index ? g : g.setIndex(Array.from({ length: a.length / 3 }, (_, i) => i)));
  }
  const box = (x, y, z, l, h, w, angle, tint) => add(new THREE.BoxGeometry(l, h, w), tint, x, y, z, angle);
  const angle = 0.54, u = Math.cos(angle), v = Math.sin(angle);
  const axis = (s, t) => [s * u - t * v, s * v + t * u];
  function beam(s, t, y, l, h, w, tint) {
    const [x, z] = axis(s, t);
    box(x, y, z, l, h, w, angle, tint);
  }

  // The sauló clearing and the two flared approaches share one terrain skin.
  const garden = new THREE.RingGeometry(0, 35.64, far ? 64 : 192, far ? 18 : 70).rotateX(-Math.PI / 2).translate(-0.8,0,-0.2);
  const pos = garden.attributes.position, colours = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x+0.8,z+0.2);
    const lawn = Math.hypot((x-4)/17.8,(z+0.2)/23.8)>1 && !(z>0 && z<23 && x>-16 && x<0);
    const c = new THREE.Color(lawn ? 0x58763d : 0xc9b79a);
    c.multiplyScalar(0.94 + 0.08 * Math.cos(x * 2 + z) + 0.035 * Math.sin(i * 53)).toArray(colours, i * 3);
    const bank = Math.hypot((x - 6) / 13, (z - 2) / 18);
    pos.setY(i, land(x, z) * THREE.MathUtils.smoothstep(bank, 1, 1.25) + 0.17 - 0.04*THREE.MathUtils.smoothstep(r,34,35.64));
  }
  add(garden, stone);
  garden.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  // Slab walks, narrower at the bridge and flush with the perimeter kerb.
  for (const [s,end,shift] of [[-10,-36.26,3.6],[20,34.89,-0.65]]) {
    const count=Math.ceil(Math.abs(end-s)/(far?1.5:0.64));
    for (let i=0;i<count;i++) {
      const f=(i+0.5)/count, at=s+(end-s)*f, width=3.25+1.25*f;
      const [x,z]=axis(at,shift*f);
      const a=angle+Math.atan(shift/(end-s)), length=Math.hypot(end-s,shift)/count;
      const y=land(x,z)+0.204-0.055*THREE.MathUtils.smoothstep(f,0.9,1);
      box(x,y-0.065,z,length-0.004,0.13,width,a,i%3?0xcac3b5:0xbdb6a7);
      for (const side of [-1,1]) {
        const d=side*(width/2+0.07);
        box(x-d*Math.sin(a),y-0.04,z+d*Math.cos(a),length,0.11,0.14,a,stone);
      }
    }
  }
  // The SE tree has a heavy fork below the line of sight, spreading across the walk.
  const y0=land(21,20)+0.14;
  function limb(p,q,r,t) {
    const a=new THREE.Vector3(...p), b=new THREE.Vector3(...q), d=b.clone().sub(a);
    const stem=new THREE.CylinderGeometry(t,r,d.length()+0.09,far?5:9);
    stem.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
    const m=a.lerp(b,0.5);
    add(stem,0x493b32,21+m.x,y0+m.y,20+m.z);
  }
  const fork=[0.06,1.2,0.08];
  limb([0,0,0],fork,0.37,0.27);
  for (const sign of [-1,1]) {
    const knee=[1.14*sign,1.64,-0.94*sign];
    limb(fork,knee,0.23,0.17);
    limb(knee,[2.3*sign,2.92,-1.55*sign],0.18,0.09);
    limb(knee,[1.26*sign,2.94,-2.5*sign],0.14,0.065);
  }
  for (const [x,z] of [[-20,-6],[-14,-24],[23,10],[23,-14]]) {
    const base=land(x,z)+0.15;
    add(new THREE.CylinderGeometry(0.065,0.09,5.6,8),0x634c40,x,base+2.8,z);
    add(new THREE.CylinderGeometry(0.12,0.12,0.36,8),iron,x,base+0.18,z);
  }
  // Paired beds flank the northern trees and the two mouths of the walk.
  for (const a of [-2.33, -1.91, -1.47, -1.04, -0.76, 0.13, 0.78, 1.02, 1.9, 2.23]) {
    if (far) {
      const x = 33.9 * Math.cos(a), z = 33.9 * Math.sin(a);
      box(x, land(x, z) + 0.4, z, 1.1, 0.55, 6.8, a, 0xb43438);
      continue;
    }
    for (let i = -14; i <= 14; i++) {
      const b = a + i * 0.0074, r = 33.55 + 0.49 * Math.sin(i * 4);
      const x = Math.cos(b) * r, z = Math.sin(b) * r, y = land(x, z);
      const h=0.39+0.045*Math.cos(i*7+a);
      add(new THREE.IcosahedronGeometry(1, 0).scale(0.59, 0.32, 0.59), 0x34512c, x, y+h, z);
      for (let j=0;j<19;j++) {
        const t=i*2.4+j*2.39996, r=0.56*Math.sqrt((j+0.5)/19);
        add(new THREE.OctahedronGeometry(1).scale(0.107,0.082,0.105),[0xbb313e,0xd84945,0xba3945,0xe56259][(i+j+16)%4],
          x+r*Math.cos(t),y+h+0.31-0.74*r*r+0.03*Math.sin(i+j),z+r*Math.sin(t),t);
      }
    }
  }

  // Slatted seats along the north-west edge, facing into the clearing.
  for (const [x,z,a] of [[-9.4,-20.4,-1.13],[-11.6,-15.1,-1.3]]) {
    const base = land(x,z) + 0.17;
    function slat(s,t,y,l,h,w,c) {
      box(x+s*Math.cos(a)-t*Math.sin(a),base+y,z+s*Math.sin(a)+t*Math.cos(a),l,h,w,a,c);
    }
    for (const s of [-0.69,0.69]) {
      slat(s,0,0.37,0.065,0.08,0.53,iron);
      slat(s,0.18,0.14,0.065,0.46,0.065,iron);
      slat(s,-0.22,0.36,0.065,0.92,0.065,iron);
    }
    for (let i=-2;i<=2;i++) slat(0,i*0.1,0.435,1.9,0.05,0.088,0x76513d);
    for (const y of [0.62,0.76]) slat(0,-0.16,y,1.9,0.12,0.055,0x76513d);
  }

  // Two play areas. Leave a gate in the short return towards the pond.
  function play(x, z, a, slide) {
    function timber(s,t,y,l,h,w,c,tilt=0) {
      const px=x+s*Math.cos(a)-t*Math.sin(a), pz=z+s*Math.sin(a)+t*Math.cos(a);
      add(new THREE.BoxGeometry(l,h,w).rotateZ(tilt), c, px, land(px,pz)+0.17+y, pz, a);
    }
    for (const side of [-1,1]) {
      for (const y of far ? [0.42] : [0.21,0.62]) {
        timber(0,side*4,y,12,far?0.7:0.08,0.08,0x865d3b);
        timber(side*6,-0.85,y,0.08,far?0.7:0.08,6.3,0x865d3b);
      }
      if (!far) {
        for (let i=-30;i<=30;i++) timber(i/5,side*4.07,0.43,0.115,0.83,0.045,0xa77b51);
        for (let i=-19;i<=11;i++) timber(side*6.07,i/5,0.43,0.045,0.83,0.115,0xa77b51);
      }
      for (const s of [-0.55,0.55]) {
        timber(s,0.5*side,1,0.11,2,0.11,0xe6a431);
        timber(s,0.5*side,2.04,0.15,0.09,0.15,0xc3482d);
      }
      timber(0,0.5*side,1.53,1,0.56,0.07,slide?0x418aa6:0xe5a02d);
      if (slide) timber(1.65,side*0.4,0.78,2.55,0.33,0.09,0xd84223,-0.46);
    }
    timber(0,0,1.15,1.2,0.12,1,0x825a39);
    if (slide) timber(1.65,0,0.64,2.5,0.07,0.8,0xb8bbb6,-0.46);
  }
  play(-13,16,1.36,true);
  play(19,-16,0.74,false);

  const shore = new THREE.CatmullRomCurve3([
    [-1,-12],[1,-15],[4,-15],[8,-12],[10,-9],[16,-7],[18,-3],[16,4],
    [13,11],[10,18],[5,19],[-1,17],[-4,12],[-4,6],[-5,2],[-3,-2],[-1,-6],
  ].map(([x,z]) => new THREE.Vector3(x, 0, z)), true).getSpacedPoints(far ? 48 : 128);
  shore.pop();
  const pool = new THREE.Shape(shore.map(p => new THREE.Vector2(p.x, -p.z)));
  add(new THREE.ShapeGeometry(pool).rotateX(-Math.PI / 2), 0x727d60, 0, 0.26, 0, 0, wet);
  shore.forEach((p, i) => {
    const q = shore[(i + 1) % shore.length], d = q.clone().sub(p), m = p.clone().lerp(q, 0.5);
    const a = Math.atan2(d.z, d.x);
    box(m.x, 0.19, m.z, d.length() + 0.19, 0.29, 1.1, a, stone);
    if (!far) box(m.x, 0.34 + i%2*0.003, m.z, d.length() + 0.055, 0.055, 1.14, a, i % 3 ? stone : 0xc9bda7);
  });

  for (const [x,z] of [[2,-13],[10,-8],[13,-6],[16,-3],[14,5],[-3,4],[-2,7],[1,15],[9,16]]) {
    for (let i=0;i<(far?6:78);i++) {
      const h=0.55+0.64*Math.abs(Math.cos(i*11)), a=i*2.4;
      const blade=new THREE.ConeGeometry(far?0.26:0.059,h,3).rotateZ(-0.3-0.54*Math.sin(i)**2);
      add(blade,i%3?0x667044:0x8a8955,x+0.38*Math.cos(a),0.25+h*0.37,z+0.38*Math.sin(a),a);
    }
  }

  // The parapets and deck follow the same shallow arch.
  const crown = s => 0.43 + 1.02 * (1 - ((s - 5) / 11)**2);
  const count = far ? 11 : 110, span = 22 / count;
  for (let i=0;i<count;i++) {
    const s=-6+(i+0.5)*span, [x,z]=axis(s,0);
    const pitch=Math.atan((crown(s+span/2)-crown(s-span/2))/span);
    add(new THREE.BoxGeometry(span/Math.cos(pitch)+0.01,0.22,3.12).rotateZ(pitch),0x59463b,x,crown(s)-0.16,z,angle);
    add(new THREE.BoxGeometry(span/Math.cos(pitch)-0.005,0.06,3.12).rotateZ(pitch),i%4?0x998570:0xae9980,x,crown(s)-0.03,z,angle);
  }
  for (const t of [-1.48, 1.48]) {
    for (let i = -6; i <= 16; i += 2) beam(i, t, crown(i)+0.5, 0.055, 1.06, 0.055, 0xb6a58c);
    for (const y of far?[0.45,1.04]:[0.22,0.49,0.76,1.04]) {
      const points=Array.from({length:12},(_,i)=>{
        const s=2*i-6, [x,z]=axis(s,t);
        return new THREE.Vector3(x,crown(s)+y,z);
      });
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),far?11:33,y>1?0.043:0.025,far?3:6),0xd9cbb1);
    }
  }
  for (const s of [-6, 16]) {
    const sign = Math.sign(s);
    const steps = far ? 6 : 30;
    for (let i = 0; i < steps; i++) {
      const k = (i + 0.5) / steps, at = s + sign * k * 6, [x,z] = axis(at, 0);
      const top = crown(s) * (1 - k) + (land(x,z) + 0.18) * k;
      beam(at, 0, top - 0.18, 6 / steps + 0.001, 0.36, 3.12, stone);
    }
  }

  const fx = 6.5, fz = -1.5;
  add(new THREE.CylinderGeometry(3.36, 3.4, 0.25, 64), stone, fx, 0.39, fz);
  add(new THREE.CylinderGeometry(3.16, 3.16, 0.03, 64), 0x71958b, fx, 0.51, fz, 0, wet);
  box(fx, 0.59, fz, 4.8, 0.18, 2.05, angle, stone);
  for (const s of [-1.25, 1.25]) {
    const x = fx + u * s, z = fz + v * s;
    box(x, 0.69, z, 1.71, 0.08, 1.52, angle, iron);
    // Pale crosspieces divide each dark grille into four panels.
    for (let i = -7; i <= 7; i++) {
      const offset = i * 0.11;
      box(x + u * offset, 0.746, z + v * offset, 0.026, 0.032, 1.48, angle, 0x788581);
    }
    for (const side of [-1,0,1]) {
      box(x + u*side*0.84, 0.77, z + v*side*0.84, 0.075, 0.08, 1.56, angle, 0xb2b19c);
      box(x - v*side*0.74, 0.77, z + u*side*0.74, 1.63, 0.08, 0.075, angle, 0xb2b19c);
    }
    for (let i = 0; i < 12; i += far ? 3 : 1) {
      const a = tau * i / 12, points = [];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10, r = 0.12 + t * 1.05;
        points.push(new THREE.Vector3(x + r * Math.cos(a), 0.8 + 3.1 * t * (1 - t) - 0.27 * t, z + r * Math.sin(a)));
      }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), far ? 6 : 16, 0.032, far ? 3 : 5), 0xc4e5e2, 0, 0, 0, 0, wet);
    }
  }
  for (const batch of [parts, wet]) {
    const mesh = new THREE.Mesh(mergeGeometries(batch), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: batch === wet ? 0.18 : 0.93 }));
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
