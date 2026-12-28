// node scripts/checks/people_check.mjs: third-person gait transitions, with the dev server running.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const out = 'local/people_check';
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
try {
  const page = await browser.newPage();
  // Keep hot reloads from clearing the scene while the keys are held.
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  page.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
  page.on('console', m => { if (m.text().includes('Shader Error')) { console.error(m.text()); process.exitCode = 1; } });
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza#skip`);
  await page.waitForFunction('window.game', { timeout: 180000 });
  await page.keyboard.press('KeyE');
  await page.evaluate(() => { game.go(1); game.third(true); });
  for (const [name, speed] of [['idle',0], ['walk',1.55], ['run',5.2], ['stop',0]]) {
    if (name === 'walk') await page.keyboard.down('KeyW');
    if (name === 'run') await page.keyboard.down('ShiftLeft');
    if (name === 'stop') { await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW'); }
    await page.waitForFunction(v => game.me.mode === 'foot' && Math.abs(game.me.v - v) < .02, { timeout: 30000 }, speed);
    await page.evaluate(() => new Promise(resolve => { let n = 8; function frame() { if (--n) requestAnimationFrame(frame); else resolve(); } frame(); }));
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(name, await page.evaluate(() => [game.me.v, game.me.x, game.me.z]));
  }
} finally { await browser.close(); }
