"""El Serrallo. Run from the project root with local/city.json present.

ICGC ortho (-1290,560)-(-900,850), 10 cm, resampled along Sant Pere.
Check against the car panoramas along Espinach, Sant Pere and Gravina.
The building survey misses the western Gravina block and the church:
use the ortho edges there. Estimated: paving colours, shaded kerbs,
paint behind vehicles and the extent of terraces. Stop before the quay
edge, the pools, the railway and the roundabout at Pere Martell.
"""
import json

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons
from prim_sud_levels import at

S = Street((-1240, 749), (-1009, 640))
TOP = .12


def strip(rows):
    return S.poly([(s, lo) for s, lo, hi in rows] + [(s, hi) for s, lo, hi in reversed(rows)])


def cross_axis(s, drift):
    return Street(S.at(s, 0), S.at(s+drift, 1))


callao = cross_axis(77, -.015)
andreu = cross_axis(173.6, -.103)
court = S.poly([(73, 1.8), (92, 1.8), (92, 14.3), (73, 14.3)])
quay = strip([(14, 53, 58), (35, 57, 67), (69, 61, 76), (84, 55, 80),
              (99, 44.6, 82), (198, 44.6, 82), (210, 45, 80), (231, 45, 79),
              (244, 46, 70), (253, 48, 61)])
# Quay lawn and crossing strips start below the reflecting pools. The
# terrace walkway continues along the houses on the inland side of them.
terrace = S.rect(91, 29.8, 243, 44.7)
reach = unary_union([
    strip([(8, -3.2, 2.8), (79, -4, 2.45), (97, -4.1, 3.4), (175, -4.7, 3.2), (246, -4, 3.4)]),
    strip([(3, 13.2, 20.1), (76, 12.85, 19.3), (168, 12.6, 20), (246, 13.3, 20.6)]),
    strip([(16, -40, -34), (75, -38.9, -31.8), (176, -37.5, -29.6)]),
    court, callao.rect(-41, -3.7, 17, 3.7), andreu.rect(-40, -4, 33, 4),
    S.rect(79, 17, 82, 29), terrace, quay,
    S.rect(85, 29.8, 95, 55.2), S.rect(169, 41, 174, 51), S.rect(230, 41, 242, 51),
]).intersection(box(-1249, 590, -960, 850))
built = houses()
free = unary_union([p for p in polygons(reach.difference(built)) if p.area > 100])
outline = set_precision(free.buffer(.55, join_style='mitre').intersection(reach), .001)
assert outline.is_valid and outline.bounds[0] >= -1249
for name in ('moll', 'martell'):
    with open(laid_at(name)) as file:
        others = json.load(file)['outline']
    assert all(outline.disjoint(Polygon(p[0], p[1:])) for p in others)

ends = [S.end(8, 0, 1, 0, 3.5), S.end(246, 0, -1, 0, 4),
        S.end(3, 16.7, 1, 0, 3.6), S.end(246, 17, -1, 0, 3.8),
        S.end(16, -37, 1, 0, 3.4), callao.end(-41, 0, 1, 0, 3.8),
        andreu.end(-40, 0, 1, 0, 4.1), S.end(14, 55.5, 1, 0, 5),
        S.end(253, 54.5, -1, 0, 7)]

quay_road = strip([(12, 53.8, 58.2), (35, 59, 63.5), (57, 62.6, 67.7),
                   (76, 65.3, 70.5), (96, 66, 74), (138, 66.3, 74.4),
                   (164, 66, 74.4), (187, 64.9, 73.1), (205, 62.6, 70.6),
                   (222, 61.2, 66.6), (238, 57.6, 62.4), (255, 52.3, 57.5)])
lanes = unary_union([
    strip([(7, -1.65, 1.6), (75, -1.99, 1.4), (177, -2.57, .81), (247, -2.1, 1.09)]),
    strip([(2, 15.6, 19.12), (91, 15.15, 18.73), (174, 14.66, 18.18), (247, 15, 18.55)]),
    strip([(15, -38.58, -35.2), (78, -37.21, -33.85), (177, -35.36, -32.05)]),
    callao.rect(-42, -1.62, 0, 1.64), andreu.rect(-41, -1.67, 17, 1.72), quay_road,
])
road = outline.intersection(set_precision(lanes.buffer(.43).buffer(-.43), .001))
side = outline.difference(road)
plan = Plan(outline)
plan.lay('road', outline, 0, S)
plan.lay('panot', side, TOP, S)
plan.lay('slab', side.intersection(terrace.union(quay)), TOP, S)
plan.lay('slab', court.intersection(side), TOP, S)
for p, q in [((74, 3), (91, 13.8)), ((74, 13.8), (91, 3))]:
    plan.lay('band', S.shape(LineString([p, q]).buffer(.18)).intersection(side), TOP, S)
plan.edges(side, road, 'lime', TOP, .21)

# The lawn between the pools and the road, divided by pale paths that
# continue on the harbour side of the road.
grass = strip([(83, 60.2, 76.4), (102, 54.4, 79), (171, 54.2, 81),
               (195, 54.2, 80.4), (208, 54, 80)])
paths = []
for s, lean in [(97, 8), (115, -3), (139, -2), (171, -3), (193, -10)]:
    paths.append(S.shape(LineString([(s, 44), (s+lean, 83)]).buffer(1.86)))
grass = grass.intersection(side).difference(unary_union(paths)).difference(road.buffer(.42))
plan.lay('lawn', grass, TOP, S)

dips = []
marks = Marks()
for s, t in [(5.3, 17.4), (81, 17), (95.1, 16.9), (168, 16.5), (177.5, 16.4),
             (243.2, 16.8), (9.9, 0), (170, -.86), (178.8, -.86), (243.5, -.6)]:
    marks.zebra(s-1.23, s+1.23, t-1.25, 4, .83)
    for sign in (-1, 1):
        dips.append([*S.at(s, t+sign*1.72), *(sign*S.n), .88, 1.05, .02])
for t in (-36.6, -34.6):
    marks.line('white', 16, t, 172, t+3.1, .14)
for (a, t), (b, u) in zip([(81, 69.55), (113, 70.55), (162, 70.55), (188, 69.2)],
                          [(113, 70.55), (162, 70.55), (188, 69.2), (206, 66.6)]):
    marks.line('white', a, t, b, u, .15)
for s, t in [(77, 68), (101, 70), (113, 70.3), (136, 70.4), (166, 70.3), (184, 69.5), (208, 66.2), (241, 59.2)]:
    for offset in (-1.64, 1.64):
        marks.dots(s+offset, t-4, s+offset-.25, t+4)
marks.zigzag('yellow', 49, 74, 1.52, 67.2, 69.8)
marks.lay(plan, S, road, ['white', 'yellow'])
plan.iron('cover', S, [(131.2, 14.32, .42), (108.6, 14.7, .49)], TOP)

grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
for st, t, lo, hi in [(S, -.45, 9, 245), (S, 17, 4, 245), (andreu, 0, -38, 16)]:
    run = [st.at(s, t) for s in range(lo, hi+1)]
    assert road.contains(LineString(run))
    levels = [at(grid, *p)/100 for p in run]
    print('levels', round(min(levels), 2), round(max(levels), 2))
print('bounds', outline.bounds, 'm2', round(outline.area, 1), 'ends', len(ends))
plan.write('public/city/ground/serrallo.json', S, ends, sunk=TOP, grain=1, fine=.55, dips=dips)
