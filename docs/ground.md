# The ground: how a stretch of street is surveyed and built

Surveyed: the Rambla Nova (pilot), the upper town round the block of Carrer Major, and the yards of the Teresian school.
`s` runs along the axis of a street, `t` to its right hand, metres.

## Files
Run `scripts/ground/claustre_lane_ground.py` after `scripts/ground/claustre_ground.py` for the lane beside c3736606. The 3.65 m width and paving pattern are estimated from run 0554. `scripts/ground/street_levels.py` keeps the bank outside the lane.
`scripts/ground/garage_apron_ground.py` replaces the rounded kerb at the double garage on c2930451CF5523B with asphalt. The flared edges are estimated from the gate and the adjoining road.
`scripts/ground/hello_nails_ground.py` adds the narrow tiled strip outside Hello Nails. The estimated width is 1.05 m; the recessed entrances retain their grade.

Register new standalone surveys in `src/city/pavings.json`. The game, parking fitter and street map use this list. Balcó, Ferrers and Prim have their own loaders.

Run `cols_gap_ground.py` after `part_alta_ground.py` for the west end of Plaça de les Cols. The grid repeats and the slab margin continue the pattern visible on the square.

| file | does |
|---|---|
| `scripts/panos/ground_views.py` | top views for reading: `ortho` (ICGC, 5 cm a pixel), `mosaic` (panoramas on the ground plane, 0.5-2 cm), `ruled` |
| `scripts/ground/rambla_ground.py` | the survey as numbers; writes `public/city/ground/rambla.json` |
| `scripts/ground/ground_plan.py` | shared by the later surveys: `Street` (axis), `Marks` (paint on the road), `Plan` (layers, iron, kerbs, writing), `cleared` |
| `scripts/ground/part_alta_ground.py` | Major, Merceria, Calderers, Cuirateries, Plaça de les Cols; writes `public/city/ground/part_alta.json` |
| `scripts/ground/promenade_things.py` | kiosks, poster panels, seats, bins and blocks on the promenade; writes `public/city/promenade.json`, built by `src/city/furniture.js` (instanced) and `src/city/stands.js` (once each, posters drawn in `src/city/sheets.js`) |
| `scripts/ground/rambla_east.py` | trees of the Rambla from s 214 to 490, and the outlines below; writes `public/city/rambla_east_trees.json`, which `scripts/ground/rambla_east_ground.py` takes up |
| `scripts/ground/rambla_east_ground.py` | Rambla Nova, s 209.5 to 488, up to the edge of the Balco; beds, gratings and trees from `rambla_east.py`; writes `public/city/ground/rambla_east.json` |
| `scripts/ground/rambla_west_ground.py` | Rambla Nova, s -350 to -3, with its trees; writes `public/city/ground/rambla_west.json` |
| `scripts/ground/street_levels.py` | true levels of streets whose 4 m terrain was wrong, set in `public/city/ground.bin`; the houses keep `ground_houses.bin` |
| `scripts/ground/lidar_levels.py` | true levels from the LiDAR, for whole pavings; the houses follow: see Levels below |
| `scripts/ground/prim_sud_levels.py STAGING` | After the other levels, copy `public/city/ground.bin` and `local/panos.json` to STAGING. Check `STAGING/candidate/ground.bin` at the glazed entrance, garage and Rebolledo side door before copying it to `public/city/ground.bin`. The grade by the basement grilles is estimated from the sills because the photographs hide the foot of the wall. |
| `scripts/ground/font_ground.py` | Plaça de la Font, Sant Domènec, Salines, Arcs, Palma, Sant Fructuós, the road at its foot, the mouths of Cuirateries and Trinquet; writes `public/city/ground/font.json` |
| `scripts/ground/ferrers_ground.py`, `src/landmarks/ferrers.js` | foot of Carrer Major, Plaça dels Sedassos, both ends of Ferrers, with finer heights in `ferrers.bin`; steps, walls and rails |
| `scripts/ground/prim_ground.py`, `src/landmarks/prim.js` | Plaça del General Prim, with finer heights by the church in `prim.bin`; steps, walls, signs and what stands there |
| `scripts/ground/prim_sud_ground.py` | Rebolledo, Apodaca and the pedestrian connection south of Prim. Run after `prim_ground.py` and the grade correction. |
| `scripts/ground/pons_ground.py` | Pons d'Icart and Armanyà, continuing the mouths in `unio_ground.py`. |
| `scripts/ground/ripoll_ground.py`, `scripts/ground/forum_ground.py` | Plaça d'en Ripoll and the approach to Plaça del Fòrum from Ventallols. |
| `scripts/ground/roser_ground.py`, `scripts/ground/reding_ground.py` | Baixada del Roser and Reding by the Mercat Central. |
| `scripts/ground/enrejolat_ground.py`, `scripts/ground/riudecols_ground.py` | Enrejolat from Nau and Riudecols from Abat to the square. |
| `scripts/ground/casals_ground.py`, `scripts/ground/cartagena_ground.py` | Pau Casals between August and the Rambla; Cartagena west and Apodaca down to Reial after `prim_sud_ground.py`. |
| `scripts/ground/corsini_ground.py`, `scripts/ground/palau_ground.py`, `scripts/ground/claustre_ground.py`, `scripts/ground/trinquet_ground.py` | Plaça Corsini, Sant Pau, Pla de Palau, Mare de Déu del Claustre, Trinquet Vell and Santa Clara. |
| `scripts/ground/governador_ground.py`, `scripts/ground/soler_ground.py`, `scripts/ground/rera_ground.py`, `scripts/ground/reial_ground.py` | Governador González, Soler, Rera Sant Domènec and Reial with the beginning of Comerç; `reial_ground.py` runs after `jaume_ground.py` and `mar_ground.py`. |
| `scripts/ground/fortuny_ground.py`, `scripts/ground/carros_ground.py`, `scripts/ground/catalunya_ground.py`, `scripts/ground/casanova_ground.py` | Fortuny, Plaça dels Carros, Avinguda de Catalunya and the first stretch of Passeig Marítim de Rafael Casanova. |
| `scripts/ground/gasometre_ground.py`, `scripts/ground/roma_ground.py` | Gasòmetre from Prim past Soler, Plaça Imperial Tàrraco and Avinguda de Roma to Vidal i Barraquer. |
| `scripts/ground/vidal_ground.py`, `scripts/ground/imperial_ground.py`, `scripts/ground/augusta_ground.py`, `scripts/ground/torroja_ground.py` | Vidal i Barraquer, western Rambla, Via Augusta and Passeig de Torroja. |
| `src/landmarks/font.js` | what stands on that square: steps of the town hall, great lamps, planters, gate of the alley, ways down to the car park, awnings, benches, posts |
| `scripts/ground/yards_ground.py` | school yards and the pavement before their fence; writes `public/city/ground/yards.json` |
| `scripts/city/ground_textures.py` | CC0 scans from Poly Haven into `public/tex/ground` |
| `src/city/paving.js` | `makePaving([data, ...], ground)`: surfaces, kerbs, heights, tiles |

