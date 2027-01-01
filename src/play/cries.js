import { random } from '../city/buildings.js';

/**
 * What people in the street say to the player and to each other: who is nearly run over, struck, bumped into or blocked, who runs away, who knows him from before, who chats.
 * The sentences are in public/street/lines.json. This looks at the crowd; `crowd.says`, `traffic.warns`, `dented`, `counter` and `service` tell it the rest. How a reaction goes on is in docs/street_life.md. All numbers are guessed.
 */
const base = import.meta.env?.BASE_URL ?? '/', get = async (n) => (await fetch(`${base}street/${n}.json`)).json();
const CLOSE = 1.4, FAST = 6, AFTER = 0.35;          // metres beside the car that count as nearly run over; m/s it goes at least; seconds until he finds words
const GAP = { bump: 1.2, dented: 2.5, known: 6, okay: 2, okay_back: 0, chat: 1, counter: 0, service: 0, order: 0, effort: 0, robbed: 0, theft: 4, calls: 2, near: 2.2, hit: 0.3, up: 1.5, upShoved: 1.5, fright: 0.45, driver: 3.5 }, AGAIN = 14;   // seconds between two of a kind; until the same one says something again
const OFTEN = { near: 0.75, hit: 1, up: 0.85, fright: 0.3, crash: 0.6, wait: 0.8, more: 1 };
const DRIVERS = { crash: 14, wait: 4 };   // seconds until the same driver says something again
const HARD = { bump: 2.6, dented: 6 }, BUMPS = { many: 3, within: 25 };   // m/s from which a bump or a knock is a hard one; bumps, and seconds between two of them, until he has had enough
const KNOWN = 5, CHAT = { heard: 7, often: 0.75, loud: 0.4 }, ANSWERS = 2.4;   // metres at which one is known again; metres small talk is heard, how often, how loud; seconds until who was run over answers
const MOODS = { timid: 0.1, normal: 0.5, hot: 0.9 }, READ = [1.4, 0.055];   // the temper of a card as a number; seconds to read what has no sound, and more for every letter
const OLD = 65;
const PRIORITY = { calls: 7, robbed: 7, hit: 6, up: 5, upShoved: 5, okay_back: 5, okay: 4, near: 4, dented: 4, crash: 3, known: 3, bump: 2, fright: 2, wait: 1 };
const RANGE = { okay: 16, okay_back: 16, dented: 30, known: 8, bump: 6, calls: 30, robbed: 45, hit: 45, up: 30, upShoved: 25, near: 30, crash: 26, fright: 32, wait: 16 };
/** Lines of one kind that grow worse: 'wait_more' is of the kind 'wait'. */
const sort = (line) => (PRIORITY[line] ? line : line.replace(/_(car|more|hard|again|timid).*$/, ''));
const CARS = [7, 15];   // sentences of 'up', by number, that speak of a car: not for who was run into on foot

export class Cries {
  pending = [];
  recent = new Map();
  drivers = new WeakMap();
  quietUntil = 0;
  /** `knows(card)` is true for who remembers a wrong the player did him. `speaker()` { say, load } or nothing; `agents()` of the police, who cry out but do not scold; `drawn([message])` shows what is said. */
  constructor(own) { Object.assign(this, { agents: () => [], drawn: () => {}, knows: () => null }, own, { dice: random(6203), time: 0, when: {}, turn: {}, known: new WeakMap(), due: [], shown: null, said: [], later: [] }); if (this.crowd) this.crowd.says = (kind, o, much) => this.hears(kind, o, much); }

  load() { this.loading ??= Promise.all([get('lines'), get('recordings')]).then(([{ lines, cast, voices }, { lines: sounds }]) => {
    this.cast = cast; this.voices = voices; this.parts = new WeakMap();
    this.by = Object.fromEntries(lines.map((l) => [l.id, l.say.map((q, n) => ({ ...q, n, file: sounds[`${l.id}_${n}_${q.by}`]?.file }))]));
    this.by.upShoved = this.by.up.filter((q) => !CARS.includes(q.n));
    for (const q of this.by.hit) if (q.file && q.tone === 'scream' && !this.by.fright.some((f) => f.by === q.by)) this.by.fright.push({ ...q, n: this.by.fright.length });
  }).catch((e) => console.warn('no street voices', e)); }

