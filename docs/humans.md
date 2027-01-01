# People with real bodies

| file | what it holds |
|---|---|
| `scripts/street/humans.json`, `scripts/street/humans.py` | people with a name and the player: body, face, skin, clothes; bakes `public/people/humans/<name>.glb` and its pictures |
| `scripts/street/folk.json`, `scripts/street/folk.py`, `scripts/street/folk_pack.mjs` | the crowd: 18 heads, hair, hats, tops, lows, shoes, bags and glasses that all go together; bakes `public/people/folk/` |
| `scripts/street/human_body.py` | shape from the targets of MakeHuman, clothes that fit, bones, weights |
| `src/street/human.js` | `Human`: walks, sits, talks, rides the bike, moves its face |
| `src/street/stride.js`, `src/street/locomotion/` | the player on foot, and only he: walks, runs, turns, jumps (space) and crouches (Q) without clips; each foot stays where it stands and takes the height of its kerb or step. `locomotion/` comes from [threejs-game-rendering](https://github.com/marginsystems/threejs-game-rendering) (MIT, its `LICENSE` stays with it); what is ours is said at its head. `node scripts/checks/stride_check.mjs` measures it, `playground/stride.html` shows it beside the walk of the crowd |
| `scripts/street/gait.mjs`, `public/people/folk/gait.bin` | the same movement for everybody else, baked: one stride at each of nineteen speeds, for man and woman. `Human.move` mixes them for some 2 µs a person. Run it again after a change in `locomotion/`; `gait_check.mjs` measures it |
| `src/street/tumble.js` | running into things: the player reels or falls by the physics (`ragdoll.js`) and gets up, and so does whom he runs into. Hands go before him. Who was run into looks at him and complains, but calls no police: that is for an attack. Who falls at which speed stands at its head. `tumble_check.mjs` |
| `src/street/mount.js` | on the bike and off it, from its left side: the right leg goes over the back wheel. Where a wall is in the way he is simply on it. `mount_check.mjs` |
| `src/street/folk.js` | `Person`, with the calls of the old `Walker`; draws the whole crowd at once |
| `scripts/street/lips.py` | when every letter of a scene is heard, for the lips |

`humans.html?who=boada,player,passer&v=1.3` shows those with a name alone (`src/street/humans_view.js` lists what can be asked).

## What it costs
The crowd is one draw. Pieces lie in one buffer, pictures in two stacks, bones and dyes in two small textures. A frame pays for the people near, not for the size of the wardrobe:
four versions of every piece, up to 4.5, 13 and 32 m and beyond. What does grow with the wardrobe is what is fetched and kept on the card: about 0.7 MB of card memory a cloth picture, half a megabyte to fetch for a garment with a picture of its own.
**So:** new garments should share pictures and get their variety from dyes, stripes and prints. Before the wardrobe doubles, load pieces by need.
Check with `?wardrobe=4`, which loads everything four times over. Measured on the Rambla Nova with 48 people, 1600 x 900, a Mac: one draw instead of 48, some 40,000 triangles instead of 250,000, and no slower with four times the wardrobe.

## A new garment
A line in `scripts/street/folk.json` (`slot`, `as`: the word `wardrobe.json` uses, `from`: folder of a pack), then `python3 scripts/street/folk.py && node scripts/street/folk_pack.mjs`.

Skirts and dresses above the knee have a second shape for whoever sits, for bones alone fold them between the thighs: `scripts/street/folk_seated.py` lets the cloth come down with her once and keeps how far each point moved. Under these, shorts and long skirts the covered skin stands back. The game goes from one shape to the other with `Person.settle`, in the last of the way down. The pose there copies `sit` of `src/street/human.js`: change both together and bake again.
Tops bring the bare skin of arms, lows that of legs, so any top goes with any low. Pictures are made grey; `wardrobe.json` has the colours and how often each thing is worn.

## The data
In `local/human/`, not in git: `mpfb2/` is a clone of https://github.com/makehumancommunity/mpfb2, `packs/<name>/` the unpacked asset packs `makehuman_system_assets`, `glasses01`, `hair01`, `hats01`,
`shirts01`, `pants01`, `skirts01`, `dress01`, `shoes01` of https://static.makehumancommunity.org/assets/assetpacks/. All are CC0; packs marked CC BY are not used.
The pictures are those of the packs, smaller and recoloured. No photograph of ours, and none of Eduard Boada, is in them: his face is set by hand with targets after looking at published photographs.

## Open
- Dark patches on the chest of the polo shirt (`namuhekam_male_polo_shirt`), and white splinters by the hands when riding in first person (`headless` cuts the sleeves).
- Boada is a likeness by eye. The crowd has no moving faces, and nobody below some 18 years.
- `src/play/wardrobe.js` dresses the playable `Person` from the men's rack of `folk.json` at its finest level. The fixed face and body now come from the crowd too. The old `player.glb` remains available to the human viewer. Add a sale item by slot, `as` and zero-based variant within that cut, with a stable item key for saved games. Try combinations and police recognition in `playground/wardrobe.html`. Some shorts and sports shoes show skin through the ankle while walking. Hairdressers are still missing.
- Not measured on telephones, which get pictures of half the size. Beyond 32 m flat pictures might be cheaper still.

## Close by
The pictures of cloth and skin are also read as height in `src/street/folk.js`: folds, seams and pores turn the light a little, only near the eye and not on uniforms. Folds are read over ten points of the picture, for finer than that lies only what packing left. Threads catch some light at the edge of cloth. The head of the player has a fifth version, whole (`PLAYER` in `scripts/street/folk_pack.mjs`); the crowd never wears it.
