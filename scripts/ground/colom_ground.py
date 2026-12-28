"""Cristòfor Colom from Prat to the market ramp. Run after Prat and Reding.

The cadastral fronts 2932411–19 stand at t=-6. Local 5 cm ortho shows
the west kerb near -4.6 before the shade. Estimate the shaded kerbs,
panot and height. Mirror Prat's existing fade across its terminal line.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons


def build():
    beside = []
    for name in ('prat', 'reding'):
        with open(laid_at(name)) as f:
            data = json.load(f)
        beside.extend(Polygon(p[0], p[1:]) for p in data['outline'])

    axis = Street((-590.1011, 133.1751), (-534.4611, 50.0851))
    bounds = axis.poly([(-1, -8.5), (6, -7), (102, -7), (102, 9),
                        (78, 10.5), (7, 10.5), (0, 8.5), (-1, 8.5)])
    free = bounds.difference(unary_union(beside).buffer(.001, join_style='mitre'))
    outline = max(polygons(free.difference(houses().buffer(-.7, join_style='mitre'))),
                  key=lambda p: p.area).simplify(.025)
    left = [(0, -5.5), (6, -4.6), (102, -4.6)]
    right = [(0, 5.5), (12, 5.5), (76, 4), (102, 4)]
    plan = Plan(outline)
    plan.lay('panot', outline, .12, axis)
    plan.lay('road', axis.poly(left + right[::-1]).intersection(outline), 0, axis)
    for line in (left[::-1], right):
        plan.kerb('lime', axis, line, .12, .18)
    ends = [axis.end(0, 0, 1, 0, 8.5), axis.end(102, -1, -1, 0, 7)]
    print(round(outline.area, 1), 'm²')
    plan.write('public/city/ground/colom.json', axis, ends, beside=beside)


if __name__ == '__main__':
    build()
