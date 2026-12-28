"""The ground about the head of the Roman circus: writes public/city/circus.json, read by src/landmarks/circus_head.js.

`nodes`  heights of the 4 m terrain that are wrong there [i, j, metres]: the streets as the cameras of the panoramas passed them
`drop`   triangles of the terrain that are taken out [i, j, 0 or 1], since the excavation (`DUG`) cuts them
`fields` surfaces as the laser saw them {name: {x0, z0, step, nx, nz, h}}, h in cm as 16 bit numbers in base64: `rock` about the Torre de les Monges
         (-1 where the orthophoto shows grass), `yard` west of the Pretori, `cavea` the seats, `court` between Pretori and museum
`pieces` what is left of those triangles outside the excavation, rings of [x, z]
usage: python3 scripts/ground/circus_ground.py      needs local/landmarks/circus_head/points.npz, which lidar.py there makes from two tiles of the ICGC (CC BY 4.0)
"""
import base64
import json
import os

import numpy as np
from scipy import ndimage as ndi
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import sys
sys.path.insert(0, 'scripts/panos')
import ground_views
import views

# Everything the model puts a floor of its own in, in game metres.
DUG = [
    [[189.2, 48.6], [194.6, 38.7], [198.1, 33.8], [201.8, 28.3], [210.4, 23.7], [215.7, 20.9], [226, 20.5], [236, 25], [240.5, 30], [247.5, 35.2], [250, 39.6],
     [252.5, 40.6], [251.5, 45], [240, 52], [235.2, 55], [225.6, 72], [219.5, 77], [217.6, 77.2], [197.8, 63.9], [186.5, 56]],
    # the stands of Carrer del Trinquet Vell with the terrace over them, and those of Plaça dels Sedassos with the yards behind the red wall
    [[208.6, -46.4], [213.9, -41.0], [216.8, -45.4], [256.7, -18.2], [253.2, -15.6], [254.4, -10.9], [252.2, -9.4], [247.9, -7.4], [245.6, -9.8], [238.6, -14.2], [234.3, -17.6], [231.5, -17.3], [226.85, -20.15], [202, -37]],
    [[69, -143.6], [101.4, -122.2], [104, -120.8], [128.5, -103.8], [130.9, -102.5], [132.4, -99.8], [127, -95.6], [122.6, -93.6], [98.6, -110.2], [95.4, -113], [86, -119.4], [77.8, -124.8], [62.2, -132.6]],
    [[284.2, 7.4], [286.2, 5.4], [289.8, 1.3], [308.1, 14.4], [301.3, 17.3], [296.9, 18.7], [297, 16.2]],
    [[249.6, 38.6], [253.5, 39.9], [258.6, 37.2], [275, 28], [285, 22], [296.8, 16.1], [280.6, 4.4], [278.3, 6.6], [274.3, 11.6], [269.8, 17.6], [267.2, 18.6], [262.6, 12.9], [256.4, 17.6], [249, 23.7], [241.5, 29.2], [247.6, 35]],
    [[314.8, -17.1], [319.2, -26], [322.3, -31], [329, -17.4], [331.8, -12.7], [326, -9.6], [323.6, -5], [324, -1], [326, 2.4], [325.2, 6.4], [317.5, 10], [309.4, 14.5], [314.2, 6.2], [304.8, -0.4], [312.6, -12.5]],
]
# Streets seen from the car: x, z, height of the road (camera less 2.12 m).
STREETS = [
    [[204.3, 21.6, 49.27], [200.9, 25.8, 49.18], [198.1, 29.9, 49.14], [195.4, 34.1, 49.07], [192.8, 38.3, 48.85], [190.2, 42.6, 48.36], [187, 47, 47.9], [181, 55, 46.7]],
    [[280.3, -3.4, 57.0], [283.9, 3.8, 56.89], [286.8, -0.4, 57.13]],
]

