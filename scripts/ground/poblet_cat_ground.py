"""Run after catalunya_ground.py. Monestir de Poblet, local eyes 4365 and
4455 (1437632730.50 and 1437632731.31, sp_0861) and 5 cm ortho.
The grey walk widens behind the lamp. Estimate the kerbs behind cars,
the garage ramp and the paint concealed by traffic.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

A = Street((-230, -497), (-70, -341))
P = Street((-94.6, -404.3), (-86.2, -414.2))
# Include the straight/left arrow before the next crossing.
STOP = 21.7
with open('public/city/ground/catalunya.json') as f:
    done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
reach = P.rect(-10, -6, STOP, 7)
space = max(polygons(reach.difference(houses())), key=lambda p: p.area)
outline = space.buffer(.7, join_style='mitre').intersection(reach).difference(done)
left = [A.at(159.5, -22), P.at(0, -2.35), P.at(8, -2.15), P.at(STOP, -2.55)]
right = [A.at(164.5, -22), P.at(0, 2.6), P.at(STOP, 2.6)]
road = Polygon([A.at(159.5, -21), *left, *reversed(right), A.at(164.5, -21)]).intersection(outline)
side = outline.difference(road)
plan = Plan(outline)
plan.lay('road', road, 0, P)
paint = Marks()
paint.arrow(-6.3, -1.25, 0, 2.6)
paint.arrow(14.05, -1.05, 0, 4.65)
paint.line('white', 15.15, -1.05, 15.15, -1.65, .17)
paint.add('white', Polygon([(14.35, -1.6), (15.15, -1.97), (15.95, -1.6)]))
# The final dash turns towards the kerb before the garage.
paint.line('green', -5.9, .23, 4.5, .56, .1, .8, .8)
paint.line('green', 4.5, .56, 4.5, .96, .1)
paint.lay(plan, P, road, ['white', 'green'])
plan.lay('panot', side, .14, P)
# The two short ends are open. Follow Catalunya's kerbs from its t=-22 seam.
for edge in (left, right):
    plan.game_kerb('granite', LineString(edge), side, .14, .25)
# Garage c3437611CF5533E_6, between the service doors and the painted shutter.
dips = [[*P.at(6.32, 2.6), *P.n, 1.55, 1.45, .015]]
things = [['lamp', *P.at(3.8, -3.3), -P.angle]]
plan.write('public/city/ground/poblet_cat.json', P, [P.end(STOP, .5, -1, 0, 6.6)],
           beside=[done.intersection(outline.buffer(1.5))], sunk=.14, fine=.5, dips=dips,
           drop=['lamp'], things=things,
           note='Grey tile pattern, kerbs behind cars, ramp profile, lamp offset and paint dimensions estimated.')
