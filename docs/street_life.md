# Street life: walking, cars, people and traffic

The aim: a game in the real town. What moves in it follows figures of Tarragona wherever there are any, and new content is data, not code.

| file | what it holds |
|---|---|
| `public/cars/catalogue.json` | the models: name, years, measures, kind of body, and under `look` whatever differs from that body |
| `public/cars/fleet.json` | how many of each are registered in the town and how often they are met; made by `scripts/fleet.py` from the register of the DGT |
| `public/cars/colours.json` | share of colours by year, and the paints |
| `public/cars/parking.json` | where cars stand; made by `scripts/parking.py` from OpenStreetMap, then `scripts/parking_fit.mjs` |
| `src/street/car.js` | builds a car from its description; `BODIES` has the kinds of body |
| `src/street/cars.js` | all cars of the town: which stands where, drawing, taking one and leaving it |
| `public/cars/roads.json` | the lanes, turns, lights and rights of way; made by `scripts/roads.py`, `scripts/lanes.mjs`, then `scripts/signals_build.py` |
| `public/city/signals.json`, `src/street/signals.js` | the traffic lights: where they stand, their kind, their clock |
| `src/street/traffic.js` | cars that drive near the player |
| `src/street/walker.js` | a person put together from pieces and hung on bones; `someone()` makes people as they are met in the town |
| `src/street/crowd.js` | who is about near the player, where they go, how they step aside |
| `public/people/wardrobe.json` | who lives here by age and sex, what they wear and how often, colours |
| `public/people/pieces.bin` | bodies, heads, garments, bags; baked by `scripts/people.mjs` |
| `public/people/walks.json` | where people walk; made by `scripts/walks.py` from OpenStreetMap |

**A new car:** an entry in the catalogue with its `size` [length, width, height, wheelbase], then
`python3 scripts/fleet.py <zip of the DGT>`; the script also lists the models most wanted next. Look at it with
`cars.html?cars=<name>` or `node scripts/car_shot.mjs out.png "cars=<name>&yaw=35"`.

**The face of a car:** `look` in the catalogue; the head of `src/street/car.js` lists what can be said: outline, panes, lamps, `marks`, rims.
Read it from photographs with a free licence and add them to the list below. Never paste them.

**A new garment:** a line in `scripts/people.mjs`, run it, then its name and share in `wardrobe.json`. Another season is another set of shares.
Look at people with `people.html?n=24&seed=1&v=1.3`, or `PAGE=people node scripts/car_shot.mjs out.png "n=12&away=7"`.

`scripts/people_portrait.mjs` builds the head from cross sections in millimetres. `scripts/people.mjs` bakes its relief and the folds of garments before simplifying both levels of detail. The `hollow` byte stores local occlusion; on the head, values below half represent skin and the upper range is for hair and caps. Run `node scripts/people.mjs` to regenerate `pieces.bin`.

`walker.js` varies the jaw, waist and shoulders before skinning. Hats and glasses are cached shapes in the same mesh; distant people lose glasses and keep a simpler brim. Prints, weave and stitching use the cloth's rest coordinates. Accessory shares, body proportions and the timing of short stops on wide pavements are guesses.

The feet follow a support interval and a return arc. Hip and knee angles follow the ankle target on level ground; the two feet do not sample kerbs separately. `node scripts/people_check.mjs` captures the player standing, walking, running and stopping in third person under `local/people_check/`. The fixed player outfit gets the cyclist's helmet and glasses (`rider: true` also selects these explicitly).

**Parked cars:** `python3 scripts/parking.py`, then `node scripts/parking_fit.mjs` (needs `npm run dev`): it moves cars off the pavements of the surveyed streets, whose
kerbs are not those of the map, leaves out places with no room, and then draws every car along a kerb up to it, 3 cm off and turned with it, whatever its width. Look at the street from above afterwards. Run both before the lanes when streets or paving change.

**The lanes:** `python3 scripts/roads.py` reads them from OpenStreetMap, then `node scripts/lanes.mjs` (needs `npm run dev`) moves them off kerbs, parked cars and posts,
leaves out those with no room, and works out the turns. Run both again when streets, paving or parking change. `?notraffic` starts the game without moving cars.

**Traffic lights:** after `roads.py` and `lanes.mjs` run `python3 scripts/signals_build.py`: it gives the lanes the lights that stand beside them.

**Who waits for whom:** stretches in `walks.json` that cross lanes get `zones` (`Traffic.meet`). On foot one waits at the kerb until `Traffic.free`; cars stop for who waits or crosses.
At junctions a car holds its turn (`held`) until its rear has left; before that it looks at lights, the rank of the streets, and the right. Cars that wait for each other in a ring let the first of them go. Who has waited 50 s on foot crosses when no car comes, whatever the light.
A light less than 7 m behind a junction is left out: those before the junction speak for it.

