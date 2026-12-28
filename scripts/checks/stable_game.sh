#!/bin/bash
# A second game on port 5198 for the checks of houses: the one last committed, with the parts of the houses (src/fronts) and the
# descriptions as they are now. It goes on working while somebody has the rest of src/ half edited. house_check.mjs takes it by itself.
# usage: scripts/checks/stable_game.sh     (after a commit: when its game starts, it gets the tag `starts`, which the remote checks use too)
set -euo pipefail
cd "$(dirname "$0")/../.."
here=$PWD dir=${STABLE:-${TMPDIR:-/tmp}/tarragona_stable}
mkdir -p "$dir/src"
git archive HEAD index.html front.html src public package.json | tar -xf - -C "$dir" --exclude 'src/fronts'
rm -rf "$dir/src/fronts"
ln -sfn "$here/src/fronts" "$dir/src/fronts"; ln -sfn "$here/local" "$dir/local"; ln -sfn "$here/node_modules" "$dir/node_modules"
cat > "$dir/vite.config.js" <<'C'
export default { cacheDir: '.vite', resolve: { preserveSymlinks: true }, server: { hmr: false, fs: { strict: false }, watch: { ignored: ['**/local/**', '**/node_modules/**'] } } };
C
if ! curl -so /dev/null --max-time 5 http://localhost:5198/; then
  (cd "$dir"; nohup node node_modules/vite/bin/vite.js --port 5198 --strictPort > stable.log 2>&1 &)
  sleep 3
fi
cat > "$dir/try.mjs" <<'C'
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
const p = await b.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await p.goto('http://localhost:5198/?plaza#skip');
const ok = await p.waitForFunction('window.game', { timeout: 240000 }).then(() => true, () => false);
await b.close(); console.log(ok ? 'the stable game starts' : `THE GAME DOES NOT START: ${errors}`); process.exit(ok ? 0 : 1);
C
if (cd "$dir" && node try.mjs); then git tag -f starts HEAD > /dev/null
else  # back to the last one that did
  git archive starts index.html front.html src public package.json | tar -xf - -C "$dir" --exclude 'src/fronts'; exit 1
fi
