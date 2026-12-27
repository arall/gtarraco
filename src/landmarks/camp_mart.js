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
  const lod = new THREE.LOD();
  lod.position.set(136,74,-405);
  const material = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  lod.addLevel(build(ground,material,false),0);
  lod.addLevel(build(ground,material,true),260);
  for (const {object,distance} of lod.levels) {
    object.position.copy(lod.position).negate();
    object.visible = distance === 0;
  }
  return lod;
}

function build(ground,material,far) {
  const positions = [], colors = [];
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
    if (!far) for (const sign of [-1,1]) {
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
    const bays=far ? 6 : 16, rings=far ? 3 : 16;
    for (let j=0;j<bays;j++) {
      const t=j/bays, s=(j+1)/bays;
      if (!far) rod(cloth(t,1),cloth(s,1),.09,cable);
      for (let k=0;k<rings;k++) {
        const r=k/rings, h=(k+1)/rings;
        quad(cloth(t,r),cloth(s,r),cloth(s,h),cloth(t,h),j%2 ? 0xecebe6 : 0xe7e7e3);
        if (!far && !j) rod(cloth(t,r),cloth(t,h),.065,steel);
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
  if (far) {
    // A single sloping fan replaces the individual seats and risers.
    const edge=(r,t,y)=>{const [x,z]=arc(r,t); return [x,y,z];};
    for (let j=-8;j<8;j++) {
      const t=j*.1365, s=(j+1)*.1365;
      const a=edge(34.2,t,64), b=edge(34.2,s,64);
      quad(edge(14,t,59),edge(14,s,59),b,a,0x995f49);
      quad(a,b,edge(34.2,s,52),edge(34.2,t,52),limestone);
    }
  } else for (let row=0; row<20; row++) {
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
  // Southern gardens. Crown centres follow the orthophoto, including the
  // narrow double row at the entrance and the larger trees west of the walk.
  function foliage(x,y,z,r,h,seed) {
    function point(i,level) {
      const t=i*Math.PI/4, radius=r*[.57,1,.74,.19][level]*(1+.11*Math.sin(seed+i%8*13+level));
      return [x+radius*Math.cos(t),y+h*[0,.32,.77,1][level],z+radius*Math.sin(t)];
    }
    const tint=[0x465638,0x53653e,0x617346,0x59693f][seed%4];
    if (far) {
      for (let i=0;i<8;i+=2) quad(point(i,1),[x,y+h,z],point(i+2,1),[x,y,z],tint);
      return;
    }
    for(let i=0;i<8;i++) {
      for(let k=0;k<3;k++) quad(point(i,k),point(i,k+1),point(i+1,k+1),point(i+1,k),tint);
      if(i%2===0) {
        quad(point(i,3),[x,y+h,z],point(i+2,3),point(i+1,3),tint);
        quad(point(i,0),point(i+1,0),point(i+2,0),[x,y,z],tint);
      }
    }
  }
  const crowns=[
    [88,-395,4.4],[95,-389,4],[99,-384,3.1],[98,-369,3.7],[91,-334,5],
    [108,-360,2.6],[112,-359,2.1],[115,-377,1.8],[117,-372,1.3],
    [127,-365,1.7],[130,-363,1.5],[134,-364,1.4],[152,-369,2.8],
    [157,-373,3],[166,-379,3.2],[169,-389,3.4],[177,-380,3.5],[179,-397,4.6],
    [116,-350,1.4],[122,-351,1.9],[130,-353,2],[134,-352,1.4],
    [104,-330,1.3],[106,-332,1.3],[108,-335,1.2],[110,-338,1.4],
    [111,-333,1.4],[114,-336,1.7],[114,-340,1.4],[122,-341,1.6],
  ];
  crowns.forEach(([x,z,r],i)=>{
    const y=ground.at(x,z), fork=y+1.8+r*.75;
    rod([x,y-.3,z],[x,fork+.5,z],r*.066,0x675443);
    foliage(x,fork,z,r,r*1.45,i);
  });
  // Clipped planting around the angled corner beside the entrance.
  for(let i=0;i<=16;i++) {
    const x=124+i*.95, z=-337-i*.62;
    foliage(x,ground.at(x,z)-.25,z,1.42,2.1,i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
