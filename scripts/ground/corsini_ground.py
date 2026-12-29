"""Plaça Corsini. Run python scripts/ground/corsini_ground.py after reding_ground.py.

Same axes as Reding. Ground projections (2.12 m): 7382137-43, 7351373-75
along the market, 7350757-58 and 7396959-60 at the eastern mouth. The
5 cm ICGC ortho gives the two bands crossing the part under the terraces
and the outline of the car park ramp. Keep the ramp at grade until it has
walls and a separate height model. The same applies to the market steps.
"""
import json
import math
import sys

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, cleared, houses, polygons, rings
from governador_corsini_ground import REACH as west_approach
from reding_ground import R


def build():
    path = 'public/city/ground/corsini.json'
    ends = [R.end(83, -75, 0, 1, 10), R.end(64, -15.5, 0, -1, 28)]
    if '--keep-outline' in sys.argv:
        # Update only the seam when the local parcels have moved.
        with open(path) as f:
            data = json.load(f)
        outline = unary_union([Polygon(p[0], p[1:]) for p in data['outline']])
        beside = west_approach.intersection(outline.buffer(1))
        data['ends'] = [[round(float(v), 4) for v in e] for e in ends]
        data['clear'] = [rings(p) for p in polygons(cleared(outline.buffer(.02).union(beside), ends))]
        with open(path, 'w') as f:
            json.dump(data, f, separators=(',', ':'))
        return
    with open('public/city/ground/reding.json') as f:
        reding = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    bounds = R.poly([(20, -64), (73, -64), (74, -75), (92, -75),
                     (92, -63), (110, -63), (110, -53), (98, -53),
                     (92, -47), (92, -15.5), (34, -15.5), (34, -46), (20, -46)])
    outline = bounds.difference(houses().buffer(-.7, join_style='mitre')).difference(reding.buffer(.001))
    plan = Plan(outline)
    plan.lay('even', outline, 0, R, (0, -4.5))

    def strip(a, b, width=.42, kind='slate'):
        angle = math.atan2(b[1] - a[1], b[0] - a[0])
        shape = LineString([a, b]).buffer(width / 2, cap_style='flat')
        plan.lay(kind, R.shape(shape), 0, R, a, angle)

    # Dark courses on the north side and around the end of the market.
    for a, b in [((19, -58), (53, -58.7)), ((23, -62), (26.2, -58)),
                 ((28.5, -63), (24.3, -53)), ((40, -63), (40.4, -51.4)),
                 ((19, -51), (40.4, -51.4)), ((37.4, -46.6), (50.5, -54.4)),
                 ((41.3, -34.5), (70.8, -35.2)), ((41.4, -28), (65, -28.7)),
                 ((45.8, -16.7), (56.2, -62)), ((70.1, -14), (62.3, -55)),
                 ((45.5, -16.6), (52, -16)), ((52, -16), (54.8, -15.3)),
                 ((79.5, -15.3), (83.5, -21.2))]:
        strip(a, b)

    # The slot follows the stone border round the corner and along the ramp.
    edge = [(20, -51), (38.1, -51.3), (39.1, -51.1), (39.9, -50.5),
            (40.5, -49.6), (40.7, -48.4), (41.4, -22.2)]
    gutter = LineString(edge)
    plan.lay('slate', R.shape(gutter.buffer(.23, cap_style='flat')), 0, R)
    plan.lay('drain', R.shape(gutter.buffer(.08, cap_style='flat')), 0, R)
    strip((41, -21.8), (41, -15.3))
    strip((44.3, -22), (44.3, -15.3), .16, 'drain')
    strip((75, -55.4), (110, -55.7), .17, 'drain')
    strip((76.5, -58.7), (110, -59), .16, 'drain')
    plan.iron('cover', R, [(36.7, -49.5, .82), (39, -61.1, .73),
                           (53.2, -43.2, .75), (55, -19.5, .67), (69.8, -58.9, .8)], 0)
    plan.lay('concrete', R.rect(57, -58.7, 74.6, -55), 0, R)

    # Reding already fades at t=-15.5. Match it without clearing terrain
    # beneath that fade. Remove both facing ends together if joining later.
    # Use the approach geometry directly: its JSON is built after the square.
    beside = west_approach.intersection(outline.buffer(1))
    plan.write('public/city/ground/corsini.json', R, ends, beside=[beside], sunk=0,
               note='Slab sizes and tones approximate. Bands interpolated beneath tables and in shadow. Parking ramp and market steps at grade; only visible runs of drains included.')


if __name__ == '__main__':
    build()
