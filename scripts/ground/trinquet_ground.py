"""Trinquet Vell and the continuation of Santa Clara beyond rambla_vella.

7396801-05: pale paving, covers and double transverse drain at the bend.
No car along the stands: carry the travertine of Ferrers to the bend.
7373205/07/09/11: parking, yellow box and narrow right footway. The left
kerb under the cars and the last metres beyond the containers are estimates.
At integration omit the ends at (163.785,-61.897) and (168.612,146.320).
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from circus_ground import DUG
from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

A = Street((164.6, -63.5), (235.6, -13))
B = Street((235.6, -13), (218, 2))
C = Street((194.5, 105.9), (167.6, 147.9))
TOP = .13

# The planted island between the two levels in circus_stands.js (KERB, LOW).
garden = Polygon([(236.9, -11.4), (234.6, -8.7), (230.8, -6.1), (226.8, -3.3),
                  (222.8, -.3), (219.2, 2.8), (222.4, 5.6), (229, 2.4), (235, -.5),
                  (239, -2.5), (243.3, -4.5), (245.7, -6.2), (246.4, -7.4), (240.6, -10.4)])
protected = unary_union([garden, *(Polygon(p).buffer(0) for p in DUG)])
old = unary_union([Polygon(p[0], p[1:]).buffer(0)
                   for name in ('ferrers', 'font', 'nau', 'part_alta', 'rambla_vella',
                                'enrejolat', 'balco', 'rambla_east', 'rambla')
                   for p in json.load(open(laid_at(name)))['outline']])
built = houses().buffer(-.7, join_style='mitre')


def street(reach):
    free = reach.difference(built).difference(old).difference(protected)
    return max(polygons(free), key=lambda p: p.area)


turn = B.poly([(-2, -2), (3, -3), (23, -2), (33, -7), (39, -9),
               (39, 6.8), (25, 6), (4, 4.7), (-2, 2)])
vell = street(A.rect(-1, -4.2, 89, 3.6).union(turn))
clara = street(C.poly([(47.99, -9), (84, -9), (90, -5), (106, -4.5),
                       (106, 5.4), (72, 5.4), (68, 3.55), (47.99, 3.55)]))
outline = vell.union(clara)
assert outline.is_valid and outline.intersection(old.union(protected)).area < .001
plan = Plan(outline)
plan.lay('travertine', vell, TOP, A)
plan.lay('travertine', turn, TOP, B)
plan.iron('cover', B, [(4.95, 4, .26), (7.85, 3.85, .3), (8.65, 4.35, .45),
                       (14.8, 3.9, .32), (14.95, 4.7, .27), (20.8, 5, .34),
                       (22.1, 4.28, .42), (24.1, 1.65, .44)], TOP)
for u, v, width in [((24.95, 3.15), (25.7, -.5), .25), ((26.4, 3.45), (27.25, -1.8), .41)]:
    grate = Street(B.at(*u), B.at(*v))
    plan.lay('drain', grate.rect(0, -width/2, grate.len, width/2), TOP, grate)

# Match both kerbs at the cut across Santa Clara, s=48.
left = [(48, -6.63), (76, -6.5), (82, -5.6), (88, -3.2), (106, -2.9)]
right = [(48, 1.76), (70, 1.56), (88, 1.4), (106, 1.4)]
road = C.poly([*left, *reversed(right)]).intersection(clara)
plan.lay('yard', clara, TOP, C)
plan.lay('plate', C.rect(48, 0, 106, 6), TOP, C)
plan.lay('road', road, 0, C)
plan.kerb('lime', C, right, TOP, .27)
plan.kerb('lime', C, left[::-1], TOP, .27)
marks = Marks()
marks.line('yellow', 48, 1.4, 89.5, 1.05, .1)
marks.line('yellow', 82, -2.8, 89.5, -2.8, .12)
for s in (82, 89.5):
    marks.line('yellow', s, -2.8, s, 1.1, .12)
box = C.rect(82, -2.8, 89.5, 1.1)
for k in range(-2, 4):
    for sign in (-1, 1):
        s = 82 + 2.35 * k
        line = C.shape(LineString([(s, -2.8), (s + sign * 4.5, 1.1)]))
        plan.lay('yellow', line.buffer(.055).intersection(box), 0, C)
marks.lay(plan, C, road, ['yellow'])
ends = [B.end(39, -1, -1, 0, 8.5), C.end(106, 0, -1, 0, 6)]
plan.write('public/city/ground/trinquet.json', A, ends, sunk=TOP, fine=.55,
           beside=[old.intersection(outline.buffer(3))])
