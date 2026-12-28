"""Real roofs from the aerial LiDAR of the ICGC (LiDAR Territorial v3, 2021-23, CC BY 4.0): writes local/roofs.json for src/city/measured.js.

python3 scripts/houses/roofs_lidar.py [--tiles DIR] [house or piece ...]     with names: prints those only, writes nothing
DIR holds 352552.laz, 352553.laz, 353552.laz, 353553.laz (docs/data.md says where from); needs laspy and lazrs. About ten minutes.
Run it again after parcels.py: a roof whose outline is no longer that of local/city.json is not used by the game.

How: every block of houses is cut into planes (points whose neighbourhoods lie in one plane, grown together, then fitted). Then the plan of each
house is cut by straight lines, where its planes meet or where the height jumps, and every piece takes the plane that fits its points best.
So all faces of a house share their corners. Left out: plants, masts, noise, things under 1.5 m2; walls (class 76) only tell how high parapets are.
Heights are metres over the sea, as in the game: its ground and that of the laser differ by a few centimetres in the middle.

{roofs: {id: {o: [number of corners, sum of the outline in cm], v: [x, z, ...] corners in cm from the first one of the outline (those of the outline first, in order),
  f: [{k: kind, p: [y at that first corner, slope to x, slope to z], r: [[corner, ...], ...] outline and holes, q: [[...], ...] how far the crest (parapet, railing)
  stands over the face at each edge, dm}], e: how far the eaves stand out over each edge of the outline, cm (-1: a neighbour stands there), c: share of the plan with points}}}
Kinds: t tiled slope, s other slope, f flat, o open ground.
"""
import argparse
import json
import math
import os
import sys
from multiprocessing import Pool

import numpy as np
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from shapely import STRtree, contains_xy, prepare, unary_union
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize

np.seterr(all='ignore')      # the Mac's matrix library reports faults that are none
TILES = ['352552', '352553', '353552', '353553']
OUT = 'local/roofs.json'
ROOF, GROUND, PLANT, OVERLAP, WALL = (6, 77), (2, 8, 75), (3, 4, 5, 7), 12, 76
PX = 0.2
LEAVE = {'r20270010', '87046513', 'r1295210_7', 'r1295210_8'}      # the cathedral and the houses on its porch have models of their own

def within(shape, x, z):
    prepare(shape)
    return contains_xy(shape, x, z)

def outline(b):
    return np.array(b['r'][0]).reshape(-1, 2)

# ---------------------------------------------------------------- points
def read(folder, plan):
    """x, z, y, class and warmth (red less blue) of all points in or within 1.5 m of a building."""
    import laspy
    out = []
    x0, z0, step = -1320, -900, 0.5
    from PIL import Image, ImageDraw
    im = Image.new('L', (3800, 3900))
    d = ImageDraw.Draw(im)
    for r in plan:
        d.polygon([((x - x0) / step, (z - z0) / step) for x, z in r], fill=1, outline=1)
    near = ndi.binary_dilation(np.asarray(im) > 0, iterations=4)
    for t in TILES:
        path = f'{folder}/{t}.laz'
        if not os.path.exists(path):
            print('no tile', t)
            continue
        with laspy.open(path) as f:
            for c in f.chunk_iterator(4_000_000):
                x, z = np.asarray(c.x) - 353450, 4553150 - np.asarray(c.y)
                i, j = ((x - x0) / step).astype(int), ((z - z0) / step).astype(int)
                ok = (i >= 0) & (j >= 0) & (i < near.shape[1]) & (j < near.shape[0])
                k = np.where(ok)[0]
                k = k[near[j[k], i[k]]]
                cls = np.asarray(c.classification)[k]
                keep = ~np.isin(cls, PLANT)
                k, cls = k[keep], cls[keep]
                warm = (np.asarray(c.red)[k].astype(float) - np.asarray(c.blue)[k]) / 256
                light = (np.asarray(c.red)[k].astype(float) + np.asarray(c.green)[k] + np.asarray(c.blue)[k]) / 768
                out.append(np.column_stack([x[k], z[k], np.asarray(c.z)[k], cls, warm, light]).astype('f4'))
        print('tile', t, sum(map(len, out)), flush=True)
    return np.concatenate(out)

