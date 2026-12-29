"""The ground of Cavallers, Nau, Enrajolat, Ferrers and the lanes between them, as read off the top views of ground_views.py (docs/ground.md).

Metres on the axes CAVALLERS, PALLOL, COMTE, MEDIONA, NAU, NAU_LOW, NAU_END, DESTRAL, NATZARET, ENREJOLAT, ENREJOLAT_E, FERRERS and FERRERS_E there.
Writes public/city/ground/nau.json. It goes on without a seam from public/city/ground/part_alta.json (run part_alta_ground.py first), into ferrers_ground.py at both ends of Ferrers, and stops at the pits of circus_ground.py.
Measured (0.1 m): borders, panels, drains and covers where the car did not hide them. Guessed: the middle of Cavallers at s 54-62 and 84-96, burnt out by the
sun in the pictures, goes on as on both sides; the panels are taken to lie 4.04 m apart all along (seen at s 41, 45, 82, 102, 106 and 122).
"""
import json
import math

import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from circus_ground import DUG
from ground_plan import Plan, Street, cleared, houses, polygons, rings

CAV = Street((61.0, -174.3), (188.5, -103.5))
PALLOL = Street((60.6, -179.2), (62.2, -190.0))
COMTE = Street((82.0, -164.0), (91.3, -174.7))
MEDIONA = Street((117.8, -146.0), (129.8, -166.1))
NAU = Street((188.5, -97.2), (224.0, -68.8))
NAU_LOW = Street((224.0, -68.8), (261.6, -36.7))
NAU_END = Street((261.6, -36.7), (284.2, -11.5))
DESTRAL = Street((224.0, -69.5), (239.0, -89.8))
NATZARET = Street((272.4, -26.2), (285.2, -41.7))
ENR = Street((181.0, -66.5), (211.9, -50.1))
ENR_E = Street((211.9, -50.1), (264.9, -12.8))
FER = Street((45.0, -162.9), (98.7, -126.1))
FER_E = Street((98.7, -126.1), (157.0, -85.5))
QUARTER, TOP, LOW = math.pi / 2, .15, .04

along = lambda pts, s: float(np.interp(s, *np.array(pts).T))
def strip(street, left, right, s0, s1):
    cut = sorted({s0, s1, *[s for s, _ in left + right if s0 < s < s1]})
    return street.poly([(s, along(left, s)) for s in cut] + [(s, along(right, s)) for s in reversed(cut)])
shift = lambda pts, d: [(s, t + d) for s, t in pts]

# ---------------------------------------------------------------- the open space between the houses
old = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(open('public/city/ground/part_alta.json'))['outline']])
TERRACE = [(216.94, -45.22), (257.03, -18.63), (255.64, -16.55), (253.2, -15.6), (214.12, -40.97)]      # RAMP of src/landmarks/circus_stands.js
pits = unary_union([Polygon(r).buffer(0) for r in [*DUG, TERRACE]])
cavallers, nau, enrajolat = CAV.rect(-2, -9, 147, 7), unary_union([NAU.rect(-2, -5, 46, 5), NAU_LOW.rect(-1, -6, 50, 5), NAU_END.rect(-1, -6, 34, 5)]), unary_union([ENR.rect(-9, -9, 36, 8), ENR_E.rect(-3, -4, 58, 7)])
ferrers = unary_union([FER.rect(-1, -4, 66, 5), FER_E.rect(-1, -4, 66, 5)])
pallol, comte, mediona = PALLOL.rect(-12, -9, 9.5, 12), COMTE.rect(-1, -5, 14, 5), MEDIONA.rect(-1, -5, 22, 5)
destral, natzaret = DESTRAL.rect(-1, -5, 25, 5), NATZARET.rect(-1, -5, 19, 5)
reach = unary_union([cavallers, nau, enrajolat, ferrers, pallol, comte, mediona, destral, natzaret])
walk = unary_union([CAV.rect(8, 1.4, 14, 1.8), CAV.rect(34, -2.6, 143, -1.9), PALLOL.rect(-3, -1, 9, 1), COMTE.rect(3, .5, 13, 1), MEDIONA.rect(2, -1, 21, -.4), NAU.rect(4, -.3, 44, .3), NAU_LOW.rect(0, -.3, 48, .3), NAU_END.rect(0, -.3, 32, .3), DESTRAL.rect(3, 0, 24, .4),
                    NATZARET.rect(3, .5, 18, 1), ENR.rect(-3, -.3, 34, .3), ENR_E.rect(0, -1.5, 56, -1), FER.rect(0, -.3, 65, .3), FER_E.rect(0, -.3, 64, .3)])
