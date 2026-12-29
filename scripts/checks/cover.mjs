// node scripts/checks/cover.mjs : makes public/cover.webp, the map behind the main menu without its names, for the loading screen (index.html).
// Needs a running game: `npm run dev`, or URL with another server. Run it again when the plan of the town or the colours of the map have changed.
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: { darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [] });
try {
  const page = await browser.newPage();
  // Wider than any screen: index.html shows it at full height and cuts the sides, as the map does.
  await page.setViewport({ width: 1980, height: 900 });
  await page.goto(process.env.URL || 'http://localhost:5199/');
  await page.waitForSelector('#loading.gone', { timeout: 240000 });
  await page.addStyleTag({ content: 'body > :not(#atlas), #marks { visibility: hidden !important; } body > :not(#atlas) * { visibility: hidden !important; } body > #atlas { animation: none !important; }' });
  await new Promise((done) => setTimeout(done, 2000));
  await page.screenshot({ path: 'public/cover.webp', type: 'webp', quality: 72 });
} finally { await browser.close(); }