# ---------------------------------------------------------------- planes of a block
def fit(p, rounds=4):
    """y = a + b x + c z, least squares with far points let go."""
    w = np.ones(len(p), bool)
    m = p[:, :2].mean(0)
    A = np.column_stack([np.ones(len(p)), p[:, :2] - m])
    q = np.zeros(3)
    for _ in range(rounds):
        q = np.linalg.lstsq(A[w], p[w, 2], rcond=None)[0]
        e = np.abs(A @ q - p[:, 2])
        lim = max(0.06, 2.5 * np.median(e))
        if (e < lim).sum() < 6:
            break
        w = e < lim
    return np.array([q[0] - q[1] * m[0] - q[2] * m[1], q[1], q[2]])

def at(q, x, z):
    return q[0] + q[1] * x + q[2] * z

def grow(p, least=14):
    """Which plane each point belongs to (-1: none), and the planes. Coordinates near zero, please."""
    n = len(p)
    if n < least:
        return np.full(n, -1), np.zeros((0, 3))
    tree = cKDTree(p[:, :2])
    k = min(20, n)
    dist, near = tree.query(p[:, :2], k=k)
    # a plane through each point's surroundings; then each takes the best one that a neighbour offers, so that edges stay sharp
    q = p[near] - p[:, None]
    w = (dist < 1.3).astype(float)
    A = np.concatenate([np.ones((n, k, 1)), q[:, :, :2]], 2)
    N = np.einsum('nki,nk,nkj->nij', A, w, A) + np.eye(3) * 1e-4
    s = np.linalg.solve(N, np.einsum('nki,nk,nk->ni', A, w, q[:, :, 2])[..., None])[..., 0]
    e = np.sqrt((w * (np.einsum('nki,ni->nk', A, s) - q[:, :, 2]) ** 2).sum(1) / w.sum(1))
    off = -q                                        # from the neighbour to the point
    guess = s[near][:, :, 0] + s[near][:, :, 1] * off[:, :, 0] + s[near][:, :, 2] * off[:, :, 1]
    score = e[near] + np.abs(guess - off[:, :, 2]) + (dist > 1.0) * 9
    best = near[np.arange(n), score.argmin(1)]
    g = s[best][:, 1:]
    fine = score.min(1) < 0.12
    i, j = np.repeat(np.arange(n), 8), near[:, :8].ravel()
    dx, dy = p[j, :2] - p[i, :2], p[j, 2] - p[i, 2]
    same = fine[i] & fine[j] & (np.hypot(*(g[i] - g[j]).T) < 0.11) & (np.abs((g[i] * dx).sum(1) - dy) < 0.11) & (np.abs((g[j] * dx).sum(1) - dy) < 0.11) & (np.hypot(*dx.T) < 1.1)
    _, own = connected_components(coo_matrix((np.ones(same.sum()), (i[same], j[same])), shape=(n, n)), directed=False)
    planes, label = [], np.full(n, -1)
    rnd = np.random.default_rng(7)
    todo = [np.where(own == c)[0] for c in np.where(np.bincount(own) >= least)[0]]
    while todo:
        m = todo.pop()
        q = fit(p[m])
        r = np.abs(at(q, p[m, 0], p[m, 1]) - p[m, 2])
        good = r < 0.16
        if good.mean() < 0.85 and len(m) > 2 * least:       # slopes that ran into one another: the best plane first, the rest again
            tries = p[m][np.array([rnd.choice(len(m), 3, replace=False) for _ in range(150)])]
            B = np.concatenate([np.ones((150, 3, 1)), tries[:, :, :2]], 2)
            ok = np.abs(np.linalg.det(B)) > 0.5
            if ok.any():
                qs = np.linalg.solve(B[ok], tries[ok][:, :, 2:])[..., 0]
                hits = np.abs(qs[:, :1] + qs[:, 1:2] * p[m, 0] + qs[:, 2:] * p[m, 1] - p[m, 2]) < 0.1
                good = hits[hits.sum(1).argmax()]
            if good.sum() < least:
                continue
            rest = m[~good]
            t = cKDTree(p[rest, :2]) if len(rest) else None
            if t is not None:
                pairs = t.query_pairs(0.6, output_type='ndarray')
                _, c = connected_components(coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), shape=(len(rest),) * 2), directed=False)
                todo += [rest[c == u] for u in np.where(np.bincount(c) >= least)[0]]
            m = m[good]
            q = fit(p[m])
        label[m] = len(planes)
        planes.append(q)
    if not planes:
        return label, np.zeros((0, 3))
    planes = np.array(planes)
    for _ in range(3):                              # each point to the best plane found among its neighbours
        l = label[near]
        r = np.where(l >= 0, np.abs(planes[l][:, :, 0] + planes[l][:, :, 1] * p[:, None, 0] + planes[l][:, :, 2] * p[:, None, 1] - p[:, None, 2]) + dist * 0.02, 9)
        b = r.argmin(1)
        label = np.where(r.min(1) < 0.16, l[np.arange(n), b], -1)
        for c in np.unique(label[label >= 0]):
            if (label == c).sum() >= 8:
                planes[c] = fit(p[label == c], 2)
    return label, planes

