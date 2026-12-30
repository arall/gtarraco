---
name: submit-work
description: Checks and shares finished work on the Tarragona model - makes sure no photograph goes out, runs the build, and prepares the branch, commit and pull request. Use it in this repository whenever somebody wants to submit, share, send, commit, push, publish or open a pull request with houses, reviews, zones, ground or code, or asks whether their work is ready to be sent.
---

# Submit work

The result is one pull request with one zone or subject, without photographs, that builds. The rules are in "Rules" and "Git" of `AGENTS.md`.

## 1. Know what is yours
`git status` and `git diff`. Several people and agents may work in this folder: list the files of this work, and leave all others alone, unstaged and unchanged.
If you cannot tell whose a change is, ask.

## 2. Is it finished?
- Houses: each has a review with `"ok": true` in `local/reviews/`, newer than its description. Others may go in only if the pull request says they are not approved.
- A zone: polygon, `local/plates/houses.json`, `local/city.json`, `local/plan_fixes.json` and `local/batches.json` go together.
- Ground: script, data, `src/city/pavings.json` and `docs/ground.md` go together.
- Traffic signs: `scripts/city/signs_build.py` and `public/city/signs.json` go together, with `src/city/sheets.js` and `stands.js` for a new kind. If a street has none yet, the pull request says so.
- Models, cars, trees, plants, furniture and landmarks keep to `docs/game_standards.md`; a new kind has its line in `scripts/checks/budgets.json`.
- Text the player reads is there in Catalan, Spanish and English.

## 3. Check
```sh
npm run checks   # also names what is over its budget of triangles
npm run build
python3 scripts/checks/check_open.py --all
```
All must pass. For whatever is drawn, the pull request gives the triangles before and after (`asset_budgets.mjs`, `scene_census.mjs`). If `check_open.py` names a file, take that file out of the commit. Do not add it to the allowed list, rename it or use `--no-verify`:
the terms of the photographs do not let us pass them on, and what has been pushed cannot be called back.

## 4. Commit
1. A branch of its own, from the newest `main`. Without write access to the repository, use a fork.
   Files you add as new must not exist there yet: if somebody has shared the same house meanwhile, keep theirs and ask the person before replacing anything.
2. Stage by name, never `git add -A` or `git add .`. Read `git diff --cached --stat` before you commit.
3. The message says in one line which street or subject and what was done, without lines that credit AI tools.
4. On a conflict in `local/city.json` join `local/zones.json` and run `scripts/houses/parcels.py` again; do not merge it by hand.

## 5. Pull request
Show the person the files, the message and the text of the pull request, and push only when they agree: from there on it is public.
The text says:
- street or zone, number of houses and how many are approved;
- what was guessed and what is still wrong;
- which checks were run, and which could not be.

Pictures of the game are welcome in it. Photographs are not, nor sheets of `local/checks/` or `local/plates/`: half of each is a photograph.
