"""The edges of the Passeig de les Palmeres and the forecourt of the Hotel Imperial Tarraco: writes public/city/palmeres.{json,bin,png}
for src/landmarks/palmeres.js. It takes over some cells of the ground of scripts/landmarks/balco.py, whose heights it reads: run it after that one.

python3 scripts/landmarks/palmeres.py      needs local/landmarks/balco/points.npz (ICGC LiDAR v3, CC BY 4.0)

Every level between two walls is smoothed by itself, so that a wall stays a step. Lines were read off the laser, the orthophoto and the
panoramas 1550, 1552, 1553, 1559 of the ICGC.
"""
import json
import math

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from shapely import contains_xy, distance, points
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

OUT, S = 'public/city/palmeres', 0.5
X0, Z0, X1, Z1 = 202, 118, 262, 262
W, H = int((X1 - X0) / S) + 1, int((Z1 - Z0) / S) + 1
gx, gz = np.meshgrid(X0 + np.arange(W) * S, Z0 + np.arange(H) * S)
grid = json.load(open('public/city/city.json'))['grid']
old = np.fromfile('public/city/ground.bin', '<i2').reshape(grid['nz'], grid['nx']) / 100
balco = json.load(open('public/city/balco.json')); site = balco['site']
theirs = np.fromfile('public/city/balco.bin', '<i2')[:site['nx'] * site['nz']].reshape(site['nz'], site['nx']) / 100

def old_at(x, z):
    fx, fz = (x - grid['x0']) / 4, (z - grid['z0']) / 4
    i, j = np.floor(fx).astype(int), np.floor(fz).astype(int); u, v = fx - i, fz - j
    a, b, c, d = old[j, i], old[j, i + 1], old[j + 1, i], old[j + 1, i + 1]
    return np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))

A, D, N = np.array([247.3, 142.1]), np.array([-0.156567, 0.987667]), np.array([-0.987667, -0.156567])
st = lambda s, t: tuple(np.round(A + s * D + t * N, 3))      # along the walk, and to its west
# ---------------------------------------------------------------- lines, each with the high side on its right hand
LOW1 = [(211.9, 121.2), (213.9, 122.6), (216.9, 124.2), (218.6, 125.7), (220.6, 126.9), (222.0, 128.3), (224.0, 129.3), (226.8, 130.6), (229.3, 132.7)]
LOW2 = [(232.1, 134.2), (234.6, 135.6), (235.7, 138.4), (236.6, 141.0), (237.2, 143.0), st(6, 9.75), st(26, 9.85), st(45, 10.0), st(57, 10.1), st(70.5, 10.4), (224.6, 215.5), (223.6, 219.0), (222.9, 226.8)]
UP1 = [(211.6, 123.6), (214.6, 126.2), (217.4, 127.6), (221.4, 129.4), (225.0, 131.8), (227.6, 133.2), (229.2, 137.3)]
UP2 = [(231.4, 138.8), (233.8, 140.2), st(3, 11.1), st(26, 11.1), st(45, 11.1), st(56, 11.3), st(62, 12.2), st(66, 13.0)]
TERRACE = [(207.5, 165.6), (218.6, 165.3), (218.9, 163.6), (225.3, 163.6), (225.3, 166.4), (224.9, 167.3), (224.8, 175.5), (224.1, 176.2), (223.9, 181.0), (223.6, 185.5), (222.8, 186.0), (222.3, 191.5), (221.2, 196.0), (219.9, 200.0), (221.0, 202.0), (222.6, 204.5), (221.1, 206.5), (221.2, 209.8), (222.6, 211.5), (221.4, 213.5), (220.9, 217.0), (219.0, 217.4), (219.0, 226.5)]
LEDGE = [(223.6, 210.8), (222.9, 213.0), (221.6, 215.2), (221.0, 217.5), (221.0, 226.7)]
STAIRS = [(229.2, 137.3), (231.4, 138.8), (232.1, 134.2), (229.3, 132.7)]
LONG = [(244.9, 226.2), (244.3, 232.0), (243.9, 238.3), (242.2, 238.6), (240.7, 249.8), (239.2, 256.0)]     # the two steps beside the rail
LONG2 = [(245.3, 226.2), (244.7, 232.0), (244.3, 238.5), (243.4, 240.0), (242.4, 246.0), (241.1, 249.9), (239.9, 256.0)]
YARD = [(204.8, 118.95), (211.1, 122.3), (211.6, 123.6), (214.6, 126.2), (217.4, 127.6), (221.4, 129.4), (221.5, 130.7), (225.0, 132.2), (227.3, 133.9), (229.2, 137.3), (231.4, 138.8), (233.2, 140.4), (233.7, 142.5), (233.6, 148.0), (233.0, 153.0),
        (232.0, 156.0), (230.8, 160.2), (226.5, 162.0), (219.0, 163.5), (215.5, 165.0), (207.3, 165.6), (201.3, 165.6), (201.1, 158.7), (202.6, 150.6), (205.3, 143.0), (209.2, 135.9), (202.0, 131.0), (202.0, 119.2)]