# Keep the surveyed Enrajolat frontage independent of later parcel splits.
front = Polygon([(203.85, -39.92), (169.5, -63.31), (172.84, -68.54), (184.88, -63.17), (208.65, -46.71)])
blocks = houses().difference(front.buffer(1.5))
free = reach.difference(blocks.union(front)).difference(old)
free = unary_union([p for p in getattr(free, 'geoms', [free]) if p.intersects(walk)])
# It runs on under the fronts, whose doors stand back; not into the pits of the circus, nor over what is surveyed already.
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(old).difference(pits).buffer(0)
outline = unary_union([p for p in getattr(outline, 'geoms', [outline]) if p.intersects(walk)])
# The excavation cut follows the lower wall. Carry the walk to the actual
# upper railing and overlap its coping by a few centimetres.
outline = outline.union(Polygon([(207.89,-45.31),(208.54,-46.6),(214.05,-41.4),(213.96,-41.02)]))
plan = Plan(outline)
# Ferrers and Enrejolat continue in their own surveys.
ends = [PALLOL.end(9.5, 0, -1, 0, 12), COMTE.end(14, 0, -1, 0, 5), MEDIONA.end(22, 0, -1, 0, 5), NATZARET.end(19, 0, -1, 0, 5)]

# ---------------------------------------------------------------- the lanes: dark slabs in courses across; Enrajolat and Ferrers paler
plan.lay('sandy', outline, TOP, CAV)
for street, shape in ((NAU, NAU.rect(-2, -5, 45, 5)), (NAU_LOW, NAU_LOW.rect(-1, -6, 52, 5)), (NAU_END, NAU_END.rect(0, -6, 34, 5)), (DESTRAL, DESTRAL.rect(-1, -5, 3.2, 5).difference(nau)), (NATZARET, NATZARET.rect(2.4, -5, 19, 5)), (COMTE, COMTE.rect(3, -5, 14, 5)), (MEDIONA, MEDIONA.rect(1.7, -5, 22, 5))):
    plan.lay('slate', shape, TOP, street, (0, 0), QUARTER)
for street, shape in ((ENR, ENR.rect(-9, -9, 38, 8)), (ENR_E, ENR_E.rect(0, -4, 58, 7))):
    plan.lay('travertine', shape, TOP, street, (0, 0), QUARTER)
for street, shape in ((FER, FER.rect(-1, -4, 65.1, 5)), (FER_E, FER_E.rect(0, -4, 66, 5))):
    plan.lay('sandy', shape, TOP, street)

# ---------------------------------------------------------------- Cavallers: panels of pebbles in frames of dark cobbles between sandy slabs
LEFT = [(5, 1.1), (11, .3), (17, -.8), (22, -2.2), (26, -2.9), (32, -3.6), (41, -3.7), (62, -3.5), (76, -3.4), (97, -3.1), (110, -2.75), (122, -2.35), (131, -2.15), (144, -1.8)]
RIGHT = [(5, 3), (11, 2.2), (17, 1.3), (22, -.1), (26, -.7), (32, -1.3), (41, -1.6), (62, -1.4), (76, -1.3), (97, -.9), (110, -.65), (122, -.15), (131, .05), (144, .4)]
plan.lay('sandy', cavallers.difference(unary_union([comte, mediona, pallol]).difference(CAV.rect(4, -4.4, 147, 5))), TOP, CAV)
plan.lay('cobbles', strip(CAV, LEFT, RIGHT, 5, 144), TOP, CAV)
joints = [122.1 + 4.04 * k for k in range(-29, 6)]
for a, b in zip([5.0, *[s for s in joints if s > 6]], [*[s for s in joints if s > 6], 144.0]):
    if b - a > 1.2:
        plan.lay('strip', strip(CAV, shift(LEFT, .42), shift(RIGHT, -.42), a + .5, b - .5), TOP, CAV)
