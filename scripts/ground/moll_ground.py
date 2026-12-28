"""Moll de Costa. ICGC 5 cm tiles at z=620, x=-980,-820,-660,-500.
Read on A at 20 cm per pixel. The quay stops before the image edge at
z=820. Keep the sheds, play areas, planted square and moorings outside.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at

A = Street((-952, 701.2), (-480, 823))
TOP = .12
land = [(6, -33.4), (19, -35.6), (33, -37.65), (90, -37.8), (91, -39),
        (91, -52), (97.5, -52), (97.5, -39), (98.4, -37.6), (117, -34.3),
        (245, -34.2), (251, -33), (260, -31), (269, -31.2), (274, -31.6),
        (310, -31.7), (331, -31.9), (339, -34), (413, -34.2), (501, -34.5)]
water = [(6, -27.7), (32, -27.8), (96, -28), (111, -27.9), (240, -27.8),
         (252, -26.4), (262, -25.9), (272, -26.1), (325, -26.25),
         (335, -27.4), (409, -27.6), (501, -27.9)]
road = A.poly(land + water[::-1])
street = A.poly([(6, -37), (33, -39.5), (88, -39.7), (88, -52), (100, -52),
                 (100, -39.6), (218, -39.6), (245, -38), (260, -38), (360, -38),
                 (415, -41), (501, -41), (501, -23.6), (329, -23.6), (325, -21.4),
                 (265, -21.4), (240, -23.4), (6, -23.4)])
quay = A.poly([(6, -3.2), (99, -3.2), (103, -4.5), (244, -4.5), (266, -3.9),
               (407, -3.9), (448, -3.5), (448, 5), (240, 5.3), (6, 5.8)])
gaps = [(90, 100), (165, 182), (246, 263), (327, 343), (408, 417)]
outline = unary_union([street, quay, *(A.rect(a, -24, b, -2) for a, b in gaps)])
outline = outline.difference(houses())
assert outline.is_valid and outline.buffer(.001).covers(road) and outline.bounds[3] < 820
plan = Plan(outline)
plan.lay('slab', outline, TOP, A)
plan.lay('sandy', quay, TOP, A)
plan.lay('concrete', A.rect(6, -1.6, 448, 3.2), TOP, A)
plan.lay('road', road, 0, A)
plan.edges(outline.difference(road), road, 'lime', TOP, .23)

# The bike path stays on the raised walk, even where it bends past the sheds.
cycle = LineString([(96, -25), (239, -24.9), (251, -23.6), (262, -23.1),
                    (270, -23.3), (321, -23.4), (331, -24.8), (501, -25.2)])
plan.lay('red', A.shape(cycle.buffer(.95, cap_style='flat')), TOP, A)
for s in range(0, int(cycle.length), 3):
    line = LineString([cycle.interpolate(s), cycle.interpolate(s + 1.35)])
    plan.lay('white', A.shape(line.buffer(.055, cap_style='flat')), TOP, A)

m = Marks()
m.line('white', 7, -29.15, 20, -31.1, .14)
m.line('white', 20, -31.1, 49, -34.45, .16)
m.line('white', 20, -32.25, 87.6, -34.45, .14)
for s in range(24, 37, 2):
    m.line('white', s, -32.4, s + .7, -31.2 - (s - 20) * .112, .23)
m.line('white', 22, -31.35, 86, -31.35, .1, 1, 1.3)
m.line('white', 88.4, -37.45, 88.4, -31.4, .36)
m.arrow(79.4, -33.55, 0)
m.line('white', 100, -34.45, 162, -34.45, .12)
m.line('white', 98, -31.4, 240, -31.4, .12)
m.line('white', 275, -26.1, 326, -26.1, .12)
m.line('white', 338, -31, 497, -31.15, .12)
m.zigzag('yellow', 281, 294, 1.1, -31.45, -29.45, .12)
crossings = [(18, -35.4, -28), (109, -35.4, -28), (154.5, -34.2, -28),
             (194, -34.2, -28), (234.8, -34.2, -28), (275.3, -31.6, -26.3),
             (315.5, -31.75, -26.3), (356.2, -34, -27.7), (414.6, -34, -27.7),
             (499, -34.3, -28)]
dips = []
for s, t, u in crossings:
    m.zebra(s - 1.9, s + 1.9, t + .45, round(u - t), 1)
    for edge, sign in ((t, -1), (u, 1)):
        dips.append([*A.at(s, edge), *(A.n * sign), 2, 1.4, .02])
for s in (91.6, 92.6, 93.6, 94.6, 95.6, 96.6):
    m.line('white', s, -51.9, s, -50, .46)
m.lay(plan, A, road, ['white', 'yellow'])

for name in ('carros', 'cartagena', 'gasometre', 'prim_sud', 'reial', 'vidal'):
    data = json.load(open(laid_at(name)))
    assert all(outline.disjoint(Polygon(p[0], p[1:]).buffer(0)) for p in data['outline'])
assert outline.bounds[2] < json.load(open('public/city/seafront.json'))['x0']
ends = [A.end(6, -30, 1, 0, 8), A.end(501, -32, -1, 0, 10),
        A.end(94, -52, 0, 1, 6.5), A.end(6, 1, 1, 0, 5), A.end(448, 1, -1, 0, 5)]
plan.write('public/city/ground/moll.json', A, ends, sunk=TOP, dips=dips,
           note='Kerb heights, slab sizes and paint hidden by shadows are estimates.')
