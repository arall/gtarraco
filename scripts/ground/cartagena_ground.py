"""Cartagena west and Apodaca south, starting at prim_sud.json.

Axes below are also the rulers for ground_views.mosaic (slope=True).
ICGC panoramas through s136 and s103 respectively; beyond them the ortho
at 7.5 cm, especially the crossings at the alley and Reial. Estimated:
kerb heights, corners and paint behind vehicles, tiles south of Santiyan.
At s148-163 the house plan gives staggered openings (s149 and s156)
and a closing wall at s163. The 5 cm ortho shows shadow across the T;
the turn, kerbs and continuation of the tiles there are estimates.
Run after prim_sud_ground.py. Omit its Apodaca south and Cartagena west ends
when drawing the connected surveys.
"""
import json

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons
from prim_sud_levels import at

C = Street((-398.612, 443.847), (-542, 407))
A = Street((-334.504, 476.266), (-376, 639))
TOP = .14
with open('public/city/ground/prim_sud.json') as file:
    previous = json.load(file)
sud = unary_union([Polygon(p[0], p[1:]) for p in previous['outline']])
built = houses()

# Each mouth is cut square to its own axis. Positive lengths go right.
def branch(main, s, drift):
    return Street(main.at(s, 0), main.at(s + drift, 1))


M = branch(C, 54.45, -.18)    # Misericordia
N = branch(C, 103.5, -.25)    # Nou de Santa Tecla
B = branch(A, 45.4, -.01)     # Barcelona / Sant Miquel
J = branch(A, 90.75, -.195)   # Sant Josep
S = branch(A, 105.45, 0)      # Santiyan
P = branch(A, 123.6, .05)     # alley to Nou de Sant Pau
mouths = [(M, -14, 5.4), (M, 14, 5), (N, -14, 5.2), (N, 13, 5),
          (B, -16, 6.1), (B, 13, 6.1), (J, 13, 3.6), (S, -15, 5.2), (P, 10, 3.6)]
ends = [C.end(155.5, 10, 0, -1, 8.5), C.end(159, -10, 0, 1, 5)]
reach = [C.rect(-.12, -6, 165, 5), C.rect(50, 0, 105, 6.3), A.rect(-.12, -6.3, 165, 7.3),
         C.rect(147, 0, 165, 10), C.rect(154, -10, 165, 0)]
for street, length, half in mouths:
    reach.append(street.rect(0, -half, length, half))
    ends.append(street.end(length, 0, -np.sign(length), 0, half))
reach = unary_union(reach).difference(sud)
free = unary_union([p for p in polygons(reach.difference(built))
                    if any(p.contains(Point(*axis.at(20, 0))) for axis in (C, A))])
# Keep the surveyed south pavement edge at Misericordia where rounding
# the updated house offsets would trim two thin strips of open ground.
edge = Polygon([(-462.089, 440.774), (-453.033, 444.923), (-452.043, 442.709),
                (-448.942, 435.972), (-435.851, 439.556), (-436, 436),
                (-451, 432), (-454, 440), (-461, 439)])
outline = set_precision(free.buffer(.7, join_style='mitre').union(edge).intersection(reach), .001)
assert outline.is_valid and outline.intersection(sud).area < .01
grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
for axis, length in [(C, 162), (A, 165)]:
    spine = axis.shape(LineString([(.1, 0), (length-.1, 0)]))
    assert outline.contains(spine)
    levels = [at(grid, *axis.at(s, 0)) / 100 for s in range(length)]
    print(length, 'm, grade', round(min(levels), 2), round(max(levels), 2), 'max rise/m', round(max(abs(np.diff(levels))), 3))
    assert max(abs(np.diff(levels))) < .2
plan = Plan(outline)


def carriageway(axis, sections):
    return axis.poly([(s, left) for s, left, right in sections] +
                     [(s, right) for s, left, right in reversed(sections)])


dips = []


def crossing(paint, street, start, end, left, right, count, width=1.5):
    step = (right - left) / count
    paint.zebra(start, end, left + step/2, count, step)
    for sign, t in [(-1, left), (1, right)]:
        dips.append([*street.at((start+end)/2, t), *(sign*street.n), width, 1.35, .025])


def check_joints():
    before = [p for k in previous['kerbs'] for p in (k['p'][0], k['p'][-1])]
    after = [Point(p) for k in plan.kerbs for p in (k['p'][0], k['p'][-1])]
    joints = [p for p in before if min(np.linalg.norm(p-st.a) for st in (A, C)) < 5]
    errors = [min(q.distance(Point(p)) for q in after) for p in joints]
    print('kerb joints, mm', [round(d*1000) for d in errors])
    assert len(errors) == 4 and max(errors) < .02


# The narrow lane ends at a blue gate. The one-way cross streets are
# offset towards the south side of Cartagena at both junctions.
west = carriageway(C, [(-2, -2.55, 2.22), (0, -2.552, 2.221), (23, -2.8, 2.22),
                       (50, -2.6, 2.2), (64, -2.65, 2.24), (100, -2.38, 2.4),
                       (110, -2.4, 2.43), (148, -2.32, 2.5), (159, -2.32, 2.5)])
turn = C.poly([(157.1, -11), (161, -11), (161, 0), (159, 11),
               (154.8, 11), (157.1, 0)])
