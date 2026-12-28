"""The ground of the upper town round the block of Carrer Major, as read off the top views of ground_views.py (docs/ground.md).

Metres on the axes MAJOR, MERCERIA, CALDERERS and CUIRATERIES of ground_views.py. Writes public/city/ground/part_alta.json.
Also BAIXADA, MAJOR_LOW, MISERICORDIA, SEU, COQUES, IGLESIAS, MERCERIA_EAST and MERCERIA_END. The great steps of the cathedral are not
here: their edges stand in local/landmarks/cathedral/ground_edge.md.
Seen in the panoramas: Major, Merceria, Calderers, the crossings, the plaza's south half. Guessed: the middle of Cuirateries
(seen aslant from both ends), the empty plot in Calderers, all heights across the streets, what cars hid in the crossing by Merceria.
"""
import json
import math
from pathlib import Path

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses

MAJOR = Street((227.7, -158.3), (259.8, -207.7))
MERCERIA = Street((264.6, -205.4), (303.7, -181.3))
CALDERERS = Street((267.1, -125.5), (303.7, -181.3))
CUIRATERIES = Street((227.7, -158.3), (270.2, -129.5))
BAIXADA = Street((169.5, -74.0), (189.7, -101.7))
MAJOR_LOW = Street((193.0, -102.6), (227.7, -158.3))
MISERICORDIA = Street((168.0, -118.0), (228.0, -76.0))
SEU = Street((262.3, -229.9), (319.6, -228.6))
COQUES = Street((262.3, -229.9), (234.2, -250.0))
IGLESIAS = Street((303.7, -181.3), (323.9, -219.9))
EAST = Street((303.7, -181.3), (338.7, -159.8))
FORUM = Street((338.7, -159.8), (400.0, -131.0))
QUARTER = math.pi / 2
# The kerbs are 0.15 high over a floor sunk by as much: at the walls the ground stays where the terrain has it.
TOP, COBBLES = .15, .145

# ---------------------------------------------------------------- the open space between the houses
lot = Polygon([(275.5, -134.5), (291, -158), (302, -150.5), (286.5, -126.5)])
reach = unary_union([MAJOR.rect(-11, -4.5, 58, 6), MERCERIA.rect(-33, -9, 2.6, 5.4), MERCERIA.rect(2, -4, 54, 5), MERCERIA.rect(39.5, -10, 49, -1),
                     CALDERERS.rect(-9, -6, 68, 4.4), CUIRATERIES.rect(-27, -5.5, 62, 6), lot])
# The great steps, foot to top, and what lies behind the garden wall of the square: not ours.
steps = Polygon([(255.1, -223), (255.3, -221.9), (256, -220.9), (257.2, -220.2), (258.6, -220), (259.8, -220.1), (266.7, -215.5), (268.4, -216.4), (269.6, -215.4),
                 (269.8, -214.2), (270.3, -213), (271.5, -212.1), (273.5, -211.5), (276, -217), (272, -220.6), (259.6, -228.9), (257.9, -229.9), (253, -223)])
garden = SEU.poly([(11.6, 10.2), (23.3, -6.9), (28.3, -9.2), (35.6, -4.2), (44.6, 2.4), (47, 14), (11.6, 20)])
terrace = Polygon([(276, -262), (281, -246.3), (293, -245.4), (308.4, -239.9), (322, -262)])
square = unary_union([SEU.rect(-3, -19, 45, 13), SEU.rect(44, -13, 72, 14), SEU.poly([(50, -8), (62, 0), (78, 0), (81.9, -15), (66.3, -24)]), COQUES.rect(-1, -4, 21, 4.5)])
square = square.difference(unary_union([garden, terrace, steps.buffer(-.3)]))
lower = unary_union([BAIXADA.rect(4.9, -9, 34, 7.5), MAJOR_LOW.rect(-9, -5, 66, 5), MISERICORDIA.rect(8, -5, 27, 5), MISERICORDIA.rect(26, 1, 46, 9)])
forum = unary_union([EAST.rect(-2, -4, 43, 5), FORUM.poly([(-1, 10), (-1, -4), (4, -11), (12.5, -36), (20.5, -36), (13.5, -22), (15, -19), (56, -11.5), (71.5, -10.5), (71.5, 10)])])
reach = unary_union([reach, square, lower, forum, IGLESIAS.rect(0, -6.5, 42, 4.6), MERCERIA.rect(-33, -24, 6, 0).difference(steps.buffer(-.3))])
# nothing between the end of the steps and the garden wall
reach = reach.difference(Street((259.6, -228.9), (272, -220.6)).rect(14.6, -.4, 22, 9))
built = houses()
free = reach.difference(built).difference(unary_union([steps.buffer(-.3), garden, terrace]))
walk = unary_union([MAJOR.rect(-10, -.3, 54, .3), MERCERIA.rect(-30, 0, 53, .3), CALDERERS.rect(-8, .8, 63, 1.1), CUIRATERIES.rect(-26, -.5, 61, .3), BAIXADA.rect(6, 1.5, 34, 2), MAJOR_LOW.rect(-7, -.6, 66, -.2), MISERICORDIA.rect(9, .5, 27, .8), MISERICORDIA.rect(28, 5.2, 45, 5.6),
                    SEU.rect(3, -6, 20, -4), COQUES.rect(0, 0, 20, .4), IGLESIAS.rect(0, -.2, 40, .3), EAST.rect(0, .6, 42, 1), FORUM.rect(0, 1, 20, 2), FORUM.rect(46, 0, 60, 1)])