Pictures stay in `local/` (private use, see icgc.py); nothing of them goes into the game.

## The Rambla (read off the views)
Axis (-270, 28) to (-103, 139).

| where | t | what |
|---|---|---|
| north pavement | -36.5 to -28.45 | grey slabs 39 x 60 cm, long side across the street, rows shifted; border slabs 50 cm; granite kerb |
| north carriageway | -28.45 to -22.35 | asphalt, one lane towards -s, parking / taxi / motorbikes on its north side |
| promenade | -22.35 to -2.42 | worn limestone kerb; beds behind a rounded coping of washed pebbles; cream tiles 40 cm with five grooves; beige asphalt from -17.75 to -7.95 |
| south carriageway | -2.42 to 3.7 | asphalt, two lanes towards +s |
| south pavement | 3.7 to 10.5 | as the north one |

Side streets: s 34-41, 123-130 (crosses the promenade, s 120-134.6), 189-198 south (on foot, red tiles).
Bands of 8 cm grid tiles lead to the crossings; panot of 20 cm in the street at s 121-134 south. Pits 56 x 48 cm in the border slabs.

Measured: plan positions, units, markings. Estimated by eye: heights (kerb 14 and 12 cm, coping 39 cm, fall of the beds 15 cm),
and whatever cars, bins and terraces hid. The camera of the car is taken as 2.12 m over the road, found by matching
neighbouring panoramas; at 5 m from the car an error of 5 cm there moves things about 12 cm.

## Street furniture: which model stands where
`src/city/pieces.js` holds the models (benches, bins, fountains, lamps, containers, signals, stops, meters) and `modelAt`, which says which one stands at a place.
Not all of a kind are alike: `python3 scripts/city/furniture_views.py <kind>` makes sheets of what the panoramas on this disk show at each point of the map, in `local/plan/furniture/`.
Look at them, then add a line to `SEEN` (round a point), `LINES` (along a street) or `MORE` (what the map lacks); `''` where nothing stands any more.
Where no panorama shows a thing it gets the commonest model of its kind: that is a guess, above all for the lamps, most of which `scripts/city/furniture.py` adds by rule.

Containers stand one by one (`src/city/containers.js`): each leans with the ground under it, and a row moves up to 2 m back or 0.6 m forward when a kerb runs under it.
`scripts/checks/containers_city.mjs` measures every one against the ground and names the places where the terrain itself is too steep.

