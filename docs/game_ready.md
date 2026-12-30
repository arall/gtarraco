# Game-ready town: the plan

**State: Phase 0 is done, nothing else is built yet.** Written on 30 December 2026. Measured at commit `0c9ab55` and checked again at `3a9e4af`: the data the figures come from had not changed, and every file, function and constant named here was still there. Whoever takes a phase needs this file, `AGENTS.md`, `CONTRIBUTING.md` and the docs named here, nothing else.

## Why

The town was begun as a faithful 3D model, before anyone said it would be the scene of a game. So things made for real time (the trains, the crowd, the shader of the paving) stand beside things made like an architectural render (cars, sculptures, flat detail modelled bar by bar), and the ground has faults a game cannot have: old ground still sent to the card under the new, and streets that climb in terraces. This plan (1) corrects the town and (2) writes the standards into the instructions and skills, so that every new street is right from the start.

Three things hold throughout: the look of the town and the fidelity of its known places stay; the real slopes stay; every change is small and can be undone.

## How to use this plan

- One phase a session, on a branch and a pull request of its own. Each phase says what it depends on; after Phase 0, phases 2 to 7 do not depend on each other.
- Begin as `CONTRIBUTING.md` and "Concurrent work" of `AGENTS.md` say: an issue for the phase, or a word in the open issue that touches it ("Open issues that touch this plan" below). **Take the figures and pictures of "before" first**, then change things.
- A phase is finished when its "Done when" holds. Fill in the table below in the same pull request, then `submit-work`.
- A change of look is shown on a page made by `scripts/checks/compare_page.py` and waits for a person's yes.
- To undo: a change of the engine stays behind a switch `?old=<name>` until the gate (Phase 8); a change of data is written to a staging copy first and is one commit.
- The figures below were taken with throwaway scripts that were not kept. Phase 0 makes them tools; count again before a figure becomes a threshold.

