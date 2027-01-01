# Surveyed tree crowns

Run `python3 scripts/city/tree_textures.py local/freetree/dense.glb public/city/sycamore.glb` once on the full export. This halves both dimensions of the bark maps and keeps the leaf textures and mesh intact. The close material darkens from 9 to 21 metres to meet the lighter procedural trees.

Within about 20 m the game uses the original `public/city/sycamore.glb` for tipuanas, instanced by 10 m cells. Cells switch back at 23 m. The two procedural levels below also supply the fallback and the far level casts shadows at every distance. The asset budget script measures only the procedural levels. Count the close model separately in the scene census.

The Rambla Nova survey records tipuanas. Keep their positions, lean, height, clear stem, width and fullness. The arrangement of sprays inside each crown is an approximation from the [Free Tree American sycamore](https://freetreemodels.com/?species=sycamore_american&seed=1&lod=3&leafDensity=4&leafScale=1.4). The [Free Tree Output License 1.0](https://freetreemodels.com/?legal=terms) allows modification and use in games. The exported tree has 11,833 triangles.

For another broadleaf, save the GLB locally, then run `node scripts/city/free_tree.mjs local/tree.glb src/city/example.json` with a distinct output name. The script expects an uncompressed Free Tree export with positions in model space and `canopy_spray` or `fringe_mask` materials. It clusters leaf vertices into 26 centres in crown coordinates. Keep the JSON and record the generator settings: the website may change. The procedural levels use the game's bark and leaf sprays.

Check both levels with `node scripts/checks/asset_budgets.mjs` and compare the same views with `scripts/checks/scene_census.mjs`. Look at the underside, the spaces between crowns, shadows and the transition between levels before extending a shape to another species.
