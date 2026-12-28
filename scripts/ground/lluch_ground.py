"""Carrer d'Ernest Lluch. Run after aguilo_ground.py.

ICGC orto-local-rgb-vigents at 10 cm, 290 m squares centred at stations
85 and 265. Crossings, parking and park path follow the orthophoto; in
panoramas 7386218 and 7348409 the cars still park on the opposite side.
Stop just inside the x=1250 edge of the city terrain.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, smooth

A = Street((905.2, 23.1), (1217.5, -119.4))
TOP = .13
with open('public/city/ground/aguilo.json') as f:
    done = unary_union([Polygon(r[0], r[1:]) for r in json.load(f)['outline']])

reach = A.poly([(-1.5,-8), (9,-8), (14,-5.2), (125,-5.2), (125,-17),
                (150,-17), (150,-5.2), (297,-5.5), (297,-16), (339,-16),
                (339,-6), (372,-6.5), (372,10), (9,10), (8,7.5), (-1.5,7.5)])
outline = reach.difference(done.buffer(.001, join_style='mitre'))
left = [(-3,-6), (5,-6), (10,-4), (126,-4),
        *smooth([(126,-4), (135,-4), (135,-12)]), (135,-18), (141,-18),
        *smooth([(141,-12), (141,-4), (150,-4)]), (299,-4.25),
        *smooth([(299,-4.25), (309,-4.25), (316,-12)]), (318,-17), (328,-17),
        *smooth([(329,-12), (330,-4.5), (337,-4.5)]), (374,-5.2)]
right = [(-3,6), (5,5), (10,2.4), (124,2.4), (174,2.35), (295,1.8), (374,1.45)]
lane = A.poly(left + right[::-1])
road, side = outline.intersection(lane), outline.difference(lane)
plan = Plan(outline)
plan.lay('road', road, 0, A)
plan.lay('panot', side, TOP, A)
park = A.poly([(8,4.5), (148,4.6), (295,3.8), (374,3.3), (374,11), (8,11)])
plan.lay('lawn', park, TOP, A)
trail = LineString(smooth([(10,8.5), (32,6.35), (68,7.4), (100,8.55),
                           (150,7.7), (185,7.1), (216,7), (242,8.5), (271,6.3),
                           (292,6.2), (318,7.9), (347,6.9), (374,7.1)]))
plan.lay('earth', A.shape(trail.buffer(.74)).intersection(park), TOP, A)
plan.edges(side, road, 'lime', TOP, .23)

m = Marks()
dips = []
for s, low, high in [(8.6,-4.4,2.85), (123,-4,2.4), (152.5,-4,2.4),
                     (296,-4.25,1.8), (345,-4.8,1.65)]:
    m.zebra(s-2.5, s+2.5, low+.38, 9, (high-low-.76)/8)
    for t, back in [(low,-1), (high,1)]:
        dips.append([*A.at(s,t), *(A.n*back), 2.55, 1.5, .015])
    plan.lay('panot', A.rect(s-1.6,high,s+1.6,7.6).intersection(park), TOP, A)
m.bars([135.4+i for i in range(6)], -16.9, -13.6)
for s,t in [(12,-1.7), (96,-1.7), (158,-1.55), (196,-1.85), (286,-2.05)]:
    m.arrow(s+4.8,t,180)
m.lay(plan, A, road, ['white'])

ends = [A.end(0,0,1,0,8), A.end(137.5,-17,0,1,12.6),
        A.end(318,-16,0,1,21.1), A.end(372,1.75,-1,0,8.35)]
plan.write('public/city/ground/lluch.json', A, ends, sunk=TOP, fine=.8, dips=dips,
           note='Parking follows the newer orthophoto. Kerbs under cars, tile type, path width and dropped kerb depth estimated. Eastern limit set by the terrain grid.')
