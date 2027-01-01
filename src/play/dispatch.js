import { random } from '../city/buildings.js';
import { district, sites } from '../ui/atlas.js';

/**
 * What is said on the police radio, and when: docs/radio.md. The sentences are in public/radio/lines.json, their sounds in recordings.json; this looks at the police (police.js)
 * and says one thing at a time. The control room only knows what somebody has seen: a car he changed for unseen is not told until they see him in it.
 */
const base = import.meta.env.BASE_URL, get = async (n) => (await fetch(`${base}radio/${n}.json`)).json();
// How much each matters: what matters more goes first, and from LAST on it is still said when all stars are gone
const WEIGHT = { caught: 9, clear: 8, police: 7, through: 6, carjack: 6, person: 5, steal: 5, crash: 5, thing: 5, seen: 4, again: 4, lost: 4, mossos: 3, arro: 3, gei: 3, block: 3, car: 3, changed: 3, cruiser: 3, foot: 3, bike: 3, stuck: 2, sent: 2, air_comes: 3, air_seen: 2, air_lost: 2, cool: 2, where: 1, fast: 1, search: 1 }, LAST = 8;
const AGAIN = { person: 25, police: 25, sent: 25, where: 20, fast: 40, search: 16, foot: 15, bike: 30, block: 15, stuck: 30, air_seen: 30, air_lost: 30 };   // seconds until the same is said again
const STALE = 7, SLOW = { carjack: 15, steal: 15, person: 15, crash: 15, thing: 15, police: 15, sent: 16, car: 12, changed: 12, mossos: 15, arro: 15, gei: 15, air_comes: 25, air_seen: 16, air_lost: 16, block: 16, where: 12, caught: 20, clear: 20 };   // seconds after which nobody wants to hear it any more
const GAP = 0.9, CALM = 4;                       // seconds of silence between two messages; before one that matters little
const ANSWER = { police: 'police_back', lost: 'lost_back', caught: 'caught_back' }, SUPPORT = { 2: 'mossos', 4: 'arro', 5: 'gei' };
const READ = [1.4, 0.055], STAYS = 0.4;          // seconds to read what is not heard, and more for every letter; that a subtitle stays after the voice
const CALLS = 45;                                 // metres from the player that agents are heard who look for him
const LOST = 2.5, FAST = 60 / 3.6, NEAR = 260;   // seconds unseen until they say so; m/s; metres about a place that has a name of its own

const OURS = /^(gut|mossos|arro|gei)_/;          // cars of the police

export class Dispatch {
  /** `car()` is the driven one or null, `street()` the name of the street, `shape(car)` a body of the catalogue, `colour(car)` a name of `pieces.colour`, `speaker()` { say, busy } or nothing; `drawn([message ...])` shows what is being said, that of the radio first. */
  constructor(own) { Object.assign(this, own, { dice: random(5511), chases: 0, time: 0, said: [], turn: {}, shows: {}, mute: {} }); this.reset(); }

  reset() { Object.assign(this, { queue: [], stars: 0, seen: null, unseen: 0, told: null, known: null, mode: null, place: null, when: {}, after: 0, through: null, air: false, high: null, shout: 3, shouts_: 0, sought: 0, asked: null, shouter: null, look: 0 }); }

  load() { this.loading ??= Promise.all([get('lines'), get('recordings')]).then(([lines, { lines: sounds, pieces }]) => { this.data = { ...lines, by: Object.fromEntries(lines.lines.map((l) => [l.id, l])), sounds, sets: pieces }; }).catch((e) => console.warn('no police radio', e)); }

  // ---------------------------------------------------------------- what is told
  /** Something is to be said: a line, or several in a row. `values` for its pieces are taken now, for later he is elsewhere. */
  add(id, more = [], at = undefined) {
    if (this.time < (this.when[id] ?? 0)) return false; this.when[id] = this.time + (AGAIN[id] ?? 0);
    this.queue.push({ id, ids: [id, ...more, ...(ANSWER[id] ? [ANSWER[id]] : [])], until: this.time + (SLOW[id] ?? STALE), values: this.values(at), at }); this.queue.sort((a, b) => WEIGHT[b.id] - WEIGHT[a.id]); return true;
  }
  /** Takes back what was not said yet; true when there was any. */
  drop(...ids) { const n = this.queue.length; this.queue = this.queue.filter((q) => !ids.includes(q.id)); return this.queue.length < n; }

