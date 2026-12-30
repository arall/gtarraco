import { addressLabel, loadAddresses } from '../src/city/addresses.js';
import { t, onLanguage } from '../src/ui/i18n.js';

const $ = s => document.querySelector(s);
const palette = ['#fecc74','#94cdfd','#8be7cb','#e6abfb','#ff9494','#d4ee77'];

export function addressLayer(redraw, focus, fit) {
  const toggle = $('#portals'), field = $('#addressSearch'), select = $('#postcode');
  const results = $('#results'), destination = $('#destination'), count = $('#addressCount');
  const query = new URLSearchParams(location.search);
  let index, chosen, filtered = [], visible = [], colours, labels = [];
  function translate() {
    field.placeholder = t('addressSearch'); field.setAttribute('aria-label',field.placeholder);
    select.setAttribute('aria-label',t('addressPostcode'));
  }
  translate(); onLanguage(translate);

  function choose(a) {
    chosen = a; results.replaceChildren();
    destination.textContent = `${addressLabel(a)} · x ${a.p[0]} z ${a.p[1]} · ${a.id}`;
    field.value = `${a.street} ${a.number}`;
    field.blur();
    focus(...a.p);
  }
  function search() {
    results.replaceChildren();
    if (!field.value.trim() || !index) return;
    const matches = index.search(field.value,select.value,20);
    if (!matches.length) results.textContent = t('noData');
    for (const a of matches) {
      const button = document.createElement('button');
      button.textContent = addressLabel(a);
      if (matches.some(b=>b!==a && addressLabel(b)===addressLabel(a))) button.textContent += ` · ${a.p.join(', ')}`;
      button.onclick = () => choose(a); results.append(button);
    }
  }
  field.oninput = search;
  field.onkeydown = e => {
    if (e.key==='Enter') { e.preventDefault(); results.querySelector('button')?.click(); }
    if (e.key==='Escape') results.replaceChildren();
  };
  document.addEventListener('pointerdown', e=>{ if (!$('#addresses').contains(e.target)) results.replaceChildren(); });
  function filter() {
    filtered = index.records.filter(a=>!select.value || a.postcode===select.value);
    chosen = null; destination.textContent = ''; field.value = ''; results.replaceChildren(); redraw();
  }
  select.onchange = () => { filter(); fit(filtered.map(({p:[x,z]})=>({bounds:[x,z,x,z]}))); };
  async function open() {
    $('#addressTools').hidden = !toggle.checked;
    if (!toggle.checked) { results.replaceChildren(); count.textContent = ''; redraw(); return; }
    if (!index) {
      toggle.disabled = field.disabled = select.disabled = true;
      try {
        index = await loadAddresses();
        const codes = [...new Set(index.records.map(a=>a.postcode))].sort();
        colours = new Map(codes.map((code,i)=>[code,palette[i%palette.length]]));
        for (const code of codes) select.add(new Option(code,code));
        filter();
      } catch (e) {
        destination.textContent = t('noData'); console.error(e);
      } finally { toggle.disabled = field.disabled = select.disabled = false; }
    }
    redraw();
  }
  toggle.onchange = open;
  if (query.has('addresses')) {
    toggle.checked = true;
    open().then(()=>{
      if (!index) return;
      const value = query.get('addresses');
      const target = index.byId(value) || (value && index.search(value)[0]);
      if (target) choose(target);
    });
  }
  function draw(c,k,world) {
    visible = [];
    if (!toggle.checked || !index) return;
    const [left,top] = world(0,0), [right,bottom] = world(c.canvas.clientWidth,c.canvas.clientHeight);
    visible = filtered.filter(({p:[x,z]})=>x>=left && x<=right && z>=top && z<=bottom);
    count.textContent = `${visible.length}/${filtered.length}`;
    c.save(); c.scale(1/k,1/k); c.font='bold 12px system-ui'; c.textAlign='center'; c.textBaseline='middle';
    labels = [];
    for (const a of visible) {
      const x=a.p[0]*k,z=a.p[1]*k;
      c.fillStyle=colours.get(a.postcode); c.beginPath(); c.arc(x,z,k<2?1.8:3,0,2*Math.PI); c.fill();
      if (k<4 && a!==chosen) continue;
      const w=c.measureText(a.number).width/2+5;
      if (a!==chosen && labels.some(([u,v,r])=>Math.abs(x-u)<w+r && Math.abs(z-v)<19)) continue;
      labels.push([x,z,w,a]);
      c.fillStyle='#081621'; c.fillRect(x-w,z-22,w*2,18);
      c.fillStyle=colours.get(a.postcode); c.fillText(a.number,x,z-13);
      if (a===chosen) { c.lineWidth=2; c.strokeStyle='#fff'; c.beginPath(); c.arc(x,z,7,0,2*Math.PI); c.stroke(); }
    }
    c.restore();
  }
  function inspect(x,z,k,click) {
    if (!toggle.checked) return '';
    let hit, best=10;
    for (const a of visible) {
      const dx=(x-a.p[0])*k,dy=(z-a.p[1])*k;
      const d=Math.hypot(dx,dy);
      if (d<best) { best=d; hit=a; }
    }
    if (best>4) {
      const label = labels.find(([u,v,w])=>Math.abs(x*k-u)<=w && Math.abs(z*k-v+13)<=9);
      if (label) hit=label[3];
    }
    if (!hit) return '';
    if (click) choose(hit);
    return `${addressLabel(hit)}\nx ${hit.p[0]}  z ${hit.p[1]}\n${hit.id}`;
  }
  return {draw,inspect};
}
