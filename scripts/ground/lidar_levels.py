"""True levels for surveyed streets: fits the nodes of the 4 m terrain to the ground points of the ICGC LiDAR.

python3 scripts/ground/lidar_levels.py points FOLDER                           once: the ground points of the tiles (*.laz) in FOLDER, into local/lidar/ground.npy; needs laspy
python3 scripts/ground/lidar_levels.py measure NAME PAVING ...                 writes scripts/ground/levels/NAME.json (numbers only)
python3 scripts/ground/lidar_levels.py apply NAME                              sets its nodes in public/city/ground.bin, and lets the houses follow
Then scripts/ground/level_check.py. PAVING: names of src/city/pavings.json; the surveys must be written first, for they say how high each surface lies.
local/lidar/ground.npy: x, z, y of the points of class 2 up to 30 m beside every street, in the metres of the game.
`measure` needs numpy, scipy and shapely. Order of what writes the terrain: build_city.py, street_levels.py, enrejolat_levels.py, prim_sud_levels.py, then `apply`.
This is the only way in which public/city/ground_houses.bin may change: a described house counts its heights from the foot of its walls, so it goes up or
down by as much as the street before it. `apply` twice changes nothing more.

Every point on a paving says how high the terrain must lie for that surface to be where the laser saw it: y - h + sunk (h: height of the surface in the survey).
The nodes are those that fit these best, all at once, so nothing is smoothed by eye; where few points tell, the ground runs straight between those that do. What lies more
than 12 cm off the fit is left out and the fit done again: cars, crowns, walls. Nodes that no street touches, and those set by hand, stay.
"""
import glob
import json
import os
import sys

import numpy as np

sys.path.insert(0, 'scripts/panos')

GROUND, OUT, POINTS = 'public/city/ground.bin', 'scripts/ground/levels', 'local/lidar/ground.npy'
TILES, BESIDE = ('352552', '352553', '353552', '353553', '354552', '354553'), 30     # those of the ICGC that hold the town; metres beside a street that are kept
HOUSES, FADE, SIDE = 'public/city/ground_houses.bin', 20, 24     # metres beside the paving in which the terrain goes back to what it was; the same where the laser tells the ground there: a bank moves with its street
WEAK, STRAIGHT, FAR = 0.02, 0.6, 0.12      # pull to the old height; pull to lie in line with the nodes on both sides; metres off the fit that count as no ground
TOLD = 20                                # points that settle a node: with fewer, a later group that touches it takes it over
LANDMARKS = ('balco', 'palmeres', 'ferrers', 'prim')
# Where the laser saw something under or over the street: the ground is bridged there. Seen on the orthophoto.
HOLES = [
    [(-540, 57), (-534, 60), (-547.5, 80), (-553, 76.5)],      # ramp of the car park of the market, in Cristòfor Colom
    [(1006, -52), (1018, -52), (1018.5, -40), (1012, -34), (1004, -34)],      # a garden over its wall, at the corner of Ernest Lluch
    [(-935, 636), (-887, 650), (-889, 662), (-937, 650)], [(-869, 655), (-820, 668), (-823, 680), (-871, 667)],      # the two mouths of the underpass by the Moll de Costa
]


def grid():
    return json.load(open('public/city/city.json'))['grid']


def rings(paving, keys):
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    return unary_union([Polygon(r[0], r[1:]).buffer(0) for r in keys(paving)])


