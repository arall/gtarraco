// PORT=5257 node scripts/checks/paths_blocked_check.mjs [screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1150,height:710});
  await page.goto(`http://localhost:${process.env.PORT||5199}/playground/paths.html?crossing=parked`);
  await page.waitForFunction('window.playground');
  const first=await page.evaluate(()=>{
    const {stage,crowd,step}=playground;
    stage.renderer.setAnimationLoop(null);
    const r=crowd.routines.list[0];
    window.follow=back=>{
      for(let i=0;i<1800;i++) {
        step(.05);
        const p=r.actor;
        if (p.tries || p.stuck>.3) throw Error('bumped into the parked car');
        if (back?r.activity==='return' && p.z<30:p.z>30) {
          stage.render(); return {x:p.x,blocked:!!r.blocked,id:p.card.id};
        }
      }
      throw Error('no crossing');
    };
    return window.follow(false);
  });
  if (process.argv[2]) await page.screenshot({path:`${process.argv[2]}/now.png`});
  assert(first.blocked && Math.abs(first.x+21)<1.3);
  await page.click('#removeCar');
  const second=await page.evaluate(()=>window.follow(true));
  assert(!second.blocked && Math.abs(second.x)<1.3 && first.id===second.id);
  assert.deepEqual(errors,[]);
  console.log({first,second});
} finally {await browser.close();}
