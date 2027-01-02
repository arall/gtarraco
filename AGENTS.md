# Working on this project

A browser 3D model of the real Tarragona, ridden through by bike. The aim is the most faithful city possible: someone who
knows a street must recognise each house, also from close up. Quality comes before speed.

The town is the scene of a game: all of it is made for real time, to the budgets and rules of `docs/game_standards.md`.

The people on the project speak Spanish; answer them in Spanish, briefly. Code, comments and docs are in English. What the player reads is in Catalan (the
default), Spanish and English: add every text to `src/ui/i18n.js`, or `src/ui/jokes.js`, in all three. Names of streets, squares and cars are not translated.

Issues, labels and pull requests: [CONTRIBUTING.md](CONTRIBUTING.md). Read it before you take or write an issue.

## Rules
1. **No photograph enters this repository**, nor anything that shows one: plates, panoramas, facades, checks beside a photograph. They stay on your own disk in
   `local/`, which git leaves out. `scripts/checks/check_open.py` looks before every commit and in GitHub Actions; do not go round it. How to get them: `docs/data.md`.
2. **Photographs are read, never pasted.** Fronts are geometry and procedural materials. A few old buildings of note still wear a photo; do not add more.
3. **What the photographs show counts.** Do not make up what can be seen; say in the `note` what was guessed.
4. **Do not rerun `scripts/houses/split_blocks.py`.** Everything outside the zones is named by its place in the list it writes.
5. **Out of scope for now:** hands and bike. Walking, cars and people are being built: `docs/street_life.md`.
6. **Google Street View only to settle a doubt.** First our own photographs: other panoramas, Catastro, orthophoto, LiDAR. If they are missing, blocked or leave a doubt, look at that wall in
   Street View (key `G`) to tell what is there: openings, colours, signs. Look only: no downloads, no copies in the repository, no textures, no whole streets described from it. Measure in our own sources
   wherever they show the wall; what could not be measured there is a guess, and the `note` says so. Mind the date of the picture. Google's terms restrict making content from its imagery: keep this rare.
   Bing and Google's 3D tiles are not used. Notes (key `N`, `local/notes/`) are read and then checked in our own photographs.
7. Building must be deterministic: `f.dice(...)` or `random(seed)`, never `Math.random`.
8. Do not delete or overwrite work you did not make; several agents and people work at once.
9. Commit messages carry no "Co-Authored-By" or "Generated with" lines for AI tools.
10. If `local/dev.md` exists, read it: what only this developer has (machines, tools, accounts). It is not in git; name nothing of it in what is committed.
11. **Made for real time.** New work keeps to `docs/game_standards.md`: its budgets, geometry only where its rule allows, nothing built that is never seen. Show what `asset_budgets.mjs` and `scene_census.mjs` say before and after.

## Concurrent work
Use `python3 scripts/agents.py` from the root with these commands. Worktrees share the registry on this machine.
Use a distinct session per agent. If the tool cannot detect your session, prefix every command (including job scripts) with the same unique `AGENT_ID`.
1. Run `status`, then `start "short task"`. Check existing changes with `git status`.
2. Before editing, `claim path ...` including generated outputs you will change. For a house or batch also claim `house:ID` or `batch:NAME` (separate labels). On conflict, stop and `send ID "message"` or work elsewhere. Claims are advisory.
3. Check `status` every 20 minutes and after long jobs. It shows messages and renews claims; `inbox` clears messages after reading. After an hour idle, register and claim again if missing. Use `broadcast "message"` for everyone and `resources` for the job queue.
4. `release path ...` as you go and `done` before handing back control.