free = unary_union([p for p in getattr(free, 'geoms', [free]) if p.intersects(walk)])
# It runs on under the fronts, whose doors stand back.
outline = free.buffer(.7, join_style='mitre').intersection(reach).buffer(0)
# Neighbours were cut against the published footprint. Keep it when updating
# surfaces: later edits to the house plan would otherwise move shared seams.
target = Path('public/city/ground/part_alta.json')
if target.exists():
    footprint = json.loads(target.read_text())['outline']
    parts = [Polygon(p[0], p[1:]) for p in footprint]
    outline = parts[0] if len(parts) == 1 else unary_union(parts)
plan = Plan(outline)
ends = [CALDERERS.end(-9, 0, 1, 0, 6), CUIRATERIES.end(-27, 0, 1, 0, 6), CUIRATERIES.end(62, 1, -1, 0, 6),      # below BAIXADA scripts/ground/ferrers_ground.py goes on: no end there
        COQUES.end(21, 0, -1, 0, 5),        # Coques goes on to the north in coques_ground.py: no end there
        FORUM.end(71, -7, -1, 0, 5), FORUM.end(66, 10, 0, -1, 6)]

along = lambda pts, s: float(np.interp(s, *np.array(pts).T))
def strip(street, left, right, s0, s1):
    """What lies between two lines given as (s, t)."""
    cut = sorted({s0, s1, *[s for s, _ in left + right if s0 < s < s1]})
    return street.poly([(s, along(left, s)) for s in cut] + [(s, along(right, s)) for s in reversed(cut)])

# ---------------------------------------------------------------- Cuirateries and Abat: dark slabs in courses along the street, wall to wall
plan.lay('slate', outline, TOP, CUIRATERIES)
plan.lay('yard', lot.buffer(1), TOP, CALDERERS)

# ---------------------------------------------------------------- plaza: a net of pale stone, cobbles in every mesh
net = Street(MERCERIA.at(.2, -.5), MERCERIA.at(20.2, .5))
plaza = unary_union([MERCERIA.rect(-34, -25, 2.55, 6), MAJOR.rect(51.2, -9, 59, 9)]).difference(MERCERIA.rect(2.55, -5, 20, 6))
plan.lay('band', plaza, TOP, net)
for i in range(-18, 3):
    s = i * 2.05
    plan.lay('band', net.rect(s - .11, -25, s + .11, 6).intersection(plaza), TOP, net, (s, 0), QUARTER)
for i in range(-18, 2):
    for j in range(-12, 2):
        s, t = (i + .5) * 2.05, (j + .5) * 2.1
        plan.lay('cobble', net.rect(s - .915, t - .94, s + .915, t + .94).intersection(plaza), TOP, net, (s, t))
# a strip of cobbles and a row of stone follow the lowest step
plan.lay('band', steps.buffer(1.05).intersection(plaza), TOP, net, (0, .1))
plan.lay('cobbles', steps.buffer(.62).intersection(plaza), TOP, net)
# by the houses on its south side: slabs, a row of pale stone, a strip of cobbles
near = built.intersection(unary_union([MERCERIA.rect(-34, 1, 2, 8), MAJOR.rect(48, 2, 58, 9)]))
for wide, kind in ((2.05, 'cobbles'), (1.45, 'band'), (1.2, 'flag')):
    plan.lay(kind, near.buffer(wide, join_style='mitre').intersection(plaza).difference(MAJOR.rect(40, -2.6, 57, 1.9)), TOP, net, (0, 2.6))
# the mouth of Major: one great square with a cross of stone
plan.lay('flag', MAJOR.rect(51.2, .4, 56.5, 7), TOP, MAJOR, (0, 2.6))
plan.lay('flag', MAJOR.rect(51.2, .4, 56.5, -7), TOP, MAJOR, (0, -1.75))
mouth = MAJOR.poly([(51.2, -1.75), (55.5, -1.75), (55.5, 3.2), (51.2, 2.4)])
plan.lay('cobble', mouth, TOP, MAJOR, (53.2, .45))
for a, b in (((51.2, -1.9), (55.3, 2.5)), ((51.2, 2.4), (55.5, -1.6))):
    diagonal = Street(MAJOR.at(*a), MAJOR.at(*b))
    plan.lay('band', diagonal.rect(0, -.1, diagonal.len, .1), TOP, diagonal)
plan.lay('band', MAJOR.rect(55.5, -2.6, 56.45, 3.4), TOP, MAJOR, (55.5, 0), QUARTER)

