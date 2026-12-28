"""The ground of Carrer de les Coques, from the Pla de la Seu up to Carrer de Sant Pau, with the mouth of that street.

Metres on the axes A (up the street), N (above Sant Pau) and S (Sant Pau) below. Writes public/city/ground/coques.json; run part_alta_ground.py first: this goes on
from its edge without a seam.
Measured in the panoramas (0.1 to 0.2 m): kerbs, posts, lamps, beds, paint. Levels: ground of the ICGC LiDAR (street_levels.py).
Guessed: the ground round the holm oaks (sewer works hid it), kerb behind the cars at s 67 to 82, floor under the old hospital.
S 17–32: local panoramas 4586, 4588 and 4590 and the 5 cm orthophoto. Kerb behind parked cars estimated from the narrowing frontage.
The ramp of the Casa dels Concilis stands in src/landmarks/coques.js. Not built: chains between the posts, traffic signs, the green lines, the panel at s 64. The orange trees by the cathedral are planted in cathedral.js.
"""
import json
import math

import numpy as np
from shapely import set_precision
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons, smooth

A, N, S = Street((328.84, -244.65), (383.49, -328.52)), Street((386.6, -332.4), (395.2, -345)), Street((393.2, -336.2), (414.4, -323.5))
TOP, LOW, SUNK = .15, .04, .15        # as in part_alta.json
on = lambda street, *p: [street.at(*q) for q in p]
soft = lambda pts: smooth(pts, 2)

# ---------------------------------------------------------------- the open space between the houses
seu = json.load(open('public/city/ground/part_alta.json'))
done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in seu['outline']])
hospital = unary_union([A.rect(39.2, 4, 60.8, 8.3), A.poly([(52.6, 8), (55.3, 8), (53.8, 12.6), (51.1, 12.6)])])        # its arcade, and the way through to the lane behind
fence = [(55.3, -6.6), (59.9, -6.6), (85.4, -6.2), (104.2, -6), (115.8, -5.6)]
reach = unary_union([A.poly([(5, -9), (55.3, -9), *fence, (115.8, 0), (108, 9), (90, 9), (5, 9)]), A.rect(5, 0, 19.5, 14.5), N.rect(-6, -5, 19, 5), N.rect(-3, 0, 14.5, 11), S.rect(-2, -7, 17, 7.5)])
walk = unary_union([A.rect(8, -1, 106, 1), N.rect(-1, -1, 18, 1), S.rect(-1, -1, 16, 1)])
reach = reach.union(S.rect(16, -6, 32, 6))
free = unary_union([p for p in polygons(reach.difference(houses()).difference(done)) if p.intersects(walk)])
outline = unary_union([free.buffer(.7, join_style='mitre').intersection(reach), hospital]).difference(done).buffer(0)
outline = unary_union([p for p in polygons(outline) if p.intersects(walk)])
plan = Plan(outline)
ends = [N.end(19, 0, -1, 0, 9), S.end(32, 0, -1, 0, 6)]

