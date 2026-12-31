# Fronts: how a real house front is described and built

A front is read by eye from its plate (`local/plates/<wall>.jpg`, larger single views `<wall>_v0.jpg`, `_v1`, `_v2`),
written down as `local/fronts/<wall>.json`, and built by the modules in `src/fronts/`.
Goal: someone who knows the street recognises each house; close up it is crisp, solid geometry. Never paste photographs.

## Measures
Metres. `x` runs from the left end of the wall as seen from the street, `h` up from the pavement, `o` outward from the wall.
The rulers on the plates give x and h directly. Colours are sRGB `[r,g,b]`, 0-255, as the thing looks in plain daylight
(not in shade, not blown out). A skin is `{"m": material, "t": [r,g,b]}`,
with `"turn": 1` when the grain runs the other way (travertine with upright veins, lying wood),
and `"wear": 0-1` when it is cleaner or dirtier than usual for its kind (0 clean, 1 very stained).

Materials: stucco_smooth stucco_rough stucco_old ashlar ashlar_rough rusticated travertine marble granite granite_polished
brick_red brick_brown brick_yellow brick_thin concrete concrete_board tile_ceramic tile_variegated tile_mosaic tile_floral panel wood_varnished
wood_painted wood_old metal_painted metal_brushed metal_rust slats_roller slats_wood shutter_metal fabric roof_tile plain rubble masonry_old
(rubble: irregular pale stones of mixed sizes in lime mortar, as in plinths and garden walls; masonry_old: the medieval upper town,
roughly squared golden limestone in uneven courses, almost flat, with flush pale mortar and a few remains of render; `wear` above 0.7
adds the black crust of old stone. Give the colour of the wall as it looks in sun: brick_thin, rubble and masonry_old show their tint)

Rubble takes `"size": "small|medium|large"` and `"shape": "flat|rough|round"`: `{"m": "rubble", "t": [204,160,114], "size": "small", "shape": "flat"}`. flat: broken stones lying in much mortar, as in the old town;
rough: the same, less flat, with narrower and darker joints; `wear` darkens the joints of both; round: large rounded ones. Left out, walls of the zones major and part_alta get medium and flat, all others large round ones.

`tile_variegated`: horizontal ceramic tiles (30 × 15 cm) with strong colour variation between pieces. Give the mean tint in `t`.

## The file
```
{"wall": "1047_0_0", "note": "one line: what makes this house itself",
 "sections": [ Section, ... ]}      // left to right; the drawn wall often holds part of a neighbour: one section per real house
Section = {
 "x0","x1","top",                   // top: height of the wall's upper edge (parapet included)
 "skin": Skin,                      // main wall
 "base": {"top": 4.2, "skin": Skin},              // ground floor, if it differs
 "bands": [{"x0","x1","h0","h1","skin","out":0.0}],   // other areas of another skin, or standing out by `out`
 "trims": [Trim], "windows": [Window], "balconies": [Balcony], "ground": [Ground], "extras": [Extra] }
```
Repeats: any item may carry `"xs": [..]` and/or `"hs": [..]`. The item is then copied so that its x0 (or x) takes each value
of xs and its h0 (or h) each value of hs. Give x0,x1,h0,h1 for the first one.

Trim = `{"type", "x0","x1","h0","h1","out","skin","style"}` with type:
cornice (style: plain | moulded | dentils | brackets | eaves_wood | eaves_tile | brick_corbels), string (thin course),
plinth, pilaster (style: plain | fluted | capital; `flare` adds metres of projection along a cubic curve towards the head of a plain fin), quoins, panel (sunk or raised frame; style: raised | sunk),
(eaves_tile: a `skin` of tile or brick colours the tiles, any other the mortar and the cove between them)
relief (carved ornament; style: garland | shield | figure | rosette | scroll | frieze), bracket, parapet, balustrade, pediment, slab_edge, joint.

For `eaves_wood`, `rafterPitch` is the approximate beam spacing in metres (default 0.52). `panelSkin` replaces the overlapping boards with a continuous painted soffit; optional `panelLines` gives the skin of the double border between rafters.

