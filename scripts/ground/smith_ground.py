"""Carrer Smith, from the port to Nou de Sant Pau. Run from the project root.

ICGC 7.5 cm ortho in axes A and B, checked against car mosaics at the
port, Jaume I, Infants, Castanos and east of Castellarnau. Estimated:
kerb heights, road edges in deep shade, tiles and paint behind vehicles.
Only the frontage of Placa dels Infants is included.
The east end turns north: zebra at B t=-9.5 in the ruled ortho,
return kerb and pavement width against the end wall estimated in shade.
"""
import json

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons
from martell_ground import B as martell
from prim_sud_levels import at

A = Street((-1042, 410), (-600, 528))
B = Street((-600, 528), (-405.5, 605.3))
TOP = .14
start, finish = -18, 215.6

# Each entry gives the axis, station, drift, signed length, road half
# width and survey half width. Positive lengths go towards the sea.
branches = [
    (A, 76, 0, -19, 6.1, 10), (A, 76, 0, 19, 6.1, 10),       # Pere Martell
    (A, 157.7, 0, -19, 4.1, 7), (A, 157.7, 0, 16, 3.65, 7),  # Jaume I
    (A, 228, 0, -13, 2.45, 5), (A, 234.5, 0, 13, 3.15, 5),   # Ferrer i Duran / Infants
    (A, 278.8, 0, -14, 2.8, 5.3), (A, 303, 0, 14, 3.55, 5.5),  # Vapor / Infants
    (A, 385.8, .03, -18, 2.4, 5), (A, 385.8, .03, 14, 2.4, 5),  # Castanos
    (B, 13.7, .125, -17, 2.55, 5), (B, 13.7, .125, 13, 2.55, 5),  # Castellarnau
    (B, 37, -.04, -14, 1.8, 3.5),                            # Nou de Santa Tecla
    (B, 94.2, -.065, -14, 2.4, 5), (B, 94.2, -.065, 12, 2.4, 5),  # Misericordia
    (B, 164.5, -.11, -16, 4.8, 8), (B, 164.5, -.11, 12, 4.8, 8),  # Rebolledo
    (B, 209.4, 0, -17, 3.45, 5.8),  # Nou de Sant Pau
]
ends = [A.end(start, 0, 1, 0, 10)]
reach = [A.rect(start, -9.7, 84, 9), A.rect(80, -8, 160, 8), A.rect(155, -6.4, 307, 7),
         A.rect(303, -7, 387, 6.4), A.rect(382, -14.8, A.len+2, 6),
         B.rect(-2, -15, 14, 6), B.rect(12, -9, 97, 3.5),
         B.rect(93, -7, 166, 5.6), B.rect(160, -10.2, finish, 7)]
streets, lanes = [], []
for main, s, drift, length, half, width in branches:
    st = Street(main.at(s, 0), main.at(s+drift, 1))
    streets.append(st)
    reach.append(st.rect(0, -width, length, width))
    lanes.append(st.rect(-4*np.sign(length), -half, length+np.sign(length), half))
    if main is not A or s != 76:
        ends.append(st.end(length, 0, -np.sign(length), 0, width))
