// node scripts/checks/ride_check.mjs : rides a fixed way through the main streets and prints frames a second, the worst frames with their place,
// draw calls and triangles; then the same standing at six places. Needs `npm run dev`. PORT (5199) picks the server, SPEED (6) the metres a second.
// Times only count on a quiet machine: the load is printed too. Draw calls and triangles can be compared at any time.
import { loadavg } from 'node:os';
import puppeteer from 'puppeteer-core';

const WAYS = {
  'Rambla Nova': [[-420, -88], [-204, 56], [-104, 122], [60, 230], [146, 288]],
  'Plaça de la Font': [[88, -58], [-20, -112]],
  'Carrer Major': [[205, -112], [228, -154], [254, -196], [270, -222]],
  'Merceria': [[262, -205], [272, -200], [300, -184]],
};
const PLACES = { rambla1: [-204, 56, -104, 122], rambla2: [-240, 20, -140, 86], font: [88, -58, -20, -112], major: [254, -196, 228, -154], merceria: [272, -200, 300, -184], cathedral: [279, -226, 292, -250] };
const port = process.env.PORT || 5199, speed = +(process.env.SPEED || 6), errors = new Set(), load = () => loadavg()[0].toFixed(1);
const browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--disable-frame-rate-limit', '--disable-gpu-vsync', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] || [])] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.add(e.message.slice(0, 200)));
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  const begin = Date.now();
  page.on('console', m => { if (m.type() === 'error' && /shader/i.test(m.text())) errors.add(m.text()); });
  await page.goto(`http://localhost:${port}/?bike&plaza&aa=${process.env.AA || 'msaa'}&lod=${process.env.LOD || 'cpu'}#skip`);
  await page.waitForFunction('window.game', { timeout: 240000 });
  console.log(`starts in ${((Date.now() - begin) / 1000).toFixed(1)} s; load of the machine ${load()}`);
  console.log('GPU:', await page.evaluate(() => {
    const gl = game.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  }));
  const show = (name, r) => console.log(`${name.padEnd(18)} ${String(r.fps).padStart(4)} fps, slowest 1 % ${String(r.low).padStart(3)} fps, over 33 ms ${String(r.long).padStart(3)} of ${r.frames}, draws ${r.draws} (most ${r.most}), ${r.tri} M triangles (most ${r.top}), ${r.size}, ${r.switches} resizes`);
  await page.evaluate(() => {
    /** Runs `each(seconds)` every frame until it says false; what the frames took. */
    window.measure = (each) => new Promise((done) => {
      const { budget, target } = game.finisher, initial = budget?.changes ?? 0;
      const rows = []; let start = 0, last = 0;
      const step = () => {
        const t = performance.now(); if (!start) start = last = t; else { const { calls, triangles } = game.finisher.seen; rows.push([t - last, game.me.x, game.me.z, calls, triangles]); last = t; }
        if (each((t - start) / 1000)) return requestAnimationFrame(step);
        const by = (i) => rows.map((r) => r[i]).sort((a, b) => a - b), at = (v, s) => v[Math.min(v.length - 1, Math.floor(v.length * s))], ms = by(0), calls = by(3), tri = by(4);
        done({ size: `${target.width}x${target.height}`, switches: (budget?.changes ?? 0) - initial,
          frames: rows.length, fps: Math.round(1000 / at(ms, 0.5)), low: Math.round(1000 / at(ms, 0.99)), long: ms.filter((v) => v > 33).length, draws: at(calls, 0.5), most: calls.at(-1), tri: (at(tri, 0.5) / 1e6).toFixed(2), top: (tri.at(-1) / 1e6).toFixed(2), worst: [...rows].sort((a, b) => b[0] - a[0]).slice(0, 5) });
      };
      requestAnimationFrame(step);
    });
  });
  const worst = [];
  for (const [name, way] of Object.entries(WAYS)) {
    const r = await page.evaluate(async (way, speed) => {
      const legs = way.slice(1).map((b, i) => ({ a: way[i], b, l: Math.hypot(b[0] - way[i][0], b[1] - way[i][1]) })), whole = legs.reduce((s, q) => s + q.l, 0);
      const stand = (d) => { let q = legs[0]; for (q of legs) { if (d <= q.l) break; if (q !== legs.at(-1)) d -= q.l; } const k = Math.min(1, d / q.l), v = [q.b[0] - q.a[0], q.b[1] - q.a[1]]; game.put(q.a[0] + v[0] * k, q.a[1] + v[1] * k, Math.atan2(-v[0], -v[1])); };
      stand(0); await new Promise((f) => setTimeout(f, 5000));
      return measure((t) => { stand(Math.min(whole, t * speed)); return t * speed < whole; });
    }, way, speed);
    show(name, r); worst.push(...r.worst.map((w) => [...w, name]));
  }
  console.log('worst frames:'); for (const [ms, x, z, calls, tri, name] of worst.sort((a, b) => b[0] - a[0]).slice(0, 10)) console.log(`  ${ms.toFixed(0).padStart(4)} ms at ${x.toFixed(0)}, ${z.toFixed(0)} (${name}), ${calls} draws, ${(tri / 1e6).toFixed(2)} M triangles`);
  console.log('standing:');
  for (const [name, at] of Object.entries(PLACES)) {
    const r = await page.evaluate(async ([x, z, tx, tz]) => { game.put(x, z, Math.atan2(x - tx, z - tz)); await new Promise((f) => setTimeout(f, 8000)); return measure((t) => t < 4); }, at);
    show(name, r);
  }
  console.log(`load of the machine at the end ${load()}`); if (errors.size) console.log('errors', [...errors]);
} finally { await browser.close(); }
process.exit(errors.size ? 1 : 0);