def kept(g, name):
    """Nodes that stay: under landmarks with heights of their own, set to true levels by street_levels.py, or well measured with another group."""
    from shapely.geometry import box
    import street_levels
    import views
    out = set(street_levels.levels(views.World(real=True)))
    for path in glob.glob(f'{OUT}/*.json'):
        if os.path.basename(path) != f'{name}.json':
            out |= {(r[1], r[0]) for r in json.load(open(path))['levels'] if r[3] >= TOLD}
    for mark in LANDMARKS:
        path = f'public/city/{mark}.json'
        shape = rings(json.load(open(path)), lambda d: d.get('outline') or []) if os.path.exists(path) else None
        if shape is None or shape.is_empty:
            continue
        x0, z0, x1, z1 = shape.bounds
        for j in range(int((z0 - g['z0']) // g['step']), int((z1 - g['z0']) // g['step']) + 2):
            for i in range(int((x0 - g['x0']) // g['step']), int((x1 - g['x0']) // g['step']) + 2):
                x, z = g['x0'] + i * g['step'], g['z0'] + j * g['step']
                if shape.intersects(box(x - g['step'], z - g['step'], x + g['step'], z + g['step'])):
                    out.add((j, i))
    return out


def weights(g, x, z):
    """The three nodes of the triangle under each point and their shares, as Ground.at in src/city/ground.js."""
    a, b = (x - g['x0']) / g['step'], (z - g['z0']) / g['step']
    i, j = np.floor(a).astype(int), np.floor(b).astype(int)
    u, v, k = a - i, b - j, j * g['nx'] + i
    low = u + v < 1
    nodes = np.stack([np.where(low, k, k + g['nx'] + 1), k + 1, k + g['nx']], 1)
    shares = np.stack([np.where(low, 1 - u - v, u + v - 1), np.where(low, u, 1 - v), np.where(low, v, 1 - u)], 1)
    return nodes, shares


def targets(points, names):
    """x, z and the height the terrain should have, for the points on these pavings, and which cells they pave."""
    import shapely
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    out, shapes = [], []
    for name in names:
        d = json.load(open(f'public/city/ground/{name}.json'))
        shape = rings(d, lambda q: q['outline'])
        shapes.append(shape)
        x0, z0, x1, z1 = shape.bounds
        p = points[(points[:, 0] > x0) & (points[:, 0] < x1) & (points[:, 1] > z0) & (points[:, 1] < z1)]
        p = p[shapely.contains_xy(shape.buffer(-0.35).difference(unary_union([Polygon(h) for h in HOLES])), p[:, 0], p[:, 1])]
        by = {}
        for a in d['areas']:
            by.setdefault(a.get('h', 0), []).append(Polygon(a['p'][0], a['p'][1:]).buffer(0))
        high, seen = np.full(len(p), np.nan), np.zeros(len(p), int)
        for h, parts in by.items():
            m = shapely.contains_xy(unary_union(parts).buffer(-0.2), p[:, 0], p[:, 1])
            high[m], seen[m] = h, seen[m] + 1
        ok = seen == 1                                   # paint on the road is as high as the road; what two heights claim tells nothing
        out.append(np.c_[p[ok, 0], p[ok, 1], p[ok, 2] - high[ok] + d.get('sunk', 0.12)])
    return np.concatenate(out), unary_union(shapes)


def fit(g, old, t, still):
    from scipy.sparse import coo_matrix, vstack
    from scipy.sparse.linalg import spsolve
    nodes, shares = weights(g, t[:, 0], t[:, 1])
    used = np.array(sorted({n for n in np.unique(nodes) if divmod(n, g['nx']) not in still}))
    if not len(used):
        sys.exit('every node of these pavings is set already')
    place = np.full(g['nx'] * g['nz'], -1)
    place[used] = np.arange(len(used))
    flat, n = old.ravel(), len(used)
    need = t[:, 2] - (flat[nodes] * shares).sum(1)       # how far the terrain has to move at each point
    three = np.array([(k - s, k, k + s) for k in used for s in (1, g['nx']) if place[k - s] >= 0 and place[k + s] >= 0])
    r = np.arange(len(three))
    ties = coo_matrix((np.repeat([1., -2., 1.], len(r)), (np.tile(r, 3), place[three.T.ravel()])), (len(r), n)).tocsr()
    bent = flat[three] @ [1, -2, 1]                       # how far the old ground is from straight there
    keep, move = np.ones(len(t), bool), np.zeros(n)
    for _ in range(12):
        # a street with many points counts no more than one with few: each square metre once
        cell = np.floor(t[:, 0]).astype(int) * 100000 + np.floor(t[:, 1]).astype(int)
        _, back, count = np.unique(cell[keep], return_inverse=True, return_counts=True)
        w = np.zeros(len(t))
        w[keep] = 1 / np.sqrt(count[back])
        m, c = place[nodes], np.repeat(np.arange(len(t)), 3)
        ok = m.ravel() >= 0
        A = coo_matrix(((shares * w[:, None]).ravel()[ok], (c[ok], m.ravel()[ok])), (len(t), n)).tocsr()
        eye = coo_matrix((np.full(n, WEAK), (np.arange(n), np.arange(n))), (n, n)).tocsr()
        M = vstack([A, ties * STRAIGHT, eye]).tocsr()
        move = spsolve((M.T @ M).tocsc(), M.T @ np.r_[need * w, -bent * STRAIGHT, np.zeros(n)])
        moved = np.zeros(g['nx'] * g['nz'])
        moved[used] = move
        off = need - (moved[nodes] * shares).sum(1)
        new = (off < FAR) & (off > -FAR)
        if (new == keep).all():
            break
        keep = new
    return used, move, off, keep


def sides(g, points, used, still):
    """The ground beside the paving, where the laser tells it: [column, row, metres, points]. Not by a house: a yard behind it would lift or sink its walls."""
    from scipy.spatial import cKDTree
    from shapely.geometry import Point, Polygon
    from shapely.strtree import STRtree
    houses = [Polygon(list(zip(b['r'][0][::2], b['r'][0][1::2]))).buffer(0) for b in json.load(open('local/city.json'))['buildings'] if not b.get('gone')]
    town, holes = STRtree(houses), [Polygon(h) for h in HOLES]
    at, tree = np.array([(k % g['nx'], k // g['nx']) for k in used]), cKDTree(points[:, :2])
    taken, out = {tuple(q) for q in at}, []
    for i in range(max(0, at[:, 0].min() - 6), min(g['nx'], at[:, 0].max() + 7)):
        for j in range(max(0, at[:, 1].min() - 6), min(g['nz'], at[:, 1].max() + 7)):
            if (i, j) in taken or (j, i) in still or np.hypot(*(at - (i, j)).T).min() * g['step'] >= SIDE:
                continue
            if len(town.query(Point(g['x0'] + i * g['step'], g['z0'] + j * g['step']), predicate='dwithin', distance=1.5 * g['step'])):
                continue
            if any(h.distance(Point(g['x0'] + i * g['step'], g['z0'] + j * g['step'])) < 2 for h in holes):
                continue
            near = tree.query_ball_point((g['x0'] + i * g['step'], g['z0'] + j * g['step']), 2)
            if len(near) >= 8:
                out.append([i, j, round(float(np.median(points[near, 2])), 2), len(near)])
    return out


def write(name, pavings, rows, beside=()):
    with open(f'{OUT}/{name}.json', 'w') as f:
        f.write(json.dumps({'pavings': pavings, 'source': 'ICGC LiDAR Territorial v3, CC BY 4.0', 'nodes': '[column, row, metres, points that tell]'})[:-1] + ',\n "levels": [\n' + ',\n'.join(json.dumps(r) for r in rows) + ('\n],\n "beside": [\n' + ',\n'.join(json.dumps(r) for r in beside) if beside else '') + '\n]}\n')


def read(folder):
    """Keeps the ground points of the tiles that lie beside streets and pavings."""
    import laspy
    from PIL import Image, ImageDraw
    from shapely.geometry import LineString, Polygon
    city = json.load(open('public/city/city.json'))
    im = Image.new('1', (5000, 3800))
    d = ImageDraw.Draw(im)
    near = [LineString(s['p']).buffer(BESIDE) for s in city['streets'] if len(s['p']) > 1]
    for n in json.load(open('src/city/pavings.json')):
        near += [Polygon(r[0], r[1:]).buffer(0).buffer(BESIDE) for r in json.load(open(f'public/city/ground/{n}.json'))['outline']]
    for q in near:
        for part in getattr(q, 'geoms', [q]):
            d.polygon([((x + 1250) * 2, (z + 950) * 2) for x, z in part.exterior.coords], fill=1)
    mask, out = np.asarray(im), []
    for t in TILES:
        path = next(iter(glob.glob(f'{folder}/*{t}*.laz')), None)
        if not path:
            print('no tile', t, '- streets there get no levels')
            continue
        with laspy.open(path) as f:
            for c in f.chunk_iterator(5_000_000):
                m = np.asarray(c.classification) == 2
                x, z, y = np.asarray(c.x)[m] - 353450, 4553150 - np.asarray(c.y)[m], np.asarray(c.z)[m]
                i, j = np.floor((x + 1250) * 2).astype(int), np.floor((z + 950) * 2).astype(int)
                k = (i >= 0) & (j >= 0) & (i < 5000) & (j < 3800)
                k[k] = mask[j[k], i[k]]
                out.append(np.c_[x[k], z[k], y[k]].astype('f4'))
    os.makedirs(os.path.dirname(POINTS), exist_ok=True)
    np.save(POINTS, np.concatenate(out))
    print(sum(map(len, out)), 'points of the ground in', POINTS)


def measure(name, pavings):
    if not os.path.exists(POINTS):
        sys.exit(f'{POINTS} is missing: get the tiles (docs/data.md), then `lidar_levels.py points FOLDER`')
    g = grid()
    old = np.fromfile(GROUND, '<i2').reshape(g['nz'], g['nx']) / 100
    points = np.load(POINTS).astype(float)
    t, _ = targets(points, pavings)
    used, move, off, keep = fit(g, old, t, kept(g, name))
    nodes, _ = weights(g, t[keep][:, 0], t[keep][:, 1])
    count = dict(zip(*np.unique(nodes, return_counts=True)))
    rows = [[int(k % g['nx']), int(k // g['nx']), round(float(old.ravel()[k] + d), 2), int(count.get(k, 0))] for k, d in zip(used, move)]
    os.makedirs(OUT, exist_ok=True)
    write(name, pavings, rows, sides(g, points, used, kept(g, name)))
    mine = {(r[0], r[1]) for r in rows}
    for other in sorted(glob.glob(f'{OUT}/*.json')):
        d = json.load(open(other))
        rest = [r for r in d['levels'] if (r[0], r[1]) not in mine]
        if d['pavings'] != pavings and len(rest) < len(d['levels']):
            print(f"  takes {len(d['levels']) - len(rest)} nodes with few points over from {os.path.basename(other)}")
            write(os.path.basename(other)[:-5], d['pavings'], rest, d.get('beside', ()))
    q = np.abs(off[keep]) * 100
    print(f"{name}: {len(t)} points, {1 - keep.mean():.1%} left out; off the fit: middle {np.median(q):.1f} cm, 9 of 10 under {np.percentile(q, 90):.1f} cm")
    print(f"  {len(rows)} nodes, moved by {move.min():+.2f} to {move.max():+.2f} m, middle {np.median(np.abs(move)) * 100:.0f} cm; {sum(r[3] < 5 for r in rows)} with fewer than 5 points")
    far = sorted(((round(float(d), 1), int(g['x0'] + k % g['nx'] * g['step']), int(g['z0'] + k // g['nx'] * g['step'])) for k, d in zip(used, move) if abs(d) > 1), key=lambda t: -abs(t[0]))
    spots = [t for n, t in enumerate(far) if not any(np.hypot(t[1] - o[1], t[2] - o[2]) < 20 for o in far[:n])]
    if spots:
        print(f'  LOOK: {len(far)} nodes move by more than a metre. Is it the street, or a ramp, an underpass, a garden over a wall? See each on the orthophoto, and put what is no street into HOLES:')
        print('   python3 scripts/ground/level_check.py look ' + ' '.join(f'{x},{z}' for _, x, z in spots[:12]))


def apply(name):
    from scipy.spatial import cKDTree
    g = grid()
    shape = (g['nz'], g['nx'])
    levels = json.load(open(f'{OUT}/{name}.json'))['levels']
    first, houses = (np.fromfile(p, '<i2').reshape(shape) for p in (GROUND, HOUSES))
    step, still = np.zeros(shape), kept(g, name)
    at = np.array([r[:2] for r in levels])
    step[at[:, 1], at[:, 0]] = [round(r[2] * 100) - first[r[1], r[0]] for r in levels]
    if not step.any():
        return print('nothing to change')
    banks = [r for r in json.load(open(f'{OUT}/{name}.json')).get('beside', []) if (r[1], r[0]) not in still]
    if banks:
        b = np.array([r[:2] for r in banks])
        far = cKDTree(at).query(b)[0] * g['step']
        step[b[:, 1], b[:, 0]] = [round(r[2] * 100) - first[r[1], r[0]] for r in banks] * np.clip((SIDE - far) / (SIDE / 2), 0, 1)
        at = np.r_[at, b]
    fixed = {(r[1], r[0]) for r in levels + banks} | still
    beside = np.array([(j, i) for j in range(at[:, 1].min() - 6, at[:, 1].max() + 7) for i in range(at[:, 0].min() - 6, at[:, 0].max() + 7)
                       if 0 <= j < shape[0] and 0 <= i < shape[1] and (j, i) not in fixed])
    far, near = cKDTree(at).query(beside[:, ::-1], k=4)
    share = 1 / far ** 2
    moves = (step[at[near][:, :, 1], at[near][:, :, 0]] * share).sum(1) / share.sum(1)
    step[beside[:, 0], beside[:, 1]] = moves * np.clip(1 - (far[:, 0] - 1) * g['step'] / FADE, 0, 1)
    step = np.round(step)
    (first + step).astype('<i2').tofile(GROUND)
    (houses + step).astype('<i2').tofile(HOUSES)
    print(f"{name}: {len(levels)} nodes of the paving, {np.count_nonzero(step)} changed with those beside it, by {step.min() / 100:+.2f} to {step.max() / 100:+.2f} m")


if __name__ == '__main__':
    if sys.argv[1:2] == ['apply'] and len(sys.argv) == 3:
        apply(sys.argv[2])
    elif sys.argv[1:2] == ['measure'] and len(sys.argv) > 3:
        measure(sys.argv[2], sys.argv[3:])
    elif sys.argv[1:2] == ['points'] and len(sys.argv) == 3:
        read(sys.argv[2])
    else:
        sys.exit(__doc__)
