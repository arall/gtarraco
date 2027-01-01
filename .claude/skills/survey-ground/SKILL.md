---
name: survey-ground
description: Surveys and builds the real ground of a street or square of the Tarragona model - pavements, kerbs, paving patterns, crossings, road markings, levels and traffic signs. Use it whenever somebody wants the paving, pavement, floor, road, kerbs, zebra crossings, traffic signs or ground of a street done or corrected, or wants to turn a street green on the map when its houses are already approved.
---

# Survey the ground of a street

The result is `scripts/ground/<street>_ground.py`, which holds the survey as numbers, and the `public/city/ground/<street>.json` it writes; and the traffic signs of the street in `scripts/city/signs_build.py`.
Read `docs/ground.md` first: "Files", "True levels of streets", "The data", "Heights" and "Another street" completely, and the parts on the streets that touch yours.

## Steps
1. **Claim.** Look at `mapa.html`, `src/city/pavings.json` and the open issues: is the street free, and which neighbours are surveyed already?
2. **Read.** Add the axis to `scripts/panos/ground_views.py` and make the top views (`mosaic`, `ortho`). Terms and downloads: `docs/data.md`; ask the person before the first download.
   Note widths, kerbs, materials with the size of their pieces, crossings, markings and tree pits, each in `s` and `t`.
3. **Levels.** Compare the street with its true level before you draw. Correct the terrain with `scripts/ground/lidar_levels.py`, which fits it to the ground points of the LiDAR and lets the houses follow (`docs/ground.md`, Levels); never change `public/city/ground_houses.bin` in any other way, the houses stand on it.
4. **Write the script** on `scripts/ground/ground_plan.py`, with the script of a surveyed street of the same kind as example. Its head says what was measured and what was guessed.
   Where a neighbour is surveyed there is no `end` on either side, and it goes into `beside`.
5. **Run it** until it says `missing 0.0`. Scripts of neighbours that must run first are named in `docs/ground.md`.
6. **Register** the name in `src/city/pavings.json`: the game, the parking and the map read that list.
7. **Look.** Draw the areas over the plan of the houses. Then take `view:` and `air:` pictures with `scripts/houses/shots.mjs`: along the street, at every seam with a neighbour, and at the doors.
   Look for strips of old ground, lanes that end too early, pavement through doors, and wrong scale or direction of the pattern. Correct and look again.
8. **Traffic signs.** Follow `docs/signs.md` for the street: find, place, read by eye, write, build, look. If only the signs are asked for, do this step alone. After a new stop line at a traffic light run `scripts/city/signals_build.py`, as told there.
9. **Walk the approaches.** Follow [Access and surface checks](../../../docs/ground.md#access-and-surface-checks) at both ends, side entrances and every stair or ramp. Record the paths tested and any remaining uneven ground.
10. **Finish the numbers.** `python3 scripts/houses/street_map.py` must count the street; `npm run build` must pass.

## Limits
- Surfaces are procedural. No photograph or orthophoto becomes a texture; pictures stay in `local/`.
- A new surface or kerb goes where step 5 of "Another street" says; use one that exists if it is the same material.
- Do not move houses to fit the ground. Doors that end up sunk or hanging are reported by wall name.

## Finish
Add the street to `docs/ground.md`: script, neighbours that must run first, what was guessed. Report the same and the number of signs, or why they were not done, with the faults you leave. Next: `submit-work`.
