// A modelled car in the game itself: node scripts/checks/modelled_car_check.mjs OUTDIR NAME [times|before] [lights]      NAME as in the catalogue, `seat_leon_3`
// Parked at the three distances, driven, its cabin, its door, dented, mended and dyed: a picture each. `times`: also frame times beside the same car by rule, in turns; only on a quiet machine.
// Needs a server; PORT (5199) picks it. Ends with an error if the model did not come, a level is not worn, or the page complains.
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [dir, name, times] = process.argv.slice(2), OUT = `${dir}/`, faults = new Set(), wait = (ms) => new Promise((f) => setTimeout(f, ms));
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: [...(times ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []), ...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => faults.add(e.message.slice(0, 300))); page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) faults.add(m.text().slice(0, 500)); });
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&tools&aa=msaa&lod=cpu#skip`); await page.waitForFunction('window.game', { timeout: 240000 });
  // 'before' takes matching views of a catalogue car before its first detailed model.
  const before = times === 'before';
  if (!before) await page.waitForFunction((n) => game.cars.kinds[n]?.fine, { timeout: 60000 }, name).catch(() => { throw new Error(`the model of ${name} did not come: "modelled" in the catalogue, files in public/cars/fine/?`); });
  const shot = async (n) => { await wait(900); await page.screenshot({ path: `${OUT}${n}.png` }); };
  await page.evaluate((n) => {
    const { cars, me } = game, T = cars.all[0].colour.constructor;
    window.place = () => { const c = cars.stand({ name: n, year: 2015, colour: new T(0x9a1417), code: cars.all[0].code.clone(), x: me.x + 1.6, z: me.z, yaw: me.yaw, taken: true }); cars.all.push(c); cars.stop(c); cars.eye.x = 1e9; return window.one = c; };
    window.away = () => { if (me.mode !== 'foot') { me.v = 0; game.change(); } const c = window.one; if (!c) return; cars.free(c); const i = cars.all.indexOf(c); if (i >= 0) cars.all.splice(i, 1); if (c.group) cars.fold(c); window.one = null; };
    if (me.mode !== 'foot') game.change(); game.put(-204, 56, Math.atan2(-100, -66));
  }, name);
  await wait(4000); await page.evaluate(() => { place(); });
  for (const [level, x, z] of [['near', -3.2, 6.5], ['light', -3, 24], ['far', -3, 52]]) {
    await page.evaluate((x, z) => { const c = one, s = Math.sin(c.yaw), k = Math.cos(c.yaw), { me } = game; game.put(c.x + x * k + z * s, c.z - x * s + z * k, 0); me.yaw = Math.atan2(me.x - c.x, me.z - c.z); game.third(false); game.look.yaw = game.look.pitch = 0; }, x, z);
    await wait(2000); await shot(`parked_${level}`);
    const worn = await page.evaluate(() => one.level); if (worn !== ['near', 'light', 'far'].indexOf(level)) faults.add(`parked ${level}: wears level ${worn}`);
  }
  await page.evaluate(() => { away(); game.put(-204, 56, Math.atan2(-100, -66)); place(); game.change(); }); await wait(3500);
  const state = await page.evaluate(() => ({ mode: game.me.mode, modelled: !!game.car?.leaf })); if (state.mode !== 'car' || state.modelled === before) throw new Error(`unexpected car: ${JSON.stringify(state)}`);
  const look = (yaw, pitch, third = true) => page.evaluate((y, p, t) => { game.third(t); game.look.held = true; game.look.yaw = y; game.look.pitch = p; }, yaw, pitch, third);
  for (const [n, yaw] of [['back', 0.5], ['side', 1.5], ['front', 2.6], ['right', -2.3]]) { await look(yaw, -0.02); await shot(`driven_${n}`); }
  for (const [n, yaw, pitch] of [['ahead', 0, -0.12], ['right', -0.7, -0.35], ['left', 1.1, -0.1], ['behind', 2.6, -0.1]]) { await look(yaw, pitch, false); await shot(`cabin_${n}`); }
  if (!before && process.argv.includes('lights')) {
    // Hold each signal for the screenshot while the player continues to drive.
    for (const [label, yaw, tells, flags] of [['brake', .5, -1, { brakes: true }], ['reverse', -.5, 1, { back: true }], ['beam', 2.6, 2, { beam: true }]]) {
      await look(yaw, -.02);
      await page.evaluate(async (tells, flags) => {
        const { signs } = await import('/src/street/indicators.js');
        const car = game.car;
        window.restoreLights ??= car.lamps;
        car.lamps = { x: 0, y: 0 };
        signs({ tells, told: 0 }, .2, flags, window.restoreLights);
      }, tells, flags);
      await shot(`lights_${label}`);
    }
    await page.evaluate(() => { game.car.lamps = window.restoreLights; delete window.restoreLights; });
  }
  if (!before) {
  await look(-2.2, 0); await page.evaluate(() => { game.car.leaf.matrixAutoUpdate = true; game.car.leaf.rotation.y = -1.1; }); await shot('door');
  await page.evaluate(() => {   // one blow on the nose, one on the driver's door
    const c = game.car, g = c.group, [L, W, , base] = [c.kind.L, c.kind.W, 0, c.kind.base], V = g.position.constructor; c.leaf.rotation.y = 0;
    for (const [p, way, hard] of [[[-0.5, 0.55, -L / 2 + 0.1], [0, 0, 1], 14], [[-W / 2 + 0.05, 0.7, -base * 0.08], [1, 0, 0], 11]]) game.cars.dent(c, g.localToWorld(new V(...p)).toArray(), new V(...way).applyQuaternion(g.quaternion).toArray(), hard);
  }); await look(-2.5, 0); await shot('dented');
  await look(0, -0.12, false); await shot('dented_cabin');
  await page.evaluate(() => { game.cars.mend(game.car); game.cars.paint(game.car, 0x27466f); }); await look(-2.5, 0); await shot('mended');
  }
  if (times === 'times') {
    const rows = {};
    for (let i = 0; i < 4; i++) for (const fine of i % 2 ? [true, false] : [false, true]) {
      await page.evaluate((n, f) => { const k = game.cars.kinds[n]; away(); window.kept ??= k.fine; k.fine = f ? kept : null; game.put(-204, 56, Math.atan2(-100, -66)); place(); game.change(); game.look.held = false; game.look.yaw = 0; }, name, fine); await wait(2500);
      (rows[fine ? 'modelled' : 'by rule'] ??= []).push(await page.evaluate(() => new Promise((done) => {
        const ms = []; let last = 0; const first = performance.now(), step = () => { const t = performance.now(); if (last) ms.push(t - last); last = t; if (t - first < 4000) requestAnimationFrame(step); else { ms.sort((a, b) => a - b); done({ ms: +ms[ms.length >> 1].toFixed(2), slow: +ms[Math.floor(ms.length * 0.99)].toFixed(1), triangles: game.finisher.seen.triangles }); } }; requestAnimationFrame(step);
      })));
    }
    for (const [n, r] of Object.entries(rows)) console.log(n.padEnd(9), JSON.stringify(r));
  }
} catch (e) { faults.add(e.message); } finally { await browser.close(); }
console.log(faults.size ? `FAULTS\n${[...faults].join('\n')}` : `${name}: no faults that the game can tell; now look at ${OUT}`);
process.exit(faults.size ? 1 : 0);