Gable = a trim `{"type": "gable", "x0","x1","h0","h1","style": "round|segment|ogee|bell|shouldered|stepped|pointed", "thick": 0.3, "skin", "coping": {"h": 0.12, "out": 0.08, "skin"} or null, "finial": {"style": "ball|spike|urn|leaf", "h": 0.6, "skin"}, "holes": [{"x0","x1","h0","h1","head": "circle"}]}`:
wall over the `top` of a section (h0, if left out) with a coping along its edge. Any other crest: `"points": [[x, h], ...]` from left to right instead of x0..h1, joined by a curve; a third number 1 marks a corner (`[15.3, 5.3, 1]`), style "straight" joins all by straight lines.

Column = a trim `{"type": "column", "x0","x1","h0","h1","out": 0.1,"style": "round|square|octagonal|battered","capital": "plain|moulded|leaves|scrolls|none","base": false,"skin"}`: free or half in the wall, `out` is where its axis stands.
Wedge stones = a trim `{"type": "voussoirs", "x0","x1","h0","h1","n": 7,"key": 0.05,"out": 0.03,"skin"}`: a flat arch over an opening, h0 its head; with `"head": "round|segment|pointed"` and `"w": 0.3` a ring round that opening (its own x0..h1).

Window = `{"x0","x1","h0","h1", "head": "flat|segment|round|pointed|parabolic|circle", "depth": 0.2,   // depth is measured from the face of the wall there, bands included
 "frame": {"skin": Skin, "leaves": 2, "transom": 0.45 or 0, "bars": 0},        // transom: height of the top light; bars: glazing bars a leaf
 "shoulders": 0.15,                              // optional, with a flat head: radius of the rounded upper corners of the opening
 "reveal": Skin,                                 // optional: the cheeks of the opening, else as the wall
 "surround": {"style": "none|flat|moulded|stone|ears", "w": 0.15, "out": 0.05, "skin": Skin, "round": 0.25, "arch": 0.09},   // both optional, with flat: radius of the outer upper corners of the frame; arch: how much its top edge rises in the middle
 "hood": {"style": "none|straight|pediment|curved|brackets", "skin": Skin},
 "sill": {"out": 0.1, "skin": Skin} or null,
 "blind": {"type": "none|roller|persiana|louvre_folded|louvre_open|louvre_closed|cord|curtain|awning", "down": 0.0-1.0, "skin": Skin, "square": true},
          // square, optional: open leaves stand square to the wall; louvre_folded: two narrow ones a side, louvre_open: one whole one a side
 "glass": "home|dark|curtain|bright",            // dark: offices, no curtains; home is meant when left out
 "grille": null or {"style": "bars|ornate|fan|belly", "out": 0.18, "skin": Skin}}`   // fan: iron rays from the middle of the foot, for round heads; belly: close bars swelling out by `out` over the foot, with scrolls between rails
`"leaded": {"cols": 5, "rows": 9, "style": "squares|lozenges", "colours": [[r,g,b], ...], "share": 0.35, "border": true}` in a window: small panes in lead; `share` of them coloured, `border`: the outer ones all.
For `cord` blinds lowered beyond 35% on an open balcony with a non-solid rail, `"overRail": true` drapes the blind over the rail; `false` keeps it flat. Omit for seeded variation.
A curtain of strong colour (`"blind": {"type": "curtain", "skin"}`) shows its colour; pale ones all look alike.
h0 is the foot of the opening; a balcony door reaches the balcony floor.

Balcony = `{"x0","x1","h", "out": 0.6, "shape": "straight|rounded|bowed", "plan": [[x, out], ...],   // plan, optional, see below
 "slab": {"thick": 0.15, "style": "plain|moulded|stone", "skin": Skin}, "brackets": {"style": "none|scroll|iron|block|quarter|ess", "n": 2, "skin": Skin, "w": 0.14, "h": 0.6, "full": true},
 "rail": {"type": "iron|solid|glass|balustrade|mixed", "style": "plain|twisted|turned|rings|scrolls|belly|outcurl|panel|lozenge|wrought|horizontal|mesh", "h": 1.0, "skin": Skin,
          "foot": "scrolls|rings|interlaced|turned", "foot_h": 0.22, "head": as foot, "head_h": 0.14, "cast": true},   // optional band along the foot of the bars; turned: short balusters under a second rail
          // head: such a band under the handrail; cast: cast iron, broad and dense (best with turned or plain and a foot of 0.25-0.35), wrought iron when left out
          // turned: slim iron balusters; outcurl: rods curling outward at the top; lozenge: crossed rods; wrought: great rings and scrolls over the whole height; a balustrade takes plain (turned) or square (with solid end piers)
          // mesh: wire mesh one sees through, in frames between posts in pairs; optional `"mesh": Skin` (the wire, else a darker rail) and `"posts": [x, ...]` (the pairs along the front)
          // type "glass": optional "frosted": [174, 194, 183] gives opaque etched panes at every distance. The skin colours the frame.
          // type "solid": optional curl in metres projects the foot outwards, up to a quarter of the rail height.
          // type "solid", style "square_perforated": folded sheet with square holes (39 mm on a 72 mm grid), narrow top and bottom rails and corner posts. Use a metal skin. Solid from afar.
 "closed": null or {"h1", "frame": Skin},        // glazed-in gallery (tribuna); optional closed.panes: counts per plan edge for full-height sliding panes behind the rail
 "stays": {"xs": [3, 5], "h1": 7.6},             // optional: iron posts from the rail up to h1, strutted to the wall
 "plants": 0-1, "flowers": 0-1}`   // h: walking level; flowers: boxes hung on the rail; plants over 0.8: grown over, 1 a dense mass hanging over the rail
