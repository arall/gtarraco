import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Independent yard beside c3129807. Street stations from panoramas 139–162
// and 145–160. The east return and the depth of the reveals are inferred.
function surface(face) {
  const north = face === 'north';
  const canvas = document.createElement('canvas');
  canvas.width = north ? 1280 : face === 'south' ? 1792 : 1024; canvas.height = 448;
  const c = canvas.getContext('2d');
  let seed = 3129807 + canvas.width;
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
  c.fillStyle = north ? '#cebcae' : '#ad9987'; c.fillRect(0,0,canvas.width,448);
  function patch(x,y,w,h) {
    c.beginPath();
    for(let i=0;i<64;i++) {
      const angle=i*Math.PI/32, r=.74+rand()*.38;
      c.lineTo(x+w*r*Math.cos(angle),y+h*r*Math.sin(angle));
    }
    c.closePath(); c.fill();
  }
  if (face==='south') {
    // Old limewashed panels, flush with the plaster.
    for (const [x,y,w,h] of [[177,117,162,190],[717,78,149,156],[1163,75,147,151],[1604,82,147,149]]) {
      c.fillStyle='#796858'; c.fillRect(x-1,y+3,w+2,h);
      c.fillStyle='#ddd1bd'; c.fillRect(x,y,w,h);
      c.fillStyle='#99836b66'; c.fillRect(x,y+19,w,2);
      for(let i=0;i<90;i++) {
        c.fillStyle=rand()<.5?'#a08d7566':'#f6eee049';
        patch(x+rand()*w,y+(rand()<.5?0:h),rand()*12,rand()*7);
      }
    }
  }
  for(let i=0;i<85;i++) {
    c.fillStyle=rand()<.5?'#59493a21':'#fff2db26';
    patch(rand()*canvas.width,rand()*448,12+rand()*121,6+rand()*80);
  }
  // Broken render reveals short courses of rubble and brick.
  const scars = north ? [[875,308,66,75],[1141,129,45,22]] :
    face==='south' ? [[71,158,106,139],[397,202,64,68],[640,287,57,107],[898,38,66,53],[1126,304,52,80],[1760,349,115,64]] : [[333,241,107,91]];
  for(const [x,y,w,h] of scars) {
    c.save(); c.fillStyle='#827263'; patch(x,y,w,h); c.clip();
    for(let v=y-h*1.2;v<y+h*1.2;) {
      const height=9+rand()*23;
      for(let u=x-w*1.2;u<x+w*1.2;) {
        const width=18+rand()*48;
        c.fillStyle=['#b29478','#a48f7a','#916955','#c2ab91','#ab9581'][Math.floor(rand()*5)];
        c.beginPath(); c.roundRect(u,v,width-2,height-2,2+rand()*4); c.fill();
        c.fillStyle='#fff3dc54'; c.fillRect(u+4,v+1,width-10,2);
        u+=width;
      }
      v+=height;
    }
    c.restore();
  }
  for(let i=0;i<310;i++) {
    const x=rand()*canvas.width, h=12+rand()**3*159;
    const drip=c.createLinearGradient(0,0,0,h);
    drip.addColorStop(0,'#392f2655'); drip.addColorStop(1,'#453a3200');
    c.fillStyle=drip; c.fillRect(x,0,rand()*15,h);
  }
  if (north) {
    c.lineJoin='round'; c.lineWidth=10; c.strokeStyle='#d68949';
    const blue=c.createLinearGradient(0,155,0,345);
    for(const [t,color] of [[0,'#72c4e1'],[.35,'#347fc0'],[.61,'#53bbcf'],[1,'#24498b']]) blue.addColorStop(t,color);
    c.fillStyle=blue;
    const tag = new Path2D('M90 188L275 169L326 212L355 174L449 182L488 207L496 145L594 159L646 273L592 261L621 338L511 324L493 279L429 348L312 318L347 263L268 290L178 321L222 245L69 246Z');
    c.stroke(tag); c.fill(tag);
    c.save(); c.clip(tag);
    c.fillStyle='#af9276'; patch(240,207,77,30); patch(369,246,71,38);
    c.strokeStyle='#23477e'; c.lineWidth=5;
    c.stroke(new Path2D('M78 209L170 202L132 225L271 222L210 285M308 175L361 239L316 306M421 156L455 232L394 272L461 314M490 303L529 183L608 298L532 275L558 337'));
    c.strokeStyle='#b73545'; c.lineWidth=4;
    c.stroke(new Path2D('M126 153L169 203L210 193L237 222L272 212L306 254L362 226L385 241L458 207L488 166M326 294L402 320L458 263L488 274L509 229L574 242L607 218'));
    c.strokeStyle='#bcdfeb'; c.lineWidth=3;
    c.stroke(new Path2D('M102 195L255 179M354 186L437 192M505 158L586 170L606 210M538 220L558 256'));
    c.restore();
    c.strokeStyle='#29212a'; c.lineWidth=7;
    c.stroke(new Path2D('M668 180Q745 92 782 186L767 284Q707 311 689 264L724 228Q657 223 688 195Q723 178 725 223Q736 172 756 206L747 230L721 226L744 257L683 249M686 163L653 148L664 190M693 290L675 324L742 333L752 292'));
  }
  for (let i=0; i<56000; i++) {
    c.fillStyle = rand()<.5 ? '#3a302621' : '#fff1d926';
    c.fillRect(rand()*canvas.width,rand()*448,rand()*3,rand()*3);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  return new THREE.MeshLambertMaterial({map});
}

function grit() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,128,128);
  let seed=1719;
  const rand=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
  for(let i=0;i<1700;i++) {
    c.fillStyle=i<100?'#593a2313':'#42281736';
    const size=i<100?14:2;
    c.fillRect(rand()*128,rand()*128,rand()*size,rand()*size);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

export function stoneEnclosure(ground, blocks) {
  const group = new THREE.Group(), parts = [];
  const iron=0x362e2d;
  function run(a,b,top,material) {
    const dx=b[0]-a[0], dz=b[1]-a[1], angle=Math.atan2(dz,dx), length=Math.hypot(dx,dz);
    const base=Math.min(ground.top(...a),ground.top(...b))-.4;
    const place = g => g.rotateY(-angle).translate(a[0],0,a[1]);
    const body = place(new THREE.BoxGeometry(length,top-base,.4).translate(length/2,(top+base)/2,-.2));
    group.add(new THREE.Mesh(body,material));
    blocks.add(a,b,top+.09);
    function box(x,y,w,h,color,z=.03,depth=.08,tilt=0) {
      const g=place(new THREE.BoxGeometry(w,h,depth).rotateZ(tilt).translate(x,y,z));
      const tint=new THREE.Color(color), colors=[];
      for(let i=0;i<24;i++) colors.push(tint.r,tint.g,tint.b);
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); parts.push(g);
    }
    box(length/2,top+.045,length,.09,0x78685b,-.2,.5);
    return box;
  }
  const corner=[-387.8,441.05];
  const south=run([-406,436.71],corner,10.98,surface('south'));
  run(corner,[-383.03,430.64],10.98,surface('east'));
  const north=run([-393.5,411.49],[-408.58,413.23],13.72,surface('north'));
  north(7.59,12.89,15.18,.09,iron);
  north(12.62,10.92,1.06,1.28,iron);
  for(let i=-5;i<=5;i++) north(12.62,10.92+i*.111,1.04,.052,0x655c53,.077,.064);
  const sandstone=[0xb6a087,0xcbb291,0xaa9076,0xd1bda1,0xc0a282,0xb9a38c,0xc5ad8b];
  for(const x of [5.48,10.42]) {
    south(x,8.55,1.77,3.66,x<6 ? 0x594941 : 0xdbcfc1);
    for(const side of [-1,1]) {
      for(let i=0;i<8;i++) south(x+side*.96,6.89+i*.44,.24,.432,sandstone[(i+side+3)%7],.071,.17);
    }
    for(let i=-4;i<=4;i++) {
      const k=(i+(x<6?5:8))%7;
      south(x+i*.24,10.51-.019*i*i,.242+.003*i*i,.31+.005*k,sandstone[k],.075,.17+.005*k,-.16*i);
    }
    if(x<6) {
      for(let i=0;i<32;i++) south(x,7+i*.084,1.75,.022,iron,.08,.026);
      south(x,10.03,1.75,.56,0xbe8973,.08,.025);
    } else {
      for(let i=0;i<8;i++) south(x,7+i*.121,1.75,.11,0xa9674a,.08,.025);
    }
  }
  south(15.52,8.7,2.18,3.49,0x765042);
  for(let i=-13;i<=13;i++) south(15.52+i*.078,8.7,.018,3.49,iron,.08,.024);
  for(let i=0;i<15;i++) south(14.64+i*.12,8.55+.22*Math.sin(i),.085,.65,0x282132,.11,.014,-.49*Math.cos(i));
  group.add(new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true,map:grit()})));
  for(const mesh of group.children) mesh.castShadow=mesh.receiveShadow=true;
  return group;
}
