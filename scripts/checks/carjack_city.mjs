// Takes a car of the traffic in the real game: the key, the scene, the driver, the call, the police. Pictures into OUTDIR.
// usage: node scripts/checks/carjack_city.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2]; mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), run = (f, ...q) => page.evaluate(f, ...q), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), until = (f, s = 30) => page.waitForFunction(f, { timeout: s * 1000 }).then(() => true, () => false);
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 500)); }); page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log(m.text().slice(0, 500)); } });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new&at=${process.env.AT || 'rambla'}#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await page.keyboard.press('KeyC'); await page.keyboard.press('KeyC'); await wait(8);   // the first key wakes the sound
  // Pictures take longer than some steps last, so the steps are written down; and nobody is arrested meanwhile
  await run(() => { const { jack, police } = game.play, next = jack.next.bind(jack); police.caught = () => {}; game.steps = []; jack.next = (step) => { game.steps.push(step); next(step); if (step === 'enter') game.fell = game.victim.fallen > 0; }; });
  /** The nearest car that has a lane is made to stand, with the player beside it. */
  const beside = (temper, side = -1) => run((t, q) => {
    const { traffic, me, cars, blocks } = game, { jack } = game.play; game.play.police.clear(); if (me.mode === 'car') game.settle(me.x, me.z, me.yaw);
    for (const c of traffic.all.filter((o) => o.lane && !o.bus && !o.chase && !o.turn && !o.call).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))) {
      const w = cars.kinds[c.name].W / 2 + 0.9, x = c.x + q * w * Math.cos(c.yaw), z = c.z - q * w * Math.sin(c.yaw); if (blocks.free(c.x, c.z, x, z, c.y + 0.31) < 1) continue;
      c.temper = t; c.v = 0; c.eager = 0; game.put(x, z, c.yaw); if (jack.near() !== c) continue; game.taken = c; game.steps.length = 0; game.look.yaw = 0.7; return c.name;
    } return null;
  }, temper, side);
  const begin = async (button = false) => { await wait(button ? 0.8 : 0.3); if (button) await run(() => [...document.querySelectorAll('button')].find((b) => /Roba|Steal/.test(b.textContent))?.click()); else await page.keyboard.press('KeyE'); const on = await until('game.play.jack.on', 3); if (!on) console.log('     why', await run(() => JSON.stringify({ mode: game.me.mode, near: !!game.play.jack.near(), v: game.taken?.v, d: Math.hypot(game.taken?.x - game.me.x, game.taken?.z - game.me.z), button: [...document.querySelectorAll('button')].map((b) => b.textContent).filter((t) => t.startsWith('E')) }))); if (on) await run(() => { game.play.jack.act.runs = false; game.victim = game.play.jack.act.o; }); return on; };

  check('a car to take', !!await beside(0.5)); await wait(0.5); check('the screen offers it', await run(() => /^E/.test(document.querySelector('#offer, #go, #invite')?.textContent ?? '') || [...document.querySelectorAll('button')].some((b) => /Roba|Robar|Steal/.test(b.textContent)))); await shot('0_offer');
  check('begins with E', await begin()); check('opens', await until('game.steps.includes("open")', 8)); await shot('1_open'); check('pulls', await until('game.steps.includes("pull")', 5)); await wait(0.6); await shot('2_pull'); check('gets in', await until('game.steps.includes("enter")', 6)); await shot('3_enter');
  check('drives it', await until('game.me.mode === "car" && !game.play.jack.on', 6)); check('its lane is free', await run(() => !game.taken.robbed && !(game.taken.lane && Math.hypot(game.taken.x - game.me.x, game.taken.z - game.me.z) < 6))); check('the driver is in the street', await run(() => game.crowd.all.includes(game.victim) && game.fell)); await wait(0.4); await shot('4_in');
  check('somebody calls', await until('!!game.play.police.call || game.play.police.stars > 0', 5)); check('the police know', await until('game.play.police.stars > 0', 45), await run(() => JSON.stringify({ stars: game.play.police.stars, known: game.play.police.known }))); check('the radio tells of a robbery', await until('game.play.radio.said.some((q) => q.id === "carjack")', 20)); await shot('5_told');
  check('voices', await run(() => ['order', 'pulled'].every((l) => game.play.cries.said.some((q) => q.line === l))), await run(() => game.play.cries.said.map((q) => q.line).join(' ')));
  await page.keyboard.down('KeyW'); const from = await run(() => [game.me.x, game.me.z]); await wait(2.5); await page.keyboard.up('KeyW'); check('it goes', await run(([x, z]) => Math.hypot(game.me.x - x, game.me.z - z) > 2, from));

  check('a hot one', !!await beside(0.9)); check('begins with the button on the screen', await begin(true)); check('he runs after it', await until('game.victim.part === "chase"', 12)); await until('game.me.mode === "car"', 6); await shot('6_hot'); check('then he is one of the street', await until('game.crowd.all.includes(game.victim)', 14));
  check('a timid one, from the other side', !!await beside(0.1, 1)); check('begins', await begin()); check('hands up', await until('game.victim.part === "up"', 14)); await shot('7_timid'); check('and runs', await until('!!game.victim.dread', 5));
  await wait(1); await beside(0.5); await run(() => { game.third(false); }); check('first person', await begin()); await until('game.steps.includes("pull")', 10); await wait(0.6); await shot('8_first'); await until('game.steps.includes("enter")', 5); await wait(0.5); await shot('9_first'); await until('game.me.mode === "car"', 5); await run(() => { game.third(true); });
  await wait(1);
  check('nobody about but the driver', !!await beside(0.5)); await run(() => { const { police, cries } = game.play; police.witness = () => null; game.before = cries.said.length; });
  check('begins', await begin()); await until('game.me.mode === "car"', 14);  check('no star while he lies', await run(() => !game.play.police.stars && game.play.police.call?.who === game.victim)); check('he telephones himself', await until('game.victim.phones', 25)); await shot('91_calls'); check('and says so', await until('game.play.cries.said.slice(game.before).some((q) => q.line === "calls")', 5)); check('then they know', await until('game.play.police.stars > 0', 15)); await run(() => { delete game.play.police.witness; });
  check('one to leave alone', !!await beside(0.5)); check('begins', await begin()); await until('game.steps.includes("pull")', 10); await page.keyboard.press('KeyE'); await wait(0.3); check('broken off: he drives away', await run(() => !game.play.jack.on && game.me.mode === 'foot' && !!game.taken.lane && !game.taken.robbed));
} finally { await browser.close(); }
process.exitCode = bad ? 1 : 0;
