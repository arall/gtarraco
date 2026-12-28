"""Run after unio_ground.py and corsini_ground.py. Same axis as GONZALEZ.
ICGC car mosaics 1632 and 1481, with 1729 at the asphalt crossing.
The centre is washed out in sunlight: carry the visible courses along the
street. Estimate the far zebra behind the van and keep the crossing flush.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons

G = Street((-212, 173.3), (-237.6, 157.7))


def previous(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])


unio, corsini = previous('unio'), previous('corsini')
done = unio.union(corsini)
reach = G.rect(17.9, -5, 166, 4.5).union(G.rect(81, -8, 95, 8))
free = max(polygons(reach.difference(houses())), key=lambda p: p.area)
outline = max(polygons(free.buffer(.7, join_style='mitre').intersection(reach).difference(done)), key=lambda p: p.area)
plan = Plan(outline)

# The walks at Unio stand 2 cm above terrain; Corsini is at grade.
plan.lay('flower', G.rect(17, -6, 82.5, 6), .02, G)
plan.lay('slab', G.rect(82.5, -9, 167, 9), 0, G)
plan.lay('slab', G.rect(80, -9, 82.5, 9), 0, G)
plan.lay('brick', G.poly([(17, -1.95), (80, -2.25), (80, 1.45), (17, 1.8)]), .02, G)
plan.lay('brick', G.poly([(80, -2.25), (166, -2.72), (166, .98), (80, 1.45)]), 0, G)
plan.lay('slate', G.poly([(90, -.55), (166, -.98), (166, -.61), (90, -.18)]), 0, G)

# The white bars run parallel to the cross street. Stone strips at its edges.
plan.lay('band', G.rect(84.95, -9, 90.13, 9), 0, G)
plan.lay('road', G.rect(85.2, -9, 89.88, 9), 0, G)
for i in range(5):
    s = 85.34 + i * .97
    for lo, hi in [(-6, -1.8), (1.3, 5.4)]:
        plan.lay('white', G.rect(s, lo, s + .46, hi), 0, G)

ends = []  # Both sides of the crossing continue in Fortuny.
assert outline.is_valid and outline.intersection(done).area < .001
for neighbour in (unio, corsini):
    assert outline.boundary.intersection(neighbour.boundary.buffer(.002)).length > 5
print('Area', round(outline.area, 2), 'm2')
plan.write('public/city/ground/governador.json', G, ends, beside=[done.intersection(outline.buffer(5))], sunk=0)
