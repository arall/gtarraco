"""Shapes for what is fitted to a car. Each gives (points, triangles) in the frame of shell.py: x out, y up, s to the rear. Only numpy."""
import numpy as np


def sheet(P, wrap=False):
    """Triangles over a grid of points [n, m, 3]; `wrap` joins the last column to the first."""
    n, m = P.shape[:2]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m if wrap else m - 1), indexing='ij')
    a, b = i * m + j, i * m + (j + 1) % m
    return P.reshape(-1, 3), np.concatenate([np.stack([a, b, b + m], -1).reshape(-1, 3), np.stack([a, b + m, a + m], -1).reshape(-1, 3)])


def together(*parts):
    p, t, n = [], [], 0
    for a, b in parts:
        p.append(a)
        t.append(np.asarray(b) + n)
        n += len(a)
    return np.concatenate(p), np.concatenate(t)


def turn(part, rx=0, ry=0, rz=0, at=(0, 0, 0)):
    p, t = part
    for a, (i, j) in ((rx, (1, 2)), (ry, (2, 0)), (rz, (0, 1))):
        c, s = np.cos(a), np.sin(a)
        q = p.copy()
        q[:, i], q[:, j] = p[:, i] * c - p[:, j] * s, p[:, i] * s + p[:, j] * c
        p = q
    return p + np.array(at, float), t


def mirror(part):
    return part[0] * [-1, 1, 1], part[1][:, ::-1]


def pad(size, e=.35, n=20, m=12):
    """A cushion: an ellipsoid drawn out towards a box. e: 1 round, 0 square."""
    pw = lambda v, k: np.sign(v) * np.abs(v) ** k
    u, v = np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(-np.pi / 2, np.pi / 2, m)
    V, U = np.meshgrid(v, u, indexing='ij')
    P = np.stack([pw(np.cos(V), e) * pw(np.cos(U), e), pw(np.sin(V), e), pw(np.cos(V), e) * pw(np.sin(U), e)], -1) * np.array(size) / 2
    p, t = sheet(P, True)
    return p, t[:, ::-1]


def sweep(path, shape, up=(0, 1, 0)):
    """An outline [(sideways, up)] drawn along a path, closed at both ends."""
    p, shape = np.asarray(path, float), np.asarray(shape, float)
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = np.cross(d, up)
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(a, d)
    q, t = sheet(p[:, None] + a[:, None] * shape[None, :, :1] + b[:, None] * shape[None, :, 1:], True)
    n, m = len(shape), len(p)
    caps = [[0, i + 1, i] for i in range(1, n - 1)] + [[(m - 1) * n, (m - 1) * n + i, (m - 1) * n + i + 1] for i in range(1, n - 1)]
    return q, np.concatenate([t, caps])


circle = lambda r, n=8: [(r * np.cos(a), r * np.sin(a)) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)]
box = lambda w, h: [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]


def lathe(line, n=48):
    """[(radius, x)] turned about the axle, which runs along x."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    line = np.asarray(line, float)
    P = np.stack([np.repeat(line[:, 1:], n, 1), line[:, :1] * np.cos(a), line[:, :1] * np.sin(a)], -1)
    return sheet(P, True)


def rim_edges(t):
    """Edges that only one triangle has, in its direction."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    k = np.sort(e, 1)
    _, at, many = np.unique(k, axis=0, return_index=True, return_counts=True)
    return e[at[many == 1]]


def patch(p, t):
    """Only the points that are used."""
    used, back = np.unique(t, return_inverse=True)
    return p[used], back.reshape(t.shape), used


def sunk(p, t, move):
    """The patch moved by `move`, a vector for each point or one for all, and the walls down to it."""
    q = p + move
    e = rim_edges(t)
    e = e[~((np.abs(p[e[:, 0], 0]) < 2e-3) & (np.abs(p[e[:, 1], 0]) < 2e-3))]
    n = len(p)
    walls = np.concatenate([np.stack([e[:, 1], e[:, 0], e[:, 0] + n], 1), np.stack([e[:, 1], e[:, 0] + n, e[:, 1] + n], 1)])
    return (q, t), (np.concatenate([p, q]), walls)


def two(part):
    """The same, to be seen from both sides."""
    return part[0], np.concatenate([part[1], part[1][:, ::-1]])


def band(line, widths, deep, high=.004):
    """A strip along a line, `widths` metres broad, with a rounded face."""
    d = np.gradient(line, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.stack([-d[:, 1], d[:, 0], 0 * d[:, 0]], 1)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    w = np.interp(np.linspace(0, 1, len(line)), np.linspace(0, 1, len(widths)), widths)[:, None]
    rows = [line + side * w * a + np.array([0, 0, deep - high * b]) for a, b in ((-.5, 0), (-.35, .8), (0, 1), (.35, .8), (.5, 0))]
    P = np.stack(rows, 1)
    p, t = sheet(P)
    return p, np.concatenate([t, t[:, ::-1]])
