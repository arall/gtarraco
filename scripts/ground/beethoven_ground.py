"""Carrer de Ludwig van Beethoven, from Mozart to Verdi.

Run python scripts/ground/beethoven_ground.py after mozart_ground.py and bach_ground.py. ICGC
ortho-local (10 cm), resampled along A and B, and car panoramas along
both streets. The entrance at Chopin leads into a private court.
Vivaldi east mouth traced to s 39 in the local ortho; continue the
9 m carriageway beneath parked cars and tree shade (estimated).
"""
import json
from pathlib import Path

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

CITY = Path('public/city')
A = Street((843, -611.3), (961.7, -379.5))
B = Street((966.7, -365), (994.5, -262.4))
TOP = .12


def existing():
    # Also check surveys whose registration is pending.
    for path in sorted(CITY.rglob('*.json'), key=lambda p: p.stem):
        if path.stem == 'beethoven':
            continue
        data = json.loads(path.read_text(encoding='utf8'))
        if isinstance(data, dict) and 'areas' in data and data.get('outline'):
            yield path.stem, unary_union([Polygon(p[0], p[1:]).buffer(0) for p in data['outline']])


def strip(axis, rows):
    return axis.poly([(s, lo) for s, lo, hi in rows] + [(s, hi) for s, lo, hi in reversed(rows)])


surveys = dict(existing())
mozart = surveys['mozart']
# The oblique end of Mozart. Extend behind its cut before clipping so
# the carriageways meet at the existing kerb tips.
mouth = Street((840.7, -643.3), (838.4, -635.6))
left = [mouth.at(14, -5.35), mouth.at(16, -5.35), A.at(-9, -4.92), A.at(-4, -4.82)]
right = [mouth.at(14, 5.35), mouth.at(16, 5.35), A.at(-16, 3.27), A.at(-4, 3.52)]
first = Polygon([*left, *right[::-1]])
main = strip(A, [(-4, -4.82, 3.52), (40, -4.5, 3.86), (105, -4.32, 4),
                 (145, -4.11, 4.12), (153, -3.36, 4.12), (207, -3.24, 4.22),
                 (231, -3.21, 4.4), (257, -3.14, 4.5), (265, -3.04, 4.86)])
turn = Polygon([A.at(265, -3.04), B.at(0, -4.45), B.at(0, 4.26), A.at(265, 4.86)])
last = strip(B, [(0, -4.45, 4.26), (35, -4.58, 4.02), (75, -4.84, 3.79),
                 (96, -5.05, 3.65), (107, -5.34, 3.7)])
granados = Street((947.3, -407.9), (928.8, -398.5))
vivaldi = Street((965, -370.8), (986.4, -381.6))
branches = [(granados, 16, 3.6, 5.5), (vivaldi, 39, 4.5, 6.8)]
reach = [mouth.rect(15, -9.5, 19, 9.5), A.rect(-16, -7, 263, 7.52),
         A.rect(261, -6.6, 277, 8.6), B.rect(-4, -6.06, 106, 6.35)]
lanes = [first, main, turn, last]
ends = []
for street, length, half, width in branches:
    sign = np.sign(length)
    lanes.append(street.rect(-sign, -half, length+sign, half))
    reach.append(street.rect(0, -width, length, width))
    ends.append(street.end(length, 0, -sign, 0, width))
ends.append(B.end(106, 0, -1, 0, 6.6))
old = mozart.union(surveys['bach'])
reach = unary_union(reach).difference(old.buffer(.0015)).difference(houses().buffer(-.38))
outline = unary_union([p for p in polygons(set_precision(reach, .001)) if p.area > 50])
assert outline.is_valid and outline.distance(mozart) < .004
for name, other in surveys.items():
    assert outline.disjoint(other), name
lanes = unary_union(lanes)
rounded = lanes.buffer(1.23).buffer(-1.23)
lanes = rounded.difference(mouth.rect(12, -9, 18, 9)).union(lanes)
road = outline.intersection(set_precision(lanes, .001))
side = outline.difference(road)
assert road.buffer(.005).contains(LineString([vivaldi.at(0, 0), vivaldi.at(38.9, 0)]))
plan = Plan(outline)
plan.lay('road', outline, 0, A)
plan.lay('panot', side, TOP, A)
plan.lay('panot', side.intersection(B.rect(-7, -10, 106, 10)), TOP, B)
plan.lay('panot', side.intersection(vivaldi.rect(8, -7, 40, 7)), TOP, vivaldi)
plan.edges(side, road, 'lime', TOP, .23)
dips = []


def crossing(axis, s, width, left, right, count, stop=True):
    m = Marks()
    step = (right-left)/count
    m.zebra(s-width/2, s+width/2, left+step/2, count, step)
    if stop:
        m.bars([s+width/2+.92], left+.15, right-.15, .26)
    m.lay(plan, axis, road, ['white'])
    for sign, t in [(-1, left), (1, right)]:
        tactile = axis.rect(s-width/2, t, s+width/2, t+.85*sign)
        plan.lay('redtile', tactile.intersection(side), TOP, axis)
        dips.append([*axis.at(s, t), *(sign*axis.n), width/2-.4, 1.52, .022])


for at, width, lo, hi in [(1.4, 3.7, -4.7, 3.6), (132.1, 3.8, -4.16, 4.1),
                         (164.7, 3.7, -3.33, 4.13), (221.4, 3.8, -3.22, 4.32),
                         (254.3, 4.1, -3.15, 4.47)]:
    crossing(A, at, width, lo, hi, 8)
crossing(B, 97.4, 3.84, -5.1, 3.65, 8)
crossing(granados, 10.3, 3.7, -3.6, 3.6, 7, False)
crossing(vivaldi, 10.2, 4.3, -4.5, 4.5, 9, False)

for st, spans in [(A, [(6, 129, -2.35, -2.06), (169, 218, -1.42, -1.31),
                       (233, 250, -1.32, -1.25)]), (B, [(5, 92, -2.42, -2.92)])]:
    m = Marks()
    for s0, s1, t0, t1 in spans:
        m.line('yellow', s0, t0, s1, t1, .1, 1.4, 2.6)
    if st is A:
        m.arrow(245, .46, 180)
        m.bars([150.2], -3, 3.65, .28)
    m.lay(plan, st, road, ['white', 'yellow'])
plan.iron('drain', A, [(-6.9, -4.55, .65, .31)], 0)
plan.iron('cover', A, [(-11.5, 4.49, .62), (123.2, -5.38, .52)], TOP)
plan.iron('lid', A, [(17.7, -.1, .29)], 0)

tips = [Point(p) for k in plan.kerbs for p in (k['p'][0], k['p'][-1])]
errors = [min(q.distance(Point(mouth.at(16, t))) for q in tips) for t in (-5.35, 5.35)]
print('Mozart joints, mm', [round(d*1000) for d in errors])
assert max(errors) < .02
axis = LineString([mouth.at(16.1, 0), A.at(0, 0), A.at(260, 0), B.at(0, 0), B.at(105.9, 0)])
assert road.union(old).buffer(.005).contains(axis)
print('checked', len(surveys), 'surveys;', round(outline.area, 1), 'm2;', round(axis.difference(old).length, 1), 'm')
plan.write('public/city/ground/beethoven.json', A, ends, beside=[old.intersection(outline.buffer(2))],
           sunk=0, grain=1, fine=.55, dips=dips,
           note='ICGC orthophoto and car panoramas. Estimated kerb heights, tile units, parking paint and shaded Vivaldi kerbs.')
