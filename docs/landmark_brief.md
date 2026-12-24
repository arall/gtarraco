# Brief for an agent that builds landmarks

A three.js model of the real Tarragona, ridden through by bike. Landmarks are what people know best: they must be
recognised at once and hold up close by. Read `AGENTS.md`, `docs/data.md`, and see how `src/stands.js` and `src/seu.js` are made.

**Sources.** ICGC panoramas (`local/full`, more through `plates.fetch`; `scripts/views.py` has positions and `TURN`), the orthophoto
(`scripts/ground_views.py`: `ortho`), the height grid (`data/mdsn_e025.bin`, metres over ground, 1 m cells), OpenStreetMap (`data/map*.osm`).
Where no panorama reaches, photographs of Wikimedia Commons (API: commons.wikimedia.org/w/api.php; several sides, recent ones), and
published measures (museum, city, Wikipedia). Keep a list in `local/landmarks/<name>/sources.md`: file page, author, licence.
Photographs are read, never pasted on the model, and stay in `local/landmarks/`. Do not use Google or Bing imagery.

**Way.** Measure first: outline, heights, levels, the ground about it (steps, walls, slopes). Then build geometry with procedural
materials (`createMaterials` in `src/fronts/materials.js`, `houseMaterial`), one module a landmark in `src/landmarks/<name>.js`, data in
`public/city/` if there is much. Old pieces of the plan that stand in its place: `gone` in `local/plan_fixes.json`, then
`scripts/parcels.py`; other agents use both tonight, so read the file again right before you change it, touch only your keys, and check
that nothing else changed in `local/city.json`. Collision must fit. Deterministic, no `Math.random`.

**Figures.** `src/landmarks/figure.js` makes statues from joints: `person(joints, { dress: 'nude' | 'clothed' | 'robe', ... })`, own volumes and hanging cloth,
`carve(parts, facet)` for one smooth skin over them, `bronze()` for the metal. Its head says how. Another material needs only position and normal.
Look at one alone: `node local/landmarks/statue_shot.mjs` (see its head).

**Check.** Compare with photographs from the same spot and lens; look at the new picture after every correction, near and from
afar. Then hand it to a fresh pair of eyes: go through it once more as a strict reviewer and mend what would annoy a local.
Budget: about 150,000 triangles near by, a light version from afar (`src/sight.js` hides what houses cover); frame rate as before.
`npm run build` must pass. Others work at the same time: small additions only in shared files (`src/main.js`, `src/landmarks.js`),
read again right before saving. One browser at a time on this Mac. No commit, no server start or stop, delete nothing that is not yours.

Report in at most 10 lines: what is there, what is measured and what is guessed, triangles, what is still wrong.