  /** Who drove the car and shouted from it keeps his voice when he gets out. */
  same(car, o) { const part = this.parts?.get(car); if (part) this.parts.set(o.card, part); }
  /** Which voice somebody has, and his temper: those of his card, for a driver those of his car. */
  part(at, who, sex) {
    const identity = at.card ?? at.walker?.look ?? at; let part = this.parts.get(identity);
    if (!part || part.throat !== at.throat) {
      const all = this.cast[who], own = all.filter((v) => this.voices[v].sex === sex), pool = own.length ? own : all, v = at.throat === undefined ? this.dice() : (at.throat * 7919) % 1;
      part = { by: pool.includes(at.card?.voice) ? at.card.voice : pool[Math.floor(v * pool.length)], temper: at.temper ?? MOODS[at.card?.temper] ?? this.dice(), throat: at.throat }; this.parts.set(identity, part);
    }
    return part;
  }
  /** Fetches what somebody may say in a moment. */
  ahead(lines, at, who) { if (!this.by) return; const { by } = this.part(at, who, at.card?.sex ?? 'man'); for (const l of lines) for (const q of this.by[l] ?? []) if (q.by === by && q.file) this.speaker()?.load(q.file); }

  /** One sentence of a line, in the voice of who says it, not the same twice in a row. */
  cry(kind, line, who, at, { sex = 'man', rate = 1, loud = 1, only = null, over = false, far = false } = {}) {
    if (!this.by || this.time < (this.when[kind] ?? 0)) return false;
    const { by, temper } = this.part(at, who, sex);
    let list = (this.by[line] ?? []).filter((q) => q.by === by && (!only || only(q)));
    if (list.some(q => q.rude)) {
      const rude = temper >= 0.7 || (temper >= 0.25 && this.dice() < 0.6);
      const preferred = list.filter(q => !!q.rude === rude);
      if (preferred.length || temper < 0.25) list = preferred;
    }
    if (!['hit', 'counter', 'service'].includes(kind)) list = list.filter((q) => this.time >= (this.recent.get(q) ?? 0));
    if (list.length > 1) list = list.filter((q) => q.n !== this.turn[line + by]);
    const q = list[Math.floor(this.dice() * list.length)]; if (!q) return false;
    const begun = (long) => { this.said.push({ time: this.time, kind, line, n: q.n, by: q.by }); if (this.said.length > 60) this.said.shift(); if (!q.sound && !(over && this.shown)) { this.shown = this.time + long + 0.4; this.drawn([{ who, texts: { ca: q.text, es: q.es, en: q.en } }]); } };
    if (!q.file) begun(READ[0] + READ[1] * q.text.length); else if (!this.speaker()?.say({ file: q.file, at, rate, loud, begun, far })) return false;
    this.recent.set(q, this.time + (kind === 'chat' ? 90 : 12));
    if (!over) this.quietUntil = this.time + 0.8;
    this.turn[line + by] = q.n; this.when[kind] = this.time + GAP[kind]; return q;
  }

  /** How high somebody speaks: always the same, for it follows from his number. */
  pitch(card, v) { const n = card ? (Math.imul(card.id + 1, 2654435761) >>> 0) / 4294967296 : v; return (card?.age > OLD ? 0.9 : 0.95) + 0.13 * n; }
  /** The voice of a driver. He is a neighbour from his first word on, so that it is the same man who gets out. */
  throat(c) {
    if (!c.card && this.crowd?.meet) for (let i = 0; i < 40; i++) { const q = this.crowd.meet(c.x, c.z, this.dice()); if (q.age >= 18 && (MOODS[q.temper] < 0.25) === (c.temper < 0.25) && (MOODS[q.temper] > 0.75) === (c.temper > 0.75)) { c.card = q; break; } }
    if (c.card) return { sex: c.card.sex, rate: this.pitch(c.card), loud: 0.7 };
    const t = c.throat ??= this.dice(); return { sex: t < 0.55 ? 'man' : 'woman', rate: 0.93 + 0.14 * ((t * 7) % 1), loud: 0.7 }; }
  /** A driver who sounds his horn at the player: `kind` of `traffic.warns`, `level` for which time he waits in vain. The timid say less. */
  driver(c, kind, level = 1) {
    this.load(); const more = kind !== 'crash' && level > 1, often = (more ? OFTEN.more : OFTEN[sort(kind)] ?? 0) * (0.5 + (c.temper ?? 0.5));
    if (this.time < (this.drivers.get(c) ?? 0) || this.dice() >= often) return;
    this.pending.push({ line: more ? `${kind}_more` : kind, o: c, voice: this.throat(c) });
  }
  /** The player's car struck that of somebody who sits in it. */
  dented(c, speed) {
    if (c.temper === undefined || c.taken) return; this.load(); if (this.time < (this.drivers.get(c) ?? 0)) return;
    this.drivers.set(c, this.time + 5); this.pending.push({ line: speed > HARD.dented ? 'dented_hard' : 'dented', o: c, voice: this.throat(c) });
  }

