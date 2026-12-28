"""Nou del Patriarca after Part Alta. Run 0542 shows asphalt between narrow
walks. The right walk starts at the shutter and widens towards La Cuineta.
Slab sizes, kerb heights and worn paint dimensions are estimates.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at

lane = Street((369.4, -186.4), (331.6, -214.3))
with open(laid_at('part_alta')) as source:
    alta = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(source)['outline']])

# Follow the diagonal edge of Part Alta across the entire carriageway.
reach = lane.rect(0, -3.6, 51.5, 3.45)
space = reach.difference(houses())
free = max(getattr(space, 'geoms', [space]), key=lambda p: p.area)
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(alta)
plan = Plan(outline)
plan.lay('road', outline, 0, lane)
left = [(3.6, -3.6), (3.8, -2.2), (4.2, -1.82), (15, -1.86),
        (33, -1.94), (48, -2.04), (49.6, -2.18), (50.6, -2.6)]
right = [(19.65, 1.95), (19.65, 1.18), (26, 1.1),
         (33, 1.1), (44, 1.03), (45.4, 1.14), (46.5, 1.14)]
marks = Marks()
marks.arrow(6.5, -.25, 0, 3.8)
# Frame 1437718747.83 shows a turn and a stop bar. Frame 1437718749.08
# shows five stripes split by the diagonal seam with part_alta_ground.py.
for k in range(5):
    t = -1.96 + k * .68
    plan.lay('white', lane.rect(47.92, t, 50.4, t + .34), 0, lane)
marks.add('white', Polygon([(42, -.55), (44.3, -.55), (44.3, -.8),
                            (44.8, .25), (44.05, .08), (44.25, -.39), (42, -.39)]))
marks.line('white', 45.7, -1.94, 44.85, .95, .22)
marks.lay(plan, lane, outline, ['white'])
for edge, outside, kind in [(left[::-1], -4, 'even'), (right, 4, 'sandy')]:
    walk = lane.poly(edge + [(edge[-1][0], outside), (edge[0][0], outside)])
    plan.lay(kind, walk, .12, lane)
    rim = lane.shape(LineString(edge)).intersection(outline)
    plan.game_kerb('granite', rim, walk, .12, .18)

plan.write('public/city/ground/patriarca.json', lane, [],
           beside=[alta.intersection(reach.buffer(4))], sunk=.12, fine=.32,
           note='Run 0542: slab sizes, kerbs, worn stop bar and five stripe dimensions estimated. Crossing shared with Part Alta.')
