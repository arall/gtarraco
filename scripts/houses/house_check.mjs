// node scripts/houses/house_check.mjs HOUSE [HOUSE ...] : each house in the game beside its photograph, same place and lens.
// Writes local/checks/<house>.jpg (photo left, game right; a row a view). Trees and street furniture are left out of the game half.
// AT=<house> builds only what is near it (src/engine/zone.js): quicker, but houses far behind are missing in the picture. Not for a review.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const env = { ...process.env, PYTHONPATH: 'scripts/panos' }, python = (...a) => execFileSync(process.env.PYTHON || 'python3', a, { env, encoding: 'utf8' });
const PLACES = +(process.env.BROWSERS || 2);
const houses = [...new Set(process.argv.slice(2))];
if (!houses.length || houses.some(h => !/^c\w{14}$/.test(h))) throw new Error('Usage: house_check.mjs HOUSE [HOUSE ...]');
mkdirSync('local/checks', { recursive: true });
const output = h => `local/checks/${h}.jpg`;
const pending = [];
for (const h of houses) {
  // Keep the previous photograph for diagnosis, outside the accepted path.
  try {
    statSync(output(h));
    const dir = mkdtempSync('local/checks/.previous-');
    renameSync(output(h), `${dir}/${h}.jpg`);
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
const plan = JSON.parse(python('scripts/houses/house_views.py', '--plan', ...houses));
for (const h of houses) {
  const { error, missing } = plan[h];
  if (error) {
    console.error(`${h}: ${error}`, ...missing.map(n => `local/full/${n}`));
    process.exitCode = 1;
  } else pending.push(h);
}
if (!pending.length) process.exit(1);
const problems = (process.env.BUNDLED ? '' : python('scripts/houses/bundle_fronts.py')).split('\n').slice(1).filter((l) => process.argv.slice(2).some((h) => l.includes(h)));
if (problems.length) console.log(problems.join('\n'));
// Two browsers at most on this machine (BROWSERS sets another number), first come first served; places and tickets left behind by a crash are taken away.
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
mkdirSync('local/checks/.queue', { recursive: true });
const ticket = `local/checks/.queue/${Date.now()}_${process.pid}`;
writeFileSync(ticket, '');
let place = null;
while (!place) {
  const line = readdirSync('local/checks/.queue').sort().filter((t) => alive(+t.split('_')[1]) || rmSync(`local/checks/.queue/${t}`, { force: true }));
  if (line.indexOf(ticket.split('/').pop()) < PLACES) for (let n = 0; n < PLACES; n++) {
    const dir = `local/checks/.turn${n}`;
    try { if (Date.now() - statSync(dir).mtimeMs > 600000) rmSync(dir, { recursive: true }); } catch { /* free */ }
    if (!place) try { mkdirSync(dir); place = dir; } catch { /* taken */ }
  }
  if (!place) await new Promise((r) => setTimeout(r, 1000));
}
rmSync(ticket, { force: true });
process.on('exit', () => rmSync(place, { recursive: true, force: true }));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: { darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-process-crash-limit', '--disable-domain-blocking-for-3d-apis'] }[process.platform] || [] });
const page = await browser.newPage(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), errors = new Set();
let started = false;
page.on('pageerror', (e) => {
  errors.add(e.message.slice(0, 200));
  if (!started) setTimeout(() => { if (!started) { console.log('the game does not start', [...errors]); process.exit(1); } }, 60000);
});
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.add(m.text().slice(0, 200)); });
// The dev server reloads its pages when somebody saves in src/: not in the middle of a check.
await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await page.setViewport({ width: 1000, height: 750 });
// scripts/checks/stable_game.sh keeps a game that starts while somebody edits src/; LIVE=1 takes the one on 5199 all the same.
const stable = !process.env.PORT && !process.env.LIVE && await fetch('http://localhost:5198/').then((r) => r.ok, () => false);
await page.goto(`http://localhost:${process.env.PORT || (stable ? 5198 : 5199)}/?plaza${process.env.AT ? `&at=${encodeURIComponent(process.env.AT)}` : ''}#skip`);
await page.waitForFunction('window.game', { timeout: 240000 }).catch((e) => { console.log('the game does not start', [...errors], e.message); process.exit(1); });
started = true;
for (const house of pending) {
  utimesSync(place, new Date(), new Date());  // still at work
  const dir = mkdtempSync('local/checks/.render-');
  try {
  python('scripts/houses/house_views.py', house, dir);
  const views = JSON.parse(readFileSync(`${dir}/views.json`));
  if (!views.length) throw new Error(`${house}: no panorama sees it`);
  for (const [n, v] of views.entries()) {
    await page.evaluate((v) => {
      const front = game.relief.fronts.all.find(f => f.key === v.wall);
      if (!front) throw new Error(`Missing front ${v.wall}`);
      // Distant panoramas exceed the detail radius. Stream from closer to
      // the wall, then render from the exact panorama position below.
      const dx = v.eye[0] - front.x, dz = v.eye[2] - front.z;
      const scale = Math.min(1, 16 / Math.max(1, Math.hypot(dx, dz)));
      game.put(front.x + dx * scale, front.z + dz * scale, -v.az);
    }, v);
    await page.waitForFunction(key => {
      const front = game.relief.fronts.all.find(f => f.key === key);
      if (!front || front.failed) throw new Error(`Missing front ${key}`);
      return !!front.near && !front.mid && !front.fade && !front.asked && !front.coming;
    }, { timeout: 90000 }, v.wall);
    await wait(650);
    const url = await page.evaluate((v) => {
      const c = game.camera, fov = c.fov, hidden = [];
      // The streaming position can put the rider between the lens and the wall.
      const actors = game.crowd?.group?.parent;
      if (actors?.visible && actors !== game.scene) { actors.visible = false; hidden.push(actors); }
      game.scene.traverse((o) => { if ((o.isInstancedMesh || o.isSkinnedMesh || o.name === 'trees') && o.visible) { o.visible = false; hidden.push(o); } });
      try {
        c.position.set(...v.eye); c.up.set(0, 1, 0); c.fov = v.fov; c.updateProjectionMatrix();
        c.lookAt(v.eye[0] + Math.sin(v.az) * Math.cos(v.pitch), v.eye[1] + Math.sin(v.pitch), v.eye[2] - Math.cos(v.az) * Math.cos(v.pitch));
        c.updateMatrixWorld();
        game.finisher.render();
        return document.querySelector('#view').toDataURL('image/jpeg', 0.92);
      } finally {
        hidden.forEach((o) => { o.visible = true; }); c.fov = fov; c.updateProjectionMatrix();
      }
    }, v);
    writeFileSync(`${dir}/${n}_g.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
  python('-c', `
import cv2,numpy as np
R=[np.hstack([cv2.resize(cv2.imread('${dir}/%d_%s.jpg'%(n,s)),(1000,750)) for s in 'pg']) for n in range(${views.length})]
if not cv2.imwrite('${dir}/result.jpg',np.vstack(R),[1,88]): raise IOError('Cannot save check')`);
  renameSync(`${dir}/result.jpg`, output(house));
  console.log(house, `${output(house)} rows: ${views.map(v => v.wall).join(', ')}`);
  } catch (e) { console.error(house, e.message); process.exitCode = 1; }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
if (errors.size) console.log('errors', [...errors]);
await browser.close();
