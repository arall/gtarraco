import { chance } from './cars.js';
import { RATE } from './timetable.js';

// Reuse already connected street paths after commuters have been assigned.
// A shop and its worker's home stand for nearby doorways on the same block.
// Visits use the path in reverse, once the host has walked back from work.
const minute=60/RATE;

// Ways lie on ground for walkers, but in streets of one level that can be close to a lane.
// Metres from the middle of a lane that a path must keep, crossings aside.
const CLEAR=2, CELL=4;
const cell=(x,z)=>Math.floor(x/CELL)*65536+Math.floor(z/CELL);
export function kerbside(crowd,lanes) {
  const cells=new Map(), p={};
  for (const q of lanes) for (const {line} of [q,...q.turns]) for (let d=0;d<=line.l;d+=1.5) {
    line.at(d,p);
    const k=cell(p.x,p.z);
    if (!cells.has(k)) cells.set(k,[]);
    cells.get(k).push(p.x,p.z);
  }
  const clear=(x,z)=>{
    for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
      const near=cells.get(cell(x+i*CELL,z+j*CELL)) ?? [];
      for (let k=0;k<near.length;k+=2) if (Math.hypot(near[k]-x,near[k+1]-z)<CLEAR) return false;
    }
    return true;
  };
  return path=>path.every(e=>{
    if (e.cross) return true;
    const [ax,az]=crowd.nodes[e.a], [bx,bz]=crowd.nodes[e.b], n=Math.ceil(e.l);
    for (let i=0;i<=n;i++) if (!clear(ax+(bx-ax)*i/n,az+(bz-az)*i/n)) return false;
    return true;
  });
}

export function outings(book,lanes) {
  if (book.outings) return book.outings;
  const trips=book.outings=[], {crowd}=book, safe=kerbside(crowd,lanes);
  for (const shift of book.list.slice()) {
    if (shift.commute || !shift.path.length) continue;
    const {place}=shift, seed=shift.who.id;
    const pick=(i,n)=>Math.floor(chance(seed,89,i)*n);
    let home=shift.home, goal=shift.work, path=shift.path, destination=place;
    let purpose, start, stay;
    if (['supermarket','bakery','corner_shop'].includes(place.kind)) {
      purpose='shopping'; stay=5+pick(1,11);
      start=shift.start+20+pick(2,shift.end-shift.start-60);
    } else if (place.kind==='bar') {
      purpose='coffee'; stay=10+pick(1,17);
      start=shift.start+15+pick(2,360);
    } else if (shift.end<=1110 && pick(3,2)===0) {
      purpose='visit'; stay=20+pick(1,30);
      start=Math.max(1050,shift.end+30)+pick(2,60);
      home=shift.work; goal=shift.home; path=path.slice().reverse();
      const [x,z]=crowd.nodes[goal];
      destination={id:`home:${seed}`,x,z};
    } else {
      // Pause for a view on a wide stretch before turning back.
      let n=home, metres=0, count=0;
      for (const [i,e] of path.entries()) {
        n=e.a+e.b-n; metres+=e.l;
        if (metres>=35 && e.half>=1 && !crowd.ways[n].some(w=>w.cross || w.original)) {
          goal=n; count=i+1;
        }
      }
      if (!count) continue;
      path=path.slice(0,count);
      const [x,z]=crowd.nodes[goal];
      destination={id:`walk:${goal}`,x,z};
      purpose='stroll'; stay=1+pick(1,3); start=(pick(3,2)?1080:540)+pick(2,115);
    }
    if (!safe(path)) continue;
    const [x,z]=crowd.nodes[home];
    const who=crowd.meet(x,z,chance(seed,89,4));
    if (who.age<18 || book.ids.has(who.id) || crowd.apart.has(who.id)) continue;
    const r=book.add(who,home,goal,path,null,destination,start,start+stay,purpose);
    if (purpose==='visit') who.schedule.host=seed;
    if (purpose==='shopping') who.look.bag='tote';
    r.minStay=stay*minute;
    trips.push(r);
  }
  return trips;
}
