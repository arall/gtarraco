"""The yards of the Teresian school by the Rambla (house c3233502CF5533C), between its walls, its fences and the neighbours.

The outline comes from the fences described in local/fronts; the ball court from the orthophoto, 0.5 m sure. The ground itself is
plain on purpose: from the street only its colour is seen. Writes public/city/ground/yards.json.
"""
import json
import math

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses

EAST, SOUTH, NORTH = Street((-221.17, 13.65), (-196.0, -24.8)), Street((-275.0, -17.8), (-221.17, 13.65)), Street((-251.0, -60.8), (-196.0, -24.8))
WALL = Street((-230.6, -8.7), (-214.0, -33.9))
plot = Polygon([EAST.at(0, 0), EAST.at(EAST.len, 0), NORTH.at(0, 0), (-259.2, -50.2), (-279.0, -20.4), SOUTH.at(0, 0)])
rambla = unary_union([Polygon([c for c in p[0]], p[1:]) for p in json.load(open('public/city/ground/rambla.json'))['outline']])
free = plot.difference(houses())
free = unary_union([p for p in getattr(free, 'geoms', [free]) if p.area > 12])
plan = Plan(free.buffer(.4, join_style='mitre').intersection(plot.buffer(.02)).difference(rambla.buffer(-.1)))
H = .01
plan.lay('yard', plot.buffer(1), H, WALL)
plan.lay('ivy', SOUTH.rect(0, -1.5, SOUTH.len, .1), H + .02, SOUTH)      # shrubs behind the fence of the Rambla
court = Street(((-214.3 - 202.6) / 2, (-32.3 - 25) / 2), ((-228.6 - 214.3) / 2, (-9.3 - 2) / 2))
L, W = court.len, 6.7
marks = [LineString([(0, -W), (L, -W), (L, W), (0, W), (0, -W)]), LineString([(L / 2, -W), (L / 2, W)]), Point(L / 2, 0).buffer(1.8).exterior]
for s, k in ((0, 1), (L, -1)):
    marks += [LineString([(s, -2.45), (s + k * 5.8, -2.45), (s + k * 5.8, 2.45), (s, 2.45)]),
              LineString([(s + k * (1.2 + 6 * math.cos(a)), 6 * math.sin(a)) for a in [math.radians(d) for d in range(-90, 91, 6)]])]
plan.lay('white', court.shape(unary_union([m.buffer(.03, cap_style='flat') for m in marks])), H, court)
plan.write('public/city/ground/yards.json', WALL, [], sunk=0, bare=[[list(c) for c in EAST.rect(0, -16.5, EAST.len, .5).exterior.coords[:-1]]])      # no tree stands in the court
