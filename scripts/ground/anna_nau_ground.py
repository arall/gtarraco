"""Santa Anna beside the Pretori. Run after nau_ground.py.

The two lids at the mouth are from the 5 cm ortho. Panoramas 2252,
2261, 2270 and 2276 show a continuous grey surface. Slab size, course
direction and the continuation under the camera are estimated from Nau.
"""
import json
import math

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses

anna = Street((290.3, -8.1), (301.7, -23.3))
with open('public/city/ground/nau.json') as f:
    nau = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])

# MID to NW in circus_head.js bounds the east side, absent from houses().
reach = anna.poly([(0, -8), (2.5, -8), (3, -3.2), (19, -3.2),
                   (19, 5.1), (16.76, 5.54), (1.56, 5.94), (0, 6.2)])
free = reach.difference(houses()).difference(nau)
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(nau)
plan = Plan(outline)
plan.lay('slate', outline, .15, anna, (0, 0), math.pi / 2)
plan.iron('lid', anna, [(.55, -1.85, .33), (2.18, -1.51, .31)], .15)
ends = [anna.end(0, .5, 1, 0, 6), anna.end(19, 1, -1, 0, 4.5)]
plan.write('public/city/ground/anna_nau.json', anna, ends, beside=[nau], sunk=.15, fine=.55)
