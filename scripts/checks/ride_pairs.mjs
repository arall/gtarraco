// Which of two builds rides better? Takes them in turns along the same places, frame by frame, and compares them place by place:
// node scripts/checks/ride_pairs.mjs OUTDIR before=DIR after=DIR [more=DIR ...]      the first is what the others are held against; the same DIR twice shows the noise
// A build that can be ridden: VITE_RIDE_CHECK=1 npx vite build --mode open --outDir DIR (after npm run fronts). ROUNDS (2): each goes through all builds, there and back in turns.
// Every frame moves 20 cm and 1/60 s, however long it took, with the same chance; workers and loading run on the real clock. The size of the picture is held.
// ONLY=major,font rides some ways, PASSES (1) rides them so many times a start. CLOCK=1710,9751 holds the clocks of an NVIDIA card (core, memory; as administrator) and lets them go at the end:
// a card that changes its clock between two rides makes more difference than most changes of the code. A low one, 600,810, stands in for a modest card. Without it they are recorded.
// "better" or "worse" is only said when every one of at least three rounds of the one beats every round of the other; with two it only "leans", which chance alone brings about in a third
// of the lines. ROUNDS=3 or 4 for anything that is to be believed. Writes bench.json.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import puppeteer from 'puppeteer-core';

const [out, ...asked] = process.argv.slice(2), builds = asked.map((a) => { const i = a.indexOf('='); return { name: a.slice(0, i), dir: resolve(a.slice(i + 1)) }; }), { env } = process;
if (!out || builds.length < 2 || asked.some((a) => !/^[\w-]+=.+$/.test(a)) || new Set(builds.map((b) => b.name)).size !== builds.length) { console.error('usage: ride_pairs.mjs OUTDIR before=DIR after=DIR [more=DIR ...]'); process.exit(1); }
const rounds = +(env.ROUNDS || 2), passes = +(env.PASSES || 1), STEP = 0.2, WALK = 1000 / 60, only = env.ONLY?.split(',');
const WAYS = Object.fromEntries(Object.entries({ rambla: [[-420, -88], [-204, 56], [-104, 122], [60, 230], [146, 288]], font: [[88, -58], [-20, -112]], major: [[205, -112], [228, -154], [254, -196], [270, -222]], merceria: [[262, -205], [272, -200], [300, -184]] }).filter(([n]) => !only || only.includes(n)));
/** Stretches told apart: name, way, from and to in metres. */
const PARTS = [['rambla 0-120 m', 'rambla', 0, 120], ['rambla after', 'rambla', 120, 1e9], ['font', 'font', 0, 1e9], ['major', 'major', 0, 1e9], ['merceria', 'merceria', 0, 1e9]].filter(([, w]) => WAYS[w]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
mkdirSync(out, { recursive: true });

const serve = (root) => new Promise((done) => {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname), file = resolve(root, path === '/' ? 'index.html' : '.' + path);
      if (!file.startsWith(root + sep)) throw Error('outside');
      const body = await readFile(file); res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream'); res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1', () => done(server));
});

/** What of the town is data: a difference here and not only in the code is said, for it may be what one measures. */
const dataOf = (dir) => { const h = createHash('sha256'); for (const at of ['city', 'cars', 'people', 'local']) try { for (const f of readdirSync(join(dir, at), { recursive: true, withFileTypes: true }).filter((q) => q.isFile() && /\.(json|bin|webp|jpg)$/.test(q.name)).map((q) => join(q.parentPath, q.name)).sort()) h.update(f.slice(dir.length)).update(readFileSync(f)); } catch { /* not in every build */ } return h.digest('hex').slice(0, 12); };

