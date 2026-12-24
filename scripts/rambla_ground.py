"""The ground of a stretch of the Rambla Nova, as read off the top views of ground_views.py (see docs/ground.md).

All numbers are metres on the street's own axis: s along it, t to its right hand. Later pieces lie over earlier ones and
cut them, so that in the end every spot belongs to one piece only. Writes public/city/rambla.json in the game's metres.
"""
import json
import math

import numpy as np
from shapely import affinity
from shapely.geometry import LinearRing, LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import linemerge, unary_union

from ground_plan import BLEND, bed_line, cleared, plain, polygons, rings as rings_of

A, B = np.array([-270.0, 28.0]), np.array([-103.0, 139.0])
D = (B - A) / np.hypot(*(B - A))
N = np.array([-D[1], D[0]])
ANGLE = math.atan2(D[1], D[0])

PAVE, WALK, LAWN, COPING = 0.14, 0.12, 0.31, 0.39       # heights over the road
WALK_N, WALK_S = -22.35, -2.42                         # edges of the promenade
KERB_N, KERB_S = -28.45, 3.7                           # edges of the side pavements
S0, S1 = -3.0, 209.5

def xz(s, t):
    return [round(float(v), 3) for v in A + D * s + N * t]

def smooth(pts, turns=2):
    """Rounds the corners of a line, ends held (Chaikin)."""
    for _ in range(turns):
        out = [pts[0]]
        for (a, b), (c, d) in zip(pts, pts[1:]):
            out += [(a * .75 + c * .25, b * .75 + d * .25), (a * .25 + c * .75, b * .25 + d * .75)]
        pts = out + [pts[-1]]
    return pts

def rect(s0, t0, s1, t1):
    return box(min(s0, s1), min(t0, t1), max(s0, s1), max(t0, t1))

# ---------------------------------------------------------------- the outline, as boxes
# The side boxes reach half a metre into the long one: the old ground is cut a little inside each edge.
BOXES = [(S0, -36.5, S1, 11.5), (S0, -42, 26.2, -36), (26.2, -50, 41, -36), (119, -50, 133.4, -36), (186.3, -50, 196.6, -36),
         (34, 11, 52, 26), (121, 11, 134, 26), (188.8, 11, 198, 26)]
WORLD = unary_union([rect(*b) for b in BOXES])

# ---------------------------------------------------------------- road and pavements
north = Polygon([(S0, KERB_N)] + smooth([(28.4, KERB_N), (30.4, -28.6), (32.1, -29.7), (33.4, -31.4), (34.1, -33.3), (34.4, -35.5), (34.5, -38)])
                + [(34.5, -50), (S0, -50)])
north_2 = Polygon([(40.6, -50)] + smooth([(40.6, -37), (40.6, -34), (40.8, -32), (41.6, -30.3), (43, -29), (44.8, -28.5), (46.4, KERB_N)])
                  + smooth([(116.6, KERB_N), (118.8, -28.6), (120.7, -29.5), (122.2, -31), (123, -33), (123.25, -35), (123.3, -37)]) + [(123.3, -50)])
north_3 = Polygon([(129.7, -50)] + smooth([(129.7, -37), (129.65, -34.5), (129.8, -32.6), (130.5, -30.9), (131.8, -29.4), (133.4, -28.6), (135.4, KERB_N)])
                  + [(S1, KERB_N), (S1, -50)])
south = Polygon([(S0, KERB_S)] + smooth([(30, KERB_S), (32, 3.9), (33.9, 4.9), (35.2, 6.4), (35.95, 8.3), (36.2, 10.3), (36.5, 12.5)])
                + [(36.6, 26), (S0, 26)])
south_2 = Polygon([(41.1, 26)] + smooth([(41.1, 11.8), (41.7, 10.4), (41.85, 9), (42, 7.4), (42.7, 5.7), (44, 4.4), (45.6, 3.8), (47.4, KERB_S)])
                  + smooth([(117.6, KERB_S), (120, 3.9), (121.9, 4.7), (123.3, 6), (124.1, 7.7), (124.4, 9.3), (124.4, 11)]) + [(124.3, 26)])
south_3 = Polygon([(130.6, 26)] + smooth([(130.6, 11), (130.7, 8.8), (131.1, 7.2), (131.9, 5.7), (133, 4.6), (134.6, 3.85), (136.6, KERB_S)])
                  + [(S1, KERB_S), (S1, 26)])
paves = [p.intersection(WORLD) for p in (north, north_2, north_3, south, south_2, south_3)]
soft = lambda p: p.buffer(-0.45).buffer(0.45, quad_segs=5)
walks = [soft(rect(S0 - 5, WALK_N, 119.9, WALK_S)).intersection(WORLD), soft(rect(134.65, WALK_N, S1 + 5, WALK_S)).intersection(WORLD)]
side, prom = unary_union(paves), unary_union(walks)
road = WORLD.difference(side).difference(prom)

pieces, kerbs, dips, covers = [], [], [], []
def lay(kind, shape, h=0.0, o=(0, 0), turn=0.0, within=None):
    """`o` and `turn`: where the pattern starts and how it lies to the street."""
    pieces.append([kind, shape.intersection(within if within is not None else WORLD), h, o, turn])

