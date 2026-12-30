// Whole taxi rides in the running game with people, traffic and lights, some twenty times as fast as one plays, for nothing is drawn meanwhile.
// usage: PORT=5199 node scripts/checks/calls_rides.mjs [rounds]        for a ride that fails it writes where the taxi was every 10 s and what held it
import puppeteer from 'puppeteer-core';
const rounds = +(process.argv[2] || 2), browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
const TRIPS = [['estacio', -141, 552, 41, 15], ['rambla', -204, 56, -515, -151], ['ramon', -750, 50, -204, 56]]; let bad = 0;
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.log('ERROR', e.message)); await page.setViewport({ width: 640, height: 400 });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new#skip`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.game?.play.calls && getComputedStyle(document.querySelector("#loading")).opacity==="0"', { timeout: 240000 });
  await page.evaluate(() => {
    // One step of what moves in the street, in the order of frame() in src/main.js
    window.step = (dt) => {
      const { me, camera, crowd, traffic, play, cars, ground } = game, rides = play.calls.riding, p = { x: me.x, z: me.z, y: me.y, yaw: me.yaw, v: 0, long: .25, wide: .3 };
      camera.position.set(me.x + Math.sin(me.yaw) * 7, me.y + 3, me.z + Math.cos(me.yaw) * 7); camera.lookAt(me.x, me.y + 1.2, me.z); camera.updateMatrixWorld();
      crowd.update(dt, p, camera);
      const still = cars.all.filter((c) => c.left).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: 0, long: cars.kinds[c.name].L / 2, wide: cars.kinds[c.name].W / 2 }));
      traffic.update(dt, [rides ? { ...p, long: -9, wide: -9 } : p, ...still], [...crowd.all.filter((o) => o.walker.group.visible), ...play.agents], camera); play.calls.update(dt, camera);
    };
  });
  for (let n = 0; n < rounds; n++) for (const [name, x, z, tx, tz] of TRIPS) {
    const head = await page.evaluate(async (x, z, tx, tz) => { game.play.calls.reset(); game.settle(x, z, 0); await new Promise((r) => setTimeout(r, 1500)); game.play.state.cash = 50; game.play.mark({ name: 'Prova', x: tx, z: tz }); const o = game.play.calls.offer(); if (o.error) return o.error; await game.play.calls.request('taxi', game.me, o); return { length: Math.round(o.length), price: o.price }; }, x, z, tx, tz);
    const t0 = Date.now(); let time = 0, aboard = 0, s, held = 0, was = null; const lines = [];
    while (time < 1500) {
      s = await page.evaluate(() => {
        for (let i = 0; i < 300 && game.play.calls.taxi; i++) { const c = game.play.calls.taxi; if (c.phase === 'waiting') { const p = c.goal.exit; Object.assign(game.me, { x: p.x, z: p.z, y: game.ground.top(p.x, p.z) }); game.play.calls.use(); } step(1 / 30); }
        const c = game.play.calls.taxi, t = game.traffic, r = (v) => +(+v).toFixed(1); if (!c) return { over: document.querySelector('#told').textContent, cash: game.play.state.cash };
        const chain = []; let o = c.car; for (let k = 0; o?.lane && k < 7; k++, o = o.by) { chain.push(`${o.name} lane ${o.lane.n}${o.turn ? ' turning' : ''} ${r(o.s)}/${r((o.turn || o.lane).line.l)} why ${o.why} v ${r(o.v)} stuck ${r(o.stuck)} polite ${r(o.polite ?? 0)} next ${o.next?.to.n} yields ${o.yields.size} light ${o.lane.stop ? t.light(o.lane) : '-'}`); if (o.by === c.car) { chain.push('ring'); break; } }
        return { phase: c.phase, left: Math.round((c.metres.get(c.car?.lane) ?? 0) - (c.car?.turn ? 0 : c.car?.s ?? 0)), x: r(c.car?.x ?? 0), z: r(c.car?.z ?? 0), chain };
      });
      time += 10; if (s.over !== undefined) break; if (s.phase === 'riding' && !aboard) aboard = time;
      const stands = was && Math.hypot(was.x - s.x, was.z - s.z) < 2; if (stands) held += 10; was = s; lines.push(`   ${time} ${s.phase} left ${s.left} m ${s.x},${s.z}${stands ? `\n        ${s.chain.join('\n        ')}` : ''}`);
    }
    const ok = !!s.over && Math.abs(50 - s.cash - head.price) < .01; if (!ok) bad++;
    console.log(ok ? 'ok ' : 'BAD', n, name, JSON.stringify(head), `aboard ${aboard} s, all ${time} s, stands ${held} s, x${(time * 1000 / (Date.now() - t0)).toFixed(1)}`, s.over ?? ''); if (!ok) console.log(lines.join('\n'));
  }
  console.log(bad ? `${bad} bad` : 'all well'); process.exitCode = bad ? 1 : 0;
} finally { await browser.close(); }
