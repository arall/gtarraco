import { t, onLanguage } from './i18n.js';
import './atlas.css';
import { options, tools } from '../play/options.js';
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

function plan(city, ground) {
  const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
  const { nx, nz, step, x0, z0 } = city.grid;
  sheet.width = (nx-1)*step; sheet.height = (nz-1)*step;
  c.fillStyle = '#ede9d9'; c.fillRect(0,0,sheet.width,sheet.height);
  c.translate(-x0,-z0);
  c.fillStyle = '#87c7dc';
  for (let z=z0; z<z0+sheet.height; z+=step) for (let x=x0; x<x0+sheet.width; x+=step)
    // Nothing that lies on the terrain is 3 m lower than it: only near the sea is the exact height asked for.
    if (ground.h[Math.round((z-z0)/step)*nx+Math.round((x-x0)/step)]<3 && ground.top(x,z)<0) c.fillRect(x,z,step,step);
  c.fillStyle = '#c9c4ba';
  for (const b of city.buildings) {
    c.beginPath();
    for (const ring of b.r) {
      c.moveTo(ring[0],ring[1]);
      for (let i=2;i<ring.length;i+=2) c.lineTo(ring[i],ring[i+1]);
      c.closePath();
    }
    c.fill('evenodd');
  }
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#fffefa';
  for (const road of [...city.streets,...city.roads]) {
    c.lineWidth = road.w || 3; c.beginPath();
    for (const [x,z] of road.p) c.lineTo(x,z);
    c.stroke();
  }
  c.fillStyle = '#97c58c';
  for (const [x,z] of city.trees) { c.beginPath(); c.arc(x,z,3,0,Math.PI*2); c.fill(); }
  return sheet;
}