**Check:** `node scripts/play_check.mjs <folder>` gets off the bike, walks, takes a car, drives and gets out.

## Measured and guessed
- Read: town, model and year of every car (DGT, 31-12-2025, CC BY 4.0). Measures of the models are from memory; the wheelbase was compared
  with the register, which has none for nine of the older ones.
- Guessed: how much old cars are driven (`USE` in `fleet.py`), much of the colours.
- The catalogue covers 23 % of the cars of the town. The others are not shown at all.

- People, read: age and sex (Idescat, 1-1-2025). Clothes: counted by eye on about 100 adults in the panoramas of the ICGC, all in July, so it is
  summer; right to some ten points at best. Only shares were kept, no pictures. Nobody below 15 years is made.
- People, guessed: tones of skin and hair, shares of colours, heights, how age changes clothes, how many are about (`PER` in `crowd.js`).
- Traffic, read (OpenStreetMap): lanes, directions, lights, give way, forbidden turns. Guessed: speeds where none is given, which lights change together, how many cars are about (`PER` in `traffic.js`).
- Traffic lights, read off the panoramas of the ICGC: places, heights, kinds (`scripts/signals_find.py`, then `signals_detect.py`, which sees many more and also looked where the map has no light; `signals_place.py`, `signals_views.py`, a review by eye, `signals_build.py`; the last needs what the others leave in `local/signals/`).
  Where they look was read from four sides each (`signals_sides.py`). By rule: the sides of the heads, and those over the road. One place is guessed (`guess`). Rounds of 90 s are those of three junctions of Carrer Torres Jordi (mobility plan of the town, 2012); how they are shared out is guessed.
- Guessed: how many seats are taken (`CHAIRS`, `BENCHES`), how often people stop to talk (`TALK`).
- The last plate of every year is from memory.

## Open
- Ten of 31 cars have a face of their own; the other 21 share that of their kind of body.
- No vans, motorcycles, taxis or buses yet, though `fleet.json` has their numbers. Parking is known for 37 sides of streets only.
- Traffic lights: some 31 posts stand on the road as it is drawn outside the surveyed streets; the posts are measured, the kerbs there are not. No light has a phase of its own for turning.
- Cars do not change lanes or overtake, and moving ones cannot be taken. Now and then two brush each other in a turn. A car pushes people aside, it does not hurt them.
- Faces are simple, and there are no children, dogs or trolleys.

## Photographs read for the cars
From Wikimedia Commons; only shapes were read from them.

