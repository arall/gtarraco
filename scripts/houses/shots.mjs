// Pictures of all kinds in one go.
// usage: node scripts/houses/shots.mjs JOBS.json OUTDIR     JOBS: a list of
//   "WALL"                              one wall alone beside its photograph (front_shot.mjs)
//   "WALL?view=close&cx=3&ch=1.7..."    the same with a view of its own (docs/fronts.md)
//   "view:NAME,x,h,z,tx,th,tz[,fov]"    the whole game from x, z and h metres over the ground, looking at tx, tz and th (over the ground there; above the sea when over 30)
// PORT=5240 takes the game of another worktree. AT=estacio (or x,z or a house; src/engine/zone.js) builds only what is near, for views that lie together.
// Name a close view WALL__NAME to wait for the full front and its fade before taking the shot.
// MAP_ONLY=1 skips street actors. RADIUS sets the radius in metres with AT.
//   "air:NAME,x,z,size"                 from straight above, a square of so many metres
import { execFile } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [file, out] = process.argv.slice(2), jobs = JSON.parse(readFileSync(file)), T = { protocolTimeout: 600000 };
mkdirSync(out, { recursive: true });
const walls = jobs.filter((j) => !/^(view|air):/.test(j)), views = jobs.filter((j) => /^(view|air):/.test(j));

// front_shot.mjs writes every picture of a wall to the same file: the walls go side by side, the pictures of one wall one after the other
const lots = Object.values(Object.groupBy(walls.map((j, i) => ({ i, wall: j.split('?')[0], query: j.split('?')[1] })), (j) => j.wall));
const shoot = ({ i, wall, query }, again = 2) => new Promise((done) => execFile(process.execPath, ['scripts/houses/front_shot.mjs', wall, ...(query ? [query] : [])], (e, a, b) => {
  // the browser lost the graphics card: once more, when the others have moved on
  if (again && /WebGL context/.test(a + b)) { setTimeout(() => shoot({ i, wall, query }, again - 1).then(done), 3000); return; }
  const name = query ? `${wall}_x${i}.png` : `${wall}.png`;
  try { copyFileSync(`local/fronts/${wall}${query ? '_x' : ''}.png`, `${out}/${name}`); console.log(name, e ? 'OLD PICTURE' : '', a.replace(/\s+/g, ' ').slice(0, 300)); } catch { console.log('NOT DONE', wall, (b || a).slice(0, 300)); }
  done();
}));
const work = async () => { for (let lot; (lot = lots.shift());) for (const j of lot) await shoot(j); };

const town = async () => {
  if (!views.length) return;
  const browser = await puppeteer.launch({ ...T, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-process-crash-limit', '--disable-domain-blocking-for-3d-apis'] : ['--use-angle=metal'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
    await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
    await page.setViewport({ width: 1280, height: 800 });
    const params = new URLSearchParams('bike&plaza');
    if (process.env.AT) params.set('at', process.env.AT);
    if (process.env.RADIUS) params.set('r', process.env.RADIUS);
    if (process.env.MAP_ONLY === '1') params.set('maponly', '1');
    await page.goto(`http://localhost:${process.env.PORT || 5199}/?${params}#skip`);
    await page.waitForFunction('window.game', { timeout: 300000 });
    const failed = new Set();
    for (const v of views) {
      const [kind, rest] = v.split(':'), [name, ...at] = rest.split(','), n = at.map(Number), air = kind === 'air';
      await page.setViewport(air ? { width: 1000, height: 1000 } : { width: 1280, height: 800 });
      const wall = !air && /^(c\w{14}_\d+)__/.exec(name)?.[1];
      if (failed.has(wall)) continue;
      const missing = await page.evaluate(([x, , z, tx, , tz], air, wall) => {
        if (air) { game.put(x, z, 0); return false; }
        const yaw = Math.atan2(x - tx, z - tz);
        const front = wall && game.relief.fronts.all.find(f => f.key === wall);
        if (!wall) { game.put(x, z, yaw); return false; }
        if (!front || front.failed) return true;
        // Stream the full front even when a courtyard forces a distant viewpoint.
        const dx = x - front.x, dz = z - front.z;
        const scale = Math.min(1, 21 / Math.max(1, Math.hypot(dx, dz)));
        game.put(front.x + dx * scale, front.z + dz * scale, yaw);
      }, n, air, wall);
      if (wall) {
        if (missing) {
          failed.add(wall);
          console.error('NOT DONE', name, 'missing front', wall);
          process.exitCode = 1;
          continue;
        }
        await page.waitForFunction(key => {
          const f = game.relief.fronts.all.find(front => front.key === key);
          if (!f || f.failed) throw new Error(`Missing front ${key}`);
          if (!f.near || f.mid || f.fade || f.asked || f.coming) return false;
          // Oblique views include neighbours whose tiles may still be loading.
          const { x, z, all } = game.relief.fronts;
          return all.every(n => {
            if (n.failed || (n.near && !n.fade && !n.coming) || (n.tile.far && !n.tile.none.has(n.place))) return true;
            const [ax, az] = n.left, dx = n.right[0] - ax, dz = n.right[1] - az;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
            return Math.hypot(ax + t * dx - x, az + t * dz - z) >= 55;
          });
        }, { timeout: 90000 }, wall).catch(error => {
          failed.add(wall);
          console.error('NOT DONE', name, error.message);
          process.exitCode = 1;
        });
        if (failed.has(wall)) continue;
        await new Promise(resolve => setTimeout(resolve, 650));
      } else await new Promise((r) => setTimeout(r, air ? 3000 : 8000));
      const data = await page.evaluate((n, air) => {
        const { camera: c, ground, scene, finisher, renderer } = game, was = [c.fov, c.near, scene.fog.near, scene.fog.far];
        if (air) {
          const [x, z, size] = n;
          c.position.set(x, ground.at(x, z) + 915, z); c.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
          c.fov = 2 * Math.atan(size / 1800) * 180 / Math.PI; c.near = 300; scene.fog.near = 5000; scene.fog.far = 20000;
        } else {
          const [x, h, z, tx, th, tz, fov] = n;
          c.position.set(x, ground.at(x, z) + h, z); c.lookAt(tx, th > 30 ? th : ground.at(tx, tz) + th, tz); c.fov = fov || 60;
        }
        c.updateProjectionMatrix(); c.updateMatrixWorld(); finisher.render(false);
        const picture = renderer.domElement.toDataURL('image/jpeg', 0.9);
        [c.fov, c.near, scene.fog.near, scene.fog.far] = was; c.updateProjectionMatrix();
        return picture;
      }, n, air);
      writeFileSync(`${out}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
      console.log(`${name}.jpg`, await page.evaluate(() => game.finisher.seen?.triangles ?? ''), 'triangles');
    }
  } finally { await browser.close(); }
};
await Promise.all([town().catch((e) => console.log('NOT DONE views', e.message.slice(0, 300))), work(), work(), work()]);
