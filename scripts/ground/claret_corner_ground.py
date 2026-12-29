"""Run after Claret. Catastro 3038203CF5523F shows the walk and parked
cars along the 41.56 m side. Continue the Claret kerb tip 2.45 m from
the wall; estimate its straight course and one parking width only.
"""
import json
from shapely.geometry import Polygon
from shapely.ops import unary_union
from ground_plan import Plan, Street

A = Street((-576.79, -357.93), (-553.86, -392.58))
with open('public/city/ground/claret.json') as f:
    old = json.load(f)
mouth = unary_union([Polygon(r[0], r[1:]) for r in old['outline']])
outline = A.rect(-4, -.6, 41.56, 4.65).difference(mouth)
walk = outline.intersection(A.rect(-5, -1, 42, 2.45))
road = outline.difference(walk)
plan = Plan(outline)
plan.lay('road', road, 0, A)
plan.lay('panot', walk, .13, A)
plan.edges(walk, road, 'lime', .13, .23)
ends = [A.end(41.56, 2, -1, 0, 3), A.end(20, 4.65, 0, -1, 25)]
plan.write('public/city/ground/claret_corner.json', A, ends,
           beside=[mouth.intersection(A.rect(-6, -2, 1, 6))], sunk=.13, fine=.8,
           note='Estimated panot and kerb continuation behind parked cars; parking strip width estimated.')
