"""Avinguda de Wolfgang Amadeus Mozart, from Salut to the Cuixa roundabout.

Run python scripts/ground/mozart_ground.py from the root after salut_ground.py.
ICGC orto-local at 10 cm, resampled along the curve and checked in world
coordinates at Internet, Beethoven, Chopin and Verdi. Distances increase
south-eastwards; positive offsets point towards the houses. The house
entrance on Chopin is a driveway. Leave the roundabout to the next survey.
"""
import json
from pathlib import Path

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

CITY = Path('public/city')
TOP = .12
WORLD = Street((0, 0), (1, 0))
axis = LineString([(757.1, -656.7), (759.5, -654.3), (775.3, -653.2),
    (789.2, -652.1), (805, -651), (820.3, -648.2), (829.8, -646.2),
    (840.7, -643.3), (849.1, -640.5), (863.7, -635), (872.6, -631.1),
    (892.2, -620.9), (902.2, -614.4), (915.1, -605), (926.2, -596.6),
    (940, -585.3), (949.9, -576.3), (965.7, -559.2), (978.2, -543.8),
    (993.1, -521.6), (1008, -496.1), (1018.4, -476.3), (1035.8, -442.3),
    (1050.4, -413.9), (1065.6, -383.4), (1084.4, -345.8), (1103, -307.9)])


def station(s):
    p = axis.interpolate(s)
    direction = np.subtract(axis.interpolate(min(axis.length, s+4)).coords[0],
                            axis.interpolate(max(0, s-4)).coords[0])
    return Street(p.coords[0], p.coords[0] + direction)


def strip(rows):
    edges = [[], []]
    for (s0, a, b), (s1, c, d) in zip(rows, rows[1:]):
        for u in np.linspace(0, 1, 1+int(np.ceil((s1-s0)/5)))[1:]:
            st = station(s0+(s1-s0)*u)
            for edge, lo, hi in zip(edges, (a, b), (c, d)):
                edge.append(st.at(0, lo+(hi-lo)*u))
    s, lo, hi = rows[0]
    return Polygon([station(s).at(0, lo), *edges[0], *edges[1][::-1], station(s).at(0, hi)])


def existing():
    # Include surveys still waiting to be added to src/city/pavings.json.
    for file in sorted(CITY.rglob('*.json'), key=lambda p: p.stem):
        if file.stem == 'mozart':
            continue
        data = json.loads(file.read_text(encoding='utf8'))
        if isinstance(data, dict) and data.get('outline') and 'areas' in data:
            yield file.stem, unary_union([Polygon(p[0], p[1:]).buffer(0) for p in data['outline']])


# The first junction has an elongated splitter between Internet and Mozart.
# Carry the full width of the previous cut across to the two branches.
salut = Polygon([(756.737, -660.483), (765, -663.4), (781, -665.4),
                 (781, -648), (757.558, -651.922)])
internet = Street((764.9, -661.3), (790, -665.2))
beethoven = Street((840.7, -643.3), (838.4, -635.6))
bach = Street((993.1, -521.6), (964.3, -507.3))
vivaldi = Street((1050.4, -413.9), (1029.1, -403.1))
branches = [(internet, 27, 3.45, 5.1), (beethoven, 16, 5.35, 9.5),
            (bach, 17, 5.1, 7.6), (vivaldi, 20, 4.8, 7.25)]
footprint = strip([(9, -7, 9), (53, -8.7, 9.3), (144, -8.9, 8.6),
                   (275, -9.1, 7.75), (406, -8.55, 7.7), (498, -8.3, 7.45),
                   (522, -7.8, 10.1)])
lanes = strip([(9, -5.2, 4.85), (55, -4.85, 5.05), (109, -5.25, 4.75),
               (221, -5.65, 4.18), (284, -6.25, 3.25), (402, -5.95, 3.6),
               (500, -5.75, 3.74), (513, -5.9, 5.8), (524, -6.5, 9.2)])
