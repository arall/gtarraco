import * as THREE from 'three';
import { t as words } from '../ui/i18n.js';

/**
 * What those of the street think, for the panel of debug.js: words over each one near by, the way he means to go, and every value of the one that is chosen.
 * It only reads, and draws on a sheet of its own over the picture, so that the counts of the panel stay true.
 */
const FAR = 70, MOST = 30, LISTED = 9;   // metres, words over at most so many, rows in the panel
const TONES = ['#58d68d', '#ff4d4d', '#ffd24a', '#ffffff', '#ffa53d', '#4a86ff', '#7fe3ff', '#7fe3ff', '#ff5fd2'];   // by `why` of traffic.js, as in playground/traffic.js
const AFRAID = '#c58cff', CALM = '#9fe8b8', HELD = '#ffd24a', DOWN = '#ff4d4d', LAW = '#7fe3ff';
const shown = (v) => (typeof v === 'number' ? `${+v.toFixed(2)}` : `${v}`);

/** What a car does and why: { title, tone, lines }. */
export function carMind(c, k) {
  const { front: b } = c, lines = [words(c.robbed ? 'mind_robbed' : c.chase?.halt ? 'mind_halt' : c.fear > 0 ? 'mind_flees' : `mind_car_${c.why ?? 0}`)];
  if (b && b.d < 15) lines.push(`${words(b.player ? 'mind_you' : b.who ? 'mind_car' : 'mind_thing')} ${b.d.toFixed(1)} m`);
  if (c.path) lines.push(words(c.path.pull ? 'mind_pulls' : c.path.dodges ? 'mind_dodges' : 'mind_round'));
  if (c.stuck > 1) lines.push(`${words('mind_stuck')} ${c.stuck.toFixed(0)} s`);
  if (c.irked) lines.push(`${words('mind_horn')} ×${c.irked}`);
  return { title: `${k?.title ?? c.name} · ${Math.round(Math.abs(c.v) * 3.6)} km/h`, tone: c.chase ? LAW : c.fear > 0 ? AFRAID : TONES[c.why ?? 0], lines };
}

/** The same of somebody on foot. */
export function personMind(o) {
  const does = o.fallen ? 'fallen' : o.phones ? 'phones' : o.dread ? 'flees' : o.force ? 'police' : o.glare > 0 ? 'glares' : o.heed ? (o.heed.helps ? 'helps' : 'looks') : o.mate ? 'talks' : o.seat ? 'sits' : o.zone ? 'crosses' : o.held > 0 ? 'kerb' : o.pause > 0 ? 'rests' : o.routine ? 'routine' : 'walks';
  const lines = [words(`mind_${does}`)]; if (o.routine?.activity) lines[0] += ` (${o.routine.activity})`;
  if (o.held > 1) lines.push(`${words('mind_stuck')} ${o.held.toFixed(0)} s`);
  const { card } = o; return { title: card ? `#${card.id} · ${card.age} · ${card.temper}` : o.force ?? '?', tone: does === 'fallen' ? DOWN : does === 'flees' ? AFRAID : o.force ? LAW : does === 'kerb' ? HELD : CALM, lines };
}

export class Minds {
  /** `agents()` gives the police on foot and who was thrown out of his car. */
  constructor(box, { camera, me, traffic, crowd, agents }) {
    Object.assign(this, { camera, me, traffic, crowd, agents, on: false, chosen: null, near: [], at: new THREE.Vector3() });
    this.sheet = document.createElement('canvas'); this.sheet.id = 'minds'; this.sheet.hidden = true; box.before(this.sheet);
    this.list = document.createElement('div'); this.list.className = 'minds'; this.list.hidden = true; box.append(this.list);
    this.list.onpointerdown = (e) => { const row = e.target.closest('[data-n]'); if (!row) return; const { who } = this.rows[row.dataset.n]; this.chosen = this.chosen === who ? null : who; this.show(); };
  }

  turn(on) { this.on = on; this.sheet.hidden = this.list.hidden = !on; if (on) { this.look(); this.show(); } else { this.chosen = null; this.near = []; } }

  /** Everybody within reach, the nearest first. */
  look() {
    const { x, z } = this.me, all = [], add = (who, car, y) => { const d = Math.hypot(who.x - x, who.z - z); if (d < FAR || who === this.chosen) all.push({ who, car, d, y }); };
    for (const c of this.traffic?.all ?? []) if (c.lane) add(c, true, 1.9);
    for (const o of this.crowd?.all ?? []) if (o.walker.group.visible) add(o, false, 2);
    for (const o of this.crowd?.sitting ?? []) if (o.seat) add(o, false, 1.6);
    for (const o of this.agents?.() ?? []) add(o, false, 2);
    this.near = all.sort((a, b) => a.d - b.d); if (this.chosen && !all.some((o) => o.who === this.chosen)) this.chosen = null;
  }

