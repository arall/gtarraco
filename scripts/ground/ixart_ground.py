"""Ixart after rambla_west and august. Run 1265, frames 1948, 1952,
1955, 1958, 1961 and 1962: rising asphalt and dashed parking margin.
Kerbs behind cars and the paving repeat are estimated from both mouths.
"""
import json

from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

from ground_plan import Street, Plan, Marks, houses, laid_at, polygons

F = Street((-300.09, -48.88), (-289.61, -65.77))
reach = F.rect(-3, -9.2, 23, 9)
beside, joins = [], []
for name in ('rambla_west', 'august'):
    with open(laid_at(name)) as source:
        data = json.load(source)
    beside.append(unary_union([Polygon(p[0], p[1:]) for p in data['outline']]))
    ends = [p for k in data['kerbs'] for p in (k['p'][0], k['p'][-1]) if reach.contains(Point(p))]
    left, right = sorted([((p-F.a) @ F.d, (p-F.a) @ F.n) for p in ends], key=lambda q: q[1])
    joins.append((left, right))

free = reach.difference(houses().buffer(-.7, join_style='mitre'))
outline = max(polygons(free.difference(unary_union(beside))), key=lambda p: p.area)
for neighbour in beside:
    assert outline.intersection(neighbour).area < .001
    assert outline.boundary.intersection(neighbour.boundary.buffer(.002)).length > 15

(a, b), (c, d) = joins
west = [c, (17, -4.33), (4, -4.06), a]
east = [b, (4, 4.2), (17, 3.98), d]
road = outline.intersection(F.poly(west + [(-3, a[1]), (-3, b[1])] + east + [(23, d[1]), (23, c[1])]))
plan = Plan(outline)
plan.lay('road', road, 0, F)
plan.lay('slab', outline.difference(road), .14, F)
plan.kerb('granite', F, east[:2], .14, .22)
plan.kerb('lime', F, east[1:], .14, .22)
plan.kerb('lime', F, west[:3], .14, .22)
plan.kerb('granite', F, west[2:], .14, .22)
marks = Marks()
marks.line('white', 11.3, 2.32, 21, 2.37, .1, .94, .52)
marks.lay(plan, F, road, ['white'])
seams = [g.intersection(outline.buffer(.5)) for g in beside]
plan.write('public/city/ground/ixart.json', F, [], beside=seams, sunk=.12, fine=.45,
           note='Estimated kerbs beneath parking, slab pattern and worn parking dashes.')
