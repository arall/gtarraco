"""Lays the edges of the panels and the outline of a skin over the photographs, and tells how far the skin lies from the landmarks.

python3 scripts/street/car_models/over.py CAR CAMERAS.json PHOTODIR OUTDIR [cell]      the pictures show photographs and stay in local/
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from cameras import project
from which import car

c = car(sys.argv[1])
cameras, photos, out = sys.argv[2:5]
C = json.load(open(cameras))
for m, p in sorted(C['points'].items(), key=lambda q: -abs(c.body(*np.array(q[1])[:, None])[0])):
    if not m.startswith(('wheel', 'plate', 'badge', 'handle')):
        print(f'{c.body(*np.array(p)[:, None])[0] * 1000:+7.0f} mm  {m}')
k = c.build(float(sys.argv[5]) if len(sys.argv) > 5 else .02)
N = c.normal(k.p)
print('off the published size:', ', '.join(f'{n} {(a - b) * 1000:+.0f} mm' for n, a, b in (('length', np.ptp(k.p[:, 2]), c.L), ('width', 2 * k.p[:, 0].max(), c.WIDTH), ('height', k.p[:, 1].max(), c.H))))
e = np.sort(np.concatenate([k.t[:, [0, 1]], k.t[:, [1, 2]], k.t[:, [2, 0]]]), 1)
f = np.tile(np.arange(len(k.t)), 3)
o = np.lexsort((e[:, 1], e[:, 0]))
e, f = e[o], f[o]
same = (e[1:] == e[:-1]).all(1)
a, b, line = f[:-1][same], f[1:][same], e[:-1][same]
once = np.ones(len(e), bool)
once[1:][same] = once[:-1][same] = False
border = np.concatenate([line[k.of[a] != k.of[b]], e[once]])
for n, cam in C['cameras'].items():
    if not Path(f'{photos}/{n}.jpg').exists():             # that of the cabin, or one not fetched
        continue
    im = Image.open(f'{photos}/{n}.jpg').convert('RGB').resize(cam['size'])      # the pixels in which it was read
    g = ImageDraw.Draw(im)
    for q, tone in ((1, '#ff8800'), (-1, '#00e5ff')):          # -1: the side the photographs show
        p, nn = k.p * [q, 1, 1], N * [q, 1, 1]
        face = ((np.array(cam['eye']) - p) * nn).sum(1)
        px = project(cam, p)
        for i, j in border:
            if face[i] > 0 and face[j] > 0:
                g.line([*px[i], *px[j]], fill=tone, width=3)
        edge = line[(face[line[:, 0]] > 0) != (face[line[:, 1]] > 0)]
        for i, j in edge:
            g.line([*px[i], *px[j]], fill='#39ff14', width=2)
    im.save(f'{out}/over_{n}.png')
