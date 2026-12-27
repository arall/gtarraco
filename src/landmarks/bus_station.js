import * as THREE from 'three';

export const skip = ['82443000', '82443001'];

export function makeSite(city, ground) {
  const group = new THREE.Group(), pos = [], col = [];
  const steel = 0x586266, trim = 0xe2dfd5, blue = 0x214960;
  function triangle(a, b, c, color) {
    pos.push(...a, ...b, ...c);
    const rgb = new THREE.Color(color).toArray();
    col.push(...rgb, ...rgb, ...rgb);
  }
  const point = ([x,z], y) => [x,y,z];
  function wall(a,b,lo,hi,color) {
    triangle(point(a,lo),point(b,lo),point(b,hi),color);
    triangle(point(a,lo),point(b,hi),point(a,hi),color);
  }
  function slab(path,lo,hi,color,top=color) {
    const plan = path.map(p => new THREE.Vector2(...p));
    for (const [i,j,k] of THREE.ShapeUtils.triangulateShape(plan, [])) {
      triangle(...[i,k,j].map(n => point(path[n],hi)),top);
      triangle(...[i,j,k].map(n => point(path[n],lo)),color);
    }
    path.forEach((a,i) => wall(a,path[(i+1)%path.length],lo,hi,color));
  }
  function edge(a,b) {
    const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
    const at=(s,d=0)=>[a[0]+(dx*s+dz*d)/length,a[1]+(dz*s-dx*d)/length];
    function bar(s,end,d,width,lo,hi,color) {
      slab([at(s,d),at(end,d),at(end,d+width),at(s,d+width)],lo,hi,color);
    }
    return {length,at,bar};
  }
  const base=0x484649, red=0xa43e2d, yellow=0xe0aa43;
  function mural(at,start,end,d,y,colors) {
    let seed=Math.round((start+120)*173+y*111);
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const p=(x,h,offset=0)=>point(at(x,d+offset),y+h);
    const ink=()=>colors[Math.floor(next()*colors.length)];
    // Irregular islands of colour break up into loose shards towards the middle.
    for(let x=start+.2;x<end-1;) {
      const width=Math.min(end-x-.1,.6+next()*3.6);
      const h=(next()-.5)*.5, r=.36+next()*.49;
      const center=p(x+width*.44,h);
      const rim=Array.from({length:11},(_,j)=>{
        const a=j*2*Math.PI/11;
        return p(x+width*(.5+(.32+.18*next())*Math.cos(a)),h+r*Math.sin(a));
      });
      for(let j=0;j<rim.length;j++) triangle(center,rim[j],rim[(j+1)%rim.length],ink());
      x+=width+.08+next()*2.3;
    }
    for(let i=0;i<155;i++) {
      const x=start+.35+next()*(end-start-.7), h=(next()-.5)*1.65;
      const size=.025+.23*next()**3, depth=.012+.0001*i;
      triangle(p(x,h,depth),p(x+size,h+size*.4,depth),p(x+(next()-.5)*size,h-size,depth),ink());
    }
  }
  function parking(corner) {
    // Street-facing return shared with the hotel podium, beyond the P sign.
    const side=edge(corner,[-788.05,-241.27]);
    const at=(s,d)=>side.at(s,-d);
    const bar=(s,end,d,w,...rest)=>side.bar(s,end,-d-w,w,...rest);
    const y=ground.top(...at(2,.5));
    bar(0,10,0,.46,y-.4,y+3.66,trim);
    bar(0,10,.46,.05,y-.3,y+.28,base);
    bar(0,10,.46,.09,y+3.54,y+3.65,steel);
    bar(7.1,9.8,.46,.08,y-.15,y+2.89,steel);
    bar(7.19,9.71,.54,.04,y-.15,y+2.79,0xbeb8ac);
    const p=(x,h,d)=>point(at(x,d),y+h);
    function paint(poly,d,color) {
      for(const indices of THREE.ShapeUtils.triangulateShape(poly.map(q=>new THREE.Vector2(...q)),[]))
        triangle(...indices.map(i=>p(...poly[i],d)),color);
    }
    function oval(x,h,w,r,d,color) {
      paint(Array.from({length:18},(_,j)=>[x+w*Math.cos(j*Math.PI/9),h+r*Math.sin(j*Math.PI/9)]),d,color);
    }
    paint([[.1,.35],[.1,2.3],[.65,2.12],[.4,3.12],[2,2.9],[3.6,3.17],[3.4,2.62],[6.8,2.4],[6.95,.36]],.52,0x789ca7);
    for(let j=0;j<11;j++) {
      const x=.25+j*.58,h=1.45+.57*Math.sin(j*1.72);
      paint([[x,.37],[x-.19,h],[x+.24,h+.21],[x+.46,.37]],.54+j*.002,j%2?blue:0x365f71);
    }
    oval(2.12,2.21,.68,.81,.57,0x2a2931);
    oval(2.12,2.07,.54,.62,.58,0xd4ad92);
    for(const x of [1.92,2.32]) oval(x,2.19,.19,.13,.59,0x171e26);
    oval(2.12,1.83,.22,.085,.59,base);
    for(let j=0;j<6;j++) oval(3.85+j*.47,1.38+.28*Math.sin(j),.45,.46,.57+j*.005,j%2?0xd69251:0xcb7647);
    paint([[.73,.55],[.83,1],[1.35,1.14],[1.74,1.5],[2.73,1.5],[3.19,1.09],[3.65,.93],[3.67,.55]],.62,red);
    paint([[1.61,1.12],[1.84,1.41],[2.64,1.41],[2.97,1.12]],.63,blue);
    for(const x of [1.32,3.07]) {
      oval(x,.59,.29,.29,.64,0x1b2429);
      oval(x,.59,.14,.14,.65,trim);
    }
  }
  function wing(at,origin,warm) {
    const direction=warm?1:-1;
    const colors=warm?[0xad3437,0xd95441,0xe5935e,0xf3ba5b,0xd57761]:[0x18436b,0x25618a,0x3a9298,0x6db5b9,0x263d64];
    const p=(x,y,d=.023)=>point(at(origin+direction*x,d),25.28+y);
    // The larger shapes directly beneath the two roundels differ in outline.
    const outline=warm?[[0,.15],[.72,.46],[1.4,.2],[2.15,.57],[3.25,.36],[4.4,.85],[5.6,.54],[6,.05],[5.6,-.76],[4.7,-.95],[3.1,-.48],[2.7,-.99],[1.5,-.62],[.72,-.18]]:
      [[0,.12],[.37,.78],[1.33,.98],[2,.57],[2.9,1.05],[3.53,.87],[4.9,1.45],[5.43,.85],[4.44,.95],[3.5,.32],[3.95,-.12],[5.15,-.45],[4.21,-.93],[2.9,-.65],[1.8,-1.08],[.55,-.88],[.07,-.42]];
    const plan=outline.map(v=>new THREE.Vector2(...v));
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(plan,[])) {
      const center=plan[a].clone().add(plan[b]).add(plan[c]).divideScalar(3);
      const m=p(center.x,center.y);
      for(const [i,j] of [[a,b],[b,c],[c,a]])
        triangle(p(...outline[i]),p(...outline[j]),m,colors[(i*3+j)%5]);
    }
    let seed=warm?241:849;
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const flecks=[...colors,0xe1a135,0xe8ba52,0x58a4a0,0xb54d41];
    for(let j=0;j<440;j++) {
      const t=next(), x=3.6+t*15, y=(next()-.35)*(1.1+2.55*Math.sin(t*Math.PI))+.29*Math.sin(x*1.6);
      const z=.032+j*.00008, size=.025+.31*next()**4;
      triangle(p(x,y,z),p(x+size,y+size*.37,z),p(x+(next()-.5)*size,y-size,z),flecks[Math.floor(next()*flecks.length)]);
    }
  }
  function emblem(at,s,d,y,parking=false) {
    if(typeof document==='undefined') return;
    const canvas=document.createElement('canvas');
    canvas.width=512; canvas.height=160;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=parking?'#1761a2':'#cc382f';
    if(parking) ctx.fillRect(176,0,160,160);
    else {
      ctx.beginPath(); ctx.arc(80,80,69,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#171826'; ctx.font='bold 145px serif'; ctx.fillText('TGN',163,130,340);
    }
    ctx.fillStyle='#fff'; ctx.font='bold 135px sans-serif';
    if(parking) ctx.fillText('P',212,130);
    else {
      ctx.fillRect(39,41,82,73); ctx.fillStyle='#cc382f'; ctx.fillRect(47,51,66,38);
    }
    const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.6,1.125),new THREE.MeshBasicMaterial({map,alphaTest:.4}));
    sign.position.set(...point(at(s,d),y));
    const [x,z]=at(s,d+1), [a,b]=at(s,d);
    sign.rotation.y=Math.atan2(x-a,z-b);
    group.add(sign);
  }
  for (const [index,id] of skip.entries()) {
    const ring=city.buildings.find(b=>b.id===id)?.r[0];
    if (!ring) continue;
    const path=[];
    for(let i=0;i<ring.length;i+=2) path.push(ring.slice(i,i+2));
    const roof=index ? 28.95 : 26.11;
    slab(path,roof-.19,roof,trim,0xa8a59c);
    path.forEach((a,i)=>{
      const {length,bar,at}=edge(a,path[(i+1)%path.length]);
      const start=index?18:6, end=index?45:27;
      if(i<start || i>end+2) return;
      // Follow the grade along the long and short returns of each sawtooth.
      const lip=(t,d)=>point(at(t,d),ground.top(...at(t,d))+.054);
      for(let t=0;t<length;t++) {
        const u=Math.min(t+1,length), a=lip(t,-.1), b=lip(u,-.1);
        const c=lip(u,-.27), e=lip(t,-.27);
        triangle(a,b,c,yellow); triangle(a,c,e,yellow);
      }
      if(i%3) return;
      const s=length*.33;
      const paired=index && (i===27 || i===36);
      for(const x of (paired?[s-.215,s+.215]:[s])) {
        const center=at(x,-1.05);
        slab(Array.from({length:10},(_,j)=>center.map((v,k)=>v+.125*Math.cos(j*Math.PI/5+k*Math.PI/2))),
          ground.top(...center)-.25,roof-.18,steel);
      }
      bar(s-.33,s+.33,-1.22,.36,roof-.27,roof-.18,steel);
      if(paired) return;
      bar(s-.32,s+.32,-.91,.08,roof-1.08,roof-.57,red);
      bar(s-.03,s+.03,-.93,.06,roof-.57,roof-.18,steel);
    });
    if(!index) {
      // The upper road sees through the long slots to the lower boarding apron.
      const {bar,at}=edge(path[0],path[3]);
      bar(-3,112,-.35,.35,18,23.58,base);
      bar(-3,112,-.35,.35,24.96,roof-.19,trim);
      for(let s=2;s<110;s+=8) bar(s,s+.35,-.35,.35,23.58,24.96,trim);
      for(let s=0;s<110;s++) {
        const y=ground.top(...at(s,.16));
        bar(s,s+1,.02,.2,y+.06,y+.23,yellow);
      }
      bar(44,66,-.38,.03,18,21.45,base);
      bar(44,66,-.38,.03,21.45,23.58,0x38787b);
      bar(44,66,0,.06,23.53,25.88,trim);
      mural(at,44,66,.07,24.68,[0x85827e,0x686867,0xbcb7ad,0x989797]);
      const lower=edge(at(66,-4.6),at(44,-4.6));
      const floor=ground.top(...lower.at(11,.1)), head=floor+2.23;
      lower.bar(0,22,-4.26,4.26,18,floor+.85,base);
      lower.bar(0,22,-4.26,4.26,floor+.85,head+.42,0x38696e);
      lower.bar(0,22,-4.26,4.26,25.28,25.92,0x25505a);
      // Continuous ochre and brick bands underneath the high windows.
      const stripe=(j,k)=>point(lower.at(j*.5,.022),floor+1.04+.25*k+.13*Math.sin(j*.52+k*.4)+.09*Math.cos(j*.91));
      for(let j=0;j<44;j++) {
        for(const [k,color] of [0x864b40,0xaa664a,0xc68958,0x977355].entries()) {
          const a=stripe(j,k),b=stripe(j+1,k),c=stripe(j+1,k+1),d=stripe(j,k+1);
          triangle(a,b,c,color); triangle(a,c,d,color);
        }
      }
      lower.bar(0,22,0,.09,head+.36,head+.45,red);
      for(let s=0;s<=22;s+=2) lower.bar(s,s+.09,0,.1,head+.42,25.28,steel);
      for(const s of [8,11.7]) {
        lower.bar(s,s+2.35,.04,.06,floor-.28,head,0x10161a);
        for(const x of [s,s+1.78]) {
          lower.bar(x,x+.57,.1,.07,floor-.25,head,0x556771);
          for(const t of [x,x+.53]) lower.bar(t,t+.04,.17,.05,floor-.25,head,trim);
          for(const y of [floor+.1,floor+1.08,head-.08]) lower.bar(x,x+.57,.17,.05,y,y+.05,trim);
        }
        lower.bar(s,s+2.35,.1,.31,floor-.16,floor+.035,steel);
      }
      lower.bar(6.8,15.2,0,1.1,head,head+.19,base);
      lower.bar(6.8,15.2,1.1,.04,head+.13,head+.19,red);
      continue;
    }
    // The public hall runs parallel to the bays, behind the line of posts.
    const axis=edge(path[49],path[17]);
    const hall=[...path.slice(0,16),axis.at(98,8),axis.at(7,8),path[51]];
    slab(hall,18,roof-.19,trim);
    hall.forEach((a,i)=>{
      const {length,bar,at}=edge(a,hall[(i+1)%hall.length]);
      bar(0,length,0,.064,18,23.76,base);
      if(i===13) parking(path[14]);
      if(i===15) emblem(at,length/2,.12,27,true);
      if(i>=7 && i<=12) {
        for(let x=.12;x+1.4<length;x+=1.56) {
          bar(x,x+1.43,0,.1,23.76,27.75,blue);
          bar(x,x+1.43,.1,.05,25.5,25.6,steel);
        }
      }
      if(i!==16) return;
      const mid=length/2, left=mid-19.2, right=mid+19.2;
      for(const s of [left-4,right+4]) {
        emblem(at,s,.11,27.36);
        const warm=s>mid;
        wing(at,warm?s-2.5:s+2.5,warm);
        for(const x of [s-3,s+1]) {
          const y=ground.top(...at(x,.6));
          bar(x,x+2.3,.29,.48,y+.41,y+.49,0x987359);
          bar(x,x+2.3,.28,.09,y+.5,y+.88,0x997863);
          for(const t of [x+.2,x+2]) bar(t,t+.12,.4,.25,y-.26,y+.42,steel);
        }
      }
      bar(right+14,right+15.2,0,.13,21.5,25.1,steel);
      bar(left,right,0,.12,21.6,28.74,0x263438);
      for(let j=0;j<32;j++) {
        const x=left+j*1.2;
        bar(x,x+1.2,.12,.04,21.65,25.28,j%4<2?0x334349:0x536468);
        bar(x,x+.058,.16,.075,21.65,26.1,trim);
        bar(x,x+1.2,.16,.04,23.52,23.58,trim);
        bar(x,x+.06,.12,.08,26.1,28.72,steel);
      }
      for(const y of [25.14,25.99]) bar(left,right,.15,.12,y,y+.14,trim);
      // Sliding leaves run ahead of fixed sidelights. Alternate open and shut pairs.
      for(const bay of [0,2,5,7]) {
        const x=left+2.4+bay*4.8, floor=ground.top(...at(x,.35));
        const slide=(bay===0 || bay===7) ? .69 : 0;
        bar(x-1.28,x+1.28,.23,.03,21.6,25.14,0x11191c);
        bar(x-2.23,x+2.23,.24,.23,24.93,25.16,0xb8b9b4);
        bar(x-.19,x+.19,.46,.08,24.94,25.05,0x20272b);
        bar(x-1.3,x+1.3,.27,.46,floor-.16,floor+.038,steel);
        for(const side of [-1,1]) {
          const a=x+side*slide+(side<0?-1.22:0), b=a+1.22;
          bar(a,b,.27,.06,21.65,24.93,0x426068);
          for(const t of [a,b-.048]) bar(t,t+.048,.33,.062,21.65,24.93,trim);
          for(const y of [floor+.06,floor+1.04,24.83]) bar(a,b,.33,.045,y,y+.075,trim);
          bar(a+.48,a+.74,.34,.023,floor+1.38,floor+1.53,yellow);
        }
      }
      for(const y of [26.17,28.54]) bar(left,right,.18,.2,y,y+.17,red);
      for(let j=0;j<16;j++) {
        const x=left+j*2.4, y=j%2?28.54:26.23, h=j%2?26.23:28.54;
        const p=(t,v)=>point(at(t,.33),v);
        triangle(p(x,y),p(x+2.4,h),p(x+2.4,h+.2),red);
        triangle(p(x,y),p(x+2.4,h+.2),p(x,y+.2),red);
        if(j%2===0) bar(x,x+.14,.19,.2,22,28.72,red);
      }
    });
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return group;
}