## The Rambla east of s 215: outlines read with the furniture
On the same axis; 0.2 m sure to s 393 (panoramas), about 0.5 m beyond (orthophoto, much of it in shade). As data: `BEDS`, `GRATES`, `HOLES`, `KERBS` in `scripts/ground/rambla_east.py`.

| what | s | t |
|---|---|---|
| lawns, north | 211.7-278.7, 330.7-373.8, 384.6-423.6, 428-452, 453.5-482 | -21.93 to -18.42 |
| lawns, south | 212-229.3, 240-259.8, 264.6-283, 328-382, 386.9-459.5 | -7 to -2.84 |
| boxes with shrubs | 286.9-290.6 north, 286.8-290.4 south | -22 to -18.4, -6.2 to -2.7 |
| iron grates in the beds | 340.4-344.2, 373.9-377.5, 384-386 north; 330.8-335, 357.5-360.2, 382.4-386 south | inside the coping |
| stairs to the car park | 323.9-329.2, 378-382.9 north; 460.2-464.9 south | -20.95 to -19.5, -20.8 to -19.35, -4.6 to -3.1 |
| way down for cars | 304.2-323.7, open at the west | -7 to -2.6 |

The walk is beige asphalt to the crossing at s 291-301 and dark interlocking slabs east of it. Zebras: s 231-239 and 283-287 south, 283-288 north, 291-301 across the walk, 305-310 north, 322-327 south,
373-378 and 424-428 north, 377-382 south, 473-478 both, 481-489 before the monument. The stairs and the way down stand on the uncut ground with a picture of the depth in them (`stair`, `ramp` in `src/city/stands.js`):
a paving that opens the ground there should take those pictures away. At the ramp the old terrain dips by 0.7 m; the true walk is level.

## The east of the Rambla (s 209.5 to 488)
As the pilot up to the crossing at s 291 to 301; beyond it the promenade is of grey pressed tiles laid aslant (joints every 49.5 cm), large and small rounded squares by turns every 35 cm.
Read off the panoramas to s 394, each roadway with its own row of cameras: the north one lies 0.3 to 0.7 m higher. East of s 394 the car did not drive: kerbs run on straight,
crossings and the end by the Balco come from the orthophoto (0.3 m). Not seen: markings under parked cars and containers. The edge to the Balco is the outline in `public/city/balco.json`.

## The west of the Rambla (s -350 to -3)
Beige asphalt to s -50; then the island of the Herois, the octagon tiles from s -81 to -179, the round place at s -200, and octagon tiles again to the Castellers. West of the round place
both roadways lie about 1.5 m further to the south and north than in the pilot (kerbs at t -29.8, -23.8, -1 and 5.3).
Read off the panoramas; round place and islands also from the orthophoto. Guessed: kinds and heights of the trees (their feet are read, 0.3 m), markings under parked cars.
Not built: the fountain in the round place (a plain floor stands for it); the ramps and stairs of the car park are walls round a floor at street level.

## The upper town
Run `scripts/ground/ripoll_sud_ground.py` after `riudecols_ground.py`. The southern approaches to Plaça d'en Ripoll retain the existing grade. The eastern approach shares 4.90 m with Riudecols, whose western fade remains in place. Flag sizes, shaded courses, the lid position and the edges at the central widening are estimates. The widening and raised masonry are outside the survey.

| street | what |
|---|---|
| Major, from its foot | blue sawn setts of 12.5 cm in frames 3.85 m long; pale stone 40 cm wide down the middle and across; ochre slabs 43 cm wide along the houses; a drain across at s 50.6 |
| Merceria | two rows of cobbled squares with their diagonals, every 2.1 m; pale gutter between; ochre slabs in the south; red marble behind a red kerb in the north |
| Calderers | hand-cut blocks in courses of 26 cm at the sides; in the middle worn small pebbles between bands of dark cobbles, a row of stones every 3.2 m |
| Misericordia | west of Major as Calderers, east of it dark slabs |
| foot of Major | a square of pebbles in rounded borders of dark cobbles, a drain aslant, grey slabs round it |
| Pla de la Seu | reddish worn blocks in courses along the steps, a grey walk towards the front; asphalt from the east |
| Coques, Pare Iglesias | cobbled squares between rows of stone; in Pare Iglesias blocks at the sides |
| Merceria east of Calderers | black slabs with white veins |
| Plaça del Forum | travertine in courses of 40 cm, a low wall as a bench, a dig and beds of gravel round the Roman remains |
| Cuirateries, Abat | dark slabs in courses of 21 and 37 cm along the street, wall to wall |
| Plaça de les Cols | cobbled squares in a net of pale stone, 2.05 x 2.1 m |