# Lawn and square: the 4 m terrain takes the height of the laser there [ring, holes it must not be read in]
OPEN = [
    ([[110, -99], [123, -92], [130, -92], [130, -96], [126, -95.4], [122.4, -93.2], [112, -100.4]], [DUG[2]]),     # the square of the Sedassos, up to the house at its corner
    ([[201, -40], [203, -37.4], [229.4, -18.8], [231.4, -17], [235, -17.8], [238.8, -13.2], [247.4, -6.6], [254.8, -10.2], [257.6, -14], [262, -9], [247, -3], [232, 5], [222, 9], [217, 7], [217, 0], [231, -13.6], [212, -26.6], [200, -34.4]], [DUG[1]]),
    ([[186, 78], [200, 69], [217, 80], [221, 85], [226, 78], [229, 71], [238, 56], [250, 48], [251, 62], [248, 80], [243, 98], [232, 104], [221, 103], [203, 90]], []),
    ([[284, -14], [303, -24], [296, -34], [292, -47], [324, -47], [340, -38], [357, -35.5], [340, -27], [345, -18.6], [326, -8.4], [312, -10], [306, -16]], [[[314, -17], [319.6, -28.6], [322.2, -31.4], [330, -17.4], [333, -12], [322, -4], [312, -12]]]),
]
# Outcrops in the shadow of the tower on the orthophoto, drawn by hand
SHADED = [
    [[211.2, 79.4], [212.6, 78.7], [214.1, 79.3], [214, 81.4], [212.6, 81.7], [211.3, 80.8]], [[210, 81.7], [211.6, 81.3], [212.6, 82.7], [214.6, 82.6], [216, 84], [215.4, 85.6], [213.8, 85.3], [212.6, 83.8], [210.6, 83.4]],
    [[205.8, 85.4], [208, 84.4], [210.4, 85.6], [209.6, 87], [207.6, 87.4], [206, 87.4]], [[210, 87.2], [212, 87.1], [214.6, 88.6], [215.4, 90.2], [214, 90], [212.4, 89.6], [210.8, 88.6]],
    [[210, 92.6], [211.6, 91.7], [213.4, 92.6], [213.2, 94.4], [214.8, 95.6], [215, 98], [213.4, 98.4], [211.8, 96.6], [209.8, 95.2]], [[215.2, 95.6], [217.4, 95.4], [217.6, 98.4], [216, 98.8], [215.2, 97.4]],
]
POINTS, STANDS = 'local/landmarks/circus_head/points.npz', 'local/landmarks/circus_stands/points.npz'     # the second: Trinquet Vell and Sedassos