# ---------------------------------------------------------------- Major: setts in frames of pale stone, slabs along the houses
MID = Street(MAJOR.at(0, -.385), MAJOR.at(50, .205))      # the pale line down its middle
frames = [-5.4, None, 2.7, 6.9, 10.75, 14.6, 18.4, 22.25, 26.15, 30.15, 34, 37.85, 41.7, 45.6, 49.6]
for side in (-1, 1):
    plan.lay('flag', MID.rect(-5.4, 0, -1.1, 5 * side), TOP, MID, (0, 2 * side))
    plan.lay('flag', MID.rect(2.4, 0, 51.2, 5 * side).difference(plaza.intersection(MAJOR.rect(50.6, 2, 60, 9))), TOP, MID, (0, 2 * side))
for a, b in zip(frames, frames[1:]):
    if a is None or b is None:
        continue
    for side in (-1, 1):
        plan.lay('setts', MID.rect(a + .21, side * .2, b - .21, side * 2), TOP, MID, (a + .21, side * .2))
plan.lay('setts', MID.rect(-5.2, -2, -1.8, 2), TOP, MID, (-1.8, .2))
plan.lay('band', MID.rect(-5.4, -.2, -1.1, .2), TOP, MID)
plan.lay('band', MID.rect(2.4, -.2, 51.2, .2), TOP, MID)
for s in [f for f in frames if f is not None and f != 2.7]:
    plan.lay('band', unary_union([MID.rect(s - .21, -2, s + .21, -.2), MID.rect(s - .21, .2, s + .21, 2)]), TOP, MID, (s, 0), QUARTER)
for s0, s1 in ((-1.8, -1.45), (-1.45, -1.1), (2.4, 2.65), (2.65, 3), (49.4, 49.85), (49.85, 50.25), (50.25, 50.45), (50.85, 51.2)):
    plan.lay('band', MID.rect(s0, -2, s1, 2), TOP, MID, ((s0 + s1) / 2, s0), QUARTER)

# ---------------------------------------------------------------- Merceria: two rows of cobbled squares, the pale gutter between, slabs in the south
NORTH, GUTTER, SOUTH = [(2.4, -2.2), (10, -1.9), (24, -1.25), (38, -.5), (40.4, -.45)], [(2.4, .55), (17, .8), (35, 1), (47, 1.1)], [(2.4, 2.95), (12, 2.95), (20, 2.75), (36, 2.65), (43.6, 2.6)]
shift = lambda pts, d: [(s, t + d) for s, t in pts]
plan.lay('block', unary_union([MERCERIA.rect(39.5, -11, 48.2, 4.8), CALDERERS.rect(63.2, -5, 70, 4)]).difference(MERCERIA.rect(2, -5, 40.3, 6)), TOP, MERCERIA)
plan.lay('flag', MERCERIA.rect(2.55, 2, 43.6, 5), TOP, MERCERIA, (2.55, 2.95))
plan.lay('marble', MERCERIA.rect(2.55, -5, 40.4, 0), TOP, MERCERIA)
plan.lay('band', strip(MERCERIA, NORTH, SOUTH, 2.4, 40.4), COBBLES, MERCERIA, (0, 2.75))
plan.lay('band', MERCERIA.rect(40.2, -.5, 46.4, 2.6), COBBLES, MERCERIA)
plan.lay('band', strip(MERCERIA, shift(GUTTER, -.2), shift(GUTTER, .2), 2.4, 46.4), COBBLES, MERCERIA, (0, .75))
cross = [2.4, 4.6, 6.65, 8.6, 10.7, 12.75, 14.9, 17, 19.05, 21.15, 23.2, 25.25, 27.35, 29.4, 31.5, 33.6, 35.7, 37.8, 39.9, 42.05, 44, 46.4]
NORTHER = NORTH + [(46.4, -.4)]
for a, b in zip(cross, cross[1:]):
    for top, foot in ((shift(NORTHER, .25), shift(GUTTER, -.2)), (shift(GUTTER, .2), shift(SOUTH + [(47, 2.6)], -.2))):
        s0, s1 = a + (.2 if a == 2.4 else .1), b - .1
        m = (s0 + s1) / 2
        plan.lay('band', strip(MERCERIA, top, foot, b - .1, min(b + .1, 46.4)), COBBLES, MERCERIA, (b, 0), QUARTER)
        plan.lay('cobble', strip(MERCERIA, top, foot, s0, s1), COBBLES, MERCERIA, (m, (along(top, m) + along(foot, m)) / 2))
# the first square of the lane up to the cathedral
plan.lay('band', MERCERIA.rect(41.85, -2.45, 46.62, -.4), TOP, MERCERIA, (0, -.55))
plan.lay('cobble', MERCERIA.rect(42.1, -2.2, 46.4, -.65), TOP, MERCERIA, (44.25, -1.42))
plan.lay('veined', MERCERIA.rect(48, -3, 55, 6), TOP, EAST)
plan.kerb('redstone', MERCERIA, [(s, t) for s, t in reversed(NORTH)], TOP, .3)
plan.kerb('lime', MERCERIA, SOUTH, TOP, .25)