reach = unary_union(reach)
built = houses()
free = max(polygons(reach.difference(built)), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
assert outline.is_valid
with open('public/city/ground/reial.json') as file:
    reial = unary_union([Polygon(p[0], p[1:]) for p in json.load(file)['outline']])
assert outline.disjoint(reial)
plan = Plan(outline)


def carriageway(st, sections):
    return st.poly([(s, left) for s, left, right in sections] +
                   [(s, right) for s, left, right in reversed(sections)])


def crossing(st, s, length, left, right, count):
    m = Marks()
    step = (right-left)/count
    m.zebra(s-length/2, s+length/2, left+step/2, count, step)
    m.lay(plan, st, road, ['white'])
    for sign, t in [(-1, left), (1, right)]:
        dips.append([*st.at(s, t), *(sign*st.n), length/2-.48, 1.35, .02])


def verify():
    grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
    for st, sections, lo, hi in [(A, west, start+.2, A.len), (B, east, 0, 209.4),
                                 (streets[-1], [(-17, -3.45, 3.45)], -16.8, 0)]:
        run = np.arange(lo, hi, .5)
        t = np.interp(run, [s for s, a, b in sections], [(a+b)/2 for s, a, b in sections])
        axis = [st.at(s, u) for s, u in zip(run, t)]
        assert road.contains(LineString(axis))
        heights = [at(grid, *p)/100 for p in axis]
        print('levels', round(min(heights), 2), round(max(heights), 2), 'max rise/m', round(max(abs(np.diff(heights)))*2, 2))
    print(round(A.len-start+finish, 1), 'm,', round(outline.area, 1), 'm2,', len(ends), 'ends')


west = [(-20, -5.15, 5), (0, -6.1, 4.65), (45, -6.45, 3.75), (65, -5.4, 3.55),
        (88, -5.5, 4.5), (136, -4.7, 4.8), (145, -7.3, 4.75), (151, -7, 4.75),
        (160, -1.7, 4.45), (222, -2.35, 4.33), (245, -1.75, 4.15),
        (280, -1.75, 4.05), (303, -1.8, 3.8), (377, -2.45, 3.55),
        (389, -2.55, 2.85), (392, -7.95, 2.7), (458.5, -8.7, 2.25)]
east = [(-1, -8.7, 2.25), (9, -9.25, 1.65), (11, -5.7, 1.42),
        (30, -5.95, .15), (43, -6.45, -.2), (86, -5.2, .26), (101, -4.65, 1.05),
        (150, -2.65, 2.8), (160, -2.2, 3.05), (173, -6.1, 2.95), (212.85, -5.6, 4.43)]
lanes.extend([carriageway(A, west), carriageway(B, east)])
road = outline.intersection(set_precision(unary_union(lanes).buffer(.63).buffer(-.63), .001))
side = outline.difference(road)
plan.lay('road', outline, 0, A)
plan.lay('panot', side, TOP, A)
plan.lay('panot', side.intersection(B.rect(0, -19, finish+1, 17)), TOP, B)
plan.lay('slab', side.intersection(A.rect(234, 4, 301, 7)), TOP, A)
plan.lay('redtile', side.intersection(A.rect(243, -6.4, 274, -4)), TOP, A)
plan.lay('gravel', side.intersection(A.rect(392, -13.6, 462, -9)), TOP, A)
plan.edges(side, road, 'lime', TOP, .23)
dips = []
for st, data in [(A, [(65, 5.7, -5.4, 3.55, 9), (83.9, 3.4, -5.5, 4.25, 10),
                      (147.2, 3.4, -7.2, 4.75, 12), (163.9, 3.3, -1.8, 4.4, 6),
                      (240, 2.9, -1.87, 4.2, 6), (273.5, 3.25, -1.75, 4.07, 6),
                      (382.3, 3.1, -2.5, 3.21, 6), (391.3, 3.3, -2.7, 2.75, 6),
                      (466.4, 2.8, -3.2, 1.65, 5)]),
                 (B, [(18.8, 3, -5.8, 1, 7), (90.2, 2.7, -5, .47, 6),
                      (98.8, 3, -4.73, .94, 6), (158.4, 2.9, -2.3, 3, 5),
                      (180.3, 3.3, -6, 3.2, 9)])]:
    for row in data:
        crossing(st, *row)
for i, s, length, n in [(0, -13.7, 5, 12), (1, 12.6, 5, 12), (2, -13.9, 5.2, 8),
                        (3, 9.2, 5.2, 7), (4, -3.7, 3.4, 5), (5, 6, 4, 6),
                        (6, -3.6, 2.8, 6), (7, 6.1, 4, 7), (8, -5.6, 3, 5),
                        (9, 4.9, 3, 5), (10, -7.2, 3.3, 5), (11, 3.1, 2.7, 5),
                        (12, -8, 3.6, 4), (13, -7.2, 3.2, 5), (14, 3, 3, 5),
                        (15, -10.6, 4, 10), (17, -9.5, 5.3, 7)]:
    half = branches[i][4]
    crossing(streets[i], s, length, -half, half, n)

m = Marks()
m.bars([60, 70.7, 80.4, 144.1, 378.4], -2.75, 2.1, .32)
m.dots(156.25, -2.8, 156.25, 4.25)
m.arrow(171.1, .61, 180)
m.arrow(376.65, -.41, 180)
m.arrow(455, -1.55, 180)
for s in np.arange(394, 464, 2.63):
    m.line('white', s, -3.25, s+2.03, -7.74, .085)
for s in np.arange(4, 52, 4.9):
    m.line('yellow', s, -4, s, -5.9, .09)
m.line('yellow', 108, 4.43, 141, 4.54, .12)
m.line('white', 409.1, .25, 418, .25, .13, 1, .45)
m.text('white', 'MOTOS', 410, 1.89, .4, .94, 1.52)
m.lay(plan, A, road, ['white', 'yellow'])
m = Marks()
m.arrow(150.3, -.81, 180)
m.line('yellow', 121, 1.73, 151, 2.69, .1)
m.line('white', 8, -.43, 11.6, -.43, .22, .45, .35)
for s in np.arange(181.5, 204, 2.55):
    m.line('white', s, -.05, s-1.6, 3.33, .09)
m.lay(plan, B, road, ['white', 'yellow'])
plan.iron('drain', A, [(154.52, -3.3, .29, .72), (391.81, -2.22, .82, .29)], 0)
plan.iron('lid', A, [(179.45, 1.14, .3)], 0)
plan.iron('cover', A, [(38, 5.69, .48), (163, -2.54, .56), (383.56, -3.59, .42)], TOP)
verify()
# Smith owns the crossing. Use the continuing street width before Martell is built.
beside = martell.rect(390, -10, 445, 10).difference(built.buffer(-.7, join_style='mitre'))
plan.write('public/city/ground/smith.json', A, ends, beside=[beside], sunk=.12, fine=.55, grain=1, dips=dips,
           note='Estimated kerb return and pavement width in shade at Nou de Sant Pau.')
