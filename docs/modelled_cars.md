# Modelled cars

How a car of `public/cars/catalogue.json` gets a body and a cabin of its own, made from photographs. The SEAT León of 2013 (`seat_leon_3`) is the first and the example for all: `scripts/street/car_models/leon*.py`.
The order of the work is in the skill `model-car`; here is how each step is done and why.

**For which vehicles:** the cars of the catalogue: four wheels, two axles, a driver's door on the left. Buses, police, taxis and ambulances are drawn elsewhere (`emt.js`, `livery.js`, `working.js`): they would need new code in `src/street/fine.js` first.
**Which one first:** the most frequent ones in `public/cars/fleet.json` (`weight`), and of those the ones that have the photographs of step 1.

## What a car must pass

Keep one short record in `local/cars/CAR/progress.md`: agreed scope and remaining allowance, source IDs and trim, revision and changed inputs, last gate passed, round count, evidence paths and next visible fault. Pass this record between stages. Keep full logs on disk; extract counts, `FAULTS` and individual exit codes even when the wrapper succeeds. A failed gate stops dependent work. Reuse unchanged evidence during iteration; check all final views on the combined model.

| Level | Seen | Most triangles, with wheels |
|---|---|---|
| `modelled` | driven, dented, or with an open door | 30,000 |
| `near` | parked or in traffic, to 15 m | 7,200 |
| `light` | to 39 m | 2,400 |
| `far` | beyond | 1,750 |

- Within 15 mm of the published length, width without mirrors, and height. Landmarks within 5 mm in the middle and 15 mm for nine in ten.
- Beside each photograph, through its own camera: same outline, joints, lamps, grille, badge, wheels. Somebody who owns the car finds no wrong part.
- One trim and one year, the whole car: no lamps of one and bumpers of another. Only the cabin may be of another trim of the same car, if it is told.
- Light glides along the flank without waves, seen along the car and not only from the side.
- Its indicators, brake lights, tail lights, reversing lamp and dipped beam shine, each out of its own chamber of the lamp as in the real car, in all levels (section Lights).
- Nothing of the cabin comes through the metal; nothing flickers; no cracks at the joints.
- What no photograph shows is listed as guessed.

The León does not pass all of it: its skin is 57 mm too long, 28 mm too narrow and 25 mm too high, and its doors crease a little in `near`. Do not copy its numbers, and do not take its faults for the standard.

The SEAT Ibiza 6J (`seat_ibiza_4`) is the second car and nearer to it: size within 4 mm. Left open after its review: folds of bonnet and front bumper too soft, straight ribs on the wheel covers, arches without a lip, milky headlamps, thick plates, cabin darker than in the photograph, a hair line under the corner of the hatch.

## The files of a car
`scripts/street/car_models/`, with CAR the short name of its module:

| File | Holds |
|---|---|
| `CAR_sources.json` | the trim; each photograph with author, licence and page, what it may be used for; those that must not be used and why |
| `CAR_side.json`, `CAR_points.json`, `CAR_inside.json`, `CAR_doors.json`, `CAR_outlines.json` | pixels read in the photographs: side, landmarks, cabin, joints of the doors, outlines. Input of `side.py`, `cameras.py`, `inside.py`, `joints.py`, `fit.py`, whose heads say what goes in; those of the León are examples |
| `CAR_cameras.json`, `CAR_joints.json`, `CAR_fit.json` | what these scripts solved |
| `CAR.py` | the solid and its panels, and all that the shared scripts ask for: the list is the head of `which.py` |
| `CAR_front.py`, `CAR_car.py`, `CAR_cabin.py` | lamps and grille; the whole car; the cabin |

Shared, and for every car: `cameras.py`, `inside.py`, `side.py`, `joints.py`, `fit.py`, `over.py`, `body.py`, `shell.py`, `parts.py`, `trace.py`, `cabin_kit.py`, `looks.py`, `drawn.py`, `lighten.py`, `simplify.mjs`, `bake.py`, `through.py`, `commons.py`, `make.py`.
After a change to one of them make the León again, `make.py leon`, and compare `local/cars/leon/out/fine/` with `public/cars/fine/`: they must be equal byte for byte, unless the change was meant for it too.
Photographs, readings and all pictures live in `local/cars/CAR/`, outside git.

Frame: x across, the car's left is x < 0; y up from the road; s from the front axle to the rear. All is made on the side x > 0 and mirrored.
Parts carry a name and a tone. The names decide what each level keeps (`lighten.py`), what is drawn (`drawn.py`) and what belongs to the cabin or to the door (`bake.py`): **use the names that the León uses**. A new name has to be entered in those lists. Tones are in `looks.py`.

