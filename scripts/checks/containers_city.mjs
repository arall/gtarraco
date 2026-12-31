// node scripts/checks/containers_city.mjs: every container of the town against the ground under its foot, all round. PORT (5199) picks the server, CHROME the browser.
// At most 3 cm in the air and 5 cm sunk. KNOWN are the places where the ground itself is wrong. Also: nobody gets through a row.
import puppeteer from 'puppeteer-core';

const AIR = 0.03, SUNK = 0.05, KNOWN = { '651,205': 'the terrain has a bank of 1 in 3 there', '845,-453': 'the terrain falls 1 in 2 across the pavement there' };
const browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0;
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 300)); });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?bike&plaza&notraffic#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await new Promise((r) => setTimeout(r, 10000));
  const rows = await page.evaluate(() => { const { ground, blocks, scene } = game; let rows; scene.traverse((o) => { rows ??= o.userData.rows?.[0]?.cans && o.userData.rows; });
    return rows.map(({ kind, x, z, turn, moved, well, half, cans, fine, thin }) => { let air = 0, sunk = 0, lean = 0;
      for (const [k, { wide }] of cans.entries()) { const e = fine[k].instanceMatrix.array, h = wide / 2 - 0.03; lean = Math.max(lean, Math.hypot(e[4], e[6]) / e[5]); for (let i = -8; i <= 8; i++) for (const [a, b] of [[i / 8, -1], [i / 8, 1], [-1, i / 8], [1, i / 8]]) { const p = [a * h, 0.03, b * 0.74], [X, Y, Z] = [0, 1, 2].map((n) => e[n] * p[0] + e[4 + n] * p[1] + e[8 + n] * p[2] + e[12 + n]), d = Y - ground.top(X, Z); air = Math.max(air, d); sunk = Math.max(sunk, -d); } }
      const c = Math.cos(turn), s = Math.sin(turn); let through = 0; for (let u = -half + 0.3; u < half; u += 0.5) for (const way of [1, -1]) { const at = (v) => ({ x: x + u * c + v * s, z: z - u * s + v * c }), p = at(-1.6 * way); let v = -1.6 * way; for (let i = 0; i < 70; i++) { p.x += s * way * 0.05; p.z += c * way * 0.05; blocks.push(p, 0.28, ground.top(p.x, p.z)); } v = (p.x - x) * s + (p.z - z) * c; const w = (p.x - x) * c - (p.z - z) * s; if (v * way > 0.75 && Math.abs(w) < half) through++; }
      return { kind, x, z, moved, well, air, sunk, lean, through, far: thin.geometry.index.count / 3 }; }); });
  for (const r of rows) { const name = `${Math.round(r.x)},${Math.round(r.z)}`, ok = r.air <= AIR && r.sunk <= SUNK && !r.through, known = KNOWN[name]; if (!ok && !known) bad++; console.log(ok ? 'ok   ' : known ? 'known' : 'BAD  ', r.kind, name, `air ${(r.air * 100).toFixed(1)} cm, sunk ${(r.sunk * 100).toFixed(1)} cm, lean ${r.lean.toFixed(2)}, moved ${r.moved.toFixed(1)} m${r.through ? `, ${r.through} ways through` : ''}${ok || !known ? '' : `: ${known}`}`); }
  console.log(`${rows.length} rows, ${bad} bad`); if (!rows.length) bad++;
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
