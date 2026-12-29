// Takes a parked car in the real game, drives it along the nearest lane, slides, hits what is there and gets out. Pictures into OUTDIR.
// usage: node scripts/checks/drive_game_check.mjs OUTDIR        PORT (5199) picks the server
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
  const state = () => page.evaluate(() => ({ mode: game.me.mode, x: game.me.x, z: game.me.z, yaw: game.me.yaw, v: game.me.v, high: game.me.y - game.ground.top(game.me.x, game.me.z), slip: game.driving?.slip, walls: game.driving?.walls.size, tiles: game.driving?.tiles.size, movers: game.driving?.movers.size, up: game.car?.sprung?.map((w) => +(w.up * 100).toFixed(1)) }));
  const hold = async (keys, s) => { for (const k of keys) await page.keyboard.down(k); await wait(s); for (const k of keys) await page.keyboard.up(k); };
  await page.evaluateOnNewDocument(() => { const own = AudioBufferSourceNode.prototype.start; window.played = 0; AudioBufferSourceNode.prototype.start = function (...q) { if (!this.loop) window.played++; return own.apply(this, q); }; });
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza#skip`);
  await page.waitForFunction('window.game', { timeout: 300000 }); await wait(3);
  if (await page.evaluate(() => game.me.mode) === 'bike') await page.keyboard.press('KeyE');
  await page.evaluate(() => { const c = game.cars.all.map((c) => [Math.hypot(c.x + 204, c.z - 56), c]).sort((p, q) => p[0] - q[0])[0][1]; game.put(c.x - Math.cos(c.yaw) * 1.6, c.z + Math.sin(c.yaw) * 1.6, c.yaw); }); await page.waitForFunction('game.driving', { timeout: 60000 }); check('the physics have come', true); await wait(1);
  await page.keyboard.press('KeyE'); await wait(2); let a = await state(); check('stands on its wheels', a.mode === 'car' && Math.abs(a.high) < 0.12 && Math.abs(a.v) < 0.1, JSON.stringify(a)); await shot('1_parked');
  // out into the lane that is nearest
  await page.evaluate(() => { let best = null; for (const q of game.traffic.lanes) for (let i = 1; i < q.p.length; i++) { const [a, b] = [q.p[i - 1], q.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Math.hypot(a[0] - game.me.x, a[1] - game.me.z) - Math.min(l, 60); if (l > 25 && (!best || d < best.d)) best = { d, a, b }; } game.put(best.a[0], best.a[1], Math.atan2(best.a[0] - best.b[0], best.a[1] - best.b[1])); });
  await wait(1.5); a = await state(); await hold(['KeyW'], 3); let b = await state(); check('drives', Math.hypot(a.x - b.x, a.z - b.z) > 8, JSON.stringify(b)); await shot('2_drives');
  await page.evaluate(() => { game.most = 0; const look = () => { game.most = Math.max(game.most, Math.abs(game.driving.slip)); requestAnimationFrame(look); }; look(); });
  await page.keyboard.down('KeyA'); await page.keyboard.down('Space'); await wait(1); const c = { most: await page.evaluate(() => game.most) }; await shot('3_slides'); await page.keyboard.up('Space'); await page.keyboard.up('KeyA'); check('slides', c.most > 0.15, JSON.stringify(c));
  await hold(['KeyW'], 5); b = await state(); check('is still on the ground', Math.abs(b.high) < 0.6, JSON.stringify(b)); await shot('4_after');
  const cost = await page.evaluate(() => new Promise((done) => { const d = game.driving, own = d.update, t = []; d.update = function (...q) { const s = performance.now(); own.apply(this, q); t.push(performance.now() - s); if (t.length === 200) { d.update = own; t.sort((x, y) => x - y); done([t[100].toFixed(2), t[198].toFixed(2)]); } }; })); console.log(`the physics take ${cost[0]} ms a frame, ${cost[1]} ms at worst`);
  // Runs into one of each: put before it on the side from which the way is free
  await page.evaluate(() => { game.third(true); game.run = (x, z, away, y) => { const near = game.city.trees.filter(([a, b]) => Math.hypot(a - x, b - z) < away + 3); for (let i = 0; i < 24; i++) { const w = i * Math.PI / 12, s = Math.sin(w), c = Math.cos(w), px = x + s * away, pz = z + c * away; if (!near.some(([a, b]) => { const t = (a - x) * s + (b - z) * c; return t > -4 && Math.abs((a - x) * c - (b - z) * s) < 1.8; }) && [-1, 0, 1].every((q) => game.blocks.free(px + c * q, pz - s * q, x + c * q + s * 2.2, z - s * q + c * 2.2, y + 0.5) === 1) && Math.abs(game.ground.top(px, pz) - y) < 0.5) { game.put(px, pz, w); return true; } } return false; }; });
  const things = await page.evaluate(() => { const seen = new Map(); for (const l of game.blocks.cells.values()) for (const s of l) if (s.thing && s.top > 0 && Math.hypot(s.thing.x + 200, s.thing.z) < 600) { const k = s.thing.kind; if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(s.thing); } game.things = seen; return [...seen].map(([k, v]) => `${k} ${v.size}`); }); console.log('may fall:', things.join(', '));
  await page.evaluate(() => { const q = game.traffic.all.find((c) => c.lane); if (q) game.put(q.x + 4 * Math.cos(q.yaw), q.z - 4 * Math.sin(q.yaw), q.yaw); }); await wait(0.6);
  check('traffic is heard', await page.evaluate(() => game.updateAudio.others) > 0, `${await page.evaluate(() => game.updateAudio.others)} cars`);
  // no traffic here: a car that crosses would be hit first
  await page.evaluate(() => { const t = game.traffic; for (const c of t.all) if (c.lane) t.gone(c); t.come = () => false; game.tried = new Set(); });
  for (const kind of ['lamp1', 'hoop', 'bollard', 'signal', 'sign', 'parked']) for (let turn = 0; turn < 4; turn++) {
    const found = await page.evaluate((kind) => { for (const t of kind === 'parked' ? game.cars.all.filter((c) => Math.hypot(c.x + 200, c.z) < 600) : game.things.get(kind) ?? []) if (!game.tried.has(t) && game.run(t.x, t.z, kind === 'parked' ? 20 : 17, t.y)) { game.goal = t; game.tried.add(t); return true; } return false; }, kind);
    if (!found) { check(`a way to a ${kind}`, false); break; }
    await page.evaluate(() => { const k = game.knocks, own = k.own ??= k.heard; game.told = []; k.heard = (...q) => { game.told.push(`${(performance.now() / 1000).toFixed(2)} ${q[0]} ${q[1].toFixed(2)}`); own(...q); }; });
    await wait(1.5); await hold(['KeyW'], 2.9); await shot(`k_${kind}`); await hold(['Space'], 1.5); await shot(`l_${kind}`);
    const r = await page.evaluate((kind) => ({ fell: kind === 'parked' ? !!game.goal.hurt : game.knocks.fallen.has(game.goal), hurt: game.car.hurt, z: Math.hypot(game.me.x - game.goal.x, game.me.z - game.goal.z), tilt: kind !== 'parked' && game.knocks.fallen.get(game.goal)?.quaternion.toArray().map((v) => +v.toFixed(2)) }), kind); console.log('   heard:', (await page.evaluate(() => game.told)).join(', ')); if (r.fell || turn === 3) { check(`runs into a ${kind}`, r.fell, `at try ${turn + 1} ${JSON.stringify(r)}`); break; } console.log('missed a', kind, JSON.stringify(r));
  }
  // The dents of the own car, seen from before it on an open road
  await page.evaluate(() => { const q = game.traffic.lanes.filter((q) => q.line.l > 60).sort((a, b) => b.rank - a.rank)[0], a = q.line.at(30, {}), b = q.line.at(31, {}); game.put(a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z)); }); await wait(2);
  for (const [n, yaw] of [['m_nose', 2.6], ['m_side', 3.7]]) { await page.evaluate((yaw) => { game.look.yaw = yaw; }, yaw); await wait(0.6); await shot(n); }
  await hold(['Space', 'KeyS'], 0.1); for (let i = 0; i < 20 && Math.abs((await state()).v) > 2; i++) await hold(['Space'], 0.4);
  const harm = await page.evaluate(() => game.car.harm); check('knocks harm the car', harm && harm.engine + harm.bent.reduce((s, b) => s + b, 0) > 0.1, JSON.stringify(harm));
  check('knocks are heard', await page.evaluate(() => window.played) > 5, `${await page.evaluate(() => window.played)} sounds`);
  await page.keyboard.press('KeyE'); await wait(1); b = await state(); check('out again', b.mode === 'foot'); await shot('5_out');
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
