import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePlants } from '../city/plants.js';

// Church yard beside the hotel. Surveyed endpoints; pier spacing, hedge
// depth and gate width estimated from the street and cadastral photographs.
export function churchFence(ground, blocks) {
  const parts = [], group = new THREE.Group();
  const brick = 0xa65a41, red = 0x702935, cream = 0xc7ad89;
  function run(a, b, kind) {
    const angle = Math.atan2(b[1]-a[1], b[0]-a[0]), length = Math.hypot(b[1]-a[1], b[0]-a[0]);
    const at = x => [a[0]+x*Math.cos(angle), a[1]+x*Math.sin(angle)];
    const y = x => ground.top(...at(x));
    function box(x, h, w, height, depth, color, offset = 0) {
      const g = new THREE.BoxGeometry(w, height, depth);
      g.translate(x, y(x) + h + height/2, offset).rotateY(-angle).translate(a[0], 0, a[1]);
      const c = new THREE.Color(color), colors = [];
      for (let i=0; i<g.attributes.position.count; i++) colors.push(c.r,c.g,c.b);
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
      parts.push(g);
    }
    function pier(x) {
      box(x,-.12,.38,2.24,.4,cream);
      for (let j=0;j<4;j++) box(x,2.12+j*.055,.44-j*.095,.055,.46-j*.095,0xd2b991);
    }
    function bars(lo,hi,base) {
      const n = Math.ceil((hi-lo)/.135);
      for (let i=0;i<=n;i++) box(lo+(hi-lo)*i/n,base,.026,1.79-base,.035,red);
      for (const h of [base+.04,1.62,1.76]) box((lo+hi)/2,h,hi-lo,.035,.045,red);
    }
    if (kind === 'avenue') {
      // Run 0154, measured from the transformer towards the blue hut.
      // The gates are shut in the panoramas. The cabin depth is inferred.
      for (const [lo,hi] of [[0,16.2],[19.4,20.6],[21.6,23.7],[24.6,27.3]]) {
        const mid = (lo+hi)/2;
        box(mid,-.16,hi-lo,1.14,.24,brick,-.12);
        for (let row=1;row<12;row++) box(mid,row*.082,hi-lo,.008,.012,0xc2876c,0);
        box(mid,.98,hi-lo,.055,.28,0x914734,-.12);
        bars(lo,hi,1.03);
        for (let j=1;j<6;j++) box(mid,1+j*.12,hi-lo,.009,.015,red);
      }
      for (const x of [0.14,5.3,10.6,16.1,19.55,20.46,21.74,23.56,24.74,27.14])
        box(x,-.1,.28,1.96,.3,brick,-.12);
      for (const [lo,hi] of [[16.2,19.4],[20.6,21.6],[23.7,24.6],[27.7,32.1]]) {
        bars(lo,hi,.06);
        box((lo+hi)/2,.06,hi-lo,.65,.045,red);
        if (hi-lo>2) box((lo+hi)/2,.06,.055,1.75,.06,red);
      }
      pier(27.5); pier(32.3); pier(length-.2);
      box((32.3+length)/2,-.12,length-32.3,1.69,.29,cream,-.12);
      box((32.3+length)/2,1.57,length-32.3,.09,.36,0xe2cfa8,-.12);
      box(4.6,-.25,7.2,3.14,2.8,0xdbc8a4,-3.3);
      box(4.6,2.89,7.4,.12,3,0x796e5b,-3.3);
      box(2.15,1.83,1.35,.87,.07,0x413e36,-1.87);
      for (let j=0;j<10;j++) box(2.15,1.84+j*.086,1.38,.038,.12,0xad997c,-1.81);
      const corner = (x,d) => [a[0]+x*Math.cos(angle)+d*Math.sin(angle),a[1]+x*Math.sin(angle)-d*Math.cos(angle)];
      const ring = [corner(1,1.9),corner(8.2,1.9),corner(8.2,4.7),corner(1,4.7)];
      ring.forEach((p,i) => blocks.add(p,ring[(i+1)%4],y(4.6)+3));
      const hedge = Array.from({length:19}, (_,i) => ['laurel',...corner(.65+i*.82,.85),-angle,1.18,2.05+.14*Math.sin(i*7)]);
      const plants = makePlants(hedge,[],ground);
      group.add(plants);
      group.userData.update = plants.userData.update;
    } else if (kind === 'gate') {
      pier(.18); pier(3.54); pier(length-.18);
      bars(.36,3.36,.04);
      box(1.86,.05,.06,1.75,.07,red);
      box(1.86,.8,3.02,.35,.045,red);
      box((3.54+length)/2,-.12,length-3.54,.91,.24,brick);
      bars(3.54,length,.78);
    } else {
      const n = Math.ceil(length/1.4), w = length/n;
      for (let i=0;i<n;i++) {
        const x = (i+.5)*w;
        box(x,-.18,w+.003,1.12,.24,i%2 ? brick : 0xad6045);
        box(x,.94,w,.065,.27,0xaf9581);
        if (kind === 'garden') {
          bars(i*w,(i+1)*w,1);
          box(x,1,w,.72,.04,0x8e9189,-.09);
          for (let j=0;j<10;j++) box(x,1+j*.072,w,.022,.065,0xafafaa,-.09);
        }
      }
    }
    blocks.add(a,b,Math.max(y(0),y(length))+1.8);
  }
  const corner = [-620.14,-292.55], end = [-606.26,-303.04];
  run([-665.62,-294.15],[-632.08,-283.63],'avenue');
  run([-626.79,-287.6],corner,'gate');
  run(corner,end,'garden');
  run(end,[-607.32,-304.39],'return');
  run([-616.34,-291.20],corner,'return');
  const mesh = new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true}));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
