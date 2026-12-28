"""Fortuny from Rambla Nova through the crossing at Reding.
Run after rambla_ground, governador_ground and reding_ground. ICGC track
1729 projected at 2.12 m: interpolate kerbs under parked cars. The ramps
to the level crossings and the width of the side walks in shade are estimates.
Beyond s 138 the house fronts stay 8.9 m apart to s 182. Estimate the
kerbs parallel to those fronts, keeping the 5.13 m road; omit unseen paint.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from cervantes_soler_ground import FORTUNY
from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

F = Street((-248.58, 73.46), (-343, 218))


def previous(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])


neighbours = [previous(n) for n in ('rambla', 'governador', 'reding')]
done = unary_union(neighbours)
reach = F.poly([(-.2, -2), (119, -4), (138, -4), (182, -5), (182, 7), (120, 8), (-.2, 10)])
free = max(polygons(reach.difference(houses())), key=lambda g: g.area)
outline = unary_union([p for p in polygons(free.buffer(.7, join_style='mitre').intersection(reach).difference(done))
                       if p.intersects(F.rect(0, 2, 182, 4))])
plan = Plan(outline)
left = [(-1, 1.9), (3, 1.68), (7, 1.02), (22, .78), (58, .08), (75, -.27), (100, -.8), (121, -1.18), (139, -1.52)]
right = [(-1, 6.42), (22, 6.03), (58, 5.4), (75, 5.02), (100, 4.42), (121, 3.94), (139, 3.61)]
left.append((183, -2.15))
right.append((183, 2.98))
cross = F.poly([(124.5, -5), (133.7, -5), (132, 0), (131.8, 7), (126.2, 7), (126, 0)])
road = F.poly(left + right[::-1]).union(cross).intersection(outline)
side = outline.difference(road)
plan.lay('slab', side, .14, F)
plan.lay('road', road, 0, F)
plan.edges(side, road, 'granite', .14, .25)

m = Marks()
m.line('yellow', 73, 1.68, 87, 1.38, .13, .86, .51)
m.line('yellow', 104, 1, 117, .73, .13, .86, .51)
m.line('white', 75, 3.04, 81, 2.91, .1, 2, 1.8)
m.zebra(123.4, 126.2, .14, 4, .94)
m.zebra(130, 135.2, -.81, 5, .94)
m.line('white', 136.1, -.3, 136.1, 3.4, .17)
m.lay(plan, F, road, ['yellow', 'white'])

# Raise pavement and paint together to meet the flush neighbouring plans.
for centre, half in [(66.45, 8.3), (129, 5)]:
    base = [p for p in plan.pieces if p[2] == 0 and p[0] != 'void']
    for i in range(12):
        width = half + (11 - i) * .22
        strip = F.rect(centre - width, -6, centre + width, 11)
        for kind, shape, h, origin, angle in base:
            if shape.intersects(strip):
                plan.pieces.append((kind, shape.intersection(strip), (i + 1) * .01, origin, angle))

continuation = FORTUNY.rect(49, -5.75, 52, 4.7)
# Use the mouth directly: reding_fortuny_ground runs after Fortuny.
east = Street((-315.6, 183.8), (-305.1, 191.4))
mouth = east.rect(-1, -3.5, 3, 4.6).difference(houses().buffer(-.7, join_style='mitre'))
assert outline.is_valid and outline.intersection(done).area < .001
for g in neighbours:
    seam = outline.boundary.intersection(g.boundary.buffer(.002)).length
    print('Join', round(seam, 2))
    assert seam > 4
print('Area', round(outline.area, 2))
plan.write('public/city/ground/fortuny.json', F, [], beside=[done.intersection(outline.buffer(5)), mouth, continuation], sunk=.12)
