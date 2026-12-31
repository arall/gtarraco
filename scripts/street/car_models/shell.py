"""The skin of a car as one smooth solid, cut into its panels. Only numpy: runs in Blender and outside.

The solid is what lies within four sheets: the side (half width by length and height), the top (height by length and width), the nose and the tail. Where two
sheets meet they are rounded into each other. Its surface is taken on a grid, laid exactly onto the solid, and its normals are those of the solid, so that
reflections run smooth however few triangles are left. Panels are outlines seen from the side, the front, the rear or above; the skin is split along them.
s: metres from the front axle to the rear; x: from the middle out; y: up from the road.
"""
import numpy as np


def curve(points):
    """Through all points without overshooting (monotone cubic); straight on beyond the ends."""
    p = np.array(points, float)
    p = p[np.argsort(p[:, 0])]
    x, y = p[:, 0], p[:, 1]
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    m = np.empty(len(x))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
        m[i] = 0 if d[i - 1] * d[i] <= 0 else (a + b) / (a / d[i - 1] + b / d[i])

    def f(q):
        q = np.asarray(q, float)
        i = np.clip(np.searchsorted(x, q) - 1, 0, len(h) - 1)
        t = (q - x[i]) / h[i]
        v = ((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])
        return np.where(q < x[0], y[0] + (q - x[0]) * m[0], np.where(q > x[-1], y[-1] + (q - x[-1]) * m[-1], v))
    f.points, f.make = p, curve
    return f


