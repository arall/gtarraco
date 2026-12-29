// node scripts/checks/emt_shot.mjs local/checks/emt
import puppeteer from 'puppeteer-core';
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try {
  const page=await browser.newPage();page.on('pageerror',e=>console.error(e.message));
  await page.setViewport({width:1000,height:600});
  await page.goto('http://localhost:5199/playground/emt.html');
  await page.waitForFunction(()=>document.querySelector('output')?.value,{timeout:12000});
  await page.click('#sound');
  for(const t of [0,10]){
    await page.evaluate(t=>document.querySelector('input').value=t,t);
    await page.waitForFunction(t=>document.querySelector('output').value.includes(t?'Parada':'Frenada'),{},t);
    await (await page.$('canvas')).screenshot({path:`${process.argv[2]}-${t}.jpg`});
  }
  console.log(await page.$eval('#sound',b=>b.textContent));
} finally {await browser.close();}
