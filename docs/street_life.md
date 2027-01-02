# Street life: walking, cars, people and traffic

The aim: a game in the real town. What moves in it follows figures of Tarragona wherever there are any, and new content is data, not code.

| file | what it holds |
|---|---|
| `public/cars/catalogue.json` | the models: name, years, measures, kind of body, and under `look` whatever differs from that body |
| `public/cars/fleet.json` | how many of each are registered in the town and how often they are met; made by `scripts/street/fleet.py` from the register of the DGT |
| `public/cars/colours.json` | share of colours by year, and the paints |
| `public/cars/parking.json` | where cars stand; made by `scripts/street/parking.py` from OpenStreetMap, then `scripts/street/parking_fit.mjs` |
| `src/street/car.js` | builds a car from its description; `BODIES` has the kinds of body |
| `src/street/fine.js`, `public/cars/fine/` | cars modelled from photographs, with a cabin, driven, parked and in the traffic |
| `src/street/cars.js` | all cars of the town: which stands where, drawing, taking one and leaving it |
| `public/cars/roads.json` | the lanes, turns, lights and rights of way; made by `scripts/street/roads.py`, `scripts/street/lanes.mjs`, then `scripts/city/signals_build.py` |
| `public/city/signals.json`, `src/street/signals.js` | the traffic lights: where they stand, their kind, their clock |
| `src/street/driving.js`, `jolt.js`, `knocks.js` | how the driven car moves: springs, tyres, knocks; the loading of the physics; what a knock does to the town: dents, fallen lamps, smoke |
| `src/street/skids.js` | tyre marks: only the hand brake and real slides leave them (`rubs`), only on hard ground (`ground.hard`: road and pavement, without the beds of surveyed streets); 480 stretches at most, in one draw, gone after 45 s; `scripts/checks/skids_check.mjs` |
| `src/street/traffic.js` | cars that drive near the player |
| `public/city/railway.json` | the ways of the trains and tracks the map of the town lacked; made by `scripts/street/railway.py` from OpenStreetMap |
| `public/city/timetable.json` | the trains of a day; made by `scripts/street/timetable.mjs` |
| `src/city/railway.js`, `src/city/catenary.js` | the level of the railway, bridges, ballast, sleepers, rails; masts and wires |
| `src/street/timetable.js`, `rolling.js`, `trains.js` | which train is where; the shapes of the vehicles, words and graffiti; what is drawn |
| `src/landmarks/station.js` | the station: building, hall, platforms, roofs, boards |
| `src/street/walker.js` | a person put together from pieces and hung on bones; `someone()` makes people as they are met in the town |
| `src/street/crowd.js` | who is about near the player, where they go, how they step aside from cars and bikes |
| `src/street/aside.js` | how they make way for the player on foot: by as much as is lacking, at a walk |
| `src/street/card.js` | who somebody is: number, language, voice, temper, money; all from the number |
| `public/people/wardrobe.json` | who lives here by age and sex, what they wear and how often, colours |
| `public/people/pieces.bin` | bodies, heads, garments, bags; baked by `scripts/street/people.mjs` |
| `public/people/walks.json` | where people walk; made by `scripts/street/walks.py` from the map of the ground, `public/city/ground_kinds.png` |

**A new car:** an entry in the catalogue with its `size` [length, width, height, wheelbase] and its `horn`, one of `HORNS` in `src/audio/horn.js` (nine kinds, guessed by make and size; `playground/sounds.html` lets one hear them), then
`python3 scripts/street/fleet.py <zip of the DGT>`; the script also lists the models most wanted next. Look at it with
`cars.html?cars=<name>` or `node scripts/checks/car_shot.mjs out.png "cars=<name>&yaw=35"`.

**Levels of a car:** near to 15 m, light to 39 m, far beyond (`LEVELS` in `src/street/car.js`), each car by its own distance, made from the full body on the same points. The full body is for a car with a skin of its own: driven, dented, or with an open door. `node scripts/checks/vehicle_levels_check.mjs` keeps them within `scripts/checks/budgets.json`. After a change of the shapes look at both distances: panes and lamps are the first to go wrong.

**A modelled car:** `"modelled": true` in the catalogue; the León of 2012 and the Ibiza of 2008 have it so far (issue 227). How one is made from photographs, step by step: [modelled_cars.md](modelled_cars.md), skill `model-car`. The budget is 30,000 triangles with wheels (`modelled` in `budgets.json`);
parked ones and those of the traffic wear three lighter levels within the budgets of all cars, the near one with a plain cabin. It all comes after the town has loaded; until then, or if it fails, the car goes by the rule.
`node scripts/checks/modelled_car_check.mjs OUTDIR <name>` tries one in the game.

**The face of a car:** `look` in the catalogue; the head of `src/street/car.js` lists what can be said: outline, panes, lamps, `marks`, rims.
Read it from photographs with a free licence and add them to the list below. Never paste them.

