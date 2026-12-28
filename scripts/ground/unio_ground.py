"""The ground of Carrer Unió from the Rambla Nova to its two ends at Plaça del General Prim, with the mouths of the streets it crosses.

Metres on the axes A, B, C (down the street), E (its west branch, to Carrer Rebolledo) and F (the east one) and on one for every cross street below. Writes
public/city/ground/unio.json; run rambla_ground.py first: this goes on from its edge without an end. Levels: ground of the LiDAR (street_levels.py).
Measured in the panoramas (0.1 to 0.2 m): kerbs, paint, covers, drains, the bands of pale stone, posts, island. Guessed: kerbs, covers and paint under parked cars and
containers, posts hidden by people (they stand every 2.27 m), the slabs of Armanyà beyond s 9, dropped kerbs beside parked cars. No trees stand in the street: what the aerial
survey took for trees are balconies, lamps and signs. The lamps with three globes hang on the houses and belong to their fronts: A 23.9 and 52.9,
B 13.9 and 46.5, C 42 on the left, A 4.3 and 40.9, B 5 and 31.8, C 25 on the right, 5.5 m high. Traffic signs on posts and parking
meters are not built. What stands on the island (dragon trees, shrubs, boards, box) is in src/landmarks/unio.js.
"""
import json
import math

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons, rings, smooth

A, B, C = Street((-175.2, 116.3), (-210.2, 170.7)), Street((-213.1, 174.7), (-250.8, 227.6)), Street((-254.5, 232.4), (-282.3, 278.4))
E, F = Street((-284.8, 282.2), (-317.1, 330.4)), Street((-290.4, 300.1), (-299, 333.9))
ARMANYA, GONZALEZ, REDING = Street((-209, 175.2), (-187.3, 187.6)), Street((-212, 173.3), (-237.6, 157.7)), Street((-254.4, 228), (-278.8, 210.4))
ICART, ARDENYA, CERVANTES = Street((-251.5, 229.5), (-221.9, 250.7)), Street((-280.5, 279.2), (-257.4, 292.4)), Street((-281.7, 277.3), (-307.8, 262.7))
MOUTHS = ARMANYA, GONZALEZ, REDING, ICART, ARDENYA, CERVANTES
TOP, SUNK, QUARTER, FAR = .14, .12, math.pi / 2, 18        # as in rambla.json; FAR: how deep the cross streets are built
on = lambda street, *p: [street.at(*q) for q in p]
soft = lambda pts: smooth(pts, 2)