Guessed: the middle of Cuirateries (the car did not pass; seen aslant from both ends), the empty plot in Calderers, how far every street
sinks to its middle (5 to 12 cm), the 15 cm kerbs of Merceria, what parked cars hid by the lane to the cathedral.
In the Forum the height of the bench (55 cm), the slabs in the north and the tree squares, and in the Pla de la Seu the walk in the east, are guesses; the floor by
the Roman wall is drawn level with the rest though it stands some steps higher. The great steps of the cathedral are not in this survey; the common edge is in
`local/landmarks/cathedral/ground_edge.md`.
The steps at the doors belong to the fronts (`step` in `src/fronts/ground.js`). The porch on the north of Merceria is not built: the plan has walls there.
The ball court of the school comes from the orthophoto, 0.5 m sure; its colour and the shrubs are guesses.

## Plaça de la Font
Axis `FONT` of `ground_views.py`, s from the town hall down to the road, t to the right hand. Houses at t -15.5 and +16.5.
Sandy slabs in courses across the square; both rows of trees stand in bands whose courses are turned round, beside a slit gutter (t -9.7 and +10.35); pits every 5.55 m from s 45.4.
The outline has four holes: stairs (s 23-27.5), stairs (s 104-109) and two ramps (s 119-137). They are real openings, built by `font.js` from the same numbers (`HOLES` in both files).
Steps of the town hall, axis `AJUNT`: landing 48.76, square 48.05 to 48.5, five treads of about 31 cm in the middle; the square rises to the north and swallows them one by one.
Measured: levels (LiDAR), edges and feet from the panoramas where the car drove (s 0-45, s 128-150, all the streets). From the orthophoto only: awnings and benches between s 45 and 128 (0.3 to 0.5 m).

## Cavallers, Nau and the lanes between
At Enrejolat 11, `nau_ground.py` extends the walk to the upper railing. On the street side only, `clearCircus` substitutes estimated street heights for the pit nodes (210, −42), (206, −42) and (202, −46). Paving and wheels share the correction. The base grid still shows the dip in `street_bumps.py`.

`scripts/ground/nau_ground.py` writes `public/city/ground/nau.json`: sandy slabs with panels of pebbles in Cavallers and Destral, dark slabs in Nau, Comte, Mediona and Natzaret, travertine in Enrajolat, sandy slabs in Ferrers,
asphalt in the Pallol. It joins `part_alta.json` without a seam and stops at the pits of the circus. Guessed: the panels of Cavallers at s 54-62 and 84-96 (burnt out in the pictures).

## The two levels at the foot of Carrer Major
`scripts/ground/ferrers_ground.py` writes `public/city/ferrers.json` and `ferrers.bin`: the curved road at the foot of Major with its steps on both sides, Plaça dels Sedassos, the terrace of the Misericòrdia and both ends of Ferrers.
Run it after `street_levels.py`, `part_alta_ground.py`, `font_ground.py` and `nau_ground.py`; none of them has an end towards it. Ferrers lies 4 to 6 m over the street below, one house away: the 4 m terrain
cannot hold both. As at the Balcó, its cells there have heights of their own, every 25 cm (`site.cells`), with the leap inside the houses; `src/landmarks/ferrers.js` puts them in and builds steps, walls and rails. The houses keep
`ground_houses.bin`; `views.World(real=True)` reads the finer heights too. Guessed: the lowest steps of the fan, how Ferrers comes down to the terrace, the kind of the tree in the west, places of tables.
The fine grid continues along the lower lane from x 170 to 205. Its estimated grade falls from 49.69 m to 49.46 m at x 183, then rises to 49.84 m. The transition to the upper level lies behind the north façades.

## Rambla Vella
`scripts/ground/rambla_vella_ground.py` writes `public/city/ground/rambla_vella.json`, on four axes (`VELLA`, `VELLA_MID`, `VELLA_LOW`, `VELLA_END`); it joins `font.json` in Sant Fructuós and Portalet. Dark pressed tiles, a pale band
that steps back round every tree, kerbs of limestone, elms. Guessed: kerbs behind parked cars and containers, Sant Agustí and Comte de Rius beyond 12 m, tree heights.

## Via de l'Imperi Romà

Run `scripts/ground/via_imperi_ground.py` after `rambla_vella_ground.py` and `catalunya_ground.py`. Both neighbours retain their outlines and fade only outside the shared approaches. Asphalt and paint meet their respective 13 and 14 cm drops. Run 1687 supplied the crossings and parking layout. Shaded kerbs, the fountain return, paint offsets, lamp spacing and cypress positions and sizes are estimates. The pebble motifs and school pavement bands are simplified.

