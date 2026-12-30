// PORT=5257 node scripts/checks/cashier_check.mjs [screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error' && /shader|mission/i.test(m.text())) errors.push(m.text().slice(0,300));});
  await page.setViewport({width:1040,height:680});
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?at=-213,-204&r=80&play=new#skip`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction('window.game',{timeout:90000});
  const shot=async name=>{if(process.argv[2]) await page.screenshot({path:`${process.argv[2]}/${name}.png`});};
  const shop=async minute=>{
    await page.evaluate(m=>{
      const {play,trains}=game, p=play.places.get('bonarea_7621');
      if (m!=null) trains.time=trains.table.second(m);
      game.put(...(p.door??[p.x,p.z]),0);
    },minute);
    await page.waitForFunction('game.play.places.get("bonarea_7621").door');
    await page.evaluate(()=>game.put(...game.play.places.get('bonarea_7621').door,0));
    await page.waitForFunction('document.querySelector("#use").textContent.includes("BonÀrea")');
    await page.keyboard.press('KeyE');
    await page.waitForFunction('game.play.inside && document.querySelector("#shelf button") && getComputedStyle(document.querySelector("#curtain")).opacity==="0"');
    return page.evaluate(()=>game.play.cashier?.id??null);
  };
  const leave=async()=>{
    await page.click('#skip');
    await page.waitForFunction('!game.play.inside && getComputedStyle(document.querySelector("#curtain")).opacity==="0"');
  };
  // Begin on the last pavement of the commute and let the city's walkers
  // handle the approach. Keep the customer away from the shop entrance.
  const id=await page.evaluate(()=>{
    const {crowd,trains,play,camera}=game, book=crowd.routines;
    const r=book.list.find(q=>q.place.id==='bonarea_7621');
    const [x,z]=crowd.nodes[r.work];
    trains.time=trains.table.second(r.start)-3;
    book.tick(); crowd.look(x+12,z);
    const old=crowd.all[0];
    if(old) crowd.leave(old);
    crowd.come(old,camera,true,r);
    const player={x:x+12,z,y:100,v:0,yaw:0,long:.25,wide:.3};
    if (book.cashier(r.place)) throw Error('worker on duty before reaching work');
    for(let i=0;i<120 && r.activity==='out';i++) {
      trains.time+=.05; crowd.update(.05,player,camera);
    }
    if (r.activity!=='work' || r.actor?.card!==r.who) throw Error('worker failed to reach the shop');
    return r.who.id;
  });
  assert.equal(await shop(null),id);
  assert(await page.evaluate(()=>{
    const {crowd,play}=game, r=crowd.routines.list.find(q=>q.place.id==='bonarea_7621');
    return play.cashier===r.who && !r.actor && !crowd.all.some(o=>o.walker.group.visible && o.card.id===r.who.id);
  }));
  await shot('arrival');
  await leave();
  assert.equal(await shop(720),id);
  await shot('now');
  const money=await page.evaluate(()=>game.play.state.cash);
  await page.click('#shelf [data-item=poma]');
  await page.waitForFunction('game.play.state.bag.poma===1');
  assert.equal(await page.evaluate(()=>game.play.state.cash),money-.5);
  await page.evaluate(async()=>{
    const {room}=await import('/src/play/rooms.js');
    window.slip=room('supermarket').scene.getObjectByName('receipt');
  });
  await page.waitForFunction('window.slip?.visible && slip.position.z> -1.34',{timeout:5000});
  await shot('receipt');
  await page.waitForFunction('!slip.visible',{timeout:5000});
  await shot('resume');
  await leave();
  assert.equal(await shop(1320),null); await shot('relief'); await leave();
  assert.equal(await shop(720),id);
  assert(await page.evaluate(async()=>{
    const {room}=await import('/src/play/rooms.js');
    const scene=room('supermarket').scene;
    return scene.getObjectByName('receipt')===window.slip && scene.children.filter(o=>o.userData.actor).length===1;
  }));
  await leave();
  assert.deepEqual(errors,[]);
  console.log({id,shop:'bonarea_7621',purchase:'poma',relief:true,returned:true});
} finally {await browser.close();}
