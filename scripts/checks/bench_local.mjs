// Serve the instrumented open build on loopback for the duration of a ride.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
const root = resolve('dist');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.wasm':'application/wasm'};
const server = createServer(async (req,res) => {
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root, path === '/' ? 'index.html' : '.'+path);
    if (!file.startsWith(root+sep)) throw Error('Invalid path');
    const body = await readFile(file);
    res.setHeader('Content-Type',types[extname(file)] || 'application/octet-stream');
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0,'127.0.0.1',done));
process.env.PORT = String(server.address().port);
process.env.URL = `http://127.0.0.1:${process.env.PORT}/?plaza${process.argv.includes('--cold') ? '&cold' : ''}`;
if (process.platform === 'win32') process.env.CHROME ??= 'C:/Program Files/Google/Chrome/Application/chrome.exe';
try {
  if (process.argv.includes('--start')) await import('./start_check.mjs');
  else await import('./ride_check.mjs');
} finally { server.close(); }