  /** Something the crowd tells: a bump, somebody who asks how one is who was run over, the next turn of a chat. */
  hears(kind, o, much) {
    const k = this.known.get(o); if (!this.by || !k) return;
    if (kind === 'chat') { this.chat(o, much); return; }
    if (kind === 'okay') { this.pending.push({ line: 'okay', o, voice: k.voice }); const hurt = o.heed?.to, who = hurt && this.known.get(hurt); if (who && hurt.card) this.later.push({ at: this.time + ANSWERS, line: 'okay_back', o: hurt, voice: who.voice, card: hurt.card }); return; }
    if (this.time < (k.bumped ?? 0)) return; k.bumped = this.time + 1;   // who reels is also touched: one bump
    k.bumps = this.time < k.calms ? k.bumps + 1 : 1; k.calms = this.time + BUMPS.within;
    const { temper } = this.part(o, 'walker', k.voice.sex), enough = k.bumps >= BUMPS.many, hard = much > HARD.bump;
    this.pending.push({ line: enough ? (temper < 0.25 ? 'bump_timid' : 'bump_again') : hard || k.bumps > 1 ? 'bump_hard' : 'bump', o, voice: k.voice }); k.last = this.time;
    if (enough && temper < 0.25) this.crowd.flees(o, this.at.x, this.at.z); else if (enough || hard) this.crowd.faces(o, enough ? 5 : 2.5);
  }
  /** Small talk, soft and only near by: one asks, the other answers to the same subject. */
  chat(o, turn) {
    const p = o.mate, k = this.known.get(o), { at } = this; if (!p || !at || this.pending.length || this.time < this.quietUntil || Math.hypot(o.x - at.x, o.z - at.z) > CHAT.heard) return;
    const own = { ...k.voice, loud: CHAT.loud, over: true };
    if (turn % 2) { if (o.subject) this.cry('chat', 'chat_back', 'walker', o, { ...own, only: (q) => q.topic === o.subject }); o.subject = null; } else { p.subject = null; if (this.dice() < CHAT.often) p.subject = this.cry('chat', 'chat_ask', 'walker', o, own).topic ?? null; }
  }

  /** Behind a counter or on the telephone, where the town may stand still: `line` in the voice of `who`; `far` through a telephone. */
  aside(kind, line, role, who, far = false) {
    this.load(); this.loading.then(() => { const { at } = this; if (!at || !this.cry(kind, line, role, who, { sex: who.card?.sex ?? who.sex, rate: who.card ? this.pitch(who.card) : 1, far, loud: 0.8 })) return; clearTimeout(this.hush); this.hush = setTimeout(() => { this.shown = null; this.drawn([]); }, 3200); });
  }
  /** What is said to a customer: 'hi', 'thanks', 'short', 'bye'. `who` is the card of who serves, or null where nobody is seen: then the same place has always the same voice. */
  counter(line, place, who = null) {
    const n = [...String(place.id ?? place.name)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;
    if (line === 'thanks') { const now = performance.now(); if (now < (this.thanked ?? 0)) return; this.thanked = now + 8000; }
    place.keeper ??= { throat: n, sex: n < 0.5 ? 'man' : 'woman', temper: 0.2 }; const own = who ? { card: who } : place.keeper; own.x = this.at?.x ?? 0; own.z = this.at?.z ?? 0; this.aside('counter', `clerk_${line}`, 'clerk', own);
  }
  /** Taxi, police and ambulance: who answers the telephone, and the driver once he is there. False when there is no sentence for it. */
  service(kind, key) {
    const line = `${kind}_${key}`, role = key === 'sent' || key === 'fail' ? `${kind}_desk` : 'cabbie'; if (this.by && !this.by[line]) return false;
    this.desks ??= {}; if (key === 'here') delete this.desks.cabbie;   // another driver each time
    const own = this.desks[role] ??= { throat: this.dice(), temper: 0.2 }; own.x = this.at?.x ?? 0; own.z = this.at?.z ?? 0; this.aside('service', line, role, own, key !== 'go' && key !== 'paid'); return true;
  }

  /** Choose one reaction per frame. Stale complaints never queue behind a more urgent one. */
  react(player) {
    const events = this.pending; if (!events.length) return;
    for (const e of events) { e.kind = sort(e.line); e.distance = Math.hypot(e.o.x - player.x, e.o.z - player.z); }
    events.sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || a.distance - b.distance);
    for (const { line, kind, o, voice, distance } of events) {
      if (distance > RANGE[kind] || (!['hit', 'up', 'upShoved', 'robbed', 'okay_back'].includes(kind) && this.time < this.quietUntil)) continue;
      const driver = ['crash', 'wait', 'dented'].includes(kind);
      if (!this.cry(driver && kind !== 'dented' ? 'driver' : kind, line, driver || o.robbed ? 'driver' : 'walker', o, voice)) continue;
      if (kind === 'known') { const k = this.known.get(o); k.met = true; k.last = this.time; if (line === 'known_timid') this.crowd.flees(o, player.x, player.z); else this.crowd.faces(o, 4); }
      if (DRIVERS[kind]) this.drivers.set(o, this.time + DRIVERS[kind]);
      break;
    }
    events.length = 0;
  }