## 1. Photographs
`commons.py find CAR "Dacia Sandero II" "Dacia Sandero II interior"`, `commons.py sheet CAR "word"` to see them small, then `commons.py get CAR front="..." rear="..."`. Only free licences; the categories hold more than the search. **Titles mislead**: cabins called after the second Sandero were of the first. Look for, in this order, for the rarest decides:
- **The cabin**, from between the seats. It must be of the same generation, on the same side of the facelift, with the wheel on the left, and its model told or certain. Of the same trim as the pair if there is one; else another trim of that same car will do: write it in `CAR_sources.json` and among the guessed. An estate's will do as far as the front seats. A sister model (a Logan for a Sandero) will not.
- **The same single car** from the front quarter and from the rear quarter, **both from the same side**, or the doors cannot be measured. Same plate, or same author within a minute, same colour, wheels and place.
- One straight from the side, from 10 m or more; either way round. From near (a phone, a fair) it leads astray: one from 3.8 m put the edge of a wing 17 to 44 mm wrong. It shows another car than the pair: where the two differ the pair is right.
- Close ones of lamp, wheel, badge, if the pair is not sharp enough.

Look at every photograph in full size and write down trim, year, lamps, bumpers and wheels. A facelift, a sports trim or another body counts as another car. Note it in `CAR_sources.json` with what each may be used for.
Where the search ended without a set, leave `CAR_sources.json` with what was found: nobody has to look again. Commons has no cabin for `dacia_sandero_2` (1 January 2027).

## 2. Cameras
- `side.py` turns lines of the side photograph into metres: first shape of the outline, doors, glass.
- `cameras.py` solves where the photographs were taken from and where the landmarks lie, both at once; its head says what goes into POINTS. Read 20 to 30 landmarks in each photograph, in pieces enlarged 4 to 9 times: hubs, corners of lamps and glass, feet of the door joints, plates, badge. Only what is one and the same place from everywhere: not a round corner, nor the end of a handle.
- **Hold what is published.** Photographs leave width and length open: the León came out 9 cm too narrow and was solved again. Give as `known`: both hubs (s 0 and the wheelbase; y the radius of the loaded tyre, some 3 % less than the free one, so that the feet of the tyres stand on the road in the photographs), the middle of the car for badges, half the plate (.26 m), and half the width at the handles, less what they stand in from the widest place.
  If the picture's data tell the lens, give `f`, in pixels of the picture as you read it: lens in 35 mm terms / 36 x width of the uncropped picture in pixels for a 3:2 sensor; for 4:3, where makers mean the diagonal, lens / (43.27 x .8) x width. Then x 1920 / width of the cropped picture in full size.
- `swing` is needed for every photograph: about 40 from the front quarter, 90 from the side, 140 from the rear quarter. A wrong one gave a car 600 mm off with a miss of 0.8 pixels.
- Gate, printed by `cameras.py`: a middle miss below 2 pixels at 1920 wide, and ten landmarks a photograph that another one shows too. What only one photograph shows always fits and proves nothing. A landmark far off was read wrongly or is not the same thing in both: look again, do not loosen it.
- After the body, `inside.py` for the cabin, from six or more places that the outside gives: corners of windscreen and side windows, top of the dashboard. Run it after every new `cameras.py`, which writes the file afresh.

## 3. Body
- `joints.py`: the joints of the doors, seen by both cameras of the pair, give the true section of the flank. Do this before the flank is shaped; guessed sections gave the León wavy doors.
- `CAR.py` describes the body as one smooth solid, less than 0 within, out of a few curves (roof line, nose, tail, plan, belt, widths). Folds are pressed into it. Use `fair` for what light glides along and `curve` for what must not overshoot.
- `fit.py CAR ...` bends the curves until they meet landmarks, outlines, joints and the published length. Few points a curve: many give lumps.
- The joints tell nothing of wings, nose and tail. There other lines that two photographs show can go through `joints.py` too (foot of the bonnet, edge of the glass). Where one photograph shows both halves, a line and its twin on the other side, mirrored, cross in space: that gave the true nose of the Ibiza, which was up to 30 mm off. Not for a line that runs across the car: both lines of sight slide along it, and the answer is wrong by centimetres.
- Folds are what makes a car recognisable: press every one in, with edges of triangles along it (`Skin.score`), or it comes out blunt.
- What only one side has (the fuel flap) is a part laid on the metal with `both=False`, not a joint cut into the skin: the skin has to stay the same on both sides, for `lighten.py` makes one half and mirrors it.
- Panels, glass, lamps are cut out of the skin with outlines seen through the cameras (`seen`, `Skin.region`), joints with `Skin.groove`. What is cut away comes last.
- Gate: `over.py CAR ...` tells what is off the published size and lays edges and outline over every photograph. `body.py CAR` draws it beside the photographs, in black too, and its stripes: white paint hides waves. Look at each picture enlarged, not only at the numbers. **Put this right before any part is added:** every part hangs on the skin.

## 4. Parts
- Read lines in enlarged pieces and lay them on the body with `Photo.onto`; shapes come from `parts.py`. Glass and lamps are sunk a few millimetres with `sunk`: what lies on the metal flickers.
- Lamps: pane, dark housing, bowls, bright edges. The badge is traced from a sharp picture of it, never by eye from the car, and reads the right way on both sides.
- Wheel: traced from one seen square on, one blade repeated. Three makes of it: `wheel` full, `plain wheel` driven, `flat wheel` in the street.
- Model fully first; what is light comes from `lighten.py`. Dials, buttons, nets, vents, letters, lamp insides and bolts are then drawn into the picture by themselves.

