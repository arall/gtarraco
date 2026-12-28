// node scripts/houses/missing_letters.mjs : goes past every described wall in the whole game and lists the signs whose letters found no room.
// Ends with an error if there are any. PORT (5199) picks the server; TIMES=4 adds the far signs of a city four times as large.
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ protocolTimeout: 1200000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: { darwin: ['--use-angle=metal'], win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }[process.platform] || [] });
let bad = 1;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('error', e.message.slice(0, 200)));
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?plaza#skip`);
  await page.waitForFunction('window.game', { timeout: 240000 });
  const r = await page.evaluate(async (times) => {
    const s = game.relief.fronts, { letters, all } = s, nap = () => new Promise((f) => { const c = new MessageChannel(); c.port1.onmessage = f; c.port2.postMessage(0); });
    s.update = () => false;   // the game itself keeps still: here the walk is made
    const update = Object.getPrototypeOf(s).update.bind(s), lost = [], seen = new Set(), far = new Set(), tiles = [...s.tiles.values()], checkFar = () => { for (const t of tiles) if (t.far && (t.far.asked || 0) !== t.far.held.length) far.add(t.key); };
    // A larger city has more walls, not more signs on each: their far versions are held all the time, the near ones only round the rider.
    const none = () => ({ position: [], normal: [], uv: [], color: [], page: [] }), spare = [];
    if (times > 1) for (const [i, t] of tiles.entries()) for (const list of t.far?.held || []) for (let k = 1; k < times; k++) spare.push({ words: list[0].key.split('|').slice(2).join('|').split('').reverse().join('') + i + '.' + k, font: list[0].key.split('|')[1], ink: [0, 0, 0], box: [0, 9, 0, 0.3], o: [0, 0, 0], dx: [1, 0, 0], dh: [0, 1, 0], n: [0, 0, 1] });
    const extra = letters.fill(none(), spare, true).length;
    const spent = { place: 0, raise: 0 }, wrap = (o, k, name) => { const was = o[k]; o[k] = function (...a) { const t = performance.now(), v = was.apply(this, a); spent[name] = Math.max(spent[name], performance.now() - t); return v; }; };
    wrap(letters, 'place', 'place'); wrap(s, 'raise', 'raise');
    let most = 0, slow = 0; const left = new Set(all);
    let at = all[0];
    while (at) {   // from each wall to the nearest one not yet seen, as a rider would go
      const until = performance.now() + 60000;
      for (;;) { const t = performance.now(), busy = update(at.x, at.z); slow = Math.max(slow, performance.now() - t); if (!busy || performance.now() > until) break; await nap(); }
      for (const f of all) if (f.near && !f.mid && left.delete(f)) { seen.add(f.key); const { asked = 0, words } = f.near.userData, have = words?.length || 0; if (have < asked) lost.push([f.key, asked - have]); }
      checkFar(); left.delete(at); most = Math.max(most, letters.state().held);
      const here = at; at = null; let d = Infinity; for (const f of left) { const e = Math.hypot(f.x - here.x, f.z - here.z); if (e < d) { d = e; at = f; } }
    }
    return { walls: all.length, seen: seen.size, unseen: all.filter((f) => !seen.has(f.key)).map((f) => f.key), far: [...far], lost, words: [...letters.missing.keys()], state: letters.state(), most, slow: Math.round(slow), spent, extra, megabytes: Math.round(letters.data.length * 4 / 3 / 1048576) };
  }, +(process.env.TIMES || 1));
  console.log(`${r.seen} of ${r.walls} walls seen near by; pages at most ${Math.round(r.most * 100)} % in use, ${r.megabytes} MB; longest update ${r.slow} ms (one word ${Math.round(r.spent.place)}, a front made here and not in the worker ${Math.round(r.spent.raise)})`, r.state);
  if (r.extra) console.log(r.extra, 'more far signs were added');
  if (r.unseen.length) console.log('never came near:', r.unseen.join(' '));
  if (r.far.length) console.log('far tiles that lack letters:', r.far.join(' '));
  for (const [wall, n] of r.lost) console.log(wall, 'lacks', n);
  if (r.words.length) console.log('words without room:', r.words.join(' · '));
  bad = r.far.length || r.lost.length || r.words.length || r.unseen.length ? 1 : 0;
  if (!bad) console.log('every sign has its letters');
} finally { await browser.close(); }
process.exit(bad);