# ---------------------------------------------------------------- Calderers: rough blocks at the sides, a worn strip of pebbles between dark cobbles
LEFT = [(9.1, -.45), (19.6, -.5), (20.4, -.2), (20.9, .35), (21.6, .55), (24, .5), (27, .38), (31, .25), (34, .15), (37.5, 0), (41, -.08), (45, -.15), (55, -.18), (59, 0), (64, .05)]
RIGHT = [(9.1, 2.15), (20, 2.3), (23, 2.2), (27, 2.15), (31, 2.05), (34, 1.95), (38, 1.85), (41, 1.75), (45, 1.65), (50, 1.45), (53, 1.35), (57, 1.5), (61, 1.6), (64, 1.75)]
crossing = MERCERIA.rect(39, -12, 60, 2.75)
def calderers(left, right, s0, s1, rows):
    lane = lambda a, b: strip(CALDERERS, a, b, s0, s1).difference(crossing)
    plan.lay('strip', lane(left, right), TOP, CALDERERS)
    plan.lay('cobbles', unary_union([lane(left, shift(left, .36)), lane(shift(right, -.4), right)]), TOP, CALDERERS)
    plan.lay('pale', unary_union([lane(shift(left, .36), shift(left, .44)), lane(shift(right, -.56), shift(right, -.4))]), TOP, CALDERERS)
    for s in rows:
        plan.lay('row', strip(CALDERERS, left, right, s - .07, s + .07).difference(crossing), TOP, CALDERERS, (s, 0), QUARTER)
plan.lay('block', unary_union([CALDERERS.rect(9.1, -4, 66, 3.35), CALDERERS.rect(-10, -4, -2.45, 4.4)]).difference(MERCERIA.rect(30, -9, 60, 2.75)), TOP, CALDERERS)
calderers(LEFT, RIGHT, 9.1, 63.4, [15.95, 19.2, 22.35, 25.6, 28.65, 31.85, 35.05, 38, 41.2, 44.3, 47.5, 50.6, 53.7, 56.8, 60])
calderers([(-10, -.75), (-2.45, -.75)], [(-10, 1.1), (-2.45, 1.1)], -10, -2.45, [-5.6, -8.8])
plan.lay('band', CALDERERS.rect(8.75, -.45, 9.2, 2.15), TOP, CALDERERS, (8.97, 0), QUARTER)

# ---------------------------------------------------------------- Major below the crossing, and its foot
def major(street, middle, bands, half=2.0):
    """Frames between the bands (s); `middle` is where the pale line runs, as (s, t)."""
    for a, b in zip(bands, bands[1:]):
        line = Street(street.at(a, along(middle, a)), street.at(b, along(middle, b)))
        for side in (-1, 1):
            plan.lay('flag', line.rect(-.03, 0, line.len + .03, 5 * side).difference(crossing_low), TOP, line, (0, half * side))
            plan.lay('setts', line.rect(.21, side * .2, line.len - .21, side * half), TOP, line, (.21, side * .2))
            plan.lay('band', line.rect(line.len - .21, side * .2, line.len + .21, side * half), TOP, line, (line.len, 0), QUARTER)
        plan.lay('band', line.rect(0, -.2, line.len, .2), TOP, line)
crossing_low = unary_union([CUIRATERIES.rect(-20, -6, 40, 6)]).difference(MAJOR_LOW.rect(0, -6, 64.45, 6))
low = [(-7, -1.05), (-2, -.78), (2, -.67), (21, -.22), (34, -.05), (47, 0), (64, -.25)]
foot = [(9.8, 1.98), (18, 1.8), (30.1, 1.6), (31, 1.58)]
major(BAIXADA, foot, [9.8, 13.9, 18, 22.1, 26.4, 30.1], 1.88)
major(MAJOR_LOW, low, [-6.7, -2.35, 1.9, 5.73, 9.58, 13.55, 17.35, 21.3, 25.3, 29.1, 33.2, 37.2, 41.1, 45, 49, 52.9, 56.8, 60.65, 64.1])
plan.lay('band', BAIXADA.rect(27.72, -.25, 28.18, 3.4), TOP, BAIXADA, (28, 0), QUARTER)
for t in (.05, .75, 1.55, 2.35, 3):
    plan.iron('drain', BAIXADA, [(27.95, t, .3, .6)], TOP)
plan.iron('drain', MAJOR_LOW, [(16.65, -.95, .42, .32), (16.65, .1, .42, .32), (44.1, -.35, .5, .33), (44.1, .45, .5, .33)], TOP)
plan.iron('cover', MAJOR_LOW, [(5.7, -3.35, .4), (9.15, 2.75, .46), (3.4, 2.25, .4), (.15, 1.9, .4), (-2.4, 1.9, .36), (19.1, -1.6, 1, .8), (29.3, -2.5, .42), (38, -2.35, .28, .2), (42.6, 2.1, .34, .2), (59.6, -1.1, .85, .72), (63, 1.5, .36), (63.7, 1.55, .3, .24),
                               (60.2, -2, .36, .32)], TOP)