Brackets: quarter: a hollow quarter round (`full`: bulging), ess: an S; `w` and `h` for these two only.
`plan` replaces `shape` where ends run aslant or a bay turns the corner: points from left to right as seen from the street, `x` along the wall and `out` from its face,
first and last where it meets the wall. A corner balcony or bay is written whole on one of its two walls: beyond the end of the wall `x` goes on, and a negative `out` lies
back along the other street, e.g. at the right end of a 10 m wall `[[9,0],[9.4,0.8],[10.4,0.8],[10.8,0.4],[10.8,-1]]`. Beside or on a band that stands out the slab runs back to the face of the wall by itself, without moulding. Still give x0, x1 (the part on this wall) and out (the greatest).
Masonry bay: `"closed": {"h1", "wall": Skin, "windows": [Window]}`, without rail. Its windows take also `"face"`: "front" | "left" | "right", or a number counting the sides from the left;
their x runs from the left end of that side, their h from the walking level `h` of the bay; xs and hs work. One bay may be several storeys high.

For an oblique face on a projecting section, add `facets` to the section. Each facet is a section with `from` and `to` in `[x, out]` metres on the parent wall, `low` and `top` above the same foot, and optional `return` (`left` or `right`) to close an exposed end. Its windows and trims use x measured along the slope from `from`. The top and underside close back to the parent wall.

Upper storeys standing out = `"upper": [Upper]` beside `sections`, for a house whose floors above the ground floor have another outline than the plan:
`{"h0": 4.0, "plan": [[x, out], ...], "back": [[x, out], ...], "under": Skin, "roof": {"h", "skin"}, "sides": [[Section, ...], ...]}`. `plan` runs from left to right as seen from the street, in x and out of this wall;
it may turn corners, step back and run in for loggias. Each of its sides is a wall of its own with the sections `sides[i]`: x from the left end of that side (0 to its length if left out), o from its face, h as everywhere, all lists of a section.
`back`: the points that close the outline from its right end behind the wall to its left end; underside (`h0`) and roof (`roof.h`; what stands higher gets an inner side) fill it.
Optional `roof.coping: {out, thick, skin?}` follows the street outline with mitred corners. Projection and thickness are in metres; the skin defaults to the roof finish.
Where two walls of a house meet, let both outlines end in the same point; a corner loggia is written on one of them. Two undersides that only touch let light through: give one a point of `back` under the other and lay it 4 mm higher. The `sections` of the wall keep the height of the house in `top`: the roof and the far version take it from there. Keep the outline in front of the wall (`out` over 0).

Ground = `{"kind": "door|shop|roller|garage|gate|passage|window|porch|glazing", "x0","x1","h0","h1","head", "depth",
 "skin": Skin,             // the door leaf, shutter or shop frame
 "style": free words, e.g. "carved double door with fanlight", "leaves", "fanlight": height or 0,
 "surround": as for windows, "inside": one of the rooms below,
 "sign": null or {"text","x0","x1","h0","h1","out": 0.1,"board": [r,g,b] or null,"ink": [r,g,b],"font": "sans|bold|serif|script|condensed","lit": false}}`

Glazing (`"kind": "glazing"`): one frame filling an arch, the same panes over door and window: `"grid": {"cols": 6, "rows": 6}`, `"panel": 0.6` (solid foot), `"transom": 2.1`, `"door": {"x0","x1","h1": 2.1}`, `"bar": 0.045`, or `"leaded"` as for windows; `skin`, `inside`.

