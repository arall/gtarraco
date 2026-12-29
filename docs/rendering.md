# Rendering and comparing rides

Paving yields after batches of up to 64 polygons and between meshes. A detailed tile enters the scene only when all its meshes are ready. The coarse version stays visible until then. On jumps, nearby coarse stretches still finish synchronously to cover the holes in the terrain.

Startup requests fronts within 100 m of the starting point. The final loading stage waits up to 350 ms for these requests, including worker initialization. Flat fronts and coarse paving remain visible while detailed geometry arrives. Paving generation yields between batches, with a target of 1.5–4 ms per frame depending on distance. Individual geometry operations can exceed that target.

The renderer switches to 85% resolution after two consecutive 90-frame windows with at least 30 frames slower than 21 ms each. It returns to full resolution after five windows with at least 81 frames at 17.5 ms or faster each. Run `node scripts/checks/frame_budget_check.mjs` and `node scripts/checks/front_start_check.mjs` for lightweight checks without Chrome.

Run `node scripts/checks/start_check.mjs` with the dev server running for a fresh Chrome profile at 1440 × 900. `ready` measures when the loading overlay starts fading. `moving` measures time from navigation until the speed display changes after pressing W. The main menu starts at street level. Use title_check.mjs to test direct entry; the default start_check URL bypasses the menu. Set `PROFILE=1` for CPU samples or `URL` to test a local production preview. Compare runs with the same server and network conditions.

The main renderer uses WebGL and smooths edges with four samples a pixel (MSAA), at up to 1.5 pixels for each of the screen's. `?aa=taa` takes temporal filtering instead, at up to 1.25: it is cheaper, but shifts the picture by part of a pixel every frame, and players saw a still scene tremble. It uses camera reprojection, depth rejection and neighbourhood clipping. Moving objects have no separate motion vectors. A long frame, a large camera change or a resize resets history.

`?lod=gpu` requests WebGPU compute for street furniture distance classes. It reads the classes back asynchronously. Instance uploads and rendering still use WebGL. CPU classification is the default and handles unavailable devices and jumps.

With the dev server running, compare `SPEED=30 node scripts/checks/ride_check.mjs`, `AA=taa SPEED=30 node scripts/checks/ride_check.mjs` and `LOD=gpu SPEED=30 node scripts/checks/ride_check.mjs` on an idle machine. Repeat runs and compare the slowest percentile too. Inspect foliage, signs and moving vehicles during turns.

`npm run build:tiles` needs Chrome (`CHROME` outside macOS). It generates the open build and bakes distant fronts from the same descriptions and terrain into `dist/local/packed/`. Deploy the manifest together with its build. A missing tile falls back to procedural generation. The regular `npm run build` skips baking. Both builds can cache generated distant tiles in IndexedDB. Near fronts use a separate in-memory cache.

## Finding what is slow

`P` opens the panel (`src/engine/debug.js`), `X` goes through the views; `?debug` begins with the panel. Percentages by kind are triangles in the picture. JS time by kind is its own update; sending the draws is counted apart. The GPU column needs `EXT_disjoint_timer_query_webgl2`: a button leaves each kind out of every other frame and takes the difference (some 15 s, with the picture hidden). Shadows are not in it, the values do not add up to the whole, and `<` marks what is lost in the noise. The picture sizes are estimates. The X-ray view shows only what is sent to the card: things bright behind a wall were not left out by `src/engine/sight.js`. Density uses the mean triangle of each mesh, so one crowded corner of a large mesh is better seen in the mesh view. The panel itself costs some CPU time.
