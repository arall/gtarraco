// In the running game: the player runs into a wall and into somebody of the street, falls or reels, gets up and walks on. Pictures into OUTDIR.
// usage: node scripts/checks/tumble_game_check.mjs OUTDIR        PORT (5199) picks the server
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&tools#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  const head = () => page.evaluate(() => game.walker.bones.head.matrixWorld.elements[13] - game.me.y), stands = await head(), run = async (on) => { for (const k of ['ShiftLeft', 'KeyW']) await page.keyboard[on ? 'down' : 'up'](k); };
  const low = (s) => page.evaluate((s) => new Promise((done) => { const t0 = performance.now(); let q = 9; const f = () => { q = Math.min(q, game.walker.bones.head.matrixWorld.elements[13] - game.me.y); if (performance.now() - t0 < s * 1000) requestAnimationFrame(f); else done(q); }; f(); }), s);
  // the physics come with the first run
  await run(true); await wait(1); await run(false); await page.waitForFunction(() => game.driving, { timeout: 30000 }).catch(() => {}); check('the physics are there', await page.evaluate(() => !!game.driving));
  await page.evaluate(() => game.go(1)); await wait(1);
  await page.evaluate(() => { const { x, z, yaw } = game.me, s = Math.sin(yaw), c = Math.cos(yaw), p = [x - s * 8, z - c * 8]; window.wall = game.blocks.add([p[0] - c * 4, p[1] + s * 4], [p[0] + c * 4, p[1] - s * 4], game.ground.top(...p) + 3); });
  await run(true); const fell = low(4); await wait(2.3); await shot('fall'); await run(false); const down = await fell; check('falls at a wall', down < 0.9, `head at ${down.toFixed(2)} m`); await page.evaluate(() => { wall.top = -999; }); await wait(3); check('stands again', Math.abs(await head() - stands) < 0.08, (await head()).toFixed(2));
  let a = await page.evaluate(() => ({ ...game.me })); await page.keyboard.down('KeyW'); await wait(1.5); await page.keyboard.up('KeyW'); let b = await page.evaluate(() => ({ ...game.me })); check('walks on', Math.hypot(a.x - b.x, a.z - b.z) > 1, Math.hypot(a.x - b.x, a.z - b.z).toFixed(1));
  // right before somebody, towards him, at a run
  const met = await page.evaluate(() => new Promise((done) => {
    const o = game.crowd.all.filter((p) => p.walker.group.visible && !p.fallen && !p.e?.high).sort((p, q) => Math.hypot(p.x - game.me.x, p.z - game.me.z) - Math.hypot(q.x - game.me.x, q.z - game.me.z))[0]; if (!o) { done(null); return; }
    const yaw = o.yaw + Math.PI; game.put(o.x + Math.sin(yaw) * 5, o.z + Math.cos(yaw) * 5, yaw); window.who = o; const t0 = performance.now(), f = () => { game.me.yaw = Math.atan2(game.me.x - o.x, game.me.z - o.z); game.look.yaw = 0; if (o.fallen || o.reel) done(o.fallen ? 'falls' : 'reels'); else if (performance.now() - t0 > 6000) done('nothing'); else requestAnimationFrame(f); }; f(); game.keys.add('KeyW'); game.keys.add('ShiftLeft');
  })); await wait(0.5); await shot('somebody'); await page.evaluate(() => game.keys.clear()); check('whom he runs into loses his step', met === 'falls' || met === 'reels', met);
  check('nobody calls the police for it', await page.evaluate(() => !game.play.police.call && !game.play.police.stars));
  await wait(7); check('and is up again', await page.evaluate(() => !who.fallen)); check('and says something', await page.evaluate(() => (game.play.cries?.said ?? []).length > 0), JSON.stringify(await page.evaluate(() => game.play.cries?.said))); check('still no police', await page.evaluate(() => !game.play.police.call && !game.play.police.stars)); await shot('after');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