/** In the page, before the game: chance, the clock of the frames, and what each frame costs. */
function prepare(WALK) {
  window.WebSocket = class extends EventTarget { send() {} close() {} };
  let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const Real = Date, day = Real.UTC(2026, 11, 30, 10), from = Real.now(); window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [day + Real.now() - from])); } static now() { return day + Real.now() - from; } };
  const clock = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), P = WebGL2RenderingContext.prototype, begin = P.beginQuery, ride = window.ride = { rows: null, each: null, now: () => Real.now() }, waiting = new Map();
  let scheduled = false, stamp, last = 0, ran = 0, frame = false, gl = null, ext = null, open = [], query = null, id = 0;
  P.beginQuery = function (...a) { if (query) { gl.endQuery(ext.TIME_ELAPSED_EXT); gl.deleteQuery(query); query = null; } return begin.apply(this, a); };   // only one may run: that of the game goes first
  const tick = (now) => {
    scheduled = false; if (!waiting.size) return;
    const t = clock(), list = [...waiting.keys()], { rows } = ride; stamp = stamp === undefined ? now : stamp + WALK;
    if (rows && frame) { const { calls = 0, triangles = 0 } = game.finisher.seen ?? {}; rows.push([t - last, ran, game.me.x, game.me.z, calls, triangles, null]); }
    last = t;
    if (rows && !gl) { gl = game.renderer.getContext(); ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
    while (open.length && gl.getQueryParameter(open[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [q, row, n] = open.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && row[n]) row[n][6] = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); }
    ride.each?.(); frame = !!ride.rows;
    if (ext && ride.rows && ride.rows.length % 5 === 0 && open.length < 6) { query = gl.createQuery(); begin.call(gl, ext.TIME_ELAPSED_EXT, query); open.push([query, ride.rows, ride.rows.length]); }
    const mine = query;
    for (const i of list) { const f = waiting.get(i); if (waiting.delete(i)) try { f(stamp); } catch (e) { window.reportError(e); } }
    if (query) { gl.endQuery(ext.TIME_ELAPSED_EXT); query = null; } else if (mine) open = open.filter(([q]) => q !== mine);
    ran = clock() - t;
  };
  window.requestAnimationFrame = (f) => { if (!scheduled) { scheduled = true; raf(tick); } waiting.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => { waiting.delete(i); };
}

async function along(way, STEP) {
  const legs = way.slice(1).map((b, i) => ({ a: way[i], b, l: Math.hypot(b[0] - way[i][0], b[1] - way[i][1]) })), whole = legs.reduce((s, q) => s + q.l, 0);
  const stand = (d) => { let q; for (q of legs) { if (d <= q.l) break; if (q !== legs.at(-1)) d -= q.l; } const k = Math.min(1, d / q.l), v = [q.b[0] - q.a[0], q.b[1] - q.a[1]]; game.put(q.a[0] + v[0] * k, q.a[1] + v[1] * k, Math.atan2(-v[0], -v[1])); };
  stand(0); await new Promise((f) => setTimeout(f, 5000)); window.gc?.();
  let d = 0; const rows = ride.rows = [], began = Date.now(); ride.began = ride.now();
  await new Promise((done) => { ride.each = () => { d += STEP; stand(Math.min(d, whole)); if (d >= whole) { ride.rows = ride.each = null; done(); } }; });
  await new Promise((f) => setTimeout(f, 300));   // the last answers of the card
  const { target } = game.finisher; return { rows, whole, began: ride.began, spent: Date.now() - began, size: `${target.width}x${target.height}` };
}

async function run(build, round) {
  const server = await serve(build.dir), errors = [], clocks = [], begun = Date.now(); let browser, watch;
  try {
    browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
      args: ['--disable-frame-rate-limit', '--disable-gpu-vsync', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] || [])] });
    const page = await browser.newPage(); page.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    await page.setViewport({ width: 1440, height: 900 }); await page.evaluateOnNewDocument(prepare, WALK);
    await page.goto(`http://127.0.0.1:${server.address().port}/?bike&plaza#skip`); await page.waitForFunction('window.game', { timeout: 300000 });
    const start = (Date.now() - begun) / 1000;
    await page.evaluate(() => { const f = game.finisher; f.budget = f.timer = null; f.resize(innerWidth, innerHeight); });
    watch = spawn('nvidia-smi', ['--query-gpu=clocks.gr,clocks.mem', '--format=csv,noheader,nounits', '-lms', '100'], { windowsHide: true }); watch.on('error', () => {});
    watch.stdout?.on('data', (b) => { for (const l of String(b).split('\n')) { const v = l.split(',').map(Number); if (v.length === 2 && v.every(Number.isFinite)) clocks.push([...v, Date.now()]); } });
    const ways = {}; for (let pass = 0; pass < passes; pass++) for (const [name, way] of Object.entries(WAYS)) (ways[name] ??= []).push(await page.evaluate(along, way, STEP));
    const memory = await page.evaluate(() => { window.gc?.(); return { heap: Math.round(performance.memory.usedJSHeapSize / 1e6), ...game.renderer.info.memory, gl: game.renderer.getContext().getError() }; });
    const { usedSize, backingStorageSize } = await (await page.createCDPSession()).send('Runtime.getHeapUsage'); Object.assign(memory, { js: Math.round(usedSize / 1e6), lists: Math.round((backingStorageSize ?? 0) / 1e6) }); if (memory.gl) errors.push(`WebGL error ${memory.gl}`);
    return { build: build.name, round, start, ways, memory, clocks, errors };
  } finally { watch?.kill(); server.close(); await browser?.close(); }
}

