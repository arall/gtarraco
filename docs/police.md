# Police

What brings the police, who comes, and how one gets rid of them. All rules and numbers are our own and guessed; no code or data of another game was used.
The numbers here are those of the constants named beside them: who changes one changes both.

| | |
|---|---|
| `src/play/police.js` | points and stars, who is seen, cars and agents, the closed street, the arrest |
| `src/play/forces.js` | the forces (`FORCES`), who comes at how many stars (`COME`), helmets |
| `src/play/helicopter.js` | the helicopter: its shape, its flight, what it sees |
| `src/street/traffic.js`, `ways.js`, `afoot.js` | cars that chase along the lanes; agents round walls; agents along the pavements to places far from the road |
| `src/street/livery.js`, `folk.js`, `public/cars/service.json` | paint of the cars, uniforms, the cars themselves |
| `src/audio/siren.js`, `rotor.js` | siren and helicopter, both worked out, not recorded |

## What counts
Every deed gives points (`WRONG`), up to 12 (`MOST`).

| Deed | Points | When |
|---|---|---|
| `steal` | 1 | getting into a car not yet taken, seen from within 15 m |
| `carjack` | 1.6 | a driver is pulled out of his car ([`carjack.md`](carjack.md)); if nobody else saw it he calls himself, once he is up |
| `person` | 1.2 | somebody is run over; if nobody else saw it he calls himself, once he is up |
| `crash` | 0.07 for every m/s | the driven car strikes something at 5 m/s or more, once in 0.7 s at most, seen from within 35 m |
| `thing` | 0.4 | a lamp, a signal or the like is knocked down, seen from within 35 m |
| `police` | 2 | an agent is run over or one of their cars is pushed out of its lane; needs no witness |

A witness is somebody on foot who is not lying, or a car of the traffic, with no wall between. Without one a deed does not count, also when one has stars already. Nothing counts while flying, inside a building or during an arrest.

The same visibility check applies at short distances and to reports during a vehicle pursuit. A new report records the last position, heading and speed. Only police sight enables live pursuit. Sight is checked each frame during contact; once lost, the patrol takes a route to the last observation and checks for renewed contact every quarter second. `node scripts/checks/paths_routines_check.mjs` exercises a witness behind a wall, a visible witness, direct police contact and loss of sight.

**The call** (`CALL`): the police know nothing until somebody has told them. The nearest witness takes 1.5 to 3 s to get his telephone out and talks for 4 to 7 s; only then come points, stars and radio. Who walks stops and holds the telephone to his ear; who runs from what he saw calls as he runs.
Knocked down before he is through, he tells nobody, but another who sees the place may begin anew. What adds up to less than a star is not worth a call and fades. When the police see it themselves, or one of them is struck, it counts at once.

**What they know** (`known`): the car or the bike, and the person. A witness always tells the first; the person only when he saw him on foot from within 20 m, in a car from within 6 m, or getting into it. Whoever of the police sees him learns the rest.
They know him from afar by either. In a car they were not told of they know him from within 12 m (`RULES.CLOSE`), and only if the person is known. Whom they have before their eyes they do not lose by his changing cars.
While he does not fit what they know he is forgotten twice as fast, and those he passes do not report him.
Points below the first star fade, 0.02 a second. With a star they do not: only hiding takes them away.

## Who comes

| Stars | From points (`STARS`) | Cars sent (`COME`) | Besides |
|---|---|---|---|
| 1 | 1 | Guàrdia Urbana | |
| 2 | 2.4 | Mossos, Guàrdia Urbana | |
| 3 | 4.2 | 2 Mossos, Guàrdia Urbana | closed streets |
| 4 | 6.5 | ARRO, 2 Mossos | closed streets |
| 5 | 9.5 | 2 GEI, ARRO, Mossos | closed streets, helicopter |

| Force | Car | In one car | Run | Lights and siren |
|---|---|---|---|---|
| `gut` Guàrdia Urbana | Ford Kuga (5 of 7), Toyota Corolla (2 of 7) | 2 | normal | yes |
| `mossos` Mossos d'Esquadra | SEAT Ateca | 2 | +0.1 m/s | yes |
| `arro` public order unit of the Mossos | Mercedes-Benz Sprinter | 4, helmet with visor | normal | yes |
| `gei` special unit of the Mossos | dark unmarked SUV | 3, helmet and covered face | +0.5 m/s | no |

