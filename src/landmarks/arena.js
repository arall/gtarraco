import * as THREE from 'three';

export const skip = ['r1273385'];

export function makeSite(city, ground) {
  const lod = new THREE.LOD();
  lod.position.set(-771.4, 0, 211.35);
  const material = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  lod.addLevel(buildArena(false,material,ground,lod),0);
  lod.addLevel(buildArena(true,material,ground,lod),280);
  lod.levels[1].object.visible = false;
  return lod;
}

function buildArena(far, material, ground, group) {
  const pos = [], col = [], colors = new Map();
  const brick = 0xa45539, clay = 0xba6746, stone = 0xd1bda0, iron = 0x34393a;
  const step = Math.PI / 24, R = 47.4, half = R * Math.tan(step / 2);
  let angle, radius;
  function point(x, y, d) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [x*c + d*s, y, d*c - x*s];
  }
  function face(t, a, b, c, d) {
    if (!colors.has(t)) colors.set(t, new THREE.Color(t).toArray());
    for (const p of d ? [a,b,c,a,c,d] : [a,b,c]) {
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
  function arch(x, base, spring, r, gate=false) {
    const d = radius, trim = gate ? .36 : .22;
    if (far) {
      const p = (u,y) => point(x+u,y,d+.15);
      face(iron,p(-r,base),p(r,base),p(r,spring),p(-r,spring));
      const arc = i => p(r*Math.cos(i*Math.PI/4),spring+r*Math.sin(i*Math.PI/4));
      face(iron,arc(0),arc(1),arc(3),arc(4));
      face(iron,arc(1),arc(2),arc(3));
      return;
    }
    block(x,2*r,base,spring,d,d+.03,iron);
    for (const sign of [-1,1]) {
      const u = x+sign*(r+trim/2);
      block(u,trim,base,spring,d,d+.24,brick);
      block(u,trim+.16,spring-.14,spring,d,d+.32,clay);
    }
    const arc = (i,l,z) => point(x+l*Math.cos(i*Math.PI/14),spring+l*Math.sin(i*Math.PI/14),d+z);
    for (let i=0;i<14;i++) {
      face(iron,point(x,spring,d+.03),arc(i,r,.03),arc(i+1,r,.03));
      face(i%2 ? brick : clay,arc(i,r,.24),arc(i,r+trim,.24),arc(i+1,r+trim,.24),arc(i+1,r,.24));
      for (const l of [r,r+trim]) face(brick,arc(i,l,.02),arc(i+1,l,.02),arc(i+1,l,.24),arc(i,l,.24));
    }
    const bars = gate ? 7 : 2;
    for (let i=-bars;i<=bars;i++) {
      const u = r*i/(bars+1);
      block(x+u,.045,base,spring+Math.sqrt(r*r-u*u),d+.03,d+.09,0x62605a);
    }
    if (!gate) {
      const y = (base+spring)/2;
      block(x,2*r,y,y+.08,d+.03,d+.11,0x62605a);
      return;
    }
    // Keep the paired leaves and their hardware at street level on the slope.
    const [dx,,dz] = point(x,0,d+.45);
    const sill = ground.top(group.position.x+dx,group.position.z+dz);
    for (const y of [sill+.24,sill+1.08,spring]) block(x,2*r,y,y+.09,d+.09,d+.15,iron);
    for (const sign of [-1,1]) {
      const u = x+sign*r/2;
      block(u,r-.06,base,sill+.72,d+.09,d+.13,0x484b48);
      block(x+sign*.055, .08,base,spring,d+.13,d+.18,iron);
      block(x+sign*.16,.055,sill+.92,sill+1.31,d+.12,d+.21,0xa69271);
      block(x+sign*(r+.18),.52,base,sill+.68,d,d+.34,stone);
    }
  }
  for (let i=0;i<48;i++) {
    angle = Math.PI*7/6 + i*step;
    radius = R;
    block(0,half*2+.01,10,35,44,R,stone);
    block(0,half*2+.03,10,22,46,R+.015,0xb7a389);
    block(-half,.65,10,35.4,46,R+.36,brick);
    for (const y of [22,26,30.3,34.5]) {
      if (y===22 && i%4===0) continue;
      block(0,6.28,y-.22,y,46,R+.23,brick);
      if (far) continue;
      block(0,6.3,y,y+.12,46,R+.4,clay);
      block(-half,.94,y-.3,y+.16,R,R+.5,clay);
    }
    // The projecting entrance covers the two bays beside the north-west axis.
    if (i>1 && i<47) {
      if (i%4===0) arch(0,12,23.4,1.92,true);
      else for (const x of [-1.24,1.24]) arch(x,22.24,24.3,.72);
      for (const x of [-1.28,1.28]) arch(x,26.4,28.7,.88);
      for (const x of [-1.67,0,1.67]) arch(x,30.65,33,.58);
    }
    block(0,6.32,34.95,35.32,44,47.98,iron);
    block(-half,.85,35.32,35.85,47,47.95,brick);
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
  angle = Math.PI*7/6;
  radius = 58.2;
  block(0,14,10,32,45,radius,stone);
  // Return the brick courses along both exposed sides of the NW projection.
  for (const side of [-1,1]) {
    for (const d of [48,53,57.8]) block(side*7,.52,10,32,d-.32,d+.32,brick);
    for (const y of [24.6,30.2,31.8]) block(side*7,.54,y,y+.32,47,58.15,clay);
  }
  for (const x of [-6.6,-2.24,2.24,6.6]) block(x,.7,10,32.65,57,58.62,brick);
  for (const x of [-4.45,0,4.45]) {
    arch(x,13,22.3,1.55,true);
    for (const u of [-.89,.89]) arch(x+u,25.5,28.8,.6);
  }
  for (const y of [24.6,30.2,31.8]) block(0,14.4,y,y+.32,45,58.72,brick);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
