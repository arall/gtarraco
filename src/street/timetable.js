import { Track } from '../city/railway.js';

/**
 * Which train is where: reads public/city/timetable.json (scripts/street/timetable.mjs) and works out the place of every train at any time of the day.
 * The clock of the station starts at the hour it is in Tarragona and runs RATE times as fast, or one would wait a quarter of an hour for a train; trains
 * drive at their true speed. Nothing runs at night: the clock goes from the end of the day to its beginning.
 */
export const RATE = 4, BEGIN = 5 * 60 + 20, END = 23 * 60 + 40;   // minutes of the day
const MINUTE = 60 / RATE, STATION = [-95, 556], WAIT = 45, FASTER = -40, SLOW = 60 / 3.6, FAST = { train: 110 / 3.6, freight: 80 / 3.6, port: 30 / 3.6 }, PULL = { train: 0.8, freight: 0.18, port: 0.15 }, BRAKE = { train: 0.7, freight: 0.35, port: 0.3 };
const STEP = 0.25;   // seconds between two places kept

/** Vehicles: metres over the couplings, metres between the middles of the bogies, metres these lie behind the middle of the car. */
export const SIZE = { a447: [25.33, 17.4], b447: [25.33, 17.775], a449: [22.7, 17.4, 2.65], b449: [17.75, 17.75], loco: [18.9, 10.44], grain: [13.3, 8.2], coal: [13.3, 8.2], coil: [12.04, 7], box: [19.9, 14.2], tank: [16.5, 11.2], coach: [21.6, 15] };
const many = (n, k) => Array.from({ length: n }, () => [k, 0]), P = Math.PI;
export const STOCK = {
  447: [['a447', 0], ['b447', 0], ['a447', P]], '447x2': [['a447', 0], ['b447', 0], ['a447', P], ['a447', 0], ['b447', 0], ['a447', P]], 449: [['a449', 0], ['b449', 0], ['b449', 0], ['b449', 0], ['a449', P]],
  grain: [['loco', 0], ...many(13, 'grain')], coal: [['loco', 0], ...many(13, 'coal')], coil: [['loco', 0], ...many(15, 'coil')], box: [['loco', 0], ...many(12, 'box')], tank: [['loco', 0], ...many(12, 'tank')], works: [['coach', 0], ['coal', 0], ['coal', 0]],
};
/** Vehicles of a train with their places behind its middle. */
export function made(stock) { const list = STOCK[stock], long = list.reduce((s, [k]) => s + SIZE[k][0], 0); let at = -long / 2; return { long, cars: list.map(([kind, turn]) => { const l = SIZE[kind][0]; at += l; return { kind, turn, at: at - l / 2 }; }) }; }

/** What stands in the sidings all day: route, vehicles, share of the way along it. */
export const IDLE = [['via_8', '447', 0.62], ['via_10', 'works', 0.5]];

export class Timetable {
  constructor(routes, { trains }) {
    this.tracks = Object.fromEntries(Object.entries(routes).map(([n, p]) => [n, new Track(p)])); this.kept = new Map();
    this.trains = trains.map((t, n) => ({ ...t, n, ...made(t.stock), arr: this.second((t.arr ?? BEGIN) + (t.arr === null ? 0 : t.late || 0)), dep: this.second((t.dep ?? END) + (t.dep === null ? 0 : t.late || 0)), planned: t.dep, first: t.arr === null, last: t.dep === null }));
    for (const t of this.trains) { if (t.in === t.out && !t.pass && t.kind === 'train') t.arr = t.dep - WAIT; if (t.pass) t.arr = t.dep; if (t.in) t.from = this.leg(t, t.in, -1); if (t.out) t.to = this.leg(t, t.out, 1); }
  }

  second(minute) { return (minute - BEGIN) * MINUTE; }
  minute(second) { return BEGIN + second / MINUTE; }
  get day() { return this.second(END); }

  /** The hour it is in Tarragona, in seconds of this clock; at night the morning. */
  start() { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number), at = h * 60 + m; return this.second(at > BEGIN + 20 && at < END - 40 ? at : 8 * 60); }

  /** Where the middle of a train stands on a route: at the platform, or as far as a dead end allows. */
  stand(t, route) {
    const track = this.tracks[route]; if (/spur/.test(route)) return route.startsWith('spur') ? t.long / 2 + 4 : track.l - t.long / 2 - 4;
    if (/^(reus|salou)_[356]$|^[356]_/.test(route)) { const via = route.match(/[356]/)[0], own = via === '6' ? STATION : [-184, 610]; return track.near(...own).s; }
    return track.near(...STATION).s;
  }

  /** Metres gone after every STEP on the way from the stop (way 1) or, back in time, to it (way -1). */
  leg(t, route, way) {
    const key = [route, way, t.stock, t.pass].join(), track = this.tracks[route]; if (this.kept.has(key)) return this.kept.get(key);
    const kind = /port|spur/.test(route) ? 'port' : t.kind, at0 = this.stand(t, route), s = [at0]; let at = at0, v = t.pass ? SLOW * 0.9 : 0;
    while (at > -t.long / 2 && at < track.l + t.long / 2 && s.length < 9000) { const limit = track.at(at)[0] > FASTER ? FAST[kind] : Math.min(FAST[kind], t.pass ? SLOW * 0.9 : SLOW); v = Math.max(Math.min(v, limit), Math.min(limit, v + (way > 0 ? PULL : BRAKE)[kind] * STEP)); at += way * v * STEP; s.push(at); }
    const leg = { track, s, long: (s.length - 1) * STEP }; this.kept.set(key, leg); return leg;
  }

  /** The trains on the map at a second of the day: { t the train, track, s of its middle, v, back: does its last car go first }. */
  now(time) {
    const out = [];
    for (const t of this.trains) {
      let leg = t.to, from = 0, back = false;
      if (time < t.arr) { leg = t.from; from = t.arr - time; } else if (time > t.dep) from = time - t.dep; else if (!t.to) leg = t.from;
      if (!leg || from >= leg.long) continue;
      if (t.in && t.out && t.in !== t.out) back = (leg === t.to) !== !!t.tail;   // it turned round: the last car goes first
      const k = from / STEP, i = Math.min(leg.s.length - 2, Math.floor(k)), d = leg.s[i + 1] - leg.s[i];
      out.push({ t, track: leg.track, s: leg.s[i] + (from ? d * (k - i) : 0), v: from ? Math.abs(d) / STEP : 0, back, until: t.pass ? Infinity : t.arr - time });
    }
    return out;
  }

  /** What leaves next, from one track or from all: { minute, wait in minutes, line, to, via, pass }. */
  next(time, via = null, most = 7) {
    return this.trains.filter((t) => t.kind !== 'port' && t.dep > time && !t.last && (via === null ? t.to && t.line && !t.pass : t.via === via && (t.line || t.pass))).sort((a, b) => a.dep - b.dep).slice(0, most)
      .map((t) => ({ minute: t.planned, wait: Math.max(0, Math.ceil((t.dep - time) / MINUTE)), line: t.line, to: t.for, via: t.via, pass: !!t.pass, here: !t.pass && time >= t.arr }));
  }
}
