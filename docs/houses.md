# Houses: how a whole house is described, checked and approved

One agent describes a whole house: every wall on a street, and its roof. Another one, who did not write it, approves it
or sends it back. The words for fronts are in `docs/fronts.md`; this is the way of working.

## What there is
- `local/zones.json`: the zones being worked on. Inside them `scripts/houses/parcels.py` replaces the old pieces by one piece a house.
- When a survey fence covers a photographed entrance, `open_fronts` in `local/plan_fixes.json` identifies the fence by its original `ends` and the parcel by ID. Set `edge` and optionally `last_edge` to the inclusive run of facade edges. Check the surviving fence ends and the thresholds from both sides after regenerating the plan.
- `extend_to` adds surveyed points for a recessed entrance or a gate beyond those edges. `modelled_fences` lists the endpoints of a complete fence replaced by the parcel's own geometry.
- `local/plates/houses.json`: `{house: {zone, year, use, at, walls: [{wall, len, high, views, depth, clean}]}}`.
  A wall is called `<house>_<edge>`. `high` comes from the roof survey and can be wrong: read the true height off the plate.
- `local/plates/<wall>_clean.jpg`: put together from several panoramas, trees and cars left out where possible. Read the layout here.
  It can hold ghosts, smears and doubled things, and grey where nothing was seen: confirm in the single views.
- `local/plates/<wall>_v0.jpg` to `_v3.jpg`: single panoramas. Read details here. `<wall>.jpg` has all of them and the Catastro photograph.
- Walls without views (`views: 0`): describe them plainly, after the rest of the house, and say so in the note.

Before describing a zone run `python3 scripts/houses/unseen_walls.py`: it lists walls that can be seen from a street but are not counted as fronts.

## Describing
1. Look at all the walls of the house first; decide storeys, heights, materials and colours once, for the whole house.
2. Write `local/fronts/<wall>.json` for each wall. Sections run from 0 to `len` without gaps. The parcel is one real house:
   use several sections only where the front really changes, or where a strip of the neighbour falls on the wall.
   Mouldings, cornices, storey lines and the ground floor meet at the corners at the same height, allowing for the slope of the street.
3. Specs that begin with "CARRIED OVER" were written for the old pieces: keep what is right, but check positions, ends and missing parts.
4. Write `local/houses/<house>.json`: `{"roof": "tiled" or "flat", "note": "..."}`. A house whose parts differ in height gets `bodies` too, see below.
5. Things that stand out (balconies, cornices, eaves, jutting storeys) look larger, higher and further from the middle on a plate than they are:
   at 18 m up, seen from 10 m away, a cornice 0.8 m out is read almost 2 m too high. `python3 scripts/houses/true_at.py <wall>_v0 x,h,out ...` gives the true place;
   to find `out` read one sharp corner in three views: `python3 scripts/houses/true_at.py <wall> v0:x,h v1:x,h v2:x,h`. Do this before reading heights. Authors and reviewers both use it, and `_clean` is not for measuring such parts.
6. Never invent lettering: what cannot be read is left out, graffiti without text are drawn as loops. Render rarely needs more than `wear` 0.25.
7. Colours are measured, not guessed: `python3 scripts/houses/colour_at.py local/plates/<wall>_v0.jpg x0,h0,x1,h1 white=x0,h0,x1,h1`
   takes the cast of shade away by something of known colour in the same light. Use single views, not the clean plate.

   When a tint looks wrong in the game although it was measured, `scripts/houses/tint_from_check.py` corrects it from the check picture
   (the same patch in photograph and game, both in sun or both in shade).

## Bodies: a house of several heights
Without `bodies` a house has one height and one roof, taken from its longest described front. A corner tower, a set-back top storey,
a low wing or a yard needs them, in `local/houses/<house>.json`:
```
"bodies": [{"ring": [[x, z], ...], "wall": 6, "top": 25.6, "roof": "tiled" | "flat" | "none", "note": "..."}]
```
- `ring`: outline in game metres, either way round. Together the bodies cover the outline of the house. Corners within 0.35 m of the outline,
  or of a body earlier in the list, are moved onto it. Where bodies overlap the highest one counts.