  /** `player` as for `crowd.update`; `away`: he flies. */
  update(dt, player) {
    this.time += dt; if (this.shown && this.time > this.shown) { this.shown = null; this.drawn([]); }
    const { crowd } = this; this.at = player;
    if (!this.loading) this.load();
    if (!this.by) { if ((this.waitingSince ??= this.time) + 0.8 < this.time) this.pending.length = 0; return; }
    this.later = this.later.filter((q) => { if (this.time < q.at) return true; if (q.o.card === q.card && q.o.fallen > 0) this.pending.push(q); return false; });
    if (!crowd) return this.react(player);
    const agents = this.agents(), s = Math.sin(player.yaw), c = Math.cos(player.yaw), fast = player.strikes && Math.abs(player.v) > FAST;
    for (const o of new Set([...crowd.all, ...agents])) {
      const { look } = o.walker, agent = agents.includes(o); let k = this.known.get(o);
      if (!o.walker.group.visible) { if (k) this.known.delete(o); continue; }
      if (k?.look !== look) this.known.set(o, k = { look, down: o.fallen > 0, ran: !!o.dread?.turned, last: -AGAIN, voice: { sex: look.sex === 'woman' ? 'woman' : 'man', rate: this.pitch(o.card, this.dice()) } });
      const down = o.fallen > 0, ran = !!o.dread?.turned;
      if (down && !k.down) { k.met = true; this.pending.push({ line: 'hit', o, voice: k.voice }); k.last = this.time; }
      else if (!down && k.down && !agent) {
        if (o.robbed && !o.shouted) { o.shouted = true; this.pending.push({ line: 'robbed', o, voice: k.voice }); } else if (this.dice() < OFTEN.up) this.pending.push({ line: o.shoved ? 'upShoved' : 'up', o, voice: k.voice });
        o.shoved = false; k.last = this.time;
      } else if (!down && ran && !k.ran && !k.due && this.time - k.last > 2 && this.dice() < OFTEN.fright) {
        this.pending.push({ line: 'fright', o, voice: k.voice }); k.last = this.time;
      }
      if (o.shoved && !down) { o.shoved = false; this.hears('bump', o, HARD.bump + 1); }   // src/street/tumble.js
      if (o.robbed && o.phones && !o.told) { o.told = true; this.pending.push({ line: 'calls', o, voice: k.voice }); }
      // who was run over or robbed by him, some other day or street
      if (!k.met && !agent && !o.robbed && !down && !ran && !player.strikes && !player.away && o.card && Math.hypot(o.x - player.x, o.z - player.z) < KNOWN) {
        if (!this.knows(o.card)) k.met = true; else this.pending.push({ line: this.part(o, 'walker', k.voice.sex).temper < 0.25 ? 'known_timid' : 'known', o, voice: k.voice });   // again in the next picture, until he gets a word in
      }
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
