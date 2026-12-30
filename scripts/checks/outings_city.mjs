// PORT=5257 node scripts/checks/outings_city.mjs [screenshot directory]
// Follow one neighbour to the bakery and home, keeping the body in view.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1000,height:600});
  await page.goto(`http://localhost:${process.env.PORT||5199}/?at=-385,82,-375,78&r=80&plaza#skip`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction('window.game && getComputedStyle(document.querySelector("#loading")).opacity==="0"',{timeout:90000});
  const start=await page.evaluate(()=>{
    const {crowd,camera,finisher,renderer,trains}=game;
    renderer.setAnimationLoop(null);
    const book=crowd.routines, r=book.outings.find(o=>o.place.id==='farinus_7162');
    if (!r) throw Error('no bakery trip');
    book.clock.minute=r.start-r.metres/r.who.look.pace/15+1/15; book.tick();
    // Isolate the pedestrian from random conversations and passing cars.
    for (const o of crowd.all) { crowd.leave(o); o.walker.group.visible=false; }
    const player={x:-385,z:82,y:0,v:0,yaw:0,long:-9,wide:-9};
    crowd.look(player.x,player.z); crowd.want=1; crowd.traffic=null;
    crowd.come(crowd.all[0],camera,true,r);
    const body=r.actor;
    window.followOuting=(phase,x)=>{
      for (let i=0;i<2500;i++) {
        trains.time+=.05;
        // From whichever side no wall hides the walker.
        const side=[5,-5].find(d=>game.blocks.free(body.x,body.z,body.x+1,body.z+d,body.y+1)>=1) ?? 5;
        camera.position.set(body.x+1,body.y+1.8,body.z+side);
        camera.lookAt(body.x,body.y+1,body.z); camera.updateMatrixWorld();
        crowd.update(.05,player,camera);
        if (r.actor!==body || body.card!==r.who || !body.walker.group.visible) throw Error('lost the shopper');
        if (r.activity===phase && (!x || Math.abs(body.x-x)<.15)) {
          crowd.group.updateMatrixWorld(true); finisher.render(false);
          return {phase,x:body.x,z:body.z,time:book.time};
        }
      }
      throw Error(`wanted ${phase}, stalled at ${r.activity} ${body.x},${body.z}`);
    };
    return {id:body.card.id,home:crowd.nodes[r.home],stay:r.minStay,bag:body.card.look.bag};
  });
  const stages=[];
  for(const [phase,x] of [['out',-400],['stay'],['return',-400],['home']]) {
    stages.push(await page.evaluate((phase,x)=>window.followOuting(phase,x),phase,x));
    if (process.argv[2]) await page.screenshot({path:`${process.argv[2]}/${phase}.png`});
  }
  const end=stages.at(-1);
  assert(Math.hypot(end.x-start.home[0],end.z-start.home[1])<1);
  assert(stages[2].time-stages[1].time>=start.stay && start.bag==='tote');
  assert.deepEqual(errors,[]);
  console.log({start,stages});
} finally { await browser.close(); }