## Where things are
| | |
|---|---|
| `src/main.js` | puts the scene together, in an order that matters, and draws each frame |
| `src/player/` | the player: `state.js` (what its modules share, `my`), `placing.js` (on and off things, flying, jumps), `moving.js`, `camera.js`, `controls.js` (keys, mouse), `touch.js` (fingers), `places.js`; the screen is `src/ui/hud.js`, the main menu `src/ui/title.js`, what each key does `src/ui/keys.js`; how it looks `src/ui/screen.css`, what comes and goes `brief.js`, the menu `menu.css` with the town as a map behind it `atlas.js`, the small map `radar.js`, the way to a place `route.js`, signs `icons.js` |
| `src/city/`, `src/engine/`, `src/ui/` | the town by rule and its ground; speed, picture and tools; words, map, loading and notes |
| `src/yards/` | fences, gates and walls of single yards, one a file |
| `src/landmarks/index.js`, `src/landmarks/placed.js` | the lists of the landmarks: those that need nothing but the plan and the ground; those with plans, materials or terrain of their own |
| `public/city/ground/` | the surveyed pavings, one a street, listed in `src/city/pavings.json`; those of `balco`, `ferrers`, `palmeres` and `prim` lie in `public/city/` with the rest of their landmark |
| `playground/` | pages to try one part of the game by hand, without the town, made of its own modules: `driving.html`, a course for the cars; `garage.html`, each model with its data, its horn and what it does by the physics; `ragdoll.html`, people who fall (`src/street/ragdoll.js`; in the game those who are run over); `traffic.html`, the traffic of the town from above, with sirens, chases and what each driver thinks; `wanted.html`, how one comes to be wanted and is forgotten, with the times and distances to change (`town.js` is the town of both); `paths.html`, where people and police go; the police find their way round walls by `src/street/ways.js` and along the pavements to places far from the road by `src/street/afoot.js`; the first is there also beside Recast, which the game does not use; `sounds.html`. Only with `npm run dev`; not published |
| `src/ui/i18n.js`, `src/ui/jokes.js` | the words of the screen and of the loading, in three languages |
| `src/city/buildings.js`, `src/city/roofs.js`, `src/city/terraces.js` | bodies, tiled roofs and flat roofs of the houses |
| `src/engine/lean.js` | less memory on telephones: smaller pictures, nothing kept twice once the card has it |
| `scripts/engine/pack_models.mjs`, `src/engine/packed_model.js`, `src/engine/tighten.js` | meshopt: every build packs the baked models, the game opens them; geometry made in the game keeps equal points once: `docs/loading.md` |
| `src/engine/zone.js` | `?at=`: only what is near one spot, for work on it |
| `src/engine/sight.js`, `src/engine/shade.js`, `src/fronts/worker.js` | speed: skips what houses hide, redraws shadows only when needed, builds near fronts in a worker |
| `src/engine/drawlist.js` | speed: lends three.js a short list of what `sight.js` sees while it draws, in place of the whole scene; put things in and out with `add` and `remove`, never by hand in `children` |
| `src/engine/debug.js` | keys `P` and `X`, `?debug`: frames, memory, load by kind of thing, mesh and X-ray views; a new root of the scene is given its kind in `debugging()` of `main.js` |
| `src/fronts/` | houses described one by one: `core.js` (frame, primitives, walls), `openings.js`, `ground.js`, `trims.js`, `materials.js`, `street.js` (near and far versions), `fade.js` (one gives way to the other dot by dot) |
| `src/city/relief.js` | fronts made by rule for the rest of the centre |
| `src/city/facades.js` | the oldest system, photographs on walls; also loads the data of `local/` |
| `src/city/ground_kinds.js`, `scripts/city/ground_kinds.py`, `public/city/ground_kinds.png` | what the ground is at any place: carriageway, pavement, green, crossing...; the ways of the walkers come from it: `docs/ground.md` |
| `src/city/paving.js` | real paving of the surveyed stretches; `src/city/ground.js` is the terrain elsewhere |
| `src/street/traffic.js`, `src/street/roam.js`, `scripts/checks/traffic_check.mjs` | cars on the lanes: overtaking, right of way, sirens, fear; cars that leave the lanes, over the pavement or in a chase; a check of all of it without the game |
| `src/street/`, `public/cars/`, `public/people/` | the player on foot, cars, people, and how often each is seen: `docs/street_life.md` |
| `src/street/human.js`, `src/street/folk.js`, `scripts/street/humans.py`, `scripts/street/folk.py`, `public/people/humans/`, `public/people/folk/` | people with real bodies: those with a name and the player; the crowd in one draw: `docs/humans.md` |
| `scripts/street/car_models/`, `src/street/fine.js`, `public/cars/fine/` | cars modelled from photographs, with a cabin: `docs/modelled_cars.md` |
| `src/play/carjack.js`, `src/street/door.js`, `src/street/scuffle.js` | taking a car from its driver, the door that opens, the poses: `docs/carjack.md` |
| `src/play/`, `public/missions/`, `public/characters/`, `scripts/street/voices.py` | missions, characters with a name, shops, money, health, work, police, home, menu, saved games, insides: `docs/missions.md`; the police, what brings them and who comes: `docs/police.md` |
| `public/radio/`, `src/play/dispatch.js`, `src/audio/radio.js`, `scripts/street/radio.py`, `playground/radio.html` | the police radio: what is said and when, how it sounds, sentences, recordings and how each was made, what is missing: `docs/radio.md` |
| `src/city/railway.js`, `src/city/catenary.js`, `src/landmarks/station.js`, `src/street/trains.js`, `rolling.js`, `timetable.js`, `scripts/street/railway.py`, `scripts/street/timetable.mjs` | tracks, bridges, masts and wires, the station, the trains, their shapes, their timetable: `docs/street_life.md` |
| `public/city/signs.json`, `scripts/city/signs_*.py`, `src/city/stands.js`, `src/city/sheets.js` | the traffic signs, read street by street: `docs/signs.md` |
| `src/city/marks.js` | the dark ground beneath street furniture; that of cars and people, which move, is `src/street/contact.js` |
| `src/street/birds.js`, `src/street/bird_shapes.js`, `src/city/litter.js` | pigeons and gulls, where they live and what frightens them; fallen leaves and bits of paper, both invented |
| `src/audio/echo.js`, `murmur.js`, `steps.js`, `hum.js` | the sound of the street: echo by how narrow it is, people talking, the player's footsteps, air conditioners |
| `src/city/wind.js` | the wind, one for trees, plants, washing, flags and awnings; cloth of a front goes through `Front.cloth` in `src/fronts/core.js`, which says how far each corner gives |
| `src/city/trees.js`, `src/city/furniture.js`, `src/city/pieces.js`, `src/city/seu.js` | trees, street furniture, its models and which stands where, the porch of Pla de la Seu |
| `src/landmarks/cathedral*.js`, `scripts/landmarks/cathedral_figures.mjs` | the cathedral (kit, front, body), its great steps and trees; bakes its statues into `public/city/cathedral.bin` |
| `src/landmarks/circus_head.js`, `circus_stands.js`, `museum.js`, `scripts/ground/circus_ground.py` | head of the Roman circus, Torre de les Monges, Torre del Pretori, the museum and the mural (`museum.js`), the north stands in Trinquet Vell and Sedassos (`circus_stands.js`), and the ground cut open for them |
| `src/landmarks/figure.js`, `src/landmarks/monuments.js`, `scripts/landmarks/monuments.mjs` | statues from joints; Els Despullats, the Castellers, the Font del Centenari, the Roman column, the ways down to the car park; bakes the figures into `public/city/monuments.bin`. Els Despullats are built in Blender by `scripts/landmarks/despullats_blender.py`, with `public/city/despullats_n.webp` for their finest relief |
| `src/landmarks/prim.js`, `scripts/ground/prim_ground.py` | Plaça del General Prim: steps of the church, walls of the forecourt, island, fountain; run the script after `unio_ground.py` |
| `src/landmarks/palmeres.js`, `scripts/landmarks/palmeres.py` | the edges of the Passeig de les Palmeres: steps, walls, hedge, stairs to the gardens, forecourt of the Hotel Imperial Tarraco; run the script after `balco.py` |
| `src/landmarks/balco.js`, `roger.js`, `palms.js`, `seafront.js`, `cover.js`, `scripts/landmarks/balco.py`, `scripts/landmarks/roger.mjs` | the Balcó, Roger de Llúria, the Passeig de les Palmeres and what is seen from there (railway, station, beach, marina, harbour); `palms.js` has palms for any place, `cover.js` measured ground with a picture of its surfaces; bakes the bronze into `public/city/roger.bin` |
| `local/fronts/<wall>.json`, `local/houses/<house>.json` | the descriptions: the main work of the project |
| `local/zones.json`, `local/batches.json` | zones worked house by house; how they were shared out |
| `scripts/` | data and checking tools, called from the root; each file begins with what it does and how to call it |
| `scripts/panos/` | the panoramas: which sees what (`views.py`), download, masks. Scripts of other folders that import from here put it on `sys.path` first |
| `scripts/ground/` | one `<street>_ground.py` a survey, what they share (`ground_plan.py`), levels, courts |
| `scripts/houses/` | parcels, plates, measuring, checking and bundling of the described houses, roofs |
| `scripts/city/` | base of the town, furniture, traffic lights, shops, surfaces |
| `scripts/landmarks/` | ground and statues of the landmarks |
| `scripts/street/` | lanes, parked cars, trains, people, voices, sounds |
| `scripts/checks/` | checks of the running game and of what is shared, the stable game, pictures of cars and of the cover |
| `docs/game_ready.md` | the plan to make the town fit for a game: budgets, levelled streets, nothing hidden in the ground, flat detail drawn; its phases and which are done |

