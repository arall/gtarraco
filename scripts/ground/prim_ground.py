"""The ground of Plaça del General Prim: island, terrace, forecourt of the church of Sant Joan, and the mouths of Gasòmetre, Rebolledo, Apodaca and Caputxins.

usage: python3 scripts/ground/prim_ground.py      after street_levels.py, unio_ground.py and caputxins_prim_ground.py
Writes public/city/prim.json (paving, and in `site` the steps, walls and beds that src/landmarks/prim.js builds) and public/city/prim.bin.
The forecourt lies up to 3 m over Rebolledo beside it: the terrain of 4 m cannot hold both. prim.bin has the heights of the cells there every 12.5 cm
(centimetres, rows from the north), with the leap inside the walls, prim_base.bin the same without the steps, for the paving to lie on; the houses stay where they were measured, views.World(real=True) reads the finer heights.
Measured: levels, steps, tops of walls (LiDAR, 2 to 5 cm); kerbs, paint, covers, bands, slabs, posts, trunks (panoramas laid on that ground, 0.1 to 0.2 m).
Guessed: kerbs and paint under parked cars, the east pavement of Rebolledo between them, the low walls of the beds where cars hide them, slabs of the terrace under tables,
the bed in the corner by the church, how the street is held up over the plot of the Roman theatre (a plain wall; its floor is measured, every 2 m, the remains on it are not built), the kind of the trees.
"""
import json
import math

import numpy as np
from scipy.interpolate import RBFInterpolator
from shapely import contains_xy, set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import sys
sys.path.insert(0, 'scripts/panos')
import views
from ground_plan import Marks, Plan, Street, houses, polygons, rings, smooth

TOP, SUNK, QUARTER = .14, .12, math.pi / 2        # as in unio.json

# ---------------------------------------------------------------- lines: kerbs, walls, risers (x, z)
GAS_S = [(-352, 312.3), (-346, 314.95), (-342.8, 316.3), (-338.3, 318.2), (-334, 320.2), (-329.4, 322.2), (-325, 324.2), (-322.2, 325.5)]
TOWER = [(-321.4, 325.9), (-320.85, 326.7), (-320.65, 327.6), (-320.72, 328.5), (-321.1, 329.2), (-321.9, 330.1), (-322.5, 331), (-323.4, 332.6), (-324.3, 334), (-324.9, 334.8), (-325.4, 335.25), (-325.95, 335.45), (-326.6, 335.32),
         (-328.8, 334.88), (-332.8, 333.9), (-338, 332.7), (-340.4, 332.28), (-343.6, 331.75), (-346, 331.2), (-349, 330.5), (-351.3, 329.95)]
GAS_N = [(-352, 306.6), (-346, 309.15), (-338, 312.55), (-326.6, 317.3), (-320.1, 320)]
EAST = [(-292, 325), (-293.04, 328.96), (-293.8, 331.6), (-294.4, 333.4), (-295.4, 337), (-296.2, 340.2), (-296.8, 342.4), (-297.4, 344.5), (-298, 346.6), (-298.5, 349), (-299.04, 351.2), (-299.55, 353.3), (-300.2, 355.7), (-300.7, 357.9), (-301.1, 359.3), (-301.6, 361.3), (-301.95, 363.2), (-302.3, 365.1),
        (-302.7, 367.1), (-303.4, 369.6), (-304.1, 372.3), (-305, 375.2), (-305.7, 377.8), (-306.3, 380.2), (-306.9, 382.9), (-307.5, 385.4), (-308.4, 389)]
APO_W = [(-316.6, 389.4), (-315.3, 384.6), (-314.3, 380.5), (-313.4, 376.7), (-312.3, 372.6), (-311.3, 368.8), (-310.65, 366.3), (-310.3, 364.5)]
PARK_S = [(-310.35, 363.3), (-310.8, 362.1), (-311.7, 361.35), (-312.9, 361), (-318, 360), (-324.3, 358.6), (-327.6, 357.85), (-329.4, 357.4), (-331, 357.05), (-331.9, 357.05), (-332.6, 357.45), (-333.2, 358.3), (-334, 359.7), (-335.1, 361.4), (-336.7, 363.9), (-340.4, 369.6), (-342.2, 372.6), (-342.9, 374.1), (-345.4, 378), (-348.4, 382.8), (-351, 386.6), (-353.6, 390.6), (-356, 394.6)]
REB_W = [(-333.4, 338.05), (-332.2, 338.4), (-330.75, 338.8), (-329.95, 339.4), (-329.5, 340.3), (-329.5, 341.4), (-329.9, 342.5), (-332.2, 346.1), (-333.1, 347.5), (-334.4, 349.7), (-336.7, 352.9), (-337.6, 354.3), (-339, 356.6), (-340.7, 359.4), (-342.2, 361.8), (-343.6, 364.3), (-345.2, 366.9), (-346.8, 369.2), (-347.9, 370.8), (-348.8, 372.2), (-350, 373.9),
         (-350.5, 374.55), (-351.2, 374.95), (-352.3, 374.95), (-353.4, 374.35), (-355, 373.85), (-357.6, 373.3), (-359.8, 372.8), (-362.8, 372.2), (-365.1, 371.4), (-368, 370.9), (-372, 369.95), (-377, 368.8)]
CAP_S = [(-377, 375.95), (-372, 376.95), (-366, 378.05), (-360.6, 378.75), (-358.7, 379.05), (-357.6, 379.8), (-356.7, 381), (-356.25, 382.5), (-356.25, 383.7), (-356.8, 384.9), (-357.8, 386.4), (-359.2, 388.8), (-361.2, 392.6), (-362.4, 395.2)]
PLOT = [(-377, 377.45), (-372, 378.6), (-368, 379.4), (-364, 380.35), (-361, 380.85), (-359.6, 381.5), (-358.6, 382.6), (-358.35, 384), (-359, 385.6), (-360.2, 387.2), (-361.3, 389.2), (-362.9, 392.4), (-364.2, 395)]        # wall over the plot of the theatre, its middle
ISLAND = [(-319, 339.8), (-318.5, 339), (-317.9, 338.35), (-317.1, 337.85), (-316, 337.62), (-314.7, 337.75), (-313.6, 338.3), (-312.7, 339.1), (-312.1, 340.2), (-311.5, 341.7), (-310.7, 343.6), (-309.9, 346.5), (-309.15, 349.2), (-308.72, 351.5), (-308.68, 352.6), (-309, 353.65), (-309.8, 354.15), (-310.8, 354.2), (-312.8, 353.7), (-316, 352.85), (-321.6, 351.45),
          (-323.8, 350.9), (-324.5, 350.5), (-324.72, 349.8), (-324.35, 348.6), (-323.2, 346.6), (-322.1, 344.4), (-320.5, 342)]

