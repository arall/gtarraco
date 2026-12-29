"""Nau at the Pretori. Run after nau_ground.py.

Grey paving sampled in the 5 cm ortho and panoramas 7355714, 7355715,
7356217 and 7356218. Slab size and direction continue Nau by assumption.
The free edges across the square and towards Santa Anna are estimated.
"""
import json
import math

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, laid_at


def outline(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])


nau = Street((261.6, -36.7), (284.2, -11.5))
old = [outline('nau')]
# Stop at the MID–SW wall of the Pretori. The bed and the row of cones
# belong to circus_head.js; the paving meets the bed and runs under the cones.
bed = Polygon([(279.2, -13.8), (282, -10.7), (278.3, -7.3), (275.8, -8.7)])
# Use the rounded endpoints of Nau's s=34 cut, continuing under the corner house.
points = [(280.578, -8.05), (290.1, 1.2), (294.079, -5.266), (286.838, -13.664)]
area = Polygon(points).difference(old[0]).difference(bed)
plan = Plan(area)
plan.lay('slate', area, .15, nau, turn=math.pi / 2)
edges = [Street(a, b) for a, b in zip(points, points[1:])]
ends = [edge.end(edge.len / 2, 0, 0, -1, edge.len / 2) for edge in edges]
plan.write('public/city/ground/nau_east.json', nau, ends, beside=old, sunk=.15, fine=.55)
