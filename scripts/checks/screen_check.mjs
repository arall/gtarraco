// What is on the screen while one plays, with keys and with fingers: jokes of the loading, hints, buttons, places on the map, touch controls. Pictures into OUTDIR.
// usage: node scripts/checks/screen_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function begin(view, query) {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport(view);
  await page.evaluateOnNewDocument(() => { window.jokes = []; addEventListener('DOMContentLoaded', () => { const e = document.querySelector('#loading span'); new MutationObserver(() => { const said = e.textContent.split('…')[0]; if (e.textContent.includes(' s') && jokes.at(-1)?.[0] !== said) jokes.push([said, performance.now()]); }).observe(e, { childList: true, characterData: true, subtree: true }); }); });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/${query}`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3);
  return page;
}
const seen = (page, s) => page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })), s), text = (page, s) => page.$eval(s, (e) => e.textContent);
/** Pairs of things on the screen that lie over each other. */
const clash = (page) => page.evaluate(() => {
  // with the longest that is said on the police radio and in the street at once
  const spoken = document.querySelector('#spoken'), had = spoken.innerHTML; spoken.innerHTML = "<div><em>Central: </em>Central a patrulles, han atropellat un vianant. A la plaça Imperial Tàrraco. L'ambulància ja hi va.</div><div><em>Megàfon · Guàrdia Urbana: </em>Aturi's a la dreta! Ara mateix!</div>";
  const all = [...document.querySelectorAll('#map, #location, #goal, #job, #wallet, #speed, #dash, #use, #hints, #pages, #touch button, #stick, #spoken')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => [e.id || e.dataset.do, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.height), pairs = [];
  for (const [i, [a, p]] of all.entries()) { if (p.left < 0 || p.top < 0 || p.right > innerWidth + 1 || p.bottom > innerHeight + 1) pairs.push(`${a} out of the picture`); for (const [b, q] of all.slice(i + 1)) if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) pairs.push(`${a}/${b}`); }
  spoken.innerHTML = had; return pairs.join(' ');
});
const byCar = (page) => page.evaluate(() => { const { me, cars } = game, c = cars.all.toSorted((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; game.put(c.x + 1.8 * Math.cos(c.yaw), c.z - 1.8 * Math.sin(c.yaw), c.yaw); });
const SPOT = '?at=-309,-283,-303,-279&r=260&play=new';
try {
  let page = await begin({ width: 1280, height: 720 }, SPOT), over;
  check('hints on foot', await seen(page, '#hints')); check('no speed on foot', !(await seen(page, '#speed'))); check('no languages, no credits', !(await seen(page, '#language, #credit'))); over = await clash(page); check('nothing overlaps on foot', !over, over); await page.screenshot({ path: `${out}/1_foot.png` });
  await page.keyboard.press('KeyV'); await wait(0.2); check('sound says so', /0 %/.test(await text(page, '#note')), await text(page, '#note'));
  await page.evaluate(() => game.put(-300, -270, 0)); await page.keyboard.press('KeyB'); await wait(0.6); check('offers the bike', (await text(page, '#use')).includes('bici'), await text(page, '#use')); await page.keyboard.press('KeyE'); await wait(0.6); check('speed by bike', await seen(page, '#speed') && await seen(page, '#hints')); await page.screenshot({ path: `${out}/2_bike.png` }); await page.keyboard.press('KeyE'); await wait(0.4);
  await byCar(page); await page.waitForFunction(() => document.querySelector('#use').textContent.includes('Condueix'), { timeout: 15000 }).catch(() => {}); check('offers the car', (await text(page, '#use')).includes('Condueix'), await text(page, '#use')); await page.evaluate(() => document.querySelector('#use').click()); await page.waitForFunction('game.driving', { timeout: 60000 }); await wait(0.6); over = await clash(page); check('nothing overlaps by car', !over && await page.evaluate(() => game.me.mode === 'car'), over); await page.screenshot({ path: `${out}/3_car.png` });
  await page.keyboard.press('Escape'); await wait(0.3); await page.click('#pause nav button:nth-child(6)'); await wait(0.3); check('page of controls', (await page.$$('#pause .keys section')).length === 6); await page.screenshot({ path: `${out}/4_controls.png` }); await page.keyboard.press('Escape');
  await page.keyboard.press('KeyM'); await wait(0.5); await page.screenshot({ path: `${out}/5_map.png` }); await page.evaluate(() => document.querySelectorAll('#places button')[1].click()); await wait(0.5); check('places on the map', await page.evaluate(() => !document.querySelector('#atlas').open && Math.hypot(game.me.x + 204, game.me.z - 56) < 3));
  await page.browserContext().close();

  const slow = await begin({ width: 1280, height: 720 }, '?play=new'), jokes = await slow.evaluate(() => jokes), gaps = jokes.slice(1).map((j, i) => (j[1] - jokes[i][1]) / 1000); check('jokes can be read', jokes.length > 0 && gaps.every((g) => g > 5), `${jokes.length}, seconds between them: ${gaps.map((g) => g.toFixed(1))}`); await slow.browserContext().close();
  page = await begin({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, SPOT); const cdp = await page.createCDPSession();
  const fingers = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) }), at = (what) => page.$eval(`#touch [data-on~=${what[0]}][data-do=${what[1]}]`, (b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const me = () => page.evaluate(() => ({ x: game.me.x, z: game.me.z, v: game.me.v, mode: game.me.mode, up: game.fly.y, fly: game.fly.on, look: game.me.yaw + game.look.yaw, pitch: game.look.pitch, steer: game.me.steer })), tap = async (what) => { const [x, y] = await at(what); await page.touchscreen.tap(x, y); await wait(0.6); };
  check('touch controls', await seen(page, '#stick') && !(await seen(page, '#hints'))); over = await clash(page); check('nothing overlaps on a telephone', !over, over); check('no key in the words', !/^E ·/.test(await text(page, '#use')), await text(page, '#use')); await page.screenshot({ path: `${out}/6_phone.png` });
  await page.evaluate(() => game.put(-300, -270, 0)); await wait(0.5); let a = await me(); await fingers('touchStart', [90, 700, 1]); await fingers('touchMove', [90, 650, 1]); await wait(1.2); let b = await me(); check('the stick walks', b.v > 1 && b.v < 2 && Math.hypot(a.x - b.x, a.z - b.z) > 0.5, b.v);
  await fingers('touchStart', [90, 650, 1], [300, 420, 2]); await fingers('touchMove', [90, 650, 1], [340, 420, 2]); await wait(0.1); await page.screenshot({ path: `${out}/7_phone_walk.png` }); const c = await me(); check('a second finger looks round', Math.abs(c.look - b.look) + Math.abs(c.pitch - b.pitch) > 0.02 && c.v > 1); await fingers('touchEnd'); await wait(0.8); check('lets go', (await me()).v < 0.1);
  const run = await at(['foot', 'run']); await fingers('touchStart', [90, 700, 1]); await fingers('touchMove', [90, 650, 1]); await fingers('touchStart', [90, 650, 1], [...run, 2]); await wait(1); check('runs', (await me()).v > 4, (await me()).v); await fingers('touchEnd');
  await wait(0.5); await tap(['foot', 'bike']); check('gets on the bike', (await me()).mode === 'bike'); over = await clash(page); check('nothing overlaps by bike', !over, over);
  const top = async (s) => { let v = 0; for (let i = 0; i < s * 10; i++) { v = Math.max(v, Math.abs((await me()).v)); await wait(0.1); } return v; }, gas = await at(['bike', 'up']); await fingers('touchStart', [...gas, 1]); a = await top(1.2); check('pedals', a > 1, a); await fingers('touchStart', [...gas, 1], [90, 700, 2]); await fingers('touchMove', [...gas, 1], [135, 700, 2]); await wait(0.4); check('steers', (await me()).steer < -0.05, (await me()).steer); await page.screenshot({ path: `${out}/8_phone_bike.png` }); await fingers('touchEnd');
  const stop = await at(['bike', 'down']); await fingers('touchStart', [...stop, 1]); await wait(1); await fingers('touchEnd'); await wait(1); await tap(['bike', 'off']); check('gets off', (await me()).mode === 'foot');
  await byCar(page); await wait(0.6); await page.tap('#use'); await page.waitForFunction('game.driving', { timeout: 60000 }); await wait(1); check('into a car', (await me()).mode === 'car'); over = await clash(page); check('nothing overlaps in a car', !over, over); const go = await at(['car', 'up']); await fingers('touchStart', [...go, 1]); a = await top(1.5); check('drives', a > 0.5, a); await page.screenshot({ path: `${out}/9_phone_car.png` }); await fingers('touchEnd');
  await page.evaluate(() => { game.settle(-300, -270, 0); }); await wait(0.5); await tap(['foot', 'fly']); a = await me(); const up = await at(['fly', 'up']); await fingers('touchStart', [...up, 1]); await wait(1); await fingers('touchEnd'); b = await me(); check('flies up', b.fly && b.up > a.up + 3, `${a.up} ${b.up}`); over = await clash(page); check('nothing overlaps in the air', !over, over); await page.screenshot({ path: `${out}/10_phone_fly.png` }); await tap(['fly', 'land']); check('lands', !(await me()).fly);
  await page.tap('#pages'); await wait(0.3); await page.evaluate(() => document.querySelectorAll('#pause nav button')[5].click()); await wait(0.3); await page.screenshot({ path: `${out}/11_phone_controls.png` }); await page.evaluate(() => document.querySelector('#pause .close').click());
  await page.tap('#map'); await wait(0.5); await page.screenshot({ path: `${out}/12_phone_map.png` }); await page.evaluate(() => document.querySelector('#atlas').close());
  await page.setViewport({ width: 844, height: 390, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3); over = await clash(page); check('nothing overlaps on its side', !over, over); await page.screenshot({ path: `${out}/13_phone_wide.png` });
  await byCar(page); await wait(0.6); await page.tap('#use'); await page.waitForFunction('game.driving', { timeout: 60000 }); await wait(1); over = await clash(page); check('nor in a car', !over, over); await page.screenshot({ path: `${out}/14_phone_wide_car.png` });
} finally { await browser.close(); }
console.log(bad ? `${bad} bad` : 'all well'); process.exitCode = bad ? 1 : 0;
