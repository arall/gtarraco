// Who comes at how many stars, the closed street and the helicopter, in the whole town. Pictures into OUTDIR.
// usage: node scripts/checks/forces_check.mjs OUTDIR        PORT (5199) picks the server
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...({ darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] ?? [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage(), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), shot = (n) => page.screenshot({ path: `${out}/${n}.png` }), run = (f, ...q) => page.evaluate(f, ...q), until = (f, s = 60) => page.waitForFunction(f, { timeout: s * 1000 }).then(() => true, () => false);
  page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`http://localhost:${process.env.PORT || 5199}/?play=new#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4);
  // Nobody is caught while we look; the stars stay as they are set
  await run(() => { const { police } = game.play; police.caught = () => {}; game.go(1); }); await wait(2);
  const POINTS = [0, 1.1, 2.5, 4.3, 6.6, 9.6], COME = [[], ['gut'], ['gut', 'mossos'], ['gut', 'mossos', 'mossos'], ['arro', 'mossos', 'mossos'], ['arro', 'gei', 'gei', 'mossos']];
  const look = (what) => run((w) => { const { police } = game.play, o = w === 'air' ? police.air : police.agents.find((a) => a.force === w) ?? police.units.find((u) => u.force === w)?.car; if (o) game.look.yaw = Math.atan2(game.me.x - o.x, game.me.z - o.z) - game.me.yaw; if (w === 'air') game.look.pitch = 0.45; return !!o; }, what);
  for (let n = 1; n <= 5; n++) {
    await run((p) => { const { police } = game.play, { me } = game; police.clear(); clearInterval(window.held); window.held = setInterval(() => { police.points = p; police.last = { x: me.x, z: me.z }; police.hidden = 0; }, 100); }, POINTS[n]);
    const all = await until(`JSON.stringify(game.play.police.units.map((u) => u.force).sort()) === '${JSON.stringify(COME[n])}'`, 90); check(`${n} stars`, all, JSON.stringify(await run(() => game.play.police.units.map((u) => u.force))));
    const force = [, 'gut', 'mossos', 'mossos', 'arro', 'gei'][n]; check(`${force} on foot`, await until(`game.play.police.agents.some((a) => a.force === '${force}')`, 90)); await look(force); await wait(0.3); await shot(`${n}_${force}`);
  }
  await run(() => game.play.police.air.leave()); await until('game.play.police.air.on && Math.hypot(game.play.police.air.x - game.me.x, game.play.police.air.z - game.me.z) < 120', 60); await look('air'); await wait(0.1); await shot('6_helicopter_comes');
  check('helicopter over him', await until('game.play.police.air.on && Math.hypot(game.play.police.air.x - game.me.x, game.play.police.air.z - game.me.z) < 70', 60)); await look('air'); await wait(0.2); await shot('6_helicopter');
  // Is it really drawn where it flies? Seen from beside it, with it and without it.
  const drawn = await run(() => { const { play, camera, renderer, scene } = game, a = play.police.air, c = camera.clone(), pixels = () => { renderer.setRenderTarget(null); renderer.render(scene, c); const k = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }).getContext('2d'); k.drawImage(renderer.domElement, 0, 0, 320, 180); return k.getImageData(0, 0, 320, 180).data; };
    c.position.set(13, 3, 0).applyQuaternion(a.model.quaternion).add(a.model.position); c.lookAt(a.x, a.y + 1.5, a.z); c.updateMatrixWorld(true); const one = pixels(), picture = renderer.domElement.toDataURL('image/jpeg', 0.9); a.model.visible = false; const two = pixels(); a.model.visible = true; let n = 0; for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 40) n++; return { share: n / 57600, picture }; });
  writeFileSync(`${out}/8_air.jpg`, Buffer.from(drawn.picture.split(',')[1], 'base64')); check('helicopter is drawn', drawn.share > 0.03, drawn.share.toFixed(3));
  await run(() => { clearInterval(window.held); game.play.police.clear(); game.look.pitch = 0; }); check('all gone', await run(() => { const { police } = game.play; return !police.units.length && !police.agents.length && !police.air.on && !police.block; }));
  // A street is closed: tried from the middle of lanes until one has room
  const shut = await run(() => { const { play, me, cars, traffic } = game, { police } = play; const before = cars.all.length;
    for (const q of traffic.lanes.filter((l) => l.line.l > 25)) { const p = q.line.at(5, {}), o = q.line.at(6, {}); traffic.look(p.x, p.z); const own = police.me; police.me = { x: p.x, z: p.z, y: police.ground.top(p.x, p.z), yaw: Math.atan2(p.x - o.x, p.z - o.z), v: 12 }; const at = police.ahead(); police.me = own; if (!at) continue; police.shut(at); return { at, cars: police.block.cars.length, more: cars.all.length - before }; } return null; });
  check('a street is closed', !!shut, JSON.stringify(shut)); if (shut) { await run(({ at }) => { game.play.police.points = 4.3; game.put(at.x + Math.sin(at.yaw) * 14, at.z + Math.cos(at.yaw) * 14, at.yaw); game.look.yaw = 0; }, shut); await wait(2.5); await shot('7_block'); check('its crew gets out', await until('game.play.police.agents.length > 0', 15)); await run(() => game.play.police.clear()); check('and opened again', await run(() => !game.play.police.block)); }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