# ---------------------------------------------------------------- pavements
WEST = [*on(A, (4, -3.28), (7.2, -3.39), (9.2, -2.45), (14, -2.35), (30, -2.3), (50, -2.2), (90, -2.2), (103, -2.2)), *on(N, (0, -2.75), (8, -2.8), (13.6, -2.85)), *soft(on(N, (13.6, -2.85), (15.2, -3), (17, -4.4), (20, -5.2)))]
bay = [(61, 2.15), (66.6, 2.15), (67.2, 3.75), (101.75, 3.75), (101.8, 2.1)]
EAST = [*soft(on(A, (8.3, 12.7), (8.3, 4.6), (9.4, 3.6))), *on(A, (22, 3.6), (40.1, 3.65), (40.6, 2.15), *bay), *soft(on(N, (-2.6, 1.95), (0, 2.35), (1.6, 3.05), (2.8, 4.3), (3.5, 6), (4, 9))), *on(S, (8, 3.25), (18, 3.1))]
FAR = [*on(S, (18, -2.05), (9, -2.4), (5.6, -2.7)), *soft(on(S, (5.6, -2.7), (4, -3), (3, -3.6))), *soft(on(N, (10.5, 5), (12, 3.9), (13.6, 3.2), (15.2, 3.1), (16.6, 3.9), (20, 4.6)))]
west = Polygon([*WEST, *on(N, (20, -12)), *on(A, (60, -14), (4, -14))]).buffer(0)
east = Polygon([*EAST, *on(S, (18, 14)), *on(A, (70, 24), (8.3, 24))]).buffer(0)
far = Polygon([*FAR, *on(N, (20, 24))]).buffer(0)
east = east.union(S.poly([(18, 3.1), (33, 2.65), (33, 8), (18, 8)]))
far = far.union(S.poly([(18, -2.05), (33, -1.85), (33, -8), (18, -8)]))
south = A.rect(5, 12.7, 20, 16)        # the walk along the houses goes on from the Pla de la Seu
side = unary_union([west, east, far, south, hospital]).intersection(outline)
road = outline.difference(side)

plan.lay('road', road, LOW, A)
plan.lay('sandy', side, TOP, A)
plan.lay('paver', side.intersection(west), TOP, A)
plan.lay('worn', side.intersection(A.rect(8, 3, 39, 16)), TOP, A)
plan.lay('paver', side.intersection(south), TOP, A)
plan.lay('cream', side.intersection(unary_union([A.rect(39, 1.5, 61, 8.4), hospital])), TOP, A)
plan.lay('rosy', side.intersection(far), TOP, S)
plan.lay('worn', A.rect(47, 3.85, 50.9, 4.5), TOP, A)
plan.lay('band', A.rect(80, 5.02, 101.6, 5.35), TOP, A, (0, 5.18))
plan.lay('block', A.rect(92.6, 3.7, 96.2, 4.75).intersection(side), TOP, A)        # way in for cars
for s0, s1 in ((28.2, 36), (43.4, 50.2), (61.5, 66.8), (73.4, 79.5), (80.9, 86.9), (93.3, 95.8), (95.95, 102.2)):
    plan.lay('gravel', A.rect(s0, -4.35, s1, -3.45), TOP, A)
for s0, s1 in ((70, 71.4), (79, 82.7), (87.9, 91.2), (98.9, 102.1)):
    plan.lay('gravel', A.rect(s0, 4.35, s1, 5), TOP, A)
plan.lay('earth', unary_union([A.shape(Point(13.7, 5.8).buffer(1.7)), A.shape(Point(13.5, 10.6).buffer(1.1))]).intersection(side), TOP, A)
plan.edges(side, road, 'lime', TOP, .3)
# the ramp to the door of the Casa dels Concilis is src/landmarks/coques.js
dip = lambda street, s, t, ds, dt, half, to=.06: [*street.at(s, t), *(street.d * ds + street.n * dt), half, 1.3, to]
dips = [dip(A, 104.6, -2.25, 0, -1, 1.5), dip(N, -.4, 2.3, 0, 1, 1.5), dip(A, 94.4, 3.75, 0, 1, 1.6), dip(S, 4.3, 3.35, 0, 1, 2), dip(S, 4.9, -2.75, 0, -1, 1.5)]

# ---------------------------------------------------------------- paint
def put(street, m):
    m.lay(plan, street, road, ['white', 'yellow', 'red'])
m = Marks()
m.line('yellow', 9.5, -2.08, 102.5, -1.98, .1)
m.line('yellow', 14, 1.75, 40, 1.75, .12, 1, .6); m.line('yellow', 41, 1.95, 61, 1.95, .1)
for s in (14.3, 25.4, 30.2):
    m.line('yellow', s, 1.8, s, 3.3, .14)
