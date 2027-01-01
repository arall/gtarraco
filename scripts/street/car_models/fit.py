"""Bends the sheets of a car until they pass through the landmarks and just touch the lines of sight along its outline in the photographs.

python3 scripts/street/car_models/fit.py CAR CAMERAS.json OUTLINES.json PHOTODIR FIT.json
CAR: the module of the car, as `leon` (which.py).
OUTLINES: { PHOTO: { "side": -1 | 1, "lines": [[[px, py], ...], ...] } } read by eye round the car; each point is drawn to the strongest edge near it.
A point of the outline is right when the line of sight through it neither enters the car nor passes it by. Prints both kinds of error in mm, before and after.
"""
import json
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.optimize import least_squares

from cameras import ray
from trace import Solid
from which import car

np.seterr(all='ignore')
SKIP = ('wheel', 'plate', 'badge', 'handle')


def drawn(im, line, step=18, reach=7):
    """Points every `step` pixels along a line, each moved across it to the strongest edge."""
    g = gaussian_filter(np.asarray(im.convert('L'), float), 1.2)
    p, out = np.array(line, float), []
    for a, b in zip(p, p[1:]):
        d = (b - a) / np.hypot(*(b - a))
        n = np.array([-d[1], d[0]])
        for t in np.arange(0, np.hypot(*(b - a)), step):
            q = a + d * t
            r = np.arange(-reach, reach + 1)
            x, y = np.clip(np.round(q + n * r[:, None]).astype(int).T, 0, np.array(g.shape)[::-1, None] - 1)
            e = np.abs(np.gradient(g[y, x])) * np.exp(-(r / reach) ** 2)
            out.append(q + n * r[e.argmax()])
    return np.array(out)


if __name__ == '__main__':
    c = car(sys.argv[1])
    cameras, outlines, photos, target = sys.argv[2:6]
    C, O = json.load(open(cameras)), json.load(open(outlines))
    O.pop('note', None)
    marks = {m: np.abs(np.array(p)) * [1, 1, np.sign(p[2])] for m, p in C['points'].items() if not m.startswith(SKIP)}
    M = np.array(list(marks.values()))
    E, D, of = [], [], []
    for n, o in O.items():
        im = Image.open(f'{photos}/{n}.jpg').resize(C['cameras'][n]['size'])      # the pixels in which it was read
        for line in o['lines']:
            e, d = ray(C['cameras'][n], drawn(im, line))
            E.append(np.repeat(e[None], len(d), 0)); D.append(d); of += [n] * len(d)
    E, D = np.concatenate(E), np.concatenate(D)
    far = np.linalg.norm(E - [0, .7, 1.3], axis=1)
    T = far[:, None] + np.linspace(-2.7, 2.7, 181)
    P = E[:, None] + D[:, None] * T[..., None]
    base = {n: np.array(getattr(c, n).points) for n in c.CURVES}
    shape = dict(c.SHAPE)
    joint = np.concatenate(list(c.JOINTS.values()))
    keys, sizes = list(shape), [len(v) for v in base.values()]

    def put(x):
        i = 0
        for (n, v), k in zip(base.items(), sizes):
            setattr(c, n, getattr(c, n).make(np.column_stack([v[:, 0], v[:, 1] + x[i:i + k] * .03])))
            i += k
        for j, k in enumerate(keys):
            c.SHAPE[k] = shape[k] + x[i + j] * .05

    def off(x):
        put(x)
        touch = c.plain(*P.reshape(-1, 3).T).reshape(T.shape).min(1)
        return c.plain(*M.T), touch

    def ends():
        """The published length, which the photographs, both taken from the side, hardly tell: where nose and tail of the solid itself stand out most."""
        x, y = np.meshgrid(np.linspace(0, .75, 16), np.linspace(.30, .75, 24))
        back = c.FRONT_END + c.L
        return np.array([Solid(c.plain, c.FRONT_END - .15, c.FRONT_END + .5)(x, y).min() - c.FRONT_END, Solid(c.plain, back + .15, back - .5)(x, y).max() - back])

    def miss(x):
        a, b = off(x)
        bend, i = [], 0
        for k in sizes:
            bend.append(np.diff(x[i:i + k], 2) * 4)         # sheets stay fair: no lumps between two points
            i += k
        return np.concatenate([a / .005, b / .007, (c.half(joint[:, 0], joint[:, 1]) - joint[:, 2]) / .006, ends() / .0003, x * .35, np.concatenate(bend) * .35])

    x0 = np.zeros(sum(sizes) + len(keys))
    tell = lambda v: f'{np.median(np.abs(v)) * 1000:.0f} mm in the middle, {np.percentile(np.abs(v), 90) * 1000:.0f} for nine in ten, {np.abs(v).max() * 1000:.0f} at most'
    a, b = off(x0)
    print('before: landmarks', tell(a), '| outline', tell(b))
    was, x = np.inf, x0
    for turn in range(6):                                  # one search stops early: begun again where it ended it goes on
        s = least_squares(miss, x, loss='soft_l1', f_scale=2.5, max_nfev=40)
        x = s.x
        print(f'search {turn + 1}: {s.cost:.1f}', flush=True)
        if s.cost > was * .99:
            break
        was = s.cost
    a, b = off(x)
    print('after:  landmarks', tell(a), '| outline', tell(b))
    print('nose and tail off the published length:', np.round(ends() * 1000), 'mm')
    print('joints of the doors:', tell(c.half(joint[:, 0], joint[:, 1]) - joint[:, 2]))
    for n in O:
        print(' ', n, tell(b[np.array(of) == n]))
    for m, v in sorted(zip(marks, a), key=lambda q: -abs(q[1]))[:14]:
        print(f'{v * 1000:+6.0f} mm  {m}')
    json.dump({'curves': {n: np.round(getattr(c, n).points, 4).tolist() for n in c.CURVES}, 'shape': {k: round(v, 4) for k, v in c.SHAPE.items()}}, open(target, 'w'), indent=1)
