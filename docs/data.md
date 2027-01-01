# Data: what is here, and how to get the rest

## What is in this repository
| source | used for | licence | where |
|---|---|---|---|
| PNOA orthophoto, MDT terrain, LiDAR surface (scne.es) | ground, heights, trees | CC BY 4.0 | `data/`, `public/city/` |
| ICGC LiDAR Territorial v3, 2021-23 | roofs, heights, courts, landmarks | CC BY 4.0 | numbers in `local/roofs.json`, `public/city/` |
| ICGC orthophoto 5 cm | colours of roofs, plan of the paving | CC BY 4.0 | numbers in `local/roof_colours.json`, `public/city/` |
| OpenStreetMap | streets, plan, furniture, shops, lanes | ODbL | `data/map*.osm`, `public/city/`, `public/cars/`, `public/people/` |
| Rodalies de Catalunya, timetables 2026 | hours, lines and destinations of the trains | facts only, the source named | `public/city/timetable.json` |
| DGT, register of vehicles 2025 | which cars there are, totals only | CC BY 4.0 | `public/cars/fleet.json` |
| Idescat, census 2025 | who walks about | reuse with the source named | `public/people/wardrobe.json` |
| Catastro, INSPIRE buildings | outline, year and use of houses, joined with the other sources and corrected | [its licence](https://www.catastro.hacienda.gob.es/webinspire/documentos/Licencia.pdf) allows transformed data, not the original | `local/city.json` |
| Poly Haven, ambientCG | surfaces | CC0 | `public/tex/` |
| our own descriptions | fronts, houses, reviews, paving | that of this project | `local/fronts/`, `local/houses/`, `local/reviews/`, `public/city/` |

The descriptions and the surveys of the ground hold measurements, colours and words of signs that people and AI models read off photographs, above all the panoramas
"3D Carrers" of the ICGC. They hold no part of any photograph. The ICGC publishes those panoramas under CC BY-NC-ND 4.0, and has been asked how it sees such measurements; there is no answer yet.
If you hold rights and object to something here, open an issue.

## What is not here
| | room | terms | needed for |
|---|---|---|---|
| ICGC "3D Carrers" panoramas | about 4 MB each; some 8 GB for the streets done so far | **CC BY-NC-ND 4.0** ([record](https://catalegs.ide.cat/geonetwork/srv/api/records/besso-digital-urba-v1r1)): name the ICGC, no commercial use, no passing on of altered versions | describing fronts, surveying ground |
| plates made from them | about 1.2 GB | altered versions: for yourself only | the same |
| Catastro, photographs of fronts | about 0.5 GB for the centre | may be looked at, [not published](https://wiki.openstreetmap.org/wiki/File:Autorizacion_fotos_fachadas_catastro.pdf) | reading fronts, optional |
| LiDAR tiles of the ICGC | 54 to 325 MB a tile, 1.4 GB the six | CC BY 4.0 | true levels of streets (`lidar_levels.py`), measuring roofs again |
| INSPIRE buildings, as they come | 5 MB | the original may not be passed on | a new zone |

**These terms bind you, not this project.** Read them before you fetch anything. All of it goes into `local/` or `data/`, where `.gitignore` leaves it out.
Never commit it, put it in an issue, or send it to a service that trains on what it is sent.
Google's 3D tiles and Bing are not used on purpose: their terms do not allow taking data out of them. Street View is not a source of data either; it may be looked at to settle a doubt that our own sources leave: rule 6 of `AGENTS.md`.

## Getting ready to describe houses
```sh
pip install -r requirements.txt
git config core.hooksPath .githooks          # the check before every commit; npm install sets it too
python3 scripts/city/catastro.py                  # outlines, for a new zone
python3 scripts/panos/fetch_panos.py               # small panoramas of the centre, about 2.7 GB
python3 scripts/panos/masks.py <x> <z> <radius>    # sky, trees and cars in them, round a place in the game
python3 scripts/houses/house_plates.py <zone>       # full panoramas and plates of a zone of local/zones.json
python3 scripts/houses/house_photos.py              # photographs of the Catastro, optional: one request a house, slow on purpose
```
Fetch only the streets you work on, one run at a time, and leave the pauses in the scripts as they are: these are public servers.
Each script begins with what it does. The ICGC offers its viewer for looking freely; it has not said that it minds or welcomes scripts. If it asks you to stop, stop.

Call scripts from the root of the project. The order for a zone: `parcels.py`, `house_plates.py`, then describe, then `bundle_fronts.py` (part of `npm run dev`).

For rule-based fronts, `python3 scripts/houses/relief.py <x> <z> <radius> detect` caches both detections per wall in
`local/relief/turn-<radians>/`, keyed by `views.TURN`. Older unmarked files are left untouched and ignored.
After a turn change, run `detect` over the full intended area before `ready`. The latter uses only complete pairs
for the current turn and replaces the whole relief index and sheets, even for a small area. Use `detect` alone for samples.

## Before you share
`python3 scripts/checks/check_open.py --all` looks at every file git would take: pictures outside the few allowed ones, archives, raw data, keys. It runs before each commit and in every pull request.
A new open picture must be added to `PICTURES` there, with its source and licence in the table above.

## Making the base of the town again
Rarely needed; the results are here. `build_city.py`, `shops.py`, `furniture.py`, `walks.py`, `parking.py`, `roads.py` then `lanes.mjs` for the open data; `roofs_lidar.py --tiles <folder of the .laz>`
(`datacloud.icgc.cat/datacloud/lidar-territorial/laz_unzip/`, tiles 352552, 352553, 353552, 353553, and for levels also 354552 and 354553; each is `full10km<first two figures>55/lidar-territorial-v3r1-full1km<tile>-2021-2023.laz`, as in `full10km3555/`) then `roof_colours.py` and `yards.py` for roofs and courts.
Do not run `split_blocks.py` again: walls outside the zones are named by their place in its result.