Porch or arcade (`"kind": "porch"`): real openings with a room behind them, open to the street. The openings are `x0,x1,h0,h1,head` with `xs` for a row, or `"openings": [{"x0","x1","h1","head"}, ...]`
when they differ; a row is one porch. `h0` is its floor. Further fields, all optional:
`"thick": 0.5` depth of the wall or piers; `"deep": 3` from there to the back wall; `"inner": [x0, x1]` where its side walls stand; `"plan": [[x, out], ...]` any other room, from the left, `out` negative;
`"floor"`, `"wall"`: Skin; `"ceiling": {"style": "flat|beams|beams across|vault", "h": 4.1, "skin", "beams": Skin, "size": 0.16, "pitch": 0.6}`; `"light": 0.62` how bright it is inside;
`"piers": {"style": "square|round|octagonal|battered", "w": 0.4, "foot": 0.7, "capital": "plain|moulded|leaves|scrolls|none", "base": false, "skin"}` between openings less than 1.6 m apart (`foot`: width below of battered ones; `"at": [x, ...]` for columns inside an opening);
`"back"`, `"left"`, `"right"`: what stands on those walls, with the lists of a section: `{"skin", "bands", "windows", "ground", "extras", "trims"}`; or `"open"` for no wall there. On the back x is that of the front; on the left wall it runs inward from 0, on the right one from the back outward.
For example, behind a porch from x 3 to 5, a centred metre-wide door runs from x 3.5 to 4.5. The bundler warns when a rear ground opening falls completely outside a rectangular porch.
For a rectangular porch with alternating floor tiles, add `"checker": {"size": 0.26, "t": [40, 40, 40]}` to the floor skin. Size is in metres and `t` is the second colour.
For a straight through passage with `"back": "open"`, set `level` near the entrance pavement and `exitLevel` to the rear pavement height above the same wall foot. The floor slopes between them when the entrance joins the street.
A corner porch is written whole on one wall with the side towards the other street `"open"`; on that other wall write its arch as a porch with `"deep": 0`. Set `thick` alike on both.
`{"kind": "porch", "x0": 6.8, "x1": 8.8, "xs": [6.8, 9.35, 11.9], "h0": 0.15, "h1": 3.6, "head": "round", "piers": {"style": "round", "w": 0.4, "capital": "leaves"}, "ceiling": {"style": "beams"}, "back": {"ground": [{"kind": "door", ...}]}}`
The rider can go in where an opening is 1.2 m wide or more and its floor is within 0.4 m of the street; the paving is cut out there and the floor meets the street by itself.
With `"stepped": true` the floor stays level at `h0` and ends in a step over a sloping street: `h0` then lies no lower than the pavement at the higher end of the opening. From one porch into the next: a `porch` with `"deep": 0` in the `ground` of `left` or `right`, on both sides of the party wall.
Head "chamfered": flat with both upper corners cut off aslant, `rise` metres.
`"rise"`: height of the curve of a segment or pointed head, for windows and all openings of the ground (else a third or 0.85 of the width).