def field(P, x0, z0, x1, z1, step, low=False):
    """Heights on a grid: the middle of the points of each cell (their lowest with `low`), holes filled from beside."""
    nx, nz = round((x1 - x0) / step) + 1, round((z1 - z0) / step) + 1
    q = P[(P[:, 0] > x0 - step / 2) & (P[:, 0] < x1 + step / 2) & (P[:, 1] > z0 - step / 2) & (P[:, 1] < z1 + step / 2)]
    k = np.rint((q[:, 1] - z0) / step).astype(int).clip(0, nz - 1) * nx + np.rint((q[:, 0] - x0) / step).astype(int).clip(0, nx - 1)
    order = np.lexsort((q[:, 2], k)); k, y = k[order], q[order, 2]
    at, first, many = np.unique(k, return_index=True, return_counts=True)
    h = np.full(nx * nz, np.nan); h[at] = y[first + (0 if low else many // 2)]
    h = h.reshape(nz, nx); bad = np.isnan(h)
    h = h[tuple(ndi.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    return np.where(bad, ndi.uniform_filter(h, 3), h)

def packed(h, x0, z0, step):
    return {'x0': x0, 'z0': z0, 'step': step, 'nx': h.shape[1], 'nz': h.shape[0], 'h': base64.b64encode(np.rint(h * 100).astype('<i2').tobytes()).decode()}

def fields(P):
    hard = P[~np.isin(P[:, 3], [3, 4, 5, 7])]; out = {}
    x0, z0, x1, z1 = 200, 74, 238, 101
    h = field(P[P[:, 3] == 2], x0, z0, x1, z1, 0.25)
    photo = ground_views.ortho(x0, z0, x1, z1, 0.05)[2::5, 2::5].astype(float)
    photo = ndi.uniform_filter(photo, (3, 3, 1)); photo = np.pad(photo, ((0, h.shape[0] - photo.shape[0]), (0, h.shape[1] - photo.shape[1]), (0, 0)), 'edge')
    gx, gz = np.meshgrid(x0 + np.arange(h.shape[1]) * 0.25, z0 + np.arange(h.shape[0]) * 0.25)
    rock = (photo.sum(-1) > 400) & (photo[..., 0] - photo[..., 2] < 50) & (gx < 234.2) & (gz < 98.8)     # pale and grey in the sun
    for ring in SHADED:
        ring = Polygon(ring)
        rock |= np.array([ring.contains(Point(a, b)) for a, b in zip(gx.ravel(), gz.ravel())]).reshape(rock.shape)
    rock = ndi.binary_closing(ndi.binary_opening(rock, iterations=1), iterations=2)
    label, n = ndi.label(rock); size = ndi.sum(rock, label, range(n + 1)); rock &= size[label] > 10
    out['rock'] = packed(np.where(rock, h, -0.01), x0, z0, 0.25)
    out['yard'] = packed(field(hard[hard[:, 3] != 6], 241, 3, 299, 41, 0.25), 241, 3, 0.25)
    out['cavea'] = packed(field(hard, 204, 18, 252, 58, 0.2), 204, 18, 0.2)
    out['court'] = packed(field(hard, 304, -33, 334, 16, 0.25), 304, -33, 0.25)
    return out, rock

def main():
    w = views.World(plain=True)
    g, h = w.grid, w.ground.copy()
    x0, z0, st = g['x0'], g['z0'], g['step']
    nodes = []
    for line, reach in zip(STREETS, (7.5, 4.5)):
        road = LineString([p[:2] for p in line])
        at = [road.project(Point(p[:2])) for p in line]
        for j in range(int((-44 - z0) / st), int((70 - z0) / st)):
            for i in range(int((170 - x0) / st), int((345 - x0) / st)):
                p = Point(x0 + i * st, z0 + j * st)
                if road.distance(p) < reach:
                    nodes.append([i, j, round(float(np.interp(road.project(p), at, [q[2] for q in line])), 2)])
    P = np.load(POINTS)['p']
    more = np.load(STANDS)['p']; more = more[(more[:, 3] == 2) & ((more[:, 0] < 178) | (more[:, 1] < 999))]
    soil = np.concatenate([P[P[:, 3] == 2], more])
    for ring, shut in OPEN:
        ring, shut = Polygon(ring), unary_union([Polygon(q) for q in shut]).buffer(0.9)
        q = soil[(soil[:, 0] > ring.bounds[0] - 8) & (soil[:, 0] < ring.bounds[2] + 8) & (soil[:, 1] > ring.bounds[1] - 8) & (soil[:, 1] < ring.bounds[3] + 8)]
        # A square with something shut out of it may look beyond its edge, to the lanes about it; the others must not see into the pits beside them.
        q = q[[(not shut.contains(Point(a, b))) if not shut.is_empty else ring.contains(Point(a, b)) for a, b in q[:, :2]]]
        for j in range(int((ring.bounds[1] - z0) / st) - 1, int((ring.bounds[3] - z0) / st) + 2):
            for i in range(int((ring.bounds[0] - x0) / st) - 1, int((ring.bounds[2] - x0) / st) + 2):
                x, z = x0 + i * st, z0 + j * st
                if ring.distance(Point(x, z)) > 3.2:
                    continue
                d = np.hypot(q[:, 0] - x, q[:, 1] - z)
                if d.min() > 7:
                    continue     # nothing was seen near it: the terrain stays as it is
                if (d < 1.2).sum() > 5:
                    y = float(np.median(q[d < 1.2, 2]))
                else:     # hidden by a house or a tree: its nearest neighbours, the nearer the more
                    near = np.argsort(d)[:40]
                    y = float(np.average(q[near, 2], weights=1 / (d[near] + 0.3) ** 2))
                nodes = [n for n in nodes if n[:2] != [i, j]] + [[i, j, round(y, 2)]]
    # Where the laser saw the ground right at a node, outside the excavations, it knows better than anything above.
    pits = unary_union([Polygon(q) for q in DUG]).buffer(0.8)
    for n in nodes:
        x, z = x0 + n[0] * st, z0 + n[1] * st
        near = soil[np.hypot(soil[:, 0] - x, soil[:, 1] - z) < 1, 2]
        if len(near) > 4 and not pits.contains(Point(x, z)):
            n[2] = round(float(np.median(near)), 2)
    # Carrer de la Nau has its level from scripts/ground/street_levels.py: where that has spoken, its height stays.
    first = np.fromfile('public/city/ground_houses.bin', '<i2').reshape(h.shape) / 100
    nau = unary_union([Polygon(q[0]).buffer(0) for q in json.load(open('public/city/ground/nau.json'))['outline']]).buffer(3)
    nodes = [n for n in nodes if not (abs(h[n[1], n[0]] - first[n[1], n[0]]) > 0.02 and nau.contains(Point(x0 + n[0] * st, z0 + n[1] * st)))]
    # Under the house at the corner of the square of the Sedassos the slope from the street above is not seen; before it, it would stand out as a slab.
    nodes = [n for n in nodes if (x0 + n[0] * st, z0 + n[1] * st) != (130, -98)] + [[round((130 - x0) / st), round((-98 - z0) / st), 56.9]]
    kinds, rock = fields(P)
    hard = np.load(STANDS)['p']; hard = hard[~np.isin(hard[:, 3], [3, 4, 5, 7])]
    kinds['trinquet'] = packed(field(hard, 202, -48, 257, -6, 0.2), 202, -48, 0.2)
    kinds['sedassos'] = packed(field(hard, 60, -146, 130, -92, 0.25), 60, -146, 0.25)
    dug = unary_union([Polygon(r) for r in DUG])
    drop, pieces = [], []
    a, b, c, d = dug.bounds
    for j in range(int((b - z0) / st) - 1, int((d - z0) / st) + 2):
        for i in range(int((a - x0) / st) - 1, int((c - x0) / st) + 2):
            x, z = x0 + i * st, z0 + j * st
            for k, t in enumerate(([[x, z], [x, z + st], [x + st, z]], [[x + st, z], [x, z + st], [x + st, z + st]])):
                t = Polygon(t)
                if t.intersection(dug).area < 1e-3:
                    continue
                drop.append([i, j, k])
                rest = t.difference(dug)
                pieces += [[[round(v, 3) for v in p] for p in q.exterior.coords[:-1]] for q in getattr(rest, 'geoms', [rest]) if q.area > 1e-3]
    json.dump({'nodes': nodes, 'drop': drop, 'pieces': pieces, 'fields': kinds}, open('public/city/circus.json.tmp', 'w'), separators=(',', ':'))
    os.replace('public/city/circus.json.tmp', 'public/city/circus.json')     # the game may be loading it
    print('nodes', len(nodes), 'triangles out', len(drop), 'pieces', len(pieces), 'rock m2', rock.sum() / 16)

if __name__ == '__main__':
    main()
