"""Side lane by the three doors of c3736606. Run after claustre_ground.py.
Width and paving pattern estimated from panoramas 3888, 3890 and 3894.
"""
import json
from shapely.geometry import Polygon
from shapely.ops import unary_union
from ground_plan import Plan, Street


def build():
    lane = Street((241.51, -320.31), (229.21, -304.21))
    with open('public/city/ground/claustre.json') as f:
        main = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    outline = lane.rect(-1, -.08, lane.len, 3.65).difference(main)
    plan = Plan(outline)
    plan.lay('block', outline, .012, lane)
    plan.write('public/city/ground/claustre_lane.json', lane, [], beside=[main.intersection(outline.buffer(.2))], sunk=0)


if __name__ == '__main__':
    build()