# walls: the middle of the rubble wall round the trees from the stairs to its north end, the one on the other side of the stairs, the street face of the concrete one
RUBBLE = [(-340.75, 350.75), (-339, 352.45), (-338.55, 348.35), (-336.35, 348), (-335.5, 344), (-333.1, 340.15), (-335.7, 339.1)]
CHEEK, FACE = [(-343.6, 354.05), (-340.75, 356.8)], [(-340.4, 357.25), (-346.34, 365.77)]
LOW = [(-338.95, 352.85), (-338.6, 353.35), (-338, 353.2), (-337, 351.8), (-336, 350), (-335.45, 349.1), (-335.75, 348.35), (-335.6, 347.4), (-334.6, 345.8), (-333.6, 344.3), (-332.6, 342.4), (-332.35, 341.2), (-332.7, 340.55), (-333.05, 340.2)]        # low wall of the bed of palms
CHURCH = Street((-355.45, 330.66), (-359.59, 349.41))        # along its front; t to the wall, so everything before it has t < 0
STAIRS = Street((-342.05, 352.92), (-339.54, 355.28))        # down to Rebolledo, from the first riser to the last
LAND, RISE, GO = 20.98, .18, .455        # landing before the church door and its steps

# the steps of the church run round three sides of the landing; in the south they end at the ramp along its front
def terrace_of(k):
    """What lies at or over the k-th riser from the top (0: the landing)."""
    return unary_union([CHURCH.rect(7.53 - k * GO, .05, 12.1 + k * GO, -1.2 - k * GO).difference(CHURCH.rect(12.1, .1, 30, -1.1))])
church_steps = []
for k in range(8):
    tread = terrace_of(k) if not k else terrace_of(k).difference(terrace_of(k - 1))
    church_steps.append({'rings': [rings(p) for p in polygons(set_precision(tread, .001))], 'h': round(LAND - RISE * k, 3)})
CHURCH_ALL = terrace_of(7)
RAMP = CHURCH.rect(12.1, .05, 22.9, -1.05)
ramp_height = lambda x, z: LAND - .1167 * np.clip((np.asarray(x) - CHURCH.a[0]) * CHURCH.d[0] + (np.asarray(z) - CHURCH.a[1]) * CHURCH.d[1] - 12.1, 0, 10.8)
# down to Rebolledo: twelve risers between the two walls
FLIGHT, N = STAIRS.len, 12
stair_steps = [{'rings': [rings(STAIRS.rect(FLIGHT * k / (N - 1), -2.4, FLIGHT * (k + 1) / (N - 1), 1.98))], 'h': round(19.1 - .1575 * (k + 1), 3)} for k in range(N - 1)]
STAIR_ALL = STAIRS.rect(0, -2.4, FLIGHT, 1.98)
# the platform before the convent: three risers, a rubble wall beside the ramp, a low wall towards the house in the south
EDGE = -.16
platform_steps = [{'rings': [rings(CHURCH.rect(22.9, EDGE + .37 * k, 28.2, EDGE + .37 * (k + 1)))], 'h': round(20.28 - .167 * (2 - k), 3)} for k in range(2)]
PLATFORM = Polygon([CHURCH.at(19.2, .02), CHURCH.at(19.2, .2), CHURCH.at(22.9, .3), CHURCH.at(22.9, EDGE + .74), CHURCH.at(28.2, EDGE + .74), CHURCH.at(28.2, .45), CHURCH.at(31.9, .45), (-363, 363), (-370, 363), (-370, 346.9), (-360.3, 349.1), (-360.3, 349.8)]).buffer(0)
BED = Polygon([*LOW, *RUBBLE[::-1][1:-1]]).buffer(0)
# the edge of the forecourt under the white house: more than a metre behind its fronts, for the paving runs 0.7 m in under them and would climb out through the wall
INNER = [(-372, 367.7), (-363.5, 369.7), (-351.9, 372.3), (-348, 366.4)]
UPPER = Polygon([(-333.1, 340.15), (-330.4, 338.9), (-330.4, 333), (-326, 332), (-326, 326), (-372, 326), *INNER, *[(p[0] - d * .82, p[1] - d * .572) for p, d in zip(FACE[::-1], (.13, .22))], (-340.75, 356.8), (-343.6, 354.05), (-342.05, 352.92), *RUBBLE[:-1]]).buffer(0).union(STAIRS.rect(-1, -2.3, .3, 2.2)).buffer(.1, join_style='mitre').buffer(-.1, join_style='mitre')        # up to the first riser, and inside the walls beside it; no slit between the two

