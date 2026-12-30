// PORT=5257 node scripts/checks/paths_zebra_check.mjs [optional screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser=await puppeteer.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1190,height:720});
  await page.goto(`http://localhost:${process.env.PORT || 5199}/playground/paths.html`);
  await page.waitForFunction('window.playground');
  assert.equal(await page.evaluate(()=>playground.crowd.edges.filter(e=>e.marked).length),4);
  for(const trial of ['zebra','shortcut']) {
    await Promise.all([page.waitForNavigation(),page.click('#'+trial)]);
    await page.waitForFunction('window.playground');
    const result=await page.evaluate(()=>{
      const {stage,step,traffic,crowd}=playground;
      stage.renderer.setAnimationLoop(null);
      const p=crowd.all[0], source=crowd.edges.find(e=>e.detour);
      let gap=Infinity, centre, waited=0, cars=0, yielded=false;
      const ticks=()=>{
        for(let i=0;i<1200;i++) {
          step(.05);
          if (p.held && p.v<.2) waited+=.05;
          for(const c of traffic.all) if(c.lane) {
            const {W,L}=traffic.kinds[c.name].k, dx=p.x-c.x,dz=p.z-c.z, a=Math.cos(c.yaw),b=Math.sin(c.yaw);
            const u=Math.max(0,Math.abs(a*dx-b*dz)-W/2),v=Math.max(0,Math.abs(b*dx+a*dz)-L/2);
            gap=Math.min(gap,Math.hypot(u,v)-.24);
            if(c.yields.size) yielded=true;
            if(c.v>1) cars++;
          }
          if(centre===undefined && p.z<=30) {centre=p.x;stage.render();return;}
          if(p.z<24 && Math.abs(p.x+10)<.75 && document.querySelector('#crossing span').textContent==='Ha llegado') return true;
        }
        return false;
      };
      window.complete=()=>{
        const arrived=ticks();
        const approach=crowd.ways[source.a].find(e=>e!==source);
        const test={e:approach,from:approach.a,to:source.a};
        let painted=0; crowd.seed=43148;
        for(let i=0;i<1000;i++) if(crowd.plan(test)[0].original===source) painted++;
        return {arrived,gap,waited,yielded,cars,painted};
      };
      ticks();return {centre,marked:!!p.e.marked,detour:!!source};
    });
    if(process.argv[2]) await page.screenshot({path:`${process.argv[2]}/${trial}.png`});
    const finish=await page.evaluate(()=>window.complete());
    console.log(trial,result,finish);
    assert(result.detour && result.marked===(trial==='zebra'));
    assert(Math.abs(result.centre-(trial==='zebra'?0:-10))<1.3);
    assert(finish.arrived && finish.gap>0 && finish.cars>0);
    assert(finish.painted>900 && finish.painted<1000);
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
