"""The ground of the Rambla Nova from the pilot stretch (rambla_ground.py) to the Balco: s 209.5 to 488 on the same axis.

Beds, gratings, trees and their pits are those of rambla_east.py. Read off the top views of both roadways, each on its own height, to s 394;
east of it the car did not drive: kerbs run on straight, crossings and the end by the Balco come from the orthophoto (0.3 m).
Not seen: markings under parked cars and containers, the paving behind the terraces. Writes public/city/ground/rambla_east.json.
"""
import json
import math

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import rambla_east as seen
from ground_plan import Plan, Street, cleared, houses, polygons, rings

AXIS = Street((-270, 28), (-103, 139))
rect, poly = AXIS.rect, AXIS.poly
PAVE, WALK, LAWN, COPING = .14, .12, .31, .39
S0, QUARTER = 209.5, math.pi / 2
NORTH, SOUTH, WALK_N, WALK_S, R_N, R_S = -28.2, 3.7, -22.35, -2.42, -17.75, -7.95

def smooth(pts, turns=2):
    for _ in range(turns):
        out = [pts[0]]
        for (a, b), (c, d) in zip(pts, pts[1:]):
            out += [(a * .75 + c * .25, b * .75 + d * .25), (a * .25 + c * .75, b * .25 + d * .75)]
        pts = out + [pts[-1]]
    return pts

balco = unary_union([Polygon(p[0], p[1:]) for p in json.load(open('public/city/balco.json'))['outline']])
# ---------------------------------------------------------------- the open space between the houses
reach = unary_union([rect(S0, -36.5, 499, 12), rect(291.8, -42, 300.6, -36), rect(388.4, -50, 395.6, -36), rect(290.6, 11, 301.4, 26), rect(389, 11, 396.2, 26)]).difference(balco)
free = reach.difference(houses())
free = max(polygons(free), key=lambda p: p.area)
outline = max(polygons(free.buffer(.7, join_style='mitre').intersection(reach).buffer(0)), key=lambda p: p.area)
plan = Plan(outline)
# Girona goes on in side_streets_ground.py, Sant Agustí in verdaguer_ground.py: no end there
ends = [AXIS.end(296, 26, 0, -1, 7), AXIS.end(392.6, 26, 0, -1, 6)]

side = unary_union([
    poly([(S0, -28.45), (216, -28.3), (222, NORTH)] + smooth([(383, NORTH), (386.5, -28.6), (389, -29.7), (390.4, -31.3), (391, -33.4), (391, -36)]) + [(391, -52), (S0, -52)]),
    poly([(393.8, -52)] + smooth([(393.8, -36), (393.8, -33.2), (394.3, -31.2), (395.6, -29.5), (397.8, -28.5), (401, -28.1)]) + [(500, -28.1), (500, -52)]),
    poly([(S0, SOUTH)] + smooth([(286.5, SOUTH), (290, 3.9), (292, 4.9), (293.2, 6.6), (293.7, 8.6), (293.75, 11)]) + [(293.75, 28), (S0, 28)]),
    poly([(297.3, 28)] + smooth([(297.3, 11), (297.35, 8.6), (298, 6.4), (299.6, 4.8), (302, 3.95), (305.5, 3.75)]) + smooth([(382.5, 3.75), (385.5, 4), (388, 5.3), (389.5, 7.2), (390.2, 9), (390.25, 10.3)])
         + smooth([(394.05, 10.3), (394.2, 8.6), (394.9, 6.8), (396.5, 5.1), (398.8, 4.1), (402, 3.85)]) + [(500, 3.85), (500, 28)])]).intersection(outline)
round_ = lambda p, r: p.buffer(-r).buffer(r, quad_segs=5)
prom = unary_union([round_(rect(S0 - 5, WALK_N, 290.35, WALK_S), .9), round_(rect(300.65, WALK_N, 481.4, WALK_S), 1.1).difference(rect(299, -6.35, 304.15, 0))]).intersection(outline)
first, second = rect(S0 - 1, -23, 295, -2), rect(295, -23, 485, -2)
road = outline.difference(side).difference(prom)

