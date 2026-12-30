// PORT=5257 node scripts/checks/paths_routines_check.mjs [screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1190,height:720});
  const url=`http://localhost:${process.env.PORT || 5199}/playground/paths.html`;
  for (const trial of ['routine','detour']) {
    await page.goto(`${url}?crossing=${trial}`);
    await page.waitForFunction('window.playground');
    const result=await page.evaluate(()=>{
      const {stage,crowd,traffic,step}=playground;
      stage.renderer.setAnimationLoop(null);
      const r=crowd.routines.list[0], phases=[], crossings=[];
      let gap=Infinity, arrival, wait, id, lastZone;
      window.runUntil=phase=>{
        for (let i=0;i<1800;i++) {
          step(.05);
          const o=r.actor;
          if (!o || o.card!==r.who) throw Error('lost commuter');
          id=o.card.id;
          if (phases.at(-1)!==r.activity) phases.push(r.activity);
          if (o.zone && !lastZone) crossings.push(o.x);
          lastZone=o.zone;
          if (r.activity==='work') arrival??=traffic.time;
          if (r.activity==='return') wait??=traffic.time-arrival;
          for(const c of traffic.all) if (c.lane) {
            const {W,L}=traffic.kinds[c.name].k, dx=o.x-c.x,dz=o.z-c.z, a=Math.cos(c.yaw),b=Math.sin(c.yaw);
            gap=Math.min(gap,Math.hypot(Math.max(0,Math.abs(a*dx-b*dz)-W/2),Math.max(0,Math.abs(b*dx+a*dz)-L/2))-.24);
          }
          if (phase==='cross' ? o.zone && o.z>=30 : r.completed) {
            stage.render();
            return {id,phases,crossings,wait,gap,metres:r.metres,home:Math.hypot(o.x+10,o.z-21)};
          }
        }
        throw Error(`stalled at ${r.activity}`);
      };
      return window.runUntil('cross');
    });
    if (process.argv[2]) await page.screenshot({path:`${process.argv[2]}/${trial}.png`});
    const done=await page.evaluate(()=>window.runUntil('home'));
    console.log(trial,done);
    assert.equal(result.id,done.id);
    assert.deepEqual(done.phases,['out','work','return','home']);
    assert(done.wait>=9.95 && done.home<.65 && done.gap>0 && Number.isFinite(done.gap));
    assert(done.crossings.length===2 && done.crossings.every(x=>Math.abs(x-(trial==='routine'?0:-21))<1.3));
  }

  // The wall at x=-2 separates the observer from a rider four metres away.
  await page.goto(url); await page.waitForFunction('window.playground && playground.crowd.all.length');
  const reports=await page.evaluate(()=>{
    const {stage,crowd,police,traffic,me}=playground;
    stage.renderer.setAnimationLoop(null); document.querySelector('#seen').checked=false;
    const [o]=crowd.all; crowd.all=[o]; traffic.all=[];
    Object.assign(o,{x:-4,z:-3,y:0});
    Object.assign(me,{mode:'bike',x:0,z:-3,v:10,yaw:0});
    const stolen=police.witness(me,15)!==null;
    const update=()=>police.update(.05,{...me,long:.9,wide:.35},stage.camera,false);
    const lane=traffic.lanes[0], unit={force:'gut',crew:2,far:new Map([[lane,0]]),goal:{lane,s:0,foot:0}};
    unit.car={x:-6,z:-3,y:0,lane,holds:new Set(),v:4,s:10,stuck:0,chase:unit};
    police.units=[unit]; police.points=1.2; police.last={x:14,z:10}; police.wait=50; police.plan=50;
    update(); const behind=police.last;
    o.x=5; police.calls=0; update(); const visible=police.last;
    o.x=-4; me.z=-7; update(); const after=police.last, hunt=unit.hunt;
    unit.car.x=5; police.look=0; update(); const live=unit.hunt?.z;
    unit.car.x=-6; me.z=-9; update();
    return {stolen,behind,visible,after,hunt,live,lost:unit.hunt,last:police.last};
  });
  console.log(reports);
  assert(!reports.stolen && reports.behind.x===14 && reports.visible.x===0);
  assert.deepEqual(reports.after,reports.visible);
  assert(!reports.hunt && reports.live===-7 && !reports.lost && reports.last.z===-7);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
