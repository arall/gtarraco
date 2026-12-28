"""Cobos. Run after governador_corsini_ground.py.

The fronts narrow from 8.2 to 7.9 m. Panoramas 1820, 1822, 1824, 1826
and 1828 show pale paving through the mouth, like 1830–1840 farther on.
The dark transverse course at s=-0.9 to -0.5 is on Governador's side.
The left edge is obscured in places at s=5–20; shade starts near t=1.8
on the right. Neither gives a reliable kerb line. Assume flush slabs.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at

C = Street((-436.3, 31.4), (-407.6, -16.1))


def build():
    with open(laid_at('governador_corsini')) as source:
        neighbour = json.load(source)
    done = unary_union([Polygon(p[0], p[1:]) for p in neighbour['outline']])
    free = C.rect(-2, -5, C.len, 4.8).difference(houses().buffer(-.7, join_style='mitre'))
    outline = free.difference(done)
    assert outline.is_valid and outline.boundary.intersection(done.boundary.buffer(.002)).length > 8
    plan = Plan(outline)
    plan.lay('even', outline, 0, C)
    ends = [C.end(C.len, 0, -1, 0, 5)]
    plan.write('public/city/ground/cobos.json', C, ends, sunk=0,
               beside=[done.intersection(outline.buffer(2))],
               note='Panoramas 1820–1828 confirm pale paving at the entrance. Slab size and flush finish along the obscured left and shaded right edges estimated. Existing terrain retained.')


if __name__ == '__main__':
    build()