for s in joints:
    if s > 6:
        plan.lay('row', strip(CAV, LEFT, RIGHT, s - .07, s + .07), TOP, CAV, (s, 0), QUARTER)

# ---------------------------------------------------------------- Destral: the same in small, a row of stone every 3.05 m
LANE, EDGE = [(3.4, -.65), (14, -.62), (25, -.6)], [(3.4, 1.05), (14, 1.05), (25, 1)]
plan.lay('block', DESTRAL.rect(3.2, -5, 25, 5), TOP, DESTRAL)
plan.lay('cobbles', strip(DESTRAL, LANE, EDGE, 3.4, 25), TOP, DESTRAL)
rows = [3.4, 6.5, 9.55, 12.6, 15.65, 18.7, 21.75, 24.8]
for a, b in zip(rows, rows[1:]):
    plan.lay('strip', strip(DESTRAL, shift(LANE, .33), shift(EDGE, -.33), a + .38, b - .38), TOP, DESTRAL)
    plan.lay('row', strip(DESTRAL, LANE, EDGE, b - .07, b + .07), TOP, DESTRAL, (b, 0), QUARTER)

# ---------------------------------------------------------------- Placa del Pallol: asphalt between kerbs, old blocks before the houses, grey ground by the terrace
NORTH = [(-6.5, -.8), (-5, -2.4), (-3.2, -3.4), (-1, -4), (1.5, -4.1), (4, -3.4), (8, -1.8), (9.5, -1.1)]
SOUTH = [(-6.9, 5.2), (-5.2, 3.9), (-3.5, 3), (-1.5, 2.5), (.8, 2.6), (3, 3.3), (8, 5.2), (9.5, 5.8)]
square = pallol.difference(CAV.rect(4.9, -9, 147, 7))
road = PALLOL.poly([*NORTH, *SOUTH[::-1], (-8.6, 2.8)]).intersection(square)
plan.lay('block', square, TOP, PALLOL)
plan.lay('yard', PALLOL.poly([*SOUTH, (9.5, 12), (-7, 12)]).intersection(square), TOP, PALLOL)
plan.lay('band', LineString([PALLOL.at(s, t) for s, t in ((-4.4, 6), (-3.9, 4.5), (-1.5, 4.1), (1.4, 4.4), (4, 5.2), (9.5, 7.2))]).buffer(.13, cap_style='flat').intersection(square), TOP, PALLOL)
plan.lay('road', road, LOW, PALLOL)
for line, d in ((NORTH[1:], .34), (SOUTH[1:], -.3)):
    plan.lay('yellow', LineString([PALLOL.at(s, t + d) for s, t in line]).buffer(.05, cap_style='flat').intersection(road), LOW, PALLOL)
plan.kerb('lime', PALLOL, SOUTH, TOP, .2)
plan.kerb('lime', PALLOL, NORTH[::-1], TOP, .2)
plan.lay('band', LineString([PALLOL.at(-6.6, -.7), PALLOL.at(-7.8, 1), PALLOL.at(-8.7, 2.9), PALLOL.at(-7, 5.2)]).buffer(.12, cap_style='flat').intersection(square), TOP, PALLOL)