lay('road', road)
lay('gutter', road.intersection(side.buffer(0.2)))
lay('slab', side, PAVE)
lay('border', side.intersection(road.buffer(0.8)), PAVE)
lay('promenade', prom, WALK)
# the darker trenches in the road that crosses
lay('patch', rect(126.3, -18, 128.2, -7.6))
lay('patch', rect(195.9, -26.6, 197.2, -22.7))

# ---------------------------------------------------------------- bands of tiles in the side pavements
def tactile(s0, t0, s1, t1):
    lay('grid', rect(s0, t0, s1, t1), PAVE, within=side.difference(road.buffer(0.8)), o=(s0, t0))
for b in ((24.2, -36.5, 25.4, -31), (22, -31, 27.6, -30.2), (42.62, -36.5, 43.86, -29.4), (31.2, -33.4, 32, -29.8),
          (113, -36.5, 114.2, -29.3), (118.4, -36, 119.6, -29.6), (146.6, -36.5, 147.8, -29.3), (190.8, -36.5, 192, -30.8), (188.6, -30.8, 194.4, -30),
          (25, 4.5, 26.2, 10.5), (33, 4.6, 34.2, 10), (112, 4.5, 113.2, 10.5), (120.6, 5.4, 121.8, 10), (133, 5.6, 134.2, 9.5), (131, 9.5, 137, 9.95),
          (146.4, 4.5, 147.6, 10.5), (191, 4.5, 192.2, 9.3)):
    tactile(*b)
lay('panot', unary_union([rect(121, 9.9, 124.4, 26), rect(130.6, 9.95, 134, 26)]).intersection(side.difference(road.buffer(0.3))), PAVE)
for t in (13, 17.4, 22):
    lay('slab', rect(130.9, t, 134, t + .2), PAVE)
lay('redtile', rect(189, 9.3, 197.8, 10.2), PAVE)
lay('redtile', rect(189, 10.2, 190.6, 26), PAVE)

# ---------------------------------------------------------------- promenade: tiles, lawns behind their coping
R_N, R_S = -17.75, -7.95                               # where the tiles end and the beige asphalt starts
lay('grooved', prom.intersection(unary_union([rect(S0, WALK_N, 119.6, R_N), rect(S0, R_S, 119.6, WALK_S), rect(134.95, WALK_N, S1, R_N), rect(134.95, R_S, S1, WALK_S),
                                              rect(27.7, -11.2, 34.9, R_S), rect(192.6, -11.2, 194.7, R_S), rect(205, -11, 206.3, R_S)])), WALK)
lay('lime', prom.intersection(unary_union([rect(119.6, -22, 120, -2.7), rect(134.6, -22, 134.95, -2.7)])), WALK)
lay('redtile', rect(190.3, -8.6, 193.7, -4), WALK)

# mortar between the kerb and the coping
for s0, s1 in ((S0, 22.3), (27.7, 93.2), (100.4, 110.4), (116.8, 119.4), (135.2, 145.3), (149.3, 189), (195.5, 208.3)):
    lay('mortar', rect(s0, WALK_N, s1, WALK_N + .6), WALK)
for s0, s1 in ((S0, 22.3), (33.6, 36.5), (40.6, 109.4), (116.7, 119.5), (135, 136.8), (142.4, 144.4), (149.9, 189.1), (194.9, 206.6)):
    lay('mortar', rect(s0, WALK_S - .6, s1, WALK_S), WALK)

def green(kind, s0, s1, t0, t1, top=LAWN):
    """A bed with its coping all round; the coping is 0.3 wide on the road's side, where it is tallest."""
    ring = rect(s0, t0, s1, t1).buffer(-0.12).buffer(0.12, quad_segs=3)
    inner = ring.buffer(-0.25)          # the soil runs on a little under the coping
    lay(kind, inner, top)
    pieces.append(['void', ring.difference(inner).intersection(WORLD), 0, (0, 0), 0])
    kerbs.extend({'k': 'coping', 'line': line, 'h': top + COPING - LAWN} for line in bed_line(ring, WORLD))
for s0, s1 in ((S0 - 3, 22.3), (27.7, 93.2), (100.4, 110.4), (149.3, 189), (195.5, 208.3)):
    green('lawn', s0, s1, WALK_N + .42, -18.42)
for s0, s1 in ((S0 - 3, 22.3), (33.6, 36.5), (40.6, 109.4), (149.9, 189.1), (200, 206.6)):
    green('lawn', s0, s1, -7.0, WALK_S - .42)
green('gravel', 194.9, 200, -7.0, WALK_S - .42)
green('ivy', 135.2, 145.3, WALK_N + .42, -18.42)
for s0, s1, t0, t1 in ((116.8, 119.4, -21.9, -17.9), (116.7, 119.5, -6.7, -2.9), (134.98, 136.8, -6.6, -2.9), (142.4, 144.4, -6.6, -2.9)):
    green('ivy', s0, s1, t0, t1, .36)
