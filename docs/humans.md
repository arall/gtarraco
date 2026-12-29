# People with real bodies

| file | what it holds |
|---|---|
| `scripts/street/humans.json`, `scripts/street/humans.py` | people with a name and the player: body, face, skin, clothes; bakes `public/people/humans/<name>.glb` and its pictures |
| `scripts/street/folk.json`, `scripts/street/folk.py`, `scripts/street/folk_pack.mjs` | the crowd: 18 heads, hair, hats, tops, lows, shoes, bags and glasses that all go together; bakes `public/people/folk/` |
| `scripts/street/human_body.py` | shape from the targets of MakeHuman, clothes that fit, bones, weights |
| `src/street/human.js` | `Human`: walks, sits, talks, rides the bike, moves its face |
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
Tops bring the bare skin of arms, lows that of legs, so any top goes with any low. Pictures are made grey; `wardrobe.json` has the colours and how often each thing is worn.

## The data
In `local/human/`, not in git: `mpfb2/` is a clone of https://github.com/makehumancommunity/mpfb2, `packs/<name>/` the unpacked asset packs `makehuman_system_assets`, `glasses01`, `hair01`, `hats01`,
`shirts01`, `pants01`, `skirts01`, `dress01`, `shoes01` of https://static.makehumancommunity.org/assets/assetpacks/. All are CC0; packs marked CC BY are not used.
The pictures are those of the packs, smaller and recoloured. No photograph of ours, and none of Eduard Boada, is in them: his face is set by hand with targets after looking at published photographs.

## Open
- Dark patches on the chest of the polo shirt (`namuhekam_male_polo_shirt`), and white splinters by the hands when riding in first person (`headless` cuts the sleeves).
- Boada is a likeness by eye. The crowd has no moving faces, and nobody below some 18 years.
- `dress` in `src/play/index.js` colours the separate `cloth` and `shoes` meshes of the player. All outfits share one cut; different cuts would need fitted pieces and the matching hidden skin. Hairdressers are still missing.
- Not measured on telephones, which get pictures of half the size. Beyond 32 m flat pictures might be cheaper still.