def tidy(q, p, dirs):
    """Slopes that are none are made level; the others turn to the nearest direction of the walls when it is close."""
    s = math.hypot(q[1], q[2])
    m = p.mean(0)
    if s < 0.05:
        return np.array([np.median(p[:, 2]), 0, 0])
    a = math.atan2(q[2], q[1])
    turn = min((((d - a + math.pi / 4) % (math.pi / 2)) - math.pi / 4 for d in dirs), key=abs, default=9)
    if abs(turn) < math.radians(7):
        a += turn
    b, c = s * math.cos(a), s * math.sin(a)
    return np.array([np.median(p[:, 2] - b * p[:, 0] - c * p[:, 1]), b, c])

# ---------------------------------------------------------------- the plan of a house
def lines_of(lab, h, planes, x0, z0, dirs, poly):
    """Straight lines where one plane gives way to another: [(point, direction, from, to)] with the stretch they were seen on."""
    found = []
    H, W = lab.shape
    pairs = {}
    for a, b, dx, dz in ((lab[:, :-1], lab[:, 1:], 0.5, 0), (lab[:-1], lab[1:], 0, 0.5)):
        j, i = np.where((a != b) & (a > -9) & (b > -9))
        for u, v, r, c in zip(a[j, i], b[j, i], j, i):
            pairs.setdefault((min(u, v), max(u, v)), []).append((x0 + (c + 0.5 + dx) * PX, z0 + (r + 0.5 + dz) * PX))
    for (u, v), pts in sorted(pairs.items()):
        pts = np.array(pts)
        if len(pts) * PX < 0.8:
            continue
        d = planes[u] - planes[v]
        gap = np.abs(at(d, pts[:, 0], pts[:, 1]))
        s = math.hypot(d[1], d[2])
        if s > 0.08:                                # where the planes meet
            off = np.abs(at(d, pts[:, 0], pts[:, 1])) / s
            hit = off < 0.6
            if hit.sum() * PX > 0.8:
                a = math.atan2(d[1], -d[2])
                m = pts[hit].mean(0)
                n = np.array([d[1], d[2]]) / s
                m = m - n * at(d, *m) / s
                t = (pts[hit] - m) @ [math.cos(a), math.sin(a)]
                found.append((m, a, t.min(), t.max(), hit.sum() + 1000))
                pts = pts[~hit]
        # steps: along the directions of the walls, the longest first
        while len(pts) * PX > 0.9:
            best = None
            for a in dirs:
                n = (pts @ [-math.sin(a), math.cos(a)])
                lo = n.min()
                hist = np.bincount(((n - lo) / 0.1).astype(int))
                c = np.convolve(hist, np.ones(5), 'same')
                i = c.argmax()
                if best is None or c[i] > best[0]:
                    best = (c[i], a, lo + (i + 0.5) * 0.1)
            _, a, o = best
            n = pts @ [-math.sin(a), math.cos(a)]
            hit = np.abs(n - o) < 0.32
            if hit.sum() * PX < 0.9:
                break
            o = np.median(n[hit])
            t = pts[hit] @ [math.cos(a), math.sin(a)]
            t = np.sort(t)
            found.append((np.array([-math.sin(a), math.cos(a)]) * o, a, t[int(len(t) * 0.03)], t[int(len(t) * 0.97)], hit.sum()))
            pts = pts[~hit]
    # one of those that nearly coincide, the walls of the house before all
    r = np.array(poly.exterior.coords)
    keep = [(p, math.atan2(*(q - p)[::-1]), 0, np.hypot(*(q - p)), 1e6) for p, q in zip(r, r[1:]) if np.hypot(*(q - p)) > 0.5]
    n = len(keep)
    for f in sorted(found, key=lambda f: -f[4]):
        d = np.array([math.cos(f[1]), math.sin(f[1])])
        ends = [f[0] + d * f[2], f[0] + d * f[3]]
        for g in keep:
            if abs(math.sin(g[1] - f[1])) > 0.12:
                continue
            m = np.array([-math.sin(g[1]), math.cos(g[1])])
            e = np.array([math.cos(g[1]), math.sin(g[1])])
            if max(abs((p - g[0]) @ m) for p in ends) < 0.42 and min((p - g[0]) @ e for p in ends) < g[3] + 3 and max((p - g[0]) @ e for p in ends) > g[2] - 3:
                i, t = next(i for i, k in enumerate(keep) if k is g), [(p - g[0]) @ e for p in ends]
                if g[4] < 1e6:
                    keep[i] = (g[0], g[1], min(g[2], *t), max(g[3], *t), g[4])
                elif min(t) < g[2] - 0.5 or max(t) > g[3] + 0.5:        # it goes on from a wall of the house
                    keep.append((g[0], g[1], min(t), max(t), f[4]))
                break
        else:
            keep.append(f)
    return keep[n:]