beds = unary_union([p[1] for p in pieces if p[0] in ('lawn', 'ivy', 'gravel')])
for s, t, r in ((203.3, -4.9, 1.5), (49.9, -20.3, .9), (197.6, -20.6, 1.3)):
    lay('earth', affinity.scale(Point(s, t).buffer(r), 1.2, .7), LAWN, within=beds)
for s in (1.5, 7.3, 12.8, 57.3, 61.8, 90.3, 95.8, 171.3, 176.3):
    lay('earth', affinity.scale(Point(s, -4.9).buffer(1.15, quad_segs=5), 1.15, .72), LAWN, within=beds)

# basin of the great lamp
basin = affinity.scale(Point(38.65, -3.75).buffer(1, quad_segs=6), 1.3, .92)
lay('concrete', basin.buffer(-.16), WALK + .04)
pieces.append(['void', basin.difference(basin.buffer(-.16)), 0, (0, 0), 0])
kerbs.append({'k': 'lime', 'line': LineString(basin.exterior.coords), 'h': WALK + .17, 'w': .16})

# grey ramps down to the crossings, between two cheeks of stone
for s0, s1 in ((23.7, 27.7), (110.2, 114.4), (145.1, 148.6), (190.5, 193.2)):
    lay('plate', rect(s0, -4, s1, WALK_S - .3), WALK, o=(s0, -4))
    lay('concrete', rect(s0 - .4, -4, s0, WALK_S - .3), WALK)
    lay('concrete', rect(s1, -4, s1 + .4, WALK_S - .3), WALK)

# ---------------------------------------------------------------- dropped kerbs: middle, way in, half width, depth, height left
def dip(s, t, ds, dt, half, deep, to=.025):
    dips.append([*xz(s, t), *[round(float(v), 4) for v in D * ds + N * dt], half, deep, to])
for s, w in ((24.8, 2.5), (113.9, 2.5), (147.3, 2.3), (191.5, 2.5)):
    dip(s, KERB_N, 0, -1, w, 1.5)
    dip(s, WALK_N, 0, 1, w - .35, 2.2)
for s, w in ((26, 2.5), (112.4, 2.6), (146.9, 2), (191.9, 2)):
    dip(s, KERB_S, 0, 1, w, 1.5)
    dip(s, WALK_S, 0, -1, w - .3, 1.6)
for t in (-12.2,):
    dip(119.9, t, -1, 0, 3.6, 1.5)
    dip(134.65, t, 1, 0, 3.6, 1.5)
dip(34.4, -33.8, -1, 0, 1.4, 1.2)
dip(40.65, -33.8, 1, 0, 1.4, 1.2)
dip(36, 9.1, -1, 0, 1.3, 1.2)
dip(41.8, 9.1, 1, 0, 1.3, 1.2)
dip(123.2, -35.4, -1, 0, 1.3, 1.2)
dip(129.7, -35.4, 1, 0, 1.3, 1.2)

# ---------------------------------------------------------------- markings
white, yellow = [], []
def line(out, s0, t0, s1, t1, w=.1, dash=0, gap=0):
    n = math.hypot(s1 - s0, t1 - t0)
    step = dash + gap or n
    for k in range(max(1, int((n + gap) / step + 1e-6))):
        a, b = k * step / n, min(1, (k * step + (dash or n)) / n)
        out.append(LineString([(s0 + (s1 - s0) * a, t0 + (t1 - t0) * a), (s0 + (s1 - s0) * b, t0 + (t1 - t0) * b)]).buffer(w / 2, cap_style='flat'))
def zebra(s0, s1, first, n, step=1.0):
    for k in range(n):
        white.append(rect(s0, first + k * step - .25, s1, first + k * step + .25))
def dots(s0, t0, s1, t1, step=1.0):
    n = round(math.hypot(s1 - s0, t1 - t0) / step)
    for k in range(n + 1):
        s, t = s0 + (s1 - s0) * k / n, t0 + (t1 - t0) * k / n
        white.append(rect(s - .24, t - .2, s + .24, t + .2) if s0 != s1 else rect(s - .25, t - .24, s + .25, t + .24))
def arrow(s, t, turn, long=4.6, right=False):
    """The tail at s, t; turn in degrees, 0 along s."""
    shape = [(0, -.07), (long - 1.5, -.07), (long - 1.5, -.32), (long, 0), (long - 1.5, .32), (long - 1.5, .07), (0, .07)]
    if right:
        shape = [(0, -.07), (long - 1.5, -.07), (long - .75, .4), (long - .55, .2), (long, 1), (long - 1.35, .85), (long - 1.15, .62), (long - 1.75, .07), (0, .07)]
    white.append(affinity.translate(affinity.rotate(Polygon(shape), turn, origin=(0, 0)), s, t))
