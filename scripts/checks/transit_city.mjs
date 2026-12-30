// PORT=5257 node scripts/checks/transit_city.mjs [screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>{if(process.argv[2]) await page.screenshot({path:`${process.argv[2]}/${name}.png`});};
  const url=`http://localhost:${process.env.PORT||5199}/?at=-141,552,-149,550&r=65&plaza#skip`;
  await page.setViewport({width:1100,height:680,hasTouch:true});
  await page.evaluateOnNewDocument(()=>localStorage.setItem('tarragona.language','es'));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const text=word=>page.waitForFunction(w=>document.querySelector('#use')?.textContent.includes(w),{timeout:35000},word);
  await page.waitForFunction('window.game && getComputedStyle(document.querySelector("#loading")).opacity==="0"',{timeout:90000});
  await text('Coger el 21'); await text('En la parada'); await shot('now');
  await page.tap('#use'); await text('Salir de la cola');
  await page.tap('#use'); await text('Coger el 21');
  await page.keyboard.press('e'); await text('Subiendo');
  await page.waitForFunction('game.play.transit.trip.elapsed>2.6'); await shot('boarding');
  await text('Bajar en Pilats'); await shot('riding');
  await page.keyboard.press('c');
  await page.waitForFunction('!game.play.transit.walker.group.visible'); await shot('seat');
  await page.keyboard.press('c');
  await page.tap('#use'); await text('Cancelar bajada');
  await page.keyboard.press('e'); await text('Bajar en Pilats');
  await page.keyboard.press('e'); await text('Cancelar bajada');
  await page.waitForFunction('game.play.transit.trip.car.v>1'); await shot('requested');
  const result=await page.evaluate(()=>{
    const {traffic:t,play,me}=game, service=t.riders, ride=play.transit, r=ride.trip;
    const seat=r.seat,car=r.car,exit=r.to.exit;
    if (r.actor.walker!==ride.walker || !r.requested || r.to.index!==1) throw Error('wrong passenger or destination');
    // Skip rendering the long stretch of road between the two stops.
    for(let i=0;i<8000 && r.phase==='riding';i++) {
      t.time+=.1;
      for (const c of service.buses) t.drive(c,.1,[],[]);
      service.update(.1); ride.follow();
    }
    if (r.phase!=='leaving') throw Error('missed Pilats: '+r.phase);
    return {seat,number:car.bus.number,x:exit.x,z:exit.z,mode:me.mode};
  });
  await text('Bajando en Pilats');
  await page.waitForFunction('!game.play.transit.trip');
  const d=await page.evaluate(({x,z})=>Math.hypot(game.me.x-x,game.me.z-z),result);
  assert(d<.2 && result.seat===1 && result.number===349);
  await page.keyboard.down('w');
  await page.waitForFunction('game.me.mode==="foot" && game.me.v>.6');
  await page.keyboard.up('w');
  await page.goto(url.replace('-141,552,-149,550','-343,491,-338,490'),{waitUntil:'domcontentloaded'});
  await page.waitForFunction('window.game && getComputedStyle(document.querySelector("#loading")).opacity==="0"',{timeout:90000});
  await text('En unos'); await shot('apodaca');
  await page.tap('#use'); await text('Salir de la cola'); await text(' min'); await shot('queue');
  for (const [language,word] of [['ca','En uns'],['en','In about']]) {
    await page.evaluate(code=>document.querySelector(`#language button[lang="${code}"]`).click(),language);
    await text(word);
  }
  assert.deepEqual(errors,[]);
  console.log('Touch, keyboard, both cameras, exit onto pavement and walking passed',result);
} finally {await browser.close();}