## The four streets between the two Ramblas
`scripts/ground/side_streets_ground.py` writes `public/city/ground/side_streets.json`: Sant Francesc, Assalt, Comte de Rius and Girona (axes `FRANCESC_S`, `ASSALT`, `RIUS_S`, `GIRONA_S`), without an end where they meet
`rambla.json`, `rambla_east.json` and `rambla_vella.json`; a `vale` of 1 cm takes up the different `sunk` of the last. Run the three first. Guessed: kerbs behind parked cars, the spacing of the posts in Girona, and
in Comte de Rius, where no panorama was taken, how far the pale line and the slabs at the sides run (two photographs of 2018 and the orthophoto).

## Plaça Verdaguer
`scripts/ground/verdaguer_ground.py` writes `public/city/ground/verdaguer.json`: the square, Carrer d'August and Sant Agustí, all on the axis `VERDAGUER`, without an end towards its neighbours. `src/landmarks/verdaguer.js` (called by
`makeFont`) builds what stands there from the same numbers. The monument is `verdaguer_statue.js`: rock and woman baked by `scripts/landmarks/monuments.mjs`, ribbon and birds drawn in the game. No panorama was taken in the square: see the head of the script for what was read where and what was guessed.

## Carrer d'August
`scripts/ground/august_ground.py` writes `public/city/ground/august.json`: the street from Comte de Rius to Pau Casals in three stretches, between the pavings of the streets it crosses and without an end towards them, with the
mouths of the street at the school (axis `X`) and of Pau Casals (`C`), where it ends. Run `side_streets_ground.py` first. On foot and of sandy slabs down to Sant Francesc, then a lane of asphalt; `ring` is the old
pressed tile of its pavements. What was guessed is told at the head of the script.
`src/landmarks/august.js` builds the fence, gate and shrubs of the garden at the corner of Pau Casals.

## Carrer Unió
`scripts/ground/unio_ground.py` writes `public/city/ground/unio.json`: the street from the edge of `rambla.json` to both its ends at Plaça del General Prim, on the axes `A`, `B`, `C`, `E` and `F` of the script, with 18 m of every
street it crosses. `flower` is its pressed tile of 40 cm, a `band` of pale stone lies across every 4.6 m; Armanyà, Governador González and Reding have grey blocks without kerbs. What was guessed is told at the head
of the script. `src/landmarks/unio.js` builds what stands on the island: dragon trees, shrubs, signposts, the box of the traffic lights; also the walled empty plot at (-302, 296): wall, ground and beams are measured, the wall at its back is a guess.

`scripts/ground/pons_ground.py` runs after `unio_ground.py`. Pons d'Icart reaches s=277. The 5 cm ortho shows a transverse marking near s=64 and a crossing at s=69–77. Kerbs and flower tiles are extrapolated through glare; the dashed paint is only traced to s=56. Armanyà reaches s=128; the three bands are assumed to continue through the shaded crossing at s=60–70.

`scripts/ground/fortuny_ground.py` extends past Reding to s=182. The kerbs follow the house fronts at an estimated road width of 5.13 m beyond s=138. `scripts/ground/mallorca_ground.py` now ends at the east endpoint of the axis (s=408.53).

## Plaça del General Prim
`scripts/ground/prim_ground.py` writes `public/city/prim.json`, `prim.bin`, `prim_base.bin` and `prim_plot.bin`: the square with its island, terrace and forecourt, and the mouths of Gasòmetre, Rebolledo, Apodaca and Caputxins. Run it after
`street_levels.py` and `unio_ground.py`: it goes on from the edge of `unio.json` without an end. The nodes of the 4 m terrain (`NODES` in `street_levels.py`) are those that fit the ground of the LiDAR best. The forecourt of
the church lies up to 3 m over Rebolledo: as at Ferrers its cells have heights of their own (12.5 cm), with the leap inside the walls. `prim_base.bin` is the same ground without the steps, for the paving to lie on;
`prim.bin` has the steps, for feet and wheels, and is what `views.World(real=True)` reads. `src/landmarks/prim.js` builds steps, ramp, walls, beds, signs, panels, separators, fountain and umbrellas from the same numbers.
`prim_plot.bin` does the same south of Carrer dels Caputxins, where the plot of the Roman theatre lies 4 to 11 m under the street: the leap is inside the wall between them.
What was guessed is told at the heads of both. Not built: the remains of the theatre.

## Mallorca south
Run `scripts/ground/mallorca_sud_ground.py` after `mallorca_ground.py`. The south pavement falls short along 7.85 m of `c2831103CF5523B_4` in `local/city.json`. Continue Mallorca’s estimated panot and level to the wall with the usual 0.7 m allowance under the house.

## Gasòmetre
Run `scripts/ground/gasometre_ground.py` after Prim, Soler, Prim Sud and Unió. At the west end of `c3130107CF5533A` (−371.64, 307.10), `SHOP_CORNER` carries the flower tiles up to the two adjoining walls. The former footprint `253328393_47` left a wedge of exposed terrain here. The overlap under the walls is estimated.

