// With the dev server running: PORT=5199 node scripts/checks/working_cars.mjs
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const base = `http://localhost:${process.env.PORT || 5199}`, ids = ['taxi_octavia', 'sem_sprinter'];
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.location().url?.endsWith('/favicon.ico')) errors.push(m.text()); });
  await page.goto(`${base}/cars.html?cars=${ids.join(',')},gut_corolla,arro_sprinter&away=18`);
  await page.waitForFunction(() => window.cars);
  for (const id of ids) {
    const result = await page.evaluate(async id => {
      const { wheel } = await import('/src/street/car.js');
      const k = window.cars.done[id], far = k.distant();
      const wheels = 4 * wheel(k.radius, k.rim).index.count / 3;
      const check = g => {
        const { position, normal, dark } = g.attributes;
        g.computeBoundingBox();
        return normal.count === position.count && dark.count === position.count && g.boundingBox.max.y > k.H &&
          [position, normal, dark].every(a => a.array.every(Number.isFinite)) && g.index.array.every(i => i < position.count);
      };
      return { near: k.body.index.count / 3 + wheels, far: far.index.count / 3 + wheels, wheels, valid: check(k.body) && check(far), lit: k.lit };
    }, id);
    console.log(id, result);
    assert.ok(result.valid && result.far < result.near && result.far > 0);
    // Highest counts among the 36 existing models, including four wheels (Kuga and Corolla).
    assert.ok(result.near <= 15012 && result.far <= 6244, `${id} exceeds the fleet triangle budget`);
    assert.equal(result.lit, id === 'sem_sprinter');
  }
  await page.goto(`${base}/playground/garage.html?car=${ids[0]}`);
  await page.waitForFunction(() => window.playground);
  for (const id of ids) {
    await page.select('#car', id);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    assert.ok(await page.evaluate(id => {
      const { shown, cars } = window.playground;
      return shown.id === id && document.querySelector('#paint').disabled && cars.raised.size === 1 && [...cars.raised][0].name === id;
    }, id));
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