plan.iron('cover', BAIXADA, [(9.05, .45, .84, .84), (7, 5.15, .36), (19.85, -1.2, .33), (28.1 + .95, 2.2, .7, .72), (37.1, 4.05, .4)], TOP)
plan.iron('lid', BAIXADA, [(26.7, 4.2, .33)], TOP)
# below: slabs; the road of pebbles under them is in ferrers_ground.py
LOW = .04
apron = BAIXADA.rect(4.9, -3, 9.8, 7)
plan.lay('flag', apron, TOP, BAIXADA, (4.9, -1.2), QUARTER)
plan.iron('cover', BAIXADA, [(5.35, -.8, .75, .95)], TOP)
# the terrace over the steps, as in ferrers_ground.py
plan.lay('travertine', Polygon([(160, -90), (160, -78), (170.6, -79.6), (172.9, -81.2), (174, -84)]), TOP, Street((98.7, -126.1), (157, -85.5)))

# ---------------------------------------------------------------- Misericordia, west and east of Major
def lane(street, left, right, s0, s1, rows):
    """A worn strip of pebbles between dark cobbles, as in Calderers."""
    part = lambda a, b: strip(street, a, b, s0, s1)
    plan.lay('strip', part(left, right), TOP, street)
    plan.lay('cobbles', unary_union([part(left, shift(left, .36)), part(shift(right, -.36), right)]), TOP, street)
    for s in rows:
        plan.lay('row', strip(street, left, right, s - .07, s + .07), TOP, street, (s, 0), QUARTER)
plan.lay('block', MISERICORDIA.rect(7, -5, 25.15, 5), TOP, MISERICORDIA)
lane(MISERICORDIA, [(7, -.25), (10, -.4), (25.1, -1.05)], [(7, 2), (10, 1.84), (25.1, 1.2)], 7, 25.1, [9.2, 13.35, 17.5, 21.2, 24.9])
plan.lay('slate', MISERICORDIA.rect(31.6, 1, 47, 10), TOP, MISERICORDIA)
plan.iron('lid', MISERICORDIA, [(33, 5, .4)], TOP)
plan.iron('cover', MISERICORDIA, [(33.2, 4, .6, .55), (35.8, 3.95, .5, .22)], TOP)
plan.iron('drain', MISERICORDIA, [(36, 5.4, .62, .24)], TOP)

# ---------------------------------------------------------------- Pla de la Seu: worn reddish blocks in courses along the steps, a grey walk towards the front
front = Street((259.6, -228.9), (272.0, -220.6))
place = square.difference(unary_union([COQUES.rect(2.4, -6, 22, 6), front.rect(-20, .3, 30, 25)]))
plan.lay('paver', place, TOP, front, (0, 0), QUARTER)
middle = Street((267.6, -226.4), (278.6, -241.3))
plan.lay('ashen', middle.rect(0, -1.25, 18.5, 1.25).intersection(place), TOP, middle)       # which blocks are grey the shader decides
plan.lay('flag', front.rect(-1.5, -1, front.len, .35), TOP, front, (0, -.1))
plan.lay('slate', front.rect(-1.6, -1.02, front.len + .1, -.62), TOP, front)
for k in range(19):
    plan.iron('drain', front, [(.35 + k * .78, -.82, .74, .25)], TOP)
plan.iron('cover', SEU, [(-.1, -.95, .5), (-1.3, .4, .35), (10.3, 7.3, 1, .85), (35.9, -3.6, .22)], TOP)
# asphalt from the east, its kerb round the head of the square, the pavement of the corner
tarred = SEU.poly([(44.6, 2.4), (45.4, .2), (48.2, -5.4), (49.2, -7.6), (52, -7.9), (55.4, -9.3), (59.2, -12.1), (62, -15.3), (64.6, -19.6), (67, -24), (80, -24), (80, 15), (40, 15)])
plan.lay('road', tarred.difference(IGLESIAS.rect(0, -8, 36, 8)), LOW, SEU)
# Run 0542, 1437718749.08: the kerb follows Patriarca past the five stripes
# before rounding the corner. The diagonal survey boundary is not a kerb.
PATRIARCA = Street((369.4, -186.4), (331.6, -214.3))
turn = [PATRIARCA.at(s, t) for s, t in [(45.4, 1.14), (50.5, 1.14), (51, 1.3), (51.45, 1.7)]]
corner = Polygon([*[SEU.at(*p) for p in [(62.8, -4.2), (63.4, -5.6), (64.6, -6.2), (66, -5.9), (76, 0), (86, 6), (86, 15)]],
                  PATRIARCA.at(44, 5), PATRIARCA.at(44, 1.14), *turn,
                  *[SEU.at(*p) for p in [(67, 9.3), (65, 8), (63.4, 5.4), (62.3, 2.8), (62, .2), (62.2, -2.4)]]])
