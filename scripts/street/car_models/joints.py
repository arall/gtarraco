"""The true section of a flank: the joints between the doors stand in two photographs of the same car; where their lines of sight meet lies the metal. Without it doors come out wavy.

python3 scripts/street/car_models/joints.py LINES.json CAMERAS.json PHOTODIR OUT.json
LINES: { "photos": [FIRST, SECOND], "side": -1, "joints": { "A": { FIRST: [[px, py], ...], SECOND: [...] }, ... } }, pixels as in CAMERAS, read along the middle of each joint, from either end; they are moved to the darkest place near by.
A: front edge of the driver's door, B: its rear edge, C: rear edge of the next one. PHOTODIR may hold larger pictures of the same cut: the larger, the truer.
OUT: { "joints": { "A": [[s, y, half width], ...] } } from below. Prints the three places where each bends most: at the shoulder that is so, elsewhere a line was read wrongly.
"""
import json
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

from cameras import ray

np.seterr(all='ignore')


def dark(picture, line, reach=3.5):
    """The line, close set, each point moved across it to the darkest place, then calmed a little."""
    g, k = picture
    out = []
    for a, b in zip(line, line[1:]):
        long = np.hypot(*(b - a))
        d = (b - a) / long
        q = np.array([-d[1], d[0]])
        for t in np.arange(0, long, 1.):
            r = np.linspace(-reach, reach, 57)
            p = (a + d * t + q * r[:, None]) * k
            out.append(a + d * t + q * r[(map_coordinates(g, [p[:, 1], p[:, 0]], order=1) + .6 * r * r).argmin()])
    o = np.array(out)
    return np.column_stack([np.convolve(np.pad(o[:, i], 2, 'edge'), np.ones(5) / 5, 'valid') for i in (0, 1)])


def cross(one, two, f, r):
    """Points where lines of sight of one camera pass the line seen by the other."""
    (ef, df), (er, dr) = ray(one, f), ray(two, r)
    out = []
    for d in df:
        n = np.cross(d, dr)
        gap = n / np.linalg.norm(n, axis=1, keepdims=True) @ (er - ef)
        j = np.flatnonzero(np.sign(gap[1:]) != np.sign(gap[:-1]))
        if len(j):
            j = j[0]
            u = gap[j] / (gap[j] - gap[j + 1])
            e = dr[j] * (1 - u) + dr[j + 1] * u
            t = np.linalg.lstsq(np.column_stack([d, -e]), er - ef, rcond=None)[0]
            out.append((ef + d * t[0] + er + e * t[1]) / 2)
    return np.array(out)


if __name__ == '__main__':
    lines, cameras, photos, target = sys.argv[1:5]
    L, C = json.load(open(lines)), json.load(open(cameras))['cameras']
    a, b = L['photos']
    G = {}
    for n in (a, b):
        im = Image.open(f'{photos}/{n}.jpg').convert('L')
        G[n] = gaussian_filter(np.asarray(im, float), 1.), im.size[0] / C[n]['size'][0]
    made = {}
    for name, j in L['joints'].items():
        p = cross(C[a], C[b], dark(G[a], np.array(j[a], float)), dark(G[b], np.array(j[b], float)))
        assert len(p) > 30, f'{name}: the two lines hardly meet; are both the same joint?'
        edge = np.linspace(p[:, 1].min(), p[:, 1].max(), 25)
        rows = [[np.median(p[h, 2]), np.median(p[h, 1]), np.median(np.abs(p[h, 0]))] for u, v in zip(edge, edge[1:]) if (h := (p[:, 1] >= u) & (p[:, 1] <= v)).sum() > 2]
        made[name] = np.round(rows, 4).tolist()
        x = np.array(rows)[:, 2]
        bend = np.abs(np.diff(x, 2))
        print(f'{name}: {len(rows)} places from y {rows[0][1]:.2f} to {rows[-1][1]:.2f}, half width {x.min():.3f} to {x.max():.3f}; bends most at', ', '.join(f'y {rows[i + 1][1]:.2f} ({bend[i] * 1000:.0f} mm)' for i in np.argsort(-bend)[:3]))
    json.dump({'what': f'joints of the doors as [s, y, half width], where the lines of sight of {a} and {b} meet', 'joints': made}, open(target, 'w'))
