---
name: model-car
description: Models a real car of the Tarragona game from photographs, with cabin, lamps, badge, opening door and lighter levels, or improves one that is modelled already. Use it whenever somebody wants a car or vehicle made, modelled, improved, corrected, made lighter or more real, asks for interiors, lamps, wheels or logos of a car, names a make or model such as Ibiza, Golf or Sandero, or wants a modelled car reviewed.
---

# Model a car

The result is one car of `public/cars/catalogue.json` that wears its own model in the game, checked beside its photographs by somebody else.

Read [docs/modelled_cars.md](../../../docs/modelled_cars.md) completely first: it is the method, with the limits and what went wrong before; this skill only gives the order. Then read the head of `scripts/street/car_models/which.py` and the León (`leon.py`, `leon_front.py`, `leon_car.py`, `leon_cabin.py`) as the example.

## Before you start
- Only cars of the catalogue. For a bus, police car, taxi or motorcycle stop and say that the game cannot wear such a model yet.
- Somebody may be at it: `python3 scripts/agents.py status`, open pull requests, issue 227. Claim `car:<name>` and your files one by one, `scripts/street/car_models/<CAR>.py` and so on, never the folder; `local/cars/` need not be claimed. The shared scripts only when you change them. Run `status` after every round, or the claims lapse.
- Needed: `python3` with numpy, scipy, shapely and Pillow; Blender (`BLENDER` is its path when not on a Mac); `npm install` done.
- No car was named: propose the most frequent in `public/cars/fleet.json` that has the photographs of step 1. A `*_sources.json` that says NOT BEGUN was looked for in vain: read it before you search again.

## What it may cost
The Ibiza took well over 100 million tokens, nearly all of them long conversations read again at every step, and its builds brought the computer of the person to a halt. So:
- Before you start tell the person what it will take, and agree how far to go.
- A fresh agent for each of body, outside parts and cabin, with a short brief; never one that goes on for hours. At most three rounds each; what is left then is listed, not mended.
- Judge by what a player sees in the game. Small crops, few pictures, no whole sheets again and again.
- One build at a time, whoever runs it. `make.py`, `fit.py`, Blender and the checks in the game are heavy: if `local/dev.md` names another machine for such work, run them there; if it cannot be reached, ask before you run them here.

## A new car
Do not pass a gate that does not hold: what is wrong in the body comes back in every part, and mending it later means doing the parts again.
1. **Photographs.** `commons.py`, the cabin first. Gate: a cabin of the same car, best of the same trim; the same single car from front and rear quarter, both from the same side; one from the side; `CAR_sources.json` written. If one is missing, say which and propose another car. A cabin of another trim is noted as such.
2. **Cameras.** `side.py`, `cameras.py` with the published measures held. Gate: `cameras.py` prints `GATE holds`; open what it lists as unchecked again and read it twice.
3. **Body.** `joints.py`, `CAR.py`, `fit.py`, `over.py`, `body.py`; then `inside.py`. Gate: size within 15 mm, edges on the edges of each photograph, every fold there, calm stripes along the flank. Keep the numbers and pictures of each round: a mended place often spoils another. **Show the person the body beside the photographs before going on.**
4. **Outside parts.** Lamps split by function, or its indicators, brake and other lights will not work (`docs/modelled_cars.md`, Lights); grille, badge, plates, mirrors, handles, wheels. `make.py CAR fast` after each; open `pair_*.png` every time and compare part by part, enlarged.
5. **Cabin.** Gate: nothing is `OUT OF THE CAR`, and it is right from the driver's eyes.
6. **Levels.** `make.py CAR`. Gate: it ends with `no faults that numbers can tell`, `round.png` shows no cracks, creases or missing parts, and in `levels.png` lamps, grille, plates and openings are whole in all three.
7. **In the game.** `make.py CAR game`, `"modelled": true`, `asset_budgets.mjs`, `modelled_car_check.mjs`. Open every picture, the three parked distances too. Gate: each light shines out of its own chamber, on the right side, from near and from afar: `playground/garage.html`, in the console `playground.car.lamps`, whose numbers `signs` in `src/street/indicators.js` explains.
8. **Review.** A fresh agent that did not make it gets the photographs, the pictures and "What a car must pass", and lists faults with their place. It does not get your opinion. Mend and repeat until it finds none that matters.

## One that exists
1. Run `make.py CAR` before you change anything and keep `local/cars/CAR/out/` as it was: these are the pictures of before. If `local/cars/CAR/` has no photographs, fetch those of `CAR_sources.json` first.
2. Find where the fault begins: a lamp out of place may be the body, the body may be the camera. Mend it there, not where it shows.
3. Go on from that step of the list above, through all gates after it.

## Limits
- Photographs and pictures that show them stay in `local/`. No photograph becomes a texture.
- No mesh, texture or measure out of another game or a shop.
- Never raise a budget by yourself: say what it would buy and ask.
- Changing a shared script: afterwards `make.py leon` must give the files of `public/cars/fine/` byte for byte, or the change to the León is meant and looked at.

## Finish
Make the comparison page (`AGENTS.md`, "Showing what changed"): photograph, before, now, figures, faults that are left. Report briefly: triangles of the four levels against their limits, how far off the published size, weight of the files, what is guessed, what the reviewer found and was not mended, what was not tried. Then `submit-work`.
