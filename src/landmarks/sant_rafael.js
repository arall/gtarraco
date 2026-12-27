import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const skip = ['85489023'];

// Quinta de Sant Rafael. Local +z points towards the projecting entrance.
export function makeSite(city, ground) {
  const site = new THREE.Group(), parts = [];
  site.position.set(-1073.4, 13, -175);
  site.rotation.y = .516;
  const plaster = 0xd8bc93, trim = 0xeee0c4, stone = 0xa98e73, iron = 0x343e39;
  function add(g, tint, x, y, z, angle = 0) {
    g.rotateY(angle).translate(x, y, z);
    const colors = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(tint);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  const box = (x,y,z,w,h,d,c,a) => add(new THREE.BoxGeometry(w,h,d), c,x,y,z,a);
  for (const [x,z,w,d] of [[.5,-1,13.1,12.6],[.4,5.9,3.1,1.6]]) {
    box(x,4.45,z,w,10.3,d,plaster);
    for (const [y,h,p,c] of [[.2,1.1,.08,stone],[.8,.14,.14,trim],[5,.22,.15,trim],[9,.15,.12,stone],[9.3,.28,.32,trim],[9.95,.7,0,plaster],[10.33,.12,.09,trim]])
      box(x,y,z,w+2*p,h,d+2*p,c);
  }
  function opening(x,z,a,y,w,h,door=false) {
    const slab = (u,v,t,b,l,d,c) => box(x+u*Math.cos(a)+t*Math.sin(a),y+v,z-u*Math.sin(a)+t*Math.cos(a),b,l,d,c,a);
    slab(0,0,.04,w+.32,h+.32,.16,trim);
    slab(0,0,.13,w,h,.05,door ? 0x513b2c : 0x394343);
    slab(0,h/2+.2,.1,w+.55,.14,.32,trim);
    slab(0,-h/2-.1,.12,w+.48,.15,.38,stone);
    slab(0,0,.17,.06,h,.06,iron);
    slab(0,h*.23,.17,w,.08,.06,iron);
    if (door) for (let i=-5;i<=5;i++) slab(i*.17,0,.23,.035,h,.04,iron);
  }
  const pi = Math.PI;
  for (const y of [2.65,7.05]) {
    for (const x of [-3.25,3.45,5.65]) opening(x,5.3,0,y,1.18,2.6);
    for (const x of [-4.3,4.8]) opening(x,-7.3,pi,y,1.4,2.6);
    for (const z of [-5.6,-2.6,.4,3.4]) {
      opening(7.05,z,pi/2,y,1.3,2.6);
      if (z < 3) opening(-6.05,z,-pi/2,y,1.3,2.6);
    }
  }
  opening(.4,6.7,0,2,2.1,3.85,true);
  opening(.4,6.7,0,6.95,1.95,3.2);
  box(.4,5,7.1,3.6,.22,1.35,trim);
  for (let i=-10;i<=10;i++) box(.4+i*.16,5.6,7.71,.035,1,.035,iron);
  box(.4,6.1,7.71,3.35,.07,.07,iron);

  // Square cloister vault at the back and octagonal lookout at the west corner.
  for (const [x,z,n,r,h] of [[.45,-7.35,4,2.32,12.45],[-6.5,4.4,8,2.02,13.85]]) {
    const half = pi/n, radius = r/Math.cos(half);
    const drum = (y,l,p,c) => add(new THREE.CylinderGeometry(radius+p,radius+p,l,n,1,false,half),c,x,y,z);
    drum(h/2-.3,h+.6,0,plaster);
    for (const y of [.8,5,9.3,h-2.95,h-.42,h]) drum(y,.19,y===h?.32:.13,trim);
    for (let i=0;i<n;i++) {
      const a = i*2*half;
      opening(x+r*Math.sin(a),z+r*Math.cos(a),a,h-1.65,1,1.85);
    }
    // Individual glazed squares follow each face up the curved profile.
    const cols = n===4 ? 16 : 8;
    for (let i=0;i<n;i++) for (let j=0;j<12;j++) for (let k=0;k<cols;k++) {
      function point(u,v) {
        const a = 2*i*half, t = v*pi/24, b = r*Math.cos(t), s = b*Math.tan(half)*(2*u/cols-1);
        return [s*Math.cos(a)+b*Math.sin(a),2.45*Math.sin(t),b*Math.cos(a)-s*Math.sin(a)];
      }
      const g = new THREE.PlaneGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([point(k,j+1),point(k+1,j+1),point(k,j),point(k+1,j)].flat(),3));
      g.computeVertexNormals();
      add(g,(j+k)%2 ? (n===4 ? 0x28558a : 0x337d84) : trim,x,h+.09,z);
    }
    add(new THREE.SphereGeometry(.19,8,6),stone,x,h+2.65,z);
  }
  // Avinguda de Roma: stations along the boundary, positive depth into the park.
  const yaw = .192, c = Math.cos(yaw), s = Math.sin(yaw);
  function edge(u,v) {
    const x = -9.6+c*u+s*v, z = -44.7-s*u+c*v;
    const y = ground.at(site.position.x+x,site.position.z+z)-site.position.y;
    const p = new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),-site.rotation.y);
    return (h,w,l,d,tint) => box(p.x,y+h,p.z,w,l,d,tint,yaw-site.rotation.y);
  }
  for (const side of [-1,1]) {
    const pier = edge(side*2,0);
    pier(1,.55,2.3,.55,stone);
    pier(2.2,.68,.14,.68,trim);
    for (let i=0;i<16;i++) {
      const panel = edge(side*(2.25+i+.5),0);
      panel(.63,1,1.56,.34,stone);
      panel(1.46,1,.1,.42,trim);
    }
    // Open leaves parallel to the passage.
    for (let i=0;i<=10;i++) edge(side*1.78,.08+i*.16)(.96,.045,1.75,.045,iron);
    for (const h of [.22,1.69]) edge(side*1.78,.88)(h,.07,.08,1.7,iron);
  }
  // Nine two-sided cycle stands on the street side.
  for (let i=-4;i<=4;i++) {
    const u = 13.55+i*.9;
    for (const v of [-6.2,-5.4]) edge(u,v)(.36,.055,.88,.055,iron);
    edge(u,-5.8)(.8,.055,.055,.85,iron);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true}));
  mesh.castShadow = mesh.receiveShadow = true;
  site.add(mesh);
  site.add(park(site, ground));
  return site;
}

