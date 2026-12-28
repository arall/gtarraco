---
name: describe-house
description: Describes real houses of Tarragona for the 3D model - reads their photo plates, measures heights and colours, writes local/fronts and local/houses, and checks the result against the photographs. Use it whenever somebody wants to do, make, model, describe, continue, correct or mend a house, a facade, a wall or a batch, also when they only give a house id such as c3235404CF5533E, a batch name or a street, or want the faults of a review mended.
---

# Describe houses

The result is one `local/fronts/<wall>.json` a wall and one `local/houses/<house>.json` a house, checked beside the photographs and ready for someone else to review.

Read these completely before the first house; they are the method, and this skill only gives the order:
1. `docs/house_brief.md`: the rules of the work, and what reviewers send back most often.
2. `docs/houses.md`: how a house is described and what it must pass.
3. `docs/fronts.md`: the vocabulary of the JSON.

## Before you start
- Find the houses: a batch in `local/batches.json`, or ids given by the person. Walls and views are in `local/plates/houses.json`.
- See what others have shared since this folder was updated: `git fetch`, then `git log --oneline origin/main -- local/fronts/<house>_* local/reviews/<house>.json` for every house, and the open pull requests.
  If a house is there and not here, stop: this folder is behind. Tell the person, and update it before going on; what this folder lacks may well be done already.
- Skip houses with `"ok": true` in `local/reviews/`, unless the person asks for them. With `"ok": false`, mend the listed `faults` first instead of starting again.
- If a description exists without a review, somebody may be working on it: ask before you change it.
- No plates on this disk: `python3 scripts/houses/house_plates.py only=<wall>,<wall>` for a zone that exists (terms in `docs/data.md`), or the `new-zone` skill.
- Plates are not enough for the checks: they also need full panoramas in `local/full/`. `python3 scripts/houses/house_views.py --plan <house> ...` lists what is missing,
  `--fetch` downloads only that. See to it now; ask the person first if they have not agreed to the terms in `docs/data.md`.
- The checks need the game on port 5199. If it does not answer, ask the person to run `npm run dev`; agents given a batch by someone else do not start it.
  If the game on 5199 does not start because somebody is editing `src/`, leave their files alone: `house_check.mjs` takes the stable game on 5198 by itself if it runs (`scripts/checks/stable_game.sh`), `shots.mjs` and `front_shot.mjs` with `PORT=5198`.

## Each house
Finish one house before the next, all its walls together.
1. **Look.** Open the clean plate of every wall, then all the single views (signs blurred in one may be clear in another), then the Catastro photograph if there is one. Decide storeys, materials and colours once for the whole house.
2. **Measure.** Solve one sharp corner a storey in two or three views with `scripts/houses/true_at.py` (one corner a call) before writing any height. If the whole front comes out at the same `out`, it stands off the line of the plan:
   use the solved x and h, take that offset away from every solved `out` before it goes into the JSON (add it when you give `out` to `true_at.py`), and report it as a fault of the plan. Take colours with `scripts/houses/colour_at.py` on single views.
   Measuring first saves whole rounds: what stands out from the wall looks higher and larger on a plate than it is.
3. **Compare.** Open one or two houses with `"ok": true` in `local/reviews/`, the nearest of the same age and kind even if in another zone, to see how similar things were described.
4. **Write** the fronts and the house file. Use `bodies` where parts differ in height. What no photograph shows is a guess, and the `note` says so.
5. **Check.** `npm run fronts`, then `node scripts/houses/house_check.mjs <house>`. Open `local/checks/<house>.jpg` and compare it part by part: count of openings, heights, roof edge, signs, colours.
   For tints that are off use `scripts/houses/tint_from_check.py`, always with `ref=`, on two or three patches with different references: one answer alone can be far off.
6. **Check in the whole game.** The free views of "Checking" in `docs/houses.md`: `python3 scripts/houses/house_views.py --street <house> > jobs.json`, then `node scripts/houses/shots.mjs jobs.json <your temp folder>`.
   Add close ones of doors and shops, and run `python3 scripts/houses/hidden_doors.py <house>`.
7. **Correct and look again** until the list in `docs/house_brief.md` and the list "A house passes when" in `docs/houses.md` both hold. Open the new picture after every correction.

If a check cannot run, say which one and why, and report the house as described but not checked. Pictures you put together yourself help you correct, but do not replace `house_check.mjs`.

## Limits
- Edit only the files of your own houses. Missing words, faults of the plan and bugs are reported, not worked round.
- Do not approve your own house: `local/reviews/` belongs to the reviewer.
- Google Street View only to settle a doubt (rule 6 of `AGENTS.md`), nothing from Bing, no photograph on a wall, no picture outside `local/`.

## Finish
Report in at most 12 lines, as `docs/house_brief.md` asks. Next: `review-house`, by another person or a fresh agent.