Shop styles also know "poster" (or "red sale poster"), "picture poster" and "no poster".
A sign (here or in extras) may have `"style"`: "oval", or "curved top" with `"rise"` (metres its middle stands over its ends; h1 is the middle); "outlined" adds a line in `ink`. Both need a `board`. A sign may carry `"text2","ink2"`: more letters of another colour on the same line.
`depth` is counted from the face of the wall at that place, bands standing out included.
Old doors: "old wooden (double) door" with "two panels" (three, four, six, eight) or "stepped panels" (mouldings with stepped corners) or "plank", and the ironwork it has: "knocker", "iron ring",
"studs" / "studded", "strap hinges", "letter slot", "kick plate", "low panel", "no knob"; the iron is black unless "brass". Any of these words but "plank" gives such a door: no glass, no bar, no bell unless named.
"old iron and glass (double) door": sheet below, dark glass behind bars above, "with scrolls" or plain; "to the ground" for glass all the way. Both take "fanlight with scrolls"; old wooden ones also "open entrance hall".
Any opening of the ground may carry `"reveal": Skin` (its cheeks, else as the wall), `"shoulders": 0.2` (radius of rounded upper corners, with a flat head) and in its surround
`"foot": 0` (height the jambs run down to, past the foot of the opening: the pavement or a plinth) and `"round": 0.3` (radius of the outer corners of a flat surround; else square).
Any built room takes `"goods": [[r,g,b], ...]` (the colours of what is sold) and `"walls": [r,g,b]`.
Rooms (`inside`; a shop without one is dark), built behind clear glass: "food" (neutral: a counter and a few shelves), "ice cream", "bakery", "restaurant" (white cloths), "cafe" (bare tables), "supermarket", "pharmacy",
"rails" (clothes on rails; also "boutique"), "shoes", "jeweller", "optician", "empty" (to let), "hairdresser". Drawn on the glass, cheaper: "clothes", "bar", "office", "chemist", "bright", "dark".
Seen through shutters, gates and doors the built ones become the nearest drawn one. Style "cakes" puts a glazed counter of cakes behind the pane.
Door glass is dark with nothing behind it unless `inside` names a room or the style says "curtains". "dark glass" and "plain bars" ("upright bars", "horizontal bars", "crossed bars", "plain grille")
mean just that: no curtains, scrolls or bell, unless the style names them ("fanlight with scrolls", "bell"); "low panel" for a solid foot; "flush" for a leaf without glass.
A small `plaque` beside a door stands for its bell board: no other is added.
Door styles "open entrance hall" (or "zaguan"): leaves folded back in a small hall with a glazed inner door; with "stairs", "half open" (one leaf shut), "3 m deep".
Roller styles: "chain grille" (wire scales over a low sheet), "half mesh half sheet", "sheet to 1.2 m" (height above the pavement), "full mesh", "perforated" or "see-through" (slots in the laths),
"see-through bars" (tubes tied by uprights). Gate style "folding scissor grille".

Extra = `{"type": "downpipe|ac|awning|sign|blade_sign|lamp|flag|cable|vent|plaque|camera|house_number|alarm|antenna|plants|shade|poster|graffiti|cash_machine|canopy_letters|terrace_canopy|fence|net|planter|ivy|cables|mural|stay", "x0","x1","h0","h1","out","skin","text","style","ink"}`
- ac: an air conditioner with its fan; style "plain" (or "cupboard") for a closed box with a door, "double cupboard" for two doors (or `"doors": n`, 0 for none), "meter box" for one with a small dark window.
- downpipe: `"sleeve": true` (or a Skin) for the stouter iron pipe of the lowest 1.9 m, only where there is one.
- bar: any straight member, slanting too: `{"type": "bar", "line": [[x, h, out], [x, h, out], ...], "w": 0.2, "d": 0.24, "style": "round|square|H|timber", "skin"}`; more than two points: one after the other; `xs`, `hs` place its first point. "plate": with foot plates.
- turned: turned work standing free round an upright axis: `{"type": "turned", "x", "out", "rows": [[radius, h], ...], "skin"}`, rows from the foot up, h above the pavement: globes, drop-shaped lantern glasses, posts, caps. `"stripes": {"r", "h0", "h1", "colours": [[r,g,b], ...], "repeat": 2, "turns": 0.75}`: bands wound round a drum, as on a barber's pole.
- fruit_stall: a greengrocer's table: x0..x1, h0 (floor) to h1 (edge of the front crates), front at `out`, `"deep": 0.9` back from there (it may reach into an open shop), `"rows": 3` of crates rising by `"rise": 0.4`, `"crate": 0.4` wide; `"goods"`: colours of the fruit, `"cloth"`, `"boxes"` (plastic crates below), `"wood"`: Skins, `"fall": 0.24` of the cloth; `"hang": [[x, h0, h1, out], ...]` strings of fruit. For an open shop put it before a `porch`.
- scaffold: x0..x1, h0..h1, from `"from"` (0.25) to `out` (1.1) before the wall; `"bay": 2.5`, `"lift": 2`, `"boards"`: Skin; style "crossed" braces, "no braces", "no boards", "open top". Hang a `net` with the same `out` before it for cloth.
- tower: a steel shoring tower, x0..x1, h0..h1, from `"from"` (0.3) to `out` (1.8), posts `"w": 0.2`, braces `"thin"`, a belt every `"lift"`; style "raking" (its front leans, the foot `"rake": 1.5` further out), "crossed", "square" or "H" posts. The belts along the wall are bars.
- dome: `{"type": "dome", "x", "out", "r", "h0", "h1", "style": "round|pointed|onion|cone|bell", "skin", "drum": {"h", "windows": 8, "head", "skin"}, "rim": {"out", "skin"}, "lantern": true or {"h","r","skin"}, "finial": {"h","style","skin"} or null}`; `out` is where its axis stands (less than 0: behind the wall),
  h0 the foot of the drum, h1 the tip; "eight sided", "six sided", "square" for a turret; "ribbed" with `"ribs"`: Skin.