m.line('white', 82.2, 2.1, 92.3, 2.1, .11, .55, .45); m.line('white', 92.2, 2.1, 92.2, 3.6, .11); m.line('white', 82.2, 2.1, 82.2, 3.6, .11)
m.line('yellow', 96, 2.1, 101.6, 2.1, .12); m.line('yellow', 96, 2.1, 96, 3.6, .14)
m.line('white', 100.6, -1.9, 100.6, 1.95, .4)
sign = Polygon([(92, -.25), (89.2, -.95), (89.2, .45)])
m.add('red', sign.difference(sign.buffer(-.07))); m.add('white', sign.buffer(-.07))
put(A, m)
m = Marks(); m.zebra(-2, 1.5, -1.9, 5, 1); put(N, m)
m = Marks(); m.zebra(1.9, 6.7, -1.75, 5, 1.1); m.line('white', 11.35, -2, 11.35, 1.3, .4); m.line('yellow', 10.8, 1.4, 16, 1.4, .13); m.line('yellow', 10.8, 1.4, 10.8, 3, .13); put(S, m)

# ---------------------------------------------------------------- iron
plan.iron('lid', A, [(53.2, 4.1, .33)], TOP)
plan.iron('cover', A, [(63.3, 2.85, .42), (63.4, 4.4, .6), (62.6, 4.6, .5), (81.6, 5.8, .2), (95.5, 5.7, .4), (89, 6.5, .36), (96.4, 6.2, .7, .12)], TOP)
plan.iron('lid', S, [(2.9, 6.3, .3), (3.8, 6.25, .3)], TOP)
plan.iron('cover', S, [(7.2, 4, .5)], TOP)

# ---------------------------------------------------------------- what stands on it
things = []
def put_on(kind, street, s, t, turn=0.):
    x, z = street.at(s, t)
    things.append([kind, round(float(x), 2), round(float(z), 2), round(-street.angle + turn, 4)])
for s in (9.3, 14.1, 19.2, 24.3, 29.4, 34.4, 39.5, 44.2, 49.4, 54.4, 59.4, 64.4, 69.3, 74.3, 79.4, 84.1, 89.2, 94.3, 99.4):
    put_on('bollard', A, s, -2.8)
for s in (2.1, 7.5, 12.4):
    put_on('bollard', N, s, -3.25)
for s in (43, 48.1, 52.9, 57.4, 59.7):
    put_on('bollard', A, s, 2.6)
for s, t in ((26.8, -3.9), (36.8, -3.9), (52.6, -3.8), (67.6, -3.8), (87.7, -3.7), (108.4, -3.9), (75.1, 4.7)):
    put_on('lamp', A, s, t)
for s in (72.5, 86, 97.4):
    put_on('slab', A, s, 4.75)
put_on('bin', A, 96.4, 8.1, math.pi)
def tree(k, s, t, h, low, w):
    n = len(trees)
    trees.append({'k': k, 'at': [round(float(v), 2) for v in A.at(s, t)], 'h': h, 'low': low, 'w': w, 'full': .9, 'lean': [round(.2 * math.sin(n * 2.3), 2), round(.2 * math.cos(n * 1.7), 2)]})
trees = []
tree('great', 13.7, 5.2, 12.5, 3.4, 15); tree('great', 13.5, 10.7, 9, 3.2, 6)
for q in ((70.7, 4.7, 6.2, 2.7, 4.2), (79.6, 4.7, 6, 2.7, 3.8), (81.8, 4.7, 6, 2.7, 3.8), (88.4, 4.7, 3.2, 1.8, 2), (90.6, 4.7, 5.7, 2.6, 4), (99.3, 4.7, 6.6, 2.7, 4.2), (101.7, 4.7, 6.4, 2.7, 4)):
    tree('orange', *q)

plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]
plan.write('public/city/ground/coques.json', A, ends, beside=[done.intersection(outline.buffer(1.5))], sunk=SUNK, fine=0, dips=dips, trees=trees, things=things, drop=['bollard', 'lamp', 'bench'])