plan.lay('road', road, 0, AXIS)
plan.lay('gutter', road.intersection(side.buffer(.2)), 0, AXIS)
plan.lay('patch', unary_union([rect(293.9, -20.7, 297.3, -20.1), rect(389.9, -29.95, 394.5, -29.55), rect(402.6, -1.2, 408, -.3)]).intersection(road), 0, AXIS)
plan.lay('slab', side, PAVE, AXIS)
plan.lay('setts', rect(389.6, 5.2, 394.6, 10.3).intersection(road), 0, AXIS)
plan.lay('slate', rect(389, 10.3, 396.2, 28).intersection(side), PAVE, AXIS, (392.4, 10.3), QUARTER)
plan.lay('border', side.intersection(road.buffer(.8)), PAVE, AXIS)
for b in ((283.9, -31, 288.4, -30.2), (285, -34.4, 286.2, -31), (375.5, -34.4, 376.7, -29.3), (387.2, -33.6, 388.9, -30.4), (395.6, -33.4, 396.9, -31.6), (305, -30.6, 311.4, -29.8),
          (230.9, 4.5, 239, 4.95), (284.4, 4.5, 285.6, 10.5), (290.6, 7, 291.8, 10.4), (298.8, 7.4, 300, 10.4), (324.4, 4.5, 325.6, 10.5), (377.8, 4.5, 379, 10.5), (386.2, 7.4, 387.6, 10.4), (395.4, 7.6, 396.8, 10.4)):
    plan.lay('grid', rect(*b).intersection(side.difference(road.buffer(.8))), PAVE, AXIS, b[:2])

# ---------------------------------------------------------------- promenade: cream tiles and beige asphalt to the crossing, grey tiles with octagons beyond
plan.lay('promenade', prom & first, WALK, AXIS)
plan.lay('grooved', prom.intersection(unary_union([rect(S0, WALK_N, 290.4, R_N), rect(S0, R_S, 229.6, WALK_S), rect(239.8, R_S, 290.4, WALK_S)])), WALK, AXIS)
plan.lay('octo', prom & second, WALK, AXIS, (306.65, -20.2))
BEDS_N = [(a, b) for a, b, t, _ in seen.BEDS['lawn'] if t < -12]
BEDS_S = [(a, b) for a, b, t, _ in seen.BEDS['lawn'] if t > -12]
for a, b in BEDS_N:
    plan.lay('mortar', rect(a, WALK_N, b, WALK_N + .6), WALK, AXIS)
for a, b in BEDS_S:
    plan.lay('mortar', rect(a, WALK_S - .6, b, WALK_S), WALK, AXIS)

def green(kind, s0, s1, t0, t1, top=LAWN):
    ring = box(s0, t0, s1, t1).buffer(-.12).buffer(.12, quad_segs=3)
    plan.lay(kind, AXIS.shape(ring.buffer(-.25)), top, AXIS)
    plan.pieces.append(('void', AXIS.shape(ring.difference(ring.buffer(-.25))), 0, (0, 0), 0))
    line = list(ring.exterior.coords)
    plan.kerbs.append({'k': 'coping', 'h': round(top + COPING - LAWN, 3), 'w': .3, 'p': [[round(float(v), 3) for v in AXIS.at(*c)] for c in (line if ring.exterior.is_ccw else line[::-1])]})
for a, b in BEDS_N:
    green('lawn', a, b, WALK_N + .42, -18.42)
for a, b in BEDS_S:
    green('lawn', a, b, -7.0, WALK_S - .42)
for b in seen.BEDS['shrubs']:
    green('ivy', b[0], min(b[1], 290.1), max(b[2], WALK_N + .3), min(b[3], WALK_S - .3), .36)
beds = unary_union([p[1] for p in plan.pieces if p[0] == 'lawn'])
for s, t, r in ((335.4, -20.3, 1.2), (354.8, -20.5, 1.1), (389.9, -20.5, 1), (222.2, -20.5, 1.3), (226.9, -20.5, 1.3), (268.3, -20.5, 1), (336, -4.6, .9), (352.9, -4.6, 1.3), (371.9, -4.6, 1.4), (392.8, -4.6, 1.3)):
    plan.lay('earth', affinity.scale(Point(AXIS.at(s, t)).buffer(r, quad_segs=5), 1.1, .8) & beds, LAWN, AXIS)