- patch: fallen plaster: x0..h1 and the `skin` under it (rubble, brick_red); its outline is irregular by itself and its edge crumbles, or `"points": [[x, h], ...]`.
- painting: coloured shapes on a wall, a shutter (its laths show; one that reaches past the shutter hangs before it) or, with `out` over 0.1, a printed cloth before a scaffold. `skin`: the ground. `"shapes": [{"t": [r,g,b], "points": [[u, v], ...], "curve": true}, {"t", "circle": [u, v, r]}, {"t", "box": [u0, u1, v0, v1]}, {"t", "text", "box", "font", "weight"}]`, u and v from 0 to 1 in the box, later ones on top. 5 to 25 shapes are enough.
- banner: cloth on a pole square to the wall: `x`, h0, h1, `"from": 0.12`, `out`, `skin`, `text`, `ink`; style "along" (words run up), "pointed", "swallow", "two poles".
- fan_grille: iron rays over a door: x0, x1, h0 (foot), h1, `out`, `skin`, `"rays": 9`, `"rings": 3`.
- lamp style "three discs" (`"lamps": 3`, `"r": 0.3`): scrolled arm with flat white dishes, as in Carrer Major; h0 the foot of its wall plate.
- awning style "half dome": a quarter ball of cloth on ribs. Any plain awning: `"slope": {"text", "ink", "font", "h0": 0.2, "h1": 0.8}`, words on the slope itself (shares of it from its lower edge).
- Letters of signs, awnings, banners and paintings: `"weight"`: "light", "heavy" or 100-900; `"spacing"`: 0.1 to 0.4 of their height; `"slant": true`; several lines with ` | `.
- `"from"` works on signs, posters, plaques and the like without `turn` too: metres before the wall, less than 0 behind it. A sign without a board follows a negative `out` in the same way; one with a board does so inside an opening, as far as its pane.
- For a `sign` in `extras`, omitting `board` uses `skin.t` or, if absent, `[226,224,216]`. Set `"board": null` for letters alone. `bundle_fronts.py` warns when the contrast ratio of `ink` against the default board is below 1.5:1 and `text` is nonblank.
- A sign without a board on the board of another sign stands on the face of that board; its `out` still counts from the wall.
- lamp: an old lantern, unlit; style "standing" (on top of its arm), "six sided", "lit"; "one globe", "two globes", "three globes", "four globes" on a scrolled arm; "long arm with scrolls": the open four-sided lantern of the upper town on its level arm (h0 the tail under the wall plate, h1 the chimney, x1 - x0 the width of the roof, `out` to its far edge);
  "bell" for a small bell on a bent arm; "flood", "spot", "modern".
  The box holds lamp and bracket together, `out` is the reach of the arm.
- flag: style "senyera", "estelada", "spain" or the colour of `skin`; on a pole, or "hung" flat at `out` (a railing); stripes run down when it hangs taller than wide, or say "upright" / "lying".
  "banner": hung cloth with `text`, `ink`.
- cable: a few thin lines. cables: a thick untidy bundle: lying it fills the box and sags, upright it runs straight and close; style "coil" adds a coil at its left end.
- mural: a painting; style "hearts", "landscape with arches" or "sunflower"; `skin` its ground, `ink` its main colour. Murals and graffiti over a roller or garage lie on the shutter.
- blade_sign: board, text and ink on both sides, edges a darker shade of the board ("steel" for a metal rim), x1 - x0 its thickness; style "round" for a disc, "cross" for a chemist's;
  "rounded" corners, "outlined" (a line in `ink`), "along" (words run up the board), `"lean"`: degrees its top leans away from the wall ("slanting": 25). poster: colour from `skin`; style "black frame" or "frameless"; "picture": a pale sheet with a dish in large soft shapes, "picture products" with bottles, `text` in a line above; "face", "hand with bottle", "plain" (words only); else fields of colour.