Coordinates are metres: x east, z south, y up; `x = E - 353450`, `z = 4553150 - N` (UTM 31N, ETRS89).
Heights of houses are metres above `public/city/ground_houses.bin`, the terrain they were measured on. Streets are drawn from `ground.bin`. Both change only together, through
`scripts/ground/lidar_levels.py`, which gives streets their true level and lets the houses follow: `docs/ground.md`, Levels. Never write `ground_houses.bin` in any other way.
A house is `c<first 14 characters of its Catastro reference>`; a wall is `<house>_<edge>`, seen from the street with x from the left.

## Skills
The steps of each kind of work, in order, are in `.claude/skills/<name>/SKILL.md`. Claude Code and OpenCode find them by themselves; with any other tool read the file and follow it.
`new-zone` (choose a street, plates, batches), `describe-house`, `review-house` (by someone else than the author), `survey-ground`,
[`refine-landmark`](.claude/skills/refine-landmark/SKILL.md) ([landmark brief](docs/landmark_brief.md)),
[`model-car`](.claude/skills/model-car/SKILL.md) (a car of the catalogue with its cabin, from photographs: [modelled cars](docs/modelled_cars.md)), `submit-work` (checks and pull request).
They only give the order; the method stays in `docs/`. When it changes, change the doc, and the skill only if the order changes.

