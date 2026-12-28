# Walker anatomy

MakeHuman Community, `makehuman/data/3dobjs/base.obj`. The OBJ header explicitly releases the mesh under [CC0](https://creativecommons.org/publicdomain/zero/1.0/) in September 2020 and lists Data Collection AB, Joel Palmius and Jonas Hauquier as the copyright holders. Only the data is used.

To regenerate from the repository root:

```sh
mkdir -p local
curl -fL https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj -o local/mh.obj
node scripts/street/people.mjs
```

`scripts/street/people_portrait.mjs` verifies the original bytes by SHA-256, crops the body group to the head and neck, fits the bind pose and adds eyes, hair and shading. Both detail levels are baked into `pieces.bin`. The rest of the body and wardrobe use the project's procedural geometry.