| Phase | State | Pull request |
|---|---|---|
| 0 Tools to measure, first figures | done but for the telephone (#96) | PRLINK |
| 1 Standards, first version | not begun | |
| 2 Pilot: levels | not begun | |
| 3 Pilot: nothing hidden in the ground | not begun | |
| 4 Pilot: flat detail of the fronts drawn | not begun | |
| 5 Vehicles | not begun | |
| 6 Trees and plants | not begun | |
| 7 A sculpture: Roger de Llúria | not begun | |
| 8 Gate | not begun | |
| 9 Levels of the whole town | not begun | |
| 10 Other sculptures, landmarks, yards | not begun | |
| 11 What else a game needs | not begun | |

## What was decided

By the person who asked for this plan, on 30 December 2026. The last two rows were proposed with the plan and not objected to.

| Subject | Decision |
|---|---|
| Target | A laptop with integrated graphics at 60 frames a second is the reference. Telephones stay playable at 30, with the smaller pictures `src/engine/lean.js` already gives them |
| Levels | Streets only, from the LiDAR of the ICGC. Described houses do not move; a door left sunk or hanging gets a step or plinth. Looked at again at the gate, with figures |
| `public/city/ground_houses.bin` | May follow the levelled ground only at nodes that no described house and no zone touches, and only through one tool. New zones and houses by rule then stand on true ground. The rule of `AGENTS.md` changes from "never change that file" to "only with that tool" |
| Flat detail | Whatever does not change the outline and has no real depth is drawn (shader or atlas), also close up. Balcony rails, grilles within reach and cornices stay geometry, with a budget |
| Sculptures | A lighter mesh and a normal map baked from the present one, as Els Despullats already has. The outline stays |
| Pictures | Always generated: a shader, or drawn on a canvas in the game. Never a photograph (rules 1 and 2) |
| Pilot | Rambla Nova from s 209.5 to 488, the survey `rambla_east`: the climb to the Balcó |

## Open issues that touch this plan

As they stood on 30 December 2026. Say in the issue what you take before you begin; some ask for it.

| Issue | Touches |
|---|---|
| #96 Benchmark on physical phones and a low-end laptop | the reference machines of "What you need" and the targets of "The frame" |
| #94 Profile GPU time by render pass | Phase 0: both change `src/engine/debug.js` |
| #92 Measure visible LOD transitions | the check wanted wherever a level changes: phases 5, 6, 7 and 10 |
| #93 Distant meshes for moving cars and trains | Phase 5 and the far level of trains in Phase 11; it asks to be told before `src/street/car.js` is edited |
| #97 Fade LOD changes of trees and landmarks | phases 6, 7 and 10 |
| #98 Fade LOD changes of paving | Phase 3; it asks to be told before the cutting or preparing of the paving is touched |
| #91 GPU-compressed textures (KTX2) | Phase 11, a packed format for pictures; the issue begins with the scans of surfaces, the plan with the pictures of the ground |
| #99 Close-up relief for setts and paving joints | "Geometry or drawn": relief by the shader, not by triangles |

## What you need

- Node 22 (what the workflow uses), Chrome (`CHROME` holds its path off a Mac), `npm run dev` on 5199.
- Python 3.12 in an environment outside the repository with `requirements.txt`; for phases 2 and 9 also `laspy` and `lazrs`.
- For phases 2 and 9 the LiDAR tiles in `local/lidar/` (`docs/data.md` says where from; CC BY 4.0, some hundred MB a tile).
- For the "real thing" on the pages, the panoramas of the pilot houses (`scripts/houses/house_views.py --fetch`, terms in `docs/data.md`). Without them the page says that it has none.
- For phases 7 and 10, Blender in the version named at the head of `scripts/landmarks/despullats_blender.py`.
- A reference desktop and a reference telephone named by the person: speed can only be compared on the same machine.

## What was found

Read from files and counted in memory at commit `0c9ab55`; the game was not running, so nothing here is a figure of a frame.

### Why each fault is there
1. **Too many triangles, uneven.** Only houses (25,000) and landmarks (150,000) ever had a budget. Every kind chose its levels of detail alone: trains and crowd well, cars badly (one level for a whole model at once, wheels with none, moving cars never the far body), sculptures as they came out of the bake.
2. **Flat detail as geometry.** `docs/fronts.md` set the goal "close up it is crisp, solid geometry", and each builder decided for itself. So the same kind of thing is a shader in one place and hundreds of triangles in another.
3. **Hidden ground: confirmed.** Under a surveyed street the old ground is not left out: it is built and sent, and every pixel of it is thrown away by a mask (`clearing` in `src/city/paving.js`). The old kerbs and paint are built for the whole town first (`src/main.js`, `makeKerbs`, `makeLines`) and masked afterwards. The terrain is never cut under houses or sea.
4. **Bumps.** The terrain comes from a model that is stepped in whole metres; `scripts/city/build_city.py` blurs it over 2.8 m only. The paving takes its heights from that terrain, so it has the same steps. True levels were typed in by hand and reached 1.7 % of the nodes.

### Triangles of assets

| Asset | Triangles | Note |
|---|---|---|
| Train vehicle, outside (the reference) | 2,056 to 3,386 | 12 to 25 m long; inside 2,304 to 2,868 more, shown within 85 m; drawn to 1,700 m with no far level |
| Car body, 36 models | 9,752 to 10,748 | far body 1,820 to 1,980 |
| Car wheel, 5 rims | 978 to 1,066 each | no far version |
| Els Despullats | 61,900 (far 9,000) | has a normal map; the near one shows within 30 m |
| Roger de Llúria | 24,000 (far 5,000) | `public/city/roger.bin` |
| Font del Centenari, 4 figures | about 15,000 each | `public/city/monuments.bin`: 60 meshes, 221,459 in all |
| Cathedral statues, 11 | 15,000 to 16,000 (middle 4,800 to 5,500) | at most 2 fine within 6 m and 7 middle within 13 m at once (`FINEST`, `FINE` in `src/landmarks/cathedral.js`) |
| Named people and the player (`.glb`) | 32,264 to 41,724 | one level at any distance |
| Surveyed tree (400 of 595 built) | 1,072 near, 223 far | 58 % of the near triangles are wood |
| Crowd, 85 pieces | 249 k, 122 k, 37 k, 15 k in all for its four levels | levels at 4.5, 13 and 32 m; the second good example |

Worked out from the constants of the code, not seen in a frame: up to 110 parked cars carry full wheels at any distance (some 445,000 triangles of wheels); the 24 moving cars always wear the near body (some 346,000). A near car is 14,500 triangles for a box of 31 m2 of surface; a train coach 3,386 for 370 m2.

Counted in Phase 0 by `scripts/checks/asset_budgets.mjs`, which prints all of this again:

| Asset | Triangles near | Far | Note |
|---|---|---|---|
| Trees of the map, 7,909 before the surveys take their share | 512 | 324 | three broad shapes; 252 of them are wood, at any distance |
| their palm | 920 | none | one level at any distance |
| Plants, 26 kinds | 252 to 13,392, in the middle 2,350 | 54 to 1,728 | the heaviest: `spire` 13,392, `cone` 8,480, `plume` 7,680, `hedge` 6,520 |
| Street furniture, 53 pieces | 24 to 17,356, in the middle 548 | 140 to 4,428, only 26 have one | `fountain4` 17,356, `fountain` 14,460, `recycling` 6,860, `recycling3` 4,116, `benchmosaic` 3,408 |
| Described houses, 1,108 | 10 to 160,538, in the middle 10,237, nine in ten under 27,802 | in the middle 794 | 144 are over 25,000, nearly all of them large: of the 643 with up to 250 m2 of front only 7 are |
| of them in the pilot, 27 by the place of their parcel | 8,007 to 41,933, in the middle 14,259 | | 3 are over 25,000 |

By its size a house has some 50 triangles a m2 of front in the middle, and nine in ten have under 88. A budget by the square metre would fit large and small ones better than one figure for all. With their wheels, all 36 cars are over the budgets proposed below, near and far.

### Ground

| What | Triangles | Seen? |
|---|---|---|
| Base terrain: 626 x 476 nodes every 4 m, 130 meshes, one level | 593,750 | |
| of it wholly inside one building | 60,354 | never |
| of it deeper than 1.5 m under the sea | 91,530 | never from above: the water is opaque from 1.4 m (`makeSea`) |
| of it under surveyed paving | 71,364 | only beyond 230 m; nearer every pixel is thrown away |
| Old kerbs, 69,662 segments of 8 triangles | 557,296 | |
| of them inside surveyed streets | 307,176 | never |
| Old paint inside surveyed streets | 4,776 | never |

What of it reaches the card in one picture, counted in Phase 0 by `scripts/checks/scene_census.mjs` at its 15 spots, in thousands of triangles. The census asks for a whole triangle under the paving, so its sums over the town are a little below the table above (51,811 of the terrain, 299,959 of the kerbs).

| In one picture | Sent, all spots | Hidden, all spots | Sent, pilot | Hidden, pilot |
|---|---|---|---|---|
| Terrain (under paving within 230 m, in houses, under the sea) | 15 to 106 | 4 to 80 | 64 to 106 | 56 to 80 |
| Old kerbs in surveyed streets | 1.6 to 28 | 1.5 to 18 | 7 to 19 | 3 to 12 |
| Old paint in surveyed streets | 0 to 1.1 | 0 to 0.7 | 0.4 to 0.8 | 0.2 to 0.5 |
| Bed of mortar | | 0 to 3.0 | | 1.5 to 3.0 |
| Paving wholly under the ground, mortar included | 0 to 100 | 0 to 6.4 | 74 to 100 | 4.5 to 6.4 |
| Feet of houses and fronts | | 0.3 to 2.2 | | 0.3 to 1.4 |
| Landmarks wholly under the ground, those that are not moved or repeated | | 0 to 15 | | 13 to 15 |

So on the pilot 69 to 88 % of the terrain in the picture is never seen. The mortar and the feet of the walls hardly weigh.

### One picture
Phase 0, 1440 x 900 at full size, in thousands of triangles; `shadows` is one redraw of the whole shadow map. Two runs agree to the triangle. `parked` is the street with most parked cars.

| Spot | All | Draws | Shadows | ground | paving | houses | fronts | landmarks | trees | furniture | people | cars | rail | player |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| rambla1 | 1351 | 558 | 1339 | 132 | 86 | 56 | 194 | 135 | 116 | 197 | 45 | 310 | 59 | 20 |
| rambla2 | 1483 | 633 | 1423 | 136 | 91 | 57 | 309 | 132 | 128 | 198 | 29 | 324 | 59 | 20 |
| font | 617 | 279 | 1161 | 58 | 21 | 31 | 168 | 44 | 15 | 27 | 50 | 134 | 49 | 20 |
| major | 490 | 246 | 931 | 50 | 51 | 55 | 234 | 19 | 0 | 1 | 16 | 5 | 38 | 20 |
| merceria | 407 | 212 | 898 | 56 | 37 | 30 | 202 | 0 | 2 | 10 | 12 | 0 | 37 | 20 |
| cathedral | 546 | 405 | 777 | 102 | 26 | 38 | 58 | 145 | 86 | 9 | 20 | 5 | 37 | 20 |
| pilot_220_walk | 1160 | 473 | 1228 | 118 | 78 | 38 | 205 | 130 | 88 | 166 | 44 | 227 | 47 | 20 |
| pilot_220_road | 1185 | 502 | 1248 | 123 | 77 | 36 | 229 | 130 | 92 | 158 | 35 | 237 | 47 | 20 |
| pilot_300_walk | 933 | 418 | 1198 | 109 | 98 | 37 | 150 | 122 | 59 | 144 | 15 | 131 | 47 | 20 |
| pilot_300_road | 937 | 407 | 1093 | 114 | 100 | 37 | 144 | 127 | 59 | 135 | 23 | 130 | 47 | 20 |
| pilot_380_walk | 930 | 373 | 1179 | 118 | 93 | 22 | 121 | 136 | 60 | 115 | 24 | 173 | 47 | 20 |
| pilot_380_road | 933 | 369 | 1185 | 114 | 74 | 22 | 146 | 146 | 59 | 90 | 42 | 173 | 47 | 20 |
| pilot_460_walk | 974 | 337 | 1085 | 137 | 79 | 10 | 83 | 165 | 42 | 24 | 81 | 286 | 47 | 20 |
| pilot_460_road | 1056 | 409 | 1084 | 159 | 80 | 10 | 125 | 166 | 81 | 20 | 44 | 286 | 64 | 20 |
| parked | 1809 | 383 | 1838 | 94 | 3 | 96 | 53 | 41 | 64 | 14 | 6 | 1371 | 47 | 20 |

- **Cars** are the heaviest kind at nine of the 15 spots. Where most are parked they send 1,371, of which 453 are wheels of parked cars.
- **Trees of the map** send 0 to 72, surveyed ones 0 to 108, plants 0 to 73, other furniture 1 to 120. In a redraw of the shadows they weigh more: up to 103, 140, 102 and 220.
- **Memory** at these spots, worked out from sizes: points 650 to 770 MB, pictures some 1,140 MB. Of the points landmarks hold 174 MB, fronts up to 155, rail 103, trees 86.
- **Frames**, `ride_check.mjs` on a desktop with an RTX 3090, without a window: Rambla Nova 57 fps in the middle (slowest hundredth 36), Plaça de la Font 56 (43), Carrer Major 61 (46), Merceria 63 (48). The laptop and the telephone wait for #96.

### Levels
- The source, `data/dem.asc`: 52.8 % of its land cells are whole metres.
- Rambla Nova, south roadway, s 140 to 488: 6.01 m in 348 m, 1.73 % on average. Of its 87 stretches of 4 m, 43 % are level, 14 % steeper than three times the mean, the steepest 8.6 %, three go down. A dip of 34 cm at s 304 to 316, at the ramp of the car park.
- Of the 812 nodes under the pilot, 7 were ever corrected. `scripts/ground/street_levels.py` has set 4,981 nodes of the town.
- Described doors do not make up for the steps: on 48 walls of the Rambla the foot of the door and the fault of the ground go together by -0.15 only. So the heights of a description are counted from the real foot of the wall, and the house stands wrong by what the ground is wrong: against a mean of the old ground over 58 m, 0.18 m (standard deviation), from -0.32 to +0.74 m. Against the laser: not measured.

### Flat detail
Read from the code, not counted in the game. Built from triangles today: louvre slats (a quad each, up to 30 a leaf), shop shutters of mesh, chain, perforated sheet and bars (about 1,200), the scissor gate, graffiti (100 to 200 a letter), murals, paintings, posters, letters piled up to five deep, the furniture of "built" shop rooms; brick courses as boxes in `src/yards/church_fence.js`, `port_museum.js` and `arena_entry.js`; gratings bar by bar in some landmarks. Drawn already: roller blinds and persianas, plain shutters, "drawn" shop rooms, all lettering (an atlas), the kiosks and signs (`src/city/sheets.js`), every surface of the paving with its paint, lids and drains.

## Standards

Phase 1 moves this chapter into `docs/game_standards.md`. Figures marked v1 are proposals: the gate confirms or changes them.

### The frame
Reference view: 1440 x 900 with a lens of 68 degrees, what `scripts/checks/ride_check.mjs` rides with.
- Desktop: 60 frames a second in the middle, at the full size of the picture: `ride_check.mjs` prints the size and how often it changed; it must not change.
- Telephone: 30 frames a second with the picture at 70 % or more (v1). There is no automatic check: a person rides with `?debug` and notes it.
- Slowest frames, triangles and draws by kind at fixed spots: recorded in Phase 0, frozen as budgets at the gate, within 10 % afterwards. No such figure is set before it is measured.

### The distance rule
**A level of T triangles may be shown no farther than `333 x sqrt(B / T)` metres**, B being the surface of its bounding box in m2.

In the reference view a metre at d metres is 667 / d pixels. Beyond the distance of the rule the mean triangle is smaller than 2 pixels across: no more can be seen, and such triangles are what the card draws worst. The constant is v1. A kind of which fewer than 20,000 triangles can be in sight at once needs no further level.

| Thing | Triangles | May be shown to | Is shown to |
|---|---|---|---|
| Car with wheels | 14,500 | 15 m | 39 m parked, 190 m in traffic |
| Far car body with light wheels | 2,300 | 39 m | |
| Train coach | 3,386 | 110 m | 1,700 m |
| Surveyed tree, near | 1,072 | about 180 m | about 50 m |

### Budgets of triangles, v1

| Kind | Level | Budget | Why |
|---|---|---|---|
| Car | driven, entered or dented | as today, 14,500 | one or two at once; the dents need its points |
| | to 15 m | 7,200 with wheels | half of today; to be judged from 2 m on the page |
| | to 39 m | 2,300 | the far body that exists, wheels of 100 |
| | to 93 m, beyond | 400, 100 or not drawn | the rule |
| Train vehicle | outside | 3,500 | met today; a far level by the rule |
| Statue, one figure | near | 8,000 and a normal map | the middle level of the cathedral, 4,800 to 5,500, reads as a statue at 6 to 13 m; finer relief goes into the map |
| | further levels | by the rule | |
| Monument of several figures | near | 25,000 and a normal map | the same, for a group |
| Landmark building | near | 150,000, as `docs/landmark_brief.md` | and always a far level by the rule |
| Described house, 10 x 20 m | fine | 25,000 until Phase 4 changes them, then what nine in ten keep to | today nine in ten keep to 27,802, of all sizes |
| Surveyed tree | near, far | 700 with wood at most 35 %, 220 | the leaves as today (445), the wood cut from 627 |
| Named person, player | | levels by the rule, as the crowd has | 36,000 are right within 3 m only |
| Trees of the map, plants, furniture, signs | | set in Phase 1 from the figures of Phase 0 | not counted yet |
| Ground | | nothing sent that can never be seen | "Ground" below |

### Budgets of pictures, v1
- None is a photograph.
- A surface that repeats (wall, paving, roof, slats, mesh, bricks) is a shader: no memory, sharp at any distance.
- A single drawing or word is a cell of a shared atlas: 128 dots a metre, 256 at the height of the eyes (one dot a pixel from 5.2 and 2.6 m). No atlas grows a page without its room being measured first.
- A normal map: 1024 for a monument, 512 for one statue, fetched on the way there.
- The pictures of the whole ground (`orto.jpg` 4096 x 3113, `ground.webp` 6144 x 4669, `far.jpg` 2048 x 2048, `step.webp` and `yards_ground.webp` 2500 x 1900) take about 290 MB if the card keeps them whole with their smaller copies (worked out, not measured; a telephone gets 2048 at most). Phase 11 gives them a packed format.
- All memory of pictures: measured in Phase 0, frozen at the gate.

### Geometry or drawn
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

### Ground
1. **True levels.** A street takes its levels from the ground points of the LiDAR, row by row along its axis. Nothing is smoothed without a measurement. Where the laser saw too little (under trees, in narrow lanes, ramps into car parks, stairs, beds) the level comes from the camera of the car (`street_levels.py`) or runs straight between its neighbours, and the script says which.
2. **No bumps.** Along every roadway and walk, every 25 cm: the grade changes by less than 2 points within a metre each side, and no point lies more than 3 cm off the chord over 4 m each side. Real steps, kerbs and ramps are the only exceptions and are named.
3. **Real slopes.** The rise between the ends of a stretch is the laser's within 5 cm; nine nodes in ten lie within 3 cm of it.
4. **Joins.** No step over 1 cm where two surveys meet. The road lies 12 cm (upper town 15) under the pavement, as now. A door more than 5 cm above or below its pavement gets a step, or is listed.
5. **Nothing hidden.** No old kerb or paint inside a surveyed street; no terrain that can never be seen; nothing under something else but the bed of mortar and the feet of walls, which are counted.
6. **One way in.** Levels are numbers in `scripts/ground/levels/`, put in by a script that can be run again. `ground_houses.bin` changes only through `scripts/ground/house_levels.py`.

## Phases

### Phase 0. Tools to measure, first figures
- **Depends on:** nothing.
- **Files:** `src/engine/debug.js`, `src/main.js`, `src/ui/i18n.js`; new `scripts/checks/scene_census.mjs`, `scripts/checks/asset_budgets.mjs`, `scripts/checks/budgets.json`; this file.
- **Tasks**
  1. `debug.js`: a method `report()` that gives as data what the panel shows: triangles, draws and MB by kind, the heaviest meshes, shaders, pictures. In `debugging()` of `main.js` give `throng()` to `people` and `cars.loose` to `cars`: neither is a root today, so both count as `ground`. Split a kind `paving` off `ground` (`KINDS` in `debug.js`), with its word in three languages.
  2. `scene_census.mjs OUT.json [BEFORE.json]`: Chrome, fixed spots, reads `report()`. Also counts, by source, the old ground inside surveys and the triangles that lie wholly under `ground.top`. With BEFORE it prints what grew.
  3. `asset_budgets.mjs`: no browser. Reads the baked models (`scripts/engine/pack_models.mjs` knows them), builds in memory the cars (`kind` of `src/street/car.js`), the wheels (`wheel`), the trains (`shape` of `src/street/rolling.js`; import `src/city/railway.js` first, or node stops with "Cannot access 'WIRE'") and the surveyed trees (`growAll` of `src/city/trees.js`). For every level it prints triangles, box and the distance of the rule, and compares with `budgets.json`. It only reports for now.
  4. First figures: the census at the spots of `ride_check.mjs`, at s 220, 300, 380 and 460 of the pilot with t -12 and 0.6 (x = -270 + 0.8328 s - 0.5536 t, z = 28 + 0.5536 s + 0.8328 t), and where the parked cars are densest; `ride_check.mjs` on a quiet machine; pictures from those spots with `scripts/houses/shots.mjs`; on the telephone by hand. Page: `local/compare/game_ready_before/`.
  5. Write the figures into "What was found" here, in place of "not counted".
- **Risks:** times drift on a busy machine; compare triangles and draws, which do not.
- **Done when:** two runs of the census agree within 2 %; every "not counted" above has its figure; the page exists.

### Phase 1. Standards, first version
- **Depends on:** 0.
- **Files:** new `docs/game_standards.md`; `scripts/checks/budgets.json`; `AGENTS.md`; `scripts/checks/quick.mjs`.
- **Tasks:** move "Standards" there with the figures of Phase 0 and set the budgets still open; fill `budgets.json`; the changes to `AGENTS.md` of "Instructions and skills"; add `asset_budgets` to `CHECKS` of `scripts/checks/quick.mjs`, which `npm run checks` and the workflow run. Until the gate it prints what is over its budget and ends well.
- **Done when:** the report names every asset over its budget (expected: 36 cars, 5 wheels, the sculptures above, 3 people); the workflow passes.

### Phase 2. Pilot: levels of the Rambla Nova, s 209.5 to 488
- **Depends on:** 0.
- **Files:** new `scripts/ground/lidar_levels.py`, `scripts/ground/house_levels.py`, `scripts/houses/door_levels.mjs`, `scripts/checks/surface_check.mjs`, `scripts/ground/levels/rambla_east.json` (numbers only); `scripts/ground/street_bumps.py`; `public/city/ground.bin`, `public/city/ground_houses.bin`; `src/fronts/street.js`, `src/fronts/ground.js`; `docs/ground.md`, `docs/data.md`, `requirements.txt`, `AGENTS.md`, the skills `survey-ground` and `new-zone`.
- **Tasks**
  1. `lidar_levels.py measure`: ground points only, the tiles read as `scripts/houses/roofs_lidar.py` reads them. Rows along the axis of `docs/ground.md` on the roadways and walks, taken from the `areas` of `public/city/ground/rambla_east.json`, never on a bed (their coping stands 39 cm up). The ramp and stairs of the car park (`HOLES` in `scripts/ground/rambla_east.py`) are left out and bridged. The middle value within 1 m, every 4 m; rows on the road raised by the kerb, as `BANDS` of `street_levels.py` are. It writes the JSON with the number of points, the gaps and what was bridged, and marks every sample of fewer than 5 points.
  2. `lidar_levels.py apply`: needs the JSON only. Sets the nodes of the cells the strip touches (as `levels()` of `street_levels.py` does), leaves alone the nodes of the grids of landmarks (the Balcó) and those of `NODES` and `ENDS`, fades into the old ground over 12 m west of s 209.5, and writes a staging copy first, as `scripts/ground/prim_sud_levels.py` does.
  3. Write into `docs/ground.md` the order of all scripts that write `ground.bin` (`build_city.py`, `street_levels.py`, `enrejolat_levels.py`, `prim_sud_levels.py`, now this one). A street measured by the laser leaves `BANDS`.
  4. `house_levels.py`: copies the levelled ground into `ground_houses.bin` at every node none of whose four cells meets a house with a file in `local/fronts/` or `local/houses/`, or a polygon of `local/zones.json`. It stops if a frozen node would change. Before the first run, list what else reads `ground.at` while `plain` is set (`src/city/ground.js`) and would move.
  5. `street_bumps.py`: `--pp` and `--cm` as thresholds, an exit code, and a range along the axis.
  6. `surface_check.mjs <street>`: lays the paving without a browser, as `scripts/checks/garbage_check.mjs` does, and samples `ground.top` every 25 cm along each roadway and walk and across each seam. Reports rules 2 to 4 of "Ground".
  7. `door_levels.mjs`: for every ground opening of the 45 described houses of the stretch, the pavement less the foot of the door. A door left hanging gets its step from the builder (`step` in `src/fronts/ground.js`, told how far the pavement lies below). Find out first whether that is known when `npm run fronts` bundles the fronts or only in the game. Doors left sunk are listed by wall.
  8. Page: the same views before and now, along the street and at every seam.
- **Risks:** few ground points under the plane trees: hence the count and the fallback of rule 1. The laser sees the ramp going down and cars as holes: hence rows and bridging. Surveys with heights of their own instead of offsets: look for them in the scripts of the stretch before applying. A sunk door cannot be mended by a step: it goes to the gate.
- **Done when:** `street_bumps.py "Rambla Nova" --pp 2 --cm 3` is silent from s 209.5 to 488 but for named features; `surface_check.mjs` passes rules 2 to 4; the rise is the laser's within 5 cm; `house_levels.py` reports no frozen node changed; every door of the stretch is within 5 cm, has a step, or is on the list; a person approves the page.

### Phase 3. Pilot: nothing hidden in the ground
- **Depends on:** 0. Not on 2.
- **Files:** `src/city/ground.js` (`makeKerbs`, `makeLines`, `makeTerrain`), `src/city/paving.js`, `src/main.js`, `docs/ground.md`.
- **Tasks**
  1. `paving.js` gives a test "is this point inside a surveyed outline" (none exists: the mask of `clearing` is drawn in pages by `drawClearing` of `src/city/clearing.js` and handed to the card). `makeKerbs` and `makeLines` leave out every segment that lies wholly inside; what crosses an edge stays for the mask to cut.
  2. `makeTerrain` leaves out of its index the cells wholly inside one standing building and those deeper than 1.5 m under the sea. A list of its own, not `ground.holes`, which also says where finer ground lies. No new meshes; `ground.at`, the physics and the sea read the heights, not the mesh, and stay as they are.
  3. With the census, count the bed of mortar, the feet of walls and the terrain under paving in a frame. Only if they weigh: a plainer bed, and smaller chunks of terrain with a second index for those near enough.
  4. `?old=ground` keeps the former way until the gate.
- **Risks:** an inner court, or a building taken out by `?at=` or replaced by a landmark, must keep its terrain: test only buildings that stand. Wade into the sea at the beach: if the bed can be missed, deepen the limit. Others are at work on the paving: see issue #98 above.
- **Done when:** old kerbs built fall from 557,296 to 260,000 triangles or fewer and the terrain from 593,750 to 445,000 or fewer; `garbage_check.mjs` finds every tile of paving unchanged; no difference on the page in six views, one from the air and one from beyond 255 m, where the old ground comes back; the census names every hidden source that is left.

### Phase 4. Pilot: flat detail of the fronts is drawn
- **Depends on:** 0, 1.
- **Files:** `src/fronts/openings.js` (louvres), `src/fronts/ground.js` (`curtain`, the scissor gate, `sprayed`, `graffiti`, murals, posters, piled letters, `interior`, `display`), `src/fronts/more.js` (paintings, banners), `src/fronts/materials.js` (patterns, the net material, `ROOM`), `src/fronts/core.js` (the atlas of letters), `docs/fronts.md`, `docs/house_brief.md`, `docs/houses.md`, the skills `describe-house` and `review-house`.
- **Tasks**, a commit each. The descriptions do not change: the builders do, so all 2,206 walls follow.
  1. Louvre leaves: a board a leaf, the slats by the shader (the pattern `LOUVRE`, which persianas use).
  2. Shop shutters of mesh, chain, perforated sheet and bars, and the scissor gate: a quad in the net material, pattern and holes by the shader.
  3. Graffiti, murals, paintings, posters: cells of the atlas. That atlas holds one channel, so a drawing of n colours is n quads; for more than four colours a page drawn on a canvas, as `src/city/sheets.js` does. Near fronts are built in a worker (`src/fronts/worker.js`): look how `core.js` fills its atlas from there before choosing. They then show in the middle version too, where graffiti vanish today.
  4. Letters: one layer and a shadow, never a pile.
  5. Built shop rooms: seen through the pane by `ROOM`, from pictures of each kind of room drawn once at loading and tinted by `goods` and `walls`.
  6. `front.html` already tells the triangles of a wall (`window.done.triangles`, `src/fronts/page.js`): print them in `scripts/houses/house_check.mjs`, and count all walls once.
  7. `?old=detail` keeps the former builders until the gate.
- **Risks:** fine patterns shimmer: soften them by the size of a pixel, as the roller blind does. Cut-outs want alpha to coverage; try `?aa=taa` too. A room must still shift as one walks past: compare from 1 m. Room in the atlas: measure before adding pages.
- **Done when:** in the 45 described houses of the pilot a leaf costs 12 triangles at most, a shutter 12, a drawing 2 a colour, a pane of a room 2; `house_check.mjs` shows before and now from the same spot and a person approves; `scripts/houses/missing_letters.mjs` passes; the triangles of every wall are recorded and the budget of a house is written into the standards.

### Phase 5. Vehicles
- **Depends on:** 0, 1.
- **Files:** `src/street/car.js` (`skin`, `wheel`, `kind`), `src/street/cars.js`, `src/street/traffic.js`, `docs/street_life.md`, `scripts/checks/budgets.json`.
- **Tasks:** `skin(d, far)` makes two bodies today: give it a level in place of the flag, four in all, and `wheel` three. Each car picks its level by its own distance (today the nearest car of a model decides for all), in one instanced mesh a model and level, shown only while used. The traffic uses the same levels (`k.body.clone()` today). A raised or driven car keeps the full body. `?old=cars` until the gate.
- **Risks:** more draws: count them. A change that shows at 15 m: watch it while riding. Dents read the full body: leave `raise` as it is. Issue #93 wants part of this and asks to be told before `car.js` is edited.
- **Done when:** `asset_budgets.mjs` passes for cars and wheels; the census where cars are densest shows fewer triangles of cars than before with at most a third more draws; `scripts/checks/traffic_check.mjs`, `drive_check.mjs` and `play_check.mjs` pass; a person approves the page.

### Phase 6. Trees and plants
- **Depends on:** 0. A tree alone is not too heavy by the rule, so the cost, if there is one, is their number, their shadows and the leaves drawn over each other. Phase 0 says which, and sets the aim.
- **Files:** `src/city/trees.js`, `src/city/plants.js`, `src/landmarks/palms.js`.
- **Tasks:** limbs with sides by their thickness, no twigs under the leaves (wood to 35 %); the shadow drawn from the far version; plants with shared points (`tighten` of `src/engine/tighten.js`, not for what one sees through); the leaves looked at in the overdraw view of the panel and thinned where it shows.
- **Done when:** surveyed trees meet their budget; at the pilot spots trees send fewer triangles to picture and shadow, by the share set after Phase 0; the crowns look the same on the page.

### Phase 7. A sculpture: Roger de Llúria
- **Depends on:** 0, 1.
- **Files:** `scripts/landmarks/roger.mjs`, a baking script beside `scripts/landmarks/despullats_blender.py`, `public/city/roger.bin`, a normal map in `public/city/` (named in `PICTURES` of `scripts/checks/check_open.py` and in `docs/data.md`, or the commit is refused), `src/landmarks/roger.js`, `src/landmarks/balco.js`, `docs/landmark_brief.md`, the skill `refine-landmark`.
- **Tasks:** bake the 24,000 of today onto a mesh of 8,000 with a map of 1024, the way Els Despullats was made; further levels by the rule; fetch the map on the way there.
- **Done when:** the budget is met; someone who did not build it approves outline and relief from four sides (step 4 of `refine-landmark`); the census at the Balcó shows the difference.

### Phase 8. Gate
- **Depends on:** 2 to 7.
- **Tasks:** one page of the pilot, before and now, with the figures of census and ride; correct `docs/game_standards.md` and `budgets.json`; `asset_budgets.mjs` fails `npm run checks` for the kinds already mended; go over the wording of the skills; take the `?old=` switches out.
- **To decide with the person:**
  1. Do described houses follow their pavement after all? The list of doors of Phase 2, against the laser, decides. What speaks for it: the descriptions count from the real foot of the wall, so a house on true ground stands more truly than now.
  2. The constant of the distance rule and the budgets v1.
  3. The order of what follows.
- **Done when:** the person approves the page and the standards.

### Phase 9. Levels of the whole town
- **Depends on:** 8. Batches of streets, the worst first by `street_bumps.py` (Enrejolat, Doctor Zamenhof, Passeig Marítim Rafael Casanova, Baixada del Miracle and Avinguda de Roma lead; steps and stairs cause some of the peaks), surveyed streets before the rest, a pull request a batch, by step 3 of `survey-ground`. Streets east of x 550 or north of z -850 need tiles beyond the four of `docs/data.md`. A seam with the grid of a landmark is mended with whoever holds that landmark.
- **Done when:** `street_bumps.py --pp 2 --cm 3` over the town lists named features only; `house_levels.py` has run; `mapa.html` is unchanged.

### Phase 10. Other sculptures, landmarks, yards
- **Depends on:** 8. A landmark a pull request, each reviewed as `refine-landmark` asks: Els Despullats, the four figures of the Centenari, Verdaguer, the column and the crown, the statues of the cathedral against the rule; a far level for the landmarks that have none; shared materials in `src/landmarks/monuments.js`, which makes a new one for every object; the brick courses of `src/yards/church_fence.js`, `port_museum.js` and `arena_entry.js` and the gratings built bar by bar, drawn as the rule says.

### Phase 11. What else a game needs
- **Depends on:** 8, in the order the figures give: a packed format for the pictures of the ground; cars, traffic, trains and people left out when out of sight (their meshes are never culled today); levels for the named people and the player; a far level for trains; walls drawn on both sides where one is enough; a far version of the old kerbs; the 30 houses one can ride into.

## Instructions and skills

Each change goes in with the phase that brings its tool, so that new streets profit at once; none before its tool exists.

| File | Phase | Change |
|---|---|---|
| `AGENTS.md`, opening | 1 | Add: "The town is the scene of a game: all of it is made for real time, to the budgets and rules of `docs/game_standards.md`." |
| `AGENTS.md`, Rules | 1 | New rule 11: "**Made for real time.** New work keeps to `docs/game_standards.md`: its budgets, geometry only where its rule allows, levelled ground, nothing built that is never seen. Show what `node scripts/checks/asset_budgets.mjs` and `scene_census.mjs` say before and after." From the gate on: "must pass". |
| `AGENTS.md`, coordinates | 2 | "never change that file" becomes "change it only with `scripts/ground/house_levels.py`, which leaves every node under a described house or a zone as it is." |
| `AGENTS.md`, table and "Checking" | 0 to 2 | Rows and commands for the standards, the two checks, `surface_check.mjs`, `lidar_levels.py`, `house_levels.py`. "Aim for 60 fps; a house ... 25,000 triangles" becomes a pointer to the standards. |
| `docs/game_standards.md` | 1, 8 | New: "Standards" of this plan with measured figures. |
| `docs/ground.md` | 2, 3 | "True levels of streets" rewritten round the laser, with the order of the level scripts and rule 2. Step 3 of "Access and surface checks" names `surface_check.mjs`. "Heights" says what is no longer built. |
| `docs/fronts.md`, `docs/house_brief.md`, `docs/houses.md` | 4 | "close up it is crisp, solid geometry" becomes "what stands out from the wall is geometry; what is flat is drawn (`docs/game_standards.md`)". The budget lines point there. "A house passes when" gains the budget. |
| `docs/landmark_brief.md` | 7 | "about 150,000 triangles nearby, a light version from afar" becomes: levels by the rule, relief in a normal map, shared materials, and the distance of every level in the report. |
| `docs/street_life.md` | 5 | "A new car" names the levels and their budget. |
| `docs/data.md`, `requirements.txt` | 2 | The tiles needed for levels; `laspy[lazrs]`. |
| `.claude/skills/survey-ground/SKILL.md` | 2, 3 | Step 3 becomes: "**Levels.** Measure the street with `scripts/ground/lidar_levels.py` and apply it to a staging copy. `street_bumps.py <street> --pp 2 --cm 3` must then print only real steps and ramps, named at the head of your script. Never smooth without a measurement. Then `house_levels.py`. If only the levels are asked for, do this step and steps 9 and 10 alone." Step 9 runs `surface_check.mjs`. Step 10 adds the census at two spots, before and after. "Limits" gains: "Paint, lids, drains and joints are drawn by the shader of `paving.js`, never modelled." The description gains "levels, bumps, slopes". |
| `.claude/skills/new-zone/SKILL.md` | 2 | A new step before "Make the plates": "**Level the streets.** The plates measure every house from the ground at its foot: do step 3 of `survey-ground` for the streets of the zone, then `python3 scripts/ground/house_levels.py`. Once the plates exist that ground stays as it is." |
| `.claude/skills/describe-house/SKILL.md` | 4 | Step 4 gains: "Flat things are drawn, not built: blinds, shutters, graffiti, posters, paintings and the insides of shops have their own words; never make them from bars, plates or bands." Step 5 gains: "The check prints the triangles of every wall and what the standards allow." |
| `.claude/skills/review-house/SKILL.md` | 4 | Step 5 gains: "A wall over its budget fails when the description piles things up; when the builder is to blame it is a `CODE:` fault." |
| `.claude/skills/refine-landmark/SKILL.md` | 7 | Step 3 names its checks: every level within the distance `asset_budgets.mjs` prints, fine relief in a normal map, materials shared, the census beside the landmark before and after. |
| `.claude/skills/submit-work/SKILL.md` | 1, 2 | "Is it finished?" gains: levels go with the ground; models, cars, trees and landmarks have their line in `budgets.json`. "Check" gains `npm run checks`, as `CONTRIBUTING.md` asks already; it runs `asset_budgets.mjs`. The pull request gives the figures before and after for whatever is drawn. |

No new skill: levelling is a step of `survey-ground` that can be done alone, as its traffic signs are.

## Checks

| Check | Needs | Tells |
|---|---|---|
| `node scripts/checks/asset_budgets.mjs` (new) | node; part of `npm run checks` | every asset and level against its budget and the distance rule |
| `node scripts/checks/scene_census.mjs OUT.json [BEFORE.json]` (new) | the game, Chrome | triangles, draws and memory by kind at fixed spots; hidden ground by source; what grew |
| `python3 scripts/ground/street_bumps.py <street> --pp 2 --cm 3` | Python | bumps of the base grid; fails on any |
| `node scripts/checks/surface_check.mjs <street>` (new) | node, `npm run fronts`, Pillow | rules 2 to 4 of the ground, on the surface one rides |
| `node scripts/houses/door_levels.mjs` (new) | node | doors above or below their pavement |
| `node scripts/checks/ride_check.mjs` | the game, a quiet machine | frames a second, the worst frames and where, changes of size |
| `node --expose-gc scripts/checks/garbage_check.mjs OUT.json BEFORE.json` | node, Pillow | that the paving did not change where it should not |
| `scripts/houses/house_check.mjs`, `shots.mjs`, `scripts/checks/compare_page.py` | the game; panoramas for the real thing | before and now from the same spot, lens and light; a person decides |
| `npm run checks`, `npm run build`, `python3 scripts/checks/check_open.py --all` | Pillow for the first | as always, before every pull request |

At the gate, end to end: on the reference desktop ride the Rambla with `ride_check.mjs` and take the census at the pilot spots, before (Phase 0) and now, and put both on one page beside the pictures. The plan has worked there if the picture keeps its size at 60 frames a second, every kind is within its budget, the ground lists no hidden source but the named ones, the street climbs without a bump, and someone who knows the Rambla finds each house and the monument as before.