LANE = [(204.8, 119.4), (210.5, 123.3), (214.8, 128.4), (219.5, 131.2), (225.3, 136.5), (228.6, 142.0), (228.4, 148.5), (225.8, 152.3), (221.0, 153.6), (217.0, 152.0), (214.6, 147.0), (214.2, 141.0), (213.6, 136.0), (207.0, 131.5), (202.0, 127.5), (202.0, 120.0)]
ISLAND = [(221.7 + 1.75 * math.cos(a) * (1 + 0.12 * math.sin(a)), 146 + 1.75 * math.sin(a)) for a in np.arange(12) / 12 * math.tau]
GARDEN = box(250, 234, 262, 254)
# The stairs down from the sundial: solid, so the ground stays under them
DOWN = unary_union([box(249.4, 246.6, 253.4, 250.4), box(253, 246.8, 258.4, 252.6), box(255.6, 239.4, 258.9, 247.2)])

paved = Polygon(site['paved']).buffer(0)
vella = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(open('public/city/ground/rambla_vella.json'))['outline']])
hotel = [Polygon(np.array(b['r'][0]).reshape(-1, 2)).buffer(0) for b in json.load(open('local/city.json'))['buildings'] if b['id'] == 'c3731202CF5533B'][0]
terrace = Polygon(TERRACE + [(210.8, 227), (207.8, 223.8), (202, 224.2), (202, 165.6)]).buffer(0)
ledge = Polygon(LEDGE + [(210.8, 227), (210.8, 212)]).buffer(0)
high1 = Polygon(UP1 + [(231.4, 138.8)] + UP2[1:] + [(221, 206), (214, 204), (200, 190), (200, 117), (204.8, 118.9), (211.1, 122.3)]).buffer(0)
hill = Polygon(LOW1 + LOW2 + [(210.8, 227), (207.8, 223.8), (202, 224.2), (200, 190), (200, 117), (204.8, 118.9)]).buffer(0)
stairs = Polygon(STAIRS)
bed = hill.difference(unary_union([high1, terrace, ledge, stairs])); high = high1.difference(terrace).difference(stairs)
front = Polygon([(232.1, 134.2), (257.6, 147.5), (258.4, 147.6), st(5.75, 8.5), st(6, 9.75), (237.2, 143), (236.6, 141), (235.7, 138.4), (234.6, 135.6)]).buffer(0).difference(paved).difference(vella)
strip = Polygon([st(5.75, 8.5), st(22.6, 8.6), st(26, 9.9), st(26, 9.85), st(6, 9.75)]).buffer(0).difference(paved)

