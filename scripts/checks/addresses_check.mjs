// node scripts/checks/addresses_check.mjs [local/addresses] with the dev server running.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { addressIndex } from '../../src/city/addresses.js';

const rows = JSON.parse(readFileSync('public/city/addresses.json'));
const index = addressIndex(rows);
assert.equal(new Set(rows.map(r=>r.id)).size, rows.length);
for (const r of rows) {
  assert.ok(r.street && r.number && /^43\d{3}$/.test(r.postcode));
  assert.ok(Math.abs(r.p[0])<=1250 && Math.abs(r.p[1])<=950);
  assert.equal(index.byId(r.id),r);
}
const target = index.search('Sant Francesc 6B')[0];
assert.equal(target.number,'6-B');
assert.equal(target.postcode,'43003');
assert.equal(index.nearest(...target.p),target);
assert.equal(index.nearest(4000,4000),undefined);
assert.equal(index.search('Sant Francesc 5-15')[0].number,'5-15');
assert.equal(index.search('Casa de la Punxa')[0].street,'Avinguda de Pau Casals');
assert.equal(index.search('Catalunya 22D')[0].number,'22-D');
assert.equal(index.search('Misser Sitges 1').filter(x=>x.number==='1').length,2);
assert.equal(index.search('Sant Francesc 6B','43007').length,0);
const out=process.argv[2];
if (out) mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try {
  const p=await browser.newPage(), errors=[];
  const shot=name=>out && p.screenshot({path:`${out}/${name}.png`});
  p.on('pageerror',e=>errors.push(e.message));
  await p.setViewport({width:1440,height:920});
  await p.goto(`http://localhost:${process.env.PORT||5199}/playground/zones.html?addresses=${target.id}`,{waitUntil:'networkidle0'});
  await p.waitForFunction(id=>document.querySelector('#destination').textContent.includes(id),{},target.id);
  for (const lang of ['ca','en','es']) await p.click(`button[lang=${lang}]`);
  await shot('portal');
  await p.select('#place','Carrer Sant Francesc');
  await shot('street');
  await p.click('#none');
  for (const code of new Set(rows.map(r=>r.postcode))) {
    await p.select('#postcode',code);
    await p.waitForFunction(n=>document.querySelector('#addressCount').textContent===`${n}/${n}`,{timeout:4000},rows.filter(r=>r.postcode===code).length);
  }
  await p.select('#postcode','43003'); await shot('district');
  await p.type('#addressSearch','Sant Francesc 6-B'); await p.keyboard.press('Enter');
  assert.ok(await p.$eval('#destination',(e,id)=>e.textContent.includes(id),target.id));
  await p.setViewport({width:390,height:810}); await shot('mobile');
  await p.click('#portals'); assert.ok(await p.$eval('#addressTools',e=>e.hidden));
  assert.deepEqual(errors,[]);
  console.log(`PASS: ${rows.length} unique portals, ${new Set(rows.map(r=>r.postcode)).size} postcode filters, duplicate labels, ranges, 6-B, nearest and deep link ${target.id}`);
} finally { await browser.close(); }
