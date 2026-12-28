"""The ground of the four streets between the Rambla Nova and the Rambla Vella: Sant Francesc, Assalt, Comte de Rius and Girona.

Metres on the axes FRANCESC_S, ASSALT, RIUS_S and GIRONA_S of ground_views.py (docs/ground.md). Writes public/city/ground/side_streets.json; run rambla_ground.py,
rambla_east_ground.py and rambla_vella_ground.py first: this goes on from their edges.
Measured in the panoramas (0.1 to 0.2 m): kerbs, crossings, lines. Trees: crowns of the LiDAR and the orthophoto. Guessed: kerbs behind parked cars, spacing of the
posts in Girona. No panorama in Comte de Rius: kinds of stone from two photographs of 2018 (local/landmarks/comte_rius), covers and drains from the orthophoto.
"""
import json
import math

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points, unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons, rings, smooth

F, A, R, G = Street((-87.4, -22.5), (-137, 56)), Street((-172.5, -54.2), (-212, 7)), Street((-18, -14), (-83, 92)), Street((139.2, 120.1), (84, 203))
TOP, SUNK, QUARTER = .14, .12, math.pi / 2        # as in rambla.json
on = lambda street, *p: [street.at(*q) for q in p]
soft = lambda pts: smooth(pts, 2)

