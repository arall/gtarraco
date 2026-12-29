// The main menu: first visit, options, flight down, Escape, back to it, a new game, a second visit, a telephone. Pictures into OUTDIR.
// usage: node scripts/checks/title_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), press = async (k) => { await page.keyboard.press(k); await wait(0.5); };
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 });
  const load = async () => { await page.goto(`http://localhost:${process.env.PORT || 5199}/`, { waitUntil: 'domcontentloaded' }); await wait(2); await shot('0_loading'); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(2); };
  const now = () => page.evaluate(() => ({ title: !document.querySelector('#title').hidden, paused: game.play.paused, began: game.play.began, height: game.camera.position.y - game.me.y, time: game.trains.time, x: game.me.x, z: game.me.z, cash: game.play.state.cash, focus: document.activeElement.textContent, lines: [...document.querySelectorAll('#title button')].map((b) => b.textContent) }));
  const click = async (words, where = '#title') => { check(`button ${words}`, await page.evaluate((w, where) => { const b = [...document.querySelectorAll(`${where} button`)].find((e) => e.textContent.startsWith(w)); b?.click(); return !!b; }, words, where)); await wait(0.5); };

  /** The flight lasts longer where frames are slow. */
  const down = () => page.waitForFunction('game.camera.position.y - game.me.y < 5', { timeout: 60000 }).then(() => wait(0.5), () => {});
  await load(); let s = await now(); await shot('1_title');
  check('first visit', s.title && s.lines[0] === 'Juga' && s.lines.length === 4 && s.height > 300, `${s.lines} ${s.height}`); check('the map is behind it', await page.evaluate(() => document.querySelector('body > #atlas')?.hidden === false && document.querySelector('#land').width > 600)); check('the first line has the focus', s.focus === 'Juga', s.focus);
  await press('KeyW'); await press('KeyM'); await press('Escape'); await wait(1); const later = await now(); check('the town lives, the player waits', later.title && !later.paused && !later.began && later.time > s.time && later.height > 300);
  await press('ArrowDown'); check('arrows', (await now()).focus === 'Opcions'); await press('Enter'); await shot('2_options'); check('options', (await now()).paused); await press('Escape'); s = await now(); check('back in the main menu', s.title && !s.paused && s.focus === 'Opcions', s.focus);
  await click('Crèdits'); await shot('3_credits'); await press('Escape');
  await click('Juga'); s = await now(); check('the flight begins', !s.title && s.height > 20); await down(); s = await now(); await shot('4_street'); check('down in the street', s.height < 5 && s.began, s.height);

  await press('Escape'); await shot('5_pause'); check('Escape opens the menu', (await now()).paused); check('the map went along', await page.evaluate(() => !!document.querySelector('#pause > #atlas:not([hidden])'))); await press('Escape'); check('Escape shuts it', !(await now()).paused);
  await press('Escape'); await page.click('#pause [data-tab=options]'); await press('Escape'); check('Escape shuts it after a click too', !(await now()).paused);
  await page.evaluate(() => { game.play.state.cash = 77; game.go(0); }); await wait(1); await press('Escape'); await click('Menú principal', '#pause'); s = await now(); await shot('6_title_again'); check('with its map', await page.evaluate(() => document.querySelector('body > #atlas')?.hidden === false));
  check('back to the main menu', s.title && !s.paused && s.lines[0].startsWith('Continua') && s.focus.startsWith('Continua'), s.focus); await wait(1); check('the town stands still', (await now()).time === s.time);
  await press('Enter'); s = await now(); check('goes on at once', !s.title && s.height < 5 && s.cash === 77); await wait(1);

  await load(); s = await now(); await shot('7_second_visit'); check('second visit', s.lines[0].startsWith('Continua') && s.cash === 77, s.lines);
  await click('Partida nova'); s = await now(); check('asks first', s.title && s.cash === 77 && s.focus.startsWith('Segur'), s.focus); await shot('8_sure'); await click('Segur?'); await down(); s = await now(); check('a new game', !s.title && s.cash === 20 && s.height < 5, `${s.cash} ${s.height}`);
  await page.setViewport({ width: 390, height: 844 }); await press('Escape'); await click('Menú principal', '#pause'); await shot('9_phone');
  await page.setViewport({ width: 844, height: 390 }); await wait(0.5); await shot('10_phone_wide');
} finally { await browser.close(); }
console.log(bad ? `${bad} bad` : 'all well'); process.exitCode = bad ? 1 : 0;