# ---------------------------------------------------------------- heights: the ground of the LiDAR, z: {x: level}; asphalt as measured
STREET = {321: {-336: 20.13, -334.5: 20.07, -330: 19.91, -327: 19.81, -324: 19.7}, 322.5: {-333: 19.96, -331.5: 19.86, -330: 19.76}, 324: {-328.5: 19.66, -327: 19.51, -324: 19.47}, 325.5: {-327: 19.49, -325.5: 19.38, -324: 19.3}, 327: {-324: 19.25, -322.5: 19.2}, 328.5: {-322.5: 19.08}, 330: {-322.5: 18.89}, 334.5: {-325.5: 18.55}, 336: {-324: 18.55}, 339: {-327: 18.35, -324: 18.4}, 342: {-327: 18.18, -324: 18.22}, 345: {-327: 18.01, -324: 18.06}, 348: {-334.5: 17.61, -330: 17.79, -327: 17.84}, 351: {-336: 17.38, -333: 17.57, -330: 17.65, -327: 17.7}, 352.5: {-337.5: 17.35}, 354: {-336: 17.31, -333: 17.43, -330: 17.5, -327: 17.56, -324: 17.62}, 355.5: {-339: 17.06}, 357: {-336: 17.18, -333: 17.28, -327: 17.46, -324: 17.47}, 358.5: {-330: 17.32, -328.5: 17.33, -327: 17.32}, 360: {-339: 16.89, -336: 16.99, -322.5: 17.37}, 363: {-342: 16.54, -339: 16.7}, 366: {-342: 16.36}, 369: {-345: 16.02, -342: 16.15}, 372: {-372: 16.7, -369: 16.49, -366: 16.28, -348: 15.66, -345: 15.84}}
FORE = {332.5: {-350: 19.55, -347.5: 19.39}, 335: {-350: 19.5, -347.5: 19.38, -345: 19.24, -342.5: 19.13, -340: 19.03, -337.5: 18.92}, 337.5: {-350: 19.48, -347.5: 19.36, -345: 19.24, -342.5: 19.12, -340: 19.02, -337.5: 18.87, -335: 18.67}, 340: {-350: 19.47, -347.5: 19.36, -345: 19.25, -342.5: 19.13}, 342.5: {-352.5: 19.51, -350: 19.44, -347.5: 19.35, -345: 19.25, -342.5: 19.16, -340: 19.08}, 345: {-352.5: 19.49, -350: 19.41, -347.5: 19.31, -345: 19.23, -342.5: 19.15}, 347.5: {-355: 19.6, -352.5: 19.49, -350: 19.38, -347.5: 19.28, -345: 19.19, -342.5: 19.15, -340: 19.11}, 350: {-357.5: 19.72, -355: 19.59, -352.5: 19.48, -350: 19.36, -347.5: 19.26, -345: 19.15, -342.5: 19.1, -340: 19.13}, 352.5: {-357.5: 19.68, -355: 19.56, -352.5: 19.46, -350: 19.36, -347.5: 19.26, -345: 19.15}, 355: {-360: 19.76, -357.5: 19.67, -355: 19.56, -352.5: 19.47, -350: 19.39, -347.5: 19.3, -345: 19.22}, 357.5: {-360: 19.75, -357.5: 19.69, -355: 19.6, -352.5: 19.51, -350: 19.44, -347.5: 19.38, -345: 19.3, -342.5: 19.25}, 360: {-360: 19.76, -357.5: 19.71, -355: 19.64, -352.5: 19.56, -350: 19.51, -347.5: 19.49, -345: 19.42}, 362.5: {-355: 19.69, -352.5: 19.62, -350: 19.54, -347.5: 19.55}}
CONVENT = {351.8: {-365.8: 20.45, -364: 20.37, -362.2: 20.31}, 353.5: {-365.8: 20.43, -364: 20.36, -362.2: 20.3}, 355.2: {-365.8: 20.42, -364: 20.35, -362.2: 20.28}, 357: {-365.8: 20.4, -364: 20.33}, 358.8: {-367.5: 20.51, -365.8: 20.37, -364: 20.32}, 360.5: {-367.5: 20.46, -365.8: 20.38, -364: 20.29}}

STONES = [(-335, 344.5, 18.12), (-335.2, 346, 18.2), (-335, 347.2, 18.22), (-333, 343.9, 18.32), (-333.4, 342.2, 18.42), (-333, 341, 18.45), (-336.6, 349, 18.0), (-338, 349, 17.98), (-338, 350.5, 17.86), (-337.4, 351.6, 17.74), (-338.4, 352.6, 17.7)]        # the bed

FINE = {'x0': -370, 'z0': 326, 'nx': 321, 'nz': 353, 'step': .125}
CELLS = [(x, z) for x in range(-370, -330, 4) for z in range(326, 370, 4)]
flat = lambda rows, by=0.: [(x, z, h + by) for z, r in rows.items() for x, h in r.items()]
def surface(points):
    p = np.array(points, float)
    f = RBFInterpolator(p[:, :2], p[:, 2], kernel='thin_plate_spline', smoothing=.02, neighbors=40)
    return lambda x, z: f(np.column_stack([np.ravel(x), np.ravel(z)])).reshape(np.shape(x))
def heights():
    """The terrain of the finer cells: under asphalt 12 cm over it, under tiles 2 cm under them, under steps as they are."""
    w = views.World(real=False); g = w.grid
    coarse = np.fromfile('public/city/ground.bin', '<i2').reshape(g['nz'], g['nx']) / 100
    x, z = np.meshgrid(FINE['x0'] + np.arange(FINE['nx']) * FINE['step'], FINE['z0'] + np.arange(FINE['nz']) * FINE['step'])
    u, v = (x - g['x0']) / 4, (z - g['z0']) / 4        # the very triangles of the game
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); u, v = u - i, v - j
    a, b, c, d = coarse[j, i], coarse[j, i + 1], coarse[j + 1, i], coarse[j + 1, i + 1]
    was = np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))
    street = flat(STREET, .12)
    low = surface(street)(x, z)
    high = surface(flat(FORE, .12) + [p for p in street if p[1] < 336 or (p[1] < 340 and p[0] > -333.5)])(x, z)
    share = np.clip((-330.5 - x) / 3.5, 0, 1)        # the two are one ground where the forecourt opens to the street
    y = np.where(contains_xy(UPPER, x, z), low + (high - low) * share, low)
    put = lambda shape, value: np.where(contains_xy(shape, x, z), value, y)
    y = put(PLATFORM.union(CHURCH.rect(22.9, EDGE + .35, 28.2, .7)).buffer(.02), surface(flat(CONVENT, -.02))(x, z))
    y = put(BED, surface(STONES)(x, z))
    base = put(STAIRS.rect(-.1, -2.4, .5, 1.98), high)        # what the paving lies on: without the steps, or it would climb them at its rim
    y = put(RAMP, ramp_height(x, z))
    for part in (church_steps, stair_steps, platform_steps):
        for q in part:
            for r in q['rings']:
                y = put(Polygon(r[0], r[1:]).buffer(.01), q['h'])
    rim = np.minimum(np.minimum(x - FINE['x0'], FINE['x0'] + 40 - x), np.minimum(z - FINE['z0'], FINE['z0'] + 44 - z)) / 1.5
    k = np.clip(rim, 0, 1)
    return was + (y - was) * k, was + (base - was) * k, g

high, base, grid = heights()
high, base = [np.rint(v * 100).astype('<i2') for v in (high, base)]
SITE = {**FINE, 'cells': [round((z - grid['z0']) / 4) * (grid['nx'] - 1) + round((x - grid['x0']) / 4) for x, z in CELLS]}

