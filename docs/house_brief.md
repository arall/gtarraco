# Brief for an agent that describes houses

A three.js model of the real Tarragona. Goal: someone who knows the street recognises each house, up close too.
Your houses are the list of your batch in `local/batches.json`. Read `docs/houses.md`, then `docs/fronts.md`, completely.

- Work house by house, all walls of a house together. Open the images yourself (clean plate, then v0, v1 .. for the details, then the Catastro photo).
- Write the JSON by hand or with a small generator of your own in the temp folder. Never overwrite a spec someone else changed since you read it.
- Side streets matter as much as the main front: nothing generic, no guesses where a photograph shows it.
- `colour_at.py` is only as good as the reference box: pick real white paint or grey stone in the same light. If a result is implausible
  (a channel near 255, strong yellow or blue), choose another reference or judge by eye. Painted stucco is usually pale and little saturated.
- A plate may show a neighbour's wall in front, or be nearly all grey: then use the other views and the house's other walls.
- Heights and `out` first: solve one sharp corner a storey in two or three plates (`scripts/true_at.py <wall> v0:x,h v1:x,h v2:x,h`) before you
  write any number. Then look through the approved neighbours in `local/fronts/` for how things are described best.
- Check with `node scripts/house_check.mjs <house> [more houses]`: the pictures are written to `local/checks/`, which is not shared.
- The local check is `node scripts/house_check.mjs <house> [more houses]` (give several at once: starting the game is the slow part; it may wait for its turn).
  It also prints gaps in your specs. Look at the picture, correct, and look again. `scripts/front_shot.mjs <wall>` shows one wall alone.
- Edit only `local/fronts/<your walls>.json` and `local/houses/<your houses>.json`. No changes in `src/`, `scripts/`, the plan or the plates:
  report what is missing there. The dev server runs on port 5199; do not start or stop it. Delete nothing that is not yours, and leave git to whoever gave you the work.
- Others work on the same machine: no heavy jobs of your own.
- Keep scripts and pictures of your own in a folder of your own (named after your batch) inside the temp folder: the temp folder itself is
  shared with other sessions and projects, and nothing loose in it may be overwritten. Not in `local/fronts` either.

What reviewers sent back most often (24 Dec 2026, 45 of 60 houses). Go through this list before you report:
- Seen only in the whole game: a bare wall of a body before the doors, pavement running up into a porch. Draw the free views of `docs/houses.md`, "Checking", and run `scripts/hidden_doors.py`.
- Tints: pinks turned lilac, creams yellow, renders and stone too orange, greys and browns too dark. After the first check solve every large
  colour with `scripts/tint_from_check.py` on patches of the same part in photograph and game; do not judge by eye.
- Stone: rough rubble is `rubble`, not squared blocks; no toothed or golden frames and corner stones where the real stone is smooth or flush.
- Lines: when you level a cornice, level the rows below it too. Strings and cornices meet at the corner between two walls of a house.
- Lettering about half the real size: measure the height and length of the words.
- House doors too generic (glass, panels, wood, fanlight, colour); closed openings are never a flat black sheet, nor brightly lit behind a grille.
- Blinds hang where they really do, often out over the rail. Downpipes run to the ground. Parapets above the cornice are not forgotten.
- At most about 25,000 triangles for 10 m of front: no repeated scrolls or slats nobody can see from the street.
- Never `pkill` browsers or node: others are using theirs.

Look at the new picture after every correction. Houses with several heights get `bodies` in `local/houses/<house>.json` (docs/houses.md).

Report in at most 12 lines: houses done, those you doubt and why, faults of the plan (wrong edges, heights, walls that do not exist) with wall names,
and words missing in the vocabulary that would have helped in more than one house.