const mean = (v) => v.reduce((a, b) => a + b, 0) / (v.length || 1), at = (list, q) => { const v = [...list].sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(v.length * q))] ?? 0; };
const FACTS = { fps: 1, 'median ms': 0, 'p99 ms': 0, 'p99.9 ms': 0, 'slowest ms': 0, 'over 33 ms': 0, 'over 50 ms': 0, 'over 100 ms': 0, 'within 1/60 s %': 1, 'script ms': 0, 'rest ms': 0, 'card ms': 0, draws: 0, 'k triangles': 0 };
const digest = (rows) => { const ms = rows.map((r) => r[0]), card = rows.map((r) => r[6]).filter((v) => v !== null); return { fps: 1000 / mean(ms), 'median ms': at(ms, 0.5), 'p99 ms': at(ms, 0.99), 'p99.9 ms': at(ms, 0.999), 'slowest ms': Math.max(...ms), 'over 33 ms': ms.filter((v) => v > 33.4).length, 'over 50 ms': ms.filter((v) => v > 50).length, 'over 100 ms': ms.filter((v) => v > 100).length,
  'within 1/60 s %': 100 * ms.filter((v) => v <= 16.7).length / ms.length, 'script ms': mean(rows.map((r) => r[1])), 'rest ms': mean(rows.map((r) => r[0] - r[1])), 'card ms': at(card, 0.5), draws: mean(rows.map((r) => r[4])), 'k triangles': mean(rows.map((r) => r[5])) / 1000 }; };
const rowsOf = (r, way, from = 0, to = 1e9) => (r.ways[way] || []).flatMap((w) => w.rows.slice(Math.round(from / STEP), Math.round(to / STEP)));

// ---------------------------------------------------------------- ride
const runs = [], told = new Set(), warn = (t) => { if (!told.has(t)) { told.add(t); console.log('WARNING', t); } };
const smi = (...a) => { try { console.log(execFileSync('nvidia-smi', a, { encoding: 'utf8' }).split(/\r?\n/)[0]); } catch (e) { warn(`nvidia-smi ${a.join(' ')}: ${e.message.split('\n')[0]}`); } }, free = () => { if (env.CLOCK) { smi('-rgc'); smi('-rmc'); } };
const data = builds.map((b) => dataOf(b.dir)); if (new Set(data).size > 1) warn(`the data of the town differ: ${builds.map((b, i) => `${b.name} ${data[i]}`).join(', ')}`);
process.on('SIGINT', () => { free(); process.exit(1); });
try {
  if (env.CLOCK) { const [core, memory] = env.CLOCK.split(','); smi('-lmc', `${memory},${memory}`); smi('-lgc', `${core},${core}`); }
  let route = null;
  for (let round = 1; round <= rounds; round++) for (const b of round % 2 ? builds : [...builds].reverse()) {
    const r = await run(b, round), all = Object.keys(WAYS).flatMap((w) => rowsOf(r, w)), here = all.map((q) => [q[2], q[3]]), { sizes } = { sizes: [...new Set(Object.values(r.ways).flat().map((w) => w.size))].join() };
    // The same places for all, or the comparison means nothing
    route ??= { here, sizes };
    if (here.length !== route.here.length || here.some(([x, z], i) => Math.hypot(x - route.here[i][0], z - route.here[i][1]) > 0.01)) { console.log(`REJECTED ${b.name} round ${round}: it left the route`); process.exitCode = 1; continue; }
    if (sizes !== route.sizes) warn(`the pictures differ in size: ${route.sizes} and ${sizes}`);
    r.data = data[builds.indexOf(b)]; runs.push(r); writeFileSync(`${out}/bench.json`, JSON.stringify(runs));
    const d = digest(all), c = r.clocks.length ? `, clock ${Math.min(...r.clocks.map((q) => q[0]))}-${Math.max(...r.clocks.map((q) => q[0]))} MHz` : '';
    console.log(`round ${round} ${b.name.padEnd(8)} ${d.fps.toFixed(1)} fps, p99 ${d['p99 ms'].toFixed(1)}, slowest ${d['slowest ms'].toFixed(0)} ms, script ${d['script ms'].toFixed(2)}, card ${d['card ms'].toFixed(2)} ms, start ${r.start.toFixed(1)} s, JS ${r.memory.js} MB, lists ${r.memory.lists} MB, ${sizes}${c}${r.errors.length ? ` ERRORS ${[...new Set(r.errors)].slice(0, 3).join('; ')}` : ''}`);
    if (r.errors.length) process.exitCode = 1;
  }
} finally { free(); }

