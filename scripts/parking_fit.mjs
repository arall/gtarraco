// Moves the parked cars of public/cars/parking.json off the pavements as they stand in the game, where surveyed streets have other kerbs than the map.
// usage: node scripts/parking_fit.mjs     after scripts/parking.py, and before roads.py and lanes.mjs. PORT (5199) picks the server.
// All four wheels must stand on the carriageway: no kerb between them and the middle of the street. Places without room within 1.6 m are left out.
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const FILE = 'public/cars/parking.json', spots = JSON.parse(readFileSync(FILE));
const browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let out;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&notraffic#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 });
  out = await page.evaluate((spots) => {
    const { ground, blocks, cars, city } = game, WIDE = 0.9, LONG = 1.55, MOST = 1.6, D = 0.1;   // half of what the tyres of the widest car cover
    for (const c of cars.all) cars.free(c);
    const over = (x, z) => ground.top(x, z) - ground.at(x, z);
    const corners = ([x, z, yaw], w, l) => { const s = Math.sin(yaw), k = Math.cos(yaw); return [[-w, -l], [w, -l], [w, l], [-w, l]].map(([a, b]) => [x + a * k + b * s, z - a * s + b * k]); };
    const middle = (x, z) => {
      let best = null, most = 1e9;
      for (const r of city.roads) for (let i = 0; i + 1 < r.p.length; i++) {
        const [a, b] = [r.p[i], r.p[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), p = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(p[0] - x, p[1] - z);
        if (d < most) { most = d; best = p; }
      }
      return best;
    };
    /** Does the ground step up between the middle of the street and this place? */
    const pavement = (m, p) => {
      const l = Math.hypot(p[0] - m[0], p[1] - m[1]), n = Math.max(1, Math.ceil(l / 0.1)); let low = 1e9;
      for (let i = 0; i <= n; i++) { const h = over(m[0] + (p[0] - m[0]) * i / n, m[1] + (p[1] - m[1]) * i / n); low = Math.min(low, h); if (i > n * 0.3 && h - low > 0.07) return true; }
      return false;
    };
    const good = (s) => {
      const p = corners(s, WIDE, LONG), h = p.map((q) => over(...q));
      if (Math.max(...h) - Math.min(...h) > 0.03) return false;
      const m = middle(s[0], s[1]); return !p.some((q) => pavement(m, q));
    };
    /** Do two cars overlap? */
    const hits = (a, b) => {
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 5) return false;
      const p = corners(a, 0.93, 2.2), q = corners(b, 0.93, 2.2);
      return ![a[2], b[2]].some((yaw) => [[Math.cos(yaw), -Math.sin(yaw)], [Math.sin(yaw), Math.cos(yaw)]].some(([x, z]) => { const [u, v] = [p, q].map((l) => l.map((c) => c[0] * x + c[1] * z)); return Math.max(...u) < Math.min(...v) || Math.max(...v) < Math.min(...u); }));
    };
    const blocked = ([x, z, yaw]) => [-1.2, 0, 1.2].some((o) => { const p = { x: x + Math.sin(yaw) * o, z: z + Math.cos(yaw) * o }; return blocks.push(p, 0.85, ground.at(p.x, p.z)); });
    const steps = []; for (let a = -MOST; a <= MOST + 1e-6; a += D) for (let b = -MOST; b <= MOST + 1e-6; b += D) if (Math.hypot(a, b) <= MOST) steps.push([a, b]);
    // sideways first: along the row the neighbours stand
    steps.sort((p, q) => Math.hypot(p[0], p[1] * 1.3) - Math.hypot(q[0], q[1] * 1.3));
    const fine = spots.map(good), kept = spots.filter((_, i) => fine[i]), left = []; let moved = 0, far = 0;
    const result = spots.map((s, i) => {
      if (fine[i]) return s;
      const near = kept.filter((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) < 8), k = Math.cos(s[2]), n = Math.sin(s[2]);
      for (const [a, b] of steps) {
        const t = [Math.round((s[0] + a * k + b * n) * 100) / 100, Math.round((s[1] - a * n + b * k) * 100) / 100, s[2]];
        if (near.some((o) => hits(o, t)) || blocked(t) || !good(t)) continue;
        kept.push(t); moved++; far = Math.max(far, Math.hypot(a, b)); return t;
      }
      left.push(s.map(Math.round).slice(0, 2).join(' ')); return null;
    }).filter(Boolean);
    return { result, said: `${result.length} of ${spots.length} places stay, ${moved} moved, at most ${far.toFixed(1)} m`, left };
  }, spots);
} finally { await browser.close(); }
writeFileSync(FILE, JSON.stringify(out.result));
console.log(out.said); console.log('left out:', out.left.join(' | '));
