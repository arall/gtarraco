// Goes through work, police, workshop, home and what one learns, in the whole town. Pictures into OUTDIR.
// usage: node scripts/checks/play_systems_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), press = (k) => page.keyboard.press(k), text = (s) => page.$eval(s, (e) => e.textContent), run = (f, ...q) => page.evaluate(f, ...q);
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); }); page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log(m.text().slice(0, 300)); } });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  const state = () => run(() => structuredClone(game.play.state.kept)), until = (f, s = 30) => page.waitForFunction(f, { timeout: s * 1000 }).then(() => true, () => false);
  // To the goal of the work; the jump itself is not held against us
  const jump = () => run(() => { const { x, z } = game.play.jobs.goal; if (game.me.mode === 'car') game.play.jobs.was = null; game.play.jobs.was = null; game.put(x, z, 0); });
  /** By car, again if it was thrown off: the jump may end in another car, or before one. */
  const drop = async (done) => { for (let i = 0; i < 4; i++) { await jump(); if (await until(done, 8)) return true; } return false; };
  const intoCar = () => run(() => { const { me, cars } = game, c = cars.all.toSorted((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; c.taken = true; game.put(c.x + 1.6 * Math.cos(c.yaw), c.z - 1.6 * Math.sin(c.yaw), c.yaw); game.change(); return me.mode; });

  // ---- work
  await press('KeyT'); await wait(0.4); await shot('1_work'); check('three kinds of work', (await page.$$('#pause [data-work]')).length === 3); await page.click('#pause [data-work=delivery]'); await wait(0.6); await shot('2_order');
  const plan = await run(() => { const j = game.play.jobs.now; return j && { from: j.from.name, to: j.to.name, far: Math.round(j.far), limit: Math.round(j.limit) }; }); check('an order', !!plan && (await text('#job')).includes(plan.from), JSON.stringify(plan));
  await jump(); check('fetched', await until('game.play.jobs.now?.stage === 1')); await wait(0.5); await shot('3_fetched'); await jump(); const cash = (await state()).cash; check('paid', await until(`game.play.state.cash > ${cash}`), `${(await state()).cash - cash} €`); check('another one comes', await run(() => game.play.jobs.now?.row === 1 && game.play.jobs.now.stage === 0));
  await run(() => { game.put(game.me.x + 90, game.me.z, 0); }); await wait(0.6); check('no jumping', await run(() => !game.play.jobs.now), await text('#told'));
  await run(() => { game.go(1); }); await wait(1); await run(() => { game.play.jobs.start('taxi'); }); const guest = await run(() => { const { from, guest: g } = game.play.jobs.now; game.play.jobs.was = null; game.put(from.x + 5, from.z + 5, Math.atan2(5, 5)); return !!g; }); await wait(2.5); await shot('4_passenger'); check('somebody waits', guest); check('says a car is needed', (await text('#job')).includes('cotxe'), await text('#job'));
  check('gets a car', (await intoCar()) === 'car'); await page.waitForFunction('game.driving', { timeout: 60000 }); await run(() => { game.play.jobs.start('taxi'); }); check('passenger is in', await drop('game.play.jobs.now?.stage === 1')); const before = (await state()).cash; check('fare paid', await drop(`game.play.state.cash > ${before}`)); await run(() => { game.play.jobs.stop(); });

  // ---- police
  await run(() => { game.go(1); }); await wait(2); if (await run(() => game.me.mode) === 'car') await press('KeyE'); await wait(1);
  await until('game.crowd.all.some((q) => q.walker.group.visible && Math.hypot(q.x - game.me.x, q.z - game.me.z) < 60)');
  const fell = await run(() => { const { crowd, me } = game, o = crowd.all.find((q) => q.walker.group.visible && Math.hypot(q.x - me.x, q.z - me.z) < 60); if (!o) return false; crowd.struck(o, { x: o.x, z: o.z, y: o.y, yaw: 0, v: 9, long: 2, wide: 0.9, strikes: true }); game.lying = o; return o.fallen > 0; });
  await wait(1); await run(() => { const o = game.lying; game.put(o.x + 2.5, o.z + 2.5, Math.PI / 4); }); await wait(1); await shot('5_struck'); check('who is struck lies', fell); check('that is a star once somebody has called', await until('game.play.police.stars === 1', 45)); check('he gets up again', await until('!game.lying.fallen', 25));
  // The page itself notes what happens: they may have one before a check from out here gets to look
  await run(() => { game.play.police.clear(); game.go(1); }); await wait(1.5); const had = await state();
  await run(() => { const { police } = game.play, { me } = game, own = police.caught, saw = game.saw = {}; police.caught = (n) => { saw.caught = n; police.caught = own; own(n); }; police.points = 4.5; police.last = { x: me.x, z: me.z };
    const look = () => { if (police.units.length) saw.cars = true; if (police.units.some((u) => Math.hypot(u.car.x - me.x, u.car.z - me.z) < 45)) saw.near = true; if (police.agents.length) saw.agents = true; if (!saw.caught) requestAnimationFrame(look); }; look(); });
  check('cars come', await until('game.saw.cars', 30)); check('they get here', await until('game.saw.near', 60)); await shot('6_cars'); check('they run', await until('game.saw.agents', 60)); await shot('7_agents');
  check('caught', await until('game.saw.caught && document.querySelector("#told").textContent.includes("Multa")', 60)); await wait(1.5); await shot('8_station');
  let s = await state(); check('fined, next morning', s.day === had.day + 1 && s.bank + s.cash < had.bank + had.cash && await run(() => game.play.police.stars === 0), `${had.bank + had.cash} -> ${s.bank + s.cash} €`);
  await run(() => { const { police } = game.play; police.points = 1.2; police.last = { x: 0, z: 0 }; police.hidden = 60; police.seen = false; police.look = 5; }); await wait(1); check('forgotten when not seen', await run(() => game.play.police.stars === 0));

  // ---- workshop and home
  await run(() => { game.play.state.cash = 500; game.go(1); }); await wait(2); await intoCar(); await wait(1); await run(() => { const { cars, car } = game; cars.dent(car, [car.x, car.y + 0.6, car.z], [1, 0, 0], 12); car.hurt = 60; const p = game.play.places.get('tallers_vallberdu_8321'); game.put(p.x, p.z, 0); }); await wait(2.5); await run(() => { const p = game.play.places.get('tallers_vallberdu_8321'); game.put(...p.door, 0); }); await wait(1.5);
  check('one drives in', (await text('#use')).startsWith('Q'), await text('#use')); await press('KeyQ'); await wait(0.4); await shot('9_workshop'); await page.click('#pause [data-do=mend]'); check('mended', await run(() => !game.car.hurt && game.play.state.cash === 413), (await state()).cash); await page.click('#pause [data-do=yellow]'); await press('Escape'); await wait(0.6); await shot('10_yellow'); check('painted', await run(() => game.car.colour.getHexString()) === 'd9a514');
  await run(() => { const p = game.play.places.get('home'); game.put(p.x, p.z, 0); }); await wait(2); await run(() => { const p = game.play.places.get('home'); game.put(...p.door, 0); }); await wait(1.5); await press('KeyQ'); await wait(0.4); await shot('11_home'); await page.click('#pause [data-do=keep]'); await wait(0.3); s = await state(); check('kept at home', s.garage.length === 1 && await run(() => game.me.mode === 'foot'), JSON.stringify(s.garage));
  await page.click('#pause [data-do=out0]'); await wait(1.5); await shot('12_out'); check('taken out as it was', await run(() => game.me.mode === 'car' && game.car.colour.getHexString() === 'd9a514' && game.play.state.garage.length === 0) && await run(() => game.play.police.stars === 0));
  await press('KeyE'); check('got out', await until('game.me.mode === "foot"', 5)); await wait(1); await run(() => { const p = game.play.places.get('home'); game.put(...p.door, 0); game.play.state.health = 0.4; }); await wait(1.5);
  // A delayed report from the drive can restrict the home menu to clothes. Test sleep without a pursuit.
  await run(() => game.play.police.clear()); const day = (await state()).day; await press('KeyE'); await page.waitForSelector('#pause[open] [data-do=night]'); await page.click('#pause [data-do=night]'); await wait(3); s = await state(); check('slept', s.day === day + 1 && s.health === 1, `day ${s.day}, ${s.health}`);

  // ---- learning
  const skill = s.skill; await run(() => { game.go(1); }); await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await wait(4); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); s = await state(); check('running teaches', s.skill.breath > skill.breath, JSON.stringify(s.skill)); await press('KeyI'); await wait(0.4); await shot('13_skills');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
