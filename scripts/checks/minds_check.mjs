// node scripts/checks/minds_check.mjs [OUTDIR] — what those of the street think, in the panel (P) of the running game: words over cars and people, one chosen, the player on foot before a car, nothing left behind. PORT (5199) picks the server.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--mute-audio', ...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=metal'])] }), wait = (s) => new Promise((f) => setTimeout(f, s * 1000));
if (out) mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({ width: 1440, height: 900 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&tools&at=rambla#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3);
  await page.evaluate(async () => { if (game.me.mode !== 'foot') game.change(); const d = window.panel = await game.debugging(); d.toggle(); d.thinks.click(); }); await wait(2);
  const told = await page.evaluate(() => ({ near: panel.minds.near.length, rows: document.querySelectorAll('#debug .minds .row').length, drawn: panel.minds.sheet.getContext('2d').getImageData(0, 0, panel.minds.sheet.width, panel.minds.sheet.height).data.some((v) => v) }));
  console.log(JSON.stringify(told)); assert.ok(told.near > 0 && told.rows > 0 && told.drawn);
  // on foot before the nearest car that drives with road before it, and it is chosen
  const found = await page.evaluate(() => { const { me, traffic } = game, c = traffic.all.filter((o) => o.lane && !o.turn && !o.bus && o.v > 2 && o.lane.line.l - o.s > 30).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (!c) return false; const p = traffic.ahead(c, 14, {}); game.put(p.x, p.z, c.yaw + Math.PI); panel.minds.chosen = window.car = c; return true; }); assert.ok(found, 'no car drives near by');
  for (let n = 0; n < 6; n++) { await wait(3); console.log(await page.evaluate(() => document.querySelector('#debug .minds .chosen')?.textContent ?? 'gone')); if (out && n % 2 === 0) await page.screenshot({ path: `${out}/minds_${n}.png` }); }
  await page.evaluate(() => { panel.minds.chosen = null; panel.minds.show(); });
  await page.$eval('#debug .minds .row', (e) => e.scrollIntoView()); await page.click('#debug .minds .row'); assert.ok(await page.$('#debug .minds .values'), 'a click chooses nobody');
  if (out) await page.screenshot({ path: `${out}/minds_chosen.png` });
  const after = await page.evaluate(() => { panel.toggle(); return { on: panel.minds.on, hidden: panel.minds.sheet.hidden, undo: panel.undo.length }; }); assert.deepEqual(after, { on: false, hidden: true, undo: 0 }); assert.deepEqual(errors, []); console.log('all well');
} finally { await browser.close(); }
process.exit(0);
