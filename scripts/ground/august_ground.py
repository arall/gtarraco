"""The ground of Carrer d'August from Comte de Rius to Pau Casals, with the mouths of the street at the school and of Pau Casals.

Metres on the axes A (down the street from Comte de Rius, t to the right hand), X (across at s 269.5) and C (Pau Casals) below. Writes public/city/ground/august.json;
run side_streets_ground.py first: this goes on from its edges in Comte de Rius, Sant Francesc and Assalt without an end. Levels: ground of the LiDAR (street_levels.py).
Measured in the panoramas (0.1 to 0.2 m): kerbs, paint, covers, surfaces, posts and trees near the car. Crowns: LiDAR. Between s 23 and 60 no car drove: slabs and
grey line carried on from s 58 to 68, orange trees from the LiDAR, tables from the map. Guessed: kerbs behind parked cars, the kerb behind the motorbikes in Pau
Casals, kind of the small trees there. Not built: lamps on the walls, traffic signs, parking meters, the playground beyond X 46.
The garden at s 312 to 358: only its ground and trees are here, fence and shrubs in src/landmarks/august.js. Its surfaces come from two panoramas and the orthophoto (0.5 m).
"""
import json
import math

import numpy as np
from shapely import affinity, set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons, rings, smooth

A, X, C = Street((-54, 66), (-345, -125.5)), Street((-293.4, -60.4), (-264.9, -103.9)), Street((-311.5, -139.4), (-375.2, -111.4))
X = Street(X.b, X.a) if (X.d @ A.n) < 0 else X        # down the slope of t: s here is t of A + 26
TOP, SUNK = .14, .12        # as in side_streets.json
on = lambda street, *p: [street.at(*q) for q in p]
soft = lambda pts: smooth(pts, 2)

