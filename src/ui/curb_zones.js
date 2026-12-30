// Shared by mapa.html and the overhead playground.
import { t } from './i18n.js';

export const layers = {
  curb_car: { white:'#ffffff', blue:'#389dff', green:'#42e68c', orange:'#ff8c27', unknown:'#b39bc8' },
  mobility: { crossing:'#ffffff', signal:'#ff535d',
  parking: '#90a5ff', sidewalk: '#ff8865', loading: '#ffda47', accessible: '#4bbcff',
  motorcycle: '#cd9aff', taxi: '#ffe44f', stop: '#44e9b1', platform: '#8bf5ec', coach: '#98e75c',
  emergency: '#ff5056', emergencyDoor: '#ff93a3', municipal: '#e2ed9b', private: '#b09285',
  dropOff: '#ff85d9', charging: '#87bcff', bicycle: '#81c67b', cycleScooter: '#c4b9ac' },
  commerce: {
    bar:'#ffa14f', cafe:'#ffdd86', restaurant:'#fc8376', fastFood:'#ffd035', bakery:'#fb9ecc',
    pharmacy:'#2df295', clothes:'#c890ff', shoes:'#f184ff', bank:'#44caff', atm:'#91eaff',
    supermarket:'#52c3a7', foodShop:'#b0e078', hair:'#f095ba', beauty:'#df6ad5', optician:'#a6a0ff',
    electronics:'#73b4ff', garage:'#ccaa87', hotel:'#e0a4ff', books:'#f4e6b0', jewelry:'#f9bf42',
    tobacco:'#da846e', estate:'#b3c3eb', fuel:'#ec863d', otherShop:'#c8c8a2',
  },
  services: {
    hospital:'#ff6674', police:'#5fa5ff', fire:'#ff623d', hydrant:'#e96d51', clinic:'#58dbca',
    dentist:'#a4e4ef', vet:'#ceef97', school:'#f8cd55', university:'#f9924e', post:'#ffe360',
    government:'#bcadef', culture:'#ff8fbb', water:'#6ecfff', toilets:'#ded6c7',
  },
};
export const colours = Object.assign({}, ...Object.values(layers));
export const category = s => s.kind === 'car' ? s.colour : s.kind;
const provisional = new Set(['whitePaint','plan2021','arrabassada','council2013','unverified']);
export const needsCheck = s => provisional.has(s.evidence);

