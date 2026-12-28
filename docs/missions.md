# Missions, characters, places and money

New content is data, not code. `python3 scripts/checks/check_missions.py` says what is missing; `npm run build` runs it first.

| file | what it holds |
|---|---|
| `public/missions/index.json` | the missions, in the order in which they are offered |
| `public/missions/<name>/mission.json` | title, steps and scenes, with the text of every line in Catalan, Spanish and English |
| `public/missions/<name>/<scene>.mp3`, `<scene>.ai.json` | the voices of a scene in Catalan; how they were made and when each line begins |
| `public/characters/<name>.json` | somebody with a name: `body` (`public/people/humans/`), age, voice |
| `public/items.json` | things: name, price, `at` the kinds of places that sell them, `here` when they are had at the counter, `effects` on the bars of the player |
| `public/city/places.json` | shops and services by kind; made by `scripts/city/places.py` from OpenStreetMap. Do not edit it |
| `public/city/places_own.json` | places and corrections by hand; `door` is where one stands to go in |
| `src/play/` | `index.js` steps, scenes, shops, screen; `rooms.js` and `boada.js` insides, built with `kit.js`; `cast.js` actors; `state.js` what is kept in the browser; `menu.js` the menu and the counters; `options.js` what the player chose; `jobs.js` work; `police.js` stars and chases; `extras.js` people with a part among those of the street |

## A new mission
1. Copy `public/missions/pa_boada/`, change `mission.json`, add its name to `index.json`.
2. Steps: `go` (a place, maybe a `scene`), `buy` (`kinds` of places, `items`), `bring` (an `item` to a place; `wrong` says what happens with another one). `give`: `cash`, `eat`.
3. Lines: `who` speaks, `shot` is a view of the room (`shots` in `rooms.js`), `act` shows a thing of the room, `fade` goes through black first. Characters say *tu* to the player.
   `"after": ["<name>"]` beside `title` keeps a mission shut until those are done. Several may be open at once: the player picks one in the menu or on the map.
4. It can be played at once with subtitles only. Voices: `python3 scripts/street/voices.py <name>`, then `python3 scripts/street/lips.py <name>` for the lips; only lines that changed are spoken again. `"take": 2` gives another reading.
5. `?play=new` begins from nothing. `node scripts/checks/mission_check.mjs <folder>` plays the mission of Casa Boada through.

## The player
- **Health** (`State.hurt`, `heal`): knocks in a car or on the bike, cars and trains that run into one. It comes back by itself up to half, the rest with food, a first-aid kit or at a hospital. At nothing one wakes at the nearest hospital the next morning, 60 € poorer, or less if there is less.
- **Clock**: the one of the station and the trains (`src/street/timetable.js`), four times as fast as ours. It has no night: after 23:40 comes 5:20 of the next day. The light does not follow it yet.
- **Money**: shops take cash first, then the card. Every bank of the map has a cash machine.
- **Places**: a kind of place opens when something in `items.json` is sold there. Only supermarkets have a room; the others are a window.
- **Cars** (`condition` in `main.js`): each knock adds its speed; at 120 m/s in all the engine stops. A car that is left with dents keeps them until it is far away.
- **Saved games**: the game that goes on is written every 10 s and when a window shuts; three slots by hand. Kept: money, bag, bars, day and hour, missions, mark, place. Also kept: cars at home, skills, work done. Not kept: other cars, traffic, the police, the bike.
- Prices, harm and what food does are guessed. `node scripts/checks/play_basics_check.mjs <folder>` goes through all of it.