**A new garment:** a line in `scripts/street/people.mjs`, run it, then its name and share in `wardrobe.json`. Another season is another set of shares.
Look at people with `people.html?n=24&seed=1&v=1.3`, or `PAGE=people node scripts/checks/car_shot.mjs out.png "n=12&away=7"`.

`scripts/street/people_portrait.mjs` builds the head from cross sections in millimetres. `scripts/street/people.mjs` bakes its relief and the folds of garments before simplifying both levels of detail. The `hollow` byte stores local occlusion; on the head, values below half represent skin and the upper range is for hair and caps. Run `node scripts/street/people.mjs` to regenerate `pieces.bin`.

`walker.js` varies the jaw, waist and shoulders before skinning. Hats and glasses are cached shapes in the same mesh; distant people lose glasses and keep a simpler brim. Prints, weave and stitching use the cloth's rest coordinates. Accessory shares, body proportions and the timing of short stops on wide pavements are guesses.

The feet follow a support interval and a return arc. Hip and knee angles follow the ankle target on level ground; the two feet do not sample kerbs separately. `node scripts/checks/people_check.mjs` captures the player standing, walking, running and stopping in third person under `local/people_check/`. The fixed player outfit gets the cyclist's helmet and glasses (`rider: true` also selects these explicitly).

**Parked cars:** `python3 scripts/street/parking.py`, then `node scripts/street/parking_fit.mjs` (needs `npm run dev`): it moves cars off the pavements of the surveyed streets, whose
kerbs are not those of the map, leaves out places with no room, and then draws every car along a kerb up to it, 3 cm off and turned with it, whatever its width. Look at the street from above afterwards. Run both before the lanes when streets or paving change.

**The lanes:** `python3 scripts/street/roads.py` reads them from OpenStreetMap, then `node scripts/street/lanes.mjs` (needs `npm run dev`) moves them off kerbs, parked cars and posts,
leaves out those with no room, and works out the turns. Run both again when streets, paving or parking change. `?notraffic` starts the game without moving cars.

**Traffic lights:** after `roads.py` and `lanes.mjs` run `python3 scripts/city/signals_build.py`: it gives the lanes the lights that stand beside them.
Cars wait at the line painted before the crossing (surveyed streets) or 2.4 m before the middle of a crossing drawn by rule, not at the post, which often stands behind the crossing. Where neither is found they wait 1 m before the post.

**Traffic signs** belong to the work on a street, with its ground: `docs/signs.md`. Cars do not read them, they go by OpenStreetMap.

**Who waits for whom:** stretches in `walks.json` that cross lanes get `zones` (`Traffic.meet`). On foot one waits at the kerb until `Traffic.free`; cars stop for who waits or crosses.
At junctions a car holds its turn (`held`) until its rear has left; before that it looks at lights, the rank of the streets, and the right. Cars that wait for each other in a ring let the first of them go. Who has waited 50 s on foot crosses when no car comes, whatever the light.
A light less than 7 m behind a junction is left out: those before the junction speak for it.

**Trains:** `python3 scripts/street/railway.py` works out the ways along the tracks; it stops when OpenStreetMap has changed so that a place in `ROUTES` is no longer on a track. Then `node scripts/street/timetable.mjs`
writes the trains of a working day, drives the day through and stops if two trains meet. A new timetable is an edit of its lists `WEST` and `EAST` and of the calls of `own`. The clock of the station starts at the hour it is in Tarragona and runs
four times as fast (`RATE` in `src/street/timetable.js`); after the last train it is morning again, and who comes at night finds 8 o'clock. The boards in the hall, on the platforms and on the trains read the same list.
A new vehicle: a shape in `src/street/rolling.js`, its measures in `SIZE`, a train of them in `STOCK`, room for it in `MOST` (`trains.js`). `shape(kind, true)` is its body for afar, from 150 m.

**Over and under the tracks:** `stationWalks` in `src/landmarks/station.js` takes out the stretches of `walks.json` that would lead over the rails and adds the hall, the platforms, the footbridge and the way under the tracks. A node with a third
number has that height, and between two such nodes people do not ask the ground (`high` in `crowd.js`). The player below the ground has `me.low` and is held by `Under`; one goes down on foot only.

