// PORT=5257 node scripts/checks/riders_city.mjs [screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1050,height:620});
  await page.goto(`http://localhost:${process.env.PORT||5199}/?at=-144,551&r=65&plaza#skip`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction('window.game',{timeout:90000});
  const start=await page.evaluate(()=>{
    const {camera,renderer,traffic:t,finisher}=game;
    renderer.setAnimationLoop(null);
    const service=t.riders,c=t.buses[0],r=service.trips.find(o=>!o.shift && !o.from.index);
    const player={x:-144,z:551,y:7,yaw:0,long:.25,wide:.3,v:0};
    const body=c.bus.model.body;
    c.bus.model.draw(c); body.updateWorldMatrix(true,false);
    camera.position.set(8,2.6,-7).applyMatrix4(body.matrixWorld);
    camera.lookAt(camera.position.clone().set(1,1.3,-4.3).applyMatrix4(body.matrixWorld));
    camera.updateMatrixWorld();
    window.tickStation=()=>t.update(.05,[player],[],camera);
    t.update(0,[player],[],camera);
    for(let i=0;i<100 && r.phase==='waiting';i++) tickStation();
    if (r.phase!=='boarding') throw Error('missed first departure: '+r.phase);
    for(let i=0;i<100 && r.elapsed<r.path.legs[0].end+.3;i++) tickStation();
    t.group.updateMatrixWorld(true); finisher.render(false);
    return {buses:new Set(t.buses.map(c=>c.bus.model)).size,usable:service.valid.length,id:r.actor.card.id,phase:r.phase,v:c.v};
  });
  assert(start.buses===3 && start.phase==='boarding' && start.v===0);
  if (process.argv[2]) {
    await page.waitForFunction('getComputedStyle(document.querySelector("#loading")).opacity==="0"');
    await page.screenshot({path:`${process.argv[2]}/station.png`});
  }
  const ride=await page.evaluate(()=>{
    const {camera,traffic:t}=game, c=t.buses[0], service=t.riders;
    const r=service.trips.find(o=>!o.shift && !o.from.index);
    for(let i=0;i<480 && c.v<1;i++) tickStation();
    const here=camera.position.clone();
    camera.position.x+=150; service.draw(0,camera);
    if (r.actor) throw Error('kept distant body');
    camera.position.copy(here); service.draw(0,camera);
    const p=c.bus.model.body.worldToLocal(r.actor.walker.group.position.clone());
    return {id:r.actor.card.id,phase:r.phase,v:c.v,seat:p.toArray()};
  });
  assert(ride.phase==='riding' && ride.id===start.id && ride.v>0);
  assert(ride.seat.every((v,i)=>Math.abs(v-[-.86,.45,-1.1][i])<.001));
  assert.deepEqual(errors,[]);
  console.log({start,ride});
} finally { await browser.close(); }
