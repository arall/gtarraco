"""Run after Nau and Part Alta. Destral, second stretch, local run 0554.
Transverse bands near s 6, 15.2 and 24.4; intermediate positions and
frame widths inferred from the repeat and the adjoining Nau survey.
Extension: run 0554 shows a wider pebble strip and rows at 2 and 11.2 m.
"""
import json
import math

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at

lane = Street((238.6, -88.6), (254.2, -109.2))
with open(laid_at('nau')) as f:
    nau = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
with open(laid_at('part_alta')) as f:
    upper = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
tail = Street(lane.b, (261.5, -118.4))
reach = lane.rect(-.5, -3, lane.len, 3).union(tail.rect(-.1, -3, tail.len, 3))
space = reach.difference(houses())
free = next(p for p in getattr(space, 'geoms', [space]) if p.intersects(lane.rect(1, -.1, 2, .1)))
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(nau).difference(upper)
plan = Plan(outline)
plan.lay('block', outline, .15, lane)

# The strip moves slightly right as the walls open out.
def band(a, b, half):
    def centre(s):
        return -.13 + .006 * s
    return lane.poly([(s, centre(s) + side * half) for s, side in
                      [(a, -1), (b, -1), (b, 1), (a, 1)]])

plan.lay('cobbles', band(-1, lane.len, .80), .15, lane)
rows = [-.1 + i * 3.06 for i in range(9)] + [lane.len + 2]
for a, b in zip(rows, rows[1:]):
    plan.lay('strip', band(a + .38, min(b - .38, lane.len), .47), .15, lane)
    if b < lane.len:
        plan.lay('row', band(b - .07, b + .07, .80), .15, lane, (b, 0), math.pi / 2)

def panel(a, b, half):
    def edge(s, side):
        if s == 0:
            return lane.at(lane.len, -.13 + .006 * lane.len + side * (.8 if half > 1 else .47))
        return tail.at(s, .07 - .009 * s + side * half)
    return Polygon([edge(a,-1), edge(b,-1), edge(b,1), edge(a,1)])

plan.lay('cobbles', panel(0, tail.len, 1.28), .15, tail)
for a, b in [(0, 1.62), (2.76, 4.64), (5.34, 7.74), (8.38, 10.8), (11.56, tail.len)]:
    plan.lay('strip', panel(a, b, .94), .15, tail)
for s in (2, 5, 8.08, 11.2):
    plan.lay('row', panel(s-.07, s+.07, 1.28), .15, tail, (s, 0), math.pi / 2)

plan.write('public/city/ground/destral.json', lane, [tail.end(tail.len, 0, -1, 0, 3)],
           beside=[nau, upper.intersection(outline.buffer(1))], sunk=.15, fine=.55,
           note='Frame widths, widening at the join and shaded rows at 5 and 8 m along the extension estimated from neighbouring panels.')