plan.lay('paver', corner, TOP, SEU)
# guessed: a walk along the houses in the east, hidden by building works
walk_e = built.buffer(1.3, join_style='mitre').intersection(SEU.rect(66, -26, 90, 1)).difference(corner)
plan.lay('paver', walk_e.intersection(tarred), TOP, SEU)
plan.kerb('granite', SEU, [(67, -24), (64.6, -19.6), (62, -15.3), (59.2, -12.1), (55.4, -9.3)], TOP, .25)
plan.kerb('granite', SEU, [(67, 9.3), (65, 8), (63.4, 5.4), (62.3, 2.8), (62, .2), (62.2, -2.4), (62.8, -4.2), (63.4, -5.6), (64.6, -6.2), (66, -5.9), (74, -1.2)][::-1], TOP, .3)
bay = lambda s, t, a: SEU.shape(affinity.rotate(affinity.translate(LineString([(-.55, 0), (.55, 0)]).buffer(.13, cap_style='flat').union(LineString([(0, 0), (0, .7)]).buffer(.13, cap_style='flat')), s, t), a, origin=(s, t)))
plan.lay('white', unary_union([bay(46.4 + k * 2, 1.4 + k * 1.33, 33) for k in range(4)]), LOW, SEU)
box_ = LineString([(47.9, -5.9), (50.8, -6.6), (49.2, -4.2), (47.9, -5.9)]).buffer(.06, cap_style='flat')
cage = LineString([(51.7, 9), (53.4, 7), (55, 8.4), (53.5, 10.3), (51.7, 9)]).buffer(.06, cap_style='flat')
plan.game_kerb('granite', LineString([*turn, SEU.at(67, 9.3)]).intersection(outline), corner, TOP, .18)
# Same estimated stripe spacing as patriarca_ground.py, clipped by each plan.
for k in range(5):
    t = -1.96 + k * .68
    plan.lay('white', PATRIARCA.rect(47.92, t, 50.4, t + .34), LOW, PATRIARCA)
plan.lay('yellow', unary_union([SEU.shape(g) for g in (box_, cage, LineString([(55.2, -8.6), (59, -11.6), (61.7, -14.8), (64.3, -19.2), (66.4, -23)]).buffer(.05))]).intersection(tarred), LOW, SEU)

# ---------------------------------------------------------------- Coques and Pare Iglesias: cobbled squares between rows of stone
plan.lay('flag', COQUES.rect(2.4, -5, 22, 5), TOP, COQUES, (0, 2.2))
plan.lay('band', COQUES.rect(2.55, -1.75, 22, 2.15), TOP, COQUES, (0, .2))
plan.lay('cobbles', COQUES.rect(2.05, -3, 2.45, 3.6), TOP, COQUES)
meshes = [2.65, 4.7, 6.85, 8.85, 10.9, 12.95, 15, 17, 19.05, 21.1]
for a, b in zip(meshes, meshes[1:]):
    for t0, t1 in ((-1.33, -.05), (.45, 1.95)):
        plan.lay('cobble', COQUES.rect(a + .1, t0, b - .1, t1), TOP, COQUES, ((a + b) / 2, (t0 + t1) / 2))
plan.iron('drain', COQUES, [(7, .2, .42, .34)], TOP)
plan.iron('cover', COQUES, [(3.5, 3.15, .34, .4), (2.95, 2.9, .34, .5), (15.1, 2.85, .34)], TOP)
LANE = [(1.8, -1.4), (3, -1.3), (20, -.4), (36, .55)]
plan.lay('block', IGLESIAS.rect(1.8, -8, 41, 6).difference(tarred.difference(IGLESIAS.rect(0, -8, 36, 8))).difference(MERCERIA.rect(30, -2.45, 60, 8)), TOP, IGLESIAS)
plan.lay('band', strip(IGLESIAS, shift(LANE, -.32), shift(LANE, 2.36), 1.8, 36), TOP, IGLESIAS, (0, -.5))
meshes = [2.2, 4.1, 6.07, 7.94, 9.84, 11.65, 13.5, 15.45, 17.3, 19.2, 21.1, 22.95, 24.85, 26.65, 28.5, 30.4, 32.25, 34.15, 36]
for a, b in zip(meshes, meshes[1:]):
    m, own = (a + b) / 2, Street(IGLESIAS.at(a, along(LANE, a)), IGLESIAS.at(b, along(LANE, b)))
    plan.lay('cobble', own.rect(.1, .02, own.len - .1, 2.02), TOP, own, (own.len / 2, 1.02))
    if a > 3:
        plan.lay('band', own.rect(-.1, -2.15, .1, -.3), TOP, own, (0, 0), QUARTER)
        plan.lay('cobble', own.rect(.1, -2.15, own.len - .1, -.32), TOP, own, (own.len / 2, -1.23))