def cut(poly, lines, far):
    parts = [poly.exterior] + [LineString([m + np.array([math.cos(a), math.sin(a)]) * (t0 - far), m + np.array([math.cos(a), math.sin(a)]) * (t1 + far)]) for m, a, t0, t1, _ in lines]
    net = unary_union(parts, grid_size=0.001)
    grown = poly.buffer(0.02)
    return [c for c in polygonize(net) if c.area > 0.005 and grown.contains(c.representative_point())]

def share(cells, gx, gz, inside, L, y, names, planes):
    """Gives every cell the plane that fits it best: (what is left over, the faces)."""
    tree = STRtree(cells)
    centre = np.column_stack([gx[inside], gz[inside]])
    a, b = tree.query([Point(q) for q in centre], predicate='within')
    which = np.full(len(centre), -1)
    which[a] = b
    n = len(cells)
    cost = np.zeros((n, len(names)))
    for m, u in enumerate(names):
        e = np.minimum(np.abs(at(planes[u], centre[:, 0], centre[:, 1]) - y[inside]), 0.8) + 0.12 * (L[inside] != u)
        np.add.at(cost[:, m], which[a], e[a] * PX * PX)
    sides = {}
    for k, c in enumerate(cells):
        for m in tree.query(c, predicate='touches'):
            if m > k:
                s = c.intersection(cells[m]).length
                if s > 0.01:
                    sides.setdefault(k, []).append((m, s))
                    sides.setdefault(int(m), []).append((k, s))
    own = cost.argmin(1)
    counted = np.bincount(which[a], minlength=n)
    for _ in range(12):
        before = own.copy()
        for k in np.argsort([c.area for c in cells], kind='stable'):
            bonus = np.zeros(len(names))
            for m, s in sides.get(int(k), []):
                bonus[own[m]] += s
            own[k] = (cost[k] - 0.12 * bonus).argmin() if counted[k] or bonus.any() else own[k]
        if (own == before).all():
            break
    faces = []
    for m in np.unique(own):
        g = unary_union([c for c, o in zip(cells, own) if o == m], grid_size=0.001)
        faces += [[int(names[m]), q] for q in getattr(g, 'geoms', [g]) if q.area > 0]
    return float(cost[np.arange(n), own].sum()), faces

