# Loading

- `stack()` in `src/city/surfaces.js` returns its texture at once, filled with the mean of each scan. The scans come after the files that the first picture needs (`fetchScans`), and one a frame once the ride has begun (`calmScans`).
- With `#skip` the game waits for all scans (`scansReady`), so that pictures taken by the scripts can be compared. `front.html` does the same.
- `ground`, `step` and `yards_ground` in `public/city/` are masks: they are kept as lossless WebP, never lossy. `scripts/city/build_city.py` and `scripts/ground/yards.py` write them.
- Compare loading times with a server that compresses, as GitHub Pages does, on a quiet machine, and take turns between the two versions: times drift by several seconds as the machine warms up.
- The loading screen shows `public/cover.webp`, the first picture of the opening flight. `scripts/checks/cover.mjs` makes it again when the town has changed much.
- `src/city/paving.js` lays the plainer version of a stretch when the eye comes within 700 m, a few milliseconds a frame. Within 295 m it is finished at once, for the old terrain has a hole there.
- The cathedral (`src/landmarks/cathedral_worker.js`) and the surveyed trees (`src/city/trees_worker.js`) are made in workers. A part that asks for heights of the ground stays in the main thread: landmarks change `ground.at` and `ground.top` by wrapping them, and functions cannot be sent to a worker.
- `src/engine/shaders.js` has the shaders compiled while the town is built.
- Buildings: `src/city/buildings.js` decides in the main thread (ground, fronts, blocks, porches) and writes a list of jobs; `src/city/shells.js` makes walls, roofs and terraces of it in a worker. What is added there must be plain data: no functions, no `ground`.
- `src/city/clearing_worker.js` draws the picture of where the old ground goes, in pages of 51 m; only places with a surveyed street have one. Sixteen pages make a layer: a graphics card need not take more than 256 layers, and the town has some 700 pages. `paving.userData.ready` tells when it is there, and nothing may be shown before.
- `ground.top` looks only at the stretches near a place. Ask for it by the ten thousand only where it is needed (`plan` in `src/ui/atlas.js` does so near the sea).