| car | view | author | licence |
|---|---|---|---|
| `dacia_sandero_2` | [front](https://commons.wikimedia.org/wiki/File:2019_Dacia_Sandero_Access_SCE_1.0_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| `dacia_sandero_2` | [rear](https://commons.wikimedia.org/wiki/File:2019_Dacia_Sandero_Access_SCE_1.0_Rear.jpg) | Vauxford | CC BY-SA 4.0 |
| `dacia_sandero_2` | [side](https://commons.wikimedia.org/wiki/File:Dacia_Sandero_Stepway_II_(side).JPG) | Overlaet | CC BY-SA 3.0 |
| `dacia_sandero_3` | [front](https://commons.wikimedia.org/wiki/File:Dacia_Sandero_(2020-present)-Front.jpg) | ROCostiTheBunnyCZ | CC BY-SA 4.0 |
| `dacia_sandero_3` | [rear](https://commons.wikimedia.org/wiki/File:Dacia_Sandero_(2020-present)-Rear.jpg) | ROCostiTheBunnyCZ | CC BY-SA 4.0 |
| `dacia_sandero_3` | [side](https://commons.wikimedia.org/wiki/File:Dacia_Sandero_III_1X7A0342.jpg) | Alexander Migl | CC BY-SA 4.0 |
| `ford_focus_2` | [front](https://commons.wikimedia.org/wiki/File:2005_Ford_Focus_Ghia_1.6_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| `ford_focus_2` | [rear](https://commons.wikimedia.org/wiki/File:2005_Ford_Focus_Ghia_1.6_Rear.jpg) | Vauxford | CC BY-SA 4.0 |
| `ford_focus_2` | [side](https://commons.wikimedia.org/wiki/File:2005-2007_Ford_Focus_(LS)_CL_5-door_hatchback_01.jpg) | OSX | Public domain |
| `nissan_qashqai_2` | [front](https://commons.wikimedia.org/wiki/File:2017_Nissan_Qashqai_Tekna_DCI_1.5_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| `nissan_qashqai_2` | [rear](https://commons.wikimedia.org/wiki/File:2017_Nissan_Qashqai_Tekna_DCI_1.5_Rear.jpg) | Vauxford | CC BY-SA 4.0 |
| `nissan_qashqai_2` | [side](https://commons.wikimedia.org/wiki/File:2014_Nissan_Qashqai_Right_Side.jpg) | Car leasing made simple from Slough, UK | CC BY 2.0 |
| `renault_clio_4` | [front](https://commons.wikimedia.org/wiki/File:2016_Renault_Clio_Dynamique_S_NAV_DCi_1.5_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| `renault_clio_4` | [rear](https://commons.wikimedia.org/wiki/File:2016_Renault_Clio_Dynamique_S_NAV_DCi_1.5_Rear.jpg) | Vauxford | CC BY-SA 4.0 |
| `renault_clio_4` | [side](https://commons.wikimedia.org/wiki/File:Renault_Clio_IV_RS_(side).JPG) | Overlaet | CC BY-SA 3.0 |
| `seat_ibiza_4` | [front](https://commons.wikimedia.org/wiki/File:2014_SEAT_Ibiza_Toca_1.4_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| `seat_ibiza_4` | [rear](https://commons.wikimedia.org/wiki/File:2014_SEAT_Ibiza_Toca_1.4_Rear.jpg) | Vauxford | CC BY-SA 4.0 |
| `seat_ibiza_4` | [side](https://commons.wikimedia.org/wiki/File:SEAT_Ibiza_4_side.jpg) | Patrick Nouhailler from Geneve, Suisse | CC BY-SA 2.0 |
| `seat_ibiza_5` | [front](https://commons.wikimedia.org/wiki/File:2018_SEAT_Ibiza_SE_Technology_MPi_1.0_Front.jpg) | Vauxford | CC BY-SA 4.0 |
| `seat_ibiza_5` | [rear](https://commons.wikimedia.org/wiki/File:2018_SEAT_Ibiza_SE_Technology_MPi_1.0_Rear.jpg) | Vauxford | CC BY-SA 4.0 |
| `seat_ibiza_5` | [side](https://commons.wikimedia.org/wiki/File:Seat_Ibiza_FR_(2)_-_IAA_2017_%E2%80%93_by_Nicolas_V%C3%B6lcker.jpg) | Nicolas Völcker | CC BY-SA 4.0 |
| `seat_leon_3` | [front](https://commons.wikimedia.org/wiki/File:Seat_Leon_1.4_TSI_Start%26Stop_Style_(III)_%E2%80%93_Frontansicht,_10._August_2013,_Ratingen.jpg) | M 93 | CC BY-SA 3.0 de |
| `seat_leon_3` | [rear](https://commons.wikimedia.org/wiki/File:Seat_Leon_1.4_TSI_Start%26Stop_Style_(III)_%E2%80%93_Heckansicht,_10._August_2013,_Ratingen.jpg) | M 93 | CC BY-SA 3.0 de |
| `toyota_yaris_3` | [front](https://commons.wikimedia.org/wiki/File:2015_Toyota_Yaris_(NCP130R)_Ascent_5-door_hatchback_(2015-07-14)_01.jpg) | OSX | Public domain |
| `toyota_yaris_3` | [rear](https://commons.wikimedia.org/wiki/File:2015_Toyota_Yaris_(NCP130R)_Ascent_5-door_hatchback_(2015-07-14)_02.jpg) | OSX | Public domain |
| `toyota_yaris_3` | [side](https://commons.wikimedia.org/wiki/File:Toyota_Yaris_1.33_Dual_VVT-i_Trend_(XP130)_%E2%80%93_Seitenansicht,_3._M%C3%A4rz_2013,_Ratingen.jpg) | M 93 | CC BY-SA 3.0 de |
| `volkswagen_golf_7` | [front](https://commons.wikimedia.org/wiki/File:0_Volkswagen_Golf_VII_1.jpg) | Benespit | CC BY-SA 4.0 |
| `volkswagen_golf_7` | [rear](https://commons.wikimedia.org/wiki/File:0_Volkswagen_Golf_VII_2.jpg) | Benespit | CC BY-SA 4.0 |
| `volkswagen_golf_7` | [side](https://commons.wikimedia.org/wiki/File:Wuppertal,_Rottscheidter_Str._77,_goldfarbener_Golf_VII,_Seitenansicht.jpg) | Im Fokus | CC BY-SA 4.0 |
