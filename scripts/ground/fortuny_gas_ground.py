"""Fortuny, first 15 m from Gasòmetre. Run after gasometre_ground.py.

Panoramas 663, 666, 669 and 672 give the left kerb and the camera line.
The ortho gives the broken parking line. Estimate the right kerb behind
vehicles and continue the flower tiles and rose edging from the crossing.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

F = Street((-383.3, 281.9), (-375.3, 269.1))
FORTUNY = Street((-375.3, 269.1), (-348.1, 225.8))


def build():
    with open(laid_at('gasometre')) as source:
        gas = json.load(source)
    done = unary_union([Polygon(p[0], p[1:]) for p in gas['outline']])
    reach = F.rect(-2, -6.1, F.len, 5.2)
    free = reach.difference(houses().buffer(-.7, join_style='mitre'))
    outline = max(polygons(free.difference(done)), key=lambda p: p.area)
    assert outline.is_valid and outline.intersection(done).area < .001
    assert outline.boundary.intersection(done.boundary.buffer(.002)).length > 9

    carriageway = F.poly([(-2, -3.32), (0, -3.37), (16, -3.29),
                          (16, 1.83), (0, 1.80), (-2, 1.82)])
    road = outline.intersection(carriageway)
    side = outline.difference(carriageway)
    plan = Plan(outline)
    plan.lay('road', road, 0, F)
    plan.lay('flower', side, .12, F)
    plan.lay('rosy', side.intersection(carriageway.buffer(.77)), .12, F)
    plan.edges(side, road, 'lime', .12, .21)
    marks = Marks()
    marks.line('white', 10.35, .18, F.len, .12, .10, .85, .69)
    marks.lay(plan, F, road, ['white'])

    # Mirror the published fade while Gasòmetre still ends at this seam.
    ends = []
    for x, z, dx, dz, half in gas['ends']:
        if (x - F.a[0])**2 + (z - F.a[1])**2 < 4:
            ends.append([x, z, -dx, -dz, half])
    plan.write('public/city/ground/fortuny_gas.json', F, ends, sunk=.12,
               beside=[done.intersection(outline.buffer(4)), F.rect(F.len, -5.8, F.len+2, 5)],
               note='Estimated shaded pavement, border width, kerb height, right kerb behind vehicles and parking dash colour.')


if __name__ == '__main__':
    build()