- `wall` and `top`: metres above the pavement at the middle of that edge of the house, which is what the `top` of a front is measured from:
  for a body behind a section, copy the section's `top`. The game ends the body 0.15 m lower by itself. The edge need not touch the body nor be described.
- `roof`: `none` is open ground behind a wall `top` high; a described wall there keeps its own height. A small or odd plan is drawn flat even if "tiled".
- Let bodies meet the front where its sections change; else a strip of blank wall shows over the lower section, or sky behind the higher one.
- Blank walls are made by the game: those of a body in the colour of the front it is measured from (`wall`), the bare sides of a house in that of its
  widest front, a little paler. Where a photograph shows another colour, give `"side": [r, g, b]`, for the whole house or in one of its `bodies`. Windows in set-back storeys cannot be described.
- Read the plan from the orthophoto (`ortho` in `scripts/panos/ground_views.py`), heights of what no street sees from `data/mdsn_e025.bin`
  (as in `scripts/houses/parcels.py`); it is smeared by 2 or 3 m at edges, so trust the fronts where they exist. Say in the `note` what comes from it.

Where a front has a cornice `eaves_wood` or `eaves_tile` at its top, the tiled roof goes on from it and has no underside there.
A step of less than 0.8 m between two described walls needs no description: it takes the height and colours of the lower one.

## Roofs all over the town
- Measured (`src/city/measured.js`): slopes, levels, stair heads and courts come from the LiDAR of the ICGC (`local/roofs.json`) for every building that has them. Described fronts
  stay as they are: the roof is moved to them, and what would stand over them at the front is lowered. A house with `bodies` keeps its bodies and gets nothing from the LiDAR.
  The two points below hold for `bodies`, for what was not measured, and with `?nolidar`.
- Tiled (`src/city/roofs.js`): all slopes of a plan rise equally to their ridges, 0.34 steep, flatter in broad plans. The few plans where this fails are drawn flat.
- Flat (`src/city/terraces.js`): the kind of floor (ceramic tiles, screed, gravel, sheets, paint) and its colour follow the brighter half of the orthophoto over the roof;
  no photograph is shown. Stair heads, chimneys, tanks, aerials and the like are guesses, always the same for the same house. Behind described
  fronts they stand back 2.4 times their height or more; none on roofs under 25 m2. `house_check.mjs` hides them.
- Outside the zones, slivers of the old plan that stood over 1 m above the piece beside them take its height (`levelSlivers` in `src/city/buildings.js`).

## Checking

For a local preview without street actors, use `?plaza&maponly&at=c3736606CF5533F&r=100` on the development server, or `MAP_ONLY=1 AT=c3736606CF5533F RADIUS=100 node scripts/houses/shots.mjs jobs.json out`. Parked cars, pedestrians, moving traffic and trains are omitted. Check collisions and distant views in the full game before approval.

If a surveyed building replaces over half an old block but the rest still stands, list the old ID in `keep_rest` in `local/plan_fixes.json`. The remaining footprint is clipped to the new parcels. Check it against the orthophoto and inspect the exposed walls.

If an old block still covers a measured entrance after parcel replacement, `cuts` in `local/plan_fixes.json` maps the old block ID to a list of polygons in game metres. `parcels.py` subtracts these from the remaining block before matching its old edges. Check the surviving walls and the entrance from street level.