STROKES = {'M': [[(0, 0), (0, 1), (.5, .35), (1, 1), (1, 0)]], 'O': [[(.2, 0), (0, .2), (0, .8), (.2, 1), (.8, 1), (1, .8), (1, .2), (.8, 0), (.2, 0)]], 'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]],
           'S': [[(1, .85), (.75, 1), (.2, 1), (0, .8), (.15, .55), (.85, .45), (1, .2), (.8, 0), (.2, 0), (0, .15)]], 'A': [[(0, 0), (.5, 1), (1, 0)], [(.2, .35), (.8, .35)]],
           'X': [[(0, 0), (1, 1)], [(0, 1), (1, 0)]], 'I': [[(.5, 0), (.5, 1)]], '3': [[(0, .9), (.3, 1), (.8, 1), (1, .75), (.55, .52), (1, .28), (.8, 0), (.2, 0), (0, .12)]]}
STROKES['0'] = STROKES['O']
def text(out, words, s, t, w, h, step, turn=0, thick=.1):
    for k, c in enumerate(words):
        g = unary_union([LineString([(x * w, -y * h) for x, y in p]).buffer(thick / 2, cap_style='square', join_style='mitre') for p in STROKES[c]])
        out.append(affinity.translate(affinity.rotate(affinity.translate(g, k * step, 0), turn, origin=(0, 0)), s, t))

zebra(22.2, 27.3, -27.6, 6)
line(white, 29.05, -28.0, 29.05, -22.8, .42)
zebra(23.4, 28.4, -1.9, 6)
line(white, 22.85, -2.2, 22.85, 3.3, .36)
zebra(189, 194, -27.65, 6)
line(white, 195.1, -28, 195.1, -22.9, .42)
zebra(189.6, 193.7, -1.85, 6)
line(white, 187.3, -2.2, 187.3, 2.6, .36)
white.append(rect(187.5, 1.9, 189.6, 2.4))
for s, t0, t1 in ((111.4, -27.85, -22.85), (116.3, -27.85, -22.85), (145.1, -27.85, -22.85), (149.7, -27.85, -22.85), (109.35, -1.95, 3.05), (115.75, -1.95, 3.05), (144.9, -1.95, 3.05), (148.85, -1.95, 3.05)):
    dots(s, t0, s, t1)
line(white, 117.4, -28.1, 117.4, -22.8, .42)
line(white, 150.6, -28, 150.6, -22.8, .36)
line(white, 108.45, -2.2, 108.45, 3.2, .4)
line(white, 143.95, -2.2, 143.95, 2.2, .4)
dots(120.4, -28.5, 131.6, -28.5, 1.02)
dots(123.9, -35.4, 129.1, -35.4, 1.04)
dots(120.4, -16.1, 134.2, -16.1, 1.06)
dots(120.4, -8.45, 134.2, -8.45, 1.06)
line(white, 121.9, -17.65, 132.7, -17.65, .42)
line(white, 127, -22, 127, -17.9, .1)
line(white, 126.95, -8, 126.95, -2.5, .13)
line(white, 121.6, -22, 121.6, -17.5, .1, 1.2, .5)
line(white, 121.6, -7.8, 121.6, -2.8, .1, 1.2, .5)
line(white, 132.95, -22.2, 132.95, -17.5, .1)
line(white, 132.9, -7.8, 132.9, -2.8, .1, 1.2, .5)
line(white, 132.95, -21.8, 134.6, -21.8, .1)
arrow(124.3, -21.8, 90, 3.6)
arrow(130.15, -21.8, 90, 3.6)
arrow(125.5, -7.3, 90, 4)
arrow(128.6, -7.3, 90, 4)
for s, t0 in ((35.35, -35.2), (36.35, -35.2), (37.35, -35.2), (38.35, -35.2), (39.35, -35.2)):
    white.append(rect(s - .25, t0, s + .25, t0 + 3))
line(white, 34, -31.05, 40.9, -31.05, .4)
for s in (37.1, 38.1, 39.1, 40.1, 41.1):
    white.append(rect(s - .2, 8, s + .2, 10.2))
line(white, 33.6, 3.75, 44, 3.75, .3, .85, .52)
line(white, 39.6, 12, 39.6, 26, .1)
line(white, 124.1, 6.35, 130.8, 6.35, .42)
line(white, 124.3, 6.95, 130.9, 6.95, .12)
dots(125, 7.85, 130.2, 7.85, 1.04)
dots(125.5, 10.4, 129.8, 10.4, 1.05)
for s in (19.2, 59.8, 106.4, 142.2):
    arrow(s, -24.3, 180)
for s in (8.4, 65.8, 95.4):
    arrow(s, -.75, 0)
    arrow(s, 2, 0, 4.6, True)
arrow(138, -.35, 0)
line(white, -3, .7, 22, .7, .09, 3.5, 2)
line(white, 53, .7, 108, .7, .09, 3.5, 2)
line(white, -3, -26.6, 10.2, -26.6, .12, .9, .6)
text(white, 'MOTOS', 1.4, -27.05, .42, .72, 2.1)
line(white, 195.7, -26.35, 209.4, -26.35, .12, .9, .6)
line(white, 12, 1.85, 22.4, 1.85, .12, .9, .6)
line(white, 131.8, 2, 143.6, 2, .12, .9, .6)
for s in (51.1, ):
    for t in (-1.05, 2.05):
        ring = affinity.scale(Point(s, t).buffer(1, quad_segs=8), .92, .56)
        white.append(ring.difference(affinity.scale(Point(s, t).buffer(1, quad_segs=8), .8, .45)))
        text(white, '30', s - .22, t - .36, .34, .8, .44, 90, .08)
