"""The Balcó del Mediterrani, the Passeig de les Palmeres, the gardens beside and the shore under them, to the marina:
writes public/city/balco.{json,bin,png} and seafront.{json,bin,png} for src/landmarks/balco.js and seafront.js.

python3 scripts/landmarks/balco.py      needs local/landmarks/balco/points.npz and raster_wide.npz (ICGC LiDAR v3, CC BY 4.0; made by lidar.py and lidar_wide.py there)

Two levels: `high` is the town's ground up to its edge and a little over it, `low` the slope, drawn on under the edge. Lines and beds were read off
the orthophoto of the ICGC (0.05 m), their heights off the points.
"""
import json
import math

import numpy as np
from scipy import ndimage as ndi
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import contains_xy, distance, points

OUT, S = 'public/city/balco', 0.5
X0, Z0, X1, Z1 = 130, 130, 266, 342
W, H = int((X1 - X0) / S) + 1, int((Z1 - Z0) / S) + 1
gx, gz = np.meshgrid(X0 + np.arange(W) * S, Z0 + np.arange(H) * S)
grid = json.load(open('public/city/city.json'))['grid']
old = np.fromfile('public/city/ground.bin', '<i2').reshape(grid['nz'], grid['nx']) / 100

def old_at(x, z):
    fx, fz = (np.asarray(x) - grid['x0']) / grid['step'], (np.asarray(z) - grid['z0']) / grid['step']
    i, j = np.floor(fx).astype(int), np.floor(fz).astype(int)
    u, v = fx - i, fz - j
    a, b, c, d = old[j, i], old[j, i + 1], old[j + 1, i], old[j + 1, i + 1]
    return np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))

# ---------------------------------------------------------------- lines
# The rail and the east wall come from the laser: the orthophoto leans up to 3 m out over the cliff.
RAIL = [(149.0, 323.9), (152.6, 321.0), (157.4, 317.1), (161.4, 314.1), (165.2, 311.0), (169.4, 308.3), (173.6, 305.8), (178.0, 303.2), (184.0, 299.8), (190.2, 296.2), (196.0, 292.8), (200.4, 290.2), (206.4, 286.9),
        (212.0, 283.9), (217.8, 280.6), (223.6, 277.1), (230.0, 273.3), (236.4, 269.3), (241.4, 266.4), (245.4, 264.4), (248.7, 262.6)]
EAST = [(247.6, 246.0), (250.2, 221.9), (252.6, 199.8), (254.2, 186.0), (256.4, 167.5), (258.2, 152.0)]
STEP = [(150.9, 318.6), (151.6, 316.8), (155.5, 313.7), (160.5, 310.0), (165.0, 306.1), (169.5, 303.3), (174.5, 300.8), (179.0, 298.4), (182.0, 296.8)]     # the lower of the two steps up to the rail
TOWN = [(142.2, 317.4), (141.98, 312.4), (139.9, 308.7), (138.4, 307), (141.2, 294.2), (147.4, 281.6), (152.6, 273.2), (161.63, 273.99), (170.25, 279.77), (173.71, 279.78), (193.95, 267.93), (197.8, 266.2), (205, 261.4), (209.2, 254.4),
        (211.9, 250.4), (213.2, 246.2), (212.8, 243.6), (222.2, 235.2), (223.9, 226.5), (225.4, 209.5)]
A, D, N = np.array([247.3, 142.1]), np.array([-0.156567, 0.987667]), np.array([-0.987667, -0.156567])
st = lambda s, t: tuple(np.round(A + s * D + t * N, 3))
WEST = [st(70.5, 10.1), st(45, 10.05), st(26, 9.9), st(22.6, 8.6), st(5.75, 8.5)]
BEDS = [[(5.5, -8.2), (25.3, -8.6), (25.4, -5.5), (5.6, -4.7)], [(31.3, -9.0), (51.4, -10.3), (51.4, -7.0), (31.3, -5.9)], [(56.4, -10.7), (77.0, -11.5), (77.0, -7.9), (56.4, -7.3)],
        [(6.0, 3.1), (25.7, 3.2), (25.9, 6.6), (6.0, 6.5)], [(31.2, 3.0), (51.5, 2.9), (51.5, 6.9), (31.2, 6.8)], [(56.2, 2.8), (77.5, 3.1), (77.5, 7.1), (56.2, 7.0)]]
BEDS = [[st(*p) for p in b] for b in BEDS]
LAWNS = [[(196.7, 288.1), (204.0, 283.9), (201.9, 280.2), (194.5, 284.4)], [(182.4, 298.3), (186.2, 296.2), (183.4, 291.0), (180.2, 292.8)], [(176.6, 286.2), (179.6, 284.6), (178.4, 282.4), (175.4, 284.0)], [(191.2, 278.6), (198.6, 274.4), (196.4, 270.6), (189.2, 274.7)]]
FOUNTAIN = [(184.5, 284.0), (187.8, 282.1), (189.7, 285.3), (186.4, 287.3)]
MOUND = [(154.7, 287.8), (161.5, 292.3), (162.2, 295.8), (158.1, 302.9), (154.2, 303.8), (147.0, 299.3), (146.3, 295.6), (150.7, 288.6)]
TOP = [(st(5.75, 8.5)), (258.4, 147.6)]                                   # head of the four steps to the roundabout

paved = Polygon(RAIL + [(248.7, 258.6), (246.0, 258.4)] + EAST + [(258.4, 147.6)] + WEST[::-1] + TOWN[::-1]).buffer(0)
strip = Polygon(STEP + [(184.6, 295.6), (187.0, 298.0)] + [p for p in RAIL[::-1] if p[0] < 187]).buffer(0) & paved