// ---------------------------------------------------------------- compare
const say = (name, f, more, digits = 2) => { const [a, ...rest] = builds.map((b) => runs.filter((r) => r.build === b.name).map(f)); for (const [i, v] of rest.entries()) {
  if (!a.length || !v.length) continue;
  const up = Math.min(...v) > Math.max(...a), down = Math.max(...v) < Math.min(...a), change = mean(a) ? `${((mean(v) / mean(a) - 1) * 100).toFixed(1)} %` : '', word = a.length < 2 ? 'one round' : up || down ? (Math.min(a.length, v.length) < 3 ? 'leans ' : '') + (up === !!more ? 'better' : 'worse') : 'noise';
  console.log(`  ${name.padEnd(17)}${rest.length > 1 ? builds[i + 1].name.padEnd(8) : ''} ${mean(a).toFixed(digits).padStart(9)} -> ${mean(v).toFixed(digits).padStart(9)} ${change.padStart(9)}  ${word.padEnd(12)} ${a.map((q, k) => (v[k] === undefined ? '' : `${v[k] - q >= 0 ? '+' : ''}${(v[k] - q).toFixed(digits)}`)).join(' ')}`);
} };
for (const [name, f] of [['whole ride', (r) => digest(Object.keys(WAYS).flatMap((w) => rowsOf(r, w)))], ...PARTS.map(([n, w, a, b]) => [n, (r) => digest(rowsOf(r, w, a, b))])]) { console.log(`\n${name}`); const kept = new Map(runs.map((r) => [r, f(r)])); for (const [k, more] of Object.entries(FACTS)) say(k, (r) => kept.get(r)[k], more); }
console.log('\nbeside the ride'); say('start s', (r) => r.start); say('JS MB', (r) => r.memory.js, 0, 0); say('lists MB', (r) => r.memory.lists, 0, 0);
// Which places are slower in every round of a build, against the other
const spots = (b) => Object.keys(WAYS).flatMap((w) => { const own = runs.filter((r) => r.build === b.name).map((r) => rowsOf(r, w)); return Array.from({ length: Math.floor((own[0]?.length ?? 0) / 25) }, (_, i) => ({ w, i, at: own[0][i * 25].slice(2, 4), ms: own.map((q) => mean(q.slice(i * 25, i * 25 + 25).map((v) => v[0]))) })); });
const first = spots(builds[0]);
for (const b of builds.slice(1)) { const rows = spots(b).map((q, i) => ({ ...q, was: first[i].ms, by: mean(q.ms) - mean(first[i].ms) })).filter((q) => Math.min(...q.ms) > Math.max(...q.was)).sort((p, q) => q.by - p.by).slice(0, 5); console.log(`\nplaces of 5 m where ${b.name} is slower in every round: ${rows.map((q) => `${q.w} ${q.i * 5} m (${q.at.map(Math.round)}) +${q.by.toFixed(1)} ms`).join('; ') || 'none'}`); }
for (const b of builds) console.log(`slowest of ${b.name}: ${runs.filter((r) => r.build === b.name).flatMap((r) => Object.keys(WAYS).flatMap((w) => rowsOf(r, w).map((q) => [q[0], q[1], w, q[2], q[3], r.round]))).sort((p, q) => q[0] - p[0]).slice(0, 5).map(([ms, js, w, x, z, n]) => `${ms.toFixed(0)} ms (script ${js.toFixed(0)}) ${w} ${x.toFixed(0)},${z.toFixed(0)} round ${n}`).join('; ')}`);
process.exit();