## Describing houses
Read `docs/houses.md` (method and what a house must pass) and `docs/fronts.md` (vocabulary). `docs/house_brief.md` is the brief to give
to an agent together with the name of a batch. The loop is: read the plates, write the JSON, `house_check.mjs`, correct,
then someone else reviews into `local/reviews/`. Solve heights with `true_at.py` before writing any: this saved whole rounds.

**What is open:** `mapa.html` in the running game shows every street as done, begun or not begun, with its share; `scripts/houses/street_map.py` works it out from
`local/reviews/` and the surveyed pavings (register standalone surveys in `src/city/pavings.json`). The README lists the ways to help.

**A new zone**
1. Agree on who takes it. Add its polygon to `local/zones.json` under a new name; do not touch the polygons that exist.
2. `python3 scripts/houses/parcels.py`: one piece a house. Look for walls that are missing or doubled.
   Then `python3 scripts/houses/unseen_walls.py` for fronts it did not count, and corrections in `local/plan_fixes.json` (see the head of `parcels.py`).
3. `python3 scripts/houses/house_plates.py <zone>`: downloads the panoramas and makes the plates (about half an hour for the first 114 walls).
4. Share out the houses in `local/batches.json`, 15 to 18 walls an agent, neighbours together.
5. Describe, review, correct; then the paving of the street (`docs/ground.md`) and its traffic signs (`docs/signs.md`).

Plates and originals stay on your disk: commit only the zone, `local/plates/houses.json`, the descriptions and the reviews.

## Showing what changed
When you show a person a comparison or an improvement, also a trial, make a page for it and give its address; pictures in the chat alone are not enough.
Write a small JSON and run `python3 scripts/checks/compare_page.py SPEC.json` (its head says what goes in): it writes `local/compare/<name>/index.html`. It holds:
1. **The real thing**: our photographs, panoramas, Catastro, orthophoto. Of Google and Bing only a link, for their terms forbid copies (rule 6). If there is none, say so.
2. **Before**: one or more pictures of the game as it was. Take them before you change anything.
3. **Now**: the same views, with the same spot, lens and light. Show the faults that are left too.
4. **Figures**, where they help to decide: fps, triangles, weight, memory; and what the work took: model, tokens, time. Only what was measured; write "sin medir" for the rest.

The page is in Spanish and stays in `local/`: it shows photographs, so it is never committed (rule 1).

