// Use the same centre, street direction and width as the paint in ground.js.
const RANGE = 24, SHORTCUT = .04, UNMARKED = .01;

function onPaint(c, [x,z,dx,dz,w]) {
  const p = c.lane.line.at(c.s,{}), u = p.x-x, v = p.z-z;
  return Math.abs(u*dx+v*dz) <= 1.7 && Math.abs(v*dx-u*dz) <= w/2+.4;
}

// Approach each end of the stripes along its own pavement. Reject a route
// if a parked car, wall or another carriageway cuts either approach.
function via(crowd,e,mark,intersect,margin) {
  const {nodes,blocks,ground,ways}=crowd, [x,z,dx,dz,w]=mark;
  const side=([a,b])=>(b-z)*dx-(a-x)*dz;
  const a=nodes[e.a], b=nodes[e.b], sign=Math.sign(side(a));
  const kerb=w/2+margin;
  if (side(a)*side(b)>=0 || Math.min(Math.abs(side(a)),Math.abs(side(b)))<kerb-.6) return;
  const at=(p,d)=>{
    const along=(p[0]-x)*dx+(p[1]-z)*dz;
    return [x+along*dx-dz*d,z+along*dz+dx*d];
  };
  const points=[a];
  if (Math.abs(side(a))>kerb+1) points.push(at(a,sign*kerb));
  const across=points.length+1;
  points.push(at([x,z],sign*kerb),at([x,z],-sign*kerb));
  if (Math.abs(side(b))>kerb+1) points.push(at(b,-sign*kerb));
  points.push(b);
  const first=nodes.length, path=[];
  nodes.push(...points.slice(1,-1));
  const ids=[e.a,...points.slice(1,-1).map((_,i)=>first+i),e.b];
  let crossing;
  for (let i=1;i<points.length;i++) {
    const [u,v]=points[i-1], sx=points[i][0]-u, sz=points[i][1]-v, l=Math.hypot(sx,sz);
    if (l<1) break;
    const leg={a:ids[i-1],b:ids[i],busy:e.busy,half:.32,l,original:e};
    intersect(leg);
    if (leg.cross) {
      if (i!==across || leg.cross.some(c=>!onPaint(c,mark)) || !leg.cross.some(c=>c.lane===e.cross[0].lane)) break;
      crossing=leg; leg.marked=true;
    }
    let clear=true;
    const samples=Math.ceil(l/.4);
    for (let j=0;j<=samples;j++) {
      const t=j/samples, px=u+sx*t, pz=v+sz*t;
      if (ground.bed?.(px,pz) || blocks.push({x:px,z:pz},.38,ground.at(px,pz))) { clear=false; break; }
    }
    if (!clear) break;
    path.push(leg);
  }
  if (!crossing || path.length!==points.length-1) { nodes.length=first; return; }
  // Only the two ends are choices. Interior vertices have one way forward.
  for (let i=1;i<path.length;i++) ways.push([path[i-1],path[i]]);
  crowd.edges.push(...path);
  e.detour=path;
}

export function zebras(crowd,marks,intersect) {
  for (const e of crowd.edges) {
    if (!e.cross || e.original) continue;
    if (e.may) { e.marked=true; continue; }   // scripts/street/walks.py found a crossing there, or a shared street
    const c=e.cross[0], p=c.lane.line.at(c.s,{});
    const nearby=marks.filter(([x,z])=>Math.abs(x-p.x)<RANGE && Math.abs(z-p.z)<RANGE);
    if (e.cross.every(k=>nearby.some(m=>onPaint(k,m)))) { e.marked=true; continue; }
    if (e.zones.length!==1 || c.wide>2.8) continue;
    const a=c.lane.line.at(c.s-1,{}), b=c.lane.line.at(c.s+1,{});
    const distance=([x,z])=>Math.hypot(x-p.x,z-p.z);
    for (const mark of nearby.sort((a,b)=>distance(a)-distance(b))) {
      const [x,z,dx,dz,w]=mark;
      if (distance(mark)>RANGE || Math.abs((b.x-a.x)*dx+(b.z-a.z)*dz)<1.85 || Math.abs((p.x-x)*dz-(p.z-z)*dx)>w/2+.5) continue;
      for (const margin of [1.5,1,.65]) {
        via(crowd,e,mark,intersect,margin);
        if (e.detour) break;
      }
      if (e.detour) break;
    }
  }
}

export function preferZebra(crowd,o,choices) {
  // Keep walking on the pavement when the only shortcut crosses unmarked
  // asphalt. Retain the escape route if every exit crosses the road.
  const normal=choices.filter(([e])=>!e.cross || e.marked || e.detour);
  if (normal.length<choices.length && !o.zone && crowd.dice()>=UNMARKED) {
    if (normal.length) choices=normal;
    else if (!o.e.cross && !o.e.original && crowd.ways[o.from].some(e=>e!==o.e && (!e.cross || e.marked || e.detour))) return [o.e,o.from];
  }
  let at=crowd.dice()*choices.reduce((sum,a)=>sum+a[2],0), pick=choices.at(-1);
  for (const a of choices) if ((at-=a[2])<0) { pick=a; break; }
  if (!pick) return [o.e,o.from];
  const [e]=pick;
  if (!e.detour || crowd.dice()<SHORTCUT) return pick;
  const first=e.a===o.to ? e.detour[0] : e.detour.at(-1);
  return [first,first.a===o.to?first.b:first.a];
}