line(yellow, 46.2, -26.6, 92, -26.6, .1, 1.1, .35)
line(yellow, 46.2, -26.4, 92, -26.4, .1, 1.1, .35)
for s in np.arange(47, 91, 6):
    line(yellow, s, -26.9, s + 2.6, -28.1, .1)
    line(yellow, s + 2.6, -28.1, s + 5.2, -26.9, .1)
text(yellow, 'TAXI', 51, -26.95, .38, .7, .62)
line(yellow, 135.3, -26.5, 144.5, -26.5, .1, 1, .4)
line(yellow, 135.3, -28.1, 135.3, -26.5, .1)
line(yellow, 151.2, -26.5, 188, -26.5, .1, 1, .4)
line(yellow, 150, 1.9, 186.5, 1.9, .1, 1, .4)
line(yellow, 194.6, 1.9, 209.4, 1.9, .1, 1, .4)
for s in np.arange(195, 208, 4.5):
    line(yellow, s, 3.2, s + 2, 2, .1)
lay('white', unary_union(white), within=road)
lay('yellow', unary_union(yellow).difference(unary_union(white)), within=road)

# ---------------------------------------------------------------- iron: middle, size, turn. `on` tells the height
def iron(kind, spots, h, round_=False):
    for s, t, w, *d in spots:
        shape = Point(s, t).buffer(w, quad_segs=6) if round_ else rect(s - w / 2, t - (d[0] if d else w) / 2, s + w / 2, t + (d[0] if d else w) / 2)
        pieces.append([kind, shape, h, (s, t), 0.0])
iron('drain', [(s, -22.62, .86, .46) for s in (37.6, 78.3, 118.3, 135.9, 163.7, 196.3)] + [(s, -2.12, .86, .46) for s in (37.8, 77.6, 117.3, 135.9, 193.8)], 0)
iron('drain', [(s, -28.33, .6, .16) for s in (28.3, 47.3, 75.8, 81.8, 88, 135.5)] + [(s, 3.58, .6, .16) for s in (30.4, 48.2, 82.8, 116.3, 194, 202)], 0)
iron('cover', [(37.7, -.65, .55), (137.7, -.5, .5), (194.8, -.5, .55), (8, -24, .55), (89.5, -24, .6), (190.4, -24, .65), (38.9, 10.6, .6), (129.8, 7.1, .7)], 0)
iron('lid', [(33.9, -31.7, .35), (131.9, -18.4, .35)], 0, True)
iron('lid', [(24.9, 8, .36), (122.3, 7.6, .42), (131.9, 9, .36), (118.2, -31.9, .35), (170.7, 9, .3), (132.8, 6.4, .18)], PAVE, True)
iron('cover', [(30.6, -29.9, .62), (43.6, -29.75, .6), (44.2, -31.7, .5), (43.3, -31.4, .2, .35), (33.2, 5.3, .55), (43.8, 5.4, .55), (43.1, 8.4, .45), (72.9, 5.8, .3), (72.8, 8.9, .42), (81.5, 10, .4),
               (115.6, -31.2, .42), (120.1, -32.4, .4), (75.3, -31.7, .2), (45.6, -30.8, .25), (157.8, -30, .72), (159.1, -29.7, .6), (141.3, -31.2, .42), (147.5, -35, .45), (158.4, 4.85, .55), (120.9, 5.9, .35)], PAVE)
iron('hatch', [(77.4, 5.1, 1.1, .85)], PAVE)
iron('cover', [(186.8, -7.5, .8), (189.8, -7.6, .62), (106.7, -7.4, .45), (77.9, -7.5, .45), (49.9, -7.4, .45), (20.4, -18.1, .4), (115.4, -19, .4), (115.6, -20.1, .4), (192.7, -21, .4), (192.7, -18.1, .3), (39.9, -3.2, .4),
               (135.9, -13.8, 1.1, .7), (192.3, -5.3, .62)], WALK)
iron('sheet', [(186.6, -4.7, 2.9, 2), (196.1, -4.1, 1.6, 1.3), (202.9, -6, 1.8, 1.1)], LAWN + .02)

# ---------------------------------------------------------------- tree pits: a square of earth left open in the border
PITS_N = [1.8, 7.4, 12.9, 18.4, 52.6 - 4.2, 52.6, 57.2, 62.6, 68.1, 73.6, 78.9, 84.4, 89.9, 95.4, 101, 106.5, 135.1, 140.0, 153, 159, 164.9, 170.9, 176.9, 182.8, 187.6, 198.6, 204.1]
PITS_S = [1.3, 6.8, 12.3, 17.9, 23.2, 51.4, 56.9, 62.4, 67.9, 73.4, 78.9, 84.2, 89.5, 94.9, 100.2, 105.4, 117.6, 136.1, 141.6, 153, 158.7, 164.5, 170.7, 176.4, 182.3, 188.2, 198, 201.8, 207.3]
pits = [(s, KERB_N - .54) for s in PITS_N] + [(s, KERB_S + .54) for s in PITS_S]
for s, t in pits:
    pieces.append(['pit', rect(s - .28, t - .24, s + .28, t + .24), PAVE - .07, (s, t), 0.0])