## Checking
The keys `F`, `G`, `N`, `P`, `X`, `1` to `8` and jumps over the map work only with the tools on: `Esc`, options, or `?tools` in the address.
While you work on one spot open `http://localhost:5199/?plaza&at=<spot>`: it starts there and builds only 180 m round it (`&r=` for more), much quicker than the town.
A spot is `x,z`, `x,z,tx,tz`, a house, a street or a name of the map (`at=estacio`): `src/engine/zone.js`. Judge speed, far views and what is finished in the whole town.
```sh
npm run dev                                   # port 5199, the scripts count on it; one server is enough for all
npm run fronts                                # gathers and checks the descriptions; also runs before dev
node scripts/houses/house_check.mjs <house> ...      # photograph beside the game, same spot and lens -> local/checks/
node scripts/houses/front_shot.mjs <wall>            # one wall alone
python3 scripts/houses/hidden_doors.py [house ...]   # do bodies of a house cover its own doors and windows?
node scripts/houses/missing_letters.mjs              # goes past every described wall in the whole game: does every sign have its letters?
npm run checks                                # every check without a browser, side by side, half a minute; `npm run checks -- bike skids` only some; also on each pull request
node scripts/checks/play_basics_check.mjs OUTDIR     # bars, clock, bank, shops, bag, map, saved games, hospital
node scripts/checks/title_check.mjs OUTDIR          # main menu, flight down, Escape, new game
node scripts/checks/screen_check.mjs OUTDIR         # what is on the screen, hints, touch controls, on a telephone too
node scripts/checks/details_check.mjs [OUTDIR]       # X and the panel, fps in the options, the tick of a choice in the menus
node scripts/checks/street_sound_check.mjs [OUTDIR]  # echo, murmur, footsteps, air conditioners; recordings to listen to
node scripts/checks/play_systems_check.mjs OUTDIR    # work, police, workshop, home, skills
node scripts/checks/wanted_check.mjs OUTDIR         # the call of a witness, what the police know of him, the place that stays watched
node scripts/checks/cards_check.mjs [OUTDIR]        # the cards of the neighbours
node scripts/checks/forces_check.mjs OUTDIR          # which police comes at how many stars, closed street, helicopter
node scripts/checks/signs_check.mjs OUTDIR x z radius # traffic signs round a place: a picture each, and which are hidden
node scripts/checks/gaps_city.mjs                    # walks into every wall of every building: where does one end up under a roof?
node scripts/checks/radio_check.mjs                  # what the police radio says in every situation of a chase
node scripts/checks/radio_rare_check.mjs OUTDIR      # the same on wheels, with a closed street and the helicopter; the subtitles
node scripts/checks/modelled_car_check.mjs OUTDIR NAME  # a modelled car parked, driven, its cabin, door and dents
node scripts/checks/drive_check.mjs                  # how the driven car behaves, without the game: seconds
node scripts/checks/car_sound.mjs OUT.wav            # how a drive sounds, as a file to listen to
node scripts/checks/ride_check.mjs                   # rides the main streets: fps, worst frames with their place, draws and triangles; quiet machine for the fps
node scripts/checks/scene_census.mjs OUT.json [BEFORE.json]   # triangles and draws by kind at fixed spots, hidden ground; what grew. Any machine
node scripts/checks/asset_budgets.mjs                # triangles of every model against budgets.json, no browser: half a minute
node scripts/checks/ride_pairs.mjs OUTDIR before=DIR after=DIR   # two builds on the same ride, frame by frame, in turns; holds or records the clock of the card
scripts/checks/stable_game.sh                        # after a commit: a second game on 5198 that house_check takes, safe from half edited files in src/
python3 scripts/ground/level_check.py <paving> ...   # is the ground of a street even and true, and its doors and houses right? after every survey
python3 scripts/houses/street_map.py                 # how much is done: the numbers behind mapa.html
npm run build                                 # must pass; into dist/, with the houses
```
The two shot scripts need Chrome; set `CHROME` to its path when not on a Mac. Always look at the pictures: numbers do not show a wrong house.
Aim for 60 fps, and keep to the budgets of `docs/game_standards.md`.

## Git
- One branch and one pull request a zone or subject. Pull before starting; descriptions are one file a wall, so conflicts are rare.
- `local/fronts.json`, `local/fronts_index.json` and `local/front_tiles/` are generated and not in git. After pulling, `npm run fronts` and reload.
- `local/city.json` is generated by `parcels.py`: on a conflict join `zones.json` and run it again, never merge by hand.
- When something about the method changes, change the doc in the same commit.

## Known faults
- Outside the zones the fronts follow rules, and the old panorama reading there still lacks the 1.1 degree turn (`TURN` in `scripts/panos/views.py`).
- Roofs come from the aerial LiDAR (`src/city/measured.js`); glass roofs, plants on terraces and very broken roofs come out rough, and houses with `bodies` do not use it.
- Wanted by several reviews and not built yet: curved fins, slanting walls.
- One blank dark wall stands in Carrer d'en Ventallols.
- Riding still has frames of 60-100 ms: paving laid all at once when one comes near it, and the collector of the browser clearing memory. The published game has no facade photographs, so these are not the cause there.