def fair(points):
    """Through all points with the bend running on smoothly (natural cubic): for what light glides along; straight on beyond the ends."""
    p = np.array(points, float)
    p = p[np.argsort(p[:, 0])]
    x, y = p.T
    h, n = np.diff(x), len(x)
    A, r = np.eye(n), np.zeros(n)
    for i in range(1, n - 1):
        A[i, i - 1:i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        r[i] = 6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
    M = np.linalg.solve(A, r)
    first, last = (y[1] - y[0]) / h[0] - h[0] * M[1] / 6, (y[-1] - y[-2]) / h[-1] + h[-1] * M[-2] / 6

    def f(q):
        q = np.asarray(q, float)
        i = np.clip(np.searchsorted(x, q) - 1, 0, n - 2)
        a, b, k = x[i + 1] - q, q - x[i], h[i]
        v = (M[i] * a ** 3 + M[i + 1] * b ** 3) / (6 * k) + (y[i] / k - M[i] * k / 6) * a + (y[i + 1] / k - M[i + 1] * k / 6) * b
        return np.where(q < x[0], y[0] + (q - x[0]) * first, np.where(q > x[-1], y[-1] + (q - x[-1]) * last, v))
    f.points, f.make = p, fair
    return f


def soft(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def join(a, b, k):
    """The larger of two distances, rounded over k metres."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * .25


def inside(poly, p):
    """Signed distance of points to an outline, less than 0 within it."""
    a = np.asarray(poly, float)
    b = np.roll(a, -1, 0)
    best, odd = np.full(len(p), 1e9), np.zeros(len(p), bool)
    for u, v in zip(a, b):
        w = v - u
        t = np.clip(((p - u) @ w) / max(w @ w, 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(*(p - u - t[:, None] * w).T))
        cross = (u[1] > p[:, 1]) != (v[1] > p[:, 1])
        with np.errstate(divide='ignore', invalid='ignore'):
            odd ^= cross & (p[:, 0] < (v[0] - u[0]) * (p[:, 1] - u[1]) / (v[1] - u[1]) + u[0])
    return np.where(odd, -best, best)


def rounded(poly, r, n=5):
    """An outline with its corners rounded; r one radius or one for each corner."""
    p = np.asarray(poly, float)
    r = np.broadcast_to(r, len(p))
    out = []
    for i, q in enumerate(p):
        a, b = p[i - 1] - q, p[(i + 1) % len(p)] - q
        la, lb = np.hypot(*a), np.hypot(*b)
        k = min(r[i], la * .45, lb * .45)
        if k < 1e-4:
            out.append(q)
            continue
        u, v = q + a / la * k, q + b / lb * k
        for t in np.linspace(0, 1, n):
            out.append((1 - t) ** 2 * u + 2 * t * (1 - t) * q + t * t * v)
    return np.array(out)


def gradient(f, p, e=1e-3):
    g = np.stack([f(*(p + d).T) - f(*(p - d).T) for d in np.eye(3) * e], 1) / (2 * e)
    return g, np.linalg.norm(g, axis=1, keepdims=True) + 1e-9


def surface(f, low, high, cell):
    """Triangles on f = 0: one point in every cell that the surface goes through, then laid onto it."""
    axes = [np.arange(a, b + cell, cell) for a, b in zip(low, high)]
    n = [len(a) for a in axes]
    F = np.empty(n, np.float32)
    for i, x in enumerate(axes[0]):
        F[i] = f(x, *np.meshgrid(axes[1], axes[2], indexing='ij'))
    I = F < 0
    c = [m - 1 for m in n]
    many, at = np.zeros(c, np.int8), np.zeros(c + [3], np.float32)
    corner = lambda A, o: A[o[0]:o[0] + c[0], o[1]:o[1] + c[1], o[2]:o[2] + c[2]]
    for ax in range(3):
        for o in np.ndindex(2, 2, 2):
            if o[ax]:
                continue
            q = list(o)
            q[ax] = 1
            a, b = corner(F, o), corner(F, q)
            hit = (a < 0) != (b < 0)
            t = np.where(hit, a / np.where(hit, a - b, 1), 0)
            many += hit
            for k in range(3):
                at[..., k] += np.where(hit, t if k == ax else o[k], 0)
    cells = np.argwhere(many > 0)
    ident = np.full(c, -1)
    ident[tuple(cells.T)] = np.arange(len(cells))
    p = (cells + at[tuple(cells.T)] / many[tuple(cells.T)][:, None]) * cell + np.array(low)
    faces = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        a = [slice(None)] * 3
        b = [slice(None)] * 3
        a[ax], b[ax] = slice(0, -1), slice(1, None)
        e = np.argwhere(I[tuple(a)] != I[tuple(b)])
        e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < c[u]) & (e[:, v] < c[v])]
        ring = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            q = e.copy()
            q[:, u] -= du
            q[:, v] -= dv
            ring.append(ident[tuple(q.T)])
        ring = np.stack(ring, 1)
        out = I[tuple(e.T)]
        ring[~out] = ring[~out][:, ::-1]
        faces.append(ring)
    q = np.concatenate(faces)
    q = q[(q >= 0).all(1)]
    p = p.astype(float)
    for _ in range(6):
        g, l = gradient(f, p)
        p -= np.clip(f(*p.T)[:, None] / l, -cell, cell) * g / l
    return p, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


class Skin:
    """Triangles with a name for each."""

    def __init__(self, p, t):
        self.p, self.t, self.names, self.of = p, t, ['body'], np.zeros(len(t), int)

    def split(self, d, near=2e-4):
        """Cuts all triangles where d, a number for each point, goes through 0: all, or cracks would open."""
        d = np.where(np.abs(d) < near, 0, d)
        s = np.sign(d)[self.t]
        cut = (s.min(1) < 0) & (s.max(1) > 0)
        new, made, tri, of = [], {}, [], []
        n = len(self.p)

        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in made:
                f = d[k[0]] / (d[k[0]] - d[k[1]])
                made[k] = n + len(new)
                new.append(self.p[k[0]] * (1 - f) + self.p[k[1]] * f)
            return made[k]
        for i in np.flatnonzero(cut):
            v = list(self.t[i])
            ring = []
            for a, b in zip(v, v[1:] + v[:1]):
                ring.append(a)
                if d[a] * d[b] < 0:
                    ring.append(mid(a, b))
            e = np.array([0 if q >= n else d[q] for q in ring])
            for side in (1, -1):
                part = [q for q, w in zip(ring, e) if w * side >= 0]
                for j in range(1, len(part) - 1):
                    tri.append([part[0], part[j], part[j + 1]])
                    of.append(self.of[i])
        if new:
            self.p = np.concatenate([self.p, new])
            self.t = np.concatenate([self.t[~cut], tri])
            self.of = np.concatenate([self.of[~cut], of])

    def score(self, f, wide, lay, near=.03, where=None):
        """Edges along a line pressed into the metal, one on it and one on either side, all laid back onto the solid with `lay`."""
        for off in (-wide, 0, wide):
            d = f(self.p) + off
            if where is not None:
                d = np.where(where(self.p), d, np.where(d < 0, -1, 1) * np.maximum(np.abs(d), 1e-3))
            n = len(self.p)
            self.split(d)
            if len(self.p) > n:
                self.p[n:] = lay(self.p[n:])

    def middle(self):
        return self.p[self.t].mean(1)

    def region(self, name, distance, where=None):
        """Names what lies within; `where` holds back triangles by their middles and normals."""
        self.split(distance(self.p))
        m = self.middle()
        hit = distance(m) < 0
        if where is not None:
            hit &= self.pick(where)
        if name not in self.names:
            self.names.append(name)
        self.of[hit] = self.names.index(name)

    def pick(self, where):
        a, b, c = (self.p[self.t[:, i]] for i in range(3))
        n = np.cross(b - a, c - a)
        return where(self.middle(), n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12))

    def groove(self, distance, normal, half=.0017, deep=.007, where=None, name='gap'):
        """A joint between two panels: a dark strip along an outline, its middle pressed in."""
        for off in (-half, half, 0):
            self.split(distance(self.p) + off)
        d = distance(self.p)
        hit = np.abs(distance(self.middle())) < half
        if where is not None:
            hit &= self.pick(where)
        if name not in self.names:
            self.names.append(name)
        self.of[hit] = self.names.index(name)
        line = np.zeros(len(self.p), bool)
        line[self.t[hit].ravel()] = True
        line &= np.abs(d) < 3e-4
        self.p[line] -= normal(self.p[line]) * deep
