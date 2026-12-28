"""Carrer Sant Antoni Maria Claret. Run after Catalunya and Figueres.

ICGC orto-local-rgb-vigents at 10 cm, 290 m squares centred at A100,
A300 and B100. Panoramas 7400313 and 7344576 show the crossings; 7396568
and 7396588 show the angled parking and narrow lane under the trees.
"""
import json

from shapely import set_precision
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons
from figueres_ground import CLARET as A, surveyed_outline

B = Street((-718.4, -587.4), (-743.3, -731.9))
TOP = .13


def path(straight, bend):
    return [A.at(*p) for p in straight] + [B.at(*p) for p in bend]


with open('public/city/ground/catalunya.json') as f:
    done = unary_union([Polygon(r[0], r[1:]).buffer(0) for r in json.load(f)['outline']])

# The curved stretch moves eight metres left of its chord. Include the mouths
# of the cross streets, with the pavement carried into the building fronts.
reach = unary_union([A.rect(-3, -9, 390, 9), A.rect(90, 8, 118, 16),
                     A.rect(224, -16, 265, 16), A.rect(265, 8, 385, 13),
                     B.poly([(-2,-9), (28,-15), (78,-17), (114,-15), (150,-9),
                             (181,17), (171,28), (143,10), (99,5), (48,5),
                             (40,16), (22,16), (18,9), (-2,12)])])
centre = LineString(path([(0,0), (366,0)], [(0,0), (30,-5.6), (78,-8),
                                           (115,-5.8), (148,0), (167,18)]))
free = unary_union([p for p in polygons(reach.difference(houses())) if p.intersects(centre)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).simplify(.015)
# Resolve millimetre slivers before the JSON writer rounds the vertices.
outline = set_precision(set_precision(outline.difference(done.buffer(.001, join_style='mitre')), .001), 0)

with open('public/city/ground/figueres.json') as f:
    fig = json.load(f)
mouth = unary_union([Polygon(r[0], r[1:]).buffer(0) for r in fig['outline']]) & A.rect(-12,-14,26,14)
outline = surveyed_outline('claret', outline)
outline = set_precision(set_precision(outline.difference(mouth), .001), 0)
# Start both kerbs at the actual rounded endpoints exported by Figueres.
tips = sorted((p for k in fig['kerbs'] for p in (k['p'][0], k['p'][-1])
               if 19 < (p - A.a) @ A.d < 22 and abs((p - A.a) @ A.n) < 6))
west, east = tips
left = [west] + path([(27,-5), (78,-5), (83,-4.5), (124,-4.5),
             (128,-5), (216,-5), (230,-6), (235,-17), (251,-17), (258,-7),
             (268,-5.7), (331,-5.4), (366,-4.9)],
            [(0,-4.6), (30,-10.1), (58,-12), (88,-12.4), (110,-10.8),
             (128,-8.6), (146,-4.2), (157,3), (179,23)])
right = [east] + path([(27,5.1), (78,5), (84,4.6), (92,6),
              (99,17), (112,17), (117,6), (122,3.8), (175,3.9), (183,5),
              (215,5), (231,11), (236,17), (256,17), (265,6), (272,6.6),
              (320,6.6), (363,5.8)],
             [(0,6), (19,2.4), (25,17), (36,17), (44,2), (70,-1),
              (95,-.6), (115,1), (137,4.4), (145,6.7), (169,26)])
lane = Polygon(left + right[::-1])
assert lane.is_valid and outline.is_valid
road = outline.intersection(lane)
side = outline.difference(lane)
plan = Plan(outline)
plan.lay('road', road, 0, A)
plan.lay('panot', side, TOP, A)
plan.lay('panot', side.intersection(B.rect(0,-19,185,29)), TOP, B)
plan.lay('redtile', side.intersection(A.rect(250,5,378,14)), TOP, A)
plan.edges(side, road, 'lime', TOP, .23)

m = Marks()
# Figueres owns the oblique crossing at the south end.
for s in (83, 121.5):
    m.zebra(s-1.9, s+1.9, -4, 9)
m.bars([80], -4.7, 4.7, .36)
for i in range(17):
    m.line('white', 97+i, 6.1, 99+i, 10.8, .47)
m.line('white', 99, 11.5, 113, 11.5, .4)
for s in (231, 235, 264, 268):
    m.dots(s-1.6, -6, s+1.6, 6)
m.bars([263], -5, 5, .38)
m.lay(plan, A, road, ['white'])
turn = Marks()
for i in range(7):
    turn.line('white', 155-i*.8, 3+i, 158-i*.8, 5+i, .45)
turn.lay(plan, B, road, ['white'])

dips = [[*A.at(s,t), *(A.n*back), 2.1, 1.5, .015]
        for s in (83,121.5) for t,back in [(-4.5,-1), (4.6 if s==83 else 4,1)]]
ends = [A.end(104,16,0,-1,14.1),
        A.end(244.5,-16,0,1,20.6), A.end(244.5,16,0,-1,20.6),
        B.end(31,16,0,-1,9.1)]
plan.write('public/city/ground/claret.json', A, ends, beside=[mouth], sunk=TOP, fine=.8, dips=dips,
           note='Kerbs interpolated under trees and parked cars; tile types, rise and crossing widths estimated. Hidden markings and STOP lettering omitted.')

# Plan expands both sides of a seam. Keep only Figueres' allowance here.
with open('public/city/ground/claret.json') as f:
    data = json.load(f)
for key in ('areas', 'plain'):
    mask = unary_union([Polygon(a['p'][0], a['p'][1:]).buffer(0) for a in fig[key]])
    output = []
    for a in data[key]:
        shape = Polygon(a['p'][0], a['p'][1:]).buffer(0)
        if not shape.intersects(mask):
            output.append(a)
            continue
        for p in polygons(shape - mask):
            output.append(dict(a, p=[list(r.coords)[:-1] for r in [p.exterior, *p.interiors]]))
    data[key] = output
with open('public/city/ground/claret.json', 'w') as f:
    json.dump(data, f, separators=(',', ':'))
