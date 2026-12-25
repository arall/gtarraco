"""Pau Casals, on August's C axis, between august.json and rambla_west.json.
Plate c3134508CF5533C and ICGC eyes 2588 to 2548. The right kerb behind
cars, pit sizes and the last metres of both kerbs at the oblique cut of the
older Rambla survey are estimates. Keep only the western mouth of its end.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons, smooth

C = Street((-311.5, -139.4), (-375.2, -111.4))
TOP = .14


def previous(name):
    with open(f'public/city/{name}.json') as f:
        return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])


august, rambla = previous('august'), previous('rambla_west')
done = august.union(rambla)
# The garden wall on the left is absent from the building footprints.
reach = C.poly([(57.95, -9.71), (77, -10.42), (79, -8), (92, 10.36), (92, 11), (57.95, 11)])
free = max(polygons(reach.difference(houses())), key=lambda g: g.area)
outline = max(polygons(free.buffer(.7, join_style='mitre').intersection(reach).difference(done)), key=lambda g: g.area)
plan = Plan(outline)
left = [(57, -6.43), (58, -6.37), (72, -5.59), *smooth([(78, -5.19), (79.6, -5.05), (80.4, -4.3), (81.5, -2.1)]), (83.36, -.49), (85, 1)]
right = [(57, 2.88), (58, 2.94), *smooth([(61, 3.14), (63, 3.24), (64, 4.26), (65.5, 4.45)]), (83, 5.57), (87.92, 6.62), (90, 7)]
road = C.poly(left + [(91, 2)] + right[::-1]).intersection(outline)
side = outline.difference(road)
plan.lay('brick', side, TOP, C)
plan.lay('road', road, 0, C)
plan.kerb('lime', C, left[1:-1][::-1], TOP, .27)
plan.kerb('lime', C, right[1:-1], TOP, .27)

m = Marks()
m.line('blue', 58, 2.18, 68.15, 2.85, .12, 1, 1.15)
m.line('blue', 68.15, 2.85, 68.08, 3.6, .12)
m.line('yellow', 68.3, 2.86, 88, 4.18, .13, 1.08, .46)
m.line('yellow', 58, -4.55, 84.4, -2.84, .16, .73, .41)
for i in range(6):
    m.line('yellow', 58 + i, -6.25 + .06 * i, 58.55 + i, -6.68 + .06 * i, .36)
m.lay(plan, C, road, ['blue', 'yellow'])

pits = [(61.1, -7.37), (66.8, -7.12), (72.9, -6.79), (78.6, -6.5), (73.2, 6.47)]
for s, t in pits:
    plan.lay('pit', C.rect(s - .41, t - .41, s + .41, t + .41), TOP - .07, C, (s, t))

assert outline.is_valid and all(outline.distance(g) < .001 and outline.intersection(g).area < .001 for g in (august, rambla))
print('Area', round(outline.area, 2), 'm2')
plan.write('public/city/casals.json', C, [], beside=[done.intersection(outline.buffer(5))],
           sunk=.12, pits=[C.at(s, t) for s, t in pits])
