"""What any cabin is made of, traced through one photograph taken from inside: panels, rails, knobs, vents on sheets s = S(x, y) that stand for dashboard and console. leon_cabin.py shows its use."""
from types import SimpleNamespace

import numpy as np
from shapely.geometry import LineString, Polygon

from cameras import ray
from parts import circle, lathe, pad, sheet, sweep, turn
from shell import rounded
from trace import dense, fill, smooth


# lines are read in an enlarged piece of the photograph: its left, top, and how many times it was enlarged
crop = lambda left, top, k: (lambda pts: np.array([left, top]) + np.asarray(pts, float) / k)


def raised(xy, S, up):
    """Points of a sheet, `up` metres off it."""
    x, y = np.asarray(xy, float).T[:2]
    e = 2e-3
    n = np.column_stack([-(S(x + e, y) - S(x - e, y)) / (2 * e), -(S(x, y + e) - S(x, y - e)) / (2 * e), np.ones(len(x))])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return np.column_stack([x, y, S(x, y)]) + n * np.broadcast_to(up, len(x))[:, None]


def ends(n, p=2.6):
    """Places along a cushion and how wide it is there, closing round at both ends."""
    f = (1 - np.cos(np.linspace(0, np.pi, n))) / 2
    return f, np.maximum(1 - np.abs(2 * f - 1) ** p, 1e-4) ** (1 / p)


def bent(p, times=3):
    """An open line with its corners cut round, never beyond them."""
    p = np.asarray(p, float)
    for _ in range(times):
        a, b = p[:-1], p[1:]
        q = np.stack([a * .78 + b * .22, a * .22 + b * .78], 1).reshape(-1, 2)
        p = np.concatenate([p[:1], q[1:-1], p[-1:]])
    return p


whole = crop(0, 0, 1)


def kit(add, two, cam, near=1.75, far=.52):
    """`add(tone, part, both, name)` takes what is made, `two` gives a part its back; `near`, `far`: s between which the lines of sight are searched."""
    def meet(px, S):
        """Where the lines of sight through these pixels meet a sheet s = S(x, y)."""
        eye, d = ray(cam, px)
        lo, hi = (near - eye[2]) / d[:, 2], (far - eye[2]) / d[:, 2]
        for _ in range(40):
            t = (lo + hi) / 2
            p = eye + d * t[:, None]
            free = p[:, 2] > S(p[:, 0], p[:, 1])
            lo, hi = np.where(free, t, lo), np.where(free, hi, t)
        return eye + d * ((lo + hi) / 2)[:, None]

    def panel(pts, tone, S, up=0., name='dashboard', step=.02, r=0, holes=(), deep=.010, at=whole):
        q = meet(at(dense(rounded(pts, r) if r else pts, 24)), S)
        P = Polygon(q[:, :2]).buffer(0)
        a, t = fill(np.asarray(P.exterior.coords)[:-1], step, [meet(at(dense(h, 24)), S)[:, :2] for h in holes])
        add(tone, two((raised(a, S, up), t)), False, name)
        e = np.concatenate([q, q[:1]])
        add(tone, two(sheet(np.stack([raised(e, S, up), raised(e, S, up - deep)], 1))), False, name)

    def rail(pts, tone, wide, S, up=0., name='dashboard', closed=False, at=whole, n=8, many=0):
        p = np.asarray(pts, float)
        p = smooth(p, many or max(8, 7 * len(p)), True) if closed else bent(p) if len(p) > 2 else p[0] + (p[1] - p[0]) * np.linspace(0, 1, 6)[:, None]
        q = meet(at(np.concatenate([p, p[:1]]) if closed else p), S)
        q = raised(q, S, up)
        q = q[np.concatenate([[True], np.linalg.norm(np.diff(q, axis=0), axis=1) > 1e-5])]
        add(tone, sweep(q, circle(wide / 2, n), up=(0, .4, 1)), False, name)

    def knob(px, r, high, S, up=0., at=whole, tone='dash', ring='chrome'):
        m = meet(at([px]), S)
        a, b = raised(m, S, up)[0], raised(m, S, up + .01)[0]
        lean = np.arcsin(np.clip((b - a)[1] / .01, -1, 1))
        for what, line in ((tone, [(r, 0), (r, high * .7), (r * .93, high), (r * .80, high), (r * .76, high * .86), (.0005, high * .86)]), (ring, [(r * 1.02, high * .55), (r * 1.02, high * .80), (r * .93, high * 1.06), (r * .84, high * 1.03)])):
            add(what, two(turn(turn(lathe(line, 32), ry=-np.pi / 2), rx=-lean, at=a)), False, 'knob')

    def vent(pts, S, slats, at, tone='chrome', loop=None):
        panel(pts, 'hole', S, .0010, 'vent', .02, at=at, r=6)
        q = meet(at(dense(pts, 20)), S)
        P = Polygon(q[:, :2]).buffer(0)
        y0, y1 = P.bounds[1], P.bounds[3]
        for y in np.linspace(y0, y1, slats + 2)[1:-1]:
            cut = P.intersection(LineString([(-1, y), (1, y)]))
            if cut.geom_type == 'LineString' and cut.length > .010:
                x = np.linspace(cut.coords[0][0], cut.coords[-1][0], 7)
                rows = [raised(np.column_stack([x, 0 * x + y + v]), S, u) for v, u in ((-.0032, .0075), (.0002, .0085), (.0030, .0030), (-.0006, .0025))]
                add('dash', two(sheet(np.stack(rows, 1), True)), False, 'vent')
        x = P.centroid.x
        add('chrome', turn(pad((.034, .0070, .008), .35, 16, 8), at=raised([(x, (y0 + y1) / 2 + .002)], S, .011)[0]), False, 'vent')
        e = np.concatenate([q, q[:1]])
        add('dash', two(sheet(np.stack([raised(e, S, .0015), raised(e, S, .0105), raised(np.column_stack([P.centroid.x + (e[:, 0] - P.centroid.x) * 1.05, (y0 + y1) / 2 + (e[:, 1] - (y0 + y1) / 2) * 1.07]), S, .0085)], 1))), False, 'vent')
    return SimpleNamespace(meet=meet, panel=panel, rail=rail, knob=knob, vent=vent)
