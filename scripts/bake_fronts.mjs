// npm run build:tiles — bake the public build's distant geometry using the game's own terrain and lettering.
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const out = 'dist/local/packed';
await mkdir(out, { recursive: true });
const server = await createServer({ base: '/', server: { host: '127.0.0.1', port: 5299, strictPort: false, hmr: false } });
await server.listen();
let browser;
try {
  browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const page = await browser.newPage();
  page.on('pageerror', console.error);
  await page.goto(server.resolvedUrls.local[0] + '?plaza#skip');
  await page.waitForFunction('window.game?.relief?.fronts?.tiles.size', { timeout: 180000 });
  const ids = await page.evaluate(() => [...game.relief.fronts.tiles.keys()]);
  const manifest = {};
  let bytes = 0;
  for (const id of ids) {
    const data = await page.evaluate(async key => {
      const { make } = await import('/src/fronts/make.js');
      const { encode } = await import('/src/fronts/binary.js');
      const fronts = game.relief.fronts;
      const walls = fronts.tiles.get(key).walls.map(f => {
        fronts.tread(f);
        return { spec: f.spec, left: f.left, right: f.right, foot: f.foot, street: f.street };
      });
      const made = await make(walls, false, false);
      if (made.none.length) throw Error(`Missing walls in ${key}`);
      const reader = new FileReader();
      const done = new Promise((resolve, reject) => { reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = reject; });
      reader.readAsDataURL(encode(made));
      return done;
    }, id);
    const compressed = gzipSync(Buffer.from(data, 'base64'));
    const name = createHash('sha256').update(compressed).digest('hex').slice(0,24) + '.bin';
    await writeFile(`${out}/${name}`, compressed);
    manifest[id] = name; bytes += compressed.length;
  }
  await writeFile(`${out}/index.json`, JSON.stringify(manifest));
  console.log(`${ids.length} tiles, ${(bytes/1e6).toFixed(2)} MB compressed`);
} finally {
  await browser?.close();
  await server.close();
}
