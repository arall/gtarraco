"""The ground of Placa de la Font and the streets round it, as read off the top views of ground_views.py (docs/ground.md).

Metres on the axes FONT, SANT_DOMENEC, SALINES, ARCS, PALMA, SANT_FRUCTUOS, FONT_FOOT, CUIRATERIES_W and TRINQUET of ground_views.py.
Writes public/city/ground/font.json. What stands on it is in src/landmarks/font.js; the ways down to the car park are holes in the outline.
Seen from above: the square down to s 45, its foot from s 128, the mouth of Palma, all the streets. Between them the car did not drive: courses,
gutters and tree pits go on as at both ends (their places from the orthophoto and the plan of trees). Guessed: the alley beside the town hall.
"""
import math

import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses

FONT = Street((2.0, -105.5), (124.0, -27.0))
DOMENEC = Street((12.5, -129.0), (106.0, -90.0))
FOOT = Street((143.5, -63.1), (101.4, 11.3))
FRUCTUOS = Street((18.4, -70.3), (0.6, -40.9))
PALMA = Street((96.5, -92.9), (87.0, -71.9))
SALINES = Street((-29.9, -142.6), (12.5, -129.0))
ARCS = Street((12.5, -129.0), (25.7, -155.7))
CUIR = Street((133.0, -33.0), (178.0, -5.0))
TRINQUET = Street((119.1, -11.8), (162.0, 14.8))
QUARTER = math.pi / 2
TOP, LOW = .15, .04

along = lambda pts, s: float(np.interp(s, *np.array(pts).T))
def strip(street, left, right, s0, s1):
    cut = sorted({s0, s1, *[s for s, _ in left + right if s0 < s < s1]})
    return street.poly([(s, along(left, s)) for s in cut] + [(s, along(right, s)) for s in reversed(cut)])

# ---------------------------------------------------------------- the open space between the houses
# The ways down: stairs, air shaft, both ramps [s0, t0, s1, t1]; src/landmarks/font.js has the same numbers.
HOLES = [(23.3, -8.95, 27.55, -7.1), (104.4, -8.6, 108.9, -7.35), (118.7, -11.55, 136.4, -8.3), (118.7, 8.25, 137.4, 11.75)]
built = houses()
reach = unary_union([FONT.rect(-4, -29, 8.5, 17), FONT.rect(-6, 16, 11, 33.2), FONT.rect(-6, -17, 151.5, 18), DOMENEC.rect(-9, -7, 98.5, 7), SALINES.rect(1, -7, 46, 7), ARCS.rect(-2, -6, 24.5, 6),
                     PALMA.rect(-3, -4, 24, 4), FRUCTUOS.rect(-3, -3.5, 33, 3.5), FOOT.rect(1, -9, 84, 7), CUIR.rect(-1, -7, 52, 8), TRINQUET.rect(-1, -4, 49, 5)])
walk = unary_union([FONT.rect(6, -1, 140, 1), DOMENEC.rect(0, -.3, 97, .3), SALINES.rect(2, -.3, 44, .3), ARCS.rect(0, -.3, 24, .3), PALMA.rect(-2, -.3, 23, .3), FRUCTUOS.rect(-2, -.3, 32, .3), FOOT.rect(2, -1, 83, 0), CUIR.rect(4, .5, 51, 1.5), TRINQUET.rect(1, .5, 48, 1)])
free = reach.difference(built)
free = unary_union([p for p in getattr(free, 'geoms', [free]) if p.intersects(walk)])
# It runs on under the fronts, whose doors stand back.
outline = free.buffer(.7, join_style='mitre').intersection(reach).buffer(0)
holes = [FONT.rect(*h) for h in HOLES]
outline = outline.difference(unary_union(holes))
plan = Plan(outline)
# Sant Domenec and the road at its foot go on in ferrers_ground.py: no end there
ends = [SALINES.end(1, 0, 1, 0, 7), ARCS.end(24.5, 0, -1, 0, 6), CUIR.end(52, 0, -1, 0, 8), TRINQUET.end(49, 0, -1, 0, 5)]

# ---------------------------------------------------------------- the square: sandy slabs in courses across it
plan.lay('sandy', outline, TOP, FONT, (0, 0))
for street, shape in ((DOMENEC, DOMENEC.rect(-9, -7, 100, 7).difference(FONT.rect(-4, -23.2, 7.8, 17))), (SALINES, SALINES.rect(1, -7, 34, 7)), (ARCS, ARCS.rect(3.5, -6, 24.5, 6)), (PALMA, PALMA.rect(3.05, -4, 21.5, 4))):
    plan.lay('sandy', shape.difference(FONT.rect(8, -16, 151, 17)), TOP, street, (0, 0), 0 if street is PALMA else QUARTER)
