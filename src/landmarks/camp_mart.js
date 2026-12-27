import * as THREE from 'three';

export const skip = Array.from({ length: 35 }, (_, i) => `177322289_${i}`);

// Cable ends in city coordinates (east, elevation, south). The membrane
// falls towards the western entrance and rises over the stage to the east.
const tips = [
  [142,81,-449], [151,77,-441], [165,76,-433], [159,81,-405],
  [165,80,-388], [146,71,-365], [123,81,-364], [105,78,-396],
  [116,68,-406], [111,79,-429], [133,72,-427],
];

export function makeSite(city, ground) {
  const group = new THREE.Group(), positions = [], colors = [];
  const steel = 0x899397, cable = 0x535d61, limestone = 0xc1b39d;
  const rgb = new THREE.Color();
  function quad(a,b,c,d,tint) {
    rgb.setHex(tint);
    for (const p of [a,b,c,a,c,d]) {
      positions.push(...p);
      colors.push(rgb.r,rgb.g,rgb.b);
    }
  }
  function rod(a,b,r,tint) {
    const axis = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).normalize();
    const u = new THREE.Vector3(0,0,1).cross(axis).normalize().multiplyScalar(r);
    const v = new THREE.Vector3().crossVectors(axis,u);
    const rim = (p,t) => new THREE.Vector3(...p).addScaledVector(u,Math.cos(t)).addScaledVector(v,Math.sin(t)).toArray();
    for (let i=0; i<6; i++) {
      const t=i*Math.PI/3, s=(i+1)*Math.PI/3;
      quad(rim(a,t),rim(a,s),rim(b,s),rim(b,t),tint);
    }
  }

  const centre = [136,74,-405];
  for (const [i,a] of tips.entries()) {
    const b = tips[(i+1)%tips.length];
    const foot = [a[0]+(136-a[0])*.1,51,a[2]+(-405-a[2])*.1];
    rod(foot,a,.21,steel);
    for (const sign of [-1,1]) {
      const anchor = [a[0]+sign*3,52,a[2]+sign*2];
      rod(anchor,a,.043,cable);
    }
    // Interpolate across each cable bay; draw the hem inward between pins.
    function cloth(t,r) {
      const bend=4*t*(1-t), pull=1-.14*bend*r*r;
      const p = a.map((x,k)=>centre[k]+((1-t)*x+t*b[k]-centre[k])*r*pull);
      p[1] -= bend*3.7*r*r + 1.2*r*(1-r);
      return p;
    }
    for (let j=0;j<16;j++) {
      const t=j/16, s=(j+1)/16;
      rod(cloth(t,1),cloth(s,1),.09,cable);
      for (let k=0;k<16;k++) {
        const r=k/16, h=(k+1)/16;
        quad(cloth(t,r),cloth(s,r),cloth(s,h),cloth(t,h),j%2 ? 0xecebe6 : 0xe7e7e3);
        if (!j) rod(cloth(t,r),cloth(t,h),.065,steel);
      }
    }
  }

  // Tiered fan looking east. Close each riser and return into the hillside.
  function slab(corners,top,base,tint) {
    const upper=corners.map(([x,z])=>[x,top,z]);
    quad(...upper,tint);
    upper.forEach((p,i)=>{
      const q=upper[(i+1)%4];
      quad(p,q,[q[0],base,q[2]],[p[0],base,p[2]],tint);
    });
  }
  const box=(x,z,w,d,y,base,tint)=>slab([[x,z],[x,z+d],[x+w,z+d],[x+w,z]],y,base,tint);
  box(145,-421,17,31,59.5,51,0x64554c);
  box(159,-420,2,29,68,59.5,0x38393b);
  box(149,-438,11,13,61,51,limestone);
  box(149,-438,11,13,61.25,61,steel);
  box(136,-420,9,30,58.9,52,limestone);
  const arc=(r,t)=>[151-r*Math.cos(t),-405+r*Math.sin(t)];
  for (let row=0; row<20; row++) {
    const r=14+row*1.01, y=59+row*.225;
    for (let j=0;j<52;j++) {
      const t=(j-26)*.042, s=t+.042;
      slab([arc(r,t),arc(r,s),arc(r+1.01,s),arc(r+1.01,t)],y,52,limestone);
      if (j%13===0 || j%13===12) continue;
      const count=Math.round(r*.042/.51);
      for (let k=0;k<count;k++) {
        const l=t+.042*(k+.06)/count, h=t+.042*(k+.94)/count;
        slab([arc(r+.36,l),arc(r+.36,h),arc(r+.82,h),arc(r+.82,l)],y+.42,y,0x784437);
        slab([arc(r+.76,l),arc(r+.76,h),arc(r+.84,h),arc(r+.84,l)],y+.81,y+.4,0xa35640);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return group;
}