- graffiti: painted `text`, or loops without one, in `ink`. canopy_letters: stand `out` from the wall, h0 is the top of the canopy; `text2`, `ink2` as for signs.
- plaque: style "no parking" for the white plate with the disc, `text` below it if there is any.
- Words shrink to fit their board, width and height, with a small margin; without a board they stay within x0..x1, h0..h1. Style "filling" (sign, blade_sign) makes them as large as the board allows.
- `"turn"`: degrees about the upright axis, for sign, poster, plaque, house_number, graffiti, mural, alarm, vent, camera, cash_machine. More than 0: x0 stays and the right end goes back from the street
  (90: on the left cheek of a porch); less: x1 stays and the left end goes back (-90: on the right cheek). x1 - x0 is the true width; `"from"`: metres that upright stands before the wall (less than 0: inside a porch).
- graffiti styles: "filled": fat letters of `text` (or signs like letters) in `"fill"`, every other one in `"fill2"`, outlined in `ink`; "tag": thin, by hand, "underlined". On a shutter its laths show through. Whatever the style, a graffiti is drawn, not built: its strokes go into the pages of the letters (`drawn` in `ground.js`, `STROKES` in `core.js`), and each colour is one quad, tinted like a wall. The shapes of paintings, murals and posters go the same way (`shapes` in `core.js`) where a colour saves 20 triangles or more; simpler ones, and those over 2 m high, stay flat shapes.
- net styles "see-through" (a close mesh), "thin" (a veil of threads, windows show behind), "torn" (holes and rags), or both.
- blade_sign "cross" with `ink` (the cross in the middle), `"light"` (the ring of lights) and `skin` (the case): dull by day, "lit" when it shines. Without these colours it is the plain green one.
- net: hangs `out` from the face of the wall; "see-through" for a mesh, which costs next to nothing, as "thin" does; follows a rounded balcony of the same x0, x1 (or say "rounded"). planter: a box with plants; style "red flowers"; "palm" (also for plants); "hedge": leaves from end to end without a box, `"from"` the wall (behind a railing).
- stay: an iron post at `out`, h0 to h1, with struts to the wall at x0 and x1.
- ivy: climbing leaves close to the wall: x0..x1, h0..h1; optional `"poly": [[x,h], ...]` bounds the cover, `density` (1), `skin` (green), `drop` (0.55 m of trailing shoots). Ragged edges, bare stems below; no planter.
- terrace_canopy: cloth on posts from `"from"` (0: fixed to the wall) to `out`; h0 foot of the hanging edge, h1 ridge; style "striped", "sides", "glass sides".
- fence: stands `out` before the plane of the wall, h1 the spear tips (or the top of a pier). style "railing", "railing with piers", "gate", "double gate", or "pier" for one alone;
  pier caps "horseshoe", "pyramid", "raked" (bricks falling to both sides) or flat. `"base"`: height of the wall or sheet below the bars; `"pier"`, `"wall"`: skins of the bricks and of the low wall.
  The default `out` is 2 m. Positive railing bases extend 0.4 m below `h0`. Use `base: 0` for open window guards without masonry.

## Building
`src/fronts/core.js` has `Front`: the local frame (x, h, o) and the primitives. A part module exports one function per list:
| module | exports | builds |
|---|---|---|
| `materials.js` | `createMaterials()` | the surfaces above, and glass |
| `openings.js` | `windows(f, section)`, `balconies(f, section)` | windows, balconies |
| `ground.js` | `ground(f, section)`, `extras(f, section)` | doors, shops, signs, small things |
| `trims.js` | `trims(f, section)` | mouldings, cornices, reliefs |
The skins (wall with its openings cut, arches included) come from `core.js`. Items reach the parts with repeats already unrolled.
A part leaves nothing out silently: an unknown style falls back to the plainest one.
`f.fine` is false for the version seen from afar: silhouettes and main colours only, a few dozen faces a house.
`f.mid` is true for the version between, from some 24 to 60 m: `fine`, but with plain ironwork and mouldings (`&mid` in `front.html`). What is over 9 m up is made nearly as sparingly in the near version too.
Budget for the fine version (`docs/game_standards.md`): 90 triangles a m2 of front, about 25,000 for a house 10 m wide and 20 m high; round only what the eye sees as round.
Everything must be deterministic: use `f.dice(...)`, never Math.random.

See one front: `node scripts/houses/front_shot.mjs <wall>` writes `local/fronts/<wall>.png`: ours on the left (straight on), the photograph
beside it, and ours aslant from the pavement on the right. The dev server is already running on port 5199; do not start or stop it.