## Work, police, workshop, home
All rules and numbers are our own and guessed; no code or data of another game was used. `node scripts/checks/play_systems_check.mjs <folder>` goes through all of it.
- **Work** (`WORK` in `jobs.js`, key `T`): deliveries by bike or on foot from true bars, restaurants and bakeries to the door of a house; passengers and injured people in any car. Against the clock; what comes one after the other pays more, knocks cost. Flying or jumping over the map ends it.
- **Police** (`police.js`): `WRONG` says how many points a deed gives, `STARS` how many make a star. Car thefts, crashes and broken things count only when somebody is near enough to see. Cars take the shortest way along the lanes (`chase` in `src/street/traffic.js`), others make way, the crew gets out and runs. They go to where one was last seen, then search wider; unseen for a while, a star goes. Caught: 40 € a star, and out of the police station the next morning.
- **Who comes** (`forces.js`, `COME`): one star the Guàrdia Urbana, two the Mossos d'Esquadra with them, three more Mossos and a closed street ahead of who drives (`ahead`, `shut` in `police.js`), four the ARRO in a van with four agents, five the GEI and a helicopter (`helicopter.js`) that sees over the houses but not through them. The order is a rule of the game: in truth each force has its own duties. Policia Nacional, Guàrdia Civil and army do not come. `node scripts/checks/forces_check.mjs <folder>` goes through it; `cars.html?cars=mossos_ateca,arro_sprinter` and `people.html?police=gut,mossos,arro,gei` show them alone.
- **Mossos d'Esquadra**: SEAT Ateca of 2020 and Mercedes-Benz Sprinter of 2021 (`service.json`, `livery.js`), uniform of 2023 (`mosso` in `folk.js`). Read, never pasted, from the Generalitat on its [patrol cars](https://mossos.gencat.cat/ca/detalls/Noticia/presentacio_nousvehicles), [vans](https://mossos.gencat.cat/ca/detalls/Noticia/nous_vehicles_ordre_public) and [uniform](https://govern.cat/salapremsa/notes-premsa/479322/els-mossos-d-esquadra-canvien-l-uniforme-despres-de-gairebe-40-anys), and from pictures of Wikimedia Commons (Seat Ateca dels Mossos 03, H135 T3 Helionix OE-XFF, BRIMO-Mossos d'Esquadra). Guessed: measures and weights, the number on the roof of the Ateca, everything about cars and dress of the GEI, and the sound of the helicopter (`src/audio/rotor.js`).
- **Guàrdia Urbana**: the cars are the Ford Kuga of 2023 and the Toyota Corolla estate of 2025 (`public/cars/service.json`, painted by `src/street/livery.js`), the uniform is that of 2023 (`uniformed` in `src/street/folk.js`), the siren is worked out in `src/audio/siren.js`. Read, never pasted, from:
  [annex of the contract 2025/249-G626](https://contractaciopublica.cat/portal-api/descarrega-document/301204052/0CB11C88F94FC5DAD8F5589BAA48D2EB), [Zago](https://zago-automotive.com/noticias/nuevos-vehiculos-para-la-unidad-de-transito-y-transportes), the town on its [cars](https://www.tarragona.cat/seguretat/noticies/noticies-2025/la-guardia-urbana-de-tarragona-incorpora-dos-vehicles) and [uniform](https://www.tarragona.cat/seguretat/noticies/noticies-2023/la-guardia-urbana-de-tarragona-llueix-nou-uniforme);
  tones: [sheet of Federal Signal Vama](https://xigxhxfbbzhbvyeuxwyz.functions.supabase.co/syscom-doc-proxy?idx=2&pid=29380), who [say they equipped the cars of 2023](https://www.fedsigvama.com/es/policia/el-ayuntamiento-de-tarragona-entrega-dos-nuevos-vehiculos-a-la-guardia-urbana). Guessed: measures and weights of the cars, how many agents wear the cap, one of two numbers on the roof (F406 is read, F411 is not). Marks and emblem are drawn in a simpler form.
- **Workshops** (`garage`, `shop=car_repair` in OpenStreetMap): by car, key `Q`. Mending costs by the knocks. Another colour while nobody looks makes the police forget.
- **Home** (`home` in `places_own.json`): made up, a house of Rambla Nova. A bed (heals, saves, moves the clock) and room for three cars.
- **Skills** (`LEARN` in `state.js`): running gives breath, cycling stronger legs, driving a little more grip.

## What is made with AI
Beside every sound lies `<scene>.ai.json` with provider, model, id, settings and prompt of each voice, seed and date. The voices were designed from a text; the id works for others only when
its owner shares the voice, else make one again from `prompt`. Keys stay out of the repository: `ELEVENLABS_API_KEY` or `~/.config/elevenlabs/key`.
No voice of a real person is cloned without written leave of that person, or of the family.

## Casa Boada
A tribute to Eduard Boada i Pascual (1942-2024), who ran the bar at Carrer Rovira i Virgili, 23. The dialogue is fiction and the voice is invented. If his family wants something changed or taken out, that is done.
- Read: he shut when the bread was gone; orders written on a pad; one table; classical music; the loaf on the wall marked "La mida"; the sign about the smaller sandwich
  ([Tarragona Experience](https://www.tarragonaexperience.com/2013/10/28/eduard-boada-propietari-del-bar-boada-menjar-de-pressa-es-una-malaltia/),
  [Reus Digital](https://reusdigital.cat/noticies/el-camp/un-vespre-amb-eduard-boada-pascual), [El món mariatxi](https://mariatxades.wordpress.com/2010/03/31/can-boada/), [Viquipèdia](https://ca.wikipedia.org/wiki/Casa_Boada)).
- Photographs read, never pasted: [Diari de Tarragona](https://www.diaridetarragona.com/tarragona/195200/muere-eduard-boada-el-rey-del-bocata-de-tarragona-ng22355109.html), [Los placeres de Pepa](https://losplaceresdepepa.blogspot.com/2014/04/casa-boada-els-millors-entrepans-del-mon.html), [Commons](https://commons.wikimedia.org/wiki/Category:Casa_Boada).
- The way he talks (quick, "és a dir", "doncs", "esclar", "bueno"), the bread that ends with the day's target, the tortoise, "ni un crostó": [interview by TINET, 2010](https://www.youtube.com/watch?v=W3XxADsOOO0).
- The room, more: ["La mida del temps", TAC12, 2019](https://www.youtube.com/watch?v=cqJhnQtn_po); photographs on Flickr by [Malegrya](https://www.flickr.com/photos/malegrya/4706053527/), [Savior1980](https://www.flickr.com/photos/savior1980/4671894649/), [Lady Madonna](https://www.flickr.com/photos/lady-madonna/3517804015/), [aidaclicks](https://www.flickr.com/photos/aidaclicks/5121577460/), [Maronasc](https://www.flickr.com/photos/27684473@N07/3193534495/).
  Both films were transcribed to study rhythm and words; no sound of them was used to make a voice.
- Guessed: all measures of the room, where the table stands, the pictures on the walls. That he sent customers for bread was told to us; no source has it. He said *vostè* to everybody.

## Open
- Boada is a likeness by eye (`docs/humans.md`).
- The front of the house lacks its lattice door, the tiles "Casa Boada" and the window "Entrepans".
- Insides are seen, not walked in. Shops are as OpenStreetMap has them; some have closed.
- A bar for focus does not exist yet; food already names it. The armourer does nothing yet.
- The police do not ram, and nobody shoots. Their station (Carrer de l'Arquebisbe Josep Pont i Gol) lies some 300 m beyond the edge of the map, so one comes out of that of the Policia Nacional.
- The siren of the Guàrdia Urbana is made from the tones of the maker of their light bars; somebody who knows the real one found it the same by ear (December 2026). When it wails and when it yelps is guessed. There is no recording of it with a free licence.