  /** Where he is and in what, for a deed that is told later. */
  jot() { this.load(); const { me } = this; return { x: me.x, z: me.z, mode: me.mode, car: this.car(), street: this.street() }; }

  values(at = this.jot()) {
    const { data } = this, { car } = at; if (!data) return null; const { place, car: cars, colour } = data.pieces;
    const near = sites.find(([x, z, name]) => place.near[name] && Math.hypot(x - at.x, z - at.z) < NEAR);
    return { place: place.streets[at.street?.trim()] ?? (near && place.near[near[2]]) ?? place.zones[district(at.x, at.z)] ?? place.else,
      ...(car && { car: Object.entries(cars.models).find(([k]) => car.name.startsWith(k))?.[1] ?? cars.bodies[this.shape(car)] ?? cars.else, colour: colour[this.colour(car)] }) };
  }

  /** From the police: something was done, a car set out, a crew goes on on foot, a star went, all went, he is caught. */
  tell(what, kind, at = this.jot()) {
    this.load();
    if (what === 'deed') {
      const first = this.police.stars && !this.stars, described = first && at.car && (kind === 'steal' || kind === 'carjack' || at.called);
      if (kind === 'person' || kind === 'police' || kind === 'carjack' || first) this.add(kind, described ? [OURS.test(at.car.name) ? 'cruiser' : 'car'] : [], at); if (described) this.known = this.now(at);
    }
    else if (what === 'caught') { this.queue = []; this.add('caught'); }
    else if (what === 'clear') { this.queue = []; this.add('clear'); }
    else this.add(what);
  }

  // ---------------------------------------------------------------- what is seen
  now({ mode, car } = { mode: this.me.mode, car: this.car() }) { const c = mode === 'car' ? car : null; return { mode, car: c, look: c && `${c.name} ${c.colour.getHexString()}` }; }

  watch(dt) {
    const { police, me } = this, stars = police.stars;
    if (!stars) { if (this.stars) { const last = this.queue.filter((q) => WEIGHT[q.id] >= LAST); this.reset(); this.queue = last; } return; }
    if (!this.stars) { this.chases++; this.place = this.values()?.place; }
    for (let n = stars; n > this.stars; n--) if (SUPPORT[n] && !this.when[SUPPORT[n]]) { this.add(SUPPORT[n]); this.when[SUPPORT[n]] = Infinity; break; }   // of two that come at once, the higher
    this.stars = stars;

    // seen, lost, seen again. A blink is neither
    this.unseen = police.seen ? 0 : this.unseen + dt;
    if (police.seen && this.seen !== true) {
      const first = this.seen === null; this.seen = true; this.drop('sent', 'search'); this.shouts_ = 0; const never = this.drop('lost');
      const close = [...police.units.map((u) => u.car), ...police.agents, ...(police.block ? [police.block] : [])].some((o) => Math.hypot(o.x - me.x, o.z - me.z) < 75); if (!never) this.add(close || !police.air.on ? (first ? 'seen' : 'again') : 'air_seen');
    } else if (this.seen && this.unseen > LOST) { const first = this.queue.some((q) => q.id === 'seen'), untold = this.drop('seen', 'again', 'air_seen'); this.drop('where', 'fast'); this.seen = first ? null : false; if (!untold) this.add('lost'); }   // who was not said to be seen is not said to be lost
    if (this.seen === false && police.there && police.hidden > 7) this.add('search');

    if ((this.look -= dt) > 0) return; this.look = 0.5; const { block, air } = police;
    if (police.seen) {
      // in or on what: said when it is another than they knew of, and once he stays in it
      const now = this.now(), was = this.known, same = this.mode?.look === now.look && this.mode?.mode === now.mode; this.mode = now;
      if (same && !me.low && (now.mode !== was?.mode || (now.car && now.look !== was?.look))) {
        if (now.mode === 'car') { if (OURS.test(now.car.name)) { if (was?.look !== now.look) this.add('cruiser'); } else if (was?.look !== now.look) this.add(was?.look ? 'changed' : 'car'); } else if (now.mode === 'bike') this.add('bike'); else if (was?.mode === 'car') this.add('foot');
        this.known = { ...now, look: now.look ?? was?.look };
      }
      const place = this.values()?.place; if (place && place !== this.place && this.add('where')) this.place = place;
      if (me.mode !== 'foot' && Math.abs(me.v) > FAST && police.units.some((u) => Math.hypot(u.car.x - me.x, u.car.z - me.z) < 70)) this.add('fast');
    }
    // the closed street: he was before it and is behind it
    if (block && block.yaw !== undefined) {
      const dx = me.x - block.x, dz = me.z - block.z, s = -dx * Math.sin(block.yaw) - dz * Math.cos(block.yaw), aside = Math.abs(dx * Math.cos(block.yaw) - dz * Math.sin(block.yaw));
      if (this.through?.block !== block) this.through = { block, before: false }; if (s < -3 && aside < 20) this.through.before = true;
      if (this.through.before && s > 6 && s < 60 && aside < 20 && me.mode !== 'foot' && Math.abs(me.v) > 3) { this.through.before = false; this.drop('block'); this.add('through'); }
    }
    if (air.on !== this.air) { this.air = air.on; if (air.on) { this.high = null; this.add('air_comes'); } }
    if (air.on && Math.hypot(air.x - me.x, air.z - me.z) < 140) { const sees = !me.low && air.sees(me); if (sees && this.high !== true) { this.high = true; this.drop('air_lost'); this.add('air_seen'); } else if (!sees && this.high && !police.seen) { this.high = false; this.add('air_lost'); } }
  }