plan.iron('lid', IGLESIAS, [(7, .05, .34), (26.6, -1.9, .4)], TOP)
plan.iron('cover', IGLESIAS, [(2.7, -5.1, .4), (2.3, -5.1, .3), (10.3, -5.4, .3), (13.4, 3.1, .2), (34, 4.55, .3), (32.3, 3.85, .2)], TOP)

# ---------------------------------------------------------------- Merceria beyond the crossing: dark slabs with white veins; Placa del Forum: travertine
plan.lay('veined', unary_union([EAST.rect(2.55, -5, 46, 3.75), FORUM.rect(-2, -3, 53.5, 11)]), TOP, EAST)
plan.lay('block', EAST.rect(24, 3.7, 27.5, 7), TOP, EAST)
plan.lay('drain', EAST.rect(1.65, -.35, 1.95, 1), TOP, EAST, (1.8, .3))
EDGE = [(1.2, -1.85), (12, -.3), (20, .95), (24, 1.75), (43.6, 4.5), (53.6, 5.7)]
hall = Street(FORUM.at(0, 0), FORUM.at(20, 2.9))      # the slabs lie square to the old wall
plan.lay('travertine', FORUM.poly([(1.2, -1.85), *EDGE[1:], (53.6, 10.5), (64.9, 12), (65.4, -3.4), (56.4, -4.7), (43.4, -7.4), (28.8, -9.8), (22, -11), (12, -36), (0, -36)]), TOP, hall, (0, 0), QUARTER)
plan.lay('slab', FORUM.poly([(12, -36), (22, -11), (28.8, -9.8), (43.4, -7.4), (56.4, -4.7), (62.9, -3.4), (72, -2.2), (72, -36)]), TOP, hall)
plan.lay('block', FORUM.poly([(65.8, -2.7), (71, -2.2), (71, 11), (64.4, 11)]), TOP, hall, (0, 0), QUARTER)
cart = Street(FORUM.at(68.2, -.4), FORUM.at(66.3, 9.5))
plan.lay('patch', unary_union([cart.rect(0, -.95, 10, -.12), cart.rect(0, .12, 10, .95)]), TOP, cart)
# the dig between the walk and the raised floor, and the beds with the remains of the Roman wall
plan.lay('gravel', FORUM.poly([(24, -1.55), (40.4, 1.3), (43.4, 1.9), (43.4, 3.2), (24, .75)]), .05, hall)
plan.lay('gravel', FORUM.poly([(28.8, -9.6), (28.9, -7.75), (41.9, -5.1), (43.4, -7.2), (56.8, -4.4), (56, .4), (57.9, 1), (57.9, -3.8), (57, -6.6)]), TOP, hall)
plan.lay('gravel', FORUM.poly([(54.3, 1.9), (57.8, 2.6), (57.4, 5.9), (53.7, 5.6)]), TOP, hall)
plan.kerb('bench', FORUM, [(43.3, 4.15), (24, 1.8)], .55, .92)
for s, t in ((22, -14), (34, -12.2), (43.5, -10.6), (52, -10.6), (63, -7.1)):
    plan.lay('earth', FORUM.rect(s - .6, t - .6, s + .6, t + .6), TOP - .02, FORUM)
plan.iron('lid', EAST, [(25.8, 1.55, .35), (42, 2, .42), (43.1, 2.05, .4)], TOP)
plan.iron('lid', FORUM, [(3.1, .65, .36), (8.2, 1.5, .4), (15.9, 2.65, .34), (50.1, 8.4, .42)], TOP)
plan.iron('drain', EAST, [(7.35, .85, .82, .38), (21.2, 1.1, .8, .38), (30.2, .85, .82, .38)], TOP)
plan.iron('drain', FORUM, [(4.2, 1.5, .62, .36)], TOP)
plan.iron('cover', EAST, [(7.35, -.5, .28), (7.85, -.45, .2, .28), (37, 3.3, .36), (39.8, 3.35, .38), (40.4, 3.4, .22, .32), (43.2, -1.2, .7, .6), (5.7, 3.15, .25)], TOP)
plan.iron('cover', FORUM, [(12.7, -4.35, 1.05, .6), (3.2, -8.7, .4, .3)], TOP)

# ---------------------------------------------------------------- iron
plan.iron('drain', MAJOR, [(5.3, -.75, .5, .32), (5.3, .08, .5, .32), (28.5, -.45, .5, .35), (28.5, .35, .5, .35)], TOP)
for t in (-1.23, -.23, .77, 1.77):
    plan.iron('drain', MAJOR, [(50.65, t, .36, .98)], TOP)
