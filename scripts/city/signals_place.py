"""Where the traffic lights stand: crosses the directions of scripts/city/signals_find.py from several panoramas.

usage: signals_place.py [seen.json heads.json]     names in local/signals; seen2.json is that of scripts/city/signals_detect.py
Writes local/signals/heads.json: [{ x, z, low, high, wide, views, rest }, ...]: one entry a head or a row of heads one above the other;
low and high in metres over the terrain that is drawn, views = panoramas that agree, rest = how far their lines miss the place, in metres.
"""
import json
import math
import sys

import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, 'scripts/panos')
import views

FAR, LEAST = 28, 3                      # metres a light is believed from, panoramas that must agree
MISS, LEVEL = 0.35, 0.4                 # metres a line may pass beside the place, and its heights may differ


def rays(seen):
    """One row a sighting: camera, eye x y z, direction x z, slopes of the top and the foot, width."""
    rows = []
    for n, d in enumerate(seen.values()):
        for turn, top, foot, width, _ in d['seen']:
            rows.append([n, *d['eye'], math.sin(turn), -math.cos(turn), math.tan(top), math.tan(foot), width])
    return np.array(rows)


def agree(R, p):
    """Which rays pass by the head p = [x, z, foot, top]; also how far each misses."""
    dx, dz = p[0] - R[:, 1], p[1] - R[:, 3]
    along = dx * R[:, 4] + dz * R[:, 5]
    miss = np.abs(dx * R[:, 5] - dz * R[:, 4])
    level = np.maximum(np.abs(R[:, 2] + along * R[:, 6] - p[3]), np.abs(R[:, 2] + along * R[:, 7] - p[2]))
    return (along > 1.5) & (along < FAR) & (miss < MISS) & (level < LEVEL), miss, level


def best_of_each(R, ok, miss, level):
    """One sighting a camera: the one that fits best."""
    picked = {}
    for i in np.flatnonzero(ok):
        cost = miss[i] + level[i]
        if R[i, 0] not in picked or cost < picked[R[i, 0]][0]:
            picked[R[i, 0]] = (cost, i)
    return np.array([i for _, i in picked.values()], int)


def solve(R):
    """The place nearest to all lines, near cameras counting more, and the heights there."""
    w = np.ones(len(R))
    for _ in range(3):
        n = np.column_stack([R[:, 5], -R[:, 4]])
        at = np.linalg.lstsq(n * w[:, None], (n * R[:, [1, 3]]).sum(1) * w, rcond=None)[0]
        far = np.hypot(at[0] - R[:, 1], at[1] - R[:, 3])
        w = 1 / np.maximum(far, 3)
    return np.array([*at, np.median(R[:, 2] + far * R[:, 7]), np.median(R[:, 2] + far * R[:, 6])])


def crossings(R):
    """Places where two lines from different cameras meet at the same height."""
    tree, out = cKDTree(R[:, [1, 3]]), []
    for i, j in tree.query_pairs(2 * FAR, output_type='ndarray'):
        a, b = R[i], R[j]
        turn = a[4] * b[5] - a[5] * b[4]
        if a[0] == b[0] or abs(turn) < 0.12:
            continue
        dx, dz = b[1] - a[1], b[3] - a[3]
        s, t = (dx * b[5] - dz * b[4]) / turn, (dx * a[5] - dz * a[4]) / turn
        if not (1.5 < s < FAR and 1.5 < t < FAR):
            continue
        top, foot = (a[2] + s * a[6], b[2] + t * b[6]), (a[2] + s * a[7], b[2] + t * b[7])
        if abs(top[0] - top[1]) < LEVEL and abs(foot[0] - foot[1]) < LEVEL:
            out.append([a[1] + s * a[4], a[3] + s * a[5], sum(foot) / 2, sum(top) / 2])
    return np.array(out)


if __name__ == '__main__':
    world = views.World(real=True)
    source, target = sys.argv[1:3] if len(sys.argv) > 2 else ('seen.json', 'heads.json')
    R = rays(json.load(open(f'local/signals/{source}')))
    spots = crossings(R)
    print('sightings', len(R), 'crossings', len(spots), flush=True)
    # The place that most cameras agree on comes first and takes its sightings with it.
    count = np.array([len({*R[agree(R, p)[0], 0]}) for p in spots])
    heads, free = [], np.ones(len(R), bool)
    for k in np.argsort(-count, kind='stable'):
        if count[k] < LEAST:
            break
        p = spots[k]
        for _ in range(3):
            ok, miss, level = agree(R, p)
            mine = best_of_each(R, ok & free, miss, level)
            if len(mine) < LEAST:
                break
            p = solve(R[mine])
        if len(mine) < LEAST:
            continue
        ground = float(world.height([p[0]], [p[1]])[0])
        ok, miss, level = agree(R, p)
        mine = best_of_each(R, ok & free, miss, level)
        if len(mine) < LEAST or not 0.8 < p[2] - ground < 7.5:
            continue
        free[ok] = False
        far = np.hypot(p[0] - R[mine, 1], p[1] - R[mine, 3])
        heads.append({'x': round(float(p[0]), 2), 'z': round(float(p[1]), 2), 'low': round(float(p[2]) - ground, 2), 'high': round(float(p[3]) - ground, 2),
                      'wide': round(float(np.median(far * R[mine, 8])), 2), 'views': len(mine), 'rest': round(float(np.median(miss[mine])), 3)})
    json.dump(heads, open(f'local/signals/{target}', 'w'), indent=0)
    print('heads', len(heads), 'sightings explained', int((~free).sum()), 'of', len(R))
