"""Méndez Núñez from Armanyà to Pons d'Icart. Run after pons_ground.py.
Run 2061 shows pale panels between red margins and an off-centre red
strip, with four posts across the Pons mouth. Panel spacing, joints and
post offsets are estimates. Both mouths are cut against the Pons survey.
"""
import json

from shapely import set_precision
from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons

M = Street((-156.7, 213.2), (-189.9, 267.5))
reach = M.rect(-1, -5.2, M.len + 1, 5.5)


def mendez_outline(walls, done):
    space = max(polygons(reach.difference(walls)), key=lambda p: p.area)
    return set_precision(space.buffer(.7, join_style='mitre').intersection(reach).difference(done), .001)


if __name__ == '__main__':
    with open(laid_at('pons')) as f:
        done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
    outline = mendez_outline(houses(), done)
    plan = Plan(outline)
    plan.lay('redtile', outline, .14, M)
    # Leave the red frame continuous around both files of pale panels.
    panels = [M.rect(s, t0, s + 4.2, t1)
              for s in (3 + 5 * i for i in range(12))
              for t0, t1 in [(-3.2, .8), (1.6, 3.6)]]
    panels.extend(M.rect(.6, t0, 2.2, t1) for t0, t1 in [(-3.2, .8), (1.6, 3.6)])
    plan.lay('evenpale', unary_union(panels), .14, M, (0, .8))
    posts = [['bollard', *[round(float(v), 2) for v in M.at(63.2 - .07 * t, t)], 0]
             for t in (-2.4, -.8, .8, 2.4)]
    plan.write('public/city/ground/mendez_pons.json', M, [],
               beside=[done.intersection(reach.buffer(4))], sunk=.12,
               things=posts, drop=['bollard'],
               note='Run 2061: estimated panel spacing, tile sizes and post offsets.')
