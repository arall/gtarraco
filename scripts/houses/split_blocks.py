"""Cuts the blocks of the map into houses and corrects heights, by the skyline in the panoramas.

Reads public/city/city.json, writes local/city.json. For private use: see icgc.py.
"""
import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np
from PIL import Image
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union

import bake_facades as bf
sys.path.insert(0, 'scripts/panos')
import views

STEP = 0.5
DEEP = 13.0
UP = 7.0


def start():
    global tall
    bf.world = views.World(plain=True)
    cv2.setNumThreads(1)
    tall = np.asarray(Image.open('data/mdsn_e025.bin').convert('F').resize((2500, 1900), Image.BILINEAR))


def lidar(x, z):
    r = np.clip((np.asarray(z) + 950).astype(int), 0, 1899)
    c = np.clip((np.asarray(x) + 1250).astype(int), 0, 2499)
    return tall[r, c]


def skyline(wall):
    """Height of the roof edge every STEP metres along the wall, NaN where the photographs do not tell."""
    n = max(1, round(wall['len'] / STEP))
    seen = [s for s in bf.world.look(wall, 5) if bf.pano(s[1]) is not None]
    if not seen:
        return np.full(n, np.nan)
    depth = bf.true_depth(wall, seen)
    high = dict(wall, top=wall['top'] + UP)
    rows = []
    for _, i in seen:
        im = bf.warp(high, i, 0.1, depth).astype(np.float32) / 255
        b, g, r = im[..., 0], im[..., 1], im[..., 2]
        total = b + g + r + 1e-3
        sky = ((b > 0.42) & ((b - r) / total > 0.035)) | (im.min(-1) > 0.8)
        sky = cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        solid = cv2.erode(1 - sky, np.ones((9, 3), np.uint8), anchor=(1, 0))
        first = np.where(solid.any(0), solid.argmax(0), 0)
        y = high['top'] + bf.PARAPET - first * 0.1
        leaf = np.array([np.mean((2 * g - r - b)[f:f + 12, c] / total[f:f + 12, c]) for c, f in enumerate(first)])
        y = np.where((first < 4) | (leaf > 0.045), np.nan, y)
        s = (np.arange(len(y)) + 0.5) / len(y) * wall['len']
        eye = bf.world.eye[i]
        d = (wall['q'] - wall['p']) / wall['len']
        far = np.hypot(wall['p'][0] + d[0] * s - eye[0], wall['p'][1] + d[1] * s - eye[2])
        off = (eye[0] - wall['p'][0]) * d[1] - (eye[2] - wall['p'][1]) * d[0]
        y = np.where(off / far < 0.3, np.nan, y)
        rows.append([np.nanmedian(y[a]) if np.isfinite(y[a]).sum() > len(a) / 2 else np.nan
                     for a in np.array_split(np.arange(len(y)), n)])
    rows = np.array(rows)
    out = np.nanmedian(rows, axis=0)
    apart = np.nanmax(rows, axis=0) - np.nanmin(rows, axis=0)
    return np.where(apart > 3.5, np.nan, out)


def cuts(v, least=8, gain=5.0):
    """Change points of a step-like profile."""
    if len(v) < 2 * least:
        return []
    c, c2, n = np.cumsum(v), np.cumsum(v * v), len(v)
    k = np.arange(least, n - least + 1)
    a, b = c[k - 1], c[-1] - c[k - 1]
    won = (a * a / k + b * b / (n - k) - c[-1] ** 2 / n) * STEP
    j = int(np.argmax(won))
    if won[j] < gain:
        return []
    m = int(k[j])
    return cuts(v[:m], least, gain) + [m] + [m + x for x in cuts(v[m:], least, gain)]


def smooth(v):
    pad = np.pad(v, 3, mode='edge')
    return np.median(np.lib.stride_tricks.sliding_window_view(pad, 7), axis=1)