def solve(poly, pts, lab, planes, kinds, dirs):
    """Faces [(label, polygon)] that fill the plan, and how much of it had points."""
    x0, z0, x1, z1 = poly.bounds
    W, H = int((x1 - x0) / PX) + 2, int((z1 - z0) / PX) + 2
    gx, gz = np.meshgrid(x0 + (np.arange(W) + 0.5) * PX, z0 + (np.arange(H) + 0.5) * PX)
    inside = within(poly, gx, gz)
    if not inside.any() or not len(pts):
        return None
    d, i = cKDTree(pts[:, :2]).query(np.column_stack([gx[inside], gz[inside]]))
    seen = float((d < 0.75).mean())
    use = lab >= 0
    if use.sum() < 8 or seen < 0.5:
        return None
    L = np.full((H, W), -9)
    d, i = cKDTree(pts[use, :2]).query(np.column_stack([gx[inside], gz[inside]]))
    L[inside] = lab[use][i]
    # specks go to what is round them
    for _ in range(4):
        gone = np.zeros_like(inside)
        for u in np.unique(L[inside]):
            c, n = ndi.label(L == u)
            size = np.bincount(c.ravel())
            gone |= np.isin(c, np.where(size * PX * PX < 1.5)[0][np.where(size * PX * PX < 1.5)[0] > 0])
        if not gone.any() or (gone | ~inside).all():
            break
        r, c = ndi.distance_transform_edt(gone | ~inside, return_distances=False, return_indices=True)
        L = np.where(gone, L[r, c], L)
    names = np.unique(L[inside])
    y = np.zeros((H, W))
    y[inside] = pts[use, 2][i]
    lines = lines_of(L, y, planes, x0, z0, dirs, poly) if len(names) > 1 else []
    # how far the lines run on beyond what was seen of them: the least that parts the levels well
    size, best = math.sqrt(poly.area), None
    for far in ([2 * size + 10] if len(lines) <= 9 else [1.5, 4.0, 10.0] if len(lines) < 60 else [1.5, 4.0]) if lines else [0]:
        got = share(cut(poly, lines, far) if lines else [poly], gx, gz, inside, L, y, names, planes)
        if best is None or got[0] < best[0] - 0.015 * poly.area:
            best = got
    faces = best[1]
    # small leftovers join the neighbour they share most with
    while len(faces) > 1:
        k = min(range(len(faces)), key=lambda i: faces[i][1].area)
        g = faces[k][1]
        thin = g.buffer(-0.3).is_empty
        if g.area >= 1.4 and not thin:
            thin = next((i for i, f in enumerate(faces) if f[1].buffer(-0.3).is_empty), None)
            if thin is None:
                break
            k, g = thin, faces[thin][1]
        s = [(g.intersection(f[1]).length if i != k else -1, i) for i, f in enumerate(faces)]
        i = max(s)[1]
        union = unary_union([faces[i][1], g], grid_size=0.001)
        if not isinstance(union, Polygon):
            faces.pop(k)
            continue
        faces[i][1] = union
        faces.pop(k)
        go = True
        while go:                                   # two faces of one plane that touch are one
            go = False
            for u in range(len(faces)):
                for v in range(u):
                    if faces[u][0] == faces[v][0] and faces[u][1].intersection(faces[v][1]).length > 0.05:
                        w = unary_union([faces[u][1], faces[v][1]], grid_size=0.001)
                        if isinstance(w, Polygon):
                            faces[v][1] = w
                            faces.pop(u)
                            go = True
                            break
                if go:
                    break
    return faces, seen

def rings_of(faces, poly):
    """Corners shared by all faces, those of the outline first, and the rings as numbers of corners."""
    out = np.array(poly.exterior.coords)[:-1]
    raw = [[np.array(r.coords)[:-1] for r in [g.exterior, *g.interiors]] for _, g in faces]
    every = np.concatenate([out] + [r for f in raw for r in f])
    tree = cKDTree(every)
    first = np.array([min(q) for q in tree.query_ball_point(every, 0.012)])
    uniq, idx = np.unique(first, return_inverse=True)
    spots = every[uniq]
    if (idx[:len(out)] != np.arange(len(out))).any():       # an outline that touches itself
        return None, []
    known = cKDTree(spots)
    rings = []
    for f in raw:                                   # every corner that lies on a side is put into it
        g = []
        for r in f:
            q = []
            for a, b in zip(r, np.roll(r, -1, 0)):
                l = np.hypot(*(b - a))
                if l < 1e-6:
                    continue
                d = (b - a) / l
                near = known.query_ball_point((a + b) / 2, l / 2 + 0.02)
                t = (spots[near] - a) @ d
                o = np.abs((spots[near] - a) @ [-d[1], d[0]])
                q += [near[i] for i in np.argsort(t) if o[i] < 0.012 and -0.012 < t[i] < l - 0.012]
            q = [int(v) for i, v in enumerate(q) if v != q[i - 1]]
            if len(q) > 2:
                g.append(q)
        rings.append(g)
    # corners where nothing turns and nobody else ends go
    need = set(range(len(out)))
    used = {}
    for g in rings:
        for q in g:
            for i, v in enumerate(q):
                a, b = spots[q[i - 1]], spots[q[(i + 1) % len(q)]]
                used.setdefault(v, set()).add((q[i - 1], q[(i + 1) % len(q)]))
                c, d = spots[v] - a, b - spots[v]
                if abs(c[0] * d[1] - c[1] * d[0]) > 0.012 * (np.hypot(*c) + np.hypot(*d)) or c @ d < 0:
                    need.add(v)
    need |= {v for v, s in used.items() if len({frozenset(t) for t in s}) > 1}
    rings = [[[v for v in q if v in need] for q in g] for g in rings]
    order = list(range(len(out))) + sorted(v for v in need if v >= len(out))
    new = {v: i for i, v in enumerate(order)}
    return spots[order], [[[new[v] for v in q] for q in g if len(q) > 2] for g in rings]

