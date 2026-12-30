import { onLanguage, t } from '../src/ui/i18n.js';
import { addressLayer } from './address_layer.js';
import { mapLinks } from '../src/ui/map_links.js';
import { layers, colours, category, describeZone, loadZones, nearestStreet, paintZone, zonesAt, needsCheck } from '../src/ui/curb_zones.js';

const $ = q => document.querySelector(q), canvas = $('#view'), c = canvas.getContext('2d');
const places = {
  'Carrer Sant Francesc': [-120,28],
  'Bach': [702,-386], 'Bach · Enric Granados': [774,-410], 'Passeig Sant Antoni': [478,-110],
  'Joan Fuster i Ortells': [875,-702], 'Mozart': [842,-635], 'Florenci Vives': [-114,-514],
  'Rambla Nova': [-204,56], 'Plaça de la Font': [90,-53], 'Plaça Imperial Tàrraco': [-751,-279],
  'Plaça Corsini': [-397,35], 'Estació': [-146,548], 'Battestini': [-874,-215],
  'Tarraco Arena': [-686,182], 'Vidal i Barraquer': [-1050,516], 'Hospital de Santa Tecla': [32,22],
};
const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const read = async name => {
  const res = await fetch(`${import.meta.env.BASE_URL}city/${name}.json`);
  if (!res.ok) throw Error(name);
  return res.json();
};

// Cache paths in game metres, including the holes of the blocks. North is always up.
function baseMap(city, street, plan) {
  const houses = new Path2D(), roads = new Map(), trees = new Path2D();
  const line = (path, points) => points.forEach(([x,z],i) => path[i ? 'lineTo' : 'moveTo'](x,z));
  for (const b of city.buildings) if (!b.gone) for (const r of b.r) {
    for (let i=0; i<r.length; i+=2) houses[i ? 'lineTo' : 'moveTo'](r[i],r[i+1]);
    houses.closePath();
  }
  for (const {p,w} of city.roads) {
    if (!roads.has(w)) roads.set(w,new Path2D());
    line(roads.get(w),p);
  }
  const rails = new Path2D(), kerbs = new Path2D();
  for (const p of city.rails) line(rails,p);
  for (const p of street.kerbs) line(kerbs,p);
  const polygons = list => {
    const path = new Path2D();
    for (const rings of list) for (const ring of rings) { line(path,ring); path.closePath(); }
    return path;
  };
  const mask = polygons(plan.mask), carriageway = polygons(plan.road), edges = new Path2D();
  for (const p of plan.edges) line(edges,p);
  const test = document.createElement('canvas').getContext('2d');
  for (const [x,z,h] of [...city.trees.filter(([x,z]) => !test.isPointInPath(mask,x,z,'evenodd')), ...plan.trees]) {
    const r = Math.min(h*.17,1.5); trees.moveTo(x+r,z); trees.arc(x,z,r,0,2*Math.PI);
  }
  return k => {
    c.fillStyle = '#314149'; c.fillRect(-1250,-950,2500,1900);
    c.lineJoin = c.lineCap = 'round';
    for (const [extra,colour] of [[4,'#566871'],[0,'#1b2933']]) {
      c.strokeStyle = colour;
      for (const [w,path] of roads) { c.lineWidth = w+extra; c.stroke(path); }
    }
    c.lineWidth = 1.2; c.strokeStyle = '#142029'; c.stroke(rails);
    if (k>.9) {
      c.lineWidth = .18; c.strokeStyle = '#99aaad'; c.stroke(kerbs);
    }
    c.fillStyle = '#566871'; c.fill(mask,'evenodd');
    c.fillStyle = '#1b2933'; c.fill(carriageway,'evenodd');
    if (k>.9) {
      c.lineWidth = .18; c.strokeStyle = '#99aaad'; c.stroke(edges);
      c.fillStyle = '#437969'; c.fill(trees);
    }
    if ($('#blocks').checked) {
      c.fillStyle = '#556975'; c.fill(houses,'evenodd');
      c.strokeStyle = '#263946'; c.lineWidth = .65/k; c.stroke(houses);
    }
  };
}

