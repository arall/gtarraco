# Review: square of the palms and forecourt of the Hotel Imperial Tarraco (branch landmark/palmeres-notes)

**Verdict: changes needed.** The step, the palms, the soil of the round bed and the partial merge are right. Three faults must be fixed first.

## Must fix

1. **The two low walls in the north have the wrong shape and height**: (242.8,219.2)-(246.1,219.4) and (242.1,224.3)-(245.6,224.75).
   - Photo `Tarragona_Passeig_de_les_palmeres_04`: both walls come down in steps towards the rail, with dark plaques on the face of each step.
   - Laser: the tops of the north wall go from about 46.3-46.4 in the west to about 45.8 in the east, those of the south wall from about 46.4 to 45.85.
   - Game: each is one level block with its top at about 46.02. So the west end is 0.3-0.4 m too low and the east end about 0.2 m too high.
   - Cause: `edge()` takes the lower ground of the two ends and adds 0.95 (+0.07 coping) over the whole length.
   - Fix: three stretches going down eastwards, tops from the laser, with the plaques. The north wall also lies askew over the kerb of the lawn, which sticks out on its south side; the laser puts that wall some 0.15 m further north. Bring it into line with the bed.

2. **The fence and low wall on the east side of the square are missing**, along `LONG`, about (241.7,242.5)-(240.9,248.5) and (240.7,249.5)-(239.2,256).
   - Photos `palmeres_01` and `p_z_na_02`: behind the palms stands a slatted fence with a rail, followed by a solid pink wall. They close the view of the square in both.
   - Laser, over the upper level: 1.0-1.15 m for z 242.5-248.5 (fence), 0.6-0.8 m for z 249.5-256 (wall). The drop behind them is 0.2-0.5 m.
   - Game: only the flat pale strip. `blocks.free` gives 1 across it at z 245 and z 253, so one rides straight over the edge.
   - It was missing before too and the author does not list it. It is in the area, measured, and in the very photographs used as source.
   - Fix: build it with the same pieces as the new southern fence and wall, with collision.

3. **The rail of the new fence goes up in steps**, (221.5,271.3)-(228.7,267.1).
   - Seven level pieces, each about 4-5 cm higher than the last. It reads as saw teeth from close up and from 28 m.
   - Photo `p_z_na_04`: one straight sloping handrail.
   - Fix: sloping quads between `high(a)` and `high(b)`, as `run()` already does.

## Minor

4. Looks of the fence (admitted guess): `p_z_na_04` shows broad flat slats set close together, with a line of bolts near the foot. The game has thin square bars 13 cm apart.
5. Planter (229.6,266.7): its rim is grey, in the photo it is as pink as the wall. The end of the low wall runs through the rim and hangs over the soil, almost touching the trunk. End it at the rim, or close the joint.
6. The palm at (221,272.7) has a low kerb round its foot in `p_z_na_04`; not modelled.
7. The bin by the lamp at (216.2,274.8) is in `palmeres_01`, `p_z_na_02` and the orthophoto (about 215.4,274.8), not in the game.
8. Terrace wall of the hotel: the straight top is at about 51.33. The laser has 50.6-50.8 on that line for x 214-218 and 50.9-51.1 for x 208.5-210, so the wall may be 0.5-0.7 m too high in the east. Plants disturb the laser there and no photograph I saw shows this wall. Say in the head of the file that the height is a guess.
9. Dark bare wedges remain between paving and terrace wall, about (213-219,164-165.3), and a sliver at the foot of the hotel about (202.5,133.5). The foot of the main facade is clean now.
10. Grey bank at the west end of the terrace wall (admitted): plainly visible, same as before.
11. West edge of the square (admitted): the laser has points 1.2-1.6 m over the ground along (212.8,244.5)-(212.1,248.4), so something does stand there. Keep it on the list.
12. Ground between the two northern walls: up to about 0.15 m under the laser at (244,219.5). Not touched by this change; worth correcting with fault 1.
13. Seen in both versions: dark splinters come through the rubble wall and the painted wall, about (212,243).

## Partial merge of the data: acceptable

- I ran both scripts in a private copy. For z >= 200 the result equals the files of the branch, in all layers of `balco.bin` and in `palmeres.bin`.
- The differences lie north of that: z 130-153.5 in `balco.bin` (up to 3.75 m), z 139-149.5 in `palmeres.bin` (up to 0.63 m).
- Against HEAD the `.bin` files change only at x 215-239.5, z 258.5-277.5. The JSON changes are only `site.palms` and `site.hotel`; the layer `low` is untouched.
- The JSON differences left out are repeated points in the paving polygons and the text of `note`.
- A rerun also changes 728 heights of `seafront.bin` (up to 1.71 m, x -330 to -280), which is outside this work.
- Condition: write in the pull request that a plain rerun does not give the committed files. Redoing the north against the present `ground.bin` is a task of its own.