export function atlas(city, ground, me, look, keys, teleport, play) {
  const $ = s => document.querySelector(s), mini = $('#map'), dialog = $('#atlas'), canvas = $('#atlas canvas');
  const sheet = plan(city,ground), {x0,z0} = city.grid, radar = makeRadar(sheet, city.grid, me, look, play), find = makeRoute(city);
  let route = null, turns = 0;
  let x, z, zoom, chosen = null;
  const layers = document.createElement('div'), card = document.createElement('section'); layers.id = 'layers'; card.hidden = true; dialog.append(card); $('#tops').prepend(layers);
  const button = (text, act) => { const b = document.createElement('button'); b.textContent = text; b.onclick = act; return b; };
  function sheets() {
    layers.replaceChildren(...play.layers.map(l => {
      const b = button(t(`layer_${l}`), () => { play.toggle(l); choose(null); sheets(); });
      b.setAttribute('aria-pressed', !options.hidden.includes(l)); return b;
    }));
  }
  const trace = () => { route = find(me, play.heading, me.mode === 'car'); };
  /** The spot or place that was tapped, and what can be done with it. */
  function choose(spot) {
    chosen = spot; card.hidden = !spot; draw(); if (!spot) return;
    const name = document.createElement('strong'); name.textContent = spot.name;
    card.replaceChildren(name,
      ...(spot.mission && !spot.on ? [button(t('follow'), () => { play.follow(spot.mission); trace(); choose(null); })] : []),
      spot.marked ? button(t('unmark'), () => { play.mark(null); trace(); choose(null); }) : button(t('mark'), () => { play.mark(spot); trace(); choose(null); }),
      ...(tools() ? [button(t('travel'), () => travel(spot))] : []));
  }
  function travel(spot) {
    if (teleport(spot.x,spot.z)) {
      dialog.close(); mini.blur();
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
  function draw() {
    const target = canvas, c = target.getContext('2d');
    const w = target.clientWidth, h = target.clientHeight, ratio = Math.min(2,devicePixelRatio);
    if (target.width !== Math.round(w*ratio) || target.height !== Math.round(h*ratio)) {
      target.width = Math.round(w*ratio); target.height = Math.round(h*ratio);
    }
    const scale = zoom, cx = x, cz = z;
    c.setTransform(ratio,0,0,ratio,w*ratio/2,h*ratio/2);
    c.fillStyle = '#b7c8ca'; c.fillRect(-w/2,-h/2,w,h);
    c.save(); c.scale(scale,scale); c.drawImage(sheet,x0-cx,z0-cz); c.translate(-cx,-cz); c.lineCap = c.lineJoin = 'round';
    if (route) { c.beginPath(); for (const p of route.points) c.lineTo(...p); c.lineWidth = 6/scale; c.strokeStyle = '#ff3d9a'; c.stroke(); }
    c.restore();
    const px = (me.x-cx)*scale, py = (me.z-cz)*scale;
    const boxes = [[px,py,16]];
    c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = 'white'; c.lineWidth = 3;
    function label(name,u,v,color,size) {
      c.font = `700 ${size}px system-ui`;
      const r = c.measureText(name).width/2+5;
      if (Math.abs(u)+r>w/2 || Math.abs(v)>h/2-16 || boxes.some(([a,b,d])=>Math.abs(u-a)<r+d && Math.abs(v-b)<23)) return;
      boxes.push([u,v,r]); c.fillStyle = color; c.strokeText(name,u,v+4); c.fillText(name,u,v+4);
    }
    if (scale<1.4) for (const [id,a,b] of areas) {
      label(names[id].toUpperCase(),(a-x)*scale,(b-z)*scale,'#435865',16);
    }
    for (const [a,b,n] of sites) {
      const u = (a-cx)*scale, v = (b-cz)*scale;
      c.fillStyle = '#ab472b'; c.beginPath(); c.arc(u,v,5,0,7); c.stroke(); c.fill();
      if (scale>.45) label(n,u,v-17,'#82391f',14);
    }
    if (scale>1.3) {
      const seen = new Set();
      for (const s of city.streets) {
        if (!s.n || seen.has(s.n)) continue;
        const [a,b] = s.p[Math.floor(s.p.length/2)];
        if (Math.abs(a-x)*scale>w/2 || Math.abs(b-z)*scale>h/2) continue;
        seen.add(s.n); label(s.n,(a-x)*scale,(b-z)*scale,'#506066',11);
      }
    }
    play.paint(c, (a,b) => [(a-cx)*scale, (b-cz)*scale], true, scale, w, h);
    if (chosen) { c.beginPath(); c.arc((chosen.x-cx)*scale,(chosen.z-cz)*scale,17,0,7); c.strokeStyle = '#1261d6'; c.lineWidth = 3; c.stroke(); c.strokeStyle = 'white'; }
    c.translate(px,py); c.rotate(-me.yaw);
    c.fillStyle = '#1261d6'; c.beginPath(); c.moveTo(0,-12); c.lineTo(9,10); c.lineTo(0,6); c.lineTo(-9,10); c.closePath(); c.stroke(); c.fill();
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
  function center() { x=me.x; z=me.z; draw(); }
  mini.onclick = () => { keys.clear(); dialog.showModal(); zoom=.85; sheets(); center(); };
  mini.onkeydown = e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); mini.click(); } };
  const title = () => mini.setAttribute('aria-label',mini.title=t('map'));
  title(); onLanguage(title);
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) dialog.close();
  };
  function move(factor,u=0,v=0,dx=0,dz=0) {
    const next = Math.max(.25,Math.min(5,zoom*factor));
    x = Math.max(x0,Math.min(x0+sheet.width,x+(u-dx)/zoom-u/next));
    z = Math.max(z0,Math.min(z0+sheet.height,z+(v-dz)/zoom-v/next));
    zoom=next; draw();
  }
  const [close,home,plus,minus] = dialog.querySelectorAll('button');
  close.onclick = () => dialog.close(); home.onclick = center;
  plus.onclick = () => move(1.5); minus.onclick = () => move(1/1.5);
  canvas.onwheel = e => { e.preventDefault(); move(Math.exp(-e.deltaY*.002),e.clientX-innerWidth/2,e.clientY-innerHeight/2); };
  const fingers = new Map();
  function gesture() {
    const [a,b=a] = fingers.values();
    return [(a.clientX+b.clientX-innerWidth)/2,(a.clientY+b.clientY-innerHeight)/2,Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))];
  }
  let tap = null;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId,e);
    tap = fingers.size===1 && e.button===0 ? e : null;
  };
  canvas.onpointerup = e => {
    if (!tap || tap.pointerId!==e.pointerId || Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6) return;
    tap = null;
    const a = x+(e.clientX-innerWidth/2)/zoom, b = z+(e.clientY-innerHeight/2)/zoom;
    choose(play.pick(a,b,zoom) ?? {x:a, z:b, name:called(a,b)});
  };
  canvas.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return;
    if (tap && Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6) tap=null;
    $('#atlas aside').textContent = t('atlasHelp');
    const [a,b,d] = gesture(); fingers.set(e.pointerId,e);
    const [u,v,r] = gesture(); move(r/d,u,v,u-a,v-b);
  };
  canvas.onlostpointercapture = e => fingers.delete(e.pointerId);
  dialog.onclose = () => { fingers.clear(); tap=chosen=null; card.hidden=true; $('#atlas aside').textContent=t('atlasHelp'); };
  addEventListener('resize',()=>{ if (dialog.open) draw(); });
  return { update, follow: radar.follow, get open() { return dialog.open; } };
}
