import * as THREE from 'three';
import { arenaMaterial } from './arena_material.js';
import { entrance } from './arena_entry.js';

export const skip = ['r1273385'];

export function makeSite(city, ground, blocks) {
  const lod = new THREE.LOD();
  lod.position.set(-771.4, 0, 211.35);
  lod.addLevel(buildArena(false,arenaMaterial(false),ground,lod,blocks),0);
  lod.addLevel(buildArena(true,arenaMaterial(true),ground,lod),280,.04);
  lod.levels[1].object.visible = false;
  return lod;
}

function buildArena(far, material, ground, group, blocks) {
  const pos = [], col = [], masonry = [], colors = new Map();
  const brick = 0xa77866, clay = 0xbd8970, stone = 0xd3c6b2, iron = 0x34393a;
  const step = Math.PI / 24, R = 47.4, half = R * Math.tan(step / 2);
  let angle, radius;
  function point(x, y, d) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [x*c + d*s, y, d*c - x*s];
  }
  function face(t, a, b, c, d) {
    if (!colors.has(t)) colors.set(t, new THREE.Color(t).toArray());
    for (const p of d ? [a,b,c,a,c,d] : [a,b,c]) {
      masonry.push(t===stone || t===0xada08c ? 1 : t===brick || t===clay ? 2 : t===0x9c9f9e || t===0xc0c3c2 ? 3 : t===0xaa694e || t===0xbc795a ? 4 : 0);
      pos.push(...p); col.push(...colors.get(t));
    }
  }
  function block(x, w, base, top, back, front, t) {
    const corners = (d) => [-1,1,1,-1].map((k,i) => point(x+k*w/2, i<2 ? base : top, d));
    const a = corners(front), b = corners(back);
    face(t,...a);
    // Keep the entrance volume; flatten the repeating facade details.
    if (far && radius === R && front !== 47.98) return;
    for (let i=0; i<4; i++) {
      const j = (i+1)%4;
      face(t,a[i],b[i],b[j],a[j]);
    }
  }
  // Jambs stand proud of the masonry; dark reveals behind the brick voussoirs.
  function arch(x, base, spring, r, gate=false, fill=gate ? 0x95383b : 0x32404c) {
    const d=radius, trim=gate ? .36 : .19, n=far?6:gate?22:12;
    const arc=(i,l,z)=>point(x+l*Math.cos(i*Math.PI/n),spring+l*Math.sin(i*Math.PI/n),d+z);
    const rect=(u,w,y,h,z,t)=>face(t,point(u-w/2,y,d+z),point(u+w/2,y,d+z),point(u+w/2,h,d+z),point(u-w/2,h,d+z));
    rect(x,2*r,base,spring,.03,fill);
    for(let i=0;i<n;i++) {
      face(gate && d===R ? 0x602f32 : fill,point(x,spring,d+.03),arc(i,r,.03),arc(i+1,r,.03));
      face(i%2?0xaa694e:0xbc795a,arc(i,r,.26),arc(i,r+trim,.26),arc(i+1,r+trim,.26),arc(i+1,r,.26));
      if(far) continue;
      for(const l of [r,r+trim]) face(0x834d38,arc(i,l,.01),arc(i+1,l,.01),arc(i+1,l,.26),arc(i,l,.26));
      face(0x603e31,arc(i,r,.265),arc(i,r+trim,.265),arc(i+.055,r+trim,.265),arc(i+.055,r,.265));
      face(0xce9877,arc(i,r+trim*.65,.27),arc(i,r+trim*.8,.27),arc(i+1,r+trim*.8,.27),arc(i+1,r+trim*.65,.27));
    }
    for(const side of [-1,1]) {
      const u=x+side*(r+trim/2);
      block(u,trim,base,spring,d,d+.23,brick);
      block(u,trim+.12,spring-.12,spring+.02,d,d+.31,clay);
      if(!far) rect(x+side*(r-.035),.07,base,spring,.06,0x241c1b);
    }
    if(far) return;
    if(gate) {
      for(let y=spring-.04;y>base;y-=.46) rect(x,2*r-.03,y-.03,y,.055,0x471e22);
      for(let y=.06;y<r;y+=d===R ? .09 : .46) rect(x,2*Math.sqrt(r*r-y*y),spring+y-.025,spring+y,.05,0x54212a);
      rect(x,.025,base,spring,.058,0x54212a);
    } else {
      const rail=base+.78;
      rect(x,2*r,base,rail,.05,0x312329);
      for(let j=0;j<=3;j++) block(x,2*r+.06,base+j*.24,base+j*.24+.075,d+.06,d+.24,brick);
      for(let j=-2;j<=2;j++) block(x+j*r*.44,.075,base,rail,d+.06,d+.22,clay);
      rect(x,2*r,rail,rail+.055,.09,0xe2ceb0);
    }
  }
  for(let i=0;i<48;i++) {
    angle=Math.PI*7/6+i*step;
    radius=R;
    const [dx,,dz]=point(0,0,R+.5);
    const sill=ground.top(group.position.x+dx,group.position.z+dz);
    block(0,2*half+.01,10,35.1,46.9,R,stone);
    if(i>1 && i<47) {
      const blind=[2,4,6,8,11,13].includes(i);
      arch(0,10,23.15,1.18,true,blind?0xada08c:0x963f40);
      if(blind) block(0,2.33,10,23.14,R+.065,R+.08,0xada08c);
      for(const side of [-.7,.7]) {
        arch(side,26.12,28.49,.46,false,i%3===0?0x38434d:0x26232a);
        arch(side,29.81,32.1,.46,false,i%5===0?0x30333b:0x668499);
      }
      for(const y of [17.4,18.32,19.2,20.2,23.12,26,26.99,28.46,29.7,30.65,32.04,33.91]) {
        const span=y<24?1.46:y===26||y===29.7||y>33?0:1.31;
        const h=y===26||y===29.7 ? .2 : .105;
        if(!span) block(0,2*half,y-h,y,R,R+.17,brick);
        else for(const sign of [-1,1]) block(sign*(half+span)/2,half-span,y-h,y,R,R+.12,brick);
      }
      if(!far) {
        for(const y of [26,29.7,34.64]) for(let j=-10;j<=10;j++) block(j*.27,.135,y-.21,y-.05,R+.12,R+.28,clay);
        for(const side of [-1,1]) for(let j=0;j<6;j++) block(side*1.43,.53,20.3+j*.47,20.55+j*.47,R,R+.145,brick);
        if (i>=5 && i<=12) {
          block(0,2*half,10,16.25,R,R+.29,0xada08c);
          block(0,2*half,16.25,16.36,R,R+.36,stone);
          if (!blind) {
            block(0,2.3,20.25,20.68,R+.06,R+.08,0x354252);
            block(0,.045,20.25,20.68,R+.08,R+.1,iron);
            for(const u of [-.7,.7]) {
              for(let j=1;j<=6;j++) block(u,.94,26.84+j*.23,26.92+j*.23,R+.1,R+.22,clay);
              for(let j=-2;j<=2;j++) block(u+j*.2,.07,26.85,28.47,R+.1,R+.21,brick);
            }
          }
        }
        if(!blind && sill<21.5 && i>=35 && i<=44) {
          block(0,2.32,22.08,23.05,R+.065,R+.09,[0x402b32,0x792829,0x323844,0x68181c][i%4]);
          for(let j=0;j<6;j++) block(-.78+j*.31,.14,22.51,22.68,R+.09,R+.1,j%2?0xd0aa76:0xddd5bd);
        }
      }
    }
    block(-half,.88,10,35.48,R-.1,R+.4,brick);
    block(0,6.32,34.46,35.1,R-.1,R+.51,brick);
    block(0,6.36,35.1,35.28,R-.1,R+.68,iron);
    block(-half,1.12,35.16,35.54,R-.2,R+.75,clay);
    if(!far) {
      for(let j=-3;j<=3;j++) block(j*.72,.22,34.14,34.73,R,R+.51,brick);
      for(let j=0;j<8;j++) {
        const cap=t=>point(-half+.42*Math.cos(t*Math.PI/8),35.54+.4*Math.sin(t*Math.PI/8),R+.49);
        face(brick,point(-half,35.54,R+.49),cap(j),cap(j+1));
      }
    }
    // Closed roof: radial sections through the surface height grid.
    const profile = [[48,35.32],[40,38],[32,41.6],[26,44.1],[21,48],[16,50.6],[10,52],[0,53.5]];
    const roof = ([r,y],k) => point(k*r*Math.tan(step/2),y,r);
    for (let j=1;j<profile.length;j++) {
      const a=profile[j-1], b=profile[j];
      face(j<4 ? 0x9c9f9e : 0xc0c3c2,roof(a,-1),roof(a,1),roof(b,1),b[0] ? roof(b,-1) : null);
      if (far) continue;
      const rib = ([r,y],k) => point(r*Math.tan(step/2)+k,y+.075,r);
      face(0x747c80,rib(a,-.075),rib(a,.075),rib(b,.075),rib(b,-.075));
    }
  }
  // The café follows the tangent of the north frontage. Leave a gap between planters.
  angle = Math.PI*7/6 - 2.5*step;
  const at = (x,d) => {
    const [u,,v] = point(x,0,d);
    return [group.position.x+u,group.position.z+v];
  };
  const terrace = ground.top(...at(0,52));
  block(0,14,terrace+2.67,terrace+2.98,49,53,0x85332d);
  block(0,13.94,terrace+2.59,terrace+2.66,49,52.96,0xddd0ab);
  for (const x of [-6.93,0,6.93]) for (const z of [49.1,52.9]) {
    block(x,.1,ground.top(...at(x,z))-.1,terrace+2.7,z-.05,z+.05,0x513732);
  }
  for (const x of [-4.25,4.25]) {
    const y=ground.top(...at(x,53));
    block(x,5.5,y-.37,y+.67,52.74,53.28,0x8f3e30);
    blocks?.add(at(x-2.75,53),at(x+2.75,53),y+.68);
    if(far) continue;
    for(let i=-12;i<=12;i++) block(x+i*.21,.24,y+.65,y+.87+.1*Math.sin(i*2),52.8,53.2,i%2?0x55693a:0x73834c);
    for(let i=-1;i<=1;i++) {
      const u=x+i*1.76;
      block(u,.73,y+.72,y+.78,50.5,51.23,0xe0dbca);
      block(u,.09,y-.18,y+.72,50.8,50.9,iron);
      for(const side of [-1,1]) {
        const v=u+side*.58;
        block(v,.43,y+.41,y+.46,50.65,51.08,iron);
        block(v+side*.2,.05,y+.46,y+.88,50.65,51.08,0xdeddd5);
        for(const offset of [-.17,.17]) block(v+offset,.04,y-.14,y+.42,50.73,51,iron);
      }
    }
  }
  angle = Math.PI*7/6;
  radius = 58.2;
  entrance({block,arch,face,point,far,ground,group,brick,clay,stone,iron});
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('masonry',new THREE.Float32BufferAttribute(masonry,1));
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
