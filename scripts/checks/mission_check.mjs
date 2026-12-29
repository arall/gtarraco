// Plays the mission of Casa Boada from beginning to end, with the wrong bread first. Pictures into OUTDIR.
// usage: node scripts/checks/mission_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), press = (k) => page.keyboard.press(k);
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); }); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?at=-309,-283,-303,-279&play=new#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  const state = () => page.evaluate(() => ({ cash: game.play.state.cash, bag: { ...game.play.state.bag }, step: game.play.state.step.pa_boada || 0, done: [...game.play.state.done], stamina: game.play.state.stamina, inside: game.play.inside })), text = (s) => page.$eval(s, (e) => e.textContent);
  const stand = async (id) => { await page.evaluate((id) => { const p = game.play.places.get(id), [x, z] = p.door; if (game.me.mode !== 'foot') game.change(); game.put(x, z, Math.atan2(-(p.x - x), -(p.z - z))); }, id); await wait(1.5); };
  const over = () => page.waitForFunction(() => !game.play.inside && document.querySelector('#curtain').style.opacity === '0', { timeout: 90000 });
  await shot('0_street'); await stand('casa_boada'); await shot('1_door'); check('can go in', (await text('#use')).includes('Casa Boada'), await text('#use'));
  await press('KeyE'); await page.waitForFunction('game.play.inside'); const seen = new Set(), n = {};
  for (let t = 0; t < 200 && (await state()).inside; t++) { const w = await text('#words'); if (w && !seen.has(w)) { seen.add(w); await wait(0.7); await shot(`2_intro_${String(seen.size).padStart(2, '0')}`); } await wait(0.15); }
  await over(); let s = await state(); check('first scene', seen.size === 11 && s.step === 1 && s.cash === 30, `${seen.size} lines, ${s.cash} €`);
  await page.evaluate(() => { const p = game.play.places.get('condis_7775'); game.put(p.x - 9, p.z - 6, 0); }); await wait(1); 
  const buy = async (item, name) => { await page.evaluate(() => { const p = game.play.places.get('bonarea_7621'); game.put(p.x, p.z, 0); }); await wait(4); await page.evaluate(() => { const p = game.play.places.get('bonarea_7621'); if (p.door) game.put(...p.door, 0); }); await wait(1.5); await shot(`${name}_shop_street`); check('at the shop', (await text('#use')).includes('Bon'), await text('#use')); await press('KeyE'); await page.waitForSelector('#shelf button'); await wait(1.2); await shot(`${name}_shop`); await page.click(`#shelf [data-item=${item}]`); await over(); };
  await buy('panet', '3'); s = await state(); check('bread bought', s.step === 2 && s.bag.panet === 1, JSON.stringify(s));
  await stand('casa_boada'); await press('KeyE'); await page.waitForFunction('game.play.inside'); await wait(2); await shot('4_wrong'); await press('Enter'); await over(); s = await state(); check('sent back', s.step === 1 && !s.bag.panet, JSON.stringify(s));
  await page.evaluate(() => { game.play.state.stamina = 0.1; }); await buy('barra', '5'); await stand('casa_boada'); await press('KeyE'); await page.waitForFunction('game.play.inside'); seen.clear();
  for (let t = 0; t < 200 && (await state()).inside; t++) { const w = await text('#words'); if (w && !seen.has(w)) { seen.add(w); await wait(0.7); await shot(`6_final_${seen.size}`); } await wait(0.15); }
  await over(); s = await state(); check('mission done', s.done.includes('pa_boada') && s.stamina > 0.95, JSON.stringify(s)); await shot('7_done');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