### Lights
For small separate lamps outside the head and tail clusters, list the parts in `KEEP_DISTANT` to retain them in `light` and `far`. Count them against both budgets.
Append `lights` to `modelled_car_check.mjs OUTDIR NAME` (after `times` if used) for three held signals: braking with the left indicator, reversing with the right, and a flash with both. Compare with the ordinary views; check the traffic separately for timing.

Only modelled cars have lights that work; the game does not load one without `NAME_lights.webp`, which `bake.py` writes. What shines is decided by the **name of the part**, so split the lamp by function when you model it:

| Name | Shines |
|---|---|
| `indicator`, `tail indicator` | amber, front and rear; everything in the chamber that should light up, its ribs too |
| `side indicator`, `repeater` | amber, in the mirror or on the wing; the clear cover over it |
| `brake light`, `high brake light` | red, when he brakes |
| `tail light` | red, with the full beam, and fuller when he brakes |
| `reversing lamp` | white, in reverse |
| `dipped beam`, `dipped beam bulb` | white, when he flashes |
| `day light` | white, always. Only if the car has one: bright trim is `lamp line` |

`lamp wing`, `lamp line`, `tail lamp`, `tail line`, `tail gap`, `main beam` and `fog lamp` never shine.
- Read in the photographs which chamber is which: a clear or orange one indicates, a clear one low down and near the middle reverses, what glows red in a photograph with the lights on is the tail light. The León of halogen lamps indicates in the outer corner in front, the Ibiza through the round clear lens behind, not through its orange band. What no photograph settles is guessed and listed.
- Amber pieces wear the tone `orange`. The colour of the light is not in the part but in `shine` of `src/street/fine.js`, the same for all cars.
- `SHINES` in `drawn.py` gives the names their colour in the picture, `EVEN` holds light guides, which shine evenly; the rest are brighter in the middle. A piece that no card draws shines too, by itself. `PICTURED` in `CAR.py` names parts that the driven car needs only in its picture.
- What is lit is told by `signs` in `src/street/indicators.js`, in two numbers a car; when the traffic indicates stands there too.
- Gate: pictures of every light alone (off, left, right, brake, reverse, full beam) from front, rear and side, and in `near`, `light` and `far`. The right side blinks; amber is not yellow and red not orange; switched off the lenses are dark.

## 5. Cabin
`cabin_kit.py`: dashboard and console are sheets s = S(x, y); panels, rails, knobs and vents are traced onto them through the camera of the cabin. Seats, door linings and all that the photograph does not show are guessed from others of the same model and said to be so.
If there is a second photograph of the same cabin, solve both as a pair, with `cameras.py` and its own points: depths are then measured instead of guessed (the Ibiza has one).
The lining is made of `body`, `trim` and `gap` laid back onto the solid: without the gaps light comes in at the joints of the doors. The steering wheel turns about its own axis: `STEERING` must be its true middle and lean. Look from the driver's eyes and over the shoulder, not only through the photograph.

## 6. Levels and game
`python3 scripts/street/car_models/make.py CAR fast` while modelling, without `fast` for what counts, with `game` to write `public/cars/fine/`. `fast` makes false spikes at sharp corners of the skin: judge those without it. It makes all levels and the pictures to look at, and ends with what is over its budget or pokes out.
- Over the budget: see in `local/cars/CAR/out/driven.txt` which parts cost most, `name before->after`. Give a part a larger error (millimetres, in the lists of `lighten.py`), or have it drawn (`CARDS` in `CAR.py` changes a card). Do not model coarser.
- Look at `levels.png`: the numbers say nothing of a lamp cut off or a plate that sinks into the metal. Where `light` and `far` stay under their budget, spend it: `ERRORS` in `CAR.py` sets the millimetres of one car, `skin` first. Lamps on a round corner need it.
- The lists of `lighten.py` are shared: a change there changes every car. `ERRORS` and `CARDS` are for one.
- Then `"modelled": true` in the catalogue, `node scripts/checks/asset_budgets.mjs`, and `node scripts/checks/modelled_car_check.mjs OUTDIR <name>`; add `times` on a quiet machine, and compare with the same car by rule.
- `.bin` and pictures of the León weigh 1.1 MB. Every car adds its own to what the game loads: say how much.

## What went wrong before
- Blender's Decimate ruined edges, and so do the flags `Permissive` and `RegularizeLight` of meshoptimizer. What touches goes through as one mesh, with the normals of the solid.
- Cabin lining seen from both sides shows through the metal after a dent. It is one-sided; `bake.py` turns faces to their normals.
- The back of the paint has to be dark, or light comes through the door gaps. So paint whose triangles look inwards is black in the game, though Blender shows it well: the mirrors of the Ibiza were. `make.py` tells.
- Two sheets close behind one another change places in a dent: behind a plate only its rim is made.
- Numbers looked good while the car was wrong. Every gate ends with looking at the pictures, and the last one with somebody else looking.
- Models of other games and shops: to learn how many triangles go where, never to copy a mesh, a texture or a measure.
