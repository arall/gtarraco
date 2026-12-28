"""Camí del Nàstic. ICGC orto-local-rgb-vigents at 10 cm, 300 by 200 m
tiles starting at (100,-930), (400,-850), (700,-920), (1000,-1000).
Measured across the road in strips from west to east. Stop at the city rim.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at

# Centre, half width. The narrow lane branches north of the slip road.
sections = [
    (133, -895, 4), (137.7, -885, 3.65), (143, -878, 3.4),
    (157.9, -860.8, 3.4), (169, -853.5, 2.45), (180.2, -845.9, 2.25),
    (205.3, -825.1, 2.2), (217.6, -818.4, 2.35), (225.9, -814.8, 2.15),
    (263, -820, 2.3), (286.4, -821.2, 2.3), (326.2, -820.9, 2.25),
    (384.8, -815.8, 2.35), (417.3, -811.4, 2.3), (446.5, -804.6, 2.4),
    (461.5, -794.5, 2.7), (489.4, -792.2, 2.5), (564, -776.1, 2.5),
    (591.1, -770.6, 2.4), (612.9, -767.6, 2.35), (643, -766.2, 2.4),
    (673.3, -768.2, 2.5), (716.6, -775.2, 2.65), (726.5, -776.7, 2.8),
    (738.3, -777.6, 2.55), (765.8, -777.1, 2.4), (794.8, -785, 2.4),
    (802.2, -788, 2.4), (842.9, -804.7, 2.55), (940, -860.7, 2.5),
    (967.8, -877.6, 2.45), (1005.3, -892.8, 2.3), (1054.1, -910.7, 2.35),
    (1152.2, -940.7, 2.15), (1170, -945.6, 2.1),
]
axes = [Street(a[:2], b[:2]) for a, b in zip(sections, sections[1:])]
strips = []
for i, street in enumerate(axes):
    a, b = sections[i][2], sections[i + 1][2]
    strips.append(street.poly([(0, -a), (street.len, -b), (street.len, b), (0, a)]))
    if i:
        strips.append(street.rect(-.5, -a, .5, a).centroid.buffer(a, quad_segs=8))

# Aprons at the north gates and the two side roads.
for i, s, w, depth in [(25, 16, 5, 9), (28, 12, 3.2, 7), (28, 48, 3, 6),
                        (31, 16, 4, 8), (32, 29, 3, 5)]:
    strips.append(axes[i].poly([(s-w-2, -1), (s-w, -depth), (s+w, -depth), (s+w+2, -1)]))
outline = unary_union(strips).difference(houses()).simplify(.015)
assert outline.is_valid and outline.bounds[1] > -950
for name in ('torroja', 'rovira', 'catalunya', 'augusta'):
    data = json.load(open(laid_at(name)))
    assert all(outline.disjoint(Polygon(p[0], p[1:]).buffer(0)) for p in data['outline'])

plan = Plan(outline)
plan.lay('road', outline, 0, axes[0])
paint = Marks()
paint.line('white', 0, 0, 20, 0, .12)
paint.lay(plan, axes[3], outline, ['white'])
stop = Street((726.5, -776.7), (738.3, -777.6))
m = Marks()
m.line('white', 0, -2.55, 0, .05, .4)
m.line('white', 0, 0, 5.7, 0, .12)
m.text('white', 'STOP', 2.7, -.34, .39, 1.15, .55, -90)
m.arrow(8.2, -1.32, 180, 3.7)
m.lay(plan, stop, outline, ['white'])
ends = [axes[0].end(0, 0, 1, 0, 5), axes[-1].end(axes[-1].len, 0, -1, 0, 3)]
plan.write('public/city/ground/nastic.json', axes[0], ends, sunk=0,
           note='Asphalt edges beneath trees and parked cars and widths of gate aprons estimated.')