def polygons(g):
    if g.is_empty:
        return []
    parts = [g] if isinstance(g, Polygon) else [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
    return [p for p in parts if p.area > 1]


def house(k):
    b = bf.world.city['buildings'][k]
    try:
        return refine(k, b)
    except Exception as e:  # an odd footprint keeps its plain block
        print('kept', b['id'], repr(e)[:100], flush=True)
        return [b]


def refine(k, b):
    walls = {(w['ring'], w['edge']): w for w in WALLS.get(k, [])}
    if not walls:
        return [b]
    rings = [np.array(r).reshape(-1, 2) for r in b['r']]
    shape = Polygon(rings[0], rings[1:]).buffer(0)
    lines = {key: skyline(w) for key, w in walls.items()}

    if shape.area < 350:
        tops = np.concatenate([v for key, v in lines.items()])
        tops = tops[np.isfinite(tops)]
        if len(tops) > 5 and abs(np.median(tops) - b['t']) < 6:
            b = dict(b, t=round(max(float(np.median(tops)), b['b'] + 2.5), 2))
        return [b]

    outer = rings[0]
    prof, where = [], []
    for i in range(len(outer)):
        p, q = outer[i], outer[(i + 1) % len(outer)]
        length = float(np.hypot(*(q - p)))
        n = max(1, round(length / STEP))
        f = (np.arange(n) + 0.5) / n
        inn = np.array([-(q - p)[1], (q - p)[0]]) / (length or 1)
        x, z = p[0] + (q - p)[0] * f, p[1] + (q - p)[1] * f
        rough = np.percentile([lidar(x + inn[0] * d, z + inn[1] * d) for d in (2, 3.5, 5, 7)], 65, axis=0)
        rough = np.where(rough > 2.5, rough + bf.world.height(x, z), b['t'])
        seen = lines.get((0, i))
        if seen is not None:
            seen = np.interp(f, (np.arange(len(seen)) + 0.5) / len(seen), seen) if len(seen) != n else seen
            rough = np.where(np.isfinite(seen) & (np.abs(seen - rough) < 6), seen, rough)
        prof += list(rough)
        where += [(i, t) for t in f]
    prof = smooth(np.array(prof))
    # Start at the sharpest step, so that no house is cut where the ring happens to begin.
    turn = int(np.argmax(np.abs(np.roll(prof, -4) - np.roll(prof, 4))))
    prof = np.roll(prof, -turn)
    where = where[turn:] + where[:turn]
    marks = [0] + cuts(prof) + [len(prof)]

    def spot(j):
        i, t = where[j % len(where)]
        return outer[i] + (outer[(i + 1) % len(outer)] - outer[i]) * t

    pieces, rest = [], shape
    for a, z in zip(marks, marks[1:]):
        if len(marks) == 2:
            band = shape.difference(shape.buffer(-DEEP))
        else:
            line = [spot(a)]
            for j in range(a, z):
                if where[j][0] != where[(j + 1) % len(where)][0]:
                    line.append(outer[where[(j + 1) % len(where)][0]])
            line.append(spot(z))
            band = LineString(line).buffer(DEEP, cap_style=2, join_style=2, single_sided=True)
            if band.intersection(shape).area < 0.4 * band.area:
                band = LineString(line).buffer(-DEEP, cap_style=2, join_style=2, single_sided=True)
        for p in polygons(band.buffer(0.02).intersection(rest)):
            if p.area > 6:
                pieces.append([p, float(np.median(prof[a:z]))])
        rest = shape.difference(unary_union([p for p, _ in pieces]).buffer(0.01)) if pieces else shape
    for p in polygons(rest.buffer(-0.3).buffer(0.3, join_style=2)):
        x0, z0, x1, z1 = p.bounds
        gx, gz = np.meshgrid(np.arange(x0 + 0.5, x1, 1), np.arange(z0 + 0.5, z1, 1))
        inside = np.array([p.contains(Point(x, z)) for x, z in zip(gx.ravel(), gz.ravel())], bool)
        if inside.sum() < 4:
            continue
        gx, gz = gx.ravel()[inside], gz.ravel()[inside]
        h = float(np.median(lidar(gx, gz)))
        if h > 2.5:
            pieces.append([p, float(np.median(bf.world.height(gx, gz))) + h])

    edges = [(LineString([r[i], r[(i + 1) % len(r)]]), b['f'][ri][i]) for ri, r in enumerate(rings) for i in range(len(r))]
    out = []
    for n, (p, top) in enumerate(pieces):
        p = p.simplify(0.06)
        if not isinstance(p, Polygon) or p.is_empty:
            continue
        rs, fs = [], []
        for ri, ring in enumerate([p.exterior, *p.interiors]):
            c = np.array(ring.coords)[:-1]
            area = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])
            if (area < 0) == (ri == 0):
                c = c[::-1]
            flags = ''
            for i in range(len(c)):
                u, v = c[i], c[(i + 1) % len(c)]
                m = (u + v) / 2
                length = np.hypot(*(v - u)) or 1
                side = Point(m[0] + (v - u)[1] / length * 0.5, m[1] - (v - u)[0] / length * 0.5)
                if shape.contains(side):
                    other = next((t for q, t in pieces if q.contains(side)), None)
                    flags += '1' if other is None or other < top - 3 else '0'
                else:
                    flags += min((e.distance(Point(m)), f) for e, f in edges)[1]
            rs.append([round(float(t), 2) for t in c.ravel()])
            fs.append(flags)
        c = np.array(rs[0]).reshape(-1, 2)
        g = bf.world.height(c[:, 0], c[:, 1])
        low = float(np.min(g))
        out.append({'id': f"{b['id']}_{n}", 'n': b['n'], 'b': round(low, 2), 'm': round(float(np.median(g)), 2),
                    't': round(max(top, low + 2.5), 2), 's': b['s'], 'f': fs, 'r': rs})
    return out or [b]


WALLS = {}


def ready():
    start()
    for w in bf.world.walls():
        WALLS.setdefault(w['b'], []).append(w)


if __name__ == '__main__':
    ready()
    n = len(bf.world.city['buildings'])
    order = sorted(range(n), key=lambda k: bf.world.city['buildings'][k]['r'][0][0])
    with ProcessPoolExecutor(7, initializer=ready) as pool:
        made = dict(zip(order, pool.map(house, order, chunksize=6)))
    old = bf.world.city['buildings']
    moved = [made[k][0]['t'] - old[k]['t'] for k in range(n) if len(made[k]) == 1 and made[k][0]['t'] != old[k]['t']]
    print('heights corrected', len(moved), 'median change', np.median(np.abs(moved)))
    bf.world.city['buildings'] = [h for k in range(n) for h in made[k]]
    json.dump(bf.world.city, open('local/city.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print('blocks', n, '-> houses', len(bf.world.city['buildings']))