reach = unary_union([footprint, salut, *(st.rect(0, -w, length, w) for st, length, _, w in branches)])
lanes = unary_union([lanes, salut, *(st.rect(0, -h, length+1, h) for st, length, h, _ in branches)])
lanes = lanes.buffer(1.45, quad_segs=5).buffer(-1.45, quad_segs=5)
neighbours = dict(existing())
near = unary_union([p for p in neighbours.values() if p.distance(reach) < 3])
outline = reach.difference(near.buffer(.0015)).difference(houses().buffer(-.45))
outline = max(polygons(set_precision(outline, .001)), key=lambda p: p.area)
assert outline.is_valid and outline.distance(neighbours['salut']) < .004
for name, other in neighbours.items():
    assert outline.disjoint(other), name

road = outline.intersection(set_precision(lanes, .001))
side = outline.difference(road)
plan = Plan(outline)
plan.lay('road', outline, 0, WORLD)
for lo, hi in [(0, 82), (82, 155), (155, 224), (224, 290), (290, 525)]:
    st = station((lo+hi)/2)
    plan.lay('panot', st.rect((lo-hi)/2-5, -25, (hi-lo)/2+5, 25).intersection(side), TOP, st)
plan.edges(side, road, 'lime', TOP, .23)

# The white and yellow lines flanking the parking bays follow the bend.
paint = Marks()
for lo, hi, t, u, colour in [(31, 51, 0, 0, 'white'), (56, 103, 0, -.2, 'white'),
        (113, 266, -.2, -1.25, 'white'), (276, 294, -1.25, -1.4, 'white'),
        (302, 388, -1.4, -1.2, 'white'), (396, 413, -1.2, -1.17, 'white'),
        (422, 472, -1.17, -1.12, 'white'), (480, 519, -1.12, -1.1, 'white'),
        (110, 266, -3.1, -4.1, 'yellow'), (303, 388, -4.15, -3.85, 'yellow'),
        (424, 472, -3.83, -3.72, 'yellow'), (480, 507, -3.7, -3.7, 'yellow')]:
    for s in np.arange(lo, hi, 3):
        def mark(x):
            return station(x).at(0, t+(u-t)*(x-lo)/(hi-lo))
        paint.line(colour, *mark(s), *mark(min(hi, s+1.55)), .13)
paint.lay(plan, WORLD, road, ['white', 'yellow'])

dips = []
for s, left, right, width in [(53, -4.9, 5, 3.6), (109.5, -5.25, 4.75, 4.1),
        (270, -6.1, 3.45, 4.7), (298.6, -6.2, 3.3, 4.8), (391.8, -5.95, 3.6, 4.6),
        (417.7, -5.9, 3.6, 4.45), (476.3, -5.8, 3.7, 4.5)]:
    st = station(s)
    m = Marks()
    m.zebra(-width/2, width/2, left+.48, 10, (right-left)/10)
    m.bars([-width/2-1], (left+right)/2, right-.5, .29)
    m.bars([width/2+1], left+.5, (left+right)/2, .29)
    m.lay(plan, st, road, ['white'])
    for sign, t in [(-1, left), (1, right)]:
        dips.append([*st.at(0, t), *(sign*st.n), width/2-.48, 1.65, .025])

for st, length, half, _ in branches[1:]:
    m = Marks()
    m.line('white', 3.4, -half, 3.4, half, .32, .75, .55)
    for p, q in [((6.4, -.1), (6.4, 1.45)), ((6.4, 1.45), (9.5, .68)), ((9.5, .68), (6.4, -.1))]:
        m.line('white', *p, *q, .17)
    m.lay(plan, st, road, ['white'])
for s, t, length in [(35, 3.6, 19), (100, -4, 11), (344, 2.45, 11), (452, -4.8, 16)]:
    m = Marks()
    m.zigzag('yellow', -length/2, length/2, 1.35, t-.92, t+.92)
    m.lay(plan, station(s), road, ['yellow'])

ends = [st.end(length, 0, -1, 0, w) for st, length, _, w in branches]
ends.append(station(522).end(0, 1, -1, 0, 10))
assert road.contains(LineString([station(s).at(0, 0) for s in range(10, 522)]))
print('checked', len(neighbours), 'surveys;', round(outline.area, 1), 'm2;', len(ends), 'ends')
plan.write('public/city/ground/mozart.json', WORLD, ends, beside=[near.intersection(outline.buffer(2))],
           sunk=0, grain=1, fine=.55, dips=dips,
           note='ICGC orthophoto. Estimated kerb heights, tiles and edges hidden by trees or vehicles.')