# the gutter of Domenec where the square opens
for s in np.arange(-1.1, 7.5, .74):
    plan.iron('drain', FONT, [(s, -23.15, .7, .24)], TOP)
# slits along both rows of trees, frames of courses turned round between the pits
PITS = [45.4 + 5.55 * k for k in range(11)]
for side, slit, edge, last in ((-1, -9.72, -6.6, 112), (1, 10.35, 6.6, 79)):
    band = FONT.rect(39.4, slit, 107.4, edge + side * 1.0)
    plan.lay('sandy', band, TOP, FONT, (39.4, slit), QUARTER)
    plan.lay('sandy', FONT.poly([(39.4, slit), (41.9, edge + side), (39.4, edge + side)]), TOP, FONT, (39.4, 0))
    for s in np.arange(39.5, last, 1.0):
        plan.iron('drain', FONT, [(s + .5, slit, .98, .11)], TOP)
    for s in PITS:
        m = side * 8.62
        plan.lay('band', FONT.rect(s - .72, m - 1.05, s + .72, m + 1.05), TOP, FONT, (s, m), QUARTER)
        plan.lay('earth', FONT.shape(Point(s + .05, m + side * .15).buffer(.34, quad_segs=5)), TOP - .02, FONT)
# drains, covers and grids between the town hall and the trees
plan.iron('drain', FONT, [(11.4, 12.75, 2.1, .52), (16.8, 12.6, 2.6, .5)], TOP)
plan.lay('drain', FONT.rect(29.75, -10.1, 31, -6.5), TOP, FONT, (30.4, -8.3))
plan.iron('lid', FONT, [(4.5, .85, .36), (8.3, -12.35, .33), (39.5, -13.1, .34), (45.05, 14.4, .33), (10, 14.55, .36), (139.6, 14.2, .37), (90, -13.4, .34), (90.1, -16.2, .32)], TOP)
plan.iron('cover', FONT, [(3.1, -4.05, .75, .45), (3.8, 6.2, .42), (7.45, 9, 1, .85), (8.8, 12, 1.25, .9), (8.55, 15.15, .55), (13.4, 12.75, .1), (38.25, 10.55, .68, .4), (38.8, 10.2, .38), (26.3, -15.2, .42), (36.2, -15.25, .4), (36.85, -14.2, .42), (38.3, -14.2, .3, .2),
                               (31, 15.2, .32), (29.4, 15.9, .4), (39.3, 16.1, .38), (89.4, -11.4, .95, .5), (89.9, -8.8, .3), (143.3, 1, .5), (138.6, 14.3, .72, .75), (140.3, 14.6, .32, .22), (143.2, 13.9, .42), (138.5, -14.6, .45), (139.8, -14.5, .4), (125.6, 13.3, 1.15, .6), (133.3, -14, .55, .3),
                               (45.6, 6.85, .28), (45.6, -6.4, .28)], TOP)
# slabs of tar and iron before the town hall
plan.lay('plate', FONT.rect(15.5, 9.2, 18.3, 11.1), TOP, FONT, (15.5, 9.2))
plan.lay('sheet', FONT.rect(10.1, 12.5, 12.1, 13.05), TOP, FONT, (11.1, 12.8))
# pale concrete before both ways down
for h in HOLES[2:]:
    plan.lay('concrete', FONT.rect(h[2], h[1] + .28, h[2] + .55, h[3] - .28), TOP, FONT, (h[2], h[1]))

# ---------------------------------------------------------------- Sant Fructuos: small dark setts; Trinquet and Cuirateries: brick-sized ones
plan.lay('setts', FRUCTUOS.rect(-.4, -4, 33, 4).difference(FONT.rect(20, -10, 40, 16.35)), TOP, FRUCTUOS)
plan.iron('lid', FRUCTUOS, [(13.6, .05, .32)], TOP)
plan.iron('drain', FRUCTUOS, [(12.9, .05, .45, .28)], TOP)

