"""Robert d'Aguiló. Run python3 scripts/ground/aguilo_ground.py after augusta_ground.
ICGC local orthophoto, 10 cm, x=420..920 z=-20..220. Panoramas 7386206,
7386195, 7348293, 7386049, 7386123 and 7386086. Chainage starts in the east.
"""
import json

import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

axis = LineString([(905.2, 23.1), (886.6, 28.1), (839.4, 23.5), (809.8, 21.3),
                   (728.6, 17.4), (696.2, 10.8), (667.9, 7.4), (653.6, 7.4),
                   (637.7, 8.9), (619.1, 14.2), (597.6, 23.9), (583.4, 32.7),
                   (571.8, 42.3), (566.5, 48.4), (561.9, 55), (558.3, 61.4),
                   (555.5, 69.9), (551.7, 86.6), (554.5, 102), (553, 110.8),
                   (550.5, 120.1), (544.6, 127.4), (527.9, 143.2), (518.4, 150.3),
                   (484.6, 169.7), (448.8, 188.1)])
L = axis.length
TOP = .13


def at(s):
    return axis.interpolate(max(0, min(s, L))).coords[0]


def frame(s):
    return Street(at(s), np.array(at(s)) + np.subtract(at(s + 5), at(s - 5)))


# Distance along axis, left and right kerbs. Allow for the parking lane
# changing sides and the flare at the three-way junction around s=390.
widths = [(0, -6, 5), (18, -4.7, .1), (31, -4.5, .5), (36, -4, 3.3),
          (100, -3.8, 3.3), (119, -3.7, 3.5), (146, -3.8, 3.7), (166, -4, 3.7),
          (178, -5, 4), (191, -4.5, 1.1), (216, -4.2, 1.2), (235, -4.1, 3.2),
          (250, -4.9, 3.8), (289, -5, 3.5), (311, -5.3, 4), (326, -5, 3.2),
          (356, -4.1, 2.4), (376, -4, 1.9), (388, -7, 8), (395, -8, 5),
          (407, -5.8, 2.5), (425, -4.6, 2.1), (447, -3.5, 2.6), (466, -2.5, 2.6),
          (489, -2.5, 2.5), (508, -4.5, 2.5), (540, -4.6, 2.8), (L, -4.5, 3)]


def edges(s):
    d, a, b = np.array(widths).T
    return np.interp(s, d, a), np.interp(s, d, b)


def strip(extra):
    left, right = [], []
    for s in sorted({*np.arange(0, L, 3), *(w[0] for w in widths)}):
        a, b = edges(s)
        left.append(frame(s).at(0, a - extra))
        right.append(frame(s).at(0, b + extra))
    return Polygon(left + right[::-1]).buffer(0)


old = unary_union([Polygon(p[0], p[1:]).buffer(0) for name in ('augusta', 'casanova', 'torroja')
                   for p in json.load(open(laid_at(name)))['outline']])
built = houses()
outline = max(polygons(strip(1.75).difference(built.buffer(-.55)).difference(old.buffer(.015))), key=lambda p: p.area)
assert outline.is_valid and outline.disjoint(old) and outline.buffer(.01).covers(axis)
road = strip(0).intersection(outline).difference(built)
walk = outline.difference(road)
plan = Plan(outline)
plan.lay('plate', walk, TOP, frame(90))
plan.lay('panot', walk.intersection(frame(463).rect(-54, -13, 110, 13)), TOP, frame(463))
plan.lay('road', road, 0, frame(0))
plan.edges(walk, road, 'lime', TOP, .23)

dips = []
for s in (19.1, 165.8, 193, 248.2, 315.5, 377.4, 530.5):
    a, b = edges(s)
    f = frame(s)
    m = Marks()
    m.zebra(-1.85, 1.85, a + .51, round(b-a))
    m.line('white', 2.9, a + .15, 2.9, b - .15, .29)
    m.lay(plan, f, road, ['white'])
    for t, sign in ((a, -1), (b, 1)):
        dips.append([*f.at(0, t), *(f.n * sign), 2, 1.45, .02])

for s0, s1, side in [(191, 214, -1), (195, 216, 1), (446, 501, 1), (460, 488, -1)]:
    path = LineString([frame(s).at(0, edges(s)[int(side > 0)] - side * .17) for s in range(s0, s1+1)])
    plan.lay('yellow', path.buffer(.055).intersection(road), 0, frame(s0))
m = Marks()
m.add('white', Polygon([(-1.7, -2.4), (-1.7, -.9), (1.7, -1.65)]).boundary.buffer(.08))
m.lay(plan, frame(187), road, ['white'])
ends = [frame(0).end(0, 0, 1, 0, 8), frame(L).end(0, 0, -1, 0, 7)]
plan.write('public/city/ground/aguilo.json', frame(0), ends, sunk=TOP, dips=dips,
           note='Kerb heights, tile units and parking edges hidden by vehicles or shade estimated.')
