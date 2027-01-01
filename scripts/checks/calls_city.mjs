// PORT=5199 node scripts/checks/calls_city.mjs [screenshots]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=async name=>{if(process.argv[2]) await page.screenshot({path:`${process.argv[2]}/${name}.png`});};
  await page.setViewport({width:1100,height:680,hasTouch:true});
  await page.evaluateOnNewDocument(()=>localStorage.setItem('tarragona.language','es'));
  await page.goto(`http://localhost:${process.env.PORT||5199}/?at=-141,552,-149,550&r=75&plaza#skip`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction('window.game?.play.calls && getComputedStyle(document.querySelector("#loading")).opacity==="0"',{timeout:90000});
  const open=async()=>{await page.tap('#handset'); await page.waitForFunction('!mobile.hidden && !mobile.getAnimations().length');};
  await open(); await shot('phone'); await page.tap('[data-contact=taxi]');
  assert.match(await page.$eval('#mobile',e=>e.textContent),/Marca el destino/);
  await page.keyboard.press('Escape');
  const cash=await page.evaluate(()=>{ game.play.mark({name:'Rambla Nova',x:41,z:15}); return game.play.state.cash; });
  await page.keyboard.press('h'); await page.waitForFunction('!mobile.hidden && !mobile.getAnimations().length');
  await page.tap('[data-contact=taxi]'); await shot('price'); await page.tap('.dial');
  await page.waitForFunction('game.play.calls.taxi?.car');
  // Run the lane simulation without rendering the whole drive. Keep the bus
  // moving through the pickup and use the real vehicle and street geometry.
  const advance=async phase=>page.evaluate(phase=>{
    const {traffic:t,play:{calls},camera,me}=game;
    // No walkers are advanced in this loop. Release the crossings they held
    // and restore them before the next rendered frame.
    const held = [...game.crowd.marked].map(z=>[z,z.on,z.wait]);
    for(const [z] of held) z.on=z.wait=0;
    let last;
    for(let i=0;i<18000 && calls.taxi?.phase===phase;i++) {
      const c=calls.taxi.car;
      t.update(.08,[{...me,long:-9,wide:-9}],[],camera);
      if (i%100===0) last={lane:c.lane?.n,s:c.s,why:c.why,goal:calls.taxi.goal.lane.n,by:c.by?.name};
      calls.update(.08,camera);
    }
    for(const [z,on,wait] of held) Object.assign(z,{on,wait});
    t.draw();
    if (!calls.taxi && (phase==='coming'||!document.querySelector('#told').textContent.includes('Hemos llegado'))) throw Error(JSON.stringify(last));
    return calls.taxi?.phase;
  },phase);
  assert.equal(await advance('coming'),'waiting');
  const fare=await page.evaluate(()=>{
    const a=game.play.calls.taxi, p=a.goal.exit;
    Object.assign(game.me,p,{y:game.ground.top(p.x,p.z),yaw:Math.atan2(p.x-a.car.x,p.z-a.car.z)});
    return {price:a.fare.price,exit:a.fare.ride.goal.exit,length:a.fare.length};
  });
  await page.waitForFunction('game.play.calls.canBoard'); await shot('pickup'); await page.tap('#use');
  await page.waitForFunction('game.play.calls.riding'); await shot('aboard');
  assert.equal(await advance('riding'),undefined);
  assert.ok(await page.evaluate(({exit,price,cash})=>Math.hypot(game.me.x-exit.x,game.me.z-exit.z)<.4 && Math.abs(cash-game.play.state.cash-price)<.001,{...fare,cash}));
  // The rest of a ride left out: refused while the police are after him, then the same place and price, and the clock goes on.
  await page.evaluate(()=>{ game.put(-141,552,0); game.play.mark({name:'Rambla Nova',x:41,z:15}); });
  await new Promise(r=>setTimeout(r,500));
  await open(); await page.tap('[data-contact=taxi]'); await page.tap('.dial'); await page.waitForFunction('game.play.calls.taxi?.car');
  assert.equal(await advance('coming'),'waiting');
  const second=await page.evaluate(()=>{
    const a=game.play.calls.taxi, p=a.goal.exit;
    Object.assign(game.me,p,{y:game.ground.top(p.x,p.z),yaw:Math.atan2(p.x-a.car.x,p.z-a.car.z)});
    return {price:a.fare.price,exit:a.fare.ride.goal.exit,length:a.fare.length,cash:game.play.state.cash,time:game.trains.time};
  });
  await page.waitForFunction('game.play.calls.canBoard && document.querySelector("#use").textContent.includes("Subir al taxi")'); await page.tap('#use'); await page.waitForFunction('game.play.calls.riding');
  await new Promise(r=>setTimeout(r,1500)); await shot('skip');
  await page.evaluate(()=>game.play.police.report(1.2,'person',{x:game.me.x,z:game.me.z},true)); await page.waitForFunction('game.play.police.stars');
  await page.keyboard.press('e'); await new Promise(r=>setTimeout(r,700));
  assert.ok(await page.evaluate('!!game.play.calls.riding && document.querySelector("#told").textContent.includes("policía")'));
  await page.evaluate('game.play.police.clear()'); await page.keyboard.press('e'); const begun=Date.now();
  await page.waitForFunction('!game.play.calls.taxi',{timeout:30000});
  const end=await page.evaluate(({exit})=>({off:Math.hypot(game.me.x-exit.x,game.me.z-exit.z),cash:game.play.state.cash,time:game.trains.time,near:game.crowd.all.filter(o=>o.walker.group.visible && Math.hypot(o.x-exit.x,o.z-exit.z)<.6).length}),second);
  console.log('skipped',{...end,metres:Math.round(second.length),seconds:Math.round(end.time-second.time),took:(Date.now()-begun)/1000});
  assert.ok(end.off<.4 && Math.abs(second.cash-end.cash-second.price)<.001 && !end.near);
  assert.ok(end.time-second.time>second.length/5 && end.time-second.time<second.length/2);
  await new Promise(r=>setTimeout(r,800)); await shot('skipped'); assert.equal(await page.evaluate('game.play.state.cash'),end.cash);
  await page.evaluate(()=>game.put(-141,552,0));
  for(const kind of ['police','ambulance']) {
    await open(); await page.tap(`[data-contact=${kind}]`); await page.tap('.dial');
    await page.waitForFunction(k=>game.play.calls.active.get(k)?.car,{timeout:20000},kind);
  }
  assert.equal(await page.evaluate(()=>game.play.police.stars),0);
  await open(); await page.tap('.inbox'); await shot('messages');
  await page.evaluate(()=>{game.play.calls.reset();game.play.police.report(1.2,'person',{x:game.me.x,z:game.me.z},true);});
  await page.waitForFunction('game.play.calls.active.has("ambulance")');
  assert.deepEqual(errors,[]); console.log('Phone, fare, pickup, ride, payment and emergency calls passed',fare);
} finally {await browser.close();}