# ---------------------------------------------------------------- iron
plan.iron('drain', CAV, [(10, 1.35, .45, .3), (31.6, -2.3, .5, .32)], TOP)
plan.iron('lid', CAV, [(25.4, -1.8, .34), (62, -4, .33), (121.95, -1.45, .36)], TOP)
plan.iron('cover', CAV, [(12.4, 2.75, .42), (18.9, -2.7, .9, .3)], TOP)
plan.iron('lid', COMTE, [(4.35, 1.05, .33)], TOP)
plan.iron('drain', COMTE, [(5.65, 1.05, .72, .34)], TOP)
plan.iron('cover', COMTE, [(9.3, -.92, .56, .38)], TOP)
plan.iron('drain', MEDIONA, [(3.6, -1.5, .74, .32)], TOP)
plan.iron('cover', MEDIONA, [(3.5, -2.6, 1.1, .55), (2.2, -2.75, .42), (8.55, -2.7, .35)], TOP)
plan.iron('lid', NAU, [(4.2, -.6, .36), (31.9, -.95, .37)], TOP)
plan.iron('drain', NAU, [(7.4, -.45, .45, .26)], TOP)
plan.iron('lid', NAU_LOW, [(36.1, -.8, .33)], TOP)
plan.iron('drain', NAU_LOW, [(36.95, -.7, .6, .24)], TOP)
plan.iron('lid', NAU_END, [(15.8, -1.4, .36)], TOP)
plan.iron('cover', NAU_END, [(29.05, -2.45, .3)], TOP)
plan.iron('drain', NAU_END, [(33.4, .7, .6, .28)], TOP)
plan.iron('drain', DESTRAL, [(3.75, .25, .42, .28), (21.2, .05, .45, .28)], TOP)
plan.iron('lid', NATZARET, [(15.15, .5, .35)], TOP)
plan.iron('drain', NATZARET, [(13.3, .45, .68, .24)], TOP)
plan.iron('cover', ENR, [(6.15, 0, .8, .78), (16.5, -.3, .72, .74), (31.8, -2.15, .75), (31.35, 1.65, .5, .7), (30.45, 4.65, .42), (31, 4.85, .22), (31.85, 4.65, .22), (15.7, 2.45, .2)], TOP)
plan.iron('drain', ENR, [(14.6, -1.75, .68, .26), (26.05, -.3, .75, .28)], TOP)
plan.iron('cover', ENR_E, [(45.7, -1.45, .7), (44.9, -.95, .38), (53.6, -1.2, .4)], TOP)
for t in np.arange(-2.7, .8, .62):
    plan.iron('drain', ENR_E, [(54.05, t, .16, .6)], TOP)
plan.iron('cover', FER, [(16.1, -1.35, .55, .4)], TOP)
plan.iron('drain', FER_E, [(15.4, 1.35, .3, .4)], TOP)

vale = lambda street, a, b, half, deep: [*street.at(*a), *street.at(*b), half, half, deep, .2]
# Bridge the joint without reading destral.json, which is built after Nau.
joint = DESTRAL.rect(24.8, -1.4, 25.2, 1.7)
# Nau East starts at s=34 and is generated next.
east_joint = NAU_END.rect(33.8, -3.5, 34.2, 5.1)
# Enrajolat clears its own joint. Retain Nau's original terrain cut there.
mask = unary_union([outline.buffer(.02), old, joint, east_joint])
cut = cleared(mask, [*ends, ENR_E.end(58, 0, -1, 0, 7)])
plan.write('public/city/ground/nau.json', CAV, ends, clear=[rings(p) for p in polygons(cut)], sunk=TOP, fine=.55, trees=[], vales=[vale(CAV, (34, -2.6), (142, -.9), 1.9, .05), vale(NAU, (5, 0), (43, 0), 2.2, .05), vale(NAU_LOW, (1, 0), (48, 0), 2.2, .05), vale(DESTRAL, (4, .2), (24, .2), 1.4, .05)], drop=['bollard'], things=[])