# ---------------------------------------------------------------- the two levels
P = np.load('local/landmarks/balco/points.npz')['p']
P = P[(P[:, 0] > X0) & (P[:, 0] < X1) & (P[:, 1] > Z0) & (P[:, 1] < Z1) & (P[:, 3] != 7)]
def raster(sel, f, start, s=S):
    w, h = int((X1 - X0) / s) + 1, int((Z1 - Z0) / s) + 1
    a = np.full(w * h, start, float)
    f.at(a, np.rint((P[sel, 1] - Z0) / s).astype(int) * w + np.rint((P[sel, 0] - X0) / s).astype(int), P[sel, 2])
    a = a.reshape(h, w); a[a == start] = np.nan
    return a
def fill(a):
    r, c = ndi.distance_transform_edt(np.isnan(a), return_distances=False, return_indices=True)
    return a[r, c]
leaf = np.isin(P[:, 3], [3, 4, 5])
low_in = raster(~leaf, np.minimum, 1e9)
ins = contains_xy(paved, gx, gz)
off = np.zeros_like(ins)
for q in [MOUND, FOUNTAIN, *LAWNS, *BEDS]:
    off |= contains_xy(Polygon(q).buffer(0.6), gx, gz)
RISE = 0.32
up = contains_xy(strip, gx, gz)
near = distance(points(gx, gz), LineString(STEP)) < 0.7
a = np.where(ins & ~off & ~near, low_in - np.where(up, RISE, 0), np.nan)
a[distance(points(gx, gz), paved.exterior) < 0.8] = np.nan
# Crowns, parasols, cars and benches: what stands over the low quarter of its surroundings is no ground
wide_low = ndi.percentile_filter(fill(a), 20, 25)
for _ in range(2):
    a[np.abs(a - wide_low) > 0.35] = np.nan
    wide_low = ndi.gaussian_filter(ndi.percentile_filter(fill(a), 40, 17), 3)
a[np.abs(a - wide_low) > 0.16] = np.nan
a = fill(a)
high = ndi.gaussian_filter(ndi.median_filter(a, 9), 2.2)
# The square of the palms ends in a step of up to half a metre over the walk by the rail: each side is smoothed by itself
EDGE = [(219.8, 272.25), (234.3, 263.9)]
e0, e1 = np.array(EDGE); u = (e1 - e0) / np.hypot(*(e1 - e0)); side = (gx - e0[0]) * -u[1] + (gz - e0[1]) * u[0]; far = distance(points(gx, gz), LineString(EDGE)); split = high.copy()
for part in (side < 0, side >= 0):
    v = np.where(part & ins & (far > 0.3) & (far < 7) & (np.abs(low_in - high) < 0.45), low_in, np.nan); t = np.clip((4.5 - far) / 2, 0, 1)
    split = np.where(part & ins, high + (ndi.gaussian_filter(ndi.median_filter(fill(v), 5), 1.2) - high) * t, split)
high = split
print('step at the rail', round(float(np.nanmedian((low_in - high)[up & ~near])), 3), 'rest', round(float(np.nanmedian((low_in - high)[ins & ~off & ~up])), 3), 'spread', round(float(np.nanstd((low_in - high)[ins & ~off & ~up & (np.abs(low_in - high) < 0.5)])), 3))
grd = raster(P[:, 3] == 2, np.minimum, 1e9)
grd[contains_xy(paved.buffer(0.7), gx, gz) | (distance(points(gx, gz), LineString(RAIL[:14])) < 6.5)] = np.nan   # ledges of the cliff are no ground
low = ndi.gaussian_filter(ndi.median_filter(fill(grd), 5), 1.0)

# ---------------------------------------------------------------- the terrace with the pool, five metres over the walk, and the garden at its foot
POOLZONE = Polygon([(150, 216), (158, 197), (170, 189), (188, 189), (193, 200), (200, 213), (209, 226), (221, 226), (224.5, 228), (222.5, 235.5), (213.2, 243.6), (213.4, 246.4), (209.4, 254.6), (205.2, 261.6), (194, 268.5), (188.7, 259), (182, 250), (170, 246), (158, 238), (148, 226)])
BANK = Polygon([(209, 184), (232, 184), (230.5, 184.9), (226.4, 210), (223.5, 229), (219, 229), (222, 212), (214, 200)])      # planted bank between the hotel and the walk
DELL = [(191, 226), (197.5, 221.5), (201.5, 225), (207.5, 224.5), (210.5, 228), (221.5, 227.6), (223.6, 229), (222.2, 235.2), (212.8, 243.6), (209, 243), (208.5, 238.5), (203.5, 236.5), (198, 231.5), (195, 229.5)]
TERRACE = [(159, 209), (163.5, 206.5), (166, 205.5), (170, 200), (174.5, 197.5), (177, 201), (181, 204.5), (186, 204.5), (190.5, 207), (193, 212.5), (192, 216), (193, 219.5), (183, 231.8), (180.5, 231.6), (178.5, 234.6), (175, 236), (172, 235.8), (163, 229.6), (156.5, 225.5), (154.8, 222), (155, 218.5)]
RUBBLE = [(193.95, 267.93), (197.8, 266.2), (205, 261.4), (209.2, 254.4), (211.9, 250.4), (213.2, 246.2), (209, 243), (208.5, 238.5), (203.5, 236.5), (198, 231.5), (195, 229.5)]
RUBBLE2 = [(201.5, 225), (207.5, 224.5), (210.5, 228), (221.5, 227.6)]