Parcels of 12 m² or less are skipped unless explicitly included. Small parcels in `extra` follow the custom houses. For later repairs, add cadastral IDs to the end of `append` in `local/plan_fixes.json` to preserve existing indices. Check the photographs before restoring a narrow strip: it can carry the doorway between two neighbours.
`append` also accepts IDs from `own` for measured additions absent from the cadastre. Keep the existing order and put new IDs last.
`node scripts/houses/house_check.mjs <house>` writes `local/checks/<house>.jpg`: photograph left, game right, from the same spot
with the same lens: the three longest walls and one of every other side. Look at short walls with `scripts/houses/front_shot.mjs <wall>`.
Trees, street furniture and moving actors are hidden during the comparison so the rider cannot obscure the facade.
Each comparison waits up to 90 seconds for the selected wall's detailed front and its fade. If it never loads, the comparison fails.
Use `python3 scripts/houses/house_views.py --plan HOUSE ...` to list the required originals before rendering. Selection is independent of the disk cache. `--fetch HOUSE ...` downloads only the missing ones to `local/full/`; `--street HOUSE ...` prints the free views asked for below as jobs for `scripts/houses/shots.mjs`. The checker archives previous comparisons under `local/checks/.previous-*`, publishes each complete JPEG atomically and returns an error on missing originals or absent sight lines. A house without a panorama cannot pass the comparison. A review needs a comparison and the street views newer than the house and every front.

**Then in the whole game.** A picture of a wall alone shows neither the `bodies` of the house nor the pavement, and faults between them were approved that way. For every wall on a
street draw a free view from the pavement, 4 to 8 m before the ground floor where space allows, and one aslant along it (`view:` in `scripts/houses/shots.mjs`). In narrow streets `--street` brings the camera closer using the opposite footprint. Check the framing and add close views wherever balconies or corners hide the wall. Ask of every door and shop: is the real leaf there
or a flat sheet of wall? Does pavement, step or floor stick through? Does anything stand out that the photograph does not have? `python3 scripts/houses/hidden_doors.py <house>` finds bodies that
cover openings; a body that reaches the outline takes its corners from `local/city.json` to the centimetre. No shape is faked by piling up things made for something else (flags, posters): report the missing word.
A `bar` may stand for a solid straight piece that is really there, in its true place and size, such as the low panel of a door; it may not pose as something else.
The reviewer looks at these views too: a house is not approved from pictures of its walls alone.
Use `view:WALL__NAME,...` for a close view within 24 m of the named wall, for example `view:c3229202CF5532G_1__portal,...`.
The camera waits for the detailed front to load and the transition to finish.
If a front is missing or times out, `shots.mjs` reports `NOT DONE`, skips its remaining views and continues with other walls. It exits with an error; check the dates of the pictures before reviewing.
For a named wall viewed from more than 21 m from its centre, `shots.mjs` loads detail from a closer point and keeps the requested camera coordinates for the image.
It also waits for nearby houses within 55 m of the loading point to have a near model or a loaded tile, so oblique pictures include the neighbours.

Look at the new picture after every correction: several of the worst faults of the first zones were made while correcting others.
Pictures older than the description tell nothing; trees are left out on purpose.

The reviewer compares and writes `local/reviews/<house>.json`: `{"ok": true or false, "round": 1 or 2, "faults": ["wall, place, what is wrong"]}`,
with numbers (metres, sRGB), what must be mended first and what would be nice after it. Faults of the plan begin with `PLAN:`, of the
building code with `CODE:`; they alone do not fail a house. Do not ask for detail the parts cannot draw. When author and reviewer
disagree on a measure, both read the same corner in three views with `true_at.py`: the numbers decide.
A house passes when all of this holds:
- number and place of windows, balconies and doors are right on every wall, within 0.2 m;
- height and roof edge agree with the photograph; no slits, doubled walls or parts in the air, also at the corners;
- shops have the right name, board and kind of front;
- materials are the right ones, and main colours look like those of the photograph allowing for its light;
- what makes the house itself is there.
In the second round a house passes when somebody standing in the street would recognise it and find nothing plainly wrong.
Only what the photographs show counts. A house comes back twice at most; after that the remaining faults go in its note.