# ---------------------------------------------------------------- the plot of the Roman theatre: 4 to 11 m under Caputxins, with the leap inside the wall between them
WEST = [(-405.5, 370.9), (-402.2, 371.67), (-397, 372.7), (-391.8, 373.8), (-386, 375.1), (-380.2, 376.45)]        # the wall goes on beyond the survey
BORDER = [*WEST, *PLOT, (-365.6, 398.4)]
STREET_LEVEL = [(-406, 18.06), (-402, 17.94), (-397, 17.88), (-391, 17.68), (-386, 17.54), (-380, 17.27), (-377, 17.14)]        # x and height by the wall, raised as the road
PLOT_X, PLOT_ROWS = range(-406, -358, 2), {374: [16.0, 15.8, 15.7, 15.9, 16.9, 17.1, 17.3, 17.4, 17.6, 17.5, 17.4, 17.3, 17.3, 17.2, 17.1, 16.9, 16.8, 16.6, 16.5, 16.3, 16.2, 16.0, 15.9, 15.7],
        376: [15.6, 15.7, 16.1, 16.6, 16.1, 16.8, 17.1, 17.1, 17.0, 12.8, 13.9, 14.6, 17.1, 17.2, 17.1, 17.0, 16.8, 16.7, 16.5, 17.2, 16.1, 15.9, 15.8, 15.6],
        378: [6.4, 6.6, 9.4, 9.9, 14.3, 16.5, 16.8, 16.7, 16.8, 12.1, 12.1, 12.1, 12.2, 12.3, 12.4, 14.1, 15.0, 16.6, 16.5, 16.3, 16.1, 15.9, 15.8, 16.1],
        380: [6.0, 6.0, 6.0, 6.2, 7.2, 9.2, 10.3, 11.4, 14.2, 12.0, 12.1, 12.1, 12.1, 12.1, 12.2, 12.2, 12.2, 12.2, 12.2, 12.4, 13.6, 16.0, 15.7, 15.4],
        382: [5.9, 5.9, 5.9, 5.9, 5.9, 6.0, 6.1, 6.2, 6.3, 8.9, 9.9, 11.2, 11.8, 12.0, 12.0, 12.2, 12.2, 12.2, 12.1, 12.2, 12.2, 12.2, 12.2, 13.8],
        384: [5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 6.2, 6.2, 7.3, 8.9, 9.0, 9.2, 10.1, 11.0, 12.0, 12.2, 12.2, 12.4, 13.0],
        386: [5.9, 5.9, 5.9, 5.9, 5.8, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 6.0, 6.0, 6.1, 6.1, 6.2, 6.3, 8.9, 12.1, 11.9, 12.2, 12.2, 14.1],
        388: [5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 5.9, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.1, 6.1, 6.1, 6.1, 6.6, 10.5, 12.4, 12.2, 14.2],
        390: [5.9, 5.9, 6.0, 6.4, 6.6, 6.5, 6.3, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.1, 6.1, 6.2, 6.1, 6.1, 9.4, 12.0, 14.1, 13.9],
        392: [5.9, 5.9, 6.0, 6.1, 6.2, 6.1, 6.3, 6.1, 6.1, 6.1, 6.1, 6.0, 6.0, 6.0, 6.1, 6.1, 6.1, 6.2, 6.1, 6.1, 6.7, 12.1, 13.8, 13.8],
        394: [5.9, 5.9, 5.9, 6.0, 6.1, 6.0, 6.1, 6.0, 6.1, 6.1, 6.0, 6.0, 6.0, 6.1, 6.1, 6.1, 6.1, 6.1, 6.1, 6.3, 7.5, 13.7, 13.6, 13.7],
        396: [5.9, 5.9, 5.9, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.1, 6.0, 6.0, 6.0, 6.1, 6.1, 6.1, 6.1, 6.1, 6.3, 6.4, 13.5, 13.4, 13.4, 13.6],
        398: [5.9, 5.9, 5.9, 6.0, 6.0, 5.9, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.1, 6.1, 6.1, 6.2, 6.4, 6.4, 9.2, 11.8, 13.2, 13.2, 13.3, 13.4],
        400: [5.9, 5.9, 6.0, 6.0, 6.0, 6.1, 6.2, 6.2, 6.3, 8.3, 9.1, 9.0, 9.0, 9.1, 9.3, 10.5, 10.8, 11.4, 12.9, 12.9, 13.0, 13.1, 13.2, 15.1]}        # rows from the west; None: hidden
DEEP = {'x0': -406, 'z0': 370, 'nx': 417, 'nz': 225, 'step': .125}
def plot_heights():
    w = views.World(real=False); g = w.grid
    coarse = np.fromfile('public/city/ground.bin', '<i2').reshape(g['nz'], g['nx']) / 100
    x, z = np.meshgrid(DEEP['x0'] + np.arange(DEEP['nx']) * DEEP['step'], DEEP['z0'] + np.arange(DEEP['nz']) * DEEP['step'])
    u, v = (x - g['x0']) / 4, (z - g['z0']) / 4
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); u, v = u - i, v - j
    a, b, c, d = coarse[j, i], coarse[j, i + 1], coarse[j + 1, i], coarse[j + 1, i + 1]
    was = np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))
    share = np.clip((-376 - x) / 4, 0, 1) * np.clip((z - 370) / 1.5, 0, 1)        # in the survey the street stays as it is
    street = was + (np.interp(x, *zip(*STREET_LEVEL)) - was) * share
    inside = Polygon([*LineString(BORDER).offset_curve(.1).coords, (-366, 420), (-420, 420), (-420, 368)]).buffer(0)
    known = [(x_, z_, h) for z_, row in PLOT_ROWS.items() for x_, h in zip(PLOT_X, row) if h is not None and (h < 12.6 or z_ > 395) and inside.buffer(-.8).contains(Point(x_, z_))]
    p = np.array(known, float)
    floor = RBFInterpolator(p[:, :2], p[:, 2], kernel='linear', neighbors=12)(np.column_stack([x.ravel(), z.ravel()])).reshape(x.shape)
    rim = np.clip(np.minimum((x + 406) / 6, (398 - z) / 4), 0, 1)
    floor = was + (np.clip(floor, 5.8, 13.6) - was) * rim
    within = contains_xy(inside, x, z)
    return np.where(within, floor, street), within
deep, within = plot_heights()
deep = np.rint(deep * 100).astype('<i2')
SITE['deep'] = {**DEEP, 'cells': [round((z - grid['z0']) / 4) * (grid['nx'] - 1) + round((x - grid['x0']) / 4) for x in range(-406, -354, 4) for z in range(370, 398, 4)]}

