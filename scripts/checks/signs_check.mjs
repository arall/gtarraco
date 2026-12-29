// Goes past the traffic signs of public/city/signs.json in the running game: is a board hidden by a wall, a pier or a traffic light, and where near by would it be free?
// usage: node scripts/checks/signs_check.mjs OUTDIR x z radius      needs `npm run dev`; PORT (5199) picks the server, CHROME the browser
// Writes a picture of every post, OUTDIR/<x>_<z>.jpg: look at them for signs that stand there twice, for some squares bring their own (BUILT in scripts/city/signs_build.py).
// Prints for each hidden one a line for CLEAR in signs_build.py; if its first place is the second one of a line there already, change that line instead. Trees, lamps and other things drawn in rows are not looked at.
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const [out, ...rest] = process.argv.slice(2), [cx, cz, reach] = rest.map(Number);
if (!out || !(reach > 0)) { console.error('usage: node scripts/checks/signs_check.mjs OUTDIR x z radius'); process.exit(1); }
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ protocolTimeout: 600000, headless: true, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
  page.on('console', (m) => { if (/no room for the sheet/.test(m.text())) console.log(m.text()); });
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.setViewport({ width: 800, height: 640 });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza&notraffic&at=${cx},${cz}&r=${reach + 60}#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 });
  const list = await page.evaluate(async () => (await fetch('/city/signs.json')).json()), posts = new Map();
  for (const s of list) if (Math.hypot(s[1] - cx, s[2] - cz) < reach) { const k = `${s[1]},${s[2]}`; if (!posts.has(k)) posts.set(k, []); posts.get(k).push(s); }
  let hidden = 0;
  for (const boards of posts.values()) {
    const [, x, z, t] = boards[0];
    await page.evaluate((x, z, t) => game.put(x + Math.sin(t) * 3, z + Math.cos(t) * 3, t), x, z, t);
    await new Promise((r) => setTimeout(r, 3000));
    const { first, best, picture } = await page.evaluate((x, z, boards) => {
      const { camera: c, ground, scene, finisher, renderer } = game, V = c.position.constructor, foot = ground.top(x, z), near = [], v = [new V(), new V(), new V()];
      scene.traverseVisible((m) => {
        if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.geometry.attributes.position) return;
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const b = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld); if (Math.hypot(b.center.x - x, b.center.z - z) > b.radius + 4) return;
        const P = m.geometry.attributes.position, I = m.geometry.index, N = I ? I.count : P.count;
        for (let k = 0; k < N; k += 3) {
          for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(P, I ? I.getX(k + j) : k + j).applyMatrix4(m.matrixWorld);
          const [xs, ys, zs] = ['x', 'y', 'z'].map((a) => v.map((p) => p[a]));
          if (Math.min(...xs) > x + 4 || Math.max(...xs) < x - 4 || Math.min(...zs) > z + 4 || Math.max(...zs) < z - 4 || Math.max(...ys) < foot + 1 || Math.min(...ys) > foot + 7) continue;
          if (v.every((p) => Math.hypot(p.x - x, p.z - z) < 0.47)) continue;   // the boards themselves and their post
          near.push(v.map((p) => p.clone()));
        }
      });
      const e1 = new V(), e2 = new V(), q = new V(), s = new V(), w = new V();
      const meets = (o, d, far) => near.some(([a, b, e]) => {
        e1.subVectors(b, a); e2.subVectors(e, a); q.crossVectors(d, e2); const det = e1.dot(q); if (Math.abs(det) < 1e-9) return false;
        s.subVectors(o, a); const f = s.dot(q) / det; if (f < 0 || f > 1) return false;
        w.crossVectors(s, e1); const g = d.dot(w) / det; if (g < 0 || f + g > 1) return false;
        const l = e2.dot(w) / det; return l > 0 && l < far;
      });
      /** How many of nine points of each board have something before them within 1.3 m, were the post at px, pz. */
      const covered = (px, pz) => {
        let n = 0;
        for (const [, , , t, , y, wide, high] of boards) {
          const d = new V(Math.sin(t), 0, Math.cos(t)), r = new V(Math.cos(t), 0, -Math.sin(t));
          for (const a of [-0.45, 0, 0.45]) for (const b of [-0.4, 0, 0.4]) if (meets(new V(px, foot + y + b * high, pz).addScaledVector(r, a * wide).addScaledVector(d, 0.02), d, 1.3)) n++;
        }
        return n;
      };
      const kerb = ground.top(x, z) - ground.at(x, z), first = covered(x, z); let best = [first, x, z];
      for (let r = 0.1; r <= 1.5 && best[0]; r += 0.1) for (let i = 0; i < 16; i++) {
        const px = x + Math.sin(i * Math.PI / 8) * r, pz = z + Math.cos(i * Math.PI / 8) * r;
        if (kerb > 0.05 && ground.top(px, pz) - ground.at(px, pz) < 0.05) continue;   // from the pavement into the road
        const n = covered(px, pz); if (n < best[0]) best = [n, px, pz];
      }
      // from where nothing stands between the camera and the post
      const y = Math.max(...boards.map((b) => b[5])) - 0.3, spots = [3, 2.2, 1.5].flatMap((far) => [0.3, -0.3, 0, 0.7, -0.7].map((o) => [far, boards[0][3] + o]));
      const [far, t] = spots.find(([l, a]) => { const d = new V(Math.sin(a), 0, Math.cos(a)); return !meets(new V(x, foot + y, z).addScaledVector(d, 0.2), d, l); }) || [1.2, boards[0][3]];
      c.position.set(x + Math.sin(t) * far, foot + y, z + Math.cos(t) * far); c.lookAt(x, foot + y, z); c.updateMatrixWorld(); finisher.render(false);
      return { first, best, picture: renderer.domElement.toDataURL('image/jpeg', 0.9) };
    }, x, z, boards);
    writeFileSync(`${out}/${x}_${z}.jpg`, Buffer.from(picture.split(',')[1], 'base64'));
    if (!first) continue;
    hidden++;
    const names = boards.map((b) => b[4].slice(5)).join(' + ');
    console.log(best[0] < first ? `(${x}, ${z}): (${best[1].toFixed(2)}, ${best[2].toFixed(2)}),` : `(${x}, ${z}): nothing better within 1.5 m`, ` ${names}, ${boards[0][0]}: ${first} of ${boards.length * 9} points hidden, there ${best[0]}`);
  }
  console.log('posts looked at', posts.size, 'with something before a board', hidden);
} finally { await browser.close(); }