# ---------------------------------------------------------------- the open space between the houses
done = unary_union([Polygon(p[0], p[1:]).buffer(0) for n in ('rambla', 'rambla_west', 'side_streets', 'yards') for p in json.load(open(laid_at(n)))['outline']])
fence = [*on(A, (312, -3.7), (336.5, -3.7)), *on(C, (33, -11.45), (58, -9.71))]
garden = Polygon([*fence, C.at(58, -40), A.at(312, -40)]).buffer(0)
RIM = [(324.6, -8.6), (322.8, -9.7), (321.2, -11), (318.6, -13.2), (317.6, -16), (317.7, -19), (318.8, -21.7), (321.3, -24), (324.5, -25.3)]
terrace = Polygon([*on(A, (322.6, -3.7), *RIM, (358, -25.3), (358, -3.7))]).intersection(garden).buffer(0)
way = Polygon(on(A, (311, -3.7), (322.6, -3.7), *RIM[:6], (311, -19))).intersection(garden).difference(houses().buffer(-.5))        # down to the sunk court
reach = unary_union([A.rect(19, -9, 66, 9), A.rect(85, -9, 155, 9), A.rect(174, -9, 341, 9), X.rect(8, -13, 47, 13), C.rect(8, -16, 58, 10)]).difference(garden)
walk = unary_union([A.rect(24, 0, 62, 4), A.rect(89, 0, 151, 4), A.rect(178, 0, 340, 3), X.rect(9, -2, 46, 2), C.rect(9, -5, 57, 1)])
free = unary_union([p for p in polygons(reach.difference(houses()).difference(done)) if p.intersects(walk)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(done).buffer(0)
outline = unary_union([p for p in polygons(outline) if p.intersects(walk) and p.area > 3])
garden = unary_union([terrace, way.difference(terrace)])
outline = unary_union([outline, garden.buffer(.01)])
plan = Plan(outline)
# casals_ground.py continues both mouths of C and clears the two seams.
ends = [X.end(47, 0, -1, 0, 9)]
# Ixart reads this outline; keep the shared strip independent of its JSON.
ixart = X.rect(7.5, -8.6, 8.1, 8.6)

# ---------------------------------------------------------------- pavements: the kerb line, then round behind the houses
L2 = [(84, -.67), (88.6, -.67), (110, -.52), (135, -.46), (151.8, -.32), (156, -.32)]
R2 = [(84, 5.54), (88.6, 5.54), (96, 5.75), (109, 5.75), (125, 5.6), (151.8, 5.59), (156, 5.59)]
L3 = [(174, -.55), (177.8, -.55), (182, -.86), (206, -1), (235, -1.3), (250, -1.42), (261, -1.55)]
R3 = [(174, 5.36), (177.8, 5.36), (212, 5.1), (224, 5.05), (245, 4.85), (260.5, 4.8)]
L4 = [(279.5, -1.42), (300, -1.72), (322, -1.95), (333, -2), (336.4, -2.1)]
R4 = [(278.5, 4.7), (300, 4.65), (320, 4.52), (326.6, 4.45)]
near = lambda edge, s: float(np.interp(s, *np.array(edge).T))
NE = [A.at(273.8, -24), *soft(on(A, (273.75, -5), (274, -3), (275.6, -1.75), (279.5, -1.42))), *on(A, *L4[1:]), *soft(on(A, (336.4, -2.1), (338.4, -2.4), (340, -3)) + on(C, (35.2, -7.9), (35.9, -8.6), (37.5, -8.7))), *soft(on(C, (39.8, -8.7), (40.9, -8), (41.6, -7), (43.6, -6.6))), *on(C, (62, -6.3))]
SE = [A.at(273.75, 24), *soft(on(A, (273.75, 9), (274.1, 6.4), (275.6, 4.9), (278.5, 4.7))), *on(A, *R4[1:]), *soft(on(A, (326.6, 4.45), (328.6, 4.7), (330.2, 6), (330.9, 8)) + on(C, (17.5, -8.7))), *on(C, (14, -8), (5, -7.1))]
blocks = [
    Polygon(on(A, *L2, (156, -20), (84, -20))), Polygon(on(A, *R2, (156, 20), (84, 20))),
    Polygon([*on(A, *L3), *soft(on(A, (261, -1.55), (263.4, -1.8), (264.9, -3), (265.4, -5))), *on(A, (265.4, -24), (174, -24))]),
    Polygon([*on(A, *R3), *soft(on(A, (260.5, 4.8), (263.2, 4.95), (264.9, 6.2), (265.4, 8.4))), *on(A, (265.4, 24), (174, 24))]),
    Polygon([*NE, C.at(62, -30), A.at(300, -40)]), Polygon([*SE, C.at(5, -30), A.at(300, 30)]),
    Polygon(on(C, (5, 2.5), (34, 2.55), (46, 2.75), (62, 3), (62, 24), (5, 24))),
]
side = unary_union([A.rect(19, -9, 66, 9), *[b.buffer(0) for b in blocks]]).intersection(outline).difference(garden)
road = outline.difference(side).difference(garden.buffer(.02))

# ---------------------------------------------------------------- surfaces
plan.lay('road', road, 0, A)
plan.lay('brick', side, TOP, A)
plan.lay('brick', side.intersection(X.rect(5, -12, 18, 12)), TOP, X)
plan.lay('brick', side.intersection(C.rect(5, 2, 62, 12)), TOP, C)
plan.lay('sandy', side.intersection(A.rect(19, -9, 66, 9)), TOP, A)
plan.lay('gutter', A.rect(19, .62, 66, .8), TOP, A, (0, .71))
for a, b in ((85, 155), (174, 262.5), (280.5, 333.6)):        # old tiles of 11 cm with a ring in each
    plan.lay('ring', side.intersection(A.rect(a, -9, b, 5.5 if a > 270 else 9)), TOP, A)
plan.lay('ring', side.intersection(A.rect(280.5, 3, 326, 9)), TOP, A)
plan.lay('redtile', side.intersection(A.poly([(333.6, -4.6), (336.4, -4.6), (335.1, -1.8), (333.6, -1.8)])), TOP, A)
plan.lay('redtile', side.intersection(A.poly([(337.9, -4.6), (340.6, -4.6), (341, -2.5), (338.7, -2.2)])), TOP, A)
plan.lay('redtile', side.intersection(A.poly([(327, 6.6), (329.4, 4.4), (330.2, 5.2), (327.9, 7.4)])), TOP, A)
for q in ((214.9, 5.05, 221.6, 5.5), (235, -2.95, 239.8, -1.6), (103.6, 5.8, 110.2, 6.2)):        # ways in for cars
    plan.lay('concrete', A.rect(*q).intersection(side), TOP, A)
plan.lay('gravel', garden.buffer(.03), TOP, A)
plan.lay('worn', way, TOP, A)
plan.lay('earth', way.intersection(A.poly([(311, -3), (321.2, -3), (321.2, -5.6), (317.6, -7.4), (315.4, -10), (314.4, -19), (311, -19)])), TOP, A)
plan.lay('lawn', terrace.intersection(unary_union([A.poly(soft([(321.6, -13), (324.5, -14.6), (332, -14.4), (333, -16.5), (339, -17.6), (342, -20), (343, -24.6), (322, -24.6), (319, -18), (321.6, -13)]))])), TOP + .02, A)
plan.lay('sage', terrace.intersection(A.poly([(322.6, -3), (324.6, -8.7), (322, -11), (322.4, -12.7), (326, -13.4), (330.6, -12.6), (332, -10.4), (331.9, -7.6), (330.6, -5.4), (330.6, -3)])), TOP, A)
plan.lay('concrete', A.shape(affinity.translate(affinity.scale(Point(0, 0).buffer(1, quad_segs=8), 1.45, 2.6), 334.8, -14.3)), TOP + .1, A)
plan.lay('earth', terrace.intersection(unary_union([Polygon(on(C, (33.5, -13.9), (33.5, -11.3), (58, -9.6), (58, -11.6), (38, -13)))])), TOP, A)
plan.lay('earth', side.intersection(A.shape(Point(339.3, -4).buffer(1.25))), TOP, A)

# ---------------------------------------------------------------- kerbs, dropped at the crossings and gates
plan.edges(side, road, 'lime', TOP, .27)
dip = lambda street, s, t, back, half, to=.03: [*street.at(s, t), *(street.n * back), half, 1.2, to]
along = lambda street, s, t, back, half, to=.03: [*street.at(s, t), *(street.d * back), half, 1.2, to]
dips = [dip(A, 213.2, near(L3, 213.2), -1, 1.9), dip(A, 212.6, near(R3, 212.6), 1, 1.5), dip(A, 218.3, near(R3, 218.3), 1, 3, .05), dip(A, 237.4, near(L3, 237.4), -1, 2, .05), dip(A, 107, near(R2, 107), 1, 2.7, .05),
        dip(A, 260.9, near(L3, 260.9), -1, 1.3), dip(A, 260.6, near(R3, 260.6), 1, 1.3), dip(A, 279, -1.45, -1, 1.2), dip(A, 278.3, 4.7, 1, 1.2), dip(A, 336, -2.08, -1, 1.5), along(A, 330, 5.8, -1, 1.5)]

# ---------------------------------------------------------------- paint
def put(street, m, order=('white', 'blue', 'yellow', 'red')):
    m.lay(plan, street, road, list(order))
m = Marks()
m.line('white', 89.6, .82, 129.6, .5, .2, 1.05, .95); m.line('white', 135, .44, 151, .36, .2, 1.05, .95)        # motorbikes
m.line('yellow', 130.4, -.25, 134.4, -.25, .12); m.line('yellow', 130.4, -.25, 130.4, .5, .12); m.line('yellow', 134.4, -.25, 134.4, .5, .12)
m.line('blue', 90, 3.95, 103, 4, .1, 1.3, 1.2); m.line('blue', 110.5, 4, 151, 3.6, .1, 1.3, 1.2)
m.line('yellow', 103.8, 5.6, 110, 5.6, .13)
m.arrow(146.6, 1.65, 0); m.arrow(148.2, 1.7, 90, 2.4)
m.line('white', 184.5, -.12, 209.5, -.2, .2, 1.05, .95); m.line('white', 216.6, -.25, 234, -.32, .2, 1.05, .95); m.line('white', 241, -.36, 259, -.45, .2, 1.05, .95)
sign = Polygon([(179.1, .35), (183.4, 1.6), (179.1, 2.85)])        # children
m.add('red', sign.difference(sign.buffer(-.13))); m.add('white', sign.buffer(-.13))
teeth = unary_union([Polygon([(201.1, t), (203.4, t - .47), (203.4, t + .47)]) for t in (.85, 1.85, 2.85)])
m.add('white', teeth); m.add('red', Polygon([(201.1, .3), (203.4, .3), (203.4, 3.4), (201.1, 3.4)]))
m.line('blue', 179, 3.35, 209.5, 3.2, .1, 1.3, 1.2); m.line('blue', 224.6, 3.02, 259, 2.85, .1, 1.3, 1.2)
m.zebra(211, 215.3, -.3, 6, 1.03)
m.line('yellow', 215.5, 4.92, 221.4, 4.9, .13)
m.line('blue', 221.7, 3.05, 221.7, 4.4, .1); m.line('blue', 221.7, 3.05, 224.6, 3.02, .1); m.add('blue', Point(223, 4).buffer(.42, quad_segs=6).difference(Point(223, 4).buffer(.27, quad_segs=6)))
m.arrow(254.3, .9, 0)
m.zebra(261, 265, -.85, 5, 1.22); m.zebra(275.3, 279.3, -1.05, 6, 1.02)
for t in (-.72, 2.9):
    m.line('white', 266.2, t, 274.6, t, .12, 1, .9)
m.line('yellow', 273.45, 7.7, 275.15, 4.75, .13)
m.line('white', 281, -.78, 322, -1.05, .16, .55, .55); m.line('blue', 280.5, 2.55, 325, 2.3, .1, 1.3, 1.2)
for a, b, t in ((333.8, 338.5, -1.4), (333.2, 338, -.4), (332.5, 337.4, .6), (331.7, 336.35, 1.65), (331, 335.55, 2.7), (327.3, 334.6, 3.75), (329.4, 333.9, 4.8), (330.9, 333.6, 5.85), (331.5, 332.9, 6.8)):
    m.line('white', a, t, b, t, .5)
m.line('white', 335, 5.9, 339.6, .85, .38)
put(A, m)
m = Marks()
m.line('blue', 11, -1.95, 22, -1.95, .1, 1.3, 1.1)
m.line('white', 9, 2.35, 22, 2.35, .2, 1.05, .95); m.line('white', 22, 2.35, 22, 3.9, .12)
for s in (11, 13, 15, 17):
    m.line('white', s, 2.45, s, 3.8, .1)
oval = LineString(smooth([(31.2, 4.6), (31.8, 2.9), (34.8, 2), (37.6, 2.7), (38.6, 3.95)], 2))        # the corner widened with paint
m.add('white', oval.buffer(.09, cap_style='flat'))
for a in (32.8, 34.6, 36.4):
    m.line('white', a, 3.9, a + 1, 2.6, .22)
m.line('white', 38.2, -2.4, 44.6, 3.5, .12); m.line('white', 38.9, -2.9, 45.4, 3.1, .12)
m.line('yellow', 39, 3.85, 45.5, 3.85, .13)
put(X, m)
m = Marks()
for a, b in (((13, .5), (17, .15)), ((18, .1), (23, .07)), ((24.6, .15), (36, .75)), ((37.3, .85), (45, 1.35)), ((46.3, 1.42), (57, 2.15))):
    m.line('blue', *a, *b, .1, 1, 1.4)
m.line('white', 35.5, -2.4, 56, -1.3, .1, 2, 2.2)
m.line('yellow', 9, -4.6, 18.6, -6.4, .12, .55, .5)
m.line('white', 35.6, -5.9, 40.5, -5.9, .12, 1, .7); m.line('yellow', 42.5, -6.25, 56, -6.1, .14)
m.limit(15.3, -1.35, 180)
m.text('white', 'STOP', 27.55, -8.22, .38, .9, .6, 183, .15)
put(C, m)

# ---------------------------------------------------------------- iron, and mends in the asphalt
plan.iron('cover', A, [(111.7, -.95, .35), (140.4, -1.6, .25), (142, -1.2, .3), (182.2, -1.4, .3), (192.9, -1.55, .4), (198, -1.5, .3), (200, -1.5, .3), (223.8, -1.8, .3), (228.9, -1.85, .25, .45), (230.1, -1.65, .32), (260.4, -2.1, .25),
                       (264, -3.4, .35), (276.8, 5.35, .32), (277, 6.6, .32), (306.2, -2.35, .3), (295, 5.1, .35), (332.2, -2.75, .25), (337.2, -2.8, .5), (61.6, 1.45, .3), (24.6, 1.8, .6), (47.5, 1.7, .6)], TOP)
plan.iron('drain', A, [(262.2, -1.25, .65, .22), (276.2, -1.3, .7, .3), (269.4, 1.3, .62, .36), (275.4, 4.02, .75, .6)], 0)
plan.iron('patch', A, [(146.7, .1, .75, .8), (286.3, .55, .9, 3.2), (295.4, -.5, .35, 1.7), (301.2, 1.1, .8, 1.5), (322, .6, 2.2, 1.9)], 0)
plan.iron('lid', C, [(43.4, -.6, .33)], 0)

# ---------------------------------------------------------------- trees: street, s, t, height, width of the crown
trees, things = [], []
def row(kind, street, spots, half=.42, low=.42, full=.9):
    for s, t, h, w in spots:
        n = len(trees)
        plan.lay('pit', street.rect(s - half, t - half, s + half, t + half).intersection(side), TOP - .03, street, (s, t))
        trees.append({'k': kind, 'at': [round(float(v), 2) for v in street.at(s, t)], 'h': h, 'low': round(h * low + .1 * (n % 3), 2), 'w': w, 'full': full, 'lean': [round(.22 * math.sin(n * 2.3), 2), round(.22 * math.cos(n * 1.7), 2)]})
row('orange', A, [(18.1, 4.5, 5.7, 3), (24.4, 4.5, 5.6, 2.8), (30.4, 4.5, 5.2, 2.7), (36.4, 4.45, 4.9, 2.7), (42.6, 4.5, 4.9, 2.6), (48.4, 4.5, 4.8, 2.8), (54.6, 4.5, 4.4, 2.6), (60.4, 4.5, 4.7, 2.7)], low=.45)
row('elm', X, [(11, -5, 10.3, 5), (16.4, -5, 9.6, 5), (21.4, -5.1, 9.1, 4.6), (33.3, -5.2, 11.3, 5.8), (38.7, -5.2, 10.2, 5), (44.3, -5.3, 9.5, 5)])
row('elm', X, [(11.6, 4.95, 7.4, 3.8), (16.3, 4.95, 8.9, 4.4), (33.7, 5.1, 9, 5.2), (37.6, 5.1, 8.5, 4.6), (42.3, 5.1, 8.7, 4.8), (46, 5.1, 8.4, 4.4)])
row('elm', C, [(34.2, -9.3, 10.7, 6.2), (44.4, -8, 9.2, 5.4), (49.6, -7.9, 7.4, 4.8), (55.3, -7.9, 6.7, 4.6)])
row('pagoda', C, [(21, 3.6, 4.7, 2.8), (28.4, 3.7, 7.2, 4), (35, 3.7, 6.4, 3.6), (44.5, 3.7, 4.6, 2.6), (50.8, 3.8, 7.6, 4.6)])

for k, s, t, h, low, w in (('cypress', 314.6, -7.4, 7.6, .5, 2.8), ('cypress', 323.6, -20.4, 8.7, .9, 3.2), ('cypress', 326.8, -16, 8.9, .9, 3.4), ('carob', 336.6, -20.4, 4.3, 1.5, 6.4), ('carob', 336.2, -9.8, 3.3, 1.1, 3.6), ('carob', 342, -23, 3.4, 1.2, 3)):        # in the garden
    trees.append({'k': k, 'at': [round(float(v), 2) for v in A.at(s, t)], 'h': h, 'low': low, 'w': w, 'full': 1, 'lean': [0, 0]})

# ---------------------------------------------------------------- what stands on it
def put_on(kind, street, s, t, turn=0.):
    x, z = street.at(s, t)
    things.append([kind, round(float(x), 2), round(float(z), 2), round(-street.angle + turn, 4)])
put_on('fountain', A, 65.3, 3.1)
put_on('lantern', A, 68.6, 4.95)
for s, t in ((51, 4.4), (52.9, 3.5), (56.4, 3.7), (57.8, 4.6), (56.6, 5.5), (58.6, 5.6)):
    put_on('steeltable', A, s, t, .1 * (s % 3))
for s, t, turn in ((9.2, 4.65, math.pi), (19, 4.65, math.pi), (35.7, 4.7, math.pi), (36.4, -4.85, 0), (13.6, -4.75, 0)):
    put_on('lamp', X, s, t, turn)
put_on('lamp', A, 329.8, 8.1, -math.pi / 2)
for s, t, turn in ((41.6, -7.9, 0), (39.4, 3.3, math.pi), (25.2, 3.2, math.pi)):
    put_on('lamp', C, s, t, turn)
for s, t in ((31.7, 3.4), (33.8, 2.35), (37.1, 2.8), (39.2, -1.4), (41, 0), (42.8, 1.7), (44.2, 3.2), (33.2, -3.7), (35.6, -3.4), (22.4, 2.6)):
    put_on('bollard', X, s, t)
for s in (17.4, 20.4):
    put_on('rack', X, s, 3.2)
put_on('bin', A, 277.1, 5.3, math.pi)
put_on('lamp', A, 335, -6.2)

plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]        # lines that all but coincide confuse the cutting
plan.write('public/city/ground/august.json', A, ends, beside=[done.intersection(outline.buffer(1.5)), ixart], sunk=SUNK, fine=0, dips=dips, trees=trees, things=things,
           bare=[ring for p in polygons(outline) for ring in rings(p)[:1]], drop=['bollard', 'bin', 'recycling', 'signal', 'lamp', 'stop', 'table', 'bench'])