## True levels of streets
The camera less 2.12 m lies 0.22 m under the ground of the LiDAR at 355 places of the old town (10 to 90 %: 0.19 to 0.27), so a street stands at camera less 1.90 m.
`street_levels.py` sets every corner of the cells that a street touches. Compare with the laser before and after; doors that end up sunk or hanging go into `local/reviews/`.

## What the ground is
`scripts/city/ground_kinds.py` writes `public/city/ground_kinds.png`: carriageway, shared, pavement, promenade, green, crossing, house or other, a number for every 25 cm. The surveys give it wherever there is one (`SURVEYED`);
elsewhere it is worked out from the open map and is a guess. Crossings are read from the white paint of the surveys, bars and dots. In the game `ground.kinds` (`src/city/ground_kinds.js`) tells the kind of any place.
Run it after every new or corrected survey, then `scripts/street/walks.py`, which draws the ways of the walkers along the middle of the ground for walkers, over the road only at crossings and never over green.
`walks_lane_check.mjs`, `zebras_check.mjs` and `shifts_lane_check.mjs` hold it to that.

## The data
`areas`: `k` surface, `h` height over the road, `o` and `a` origin and turn of the pattern, `p` rings. They never overlap (but for 3 mm at the seams).
`kerbs`: `k` granite, lime or coping, `h`, `w`, `p` line with the pavement on its right hand. `dips`: dropped kerbs. `slopes`: fall of the beds.
`outline`: rings of the stretch. `clear`: where the old terrain is cut out. `ends`: x, z, way in, and half its width: there the new ground dissolves into the old one
over `blend` metres and its heights follow. `sunk`: how far it lies under the terrain (0.12 if left out). `vales`: lines to which a street sinks. `fine`: size of the pieces that bend.
`things`: furniture seen in the panoramas; `drop` names the kinds of the map's furniture that they replace. `bare`: rings where no tree stands. `pits`: tree places. `cubes`: stone seats.
`trees`: `k` species, `at`, `h` height, `low` lowest leaves, `w` width of the crown, `full` share of its leaves, `lean` of the crown; all metres, read on the upright
plane of each row; the feet on the promenade from their bearings in two or three panoramas. The script keeps every trunk clear of the coping. `rows`: the strip (s0, s1, t0, t1) where they replace the trees of the aerial survey. Species are drawn by `SPECIES` in `src/city/trees.js`.

The ends of a survey (`ends`) reach only 2.5 m outside, so that one end does not cut a street behind it. Sideways they reach as far as their last number, half the width of the street: always give it.
Without it the end runs on along its line and dissolves whatever other street it meets. When a neighbour is surveyed later, look at the ends of the older surveys beside it.

## Heights
The road lies 12 cm (upper town 15) under the old terrain so that the pavements still meet the doors: at the walls the height is the terrain's, to about 1 cm. `makePaving` replaces `ground.top`, so it must run
before anything is stood on the ground.

## Tiles
Meshes are split into tiles of 32 m, in three steps (`SEEN`, `REACH`, `RIM` in `src/city/paving.js`):
- within 40 m every stone, joint of the kerbs and dropped kerb. These are laid while riding, tile by tile from 68 m on and a few ms a frame, and thrown away again beyond 96 m (`AHEAD`, `LEAVE`, `SLICE`);
  until they lie the plain version stays. The height for wheels (`standing`) does not come from them but from the plan itself, point by point when asked;
- to about 230 m the plain version: `plain` in the data (`plain()` in `ground_plan.py`), with small things left out and neighbours of one kind joined; paint, setts and
  cobbled squares (`OVER`) lie on it instead of being let into it;
- beyond, in patches over 25 m, the old terrain comes back.
A new small kind that is not worth a triangle from 40 m on belongs in `SMALL` of `ground_plan.py`. Keep the two lists `OVER` (there and in `paving.js`) the same.
Old kerbstones and paint that lie wholly inside a surveyed outline are not built at all (`src/city/hidden.js`), nor is the bed of the sea below 3 m, where the water is opaque. `?old=ground` builds them, to compare. Their slopes stay, for they come back with the old terrain in the distance.
One picture of 20 cm a pixel tells the old ground where to stay away, whatever the number of stretches; `userData.clear(object, true)` is for the terrain itself.

## Street extensions and shared ends

`scripts/ground/moragues_ground.py` surveys the head of the block on General Moragues and its two downhill streets to the southern junction. The shaded pavement, kerb heights and dropped kerbs are estimated. Regenerate after updating the parcels.

Run `scripts/ground/colom_ground.py` after Prat and Reding. It covers Cristòfor Colom from Prat towards the market ramp. The shaded kerbs, pavement material and kerb height are estimated.
Reding now continues west of Colom to s=-153. The road is flush with the shaded walks; widths and the transition to the market paving are estimated from the camera track.

