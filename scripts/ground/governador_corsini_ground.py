"""West approach to Corsini. Run after corsini_ground.py.

7382159 ground projection: dark courses near t=-3.3 and +3.7, and a
diagonal at the side street. Estimate the shaded edge, stone sizes and
continuation to the square. Keep the existing terrain and flush paving.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at


G = Street((-454, 30.2), (-432.1, 43.2))
REACH = G.rect(0, -7.35, 26, 7.35)


def build():
    g = G
    with open(laid_at('corsini')) as f:
        square = json.load(f)
    done = unary_union([Polygon(p[0], p[1:]) for p in square['outline']])
    outline = REACH.difference(houses().buffer(-.7, join_style='mitre')).difference(done)
    assert outline.is_valid and outline.boundary.intersection(done.boundary.buffer(.002)).length > 14
    plan = Plan(outline)
    plan.lay('even', outline, 0, g)
    for a, b, width in [((0, -3.32), (26, -3.25), .38),
                        ((0, 3.6), (26, 3.88), .4),
                        ((13.9, -3.32), (19.8, -7.5), .36)]:
        strip = LineString([a, b]).buffer(width / 2, cap_style='flat')
        plan.lay('slate', g.shape(strip), 0, g)

    # 1437652205.14 and 1437652207.38 (run 2016): the grate runs from
    # the glass stair entrance towards Cobos, short of the crossing band.
    plan.lay('drain', g.rect(.9, -1.18, 11.6, -1.02), 0, g, (6.25, -1.1))

    # Colom reads this outline. Extend the cut just across the west seam.
    ends = [g.end(15.7, -7.35, 0, 1, 4.9)]
    plan.write('public/city/ground/governador_corsini.json', g, ends, sunk=0,
               beside=[done.intersection(outline.buffer(1)), g.rect(-.25, -7.35, .25, 7.35)],
               note='Stone sizes, shaded band, drain width, alignment and ends, and continuation towards Corsini estimated. Existing terrain retained.')


if __name__ == '__main__':
    build()
