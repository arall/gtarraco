"""Baixada del Roser uphill, from the ICGC drive 1295 (1437718261.31 to
1437718267.78) and plates c3636842..46CF5533F. Read the road 5-10 m
ahead of each camera, allowing for the steepening grade (8 to 14%).
The five house fronts run from s 8.6 to 34.4, t 2.7 to 2.9.
Kerb heights are estimates; block approximates the mixed ochre/grey paving.
Extensions: drives 1473 downhill to the fork, 1514 at the crossing,
1295 through 1437718274.52 uphill. Edges interpolated behind the car;
the upper wall meets the asphalt directly. Side streets end at their mouths.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street

R = Street((59.81, -226.70), (78.19, -250.13))
walk = [(-10, 4.9), (-9.8, 3), (-9.4, 2.3), (-8.6, 1.8), (-7.3, 1.53),
        (-4, 1.38), (5, 1.30), (15, 1.36), (20, 1.42), (25, 1.52),
        (30, 1.63), (35, 1.91), (38, 2.12), (40, 2.36), (45, 3.15),
        (50, 3.95), (55, 4.95), (60, 6), (65, 7.07)]
bank = [(0, -2.33), (5, -2.35), (15, -2.40), (25, -2.35), (30, -2.30),
        (33, -2.18), (35, -2.06)]
back = [(65, 9.2), (56.4, 7.3), (49, 5.7), (40, 4.3), (35, 3.65),
        (5, 3.45), (-4, 3.3), (-7, 3.6), (-8, 4.9)]
soil = [(s, t - .55) for s, t in bank]

# Kerbs on the two sides of the lower run, interrupted at the two junctions.
left = [(-77, -16.3), (-69, -12.1), (-63, -9), (-59, -7.3),
        (-55, -6.25), (-48, -5.35), (-34, -4.23), (-19, -2.94), (-15, -2.67)]
front = [(-77, -18.1), (-69, -14), (-59, -9.05), (-48, -7),
         (-34, -5.8), (-15, -4.2)]
fork = [(-77, -13.6), (-69, -9.43), (-66, -7.7), (-64.6, -6.4), (-63.3, -2)]
corner = [(-77, -11.8), (-69, -7.3), (-66.6, -5.45), (-66, -2)]
right = [(-56, -2), (-54.5, -3.1), (-53, -3.55), (-48, -3.22),
         (-34, -2.13), (-21, -.91), (-18, -.56), (-17.55, -.25),
         (-17.46, .22), (-18.1, 4.9)]
wall = [(-54, -2), (-53, -2.1), (-34, -.22), (-19.3, 1.3), (-19.65, 4.9)]
portal = [(-9, -6), (-8.5, -3.1), (-7.8, -2.68), (-4, -2.51), (0, -2.33)]
gate = [(-7.3, -6), (-6.7, -3.9), (0, -2.88)]
rock = [(37, -2.05), (40, -1.43), (45, -.67), (50, .39), (55, 1.43),
        (60, 2.62), (65, 3.7)]
outline = (front + [(-15, -6)] + gate[:-1] + soil + rock + back +
           wall[::-1] + corner[::-1])
# Ferrers already owns the centre of the fork. Keep the existing fade there;
# leave room for the 3 mm overlap Plan.write adds to individual surfaces.
with open('public/city/ferrers.json') as f:
    ferrers = unary_union([Polygon(r[0], r[1:]) for r in json.load(f)['outline']])
reserved = ferrers.buffer(.007, join_style='mitre')
plan = Plan(R.poly(outline).difference(reserved))
plan.lay('road', plan.outline, 0, R)
plan.lay('patch', R.poly([(59, 2), (65, 3.5), (65, 7.1), (58.8, 5.9)]), 0, R)
for edge, rear in [(left, front), (fork, corner), (right, wall), (portal, gate)]:
    plan.lay('slab', R.poly(edge + rear[::-1]), .10, R)
    line = LineString(edge[::-1] if edge in (left, portal) else edge)
    clipped = R.shape(line).difference(ferrers.buffer(.16))
    for part in getattr(clipped, 'geoms', [clipped]):
        if part.length > .1:
            plan.game_kerb('granite', part, R.poly(edge + rear[::-1]), .10, .15)
plan.lay('block', R.poly(walk + back), .10, R)
plan.lay('earth', R.poly(soil + bank[::-1]), .10, R)
plan.kerb('granite', R, walk, .10, .18)
plan.kerb('lime', R, bank[::-1], .10, .20)
marks = Marks()
for j in range(6):
    t = -2.28 + j * 1.02
    marks.line('white', -14.1 - .16*j, t, -10.0 - .16*j, t + .26, .47)
marks.line('white', -7.7, -2.53, -8.22, 1.67, .37)
marks.text('white', 'STOP', -5.16, .91, .44, 1.15, .62, -90, .12)
marks.lay(plan, R, plan.outline, ['white'])
plan.iron('drain', R, [(47.63, 2.94, .64, .65), (14.9, .51, .32, .19), (20.78, .96, .64, .66),
                       (37.04, 1.41, .67, .67)], 0)
plan.iron('cover', R, [(s, t, .19, .23) for s, t in
                       [(14.69, 2.46), (16.4, 2.48), (24.36, 2.54),
                        (25.78, 2.62), (27.74, 2.65)]], .10)
ends = [R.end(-77, -15, 1, 0, 4), R.end(-61, -2, 0, -1, 5.1),
        R.end(-12, -6, 0, 1, 4.8), R.end(-14, 4.9, 0, -1, 6.1),
        R.end(65, 6.5, -1, 0, 4)]
plan.write('public/city/ground/roser.json', R, ends, sunk=.10)
