# Brief for an agent that builds landmarks

A three.js model of the real Tarragona, ridden through by bike. Landmarks are what people know best: they must be
recognised at once and hold up close by. Read `AGENTS.md`, `docs/data.md`, and see how `src/city/stands.js` and `src/city/seu.js` are made.

**Sources.** ICGC panoramas (`local/full`, more through `plates.fetch`; `scripts/panos/views.py` has positions and `TURN`), the orthophoto
(`scripts/panos/ground_views.py`: `ortho`), the height grid (`data/mdsn_e025.bin`, metres over ground, 1 m cells), OpenStreetMap (`data/map*.osm`).
Where no panorama reaches, photographs of Wikimedia Commons (API: commons.wikimedia.org/w/api.php; several sides, recent ones), and
published measures (museum, city, Wikipedia). Keep a list in `local/landmarks/<name>/sources.md`: file page, author, licence.
Photographs are read, never pasted on the model, and stay in `local/landmarks/`. Google Street View only to settle a doubt (rule 6 of `AGENTS.md`); nothing from Bing.

**Before modelling.** Assign one editor per building. Use OSM and LiDAR for footprint and height. The first Arena model based on them
had three doors where there was one and three rows of windows where there were two. Inspect real photographs from several angles,
including frontal and oblique views. In `sources.md`, list each face's door and window counts, rows, spacing, materials, signs and
roofline against the relevant views. Mark hidden details as uncertain. If a defining feature is unclear, seek another view before proceeding.

**Geometry.** Measure first: outline, heights, levels, the ground about it (steps, walls, slopes). Then build geometry with procedural
materials (`createMaterials` in `src/fronts/materials.js`, `houseMaterial`), one module a landmark in `src/landmarks/<name>.js`, data in
`public/city/` if there is much. Old pieces of the plan that stand in its place: `gone` in `local/plan_fixes.json`, then
`scripts/houses/parcels.py`; reread the file right before you change it, touch only your keys, and check
that nothing else changed in `local/city.json`. Deterministic, no `Math.random`.

**Figures.** `src/landmarks/figure.js` makes statues from joints: `person(joints, { dress: 'nude' | 'clothed' | 'robe', ... })`, own volumes and hanging cloth,
`carve(parts, facet)` for one smooth skin over them, `bronze()` for the metal. Its head says how. Another material needs only position and normal.
Look at one alone: `node local/landmarks/statue_shot.mjs` (see its head).

**Check.** Keep side-by-side comparisons private in `local/landmarks/<name>/`. Match each photo's camera position, height,
direction and field of view. Check every listed feature, correct mismatches and inspect fresh views after each change.
Ride the perimeter to verify that collision blocks walls and leaves paths clear. Check the silhouette across LOD transitions:
about 150,000 triangles nearby, a light version from afar by the distance rule of `docs/game_standards.md` (`src/engine/sight.js` hides what houses cover); frame rate as before.
`npm run build` must pass. Others work at the same time: small additions only in shared files (`src/main.js`, `src/landmarks/index.js`),
read again right before saving. One browser at a time on this Mac. No commit, no server start or stop, delete nothing that is not yours.

**Approval.** A reviewer who did not build the model must check the original photos, feature list and comparisons independently.
Return fixes for another review. Do not publish until the reviewer explicitly approves the current version.
Report in at most 10 lines: verdict, what is measured and what is guessed, triangles per LOD, what is still wrong.