  // ---------------------------------------------------------------- how it is said
  /** One of the sentences of a line, not the same twice in a row: { who, text, parts }. */
  sentence(id, values, own) {
    const { data } = this, line = data.by[id], cast = data.cast[line.who]; let list = line.say.map((q, n) => ({ ...q, n })); if (own) list = list.filter(own);
    if (list.length > 1) list = list.filter((q) => q.n !== this.turn[id]); const q = list[Math.floor(this.dice() * list.length)]; if (!q) return null; this.turn[id] = q.n;
    const by = q.by ?? cast[this.chases % cast.length], r = data.sounds[`${id}_${q.n}_${by}`]; if (!r && q.text.includes('{')) return null;   // one voice of the control room for each chase
    const texts = this.texts(q, values), n = cast.indexOf(by) + 1; if (!r?.parts) return { who: line.who, by, n, text: q.text, texts, parts: r && [[r.file, 0]] };
    const parts = r.parts.map((f, i) => [f.startsWith('{') ? data.sets[by][f.slice(1, -1)][values?.[f.slice(1, -1)]]?.file : f, Math.max(0, r.rest[i])]);
    return parts.every(([f]) => f) ? { who: line.who, by, n, text: texts.ca, texts, parts } : null;
  }
  /** For reading, in every language: { ca, es, en }. */
  texts(q, values) {
    const said = this.data.pieces.texts, whole = (text, piece) => text.replace(/\{(\w+)\}/g, (_, k) => piece(values?.[k]) ?? '').replace(/(^|\. )(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    return { ca: whole(q.text, (v) => v), es: whole(q.es, (v) => said[v]?.es), en: whole(q.en, (v) => said[v]?.en) };
  }

  busy(line) { return !!this.speaker()?.busy(line) || this.time < (this.mute[line] ?? 0); }

  /** Says it, and shows it while it is heard; with the sound off, as long as it takes to read. */
  speak(id, message) {
    if (!message) return false; const line = message.who === 'foot' || message.who === 'megaphone' ? 'street' : 'radio';
    const begun = (heard) => { const long = READ[0] + READ[1] * message.text.length; this.shows[line] = { message, until: heard ? Infinity : this.time + long }; if (!heard) this.mute[line] = this.time + long; this.changed = true; };
    const heard = !!message.parts && !!this.speaker()?.say({ ...message, begun }); if (!heard) begun(false); this.said.push({ time: this.time, id, who: message.who, by: message.by, text: message.text, heard }); if (this.said.length > 60) this.said.shift(); return heard;
  }
  captions() {
    for (const [line, q] of Object.entries(this.shows)) { if (q.until === Infinity && !this.speaker()?.busy(line)) q.until = this.time + STAYS; if (this.time >= q.until) { delete this.shows[line]; this.changed = true; } }
    if (this.changed) { this.changed = false; this.drawn?.(['radio', 'street'].flatMap((l) => this.shows[l]?.message ?? [])); }
  }

  throat(a, foot = this.data.cast.foot) { return a.voice ??= foot.find((v) => !this.police.agents.some((o) => o.voice === v)) ?? foot[Math.floor(this.dice() * foot.length)]; }
  /** One of the agents on foot near by calls to the others; `but` is not him. Gives who. */
  calls(id, but = null) {
    const { me } = this, d = (a) => Math.hypot(a.x - me.x, a.z - me.z), a = this.police.agents.filter((q) => q !== but && !q.fallen && q.walker.look.sex === 'man' && d(q) < CALLS).sort((p, q) => d(p) - d(q))[0]; if (!a) return null;
    const by = this.throat(a), m = this.sentence(id, null, (q) => q.by === by); if (!m) return null; this.speak(id, { ...m, at: a, force: a.force }); return a;
  }
  /** They have lost him and look for him on foot: one says where he went, then they ask each other. */
  seeks() {
    if (!this.police.stars || !this.police.eyed || this.unseen < 1.2) return;
    if (this.asked) { const a = this.asked; this.asked = null; this.calls('foot_none', a); this.shout = 6 + 4 * this.dice() + Math.min(8, this.sought); return; }
    const first = !this.sought++; if (first) { this.calls('foot_gone'); this.shout = 4 + 2 * this.dice(); return; }
    this.asked = this.calls('foot_ask'); this.shout = this.asked ? 0.5 : 4;
  }

  /** In the street: agents who run after him, and the loudspeaker of a car behind him. */
  shouts(dt) {
    const { police, me } = this; if ((this.shout -= dt) > 0 || this.busy('street')) return; if (!police.seen) { this.seeks(); return; }
    if (this.sought) { this.sought = 0; this.asked = null; if (this.calls('foot_found')) { this.shout = 2.5; return; } }
    const near = (o) => Math.hypot(o.x - me.x, o.z - me.z), pick = (l, most) => l.map((o) => [near(o), o]).filter(([d]) => d < most).sort((a, b) => a[0] - b[0])[0];
    if (me.mode === 'foot') {
      const men = police.agents.filter((a) => !a.fallen && a.walker.look.sex === 'man'), close = men.filter((a) => near(a) < 16), one = pick(close.length > 1 ? close.filter((a) => a !== this.shouter) : close, 16); if (!one) return; const [d, a] = one, { foot } = this.data.cast;   // all these voices are men's; each agent keeps his
      this.throat(a, foot);
      const mine = this.data.by.halt_foot.say.map((q, n) => ({ ...q, n })).filter((q) => q.by === a.voice && q.n !== this.turn.halt_foot), fits = mine.some((q) => !!q.near === d < 4); const m = this.sentence('halt_foot', null, (q) => q.by === a.voice && (!fits || !!q.near === d < 4)); this.speak('halt_foot', m && { ...m, at: a, force: a.force }); this.shouter = a; this.shout = 5 + 3 * this.dice() + Math.min(8, this.shouts_++);   // the longer it lasts, the less they shout
    } else if (Math.abs(me.v) > 2) { const one = pick(police.units.map((u) => u.car).filter((c) => police.cars.kinds[c.name].lit), 32); if (one) { const m = this.sentence('halt_car'); this.speak('halt_car', m && { ...m, at: one[1], force: police.units.find((u) => u.car === one[1]).force }); this.shout = 11 + 6 * this.dice(); } }
  }

  update(dt, flying) {
    this.time += dt; if (this.police.stars) this.load(); if (!this.data) return; this.captions(); if (!flying) { this.watch(dt); this.shouts(dt); }
    this.queue = this.queue.filter((q) => q.until > this.time || q.begun);
    if (this.busy('radio')) { this.after = this.time; return; }
    const q = this.queue[0]; if (!q || this.time - this.after < (q.begun ? 0.25 : WEIGHT[q.id] > 1 ? GAP : CALM)) return;
    const id = q.ids.shift(); q.begun = true; q.values ??= this.values(q.at); if (!q.ids.length) this.queue.shift(); this.speak(id, this.sentence(id, q.values)); this.after = this.time;
  }
}
