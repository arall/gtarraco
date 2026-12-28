"""Run after nau_ground.py. The western junction is in ferrers.json, the
street in nau.json up to s=58, and the raised walk in circus_stands.js.
Continue the 40 cm courses through Santa Anna and the head of Peixateria.
Panoramas 7355732-34 and 7355719; southern limit beyond the deck estimated.
At integration omit the ENR_E end (259.3312, -16.7192) of nau.json.
"""
import json
import math

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, polygons

street = Street((211.9, -50.1), (264.9, -12.8))
nau = json.load(open('public/city/ground/nau.json'))
old = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in nau['outline']])
# Start just inside the old outline to use the exact rounded common edge.
reach = street.poly([(57.99, -3.64), (73, -4.1), (73, 4.8),
                     (68, 4.8), (63, 7), (57.99, 7)])
free = reach.difference(houses().buffer(-.7, join_style='mitre')).difference(old)
outline = max(polygons(free), key=lambda p: p.area)
plan = Plan(outline)
top = nau['sunk']
plan.lay('travertine', outline, top, street, turn=math.pi / 2)
plan.iron('cover', street, [(59.4, -2.52, .3), (62.36, -1.65, .52),
                            (63.95, -2.47, .21), (64.88, -2.48, .2),
                            (61.46, 3.52, .31), (61.96, 3.6, .35)], top)
plan.iron('lid', street, [(67.88, 4.55, .28)], top)
ends = [street.end(73, .35, -1, 0, 5), street.end(60.5, 7, 0, -1, 2.5)]
plan.write('public/city/ground/enrejolat.json', street, ends,
           beside=[old.intersection(reach.buffer(4))], sunk=top, fine=.55)
