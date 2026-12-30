import { scene } from './passing.js';

const $ = s => document.querySelector(s), g = $('canvas').getContext('2d');
const slider = $('input[type=range]'), select = $('#case'), query = new URLSearchParams(location.search);
const notes = {
  park:'El turismo naranja ocupa parte del carril. ¿Cabe el coche sin rozarlo?',
  meet:'Antes de salir, el conductor tiene que dejar pasar al coche que viene de frente.',
  bike:'La bici avanza a 12,6 km/h. Fíjate en la separación lateral y en la vuelta al carril.',
  sprint:'A los 2 s la bici acelera de 12,6 a 28,8 km/h. Observa cuándo vuelve el coche a su carril.',
  block:'El primer coche ya está en la calle cortada. El siguiente aún puede desviarse por el cruce.',
  siren:'La patrulla alcanza al turismo. Observa dónde se aparta y cuándo vuelve al centro.'
};
let sim, ticks, playing = !query.has('t'), last = performance.now(), carry = 0;
if (Object.hasOwn(notes,query.get('case'))) select.value = query.get('case');
function seek(t) {
  sim = scene(select.value,+$('#driver').value); ticks = 0; carry = 0;
  while (ticks < Math.round(t*40)) { sim.step(.025); ticks++; }
  draw();
}
function line(points, colour, width, dash = []) {
  g.strokeStyle = colour; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
  for (const [x,z] of points) g.lineTo(x,z);
  g.stroke(); g.setLineDash([]);
}
function vehicle(o,l,w,colour,ghost) {
  g.save(); g.translate(o.x,o.z); g.rotate(-o.yaw-Math.PI/2);
  if (ghost) { g.translate(o.v,0); g.setLineDash([.28,.17]); g.lineWidth=.09; g.strokeStyle=colour; g.strokeRect(-l,-w,2*l,2*w); }
  else {
    g.fillStyle=colour; g.beginPath(); g.roundRect(-l,-w,2*l,2*w,.23); g.fill();
    g.fillStyle='#192530'; g.fillRect(.34*l,-.79*w,.31*l,1.58*w); g.fillRect(-.72*l,-.75*w,.21*l,1.5*w);
    g.fillStyle='#f7f5ad'; for (const sign of [-1,1]) g.fillRect(l-.16,sign*.67*w-.1,.16,.2);
    if (o.chase) { g.fillStyle=ticks%12<6?'#3581ff':'#ff5151'; g.fillRect(-.3,-.7,.5,1.4); }
  }
  g.restore();
}
function draw() {
  const {traffic,lead,others}=sim, plans=$('#plans').checked;
  const scroll=Math.max(0,lead.x-68);
  g.setTransform(20,0,0,20,80-20*scroll,252); g.fillStyle='#18272a'; g.fillRect(scroll-5,-13,82,26);
  for(let x=Math.floor(scroll/5)*5;x<scroll+80;x+=5) line([[x,-13],[x,13]],'#233437',.045);
  const roads=traffic.lanes.flatMap(q=>[q.p,...q.turns.map(t=>t.line.p)]);
  g.lineCap='round';
  for(const [w,col] of [[3.65,'#758283'],[3.2,'#36404b']]) for(const p of roads) line(p,col,w);
  line([[-5,-1.6],[160,-1.6]],'#dbe1cf',.09,[2,2]);
  if(plans) for(const c of traffic.all) if(c.lane) {
    for(const trial of c.trials || []) line(trial.points,'#ff9092',.1,[.4,.24]);
    const path=[];
    for(let d=0;d<36;d+=.4) { const p=traffic.ahead(c,d,{}); path.push([p.x,p.z]); }
    line(path,c.why===4 && !c.path?'#ff9092':'#69ebc3',.14);
  }
  for (const ghost of plans?[true,false]:[false]) {
    for(const o of others) if(!ghost||o.v) vehicle(o,o.long,o.wide,'#fdb968',ghost);
    for(const c of traffic.all) if(c.lane && (!ghost || c.v>.1)) vehicle(c,2.2,.9,c.chase?'#eee':c===lead?'#69ebc3':'#89b9ea',ghost);
  }
  g.fillStyle='#d2dfe2'; g.font='1.05px monospace';
  for(let x=Math.floor(scroll/10)*10;x<scroll+80;x+=10) g.fillText(`${x} m`,x,-10);
  const state = lead.path?.pass?.fallBack ? 'Deja pasar a la bici' : lead.path ? (lead.path.pull?'Cede el paso':'Adelanta') : lead.why===4 ? (lead.v<.1?'Espera':'Frena') : 'En su carril';
  g.fillText(state,Math.max(0,Math.min(lead.x-2,scroll+64)),5);
  $('#status').value=`${Math.round(lead.v*3.6)} km/h · ${state}`;
  const reasons={edge:'falta anchura o hay un bordillo',traffic:'hay alguien en la trayectoria',junction:'hay un cruce o un semáforo',clearance:'la carrocería rozaría el obstáculo'};
  const rejected=plans && lead.trials?.length ? ' Se descarta el paso: '+[...new Set(lead.trials.map(t=>reasons[t.reason]))].join('; ')+'.' : '';
  $('#detail').textContent=notes[select.value]+rejected; $('#time').value=`${(ticks/40).toFixed(2)} s`; slider.value=ticks/40;
  $('#play').textContent=playing?'Pausa':'Seguir';
}
$('#reset').onclick=select.onchange=$('#driver').onchange=()=>seek(0);
$('#play').onclick=()=>{ playing=!playing; draw(); };
$('#plans').onchange=draw; slider.oninput=()=>{ playing=false; seek(+slider.value); };
function frame(now) {
  if(playing) {
    carry+=Math.min(.1,(now-last)/1000)*+$('#speed').value;
    while(carry>=.025) { if(ticks>=480) { seek(0); break; } sim.step(.025); ticks++; carry-=.025; }
    draw();
  }
  last=now; requestAnimationFrame(frame);
}
seek(Math.min(12,+query.get('t')||0)); requestAnimationFrame(frame);