# ---------------------------------------------------------------- the cells taken over
arena = set(json.load(open('public/city/amphitheatre.json'))['cells']); wanted = unary_union([hill, front, stairs]).difference(hotel.buffer(0.2)); cells = []
bcells, m = set(site['cells']), np.zeros((H, W), bool)
b_mask = np.zeros((H, W), bool)
for j in range(int((Z1 - Z0) / 4)):
    for i in range(int((X1 - X0) / 4)):
        q = box(X0 + 4 * i, Z0 + 4 * j, X0 + 4 * i + 4, Z0 + 4 * j + 4); x, z = X0 + 4 * i, Z0 + 4 * j
        c = int((z - grid['z0']) / 4) * (grid['nx'] - 1) + int((x - grid['x0']) / 4)
        if c in bcells: b_mask[j * 8:j * 8 + 9, i * 8:i * 8 + 9] = True
        long = 238 <= x < 246 and 222 <= z < 258 and paved.contains(q)
        if c in arena or not ((z < 228 and (q & wanted).area > 0.4) or long or (GARDEN.contains(q) and c in bcells)): continue
        cells.append(c); m[j * 8:j * 8 + 9, i * 8:i * 8 + 9] = True
base = np.where(b_mask, theirs[np.clip(np.rint((gz - site['z0']) / S).astype(int), 0, site['nz'] - 1), np.clip(np.rint((gx - site['x0']) / S).astype(int), 0, site['nx'] - 1)], old_at(np.minimum(gx, 261.99), gz))
base = np.where(gz < site['z0'], old_at(np.minimum(gx, 261.99), gz), base)

# ---------------------------------------------------------------- heights, level by level
P = np.load('local/landmarks/balco/points.npz')['p']; P = P[np.isin(P[:, 3], (2, 8)) & (P[:, 0] > X0 - 1) & (P[:, 0] < X1 + 1) & (P[:, 1] > Z0 - 1) & (P[:, 1] < Z1 + 1)]
def level(shape, sigma=1.6, keep=0.35, only=None):
    """The laser inside one level, spread over the whole grid."""
    p = P[contains_xy(shape.buffer(-keep), P[:, 0], P[:, 1])]
    if only: p = p[(p[:, 2] > only[0]) & (p[:, 2] < only[1])]
    j, i = np.rint((p[:, 1] - Z0) / S).astype(int), np.rint((p[:, 0] - X0) / S).astype(int); k = np.clip(j, 0, H - 1) * W + np.clip(i, 0, W - 1)
    n, order = np.zeros(W * H), np.argsort(k); ks, first = np.unique(k[order], return_index=True); v = np.full(W * H, np.nan)
    for a, q in zip(ks, np.split(p[order, 2], first[1:])): v[a] = np.median(q)
    v = v.reshape(H, W); r, c = ndi.distance_transform_edt(np.isnan(v), return_distances=False, return_indices=True)
    return ndi.gaussian_filter(ndi.median_filter(v[r, c], 5), sigma)