# ---------------------------------------------------------------- the shore: lines of the map and of the orthophoto
def off(line, d):
    p = np.array(line, float); t = np.gradient(p, axis=0); t /= np.hypot(*t.T)[:, None]
    return [tuple(q) for q in p + np.stack([-t[:, 1], t[:, 0]], 1) * d]
def between(a, b): return Polygon(list(a) + list(b)[::-1]).buffer(0)
SEAROAD = [(-154.2, 665.4), (-98, 621.5), (-42.6, 578.0), (-8.6, 549.5), (20, 527.6), (46.1, 507.6), (60.0, 497.3), (105.5, 457.8), (140, 431.5), (169.2, 409.3), (209.6, 381.7), (231.6, 366.7), (276.8, 339.1), (300, 326)]      # seaward is to its right
BRYAN = [(-20, 452), (15.9, 450.5), (30, 445.2), (52.2, 430.5), (70.8, 418), (101.2, 397), (132, 376.3), (151.7, 363.2), (174.6, 347.5), (191.3, 337.2), (202.7, 329.3), (211.5, 324.9), (220.4, 321.1), (232.8, 317.2), (243.6, 315), (252.8, 313.1), (259.6, 310.5), (290, 294)]
BIKE = [(-149.2, 667.6), (-39.7, 581.4), (0.7, 549.4), (62.5, 500.6), (81.2, 485.5), (109.6, 460.6), (144.4, 433.5), (179.8, 407.8), (221.9, 379.4), (254.9, 358.4), (298, 334.6)]
COAST = [(-115, 722), (-93, 680), (-53, 638), (-8, 598), (34, 561), (70, 535), (103, 510), (164, 470), (193, 449), (224, 432), (247, 414), (276, 403), (300, 388)]
RAILN = [(-67.1, 529), (-30.9, 502.3), (-3.8, 484.7), (21.9, 467.4), (63.9, 440), (102.4, 414.3), (136.5, 392.7), (159.2, 379.1), (187.8, 362.1), (214.7, 346.8), (245.9, 329.1), (268.5, 316.3), (294.1, 303.6)]
FOOT = off(RAILN, -3.6)
PARAPET = off(BRYAN, 4.9)
STATION = [(-200, 632), (-150, 592), (-95, 545), (-72, 530), (-88, 512), (-60, 506), (-30, 486), (0, 466)]
PLATFORMS = [[(-255, 708), (-256, 706), (-228, 684), (-62, 547), (-49, 537), (-36, 527), (-19, 514), (-17, 516), (-47, 539), (-60, 549), (-142, 618), (-226, 687), (-241, 698)], [(-79, 523), (-88, 512), (-81, 506), (-60, 506), (28, 456), (31, 459), (17, 468), (-7, 484), (-28, 498), (-43, 508), (-57, 518), (-72, 530), (-135, 582), (-198, 634), (-205, 628)]]
BAIXADA = [(31.7, 429.5), (89.4, 378.3), (140.8, 331.8), (149.4, 323.9)]
MARINA = [(-170, 690), (-145, 680), (-108, 722), (-48, 773), (-26, 808), (-28, 846), (-54, 894), (-90, 946), (-330, 946), (-330, 900), (-262, 835), (-262, 790), (-235, 745), (-200, 728)]
BASIN = [(-186, 781), (-178, 779), (-72, 862), (-130, 946), (-300, 946), (-296, 931), (-205, 806)]
MOLE = [(-145.5, 682), (-111, 724), (-51, 775), (-33, 808), (-34.5, 844), (-60, 892), (-88, 940)]
CORRIDOR = Polygon(BAIXADA[::-1] + [(14, 446), (-20, 446), (-30, 480)] + STATION[::-1][1:] + [(-200, 700)] + [(-135, 735)] + off(COAST, 16)[1:] + [(286, 398), (286, 296), (262, 306), (214, 318)]).buffer(0)
SX0, SZ0, SX1, SZ1 = -330, 318, 286, 946

# whole cells of the old grid that are made anew
cells, m, c4 = [], np.zeros((H, W), bool), int(grid['step'] / S)
HOUSES = unary_union([Polygon([(161.6, 274), (170.2, 279.8), (173.7, 279.8), (194, 268), (182, 250), (160, 250)]), Polygon([(121.4, 301), (132.2, 308), (141.9, 312.4), (133, 330), (110, 330)])])
SEAWARD = unary_union([Polygon(RAIL + [(249, 264), (246, 270), (214, 300), (214, 322), (190, 338), (160, 341.8), (137, 341.8), (140, 334)]).buffer(0), Polygon(EAST + [(262, 148), (260, 190), (262, 240), (260, 266), (247, 268)]).buffer(0)])     # all that lies under the edge
zone = unary_union([paved.buffer(3), SEAWARD, POOLZONE])
ROOFS = unary_union([Polygon(np.array(b['r'][0]).reshape(-1, 2)).buffer(0) for b in json.load(open('local/city.json'))['buildings'] if not b.get('gone') and -350 < b['r'][0][0] < 300 and 180 < b['r'][0][1] < 960])
for j in range(grid['nz'] - 1):
    for i in range(grid['nx'] - 1):
        x, z = grid['x0'] + 4 * i, grid['z0'] + 4 * j
        if x < X0 or z < Z0 or x + 4 > 262 or z + 4 > Z1: continue
        q = box(x, z, x + 4, z + 4)
        if ((q & zone).area > 5 and (q & HOUSES).area < 5) or ((q & (POOLZONE | BANK)).area > 4 and (q & ROOFS).area < 15.9):
            cells.append(j * (grid['nx'] - 1) + i); b, a_ = int((z - Z0) / S), int((x - X0) / S); m[b:b + c4 + 1, a_:a_ + c4 + 1] = True
