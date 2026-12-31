// node scripts/checks/scene_census.mjs OUT.json [BEFORE.json]
// What one picture of the whole town sends to the card, kind by kind and thing by thing, at fixed spots: six of ride_check.mjs, eight of the pilot of docs/game_ready.md and
// one among the most parked cars. Also what lies hidden: old ground under surveyed streets, terrain in houses and under the sea, whatever is wholly under the ground.
// Needs `npm run dev`; PORT (5199) picks the server, CHROME the browser. PICTURES=folder keeps the picture of every spot, ONLY=pilot takes the spots whose name begins so.
// Triangles and draws can be compared on any machine; chance and clocks are fixed, so two runs agree (people and cars within 2 %). With BEFORE it prints what grew.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [out, before] = process.argv.slice(2), { PICTURES, ONLY = '' } = process.env, AHEAD = 60, GROWN = 0.02;
if (!out) { console.error('usage: scene_census.mjs OUT.json [BEFORE.json]'); process.exit(1); }
/** x, z and what is looked at. Of the pilot: metres along the Rambla Nova and to its right hand, looking to the Balcó. */
const rambla = (s, t) => [-270 + 0.8328 * s - 0.5536 * t, 28 + 0.5536 * s + 0.8328 * t];
const SPOTS = { rambla1: [-204, 56, -104, 122], rambla2: [-240, 20, -140, 86], font: [88, -58, -20, -112], major: [254, -196, 228, -154], merceria: [272, -200, 300, -184], cathedral: [279, -226, 292, -250],
  ...Object.fromEntries([220, 300, 380, 460].flatMap((s) => [[-12, 'walk'], [0.6, 'road']].map(([t, n]) => [`pilot_${s}_${n}`, [...rambla(s, t), ...rambla(s + AHEAD, t)]]))), parked: [-95.5, -563.6, -62.2, -541.5] };