**Driving:** the physics are those of [Jolt](https://github.com/jrouwe/JoltPhysics.js) (MIT, some 900 kB on the way, fetched when the player first walks near a car). Jolt knows only what is near the driven car:
the ground in tiles of 32 m, the walls of `Blocks`, parked and moving cars, street furniture and trains. All else in the town still goes by `blocks.push`. The numbers of the car are at the head of
`driving.js` and in `build`: `GRIP`, `SLIDE` (hand brake), `SAG` and `DAMPING` (springs), torque and gears; all cars share them. Weight and power are those of each model, `kg` and `kw` in `fleet.json`: the middle ones of the cars registered in the town. After any change run `node scripts/checks/drive_check.mjs` (seconds, no game needed), then
`node scripts/checks/drive_game_check.mjs <folder>` (the real game). Steps are always 1/120 s, so that a car drives alike on every screen.

**Everybody has a card** (`src/street/card.js`): `id`, `quarter`, `sex`, `age`, `look`, `language`, `voice`, `temper`, `group` (none yet), `cash`, `items`. All follows from the number, so nobody is stored:
a quarter has `LIVE` neighbours, numbered from its own number times 1000, and one meets the same ones again. The shares are in `card` of `wardrobe.json`. Looks decide nothing but looks: language, money, temper and
group have dice of their own; never tie them to the skin. A new trait gets a new number of dice at the end of the list, so that nobody changes. `card(wardrobe, 1042)` is always the same person, `crowd.all[0].card` the one in the street.

**Commuters** (`src/street/routines.js`): when play and traffic are active, some adults have a `card.schedule` with a job, home and work node, place ID and shift in game minutes. Shops come from the places list. The job, shift, home and nearest pavement within 16 m of the shop are estimates. A bounded Dijkstra search follows connected pavements and marked crossings. Leaving a shift reverses that path. A frightened walker can flee, then seek the destination again. A blocked edge is left out of a new search; when no way is found the normal walking rules apply.

**Other outings** (`src/street/outings.js`): after reserving workers and bus passengers, give other adults one daily outing. Reuse the paths already found for nearby shops, in reverse to visit a worker at home after their scheduled return, or in part for a morning or evening stroll to a wide pavement. The shop and home nodes stand for nearby doors. Paths that come within 2 m of the middle of a lane away from a crossing are left out: streets of one level, where the way for walkers is that near; the shifts still use them. Shopping takes 5–15 game minutes, coffee 10–26, visits 20–49, a pause on a stroll 1–3. Times and homes are estimates. A stay takes place at the destination pavement; interiors and the host's actual presence are not simulated. Late walkers still get the full stay. The same clock, reserved cards, crossing rules and body limit apply. Run `node scripts/checks/outings_check.mjs` and `node scripts/checks/outings_city.mjs` (one bakery trip in isolation).

The shared clock sets departures and progress outside the active crowd. Scheduled walkers can appear on a pavement within 65 m and leave the active crowd beyond 85 m. Their cards remain reserved while their bodies are reused. Away from the player, progress uses walking speed without traffic delays. A time jump reconstructs the schedule. `node scripts/checks/routines_check.mjs` checks the city routes and reuse. `playground/paths.html?crossing=routine` and `?crossing=detour` show a trip from home (blue) to a test stop (yellow) and back. The latter excludes the nearer crossing at departure. `node scripts/checks/paths_routines_check.mjs` checks both and the witness behind a wall.

**Shifts on line 21** (`src/street/commutes.js`): at setup, workers whose shop can be reached from both doors on continuous pavement can be assigned a new estimated home near another stop over 500 m away. The choice favours comparable travel times in both directions round the loop. The existing employee card keeps its job, place and shift. `Riders` handles both walks and the ride, so the walking crowd cannot spawn the same person. Departure includes one estimated headway, the ride and both walks. Early arrivals wait for the shift; late ones start only after reaching the shop. The worker returns on the same circular service after closing. Sleep and loading reconstruct the schedule, releasing any seat and door in use; during a travel window the leg restarts at its origin. `node scripts/checks/commutes_check.mjs` covers the daily cycle and `node scripts/checks/commutes_city.mjs` checks a missed departure in Apodaca.

**Supermarkets:** at the door, `Routines.cashier` checks the shift and whether the worker has arrived and is available. During the fade the outdoor actor gives way to a reusable indoor actor with the same card, leaving the bag and sunglasses behind. The room shares the town's clothing and bone textures. The worker checks the till, slides a receipt across the counter after a successful purchase and resumes the interrupted gesture. Outside the shift, during an interruption or in shops without an assigned worker, the regular clerk serves the player. The town clock stays paused indoors. `node scripts/checks/cashier_check.mjs` checks the BonÀrea counter, purchase, receipt, relief and repeat visit. `PORT` selects the dev server.
What the player did to somebody is in the saved game, `state.recall(id)`: `{ id, struck: 1 }`, the latest 200. Nothing uses temper, money, items or that memory yet.
See them all in `playground/cards.html`; check with `node scripts/checks/cards_check.mjs`.

**How the traffic drives** (`src/street/traffic.js`): cars keep to the lanes, change lanes (`change`), get round what stands in theirs (`passing.js`; who has stood for 8 s without a way past tries `change` and `round`, slower and closer) and enter a junction only when they can leave it (`enter`). Behind a bicycle that stands at a light, a crossing or a junction they queue; elsewhere they go round it only with 1.5 m beside it, and else wait. Each driver has a `temper` from 0 to 1: speed, distance, amber, patience. `scare(x, z)` makes those near a place flee; nothing in the game calls it yet.
A car whose `chase` has a siren (`wails`) passes red lights and takes junctions before it is there. The others go to the right (`pull`); where there is no room they drive on, past a red light too (`hear`). When it still stands, it leaves the lane (`freely`, with `src/street/roam.js`): over the pavement or against the traffic, and back when the lane is free. `chase.hunt` is somebody who flees: from then on no lane and no direction binds it.
Cars foresee the way of the player's car three seconds ahead (`foresee`); who would be struck brakes, hurries on or goes aside, whichever avoids it (`dodge`), once he has seen him and had time to react. He flashes his headlights and sounds his horn (`warn`, `src/audio/horn.js`), also when the player stands in his way. `traffic.warns(car, kind, how)` is called once for each: voices of drivers belong there.
**Lights** (`src/street/indicators.js`): drivers indicate a turn 30 m or 3 s before it, a change of lane and the way out of a roundabout; some forget. Brake lights shine while a car slows down or stands. Only modelled cars show them: `docs/modelled_cars.md`, Lights. `node scripts/checks/indicator_check.mjs` checks when they indicate.
All of these numbers are guessed. `node scripts/checks/traffic_check.mjs` checks the flow in a minute, `playground/traffic.html` shows it.

**Where people cross:** `src/street/zebras.js` matches the footpaths against the stripes drawn from `street.crossings`. For a single crossing zone it can add a way round via a nearby zebra on the same road. Both approaches must be clear of obstacles and lane intersections. Drivers see the new crossing through the same zones as the original one. Ordinary walkers usually stay on the pavement or use a marked crossing. The search radius (24 m), chance of taking the direct way instead of the detour (4%) and chance of considering unmarked exits alongside other choices (1%) are estimates. Where no other route exists the original crossing remains available. People fleeing still pick their own way. `node scripts/checks/zebras_check.mjs` checks choices on the graph, including both directions at Soler.

`playground/paths.html?crossing=zebra` and `?crossing=shortcut` replay two seeds at the south crossing, ten metres from the stripes. `node scripts/checks/paths_zebra_check.mjs` runs both with moving traffic, checks the route taken and samples a thousand choices at the same fork. `PORT` selects the local dev server.

**Passing and crossings:** `src/street/passing.js` tries a short detour around a stationary vehicle or a slower bicycle on the same stretch. It checks the fitted lanes, kerbs, walls, vehicle corners and predicted traffic. The 3.2 m lane width, margins and constant-speed prediction are estimates. A driver can extend the pass or slow down to return behind a bicycle that speeds up. A blockage seen for a second discourages entry for five seconds after the last sighting. Drivers that have already reserved a turn keep it. Police, frightened drivers and those making way for a siren keep their own manoeuvres.

**Who waits for whom, for too long:** a car that has stood 3 s for somebody who does not move (`POLITE` in `src/street/traffic.js`) lets him cross before it, or goes by at 1.2 m/s where the body clears him. Both numbers are guessed. `node scripts/checks/standoff_check.mjs` checks both cases.

`Traffic.meet` shares each lane segment across grid cells so it registers a crossing once. A driver who can stop for a waiting pedestrian keeps yielding while that person waits or crosses. `playground/passing.html?case=sprint&t=4.6` pauses the bicycle trial. `node scripts/checks/passing_check.mjs` checks the manoeuvres and reasons to wait. `node scripts/checks/passing_city.mjs` checks body clearance on fitted lanes longer than 75 m with a left neighbour, excluding roundabouts. `node scripts/checks/crossing_check.mjs` runs both update loops for 12 seconds at each starting place, then tests two arrival orders and walking directions at an unsignalled crossing. The city checks use Node 22.15+ and Python with Pillow. They skip drawing, use a single size for passenger cars and omit buildings and street furniture.

**People who are run over** fall by the physics (`Falls` in `src/street/ragdoll.js`), lie, and get up; six at once at most, all others by the simple fall of `lie` in `crowd.js`, also before the physics are loaded. For the car a person is one dent and harms neither engine nor wheels (`SOFT` in `driving.js`). From 4.5 m/s on people need a moment to see the player's car before they jump aside: `STARTLED` in `crowd.js`, guessed.

**People who are afraid** (`src/street/fright.js`): `crowd.scare(x, z)` makes those near a place run from it along the pavements, without waiting at the kerb; who sits gets up. They also run when somebody is run over near them, and before the player's car when it drives over a pavement or a square. A shot would call `crowd.scare` and `traffic.scare`; nothing in the game shoots yet.

**What people shout** (`src/play/cries.js`, heard through `src/audio/voices.js`): each speaker keeps a voice from `public/street/`. When several react together, impacts come first, then getting up, near misses, drivers dodging, people fleeing and drivers waiting. Distance breaks ties. A near miss waits 0.35 seconds in case the person falls. Ordinary reactions leave 0.8 seconds between starts and skip recordings heard in the last 12 seconds. `voices` turns them and the police radio off in the game and in `playground/`. Run `node scripts/checks/cries_check.mjs` to check timing and voice continuity.

**How reactions go on** (#224): all of it in `cries.js`, tried by hand in `playground/reactions.html`. All numbers are guessed, all sentences are our own.

| What happens | First | If it goes on |
|---|---|---|
| bumped into on foot | `bump`, or `bump_hard` from 2.6 m/s | the third time: he faces the player (`bump_again`), or runs if timid (`bump_timid`) |
| the player on foot before a car | horn, `wait` | longer horn, `wait_more`; then it goes round him if there is room |
| the player's car in the way | `wait_car` | `wait_car_more`; goes round as soon as it can, silent after the fourth horn |
| his car is struck | `dented`, or `dented_hard` from 6 m/s | |
| somebody run over | one near by goes to him, `okay` | he answers, `okay_back` |
| who was run over or robbed sees the player again | `known`, or `known_timid` and runs | forgotten after 6 days (`FADES` in `state.js`) |
| two neighbours stop to talk | `chat_ask` | `chat_back` on the same `topic`; heard within 7 m |

**A voice for life:** voice, language, temper and pitch follow from the number of the neighbour (`src/street/card.js`), on foot, at the wheel, behind a counter and in another game alike. A driver gets his card with his first word, and that neighbour gets out of the car. A counter where nobody is seen has the voice of the place. So every voice needs at least one sentence in every line of its `cast`; `cries_check.mjs` looks. Changing `card.voices` or the ages there gives neighbours other voices.

**How each was made** is in `public/street/recordings.json`: provider, model, voice, language, settings, direction, seed, date, what a machine heard, and whether a person found it good. Who has no recording yet is only read, as a subtitle. The same file speaks for counters (`clerk_*`), the telephone and the taxi (`taxi_*`, `police_*`, `ambulance_*`).

**How cars feel** is `FEEL` in `src/street/driving.js`; `playground/driving.html` changes it while one drives.

**Knocks:** a line of `Blocks` with `car` is a parked car, one with `thing` something that may fall. What falls, at what speed and what it costs the car: `FALLS` in `src/city/furniture.js`, `weight` in `signals.js`, `SIGN` in `src/city/stands.js` (a sign falls with its post, or with the lamp or traffic light it hangs on: `userData.hang`); its `fell()` takes it
out of its row and gives a mesh to throw about. A car of the traffic that is hit harder than `GIVES` leaves its lane for good. A hit car gets a skin of its own (`Cars.raise`), which `Cars.dent` presses in; without a dent, or far away, it goes back
into the row (`fold`), whole again. What a knock does to the driving says `harm` in `driving.js`: at the nose it costs power, near a wheel it bends it, which pulls to that side, holds less and wobbles. All shares are guessed. Houses, trees, benches, tables and containers give way to nothing. Fallen things lie until the page is loaded again, the last 40 of them.

**Sound of the car:** `src/audio/car.js`. The engine is worked out from the rounds of Jolt (four cylinders, through a filter for the exhaust), so it follows the gears without a jump; road and wind are noise. Skids, knocks, the doors and the turn of the key are
CC0 recordings, cut by `scripts/street/sounds.py`, 200 kB, fetched with the physics. A lamp that falls is heard in parts: the blow, then iron and glass when it strikes the road (`landed` in `knocks.js`). `LOUD` is the volume of all of it; when tyres squeal is said by `squeal` in `driving.js`. Sound effects of ElevenLabs are not used: its terms do not allow them to be given away as separate files, which a public repository does.
`node scripts/checks/car_sound.mjs <file.wav>` drives a round without the game and writes what is heard.
**Birds** (`src/street/birds.js`): flocks with a home in `HOMES`, pigeons in squares and on the Rambla, gulls by the sea. They step aside for a walker and go up when something faster than 2.6 m/s comes within some 6 m: the player, cars. In the air each keeps to a share of the room that is free of walls round its home, so none flies into a house. They come down when it is quiet. They live within 130 m of the camera and are drawn to 35 m (gulls 50 m) on the ground, 45 m (gulls 80 m) in the air. Places, numbers and behaviour are invented. `node scripts/checks/birds_check.mjs`.
**Leaves and paper** (`src/city/litter.js`): a few leaves of the species above them, most of them blown to the foot of the kerb, and now and then a bit of paper there. Worked out cell by cell from a seed, drawn to 21 m. Invented, not surveyed.
**Sound of the street** (`src/audio/`): `echo.js` looks how far the houses stand, one way at a time, and mixes a short answer (lanes) and a late one (wide streets) into all that sounds in the street. `murmur.js` is one loop of people, as loud as there are people near by who do not flee. `steps.js` has the player's footsteps: hard, stone in the old town and on steps, earth, sand. `hum.js` lets the two nearest air conditioners of the described fronts hum. Loudness and distances are guessed. `node scripts/checks/street_sound_check.mjs`.
**Sound of the traffic:** `src/audio/traffic.js` gives an engine and tyres to the four nearest cars that move, each a little different, dulled when a house stands between. Their rounds follow from their speed: gears are guessed.

**Check:** `node scripts/checks/play_check.mjs <folder>` gets off the bike, walks, takes a car, drives and gets out.

## Measured and guessed
- Read: town, model, year, empty weight and power of every car (DGT, 31-12-2025, CC BY 4.0). Measures of the models are from memory; the wheelbase was compared
  with the register, which has none for nine of the older ones.
- Guessed: how much old cars are driven (`USE` in `fleet.py`), much of the colours.
- The catalogue covers 23 % of the cars of the town. The others are not shown at all.

- People, read: age and sex (Idescat, 1-1-2025). Clothes: counted by eye on about 100 adults in the panoramas of the ICGC, all in July, so it is
  summer; right to some ten points at best. Only shares were kept, no pictures. Nobody below 15 years is made.
- People, guessed: tones of skin and hair, shares of colours, heights, how age changes clothes, how many are about (`PER` in `crowd.js`).
- Traffic, read (OpenStreetMap): lanes, directions, lights, give way, forbidden turns. Guessed: speeds where none is given, which lights change together, how many cars are about (`PER` in `traffic.js`).
- Traffic lights, read off the panoramas of the ICGC: places, heights, kinds (`scripts/city/signals_find.py`, then `signals_detect.py`, which sees many more and also looked where the map has no light; `signals_place.py`, `signals_views.py`, a review by eye, `signals_build.py`; the last needs what the others leave in `local/signals/`).
  Where they look was read from four sides each (`signals_sides.py`). By rule: the sides of the heads, and those over the road. One place is guessed (`guess`). Rounds of 90 s are those of three junctions of Carrer Torres Jordi (mobility plan of the town, 2012); how they are shared out is guessed.
- Guessed: how many seats are taken (`CHAIRS`, `BENCHES`), how often people stop to talk (`TALK`).
- The last plate of every year is from memory.
- Trains, read: hours, lines and destinations (Rodalies de Catalunya, timetables of 2026), which track serves whom (Wikipedia, trenscat.com), measures of series 447 and 449, tracks and speeds of 60 and 110 km/h (OpenStreetMap), what the port sends by rail (its yearbook of 2026).
- Trains, guessed: hours and tracks of all goods trains, which unit serves which train (448 and 470 are not modelled), empty runs, measures of engine and wagons (from memory), graffiti (invented), masts away from the station, heights of the wires.
- The coal train is of the past: coal went by rail to the power station of Andorra (Teruel) until June 2019. It is kept as a memory of the port.
- Station, read: plan (OpenStreetMap), roofs (orthophoto of the ICGC), street front (panoramas of the ICGC), platforms 68 cm over the rails (trenscat.com). Guessed: heights of the roofs, most of the inside of the hall, depth and tiles of the way under the tracks.

**The people of the street now have real bodies:** `docs/humans.md`. `wardrobe.json` and `someone()` still say who is met and in what; the pieces of `scripts/street/people.mjs` are only used by `people.html`.

## Open
- Trains: nobody gets on or off, one cannot ride along. The lifts of the station do not go. Intercity trains of long distance are missing: which of them still call here was not clear.
- The road over the line at (914, 44) has no bridge: it dives into the cutting. Most of the port lies outside the map; its trains only turn round on the dead end by the yacht harbour.
- Ten of 31 cars have a face of their own; the other 21 share that of their kind of body.
- No vans, motorcycles or taxis yet, though `fleet.json` has their numbers. Parking is known for 37 sides of streets only.
- `src/street/emt.js`: the historical circular line 21. [EMT network change](https://www.emtanemambtu.com/noticies/nova-xarxa-dautobusos): lines 21 and 23 became 20 on 22 December 2026. The game retains the earlier route. Lane numbers and distances are hand fitted; the cemetery spur is missing. Three buses start at Estació, Pg. Torroja 52 and Montoliu. The two extra fleet numbers are illustrative. The interval is estimated from a circuit of about 30 minutes and the station clock at four times normal speed. Traffic and boarding change the actual intervals, with up to 40 seconds of holding at Estació. There is no fixed timetable. `playground/buses.html` shows the staggered starts and a run with lights but no passengers or cars.
- `src/street/riders.js` assigns separate passenger cards to accessible stops. They walk on contiguous pavement, wait for a bus, board through the front, leave by the centre door and walk to a nearby shop or pavement node. They use `Extras` when nearby; the trip continues when the body is reused. No street walker is turned into a passenger mid-shift. The origin, destination, four usable seats and timings are estimates. Only stops with clear pavement access for both doors are used. `src/street/boarding.js` blends walking and sitting on the moving body. `playground/riders.html` shortens the journey to two test stops. Checks: `node scripts/checks/emt_check.mjs`, `node scripts/checks/riders_check.mjs`, `node scripts/checks/riders_view.mjs` and `node scripts/checks/riders_city.mjs` (first departure from Estació).
- `src/street/platforms.js` matches accessible calls to nearby poles and shelters facing the road. Panel dimensions and lettering are estimates. When no matching furniture is loaded, a compact pole is placed beside a clear pavement edge if possible. The Catalunya call was moved 3.5 m along the lane to clear the shelter. Passengers join in arrival order on the last 3.2 m of their approach. A full bus or blocked door leaves them in line. Try `playground/riders.html?queue` and run `node scripts/checks/platforms_check.mjs`.
- `src/street/arrivals.js` estimates the next line 21 arrival once per second near the stop and in the queue. Minutes mean 60 seconds of unpaused play. Each forecast follows actual lanes and turns, signal phases, remaining holds and passenger exchanges, averaging five speeds within 6% of normal. Acceleration, future queues and boarding times are estimates. The arrival refers to the vehicle, even if full. `node scripts/checks/arrivals_check.mjs` checks that 95% of unrounded forecasts are within a minute in the three-bus simulation with lights and riders, and that a 90-second obstruction shifts the prediction at Torroja. Future obstructions and general traffic can cause larger errors.
- The rest of a taxi ride can be skipped (`skip` in `src/play/calls.js`, `skipRide` in `src/play/index.js`): the same stop and price, and the clock goes on by the metres left at 3.9 m/s. That is the average of eight whole rides, lights and queues included (`scripts/checks/calls_rides.mjs`). The picture comes back when the fronts within 30 m stand, after 6 s at most. Refused while the police are after the player.
- `src/player/transit.js`: on foot, press E or tap the action near an accessible boarding point to join the queue. Repeat to leave it. Once seated, E requests the next available stop; repeat to cancel. C changes between the aisle and the seat. The player uses the same seats and transfer animations as the other riders. A blocked exit carries the request forward. Trips are free. Saving during a trip records the boarding pavement; loading and rescue release the seat. Test with `node scripts/checks/transit_check.mjs` and `node scripts/checks/transit_city.mjs` (Estació to Pilats, keyboard and touch, intervening road simulated without rendering).
- `src/street/footways.js` uses the raised lawn, ivy and earth polygons of the pavement plans to adjust the two walking rows on Rambla Nova. It excludes remaining edges that intersect planting. At the kerb, the crowd checks the outline of parked cars before entering. A commuter can look for another crossing; if there is no route the pedestrian waits for the car to leave. `playground/paths.html?crossing=parked` lets you remove the car. Checks: `node scripts/checks/footways_check.mjs`, `node scripts/checks/paths_blocked_check.mjs`.
- Traffic lights: some 31 posts stand on the road as it is drawn outside the surveyed streets; the posts are measured, the kerbs there are not. No light has a phase of its own for turning.
- Driving: no glass flies, no wheel or bumper comes off, a car cannot be mended (one left some 170 m behind is whole again). A driver knocked out of the traffic does not get out. The arms of large traffic lights stop nobody. Grip, springs, gears and the height of the centre of gravity are guessed, the same rule for every model; the power of hybrids (both motors) is from memory.
- Moving cars can be taken when they stand or crawl: `docs/carjack.md`. Now and then two brush each other in a turn. The driven car knocks people down from 16 km/h; they lie a while and get up. The other cars push them aside.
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
| `seat_leon_3` | [cabin](https://commons.wikimedia.org/wiki/File:Seat-Leon-Style-Sonderausstattung_Leder-Schwarz-Grau.JPG) | Tristram | CC BY-SA 4.0 |
| `seat_leon_3` | [front seat and door](https://commons.wikimedia.org/wiki/File:Interior_SEAT_Le%C3%B3n.JPG) | Joseluismalaga | CC BY-SA 3.0 |
| `toyota_yaris_3` | [front](https://commons.wikimedia.org/wiki/File:2015_Toyota_Yaris_(NCP130R)_Ascent_5-door_hatchback_(2015-07-14)_01.jpg) | OSX | Public domain |
| `toyota_yaris_3` | [rear](https://commons.wikimedia.org/wiki/File:2015_Toyota_Yaris_(NCP130R)_Ascent_5-door_hatchback_(2015-07-14)_02.jpg) | OSX | Public domain |
| `toyota_yaris_3` | [side](https://commons.wikimedia.org/wiki/File:Toyota_Yaris_1.33_Dual_VVT-i_Trend_(XP130)_%E2%80%93_Seitenansicht,_3._M%C3%A4rz_2013,_Ratingen.jpg) | M 93 | CC BY-SA 3.0 de |
| `volkswagen_golf_7` | [front](https://commons.wikimedia.org/wiki/File:0_Volkswagen_Golf_VII_1.jpg) | Benespit | CC BY-SA 4.0 |
| `volkswagen_golf_7` | [rear](https://commons.wikimedia.org/wiki/File:0_Volkswagen_Golf_VII_2.jpg) | Benespit | CC BY-SA 4.0 |
| `volkswagen_golf_7` | [side](https://commons.wikimedia.org/wiki/File:Wuppertal,_Rottscheidter_Str._77,_goldfarbener_Golf_VII,_Seitenansicht.jpg) | Im Fokus | CC BY-SA 4.0 |

## Photographs read for the trains
From Wikimedia Commons; only shapes and colours were read from them.

| train | author | licence |
|---|---|---|
| [Tarragona train station.01](https://commons.wikimedia.org/wiki/File:Tarragona_train_station.01.jpg) | Nenea hartia | CC BY-SA 4.0 |
| [Tarragona train station.02](https://commons.wikimedia.org/wiki/File:Tarragona_train_station.02.jpg) | Nenea hartia | CC BY-SA 4.0 |
| [Tarragona train station.03](https://commons.wikimedia.org/wiki/File:Tarragona_train_station.03.jpg) | Nenea hartia | CC BY-SA 4.0 |
| [Tarragona train station.04](https://commons.wikimedia.org/wiki/File:Tarragona_train_station.04.jpg) | Nenea hartia | CC BY-SA 4.0 |
| [Tarragona train station.05](https://commons.wikimedia.org/wiki/File:Tarragona_train_station.05.jpg) | Nenea hartia | CC BY-SA 4.0 |
| [Estación de Tarragona - vías](https://commons.wikimedia.org/wiki/File:Estación_de_Tarragona_-_vías.jpg) | Nicolas Vigier | CC0 |
| [Tarragona - Estación](https://commons.wikimedia.org/wiki/File:Tarragona_-_Estación.jpg) | Zarateman | CC0 |
| [Tarragona station overview](https://commons.wikimedia.org/wiki/File:Tarragona_station_overview.jpg) | Smiley.toerist | CC BY-SA 3.0 |
| [Tarragona, pohled na nádraží a přístav](https://commons.wikimedia.org/wiki/File:Tarragona,_pohled_na_nádraží_a_přístav.jpg) | see its page | CC BY-SA 4.0 |
| [Estació Reus 02 2020](https://commons.wikimedia.org/wiki/File:Estació_Reus_02_2020.jpg) | 9pm | CC BY-SA 4.0 |
| [253.045 Samper de Calanda (5210396813)](https://commons.wikimedia.org/wiki/File:253.045_Samper_de_Calanda_%285210396813%29.jpg) | eldelinux from Cataluña, España | CC BY 2.0 |
| [253.045 Faió (4677255809)](https://commons.wikimedia.org/wiki/File:253.045_Faió_%284677255809%29.jpg) | eldelinux from Cataluña, España | CC BY 2.0 |
| [253.009 Torredembarra (5220654060)](https://commons.wikimedia.org/wiki/File:253.009_Torredembarra_%285220654060%29.jpg) | eldelinux from Cataluña, España | CC BY 2.0 |
| [253 026-9, Spain, Tarragona, Tarragona - Torredembarra stretch (Trainpix 200227)](https://commons.wikimedia.org/wiki/File:253_026-9,_Spain,_Tarragona,_Tarragona_-_Torredembarra_stretch_%28Trainpix_200227%29.jpg) | Diesellokophren | CC0 |
| [253.034 La Pobla de Massaluca-Faió (4590896965)](https://commons.wikimedia.org/wiki/File:253.034_La_Pobla_de_Massaluca-Faió_%284590896965%29.jpg) | eldelinux from Cataluña, España | CC BY 2.0 |
| [253.025 Flix (4763074621)](https://commons.wikimedia.org/wiki/File:253.025_Flix_%284763074621%29.jpg) | eldelinux from Cataluña, España | CC BY 2.0 |
| [447 at Mollet](https://commons.wikimedia.org/wiki/File:447_Renfe_-_Mollet-Sta_Rosa_-_2013-12-31_-_JTCurses.jpg) | JT Curses | CC BY-SA 4.0 |
| [447 at Malgrat de Mar](https://commons.wikimedia.org/wiki/File:Rodalies_tren_malgrat_de_mar_RENFE_Class_447.JPG) | Peter elektro | CC BY-SA 3.0 |
