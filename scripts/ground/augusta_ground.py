"""Via Augusta east of the amphitheatre's terrain patch.
ICGC 5 cm orthophotos at x=140 through 940, z=-340/-180/-20, read along A.
The first 110 m from the roundabout share the amphitheatre mesh; leave
them alone. Kerbs under parked cars, heights and slab sizes estimated.
"""
import json

from shapely.geometry import Polygon, box
from shapely.ops import unary_union

from circus_ground import DUG
from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

A = Street((264.8, 111.3), (610.4, 2.6))
TOP = .13
left = [(112, -5.2), (143, -5), (170, -4.85), (201, -4.5), (240, -4.8),
        (277, -5.05), (278, -5.6), (278.5, -12), (285, -12), (285.6, -5.9),
        (286.8, -4.55), (310, -4.75), (335, -5), (360, -5.2)]
right = [(112, 6), (153, 6.2), (185, 6.05), (220, 5.85), (260, 5.65),
         (292, 5.55), (319, 5.4), (340, 5.35), (360, 5.2)]
reach = A.poly([(112, -9), (168, -10), (200, -11.2), (242, -10), (274, -10),
                (274, -12), (289, -12), (289, -9), (360, -10), (360, 8.7),
                (322, 10.3), (289, 10.3), (260, 10), (170, 11), (112, 11.5)])
# At each station: north walk limit, kerbs, south walk limit. Keep the
# original transverse cut as the first section, including the tile joint.
sections = [(360, -10, -5.2, 5.2, 8.7), (400, -10, -5.3, 5.3, 9.4),
            (442, -10, -5.6, 5.1, 10), (475, -10.6, -6.4, 4.7, 10),
            (500, -12, -6.8, 4.5, 9), (555, -12, -7, 4.2, 8),
            (600, -12, -7.3, 4.1, 7.7), (640, -12, -7.8, 3.8, 7.4),
            (680, -12.8, -8.7, 2.4, 6), (716, -19.2, -15.1, -3.2, .5),
            (757, -23.6, -19.7, -8, -4.4), (780, -26.6, -22.9, -11.1, -7.5),
            (820, -34, -30.1, -18.2, -14.4), (870, -42.6, -38.8, -27, -23),
            (920, -51.5, -47.7, -35.8, -32),
            # Last full section before x=1140; south pavement in shadow.
            (927, -52.6, -48.1, -37, -33.2)]


def edge(column):
    return [(row[0], row[column]) for row in sections]


reach = reach.union(A.poly(edge(1) + edge(4)[::-1]))
roadway = A.poly(left + edge(2)[1:] + edge(3)[:0:-1] + right[::-1])
mouths = [(453, -16, 3), (472, 15, 4), (632, 15, 4), (765, -30, 3), (765, 3, 4)]
for s, t, half in mouths:
    back = 1 if t < -10 else -1
    inner = -.5 if s < 700 else -15
    reach = reach.union(A.rect(s - half - 2, inner, s + half + 2, t))
    roadway = roadway.union(A.rect(s - half, inner, s + half, t - back))
outline = max(polygons(reach.difference(houses().buffer(-.7))), key=lambda p: p.area)
road = roadway.intersection(outline)
plan = Plan(outline)
plan.lay('plate', outline, TOP, A)
plan.lay('slab', A.rect(289, -11, 360, -4).union(A.poly(edge(1) + edge(2)[::-1])), TOP, A)
plan.lay('road', road, 0, A)
plan.edges(outline.difference(road), road, 'lime', TOP, .25)

m = Marks()
for s, t, end, last in [(112, 2.2, 162, 2), (169, 1.95, 205, 1.55),
                        (205, 1.55, 258, 1.35), (258, 1.35, 267, 1.3)]:
    m.line('white', s, t, end, last, .14)
m.line('white', 205, 2.35, 259, .8, .11, 1.1, 1.7)
for s, t, end in [(162, -4.6, 5.8), (167.1, -4.5, 5.8),
                  (268.4, -4.6, 5.25), (273, -4.6, 5.25)]:
    m.dots(s, t, s, end, 1.15)
m.line('white', 156.8, 2.1, 156.8, 5.7, .29)
m.line('white', 168.5, -4.5, 168.5, 1.9, .3)
m.line('white', 290.2, -4.25, 290.2, -.55, .4)
for s in (279, 280, 281, 282, 283, 284):
    m.line('white', s, -9.5, s, -5.6, .49)


def hatch(s, end, t, width, step):
    for y in (t, t + width):
        m.line('white', s, y, end, y, .14)
    while s + step <= end:
        m.line('white', s, t, s + step * .7, t + width, .26)
        s += step


hatch(203, 210, -4.4, 1.8, 1.55)
hatch(291, 316, -.55, 1.25, 1.85)
hatch(319, 332, -4.63, 1.33, 1.87)
m.line('white', 316, .08, 360, .14, .22)
for t in (-4.65, -3.1):
    m.line('yellow', 335, t, 359.8, t, .1)
m.zigzag('yellow', 335, 359.8, 1.35, -4.65, -3.1, .1)
for start, stop in [((360, .14), (443, -.3)), ((483, -.75), (582, -1.5)),
                    ((586, -1.6), (630, -2)), ((637, -2), (679, -3.2)),
                    ((679, -3.2), (717, -9.8)), ((717, -9.8), (760, -13.7)),
                    ((782, -17.5), (920, -41.7))]:
    m.line('white', *start, *stop, .14)
for s, low, high in [(464, -6, 4.9), (635, -7.5, 3.8)]:
    for x in (s - 2, s + 2):
        m.dots(x, low, x, high, 1.1)
for i in range(11):
    m.line('white', 776 - .17 * i, -21.7 + i, 780 - .17 * i, -22.4 + i, .47)
for s, t, half in mouths:
    if s in (453, 472, 765):
        for i in range(2 * half):
            x = s - half + .5 + i
            m.line('white', x, t, x, t + (4 if t < -10 else -4), .45)
m.lay(plan, A, road, ['white', 'yellow'])

grid = json.load(open('public/city/city.json'))['grid']
arena = json.load(open('public/city/amphitheatre.json'))
for cell in arena['cells']:
    j, i = divmod(cell, grid['nx'] - 1)
    x, z = grid['x0'] + i * 4, grid['z0'] + j * 4
    assert not outline.intersects(box(x, z, x + 4, z + 4))
avoid = unary_union([Polygon(r).buffer(0) for r in DUG] + [Polygon(p[0], p[1:]).buffer(0)
                     for name in ('rambla_vella', 'balco', 'casanova', 'torroja')
                     for p in json.load(open(laid_at(name)))['outline']])
assert outline.is_valid and outline.disjoint(avoid)
ends = [A.end(112, 1, 1, 0, 11), A.end(927, -42.9, -1, 0, 11), A.end(281.8, -12, 0, 1, 8)]
ends.extend(A.end(s, t, 0, 1 if t < -10 else -1, half + 2) for s, t, half in mouths)
dips = [[*A.at(s, t), *(A.n * sign), 2.6, 1.5, .02] for s, north, south in
        [(164.5, -4.88, 6.14), (270.7, -5, 5.6), (464, -6.1, 4.8),
         (635, -7.74, 3.84), (777, -22.5, -10.7)] for t, sign in [(north, -1), (south, 1)]]
plan.write('public/city/ground/augusta.json', A, ends, sunk=TOP, dips=dips,
           note='ICGC 5 cm ortho. Kerbs beneath cars and tree cover, heights, tile types, worn paint and final south walk in shadow estimated.')
