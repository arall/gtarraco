"""Run after Cristina. López Peláez by c3335104CF553X1, Figueres east.

Kerbs, paved crossing and paired beds from the ground projections of the
three cameras opposite the benches. Estimated hidden bed edges, crowns,
stone colour, bench offsets and the transition from Cristina's wide mouth.
"""
import json
from math import pi

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street


def build():
    street = Street((-217, -179), (-209, -168))
    with open('public/city/ground/cristina.json') as f:
        neighbour = json.load(f)
    mouth = unary_union([Polygon(p[0], p[1:]) for p in neighbour['outline']])
    x, z, dx, dz, half = next(e for e in neighbour['ends'] if abs(e[0]+218) < 1)
    # Mirror the neighbouring fade until the older mouth is surveyed again.
    ends = [[x, z, -dx, -dz, half], street.end(15, -6, -1, 0, 7)]
    outline = street.rect(-11, -12.8, 15, .5) - mouth
    plan = Plan(outline)
    top = .14
    road = street.poly([(-11, -11.65), (-7, -10), (0, -10), (15, -9.85),
                        (15, -4.8), (7, -4.8), (0, -4.95), (-7, -4.95),
                        (-10.1, -.55), (-11, -.55)]) & outline
    plan.lay('road', outline, 0, street)
    plan.lay('panot', outline - road, top, street)
    plan.lay('setts', street.rect(-10, -5.2, 15, .5) & (outline - road), top, street)
    crossing = street.rect(8.25, -12.8, 11.65, .5)
    plan.lay('setts', crossing, top, street)
    plan.edges((outline - road) | crossing, road - crossing, 'granite', top, .2)
    trees = []
    for a, b in [(-7, -3.15), (.35, 5.2)]:
        bed = street.rect(a, -4.55, b, -2.05)
        plan.lay('border', bed, top, street)
        plan.lay('ivy', bed.buffer(-.11), top, street)
        for s in (a+.68, b-.68):
            trees.append(dict(k='orange', at=street.at(s, -3.35), h=3.45,
                              low=1.95, w=2.35, full=.92, lean=[0, 0]))
    things = [['bench', *street.at(-2.69, -3.27), pi/2-street.angle],
              ['bench', *street.at(-.11, -3.27), -pi/2-street.angle],
              ['bin', *street.at(5.65, -3.2), 0]]
    plan.write('public/city/ground/figueres_patch.json', street, ends, sunk=top,
               trees=trees, rows=[[-8, 8, -5, 0]], things=things, drop=['bench', 'bin'],
               note='Estimated planting, stone pattern, bench offsets, crossing height and kerb transition to Cristina.')


if __name__ == '__main__':
    build()