Generate Smith before Martell and Torroja before Bach. Smith owns the crossing, including the paint. The change of level at Bach is estimated at 12 cm. On Ventallols, Sant Pau, the western approach to Pla de Palau and the eastern end of Plaça dels Carros, the surfaces continue those of the adjoining stretches where the views are in shade.

Run Figueres before Claret, both with `--keep-outline` to preserve the surveyed house lines at their shared junction. Run August before Pau Casals. The northern continuation of Casals estimates the kerbs behind parked cars. Regenerating from newer house footprints may shift the outline under the buildings.

Run `scripts/ground/figueres_patch_ground.py` after Cristina for the López Peláez benches and planting beds. Hidden edges, bench offsets and crossing height are estimated. In `scripts/ground/claustre_ground.py` the pavement past the ochre courtyard gate is estimated at 0.83 m including the kerb.

The surveys now include the mouths of Maliol, Vivaldi and the side street at s=226 on Companys, Port up to Reial, Smith towards Nou de Sant Pau, Reial towards Comerç and Cartagena to its T junction. Near Rovira, Salut, Torroja and Via Augusta the surveys stop at the terrain or imagery limits. Kerb locations in shadow and widths at the ends are estimates; see the individual survey scripts.

Run `mendez_pons_ground.py` after `pons_ground.py` for Méndez Núñez between Armanyà and Pons d'Icart. Panel spacing, tile sizes and bollard offsets are estimates.

Run `destral_ground.py` after Nau and Part Alta. The frame widths, widening and shaded transverse rows are estimated from nearby panels.

Run `mendez_nord_ground.py` after Rambla and Pons. The shaded panel widths and spacing are estimates based on the Armanyà entrance and the orthophoto.

Run `fortuny_gas_ground.py` after Gasòmetre, `reding_fortuny_ground.py` after Fortuny, and `fortuny_mid_ground.py` after both Fortuny and Fortuny Gas. Kerb returns, tile sizes and the parking edge in shade are estimates. `cervantes_unio_ground.py` runs after Unió and `cervantes_soler_ground.py` after it; Fortuny Mid shares its crossing with the latter, in either order.

Run `governador_corsini_ground.py` after Corsini, then `governador_colom_ground.py`. The pedestrian paving follows the existing terrain. Tile sizes, the drain width and the ends of the dark courses near Colom are estimates.

### Carrer d'Ixart

Run `ixart_ground.py` after `rambla_west_ground.py` and `august_ground.py`.
The connector uses both pairs of kerb endpoints. Kerb positions behind parked cars,
the slab repeat and the worn parking dashes are estimates.

At the foot of c3733701CF5533D the nodes are fitted to the LiDAR. Node (278, 6) keeps its old height, since raising it would lift the edge of the circus excavation by up to 2.4 m:
`SHELF` in `src/landmarks/circus_head.js` therefore gives the pavement between the fence and the corner heights of its own (that node at 57.05, 0.10 m from the 74 laser points on average), stopping at the edge of the excavation.
The same place lays the slabs along the house and the concrete slope to its garage. Guessed: the rubble face under the edge, and the reach of the slope, 0.35 m before the wall where the real one lies inside the reveal.

Run `nau_east_ground.py` after Nau for the approach to the Pretori. The grey slab sizes and free edges near the planting are estimates.

Run `claret_corner_ground.py` after Claret. The panot continues along parcel 3038203; the kerb alignment behind parked cars and the width of the parking strip are estimates.

## Access and surface checks

List both ends of the street, side entrances, changes of level and the edges shared with landmarks. For each connection:

Run `python3 scripts/ground/street_bumps.py Enrejolat --top 10` with the street name. Omit the name for a citywide ranking. This screens the base grid only: verify peaks in the game, where terraces and excavations may override that grid.

1. Save eye-level views looking both ways and down at the join. Include both landings and the first and last step. Repeat at a distance to check the simpler mesh. Look for daylight under the floor, exposed terrain and seams behind kerbs.
2. Walk from several metres before the entrance to several metres past the exit and back using normal controls. Check the middle and both margins of the usable width. A camera moved along a path bypasses collision. Check that rails stop at the opening, their collision segments agree, and the player cannot fall through the protected edge.
3. Sample `ground.top` along and across the path at 25 cm intervals. Compare consecutive slopes and the departure from a straight grade over 2 and 4 m. Inspect sudden reversals, isolated peaks and dips against camera levels and LiDAR. Separate stair risers, kerbs, drains and real changes of grade. Keep the measured fall; adjust only unsupported deviations through `street_levels.py`. Check nearby thresholds, crossings and excavations again.
4. Record path endpoints, directions, failed positions and remaining uncertainties in the PR. A blocked entrance or open seam needs repair and a repeat walk before delivery. For example, at Enrejolat walk the western stairs as well as the eastern landing.

