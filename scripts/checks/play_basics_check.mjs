// Goes through what surrounds the missions: bars, clock, bank, shops, bag, map, saved games, dashboard, hospital. Pictures into OUTDIR.
// usage: node scripts/checks/play_basics_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), press = (k) => page.keyboard.press(k);
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); }); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
  await page.setViewport({ width: 1280, height: 720 });
  const load = async (query) => { await page.goto(`http://localhost:${process.env.PORT || 5199}/${query}#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3); };
  const text = (s) => page.$eval(s, (e) => e.textContent), state = () => page.evaluate(() => structuredClone(game.play.state.kept));
  const stand = async (kind) => { for (let i = 0; i < 2; i++) { await page.evaluate((kind) => { const me = game.me, p = [...game.play.places.values()].filter((q) => q.kind === kind).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; game.put(...(p.door ?? [p.x, p.z]), 0); }, kind); await wait(1.5); } };
  const click = (words) => page.evaluate((w) => { const b = [...document.querySelectorAll('#pause button')].find((e) => e.textContent.trim() === w && !e.disabled); b?.click(); return !!b; }, words);

  await load('?at=-309,-283,-303,-279&r=260&play=new');
  check('clock and money', /Dia 1 · \d\d:\d\d/.test(await text('#wallet')) && (await text('#wallet')).includes('20,00'), await text('#wallet')); check('way to the mission', /\d+ m/.test(await text('#goal')), await text('#goal')); await shot('1_street');

  await stand('bank'); check('cash machine', (await text('#use')).includes('Caixer'), await text('#use')); await press('KeyE'); await wait(0.4); await shot('2_bank');
  const stood = await page.evaluate(() => game.trains.time); await wait(1); check('the town waits', stood === await page.evaluate(() => game.trains.time));
  await page.click('#pause [data-sum="10"]'); let s = await state(); check('paid in', s.cash === 10 && s.bank === 160, `${s.cash} ${s.bank}`);
  await page.click('#pause [data-sum="-50"]'); s = await state(); check('taken out', s.cash === 60 && s.bank === 110, `${s.cash} ${s.bank}`); await press('Escape'); await wait(0.4); check('window shut', !(await page.evaluate(() => game.play.paused)));

  await stand('bakery'); await press('KeyE'); await wait(0.4); await page.click('#pause [data-item=croissant]'); s = await state(); check('bought', s.bag.croissant === 1 && s.cash === 58.6 && (await text('#wallet')).includes('58,60'), JSON.stringify(s.bag)); await shot('3_bakery'); await press('Escape'); await wait(0.3);
  await page.evaluate(() => { game.play.state.health = 0.5; }); await press('KeyI'); await wait(0.3); await shot('4_bag'); check('eaten', await click("Pren-t'ho")); s = await state(); check('health is back', Math.abs(s.health - 0.6) < 0.02 && !s.bag.croissant, s.health); await press('Escape'); await wait(0.3);

  await press('KeyJ'); await wait(0.3); check('list of missions', (await text('#pause')).includes('La mida')); await shot('5_missions');
  await click('Partides'); await click('Desa'); await shot('6_saves'); check('slot kept', await page.evaluate(() => JSON.parse(localStorage['gtarraco.slot.1']).cash === 58.6));
  await page.evaluate(() => { game.play.state.cash = 1; }); await click('Carrega'); await click('Segur?'); await wait(0.5); s = await state(); check('slot loaded', s.cash === 58.6, s.cash);
  await press('Escape'); await wait(0.3); check('Escape opens the menu', await page.evaluate(() => game.play.paused)); await click('Opcions'); await shot('7_options'); await press('Escape'); await wait(0.3); check('Escape opens and shuts', !(await page.evaluate(() => game.play.paused)));

  await press('KeyM'); await wait(0.5); await shot('8_map'); await page.mouse.click(760, 420); await wait(0.3); check('a spot has a name', (await text('#atlas section strong')).length > 2, await text('#atlas section strong')); await shot('9_spot');
  const spot = await text('#atlas section strong'); await page.evaluate(() => { document.querySelectorAll('#atlas section button')[0].click(); }); await press('Escape'); await wait(0.6); check('destination marked', (await text('#goal')).includes(spot), await text('#goal'));

  const car = await page.evaluate(() => { const { me, cars } = game, c = cars.all.toSorted((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; game.put(c.x + 1.8 * Math.cos(c.yaw), c.z - 1.8 * Math.sin(c.yaw), c.yaw); game.change(); return game.me.mode; });
  await page.waitForFunction('game.driving', { timeout: 60000 }); await page.keyboard.down('KeyW'); await wait(1.5); await shot('10_car'); check('dashboard', car === 'car' && parseInt(await text('#speed')) > 0 && (await text('#dash')).length > 3, await text('#dash')); await page.keyboard.up('KeyW');
  await page.evaluate(() => { game.car.hurt = 200; }); await wait(0.5); check('a wreck says so', (await text('#dash')).includes('motor'), await text('#dash')); await shot('11_wreck');

  await page.evaluate(() => { const { me, play, bike } = game, p = [...play.places.values()].find((q) => q.id === 'casa_boada'), [x, z] = p.door; game.settle(x, z, Math.atan2(x - p.x, z - p.z)); me.mode = 'bike'; me.v = 15; play.state.health = 1; });
  await wait(1); s = await state(); check('a wall hurts on the bike', s.health < 0.95 && s.health > 0.3, s.health);

  const before = await state(); await page.evaluate(() => { game.play.hurt(2); }); await wait(4); s = await state(); await shot('12_hospital');
  check('wakes in hospital', s.health === 1 && s.day === before.day + 1 && s.bank === before.bank - 60 && await page.evaluate(() => game.me.mode === 'foot'), `day ${s.day}, bank ${s.bank}, ${await text('#wallet')}`);

  // The whole town, twice: one goes on where one was.
  await load(''); await page.evaluate(() => { game.go(6); }); await wait(12); const at = await page.evaluate(() => [game.me.x, game.me.z]);
  await load(''); const now = await page.evaluate(() => [game.me.x, game.me.z]); s = await state(); check('goes on where it was', Math.hypot(at[0] - now[0], at[1] - now[1]) < 2 && s.cash === before.cash, `${at} ${now}`); await shot('13_again');
  await page.setViewport({ width: 390, height: 844 }); await wait(1); await shot('14_phone'); await press('KeyM'); await wait(0.5); await shot('15_phone_map');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