export async function loadZones() {
  const res = await fetch(`${import.meta.env.BASE_URL}city/curb_zones.json`);
  if (!res.ok) throw new Error('curb_zones');
  const all = await res.json();
  for (const s of all) {
    s.path = new Path2D();
    for (const ring of [s.ring, ...(s.holes || [])]) {
      ring.forEach(([x,z],i) => s.path[i ? 'lineTo' : 'moveTo'](x,z));
      s.path.closePath();
    }
    const xs = s.ring.map(p=>p[0]), zs = s.ring.map(p=>p[1]);
    s.bounds = [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
    s.estimated = s.shape==='crossing' ? s.aerial || (s.source==='street' && !s.kerbFit && !s.survey) : s.shape!=='site';
  }
  return all;
}

export function paintZone(c, s, k) {
  const colour = colours[category(s)], weight = s.kind === 'car' ? 1.55 : 1.7;
  c.fillStyle = colour + (s.status ? '32' : s.shape === 'site' ? '42' : '76');
  c.fill(s.path,'evenodd');
  if (s.stripes && k>1) {
    // Ring winding and vertex order can change when we clip to both kerbs.
    const [x,z] = s.p, [[a,b],[u,v]] = s.ring;
    const [dx,dz] = s.stripeAxis || [u-a,v-b];
    const angle = Math.atan2(dz,dx);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const offsets = s.ring.map(([l,m])=>(m-z)*cos-(l-x)*sin);
    const reach = Math.max(...s.ring.map(([l,m])=>Math.abs((l-x)*cos+(m-z)*sin)));
    const lo = Math.min(...offsets), step = (Math.max(...offsets)-lo)/s.stripes;
    c.save(); c.clip(s.path); c.translate(x,z); c.rotate(angle);
    c.fillStyle = '#ffffffdf';
    for (let i=0;i<s.stripes;i++) c.fillRect(-reach,lo+(i+.25)*step,2*reach,.5*step);
    c.restore();
  }
  c.lineJoin = 'round'; c.lineWidth = (weight+1.35)/k; c.strokeStyle = '#0b1421b0'; c.stroke(s.path);
  if (s.estimated && k>1) c.setLineDash([5/k,2/k]);
  c.lineWidth = weight/k; c.strokeStyle = colour; c.stroke(s.path);
  if (s.estimated) c.setLineDash([]);
  if (s.kind==='signal') {
    c.beginPath(); c.arc(...s.p,Math.max(.2,2.3/k),0,Math.PI*2);
    c.fillStyle=colour; c.fill();
  }
}

const test = document.createElement('canvas').getContext('2d');
export function zonesAt(visible,x,z,k) {
  const inside = [], near = [];
  const tolerance = 5/k;
  test.lineWidth = 2*tolerance;
  for (const s of visible) {
    const [a,b,u,v] = s.bounds;
    if (x<a-tolerance || x>u+tolerance || z<b-tolerance || z>v+tolerance) continue;
    if (test.isPointInPath(s.path,x,z,'evenodd')) inside.push(s);
    else if (test.isPointInStroke(s.path,x,z)) near.push(s);
  }
  return inside.length ? inside : near.sort((a,b) => Math.hypot(x-a.p[0],z-a.p[1])-Math.hypot(x-b.p[0],z-b.p[1])).slice(0,1);
}

export function describeZone(s, street) {
  const source = { osm: 'OpenStreetMap', mou: 'mou.cat' }[s.source] || t('pin_' + s.source);
  const title = [t('curb_' + category(s)), s.name, s.ref].filter(Boolean).join(' · ');
  const detail = [source, s.reportedPlaces && t('pinPlaces', { n: s.reportedPlaces }), s.status === 'historical' && t('pinRental')];
  if (s.survey && s.source==='street') detail.push(t(s.aerial ? 'pin_ortho' : 'pin_survey'));
  if (s.evidence) detail.push(t('evidence_'+s.evidence));
  if (s.reportedMetres) detail.push(`${s.reportedMetres} m`);
  if (s.compact) detail.push(t('compactBay'));
  const near = s.kind === 'car' ? '' : street(...s.p, 16);
  const geometry = s.kerbFit ? 'kerbCrossing' : s.shape==='crossing' && s.estimated ? 'approxCrossing' : 'shape_'+s.shape;
  return `${title}\n${near ? '≈ ' + near + '\n' : ''}${detail.filter(Boolean).join(' · ')}\n${t(geometry)} · x ${s.p[0]}  z ${s.p[1]}`;
}

export function nearestStreet(lines, x, z, best) {
  let name = '';
  for (const l of lines) for (let i = 0; i + 1 < l.p.length; i++) {
    const [ax, az] = l.p[i], dx = l.p[i + 1][0] - ax, dz = l.p[i + 1][1] - az;
    const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - ax - dx * u, z - az - dz * u);
    if (d < best) { best = d; name = l.n; }
  }
  return name;
}

export async function curbZones(panel, view, redraw) {
  const all = await loadZones();
  const groups = new Map([['', all], ['car',all.filter(s=>s.kind==='car')], ...Object.keys(colours).map(k => [k, all.filter(s => category(s) === k)])]);
  let visible = all;

  function fit() {
    const points = visible.flatMap(s => s.ring || [s.p]);
    const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    const left = innerWidth > 700 ? 332 : 0, top = left ? 0 : panel.closest('aside').getBoundingClientRect().bottom;
    const dx = Math.max(...xs) - Math.min(...xs), dz = Math.max(...zs) - Math.min(...zs);
    view.k = Math.max(.08, Math.min(8, (innerWidth - left - 44) / (dx + 80), (innerHeight - top - 44) / (dz + 80)));
    view.x = Math.min(...xs) + dx / 2 - left / (2 * view.k);
    view.z = Math.min(...zs) + dz / 2 - top / (2 * view.k);
  }

  function legend() {
    panel.replaceChildren();
    for (const [kind, group] of groups) {
      if (!group.length) continue;
      const button = document.createElement('button'), dot = document.createElement('i'), count = document.createElement('b');
      dot.style.background = colours[kind] || '#fff'; count.textContent = group.length;
      button.dataset.kind = kind; button.setAttribute('aria-pressed', visible === group);
      button.append(dot, kind ? t('curb_' + kind) : t('curbAll'), count);
      button.onclick = () => {
        visible = group;
        for (const b of panel.children) b.setAttribute('aria-pressed', b === button);
        fit(); redraw();
      };
      panel.append(button);
    }
  }

  function draw(c) {
    for (const s of visible) paintZone(c,s,view.k);
  }

  function describe(x, z, street) {
    return zonesAt(visible,x,z,view.k).map(s => describeZone(s, street)).join('\n\n');
  }
  return { draw, legend, describe, fit };
}
