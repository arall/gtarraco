// Run with the dev server: node scripts/checks/map_links_check.mjs [local/addresses]
// Capture the outbound URLs without loading any third-party content.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2], base = `http://localhost:${process.env.PORT||5199}`;
if (out) mkdirSync(out,{recursive:true});
const browser = await puppeteer.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try {
  const page = await browser.newPage(), errors = [];
  const shot = name => out && page.screenshot({path:`${out}/${name}.png`});
  page.on('pageerror',e=>errors.push(e.message));
  await page.evaluateOnNewDocument(()=>{
    window.requests = [];
    window.open = (...args)=>window.requests.push(args);
  });
  async function check(maps, point) {
    const [href,tab,flags] = await page.evaluate(()=>window.requests.shift());
    assert.equal(tab,'_blank'); assert.equal(flags,'noopener,noreferrer');
    const url = new URL(href);
    assert.equal(url.origin,'https://www.google.com');
    assert.equal(url.pathname, maps ? '/maps/search/' : '/maps/@');
    assert.equal(url.searchParams.get('api'),'1');
    if (!maps) assert.equal(url.searchParams.get('map_action'),'pano');
    const pair = url.searchParams.get(maps ? 'query' : 'viewpoint');
    assert.match(pair,/^41\.1\d{5},1\.2\d{5}$/);
    if (point) assert.equal(pair,point);
    return pair;
  }
  const none = async () => assert.deepEqual(await page.evaluate(()=>window.requests),[]);
  const play = `${base}/playground/zones.html?at=Carrer%20Sant%20Francesc`;
  await page.setViewport({width:1440,height:920});
  await page.goto(play,{waitUntil:'networkidle0'});
  await page.click('button[lang=es]'); await shot('play-after');
  await page.mouse.move(897,460); await page.keyboard.press('g');
  await check(false,'41.116154,1.253003');
  await page.mouse.click(1058,621);
  await page.keyboard.down('Shift'); await page.keyboard.press('g'); await page.keyboard.up('Shift');
  const clicked = await check(true);
  assert.notEqual(clicked,'41.116154,1.253003');
  await page.click('#plus'); await page.click('.map-links button'); await check(false,clicked);
  await page.type('#search','google'); await none();
  await page.goto(`${play}&addresses=Sant%20Francesc%206-B`,{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>document.querySelector('#destination').textContent.includes('6-B'));
  await page.click('.map-links button:last-child'); await check(true,'41.116673,1.253547');
  await page.type('#addressSearch','g'); await none();
  await page.goto(`${base}/mapa.html?zones`,{waitUntil:'networkidle0'});
  await shot('map-after');
  await page.mouse.move(846,420); await page.keyboard.press('g');
  const aerial = await check(false);
  await page.mouse.click(846,420); await page.click('.map-links button:last-child'); await check(true,aerial);
  await page.click('#mode'); await page.keyboard.press('g'); await none();
  await page.setViewport({width:390,height:810,hasTouch:true,deviceScaleFactor:2});
  await page.goto(play,{waitUntil:'networkidle0'});
  await page.touchscreen.tap(195,227); await page.tap('.map-links button');
  await check(false,'41.116154,1.253003'); await shot('compare-touch');
  await none(); assert.deepEqual(errors,[]);
  console.log('PASS: Street View and Maps URLs, cursor, pin after zoom, portal 6-B, search, aerial mode, touch at DPR 2');
} finally { await browser.close(); }
