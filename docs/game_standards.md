# Standards for a town made in real time

The town is the scene of a game: all of it is drawn anew sixty times a second. Whoever adds or changes a street, a house, a landmark or a model keeps to this page.
Figures marked **v1** are proposals: the gate of `docs/game_ready.md` confirms or changes them, and until then the checks only tell. The rest is measured or decided.

| Ask | With |
|---|---|
| How many triangles has each model, and is it over its budget? | `node scripts/checks/asset_budgets.mjs`, no browser, half a minute. `npm run checks` runs it too |
| What does a picture send to the card, and what grew? | `node scripts/checks/scene_census.mjs OUT.json [BEFORE.json]` |
| Does it ride better or worse than before? | `node scripts/checks/ride_pairs.mjs OUTDIR before=DIR after=DIR` |
| What costs the card its time here? | `P` in the game: `docs/rendering.md` |

## The frame
Reference view: 1440 x 900 with a lens of 68 degrees, what `scripts/checks/ride_check.mjs` rides with.
- Desktop: 60 frames a second in the middle, at the full size of the picture: `ride_check.mjs` prints the size and how often it changed; it must not change.
- Telephone: 30 frames a second with the picture at 70 % or more (v1). There is no automatic check: a person rides with `?debug` and notes it.
- Slowest frames, triangles and draws by kind at fixed spots: recorded in Phase 0, frozen as budgets at the gate, within 10 % afterwards. No such figure is set before it is measured.

## The distance rule
**A level of T triangles may be shown no farther than `333 x sqrt(B / T)` metres**, B being the surface of its bounding box in m2.

In the reference view a metre at d metres is 667 / d pixels. Beyond the distance of the rule the mean triangle is smaller than 2 pixels across: no more can be seen, and such triangles are what the card draws worst. The constant is v1. A kind of which fewer than 20,000 triangles can be in sight at once needs no further level.

| Thing | Triangles | May be shown to | Is shown to |
|---|---|---|---|
| Car with wheels, near | 7,120 | 21 m | 15 m |
| Car, light | 2,362 | 37 m | 39 m |
| Train coach | 3,386 | 110 m | 150 m |
| Surveyed tree, near | 1,072 | about 180 m | about 50 m |

## Budgets of triangles, v1

| Kind | Level | Budget | Why |
|---|---|---|---|
| Car with wheels | driven, entered or dented | 15,100, as today | one or two at once; the dents need its points |
| | to 15 m | 7,200 | half of the full one, some 3 mm from it |
| | to 39 m | 2,400 | some 2 cm from the full one |
| | beyond | 1,750 | less breaks the outline, and the skin takes the roof's picture where a window was: seen up to 190 m |
| Train vehicle | outside; from 150 m on | 3,500; 1,200 | both met |
| Statue, one figure | near | 8,000 and a normal map | the middle level of the cathedral, 4,800 to 5,500, reads as a statue at 6 to 13 m; finer relief goes into the map |
| | further levels | by the rule | |
| Monument of several figures | near | 25,000 and a normal map | the same, for a group |
| Landmark building | near | 150,000, as `docs/landmark_brief.md` | and always a far level by the rule |
| Described house | fine | 90 triangles a m2 of front, and 25,000 for one of 10 x 20 m | nine in ten keep to 88 today, whatever their size |
| Surveyed tree | near, far | 700 with wood at most 35 %, 220 | the leaves as today (445), the wood cut from 627 |
| Named person, player | | levels by the rule, as the crowd has | 36,000 are right within 3 m only |
| Tree of the map | near, far | 520, 330 | as today: 512 and 324. Their number weighs, not their shape |
| Palm of the map; planted palm | near | 920; 5,000 | as today; the first has no far version yet |
| Plant of a bed | near, far | 3,000, 500 | 16 of the 26 meet it today; the heaviest is `spire`, 13,392 |
| Street furniture | near, far | 3,000, 800 | nine in ten meet it; the fountains have 14,460 and 17,356 |
| Sign or poster | | 200, its words drawn | the boards of `src/city/stands.js` |
| Ground | | nothing sent that can never be seen | "Ground" below |

## Budgets of pictures, v1
- None is a photograph.
- A surface that repeats (wall, paving, roof, slats, mesh, bricks) is a shader: no memory, sharp at any distance.
- A single drawing or word is a cell of a shared atlas: 128 dots a metre, 256 at the height of the eyes (one dot a pixel from 5.2 and 2.6 m). No atlas grows a page without its room being measured first.
- A normal map: 1024 for a monument, 512 for one statue, fetched on the way there.
- The pictures of the whole ground (`orto.jpg` 4096 x 3113, `ground.webp` 6144 x 4669, `far.jpg` 2048 x 2048, `step.webp` and `yards_ground.webp` 2500 x 1900) take about 290 MB if the card keeps them whole with their smaller copies (worked out, not measured; a telephone gets 2048 at most). Where the card has BC7 they take a quarter of that: `docs/loading.md`.
- All memory of pictures: measured in Phase 0, frozen at the gate.

## Geometry or drawn
A detail is **geometry** only if one of these holds:
1. it changes the outline of its thing from where a player can stand;
2. it is deeper than 2 % of the nearest distance it is seen from: 3 cm at a shop front, 10 cm on the first floor, 24 cm from the third up. Such a depth shifts some 13 pixels as one walks past; less cannot be told from a drawing with a shaded edge;
3. feet or wheels meet it: kerbs, steps, posts;
4. it throws a shadow wider than 10 cm on something else.

Otherwise it is **drawn**: what repeats, by the shader; a single drawing or word, as a cell of the atlas tinted by its vertex; cut out with alpha where one sees through it. And geometry too gives way to the drawn version beyond the distance of the rule.

| Thing | By the rule |
|---|---|
| Blinds, louvres, shop shutters, scissor gates | drawn: a board or quad, slats and holes by the shader |
| Graffiti, murals, paintings, posters, tiles with a picture | drawn |
| Signs | the board is a box if it stands out more than 3 cm; its letters are drawn. Letters that stand free keep their depth |
| Insides of shops | drawn behind the pane by the room shader |
| Brick courses, joints | drawn |
| Drains, gratings, lids | drawn; with alpha if one sees through; geometry if a wheel drops into it |
| Balcony rails, grilles within reach, cornices, mouldings deeper than the rule | geometry, within the budget of the wall |

## Ground
1. **True levels.** A street takes its levels from the ground points of the LiDAR, row by row along its axis. Nothing is smoothed without a measurement. Where the laser saw too little (under trees, in narrow lanes, ramps into car parks, stairs, beds) the level comes from the camera of the car (`street_levels.py`) or runs straight between its neighbours, and the script says which.
2. **No bumps.** Along every roadway and walk, every 25 cm: the grade changes by less than 2 points within a metre each side, and no point lies more than 3 cm off the chord over 4 m each side. Real steps, kerbs and ramps are the only exceptions and are named.
3. **Real slopes.** The rise between the ends of a stretch is the laser's within 5 cm; nine nodes in ten lie within 3 cm of it.
4. **Joins.** No step over 1 cm where two surveys meet. The road lies 12 cm (upper town 15) under the pavement, as now. A door more than 5 cm above or below its pavement gets a step, or is listed.
5. **Nothing hidden.** No old kerb or paint inside a surveyed street; no terrain that can never be seen; nothing under something else but the bed of mortar and the feet of walls, which are counted.
6. **One way in.** Levels are numbers in `scripts/ground/levels/`, put in by a script that can be run again. `ground_houses.bin` changes only through `scripts/ground/lidar_levels.py`, by as much as the street before the houses.