## Verified

- **Step**: both levels agree with the laser, mostly within 5 cm and within 9 cm at the east end. Greatest height about 0.55 m by both (45.2 over 44.63), so the "45 cm" of the comments is a little short. It dies out at both ends as in the laser.
- **Low wall at the east end of the step**: 0.65-0.85 m in the laser, 0.68 in the game.
- **Palms**: all 15 of the square lie within about 1.1 m of a crown in the laser, most within 0.7 m, and heights agree. I fitted the cameras of `palmeres_01` and `p_z_na_02` to the feet of palms and lamps: order and places agree, with errors under 20 px of 1400 except one of 32 px (the palm in the planter). No palm stands in a lamp.
- **Benches in the north**: places agree with the orthophoto.
- **Paving south of z 256**: present on foot; the pale blue is only in the air view.
- **Round bed**: soil now, where the sky showed before.
- **Collision**: fence and walls stop; both ends of the step, the walk by the rail and the passage between the northern walls are free. The line at 10.5 m along the step passes between fence and palm, but that gap is narrower than a person.
- **Diff**: no changes outside the two areas, no `Math.random`, no photograph.

## Not verified

- Frame rate, `npm run build`, the whole town (only 130 m round 226,200).
- The moment of change between near and far versions: only stills at various distances up to about 48 m, without gaps.
- Terrace wall and forecourt against photographs: in panoramas 1555, 1556 and 1562 hedge, train and palms hide them.
- The seam with the terrain in the north, which this change does not touch.

---

# Second review (28 December 2026)

**Verdict: approved.** The three faults that had to be fixed are fixed. What is left is minor. Fresh views, collision and laser profiles were made for this version.

## The former faults

- **1, northern walls: fixed.** Three stretches going down to the rail, the last one sloping, plaques towards the gap, as in `palmeres_04`. Laser medians by half metre against the tops in the game:
  - north: 46.33-46.29 / 46.19-45.97 / 45.86-45.76 against 46.35 / 46.06 / 45.86 going down to 45.56;
  - south: 46.32-46.24 / 46.09-46.10 / 45.87-45.73 against 46.37 / 46.12 / 45.88 going down to 45.58.
  - The north wall now closes the lawn and covers its kerb.
- **2, east side: fixed.** Fence and low wall stand where the laser has them (within about 0.15 m) and at its height: fence about 46.3, wall about 45.7. Fence, post, wall and their order agree with `palmeres_01` and `p_z_na_02`.
  - The opening of about 1.1 m between them, z 248.5-249.6, is right as far as the sources tell: the laser has only ground there and the orthophoto shows a break.
- **3, handrail: fixed.** One straight slope, also from far.
- **4, 5, 6, 7, 8, 10: done.** Slats, pink rim with the wall ending at it, kerb of the palm, bin, note on the guesses, grey bank hidden.

## Longer terrace wall

It ends against the facade beside the first window. It covers no door or window and does not touch the porch; the way from the forecourt to the hotel and the foot of the wall are free. Its line and height there are a guess, and the head of the file says so.

## Collision

Both fences, the low walls and the terrace wall stop from both sides. Free: the passage between the northern walls, the walk by the rail, both ends of the southern step, north of the eastern fence, the opening at z 249 and south of the low wall.

## Minor, need not hold the change back

- Third plaque of the northern walls: in the photo it is upright, two plates one over the other; in the game one lying plate. The plates of the photo are light in a dark frame, those of the game plain dark. The photo also shows a separate coping.
- The slats lack the cross bar near the foot that `palmeres_01`, `p_z_na_02` and `p_z_na_04` show.
- South end of the low wall (239.55,256): small corners of the pale strip stick out under it on both sides.
- Joint of the terrace wall at (207.5,165.5): a patch of rubble shows in the coping, where the end piece of `wall()` lies level with it.
- Still open from the first review: 9 (dark wedges at the foot of the terrace wall), 11 (west edge of the square), 12 (ground between the northern walls up to 0.15 m under the laser), 13 (older splinters).
- The pull request must still say that a plain rerun of the scripts does not give the committed files.

## Not verified

Frame rate; the build (the author says it passed); the whole town; the very moment of change between near and far versions (stills up to about 48 m show no gaps); the terrace wall against a photograph, as none shows it.
