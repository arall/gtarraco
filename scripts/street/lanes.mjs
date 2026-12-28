// Fits the lanes of public/cars/roads.json into the streets as they stand in the game: off kerbs, parked cars, trees and posts. Then works out every turn.
// usage: node scripts/street/lanes.mjs     after scripts/street/roads.py, and again when streets, parking or paving change (roads.py first). PORT (5199) picks the server.
// Writes `next` of each lane: [lane, [[x, z] ...] the way there, turn in radians, [lane, number] ... turns that cross or join it]. Lanes and turns with no room are left out.
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const FILE = 'public/cars/roads.json', roads = JSON.parse(readFileSync(FILE));
if (roads.fitted) { console.error('these lanes are fitted already: run scripts/street/roads.py first'); process.exit(1); }
const browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let out;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300)));
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza&notraffic#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 });
  out = await page.evaluate((roads) => {
    const { ground, blocks } = game, HALF = 1.0, MOST = 3.2, D = 0.2, N = Math.round(MOST / D);
    const over = (x, z) => ground.top(x, z) - ground.at(x, z);
    /** Is one side of an axle here on the pavement and the other not? */
    const tilted = (x, z, dx, dz) => { const h = [-0.85, 0, 0.85].map((o) => over(x - dz * o, z + dx * o)); return Math.max(...h) - Math.min(...h) > 0.04; };
    /** What is wrong with a car standing here: 0 nothing, 1 a wheel on the pavement, 9 something in the way. */
    const bad = (x, z, dx, dz) => {
      const y = ground.at(x, z);
      if (!ground.inside(x, z, 12) || y < 0) return 9;
      for (const o of [-1, 1]) { const p = { x: x + dx * o, z: z + dz * o }; if (blocks.push(p, HALF, y)) return 9; }
      return [-2, -1.27, 0, 1.27, 2].some((o) => tilted(x + dx * o, z + dz * o, dx, dz)) ? 1 : 0;
    };
    const way = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    let moved = 0;
    const lanes = roads.lanes.map((q) => {
      // the cheapest line through a table of sideways steps
      const cost = [], from = [];
      q.p.forEach((c, i) => {
        const [dx, dz] = way(q.p, i); cost.push([]); from.push([]);
        for (let j = -N; j <= N; j++) {
          const o = j * D, w = bad(c[0] - dz * o, c[1] + dx * o, dx, dz) * 40 + o * o;
          let best = 0, low = i ? 1e9 : 0;
          if (i) for (let k = -N; k <= N; k++) { const v = cost[i - 1][k + N] + 14 * ((j - k) * D) ** 2; if (v < low) { low = v; best = k; } }
          cost[i].push(low + w); from[i].push(best);
        }
      });
      let j = cost.at(-1).indexOf(Math.min(...cost.at(-1))) - N; const p = [];
      for (let i = q.p.length - 1; i >= 0; i--) { const [dx, dz] = way(q.p, i), o = j * D; p.unshift([q.p[i][0] - dz * o, q.p[i][1] + dx * o]); if (Math.abs(o) > 0.3) moved++; j = from[i][j + N]; }
      const wrong = p.map((c, i) => bad(...c, ...way(p, i)));
      return { ...q, p, shut: wrong.some((w) => w === 9) || wrong.filter((w) => w === 1).length > Math.max(2, p.length * 0.25) };
    });
    // turns
    const starts = new Map(); lanes.forEach((q, i) => { if (!q.shut) { if (!starts.has(q.a)) starts.set(q.a, []); starts.get(q.a).push(i); } });
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), no = new Set(roads.no.map(String)), only = new Map(roads.only.map(([a, v, b]) => [`${a},${v}`, b]));
    let narrow = 0;
    for (const q of lanes) {
      q.next = [];
      if (q.shut) continue;
      const e = q.p.at(-1), [ex, ez] = way(q.p, q.p.length - 1), must = only.get(`${q.w},${q.b}`), list = [];
      for (const i of starts.get(q.b) || []) {
        const r = lanes[i]; if (r.b === q.a && r.w === q.w) continue;
        if (no.has(`${q.w},${q.b},${r.w}`) || (must !== undefined && must !== r.w)) continue;
        const s = r.p[0], [sx, sz] = way(r.p, 0), turn = wrap(Math.atan2(sz, sx) - Math.atan2(ez, ex));
        if (Math.abs(turn) > 2.75) continue;
        // from the right lane to the right, from the left one to the left, straight on in one's own
        const side = Math.abs(turn) < 0.5 ? 0 : Math.sign(turn);
        if (q.n > 1 && r.k !== 'round' && q.k !== 'round' && ((side > 0 && q.i > 0) || (side < 0 && q.i < q.n - 1))) continue;
        const want = side > 0 ? 0 : side < 0 ? r.n - 1 : Math.min(q.i, r.n - 1); if (r.i !== want) continue;
        const l = Math.hypot(s[0] - e[0], s[1] - e[1]), k = l * (0.36 + 0.12 * Math.abs(turn) / 1.57), A = [e[0] + ex * k, e[1] + ez * k], B = [s[0] - sx * k, s[1] - sz * k], n = Math.max(2, Math.ceil(l / 1.2)), p = [];
        for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; p.push([0, 1].map((c) => u * u * u * e[c] + 3 * u * u * t * A[c] + 3 * u * t * t * B[c] + t * t * t * s[c])); }
        if (l > 1 && p.some((c, j) => { const [dx, dz] = way(p, j); return blocks.push({ x: c[0] + dx, z: c[1] + dz }, 0.8, ground.at(...c)) || blocks.push({ x: c[0] - dx, z: c[1] - dz }, 0.8, ground.at(...c)); })) { narrow++; continue; }
        list.push([i, p, turn]);
      }
      q.next = list;
    }
    // what cannot be left any more is taken out too, but for the ends at the edge of the map
    const edge = (q) => { const [x, z] = q.p.at(-1); return Math.abs(x) > 1200 || Math.abs(z) > 900; };
    for (let gone = true; gone;) { gone = false; for (const q of lanes) { if (q.shut) continue; q.next = q.next.filter(([i]) => !lanes[i].shut); if (!q.next.length && !edge(q)) { q.shut = true; gone = true; } } }
    const kept = lanes.map((q, i) => i).filter((i) => !lanes[i].shut), number = new Map(kept.map((i, k) => [i, k])), final = kept.map((i) => lanes[i]);
    for (const q of final) for (const t of q.next) t[0] = number.get(t[0]);
    // which turns of a junction come within a car's width of each other
    const near = (p, r) => p.some(([x, z]) => r.some(([u, w]) => Math.hypot(x - u, z - w) < 2.1)), at = new Map();
    final.forEach((q, i) => q.next.forEach((t, j) => { if (!at.has(q.b)) at.set(q.b, []); at.get(q.b).push([i, j, t]); }));
    for (const all of at.values()) for (const [i, , t] of all) for (const [k, l, u] of all) if (i !== k && near(t[1], u[1])) t.push([k, l]);
    // straight stretches need no points between
    const thin = (p, d) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let far = 0, m = 0; for (let i = 1; i < p.length - 1; i++) { const v = Math.abs((p[i][0] - a[0]) * (b[1] - a[1]) - (p[i][1] - a[1]) * (b[0] - a[0])) / l; if (v > far) { far = v; m = i; } } return far < d ? [a, b] : [...thin(p.slice(0, m + 1), d).slice(0, -1), ...thin(p.slice(m), d)]; };
    const tidy = (p, d) => thin(p, d).map((c) => c.map((v) => Math.round(v * 100) / 100));
    for (const q of final) { q.p = tidy(q.p, 0.06); q.next = q.next.map(([i, p, turn, ...cross]) => [i, tidy(p, 0.03), Math.round(turn * 100) / 100, ...cross]); delete q.shut; delete q.w; }
    const km = (l) => (l.reduce((s, q) => s + q.p.slice(1).reduce((t, c, i) => t + Math.hypot(c[0] - q.p[i][0], c[1] - q.p[i][1]), 0), 0) / 1000).toFixed(1);
    return { roads: { fitted: true, groups: roads.groups, meet: roads.meet, lanes: final }, said: `${final.length} of ${lanes.length} lanes stay, ${km(final)} of ${km(lanes)} km; ${moved} points moved more than 30 cm; ${final.reduce((s, q) => s + q.next.length, 0)} turns, ${narrow} too narrow`, shut: lanes.filter((q) => q.shut).map((q) => [q.k, ...q.p[q.p.length >> 1].map(Math.round)]) };
  }, roads);
} finally { await browser.close(); }
// Cardenal Cervantes bends around Hello Nails. Keep the fitted junctions
// and identify the eastbound lane by its ends, independent of lane order.
const cervantes = out.roads.lanes.find(({ p }) =>
  Math.hypot(p[0][0] + 569.68, p[0][1] - 110.73) < 1 &&
  Math.hypot(p.at(-1)[0] + 503.49, p.at(-1)[1] - 151.92) < 1);
if (cervantes) cervantes.p.splice(1, cervantes.p.length - 2,
  [-563.65, 114.58], [-561.4, 116.35], [-558.8, 118.98], [-556.8, 120.62],
  [-552.36, 123.04], [-543.9, 127.71], [-527.52, 137.27], [-508.92, 147.88]);
writeFileSync(FILE, JSON.stringify(out.roads));
console.log(out.said); const by = {}; for (const [k] of out.shut) by[k] = (by[k] || 0) + 1; console.log('left out', by, out.shut.filter(([, x, z]) => Math.abs(x) < 500 && Math.abs(z) < 350).slice(0, 40).map((s) => s.join(' ')).join(' | '));