// Cross sections in east/south metres from the villa, left edge first.
function park(site, ground) {
  const positions = [], indices = [], colors = [];
  function strip(tint, across, rows) {
    const color = new THREE.Color(tint);
    for (let i=1; i<rows.length; i++) {
      const a = rows[i-1], b = rows[i];
      const steps = Math.ceil(Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),
        Math.hypot(b[2]-a[2],b[3]-a[3])) / 2);
      for (let j=0; j<=steps; j++) {
        const [l,t,r,u] = a.map((v,k) => v+(b[k]-v)*j/steps);
        for (let k=0; k<=across; k++) {
          const x = l+(r-l)*k/across, z = t+(u-t)*k/across;
          const n = positions.length/3, p = n-across-1;
          positions.push(x, ground.at(site.position.x+x,site.position.z+z)-site.position.y+.065, z);
          color.toArray(colors, n*3);
          if (j && k) indices.push(p-1,n-1,p, p,n-1,n);
        }
      }
    }
  }
  // Compacted forecourt widens southeast of the front door.
  strip(0xd3bb94, 13, [[-4,13,25,-3],[-3,21,29,-4],[-2,27,35,1],[-1,33,39,8]]);
  // West fork, then the narrower return behind the house.
  strip(0xc4ae8a, 2, [[-1,32,-2,34],[-8,29,-10,31],[-33,-3,-37,-3]]);
  strip(0xc4ae8a, 2, [[-33,-3,-37,-3],[-23,-13,-25,-15],[-15,-22,-17,-24],
    [-2,-23,-2,-25],[6,-22,6,-24],[25,-20,27,-22]]);
  strip(0xcbb58f, 2, [[25,-20,27,-22],[25.5,-9,28.5,-9],[27.5,-4,30.5,-4]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.rotateY(-site.rotation.y);
  g.computeVertexNormals();
  const paths = new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));
  paths.receiveShadow = true;
  return paths;
}
