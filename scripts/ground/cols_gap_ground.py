"""West end of Plaça de les Cols. Run after part_alta_ground.py.
Run 0440 (1232.44) shows the cobbled grid and slab margin. Estimate the
hidden repeats and border widths by continuing the adjacent survey.
"""
import json
from shapely.geometry import Polygon
from shapely.ops import unary_union
from ground_plan import Plan, Street, houses


def build():
    m = Street((264.6, -205.4), (303.7, -181.3))
    net = Street(m.at(.2, -.5), m.at(20.2, .5))
    with open('public/city/ground/part_alta.json') as f:
        main = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    built = houses()
    outline = m.rect(-42, -12, -32.9, 5).difference(built.buffer(-.7)).difference(main)
    plan = Plan(outline)
    plan.lay('band', outline, .15, net)
    for i in range(-22, -15):
        for j in range(-6, 4):
            s, t = (i + .5) * 2.05, (j + .5) * 2.1
            plan.lay('cobble', net.rect(s - .915, t - .94, s + .915, t + .94), .15, net, (s, t))
    south = built.intersection(m.rect(-44, 1, -31, 8))
    for width, kind in ((2.05, 'cobbles'), (1.45, 'band'), (1.2, 'flag')):
        plan.lay(kind, south.buffer(width, join_style='mitre'), .15, net, (0, 2.6))
    plan.write('public/city/ground/cols_gap.json', m, [m.end(-42, 1, 1, 0, 3)],
               beside=[main.intersection(outline.buffer(.2))], sunk=.15, fine=.55)


if __name__ == '__main__':
    build()