# ---------------------------------------------------------------- trees, read off the panoramas on the upright plane of each row
# s, height, lowest leaves, width of the crown, share of a full crown's leaves, how far the crown leans along s. Heights from the foot, about 0.3 m sure
# on the pavements and 0.7 m on the promenade. On the promenade s, t of the foot, from its bearing in two or three panoramas (they agree to
# 3 cm); the height of the tree at s -11.9 is a guess. The pits at s 12.9 north and 141.6 south stand empty.
ORANGE_N = [(-9.2, 3.3, 2.1, 1.7), (-3.7, 3.3, 2.2, 1.7, 1, .5), (1.8, 4.3, 2.3, 2.4), (7.4, 3.5, 2.4, 1.6, .8), (18.4, 4.5, 1.9, 3.1), (48.4, 4.1, 2.3, 2.4), (52.6, 3.6, 2.5, 1.8),
            (57.2, 3.3, 2.4, 1.6, .8), (62.6, 5.9, 2.6, 3.5, .85), (68.1, 3.6, 2.2, 1.3), (73.6, 3.8, 2.4, .9, .45), (78.9, 6.4, 2.6, 3.4), (84.4, 5, 2.4, 3.1), (89.9, 6.1, 2.3, 3.7),
            (95.4, 5.6, 2.4, 3.6), (101, 4.7, 2, 2.3), (106.5, 5.2, 2.3, 2.9), (135.1, 3.6, 2.3, 1.8), (140, 3.9, 2.3, 2.3, .8), (153, 3.5, 2.2, 1.7, .8), (159, 3, 1.9, 1.5, .8),
            (164.9, 5.7, 2.8, 3.7), (170.9, 3.1, 2.1, 1.2, .8), (176.9, 3, 2, 1.1), (182.8, 3.2, 2.2, 1.4, .6), (187.6, 6.5, 2.9, 3.7), (198.6, 5.2, 2.6, 2.9), (204.1, 5.4, 3.3, 3.3), (209.2, 5.8, 2.6, 4.4)]
ORANGE_S = [(-9.8, 4.3, 2.5, 2.3), (-4.1, 3.8, 2.4, 2, .8), (1.3, 4, 2.3, 2.1, .8), (6.8, 3.8, 2.3, 1.9, .7), (12.3, 3.5, 2.3, 1.6, .7), (17.9, 3.8, 2.2, 1.9, .8), (23.2, 3.8, 2.5, 1.4, .7, -.4),
            (51.4, 4, 2.5, 2), (56.9, 5.1, 2.4, 2.4), (62.4, 5.8, 2.3, 3.9), (67.9, 3.5, 1.9, 1.9), (73.4, 5.8, 2.5, 3.2), (78.9, 6.5, 2.3, 3.8), (84.2, 5.7, 2.5, 3.6), (89.5, 5.9, 2.5, 3.7),
            (94.9, 5.4, 2.7, 3.7, 1, -.3), (100.2, 5.7, 2.5, 3.4), (105.4, 5.7, 2.6, 4.3), (117.6, 8, 2.2, 4.9), (136.1, 3.4, 1.8, 1, .4), (153, 5.2, 2.1, 2.3), (158.7, 3.2, 2, 1.1, .2),
            (164.5, 6.5, 2.2, 3.8), (170.7, 5, 2, 2.7), (176.4, 5.8, 2, 4), (182.3, 7.1, 2.2, 3.9), (188.2, 7.3, 2.7, 4.4), (198, 5.8, 2.5, 2.9), (201.8, 6.2, 2.4, 3.5), (207.3, 7.1, 2.2, 4.4)]
TIPU_N = [(-11.9, -21, 11, 3.8, 6.5), (-6.9, -20.9, 11, 3.6, 6), (-1.7, -21, 10.5, 3.3, 5.5), (4.6, -21, 11.2, 4, 7.5), (9.8, -21, 10.6, 4, 6),
          (15.1, -21, 11.4, 4, 6.5), (21.2, -21, 10.6, 3.6, 6), (28.1, -20.9, 11.5, 3.6, 7), (48.3, -20.9, 11, 4.2, 5.5),
          (54.4, -20.9, 11.8, 4.8, 8.5), (59.4, -20.95, 10.4, 5, 5), (64.9, -20.9, 10.6, 3.6, 5.6), (70.9, -21, 12.3, 4.2, 7.5),
          (76.2, -20.95, 12.3, 4.3, 7), (81.7, -20.9, 11, 4.2, 6.5), (87.9, -20.95, 11.5, 4, 6.5), (92.2, -20.85, 11.8, 4, 7),
          (102.2, -20.85, 11.5, 3.4, 6, 1, 1.2), (150.2, -20.9, 12.5, 4, 7.5), (156.3, -20.8, 12.5, 4, 7), (162.1, -20.85, 12.6, 3.8, 7),
          (168.3, -20.75, 12.6, 3.8, 7.5), (174.4, -20.85, 12.4, 3.4, 7), (180.4, -20.75, 12.8, 4, 8, 1, -2.8), (202.5, -20.2, 7, 2.8, 4, .8),
          (207.2, -20.65, 12, 3, 8), (212.6, -20.8, 11.5, 3.6, 7)]
