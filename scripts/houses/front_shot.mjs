// node scripts/houses/front_shot.mjs WALL [extra query, e.g. "view=close&cx=3&ch=1.7&co=3&tx=4&th=2"] : see docs/fronts.md. PORT=5198 takes the stable game
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const [wall, extra] = process.argv.slice(2), base = `http://localhost:${process.env.PORT || 5199}/front.html?wall=${wall}`, out = `local/fronts/${wall}`;
const info = JSON.parse(readFileSync('local/plates/index.json')).find((i) => i.wall === wall);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: { darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] || [] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('error', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
// The dev server reloads its pages when somebody saves in src/: not in the middle of a check.
await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
const shot = async (query, w, h, file) => {
  await page.setViewport({ width: w, height: h });
  await page.goto(`${base}&${query}&w=${w}&h=${h}`);
  await page.waitForFunction('window.done', { timeout: 40000 });
  await page.screenshot({ path: file });
  return page.evaluate('window.done');
};
if (extra) console.log(await shot(extra, 1200, 900, `${out}_x.png`), `${out}_x.png`);
else {
  const H = 1000, tall = info ? info.high + 1.9 : 22, len = info?.len || 10, w = Math.round(H * len / tall);
  console.log(await shot(`view=front&len=${len}&top=${tall - 0.4}`, w, H, `${out}_a.png`));
  await shot(`view=street&len=${len}`, 900, H, `${out}_b.png`);
  execFileSync(process.env.PYTHON || 'python3', ['-c', `
import cv2,numpy as np,os
a,b=cv2.imread('${out}_a.png'),cv2.imread('${out}_b.png');L=[a]
p='local/plates/${wall}_v0.jpg'
if os.path.exists(p):
    v=cv2.imread(p)[:-40,46:];L.append(cv2.resize(v,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_AREA))
L.append(b);cv2.imwrite('${out}.png',np.hstack(L))
for q in 'ab': os.remove('${out}_'+q+'.png')`]);
  console.log(`${out}.png`);
}
await browser.close();