def block(job):
    """All houses of one block."""
    houses, others, pts = job
    o = np.array(houses[0][1][0])
    p = pts[:, :3].astype(float) - [o[0], o[1], 0]
    cls, warm = pts[:, 3].astype(int), pts[:, 4]
    roof, floor = np.isin(cls, ROOF), np.isin(cls, GROUND)
    # What the overlap of two flights holds has no class: it counts where it lies on what has one.
    typed = roof | floor
    if typed.sum() < 20:
        return {}
    loose = np.where(cls == OVERLAP)[0]
    if len(loose):
        d, i = cKDTree(p[typed][:, :2]).query(p[loose, :2], k=4)
        gap = np.abs(p[typed][:, 2][i] - p[loose, 2][:, None])
        gap[d > 1.0] = 9
        best = gap.argmin(1)
        ok = gap[np.arange(len(loose)), best] < 0.2
        roof[loose[ok]] = roof[typed][i[np.arange(len(loose)), best]][ok]
        floor[loose[ok]] = ~roof[loose[ok]]
    a, b = np.where(roof)[0], np.where(floor)[0]
    polys = [Polygon(np.array(r) - o).buffer(0) for _, r in houses]
    la, qa = grow(p[a])
    lab = np.full(len(p), -1)
    lab[a] = la
    # directions of the walls about each plane
    where = [q.exterior for g in polys for q in getattr(g, 'geoms', [g]) if not q.is_empty]
    segs = np.array([[*c, *d] for w in where for c, d in zip(w.coords, w.coords[1:]) if math.dist(c, d) > 1.5]).reshape(-1, 4)
    mids, ang, long = (segs[:, :2] + segs[:, 2:]) / 2, np.arctan2(segs[:, 3] - segs[:, 1], segs[:, 2] - segs[:, 0]), np.hypot(segs[:, 2] - segs[:, 0], segs[:, 3] - segs[:, 1])
    planes, kinds = [], []
    for k in range(len(qa)):
        m = np.where(lab == k)[0]
        # tops of parapets and edges of things: strips, no roofs
        if len(m) < 10 or np.sqrt(np.linalg.eigvalsh(np.cov(p[m, :2].T))[0]) < 0.16:
            lab[m] = -1
            planes.append([0, 0, 0]); kinds.append('-')
            continue
        near = np.hypot(*(mids - p[m, :2].mean(0)).T) < 14 if len(mids) else []
        q = tidy(qa[k], p[m], ang[near] if len(mids) else [])
        s = math.hypot(q[1], q[2])
        planes.append(q)
        kinds.append('f' if s < 0.05 else 't' if 0.12 < s < 1 and np.median(warm[m]) > 14 else 's')
    base = len(planes)
    out = {}
    trees = STRtree([Polygon(r).buffer(0) for r in others]) if others else None
    pt = cKDTree(p[:, :2])
    for (name, ring), poly in zip(houses, polys):
        if not isinstance(poly, Polygon) or poly.is_empty:
            continue
        ring = np.array(ring) - o
        poly = Polygon(ring)
        if not poly.is_valid:
            continue
        x0, z0, x1, z1 = poly.bounds
        box = np.where((p[:, 0] > x0 - 1.5) & (p[:, 0] < x1 + 1.5) & (p[:, 1] > z0 - 1.5) & (p[:, 1] < z1 + 1.5))[0]
        inner = box[within(poly.buffer(-0.12), p[box, 0], p[box, 1])]
        ground = inner[floor[inner]]
        PL, KD = [np.array(q, float) for q in planes], list(kinds)
        l = lab[inner].copy()
        if len(ground) >= 8:
            PL.append(np.array([np.median(p[ground, 2]), 0, 0]))
            KD.append('o')
            l[floor[inner]] = len(PL) - 1
        few = np.bincount(l[l >= 0], minlength=len(PL)) if (l >= 0).any() else np.zeros(len(PL))
        l[(l >= 0) & (few[l] < 6)] = -1
        # a level tells two floors apart only when they are 0.12 m or more from one another
        flats = [k for k in np.unique(l[l >= 0]) if KD[k] == 'f']
        flats.sort(key=lambda k: -few[k])
        for i, k in enumerate(flats):
            for j in flats[:i]:
                if abs(PL[k][0] - PL[j][0]) < 0.12:
                    l[l == k] = j
                    break
        e = [(math.atan2(d[1], d[0]), np.hypot(*d)) for d in np.roll(ring, -1, 0) - ring if np.hypot(*d) > 0.8]
        dirs = []
        for a_, _ in sorted(e, key=lambda t: -t[1]):
            for c in (a_, a_ + math.pi / 2):
                if all(abs(math.sin(c - d)) > 0.09 for d in dirs):
                    dirs.append(c)
        got = solve(poly, p[inner], l, PL, KD, dirs[:14] or [0, math.pi / 2])
        if not got:
            continue
        faces, seen = got
        spots, rings = rings_of(faces, poly)
        if spots is None:
            continue
        if any(len(g) < 1 for g in rings):
            keep = [i for i, g in enumerate(rings) if g]
            faces, rings = [faces[i] for i in keep], [rings[i] for i in keep]
        # who stands at the other side of every edge
        edge = {}
        for i, g in enumerate(rings):
            for q in g:
                for u, v in zip(q, q[1:] + q[:1]):
                    edge.setdefault((u, v), i)
        # Small things far above all that is round them are masts, cranes, plants or scaffolds, no stair heads: the roof goes on under them.
        for i in np.argsort([g.area for _, g in faces]):
            g = faces[i][1]
            if g.area > 9 or KD[faces[i][0]] == 'o':
                continue
            c = g.representative_point()
            next_to = {edge[(v, u)] for (u, v), k in edge.items() if k == i and (v, u) in edge} - {i}
            next_to = [j for j in next_to if KD[faces[j][0]] != 'o']
            if next_to:
                j = max(next_to, key=lambda j: at(PL[faces[j][0]], c.x, c.y))
                if at(PL[faces[i][0]], c.x, c.y) - at(PL[faces[j][0]], c.x, c.y) > (2.4 if g.area < 4 else 3.5):
                    faces[i][0] = faces[j][0]
        side = box[~floor[box]]
        sp, st = p[side], cKDTree(p[side][:, :2]) if len(side) else None
        def above(i, u, v):
            a, b = spots[u], spots[v]
            n = np.hypot(*(b - a))
            if n < 0.8 or st is None or KD[faces[i][0]] == 't':
                return 0
            other = edge.get((v, u))
            q = PL[faces[i][0]]
            mid = (a + b) / 2
            if other is not None and at(PL[faces[other][0]], *mid) > at(q, *mid) - 0.3:
                return 0
            d = (b - a) / n
            near = st.query_ball_point(mid, n / 2 + 0.4)
            r = sp[near]
            s, t = (r[:, :2] - a) @ d, (r[:, :2] - a) @ [-d[1], d[0]]
            y = r[:, 2] - at(q, r[:, 0], r[:, 1])
            m = (s > 0.2) & (s < n - 0.2) & (np.abs(t) < 0.42) & (y > 0.15) & (y < 3.4)
            bins = np.floor(s[m] / 0.5).astype(int)
            need = max(1, int((n - 0.4) / 0.5))
            tops = [y[m][bins == c].max() for c in np.unique(bins)]
            if len(tops) < 0.55 * need or len(tops) < 2:
                return 0
            return int(round(10 * min(2.6, float(np.percentile(tops, 45)))))
        F = []
        for i, ((k, _), g) in enumerate(zip(faces, rings)):
            q = PL[k]
            c = spots[g[0]].mean(0)
            F.append({'k': KD[k], 'p': [round(float(at(q, *ring[0])), 2), round(float(q[1]), 3), round(float(q[2]), 3)], 'r': g,
                      'q': [[above(i, u, v) for u, v in zip(r, r[1:] + r[:1])] for r in g]})
            if not any(map(any, F[-1]['q'])):
                del F[-1]['q']
        eaves = []
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            n = np.hypot(*(b - a))
            if n < 0.3:
                eaves.append(0)
                continue
            d = (b - a) / n
            w = np.array([d[1], -d[0]])
            beyond = [any(trees.geometries[i].contains(Point(a + d * n * s + w * 0.45 + o)) for i in trees.query(Point(a + d * n * s + w * 0.45 + o))) for s in (0.2, 0.5, 0.8)] if trees else [False]
            if sum(beyond) >= 2:
                eaves.append(-1)
                continue
            near = pt.query_ball_point((a + b) / 2, n / 2 + 1.2)
            r = p[near][roof[near]]
            s, t = (r[:, :2] - a) @ d, (r[:, :2] - a) @ w
            i = next((edge[e] for e in edge if e[0] < len(ring) and np.allclose(spots[e[0]], a, atol=0.02) and abs((spots[e[1]] - a) @ w) < 0.05 and (spots[e[1]] - a) @ d > 0), None)
            if i is None:
                eaves.append(20)
                continue
            y = r[:, 2] - at(PL[faces[i][0]], r[:, 0], r[:, 1])
            m = (s > 0) & (s < n) & (t > 0.02) & (t < 1.2) & (np.abs(y) < 0.3)
            eaves.append(int(round(100 * min(0.9, float(np.percentile(t[m], 85)) + 0.05))) if m.sum() > max(3, n) else 10)
        v = np.rint((spots - ring[0]) * 100).astype(int)
        out[name] = {'o': [len(ring), int(round(float((ring + o).sum()) * 100))], 'v': v.ravel().tolist(), 'f': F, 'e': eaves, 'c': round(seen, 2)}
    return out

