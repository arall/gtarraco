// node scripts/checks/start_check.mjs: fresh Chrome, first picture and first response to pedalling.
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args:process.platform === 'win32' ? ['--use-angle=d3d11','--enable-gpu'] : process.platform === 'darwin' ? ['--use-angle=metal'] : []});
try {
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  page.on('pageerror', console.error);
  page.on('console', m => { if (m.type()==='error' && /shader|WebGL/i.test(m.text())) console.error(m.text()); });
  await page.setViewport({width:1440,height:900});
  await page.evaluateOnNewDocument(() => { performance.setResourceTimingBufferSize(3000); window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  for (let run = 0; run < (process.argv.includes('--repeat') ? 2 : 1); run++) {
  await page.goto(process.env.URL || 'http://localhost:5199/?bike&plaza', {waitUntil:'domcontentloaded'});
  await page.waitForSelector('#loading.gone',{timeout:150000});
  if (process.env.PROFILE) {
    const {profile} = await cdp.send('Profiler.stop');
    const totals = new Map(), nodes = new Map(profile.nodes.map(n=>[n.id,n]));
    for (const n of profile.nodes) for (const id of n.children||[]) nodes.get(id).parent=n;
    for (const n of profile.nodes) if(n.hitCount) for(let p=n;p;p=p.parent) {
      const {url,functionName,lineNumber}=p.callFrame;
      if (!url.includes('/src/')) continue;
      const key=`${url.split('/').pop().split('?')[0]}:${lineNumber+1} ${functionName}`;
      totals.set(key,(totals.get(key)||0)+n.hitCount);
    }
    console.log([...totals].sort((a,b)=>b[1]-a[1]).slice(0,30));
  }
  console.log(await page.evaluate(()=>({ready:performance.now(), stages:JSON.parse(localStorage['tarragona.loading']), marks:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('ride:')).map(m=>[m.name,Math.round(m.startTime)]), MB:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)/1e6})));
  await page.keyboard.down('w');
  await page.waitForFunction(()=>parseInt(document.querySelector('#speed span').textContent)>0, {timeout:120000});
  await page.keyboard.up('w');
  console.log('moving (ms)',await page.evaluate(()=>performance.now()));
  }
} finally { await browser.close(); }
