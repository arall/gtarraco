"""Ventallols from Plaça del Fòrum. Run after part_alta_ground.py.

The three square fronts of forum_extra already stand on part_alta's veined
stone. Plates 3834601 (0, 5), 3834618 (1) and 3834617 (0) show flush
thresholds. Panoramas 7356182-85 show alternate narrow and broad courses
across the lane, with a slight skew; fall to the middle estimated.
Beyond s 17 the same courses are assumed up to the next opening at s 60.
The two side mouths at s 29 and 39 follow the house plan.
"""
import json
import math

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, polygons

lane = Street((349.55, -146.17), (343.74, -134.6))
square = json.load(open('public/city/ground/part_alta.json'))
old = unary_union([Polygon(p[0], p[1:]) for p in square['outline']])
reach = lane.rect(0, -4, 58, 4)
free = reach.difference(houses().buffer(-.7)).difference(old)
outline = max(polygons(free), key=lambda p: p.area)
plan = Plan(outline)
top = square['sunk']
plan.lay('slate', outline, top, lane, (6.1, 0), math.pi / 2 + .09)
plan.iron('drain', lane, [(8.2, -.09, .29, .41)], top)
plan.iron('cover', lane, [(12.15, -1.32, .12, .17), (12.88, -1.32, .12, .17)], top)
vale = [*lane.at(4, 0), *lane.at(57, -.2), 2, 2, .035, .2]
ends = [lane.end(58, 0, -1, 0, 4), lane.end(29, -4, 0, 1, 4),
        lane.end(39.5, 4, 0, -1, 5)]
plan.write('public/city/ground/forum.json', lane, ends,
           beside=[old.intersection(reach.buffer(1))], sunk=top, fine=.55, vales=[vale])
