"""From lines read off a photograph to points in space: through a camera of cameras.py onto a surface. numpy, scipy and shapely, outside Blender.

All is made on the side x > 0; `Photo` turns what a photograph of the left side shows over to it.
"""
import json

import numpy as np
from scipy.interpolate import RBFInterpolator, splev, splprep
from shapely.geometry import Point, Polygon

from cameras import ray


class Surface:
    """s = f(x, y) through points in space, smooth between them and the same on both sides."""

    def __init__(self, points, smooth=1e-6):
        p = np.array(points, float)
        p = np.concatenate([p, p * [-1, 1, 1]])
        p = p[np.unique(np.round(p[:, :2], 4), axis=0, return_index=True)[1]]
        self.f = RBFInterpolator(p[:, :2], p[:, 2], smoothing=smooth, kernel='thin_plate_spline')

    def __call__(self, x, y):
        q = np.stack(np.broadcast_arrays(x, y), -1).astype(float)
        return self.f(q.reshape(-1, 2)).reshape(q.shape[:-1])

    def on(self, xy, deep=0):
        xy = np.asarray(xy, float)
        return np.concatenate([xy, (self(xy[..., 0], xy[..., 1]) + deep)[..., None]], -1)


class Solid:
    """The nose or the tail of a solid as s = f(x, y): `out` lies before it, `within` in it. `deep` goes inwards along s."""

    def __init__(self, body, out, within):
        self.body, self.out, self.within, self.way = body, out, within, np.sign(within - out)

    def __call__(self, x, y):
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        lo, hi = np.full(x.shape, float(self.out)), np.full(x.shape, float(self.within))
        for _ in range(26):
            m = (lo + hi) / 2
            free = self.body(x, y, m) > 0
            lo, hi = np.where(free, m, lo), np.where(free, hi, m)
        return (lo + hi) / 2

    def on(self, xy, deep=0):
        xy = np.asarray(xy, float)
        return np.concatenate([xy, (self(xy[..., 0], xy[..., 1]) + deep * self.way)[..., None]], -1)

    def meet(self, eye, d, deep=0):
        far = np.linalg.norm(eye - [.5, .7, self.out])
        T = np.linspace(far - 1.3, far + 1.3, 141)
        f = lambda t: self.body(*(eye + d * t[:, None] - [0, 0, deep * self.way]).T)
        V = np.stack([f(np.full(len(d), t)) for t in T])
        hit = (V[:-1] > 0) & (V[1:] <= 0)
        if not hit.any(0).all():
            raise ValueError(f'{(~hit.any(0)).sum()} of {len(d)} lines miss the solid')
        i = hit.argmax(0)
        lo, hi = T[i], T[i + 1]
        for _ in range(24):
            t = (lo + hi) / 2
            free = f(t) > 0
            lo, hi = np.where(free, t, lo), np.where(free, hi, t)
        return eye + d * t[:, None]


def dense(poly, step):
    """The same outline with a point at least every `step`."""
    p, out = np.asarray(poly, float), []
    for a, b in zip(p, np.roll(p, -1, 0)):
        m = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
        out += [a + (b - a) * i / m for i in range(m)]
    return np.array(out)


class Photo:
    """`corner`, `scale`: of the enlarged piece in which the lines were read."""

    def __init__(self, cameras, name, side, corner=(0, 0), scale=1):
        self.cam = json.load(open(cameras))['cameras'][name]
        self.side, self.corner, self.scale = side, np.array(corner, float), scale

    def onto(self, line, surface, deep=0):
        """Where the lines of sight through these pixels meet the surface, `deep` metres behind it."""
        eye, d = ray(self.cam, self.corner + np.asarray(line, float) / self.scale)
        eye, d = eye * [self.side, 1, 1], d * [self.side, 1, 1]
        if hasattr(surface, 'meet'):
            return surface.meet(eye, d, deep)
        # the first place where the line goes through: marched, then halved, for the flanks are too steep to be found by steps
        far = np.linalg.norm(eye - [.4, .65, -.7])
        T = np.linspace(far - 1.0, far + 1.2, 111)
        off = lambda t: (q := eye + d * t[:, None])[:, 2] - surface(q[:, 0], q[:, 1]) - deep
        V = np.stack([off(np.full(len(d), t)) for t in T])
        hit = (V[:-1] < 0) & (V[1:] >= 0)
        if not hit.any(0).all():
            raise ValueError(f'{(~hit.any(0)).sum()} of {len(d)} lines miss the surface')
        i = hit.argmax(0)
        lo, hi = T[i], T[i + 1]
        for _ in range(24):
            t = (lo + hi) / 2
            under = off(t) < 0
            lo, hi = np.where(under, t, lo), np.where(under, hi, t)
        return eye + d * t[:, None]


def smooth(line, n=60, closed=False, bend=0):
    """Many points along a line; corners are kept where one gives several lines instead."""
    p = np.asarray(line, float)
    if closed:
        p = np.concatenate([p, p[:1]])
    if len(p) == 2:
        return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]
    k, _ = splprep(p.T, s=bend, k=min(3, len(p) - 1), per=closed)
    q = np.array(splev(np.linspace(0, 1, n), k)).T
    return q[:-1] if closed else q


def outline(*sides, n=40):
    """Sides drawn smooth, meeting in corners."""
    return np.concatenate([smooth(s, n)[:-1] for s in sides])


def fill(poly, step, holes=()):
    """Triangles over an outline in the plane, with points inside it `step` apart."""
    from scipy.spatial import Delaunay
    P = Polygon(poly, holes).buffer(0)
    ring = [np.asarray(P.exterior.coords)[:-1]] + [np.asarray(h.coords)[:-1] for h in P.interiors]
    edge = []
    for r in ring:
        for a, b in zip(r, np.roll(r, -1, 0)):
            m = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
            edge += [a + (b - a) * i / m for i in range(m)]
    x0, y0, x1, y1 = P.bounds
    inner = P.buffer(-step * .45)
    grid = [(x + (step / 2 if j % 2 else 0), y) for j, y in enumerate(np.arange(y0, y1, step * .87)) for x in np.arange(x0, x1, step)]
    p = np.array(edge + [q for q in grid if inner.contains(Point(q))])
    t = Delaunay(p).simplices
    m = p[t].mean(1)
    keep = np.array([P.contains(Point(q)) for q in m])
    a, b, c = (p[t[:, i]] for i in range(3))
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    t = np.where((area > 0)[:, None], t[:, ::-1], t)      # seen from the nose
    return p, t[keep & (np.abs(area) > 1e-10)]
