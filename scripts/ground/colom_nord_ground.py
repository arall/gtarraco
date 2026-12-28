"""Cristòfor Colom from Rambla Nova. Run after Rambla West, Cajal Rambla and Governador Colom.

Local full panoramas 1863–1859, 1854–1850 and 1847–1846 show light
flush paving. The 5 cm ortho shows a darker central strip near s=75
between t=0 and 2.5. Estimate its continuation in shade, the slab sizes
and the transition to the Rambla road.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons


def build():
    axis = Street((-456.9, -69.2), (-504.6, 7.2))
    beside = []
    for name in ('rambla_west', 'cajal_rambla', 'governador_colom'):
        with open(laid_at(name)) as f:
            data = json.load(f)
        beside.extend(Polygon(p[0], p[1:]) for p in data['outline'])

    bounds = axis.poly([(-5, -12.5), (67, -10.5), (72, -12),
                        (axis.len, -12), (axis.len, 8.2), (14, 6),
                        (10, 12), (5, 12), (-5, 14)])
    free = bounds.difference(unary_union(beside))
    outline = max(polygons(free.difference(houses().buffer(-.7, join_style='mitre'))),
                  key=lambda p: p.area)
    plan = Plan(outline)
    paving = Street(axis.at(0, -.85), axis.at(90, 1.55))
    plan.lay('even', outline, 0, paving)
    plan.lay('slab', paving.rect(1, -1.25, 92, 1.25), 0, paving)
    plan.lay('road', axis.poly([(-5, -6.2), (1, -4), (1, 8), (-5, 15)]), 0, axis)
    # Governador reaches t=-9.71 at the south end. Clear all three joins
    # here, without importing the neighbours' distant free ends.
    ends = [axis.end(axis.len, -.55, -1, 0, 8.85)]
    contact = unary_union(beside).intersection(outline.buffer(.15))
    plan.write('public/city/ground/colom_nord.json', axis, ends, beside=[contact], sunk=0)


if __name__ == '__main__':
    build()
