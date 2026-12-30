# Loading

- `stack()` in `src/city/surfaces.js` returns its texture at once, filled with the mean of each scan. The scans come after the files that the first picture needs (`fetchScans`), and one a frame once the ride has begun (`calmScans`).
- With `#skip` the game waits for all scans (`scansReady`), so that pictures taken by the scripts can be compared. `front.html` does the same.
- `ground`, `step` and `yards_ground` in `public/city/` are masks: they are kept as lossless WebP, never lossy. `scripts/city/build_city.py` and `scripts/ground/yards.py` write them.
- Compare loading times with a server that compresses, as GitHub Pages does, on a quiet machine, and take turns between the two versions: times drift by several seconds as the machine warms up.
- The loading screen shows `public/cover.webp`, the map behind the main menu, so that the one gives way to the other unseen. `scripts/checks/cover.mjs` makes it again when the plan of the town or its colours have changed.
- The main menu (`src/ui/title.js`) comes after it, over the same map. `#skip`, `?at`, `?bike`, `?plaza` and `?play` go straight to the town.
- `src/city/paving.js` lays the plainer version of a stretch when the eye comes within 700 m, a few milliseconds a frame. Within 295 m it is finished at once, for the old terrain has a hole there.
- Near paving tiles and fronts by rule are made while one rides, so they must leave little to be collected: points go into typed lists that are filled again (`Heap`, `Pieces`, `Corners` in `src/city/paving.js`, `Row` in `src/city/relief.js`, `lists` in `src/engine/tighten.js`). Make no small arrays there for a point or a face. What goes to the card is always a copy of its own. `node --expose-gc scripts/checks/garbage_check.mjs OUT.json [BEFORE.json]` lays them all without a browser, counts the garbage and compares every attribute and index with an earlier run.
- Idle `Heap` and `Row` pools keep up to 2 MiB of typed arrays each. `tighten` keeps up to 1 MiB of welding tables. These limits apply only to reuse: a large tile can still grow to its full size. Other working lists and the finished meshes are separate.
- The cathedral (`src/landmarks/cathedral_worker.js`) and the surveyed trees (`src/city/trees_worker.js`) are made in workers. A part that asks for heights of the ground stays in the main thread: landmarks change `ground.at` and `ground.top` by wrapping them, and functions cannot be sent to a worker.
- `src/engine/shaders.js` has the shaders compiled while the town is built: once when the streets stand, once more when people, cars and the station have come.
- On desktop in the full town, the relief of Els Despullats and the train lettering go to the card during loading. The 18 maps of the pedestal at the Balcó go one per frame within 72 m, before the switch to the fine model. The distance for showing it stays the same. A jump to the monument still loads what is missing on the first draw.
- Fronts that change from one version to another wear copies of their materials (`src/fronts/fade.js`). `prepare` asks for their shaders without waiting; until they are ready a front changes at once, without its fade. What comes and what goes share one shader, told apart by the uniform `leaving`.
- The paving has one shader for each of its `FAMILIES` (`src/city/paving.js`), asked for as soon as the paving is made. One for all kinds took a card some 9 s, and held up the ride when it was first needed.
- After the first frame the full desktop game checks for paving materials still missing a program. Where parallel compilation is available it requests just those materials before preparing the reflections. `node scripts/checks/paving_recheck.mjs` checks this without a browser.
- Buildings: `src/city/buildings.js` decides in the main thread (ground, fronts, blocks, porches) and writes a list of jobs; `src/city/shells.js` makes walls, roofs and terraces of it in a worker. What is added there must be plain data: no functions, no `ground`.
- `src/city/clearing_worker.js` draws the picture of where the old ground goes, in pages of 51 m; only places with a surveyed street have one. Sixteen pages make a layer: a graphics card need not take more than 256 layers, and the town has some 700 pages. `paving.userData.ready` tells when it is there, and nothing may be shown before.
- `ground.top` looks only at the stretches near a place. Ask for it by the ten thousand only where it is needed (`plan` in `src/ui/atlas.js` does so near the sea).

## Models and meshopt

- Railway tiles keep one colour per quad during construction. `railMesh` shares the two corners on its diagonal only where both triangles have exactly the same normal and the index saves space. `node scripts/checks/rail_mesh_check.mjs` checks the expanded triangles and bounds.

- `vite build` packs the baked models (`.bin`, `.glb`) in its output with meshopt: `scripts/engine/pack_models.mjs`. The files in `public/` stay as their scripts write them, and the dev server gives them out unpacked.
- Read a model with `fetchModel` of `src/engine/packed_model.js`. It opens both kinds and gives back the layout of the file in `public/`.
- A new `.bin` or `.glb` must be named in `MODELS` (with where its meshes lie) or in `GRIDS` (heights in rows) of that script. The build stops at one it does not know, and at one that does not come back whole.
- `node scripts/engine/pack_models.mjs` tells the sizes without writing anything.
- Triangles and points of figures and of the crowd are put in another order; nothing is lost. Numbers of the `.glb` are rounded: places to 1/65536 m, directions to 1/4096, places in pictures to 1/32768.
- Geometry made in the game: `tighten` of `src/engine/tighten.js` keeps equal points once and orders the triangles. Wait for `tightReady` first. Paving, walls, roofs, terraces and cars use it. Do not use it for what is seen through, nor where code counts on the place of a point.
