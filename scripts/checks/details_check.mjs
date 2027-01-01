// Small things of the screen in the running game: X opens and closes the panel, fps without the tools, a tick for a choice in the menus. PORT (5199) picks the server.
// usage: node scripts/checks/details_check.mjs [OUTDIR]
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); }, wait = (s) => new Promise((f) => setTimeout(f, s * 1000));
try {
  for (const view of [{ width: 1280, height: 720 }, { width: 844, height: 390, hasTouch: true, isMobile: true }, { width: 390, height: 844, hasTouch: true, isMobile: true }]) {
    const context = await browser.createBrowserContext(), page = await context.newPage(), small = view.hasTouch, name = `${view.width}×${view.height}`; page.on('pageerror', (e) => check('no error', false, e.message.slice(0, 300)));
    await page.setViewport(view);
    // A tick is told by the pitch it begins with: src/audio/click.js
    await page.evaluateOnNewDocument(() => { window.ticks = 0; const set = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, ...a) { if (v === 1500) window.ticks++; return set.call(this, v, ...a); }; });
    const load = async () => { await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&play=new&at=-309,-283`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3); };
    await load();
    const box = (key) => page.evaluateHandle((key) => [...document.querySelectorAll('#pause .page label')].find((l) => l.querySelector('input[type=checkbox]') && l.textContent === key)?.querySelector('input'), key), fps = () => page.evaluate(() => { const e = document.querySelector('#fps'); return { seen: e.checkVisibility(), text: e.textContent }; }), ticks = () => page.evaluate(() => window.ticks);
    check(`${name}: no fps at first`, !(await fps()).seen);
    await page.mouse.click(view.width / 2, view.height / 2); await page.evaluate(() => game.play.menu('options')); await wait(0.5);
    const at = await ticks(), tick = await box('Mostra els fps'); check(`${name}: fps in the options, without the tools`, !!(await tick.asElement())); await tick.asElement().evaluate((e) => e.scrollIntoView()); if (small) await tick.asElement().tap(); else await tick.asElement().click(); await wait(0.3); check(`${name}: one tick for a choice`, await ticks() === at + 1, await ticks() - at);
    if (!small) { await page.focus('#pause .page input[type=checkbox]'); await wait(0.1); await page.keyboard.press('Space'); await wait(0.2); await page.keyboard.press('Space'); await wait(0.2); check('by key too', await ticks() === at + 3, await ticks() - at);
      const t = await ticks(); await page.click('#tabs button'); await wait(0.2); await page.evaluate(() => game.play.menu('options')); await wait(0.2); await page.focus('#pause input[type=range]'); await page.keyboard.press('ArrowRight'); await wait(0.2); check('tabs and sliders are silent', await ticks() === t, await ticks() - t);
      await page.keyboard.press('ArrowLeft'); const off = await box('So en triar als menús'); await off.asElement().click(); await wait(0.2); const u = await ticks(); await (await box('Subtítols')).asElement().click(); await wait(0.2); await (await box('Subtítols')).asElement().click(); await wait(0.2); check('turned off it is silent', await ticks() === u, await ticks() - u); }
    await page.evaluate(() => document.querySelector('#pause').close()); await wait(2); let f = await fps(); check(`${name}: a number`, f.seen && Number(f.text) > 0, f.text);
    const over = await page.evaluate(() => { const r = document.querySelector('#fps').getBoundingClientRect(); return [...document.querySelectorAll('#radar, #way, #vitals, #stars, #location, #goal, #job, #wallet, #speed, #dash, #use, #pages, #touch button, #stick, #note, #mobile, #told:not(.big)')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom; }).map((e) => e.id || e.className || e.dataset.on).join(' '); }); check(`${name}: covers nothing`, !over, over);
    if (out) await page.screenshot({ path: `${out}/fps_${view.width}.png` });
    check(`${name}: the panel was not fetched`, await page.evaluate(() => !performance.getEntriesByType('resource').some((r) => /engine\/debug/.test(r.name))));
    await load(); await wait(2); f = await fps(); check(`${name}: remembered`, f.seen && Number(f.text) > 0, f.text);
    if (!small) {
      await page.evaluate(() => game.play.menu('options')); await wait(0.3); await (await box('Eines per treballar en la ciutat')).asElement().click(); await page.evaluate(() => document.querySelector('#pause').close()); await wait(0.5);
      const views = []; for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyX'); await wait(i ? 0.3 : 2); views.push(await page.evaluate(async () => { const d = await game.debugging(); return d.open ? d.view : '-'; })); } check('X goes round and closes', views.join(' ') === 'wire xray density overdraw - wire', views.join(' '));
      await page.evaluate(() => game.play.menu('options')); await wait(0.3); await (await box('Eines per treballar en la ciutat')).asElement().click(); await wait(0.3); check('without the tools the panel closes', await page.evaluate(async () => { const d = await game.debugging(); return !d.open && d.view === 'normal'; }));
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log(bad ? `${bad} bad` : 'all well'); process.exit(bad ? 1 : 0);