# ---------------------------------------------------------------- the open space between the houses
done = unary_union([Polygon(p[0], p[1:]).buffer(0) for n in ('rambla', 'rambla_east', 'rambla_vella', 'yards') for p in json.load(open(laid_at(n)))['outline']])
reach = unary_union([F.rect(-4, -8.5, 96, 8.5), F.rect(48, -13, 58, 13), A.rect(-10, -7.5, 30, 6.5), A.rect(28, -13, 38, 13), A.rect(36, -6, 75, 5.05), R.rect(-3, -6, 128, 6.5), R.rect(78, -12, 90, 12), G.rect(-3, -3.4, 103, 4.5)])
walk = unary_union([F.rect(-1, -2, 93, 2), A.rect(-7, -1, 72, 1), R.rect(0, -1, 124, 1), G.rect(0, -1, 100, 1)])
free = unary_union([p for p in polygons(reach.difference(houses()).difference(done)) if p.intersects(walk)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(done).buffer(0)
outline = unary_union([p for p in polygons(outline) if p.intersects(walk) and p.area > 3])
plan = Plan(outline)
# Carrer d'August goes on in verdaguer_ground.py and august_ground.py: no end there
ends = []

# ---------------------------------------------------------------- pavements: the kerb line, then round behind the houses
F_L = [(-4, -4.73), (6, -4.6), (20, -4.45), (40, -4.2), (58, -4), (75, -3.65), (90, -3.42), (97, -3.42)]
F_R = [(-4, 5.03), (5, 4.6), (20, 4.25), (46, 4.05), (59, 3.9), (75, 3.4), (90, 3.02), (97, 3.02)]
A_L = [(-10, -2.13), (-7, -2.17), (-2, -2.45), (12, -2.6), (27, -2.9), (38, -3.25), (58, -3.4), (72, -3.9), (76, -3.9)]
A_R = [(-10, 4.6), (-7.9, 4.59), (-4, 4.15), (2, 3.7), (10, 3.35), (18, 3.05), (28, 3.1), (38, 3.05), (62, 3), (72, 2.23), (76, 2.23)]
G_L = [(-3, -1.23), (4, -1.35), (30, -1.4), (50, -1.6), (75, -1.8), (99, -2.08), (103, -2.08)]
G_R = [(-3, 1.75), (-.2, 1.75), (4, 1.48), (21, 1.35), (31, 1.2), (50, 1.05), (80, .8), (99, .72), (103, .72)]
near = lambda edge, s: float(np.interp(s, *np.array(edge).T))
part = lambda edge, a, b: [(a, near(edge, a)), *[p for p in edge if a < p[0] < b], (b, near(edge, b))]
blocks = [
    Polygon(on(F, *F_L, (97, -20), (-4, -20))),
    Polygon([*on(F, (-4, 20), *part(F_R, -4, 47.4)), *soft(on(F, (47.4, near(F_R, 47.4)), (49.2, 4.4), (49.8, 6.2))), F.at(49.8, 20)]),
    Polygon([F.at(56, 20), *soft(on(F, (56, 6.2), (56.5, 4.4), (58.4, near(F_R, 58.4)))), *on(F, *part(F_R, 58.4, 97), (97, 20))]),
    Polygon([*on(A, (-10, -20), *part(A_L, -10, 28.2)), *soft(on(A, (28.2, near(A_L, 28.2)), (29.5, -3.2), (29.8, -4.6))), A.at(29.8, -20)]),
    Polygon([*on(A, (-10, 20), *part(A_R, -10, 28.2)), *soft(on(A, (28.2, near(A_R, 28.2)), (29.5, 3.4), (29.8, 4.8))), A.at(29.8, 20)]),
    Polygon([A.at(35.7, -20), *soft(on(A, (35.7, -4.8), (36, -3.6), (37.2, near(A_L, 37.2)))), *on(A, *part(A_L, 37.2, 76), (76, -20))]),
    Polygon([A.at(35.7, 20), *soft(on(A, (35.7, 4.8), (36, 3.4), (37.2, near(A_R, 37.2)))), *on(A, *part(A_R, 37.2, 76), (76, 20))]),
    Polygon(on(G, *G_L, (103, -20), (-3, -20))),
    Polygon([*on(G, (-3, 20), *part(G_R, -3, 20.8)), *soft(on(G, (20.8, near(G_R, 20.8)), (22.2, 1.7), (22.7, 3.2))), G.at(22.7, 20)]),
    Polygon([G.at(29.2, 20), *soft(on(G, (29.2, 3.2), (29.7, 1.6), (31.2, near(G_R, 31.2)))), *on(G, *part(G_R, 31.2, 103), (103, 20))]),
]
lane = unary_union([R.rect(-3, -14, 128, 14)])
near_street = {F: F.rect(-6, -14, 98, 14), A: A.rect(-12, -14, 78, 14), G: G.rect(-5, -6, 105, 6)}
side = unary_union([lane, *[b.buffer(0).intersection(near_street[s]) for b, s in zip(blocks, [F] * 3 + [A] * 4 + [G] * 3)]]).intersection(outline)
road = outline.difference(side)

# ---------------------------------------------------------------- surfaces
plan.lay('road', road, 0, F)
for street in (F, A):
    plan.lay('brick', side.intersection(near_street[street]), TOP, street)
plan.lay('plate', side.intersection(near_street[G]), TOP, G)
plan.lay('brick', side.intersection(lane), TOP, R)
plan.lay('rosy', side.intersection(unary_union([R.rect(-3, -5.5, 79, -2), R.rect(-3, 3.2, 79, 6.5), R.rect(88.9, -5.5, 128, -2), R.rect(88.9, 3.2, 128, 6.5)])), TOP, R)
plan.lay('band', side.intersection(R.rect(-3, -2.07, 79, -1.72)), TOP, R, (0, -1.9))
for s in (4.6, 38.7, 76, 88.7):
    plan.lay('drain', side.intersection(R.rect(s - .13, -3.6, s + .13, 4.4)), TOP, R, (s, 0))
gutter = lambda edge, a, b, to: G.shape(LineString(part(edge, a, b)).buffer(.2, cap_style='flat')).intersection(road)
for edge, a, b in ((G_L, -3, 103), (G_R, -3, 20.8), (G_R, 31.2, 103)):
    plan.lay('gutter', gutter(edge, a, b, 1), 0, G)
plan.lay('concrete', side.intersection(G.rect(3.9, 1, 10.3, 2.1)), TOP, G)

# ---------------------------------------------------------------- kerbs, dropped at the crossings and gates
plan.edges(side, road, 'lime', TOP, .27)
dip = lambda street, s, t, back, half, to=.03: [*street.at(s, t), *(street.n * back), half, 1.4, to]
across = lambda street, s, t, back, half: [*street.at(s, t), *(street.d * back), half, 1.2, .03]
dips = [dip(F, 45.8, near(F_L, 45.8), -1, 2.2), dip(F, 45.6, near(F_R, 45.6), 1, 1.8), dip(F, 53.3, near(F_L, 53.3), -1, 2.2), across(F, 49.8, 6.6, -1, 1.5), across(F, 56, 6.6, 1, 1.5),
        dip(A, 27, near(A_L, 27), -1, 1.4), dip(A, 27, near(A_R, 27), 1, 1.4), dip(A, 39, near(A_L, 39), -1, 1.6), dip(A, 39, near(A_R, 39), 1, 1.6), dip(A, 13.8, near(A_L, 13.8), -1, 1.5), dip(A, 51.5, near(A_L, 51.5), -1, 1.7),
        *[across(A, s, t, b, 1.5) for s, b in ((29.8, -1), (35.7, 1)) for t in (-5.8, 5.8)],
        dip(G, 7.1, near(G_R, 7.1), 1, 2.9), dip(G, 30.2, near(G_L, 30.2), -1, 1.5)]

# ---------------------------------------------------------------- paint
def paint(street, a, b):
    m = Marks()
    return m, lambda: m.lay(plan, street, road.intersection(street.rect(a, -30, b, 30)), ['white', 'blue', 'yellow', 'red'])
m, put = paint(F, -3, 95)
m.zebra(43.3, 48.2, -3.45, 8, 1)
m.bars((50.6, 51.7, 52.8, 53.9, 55), 4.8, 8.1)
m.line('white', 42.5, -2, 42.5, 1.9, .38)
m.arrow(35.4, 0, 0); m.arrow(57.4, -.7, 0)
m.line('blue', -2, -2.6, 42, -2.35, .1, 1.3, 1.1); m.line('blue', 11.5, 2.5, 32, 2.35, .1, 1.3, 1.1); m.line('blue', 67, -2.1, 92, -1.9, .1, 1.3, 1.1); m.line('blue', 67, 2, 92, 1.7, .1, 1.3, 1.1)
m.line('yellow', -1.5, 2.7, 10.5, 2.55, .1, 1, .6); m.line('yellow', 3.4, 4.45, 9.8, 4.25, .13)
m.line('yellow', 49.7, -2.5, 65.5, -2.2, .1, 1, .6); m.line('yellow', 49.7, -4, 49.7, -2.5, .1); m.line('yellow', 58.6, 2.3, 65.5, 2.1, .1, 1, .6)
m.add('blue', Point(19.4, 3.1).buffer(.42, quad_segs=6).difference(Point(19.4, 3.1).buffer(.27, quad_segs=6)))
put()
m, put = paint(A, -9, 74)
m.zebra(25.8, 29.4, -2.4, 6, 1.06); m.zebra(37.3, 40.6, -2.5, 6, 1.06)
for a, b in ((-8, -3.4), (3.6, 8)):
    m.bars((30.5, 31.6, 32.7, 33.8, 34.9), a, b)
m.line('white', 41.6, -2.2, 41.6, .9, .38); m.text('white', 'STOP', 43.7, .85, .32, .85, .5, -90, .09)
m.line('white', -7.8, -1.35, 25, -1.6, .2, 1.05, 1); m.line('white', 42.6, -1.7, 72.5, -1.75, .2, 1.05, 1.05)
m.line('blue', 4, 1.95, 22, 1.8, .1, 1.3, 1.2); m.line('yellow', 42.2, 1, 72, .9, .14, 1, .6)
m.line('yellow', -7.6, 2.3, -7.6, 4, .14); m.line('yellow', -4.4, 2.3, -4.4, 4, .14); m.line('yellow', -7.6, 3.95, -4.4, 3.85, .2)
m.arrow(22.3, .35, 180)
sign = Polygon([(14.1, .5), (15.9, -.35), (15.9, 1.35)])        # children, for who comes down from the Rambla Vella's side
m.add('red', sign.difference(sign.buffer(-.13))); m.add('white', sign.buffer(-.13))
put()
m, put = paint(G, -2, 102)
m.zebra(28.8, 31.7, -1.05, 3, 1.05)
m.bars((23.4, 24.4, 25.5, 26.5, 27.5, 28.5), 1.3, 3.2, .44)
put()

# ---------------------------------------------------------------- iron
plan.iron('cover', F, [(48.4, 5.3, .5), (56.9, 5.2, .7), (55, -6, .8, .9), (18.4, 5.2, .5)], TOP)
plan.iron('lid', F, [(24, .9, .33), (71, .6, .33)], 0)
plan.iron('cover', A, [(28.6, -3.7, .35), (28.7, 3.9, .35), (45.7, 3.8, .35)], TOP)
plan.iron('drain', A, [(33, .2, .8, .8)], 0)
plan.iron('lid', A, [(-5.2, -.9, .36)], 0)
plan.iron('patch', A, [(-19.6, -.3, 1.8, 2)], 0)
plan.iron('cover', R, [(56.8, -1, .6), (59.5, 2.6, .6), (97.3, -1.3, .7), (97.3, 2.4, .7), (114.8, 2.2, 1), (118, -1.3, .8), (84.6, -2.8, .7)], TOP)
plan.iron('cover', G, [(10.4, 3.1, .4), (70.4, 2.6, .35), (41, 2.9, .4)], TOP)
plan.iron('patch', G, [(85.4, .2, .8, .8), (94, -1, 1.5, .9), (81.3, -.4, 1, 2.4)], 0)

# ---------------------------------------------------------------- what stands on it
trees, things = [], []
# metres along Sant Francesc, height of the crown over the pavement
for edge, back, row in ((F_L, -1, [(12, 6.4), (21.6, 6.9), (27.6, 6.3), (33.2, 7.1), (37.4, 7.2), (42.6, 6.2), (62.9, 7.3), (81.6, 7.3), (87.6, 6.9)]),
                        (F_R, 1, [(18.7, 4.6), (24.5, 6.8), (30.5, 7.5), (36.8, 6.8), (42.4, 7.3), (47.8, 6.6), (59.6, 7.3), (64, 5.2), (85.7, 7.9), (89.4, 7.5)])):
    for s, h in row:
        t, n = near(edge, s) + back * .85, len(trees)
        plan.lay('pit', F.rect(s - .4, t - .4, s + .4, t + .4).intersection(side), TOP - .03, F, (s, t))
        trees.append({'k': 'kurrajong', 'at': [round(float(v), 2) for v in F.at(s, t)], 'h': h, 'low': round(min(2.7, h * .42) + .1 * (n % 3), 2), 'w': round(h * .47 + .3 * ((n * 5) % 4) / 3, 2), 'full': .9,
                      'lean': [round(.25 * math.sin(n * 2.3), 2), round(.25 * math.cos(n * 1.7), 2)]})
def put_on(kind, street, s, t, turn=0.):
    x, z = street.at(s, t)
    things.append([kind, round(float(x), 2), round(float(z), 2), round(-street.angle + turn, 4)])
for s in (11.6, 14.6, 17.6, 33, 36, 39, 42, 45, 48, 53, 56.5, 60, 63.5, 67, 70.5, 74, 77.5, 84, 87.5, 91):
    put_on('bollard', G, s, near(G_R, s) + .75)
for s in (31, 34.2, 37.4, 40.6, 43.8, 47, 50.2):
    put_on('bollard', G, s, -2.95)
for s in (33.8, 35.7, 37.6, 39.5):
    put_on('recycling', F, s, 3.1, math.pi)
bank = side.buffer(-.5)
for kind, x, z, turn, *_ in json.load(open('public/city/furniture.json')):
    p = Point(x, z)
    if kind in ('lamp', 'stop') and outline.contains(p):
        if road.buffer(.4).contains(p):
            p = nearest_points(bank, p)[0]
        things.append([kind, round(p.x, 2), round(p.y, 2), turn])

# The road of rambla_vella.json lies 1 cm lower: a hollow of that depth, whole at the seam, runs out within 3 m.
vales = [[*s.at(a - 3, 0), *s.at(a + 3, 0), 60, 60, .01, 0] for s, a in ((F, -1.85), (A, -7.9), (G, -.45))]
plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]        # lines that all but coincide confuse the cutting
# `bare`: the aerial survey has trees in Comte de Rius where the photographs show none.
plan.write('public/city/ground/side_streets.json', F, ends, beside=[done.intersection(outline.buffer(1.5)), R.rect(78, -13.5, 90, -11.9)], sunk=SUNK, fine=0, dips=dips, vales=vales, trees=trees, things=things,
           bare=[ring for p in polygons(outline) for ring in rings(p)[:1]], drop=['bollard', 'bin', 'recycling', 'signal', 'lamp', 'stop'])
