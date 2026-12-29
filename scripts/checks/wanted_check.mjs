// How one comes to be wanted and how one is forgotten: the call, what the police know, the place that stays watched. Pictures into OUTDIR.
// usage: node scripts/checks/wanted_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), run = (f, ...q) => page.evaluate(f, ...q), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), until = (f, s = 30) => page.waitForFunction(f, { timeout: s * 1000 }).then(() => true, () => false);
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); }); page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log(m.text().slice(0, 300)); } });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  await run(() => { game.go(1); game.play.police.caught = () => {}; }); await wait(4);
  const now = () => run(() => { const { police: p } = game.play; return { stars: p.stars, call: !!p.call, known: p.known, hot: p.hot && { ...p.hot }, seen: p.seen, look: document.querySelector('#stars').className, lit: document.querySelectorAll('#stars .lit').length, icons: [...document.querySelectorAll('#heat span')].map((e) => `${e.title}|${e.className}`) }; });
  const fresh = () => run(() => { game.play.police.clear(); game.play.radio.reset(); }), alone = (on) => run((v) => { const { police } = game.play; police.witness = v ? () => null : Object.getPrototypeOf(police).witness; }, on);
  /** Somebody of the street, put beside him so that he sees it. */
  const bystander = () => run(() => { const { me, crowd } = game, o = crowd.all.filter((q) => q.walker.group.visible && !q.fallen).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; game.who = o; game.play.police.witness = () => o; return Math.hypot(o.x - me.x, o.z - me.z); });

  // ---- the call
  await alone(true); await run(() => game.play.police.wrong('steal')); check('nobody saw it: nobody calls', !(await now()).call && !(await now()).stars);
  await bystander(); await run(() => { game.t0 = performance.now(); game.play.police.wrong('steal'); }); let s = await now(); check('seen by somebody: he calls, no star yet', s.call && !s.stars, JSON.stringify(s.icons)); check('nothing on the radio yet', await run(() => !game.play.radio.queue.length && !document.querySelector('#spoken').textContent));
  await until('game.who.phones', 6); await wait(0.6); check('he stands and telephones', await run(() => game.who.phones && game.who.v < 0.5)); await run(() => { const { me, who } = game; game.look.yaw = Math.atan2(me.x - who.x, me.z - who.z) - me.yaw; }); await wait(0.3); await shot('1_calls');
  check('then they know', await until('game.play.police.stars === 1', 20)); const took = await run(() => (performance.now() - game.t0) / 1000); check('after some seconds', took > 5 && took < 13, took.toFixed(1)); await wait(0.6); s = await now(); check('hollow star: they have not seen him', s.look === 'told', s.look); check('they know what he looks like', s.known.person && s.icons.length === 1, JSON.stringify(s.icons)); check('and now the radio speaks', await until('game.play.radio.said.some((q) => q.id === "steal")', 12)); await shot('2_told');

  await fresh(); await bystander(); await run(() => game.play.police.wrong('steal')); await until('game.who.phones', 6); await run(() => { game.who.fallen = 6; game.who.time = 0; game.who.way = 0; game.play.police.witness = () => null; }); await wait(8); check('who is knocked down does not get through', !(await now()).stars && !(await now()).call);
  await fresh(); await run(() => { const { police } = game.play; police.agents.push({ x: 0, z: 0, fallen: 0 }); const sees = police.sees; police.sees = () => true; police.wrong('steal'); police.sees = sees; delete police.sees; police.agents.length = 0; }); check('before their eyes: at once', (await now()).stars === 1);

  // ---- what they know
  const eyes = (d) => run((v) => { const { police } = game.play; delete police.sees; clearInterval(window.eye); police.look = 0; if (v === null) return; police.units.length = 0; window.eye = setInterval(() => { police.agents = []; const { me } = game; Object.defineProperty(police, 'eyes', { configurable: true, get: () => [{ x: me.x + v, z: me.z }] }); }, 20); police.sees = () => true; }, d), blind = () => run(() => { const { police } = game.play; clearInterval(window.eye); delete police.eyes; police.sees = () => false; });
  const known = (k, stars = 1.1) => run((q, p) => { const { police } = game.play, { me } = game; police.clear(); police.sees = () => false; police.points = p; police.last = { x: me.x, z: me.z }; police.known = q; police.eyed = true; police.changed(); }, k, stars);
  await known({ look: 'seat_ibiza ffffff', person: false }); await eyes(40); await wait(1); s = await now(); check('on foot, and they look for a car: not known from afar', !s.seen, JSON.stringify(s.icons)); check('the sign of the car is grey', s.icons.length === 1 && s.icons[0].endsWith('|off')); await shot('3_other');
  await blind(); await known({ look: 'seat_ibiza ffffff', person: false }); await eyes(5); await wait(1); check('nor from near by: nobody told them of him', !(await now()).seen);
  const other = { look: 'seat_ibiza ffffff', person: true }; const from = (d) => run(([k, d]) => { const { police } = game.play; const { me } = game, was = me.mode; police.known = k; me.mode = 'car'; const knows = police.matches(d); me.mode = was; return knows; }, [other, d]);   // within one picture: there is no car
  check('described, in another car: known from near by only', await from(8) && !(await from(30)));
  await blind(); await known({ look: null, person: true }); await eyes(40); check('who is described is known from afar', await until('game.play.police.seen', 5)); await wait(0.4); await shot('4_seen');

  // ---- forgotten, but the place stays hot
  await blind(); await known({ look: null, person: true }, 2.5); await run(() => { game.play.police.peak = 2; game.play.police.points = 1.1; game.play.police.hidden = 60; }); check('they give up', await until('game.play.police.hot', 10)); await wait(0.6); s = await now(); check('red stars where they still look about', s.look === 'hot' && s.lit === 2 && !s.stars, `${s.look} ${s.lit}`); check('for a while', s.hot.left > 80 && s.hot.left < 96, s.hot.left.toFixed(0)); await shot('5_hot');
  check('no siren while they watch', await run(() => game.play.police.siren === null));
  await eyes(40); check('seen there again: all begins anew', await until('game.play.police.stars === 2', 6)); check('and no longer only watched', !(await now()).hot);
  await blind(); await run(() => { const { police } = game.play; police.points = 1.1; police.hidden = 60; }); await until('game.play.police.hot', 10); await run(() => { game.play.police.hot.left = 0.5; }); await wait(1.5); s = await now(); check('in the end it is over', !s.hot && !s.known && !s.lit && !s.icons.length, JSON.stringify(s));
} finally { await browser.close(); }
process.exitCode = bad ? 1 : 0;