# ---------------------------------------------------------------- the open space between the houses
G, K, R, P = Street((-320, 323.2), (-363, 305)), Street((-357, 375.6), (-392, 367.6)), Street((-333, 352), (-360, 391)), Street((-306, 362), (-312.6, 389))
U, FLOOR, WORLD = Street((-295, 337), (-302, 367)), Street((-353, 341), (-343, 352)), Street((0, 0), (1, 0))
unio = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(open('public/city/ground/unio.json'))['outline']])
FENCE = [CHURCH.at(28.2, .4), CHURCH.at(32.6, .4)], [CHURCH.at(19.2, .12), CHURCH.at(22.9, .12)]        # low walls of the platform
facade = Polygon([*FACE, *[(p[0] - .37 * .82, p[1] - .37 * .572) for p in FACE[::-1]]]).buffer(0)
walls = unary_union([LineString(RUBBLE).buffer(.2, cap_style='flat', join_style='bevel'), LineString(CHEEK).buffer(.2, cap_style='flat'), LineString(LOW).buffer(.12, cap_style='flat', join_style='bevel'), *[LineString(f).buffer(.14, cap_style='flat') for f in FENCE], facade])
trodden = unary_union([CHURCH_ALL, RAMP, STAIR_ALL, CHURCH.rect(22.9, EDGE, 28.2, EDGE + .74)])
solid = unary_union([walls, trodden, BED]).buffer(0)
behind = Polygon([*PLOT, (-364, 402), (-400, 402), (-400, 372)]).buffer(.12, join_style='mitre')
square = Polygon([(-320.8, 319), (-352, 306), (-352, 372), (-352, 376), (-330, 365), (-314, 372), (-299, 372), (-280, 360), (-284, 338), (-292, 322)])
reach = unary_union([square, Polygon([(-372, 344), (-372, 364), (-348, 372), (-348, 326), (-357, 326)]), G.rect(-2, -7, 30, 9), K.rect(-6, -8, 18, 8), R.rect(-4, -8, 44, 9), P.rect(-4, -8, 24, 9)])
reach = reach.difference(unio).difference(behind)
built = houses()
free = reach.difference(built)
seen = unary_union([Point(*q).buffer(.5) for q in ((-318, 340), (-346, 345), (-364, 356), (-335, 314), (-335, 321), (-350, 330), (-338, 333.4), (-292, 350), (-302, 380), (-314, 375), (-332, 358.5), (-344, 361), (-365, 374), (-358, 381))])
free = unary_union([p for p in polygons(free) if p.intersects(seen)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(solid.buffer(-.03).union(facade)).buffer(0)
leap = LineString([*INNER, (FACE[1][0] - .1, FACE[1][1] - .07)]).intersection(built).buffer(.35)        # and no paving lies across it
outline = unary_union([p for p in polygons(set_precision(outline.difference(leap), .001)) if p.area > .4 and p.intersects(seen)])
plan = Plan(outline)
lay_kerb = plan.game_kerb
def whole_kerb(kind, line, high, h, w):
    """Where the height of a pavement changes its rim has hooks of a centimetre, and there the mitres of the kerb would burst open."""
    p = [np.array(c) for c in line.coords]
    turn = lambda a, b, c: np.dot(b - a, c - b) / (np.hypot(*(b - a)) * np.hypot(*(c - b)))
    while len(p) > 2 and np.hypot(*(p[1] - p[0])) < .1: p.pop(0)
    while len(p) > 2 and np.hypot(*(p[-1] - p[-2])) < .1: p.pop()
    p = [q for i, q in enumerate(p) if not 0 < i < len(p) - 1 or turn(p[i - 1], q, p[i + 1]) > -.5]
    lay_kerb(kind, LineString(p), high, h, w)
plan.game_kerb = whole_kerb
# Rebolledo and Apodaca continue in prim_sud_ground.py.
ends = []
caputxins = Polygon(json.load(open('public/city/ground/caputxins_prim.json'))['outline'][0][0])

# ---------------------------------------------------------------- pavements
FOOT = [STAIRS.at(FLIGHT, 1.98), STAIRS.at(FLIGHT, -2.02)]
NOOK = [(-332.75, 340.5), (-333.1, 340.15), (-335.7, 339.1), (-335.9, 340.3), (-336.6, 339.9), (-337.1, 339.3), (-337.2, 338.55), (-335.2, 338.2)]
BESIDE = [(-355.7, 335.75), (-352.15, 336.4), (-351.65, 336.1), (-351.2, 335.05), (-350.35, 334.1), (-349.4, 332.95), (-348.7, 331.8), (-348.3, 330.33), (-348, 329), (-352, 327), (-357, 330)]        # by the church, round its tree
gas_north, tower = Polygon([*GAS_N, (-319, 317), (-330, 298), (-356, 298)]).buffer(0), Polygon([*GAS_S, *TOWER, (-354, 327), (-356, 314)]).buffer(0)
east = Polygon([(-292, 325), *EAST[1:], (-303, 392), (-268, 376), (-268, 325)]).buffer(0)
south = Polygon([*APO_W, *PARK_S, (-345, 400)]).buffer(0)
slope = Polygon([*REB_W, (-377, 364), (-352, 370), (-346.45, 365.7), (-340.55, 357.15), *FOOT, *LOW, *NOOK]).buffer(0)
corner = Polygon([*CAP_S, *PLOT[::-1]]).buffer(0)
church_side, island = Polygon(BESIDE).buffer(0), Polygon(smooth([*ISLAND, ISLAND[0]], 2))
side = unary_union([gas_north, tower, east, south, slope, corner, church_side]).intersection(outline).difference(solid.buffer(-.03).union(facade))
terrace = Polygon([(-294, 340.8), (-294, 342.2), (-294.2, 343.7), (-294.6, 345.3), (-295.2, 347), (-295.6, 349), (-296.1, 351), (-296.6, 353), (-297.1, 355), (-297.6, 357), (-298.1, 359), (-298.7, 361), (-299.2, 363), (-299.8, 364.5), (-300.4, 365.7), (-299, 372), (-270, 372), (-270, 340)])
low_side = [(Polygon([(x, 326), (-360, 326), (-360, 340), (x, 340)]), h) for x, h in ((-326.2, .12), (-326.8, .1), (-327.4, .08), (-328, .06))]        # south of the tower the kerb stands only 5 cm high
platform = PLATFORM.intersection(outline)
road = outline.difference(side).difference(island).difference(platform)
soft = tower.intersection(low_side[0][0]).difference(church_side)
LEDGES = [[-326.2, 333.7, 335.3, .14, .12], [-326.8, 333.7, 335.2, .12, .1], [-327.4, 333.6, 335.1, .1, .08], [-328, 333.4, 335, .08, .06]]        # x, z from and to, height before and after: the small steps between them
high_side = side.difference(soft)

plan.lay('road', road, 0, R)
for area, street in ((gas_north, G), (tower, G), (east, U), (south, R), (slope, R)):
    plan.lay('flower', side.intersection(area), TOP, street)
for area, h in low_side:
    plan.lay('flower', soft.intersection(area).intersection(side), h, G)
plan.lay('panot', side.intersection(east).intersection(P.rect(5.6, -12, 40, 12)), TOP, P)
plan.lay('panot', side.intersection(south).intersection(P.rect(3.4, -1, 40, 20)), TOP, P)
plan.lay('cream', side.intersection(east).intersection(terrace), TOP, U)
plan.lay('concrete', side.intersection(corner), TOP, K)
plan.lay('panot', side.intersection(corner).intersection(box(-380, 385.3, -350, 400)), TOP, R)
plan.lay('concrete', side.intersection(slope).intersection(box(-380, 360, -353.2, 380)), TOP, K)
plan.lay('worn', side.intersection(church_side), TOP, CHURCH)
plan.lay('rosy', side.intersection(tower).intersection(LineString(GAS_S).buffer(.72, cap_style='flat')), TOP, G)
pave = side.intersection(east).difference(terrace)
for (x0, z0), (x1, z1) in (((-296.9, 342.95), (-294, 343.6)), ((-298.1, 347.45), (-295, 348.05)), ((-299.2, 351.85), (-296.2, 352.55)), ((-300.3, 356.45), (-297.4, 357.05)), ((-301.6, 361.4), (-298.6, 362.1))):
    s = Street((x0, z0), (x1, z1)); plan.lay('band', s.rect(-1, -.1, 4, .1).intersection(pave), TOP, s)
line = LineString(REB_W[8:21])
for k in range(7):        # a row of pale stone every 4.65 m
    a, b = [line.interpolate(k * 4.65 + d) for d in (-.05, .05)] if k else (Point(REB_W[8]), line.interpolate(.1))
    s = Street((a.x, a.y), (b.x, b.y)); plan.lay('band', s.rect(-.1, -.5, .1, 3).intersection(side).intersection(slope), TOP, s, (0, 0), QUARTER)
for q in ((-323.8, 358.2), (-319.2, 359.2), (-314.6, 360.2)):
    s = Street(q, (q[0] - .22, q[1] + 1)); plan.lay('band', s.rect(-1, -.1, 2, .1).intersection(side).intersection(south), TOP, s)
for area, s0, s1 in ((east, 3.4, 4.7), (east, 7.7, 9), (south, 3.4, 4.7)):
    plan.lay('redtile', side.intersection(area).intersection(P.rect(s0, -12, s1, 12)), TOP, P)
plan.lay('redtile', side.intersection(south).intersection(R.rect(7.3, -6, 8.5, 0)), TOP, R)
plan.lay('panot', platform, TOP, CHURCH)

# the forecourt: a curved band of old slabs from the steps of the church to the stairs, dirt under the trees
BAND = [(-353, 340.2), (-351, 340.9), (-349.9, 341.4), (-348, 343), (-346.4, 344.5), (-345, 346.2), (-343.8, 347.8), (-342.7, 349.3), (-341.9, 350.1), (-340.8, 350.7), (-339.5, 352.2), (-342, 354.8), (-343.9, 354.2), (-345.3, 353.9), (-345.3, 352.9), (-344.9, 351.9), (-344.4, 351), (-345.4, 349.2),
        (-346.6, 347.3), (-347.7, 345.8), (-349.4, 344), (-351, 343), (-353.6, 342.2)]
plan.lay('worn', road.intersection(Polygon([(-343.6, 339.4), (-341, 338.6), (-337, 339.6), (-335, 341), (-336, 349), (-341, 349.4), (-342.8, 346.4)])), 0, R)
plan.lay('earth', road.intersection(Polygon([(-338.6, 339.6), (-336.4, 340.2), (-335, 341), (-336, 349), (-338.8, 348.8), (-339.4, 345)])), .01, R)
plan.lay('sandy', road.intersection(CHURCH_ALL.buffer(.36, join_style='mitre')).difference(RAMP), 0, CHURCH)
plan.lay('sandy', road.intersection(Polygon(BAND)), 0, FLOOR)
plan.lay('concrete', road.intersection(box(-348.4, 360.7, -347.3, 361.8)), 0, R)
plan.lay('patch', road.intersection(CHURCH.rect(22.6, -3, 23.9, -1.9)), 0, CHURCH)
plan.lay('patch', road.intersection(CHURCH.rect(32.2, -7.2, 33.3, -4.8)), 0, CHURCH)

# ---------------------------------------------------------------- kerbs; the island has a raised rim of dark stone within the line of the old kerb
plan.lay('worn', island.buffer(.17).difference(island).intersection(road), .015, R)
plan.lay('lawn', island, .3, U)
plan.edges(high_side, road, 'lime', TOP, .25)
plan.edges(soft.intersection(low_side[3][0]).intersection(side), road, 'lime', .06, .25)
plan.edges(soft.difference(low_side[3][0]).intersection(side), road, 'lime', .1, .25)
plan.edges(island, road, 'granite', .3, .2)
def dip(x, z, dx, dz, half):
    n = math.hypot(dx, dz)
    return [x, z, dx / n, dz / n, half, 1.2, .03]
dips = [dip(-321.5, 329.7, -.8, -.6, 1.3), dip(-330.07, 339.16, -.19, .98, 1.2), dip(-338.2, 355.2, -.85, -.5, 1.9), dip(-333.9, 359.5, .85, .53, 1.9), dip(-352.09, 374.9, .28, -.96, .9), dip(-356.35, 381.61, -.99, .11, .7), dip(-311.04, 361.40, 0.10, 0.99, .6),
        dip(-310.8, 366.76, -.98, -.21, 2.3), dip(-302.85, 367.69, .98, .21, 2.3)]

# ---------------------------------------------------------------- paint
def put(street, m, order=('white', 'blue', 'yellow', 'red')):
    m.lay(plan, street, road, list(order))
def path(m, c, pts, w=.1, dash=0, gap=0):
    for (a, b), (e, f) in zip(pts, pts[1:]):
        m.line(c, a, b, e, f, w, dash, gap)
for street, s0, s1, first, n, step_ in ((Street((-319.9, 328.6), (-319.12, 327.98)), -1, 1, 0, 8, 1.02), (Street((-330.9, 336.1), (-327.6, 337.1)), 0, 3.6, 0, 4, 1.02), (Street((-332.9, 357.2), (-334.9, 360.7)), 0, 4.03, 0, 6, 1.02),
                                        (Street((-353.4, 374.75), (-350.9, 376.05)), 0, 2.9, .1, 7, 1.08), (Street((-309.2, 354.4), (-307.4, 354.95)), 0, 1.95, 0, 7, 1.02)):
    m = Marks(); m.zebra(s0, s1, first, n, step_); put(street, m)
m = Marks(); m.dots(0, 0, 7.9, 0, 1); m.dots(.1, 4.6, 7.9, 4.6, 1); put(Street((-310.3, 363.6), (-302.6, 365.5)), m)
m = Marks(); m.dots(0, 0, 3.3, 0, 1.1); m.dots(-.3, 4.9, 2.6, 4.9, 1.1); put(Street((-321.1, 321.2), (-322.4, 324.4)), m)
SEPARATORS = [(-313.6, 335.45), (-312.7, 337), (-311.8, 338.5), (-311, 340), (-310.1, 341.7), (-309.4, 343.5), (-308.75, 345.4), (-308.2, 347.2), (-307.7, 349.1), (-307.4, 350.8), (-307.25, 352.6), (-307.5, 353.9)]
m = Marks()
path(m, 'white', [(-314.2, 334.5), *SEPARATORS], .2)
path(m, 'white', [(-319.8, 337.8), (-323, 342.8), (-326.8, 348.9)], .28, .55, 1)
m.line('white', -327.5, 350.2, -330.8, 354.9, .4); m.text('white', 'STOP', -327.55, 355.5, .42, .95, .7, -83)
m.line('white', -305.2, 370.95, -303.9, 371.25, .2); m.line('white', -309.2, 372.8, -314.4, 392.8, .1); m.line('white', -305.75, 371.1, -310.8, 391.6, .12, .85, .75)
m.line('white', -310.7, 372.4, -311.45, 375.2, .16); m.add('white', Polygon([(-311.75, 375.3), (-311, 375.4), (-311.8, 377.1)]))
m.arrow(-308.75, 377.4, -76, 3.9); m.arrow(-338.75, 359.9, 120.3, 4.4); m.arrow(-320, 355.75, -167.7, 4.6)
m.text('white', 'MOTOS', -306.1, 373.9, .78, .85, 1.45, 104)
path(m, 'yellow', [(-297.25, 334.9), (-298.2, 338), (-299.4, 342.8)], .3, 1.1, 1)
path(m, 'yellow', [(-299.45, 343.3), (-299.7, 344.6), (-297.65, 344.95)], .32)
path(m, 'yellow', [(-297.8, 345.3), (-299.6, 346.6), (-298.4, 348.1), (-300.3, 349.6), (-299.4, 351.8), (-301.3, 353.1), (-300.2, 355.4), (-302.3, 356.7), (-301.1, 359), (-303.1, 360.6), (-302, 362.4), (-303.5, 363.4)], .1)
m.line('yellow', -300.05, 346.9, -303.6, 362.9, .16, .9, .5); m.line('yellow', -303.7, 364.1, -302.4, 364.4, .16)
for k, words in enumerate(('EMT', 'BUS', 'EMT', 'BUS', 'EMT')):
    m.text('yellow', words, (-299.95, -300.95, -301.95, -302.85, -303.6)[k], (348.4, 351.75, 355.45, 359.2, 362.65)[k], .36, .8, .48, 14)
path(m, 'yellow', [(-320.4, 331.2), (-323.3, 335)], .2, .9, .5); m.line('yellow', -338.5, 315, -326.4, 319.95, .2, .8, .5)
path(m, 'yellow', [(-331.4, 356.55), (-329.8, 355.6), (-327.2, 355.95)], .14)
m.line('blue', -352, 308.45, -345.6, 311.1, .1, 1, .95)
path(m, 'blue', [(-323.5, 353), (-311.6, 355.95), (-310.6, 355.9), (-309.6, 354.6)], .08, 1, .9); m.line('blue', -325.3, 350.6, -325.05, 352, .08)
m.line('blue', -324.6, 356.4, -311.2, 359.75, .08, 1, .9)
path(m, 'blue', [(-328.3, 342.6), (-331, 347.2), (-333.2, 350.6), (-335.5, 354.1)], .1, .95, 1.5); m.line('blue', -331, 347.2, -332.3, 346.4, .1)
path(m, 'blue', [(-335.2, 361.3), (-336.1, 360), (-341.5, 368.5), (-346, 375.2), (-352, 384.7), (-356, 391)], .09, 1.6, .9)
put(WORLD, m)

# ---------------------------------------------------------------- iron, and mends in the asphalt
plan.iron('lid', WORLD, [(-306.9, 344.6, .34), (-305.6, 356.5, .34), (-331.7, 336.3, .15)], 0)
plan.iron('lid', WORLD, [(-297.5, 350.8, .32), (-294.1, 352.3, .28), (-294.7, 354.7, .33), (-299, 359.7, .3), (-301.5, 365.6, .3)], TOP)
for street, spots in ((U, [(-295.7, 343, .5), (-297.1, 345.9, .35), (-296.4, 349, .35), (-297.2, 349.6, .5), (-297.3, 353.6, .45), (-290.4, 345, .3), (-300.4, 363.9, .6), (-301.2, 364.7, .3), (-292.9, 364.1, .5), (-297.6, 365.2, .2), (-296.7, 365.2, .25), (-301.6, 366.5, .3), (-303.1, 376, .25), (-304.8, 378.3, .35), (-314.7, 377.3, .3)]),
                      (R, [(-337.6, 353.4, .55), (-338.7, 355.5, .4), (-339.2, 356, .4), (-343.6, 362.5, .45), (-344, 363.5, .45), (-328.7, 358.6, .75), (-331.8, 358.1, .4), (-330, 340.1, .4), (-329.9, 340.8, .35), (-350.7, 374.4, .5)]), (G, [(-321.7, 327.4, .55), (-326, 334.75, .3)])):
    for x, z, w in spots:
        s, t = np.subtract((x, z), street.a) @ street.d, np.subtract((x, z), street.a) @ street.n
        plan.lay('cover', street.rect(s - w / 2, t - w / 2, s + w / 2, t + w / 2).intersection(side), TOP, street, (s, t))
for street, x, z, long_, wide in ((R, -334.6, 356.1, .6, .6), (R, -349.1, 379, .8, .55), (FLOOR, -346.55, 355, .25, .25), (FLOOR, -345.65, 355.35, .25, .25)):
    s, t = np.subtract((x, z), street.a) @ street.d, np.subtract((x, z), street.a) @ street.n
    plan.lay('cover', street.rect(s - long_ / 2, t - wide / 2, s + long_ / 2, t + wide / 2).intersection(road), 0, street, (s, t))
for a, b, wide in (((-323.25, 324.65), (-322.35, 325.1), .5), ((-322.1, 325.2), (-321.25, 325.6), .5), ((-331.2, 356.72), (-329.8, 356.95), .4), ((-297.15, 341.75), (-297.65, 343.55), .42), ((-314.4, 360.35), (-312, 360.85), .28)):
    s = Street(a, b); plan.lay('drain', s.rect(0, -wide / 2, s.len, wide / 2).intersection(road), 0, s, (s.len / 2, 0))
plan.lay('patch', LineString([(-306.2, 321.6), (-316.2, 337.2)]).buffer(.16, cap_style='flat').intersection(road), 0, WORLD)
for ring in ([(-306.3, 345.2), (-305.7, 344.7), (-303.8, 346.6), (-304.4, 347.2)], [(-304.2, 348.6), (-302.9, 348.8), (-303.4, 353.6), (-304.8, 353.2)], [(-305, 358.8), (-303.4, 359), (-303.9, 362.2), (-305.3, 361.8)]):
    plan.lay('patch', Polygon(ring).intersection(road), 0, WORLD)
PITS = [(-343.5, 316.75), (-339, 318.75), (-334.4, 320.85), (-329.7, 323), (-348.2, 314.65)]
for x, z in PITS:
    s, t = np.subtract((x, z), G.a) @ G.d, np.subtract((x, z), G.a) @ G.n
    plan.lay('rosy', G.rect(s - .62, t - .55, s + .62, t + .55).intersection(side), TOP, G, (s, t)); plan.lay('pit', G.rect(s - .3, t - .3, s + .3, t + .3).intersection(side), TOP - .05, G, (s, t))

# ---------------------------------------------------------------- what stands on it
things = []
def stand(kind, x, z, u=0, v=1):
    """`u`, `v`: where its front looks."""
    things.append([kind, x, z, round(math.atan2(u, v), 4)])
for x, z in ((-352.7, 334.65), (-358.4, 360), (-355.35, 347.2), (-340, 349.7), (-293.6, 347.2), (-290.2, 351.9), (-291.9, 358.7)):
    stand('lamp1', x, z)
for x, z in ((-297.1, 346.9), (-331.75, 340.3), (-301.3, 363.2), (-323.35, 326.2)):
    stand('litter', x, z, -.97, -.23)
stand('bench', -294.9, 346.1, -.97, -.23); stand('bench', -298.75, 358, -.97, -.23)
stand('signal', -301.35, 364.1, -.23, .97); stand('signal', -338.35, 352.95, .72, .69); stand('signal', -327.78, 323.82, .39, -.92)
for x, z in ((-296.4, 352.4), (-332.8, 338.5), (-331.6, 334)):
    stand('pilona', x, z)
stand('meter', -331.3, 341.2, .8, -.6); stand('recycling', -341.1, 312.05, -.39, .92)
# umbrellas from their tips in four panoramas; tables from the orthophoto, those of the south have pale chairs
SHADES = [(-292.4, 349.6), (-291.6, 347.1), (-289.8, 351.2), (-288.7, 361), (-292.6, 360.7), (-295, 359.3)]
TABLES = [(-293, 346.1), (-292.9, 348.1), (-289.6, 349), (-294.6, 349.6), (-291.5, 350.9), (-288.75, 352.4), (-290.5, 344.9), (-293.1, 343.6)], [(-295.6, 357.8), (-293.25, 359.1), (-290.75, 359.9), (-295.9, 361), (-293.75, 361.9), (-291.7, 362.2), (-289.6, 362.1)]
for kind, spots in zip(('darktable', 'steeltable'), TABLES):
    for i, (x, z) in enumerate(spots):
        things.append([kind, x, z, round(.2 + .12 * (i * 7 % 4), 2)])
grow = lambda k, x, z, h, low, w, lean=(0, 0), full=.9: {'k': k, 'at': [x, z], 'h': h, 'low': low, 'w': w, 'full': full, 'lean': list(lean)}
trees = [grow('pagoda', -337.5, 340.1, 9, 3, 8.2, (-1.9, .2), 1), grow('pagoda', -334.75, 341.8, 9.6, 3.2, 8.2, (1, .6), 1), grow('pagoda', -338.3, 344.6, 10.6, 3.2, 9.4, (-1, .4), 1),
         grow('magnolia', -355.55, 333, 7.6, 3.2, 4.4, (.6, .5)), grow('magnolia', -354.85, 331.75, 8.2, 3.1, 5, (1.4, -.2)),
         *[grow('kurrajong', x, z, h, 2.5, w + .5, full=1) for (x, z), h, w in zip(PITS, (7.4, 7.8, 6.2, 7, 7.6), (3.2, 3.4, 2.6, 3, 3.3))]]
bare = [[[-372, 300], [-372, 372], [-363, 392], [-296, 392], [-278, 378], [-278, 340], [-290, 325], [-316, 319], [-352, 300]]]        # what the aerial survey took for trees on roofs and terraces

plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]
SITE |= {'church': church_steps, 'stairs': stair_steps, 'platform': platform_steps, 'ramp': rings(RAMP)[0], 'bed': rings(BED)[0], 'stones': STONES, 'rubble': RUBBLE, 'cheek': CHEEK, 'face': FACE, 'low': LOW, 'fence': FENCE, 'plot': BORDER, 'retain': [[round(v, 3) for v in p] for p in LineString(BORDER).offset_curve(.12).coords], 'separators': SEPARATORS, 'island': [[round(v, 3) for v in q] for q in island.exterior.coords[:-1]], 'ledges': LEDGES, 'shades': SHADES}
plan.write('public/city/prim.json', R, ends, beside=[solid.intersection(outline.buffer(1.5)), solid, unio.intersection(outline.buffer(1.5)), caputxins.intersection(outline.buffer(1.5))], sunk=SUNK, fine=.55, grain=1, dips=dips, trees=trees, things=things, bare=bare,
           drop=['bollard', 'bin', 'recycling', 'signal', 'lamp', 'stop', 'table', 'bench', 'tap'], site=SITE)
high.tofile('public/city/prim.bin'); base.tofile('public/city/prim_base.bin'); deep.tofile('public/city/prim_plot.bin')
print('prim.bin', high.shape, high.min() / 100, high.max() / 100)
