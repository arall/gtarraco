// node scripts/checks/panel_check.mjs [OUTDIR] — the panel (P) in the running game: passes timed one at a time, nothing left behind, and a browser without the timer. PORT (5199) picks the server.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=metal'] }), wait = (s) => new Promise((f) => setTimeout(f, s * 1000));
try {
  for (const timed of [true, false]) {
    const page = await browser.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    await page.setViewport({ width: 1440, height: 900 });
    await page.evaluateOnNewDocument((timed) => {
      const P = WebGL2RenderingContext.prototype, { getExtension, beginQuery, endQuery } = P, q = window.queries = { open: 0, begun: 0, nested: 0, loose: 0 };
      if (!timed) P.getExtension = function (n) { return n === 'EXT_disjoint_timer_query_webgl2' ? null : getExtension.call(this, n); };
      P.beginQuery = function (...a) { if (q.open) q.nested++; q.open++; q.begun++; return beginQuery.apply(this, a); }; P.endQuery = function (...a) { if (!q.open) q.loose++; q.open--; return endQuery.apply(this, a); };
    }, timed);
    await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza&at=rambla#skip`); await page.waitForFunction('window.game', { timeout: 300000 });
    const own = await page.evaluate(() => [game.renderer.render, game.renderer.renderBufferDirect].map((f) => (window.kept ??= []).push(f)) && Object.hasOwn(game.relief, 'blur'));
    await page.evaluate(async () => { (await game.debugging()).toggle(); });
    // Ride a little: only so are the shadows of the town and the reflections drawn again
    await page.evaluate(() => new Promise((done) => { let n = 0; const step = () => { game.put(-204 + n * 0.15, 56 + n * 0.1, -2.15); if (n++ < 900) requestAnimationFrame(step); else done(); }; step(); })); await wait(1.5);
    const told = await page.evaluate(async () => ({ report: (await game.debugging()).report(), line: document.querySelector('#debug .facts').textContent.split('\n')[2], q: { ...queries } }));
    if (out) await page.screenshot({ path: `${out}/panel_${timed ? 'timed' : 'untimed'}.png` });
    console.log(timed ? 'timed:  ' : 'untimed:', told.line, JSON.stringify(told.q));
    const { passes, gpu } = told.report; assert.equal(told.q.nested, 0); assert.equal(told.q.loose, 0);
    if (timed) {
      for (const [k, { ms }] of Object.entries(passes)) assert.ok(ms > 0, `${k} was not timed`);
      assert.ok(passes.main.often > 97 && passes.finish.often > 97, 'the picture is drawn every frame'); assert.ok(passes.town.often < 60 && passes.town.often > 0);
      const sum = passes.moving.ms + passes.main.ms + passes.finish.ms; console.log(`whole frame ${gpu.toFixed(2)} ms, its passes ${sum.toFixed(2)} ms`); assert.ok(sum < gpu * 1.35 && sum > gpu * 0.5, 'the passes do not add up');
    } else assert.equal(passes, null);
    const after = await page.evaluate(async (own) => { const d = await game.debugging(); d.toggle(); await new Promise((f) => setTimeout(f, 300)); return { same: [game.renderer.render, game.renderer.renderBufferDirect].every((f, i) => f === kept[i]), blur: Object.hasOwn(game.relief, 'blur') === own, undo: d.undo.length, open: queries.open, held: !!(game.finisher.timer && Object.hasOwn(game.finisher.timer, 'taken')) }; }, own);
    assert.deepEqual(after, { same: true, blur: true, undo: 0, open: 0, held: false }); assert.deepEqual(errors, []); await page.close();
  }
  console.log('all well');
} finally { await browser.close(); }
process.exit(0);
