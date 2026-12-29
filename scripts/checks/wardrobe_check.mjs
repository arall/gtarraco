// Buy clothes, change at home and check recognition. PORT=5199 node scripts/checks/wardrobe_check.mjs OUTDIR
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2]; mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => { window.WebSocket = class { addEventListener() {} }; });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 });
  await page.evaluate(() => game.go(1));
  const visit = async (kind) => {
    await page.evaluate((kind) => { const p = [...game.play.places.values()].find((p) => p.kind === kind); game.put(p.x, p.z, 0); }, kind);
    await page.waitForFunction((kind) => [...game.play.places.values()].find((p) => p.kind === kind).door, {}, kind);
    await page.evaluate((kind) => game.put(...[...game.play.places.values()].find((p) => p.kind === kind).door, 0), kind);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.waitForFunction((kind) => game.me.mode === 'foot' && document.querySelector('#use').textContent.includes([...game.play.places.values()].find((p) => p.kind === kind).name) && game.play.use(), {}, kind);
    await page.waitForSelector('#pause[open] [data-slot=top]');
    await page.screenshot({ path: `${out}/${kind}.png` });
  };
  await visit('corner_shop');
  await page.select('[data-slot=top]', 'red'); await page.click('[data-outfit=red]');
  assert.deepEqual(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('gtarraco.play')); return [s.wearing.top, s.bank, s.outfits.includes('red')]; }), ['red', 120, true]);
  for (const [slot, item] of Object.entries({ hat: 'cap', eyes: 'shades', low: 'bermuda', shoes: 'sport' })) {
    await page.select(`[data-slot=${slot}]`, item); await page.click(`[data-outfit=${item}]`);
  }
  await page.evaluate(() => { document.querySelector('#pause').close(); game.play.police.clear(); });
  await visit('home');
  assert.ok(await page.$('#pause [data-do=night]'));
  assert.deepEqual(await page.evaluate(() => {
    const p = game.play.police; p.known = { person: true, look: 'bike' }; p.seen = true;
    const wear = (name) => { const s = document.querySelector('[data-slot=top]'); s.value = name; s.onchange(); document.querySelector(`[data-outfit=${name}]`).click(); };
    wear('black'); const seen = p.known.person; p.seen = false;
    wear('red'); const vehicle = p.known.look;
    p.known = { person: true, look: null }; wear('blue');
    return [seen, vehicle, p.known.person, p.matches(1), game.play.state.bank];
  }), [true, 'bike', false, false, 70]);
  console.log('ok wardrobe');
} finally { await browser.close(); }
