import { t, onLanguage } from './i18n.js';
import './atlas.css';
import { options, tools } from '../play/options.js';
import { sign } from './icons.js';
import { makeRadar } from './radar.js';
import { makeRoute } from './route.js';

export const sites = [
  [-754,-308,'Plaça Imperial Tàrraco'], [-848,-216,'Estació d’Autobusos'], [-771,211,'Tàrraco Arena Plaça'],
  [-1073,-175,'Quinta de Sant Rafael'], [-375,-684,'Campus Catalunya URV'], [-1194,775,'Sant Pere del Serrallo'],
  [-781,804,'Port Tarraco'], [-802,685,'Moll de Costa'],
  [292,-250,'Catedral de Tarragona'], [364,218,'Amfiteatre'], [-534,-168,'Monument als Castellers'],
  [169,311,'Balcó del Mediterrani'], [-460,51,'Mercat Central'], [300,0,'Torre del Pretori'],
  [88,-58,'Plaça de la Font'], [-110,540,'Estació de Tarragona'], [140,-410,'Camp de Mart'],
  [-837,665,'Museu del Port'], [400,330,'Platja del Miracle'], [345,-95,"Museu d’Art Modern"],
  [350,-25,'Museu Arqueològic'], [120,208,'Teatre Tarragona'], [-94,190,'Teatre Metropol'],
  [-16,-118,'Ajuntament de Tarragona'], [104,-91,'Plaça dels Sedassos'],
  [-429,-93,'Font del Centenari'], [-318,-18,'Els Despullats'], [-44,-175,'Columna romana'],
  [77,133,'Monument a Jacint Verdaguer'], [221,80,'Torre de les Monges'], [265,53,'Circ romà'],
  [71,-158,'Casa Castellarnau'], [507,-197,'Casa Canals'], [346,-413,'Capella de Sant Pau'],
  [119,-142,'Casa Montoliu'], [-410,-119,'Casa de la Punxa'], [93,40,'Església de Sant Agustí'],
  [154,-249,'Sant Miquel del Pla'], [-218,322,'Palau Firal i de Congressos'],
  [154,296,'Monument a Roger de Llúria'],
];
// Approximate municipal registration zones traced from the 1:40,000 plan (August 2013):
// https://www.tarragona.cat/la-ciutat/poblacio/fitxers/altres/plano-zones-empadronament
// Rows: zone number, label x/z, closed boundary in game metres.
import areas from './barris.json';
const names = {1:'Part Alta',2:'Eixample',3:'Barris Marítims',4:'Nou Eixample Nord',5:'Nou Eixample Sud',12:'Barris de Llevant'};
export function district(x,z) {
  for (const [id,,,ring] of areas) {
    let inside = false;
    for (let i=2;i<ring.length;i+=2) {
      const a=ring[i-1], b=ring[i+1];
      if ((a>z)!==(b>z) && x<ring[i-2]+(ring[i]-ring[i-2])*(z-a)/(b-a)) inside=!inside;
    }
    if (inside) return names[id];
  }
  return 'Tarragona';
}

/** The town drawn from above, a pixel for a metre. `sea`: the cells under water. */
const INK = { land: '#20242b', sea: '#16303d', house: '#323843', road: '#59616e', tree: '#3d5a4a' };
function plan(city, sea) {
  const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
  const { nx, nz, step, x0, z0 } = city.grid;
  sheet.width = (nx-1)*step; sheet.height = (nz-1)*step;
  c.fillStyle = INK.land; c.fillRect(0,0,sheet.width,sheet.height);
  c.translate(-x0,-z0);
  c.fillStyle = INK.sea;
  for (const [x,z] of sea) c.fillRect(x,z,step,step);
  c.fillStyle = INK.house;
  for (const b of city.buildings) {
    c.beginPath();
    for (const ring of b.r) {
      c.moveTo(ring[0],ring[1]);
      for (let i=2;i<ring.length;i+=2) c.lineTo(ring[i],ring[i+1]);
      c.closePath();
    }
    c.fill('evenodd');
  }
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = INK.road;
  for (const road of [...city.streets,...city.roads]) {
    c.lineWidth = road.w || 3; c.beginPath();
    for (const [x,z] of road.p) c.lineTo(x,z);
    c.stroke();
  }
  c.fillStyle = INK.tree;
  for (const [x,z] of city.trees) { c.beginPath(); c.arc(x,z,3,0,Math.PI*2); c.fill(); }
  return sheet;
}
function water(city, ground) {
  const { nx, nz, step, x0, z0 } = city.grid, cells = [];
  for (let z=z0; z<z0+(nz-1)*step; z+=step) for (let x=x0; x<x0+(nx-1)*step; x+=step)
    // Nothing that lies on the terrain is 3 m lower than it: only near the sea is the exact height asked for.
    if (ground.h[Math.round((z-z0)/step)*nx+Math.round((x-x0)/step)]<3 && ground.top(x,z)<0) cells.push([x,z]);
  return cells;
}

