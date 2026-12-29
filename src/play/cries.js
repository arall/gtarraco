import { random } from '../city/buildings.js';

/**
 * What people in the street shout at the player: who is nearly run over, who is run over, who gets up again, who runs away, and drivers who have to dodge him.
 * The sentences are in public/street/lines.json. This only looks at the crowd; drivers are told of by `traffic.warns`. All numbers are guessed.
 */
const base = import.meta.env.BASE_URL, get = async (n) => (await fetch(`${base}street/${n}.json`)).json();
const CLOSE = 1.4, FAST = 6, AFTER = 0.35;          // metres beside the car that count as nearly run over; m/s it goes at least; seconds until he finds words
const GAP = { near: 2.2, hit: 0.3, up: 1.5, fright: 0.45, driver: 3.5 }, AGAIN = 14;   // seconds between two of a kind; until the same one says something again
const OFTEN = { near: 0.75, hit: 1, up: 0.85, fright: 0.3, crash: 0.6, wait: 0.25 };
const DRIVERS = { crash: [1, 2, 3, 4, 5], wait: [1, 4, 5] }, SCREAMS = [0, 1];   // which of `near` a driver would say too; which of `hit` are mere screams
const VOICE = { man: 'roger', woman: 'mariona' }, OLD = 65;

export class Cries {
  /** `speaker()` { say, load } or nothing; `agents()` of the police, who cry out but do not scold; `drawn([message])` shows what is said. */
  constructor(own) { Object.assign(this, { agents: () => [], drawn: () => {} }, own, { dice: random(6203), time: 0, when: {}, turn: {}, known: new WeakMap(), due: [], shown: null, said: [] }); }

  load() { this.loading ??= Promise.all([get('lines'), get('recordings')]).then(([{ lines }, { lines: sounds }]) => { this.by = Object.fromEntries(lines.map((l) => [l.id, l.say.map((q, n) => ({ ...q, n, file: sounds[`${l.id}_${n}_${q.by}`]?.file })).filter((q) => q.file)])); for (const l of Object.values(this.by)) for (const q of l) this.speaker()?.load(q.file); }).catch((e) => console.warn('no street voices', e)); }

  /** One sentence of a line, in the voice of who says it, not the same twice in a row. */
  cry(kind, line, who, at, { only, sex = 'man', rate = 1, loud = 1 } = {}) {
    if (!this.by || this.time < (this.when[kind] ?? 0)) return false;
    let list = (this.by[line] ?? []).filter((q) => q.by === VOICE[sex] && (!only || only.includes(q.n))); if (list.length > 1) list = list.filter((q) => q.n !== this.turn[line + sex]);
    const q = list[Math.floor(this.dice() * list.length)]; if (!q) return false;
    const begun = (long) => { this.said.push({ time: this.time, kind, line, n: q.n, by: q.by }); if (this.said.length > 60) this.said.shift(); if (!q.sound) { this.shown = this.time + long + 0.4; this.drawn([{ who, texts: { ca: q.text, es: q.es, en: q.en } }]); } };
    if (!this.speaker()?.say({ file: q.file, at, rate, loud, begun })) return false; this.turn[line + sex] = q.n; this.when[kind] = this.time + GAP[kind]; return true;
  }

  /** A driver who sounds his horn at the player: `kind` of `traffic.warns`. */
  driver(c, kind) { this.load(); if (this.dice() < (OFTEN[kind] ?? 0)) this.cry('driver', 'near', 'driver', c, { only: DRIVERS[kind], sex: (c.throat ??= this.dice()) < 0.55 ? 'man' : 'woman', rate: 0.93 + 0.14 * ((c.throat * 7) % 1), loud: 0.7 }); }

  /** `player` as for `crowd.update`. */
  update(dt, player) {
    this.time += dt; if (this.shown && this.time > this.shown) { this.shown = null; this.drawn([]); }
    const { crowd } = this; if (!crowd) return; if (player.strikes || crowd.all.some((o) => o.dread)) this.load(); if (!this.by) return;
    const agents = this.agents(), s = Math.sin(player.yaw), c = Math.cos(player.yaw), fast = player.strikes && Math.abs(player.v) > FAST;
    for (const o of new Set([...crowd.all, ...agents])) {
      const { look } = o.walker, agent = agents.includes(o); let k = this.known.get(o);
      if (!o.walker.group.visible) { if (k) this.known.delete(o); continue; }
      if (k?.look !== look) this.known.set(o, k = { look, down: o.fallen > 0, ran: !!o.dread?.turned, last: -AGAIN, voice: { sex: look.sex === 'woman' ? 'woman' : 'man', rate: (look.age > OLD ? 0.9 : 0.95) + 0.13 * this.dice() } });
      const down = o.fallen > 0, ran = !!o.dread?.turned;
      if (down && !k.down) this.cry('hit', 'hit', 'walker', o, k.voice);
      if (!down && k.down && !agent && this.dice() < OFTEN.up && this.cry('up', 'up', 'walker', o, k.voice)) k.last = this.time;
      if (ran && !k.ran && this.dice() < OFTEN.fright) this.cry('fright', 'hit', 'walker', o, { ...k.voice, only: SCREAMS });
      k.down = down; k.ran = ran;
      if (!fast || agent || down || k.due || !(o.alarm > 0) || this.time - k.last < AGAIN || Math.abs((o.y ?? 0) - (player.y ?? 0)) > 1.5) continue;
      const x = o.x - player.x, z = o.z - player.z; if (Math.abs(x * c - z * s) < player.wide + CLOSE && Math.abs(x * s + z * c) < player.long + 1) { k.due = true; this.due.push({ o, k, at: this.time + AFTER }); }
    }
    this.due = this.due.filter(({ o, k, at }) => { if (this.time < at) return true; k.due = false; k.last = this.time; if (!(o.fallen > 0) && this.known.get(o) === k && this.dice() < OFTEN.near) this.cry('near', 'near', 'walker', o, k.voice); return false; });
  }
}