# ---------------------------------------------------------------- the open space between the houses
done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(open('public/city/ground/rambla.json'))['outline']])
EDGE = [E.at(51.1, 9), (-318.8, 322), (-317.5, 327), (-314, 332.5), (-311, 336), (-305.3, 341.5)]        # here prim_ground.py goes on: no end
before = Polygon([*EDGE, E.at(30, -40), A.at(-10, -40), A.at(-10, 40), E.at(30, 40), E.at(30, 9)])
reach = unary_union([A.rect(4, -7, 72, 8), B.rect(-3, -7, 73, 8), C.rect(-3, -9, 60, 10), E.rect(-4, -12, 62, 10), F.rect(-22, -9, 36, 9), F.rect(34, -7.3, 60, 12), *[m.rect(-2, -7, FAR, 7) for m in MOUTHS]]).intersection(before)
# number 37 and the wall with a gate before an empty plot: the plan has no front there
reach = reach.difference(unary_union([C.rect(36, 7.9, 42.3, 14), E.rect(15.6, 7.2, 27.2, 14)]))
walk = unary_union([A.rect(6, -1, 68, 2), B.rect(0, -1, 70, 2), C.rect(0, -1, 56, 2), E.rect(0, -1, 55, 1), F.rect(-15, -1, 40, 1), *[m.rect(0, -1, FAR - 1, .5) for m in MOUTHS]])
free = unary_union([p for p in polygons(reach.difference(houses()).difference(done)) if p.intersects(walk)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(done).buffer(0)
outline = max(polygons(outline), key=lambda p: p.area)
plan = Plan(outline)
# pons_ground.py continues the pavements of Armanyà and Pons d'Icart.
ends = [m.end(FAR, 0, -1, 0, 6) for m in (REDING, ARDENYA)]
# The continuation reads this outline, so use its entrance strip here.
continuation = CERVANTES.rect(FAR - .1, -4, FAR + 1, 4)

# ---------------------------------------------------------------- pavements: the kerb lines down the street, round into the streets it crosses
A_L = [(4, -2.7), (20, -2.72), (35, -2.72), (50, -2.62), (60, -2.52), (66, -2.45)]
A_R = [(4, 3.6), (8, 3.72), (20, 3.85), (30, 3.97), (45, 4), (62, 4.05), (67, 4.1)]
B_L = [(1.5, -2.55), (20, -2.65), (32, -2.8), (60, -2.95), (62.5, -2.96)]
B_R = [(1, 4.1), (11, 4.08), (44, 4.06), (60, 4), (66, 3.85)]
C_L = [(1.2, -3.65), (10, -4), (20, -4.2), (30, -4.35), (43, -4.65), (47.5, -4.72)]
C_R = [(-2.5, 3.6), (1.5, 3.75), (5, 3.85), (20, 4.2), (30, 4.4), (40, 4.6), (47.5, 4.72)]
E_R = [(2, 4.75), (10, 4.36), (20, 4.13), (37, 3.72), (46, 3.45)]
F_L = [(-7, -5.4), (0, -4.4), (7, -4.15), (17, -3.95), (60, -3.95)]
near = lambda edge, s: float(np.interp(s, *np.array(edge).T))
blocks = [
    Polygon([*on(A, *A_L), *on(B, *B_L), *soft([B.at(62.5, -2.96), B.at(64.2, -3), ICART.at(2.9, -2.2), ICART.at(4.4, -1.75)]), ICART.at(30, -1.75), ICART.at(30, -12), B.at(40, -30), A.at(4, -30)]),
    Polygon([ICART.at(30, 2.45), *soft([ICART.at(5.5, 2.45), ICART.at(3.6, 2.5), C.at(-.6, -4.1), C.at(1.2, -3.65)]), *on(C, *C_L[1:]), *soft([C.at(47.5, -4.72), C.at(49.4, -4.9), ARDENYA.at(3.9, -3.9), ARDENYA.at(5.2, -3.6)]), ARDENYA.at(30, -3.6), C.at(25, -30)]),
    Polygon([ARDENYA.at(30, .83), *soft([ARDENYA.at(7, .83), ARDENYA.at(5, 1), ARDENYA.at(4.1, 1.9), C.at(56.8, -6.05)]), E.at(1.9, -6.87), *on(F, *F_L), F.at(60, -30)]),
    Polygon([*on(A, *A_R), *on(B, *B_R), *on(C, *C_R), *soft([C.at(47.5, 4.72), C.at(49.4, 4.85), CERVANTES.at(5, 2.5), CERVANTES.at(6.6, 1.95)]), CERVANTES.at(30, 1.95), C.at(20, 40), B.at(30, 40), A.at(4, 40)]),
    Polygon([CERVANTES.at(30, -1.93), *soft([CERVANTES.at(7.5, -1.93), CERVANTES.at(5.6, -2.1), C.at(55.6, 5.1), C.at(57.2, 5)]), *on(E, *E_R), *soft(on(E, (46, 3.45), (48.6, 3.2), (50.3, 3.4), (51, 5), (51.1, 7))), E.at(51.1, 30)]),
]
ramp = C.rect(34.8, 2.45, 43.7, 5)        # platform of concrete at the bus stop
island = Polygon([*soft([E.at(29, -4.18), E.at(28.05, -4.35), E.at(28.05, -5.2), E.at(29.3, -5.6)]), F.at(14, 3.9), F.at(23.6, 3.95), *soft([F.at(24.8, 3.95), F.at(26.8, 4.3), F.at(27.5, 6.2), E.at(47, -6.6), E.at(45.6, -4.6), E.at(43.4, -4.42)]), E.at(37, -4.35), E.at(31, -4.17)]).buffer(0)
bed = island.intersection(E.poly([(30.6, 0), (42.9, 0), (42.7, -4.4), (41.3, -9.8), (41.3, -14), (30.6, -14)]))
side = unary_union([*[b.buffer(0) for b in blocks], ramp]).intersection(outline)
paved = island.difference(bed.buffer(.002))
road = outline.difference(side).difference(island)

# ---------------------------------------------------------------- surfaces
plan.lay('road', road, 0, A)
LEG = {A: A.rect(3, -9, 69.4, 12), B: unary_union([B.rect(-1, -9, 67.6, 12)]), C: C.rect(-4.2, -11, 58, 13), E: E.rect(-.6, 0, 62, 13), F: unary_union([F.rect(-20, -13, 62, 3), E.rect(-.6, -14, 12, -2)])}
for street, area in LEG.items():
    plan.lay('flower', side.intersection(area), TOP, street)
for m, (a, l, r, z) in {ARMANYA: (.6, -1.9, 1.5, 9), GONZALEZ: (4.4, -1.95, 1.8, 7), REDING: (2.1, -1.45, 1.4, 9)}.items():        # streets without kerbs: grey blocks between two walks
    plan.lay('flower', side.intersection(m.rect(z - 4.5, -7, FAR + 3, 7)), TOP, m)
    plan.lay('brick', side.intersection(m.rect(a, l, FAR + 3, r)), TOP, m)
plan.lay('slab', side.intersection(ARMANYA.rect(1.2, 1.5, FAR + 3, 4)), TOP, ARMANYA)
plan.lay('brick', side.intersection(A.rect(54, -7, 67, 0)), TOP, A)        # small blocks before the corner house
for m in (ICART, ARDENYA, CERVANTES):
    plan.lay('flower', side.intersection(m.rect(5.5, -7, FAR + 3, 7)), TOP, m)
plan.lay('brick', side.intersection(ARDENYA.rect(6.5, -7, FAR + 3, -2)), TOP, ARDENYA)
for street, first, n, lo, hi in ((A, 1.1 + 4.58, 12, -7, 9), (B, 1, 14, -7, 9), (C, 4.4, 10, -9, 9), (E, 3.9, 10, 0, 7), (F, -12.1, 13, -10, 0)):        # a band of pale stone every 4.6 m
    for k in range(n):
        s = first + (4.58 if street is A else 4.6) * k
        plan.lay('band', side.intersection(street.rect(s - .1, lo, s + .1, hi)), TOP, street, (s, 0), QUARTER)
plan.lay('band', side.intersection(E.rect(48.9, 3, 49.2, 10)), TOP, E, (49.05, 0), QUARTER)
plan.lay('concrete', ramp.intersection(side), TOP, C)
plan.lay('flower', paved, TOP, E)
plan.lay('concrete', paved.intersection(E.rect(27, -7, 31, -3)), TOP, E)
plan.lay('earth', bed, TOP + .01, E)

# ---------------------------------------------------------------- kerbs, dropped at the crossings and at the mouths of the streets without kerbs
plan.edges(side, road, 'lime', TOP, .25)
plan.edges(paved, road, 'lime', TOP, .22)
plan.edges(bed, road, 'redstone', TOP + .02, .3)
dip = lambda street, s, t, back, half, to=.03: [*street.at(s, t), *(street.n * back), half, 1.2, to]
dips = []
for street, left, right, spots in ((A, A_L, A_R, [(62.6, 1.6)]), (B, B_L, B_R, [(4, 2), (61.8, 1.4)]), (C, C_L, C_R, [(2.8, 1.5), (46.3, 1.5)])):
    for s, half in spots:
        dips += [dip(street, s, near(left, s), -1, half), dip(street, s, near(right, s), 1, half)]
dips += [dip(C, 58.6, -6.3, -1, 1.7), dip(E, .3, 4.85, 1, 1.7), dip(E, 44.4, 3.5, 1, 1.5), dip(F, 25.4, -3.95, -1, 1.5), dip(E, 44.4, -4.45, -1, 1), dip(F, 25.2, 3.97, 1, .8),
         dip(A, 68, 4.1, 1, 1.9), dip(A, 68.2, -2.5, -1, 1.8), dip(C, -3.9, 3.6, 1, 1.6),
         dip(ICART, 4.8, -1.75, -1, .5), dip(ICART, 4.9, 2.45, 1, .8), dip(ARDENYA, 6, -3.6, -1, .9), dip(ARDENYA, 6.4, .83, 1, 1), dip(CERVANTES, 6.8, -1.93, -1, 1), dip(CERVANTES, 7, 1.95, 1, 1)]

# ---------------------------------------------------------------- paint
def put(street, m, order=('white', 'blue', 'yellow', 'red')):
    m.lay(plan, street, road, list(order))
def chair(m, c, s, t, k=1.):
    """The sign of a place for the disabled, k metres wide."""
    ring = Point(s + .12 * k, t - .02 * k).buffer(.25 * k, quad_segs=6)
    m.add(c, unary_union([ring.difference(Point(s + .12 * k, t - .02 * k).buffer(.17 * k, quad_segs=6)), LineString([(s - .32 * k, t), (s, t), (s + .05 * k, t + .26 * k), (s + .34 * k, t + .3 * k)]).buffer(.05 * k), Point(s - .43 * k, t).buffer(.075 * k)]))

m = Marks()
m.line('blue', 5, 2.1, 32, 2.12, .1, 1, .95)
m.line('yellow', 32.3, 1.88, 57, 1.95, .16, .9, .36); m.line('blue', 33, 2.24, 57, 2.28, .1, 1, .95)
chair(m, 'blue', 36.2, 3)
m.line('white', 59.3, -2.4, 59.3, 2.3, .36); m.zebra(60.7, 64.6, -1.9, 6, 1.09)
put(A, m)
m = Marks()
m.zebra(1.4, 6.6, -1.9, 6, 1.1)
m.line('yellow', 7.6, 2.38, 57.6, 2.24, .12, .9, .4); m.line('yellow', 7.6, 2.4, 7.6, 3.9, .12); m.line('yellow', 57.6, 2.24, 57.6, 3.9, .12)
m.arrow(53.6, -.4, 0, 3.4)
m.line('white', 58.3, -2.75, 58.3, 2.1, .36); m.zebra(59.6, 64.6, -2.2, 6, 1.1)
put(B, m)
m = Marks()
m.zebra(0, 4.9, -2.6, 6, 1.09)
m.line('yellow', 5.1, -2.2, 23.1, -2.3, .13, .9, .36); m.line('yellow', 5.1, -2.2, 5.1, -3.6, .13); m.line('yellow', 23.1, -2.3, 23.1, -3.2, .13)
m.line('blue', 23.8, -2.3, 43, -2.75, .1, 1, .97); m.line('blue', 43, -2.75, 43, -4.4, .1)
m.line('yellow', 5.4, 1.98, 20.2, 2.1, .13, .9, .36); m.line('blue', 20.6, 2.1, 34.4, 2.35, .1, 1, .97); chair(m, 'blue', 29.7, 3.1)
m.arrow(36.6, -.05, 0, 2.6)
m.line('white', 42.9, -2.6, 42.9, 2.3, .38); m.zebra(44, 49, -3.6, 8, 1.08)
m.line('white', 54.9, -5, 54.9, 3.9, .34); m.zebra(56, 61, -5.4, 10, 1.04)
put(C, m)
m = Marks()
m.line('white', 3.6, -.95, 17.6, -2.85, .1, 2, 2)
m.add('white', Polygon([(19.1, -3.15), (28.3, -5.35), (28.3, -4.1)]))
m.line('white', 25.8, -1.25, 32, -1.32, .1, 2, 2.1); m.line('white', 34, -1.35, 41.2, -1.42, .1)
m.arrow(33.6, -2.9, 0, 4.7); m.arrow(33.9, .15, 5, 4.7)
m.line('white', 41.4, -4.1, 41.4, 1.7, .34); m.dots(43, -3.9, 43, 2.4, 1.05); m.dots(45.65, -4.1, 45.65, 2.3, 1.05)
m.line('yellow', 3.3, 2.55, 13, 2.45, .2, 1.05, .45); m.line('yellow', 13, 2.35, 13, 4.1, .14); m.zigzag('yellow', 3.3, 13, 1.95, 3.1, 4.3, .09)
m.line('blue', 13.3, 2.35, 42.4, 1.6, .1, 1, .97); m.line('blue', 13.3, 2.35, 13.3, 3.3, .1); m.line('blue', 42.4, 1.6, 42.4, 3.4, .1); chair(m, 'blue', 14.4, 3.45)
put(E, m)
m = Marks()
m.line('blue', -14.4, -4.6, -14.4, -6.3, .1); m.line('blue', -14.2, -4.55, -3.7, -2.55, .1, 1, .97); m.line('blue', -3.2, -2.5, 16.8, -2.38, .1, 1, .97)
m.arrow(15.5, .65, 0, 4.6)
m.line('white', 22.5, -2, 22.5, 3.75, .36); m.dots(24.1, -3.2, 24.1, 3.6, 1.1); m.dots(26.6, -3.1, 26.6, 3.7, 1.1)
for a, b, t in ((17.2, 23.25, -2.42), (26.9, 33.4, -1.98)):
    m.line('yellow', a, t, a, -3.75, .26); m.line('yellow', b, t, b, -3.75, .2); m.line('yellow', a, t, b, t, .24, 1.2, .55)
    chair(m, 'yellow', (a + b) / 2 - .2, -3.2, .75); m.add('yellow', box((a + b) / 2 - .65, -3.65, (a + b) / 2 + .3, -2.75).difference(box((a + b) / 2 - .6, -3.6, (a + b) / 2 + .25, -2.8)))
m.line('yellow', 33.9, -1.9, 50, -1.9, .22, 1, .95)
put(F, m)
m = Marks(); m.zebra(2.8, 5.7, -.5, 3, 1.08); m.line('white', 7.6, 1.28, FAR, 1.28, .16, .9, .72); put(ICART, m)
m = Marks(); m.zebra(4.2, 7.5, -2.45, 3, 1.2); m.arrow(14.5, -1.1, 180, 3.4); put(ARDENYA, m)
m = Marks(); m.zebra(4.9, 8.3, -1.5, 4, 1.02); m.line('white', 10.5, -1.75, 10.5, 1.75, .38)
m.add('white', Polygon([(11.6, 0), (13.6, -.62), (13.6, .62)]).difference(Polygon([(12.1, 0), (13.42, -.41), (13.42, .41)])))
m.line('white', 11.4, .95, FAR + .9, .95, .16, .9, .72); put(CERVANTES, m)

# ---------------------------------------------------------------- iron, and mends in the asphalt
for street, spots in ((A, [(21, -3.4, .4), (32.8, -4.15, .5), (53.5, -3.5, .4)]), (B, [(3.9, -3.2, .45), (22.4, -4.6, .3), (33.6, -3.4, .32), (52.8, -3.75, .35)]),
                      (C, [(11.9, -5.85, .3), (18.3, -5.4, .3), (23.5, -4.75, .3), (48.7, -5.75, .4), (48.7, -6.7, .4)]), (E, [(10.1, 6.6, .55), (45.8, 4.05, .55), (48, 5, .55), (44.6, -5.6, .55)]), (F, [(26.8, -4.6, .55), (27.1, -5.6, .3), (27.6, -5.6, .3), (32, -5.7, .35)]),
                      (ARMANYA, [(7, -.4, .5), (8.4, .5, .6), (9.4, -.3, .5)]), (GONZALEZ, [(7.6, .3, .4)])):
    plan.iron('cover', street, spots, TOP)
plan.iron('cover', B, [(57.8, -1.9, .42)], 0); plan.iron('cover', F, [(14.6, 3.2, .85)], 0)
plan.iron('lid', A, [(20.9, -1, .34)], 0); plan.iron('lid', C, [(52.5, -.6, .34)], 0); plan.iron('lid', REDING, [(5.4, 0, .33)], TOP); plan.iron('lid', E, [(49, 4.5, .33)], TOP)
for street, spots in ((A, [(65.5, -2.15, .9, .42), (65.6, 3.8, 1, .42)]), (B, [(-.2, -2.25, .95, .4), (.4, 3.8, 1, .4), (65.4, -3.2, .5, .5)]), (C, [(49.5, -4.45, .85, .4), (50.4, 4.75, .6, .5), (54.9, 4.6, .55, .5)]), (E, [(49.6, 2.75, .9, .42), (50.9, 3, .5, .5)]),
                      (REDING, [(.75, -1.25, .42, 1), (.75, 1.3, .42, 1)]), (GONZALEZ, [(3.2, -1.9, .42, .95), (3.2, 2.4, .42, 1.1)]), (ICART, [(2.7, 1.9, .5, .5)])):
    for q in spots:
        plan.lay('drain', street.rect(q[0] - q[2] / 2, q[1] - q[3] / 2, q[0] + q[2] / 2, q[1] + q[3] / 2).intersection(road), 0, street, q[:2])
plan.lay('patch', A.rect(20.5, -.8, 21.7, 1.9).difference(A.shape(Point(20.9, -1).buffer(.36))).intersection(road), 0, A)
plan.lay('patch', LineString([(-306.2, 321.6), (-316.2, 337.2)]).buffer(.16, cap_style='flat').intersection(road), 0, E)        # runs on over the square
plan.lay('patch', A.poly([(38.9, 1.75), (40.8, -.1), (42.6, .2), (42.6, 1.75)]), 0, A)
plan.lay('patch', B.poly([(32.6, -2.2), (33.4, -2.5), (38.6, .6), (38.2, 1.2)]), 0, B)

# ---------------------------------------------------------------- what stands on it
things = []
def put_on(kind, street, s, t, look=(0, 1)):
    """`look`: where its front looks, along the street and to its right hand."""
    (x, z), (u, v) = street.at(s, t), street.d * look[0] + street.n * look[1]
    things.append([kind, round(float(x), 2), round(float(z), 2), round(math.atan2(u, v), 4)])
for s in (5.8, 8.05, 10.25, 12.5, 14.75, 17, 19.25, 21.5, 23.75, 26.1, 28.3, 30.6, 32.9, 35.1, 37.3, 39.6, 42, 44.2, 46.6, 48.9, 51.5, 54.1, 56.6):
    put_on('bollard', A, s, near(A_L, s) - .55)
for s in (8.45, 10.6, 12.7, 14.8, 17.2, 19.75, 22.25, 24.6, 27.1, 29.2, 31.75, 34.1, 36.4, 38.6, 41, 43.1, 45.7, 47.8, 50.5, 52.8, 55.2):
    put_on('bollard', B, s, near(B_L, s) - .55)
for street, s, t in ((GONZALEZ, 6.3, -2.05), (GONZALEZ, 9.9, -2.05), (GONZALEZ, 9.5, 1.95), (REDING, 8.2, -1.7), (REDING, 10.5, -1.7), (REDING, 8.2, 1.65), (REDING, 10.8, 1.65), (ARMANYA, 8.1, -2)):
    put_on('bollard', street, s, t)
for street, s, t in ((A, 3.4, 2.75), (B, 38.4, 3.2), (C, 15.4, 3.15)):        # the first row begins on the ground of the Rambla
    put_on('recycling', street, s, t, (0, -1))
put_on('clothes', B, 33.1, 3.2, (0, -1))
put_on('bin', A, 60.4, -3.3); put_on('bin', F, 23.4, -4.6); put_on('bin', E, 50.3, 8.3, (1, 0))
put_on('stoppole', C, 41.7, 5.05, (-1, 0)); put_on('benchtube', C, 39.4, 5.15); put_on('bin', C, 42.5, 5.1)
put_on('hoop', REDING, 4.4, 1.7, (0, -1)); put_on('hoop', ARMANYA, 2, -2.2)
for street, s, t in ((E, 46.6, 4), (F, 27.2, -4.5), (E, 45.2, -5.1), (E, 44.6, -8.3)):
    put_on('signal', street, s, t, (-1, 0))

plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]        # lines that all but coincide confuse the cutting
plan.write('public/city/ground/unio.json', A, ends, beside=[done.intersection(outline.buffer(1.5)), continuation], sunk=SUNK, fine=0, dips=dips, trees=[], things=things,
           bare=[ring for p in [*polygons(outline), E.poly([(16, 7), (27, 6.6), (30.8, 36), (19.4, 36)])] for ring in rings(p)[:1]],        # in the empty plot a beam was taken for a tree
           drop=['bollard', 'bin', 'recycling', 'signal', 'lamp', 'stop', 'table', 'bench'])
