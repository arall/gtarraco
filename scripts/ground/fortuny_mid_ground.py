"""Fortuny between fortuny_gas and fortuny. Run after both.
Local panoramas 672, 746–748, 752–754, 757 and 759 give the camera
line and near kerb. The 5 cm ortho shows two zebras at the side street.
Estimate the tiled margins, parking edge and returns in shadow.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import snap, unary_union

from fortuny_gas_ground import FORTUNY as F
from ground_plan import Marks, Plan, houses, laid_at, polygons, smooth

JOIN = [tuple(round(float(v), 3) for v in F.at(s, 5))
        for s in (43.10, 40.8, 36.9, 34.45)]
RAMPS = [[*F.at(s, 3.65), *direction, .85, 1.35, .018]
         for s, direction in [(36.9, -F.d), (40.8, F.d)]]
beside = []
for name in ('fortuny_gas', 'fortuny'):
    with open(laid_at(name)) as source:
        data = json.load(source)
    beside.append(unary_union([Polygon(p[0], p[1:]) for p in data['outline']]))
reach = F.rect(-.3, -6, 51.5, 5)
free = reach.difference(houses().buffer(-.7, join_style='mitre'))
outline = max(polygons(free.difference(unary_union(beside))), key=lambda p: p.area)
# Trim the thin returns behind the end walls before rounding.
outline = Polygon([p for p in outline.exterior.coords if -.05 < (p-F.a) @ F.d < 51.35])
outline = snap(outline, beside[0], .015)
outline = snap(outline, LineString(JOIN), .012)
assert outline.is_valid and outline.boundary.covers(LineString(JOIN))
for neighbour in beside:
    assert outline.intersection(neighbour).area < .001
    assert outline.boundary.intersection(neighbour.boundary.buffer(.002)).length > 9

# Run 1729, 3463.77 and 3465.87. Trace only the four corners: the
# oblique cut against Fortuny must never become a kerb across the lane.
upper, lower = [((p-F.a) @ F.d, (p-F.a) @ F.n) for p in JOIN[1:3]]
sw = [(36.9, -6), *smooth([(36.9, -4), (36.9, -3.03), (35.9, -3.03)]),
      (32, -3.04), (14, -3.14), (-.008, -3.297)]
se = [(.004, 1.83), (14, 1.95), (32, 2.06),
      *smooth([(35.9, 2.08), (36.9, 2.08), (36.9, 3.08)]), lower]
ne = [upper, *smooth([(40.8, 3.1), (40.8, 2.1), (41.8, 2.1)]), (51.063, 2.141)]
nw = [(51.155, -2.993), *smooth([(41.8, -3.02), (40.8, -3.02), (40.8, -4)]), (40.8, -6)]
road = outline.intersection(F.poly(sw + se + ne + nw))
side = outline.difference(road)
plan = Plan(outline)
plan.lay('road', road, 0, F)
south = side.intersection(F.rect(-1, -7, 39, 6))
plan.lay('slab', south, .12, F)
north = side.difference(south)
plan.lay('slab', north, .14, F)
for edge in (sw, se):
    plan.kerb('lime', F, edge, .12, .21)
for edge in (nw, ne):
    plan.kerb('granite', F, edge, .14, .25)

marks = Marks()
marks.line('blue', 0, .12, 30, .24, .10, .85, .69)
marks.line('yellow', 0, -3.21, 31, -2.97, .1, .9, .4)
marks.arrow(21, -1.45, 0)
marks.line('white', 22, -1.45, 22.6, -.92, .14)
marks.line('white', 22.6, -.92, 22.6, -.61, .14)
marks.add('white', Polygon([(22.34, -.66), (22.86, -.66), (22.6, -.22)]))
marks.zebra(32, 36, -2.45, 5, 1)
marks.zebra(42.9, 46.9, -2.4, 5, 1)
for s in (37.35, 38.35, 39.35, 40.35):
    marks.line('white', s, 2.32, s, 4.93, .48)
    marks.line('white', s, -5.94, s, -3.23, .48)
marks.lay(plan, F, road, ['white', 'blue', 'yellow'])
dips = [[*F.at(s, t), *(F.n if t > 0 else -F.n), 1.45, 1.4, .018]
        for s, t in [(34, -3.04), (34, 2.07), (44.9, -3.01), (44.9, 2.11)]]
dips.extend(RAMPS)
for s, direction in [(36.9, -F.d), (40.8, F.d)]:
    dips.append([*F.at(s, -4.55), *direction, .85, 1.35, .018])
# The one freestanding post beside the blue bays in 3463.77.
things = [['lamp', *F.at(30.8, 2.48), -F.angle]]
# Fade only across the mouth until Cervantes continues past t=5.
ends = [F.end(38.775, 5, 0, -1, 4.325)]
plan.write('public/city/ground/fortuny_mid.json', F, ends, beside=beside, sunk=.12,
           dips=dips, fine=.45, things=things, drop=['lamp'],
           note='Estimated slab size, parking paint, arrow and post positions, corner radii and ramp profiles. Wall lights omitted.')