for s0, s1, t0, t1 in seen.GRATES:
    t0, t1 = max(t0, WALK_N + .72), min(t1, WALK_S - .72)
    inbed = any(a < (s0 + s1) / 2 < b for a, b in (BEDS_N if t0 < -12 else BEDS_S))
    h = LAWN if inbed else WALK
    plan.lay('concrete', rect(s0, t0, s1, t1), h, AXIS)
    plan.lay('drain', rect(s0 + .3, t0 + .3, s1 - .3, t1 - .3), h, AXIS, ((s0 + s1) / 2, (t0 + t1) / 2))
for s0, s1 in ((282.9, 283.8),):
    plan.lay('concrete', rect(s0, -4.6, s1, WALK_S - .3) & prom, WALK, AXIS)

# ---------------------------------------------------------------- dropped kerbs
dips = []
def dip(s, t, ds, dt, half, deep, to=.025):
    dips.append([round(float(v), 4) for v in (*AXIS.at(s, t), *(AXIS.d * ds + AXIS.n * dt))] + [half, deep, to])
for s, w in ((285.8, 2.4), (308.2, 3.2), (375.5, 2.3), (427.3, 3), (475.5, 2.4)):
    dip(s, NORTH, 0, -1, w, 1.5)
    dip(s, WALK_N, 0, 1, w - .3, 1.8)
for s, w in ((235, 4.3), (285, 2.3), (325.1, 2.5), (378.3, 3), (475.7, 2.5)):
    dip(s, SOUTH, 0, 1, w, 1.5)
    dip(s, WALK_S, 0, -1, w - .3, 1.8)
dip(290.35, -13.4, -1, 0, 5.2, 1.4)
dip(300.65, -13.4, 1, 0, 5.2, 1.4)
dip(481.4, -12, -1, 0, 6.2, 1.4)
for s, t, d in ((391, -32.6, -1), (393.8, -32.6, 1), (293.6, 7.3, -1), (297.35, 7.3, 1), (390, 8.6, -1), (394.2, 8.6, 1)):
    dip(s, t, d, 0, 1.5, 1.2)
dip(392.2, 10.3, 0, 1, 2.2, 1.2)

# ---------------------------------------------------------------- markings
paint = {'white': [], 'yellow': [], 'blue': []}
def line(c, s0, t0, s1, t1, w=.1, dash=0, gap=0):
    n = math.hypot(s1 - s0, t1 - t0)
    step = dash + gap or n
    for k in range(max(1, int((n + gap) / step + 1e-6))):
        a, b = k * step / n, min(1, (k * step + (dash or n)) / n)
        paint[c].append(LineString([(s0 + (s1 - s0) * a, t0 + (t1 - t0) * a), (s0 + (s1 - s0) * b, t0 + (t1 - t0) * b)]).buffer(w / 2, cap_style='flat'))
def zebra(s0, s1, first, n=6, step=1.02):
    for k in range(n):
        line('white', s0, first + k * step, s1, first + k * step, .48)
def arrow(s, t, turn, long=4.8):
    shape = Polygon([(0, -.07), (long - 1.9, -.07), (long - 1.9, -.35), (long, 0), (long - 1.9, .35), (long - 1.9, .07), (0, .07)])
    paint['white'].append(affinity.translate(affinity.rotate(shape, turn, origin=(0, 0)), s, t))
def zigzag(s0, s1, half):
    """Along the north kerb, where nobody may park."""
    n = round((s1 - s0) / half)
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
        line('yellow', a, (-27.85, -26.6)[k % 2], b, (-26.6, -27.85)[k % 2], .12)
def bay(c, s0, s1, t0, t1, dash=1.5, gap=.9, w=.13):
    line(c, s0, t0, s0, t1, w)
    line(c, s1, t0, s1, t1, w)
    line(c, s0, t0, s1, t0, w, dash, gap)