mine, arena = set(cells), set(json.load(open('public/city/amphitheatre.json'))['cells'])
shore = []
for j in range(int((SZ0 - grid['z0']) / 4), int((SZ1 - grid['z0']) / 4)):
    for i in range(int((SX0 - grid['x0']) / 4), int((SX1 - grid['x0']) / 4)):
        q = box(grid['x0'] + 4 * i, grid['z0'] + 4 * j, grid['x0'] + 4 * i + 4, grid['z0'] + 4 * j + 4); c = j * (grid['nx'] - 1) + i
        if c not in mine and c not in arena and max(q.intersection(CORRIDOR).area, q.intersection(Polygon(MARINA)).area) > 7 and q.intersection(ROOFS).area < 13: shore.append(c)
print('shared with the amphitheatre', len(arena & mine), 'shore cells', len(shore))
# How far a spot lies inside both pieces: only the outer rim goes over into the old terrain
bw, bh = int((SX1 - SX0) / 2) + 1, int((SZ1 - Z0) / 2) + 1
both = np.zeros((bh, bw), bool)
for c in list(mine) + shore:
    i, j = int((grid['x0'] + 4 * (c % (grid['nx'] - 1)) - SX0) / 2), int((grid['z0'] + 4 * (c // (grid['nx'] - 1)) - Z0) / 2); both[max(j, 0):j + 3, max(i, 0):i + 3] = True
deep = np.maximum(ndi.distance_transform_edt(np.pad(both, 1))[1:-1, 1:-1] * 2 - 2, 0)
def rim_at(x, z):
    t = np.clip(ndi.map_coordinates(deep, [(np.asarray(z) - Z0) / 2, (np.asarray(x) - SX0) / 2], order=1, mode='constant') / 4, 0, 1)
    return t * t * (3 - 2 * t)
# The wide view of the laser, a metre a spot
R = np.load('local/landmarks/balco/raster_wide.npz'); wide_ground = fill(np.where(np.isfinite(R['ground']), R['ground'], np.nan)); wide_ground = ndi.gaussian_filter(ndi.median_filter(wide_ground, 3), 0.7)
wide_at = lambda x, z: ndi.map_coordinates(wide_ground, [np.asarray(z) - float(R['z0']), np.asarray(x) - float(R['x0'])], order=1, mode='nearest')
def shore_at(x, z):
    """Ground of the shore: the laser, the sea bed of the old terrain beyond the water's edge, the marina drawn flat."""
    h, w_ = wide_at(x, z), old_at(x, z); wet = contains_xy(between(COAST, off(COAST, 60)), x, z)
    h = np.where(wet, np.minimum(np.minimum(h, w_), -0.05), h); quay = contains_xy(Polygon(MARINA), x, z)
    h = np.where(quay, np.clip(h, 1.6, 4.5), h); h = np.where(contains_xy(Polygon(BASIN), x, z), -2.5, h)
    return np.where(contains_xy(between(MOLE, off(MOLE, -16)), x, z), np.minimum(h, w_), h)

rim = rim_at(gx, gz)
was = old_at(gx, gz)
t = np.clip((gz - 322) / 16, 0, 1); low = low * (1 - t) + shore_at(gx, gz) * t          # both pieces have the same ground where they meet
low = was + (low - was) * rim
edge = distance(points(gx, gz), paved)
at = np.where(edge < 1.1, high, low)
# West and north of the town side there is no drop: the high ground runs out into the old one
sea = unary_union([SEAWARD.buffer(1), LineString([(142.2, 317.4), (149.0, 323.9)]).buffer(4), LineString(RAIL).buffer(4), LineString(EAST).buffer(4), LineString([(246.4, 258.4), EAST[0]]).buffer(4)])
flat = ~contains_xy(sea, gx, gz)
t = np.clip(edge / 5, 0, 1); at = np.where(flat, high * (1 - t) + was * t, at)
# The terrace and its garden: what the laser calls ground over 49 m; the dell at its foot is level with the walk
g2 = grd.copy(); g2[(g2 < 49) | contains_xy(Polygon(DELL).buffer(1), gx, gz)] = np.nan
garden = ndi.gaussian_filter(ndi.median_filter(fill(g2), 5), 1.5); at_foot = distance(points(gx, gz), unary_union([LineString(RUBBLE), LineString(RUBBLE2)])) < 0.95
garden = np.where(contains_xy(Polygon(TERRACE).buffer(0.6), gx, gz), 51.2, garden)
inzone, dell = contains_xy(POOLZONE.buffer(6), gx, gz) & (edge > 0.6), contains_xy(Polygon(DELL).buffer(0.9), gx, gz)
upper = inzone & ~dell
at = np.where(upper & ~at_foot, garden, np.where(inzone & (dell | at_foot), np.minimum(45.42, high), at)); bank = contains_xy(BANK.buffer(3), gx, gz) & (edge > 0.6) & ~inzone
at = np.where(bank, ndi.gaussian_filter(ndi.median_filter(fill(grd), 5), 2.0), at); low = np.where(inzone | bank, at, low)
at = was + (at - was) * rim
low = np.where(inzone | bank, at, low)     # one level there: two of them would leave gaps where they part
def snap(h, cells, x0, z0, step, tol=0.04):
    """Where a block is flat, the points on its sides are put on the straight line: it can then be drawn as two triangles."""
    size = int(4 / step)
    while size > 1:
        for c in cells:
            i0, j0 = int(round((grid['x0'] + 4 * (c % (grid['nx'] - 1)) - x0) / step)), int(round((grid['z0'] + 4 * (c // (grid['nx'] - 1)) - z0) / step)); n = int(4 / step)
            for j in range(j0, j0 + n, size):
                for i in range(i0, i0 + n, size):
                    b = h[j:j + size + 1, i:i + size + 1]; u = np.linspace(0, 1, size + 1); l = np.outer(1 - u, b[0, 0] * (1 - u) + b[0, -1] * u) + np.outer(u, b[-1, 0] * (1 - u) + b[-1, -1] * u)
                    if np.abs(b - l).max() < tol: h[j:j + size + 1, i:i + size + 1] = l
        size //= 2
snap(at, cells, X0, Z0, S); snap(low, cells, X0, Z0, S)
print('cells', len(cells), 'joint', float(np.abs((at - was)[(rim == 0) & m]).max()))

# ---------------------------------------------------------------- what covers the ground, half a metre a spot
KIND = {k: i for i, k in enumerate(['old', 'lawn', 'scrub', 'soil', 'ballast', 'asphalt', 'slabs', 'red', 'bike', 'rock', 'sand', 'concrete', 'terrace', 'pale'])}
wide_leaf = np.nan_to_num(R['leaf'] - wide_ground); leaf_at = lambda x, z: ndi.map_coordinates(ndi.gaussian_filter(wide_leaf, 1.5), [np.asarray(z) - float(R['z0']), np.asarray(x) - float(R['x0'])], order=1, mode='nearest')
GARDENS = between(BAIXADA[::-1] + [(20, 447)], off(BRYAN, -6.2)[::-1][:-1][3:] + [(10, 446)])
def cover(x, z):
    k = np.zeros(x.shape, np.uint8)
    def put(name, shape): k[contains_xy(shape, x, z)] = KIND[name]
    put('pale', CORRIDOR.buffer(30)); put('lawn', SEAWARD.buffer(3)); put('lawn', GARDENS.buffer(1)); shady = leaf_at(x, z) > 1.6; k[shady & (k == KIND['lawn'])] = KIND['soil']
    put('scrub', between(RAIL[12:], off(RAIL[12:], 45))); put('pale', Polygon([(209, 306), (236, 303), (262, 300), (262, 306), (238, 312), (214, 317)]))
    put('scrub', between(PARAPET[1:], FOOT[2:])); put('ballast', between(STATION + FOOT[4:], off(SEAROAD, -5.2))); put('concrete', LineString(off(SEAROAD, -5.4)).buffer(0.6))
    for p in PLATFORMS: put('concrete', Polygon(p).buffer(0))
    put('slabs', between(off(BRYAN, -6.3), off(BRYAN, 4.4))); put('asphalt', between(off(BRYAN, -3.9), off(BRYAN, 3.7)))
    put('sand', between(off(SEAROAD, 13), off(COAST, 60)[1:])); put('red', between(off(SEAROAD, 4.2), off(SEAROAD, 13.2))); put('slabs', between(off(SEAROAD, 8.2), off(SEAROAD, 9.4))); put('bike', LineString(BIKE).buffer(1.5)); put('asphalt', LineString(SEAROAD).buffer(4.2))
    put('rock', between(off(SEAROAD, 13.2), off(SEAROAD, 20.5)))
    put('red', Polygon(MARINA)); put('asphalt', between(off(BASIN[1:3], -3), off(BASIN[1:3], -14))); put('asphalt', LineString([(-150, 700), (-104, 745), (-58, 790), (-55, 830), (-80, 880)]).buffer(4)); put('concrete', Polygon(BASIN).buffer(2.5)); put('rock', between(off(MOLE, 1), off(MOLE, -14)))
    put('soil', BANK.buffer(3)); put('soil', POOLZONE.buffer(4)); put('lawn', between([(158, 240), (172, 246), (183, 251)], [(163, 231), (174, 237.5), (187, 229)])); put('terrace', Polygon(TERRACE)); put('pale', Polygon([(198, 232.5), (211, 229.5), (222, 230), (221, 235), (212.6, 242.5)]))
    return k
from PIL import Image
Image.fromarray(cover(gx, gz)).save(OUT + '.png')
hx, hz = np.meshgrid(np.arange(SX0, SX1 + 1, 2.0), np.arange(SZ0, SZ1 + 1, 2.0)); w2 = old_at(hx, hz); sh = shore_at(hx, hz); sh = w2 + (sh - w2) * rim_at(hx, hz)
# Along the joint with the finer piece its heights are taken, and the difference dies away over ten metres
fine = lambda x, z: ndi.map_coordinates(at, [(np.asarray(z) - Z0) / S, (np.asarray(x) - X0) / S], order=1, mode='nearest')
wide_n, seam = grid['nx'] - 1, []
for c in shore:
    x, z = grid['x0'] + 4 * (c % wide_n), grid['z0'] + 4 * (c // wide_n)
    for d, pts in ((1, [(4, 0), (4, 2), (4, 4)]), (-1, [(0, 0), (0, 2), (0, 4)]), (wide_n, [(0, 4), (2, 4), (4, 4)]), (-wide_n, [(0, 0), (2, 0), (4, 0)])):
        if c + d in mine: seam += [(x + a, z + b) for a, b in pts]
        # between those points the finer piece runs straight too, so that no gap opens
        if c + d in mine:
            for (a, b), (e, f) in zip(pts, pts[1:]):
                q = [(int((z + b + (f - b) * t - Z0) / S), int((x + a + (e - a) * t - X0) / S)) for t in (0, .25, .5, .75, 1)]
                for h_ in (at, low):
                    for t, k in zip((.25, .5, .75), q[1:4]): h_[k] = h_[q[0]] * (1 - t) + h_[q[4]] * t
                    if h_ is low:
                        for k in q: h_[k] = at[k]
seam = np.array(sorted(set(seam)), float); jump = fine(seam[:, 0], seam[:, 1]) - np.array([sh[int((z - SZ0) / 2), int((x - SX0) / 2)] for x, z in seam])
from scipy.spatial import cKDTree
far_, near_ = cKDTree(seam).query(np.stack([hx.ravel(), hz.ravel()], 1), k=4); w_ = 1 / (far_ + 1e-3) ** 2
fade = np.clip(1 - far_[:, 0] / 10, 0, 1); sh = sh + ((jump[near_] * w_).sum(1) / w_.sum(1) * fade * fade * (3 - 2 * fade)).reshape(sh.shape)
keep = {(int((x - SX0) / 2), int((z - SZ0) / 2)): h for (x, z), h in zip(seam, fine(seam[:, 0], seam[:, 1]))}
snap(sh, shore, SX0, SZ0, 2)
for (i, j), h in keep.items(): sh[j, i] = h
(sh * 100).round().astype('<i2').tofile('public/city/seafront.bin')
kx, kz = np.meshgrid(np.arange(SX0, SX1 + 0.1, 0.5), np.arange(SZ0, SZ1 + 0.1, 0.5)); Image.fromarray(cover(kx, kz)).save('public/city/seafront.png')
val = lambda x, z: round(float(shore_at(np.array([x]), np.array([z]))[0]), 2)
top_of = lambda x, z, r=2: float(np.nanmax(R['top'][int(z - R['z0']) - r:int(z - R['z0']) + r + 1, int(x - R['x0']) - r:int(x - R['x0']) + r + 1]))
FANS = [(131, 387), (124.5, 391.5), (118, 396), (111, 400), (105, 405.5), (99, 409), (87.5, 412), (75, 421), (70, 424), (62, 430), (57, 433), (43, 449), (25, 458), (12, 461), (0, 462), (-8, 466), (-13, 470), (-18, 472), (-26, 477), (-36, 482), (-40, 487)]
fans = [[x, z, val(x, z), round(min(11, max(4.5, top_of(x, z) - val(x, z))), 1)] for x, z in FANS]
peak = (ndi.gaussian_filter(wide_leaf, 1.6) == ndi.maximum_filter(ndi.gaussian_filter(wide_leaf, 1.6), 7)) & (ndi.gaussian_filter(wide_leaf, 1.6) > 1.8); grove = []
for j, i in zip(*np.nonzero(peak)):
    x, z = i + int(R['x0']), j + int(R['z0'])
    if z > 700 or not (GARDENS.contains(Point(x, z)) or between(PARAPET[1:], FOOT[2:]).contains(Point(x, z))) or min(math.dist((x, z), f[:2]) for f in fans) < 4 or (X0 < x < 262 and z < 342): continue
    t_ = float(wide_leaf[max(0, j - 2):j + 3, max(0, i - 2):i + 3].max()); grove.append([x, z, round(min(t_, 9), 1), round(min(8.5, max(3, t_ * 0.95)), 1)])
print('fans', fans, 'grove', len(grove))
def sampled(line, step=6):
    L = LineString(line); return [[round(q.x, 2), round(q.y, 2), val(q.x, q.y)] for q in (L.interpolate(v) for v in np.linspace(0, L.length, max(2, int(L.length / step) + 1)))]
wall_line = []
for x, z, h in sampled(BAIXADA, 4):
    k = (np.hypot(*(np.indices(R['ground'].shape)[::-1] + np.array([float(R['x0']), float(R['z0'])])[:, None, None] - np.array([x, z])[:, None, None])) < 5); v = R['ground'][k]; v = v[np.isfinite(v)]
    wall_line.append([x, z, round(float(np.percentile(v, 5)), 2), round(float(np.percentile(v, 95)), 2)])
json.dump({'x0': SX0, 'z0': SZ0, 'step': 2, 'nx': hx.shape[1], 'nz': hx.shape[0], 'px': 0.5, 'cells': shore, 'searoad': sampled(SEAROAD), 'wall': sampled(off(SEAROAD, 13.1)), 'fence': sampled(off(SEAROAD, -5.4)), 'parapet': sampled(PARAPET[1:-1]), 'talus': [sampled(PARAPET[2:-2], 3), sampled(FOOT[3:-1], 3)], 'rocks': [sampled(off(SEAROAD, 14), 4), sampled(off(SEAROAD, 20), 4)],
           'mole': [[*q, 0] for q in MOLE], 'basin': BASIN, 'fans': fans, 'grove': grove, 'baixada': wall_line, 'platforms': PLATFORMS}, open('public/city/seafront.json', 'w'), separators=(',', ':'), default=float)

# ---------------------------------------------------------------- the face under the edge: metres out from the line, every half metre along and down
def face(line, down):
    L = LineString(line); n = int(L.length / 0.5) + 1; rows = []
    k = (P[:, 0] > 140) & (P[:, 3] != 0) & ~leaf & (distance(points(P[:, 0], P[:, 1]), L) < 6); Q = P[k]
    s = np.array([L.project(Point(*q[:2])) for q in Q]); foot = np.array([L.interpolate(v).coords[0] for v in s])
    ahead = np.array([L.interpolate(min(v + 0.05, L.length)).coords[0] for v in s]) - np.array([L.interpolate(max(v - 0.05, 0)).coords[0] for v in s])
    side = np.sign(ahead[:, 0] * (Q[:, 1] - foot[:, 1]) - ahead[:, 1] * (Q[:, 0] - foot[:, 0])); out = np.hypot(Q[:, 0] - foot[:, 0], Q[:, 1] - foot[:, 1]) * side
    top = np.array([high[int(round((L.interpolate(min(i * 0.5, L.length)).y - Z0) / S)), int(round((L.interpolate(min(i * 0.5, L.length)).x - X0) / S))] for i in range(n)])
    a = np.full((n, down), np.nan); d = np.interp(s, np.arange(n) * 0.5, top) - Q[:, 2]
    good = (d > 0.6) & (out > -0.5) & (out < 4.5)
    for i, j in {(int(p), int(q)) for p, q in zip(s[good] / 0.5, d[good] / 0.5)}:
        if i < n and j < down: a[i, j] = np.percentile(out[good & (np.abs(s - i * 0.5) < 0.6) & (np.abs(d - j * 0.5 - 0.25) < 0.4)], 25)
    seen = np.isfinite(a).mean(); a[:, :2] = 0.32
    a = ndi.gaussian_filter(ndi.median_filter(fill(a), 3), 0.6); a = np.maximum.accumulate(np.maximum(a, 0.3) - 0.25 * np.arange(down)[None, :] * 0, axis=1) * 0.5 + np.maximum(a, 0.3) * 0.5
    print('face', a.shape, 'seen', round(float(seen), 2), 'median out', np.round(np.median(a, 0)[::4], 2)); return np.round(a, 2).tolist()
faces = {'rail': face(RAIL, 52), 'east': face(EAST, 12)}

# ---------------------------------------------------------------- paving, in the form src/city/paving.js reads
turn = lambda a, b: round(math.atan2(b[1] - a[1], b[0] - a[0]), 5)
areas = []
def whole(p):
    """Cut through its holes: three.js triangulates a shape with several of them wrongly."""
    if p.geom_type != 'Polygon' or not p.interiors: return [p]
    x = Polygon(p.interiors[0]).centroid.x
    return [r for side in (box(-999, -999, x, 999), box(x, -999, 999, 999)) for g in [p & side] for q in getattr(g, 'geoms', [g]) for r in whole(q)]
def lay(k, shape, h, o=(0, 0), a=0.0):
    for p in [r for q in getattr(shape, 'geoms', [shape]) for r in whole(q)]:
        if p.geom_type == 'Polygon' and p.area > 0.02:
            areas.append({'k': k, 'h': h, 'o': list(o), 'a': a, 'p': [[[round(x, 3), round(z, 3)] for x, z in r.coords[:-1]] for r in [p.exterior, *p.interiors]]})
rest = paved
def take(k, shape, h, **o):
    global rest
    lay(k, shape & rest, h, **o); rest = rest.difference(shape.buffer(1e-4))
wide = lambda line, d: LineString(line).buffer(d, cap_style=2, join_style=2)
for q in BEDS: take('lawn', Polygon(q), 0.34)
for q in LAWNS: take('lawn', Polygon(q), 0.12)
take('earth', Polygon(MOUND), 0.3)
take('drain', Polygon(FOUNTAIN).buffer(-0.1), 0.03)
rail = LineString(RAIL)
for (a, b) in zip(RAIL, RAIL[1:]): pass
for (a, b) in zip(STEP + [(184.6, 295.6)], [*STEP[1:], (184.6, 295.6), (190, 294)]): pass
take('slab', strip, RISE, o=STEP[0], a=turn(STEP[0], STEP[-1]))
west = Polygon([(130, 340), (130, 262), (173.6, 262), (173.7, 279.8), (176.5, 286.3), (180.2, 292.8), (184.6, 295.6), (188, 299), (186, 304), (150, 330)])
take('slab', west, 0.02, o=(160, 290), a=round(math.atan2(0.55355, 0.83282), 5))
# towards the palms: lilac slabs along the rail, a channel, rosy setts elsewhere
along = [(186.0, 298.6), (200.4, 290.2), (217.8, 280.6), (236.4, 269.3), (248.7, 262.6)]
for a, b in zip(along, along[1:]):
    take('lilac', wide([a, b], 3.1), 0.02, o=a, a=turn(a, b)); u = np.subtract(b, a) / math.dist(a, b); n = np.array([u[1], -u[0]]) * 3.85
    p, q = tuple(np.add(a, n)), tuple(np.add(b, n)); take('drain', wide([p, q], 0.11), 0.012, o=tuple((np.array(p) + q) / 2), a=turn(a, b))
for side, c in ((EAST, 0.95),):
    for a, b in zip(side, side[1:]): take('lilac', wide([a, b], 2.3), 0.02, o=a, a=turn(a, b))
for q, (s0, t0) in (((5.75, 25.8, 6.6, 8.6), (5.75, 8.0)),): take('lilac', Polygon([st(q[0], q[2]), st(q[1], q[2]), st(q[1], q[3]), st(q[0], q[3])]), 0.02, o=st(s0, t0), a=turn((0, 0), D))
north = Polygon([st(-3, -20), st(80, -20), st(86, 20), st(-3, 20)])
take('rosy', north, 0.02, o=st(0, 0), a=turn((0, 0), D))
take('rosy', rest.buffer(0), 0.02, o=(206, 272), a=turn((203, 288), (239, 266)))
for x, z, k in ((169.5, 292.1, 'lid'), (151.4, 313.6, 'lid'), (208.3, 271.9, 'lid'), (220.7, 243.2, 'lid'), (241, 195.4, 'lid'), (187, 297.9, 'lid'), (189.3, 280.5, 'lid')):
    q = Point(x, z).buffer(0.31, 8); areas = [dict(a) for a in areas]; lay(k, q, 0.024, o=(x, z))
ring = lambda s: [[[round(x, 3), round(z, 3)] for x, z in r.coords[:-1]] for r in [s.exterior, *s.interiors]]
far = unary_union([paved])
data = {'axis': [150, 290, 250, 250], 'angle': 0, 'ends': [], 'blend': 0, 'outline': [ring(paved)], 'clear': [ring(paved.buffer(-0.02))], 'areas': areas, 'kerbs': [], 'dips': [], 'pits': [], 'cubes': [], 'sunk': 0}

# ---------------------------------------------------------------- palms and other trees
# Crowns in the laser; the orthophoto shows the same ones, leaning about a metre to the south
PALMS = [(216.8, 254.7), (220.6, 258.2), (224.7, 262.5), (214.3, 263.1), (217.4, 266.6), (229.6, 266.7), (221.0, 272.7), (209.1, 273.0), (225.5, 242.4), (229.9, 244.9), (235.8, 248.1), (231.5, 237.3), (237.2, 238.7), (238.5, 228.0), (243.5, 230.5)]
tall = raster(np.ones(len(P), bool), np.maximum, -1e9); palms = []
for x, z in PALMS + [(241.7, 268.6), (235.0, 276.0), (256.2, 182.0)]:
    k = np.hypot(P[:, 0] - x, P[:, 1] - z) < 2.8; y = float(high[int((z - Z0) / S), int((x - X0) / S)]) if paved.contains(Point(x, z)) else float(low[int((z - Z0) / S), int((x - X0) / S)])
    r = np.hypot(P[k, 0] - x, P[k, 1] - z); crown = P[k][(P[k, 2] > y + 2.5)]; c = crown[:, :2].mean(0) if len(crown) > 30 else (x, z)
    h = float(np.percentile(P[k, 2], 99.7)) - y; palms.append([x, z, round(h, 2)])
print('palms', palms)
MOUNDS = Polygon(MOUND).buffer(3)
v = raster(leaf, np.maximum, -1e9); hgt = np.where(np.isnan(v), 0, v - np.where(ins, high, at)); sm = ndi.gaussian_filter(hgt, 1.6)
peak = (sm == ndi.maximum_filter(sm, 9)) & (sm > 1.6); trees = []
for j, i in zip(*np.nonzero(peak)):
    x, z = float(gx[j, i]), float(gz[j, i])
    if LineString(RAIL).distance(Point(x, z)) < 6.5 or LineString(EAST).distance(Point(x, z)) < 2 or MOUNDS.contains(Point(x, z)): continue
    if not m[j, i] or min(math.dist((x, z), p[:2]) for p in palms) < 3.4: continue
    bed = next((b for b in BEDS if Polygon(b).buffer(1.2).contains(Point(x, z))), None)
    if ins[j, i] and bed is None and not any(Polygon(q).buffer(1).contains(Point(x, z)) for q in LAWNS): continue
    top = float(hgt[max(0, j - 3):j + 4, max(0, i - 3):i + 4].max()); lab = hgt > top * 0.45; r = 0
    while r < 9 and lab[max(0, j - r):j + r + 1, max(0, i - r):i + r + 1].mean() > 0.72: r += 1
    trees.append([round(x, 2), round(z, 2), round(min(top, 13), 1), round(max(1.6, r * S * 2), 1), 'pool' if upper[j, i] or (inzone[j, i] and dell[j, i]) else 'bed' if bed else 'square' if ins[j, i] else 'east' if x > 244 and z < 262 else 'garden'])
print('trees', len(trees), {k: sum(t[4] == k for t in trees) for k in ('bed', 'square', 'east', 'garden', 'pool')})
hh = lambda x, z: round(float(high[int(round((z - Z0) / S)), int(round((x - X0) / S))]), 2)
data['site'] = {'x0': X0, 'z0': Z0, 'step': S, 'nx': W, 'nz': H, 'cells': cells, 'rise': RISE, 'rail': RAIL, 'east': EAST, 'stepline': STEP, 'west': WEST, 'beds': BEDS, 'lawns': LAWNS, 'fountain': FOUNTAIN, 'mound': MOUND, 'faces': faces, 'palms': palms, 'trees': trees, 'paved': ring(paved)[0], 'px': 0.5, 'terrace': TERRACE, 'dell': DELL, 'rubble': RUBBLE, 'rubble2': RUBBLE2}
json.dump(data, open(OUT + '.json', 'w'), separators=(',', ':'))
np.concatenate([(at * 100).round().astype('<i2').ravel(), (low * 100).round().astype('<i2').ravel(), (high * 100).round().astype('<i2').ravel()]).tofile(OUT + '.bin')
print('monument foot', hh(165, 296), 'rail', [hh(*p) for p in RAIL], 'east', [hh(*p) for p in EAST], 'areas', len(areas))
