// PORT=5257 node scripts/checks/commutes_city.mjs [screenshot directory]
// A real stop and the live fleet, with other vehicles removed from the timing test.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1050,height:620});
  await page.goto(`http://localhost:${process.env.PORT||5199}/?at=-343,491&r=65&plaza#skip`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction('window.game',{timeout:90000});
  const start=await page.evaluate(()=>{
    const {camera,renderer,traffic:t,crowd,finisher,trains}=game;
    renderer.setAnimationLoop(null);
    const service=t.riders, book=crowd.routines;
    const r=service.workers.find(o=>o.shift.job==='pharmacist');
    if (!r) throw Error('missing pharmacy commute');
    const s=r.shift, p=r.outbound.from.front;
    book.clock.minute=s.start-1; book.tick();
    const step=()=>{
      t.time+=.1; trains.time+=.1; book.tick();
      for (const c of service.buses) t.drive(c,.1,[],[]);
      service.update(.1);
    };
    const waitFor=done=>{
      for(let i=0;i<22000 && !done();i++) step();
      if (!done()) throw Error(`stalled: ${s.activity} ${r.phase}`);
    };
    const render=()=>{
      for (const c of service.buses) c.bus.model.draw(c);
      t.group.updateMatrixWorld(true); service.draw(0,camera); finisher.render(false);
    };
    waitFor(()=>r.phase==='waiting');
    const y=crowd.ground.top(p.x,p.z);
    const wall=crowd.blocks.add([p.x-.5,p.z+.1],[p.x+.5,p.z+.1],y+2);
    const atStop=()=>service.buses.find(c=>c.bus.stop===r.from.index && c.bus.wait>0);
    waitFor(atStop);
    const missed=atStop();
    waitFor(()=>!missed.bus.wait);
    if(r.phase!=='waiting' || s.activity!=='out' || book.clock.minute<=s.start) throw Error('early arrival');
    wall.top=-Infinity;
    waitFor(()=>r.phase==='boarding' && r.elapsed>=r.path.legs[0].end+.25);
    const body=r.car.bus.model.body;
    r.car.bus.model.draw(r.car); body.updateWorldMatrix(true,false);
    camera.position.set(6,2.4,-7).applyMatrix4(body.matrixWorld);
    camera.lookAt(camera.position.clone().set(1,1.3,-4.4).applyMatrix4(body.matrixWorld)); camera.updateMatrixWorld();
    render();
    window.commuteTest={r,s,waitFor,render};
    return {id:r.actor.card.id,phase:r.phase,missed:missed.bus.number,boarded:r.car.bus.number,from:r.from.name,to:r.to.name,workers:service.workers.length};
  });
  assert(start.missed!==start.boarded && start.phase==='boarding');
  if (process.argv[2]) {
    await page.waitForFunction('getComputedStyle(document.querySelector("#loading")).opacity==="0"');
    await page.screenshot({path:`${process.argv[2]}/apodaca.png`});
  }
  const end=await page.evaluate(()=>{
    const {r,s,waitFor,render}=commuteTest;
    waitFor(()=>r.phase==='riding');
    render();
    if(r.actor.card!==s.who || s.actor) throw Error('lost or duplicated worker');
    waitFor(()=>r.phase==='done'); render();
    return {id:s.who.id,place:s.place.name,activity:s.activity,work:s.work===s.goal,freed:!r.actor && !r.car && r.seat===null};
  });
  assert(end.id===start.id && end.activity==='work' && end.work && end.freed);
  assert.deepEqual(errors,[]);
  console.log({start,end});
} finally { await browser.close(); }
