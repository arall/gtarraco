// Takes a parked car in the real game, drives it along the nearest lane, slides, hits what is there and gets out. Pictures into OUTDIR.
// usage: node scripts/drive_game_check.mjs OUTDIR        PORT (5199) picks the server
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
  const state = () => page.evaluate(() => ({ mode: game.me.mode, x: game.me.x, z: game.me.z, yaw: game.me.yaw, v: game.me.v, high: game.me.y - game.ground.top(game.me.x, game.me.z), slip: game.driving?.slip, walls: game.driving?.walls.size, tiles: game.driving?.tiles.size, movers: game.driving?.movers.size, up: game.car?.sprung?.map((w) => +(w.up * 100).toFixed(1)) }));
  const hold = async (keys, s) => { for (const k of keys) await page.keyboard.down(k); await wait(s); for (const k of keys) await page.keyboard.up(k); };
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3);
  if (await page.evaluate(() => game.me.mode) === 'bike') await page.keyboard.press('KeyE');
  await page.evaluate(() => { const c = game.cars.all.map((c) => [Math.hypot(c.x + 204, c.z - 56), c]).sort((p, q) => p[0] - q[0])[0][1]; game.put(c.x - Math.cos(c.yaw) * 1.6, c.z + Math.sin(c.yaw) * 1.6, c.yaw); }); await page.waitForFunction('game.driving', { timeout: 60000 }); check('the physics have come', true); await wait(1);
  await page.keyboard.press('KeyE'); await wait(2); let a = await state(); check('stands on its wheels', a.mode === 'car' && Math.abs(a.high) < 0.12 && Math.abs(a.v) < 0.1, JSON.stringify(a)); await shot('1_parked');
  // out into the lane that is nearest
  await page.evaluate(() => { let best = null; for (const q of game.traffic.lanes) for (let i = 1; i < q.p.length; i++) { const [a, b] = [q.p[i - 1], q.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Math.hypot(a[0] - game.me.x, a[1] - game.me.z) - Math.min(l, 60); if (l > 25 && (!best || d < best.d)) best = { d, a, b }; } game.put(best.a[0], best.a[1], Math.atan2(best.a[0] - best.b[0], best.a[1] - best.b[1])); });
  await wait(1.5); a = await state(); await hold(['KeyW'], 3); let b = await state(); check('drives', Math.hypot(a.x - b.x, a.z - b.z) > 8, JSON.stringify(b)); await shot('2_drives');
  await page.evaluate(() => { game.most = 0; const look = () => { game.most = Math.max(game.most, Math.abs(game.driving.slip)); requestAnimationFrame(look); }; look(); });
  await page.keyboard.down('KeyA'); await page.keyboard.down('Space'); await wait(1); const c = { most: await page.evaluate(() => game.most) }; await shot('3_slides'); await page.keyboard.up('Space'); await page.keyboard.up('KeyA'); check('slides', c.most > 0.15, JSON.stringify(c));
  await hold(['KeyW'], 5); b = await state(); check('is still on the ground', Math.abs(b.high) < 0.6, JSON.stringify(b)); await shot('4_after');
  const cost = await page.evaluate(() => new Promise((done) => { const d = game.driving, own = d.update, t = []; d.update = function (...q) { const s = performance.now(); own.apply(this, q); t.push(performance.now() - s); if (t.length === 200) { d.update = own; t.sort((x, y) => x - y); done([t[100].toFixed(2), t[198].toFixed(2)]); } }; })); console.log(`the physics take ${cost[0]} ms a frame, ${cost[1]} ms at worst`);
  await hold(['Space', 'KeyS'], 0.1); for (let i = 0; i < 20 && Math.abs((await state()).v) > 2; i++) await hold(['Space'], 0.4);
  await page.keyboard.press('KeyE'); await wait(1); b = await state(); check('out again', b.mode === 'foot'); await shot('5_out');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