  mind({ who, car }) { return car ? carMind(who, this.traffic.kinds[who.name]?.k) : personMind(who); }

  /** A place of the town on the sheet, or null when it lies behind the eye. */
  point(x, y, z) {
    const p = this.at.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse); if (p.z > -0.3) return null;
    p.applyMatrix4(this.camera.projectionMatrix); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
  }

  line(g, points, tone, wide = 2) {
    g.strokeStyle = tone; g.lineWidth = wide; g.beginPath(); let last = null;
    for (const p of points) { const q = this.point(...p); if (q) { if (last) g.lineTo(...q); else g.moveTo(...q); } last = q; } g.stroke();
  }

  /** Every picture, when the camera stands where it will be drawn from. */
  update() {
    if (!this.on) return; this.look();
    const { sheet } = this, ratio = Math.min(2, devicePixelRatio), w = Math.round(innerWidth * ratio), h = Math.round(innerHeight * ratio); if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    const g = sheet.getContext('2d'); g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.font = '11px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center';
    const some = this.near.filter((o, i) => i < MOST || o.who === this.chosen);
    for (const o of some.reverse()) {   // the nearest last, over the others
      const { who, car } = o, y = who.y ?? 0, mine = who === this.chosen, { title, tone, lines } = this.mind(o);
      if (car && !who.free && !who.robbed) this.line(g, Array.from({ length: Math.ceil((mine ? 45 : 8 + Math.abs(who.v) * 1.6) / 1.5) }, (_, i) => { const p = this.traffic.ahead(who, i * 1.5, {}); return [p.x, y + 0.25, p.z]; }), tone, mine ? 4 : 2);
      if (car && who.by?.lane) this.line(g, [[who.x, y + 1.5, who.z], [who.by.x, (who.by.y ?? y) + 1.5, who.by.z]], '#c8743f');
      if (!car && who.e && this.crowd.nodes[who.to]) { const [x, z] = this.crowd.nodes[who.to]; this.line(g, [[who.x, y + 0.2, who.z], [x, this.crowd.ground.at(x, z) + 0.2, z]], tone, mine ? 3 : 1); }
      const p = this.point(who.x, y + o.y, who.z); if (!p) continue;
      const text = o.d < 35 || mine ? [title, ...lines] : [lines[0]], wide = Math.max(...text.map((s) => g.measureText(s).width)) + 10, high = text.length * 13 + 5;
      g.globalAlpha = mine ? 1 : Math.max(0.35, 1 - o.d / FAR); g.fillStyle = '#10161cd0'; g.fillRect(p[0] - wide / 2, p[1] - high, wide, high);
      g.fillStyle = tone; g.fillRect(p[0] - wide / 2, p[1] - 2, wide, 2); if (mine) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(p[0] - wide / 2, p[1] - high, wide, high); }
      text.forEach((s, i) => { g.fillStyle = i || text.length === 1 ? tone : '#fff'; g.fillText(s, p[0], p[1] - high + 13 * (i + 1)); }); g.globalAlpha = 1;
    }
  }

  /** The part in the panel, as often as the panel is written. */
  show() {
    if (!this.on) return; const make = (name, text, tone) => { const e = document.createElement('div'); e.className = name; e.textContent = text; if (tone) e.style.color = tone; return e; };
    const cars = this.near.filter((o) => o.car).length, one = this.near.find((o) => o.who === this.chosen);
    this.rows = this.near.slice(0, LISTED); if (one && !this.rows.includes(one)) this.rows[LISTED - 1] = one;
    const parts = [make('', `${cars} ${words('kind_cars').toLowerCase()} · ${this.near.length - cars} ${words('kind_people').toLowerCase()} (${FAR} m) · ${words('mind_pick')}`)];
    this.rows.forEach((o, n) => { const { title, tone, lines } = this.mind(o), row = make(o === one ? 'row chosen' : 'row', `${o.d.toFixed(0)} m · ${title} · ${lines.join(' · ')}`, tone); row.dataset.n = n; parts.push(row); });
    if (one) {
      const { who } = one, list = Object.entries(who).filter(([, v]) => ['number', 'string', 'boolean'].includes(typeof v)).map(([k, v]) => `${k} ${shown(v)}`);
      if (one.car) { const { lane, front: b } = who; list.push(`lane ${lane.n} ${lane.k} ${(lane.line.l - who.s).toFixed(0)} m`, `beside ${['left', 'right', 'over'].filter((k) => lane[k]).join(' ') || '-'}`, `holds ${who.holds?.size ?? 0}`, `yields ${who.yields?.size ?? 0}`); if (b) list.push(`front ${b.d.toFixed(2)} m ${shown(b.v)} m/s`); }
      if (who.trials?.length) list.push(`passing ${who.trials.map((q) => q.reason).join(' ')}`);
      parts.push(make('values', list.join(' · ')));
    }
    this.list.replaceChildren(...parts);
  }
}
