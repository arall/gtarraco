---
name: new-zone
description: Opens a new street or block of the Tarragona model for work - picks what is still free, claims it, adds the polygon to local/zones.json, makes the houses and their photo plates, and shares the houses out in batches. Use it whenever somebody wants to start, add, extend or claim a street, block or neighbourhood, asks what is left to do or where to help, or wants to describe houses that have no plates yet.
---

# Open a new zone

The result is a zone whose houses have plates and are listed in batches, ready for the `describe-house` skill.
Read "A new zone" in `AGENTS.md` and all of `docs/data.md` first: they hold the method and the terms of the photographs. This skill gives the order.

## 1. Choose and claim
1. Pull. Look at `mapa.html` in the running game, or run `python3 scripts/houses/street_map.py`, for streets not begun.
2. Look for the street in `local/zones.json`, in the open issues and in the open pull requests, so that it is not done twice.
3. Propose one zone to the person and let them confirm it. Small is better: one street or block, about 15 to 40 walls.
4. The claim is an issue that names the street. Offer to open it; publish it only when the person agrees.

## 2. Get ready
Check what is on this disk before fetching anything. "Getting ready to describe houses" in `docs/data.md` lists the commands and their order.
Before the first download tell the person how much room it takes and that the terms of the ICGC and the Catastro bind them, and wait for a yes.
These are public servers: one run at a time, only the streets of the zone, and leave the pauses in the scripts as they are.

## 3. Make the houses
1. Add the polygon to `local/zones.json` under a new name, in game metres. Leave the other polygons as they are: walls are named after them.
2. `python3 scripts/houses/parcels.py`, then look for walls that are missing or doubled.
3. `python3 scripts/houses/unseen_walls.py`. Fronts it lists go into `street` in `local/plan_fixes.json`, then run `parcels.py` again.
4. Look at the diff of `local/city.json`: only the new zone may have changed. Never run `scripts/houses/split_blocks.py`; it would rename every wall outside the zones.

## 4. Make the plates
`python3 scripts/houses/house_plates.py <zone>`. It is slow, so run it in the background. Then open a few `local/plates/<wall>_clean.jpg`:
the wall must be the right house, square on, with its foot at 0 on the ruler.

## 5. Share out
Add batches to `local/batches.json`, named `<zone>_1`, `<zone>_2` ..., 15 to 18 walls each, neighbours together. Every house of the zone in one batch only.

## Finish
Report the zone, its houses and walls, the walls without views, faults of the plan, and the names of the batches.
Next: `describe-house` for each batch, `survey-ground` for the ground and the traffic signs of the street, `submit-work` to share it. Plates and panoramas stay on this disk.