- A normal run is 4.3 m/s and 0.12 more for every star. At most 8 agents are on foot at once (`AGENTS`); cars come 4 s apart or more (`EVERY`).
- The first time a force comes, and when a street is closed, the screen says so (`force_*` in `src/ui/i18n.js`); for the Guàrdia Urbana it does not.
- Cars that are there already stay when the stars change; only what is missing is sent.
- When the player is seen walking slowly or standing, a patrol stopped for 6 s within 45 m outside a turn lets its crew out even in a queue (`STUCK`, `STAYS`).
- The order is a rule of the game: in truth each force has its own duties. Policia Nacional, Guàrdia Civil and army do not come.

**Closed street** (`BLOCK`): from three stars on, for who is seen and moves faster than 5 m/s in a car or on the bike. One or two Atecas stand across the street 80 to 190 m ahead, where he does not see them appear. Two agents a car get out when he is seen within 45 m.
It goes when the stars fall below three, when he is more than 260 m away, or after 75 s when he is over 60 m away and does not look. The next one comes 22 s later at the earliest.

**Helicopter**: at five stars. It turns 42 m about the place where one was last seen, 58 m up, and sees 150 m, but not through houses. Below five stars it flies off.

**Radio**: control room, patrols and helicopter tell each other what they see: [`radio.md`](radio.md).

**Siren**: of the nearest car with somebody still in it, heard within 65 m; it yelps instead of wailing within some 28 m.

## Being seen, hiding, being caught
- Cars, agents and a closed street see 75 m (`RULES.SIGHT`) where no wall is between. Nobody sees who is under the ground or flies.
- They go to where one was last seen, not to where one is, and search about it wider and wider.
- **A star goes** after 11 s and 2 more for every star unseen: 13 s at one star, 21 s at five (`RULES.HIDE`). This counts in full only once they are at that place; before, at a quarter, and not at all while an agent is on his way there. One star goes at a time.
- **When the last star goes** the place stays watched (`HOT`): 90 m and 30 more for every star there had been, for 45 s and 25 more for every star. One or two cars drive about there without a siren. Seen there by them, and known, one has all the stars again. Outside of it nothing happens.
- **All is forgotten** with an arrest, in hospital, after sleeping at home and when a game is loaded. A new colour at a workshop while nobody sees one does it only if they do not know the person. Nothing of it is saved.

| On the screen | |
|---|---|
| yellow telephone | somebody is calling |
| hollow stars | they know of it but have not seen one yet |
| white stars | they see one; flashing: they have lost one |
| red stars | over, but one is in the place they still watch |
| red car, bike or person | they know it; a car or bike is grey while one is not in or on it |
- **Caught**: an agent within 1.5 m (2.7 m of a car) while one is slower than 6 m/s on foot, or 2.5 m/s in a car or on the bike, for about half a second on foot and 1.1 s otherwise (`HOLDS`). It costs 40 € a star (`FINE` in `index.js`), and one comes out of the police station at 8 the next morning.

