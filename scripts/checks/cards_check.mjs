// The cards of the neighbours (src/street/card.js): alike each time, shares as asked, nobody twice in the street, kept memory.
// usage: node scripts/checks/cards_check.mjs [OUTDIR]        PORT (5199) picks the server
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], host = `http://localhost:${process.env.PORT || 5199}`, browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, more); };
try {
  const page = await browser.newPage(), run = (f, ...q) => page.evaluate(f, ...q), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)); page.on('pageerror', (e) => { bad++; console.log('error', e.message.slice(0, 400)); });
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`${host}/playground/cards.html`); await page.waitForFunction('document.querySelectorAll("tr").length > 100'); if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: `${out}/cards.png` }); }
  const sums = await run(async () => {
    const { card, LIVE } = await import('/src/street/card.js'), W = await (await fetch('/people/wardrobe.json')).json(), all = [0, 1, 2, 3, 4, 5, 12].flatMap((q) => Array.from({ length: LIVE }, (_, n) => card(W, q * 1000 + n))), share = (f, list = all) => list.filter(f).length / list.length;
    const total = Object.values(W.people).reduce((s, [m, w]) => [s[0] + m, s[1] + w], [0, 0]), tones = Object.groupBy(all, (c) => c.look.skin), big = Object.values(tones).filter((l) => l.length > 200);
    return { n: all.length, same: all.every((c) => JSON.stringify(c) === JSON.stringify(card(W, c.id))), looks: new Set(all.map((c) => JSON.stringify(c.look))).size, women: share((c) => c.sex === 'woman'), wanted: total[1] / (total[0] + total[1]), ca: share((c) => c.language === 'ca'), hot: share((c) => c.temper === 'hot'), cash: all.reduce((s, c) => s + c.cash, 0) / all.length,
      young: all.filter((c) => c.age < 18 && c.items.includes('cigarettes')).length, byTone: big.map((l) => share((c) => c.language === 'ca', l)), wrong: all.filter((c) => c.voice && (W.card.voices[c.voice].sex !== c.sex || W.card.voices[c.voice].language !== c.language)).length };
  });
  check('the same number is the same person', sums.same); check('all look different', sums.looks === sums.n, `${sums.looks} of ${sums.n}`); check('women as in the census', Math.abs(sums.women - sums.wanted) < 0.03, `${sums.women.toFixed(3)} for ${sums.wanted.toFixed(3)}`);
  check('Catalan as in the survey', Math.abs(sums.ca - 0.379) < 0.03, sums.ca.toFixed(3)); check('a quarter are hot tempered', Math.abs(sums.hot - 0.25) < 0.03, sums.hot.toFixed(3)); check('cash about 25 euros', Math.abs(sums.cash - 25) < 3, sums.cash.toFixed(2));
  check('language does not go by the skin', sums.byTone.every((v) => Math.abs(v - 0.379) < 0.09), sums.byTone.map((v) => v.toFixed(2)).join(' ')); check('no tobacco below 18', !sums.young); check('voices fit sex and language', !sums.wrong, sums.wrong);

  await page.goto(`${host}/?play=new#skip`); await page.waitForFunction('window.game', { timeout: 300000 }); await wait(4); await run(() => game.go(1)); await wait(5);
  const about = () => run(() => { const { crowd } = game, on = [...crowd.all.filter((o) => o.walker.group.visible), ...crowd.sitting.filter((o) => o.seat)]; return on.map((o) => [o.card?.id, o.card?.quarter, o.card?.sex === o.walker.look.sex]); });
  const here = await about(), ids = here.map((o) => o[0]); check('everybody has a card', here.length > 5 && ids.every(Number.isFinite), `${here.length} people`); check('nobody is there twice', new Set(ids).size === ids.length); check('the body is that of the card', here.every((o) => o[2])); console.log('     quarters', [...new Set(here.map((o) => o[1]))].join(' '));
  const rose = await run(() => { const { crowd } = game, o = crowd.sitting.find((q) => q.seat); if (!o) return null; const { id } = o.card; crowd.scare(o.x, o.z, 5); return crowd.all.some((q) => q.card?.id === id) && crowd.all.every((q) => q.card); }); check('who rises from a bench in fright is still himself', rose === true, rose === null ? 'nobody sat near by' : '');
  const id = await run(() => { const o = game.crowd.all.find((q) => q.walker.group.visible); game.play.police.caught = () => {}; game.crowd.hit(o, 8); game.crowd.hit(o, 8); game.play.state.save(); return o.card.id; });
  check('it is remembered who was struck', await run((n) => game.play.state.recall(n)?.struck === 2, id)); check('and kept in the saved game', await run((n) => JSON.parse(localStorage.getItem('gtarraco.play')).people.some((p) => p.id === n && p.struck === 2), id));
  check('two hundred at most', await run(() => { const { state } = game.play, was = state.people; for (let i = 0; i < 300; i++) state.remember(90000 + i, 'struck'); const n = state.people.length; state.people = was; return n === 200; }));
  check('a game kept before has nobody', await run(() => { const { state } = game.play, was = state.kept, old = { ...was }; delete old.people; state.set(old); const ok = Array.isArray(state.people) && !state.people.length; state.set(was); return ok; }));
} finally { await browser.close(); }
process.exitCode = bad ? 1 : 0;