function legend(all, draw, fit, conflicts) {
  const groups = [], sections = [];
  const enabled = () => groups.filter(g => g.input.checked).flatMap(g => g.items);
  const select = (list,frame = false) => {
    if (!list.length || !list.some(g=>sections[0].rows.includes(g))) $('#conflicts').checked = false;
    for (const g of groups) g.input.checked = list.includes(g);
    if (frame) fitSelection();
    draw();
  };
  for (const [name,kinds] of Object.entries(layers)) {
    const part = document.createElement('div');
    part.dataset.group = name;
    part.innerHTML = '<div class="group"><label><input type="checkbox"><span></span></label><b></b><button></button></div>';
    $('#legend').append(part);
    const group = { part, name, input:part.querySelector('input'), rows:[], count:part.querySelector('b') };
    sections.push(group);
    group.input.onchange = () => { for (const g of group.rows) g.input.checked = group.input.checked; draw(); };
    part.querySelector('button').onclick = () => select(group.rows,true);
    for (const kind of Object.keys(kinds)) {
      const items = all.filter(s => category(s) === kind);
      const row = document.createElement('div'); row.className = 'row'; row.dataset.kind = kind;
      row.style.setProperty('--ink', colours[kind]);
      row.innerHTML = '<label><input type="checkbox" checked><i></i><span></span></label><b></b><button></button>';
      const input = row.querySelector('input'), count = row.querySelector('b');
      const g = { row, kind, items, input, count };
      input.onchange = draw;
      if (!items.length) {
        input.checked = false; input.disabled = true; row.querySelector('button').hidden = true;
      } else {
        row.querySelector('button').onclick = () => select([g],true);
        group.rows.push(g); groups.push(g);
      }
      part.append(row);
    }
  }
  function filter() {
    const query = plain($('#search').value.trim());
    for (const {part,name} of sections) {
      let found = false;
      for (const row of part.querySelectorAll('.row')) {
        row.hidden = !plain(`${t(name)} ${t('curb_'+row.dataset.kind)}`).includes(query);
        if (!row.hidden) found = true;
      }
      part.hidden = !found;
    }
    $('#legend').scrollTop = 0;
  }
  function translate() {
    $('#search').placeholder = t('zoneSearch'); $('#search').setAttribute('aria-label', t('zoneSearch'));
    for (const {part,name} of sections) {
      for (const el of part.querySelectorAll('.group,.row')) {
        const title = t(el.dataset.kind ? 'curb_'+el.dataset.kind : name);
        el.querySelector('span').textContent = title;
        el.querySelector('button').textContent = t('zoneOnly');
        el.querySelector('button').setAttribute('aria-label', `${t('zoneOnly')}: ${title}`);
        if (el.querySelector('input').disabled) el.querySelector('b').textContent = el.dataset.kind==='fire' ? `0 · ${t('outsideMap')}` : '0';
      }
    }
    filter(); draw();
  }
  translate(); onLanguage(translate); $('#search').oninput = filter;
  $('#all').onclick = () => select(groups); $('#none').onclick = () => select([]);
  function selectedConflicts() {
    if (!$('#conflicts').checked) return [];
    const selected = sections[0].rows.filter(g=>g.input.checked).map(g=>g.kind);
    return selected.length ? conflicts.filter(s=>selected.includes(s.colour)) : conflicts;
  }
  function fitSelection() { fit(enabled().concat(selectedConflicts())); }
  $('#fit').onclick = fitSelection;
  const query = new URLSearchParams(location.search);
  $('#conflicts').checked = query.has('conflicts');
  $('#provisional').checked = query.has('provisional');
  if (query.has('parking')) select(sections[0].rows, !query.has('at'));
  return visit => {
    let total = 0, visible = 0;
    for (const {rows,input,count} of sections) {
      let n = 0, on = 0, size = 0;
      for (const g of rows) {
        const shown = g.input.checked ? g.items.filter(visit).length : 0;
        if (g.input.checked) on += g.items.length;
        n += shown; size += g.items.length;
        g.count.textContent = `${shown}/${g.items.length}`;
      }
      input.checked = on === size; input.indeterminate = on>0 && on<size;
      count.textContent = `${n}/${size}`; total += on; visible += n;
    }
    $('#counts').value = `${visible} / ${total} / ${all.length}`;
    $('#fit').disabled = !total;
    return selectedConflicts();
  };
}