# ---------------------------------------------------------------- the road across the foot
WEST = [(1, -2.45), (10, -3.2), (20, -4.25), (26.5, -4.7)]
WEST2, WEST3 = [(36.4, -4.6), (45, -4.35), (54, -4.3)], [(61, -4.05), (72, -3.55), (84, -3.05)]
EAST = [(1, 1.85), (10, 1.15), (20, .55), (25.2, .3), (57, .42), (70, 1.15), (84, 1.7)]
road = strip(FOOT, [*WEST, *WEST2, *WEST3], EAST, 1, 84)
cuir_road = strip(CUIR, [(2, -1.25), (30, -.8), (52, -.42)], [(2, 2.9), (30, 3.6), (52, 3.98)], 3.2, 52)
mouth_c = FOOT.poly([(28, -4.65), (30.5, -5.4), (31.2, -7.5), (33.1, -7.5), (34, -5.9), (36.4, -4.6)])
mouth_t = FOOT.poly([(54, -4.3), (55.4, -5), (55.8, -8), (60.2, -8), (60.3, -5), (61, -4.05)])
tarred = unary_union([road, mouth_c, mouth_t])
sides = FOOT.rect(1, -9, 84, 7).difference(FONT.rect(-10, -16.1, 143.9, 17.2)).difference(tarred)
plan.lay('plate', unary_union([sides.intersection(FOOT.rect(1, -9, 27, 7)), sides.intersection(FOOT.rect(57, -9, 84, 7))]), TOP, FOOT)
plan.lay('brick', sides.intersection(FOOT.rect(27, -9, 60.2, 0)), TOP, FOOT)
for s in (2.1, 7, 11.9, 16.9, 21.9, 27.1):
    plan.lay('band', FOOT.rect(s - .1, -9, s + .1, -2).difference(tarred), TOP, FOOT, (s, 0), QUARTER)
for s in (2.7, 7.6, 12.5, 17.4, 24.8):
    plan.lay('band', FOOT.rect(s - .1, 0, s + .1, 5).difference(tarred).intersection(sides), TOP, FOOT, (s, 0), QUARTER)
for k in range(10):
    s = 60.9 + k * 2.9
    if s < 84:
        plan.lay('band', FOOT.rect(s - .1, -9, s + .1, -2.6).difference(tarred), TOP, FOOT, (s, 0), QUARTER)
        plan.lay('band', FOOT.rect(s - .5, .3, s - .3, 5).difference(tarred), TOP, FOOT, (s - .4, 0), QUARTER)
plan.lay('road', tarred, LOW, FOOT)
upper = strip(FOOT, WEST, EAST, 1, 25.4)
plan.lay('setts', upper, LOW, FOOT)
plan.lay('band', strip(FOOT, [(s, t + 1.95) for s, t in WEST], [(s, t + 2.13) for s, t in WEST], 1, 25.4), LOW, FOOT)
for s in (5, 9.8, 14.6, 19.6, 24.4):
    plan.lay('band', strip(FOOT, WEST, EAST, s - .1, s + .1), LOW, FOOT, (s, 0), QUARTER)
plan.lay('drain', FONT.rect(143.9, -14.8, 144.3, -10), LOW, FONT, (144.1, -12))
m = Marks()
m.line('white', 34.2, -2.5, 57.3, -1.55, .12)
m.line('white', 61, -1.5, 83.5, -.65, .12)
for k in range(4):
    m.line('white', 56.4 + k * 1.02, -6.9, 56.4 + k * 1.02, -4.4, .5)
m.line('white', 59.4, -4.2, 59.4, -1.7, .4, .55, .4)
m.line('white', 34.3, -4.4, 34.3, -2.7, .4, .75, .45)
for a, b in (((60.9, -2.9), (64, -2.5)), ((64, -2.5), (60.9, -3.3)), ((60.9, -3.3), (60.9, -2.9)), ((35.6, -3.1), (38.6, -3.8)), ((38.6, -3.8), (35.6, -4.4)), ((35.6, -4.4), (35.6, -3.1))):
    m.line('white', *a, *b, .16)
for s, t in ((43.9, -3.35), (53.4, -3.1), (74.2, -2.2), (84, -1.8)):
    m.add('blue', LineString([(s - .45, t), (s + .45, t)]).buffer(.3, cap_style='flat'))
m.lay(plan, FOOT, tarred.difference(upper), ['white', 'blue'])
plan.iron('cover', FOOT, [(31.6, -2.45, .62), (5.2, -.6, .4), (8.1, -4.55, .42), (4.5, -3.65, .3), (12.3, -4.5, .36), (55.2, 2.1, .36)], TOP)
walks = outline.difference(tarred)
plan.edges(sides.intersection(outline), tarred, 'lime', TOP, .24)
# flush stones where the square meets the road
plan.lay('band', strip(FOOT, [(s, t - .02) for s, t in EAST], [(s, t + .26) for s, t in EAST], 25.4, 56.8), TOP, FOOT, (25.4, .4))
plan.kerb('lime', FOOT, [(56.8, .42), (25.4, .3)][::-1], TOP, .24)

