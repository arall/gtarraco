// Moves the parked cars of public/cars/parking.json off the pavements as they stand in the game, where surveyed streets have other kerbs than the map.
// usage: node scripts/street/parking_fit.mjs     after scripts/street/parking.py, and before roads.py and lanes.mjs. PORT (5199) picks the server.
// All four wheels must stand on the carriageway: no kerb between them and the middle of the street. Places without room within 1.6 m are left out.
// Then every car that stands along a kerb is drawn up to it and turned with it: [x, z, yaw, side], side 1 or -1 for the kerb at its right or left hand (x of the car),
// x and z for a car 1.8 m wide. src/street/cars.js moves narrower and wider ones so that all leave the same 3 cm. Cars set aslant keep three numbers.
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const FILE = 'public/cars/parking.json', spots = JSON.parse(readFileSync(FILE)).map((s) => s.slice(0, 3));
// the kerbs as they are drawn: those of the surveys, and those of the map where there is none
const names = [...JSON.parse(readFileSync('src/city/pavings.json')).map((n) => `ground/${n}`), 'balco', 'ferrers', 'prim'];
const pavings = names.map((n) => JSON.parse(readFileSync(`public/city/${n}.json`)));
const inside = (r, x, z) => r.reduce((odd, [ax, az], i) => { const [bx, bz] = r[(i + 1) % r.length]; return (az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax ? !odd : odd; }, false), rims = pavings.flatMap((d) => (d.outline ?? []).map((p) => p[0]));
const mapped = JSON.parse(readFileSync('public/city/street.json')).kerbs.flatMap((k) => k.slice(1).map((q, i) => [k[i], q].map((c) => c.slice(0, 2)))).filter(([a, b]) => !rims.some((r) => inside(r, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)));
const lines = [...mapped, ...pavings.flatMap((d) => (d.kerbs ?? []).map((k) => k.p))].map((l) => { const x = l.map((c) => c[0]), z = l.map((c) => c[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z), l]; });
const browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let out;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&notraffic#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 });
  out = await page.evaluate((spots, lines) => {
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
    /** Up to the kerb: how far its line lies at seven places beside the car, a line through them, and the car set along that. */
    const GAP = 0.03, REACH = 2.6, places = [-1.9, -1.27, -0.6, 0, 0.6, 1.27, 1.9]; let drawn = 0; const apart = [];
    const snug = (s, turns = 3) => {
      const k = Math.cos(s[2]), n = Math.sin(s[2]), m = middle(s[0], s[1]), side = (s[0] - m[0]) * k - (s[1] - m[1]) * n > 0 ? 1 : -1, found = [];
      const own = ([x, z]) => [((x - s[0]) * k - (z - s[1]) * n) * side, (x - s[0]) * n + (z - s[1]) * k];        // away from the street, and back along the car
      const near = lines.filter(([x0, z0, x1, z1]) => x0 < s[0] + 5 && x1 > s[0] - 5 && z0 < s[1] + 5 && z1 > s[1] - 5).flatMap(([, , , , l]) => l.slice(1).map((q, i) => [own(l[i]), own(q)]));
      for (const b of places) {
        const a = Math.min(...near.filter(([p, q]) => (p[1] - b) * (q[1] - b) <= 0 && p[1] !== q[1]).map(([p, q]) => p[0] + (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1])).filter((v) => v > 0 && v < REACH));
        if (a < REACH) found.push([b, a]);
      }
      if (found.length < 5) return s;
      const mb = found.reduce((t, f) => t + f[0], 0) / found.length, ma = found.reduce((t, f) => t + f[1], 0) / found.length;
      const slope = found.reduce((t, f) => t + (f[0] - mb) * (f[1] - ma), 0) / found.reduce((t, f) => t + (f[0] - mb) ** 2, 0), off = found.map(([b, a]) => a - ma - slope * (b - mb));
      if (Math.abs(slope) > 0.35 || Math.max(...off) - Math.min(...off) > 0.4) return s;        // set aslant, or a corner
      const move = side * (ma - slope * mb + Math.min(...off) - WIDE - GAP), t = [s[0] + move * k, s[1] - move * n, s[2] + side * Math.atan(slope), side];
      return turns > 1 ? snug(t, turns - 1) : t;
    };
    const last = result.map((s) => [...s]);
    result.forEach((s, i) => {
      const t = snug(s);
      if (!t[3]) return;
      if (blocked(t) || last.some((o, j) => j !== i && hits(o, t))) { apart.push(s.map(Math.round).slice(0, 2).join(' ')); return; }
      drawn++; last[i] = [Math.round(t[0] * 100) / 100, Math.round(t[1] * 100) / 100, Math.round(((t[2] + 2 * Math.PI) % (2 * Math.PI)) * 1000) / 1000, t[3]];
    });
    left.push('| something in the way at the kerb:', ...apart);
    return { result: last, said: `${last.length} of ${spots.length} places stay, ${moved} moved off pavements, at most ${far.toFixed(1)} m, ${drawn} drawn up to a kerb`, left };
  }, spots, lines);
} finally { await browser.close(); }
writeFileSync(FILE, JSON.stringify(out.result));
console.log(out.said); console.log('left out:', out.left.join(' | '));
