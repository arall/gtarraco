import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// c3636842CF5533F_1 v0/v1: true_at peak x=.12 h=8.37 out=.06,
// left gate head x=.59 h=2.32 out=1.11. Broken profile, bars and far jamb estimated.
export function ruinFence(ground, blocks) {
  const a = [73.25, -227.46], b = [70.28, -224.61];
  const dx = b[0]-a[0], dz = b[1]-a[1], L = Math.hypot(dx,dz);
  const at = s => [a[0]+dx*s/L,a[1]+dz*s/L];
  const y = ground.top(...at(1.22)), parts = [];
  function add(g,tint) {
    const c = new THREE.Color(tint), colors = [];
    for (let i=0;i<g.attributes.position.count;i++) colors.push(c.r,c.g,c.b);
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    parts.push(g);
  }
  function box(l,r,h,t,d,color) {
    add(new THREE.BoxGeometry(r-l,t-h,d).toNonIndexed().translate((l+r)/2,(h+t)/2,0),color);
  }
  const stone=0xb6aa99, iron=0x40332f, end=L-.28;
  const low=Math.min(ground.top(...a),ground.top(...b),y)-y-.25;
  box(-.06,1.22,low,2.32,.34,stone);
  box(end,L+.05,low,2.32,.34,stone);
  box(-.06,L+.05,2.32,2.94,.34,stone);
  box(-.06,L+.05,2.94,3.05,.43,0x968d80);
  const profile = new THREE.Shape();
  profile.moveTo(-.04,3.05);
  for (const p of [[-.04,8.37],[.16,8.29],[.19,7.97],[.36,7.86],[.33,6.24],[.51,5.93],[.64,5.89],[.69,4.18],[1.87,3.05]]) profile.lineTo(...p);
  add(new THREE.ExtrudeGeometry(profile,{depth:.29,bevelEnabled:false}).translate(0,0,-.145),0x928e84);
  for(let i=0;i<=16;i++) {
    const x=1.22+(end-1.22)*i/16, w=i%8===0?.023:.009;
    box(x-w,x+w,low,2.32,.04,iron);
  }
  for(const h of [.13,.82,2.13,2.28]) box(1.22,end,h,h+.033,.055,iron);
  const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true}));
  mesh.rotation.y=-Math.atan2(dz,dx);
  mesh.position.set(a[0],y,a[1]);
  mesh.castShadow=mesh.receiveShadow=true;
  blocks.add(a,at(.69),y+8.37);
  blocks.add(at(.69),b,y+3.05);
  return mesh;
}