inside = lambda shape: contains_xy(shape, gx, gz)
h = base.copy()
flat = front.difference(Polygon([st(1.2, -8.4), st(8, -8.4), st(8, 6.8), st(1.2, 6.8)]))
# From the lowest level up; each keeps half a metre back from its own edge, so that the slope between two spots falls behind the wall
back = lambda shape, *lines: inside(shape) & ~contains_xy(unary_union([LineString(l).buffer(0.52) for l in lines]), gx, gz)
road = vella.intersection(box(204, 114, 232, 134)).difference(hill.buffer(0.1)); w = np.clip((4 - distance(points(gx, gz), LineString(LOW1))) / 2, 0, 1) * inside(road.buffer(0.56))
h = h + (level(road, 1.6, 0.3, (45.4, 47.4)) - 0.02 - h) * w
h = np.where(inside(front.buffer(0.56)) & ~inside(paved) & ~inside(vella), level(flat, 2, 0.2, (45, 46.2)), h)
h = np.where(inside(strip.buffer(0.56)) & ~inside(paved), level(Polygon([st(6, 7), st(25, 7), st(25, 9.6), st(6, 9.6)]), 1.5, 0.1, (45, 46.4)), h)
h = np.where(back(hill, LOW1, LOW2), level(bed, 1.6, 0.25, (46.3, 47.7)), h)
h = np.where(back(high1, UP1, UP2), level(high.difference(hotel.buffer(2.2)), 2, 0.4, (46.3, 49.4)), h)      # beds lie along the foot of the hotel
h = np.where(back(ledge, LEDGE), level(ledge.difference(terrace), 1, 0.2, (48.3, 50)), h)
h = np.where(back(terrace, TERRACE), level(terrace, 1.2, 0.5, (50.2, 51.8)), h)
# down the stairs to the street in a straight line
a, b = np.mean(STAIRS[:2], 0), np.mean(STAIRS[2:], 0); f = np.clip(((gx - a[0]) * (b - a)[0] + (gz - a[1]) * (b - a)[1]) / ((b - a) ** 2).sum(), 0, 1); h = np.where(inside(stairs.buffer(0.3)) & ~inside(vella), 48.05 - f * 2.15, h)
# the two levels of the walk beside the rail
upper = Polygon([(228, 219), (244.9, 219)] + LONG + [(238.4, 260), (228, 260)]); lower = Polygon(LONG2 + [(239, 260), (245.6, 260), (246.4, 246), (249, 226)])
mine_long = (gx >= 238) & (gx <= 246) & (gz >= 222) & (gz <= 258) & m
top, foot = level(upper, 1.6, 0.4, (44.6, 45.8)), level(lower, 1.6, 0.4, (44.5, 45.3)); west = contains_xy(upper, gx, gz) & (distance(points(gx, gz), LineString(LONG)) > 0.45)
fade = np.clip(np.minimum(gz - 224, 258 - gz) / 3, 0, 1); h = np.where(mine_long, base + (np.where(west, top, foot) - base) * fade, h)
soil = level(GARDEN.difference(DOWN.buffer(0.4)), 1.2, 0.1, (35, 39.8)); g = inside(GARDEN); h = np.where(g, np.where(inside(DOWN.buffer(0.3)), np.minimum(soil, 39.6), soil), h); h = np.where(inside(box(255.5, 240.3, 258.3, 243.4)), 36.7, h); h = np.where(inside(box(255.4, 243.4, 258.4, 245.6)), np.minimum(h, 38.5), h)
# at the rim it goes over into what lies beside it; the walls that cross the rim stay
inner = ndi.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] * S - S; rim = np.clip(inner / np.where(g, 2.5, 1.0), 0, 1); rim = rim * rim * (3 - 2 * rim)
h = base + (h - base) * rim
# Where a block is flat its points are put on the straight line: it is then drawn as two triangles (as in scripts/landmarks/balco.py)
size = 8
while size > 1:
    for c in cells:
        i0, j0 = int((grid['x0'] + 4 * (c % (grid['nx'] - 1)) - X0) / S), int((grid['z0'] + 4 * (c // (grid['nx'] - 1)) - Z0) / S)
        for j in range(j0, j0 + 8, size):
            for i in range(i0, i0 + 8, size):
                q = h[j:j + size + 1, i:i + size + 1]; u = np.linspace(0, 1, size + 1); l = np.outer(1 - u, q[0, 0] * (1 - u) + q[0, -1] * u) + np.outer(u, q[-1, 0] * (1 - u) + q[-1, -1] * u)
                if np.abs(q - l).max() < 0.04: h[j:j + size + 1, i:i + size + 1] = l
    size //= 2

# ---------------------------------------------------------------- covers and paving
K = {k: i for i, k in enumerate(['old', 'lawn', 'scrub', 'soil', 'ballast', 'asphalt', 'slabs', 'red', 'bike', 'rock', 'sand', 'concrete', 'terrace', 'pale'])}
theirs_k = np.asarray(Image.open('public/city/balco.png')); cover = np.where(b_mask, theirs_k[np.clip(np.rint((gz - site['z0']) / S).astype(int), 0, site['nz'] - 1), np.clip(np.rint((gx - site['x0']) / S).astype(int), 0, site['nx'] - 1)], 0).astype(np.uint8)
for name, shape in (('soil', hill), ('slabs', terrace), ('lawn', Polygon([(219, 163.7), (225.2, 163.7), (225.2, 167), (207.5, 167.2), (207.5, 165.7), (218.7, 165.4)]))): cover[inside(shape)] = K[name]
Image.fromarray(cover).save(OUT + '.png')
areas, ring = [], lambda s: [[[round(x, 3), round(z, 3)] for x, z in r.coords[:-1]] for r in [s.exterior, *s.interiors]]
def lay(k, shape, h_=0.02, o=(0, 0), a_=0.0):
    for p in getattr(shape, 'geoms', [shape]):
        if p.geom_type == 'Polygon' and p.area > 0.03: areas.append({'k': k, 'h': h_, 'o': list(o), 'a': a_, 'p': ring(p)})
yard = Polygon(YARD).buffer(0).difference(vella).difference(Polygon(ISLAND)); lane = Polygon(LANE).buffer(1.5).buffer(-1.5) & yard
lay('setts', lane); lay('sandy', yard.difference(lane.buffer(1e-4)))
lay('panot', front, 0.02, (250, 142), round(math.atan2(147.5 - 123.6, 257.6 - 212.5), 5)); lay('rosy', strip, 0.02, (247.3, 142.1), round(math.atan2(D[1], D[0]), 5))
whole = unary_union([yard, front, strip]); parts = [p for p in getattr(whole, 'geoms', [whole]) if p.area > 0.03]
r3 = lambda l: [[round(float(x), 3), round(float(z), 3)] for x, z in l]
# The paving of the street reaches a metre into the bed: it is cut off behind the wall
cuts = []
for a, b in zip(LOW1, LOW1[1:]): u = np.subtract(b, a) / math.dist(a, b); n = np.array([-u[1], u[0]]) * 2; cuts.append(r3([a, b, np.add(b, n), np.add(a, n)]))
data = {'note': 'made by scripts/landmarks/palmeres.py from LiDAR v3 of the ICGC (CC BY 4.0)', 'axis': [204, 119, 257, 147], 'angle': 0, 'ends': [], 'blend': 0, 'outline': [ring(p) for p in parts], 'clear': [ring(p.buffer(-0.02)) for p in parts], 'areas': areas, 'kerbs': [], 'dips': [], 'pits': [], 'cubes': [], 'sunk': 0, 'grain': 4,
        'site': {'x0': X0, 'z0': Z0, 'step': S, 'nx': W, 'nz': H, 'px': 0.5, 'cells': cells, 'low': [r3(LOW1), r3(LOW2)], 'up': [r3(UP1), r3(UP2)], 'terrace': r3(TERRACE), 'ledge': r3(LEDGE), 'cuts': cuts, 'hotel': ring(hotel)[0], 'beside': [ring(g)[0] for g in getattr(vella & box(X0, Z0, X1, 150), 'geoms', [vella & box(X0, Z0, X1, 150)])], 'stairs': r3(STAIRS), 'long': r3(LONG), 'long2': r3(LONG2), 'island': r3(ISLAND)}}
json.dump(data, open(OUT + '.json', 'w'), separators=(',', ':'))
(h * 100).round().astype('<i2').tofile(OUT + '.bin')
at = lambda x, z: round(float(h[int(round((z - Z0) / S)), int(round((x - X0) / S))]), 2)
print('cells', len(cells), 'of them the promenade had', len(set(cells) & bcells), 'areas', len(areas), 'jump at the rim', round(float(np.abs((h - base)[(inner <= 0) & m]).max()), 3))
print('yard', at(215, 135), at(222, 150), at(230, 145), at(210, 160), 'terrace', at(221, 172), 'bed', at(*np.round(st(20, 10.5))), 'front', at(248, 143), 'long', at(240, 240), at(245, 240), at(239, 230), at(245.5, 230), 'garden', at(260, 240), at(257, 250))
