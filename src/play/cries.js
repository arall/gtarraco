import { random } from '../city/buildings.js';

/**
 * What people in the street shout at the player: who is nearly run over, who is run over, who gets up again, who runs away, and drivers who have to dodge him.
 * The sentences are in public/street/lines.json. This only looks at the crowd; drivers are told of by `traffic.warns`. All numbers are guessed.
 */
const base = import.meta.env?.BASE_URL ?? '/', get = async (n) => (await fetch(`${base}street/${n}.json`)).json();
const CLOSE = 1.4, FAST = 6, AFTER = 0.35;          // metres beside the car that count as nearly run over; m/s it goes at least; seconds until he finds words
const GAP = { order: 0, effort: 0, robbed: 0, theft: 4, calls: 2, near: 2.2, hit: 0.3, up: 1.5, shoved: 0.6, upShoved: 1.5, fright: 0.45, driver: 3.5 }, AGAIN = 14;   // seconds between two of a kind; until the same one says something again
const OFTEN = { near: 0.75, hit: 1, up: 0.85, shoved: 0.9, fright: 0.3, crash: 0.6, wait: 0.25 };
const OLD = 65;
/** For who is run into on foot: sentences of other lines, by number, that speak of no car. */
const SHOVED = { near: [1, 2, 4, 6, 7, 10, 11, 12, 13, 14, 16], up: [11] }, CARS = [7, 15];
const PRIORITY = { calls: 7, robbed: 7, hit: 6, up: 5, upShoved: 5, shoved: 5, near: 4, crash: 3, fright: 2, wait: 1 };
const RANGE = { calls: 30, robbed: 45, hit: 45, up: 30, shoved: 20, upShoved: 25, near: 30, crash: 26, fright: 32, wait: 16 };

export class Cries {
  pending = [];
  recent = new Map();
  drivers = new WeakMap();
  quietUntil = 0;
  /** `speaker()` { say, load } or nothing; `agents()` of the police, who cry out but do not scold; `drawn([message])` shows what is said. */
  constructor(own) { Object.assign(this, { agents: () => [], drawn: () => {} }, own, { dice: random(6203), time: 0, when: {}, turn: {}, known: new WeakMap(), due: [], shown: null, said: [] }); }

  load() { this.loading ??= Promise.all([get('lines'), get('recordings')]).then(([{ lines, cast, voices }, { lines: sounds }]) => {
    this.cast = cast; this.voices = voices; this.parts = new WeakMap();
    this.by = Object.fromEntries(lines.map((l) => [l.id, l.say.map((q, n) => ({ ...q, n, file: sounds[`${l.id}_${n}_${q.by}`]?.file })).filter((q) => q.file)]));
    const as = (list) => list.filter((q) => q).map((q, n) => ({ ...q, n })), nth = (id, n) => this.by[id].find((q) => q.n === n);
    this.by.shoved = as(Object.entries(SHOVED).flatMap(([id, list]) => list.map((n) => nth(id, n)))); this.by.upShoved = as(this.by.up.filter((q) => !CARS.includes(q.n)));
    for (const q of this.by.hit) if (q.tone === 'scream' && !this.by.fright.some((f) => f.by === q.by)) this.by.fright.push({ ...q, n: this.by.fright.length });
  }).catch((e) => console.warn('no street voices', e)); }

  /** Who drove the car and shouted from it keeps his voice when he gets out. */
  same(car, o) { const part = this.parts?.get(car); if (part) this.parts.set(o.card, part); }
  /** Which voice somebody has, and his temper. */
  part(at, who, sex) {
    const identity = at.card ?? at.walker?.look ?? at; let part = this.parts.get(identity);
    if (!part) { const pool = this.cast[who].filter((v) => this.voices[v].sex === sex); part = { by: pool.includes(at.card?.voice) ? at.card.voice : pool[Math.floor(this.dice() * pool.length)], temper: at.temper ?? this.dice() }; this.parts.set(identity, part); }
    return part;
  }
  /** Fetches what somebody may say in a moment. */
  ahead(lines, at, who) { if (!this.by) return; const { by } = this.part(at, who, at.card?.sex ?? 'man'); for (const l of lines) for (const q of this.by[l] ?? []) if (q.by === by) this.speaker()?.load(q.file); }

  /** One sentence of a line, in the voice of who says it, not the same twice in a row. */
  cry(kind, line, who, at, { sex = 'man', rate = 1, loud = 1 } = {}) {
    if (!this.by || this.time < (this.when[kind] ?? 0)) return false;
    const { by, temper } = this.part(at, who, sex);
    let list = (this.by[line] ?? []).filter((q) => q.by === by);
    if (list.some(q => q.rude)) {
      const rude = temper >= 0.7 || (temper >= 0.25 && this.dice() < 0.6);
      const preferred = list.filter(q => !!q.rude === rude);
      if (preferred.length || temper < 0.25) list = preferred;
    }
    if (kind !== 'hit') list = list.filter((q) => this.time >= (this.recent.get(q.file) ?? 0));
    if (list.length > 1) list = list.filter((q) => q.n !== this.turn[line + by]);
    const q = list[Math.floor(this.dice() * list.length)]; if (!q) return false;
    const begun = (long) => { this.said.push({ time: this.time, kind, line, n: q.n, by: q.by }); if (this.said.length > 60) this.said.shift(); if (!q.sound) { this.shown = this.time + long + 0.4; this.drawn([{ who, texts: { ca: q.text, es: q.es, en: q.en } }]); } };
    if (!this.speaker()?.say({ file: q.file, at, rate, loud, begun })) return false;
    this.recent.set(q.file, this.time + 12);
    this.quietUntil = this.time + 0.8;
    this.turn[line + by] = q.n; this.when[kind] = this.time + GAP[kind]; return true;
  }

