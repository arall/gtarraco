# Traffic signs: how those of a street are read and built

They are done with the ground of a street, for both need its full panoramas (`local/full/`). `public/city/signs.json` is written by `scripts/city/signs_build.py` and built by `src/city/stands.js`,
with the pictures of `src/city/sheets.js`. The signs on the lamps of the Rambla Nova are in `scripts/ground/promenade_things.py`, those of Plaça del General Prim and its island in `src/landmarks/prim.js` and `unio.js`.
Done: every street whose full panoramas were on one disk on 28-12-2026, 2,603 of some 14,100. For a street with new panoramas:

1. **Find.** `python3 scripts/city/signs_find.py x z radius` looks at the panoramas on this disk round a place, 2 to 3 s each on a laptop, and goes on where it stopped. It needs torch and transformers (`requirements.txt`).
2. **Place.** `python3 scripts/city/signals_place.py ../signs/seen.json ../signs/heads.json` crosses the directions; three panoramas must agree. It serves the traffic lights too, hence the paths.
3. **Draw.** `python3 scripts/city/signs_views.py heads.json NAME` writes `local/signs/NAME_<n>.jpg`: each post from up to three sides, with its number and the side in degrees (0 = seen from +z, 90 = from +x), and `NAME_posts.json` with the places.
   What is in `signs.json` already is left out. So are the places in `local/signs/looked.json`: add those you have judged, `[[x, z] ...]`, and they do not come again.
4. **Read by eye.** Some 60 in 100 are no signs but lamps, shop signs, traffic lights, bus stops. Left out: guide boards, garage doors, notices of works. For the others note the kind of every board from top to foot, and where it looks:
   the side where it shows widest. Words that cannot be read are left out, not made up.
5. **Heights** are metres over the pavement to the middle of a board. `over` in `NAME_posts.json` gives foot and top; where several boards hang on one post it often holds them as one, so read each off the picture (a board is some 0.6 m high).
6. **Write** a line in `SIGNS` of `signs_build.py`: `(x, z, ('stop', 56, 2.4), ('t_except', 56, 1.9))`. Names are those of `sheets.js` without `sign_`; `t_...` are plates with words, 0.46 m under the middle of their disc.
   A new kind needs its picture in `sheets.js`, its size in `SIZE` when it is not 0.62 x 0.62 m, and its outline in `cutOf` of `stands.js` when it is no rectangle. Over the road, on the arm of a traffic light: `ARMS`.
7. **Build.** `python3 scripts/city/signs_build.py`. It moves posts out of walls and lanes and names those it could not free.
8. **Look.** `node scripts/checks/signs_check.mjs OUTDIR x z radius` takes a picture of every post and prints what is hidden, with a line for `CLEAR` in `signs_build.py`. Look at the pictures too: a landmark may have brought the same sign (then `BUILT`),
   and compare kind and side with the photographs.

Sheets, crops and panoramas are photographs and stay in `local/`.

**Stop lines.** Cars at a red light wait at the line painted across their lane in the survey of the ground. After a new survey with such a line run `python3 scripts/city/signals_build.py`, which moves the stop there. It needs `local/signals/`, which is not in git:
who does not have it says so in the pull request.