TIPU_S = [(-11.3, -3.65, 11.8, 4, 7), (-6.6, -3.75, 11.6, 4, 7), (-1.5, -3.65, 11.8, 4, 7.5), (4.9, -3.7, 11.9, 4.2, 7), (10.3, -3.6, 12.2, 4.2, 7),
          (15.5, -3.6, 12.4, 4.2, 7), (21.6, -3.65, 11.5, 3.8, 7.5), (47.4, -3.65, 11.4, 4.2, 7.5), (54.5, -3.65, 12.3, 4.6, 8),
          (59.85, -3.6, 12, 4.4, 6.5), (65.2, -3.6, 11.8, 4.4, 6.5), (71, -3.75, 12.4, 4.4, 7.5), (76.4, -3.65, 12.6, 4.4, 7.5),
          (81.5, -3.65, 12, 4.2, 7), (87.7, -3.65, 12.3, 4.2, 7.5), (93, -3.65, 12.2, 4.2, 7), (98.5, -3.6, 11.9, 4.2, 7), (103.7, -3.7, 12.6, 4, 8),
          (150, -3.8, 12.2, 3.8, 7), (155.9, -3.7, 12.6, 4.2, 8), (167.7, -3.65, 13, 4.4, 9), (174.1, -3.55, 13, 4.4, 8),
          (181.65, -3.85, 11.5, 4.4, 7, .8), (211.5, -3.35, 12.5, 4, 8.5)]
OTHERS = [('elm', 32.95, -20.95, 11.5, 3.4, 6), ('elm', 38.2, -20.9, 11.5, 3.2, 6), ('elm', 144.4, -20.85, 13, 2.4, 7), ('elm', 186.45, -20.7, 14, 4.4, 9.5), ('elm', 196.45, -20.7, 13.6, 4, 8.5),
          ('kurrajong', 43.35, -20.95, 10.5, 2.9, 4.6, .8), ('kurrajong', 109.05, -20.8, 6.6, 2.4, 5.2, .8), ('kurrajong', 136.05, -20.7, 7.6, 2.6, 4.6, .55),
          ('orchid', 35.9, -3.9, 5.6, 2.3, 4.8, .8), ('orchid', 144.4, -4.15, 8, 2, 5), ('jacaranda', 118.5, -3.75, 9.8, 2.9, 5.6), ('jacaranda', 136.1, -4.2, 7.6, 2.4, 3.6, .6)]
trees = [('orange', s, KERB_N - .54, *r) for s, *r in ORANGE_N] + [('orange', s, KERB_S + .54, *r) for s, *r in ORANGE_S]
trees += [('tipuana', *r) for r in TIPU_N + TIPU_S] + OTHERS
GIRTH = {'orange': .0125, 'tipuana': .0132, 'elm': .02, 'kurrajong': .02, 'orchid': .017, 'jacaranda': .012}    # as in SPECIES of src/trees.js
soil = [LineString(k['line']).envelope.buffer(-.3) for k in kerbs if k['k'] == 'coping']
def clear(k, s, t, h):
    """A trunk with its flare stays 12 cm clear of the coping, whatever the few decimetres that beds and trees were read apart."""
    foot = Point(s, t)
    bed = min(soil, key=foot.distance)
    if k == 'orange' or not S0 < s < S1:
        return s, t
    assert bed.distance(foot) < .5, ('no bed for', k, s, t)
    free = bed.buffer(-(1.35 * GIRTH[k] * h + .12))
    near = foot if free.contains(foot) else free.exterior.interpolate(free.exterior.project(foot))
    if near.distance(foot) > .01:
        print('moved off the coping:', k, s, t, '->', round(near.x, 2), round(near.y, 2))
    return near.x, near.y
def tree(k, s, t, h, low, w, full=1, lean=0):
    s, t = clear(k, s, t, h)
    return {'k': k, 'at': xz(s, t), 'h': h, 'low': low, 'w': w, 'full': full, 'lean': [round(float(v), 2) for v in D * lean]}

# ---------------------------------------------------------------- one plan out of all the layers
def rings(p):
    return [[xz(*c) for c in r.coords[:-1]] for r in (p.exterior, *p.interiors)]

