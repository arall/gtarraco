"""Méndez Núñez between the Rambla and Pons surveys. Run after both.
Eye 853 shows the flush red frame and pale panels at Armanyà. The 5 cm
ortho shows transverse bands about 5 m apart. Estimate shaded widths and
tile sizes from the southern block. No cameras inside this stretch;
keep the terrain grade (35.8 to 32.9 m along the axis).
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons

M = Street((-122.82, 158.31), (-156.7, 213.2))
reach = M.rect(-3, -5.5, 56, 5.5)

def nord_outline(walls, done):
    space = max(polygons(reach - walls), key=lambda p: p.area)
    return (space.buffer(.7, join_style='mitre') & reach) - done

if __name__ == '__main__':
    neighbours = []
    for name in ('rambla', 'pons'):
        with open(laid_at(name)) as f:
            rings = json.load(f)['outline']
        neighbours.append(unary_union([Polygon(p[0], p[1:]).buffer(0) for p in rings])
                          .intersection(reach.buffer(5)))

    outline = nord_outline(houses(), unary_union(neighbours))
    plan = Plan(outline)
    plan.lay('redtile', outline, .14, M)
    panels = [M.rect(s, t0, s + 4.2, t1) for s in range(0, 51, 5)
              for t0, t1 in [(-3.2, .8), (1.6, 3.6)]]
    plan.lay('evenpale', unary_union(panels), .14, M, (0, .8))
    plan.write('public/city/ground/mendez_nord.json', M, [], beside=neighbours, sunk=.12,
               note='Eye 853 and ortho: estimated panel widths, phase and tile sizes in shade.')
