"""Escrivanies Velles. Run after Part Alta and Claustre.
Run 0554 shows paired diagonal cobble panels, a pale channel and slab walks,
then single panels past the turn. Repeat, margins and bend are estimates;
the orthophoto leaves the lane in shadow. Keep the existing terrain grade.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at


def build():
    m = Street((244.9, -241.7), (213.3, -261.8))
    neighbours = []
    for name in ('part_alta', 'claustre'):
        with open(laid_at(name)) as f:
            neighbours.extend(Polygon(p[0], p[1:]) for p in json.load(f)['outline'])
    beside = unary_union(neighbours)
    strip = m.poly([(-1, -3.35), (24, -2.2), (m.len, -3.3), (m.len, 1.6),
                    (31.25, 2.7), (31.25, 5.7), (27, 5.7), (-1, 3.7)])
    outline = strip.difference(houses().buffer(-.7)).difference(beside)
    plan = Plan(outline)
    wide = Street(m.at(0, .25), m.at(26, 1.65))
    narrow = Street(m.at(26, .84), m.at(m.len, -.88))
    plan.lay('flag', outline, .15, wide)
    turn = m.rect(26, -4, 39, 6)
    plan.lay('flag', turn, .15, narrow)
    for axis, length, width, rows, mask in (
            (wide, 26, 2.18, (-1.09, 1.09), outline.difference(turn)),
            (narrow, 12, 1.08, (0,), turn)):
        plan.lay('band', axis.rect(-1, -width, length + 1, width).intersection(mask), .15, axis)
        for i in range(round(length / 2)):
            s = 2 * i + 1
            for t in rows:
                panel = axis.rect(s - .89, t - .92, s + .89, t + .92)
                plan.lay('cobble', panel.intersection(mask), .15, axis, (s, t))
    plan.write('public/city/ground/escrivanies.json', m, [m.end(m.len, -.88, -1, 0, 3)],
               beside=[beside.intersection(outline.buffer(.25))], sunk=.15, fine=.55)


if __name__ == '__main__':
    build()