plan.iron('cover', MAJOR, [(.8, .6, .76, .76), (-2.6, 1.55, .36, .33), (-1.9, 1.6, .3, .26), (44.95, -.5, .85, .8), (32.6, 2.2, .44, .5), (45.4, 3, .4), (46.8, -2.3, .28, .18), (24.55, -1.65, 1, .8), (15.9, -2.45, .26, .2)], TOP)
plan.iron('drain', CUIRATERIES, [(6.2, -.33, .76, .36), (-5.9, -.75, .26, .5)], TOP)
plan.iron('cover', CUIRATERIES, [(3.6, .88, .3, .24), (23.5, .3, .5), (36.5, 1.1, .45)], TOP)
plan.iron('lid', CUIRATERIES, [(-4.6, -.2, .34)], TOP)
plan.iron('drain', CALDERERS, [(9.05, .45, .24, .66), (9.05, 1.15, .24, .66), (2.1, 3.2, .3, .76), (43.6, .72, .62, .24)], TOP)
plan.iron('cover', CALDERERS, [(1.35, -3.65, .27), (28.8, -.12, .32, .34), (29.45, 2.22, .33), (32.35, 2.6, .34), (34.8, 2.55, .2, .24), (38.1, -1.05, .16, .14), (25.1, .02, .16, .26), (51.05, 1.82, .22), (43.9, -1.2, .14), (55, 1.9, .3), (63.3, -.45, .36)], TOP)
plan.iron('lid', CALDERERS, [(2.25, .5, .33), (38, .85, .34), (48.8, .55, .34), (56.9, .8, .33)], TOP)
plan.iron('cover', MERCERIA, [(8.5, 3.25, .42), (4.9, 3.7, .4), (5.4, 3.35, .2, .28), (6.95, 3.65, .42), (15, 3.75, .4), (18.4, 3.62, .42), (19.15, 3.72, .18, .22), (19.75, 3.14, .3, .4), (19.8, 3.65, .42), (24.5, 3.25, .22, .36), (25.45, 3.38, .2),
                              (32.1, 3.24, .18, .28), (39.5, 3.42, .4), (40.6, -2.65, .38, .4), (40.6, -2.12, .44, .46)], TOP)
plan.iron('cover', MERCERIA, [(15.4, 2.5, .3, .22), (8.6, -1.2, .32, .26)], COBBLES)
plan.iron('lid', MERCERIA, [(21.45, .8, .3)], COBBLES)
plan.iron('drain', MERCERIA, [(47.8, .55, .3, .74), (47.8, 1.3, .3, .74)], TOP)

# The street sinks to its middle: a line, its reach to the left and to the right, how deep, and up to which height it takes things along.
vale = lambda street, a, b, left, right, deep, top: [*street.at(*a), *street.at(*b), left, right, deep, top]
vales = [vale(MID, (2.4, 0), (50.4, 0), 2.2, 2.2, .06, .2), vale(MID, (-5.4, 0), (-1.1, 0), 2.2, 2.2, .05, .2), vale(MAJOR_LOW, (-1, -.7), (21, -.22), 2.2, 2.2, .06, .2), vale(MAJOR_LOW, (19, -.25), (64, -.05), 2.2, 2.2, .06, .2),
         vale(BAIXADA, (9.8, 1.98), (33, 1.55), 2.2, 2.2, .06, .2), vale(EAST, (3, .5), (42, .8), 2.4, 2.6, .05, .2), vale(IGLESIAS, (3, -.3), (35, 1.5), 1.6, 1.6, .05, .2), vale(MERCERIA, (1.6, .5), (41.5, 1), 9, 3.6, .12, COBBLES),
         vale(CALDERERS, (9, .85), (62, .8), 1.6, 1.6, .05, .2), vale(CUIRATERIES, (3, -.3), (48, 1.2), 2.4, 2.4, .05, .2)]
# the terrace in the square as the orthophoto has it
TABLES = [(13.6, -18.4), (15.4, -17.8), (17.4, -16.9), (19.2, -16.2), (12.9, -16), (15, -15.2), (17.2, -14.6), (11.9, -13.8), (14.3, -13), (16.6, -12.3), (11.6, -11.5), (13.9, -11), (11.2, -9.3)]
post = lambda street, s, t: ['bollard', *street.at(s, t), 0]
# Cavallers and Nau go on without a seam: scripts/ground/nau_ground.py
# cols_gap reads this outline, so describe its seam directly on the Merceria axis.
cols_edge = MERCERIA.rect(-33.2, -12, -32.9, 5).difference(built.buffer(-.7))
# Patriarca also reads this outline. Clear both mouths.
patriarca_edge = unary_union([PATRIARCA.rect(0, -2.1, 4.3, 1.1), PATRIARCA.rect(44, -3.4, 51.3, 3.1)])
plan.write('public/city/ground/part_alta.json', MAJOR, ends, beside=[MISERICORDIA.rect(4, -6, 8.1, 6), MISERICORDIA.rect(45.9, 0, 50, 10), cols_edge, patriarca_edge], sunk=TOP, fine=.55, vales=vales, trees=[], drop=['bollard', 'table'],
           things=[*[['table', *FORUM.at(s, t), s * 1.3] for s, t in TABLES], post(CUIRATERIES, 2.5, -1.25), post(CUIRATERIES, 2.5, .15), post(CUIRATERIES, -3.2, .1), post(MERCERIA, 38.6, 3.05), post(MERCERIA, 38.6, -.95)])
