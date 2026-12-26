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
- Skip houses with `"ok": true` in `local/reviews/`, unless the person asks for them. With `"ok": false`, mend the listed `faults` first instead of starting again.
- If a description exists without a review, somebody may be working on it: ask before you change it.
- No plates on this disk: `python3 scripts/house_plates.py only=<wall>,<wall>` for a zone that exists (terms in `docs/data.md`), or the `new-zone` skill.
- The checks need the game on port 5199. If it does not answer, ask the person to run `npm run dev`; agents given a batch by someone else do not start it.

## Each house
Finish one house before the next, all its walls together.
1. **Look.** Open the clean plate of every wall, then the single views, then the Catastro photograph if there is one. Decide storeys, materials and colours once for the whole house.
2. **Measure.** Solve one sharp corner a storey in two or three views with `scripts/true_at.py` before writing any height. Take colours with `scripts/colour_at.py` on single views.
   Measuring first saves whole rounds: what stands out from the wall looks higher and larger on a plate than it is.
3. **Compare.** Open one or two approved neighbours in `local/fronts/` to see how similar things were described.
4. **Write** the fronts and the house file. Use `bodies` where parts differ in height. What no photograph shows is a guess, and the `note` says so.
5. **Check.** `npm run fronts`, then `node scripts/house_check.mjs <house>`. Open `local/checks/<house>.jpg` and compare it part by part: count of openings, heights, roof edge, signs, colours.
   For tints that are off use `scripts/tint_from_check.py`.
6. **Check in the whole game.** The free views from the pavement of "Checking" in `docs/houses.md`, and `python3 scripts/hidden_doors.py <house>`.
7. **Correct and look again** until the list in `docs/house_brief.md` and the list "A house passes when" in `docs/houses.md` both hold. Open the new picture after every correction.

If a check cannot run, say which one and why. Do not call a house done from its JSON alone.

## Limits
- Edit only the files of your own houses. Missing words, faults of the plan and bugs are reported, not worked round.
- Do not approve your own house: `local/reviews/` belongs to the reviewer.
- Nothing from Google or Bing, no photograph on a wall, no picture outside `local/`.

## Finish
Report in at most 12 lines, as `docs/house_brief.md` asks. Next: `review-house`, by another person or a fresh agent.
