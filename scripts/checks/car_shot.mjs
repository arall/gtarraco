// Pictures of cars alone: node scripts/checks/car_shot.mjs OUT.png "cars=seat_ibiza_4&yaw=35&up=1.6&away=9" ["yaw=90" ...]
// PAGE=people takes people.html instead (src/street/people_view.js). Every further word is another view of the same cars, saved as OUT_1.png, OUT_2.png ... Needs a server; PORT (5199) picks it.
import puppeteer from 'puppeteer-core';

const [out, first, ...more] = process.argv.slice(2), port = process.env.PORT || 5199;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('error', e.message.slice(0, 400)));
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log(m.text().slice(0, 1200)); });
  await page.setViewport({ width: 1280, height: 720 });
  for (const [i, view] of ['', ...more].entries()) {
    const q = new URLSearchParams(first); for (const [k, v] of new URLSearchParams(view)) q.set(k, v);
    await page.goto(`http://localhost:${port}/${process.env.PAGE || 'cars'}.html?${q}`);
    await page.waitForFunction('window.cars', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 700));
    await page.screenshot({ path: i ? out.replace('.png', `_${i}.png`) : out });
    if (!i) console.log(JSON.stringify(await page.evaluate(() => window.cars.triangles)));
  }
} finally { await browser.close(); }
