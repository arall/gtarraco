// PORT=5257 node scripts/checks/riders_view.mjs [screenshot directory]
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:process.platform==='darwin'?['--use-angle=metal']:[]});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:1050,height:620});
  const base=`http://localhost:${process.env.PORT||5199}/playground/`;
  await page.goto(base+'riders.html?t=0');await page.waitForFunction('window.workshop');
  const stages=await page.evaluate(()=>workshop.stages.map(o=>o.phase));
  assert.deepEqual(stages,['approach','waiting','boarding','riding','leaving','walk','done']);
  for(const phase of stages) {
    await page.click(`[data-phase=${phase}]`);
    const state=await page.evaluate(()=>{
      const {trip,car}=workshop;
      const w=trip.actor.walker;
      return {phase:trip.phase,same:trip.who===trip.actor.card,finite:w.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)),wait:car.bus.wait};
    });
    assert(state.same && state.finite && state.phase===phase,phase);
    if (phase==='boarding'||phase==='leaving') assert(state.wait>.85);
    if (process.argv[2] && ['boarding','riding','leaving'].includes(phase)) await page.screenshot({path:`${process.argv[2]}/${phase}.png`});
  }
  await page.goto(base+'riders.html?queue&t=5');await page.waitForFunction('window.workshop');
  const queue=await page.evaluate(()=>{
    const {trip,riders,seek}=workshop;
    const ids=trip.from.queue.map(o=>o.who.id), gaps=trip.from.queue.slice(1).map((o,i)=>trip.from.queue[i].position.z-o.position.z);
    seek(25);
    const aboard=riders.trips.filter(o=>o.phase==='riding').map(o=>o.seat);
    seek(+document.querySelector('input').max);
    const done=riders.trips.every(o=>o.phase==='done'||o.phase==='away');
    seek(5);
    return {ids,gaps,aboard,done,again:trip.from.queue.map(o=>o.who.id)};
  });
  assert.equal(new Set(queue.ids).size,3);
  assert.deepEqual(queue.ids,queue.again);
  assert(queue.gaps.every(d=>Math.abs(d-.95)<.01) && queue.done);
  assert.deepEqual(queue.aboard,[0,1,2]);
  await page.goto(base+'buses.html');await page.waitForSelector('nav button');
  await page.select('#mode','sim');
  assert.equal(await page.$$eval('svg g[pointer-events="none"]',list=>new Set(list.map(g=>g.getAttribute('transform'))).size),3);
  assert.deepEqual(errors,[]);
  console.log(stages,'and three buses on the map');
} finally {await browser.close();}
