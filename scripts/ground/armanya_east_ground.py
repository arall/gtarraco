"""Run after pons_ground.py. Armanyà from the eastern junction to its s=128.
Local eyes 871, 858, 870 and 887 show the central strip widening from
about 2.8 to 3.4 m. The 5 cm ortho and parcels locate the openings.
Estimate the shaded margins and the continuation across the junction
near s=98 from eyes 911 and 920 and the three flush bands in Pons.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons

A = Street((14, 309.4), (-99.4, 241.4))
with open(laid_at('pons')) as f:
    done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])

reach = A.rect(0, -3.7, 132.4, 3.9)
space = max(polygons(reach - houses()), key=lambda p: p.area)
outline = (space.buffer(.7, join_style='mitre') & reach) - done
plan = Plan(outline)

# Opposite direction to Pons: slabs on the left, flower tiles on the right.
left = [(0, -1.3), (20, -1.3), (57, -1.5), (87, -1.7), (98, -1.75), (133, -1.21)]
right = [(0, 1.5), (20, 1.5), (57, 1.55), (87, 1.75), (98, 1.65), (133, 2.19)]
plan.lay('flower', outline, .14, A)
plan.lay('slab', A.poly(left + [(133, -5), (0, -5)]), .14, A)
plan.lay('brick', A.poly(left + right[::-1]), .14, A)

ends = [A.end(0, 0, 1, 0, 5), A.end(98, 3.9, 0, -1, 5),
        A.end(98, -3.7, 0, 1, 9), A.end(120, -3.7, 0, 1, 2.5)]
plan.write('public/city/ground/armanya_east.json', A, ends,
           beside=[done.intersection(outline.buffer(5))], sunk=.12)
