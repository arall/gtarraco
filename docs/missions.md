# Missions, characters, places and money

New content is data, not code. `python3 scripts/check_missions.py` says what is missing; `npm run build` runs it first.

| file | what it holds |
|---|---|
| `public/missions/index.json` | the missions, in the order in which they are offered |
| `public/missions/<name>/mission.json` | title, steps and scenes, with the text of every line in Catalan, Spanish and English |
| `public/missions/<name>/<scene>.mp3`, `<scene>.ai.json` | the voices of a scene in Catalan; how they were made and when each line begins |
| `public/characters/<name>.json` | somebody with a name: looks (`look` as in `src/street/walker.js`), `extras`, voice |
| `public/items.json` | things: name, price, `effects` on the bars of the player |
| `public/city/places.json` | shops and services by kind; made by `scripts/places.py` from OpenStreetMap. Do not edit it |
| `public/city/places_own.json` | places and corrections by hand; `door` is where one stands to go in |
| `src/play/` | `index.js` steps, scenes, shops, screen; `rooms.js` insides; `cast.js` actors; `state.js` what is kept in the browser |

## A new mission
1. Copy `public/missions/pa_boada/`, change `mission.json`, add its name to `index.json`.
2. Steps: `go` (a place, maybe a `scene`), `buy` (`kinds` of places, `items`), `bring` (an `item` to a place; `wrong` says what happens with another one). `give`: `cash`, `eat`.
3. Lines: `who` speaks, `shot` is a view of the room (`shots` in `rooms.js`), `act` shows a thing of the room, `fade` goes through black first. Characters say *tu* to the player.
4. It can be played at once with subtitles only. Voices: `python3 scripts/voices.py <name>`; only lines that changed are spoken again. `"take": 2` gives another reading.
5. `?play=new` begins from nothing. `node scripts/mission_check.mjs <folder>` plays the mission of Casa Boada through.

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
- Guessed: all measures of the room, where the table stands, the pictures on the walls. That he sent customers for bread was told to us; no source has it. He said *vostè* to everybody.

## Open
- Heads all have the same face: Boada is known by hair, glasses and clothes only. Lips open and close, they do not follow the words.
- The front of the house lacks its lattice door, the tiles "Casa Boada" and the window "Entrepans".
- Insides are seen, not walked in. Cash machines do nothing yet. Shops are as OpenStreetMap has them; some have closed.
- Bars for health and focus do not exist yet; food already names them.