## Another street
1. `Axis(a, b)` in `ground_views.py`, then `mosaic`: where two roadways lie at different heights read each with its `row` of cameras; with a `lift` for pavements, with `slope=True` on a hill (it takes the fall from the camera of the car).
   The panoramas are turned by `TURN` (`views.py`); the Rambla was read before that was known, up to 10 cm off at 5 m.
2. Where two surveys meet: no `end` on either side, and the neighbour in `beside` of `Plan.write`, so that no strip of old ground is left.
   A survey script on `ground_plan.py`; `part_alta_ground.py` is the example. The outline is the free space between the houses of `local/city.json`, 0.7 m into them.
3. Check that it says `missing 0.0`, draw the areas over the house plan, and look for lanes that end too early.
4. Add its name to `src/city/pavings.json`.
5. New surface: a name in `KINDS`, the same name in one of `FAMILIES` (the one it mostly lies beside) and a branch in the shader of `paving.js`, always written `vKind == K_NAME`: every family has a shader of its own, from which the branches of the others are taken out. New kerb: a cross-section in `STONES`.
6. Compare with `house_check.mjs`; judge colours in the sun and in the shade. The shader warms the light in the shade (by `aomap_fragment`), measured against
   26 spots in the panoramas; do not make a stone warmer to mend a blue shade.

## Levels
The terrain came from a model stepped in whole metres, so streets climb in terraces. `scripts/ground/lidar_levels.py` mends that for surveyed streets, a group of pavings at a time:
0. Once on each machine: `points FOLDER` reads the six LiDAR tiles (`docs/data.md`) into `local/lidar/ground.npy`. The survey of the street must be written and registered first: it says how high each surface lies.
1. `measure NAME PAVING ...` takes the ground points of the ICGC LiDAR on those pavings, less the height that the survey gives each surface there, and finds the nodes of `ground.bin` that fit them
   best. Nothing is smoothed by eye. Where the laser has no points the ground runs straight between those that do; points more than 12 cm off the fit are left out. It writes `scripts/ground/levels/NAME.json`,
   and names the places that move by more than a metre.
2. `apply NAME` sets them in `ground.bin`. Beside the paving the ground takes the height the laser tells there (`beside` in the file), so that banks go with their street, and is the old one again 24 m away. It moves `ground_houses.bin` by as much: a house counts its heights from the foot of its walls.
   Landmarks with heights of their own stay. Running it twice changes nothing more.
3. `python3 scripts/ground/level_check.py PAVING ...` compares with the last commit: bumps, laser, cameras, doors and houses. Mend what is `BAD`, or name it here with its reason:

   | It says | Mostly it is | Do |
   |---|---|---|
   | nodes move by more than a metre | a street that is truly sunk, or the laser on a ramp, an underpass, a garden over a wall | `level_check.py look x,z`; what is no street goes into `HOLES`, then measure again |
   | over 10 % of the points off one paving | the survey lies in a bank or over a wall | correct the edges in the survey, and the traffic lanes if they then lie outside; not the levels |
   | houses move or tilt by a metre | a large building between two levels | leave the street out and say so; never push it through |
   | a street gets worse | hand-made ground beside it: great steps, a landmark | measure a smaller group that stays away from it |
   | doors sank | a long wall described with the old slope | correct `h0` of those openings |
4. Look at the street, its doors and the roofs of houses between two streets, whose walls may move by different heights. An eave may then stand a little off its roof.

The height of the camera of the panoramas (less 1.90 m) knows nothing of the laser: on Reding the two differ by 2 cm (standard deviation), before by 28.
A node with fewer than 20 points is taken over by a later group that touches it, so that streets meet. Where the laser saw something under the street (the ramp of a car park), its outline goes into `HOLES`
and the ground is bridged there: look at every place where the fit moves a node by more than a metre on the orthophoto before believing it.

Done so far (`scripts/ground/levels/`, January 2027): `reding`; `centre_west` (Governador González, Corsini, Colom, Soler, Cervantes, Fortuny, Gasòmetre); `north` (Salut, Cementiri, Nàstic, Ernest Lluch); `casals` (Pau Casals, Ixart); `moll` (Gremi de Marejants, Moll de Costa).
Tried and left out: `part_alta` (Carrer Major got better, Pla de la Seu and its steps worse), `roser`, `pons` and `jaume` (whole buildings would move by metres). `side_streets` and `verdaguer` have every node set by `street_levels.py` already.
The lane of Camí de la Salut is drawn up to 2.5 m inside the bank south of it at x 283 to 332 and 402 to 459, so it is still uneven there: its survey and its traffic lanes have to move first.
