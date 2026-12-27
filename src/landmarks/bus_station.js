import * as THREE from 'three';

export const skip = ['82443000', '82443001'];

export function makeSite(city, ground) {
  const group = new THREE.Group(), pos = [], col = [];
  const concrete = 0xc4bfb2, steel = 0x586266, trim = 0xe2dfd5, blue = 0x214960;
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
  // Front-view bus symbol on the existing blue panels, without route or bay labels.
  function busSymbol(at,s,d,y) {
    function rect(x,w,h,t,color,depth) {
      wall(at(s+x,d+depth),at(s+x+w,d+depth),y+h,y+h+t,color);
    }
    rect(-.24,.48,-.19,.46,trim,.008);
    rect(-.2,.4,-.035,.21,blue,.016);
    for(const x of [-.19,.11]) {
      rect(x,.08,-.26,.07,trim,.008);
      rect(x,.08,-.15,.06,blue,.016);
    }
  }
  for (const [index,id] of skip.entries()) {
    const ring=city.buildings.find(b=>b.id===id)?.r[0];
    if (!ring) continue;
    const path=[];
    for(let i=0;i<ring.length;i+=2) path.push(ring.slice(i,i+2));
    const roof=index ? 28.95 : 26.11;
    slab(path,roof-.38,roof,concrete,0xa8a59c);
    // The teeth follow the individual stopping angles, especially on the curved island.
    path.forEach((a,i)=>{
      const {length,bar,at}=edge(a,path[(i+1)%path.length]);
      bar(0,length,-.06,.11,roof-.21,roof+.09,trim);
      bar(0,length,-.02,.05,roof-.34,roof-.23,steel);
      if(i<(index?18:6) || length<7.5) return;
      const s=length*.55, p=at(s,-1.65), foot=ground.top(...p)-.25;
      bar(s-.21,s+.21,-1.9,.5,foot,roof-.36,concrete);
      bar(s-.28,s+.28,-1.97,.64,foot,foot+1,steel);
      bar(.1,length-.1,-1.81,.32,roof-.78,roof-.37,concrete);
      bar(s-.14,s+.14,-4.5,4.45,roof-.67,roof-.39,steel);
      bar(s-1.35,s+1.35,-2.3,.22,roof-.5,roof-.37,trim);
      if(i>(index?45:27) || i%3) return;
      bar(s-.44,s+.44,-1.41,.1,foot+2.7,foot+3.45,blue);
      busSymbol(at,s,-1.31,foot+3.075);
      // Follow the grade along each tooth; leave the ends open for boarding.
      const lip=t=>point(at(t,-.24),ground.top(...at(t,-.24))+.035);
      for(let t=.35;t<length-.35;t+=1) {
        const u=Math.min(t+1,length-.35), a=lip(t), b=lip(u);
        const c=point(at(u,-.39),b[1]), e=point(at(t,-.39),a[1]);
        triangle(a,b,c,trim);
        triangle(a,c,e,trim);
      }
    });
    if (!index) continue;
    // Set the concourse back from the loading edge, leaving the passenger walk open.
    const hall=[...path.slice(0,14),[-819,-211],[-848,-244]];
    slab(hall,19,roof-.39,0x39464a);
    hall.forEach((a,i)=>{
      const {length,at,bar}=edge(a,hall[(i+1)%hall.length]);
      const n=Math.ceil(length/1.65), bay=length/n;
      bar(0,length,0,.21,roof-1.52,roof-.4,concrete);
      bar(0,length,0,.25,roof-1.61,roof-1.5,steel);
      if(i===13) {
        // Paired glass leaves facing the open approach beneath the fascia.
        const mid=length/2, y=ground.top(...at(mid));
        bar(0,length,.14,.28,y+2.5,y+2.8,blue);
        bar(0,length,.14,.38,y-.15,y+.04,steel);
        for(const x of [0,mid,length]) bar(x-.045,x+.045,.14,.11,y,y+2.5,trim);
        for(const x of [mid-.18,mid+.18]) bar(x-.025,x+.025,.25,.08,y+.83,y+1.59,trim);
      }
      for(let j=0;j<n;j++) {
        const s=j*bay, foot=ground.top(...at(s+bay/2));
        bar(s,s+.075,0,.13,foot-.4,roof-1.6,trim);
        wall(at(s+.075,.035),at(s+bay,.035),foot,roof-1.63,j%3===1?0x536e77:0x47616b);
        for(const y of [foot+.22,foot+1.15,foot+2.6,roof-2.75])
          bar(s,s+bay,.04,.06,y,y+.07,steel);
        if(i!==13 && j%5===1) bar(s+.17,s+.21,.1,.08,foot+.85,foot+1.55,trim);
      }
    });
    const a=path[14], b=path[17], {length,at,bar}=edge(a,b);
    bar(0,length,-.27,.34,roof-1.55,roof-.38,blue);
    bar(0,length,.07,.04,roof-1.57,roof-1.51,steel);
    busSymbol(at,length-1.25,.07,roof-.96);
    if(typeof document!=='undefined') {
      const canvas=document.createElement('canvas');
      canvas.width=2048; canvas.height=160;
      const ctx=canvas.getContext('2d');
      ctx.font='bold 112px sans-serif'; ctx.textAlign='center'; ctx.fillStyle='white';
      ctx.fillText('ESTACIÓ D’AUTOBUSOS',1024,120,1980);
      const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(length-.45,1.06),new THREE.MeshBasicMaterial({map,alphaTest:.4}));
      sign.position.set(...point(at(length/2,.09),roof-.96));
      sign.rotation.y=Math.atan2(b[1]-a[1],a[0]-b[0]);
      group.add(sign);
    }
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