# Kerbs run along the edge between road and pavement, the pavement on their right hand.
def edges(shape, kind, h, w):
    for p in getattr(shape, 'geoms', [shape]):
        run = p.boundary.intersection(road.buffer(.004)).simplify(.004)
        run = linemerge(run) if run.geom_type.startswith('Multi') else run
        for g in getattr(run, 'geoms', [run]):
            if g.length < .5:
                continue
            (a, b), (c, d) = g.interpolate(g.length / 2 - .05).coords[0], g.interpolate(g.length / 2 + .05).coords[0]
            n = math.hypot(c - a, d - b)
            if not p.contains(Point((a + c) / 2 - (d - b) / n * .1, (b + d) / 2 + (c - a) / n * .1)):
                g = LineString(g.coords[::-1])
            kerbs.append({'k': kind, 'line': g, 'h': h, 'w': w})
edges(side, 'granite', PAVE, .27)
edges(prom, 'lime', WALK, .26)
pieces.append(['void', unary_union([side.intersection(road.buffer(.27)), prom.intersection(road.buffer(.26))]), 0, (0, 0), 0])

over, areas, total = Polygon(), [], {}
# Neighbours overlap by a few millimetres: no light comes through the seams.
for kind, shape, h, o, turn in reversed(pieces):
    left = shape.difference(over)
    over = over.union(shape)
    if kind == 'void':
        continue
    left = left.buffer(-.004, join_style='mitre').buffer(.004, join_style='mitre')
    for p in getattr(left, 'geoms', [left]):
        if p.geom_type == 'Polygon' and p.area > .004:
            areas.append({'k': kind, 'h': round(h, 3), 'o': xz(*o), 'a': round(ANGLE + turn, 5), 'p': rings(p.simplify(.002).buffer(.003, join_style='mitre'))})
            total[kind] = total.get(kind, 0) + p.area

def closed_right(line):
    """Runs round a bed with the bed on the right hand."""
    return LineString(line.coords[::-1]) if not LinearRing(line.coords).is_ccw else line
for k in kerbs:
    if k['line'].is_ring:
        k['line'] = closed_right(k['line'])
# To the north Assalt, Sant Francesc and Comte de Rius go on in side_streets_ground.py: no end there. Each end is only as wide as
# its street: without a width it would run on across Carrer Unio (s 122 to 134), which goes on in unio_ground.py
ENDS = [[*xz(s, 26), *(-N).round(5), half] for s, half in ((43, 14), (194, 9))]
GAME = affinity.affine_transform(WORLD, [D[0], N[0], D[1], N[1], *A])
out = {
    'axis': [*A.tolist(), *B.tolist()], 'angle': round(ANGLE, 6),
    'ends': ENDS, 'blend': BLEND, 'outline': [rings_of(p) for p in polygons(GAME)], 'clear': [rings_of(p) for p in polygons(cleared(GAME.buffer(.02), ENDS))],
    'areas': areas, 'plain': plain([(k, affinity.affine_transform(s, [D[0], N[0], D[1], N[1], *A]), h, xz(*o), ANGLE + turn) for k, s, h, o, turn in pieces]), 'kerbs': [{'k': k['k'], 'h': round(k['h'], 3), 'w': k.get('w', .3), 'p': [xz(*c) for c in k['line'].coords]} for k in kerbs],
    'dips': dips,
    # beds fall towards the promenade: origin, direction, width, fall
    'slopes': [[*xz(0, WALK_N), *N.round(5), 3.95, .15], [*xz(0, WALK_S), *(-N).round(5), 4.6, .15]], 'pits': [xz(*p) for p in pits], 'trees': [tree(*t) for t in trees], 'rows': [-13, 214, -31, 6],
    'cubes': [[*xz(s, t), .5, .5, .5] for s, t in ((23.6, -18), (25.9, -18), (189.9, -20), (191.4, -20), (192.8, -20), (22.8, -7.6), (25.4, -7.3))],
}
json.dump(out, open('public/city/rambla.json', 'w'), separators=(',', ':'), default=float)
print(len(areas), 'areas', len(kerbs), 'kerbs', {k: round(v, 1) for k, v in sorted(total.items())}, 'missing', round(WORLD.difference(over).area, 3))

if __name__ == '__main__':
    from PIL import Image, ImageDraw
    K = 12
    im = Image.new('RGB', (int(215 * K), int(78 * K)), 'black')
    d = ImageDraw.Draw(im)
    tone = dict(road='#444', gutter='#998', slab='#bba', border='#99a', promenade='#876', patch='#333', grid='#dcb', grooved='#edc', panot='#579', redtile='#a54', lime='#ccc', lawn='#4a3', ivy='#263', gravel='#ca8',
                earth='#742', concrete='#999', mortar='#866', plate='#678', white='#fff', yellow='#fc0', drain='#000', cover='#210', lid='#210', hatch='#f80', sheet='#555', pit='#520')
    back = lambda p: [(((q := (np.array(c) - A)) @ D + 4) * K, (q @ N + 51) * K) for c in p]
    for a in sorted(areas, key=lambda a: -Polygon(a['p'][0]).area):
        d.polygon(back(a['p'][0]), fill=tone[a['k']])
    for k in out['kerbs']:
        d.line(back(k['p']), fill='#f0f' if k['k'] == 'coping' else '#0ff', width=2)
    im.save('local/plan/plan.png')