  /** A driver who sounds his horn at the player: `kind` of `traffic.warns`. */
  driver(c, kind) {
    this.load();
    if (this.time < (this.drivers.get(c) ?? 0) || this.dice() >= (OFTEN[kind] ?? 0)) return;
    const t = c.throat ??= this.dice();
    this.pending.push({ line: kind, o: c, voice: { sex: t < 0.55 ? 'man' : 'woman', rate: 0.93 + 0.14 * ((t * 7) % 1), loud: 0.7 } });
  }

  /** Choose one reaction per frame. Stale complaints never queue behind a more urgent one. */
  react(player) {
    const events = this.pending; if (!events.length) return;
    for (const e of events) e.distance = Math.hypot(e.o.x - player.x, e.o.z - player.z);
    events.sort((a, b) => PRIORITY[b.line] - PRIORITY[a.line] || a.distance - b.distance);
    for (const { line, o, voice, distance } of events) {
      if (distance > RANGE[line] || (!['hit', 'up', 'robbed', 'shoved', 'upShoved'].includes(line) && this.time < this.quietUntil)) continue;
      const driver = line === 'crash' || line === 'wait';
      if (!this.cry(driver ? 'driver' : line, line, driver || o.robbed ? 'driver' : 'walker', o, voice)) continue;
      if (driver) this.drivers.set(o, this.time + AGAIN);
      break;
    }
    events.length = 0;
  }

  /** `player` as for `crowd.update`. */
  update(dt, player) {
    this.time += dt; if (this.shown && this.time > this.shown) { this.shown = null; this.drawn([]); }
    const { crowd } = this;
    if (!this.loading) this.load();
    if (!this.by) { if ((this.waitingSince ??= this.time) + 0.8 < this.time) this.pending.length = 0; return; }
    if (!crowd) return this.react(player);
    const agents = this.agents(), s = Math.sin(player.yaw), c = Math.cos(player.yaw), fast = player.strikes && Math.abs(player.v) > FAST;
    for (const o of new Set([...crowd.all, ...agents])) {
      const { look } = o.walker, agent = agents.includes(o); let k = this.known.get(o);
      if (!o.walker.group.visible) { if (k) this.known.delete(o); continue; }
      if (k?.look !== look) this.known.set(o, k = { look, down: o.fallen > 0, ran: !!o.dread?.turned, last: -AGAIN, voice: { sex: look.sex === 'woman' ? 'woman' : 'man', rate: (look.age > OLD ? 0.9 : 0.95) + 0.13 * this.dice() } });
      const down = o.fallen > 0, ran = !!o.dread?.turned;
      if (down && !k.down) { this.pending.push({ line: 'hit', o, voice: k.voice }); k.last = this.time; }
      else if (!down && k.down && !agent) {
        if (o.robbed && !o.shouted) { o.shouted = true; this.pending.push({ line: 'robbed', o, voice: k.voice }); } else if (this.dice() < OFTEN.up) this.pending.push({ line: o.shoved ? 'upShoved' : 'up', o, voice: k.voice });
        o.shoved = false; k.last = this.time;
      } else if (!down && ran && !k.ran && !k.due && this.time - k.last > 2 && this.dice() < OFTEN.fright) {
        this.pending.push({ line: 'fright', o, voice: k.voice }); k.last = this.time;
      }
      if (o.shoved && !down) { o.shoved = false; if (this.time - k.last > 2 && this.dice() < OFTEN.shoved) { this.pending.push({ line: 'shoved', o, voice: k.voice }); k.last = this.time; } }
      if (o.robbed && o.phones && !o.told) { o.told = true; this.pending.push({ line: 'calls', o, voice: k.voice }); }
      k.down = down; k.ran = ran;
      if (!fast || agent || down || k.due || !(o.alarm > 0) || this.time - k.last < AGAIN || Math.abs((o.y ?? 0) - (player.y ?? 0)) > 1.5) continue;
      const x = o.x - player.x, z = o.z - player.z; if (Math.abs(x * c - z * s) < player.wide + CLOSE && Math.abs(x * s + z * c) < player.long + 1) { k.due = true; this.due.push({ o, k, at: this.time + AFTER }); }
    }
    this.due = this.due.filter(({ o, k, at }) => {
      if (this.time < at) return true;
      k.due = false; k.last = this.time;
      if (!(o.fallen > 0) && this.known.get(o) === k && this.dice() < OFTEN.near) this.pending.push({ line: 'near', o, voice: k.voice });
      return false;
    });
    this.react(player);
  }
}
