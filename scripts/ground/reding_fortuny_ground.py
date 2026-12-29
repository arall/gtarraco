"""Run after fortuny_ground.py for the first 13 m of Reding east of Fortuny.
Track 0483 (1261, 1264, 1268, 1270) follows t=.3 to .1. The 5 cm ortho
is in shadow. Estimate the flush block and gutter widths from Reding west
of the crossing; use the house fronts for the outer edges.
"""
import json
from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at

R = Street((-315.6, 183.8), (-305.1, 191.4))
with open(laid_at('fortuny')) as f:
    fortuny = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])

reach = R.rect(-1, -3.5, 12.96, 4.6)
outline = reach.difference(houses().buffer(-.7, join_style='mitre')).difference(fortuny)
assert outline.boundary.intersection(fortuny.boundary.buffer(.002)).length > 5
plan = Plan(outline)
plan.lay('slate', outline, 0, R)
plan.lay('brick', R.rect(-1, -1.25, 13, 1.75), 0, R)
for t in (-1.25, 1.75):
    plan.lay('even', R.rect(-1, t - .09, 13, t + .09), 0, R)
plan.lay('slate', R.rect(-1, .04, 13, .46), 0, R)
plan.write('public/city/ground/reding_fortuny.json', R,
           [R.end(12.96, .6, -1, 0, 4)], beside=[fortuny], sunk=0,
           note='Estimated flush block pattern, side courses and gutter widths in shade from the western stretch of Reding.')
