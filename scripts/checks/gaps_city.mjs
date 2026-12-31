// node scripts/checks/gaps_city.mjs: walks straight into every outer wall of every building of the town, every half metre, and tells where one ends up under its roof. PORT (5199), CHROME.
// Told apart from faults: porches and shops of described houses, passages of the map, yards and low roofs inside a plan (nothing over one's head), and MEANT. Start places that the street does not reach are left out.
import puppeteer from 'puppeteer-core';

const MEANT = { 274282056: 'amphitheatre, a model of its own', 85707695: 'amphitheatre, a model of its own', 77502863: 'station: the hall is open', c3636801CF5533F: 'the arch of Toda', c3836902CF5533F: 'porches of Pla de la Seu, drawn by seu.js', r20270010: 'cathedral, a model of its own' };
const browser = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0;
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 300)); });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza&notraffic#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await new Promise((r) => setTimeout(r, 3000));
  const { tried, found } = await page.evaluate(() => {
    const { city, blocks, ground, scene } = game, CELL = 20, cells = new Map(), list = city.buildings.map((b, k) => ({ b, k, r: b.r?.[0] })).filter(({ b, r }) => !b.gone && r?.length >= 6);
    const odd = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; return on; }, holds = ({ b, r }, x, z) => odd(r, x, z) && !b.r.slice(1).some((h) => odd(h, x, z));
    for (const e of list) { const xs = e.r.filter((_, i) => !(i % 2)), zs = e.r.filter((_, i) => i % 2); for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.max(...xs) / CELL; i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.max(...zs) / CELL; j++) { const key = `${i},${j}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(e); } }
    const housed = (x, z) => (cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some((e) => holds(e, x, z)), move = (p, dx, dz) => { p.x += dx; p.z += dz; blocks.push(p, 0.28, ground.top(p.x, p.z)); };
    /** Does one get 9 m away from here, by any way round? */
    const street = (x, z) => { const S = 0.4, seen = new Set(['0,0']), todo = [[0, 0]]; while (todo.length && seen.size < 1500) { const [i, j] = todo.shift(); if (Math.hypot(i, j) * S > 9) return true; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const key = `${i + a},${j + c}`; if (seen.has(key)) continue; const p = { x: x + i * S, z: z + j * S }; for (let n = 0; n < 4; n++) move(p, a * S / 4, c * S / 4); if (Math.hypot(p.x - x - (i + a) * S, p.z - z - (j + c) * S) > 0.05) continue; seen.add(key); todo.push([i + a, j + c]); } } return false; };
    let porches, tried = 0; const found = [], solids = []; scene.traverse((o) => { porches ??= o.userData.porches; });
    scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.userData.only && o.geometry.attributes.position?.array) { let p = o; while (p && !p.userData.porches) p = p.parent; if (p) solids.push(o); } });
    /** Height of the roof over a place, from the triangles of the houses. */
    const roof = (x, z) => { let high = -Infinity; for (const o of solids) { const g = o.geometry, s = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox); if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z) continue; const p = g.attributes.position, ix = g.index, n = (ix ?? p).count; for (let i = 0; i < n; i += 3) { const [a, c, d] = [0, 1, 2].map((q) => (ix ? ix.getX(i + q) : i + q)), ax = p.getX(a), az = p.getZ(a), bx = p.getX(c) - ax, bz = p.getZ(c) - az, cx = p.getX(d) - ax, cz = p.getZ(d) - az, D = bx * cz - bz * cx; if (Math.abs(D) < 1e-6) continue; const u = ((x - ax) * cz - (z - az) * cx) / D, v = (bx * (z - az) - bz * (x - ax)) / D; if (u < 0 || v < 0 || u + v > 1) continue; high = Math.max(high, p.getY(a) + u * (p.getY(c) - p.getY(a)) + v * (p.getY(d) - p.getY(a))); } } return high; };
    for (const e of list) {
      const { b, r } = e; if (b.yard) continue;
      for (let i = 0; i < r.length / 2; i++) {
        const a = [r[2 * i], r[2 * i + 1]], q = [r[(2 * i + 2) % r.length], r[(2 * i + 3) % r.length]], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.3) continue;
        const dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l, way = holds(e, (a[0] + q[0]) / 2 + dz * 0.05, (a[1] + q[1]) / 2 - dx * 0.05) ? -1 : 1, nx = dz * way, nz = -dx * way, m = Math.max(1, Math.round(l / 0.5)), hits = [];
        for (let c = 0; c < m; c++) {
          const s = (c + 0.5) / m * l, X = a[0] + dx * s, Z = a[1] + dz * s, from = { x: X + nx * 0.9, z: Z + nz * 0.9 }; if (!ground.inside(from.x, from.z, 14) || housed(from.x, from.z) || blocks.push({ ...from }, 0.28, ground.top(from.x, from.z))) continue; tried++;
          const p = { ...from }; for (let n = 0; n < 36; n++) move(p, -nx * 0.06, -nz * 0.06);
          if ((X - p.x) * nx + (Z - p.z) * nz > 0.8 && holds(e, p.x, p.z) && blocks.free(from.x, from.z, p.x, p.z, ground.top(from.x, from.z) + 1) === 1) hits.push({ s, from, p });
        }
        if (!hits.length) continue;
        const passage = city.passages.some((w) => w.some(([x, z], j) => { if (!j) return false; const [u, v] = w[j - 1], k = Math.hypot(x - u, z - v) || 1, t = Math.max(0, Math.min(1, ((hits[0].p.x - u) * (x - u) + (hits[0].p.z - v) * (z - v)) / k / k)); return Math.hypot(hits[0].p.x - u - (x - u) * t, hits[0].p.z - v - (z - v) * t) < 4; })), under = hits.filter(({ p }) => !porches.rooms.some((o) => porches.within(o, [p.x, p.z], 1)) && roof(p.x, p.z) > ground.top(p.x, p.z) + 1.9), reached = under.filter(({ from }) => street(from.x, from.z));
        found.push({ id: b.id, wall: i, ways: hits.length, under: under.length, reached: reached.length, passage, at: (reached[0] ?? hits[0]).from });
      }
    }
    return { tried, found };
  });
  const count = {}, say = (why) => { count[why] = (count[why] ?? 0) + 1; };
  for (const e of found) { const meant = Object.entries(MEANT).find(([id]) => e.id.startsWith(id))?.[1] ?? (!e.under ? 'porch, shop, yard or low roof' : e.passage ? 'passage' : !e.reached ? 'the street does not reach it' : null); if (meant) { say(meant); continue; } bad++; console.log('BAD ', e.id, `wall ${e.wall}, ${e.reached} ways in, at ${e.at.x.toFixed(1)},${e.at.z.toFixed(1)}`); }
  console.log(`${tried} tries, ${found.length} walls with an opening, ${bad} bad;`, Object.entries(count).map(([k, n]) => `${k}: ${n}`).join('; ')); if (!tried) bad++;
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