/** In the page, before the game: chance and clocks that are the same every time. Loading takes longer one time than another: while it lasts the clock stands still, and nobody walks, drives or is born. STEP is a number without rounding. */
function prepare() {
  window.WebSocket = class extends EventTarget { send() {} close() {} };
  const census = window.census = { STEP: 15.625, still: true, seed(s) { census.s = s; } }; census.seed(12345);
  Math.random = () => { const s = census.s = (census.s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const Real = Date, now = Real.UTC(2026, 11, 30, 10); window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
  let game; Object.defineProperty(window, 'game', { configurable: true, get: () => game, set(g) {
    game = g; for (const [o, name] of [[g.crowd, 'update'], [g.traffic, 'update'], [g.trains, 'update'], [g.play, 'before'], [g.play, 'update']]) { const f = o[name]; o[name] = function (...a) { return census.still ? undefined : f.apply(this, a); }; }
  } });
  const raf = window.requestAnimationFrame.bind(window); let stamp = 0, last = 0;
  window.requestAnimationFrame = (f) => raf((t) => { if (t !== last) { last = t; stamp = stamp ? stamp + (census.still ? 0 : census.STEP) : Math.ceil(t); } f(stamp); });
}

/** Once: how much of every piece of the old ground can never be seen, and why. */
function survey() {
  const { scene, city, paving, ground } = game, { inside } = paving.userData, CELL = 40, cells = new Map();
  for (const b of city.buildings) {
    if (b.gone || !b.r?.[0]) continue;
    const xs = b.r[0].filter((_, i) => i % 2 === 0), zs = b.r[0].filter((_, i) => i % 2), box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (let i = Math.floor(box[0] / CELL); i <= Math.floor(box[1] / CELL); i++) for (let j = Math.floor(box[2] / CELL); j <= Math.floor(box[3] / CELL); j++) { const k = `${i},${j}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ b, box }); }
  }
  const odd = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; return on; };
  const holds = ({ b, box }, x, z) => x > box[0] && x < box[1] && z > box[2] && z < box[3] && odd(b.r[0], x, z) && !b.r.slice(1).some((h) => odd(h, x, z));
  const housed = (P) => (cells.get(`${Math.floor(P[0][0] / CELL)},${Math.floor(P[0][1] / CELL)}`) || []).some((h) => P.every(([x, z]) => holds(h, x, z)));
  census.old = new Map(); const sum = {};
  for (const name of ['terrain', 'old kerbs', 'old paint']) for (const m of scene.children.find((o) => o.name === name).children) {
    const { position: p } = m.geometry.attributes, { index } = m.geometry, n = (index ?? p).count / 3, at = (i) => (index ? index.getX(i) : i), of = { n, paved: [], house: 0, sea: 0 };
    for (let i = 0; i < n; i++) {
      const v = [0, 1, 2].map((k) => at(3 * i + k)), c = v.map((k) => [p.getX(k), p.getZ(k)]), P = [...c, ...c.map((a, k) => a.map((q, j) => (q + c[(k + 1) % 3][j]) / 2)), [0, 1].map((j) => (c[0][j] + c[1][j] + c[2][j]) / 3)];
      if (P.every(([x, z]) => inside(x, z))) of.paved.push(P[6][0], P[6][1]);
      else if (name === 'terrain' && v.every((k) => p.getY(k) < -1.5)) of.sea++;
      else if (name === 'terrain' && housed(P)) of.house++;
    }
    census.old.set(m, of);
    const s = sum[name] ??= { built: 0, paved: 0, house: 0, sea: 0 }; s.built += n; s.paved += of.paved.length / 2; s.house += of.house; s.sea += of.sea;
  }
  census.under = new WeakMap(); census.mortar = paving.userData.kinds.indexOf('mortar');
  /** Of the triangles of a shape that is not moved, the share that lies wholly 2 cm under the ground, and the bed of mortar. */
  census.low = (m) => {
    const { geometry: g } = m, p = g.attributes.position; if (m.isInstancedMesh || m.isBatchedMesh || !p?.array || m.matrixWorld.elements.some((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) > 1e-6)) return null;
    const { index, drawRange: { start, count } } = g, end = Math.min((index ?? p).count, start + count), key = `${index?.version},${start},${end}`, known = census.under.get(g); if (known?.key === key) return known;
    const down = new Int8Array(p.count), sort = g.attributes.sort; let low = 0, bed = 0;
    const under = (i) => { if (!down[i]) down[i] = p.getY(i) < ground.top(p.getX(i), p.getZ(i)) - 0.02 ? 1 : -1; return down[i] > 0; };
    for (let i = start; i + 2 < end; i += 3) { const v = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k)); if (under(v[0]) && under(v[1]) && under(v[2])) low++; if (sort && Math.round(sort.getX(v[0])) === census.mortar) bed++; }
    const found = { key, n: (end - start) / 3, low, bed }; census.under.set(g, found); return found;
  };
  return sum;
}

async function visit([x, z, tx, tz], picture) {
  const { relief, finisher, sight, shade, put, renderer } = game, debug = await game.debugging(), frame = () => new Promise(requestAnimationFrame);
  census.still = true; put(x, z, Math.atan2(x - tx, z - tz));
  const { fronts } = relief, begun = performance.now(), pending = () => (fronts.asked ?? 0) + fronts.made.length + fronts.come.length + fronts.fades.on.size + !!relief.work + !!fronts.fresh + [...fronts.tiles.values()].filter((t) => t.asked).length;
  let quiet = 0, same = '';
  while (quiet < 40 && performance.now() - begun < 60000) { await frame(); const now = `${sight.things.size}`; quiet = performance.now() - begun > 1200 && !pending() && now === same ? quiet + 1 : 0; same = now; }
  // People and cars walk on for the same time from the same chance
  census.seed(99); census.still = false; for (let i = 0; i < 240; i++) await frame();
  const seen = await debug.count(120), names = new Map(), old = {}, under = {}, seenAs = new Map(debug.drawn);
  const nameOf = (o) => { for (let p = o; p; p = p.parent) if (p.name) return p.name; return null; }, add = (o, k, v) => { const kind = debug.kind(o), key = `${kind}: ${nameOf(o) ?? 'rest'}`; if (!names.has(key)) names.set(key, { triangles: 0, cast: 0, things: 0 }); const e = names.get(key); e[k] += v; if (k === 'triangles') e.things++; };
  for (const [o, many] of seenAs) {
    add(o, 'triangles', many / 120);
    const was = census.old.get(o);
    if (was) {
      const s = old[o.parent.name] ??= { sent: 0, paved: 0, house: 0, sea: 0 }; s.sent += was.n; s.house += was.house; s.sea += was.sea;
      // Beyond 230 m the terrain comes back into the picture; the kerbs never do
      for (let i = 0; i < was.paved.length; i += 2) if (o.parent.name !== 'terrain' || Math.hypot(was.paved[i] - x, was.paved[i + 1] - z) < 230) s.paved++;
    } else if (['paving', 'houses', 'fronts', 'landmarks'].includes(debug.kind(o))) { const low = census.low(o); if (low) { const s = under[debug.kind(o)] ??= { looked: 0, under: 0, mortar: 0 }; s.looked += low.n; s.under += low.low; s.mortar += low.bed; } }
  }
  // Standing still nobody redraws the shadows of the town: once by hand
  shade.stale = true; const redrawn = await debug.count(1); for (const [o, many] of debug.shaded) add(o, 'cast', many);
  census.still = true;   // whoever goes on walking until the next spot begins would be somewhere else every time
  let png = null; if (picture) { finisher.render(true); png = renderer.domElement.toDataURL('image/png').split(',')[1]; }
  return { settled: quiet >= 40, seen, cast: { triangles: redrawn.shadows, kinds: Object.fromEntries(Object.entries(redrawn.kinds).map(([k, v]) => [k, v.cast])) }, names: Object.fromEntries([...names].sort((a, b) => b[1].triangles - a[1].triangles)), old, under, png };
}

const browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--disable-frame-rate-limit', '--disable-gpu-vsync', '--enable-precise-memory-info', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] || [])] });
const errors = new Set(), k = (n) => `${(n / 1000).toFixed(n < 99950 ? 1 : 0)}k`, spots = {};
try {
  const page = await browser.newPage(), asked = []; page.on('pageerror', (e) => errors.add(e.message.slice(0, 300))); page.on('request', (r) => { if (/debug[^/]*\.js/.test(r.url())) asked.push(r.url()); });
  await page.setViewport({ width: 1440, height: 900 }); await page.evaluateOnNewDocument(prepare);
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza#skip`); await page.waitForFunction('window.game', { timeout: 300000 });
  // Closed, the panel must cost nothing: it is not even fetched, and once shut it leaves the renderer as it was.
  if (asked.length) errors.add('the panel was fetched before anybody asked for it');
  const built = await page.evaluate(survey);
  await page.evaluate(async () => { const f = game.finisher; f.budget = f.timer = null; f.resize(innerWidth, innerHeight); census.draw = game.renderer.renderBufferDirect; (await game.debugging()).toggle(); });
  console.log('old ground, built:', Object.entries(built).map(([n, v]) => `${n} ${k(v.built)}, under paving ${k(v.paved)}${v.sea ? `, in houses ${k(v.house)}, under the sea ${k(v.sea)}` : ''}`).join('; '));
  for (const [name, at] of Object.entries(SPOTS).filter(([n]) => n.startsWith(ONLY))) {
    const { png, ...r } = await page.evaluate(visit, at, !!PICTURES); spots[name] = { at, ...r };
    if (png) { mkdirSync(PICTURES, { recursive: true }); writeFileSync(`${PICTURES}/${name}.png`, Buffer.from(png, 'base64')); }
    if (!r.settled) errors.add(`${name}: things were still coming`);
    console.log(`\n${name}: ${k(r.seen.triangles)} triangles, ${Math.round(r.seen.draws)} draws, shadows ${k(r.cast.triangles)}, ${r.seen.width}x${r.seen.height}, points ${(r.seen.memory.points / 1048576).toFixed(0)} MB, pictures ~${(r.seen.memory.pictures / 1048576).toFixed(0)} MB`);
    console.log(' ', Object.entries(r.seen.kinds).sort((a, b) => b[1].triangles - a[1].triangles).map(([n, v]) => `${n} ${k(v.triangles)}/${Math.round(v.draws)}`).join(', '));
    console.log('  hidden:', [...Object.entries(r.old).map(([n, v]) => `${n} ${k(v.paved + v.house + v.sea)} of ${k(v.sent)}`), ...Object.entries(r.under).map(([n, v]) => `${n} ${k(v.under)} of ${k(v.looked)} under the ground${v.mortar ? ` (mortar ${k(v.mortar)})` : ''}`)].join(', '));
  }
  if (!await page.evaluate(async () => { (await game.debugging()).toggle(); return game.renderer.renderBufferDirect === census.draw && (await game.debugging()).undo.length === 0; })) errors.add('the panel left something in the way when it was shut');
  writeFileSync(out, JSON.stringify({ made: new Date().toISOString(), built, spots }, null, 1));
} finally { await browser.close(); }

if (before) {
  const then = JSON.parse(readFileSync(before)).spots; let worst = 0, grown = 0;
  console.log(`\nagainst ${before}, only what changed by more than ${GROWN * 100} %:`);
  for (const [name, now] of Object.entries(spots)) {
    const was = then[name]; if (!was) continue;
    const rows = [['all', now.seen, was.seen], ['shadows', now.cast, was.cast], ...Object.keys(now.seen.kinds).map((n) => [n, now.seen.kinds[n], was.seen.kinds[n] ?? { triangles: 0, draws: 0 }])];
    for (const [n, a, b] of rows) for (const what of ['triangles', 'draws']) {
      if (a[what] === undefined) continue;
      const by = Math.abs(a[what] - b[what]) / (what === 'triangles' ? Math.max(b[what], was.seen.triangles * 0.01) : Math.max(b[what], 20)); worst = Math.max(worst, by);
      if (by > GROWN) { if (a[what] > b[what]) grown++; console.log(`  ${name} ${n}: ${what} ${Math.round(b[what])} -> ${Math.round(a[what])} (${a[what] > b[what] ? '+' : ''}${((a[what] / (b[what] || 1) - 1) * 100).toFixed(1)} %)`); }
    }
  }
  console.log(`largest difference ${(worst * 100).toFixed(2)} %, ${grown} grew`);
}
if (errors.size) console.log('errors', [...errors]);
process.exit(errors.size ? 1 : 0);
