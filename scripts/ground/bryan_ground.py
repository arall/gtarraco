"""William J. Bryan. Ground ruler A runs towards the school; B south from
Via Augusta. ICGC ortho 10 cm and ground_views mosaics with slope=True.
The amphitheatre's viaduct has its own deck, pavement and rails. Stop on
both approaches. The landmark grids supply the levels; their covers stay
in place, so keep the asphalt just above them rather than sinking it.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street

A = Street((15, 453), (200, 331))
B = Street((265, 130), (266, 250))
TOP = .12

# Sections: s, garden edge, kerbs, parapet edge. Leave room for the wall
# sampled in balco.py. In the west the walk widens below the footbridge.
lower = [(-12, -9.1, -7.7, -.9, .7), (-6, -7.7, -6.1, .9, 2.8),
         (1, -5.15, -3.4, 3.42, 4.65), (8, -4.85, -2.97, 4.3, 5.38),
         (19, -4.8, -2.89, 4.63, 6.24), (43, -4.84, -3, 4.54, 6.21),
         (75, -5.18, -3.28, 4.24, 5.87), (110, -5.36, -3.56, 3.96, 5.22),
         (145, -5.64, -3.87, 3.69, 4.95), (175, -6.32, -4.04, 3.48, 4.66),
         (202, -6.28, -4.16, 3.33, 4.44), (216, -6.14, -4, 3.52, 4.65),
         (225, -5.46, -3.47, 4.02, 5.12), (234, -4.43, -2.25, 5.26, 6.36),
         (241, -3, -.66, 6.92, 7.94), (250, .04, 2.04, 9.56, 10.48),
         (261, 4.2, 6.17, 13.66, 14.5), (272, 8.6, 10.5, 17.8, 18.85),
         (283, 11, 12.57, 19.65, 20.82), (296, 12.54, 14, 20.85, 22.16),
         (311, 13.88, 15.32, 22.12, 23.6)]


def section(axis, rows, left, right):
    return axis.poly([(r[0], r[left]) for r in rows] + [(r[0], r[right]) for r in reversed(rows)])


def check_deck(outline):
    with open('public/city/amphitheatre.json') as file:
        deck = json.load(file)['deck'][1:]
    bridge = LineString([p[:2] for p in deck]).buffer(4.9, cap_style='flat')
    assert outline.disjoint(bridge)
    with open('public/city/balco.json') as file:
        assert outline.disjoint(Polygon(json.load(file)['site']['paved']))


upper = [(19, -2.35, -1.15, 5.94, 6.76), (28, -1.68, -.42, 6.46, 7.33),
         (38, -1.36, -.1, 6.66, 7.49), (47, -1.45, -.21, 6.48, 7.52),
         (60, -2.67, -1.43, 5.22, 7), (76, -4.43, -3.2, 3.52, 5.56),
         (90, -5.84, -4.59, 2.12, 4.23), (98, -7.21, -5.86, 1.05, 2.87),
         (104, -9.29, -7.86, -.72, 1.16), (109, -12.98, -11.1, -3, -.64),
         (113, -17.32, -15.21, -6.35, -3.86), (116, -18.9, -17.36, -10.2, -8.67)]
sections = [(A, lower), (B, upper)]
outline = unary_union([section(axis, rows, 1, 4) for axis, rows in sections])
assert outline.is_valid
check_deck(outline)
plan = Plan(outline)
ends, dips = [], []
for axis, rows in sections:
    area = section(axis, rows, 1, 4)
    road = section(axis, rows, 2, 3)
    plan.lay('slab', area, TOP, axis)
    plan.lay('road', road, 0, axis)
    for index, direction in [(2, -1), (3, 1)]:
        plan.kerb('lime', axis, [(row[0], row[index]) for row in rows[::direction]], TOP, .2)
    for row, direction in [(rows[0], 1), (rows[-1], -1)]:
        ends.append(axis.end(row[0], (row[1]+row[4])/2, direction, 0, (row[4]-row[1])/2+.55))
    mid = [(s, (a+b)/2) for s, _, a, b, _ in rows]
    print('centre line', round(LineString(mid).length, 2), 'm')
    m = Marks()
    m.add('white', LineString(mid).buffer(.055, cap_style='flat'))
    if axis is B:
        crossing = Street(B.at(100, -3.08), B.at(105, -4.9))
        bars = Marks()
        bars.zebra(-2, 2, -2.55, 6)
        bars.lay(plan, crossing, road, ['white'])
        for side in (-1, 1):
            dips.append([*crossing.at(0, side*3.35), *(side*crossing.n), 1.55, 1.25, .02])
    m.lay(plan, axis, road, ['white'])
plan.iron('drain', A, [(2.8, 3.59, .66, .22), (47, 4.21, .62, .22), (93, 3.79, .63, .22)], 0)
plan.iron('lid', A, [(159.5, 1.79, .3), (205.7, 1.96, .31)], 0)
plan.iron('cover', A, [(3.3, 4.24, .39)], TOP)
print(round(outline.area, 1), 'm2')
plan.write('public/city/ground/bryan.json', A, ends, sunk=-.025, fine=.5, grain=1, dips=dips,
           note='Kerb heights, tiles and edges in shade are estimated. Viaduct by amphitheatre.js.')