south = carriageway(A, [(-2, -3.82, 3.98), (0, -3.819, 3.982), (39, -3.64, 4.1),
                        (51, -3.53, 4.15), (103, -3.36, 4.25), (165, -3.22, 4.38)])
lanes = unary_union([west, turn, south, M.rect(-16, -2, 16, 1.65), N.rect(-16, -1.85, 16, 1.95),
                     B.rect(-18, -3.65, 14, 3.45), S.rect(-17, -2.6, 0, 2.4)])
lanes = lanes.buffer(.83, quad_segs=5).buffer(-.83, quad_segs=5)
road = outline.intersection(set_precision(lanes, .001))
side = outline.difference(road)
plan.lay('road', outline, 0, A)
plan.lay('panot', side, TOP, C)
plan.lay('slab', side.intersection(C.rect(94, 2, 157, 10)), TOP, C)
plan.lay('panot', side.intersection(A.rect(-1, -17, 166, 15)), TOP, A)
plan.lay('slab', side.intersection(A.rect(49, 4, 165, 7)), TOP, A)
for st, length in [(J, 13), (P, 10)]:
    plan.lay('slab', side.intersection(st.rect(6.4, -3.6, length, 3.6)), TOP, st)
plan.edges(side, road, 'lime', TOP, .21)
check_joints()

# Cartagena. The green parking outline is omitted (no green road paint).
m = Marks()
for start, end, left, right in [(48, 51, -2.6, 2.2), (56.8, 59.9, -2.65, 2.23),
                                (97.2, 100.2, -2.4, 2.4), (106.2, 109.2, -2.4, 2.43)]:
    crossing(m, C, start, end, left, right, 5, 1.05)
for start, end, t in [(0, 19, -1.78), (60, 97, -1.76), (110, 142, -1.53)]:
    for s in np.arange(start+1, end, 5):
        m.line('white', s, t-.17, s, t+.17, .14)
m.line('yellow', 25.1, -2.68, 34.3, -2.61, .1)
m.line('yellow', 85, 2.18, 88, 2.21, .1)
m.lay(plan, C, road, ['white', 'yellow'])
for st, start, end, left, right in [(M, -6.1, -3.1, -2, 1.65), (N, 2.75, 6.8, -1.85, 1.95)]:
    m = Marks()
    crossing(m, st, start, end, left, right, 4, 1.15)
    m.lay(plan, st, road, ['white'])

# Apodaca. The crossing before Barcelona is marked by two rows of squares.
m = Marks()
for start, end, t in [(0, 32, 1.22), (57, 97, 1.24), (103, 120.5, 1.4), (127, 156, 1.54)]:
    m.line('white', start, t, end, t, .12)
for s in (33.25, 38.7, 51.2, 55.65):
    m.dots(s, -3.35, s, 4.1, 1.05)
for s in (24.5, 58.9, 147.6):
    m.arrow(s, 2.61, 0)
    m.arrow(s+4.9, -.18, 180)
for s, t, turn in [(24.7, 2.6, -40), (63.45, -.18, 220), (148.1, 2.6, -40)]:
    m.arrow(s, t, turn, 2.25)
for s in (31.8, 96.6, 120.5, 155.2):
    m.bars([s], 1.56, 4, .39)
for s in (40.2, 57, 103, 127, 161.7):
    m.bars([s], -3, 1, .41)
for s in (36, 53.5):
    for sign, t in [(-1, -3.56), (1, 4.15)]:
        dips.append([*A.at(s, t), *(sign*A.n), 2, 1.4, .02])
for start, end, left, right in [(97.8, 101.8, -3.36, 4.24), (121.6, 125.7, -3.31, 4.3),
                                (156.45, 160.5, -3.22, 4.36)]:
    crossing(m, A, start, end, left, right, 8)
m.line('yellow', 21.3, -1.61, 32.2, -1.61, .11)
m.line('white', 144, -1.1, 155.8, -1.1, .14, .75, .65)
m.lay(plan, A, road, ['white', 'yellow'])
m = Marks()
m.dots(5, -2.9, 5, 3.2)
m.bars([-4.4], -3.5, 3.25, .37)
crossing(m, B, -9.1, -5.2, -3.65, 3.45, 7)
m.lay(plan, B, road, ['white'])
m = Marks()
crossing(m, S, -7, -3.9, -2.6, 2.4, 5, 1.1)
m.lay(plan, S, road, ['white'])

plan.iron('lid', C, [(77.3, .61, .31), (144, .17, .34)], 0)
plan.iron('drain', C, [(112, 2.11, .75, .28)], 0)
plan.iron('cover', C, [(36.5, 3.65, .41), (95.1, 3.89, .5)], TOP)
plan.iron('lid', A, [(40.4, .26, .36), (43, 2.95, .34)], 0)
plan.iron('drain', A, [(6, 3.69, .65, .28), (36.65, 3.68, .69, .3), (40.75, -3.14, .8, .32)], 0)
plan.iron('cover', A, [(39.85, 4.86, .51), (91.32, 5.19, .67), (97.34, 5.25, .68)], TOP)
print(round(outline.area, 1), 'm2,', len(plan.kerbs), 'kerbs,', len(dips), 'dips')
plan.write('public/city/ground/cartagena.json', C, ends, beside=[sud.intersection(outline.buffer(2))],
           sunk=.12, fine=.55, grain=1, dips=dips)