zebra(283.4, 288.2, -27.6)
line('white', 288.8, -28, 288.8, -22.6, .42)
zebra(304.9, 311.6, -27.55)
line('white', 312.75, -25.7, 312.75, -22.6, .42)
zebra(373.2, 377.8, -27.6)
zebra(424.2, 430.5, -27.5)
zebra(473, 478, -27.5)
zebra(230.7, 239.6, -1.85)
line('white', 227.6, -2.1, 227.6, 1.5, .42)
zebra(282.6, 287.4, -1.75)
zebra(322.6, 327.7, -1.75)
zebra(375.2, 381.6, -1.8)
zebra(473.2, 478.3, -1.65)
line('white', 470.6, -1.8, 470.6, 2.1, .4)
for s in (290.85, 291.75, 292.65, 293.7, 294.75, 295.8, 296.85, 297.9, 298.9, 299.9):
    line('white', s, -18.9, s, -8, .45)
line('white', 290.6, -19.6, 294.6, -19.6, .35)
line('white', 297, -7.25, 300.4, -7.25, .32)
for k in range(9):
    line('white', 482 + k * .98, -18.6, 482 + k * .98, -5.4, .46)
line('white', 481.7, -4.7, 488.6, -4.7, .38)
for s in (294.05, 294.95, 295.85, 296.8):
    line('white', s, 5.6, s, 9, .42)
line('white', 295.4, 10.2, 297.1, 10.2, .28)
line('white', 295.4, 10.2, 295.4, 26, .1)
for s in (391.35, 392.35, 393.35):
    line('white', s, -34.1, s, -31, .46)
line('white', 388.2, -28.25, 396.8, -28.25, .32, .75, .45)
STROKES = {'S': [[(1, .85), (.75, 1), (.2, 1), (0, .8), (.15, .55), (.85, .45), (1, .2), (.8, 0), (.2, 0), (0, .15)]], 'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]],
           'O': [[(.2, 0), (0, .2), (0, .8), (.2, 1), (.8, 1), (1, .8), (1, .2), (.8, 0), (.2, 0)]], 'P': [[(0, 0), (0, 1), (.8, 1), (1, .8), (.8, .5), (0, .5)]]}
for k, c in enumerate('STOP'):
    paint['white'].append(unary_union([LineString([(295.8 + k * .5 + x * .34, 4.95 - y) for x, y in p]).buffer(.05, cap_style='square') for p in STROKES[c]]))
for s in (280.7, 408):
    arrow(s, -24.05, 180)
line('white', 289.3, -26.2, 296.8, -26.2, .13, .9, .7)
line('white', 299.6, -26.2, 304.4, -26.2, .13, .9, .7)
line('white', 318.6, -28, 318.6, -26.2, .13)
line('white', 318.6, -26.2, 327.6, -26.2, .13)
bay('yellow', 211.9, 218.5, -26.35, -27.3)
zigzag(246.9, 277.2, 2.75)
line('yellow', 246.9, -28, 246.9, -26.4, .22)
bay('yellow', 277.3, 282.75, -26.25, -27.95, w=.2)
zigzag(343.9, 373, 1.5)
line('yellow', 343.9, -26.25, 373, -26.25, .22, 1.5, .9)
line('yellow', 343.9, -27.95, 343.9, -26.3, .22)
line('yellow', 373, -27.95, 373, -26.3, .14)
bay('yellow', 312.9, 318.1, -26.25, -27, .95, .5, .24)
bay('yellow', 378.5, 384.65, -26.2, -27.95, 1.1, .55, .16)
for q in ((385, -27.6, 387.2, -26.6), (385, -26.3, 386.8, -27.9), (387.2, -26.6, 387.9, -28.1), (386.6, -27.9, 388.5, -27.2), (297.6, -27.9, 299, -26.2), (299, -27.9, 297.6, -26.2), (299.2, -28, 299.2, -26.1)):
    line('yellow', *q, .12)