def main():
    arg = argparse.ArgumentParser()
    arg.add_argument('--tiles', default=os.environ.get('LIDAR', 'local/lidar'))
    arg.add_argument('--points', help='keeps the points that were read here (.npy), and takes them from here the next time')
    arg.add_argument('--out', default=OUT)
    arg.add_argument('names', nargs='*')
    arg = arg.parse_args()
    city = json.load(open('local/city.json'))
    first = city['parcels_from']
    B = [(b['id'], outline(b), k) for k, b in enumerate(city['buildings']) if not b.get('gone') and not b.get('yard') and b['id'] not in LEAVE and len(b['r']) == 1]
    if arg.points and os.path.exists(arg.points):
        P = np.load(arg.points)
    else:
        P = read(arg.tiles, [r for _, r, _ in B])
        if arg.points:
            np.save(arg.points, P)
    shapes = [Polygon(r).buffer(0) for _, r, _ in B]
    tree = STRtree(shapes)
    i, j = tree.query([s.buffer(0.25) for s in shapes], predicate='intersects')
    _, group = connected_components(coo_matrix((np.ones(len(i)), (i, j)), shape=(len(B),) * 2), directed=False)
    P = P[np.argsort(P[:, 0], kind='stable')]
    X = P[:, 0]
    jobs = []
    for g in np.unique(group):
        m = np.where(group == g)[0]
        if arg.names and not any(B[k][0] in arg.names for k in m):
            continue
        x0, z0, x1, z1 = np.array([shapes[k].bounds for k in m if not shapes[k].is_empty]).T
        x0, z0, x1, z1 = x0.min() - 1.5, z0.min() - 1.5, x1.max() + 1.5, z1.max() + 1.5
        q = P[np.searchsorted(X, x0):np.searchsorted(X, x1)]
        q = q[(q[:, 1] > z0) & (q[:, 1] < z1)]
        around = unary_union([shapes[k] for k in m]).buffer(1.5)
        q = np.asarray(q[within(around, q[:, 0], q[:, 1])])
        if len(q):
            jobs.append(([(B[k][0], B[k][1].tolist()) for k in m], [B[k][1].tolist() for k in m], q))
    jobs.sort(key=lambda j: -len(j[2]))
    print('blocks', len(jobs), 'largest', len(jobs[0][2]), flush=True)
    out = {}
    with Pool(int(os.environ.get('JOBS', 5))) as pool:
        for n, r in enumerate(pool.imap(block, jobs)):
            out.update(r)
    if arg.names:
        for n in arg.names:
            print(n, json.dumps(out.get(n)))
        return
    out = {n: out[n] for n, *_ in B if n in out}
    text = json.dumps({'note': 'made by scripts/houses/roofs_lidar.py from LiDAR Territorial v3 of the ICGC, CC BY 4.0', 'roofs': out}, separators=(',', ':'))
    with open(arg.out + '.part', 'w') as f:
        f.write(text)
    os.replace(arg.out + '.part', arg.out)
    f = [q for r in out.values() for q in r['f']]
    print('buildings', len(B), 'measured', len(out), 'of them houses of the Catastro', sum(n in out for n, _, k in B if k >= first), 'of', sum(k >= first for *_, k in B),
          'faces', len(f), {k: sum(q['k'] == k for q in f) for k in 'tsfo'}, 'MB', round(len(text) / 1e6, 2))

if __name__ == '__main__':
    main()
