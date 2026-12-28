"""Pedestrian Lleida after Soler and Lleida Cross. Runs 1343 and 0418 and the 5 cm ortho
bracket the shaded passage. Estimate the slate and drain from Soler's end;
the sides follow the house lines to the estimated returns at the crossing.
"""
import json

from ground_plan import Plan, Polygon, laid_at
from lleida_cross_ground import passage_drop
from soler_ground import L, TOP


def build():
    # Use both published cuts, including their rounding to millimetres.
    with open(laid_at('soler')) as source:
        points = [p for ring in json.load(source)['outline'] for p in ring[0]]
    # House revisions can shift the northern corner along the cut.
    cut = [min(points, key=lambda p: sum((x-y)**2 for x, y in zip(p, L.at(30, t))))
           for t in (5.1, -6)]
    outline = Polygon([*cut,
                       L.at(45.42, -6), (-488.09, 152.2), (-489.603, 150.844),
                       (-496.415, 146.649), (-495.6, 143.65), L.at(45.42, 5.1)])
    beside = []
    for name, width in [('soler', 10.8), ('lleida_cross', 7.99)]:
        with open(laid_at(name)) as source:
            parts = [Polygon(p[0], p[1:]) for p in json.load(source)['outline']]
        assert sum(outline.intersection(p).area for p in parts) < .001
        assert sum(outline.boundary.intersection(p.boundary).length for p in parts) > width
        beside.extend(parts)
    plan = Plan(outline)
    plan.lay('slate', outline, TOP, L)
    plan.lay('drain', L.rect(29, -2.1, 54, -1.96).intersection(outline), TOP, L)
    plan.write('public/city/ground/lleida_east.json', L, [], beside=beside,
               dips=[passage_drop()],
               note='Estimated slate courses, corner returns, flush apron slope and continuation of the Soler drain in shade.')


if __name__ == '__main__':
    build()
