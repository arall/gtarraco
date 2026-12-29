// The sentences of the police radio that need a chase on wheels: a crash, broken things, the bike, speed, the loudspeaker, a closed street, a police car, the helicopter that loses him. And the subtitles.
// usage: node scripts/checks/radio_rare_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), run = (f, ...q) => page.evaluate(f, ...q), until = (f, s = 40) => page.waitForFunction(f, { timeout: s * 1000, polling: 60 }).then(() => true, () => false), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3); await page.mouse.click(640, 300); await wait(1);
  await run(() => { window.all = []; const { said } = game.play.radio, push = said.push; said.push = function (q) { window.all.push({ ...q, shown: null }); return push.call(this, q); }; const box = document.querySelector('#spoken'); window.read = []; new MutationObserver(() => { if (box.textContent) window.read.push(box.innerText); }).observe(box, { childList: true, subtree: true }); game.play.police.caught = () => {}; window.faints = 0; setInterval(() => { if (game.play.state.health < 0.5) window.faints++; game.play.state.health = 1; }, 50); });   // who is knocked about must not wake up in hospital
  const said = async (id, s) => { const ok = await until(`window.all.some((q) => q.id === '${id}')`, s); return [ok, await run((n) => window.all.findLast((q) => q.id === n)?.text ?? '', id)]; }, tell = async (name, id, s) => { const [ok, text] = await said(id, s); check(name, ok, text); return ok; };
  const fresh = () => run(() => { clearInterval(window.held); clearInterval(window.rolling); const { police, radio } = game.play; police.clear(); radio.reset(); window.all.length = 0; });
  /** Stars that stay, and police who see him or not; without `seen` they look themselves. */
  const hold = (points, seen) => run((p, s) => { const { police } = game.play, { me } = game; clearInterval(window.held); window.held = setInterval(() => { police.points = p; police.last ??= { x: me.x, z: me.z }; if (s === null) return; police.look = 1e9; police.seen = s; if (s) { police.last = { x: me.x, z: me.z }; police.hidden = 0; } else police.hidden = Math.min(police.hidden, 9); }, 30); }, points, seen ?? null);
  /** Along a long street on the bike at so many m/s, over and over. */
  const roll = (v) => run((v) => { const { me, traffic } = game, q = traffic.lanes.filter((l) => l.line.l > 90).toSorted((a, b) => { const p = a.line.at(5, {}), r = b.line.at(5, {}); return Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(r.x - me.x, r.z - me.z); })[0]; let s = 5; clearInterval(window.rolling); const place = () => { const a = q.line.at(s, {}), b = q.line.at(s + 1, {}); return [a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)]; }; game.put(...place()); let t = performance.now(); window.rolling = setInterval(() => { const n = performance.now(); s += v * (n - t) / 1000; t = n; if (s > q.line.l - 5) { s = 5; } const [x, z, yaw] = place(); Object.assign(me, { x, z, yaw, v }); }, 16); }, v);
  const crowd = () => run(() => { const { police } = game.play; window.true_ ??= police.crowd; police.crowd = Object.assign(Object.create(window.true_), { all: [{ x: game.me.x, z: game.me.z, walker: { group: { visible: true } } }] }); }), alone = () => run(() => { game.play.police.crowd = window.true_; });

  await run(() => game.go(1)); await wait(2); await crowd();
  await run(() => game.play.crash(16)); await tell('a crash', 'crash', 12); await fresh(); await wait(0.5);
  await run(() => { for (let i = 0; i < 3; i++) game.play.wrong('thing'); }); await tell('broken things', 'thing', 12); await alone(); await fresh();

  await page.keyboard.press('KeyB'); await wait(1); await page.keyboard.press('KeyE'); await wait(1); check('on the bike', await run(() => game.me.mode === 'bike'));
  await hold(1.5, true); await tell('by bike', 'bike', 25); await shot('1_bike');
  await until('game.play.police.units.length > 0', 40); await roll(18.5);
  await tell('too fast for them', 'fast', 60); await tell('the loudspeaker', 'halt_car', 60); await shot('2_loudspeaker');

  await fresh(); await run(() => clearInterval(window.rolling)); await hold(4.5, true); await wait(1);
  const shut = await run(() => { const { play, traffic } = game, { police } = play; for (const q of traffic.lanes.filter((l) => l.line.l > 25)) { const p = q.line.at(5, {}), o = q.line.at(6, {}); traffic.look(p.x, p.z); const own = police.me; police.me = { x: p.x, z: p.z, y: police.ground.top(p.x, p.z), yaw: Math.atan2(p.x - o.x, p.z - o.z), v: 12 }; const at = police.ahead(); police.me = own; if (!at) continue; game.put(at.x + Math.sin(at.yaw) * 30, at.z + Math.cos(at.yaw) * 30, at.yaw); police.shut(at); return at; } return null; });
  await tell('a closed street', 'block', 15); await wait(3); await shot('3_block');
  await run((at) => { const { me } = game; let s = -30, t = performance.now(); clearInterval(window.rolling); window.rolling = setInterval(() => { const n = performance.now(); s += 10 * (n - t) / 1000; t = n; if (s > 45) { clearInterval(window.rolling); return; } Object.assign(me, { x: at.x - Math.sin(at.yaw) * s, z: at.z - Math.cos(at.yaw) * s, yaw: at.yaw, v: 10 }); }, 16); }, shut); await tell('past it', 'through', 20);

  // one of the cars of the closed street is taken
  await run(() => { clearInterval(window.rolling); const { me, cars, play } = game; me.v = 0; if (me.mode === 'bike') game.change(); const c = play.police.block?.cars[0] ?? cars.all.find((q) => q.name === 'mossos_ateca'); game.put(c.x + 1.7 * Math.cos(c.yaw), c.z - 1.7 * Math.sin(c.yaw), c.yaw); game.change(); }); await wait(1); check('in a police car', await run(() => game.car?.name === 'mossos_ateca')); await tell('with one of theirs', 'cruiser', 25); await shot('4_cruiser');

  // the helicopter: over him, then he is under a roof
  await fresh(); await run(() => { if (game.me.mode === 'car') { game.me.v = 0; game.change(); } game.go(1); }); await hold(9.8, true); await tell('the helicopter sees him', 'air_seen', 60); await run(() => { const { air } = game.play.police; air.sees = () => false; }); await hold(9.8, false); await tell('and loses him', 'air_lost', 30); await run(() => { delete game.play.police.air.sees; }); await shot('5_helicopter');

  console.log('     times health was filled up:', await run(() => window.faints));
  // subtitles: everything that was said was to be read, with who says it
  const read = await run(() => window.read); check('who says it', ['Central: ', 'Patrulla ', 'Helicòpter: ', 'Megàfon · '].every((w) => read.some((r) => r.includes(w))), [...new Set(read.flatMap((r) => r.split('\n').map((l) => l.split(':')[0])))].join(', '));
  check('no piece left open', !read.some((r) => /[{}]|undefined/.test(r)));
  check('gone after the voice', await until('!document.querySelector("#spoken").textContent', 60));
  await run(() => { game.play.radio.when = {}; document.querySelector('#language button[lang=es]').click(); game.play.radio.add('clear'); }); check('in Spanish', await until('document.querySelector("#spoken").innerText.includes("Finalizamos la búsqueda")', 25), await run(() => document.querySelector('#spoken').innerText));
  await run(() => { document.querySelector('#language button[lang=ca]').click(); }); await page.keyboard.press('Escape'); await wait(0.4); const tab = async () => { for (const b of await page.$$('#pause nav button')) if (/Opcions/.test(await b.evaluate((e) => e.textContent))) await b.click(); }; await tab(); await wait(0.3); await shot('6_options');
  const box = await page.evaluateHandle(() => [...document.querySelectorAll('#pause label')].find((l) => l.textContent.includes('Subtítols'))?.querySelector('input')); check('a choice in the options', await box.evaluate((e) => !!e?.checked)); await box.click(); await page.keyboard.press('Escape'); await wait(0.3);
  await run(() => { window.read.length = 0; const n = window.all.length; window.from = n; game.play.radio.when = {}; game.play.radio.add('cool'); }); await until('window.all.length > window.from', 25); await wait(1.5); check('turned off', await run(() => window.read.length === 0 && window.all.length > window.from)); await run(() => { const o = JSON.parse(localStorage.getItem('gtarraco.options')); localStorage.setItem('gtarraco.options', JSON.stringify({ ...o, subtitles: true })); });
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