## What it was read from
- **Mossos d'Esquadra**: SEAT Ateca of 2020 and Mercedes-Benz Sprinter of 2021 (`service.json`, `livery.js`), uniform of 2023 (`mosso` in `folk.js`). Read, never pasted, from the Generalitat on its [patrol cars](https://mossos.gencat.cat/ca/detalls/Noticia/presentacio_nousvehicles), [vans](https://mossos.gencat.cat/ca/detalls/Noticia/nous_vehicles_ordre_public) and [uniform](https://govern.cat/salapremsa/notes-premsa/479322/els-mossos-d-esquadra-canvien-l-uniforme-despres-de-gairebe-40-anys), and from pictures of Wikimedia Commons (Seat Ateca dels Mossos 03, H135 T3 Helionix OE-XFF, BRIMO-Mossos d'Esquadra). Guessed: measures and weights, the number on the roof of the Ateca, everything about cars and dress of the GEI, and the sound of the helicopter (`src/audio/rotor.js`).
- **Guàrdia Urbana**: the cars are the Ford Kuga of 2023 and the Toyota Corolla estate of 2025 (`public/cars/service.json`, painted by `src/street/livery.js`), the uniform is that of 2023 (`uniformed` in `src/street/folk.js`), the siren is worked out in `src/audio/siren.js`. Read, never pasted, from:
  [annex of the contract 2025/249-G626](https://contractaciopublica.cat/portal-api/descarrega-document/301204052/0CB11C88F94FC5DAD8F5589BAA48D2EB), [Zago](https://zago-automotive.com/noticias/nuevos-vehiculos-para-la-unidad-de-transito-y-transportes), the town on its [cars](https://www.tarragona.cat/seguretat/noticies/noticies-2025/la-guardia-urbana-de-tarragona-incorpora-dos-vehicles) and [uniform](https://www.tarragona.cat/seguretat/noticies/noticies-2023/la-guardia-urbana-de-tarragona-llueix-nou-uniforme);
  tones: [sheet of Federal Signal Vama](https://xigxhxfbbzhbvyeuxwyz.functions.supabase.co/syscom-doc-proxy?idx=2&pid=29380), who [say they equipped the cars of 2023](https://www.fedsigvama.com/es/policia/el-ayuntamiento-de-tarragona-entrega-dos-nuevos-vehiculos-a-la-guardia-urbana). Guessed: measures and weights of the cars, how many agents wear the cap, one of two numbers on the roof (F406 is read, F411 is not). Marks and emblem are drawn in a simpler form.

## Checking
```sh
node scripts/checks/wanted_check.mjs OUTDIR          # the call, what they know, the watched place
node scripts/checks/forces_check.mjs OUTDIR          # every star, closed street, helicopter
node scripts/checks/play_systems_check.mjs OUTDIR    # struck, chased, caught, fined, forgotten
```
`cars.html?cars=mossos_ateca,arro_sprinter`, `cars.html?cars=none&heli=0` and `people.html?police=gut,mossos,arro,gei` show them alone; `playground/paths.html` how they find their way. `playground/wanted.html` shows the call, what they know and the watched place from above, with sliders for `CALL`, `RULES` and `HOT`; what is found good there has to be written into `police.js`.

## Open
- On foot, change clothes at home or at a corner shop. Prices in `src/play/wardrobe.js` are guessed. An unseen change of headwear, glasses, top or trousers makes the police forget the person, keeping the vehicle, stars and watched place. Shoes alone have no effect. A caller who sees the change can still describe the person. Cameras, alarms and masks do not exist. Times and distances of the call and of the watched place are guessed.
- Who flees on wheels is hunted off the lanes (`HUNTS`, `hunt` in `police.js`): from two stars on the nearest car pushes from behind and the next one tries to get before him. A push does not count against who is pushed. While he races, cars join in near him where he does not see them come (`CLOSE`), and one that falls far behind is replaced (`LAGS`). Who races through the town is reported every few seconds by those he passes (`CALLS`), so the cars know where to go though none sees him; that does not count as seen. Nobody shoots. Their station (Carrer de l'Arquebisbe Josep Pont i Gol) lies some 300 m beyond the edge of the map, so one comes out of that of the Policia Nacional.
- **Sirens** (`SIRENS` in `src/audio/siren.js`; `siren_check.mjs` measures them). No source found says which tones a service uses in Tarragona, and there is no recording with a free licence. Gerard compared all of them by ear and found them right (January 2027); the column of what is guessed still says what no document confirms:

  | Service | Tones in the game | Source | Guessed |
  |---|---|---|---|
  | Guàrdia Urbana | wail 600 to 1200 Hz, 12 a minute; yelp, the same 180 a minute | maker of their light bars: [Federal Signal Vama, Fedhorn](https://fedsigvama.com/en/product/serie-fedhorn) gives 12 and 180 a minute. Somebody who knows the real one found these tones the same by ear (December 2026) | that their amplifier is of this kind |
  | Mossos d'Esquadra, ARRO, GEI | wail 725 to 1556 Hz, 17 a minute; yelp, the same 177 a minute | [sheet of the AS-320DIG](https://fedlight.pl/upload/fedlight/instrukcje/Federal-Signal-vama/as320/91471539PO-1-.pdf) of the same maker, in its version for Poland | that they carry it, and that the three units sound alike: the [tender for their cars](https://contractaciopublica.cat/portal-api/descarrega-document/301455672/B45A59B9D0AF81F220689579337FB8B7) asks for a siren and names no tones |
  | SEM | the same wail; two notes of 450 and 600 Hz, 60 changes there and back a minute | the same sheet | all of it: their tenders ask for a siren and name no tones |

  When the tone changes: at a junction, or held up, and not by the distance to the player. The crew changes it with the horn: so says the [tender of the Guàrdia Urbana of Barcelona](https://contractaciopublica.cat/portal-api/descarrega-document/302328522/D49AB51A39DA17416A73692D4A39E121), which asks for wail, yelp and two notes. That it is done so in Tarragona, and 30 m before a junction, is guessed. The fire brigade has no vehicle in the game; a tender of the Generalitat for theirs asks for 100 W and three tones.
- The closed street was tried by placing it, not yet in a chase by car. The sound of the helicopter was not yet judged by ear.
