# GTArraco

**Play: https://arall.github.io/gtarraco/**

*Gran Tarragona Auto*: a 3D model of the real Tarragona, to go through by bike, on foot or by car in the browser. Made with three.js, inspired by
[bikenyc](https://bikenyc.netlify.app). The houses are not photographs pasted on boxes: every front is described in a file
(windows, balconies, materials, signs) and the code builds it.

A fan project, not connected with Rockstar Games or Take-Two Interactive.

## Starting

You need Node 20.19 or later and Python 3.9 or later. Nothing else has to be downloaded to play.

```sh
npm install
npm run dev
```

Open **http://localhost:5199**.

- `W A S D` or arrows: pedal, brake and turn. `Shift`: sprint.
- `C`: camera. `R`: back to the street. Drag: look round.
- `E`: get off the bike or on it, into a car or out of it. `B`: call the bike.
- `F`: fly or land. `WASD` moves (the higher, the faster), `Space` goes up and `Ctrl` down.
- `M`: toggle the map. `V`: mute or restore sound.
- `G`: opens Street View at the same place, to compare by eye. `N`: tells of a fault: on the public page it opens an issue on GitHub, on your own machine it writes to `local/notes/`.
- `P`: performance (frames, memory, what each kind of thing costs; click one to hide it). `X`: mesh, X-ray, density and overdraw views. `?debug` begins with it.
- `1` to `8`: places. `#skip` at the end of the address leaves out the opening flight.

## State

[The map](https://arall.github.io/gtarraco/mapa.html) shows every street. Green: ground surveyed and houses approved on both sides. Orange: one of the two is missing. Grey: not begun.
Green streets were made house by house. Elsewhere the fronts follow rules and are less like the real ones.

## Helping

| Task | Where to begin | You need |
|---|---|---|
| **Go about and tell of faults** | Press `N` on the spot, or open an issue with the street and what is wrong. Pictures of the game are welcome, photographs of others are not | To know the town |
| **Describe houses** | [AGENTS.md](AGENTS.md), then [docs/houses.md](docs/houses.md) and [docs/fronts.md](docs/fronts.md) | The photographs, on your own disk |
| **Survey the ground of a street** | [docs/ground.md](docs/ground.md) | The same |
| **Code** | "Known faults" in [AGENTS.md](AGENTS.md) | three.js |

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