const TILT = 36*Math.PI/180, SIN = Math.sin(TILT), COS = Math.cos(TILT), PANEL = 510, MOST = 6e6;   // the lean of the large map; pixels its cards take on the left; pixels painted at most
const LAYER = { missions: 'missions', garage: 'garage', banks: 'bank', care: 'hospital', police: 'police', shops: 'supermarket', food: 'food' };

/**
 * The small map (radar.js), and the large one behind the menu, seen aslant: the ground is one canvas that the browser tilts, names and marks stand upright on
 * a second one. src/play/menu.js says through `play.chart` when and how it is seen.
 */
export function atlas(city, ground, me, look, keys, teleport, play) {
  const $ = s => document.querySelector(s), mini = $('#map'), host = $('#atlas'), land = $('#land'), canvas = $('#marks'), layers = $('#layers');
  const sea = water(city,ground), sheet = plan(city,sea), {x0,z0} = city.grid, radar = makeRadar(sheet, city.grid, me, look, play), find = makeRoute(city);
  let route = null, turns = 0, mode = null, aimed = '', asked = 0;
  let x = 0, z = 0, zoom = .85, chosen = null, w = 1, h = 1, px = 0, py = 0, deep = 1;   // px, py: where on the screen x, z lies
  const card = document.createElement('section'); card.hidden = true; host.append(card);
  const button = (text, act) => { const b = document.createElement('button'); b.textContent = text; b.onclick = act; return b; };
  function sheets() {
    layers.replaceChildren(...play.layers.map(l => {
      const b = button('', () => { play.toggle(l); choose(null); sheets(); }), name = document.createElement('span');
      name.textContent = b.title = t(`layer_${l}`); b.append(sign(LAYER[l]), name);
      b.setAttribute('aria-pressed', !options.hidden.includes(l)); return b;
    }));
  }
  const trace = () => { route = find(me, play.heading, me.mode === 'car'); };
  /** The spot or place that was tapped, and what can be done with it. */
  function choose(spot) {
    chosen = spot; card.hidden = !spot; draw(); if (!spot) return;
    const name = document.createElement('strong'), done = act => () => { act(); trace(); choose(null); play.redraw(); }; name.textContent = spot.name;
    card.replaceChildren(name,
      ...(spot.mission && !spot.on ? [button(t('follow'), done(() => play.follow(spot.mission)))] : []),
      spot.marked ? button(t('unmark'), done(() => play.mark(null))) : button(t('mark'), done(() => play.mark(spot))),
      ...(tools() ? [button(t('travel'), () => travel(spot))] : []));
  }
  function travel(spot) {
    if (teleport(spot.x,spot.z)) {
      play.shut(); mini.blur();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        $('#view').animate([{opacity:0},{opacity:1}],300);
    } else $('#atlas aside').textContent = t('atlasBlocked');
  }
  /** The name of the street at a spot, else of its quarter. */
  function called(a,b) {
    let best = 25, name = '';
    for (const s of city.streets) if (s.n) for (let i=1;i<s.p.length;i++) {
      const [u,v] = s.p[i-1], dx = s.p[i][0]-u, dz = s.p[i][1]-v, k = Math.max(0,Math.min(1,((a-u)*dx+(b-v)*dz)/(dx*dx+dz*dz || 1))), d = Math.hypot(a-u-k*dx,b-v-k*dz);
      if (d<best) { best = d; name = s.n; }
    }
    return name || district(a,b);
  }

  function measure() {
    w = host.clientWidth || 1; h = host.clientHeight || 1; deep = h*1.6; py = h*.54;
    px = mode === 'beside' && w > 1080 ? (PANEL+w)/2 : w/2;
  }
  /** Metres from x, z of what lies under a place of the screen. */
  function under(a,b) { const v = (b-py)*deep/(deep*COS+(b-py)*SIN); return [(a-px)*(deep-v*SIN)/deep/zoom, v/zoom]; }
  /** Where on the screen a spot is, and how much larger than in the middle. */
  function over(a,b) { const v = Math.min((b-z)*zoom, deep*1.2), k = deep/(deep-v*SIN); return [px+(a-x)*zoom*k, py+v*COS*k, k]; }

  /** Soon: many a finger may move before the next picture. */
  function draw() { asked ||= requestAnimationFrame(() => { asked = 0; if (mode) paint(); }); }
  function paint() {
    const up = py*deep/(deep*COS-py*SIN), down = (h-py)*deep/(deep*COS+(h-py)*SIN), side = Math.max(px,w-px)*(deep+up*SIN)/deep, W = side*2, H = up+down;
    const k = Math.min(1.5,devicePixelRatio,Math.sqrt(MOST/(W*H))), c = fresh(land,W,H,k);
    Object.assign(land.style, { width:`${W}px`, height:`${H}px`, left:`${px-side}px`, top:`${py-up}px`, transformOrigin:`${side}px ${up}px`, transform:`perspective(${deep}px) rotateX(${TILT}rad)` });
    c.fillStyle = INK.land; c.fillRect(0,0,W,H); c.translate(side,up); c.scale(zoom,zoom); c.drawImage(sheet,x0-x,z0-z); c.translate(-x,-z); c.lineCap = c.lineJoin = 'round';
    if (route && mode !== 'title') { c.beginPath(); for (const p of route.points) c.lineTo(...p); c.lineWidth = 11/zoom; c.strokeStyle = '#14181dc0'; c.stroke(); c.lineWidth = 6/zoom; c.strokeStyle = '#ff4f8b'; c.stroke(); }

    const o = fresh(canvas,w,h,Math.min(2,devicePixelRatio)); o.clearRect(0,0,w,h); o.translate(w/2,h/2);
    const at = (a,b) => { const [u,v,k] = over(a,b); return [u-w/2,v-h/2,k]; }, [mx,my] = at(me.x,me.z), boxes = [[mx,my,16]];
    o.textAlign = 'center'; o.lineJoin = 'round';
    const clear = mode === 'title' ? Math.min(520,w)-w/2 : -Infinity;   // nothing is written under the lines of the main menu
    function label(name,u,v,color,size) {
      o.font = `700 ${size}px Barlow, system-ui`;
      const r = o.measureText(name).width/2+5;
      if (u-r<clear || Math.abs(u)+r>w/2 || v<74-h/2 || v>h/2-16 || boxes.some(([a,b,d])=>Math.abs(u-a)<r+d && Math.abs(v-b)<23)) return;
      boxes.push([u,v,r]); o.lineWidth = 4; o.strokeStyle = '#14181dd0'; o.fillStyle = color; o.strokeText(name,u,v+4); o.fillText(name,u,v+4);
    }
    if (zoom<1.4) for (const [id,a,b] of areas) label(names[id].toUpperCase(),...at(a,b).slice(0,2),'#8f9aab',19);
    for (const [a,b,n] of sites) {
      const [u,v] = at(a,b); if (u<clear) continue;
      o.fillStyle = '#d9b48f'; o.beginPath(); o.arc(u,v,4,0,7); o.fill();
      if (zoom>.45) label(n,u,v-15,'#f0dcc4',16);
    }
    if (zoom>1.3) {
      const seen = new Set();
      for (const s of city.streets) {
        if (!s.n || seen.has(s.n)) continue;
        const [a,b] = s.p[Math.floor(s.p.length/2)], [u,v] = at(a,b);
        if (Math.abs(u)>w/2 || Math.abs(v)>h/2) continue;
        seen.add(s.n); label(s.n,u,v,'#c3cad4',14);
      }
    }
    if (mode === 'title') return;
    play.paint(o, at, true, zoom, w, h);
    if (chosen) { const [u,v] = at(chosen.x,chosen.z); o.beginPath(); o.arc(u,v,17,0,7); o.strokeStyle = '#ff4f8b'; o.lineWidth = 3; o.stroke(); }
    o.translate(mx,my); o.beginPath(); o.arc(0,0,14,0,7); o.fillStyle = '#14191d'; o.fill(); o.lineWidth = 2; o.strokeStyle = '#fff'; o.stroke();
    o.rotate(-me.yaw); o.beginPath(); o.moveTo(0,-9); o.lineTo(7,7); o.lineTo(0,3.5); o.lineTo(-7,7); o.closePath(); o.fillStyle = '#fff'; o.fill();
  }
  function fresh(e,W,H,k) {
    const a = Math.round(W*k), b = Math.round(H*k); if (e.width !== a || e.height !== b) { e.width = a; e.height = b; }
    const c = e.getContext('2d'); c.setTransform(k,0,0,k,0,0); return c;
  }

  function update(street) {
    if (!(turns++ % 3)) { trace(); radar.trace(route); }
    const dist = ([a,b]) => Math.hypot(me.x-a,me.z-b);
    const nearest = list => list.reduce((a,b)=>dist(a)<dist(b)?a:b);
    const area = district(me.x,me.z);
    $('#district').textContent = area === street ? '' : area;
    const site = nearest(sites.filter(([, ,name])=>name!==area && name!==street && !name.startsWith('Plaça ')));
    $('#nearby').textContent = dist(site)<=30 ? `${site[2]} · ${Math.round(dist(site))} m` : '';
  }
  function keep() { x = Math.max(x0,Math.min(x0+sheet.width,x)); z = Math.max(z0,Math.min(z0+sheet.height,z)); draw(); }
  function center() { x=me.x; z=me.z; keep(); }
  /** The player and where he goes, both in the picture. */
  function fit() {
    const all = [[me.x,me.z],...(route?.points ?? []),...(play.heading ? [[play.heading.x,play.heading.z]] : [])], [l,r,t,b] = [Math.min(...all.map(p=>p[0])),Math.max(...all.map(p=>p[0])),Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[1]))];
    zoom = Math.max(.4,Math.min(1.1,(w-px)*1.3/(r-l+1),h*.6/(b-t+1))); x = (l+r)/2; z = (t+b)/2; keep();
  }
  /** Zooms, and drags the ground from under one place of the screen to another. */
  function move(factor,a=px,b=py,c=a,d=b) {
    const [u,v] = under(a,b); zoom = Math.max(.25,Math.min(5,zoom*factor)); const [m,n] = under(c,d);
    x += u-m; z += v-n; keep();
  }
  /** Behind the main menu always the same, whatever the size of the screen: public/cover.webp is a picture of it (scripts/checks/cover.mjs). */
  function still() { x = -40; z = 40; zoom = 1.1*h/900; aimed = ''; draw(); }
  /** `next`: 'map' when it is what one looks at, 'beside' with cards on its left, 'title' behind the main menu, null when it is not seen. Called whenever the menu is drawn. */
  play.chart = next => {
    mode = next; host.hidden = !next;
    if (next === 'title') { $('#title').before(host); measure(); still(); return; }
    if (next && host.parentElement.id !== 'pause') $('#pause').prepend(host);
    if (!next) { fingers.clear(); tap = chosen = null; card.hidden = true; $('#atlas aside').textContent = t('atlasHelp'); if (!play.paused) aimed = ''; return; }
    measure(); trace(); sheets();
    const to = play.heading, key = `${to?.x},${to?.z}`; if (aimed !== key) { aimed = key; fit(); } else draw();
  };
  mini.onclick = () => { keys.clear(); mini.blur(); play.menu('map'); };
  mini.onkeydown = e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); mini.click(); } };
  const title = () => mini.setAttribute('aria-label',mini.title=t('map'));
  title(); onLanguage(title);
  const [home,plus,minus] = host.querySelectorAll('#zoom button');
  home.onclick = center; plus.onclick = () => move(1.5); minus.onclick = () => move(1/1.5);
  canvas.onwheel = e => { e.preventDefault(); move(Math.exp(-e.deltaY*.002),e.clientX,e.clientY); };
  const fingers = new Map();
  function gesture() {
    const [a,b=a] = fingers.values();
    return [(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
  }
  let tap = null;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId,e);
    tap = fingers.size===1 && e.button===0 ? e : null;
  };
  canvas.onpointerup = e => {
    if (!tap || tap.pointerId!==e.pointerId || Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6) return;
    tap = null;
    const [u,v] = under(e.clientX,e.clientY), a = x+u, b = z+v;
    choose(play.pick(a,b,zoom*over(a,b)[2]) ?? {x:a, z:b, name:called(a,b)});
  };
  canvas.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return;
    if (tap && Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6) tap=null;
    const [a,b,d] = gesture(); fingers.set(e.pointerId,e);
    const [c,f,r] = gesture(); move(r/d,a,b,c,f);
  };
  canvas.onlostpointercapture = e => fingers.delete(e.pointerId);
  addEventListener('resize',()=>{ if (mode) { measure(); if (mode === 'title') still(); else draw(); } });
  return { update, follow: radar.follow };
}
