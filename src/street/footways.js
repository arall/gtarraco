// Keep the surveyed raised beds out of the walking graph. Index their outer
// rings, including the small holes around trees, by ten-metre cells.
export function planting(plans) {
  const cells=new Map(), key=(x,z)=>Math.floor(x/10)*4096+Math.floor(z/10);
  for (const data of plans) for (const {k,h,p} of data.areas) {
    if (!(h>=.25) || !['lawn','ivy','earth'].includes(k)) continue;
    const ring=p[0], xs=ring.map(a=>a[0]), zs=ring.map(a=>a[1]);
    for(let i=Math.floor((Math.min(...xs)-1)/10);i<=Math.floor((Math.max(...xs)+1)/10);i++) {
      for(let j=Math.floor((Math.min(...zs)-1)/10);j<=Math.floor((Math.max(...zs)+1)/10);j++) {
        const id=i*4096+j;
        if (!cells.has(id)) cells.set(id,[]);
        cells.get(id).push(ring);
      }
    }
  }
  const bed=(x,z,r=.3)=>{
    const local=cells.get(key(x,z)); if (!local) return false;
    for(const ring of local) {
      let inside=false;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const [u,v]=ring[j], [a,b]=ring[i], dx=a-u, dz=b-v;
        if ((v>z)!==(b>z) && x<u+(z-v)*dx/dz) inside=!inside;
        const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
        if ((u+t*dx-x)**2+(v+t*dz-z)**2<r*r) return true;
      }
      if (inside) return true;
    }
    return false;
  };
  bed.near=(p,q)=>{
    for(let i=Math.floor(Math.min(p[0],q[0])/10);i<=Math.floor(Math.max(p[0],q[0])/10);i++)
      for(let j=Math.floor(Math.min(p[1],q[1])/10);j<=Math.floor(Math.max(p[1],q[1])/10);j++)
        if (cells.has(i*4096+j)) return true;
    return false;
  };
  return bed;
}

export function pavement(nodes,edges,bed) {
  if (!bed) return {nodes,edges};
  const points=nodes.slice(), a=167/Math.hypot(167,111), b=111/Math.hypot(167,111);
  // The two long rows of Rambla Nova run parallel to its centre. Bring the
  // OSM sidewalk estimates in towards the promenade, keeping shared corners.
  const across=([x,z])=>(z-28)*a-(x+270)*b;
  function hits(p,q) {
    const dx=q[0]-p[0], dz=q[1]-p[1], n=Math.ceil(Math.hypot(dx,dz)*2)||1;
    if (!bed.near(p,q)) return false;
    for(let i=0;i<=n;i++) if (bed(p[0]+dx*i/n,p[1]+dz*i/n,.55)) return true;
    return false;
  }
  for(const [i,j] of edges) {
    const p=nodes[i], q=nodes[j];
    if (p.length>2 || q.length>2 || Math.abs(across(p)-across(q))>3 || Math.abs(across(p))>25 || !hits(p,q)) continue;
    for(const n of [i,j]) {
      const v=across(nodes[n]), d=(v< -12 ? -16.4 : -8.9)-v;
      if (Math.abs(d)<5) points[n]=[nodes[n][0]-b*d,nodes[n][1]+a*d];
    }
  }
  const paths=edges.filter(([i,j])=>points[i].length>2 || points[j].length>2 || !hits(points[i],points[j]));
  return {nodes:points,edges:paths};
}

// Project the sides of a parked car into the strip a pedestrian follows.
// Cars.free invalidates the sides in place when the player drives off.
export function obstructed(crowd,e,zone) {
  const [x,z]=crowd.nodes[e.a], [u,v]=crowd.nodes[e.b], dx=(u-x)/e.l,dz=(v-z)/e.l;
  const start=zone.t0-.45, end=zone.t1+.45, mid=(start+end)/2;
  for(const {car,top,a,b} of crowd.blocks.near(x+dx*mid,z+dz*mid,(end-start)/2+1)) {
    if (!car || top===-Infinity || Math.abs(car.y-crowd.ground.top(x+dx*mid,z+dz*mid))>2) continue;
    const s=(a[0]-x)*dx+(a[1]-z)*dz, t=(b[0]-x)*dx+(b[1]-z)*dz;
    if (Math.max(s,t)<start || Math.min(s,t)>end) continue;
    const left=(a[0]-x)*dz-(a[1]-z)*dx, right=(b[0]-x)*dz-(b[1]-z)*dx;
    if (Math.min(left,right)<.8 && Math.max(left,right)>-.8) return true;
  }
  return false;
}
