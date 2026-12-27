# People with real bodies (a trial)

`?people=new` puts them in the game; without it nothing changes. `humans.html?who=boada,player,passer&v=1.3` shows them alone (`src/street/humans_view.js` lists what can be asked).

| file | what it holds |
|---|---|
| `scripts/humans.json` | who there is: body, face (targets of MakeHuman and their weights), skin, clothes |
| `scripts/human_body.py`, `scripts/humans.py` | shape, clothes that fit, bones, weights; bakes `public/people/humans/<name>.glb` and its pictures |
| `scripts/humans_lod.mjs` | lighter versions for the crowd: some 31,000, 7,000 and 1,400 triangles |
| `src/street/human.js` | `Human` moves, sits, talks, has a face; `Passer` stands in for `Walker` in the crowd |

**The data** lies in `local/human/`, not in git: `mpfb2/` is a clone of https://github.com/makehumancommunity/mpfb2, `packs/<name>/` the unpacked asset packs `makehuman_system_assets` and `glasses01`
of https://static.makehumancommunity.org/assets/assetpacks/. Take only packs marked CC0; others are CC BY.
Then `python3 scripts/humans.py && node scripts/humans_lod.mjs passer passer_m`.

**The pictures** are the CC0 skins and cloths of the MakeHuman Community, made smaller and recoloured. No photograph of ours, and none of Eduard Boada, is in them: his face is set by hand with targets after looking at published photographs.

**Measured** on the Rambla Nova, 34 walking and 14 sitting, 1600 x 900: drawing the crowd costs about 1 ms a frame, before and after; draws are the same, triangles some 40 to 65 % fewer.

## Open
- The crowd has one man and one woman. Wanted: some 12 heads, 6 bodies, and the clothes, colours, ages and hats of `wardrobe.json`, which the old people still have and these lack.
- Lips move by rule. ElevenLabs gives the time of every letter: use it.
- Boada is a likeness by eye. Nearer: fit the targets to landmarks of his face.
- The player on the street and on the bike is still the old one. Beyond 40 m flat pictures are not made yet. Not measured on telephones.