async function start() {
  const [all,city,street,plan] = await Promise.all([loadZones(),read('city'),read('street'),read('curb_plan')]);
  const base = baseMap(city,street,plan), tip = $('#tip');
  const conflicts = plan.conflicts.map(s => {
    const path = new Path2D();
    for (const p of s.ring) path.lineTo(...p);
    path.closePath();
    const xs = s.ring.map(p=>p[0]), zs = s.ring.map(p=>p[1]);
    return { ...s, path, bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)] };
  });
  const streets = new Map();
  const streetName = name => name?.replace(/^Carrer de (Jaume I|Pere Martell)$/, 'Carrer $1');
  for (const s of [...all.filter(s=>s.kind==='car'), ...conflicts]) {
    const name = streetName(s.name);
    if (!streets.has(name)) streets.set(name,[]);
    streets.get(name).push(s);
  }
  let width, height, ratio, frame, x = -204, z = 56, k, visible = [], rejected = [];
  const world = (u,v) => [x+(u-width/2)/k, z+(v-height/2)/k];
  const links = mapLinks(canvas, world, ()=>[x,z]);
  function draw() { if (!frame) frame = requestAnimationFrame(render); }
  function fit(items) {
    if (!items.length) return;
    links.select(null);
    const a = Math.min(...items.map(s=>s.bounds[0])), b = Math.min(...items.map(s=>s.bounds[1]));
    const u = Math.max(...items.map(s=>s.bounds[2])), v = Math.max(...items.map(s=>s.bounds[3]));
    k = Math.max(.03,Math.min((width-48)/(u-a+18),(height-145)/(v-b+18),14));
    x = (a+u)/2; z = (b+v)/2-14/k; draw();
  }
  resize();
  const update = legend(all,draw,fit,conflicts);
  const portals = addressLayer(draw, (a,b)=>{ x=a; z=b; k=12; links.select([a,b]); draw(); }, fit);
  const provisionalTotal = all.filter(needsCheck).length;
  $('#conflicts').onchange = $('#provisional').onchange = draw;
  function names() {
    if (k<1.5 || !$('#names').checked) return;
    const used = new Set(), labels = [];
    c.font = `${12/k}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3/k; c.strokeStyle = '#14222de6'; c.fillStyle = '#f0f6fa';
    for (const {n,p} of city.streets) {
      if (!n || used.has(n)) continue;
      for (let i=1; i<p.length; i++) {
        const [a,b] = p[i-1], [u,v] = p[i], cx = (a+u)/2, cz = (b+v)/2;
        if (Math.abs(cx-x)*k>width/2-55 || Math.abs(cz-z)*k>height/2-30 || Math.hypot(u-a,v-b)*k<100) continue;
        if (labels.some(([l,m]) => Math.hypot(l-cx,m-cz)*k<155)) continue;
        c.save(); c.translate(cx,cz); c.rotate(Math.atan2(v-b,u-a)+(u<a ? Math.PI : 0));
        c.strokeText(n,0,0); c.fillText(n,0,0); c.restore();
        labels.push([cx,cz]); used.add(n); break;
      }
    }
  }
  function render() {
    frame = null; tip.textContent = ''; visible = [];
    c.resetTransform(); c.clearRect(0,0,canvas.width,canvas.height);
    c.setTransform(k*ratio,0,0,k*ratio,(width/2-x*k)*ratio,(height/2-z*k)*ratio);
    base(k);
    const [left,top] = world(0,0), [right,bottom] = world(width,height);
    const inFrame = s => {
      const [a,b,u,v] = s.bounds;
      return u>=left && v>=top && a<=right && b<=bottom;
    };
    const selected = update(s => {
      if (!inFrame(s)) return false;
      visible.push(s); return true;
    });
    for (const s of visible) {
      paintZone(c,s,k);
    }
    const provisional = visible.filter(needsCheck);
    $('#provisionalCount').textContent = `${provisional.length}/${provisionalTotal}`;
    if ($('#provisional').checked) {
      c.save(); c.strokeStyle = '#ffda79'; c.lineWidth = 2/k;
      for (const s of provisional) c.stroke(s.path);
      c.restore();
    }
    rejected = selected.filter(inFrame);
    $('#conflictCount').textContent = `${rejected.length}/${conflicts.length}`;
    if ($('#conflicts').checked) {
      $('#fit').disabled = false;
      c.save(); c.lineWidth = 1.6/k;
      for (const s of rejected) {
        c.strokeStyle = colours[s.colour];
        c.stroke(s.path);
        c.strokeStyle = '#ff87ce';
        const [a,b,u,v] = s.bounds;
        c.beginPath(); c.moveTo(a,b); c.lineTo(u,v); c.moveTo(a,v); c.lineTo(u,b); c.stroke();
      }
      c.restore();
    }
    names();
    portals.draw(c,k,world);
    links.draw();
    const metres = [1,2,5,10,20,50,100,200,500,1000].filter(d => d*k<115).at(-1) || 1;
    $('#scale').textContent = `${metres} m`; $('#scale').style.width = `${metres*k}px`;
    $('#wait').hidden = true;
  }
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight; ratio = Math.min(devicePixelRatio,2);
    canvas.width = width*ratio; canvas.height = height*ratio;
    k ??= Math.min(width/205,height/156); draw();
  }
  function zoom(factor,u=width/2,v=height/2) {
    const [a,b] = world(u,v); k = Math.max(.03,Math.min(36,k*factor));
    x = a-(u-width/2)/k; z = b-(v-height/2)/k; draw();
  }
  $('#blocks').onchange = $('#names').onchange = draw;
  for (const name of Object.keys(places)) $('#place').add(new Option(name,name));
  for (const name of [...streets.keys()].sort((a,b)=>a.localeCompare(b,'ca'))) {
    if (!Object.hasOwn(places,name)) $('#place').add(new Option(name,name));
  }
  function go(name) {
    name = streetName(name);
    if (name === 'city') fit(all);
    if (streets.has(name) && !Object.hasOwn(places,name)) {
      const items = streets.get(name);
      if (items.every(s=>s.reason)) $('#conflicts').checked = true;
      fit(items);
    }
    if (Object.hasOwn(places,name)) {
      links.select(null);
      [x,z] = places[name];
      k = name === 'Carrer Sant Francesc' ? Math.min(width/58,height/57) : Math.min(width/205,height/156);
      draw();
    }
  }
  $('#place').onchange = e => { go(e.target.value); e.target.value = ''; e.target.blur(); };
  $('#minus').onclick = () => zoom(.6); $('#plus').onclick = () => zoom(1/.6);
  canvas.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY); };
  const streetAt = (a,b,d) => nearestStreet(city.streets,a,b,d);
  function inspect(e) {
    const point = world(e.offsetX,e.offsetY);
    const hits = zonesAt(visible,...point,k);
    const excluded = zonesAt(rejected,...point,k);
    tip.textContent = portals.inspect(...point,k,e.type==='click') || [...hits.map(s => describeZone(s,streetAt)),
      ...excluded.map(s => `${s.name} · ${t('curb_'+s.colour)}\n${t('evidence_'+s.evidence)}\n${t('conflict_'+s.reason)} · x ${s.p[0]}  z ${s.p[1]}`)].join('\n\n');
    tip.style.left = `${Math.max(4,Math.min(e.offsetX+12,width-tip.offsetWidth-5))}px`;
    tip.style.top = `${Math.max(4,Math.min(e.offsetY+12,height-tip.offsetHeight-5))}px`;
  }
  let drag;
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag = [e.offsetX,e.offsetY]; };
  canvas.onpointermove = e => {
    if (!drag) { if (e.pointerType==='mouse') inspect(e); return; }
    x -= (e.offsetX-drag[0])/k; z -= (e.offsetY-drag[1])/k; drag = [e.offsetX,e.offsetY]; draw();
  };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  canvas.onclick = inspect;
  canvas.onpointerleave = e => { if (e.pointerType==='mouse') tip.textContent = ''; };
  const query = new URLSearchParams(location.search);
  go(query.get('at'));
  const point = query.get('point')?.split(',').map(Number);
  if (point?.length===2 && Math.abs(point[0])<=1250 && Math.abs(point[1])<=950) {
    [x,z] = point; k = 10; links.select(point); draw();
  }
  new ResizeObserver(resize).observe(canvas);
}

start().catch(error => { $('#wait').textContent = t('noData'); console.error(error); });