line('blue', 220.5, -26.4, 238.5, -26.4, .1, 1.4, 1.4)
line('blue', 397.2, 1.95, 397.2, 3.6, .12)
line('blue', 397.2, 1.95, 417, 1.95, .12, 1.2, .6)
over = Polygon()
for c, shapes in paint.items():
    all_ = AXIS.shape(unary_union(shapes)).intersection(road)
    plan.lay(c, all_.difference(over), 0, AXIS)
    over = over.union(all_)

# ---------------------------------------------------------------- iron
plan.iron('drain', AXIS, [(s, -22.6, .95, .4) for s in (224.5, 256.5, 288.5)] + [(302.7, -22.55, .7, .24), (346.9, -22.6, .7, .24), (392.1, -22.6, .7, .24)] + [(s, -2.15, .9, .4) for s in (288, 347.3, 392)]
          + [(292.3, -20.4, .75, 1.5)] + [(s, -28, .7, .16) for s in (288, 344.3, 384.8)] + [(s, 3.55, .7, .16) for s in (288, 384.9, 400)], 0)
plan.iron('cover', AXIS, [(222.5, -23.85, .6), (253.1, -23.75, .62), (254.7, -.45, .55), (295.2, 9.5, .85, 1.2), (291.8, 3.75, .75, .5)], 0)
plan.iron('lid', AXIS, [(297.9, -20.2, .36), (296, -23.75, .34), (327.2, -23.6, .34), (347.9, -.45, .36), (359.1, -.4, .34), (398.9, -.55, .36), (300.1, -15.7, .3)], 0)
plan.iron('lid', AXIS, [(300.3, -32.8, .3), (298.3, 7.5, .36)], PAVE)
plan.iron('cover', AXIS, [(255, 9.9, .4), (302.5, -34.75, 1.5, .75), (281.8, -33.5, .85, .4), (307.5, -33.2, .5, .7), (235.8, 5.25, .56), (227.6, 9.1, .45), (341.1, 5.75, .95, 1.2), (342.8, 5.95, .7), (290, 5.2, .5), (292.5, 10.4, .65),
                          (395.1, -31.6, .55, .7), (387.4, 6.8, .5), (395.2, 6.7, .5), (379.6, -32.5, .4), (331.3, 9.3, .3), (326, -32.4, .35)], PAVE)
plan.iron('cover', AXIS, [(320.7, -18.45, .55), (302.7, -20.85, .6, .55), (214.4, -18.1, .45), (260.4, -18.2, .4), (275.8, -18.2, .45), (244.6, -18.1, .42)], WALK)

pits = [(s, NORTH - .54) for s, *_ in seen.ORANGE_N] + [(s, SOUTH + .54) for s, *_ in seen.ORANGE_S]
for s, t in pits:
    plan.lay('pit', rect(s - .28, t - .24, s + .28, t + .24), PAVE - .07, AXIS, (s, t))
# the square of the Balco stands a kerb higher than the road that turns before it
plan.edges(side, road, 'granite', PAVE, .27)
plan.edges(prom, road, 'lime', WALK, .26)
rim = balco.exterior.intersection(road.buffer(.05))
for g in getattr(rim, 'geoms', [rim]):
    if g.length > 1:
        p = g.parallel_offset(.27, 'right') if road.distance(Point(g.parallel_offset(1, 'right').interpolate(.5, normalized=True))) < .01 else g.parallel_offset(.27, 'left')
        plan.game_kerb('granite', p, balco, PAVE, .27)

plan.write('public/city/ground/rambla_east.json', AXIS, ends, beside=[rect(290, -43.5, 302, -41.9), rect(388, -51.5, 397, -49.9), rect(S0 - 2, -36.5, S0 + .1, 11.5), balco.buffer(-.01)], dips=dips, pits=[[round(float(v), 3) for v in AXIS.at(*p)] for p in pits],
           slopes=[[*[round(float(v), 4) for v in (*AXIS.at(0, WALK_N), *AXIS.n)], 3.95, .15], [*[round(float(v), 4) for v in (*AXIS.at(0, WALK_S), *-AXIS.n)], 4.6, .15]],
           trees=json.load(open('public/city/rambla_east_trees.json'))['trees'], rows=[214, 490, -31, 6])
