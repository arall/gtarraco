// The player on foot in the running game: walks, runs, jumps, gets over a low wall but not into a house, crouches; on the bike and back. Pictures into OUTDIR.
// usage: node scripts/checks/stride_game_check.mjs OUTDIR        PORT (5199) picks the server
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), me = () => page.evaluate(() => ({ ...game.me })), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&tools#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  const head = () => page.evaluate(() => { const b = game.walker.bones.head; b.updateWorldMatrix(true, false); return b.matrixWorld.elements[13] - game.me.y; });
  /** Highest and lowest the head comes in so many seconds. */
  const range = (s) => page.evaluate((s) => new Promise((done) => { const t0 = performance.now(), q = [9, 0]; const f = () => { const y = game.walker.bones.head.matrixWorld.elements[13] - game.me.y; q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); if (performance.now() - t0 < s * 1000) requestAnimationFrame(f); else done(q); }; f(); }), s);
  const stands = await head(); let a = await me(); await page.keyboard.down('KeyW'); await wait(2); let b = await me(); check('walks', Math.abs(b.v - 1.55) < 0.2, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(1)} m`); await shot('walk');
  await page.keyboard.down('ShiftLeft'); await wait(1.5); b = await me(); check('runs', b.v > 4.5, `${b.v.toFixed(1)} m/s`); await shot('run');
  await page.keyboard.press('Space'); const [, flew] = await range(1.3); check('jumps at a run', flew > stands + 0.2, `${(flew - stands).toFixed(2)} m`); await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW'); await wait(1.5); check('stops', (await me()).v === 0);
  await page.keyboard.press('Space'); const top = range(1.3); await wait(0.55); await shot('jump'); check('jumps standing', (await top)[1] > stands + 0.3, `${((await top)[1] - stands).toFixed(2)} m`); await wait(0.5);
  await page.keyboard.press('KeyQ'); await wait(0.8); check('crouches', (await head()) < stands - 0.3, `${((await head()) - stands).toFixed(2)} m`); await shot('crouch');
  await page.keyboard.down('KeyW'); await wait(1); b = await me(); check('goes crouched', b.v > 0.8 && b.v < 1.3, b.v.toFixed(2)); await shot('crouch_walk'); await page.keyboard.up('KeyW'); await page.keyboard.press('KeyQ'); await wait(1); check('stands up', Math.abs((await head()) - stands) < 0.06);
  // a wall set up before him: a low one he gets over, a high one not; on foot he gets over neither
  const over = async (high, jumps) => {
    await page.evaluate((i) => { game.go(i); }, 1); await wait(0.6);
    await page.evaluate((high) => { const { x, z, yaw } = game.me, s = Math.sin(yaw), c = Math.cos(yaw), p = [x - s * 7, z - c * 7], y = game.ground.top(...p); window.at = { x, z, s, c }; window.wall = game.blocks.add([p[0] - c * 4, p[1] + s * 4], [p[0] + c * 4, p[1] - s * 4], y + high); }, high);
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await page.waitForFunction(() => -(game.me.x - at.x) * at.s - (game.me.z - at.z) * at.c > 4.4, { timeout: 6000 }).catch(() => {}); if (jumps) await page.keyboard.press('Space'); await wait(1); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); await wait(0.8);
    return page.evaluate(() => { wall.top = -999; return -(game.me.x - at.x) * at.s - (game.me.z - at.z) * at.c; });
  };
  let d; for (let i = 0; i < 3; i++) { d = await over(0.5, true); check('over a low wall', d > 7.5, d.toFixed(1)); } d = await over(0.5, false); check('without jumping he falls over it', await page.evaluate(() => game.me.v < 1), d.toFixed(1)); await wait(4); d = await over(2, true); check('not over a high one', d < 7, d.toFixed(1));
  await wait(4);   // he lies before the high one, and has to get up
  await page.keyboard.press('KeyB'); await wait(0.5); await page.keyboard.press('KeyE'); await wait(1.3); await shot('mount'); await wait(1.5); check('on the bike', (await me()).mode === 'bike'); await shot('bike'); await page.keyboard.press('KeyE'); await wait(1.8); check('on foot again', (await me()).mode === 'foot' && Math.abs((await head()) - stands) < 0.06); await shot('foot');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
