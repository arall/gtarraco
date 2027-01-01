---
name: survey-ground
description: Surveys and builds the real ground of a street or square of the Tarragona model - pavements, kerbs, paving patterns, crossings, road markings, true levels and traffic signs. Use it whenever somebody wants the paving, pavement, floor, road, kerbs, zebra crossings, traffic signs or ground of a street done, gone over again or corrected, when a street has bumps, dips, steps or doors above or below the pavement, or when somebody wants to turn a street green on the map when its houses are already approved.
---

# Survey the ground of a street

The result is `scripts/ground/<street>_ground.py`, which holds the survey as numbers, and the `public/city/ground/<street>.json` it writes; and the traffic signs of the street in `scripts/city/signs_build.py`.
Read `docs/ground.md` first: "Files", "Levels", "The data", "Heights" and "Another street" completely, and the parts on the streets that touch yours.

## Steps
1. **Claim.** Look at `mapa.html`, `src/city/pavings.json` and the open issues: is the street free, and which neighbours are surveyed already?
2. **Read.** Add the axis to `scripts/panos/ground_views.py` and make the top views (`mosaic`, `ortho`). Terms and downloads: `docs/data.md`; ask the person before the first download.
   Note widths, kerbs, materials with the size of their pieces, crossings, markings and tree pits, each in `s` and `t`.
3. **Write the script** on `scripts/ground/ground_plan.py`, with the script of a surveyed street of the same kind as example. Its head says what was measured and what was guessed.
   Where a neighbour is surveyed there is no `end` on either side, and it goes into `beside`.
4. **Run it** until it says `missing 0.0`. Scripts of neighbours that must run first are named in `docs/ground.md`.
5. **Register** the name in `src/city/pavings.json`: the game, the parking and the map read that list.
6. **True levels.** The terrain under a new street is stepped and up to some metres wrong; a survey alone does not mend that. Every street goes through this, also one that looks even:
   - `python3 scripts/ground/lidar_levels.py measure <name> <paving> ...`. If `local/lidar/ground.npy` is missing, ask the person before downloading the tiles (1.4 GB, `docs/data.md`).
   - Look at every place it names as moving by more than a metre, with `level_check.py look`, before you apply. Put ramps, underpasses and gardens over walls into `HOLES` and measure again.
   - `python3 scripts/ground/lidar_levels.py apply <name>`, then `python3 scripts/ground/level_check.py <paving> ...`. The table in `docs/ground.md`, Levels, says what each fault mostly is and what to do.
   - The street is not done while something is `BAD`, unless `docs/ground.md` names it with its reason. If houses move or tilt by a metre, undo it (`git checkout` of the two `.bin`, delete the new file in `levels/`) and report it.
   - One person at a time on `public/city/ground.bin` and `ground_houses.bin`: claim both. Never change `ground_houses.bin` in any other way, and never smooth by eye.
7. **Look.** Draw the areas over the plan of the houses. Then take `view:` and `air:` pictures with `scripts/houses/shots.mjs`: along the street, at every seam with a neighbour, and at the doors.
   Look for strips of old ground, lanes that end too early, pavement through doors, and wrong scale or direction of the pattern. Correct and look again.
8. **Traffic signs.** Follow `docs/signs.md` for the street: find, place, read by eye, write, build, look. If only the signs are asked for, do this step alone. After a new stop line at a traffic light run `scripts/city/signals_build.py`, as told there.
9. **Walk the approaches.** Follow [Access and surface checks](../../../docs/ground.md#access-and-surface-checks) at both ends, side entrances and every stair or ramp. Record the paths tested and any remaining uneven ground.
10. **Finish the numbers.** `python3 scripts/houses/street_map.py` must count the street; `npm run build` must pass.

## Going over a street that exists
`python3 scripts/ground/level_check.py list` names the pavings without true levels. Run `level_check.py <paving>` first: it tells whether the survey, the levels or the doors are at fault. Then do only the steps that mend it:
the survey (3 to 5) when the laser disagrees with its edges, and always again step 6 after it, for heights were measured on the old survey. Show the person before and now (`scripts/checks/compare_page.py`) before you share it.

## Limits
- Surfaces are procedural. No photograph or orthophoto becomes a texture; pictures stay in `local/`.
- A new surface or kerb goes where step 5 of "Another street" says; use one that exists if it is the same material.
- Houses move only with their street, through `lidar_levels.py apply`. Doors that end up sunk are corrected in their description or reported by wall name.

## Finish
Add the street to `docs/ground.md`: script, neighbours that must run first, what was guessed, its group in `scripts/ground/levels/`. Report the same, the last lines of `level_check.py` and the number of signs, or why they were not done, with the faults you leave. Next: `submit-work`.
