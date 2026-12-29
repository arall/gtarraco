"""After mallorca_ground.py. Continue its estimated panot and level to the
local/city.json wall c2831103CF5523B_4, allowing 0.7 m under the house.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan
from mallorca_ground import M, TOP


def build():
    wall = LineString([(-699.42, 181.68), (-688.97, 184.49)])
    with open('public/city/ground/mallorca.json') as f:
        mallorca = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    strip = wall.buffer(.7, cap_style='flat').difference(mallorca)
    assert strip.is_valid and mallorca.union(strip).buffer(.001).covers(wall)
    plan = Plan(strip)
    plan.lay('panot', strip, TOP, M)
    plan.write('public/city/ground/mallorca_sud.json', M, [], sunk=TOP,
               beside=[mallorca.intersection(strip.buffer(5))],
               note='Mallorca panot and estimated level continued to c2831103CF5523B_4.')


if __name__ == '__main__':
    build()
