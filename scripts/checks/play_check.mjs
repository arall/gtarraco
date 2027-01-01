// Plays the first steps by itself: a ride, a flight, down from the bike, a walk, into a parked car, a drive, out again. Pictures into OUTDIR.
// usage: node scripts/checks/play_check.mjs OUTDIR        PORT (5199) picks the server
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), me = () => page.evaluate(() => ({ ...game.me })), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
  const hold = async (keys, s) => { for (const k of keys) await page.keyboard.down(k); await wait(s); for (const k of keys) await page.keyboard.up(k); };
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza&tools#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  let r = await me(); await hold(['KeyW'], 2.5); let q = await me(); check('rides', Math.hypot(r.x - q.x, r.z - q.z) > 2, `${Math.hypot(r.x - q.x, r.z - q.z).toFixed(1)} m`); await shot('0_bike');
  await page.keyboard.press('KeyF'); await wait(3); check('flies', await page.evaluate(() => game.fly.on && game.fly.y - game.me.y > 5)); await page.keyboard.press('KeyF'); await wait(1); check('lands', await page.evaluate(() => !game.fly.on));
  await page.keyboard.press('KeyE'); await wait(1.6); await page.keyboard.press('KeyE'); await wait(2.6); check('up on the bike again', (await me()).mode === 'bike');
  await page.keyboard.press('KeyE'); await wait(1.6); await page.evaluate(() => game.go(1)); await wait(1); let a = await me(); check('on foot', a.mode === 'foot'); await shot('1_foot');
  await hold(['KeyW'], 2.5); let b = await me(); check('walks', Math.hypot(a.x - b.x, a.z - b.z) > 1.5, Math.hypot(a.x - b.x, a.z - b.z).toFixed(1) + ' m');
  await page.keyboard.down('KeyD'); await wait(1.2); await shot('2_walk'); await page.keyboard.up('KeyD');
  const spot = await page.evaluate(() => { const c = game.cars.all.map((c) => [Math.hypot(c.x + 204, c.z - 56), c]).sort((p, q) => p[0] - q[0])[0][1]; game.put(c.x - Math.cos(c.yaw) * 1.6, c.z + Math.sin(c.yaw) * 1.6, c.yaw - 0.6); return c.name; });
  await wait(6); await shot('3_parked');
  await page.keyboard.press('KeyE'); await wait(1); a = await me(); check('in the car', a.mode === 'car', spot); await shot('4_car');
  await page.evaluate(() => { const { x, z, yaw } = game.me; game.put(x - Math.cos(yaw) * 2.9, z + Math.sin(yaw) * 2.9, yaw); }); a = await me();
  await hold(['KeyW'], 3); b = await me(); check('drives', Math.hypot(a.x - b.x, a.z - b.z) > 3, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(1)} m, ${(b.v * 3.6).toFixed(0)} km/h`); await shot('5_drive');
  await hold(['Space'], 4); await page.keyboard.press('KeyE'); await wait(2); check('out again', (await me()).mode === 'foot'); await shot('6_out');
  const pace = () => page.evaluate(() => new Promise((done) => { const t = []; let last = 0; const f = (now) => { if (last) t.push(now - last); last = now; if (t.length < 150) requestAnimationFrame(f); else done(t.sort((p, q) => p - q)[75].toFixed(1)); }; requestAnimationFrame(f); }));
  const whole = await pace(), seen = await page.evaluate(() => ({ ...game.finisher.seen })); await page.evaluate(() => { game.cars.group.visible = false; }); await wait(1);
  console.log(`a frame: ${whole} ms with cars, ${await pace()} ms without; draws ${seen.calls} and ${await page.evaluate(() => game.finisher.seen.calls)}, triangles ${seen.triangles} and ${await page.evaluate(() => game.finisher.seen.triangles)}`);
  await page.evaluate(() => { game.cars.group.visible = true; });
  for (const [i, n] of [[1, 'rambla'], [2, 'font'], [7, 'major']]) {
    await page.evaluate((i) => { game.go(i); game.me.mode === 'foot' || game.change(); }, i); await wait(9); await shot(`7_${n}`);
    const seen = await page.evaluate(() => ({ ...game.finisher.seen, want: game.crowd.want, out: game.crowd.all.filter((o) => o.walker.group.visible).map((o) => [o.x, o.z]) })); await wait(3);
    const moved = await page.evaluate((was) => { const now = game.crowd.all.filter((o) => o.walker.group.visible).map((o) => [o.x, o.z]); return now.filter((p, i) => was[i] && Math.hypot(p[0] - was[i][0], p[1] - was[i][1]) > 1.5).length; }, seen.out);
    check(`people, ${n}`, seen.out.length > 5 && moved > seen.out.length * 0.6, `${seen.out.length} of ${seen.want}, ${moved} walked on; draws ${seen.calls}, triangles ${seen.triangles}, a frame ${await pace()} ms`);
  }
  console.log(await page.evaluate(() => JSON.stringify(game.finisher.seen)), 'cars drawn', await page.evaluate(() => Object.values(game.cars.rows.kinds).flatMap((k) => k.meshes).reduce((n, m) => n + m.count, 0)));
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
