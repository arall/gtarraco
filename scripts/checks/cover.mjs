// node scripts/checks/cover.mjs : makes public/cover.webp, the town as the opening flight first sees it, for the loading screen (index.html).
// Needs a game with window.game: `npm run dev`, or URL with another server. Run it again when the town seen from above has changed much. Needs cwebp.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
try {
  const page = await browser.newPage();
  // Wider than any screen: index.html shows it at full height and cuts the sides, as the camera does.
  await page.setViewport({ width: 1980, height: 900 });
  // Without frames the flight does not begin.
  await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(process.env.URL || 'http://localhost:5199/?bike&notraffic');
  await page.waitForSelector('#loading.gone', { timeout: 240000 });
  await new Promise((done) => setTimeout(done, 12000));
  const url = await page.evaluate(() => { game.finisher.render(true); return game.renderer.domElement.toDataURL('image/png'); });
  const folder = mkdtempSync(join(tmpdir(), 'cover-')), png = join(folder, 'cover.png');
  writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
  execFileSync('cwebp', ['-quiet', '-q', '62', '-m', '6', '-resize', '1980', '900', png, '-o', 'public/cover.webp']);
  rmSync(folder, { recursive: true });
} finally { await browser.close(); }
