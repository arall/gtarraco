import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { packModels } from './scripts/engine/pack_models.mjs';

/** Keeps the notes made with the key N in local/notes/, each with a picture of the game (src/ui/review.js). */
const notes = {
  name: 'notes',
  configureServer(server) {
    // The map of what is done (mapa.html) is worked out afresh whenever it is asked for: about two seconds.
    server.middlewares.use('/local/street_map.json', (_, __, next) => { execFile('python3', ['scripts/houses/street_map.py'], () => next()); });
    server.middlewares.use('/notes', (req, res) => {
      if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
      const parts = [];
      let size = 0;
      req.on('data', (d) => { size += d.length; if (size > 2e7) req.destroy(); else parts.push(d); });
      req.on('end', () => {
        try {
          const { picture, ...note } = JSON.parse(Buffer.concat(parts)), at = new Date().toISOString(), name = `local/notes/${at.replace(/\D/g, '').slice(0, 17)}`;
          mkdirSync('local/notes', { recursive: true });
          writeFileSync(`${name}.json`, JSON.stringify({ at, ...note }, null, 1));
          if (picture) writeFileSync(`${name}.jpg`, Buffer.from(picture.split(',')[1], 'base64'));
          res.end('ok');
        } catch { res.statusCode = 400; res.end(); }
      });
    });
  },
};

/** What the game reads of local/. With photographs only for the private build, which must stay behind a password: see docs/data.md. */
const houses = (open) => ({
  name: 'houses',
  closeBundle() {
    for (const f of ['city.json', 'street_map.json', 'roofs.json', 'roof_colours.json', 'fronts_index.json', 'front_tiles', 'relief/relief.json', ...(open ? ['facades/index.json'] : ['facades', ...[0, 1, 2, 3].map((i) => `relief/walls_${i}.jpg`)])]) {
      cpSync(`local/${f}`, `${open ? 'dist' : 'dist-private'}/local/${f}`, { recursive: true });
    }
  },
});

let out;
/** No build goes out with its models unpacked; one that is not known stops it. */
const models = {
  name: 'models',
  apply: 'build',
  configResolved(config) { out = config.build.outDir; },
  async closeBundle() { await packModels(out); },
};

export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH || '/', // GitHub Pages serves the open copy from /<name of the repository>/
  plugins: [notes, models, ['private', 'open'].includes(mode) && houses(mode === 'open')],
  build: { outDir: mode === 'private' ? 'dist-private' : 'dist', rolldownOptions: { input: ['private', 'open'].includes(mode) ? ['index.html', 'mapa.html'] : 'index.html' } },
  worker: { format: 'es' },
  server: { watch: { ignored: ['**/local/**', '**/data/**', '**/dist-private/**'] } },
}));
