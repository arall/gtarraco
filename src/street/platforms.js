import * as THREE from 'three';

// Match the actual furniture after the pavement adjustments. The positive
// normal points from the bus towards the pavement on its right.
export function marker(stop,{ground,blocks,nodes}) {
  const {front:p,yaw}=stop, nx=Math.sin(yaw),nz=Math.cos(yaw);
  let best=null, distance=14;
  for (const item of ground.busStops ?? []) {
    const dx=item.x-p.x,dz=item.z-p.z, d=Math.hypot(dx,dz);
    const side=dx*nx+dz*nz;
    if (d>=distance || p.edge+side<2 || Math.abs(side)>5 ||
        Math.cos(item.turn-yaw)>-.65 || Math.abs(ground.top(item.x,item.z)-ground.top(p.x,p.z))>1.4) continue;
    best=item; distance=d;
  }
  if (best) return best;
  // Estimated pole beside the front of the queue. Keep the path, the two
  // doorways and the planted beds free. Never build a shelter by guesswork.
  const e=p.e, [x,z]=nodes[e.a], [u,v]=nodes[e.b];
  for (const offset of [-1.55,1.55,-2.3,2.3]) {
    const at=p.t*e.l+offset;
    if (at<.5 || at>e.l-.5 || e.zones.some(q=>at>q.t0-1 && at<q.t1+1)) continue;
    const a=x+(u-x)*at/e.l+nx*.85,b=z+(v-z)*at/e.l+nz*.85;
    if (ground.bed?.(a,b,.6) || blocks.push({x:a,z:b},.5,ground.at(a,b))) continue;
    if (Math.abs(ground.top(a,b)-ground.top(p.x,p.z))>.3) continue;
    return {x:a,z:b,turn:yaw+Math.PI,estimated:true};
  }
  return null;
}

// A single atlas for the close-up panels. The city already provides the
// glass, roof, bench and timetables on surveyed shelters.
export function signs(stops,crowd,group) {
  const canvas=document.createElement('canvas'); canvas.width=1024; canvas.height=512;
  const ctx=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  const material=new THREE.MeshBasicMaterial({map:texture});
  const post=new THREE.CylinderGeometry(.04,.05,2.48,8).translate(0,1.24,0);
  const steel=new THREE.MeshStandardMaterial({color:0x48545b});
  for(const stop of stops) {
    const m=stop.marker=marker(stop,crowd); if(!m) continue;
    const {x,z,turn,shelter,estimated,thing}=m;
    const root=new THREE.Group(); root.position.set(x,crowd.ground.top(x,z)-.01,z); root.rotation.y=turn;
    if (estimated) {
      root.add(new THREE.Mesh(post,steel));
      const top=root.position.y+2.45;
      crowd.blocks.add([x-.05,z-.05],[x+.05,z+.05],top);
      crowd.blocks.add([x-.05,z+.05],[x+.05,z-.05],top);
    }
    const i=stop.index%2,j=Math.floor(stop.index/2);
    ctx.save();ctx.translate(i*512,j*64);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,512,64);
    ctx.fillStyle='#c61932';ctx.fillRect(0,0,90,64);
    ctx.font='bold 49px sans-serif';ctx.fillStyle='white';ctx.fillText('21',17,50);
    ctx.font='bold 39px sans-serif';ctx.fillStyle='#18272e';ctx.fillText(stop.name,107,46,390);
    ctx.restore();
    const width=shelter?2.68:1.42;
    const panel=new THREE.PlaneGeometry(width,width/8), uv=panel.attributes.uv;
    for(let n=0;n<uv.count;n++) uv.setXY(n,(512*i+2+508*uv.getX(n))/1024,1-(64*j+1+62*(1-uv.getY(n)))/512);
    for(const side of [-1,1]) {
      const face=new THREE.Mesh(panel,material);
      face.position.set(estimated||shelter?0:.27,shelter?2.34:2.42,side*(shelter ? .85 : .055));
      if(side<0) face.rotation.y=Math.PI;
      root.add(face);
    }
    if (thing) thing.stopPanel=root;
    root.name=`21 · ${stop.name}`; group.add(root); root.updateMatrixWorld(true);
  }
}