# ---------------------------------------------------------------- Cuirateries, west: brick-sized setts, kerbs and a row of stone; Trinquet from wall to wall
plan.lay('brick', CUIR.rect(3, -7, 52, 8).difference(FOOT.rect(20, -6.4, 45, 7)), TOP, CUIR)
plan.lay('brick', cuir_road.difference(tarred), LOW + .04, CUIR, (0, 0), QUARTER)
plan.kerb('lime', CUIR, [(52, -.42), (30, -.8), (4.4, -1.2)], TOP, .28)
plan.kerb('lime', CUIR, [(4.4, 2.96), (30, 3.6), (52, 3.98)], TOP, .28)
plan.iron('cover', CUIR, [(23.2, -1.85, 1.05, .62), (13, -2.1, .42), (24.9, -2.7, .3), (17.6, 4.55, .3), (10.2, 4.3, .3), (34.1, 4.7, .4), (51.6, -1.7, .32)], TOP)
plan.lay('brick', TRINQUET.rect(-1, -4, 49, 5).difference(FOOT.rect(40, -8, 70, 7)), TOP, TRINQUET, (0, 0), QUARTER)
plan.iron('drain', TRINQUET, [(5.4, .4, .62, .26)], TOP)

# ---------------------------------------------------------------- iron in the streets
plan.iron('drain', DOMENEC, [(27.7, 3.3, .68, .3), (42.9, 3, .7, .3)], TOP)
plan.iron('cover', DOMENEC, [(-.4, -2.05, .85), (11.1, -.5, .8), (22.4, 1.3, .3), (47, 2.9, .5), (52.6, -.3, .25), (64.5, -.6, .25), (75.2, .6, .3), (14.7, 1.7, .3)], TOP)
plan.iron('drain', SALINES, [(20.3, -3.45, .9, .3), (27.3, -2.45, .65, .3), (34.3, -1.4, .68, .3)], TOP)
plan.iron('lid', SALINES, [(43.9, -1.2, .33)], TOP)
plan.iron('lid', ARCS, [(20.5, .4, .3)], TOP)
for t in np.arange(-1.85, 2.2, .74):
    plan.iron('drain', PALMA, [(3.02, t, .16, .72)], TOP)
plan.iron('lid', PALMA, [(15.75, .42, .36)], TOP)

# ---------------------------------------------------------------- what the survey of trees and furniture had here, set right
TREES = [(s, side * 8.75) for side in (-1, 1) for s in PITS if not (side < 0 and s > 101.5)]
trees = [{'k': 'tamarisk', 'at': [round(float(v), 2) for v in FONT.at(s + .05, t)], 'h': round(5.6 + 1.5 * ((i * 7) % 5) / 4, 2), 'low': 2.5, 'w': round(4.6 + 1.1 * ((i * 3) % 4) / 3, 2), 'full': .7,
          'lean': [round(.35 * math.sin(i * 2.3), 2), round(.35 * math.cos(i * 1.7), 2)]} for i, (s, t) in enumerate(TREES)]
def put(kind, s, t, turn=0.):
    """turn 0: its front looks to the right hand of the square (+t)."""
    x, z = FONT.at(s, t)
    return [kind, round(float(x), 2), round(float(z), 2), round(-FONT.angle + turn, 4)]
things = []
for s, t in ((36.2, -11.9), (33.6, -11.4), (41.2, -11.3), (75, -7), (77, -7), (80.4, -7), (82.4, -7), (86, -7), (88, -7), (53.2, 6), (55, 9.6), (59, 6.2), (61, 9.4), (64.6, 5.4), (65.6, 9.6), (81.2, 7), (83, 10.4), (86.6, 7), (88.6, 10.6), (97.2, 7), (99.2, 10.5), (102.8, 7), (104.8, 10.5), (108.4, 7), (110, 10.3), (113, 7), (115, 10.4),
             (120.5, -5.4), (125.5, -4.6), (128.5, -4.6), (123.5, 6), (126, 6)):
    things.append([*put('table', s, t, s * 1.7), 0])      # the last: no parasol, an awning stands over it
plan.write('public/city/ground/font.json', FONT, ends, beside=[*holes, FOOT.rect(83.9, -9, 87, 7), FRUCTUOS.rect(32.9, -4, 36, 4)],     # Rambla Vella goes on without a seam
           sunk=TOP, fine=0, vales=[], trees=trees,
           drop=['bench', 'bin', 'bollard', 'table', 'lamp', 'tap', 'recycling'], things=things)
