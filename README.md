# GTArraco

**Play: https://arall.github.io/gtarraco/**

**GTArraco** is an open world game in the real Tarragona, in the browser. Go through the town by bike, on foot or in any car you find, among its traffic,
its people and its trains. In Catalan, Spanish and English.

- **The real town.** Street by street, houses are described one by one: each front is a file (windows, balconies, materials, signs) that the code builds, not a photograph pasted on a box.
  The cathedral, the Roman circus, the Balcó, the station and other landmarks have models of their own.
- **A town that lives.** Cars are met as often as they are registered here, and keep to lanes, traffic lights and rights of way. People walk the pavements, trains keep a timetable.
- **Driving with real physics.** Springs, tyres that slip, a hand brake; knocks dent the car and bring down lamps and traffic lights.
- **Missions.** Characters with a voice, health, money, banks and shops, saved games. There is one so far; more are wanted, and they are data, not code.

Made with three.js and Jolt Physics, inspired by [bikenyc](https://bikenyc.netlify.app).

An independent fan project, not connected with any game company.

## Starting

You need Node 20.19 or later and Python 3.9 or later. Nothing else has to be downloaded to play.

```sh
npm install
npm run dev
```

Open **http://localhost:5199**.

- `W A S D` or arrows: pedal, brake and turn. `Shift`: sprint.
- `C`: camera. `R`: back to the street. Drag: look round.
- `E`: get off the bike or on it, into a car or out of it, into a shop. `Space`: hand brake of the car. `B`: call the bike.
- Only with the tools on (`Esc`, options, or `?tools` in the address), for who works on the town: `F`, `G`, `N`, `P`, `X`, `1` to `8` and jumps over the map.
- `F`: fly or land. `WASD` moves (the higher, the faster), `Space` goes up and `Ctrl` down.
- `Esc`: menu and saved games. `I`: bag. `J`: missions.
- `Z`: shows health, money, mission and street, which else come only when they change.
- `M`: toggle the map. `V`: mute or restore sound.
- `G`: opens Street View at the same place, to compare by eye. `N`: tells of a fault: on the public page it opens an issue on GitHub, on your own machine it writes to `local/notes/`.
- `P`: performance (frames, memory, what each kind of thing costs; click one to hide it). A button there shows what each car and person near by is doing, and why. `X`: mesh, X-ray, density and overdraw views. `?debug` begins with it.
- On a telephone: the left half of the picture moves, the right half looks round, and the buttons change with what you do.
- `1` to `8`: places, also on the map. `#skip` at the end of the address leaves out the main menu and the opening flight.

## State

In the making: the town comes first, and the game grows on it. There is one mission so far.

[The map](https://arall.github.io/gtarraco/mapa.html) shows every street. Green: ground surveyed and houses approved on both sides. Orange: one of the two is missing. Grey: not begun.
Green streets were made house by house. Elsewhere the fronts follow rules and are less like the real ones.

## Helping

How we work together, from choosing an issue to the pull request: [CONTRIBUTING.md](CONTRIBUTING.md).

| Task | Where to begin | You need |
|---|---|---|
| **Go about and tell of faults** | Press `N` on the spot, or open an issue with the street and what is wrong. Pictures of the game are welcome, photographs of others are not | To know the town |
| **Describe houses** | [AGENTS.md](AGENTS.md), then [docs/houses.md](docs/houses.md) and [docs/fronts.md](docs/fronts.md) | The photographs, on your own disk |
| **Survey the ground of a street** | [docs/ground.md](docs/ground.md) | The same |
| **Write a mission** | [docs/missions.md](docs/missions.md) | A story of the town; it plays with subtitles, voices can come later |
| **Listen to the police radio** | [docs/radio.md](docs/radio.md): play the sentences, mark the good ones and those to repeat | To speak Catalan |
| **Cars, people, traffic, trains** | [docs/street_life.md](docs/street_life.md) and [docs/humans.md](docs/humans.md) | It depends: a new car is an entry in a catalogue |
| **Code** | The [open issues](https://github.com/arall/gtarraco/issues), then "Known faults" in [AGENTS.md](AGENTS.md) | three.js |

With Claude Code or OpenCode, open this folder and say what you want to do ("find a street nobody has begun and get it ready", "review the houses of Carrer Unió"). The skills in `.claude/skills/` lead everybody
through the same steps: `new-zone`, `describe-house`, `review-house`, `survey-ground` and `submit-work`. With another tool, have it read those files.

**The photographs are not here and must not be put here.** Everybody who describes houses fetches them for himself:
[docs/data.md](docs/data.md) tells how, how much room they take, and on what terms. A check before each commit and in every pull request keeps them out.
Say in an issue which street you take, so that it is not done twice.

Which AI model describes houses well: [docs/models.md](docs/models.md) compares nine on the same houses, with marks, cost and pictures.

## Licence

- **Code** (`src/`, `scripts/`, the pages): MIT, see [LICENSE](LICENSE).
- **Our descriptions and surveys** (`local/fronts/`, `local/houses/`, `local/reviews/`) and the documents: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Data of others** keep their own licences, above all OpenStreetMap (ODbL) and what is made from it: [docs/data.md](docs/data.md).

## Data and credits

© OpenStreetMap contributors (ODbL) · PNOA, MDT and LiDAR: CC BY 4.0 scne.es · LiDAR Territorial and orthophoto: CC BY 4.0 ICGC · register of vehicles: CC BY 4.0 DGT ·
population: Idescat · outlines and years of buildings: worked out from the INSPIRE data of the Dirección General del Catastro · textures: CC0 Poly Haven and ambientCG.
Details: [docs/data.md](docs/data.md).
