// The trains of a working day at Tarragona: writes public/city/timetable.json, then drives the whole day through and stops if two trains meet.
// usage: node scripts/street/timetable.mjs        after scripts/street/railway.py
//
// READ: hours, lines and destinations from the timetables of Rodalies de Catalunya for 2026 (R15 of 13-10-2026, which lists all trains of the line; R16, R17/RT2, RT1);
// tracks: Wikipedia, "Estación de Tarragona", use of the tracks: 1 to the south and west, 2 to Barcelona, 3 and 5 trains that begin here for Reus, 6 those for Salou.
// Goods: what the port sends by rail (yearbook of the port 2026): steel, containers, grain for Zuera and Sariñena; 7 to 10 trains a day.
// COAL: went by rail to the power station of Andorra (Teruel) until June 2019. The train is kept as a memory of the port; there is none today.
// GUESSED: the hours and tracks of all goods trains, which unit serves which train (series 448 and 470 are not modelled: 447 and 449 stand for them), empty runs.
import { readFileSync, writeFileSync } from 'node:fs';
import { IDLE, Timetable, made } from '../../src/street/timetable.js';

const at = (s) => { if (!s) return null; const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const REUS = 'Reus', TORTOSA = 'Tortosa', PLANA = 'La Plana-Picamoixons', SALOU = 'Salou-Port Aventura', FRANCE = 'Barcelona Estació de França', trains = [];
const through = (hour, line, to, route, via, stock) => trains.push({ kind: 'train', line, for: to, via, stock, arr: at(hour), dep: at(hour), in: route, out: route });
const WEST = `7:14 R16 ${TORTOSA}|7:44 R15 Riba-roja d'Ebre|8:14 R15 ${REUS}|8:44 R16 ${TORTOSA}|9:14 R15 ${REUS}|9:44 R17 ${SALOU}|10:14 MD Saragossa-Delicias|10:44 MD València Nord|11:14 R15 ${REUS}|11:44 R17 ${SALOU}|12:14 R15 ${REUS}|12:44 R16 ${TORTOSA}|13:14 R14 Lleida Pirineus|13:44 R17 ${SALOU}|14:14 R15 Flix|14:44 R16 ${TORTOSA}|15:14 R15 ${REUS}|15:44 R15 ${REUS}|16:14 R16 ${TORTOSA}|16:44 R15 ${REUS}|17:14 MD Saragossa-Delicias|17:44 R16 ${TORTOSA}|18:14 R15 ${REUS}|18:44 MD Casp|19:14 R16 ${TORTOSA}|19:44 R15 ${REUS}|20:14 R15 Riba-roja d'Ebre|20:44 R16 Vinaròs|21:14 R15 ${REUS}|21:44 R14 ${PLANA}|22:14 R16 ${TORTOSA}|22:44 R15 ${REUS}|23:14 R15 ${REUS}`;
const EAST = '5:56 R15|6:26 R15|6:59 R16|7:26 R14|7:56 R15|8:26 R16|8:56 R15|9:26 R15|9:56 R15|10:26 R16|10:56 MD|11:26 R17|11:56 R15|12:26 R16|12:56 R15|13:26 R17|13:56 R15|14:26 R16|14:56 R14|15:26 R15|15:56 MD|16:26 R16|16:56 R15|17:26 R15|17:56 R16|18:26 R15|18:56 R15|19:26 R16|19:56 R15|20:26 MD|20:56 R16|21:26 R15|21:56 R17|22:26 MD';
const stock = (line, n) => (line === 'MD' || line === 'R14' ? '449' : line === 'R17' ? '447' : n % 3 === 1 ? '449' : n % 7 === 3 ? '447x2' : '447');
WEST.split('|').forEach((e, n) => { const [, hour, line, to] = e.match(/(\S+) (\S+) (.+)/); through(hour, line, to, line === 'R17' ? 'east_1_salou' : 'east_1_reus', 1, stock(line, n)); });
EAST.split('|').forEach((e, n) => { const [hour, line] = e.split(' '); through(hour, line, FRANCE, line === 'R17' ? 'salou_2_east' : 'reus_2_east', 2, stock(line, n + 1)); });
// trains that begin or end here: [comes in, leaves, line, for]; without a line it runs empty
const own = (via, west, list) => { for (const [arr, dep, line, to, kind = '447'] of list) trains.push({ kind: 'train', line: line || '', for: to || '', via, stock: kind, arr: at(arr), dep: at(dep), in: arr ? `${west}_${via}` : null, out: dep ? `${via}_${west}` : null }); };
own(3, 'reus', [[null, '5:40', 'RT1', PLANA], ['7:10', '8:10', 'RT1', PLANA], ['9:58', '15:40', 'RT1', PLANA], ['17:28', '18:10', 'RT1', PLANA], ['19:58', '20:08', 'RT1', PLANA], ['21:49', null]]);
own(5, 'reus', [[null, '5:54', 'R14', 'Lleida Pirineus', '449'], ['22:19', null, '', '', '449']]);
own(6, 'salou', [[null, '6:37', 'RT2', SALOU], ['7:12', '7:23', 'RT2', SALOU], ['7:59', '14:05'], ['14:44', '15:53', 'RT2', SALOU], ['16:44', '16:53', 'RT2', SALOU], ['17:44', '17:53', 'RT2', SALOU], ['18:44', '18:53', 'RT2', SALOU], ['19:44', '19:52', 'RT2', SALOU], ['20:44', '20:52', 'RT2', SALOU], ['21:35', null]]);
for (const [hour, load, west] of [['9:29', 'box', 1], ['13:29', 'coil', 1], ['17:29', 'tank', 1], ['10:41', 'coil', 0], ['14:41', 'box', 0], ['19:41', 'tank', 0]]) { const route = west ? 'east_1_reus' : 'reus_2_east'; trains.push({ kind: 'freight', line: '', for: '', via: west ? 1 : 2, stock: load, arr: at(hour), dep: at(hour), in: route, out: route, pass: 1 }); }
// between the port and Tarragona Mercaderies one must change direction on the dead end by the yacht harbour: `tail`, the engine is behind on the way in
for (const [arr, dep, load, out] of [['8:20', '8:38', 'grain', 1], ['11:20', '11:38', 'coal', 1], ['13:00', '13:18', 'grain', 0], ['15:20', '15:38', 'grain', 1], ['18:20', '18:38', 'coal', 0]]) trains.push({ kind: 'port', line: '', for: '', via: 0, stock: load, arr: at(arr), dep: at(dep), in: out ? 'port_spur' : 'salou_spur', out: out ? 'spur_salou' : 'spur_port', ...(out && { tail: 1 }) });

const plan = JSON.parse(readFileSync('public/city/railway.json'));
let table, met, busy, seconds;
/** Points along a train, three metres apart. */
const points = (e) => { const out = []; for (let d = -e.t.long / 2 + 1; d < e.t.long / 2; d += 3) if (e.s + d > 0 && e.s + d < e.track.l) out.push(e.track.at(e.s + d)); return out; };
const box = (p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))], say = (minute) => `${Math.floor(minute / 60)}:${String(Math.round(minute % 60)).padStart(2, '0')}`;
/** Drives the day through; `met` gets the pairs that come too near. */
function drive() {
table = new Timetable(plan.routes, { trains }); met = new Map(); seconds = busy = 0;
const still = IDLE.map(([route, stock, k], n) => ({ t: { n: `still ${n}`, line: '', stock, arr: Infinity, dep: 0, ...made(stock) }, track: table.tracks[route], s: table.tracks[route].l * k, v: 0 }));
for (let time = 0; time < table.day; time += 1) {
  const now = [...table.now(time), ...still].map((e) => ({ e, p: points(e) })).filter((o) => o.p.length); seconds++; if (now.some((o) => o.e.v > 0)) busy++;
  for (let i = 0; i < now.length; i++) for (let j = 0; j < i; j++) {
    const [a, b] = [now[i], now[j]], [a0, a1] = box(a.p), [b0, b1] = box(b.p); if (a0 > b1 + 4 || b0 > a1 + 4) continue;
    if (a.p.some((p) => b.p.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3.4))) { const key = `${a.e.t.n} ${b.e.t.n}`; if (!met.has(key)) met.set(key, [time, a, b]); }
  }
}
}
// The clock runs faster than the trains, so some meet that do not in truth: the later one of the two is held back, a minute at a time.
drive();
for (let turn = 0; met.size && turn < 12; turn++) {
  const held = new Set();
  for (const [, a, b] of met.values()) { const [, second] = [a.e.t, b.e.t].sort((p, q) => p.arr - q.arr), t = trains[second.n]; if (!t || held.has(t)) continue; held.add(t); t.late = (t.late || 0) + 1; }
  drive();
}
for (const t of trains) if (t.late) console.log('held back', t.late, 'min:', t.stock, t.line, t.for, t.dep === null ? '' : say(t.dep));
for (const [time, a, b] of met.values()) console.log('MEET at', say(table.minute(time)), ...[a, b].map(({ e }) => `${e.t.stock} ${e.t.line} ${say(table.minute(e.t.arr))}-${say(table.minute(e.t.dep))} ${e.t.in}>${e.t.out} x ${Math.round(e.track.at(e.s)[0])};`));
console.log(trains.length, 'trains; something moves', Math.round(busy / seconds * 100), '% of the time;', met.size, 'pairs meet; longest', Math.round(Math.max(...Object.keys({ grain: 1, box: 1, coil: 1, tank: 1 }).map((k) => made(k).long))), 'm');
if (met.size) process.exit(1);
writeFileSync('public/city/timetable.json', JSON.stringify({ trains }));
