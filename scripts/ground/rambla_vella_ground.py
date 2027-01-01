"""The ground of the Rambla Vella, from the Imperial Tarraco to the round place by the Passeig de Sant Antoni, with the mouths of its side streets.

Metres on the axes VELLA, VELLA_MID, VELLA_LOW, VELLA_END, ASSALT_N, FRANCESC, RERA, AGUSTI, PORTALET, MARAGALL, GIRONA, CLARA and OLEGUER of
ground_views.py, read off its top views (docs/ground.md). Writes public/city/ground/rambla_vella.json; run font_ground.py first, whose streets it goes on from.
Measured (0.1 to 0.2 m): kerbs, bands, crossings, markings, covers. Guessed: what parked cars and containers hid (kerbs run on straight there), Sant Agusti and the lane of Comte de Rius beyond 12 m, seen aslant from the Rambla only.
"""
import json
import math

import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points, unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, smooth

WEST, MID, LOW, END = Street((-138, -124), (-60, -72.5)), Street((-60, -72.5), (91, 26)), Street((91, 26), (212, 107.5)), Street((212, 107.5), (262, 134))
ASSALT, FRANCESC, RERA, RIUS = Street((-128, -113), (-172.5, -54.2)), Street((-61.2, -64.8), (-87.4, -22.5)), Street((-60.6, -86.8), (-50.6, -104.5)), Street((-5.1, -34.9), (-30, 5.7))
AGUSTI, PORTALET, MARAGALL = Street((91, 26), (66, 61)), Street((93.8, 25.9), (103.5, 9)), Street((129.5, 55.7), (112.2, 84.1))
GIRONA, CLARA, OLEGUER, FRUCTUOS = Street((166, 80), (139.2, 120.1)), Street((194.5, 105.9), (167.6, 147.9)), Street((167, 77), (194.9, 34.4)), Street((18.4, -70.3), (.6, -40.9))
TOP, QUARTER = .15, math.pi / 2
W, M, L, E = [lambda *p, a=a: [a.at(*q) for q in p] for a in (WEST, MID, LOW, END)]
on = lambda street, *p: [street.at(*q) for q in p]
soft = lambda pts: smooth(pts, 2)

# ---------------------------------------------------------------- the open space between the houses
done = unary_union([Polygon(p[0], p[1:]).buffer(0) for n in ('font', 'balco', 'yards', 'rambla_east') for p in json.load(open(laid_at(n)))['outline']])
main = unary_union([WEST.rect(-4, -19, 40, 9.4), WEST.rect(-4, 5, 18, 17), WEST.rect(36, -13, 97, 11), MID.rect(-3, -14, 183, 13), LOW.rect(-3, -9.25, 150, 13), LOW.rect(96, -11.6, 108.2, -9), END.rect(-1, -9.3, 12, 13.4), END.rect(8, -26, 59, 14)])
lawn = Polygon([*L((108.4, -9.25), (150, -9.25)), *E((4, -9.8), (8, -9.2), (13, -10.5), (16.5, -12.9), (19, -16), (20.5, -19), (21, -30), (-10, -34)), LOW.at(108.4, -40)])
reach = unary_union([main, ASSALT.rect(2, -8, 66, 9), ASSALT.rect(12, 5, 36, 14), FRANCESC.rect(-4, -10, 48, 10), RERA.rect(-6, -6, 20, 6), RIUS.rect(3, -5, 24, 6), AGUSTI.rect(5, -6, 30, 7), PORTALET.rect(3, -8, 24, 8), MARAGALL.rect(3, -8, 32, 9), GIRONA.rect(3, -7, 48, 7),
                     CLARA.rect(-2, -9, 48, 7), OLEGUER.rect(3, -3.5, 24, 2.9), FRUCTUOS.rect(30, -4, 46, 4)]).difference(lawn)
walk = unary_union([WEST.rect(2, -2, 92, 2), MID.rect(0, -2, 181, 2), LOW.rect(0, -2, 146, 2), END.rect(0, 0, 30, 5), ASSALT.rect(8, 4, 60, 4.6), FRANCESC.rect(0, 0, 46, 1), RERA.rect(0, 0, 19, .5), RIUS.rect(3, .5, 20, 1), AGUSTI.rect(6, 0, 28, .4), PORTALET.rect(3, 0, 17, .4),
                    MARAGALL.rect(4, 0, 30, .4), GIRONA.rect(4, 0, 46, .4), CLARA.rect(0, 0, 46, .4), OLEGUER.rect(3, .5, 23, 1), FRUCTUOS.rect(33.2, -.3, 42, .3)])
free = reach.difference(houses()).difference(done)
free = unary_union([p for p in getattr(free, 'geoms', [free]) if p.intersects(walk)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(done).buffer(0)
outline = unary_union([p for p in getattr(outline, 'geoms', [outline]) if p.intersects(walk) and p.area > 3])
plan = Plan(outline)
# Assalt, Sant Francesc, Comte de Rius and Girona go on in side_streets_ground.py, Sant Agustí and Maragall in verdaguer_ground.py: no end there
# Via Imperi covers s=19.04..31.61. Keep the fade on either side only.
imperi = WEST.rect(19.04, -20.5, 31.61, -18.9)
ends = [WEST.end(-4, 0, 1, 0, 14), WEST.end(6.52, -19, 0, 1, 12.52),
        WEST.end(34.805, -19, 0, 1, 3.195), RERA.end(20, 0, -1, 0, 6),
        OLEGUER.end(24, 0, -1, 0, 4), END.end(40, -26, 0, 1, 20), END.end(59, 0, -1, 0, 28)]

# ---------------------------------------------------------------- blocks of pavement: the kerb line, then round behind the houses
CENTRE = END.at(42, -12)
blocks = [
    Polygon([*soft(W((3.4, -22), (1.5, -14), (0, -10), (-1, -6), (-2, -4), (-6, -2))), WEST.at(-8, -22)]),
    Polygon(soft(W((11.2, -21), (8.6, -14.5), (9.3, -13), (11.5, -12.2), (14, -11.9), (16.2, -12.4), (17.2, -13.8), (17.9, -21), (11.2, -21)))),
    Polygon([*soft(W((30.8, -21), (28, -14.5), (26.9, -11.8), (27.8, -10), (29.6, -8.9), (33, -8.6), (79, -8.4), (81.4, -8.9), (82.5, -10.5), (82.4, -13))), *on(RERA, (2, -2.3), (22, -2.05), (22, -9)), WEST.at(40, -30)]),
    Polygon([*on(RERA, (22, 9), (22, 2.05), (3, 2)), *soft(W((87.2, -12), (87.6, -10), (89, -8.3), (92, -7.9))), *M((10, -7.9), (31, -7.7), (56, -7.5), (82, -7.1), (105, -6.7), (125, -6.6), (160, -6.2)), *soft(M((172, -6.2), (175.5, -6.1), (178, -7), (179.1, -9), (178.8, -14))), *on(PORTALET, (24, -2.65), (24, -12)), *M((150, -40), (0, -30))]),
    Polygon([*on(PORTALET, (24, 12), (24, 2.15), (9, 1.75)), *soft(L((3.7, -11), (3.9, -8), (4.8, -6.2), (7, -5.3), (10, -5.5))), *L((20, -5.6), (45, -5.5), (82, -5.2)), *soft(L((85, -5.1), (87.6, -5.7), (89.2, -7.4), (89.7, -9.5))), *on(OLEGUER, (10, -1.35), (26, -1.35), (26, -8)), LOW.at(40, -40)]),
    Polygon([*on(OLEGUER, (26, 8), (26, 2.35), (9.5, 2.35)), *soft(L((94.6, -9.5), (95, -7.4), (96.3, -5.8), (99, -5.2))), *L((120, -5.15), (145, -5.1)), *soft(E((0, -5.5), (6, -5), (10, -5.1), (13, -5.9), (17, -7.9), (20, -11), (23.4, -15.5), (24.8, -19), (25, -28))), LOW.at(120, -40)]),
    Polygon([*on(ASSALT, (68, -1.8), (50.5, -.1), (40, .95), (27, 2.1), (16, 3.2)), *soft([*on(ASSALT, (11, 3.5), (7, 3.1)), *W((9.6, 11.5), (10.6, 8.7), (12.2, 6.8), (14, 5.3), (16, 4.5), (19, 4))]), *W((40, 4), (86, 4.2)), *soft([*W((88.6, 4.3), (90.6, 4.9), (91.6, 6.3)), *on(FRANCESC, (3, 4.9), (8, 4.75))]), *on(FRANCESC, (50, 4.9), (50, 14)), ASSALT.at(68, -14)][::-1]),
    Polygon([*on(FRANCESC, (50, -14), (50, -4.7), (12, -5)), *soft([*on(FRANCESC, (6, -5.2)), *M((8.7, 8.6), (8.9, 6.8), (9.9, 5.5), (11.6, 4.9), (14, 4.8))]), *M((25, 4.9), (40, 5.3), (60, 5.4), (88, 5.6), (100, 5.8), (110, 6), (140, 6.3), (168, 6.9)), *L((4, 7), (38, 7)), *soft(L((41, 7), (43.4, 7.4), (44.8, 8.8), (45.1, 11.4))), *L((45.1, 30), (-60, 40))]),
    Polygon([*L((52.9, 30), (52.9, 11.6)), *soft(L((53.1, 9.6), (54, 7.8), (56, 6.9), (59, 6.8))), *L((82, 6.9)), *soft(L((86, 7), (88.4, 7.9), (89.6, 9.6), (89.8, 12.5))), *on(GIRONA, (10, 1.75), (50, 1.75), (50, 9)), LOW.at(60, 40)]),
    Polygon([*on(GIRONA, (50, -9), (50, -1.25), (10, -1.25)), *soft(L((93.8, 11), (94, 9), (95.1, 7.6), (97.5, 7.1))), *L((110, 7)), *soft(L((122, 6.9), (125, 7.3), (127.2, 8.7), (128.2, 10.8), (128.3, 13.5))), *on(CLARA, (6, 1.95), (50, 1.75), (50, 9)), LOW.at(110, 50)]),
    Polygon([*on(CLARA, (50, -14), (50, -6.6), (8, -7.2)), *soft([*L((142.6, 13), (143, 10.4), (144.4, 8), (147, 7.1)), *E((2, 7.8))]), *E((5, 8.1), (10, 8.5), (25, 10)), *soft(E((31, 10.7), (37, 11.3), (42, 11.2), (50, 9.8), (55, 8.3), (58, 8), (61, 8.8))), END.at(61, 40)]),
]
blocks.append(Polygon([*soft(on(ASSALT, (11.6, 14), (12, 11.4), (13.4, 10), (16, 9.6))), *on(ASSALT, (24, 8.8), (34, 7.9), (42, 7.35), (52, 6.55), (60, 5.7), (68, 5), (68, 14))]))        # the west side of Assalt
blocks = [b.buffer(0) for b in blocks]
isle = Point(CENTRE).buffer(8.15, quad_segs=16)
lane_r = unary_union([RIUS.rect(3, -5, 26, 6), MARAGALL.rect(7.3, -9, 34, 9), AGUSTI.rect(7, -6, 32, 7), FRUCTUOS.rect(30, -4, 46, 4)])      # on foot, without a kerb
side = unary_union([*blocks, isle, lane_r.difference(unary_union([LOW.rect(43, 0, 55, 11.2), MID.rect(0, -20, 200, 5.3), MID.rect(60, -7.5, 72, 0)]))]).intersection(outline)
road = outline.difference(side)

# ---------------------------------------------------------------- surfaces
plan.lay('road', road, 0, MID)
plan.lay('panot', side, TOP, MID)
for street, a, b in ((WEST, -8, 93.5), (MID, 0, 181), (LOW, 0, 146)):
    plan.lay('panot', side.intersection(street.rect(a, -20, b, 20)), TOP, street)
plan.lay('brick', side.intersection(unary_union([ASSALT.rect(9, -8, 68, 12), FRANCESC.rect(4, -10, 50, 11)])).difference(WEST.rect(-8, -20, 100, 8.8)), TOP, FRANCESC)
plan.lay('plate', side.intersection(unary_union([PORTALET.rect(7, -9, 26, 9), GIRONA.rect(9, -7, 50, 7), CLARA.rect(6, 0, 50, 7)])), TOP, PORTALET)
for s in (8.4, 11.3, 14.1, 17.2):
    plan.lay('band', side.intersection(PORTALET.rect(s - .1, -8, s + .1, 0)), TOP, PORTALET, (s, 0), QUARTER)
for s in (8, 10.9, 16.9, 19.7):
    plan.lay('band', side.intersection(PORTALET.rect(s - .1, 0, s + .1, 8)), TOP, PORTALET, (s, 0), QUARTER)
plan.lay('brick', side.intersection(MARAGALL.rect(7.6, -9, 34, 9)), TOP, MARAGALL)
for t in (-4, 1.6, 4.2):
    plan.lay('band', side.intersection(MARAGALL.rect(7.6, t - .11, 34, t + .11)), TOP, MARAGALL, (0, t))
plan.lay('brick', side.intersection(unary_union([RIUS.rect(8.3, -5, 26, 6), AGUSTI.rect(10.4, -6, 32, 7)])), TOP, AGUSTI)
plan.lay('rosy', side.intersection(unary_union([RIUS.rect(8.3, -5, 26, -1.93), RIUS.rect(8.3, 3.27, 26, 6)])), TOP, RIUS)
plan.lay('band', side.intersection(RIUS.rect(8.3, -2, 26, -1.65)), TOP, RIUS, (0, -1.82))
plan.lay('paver', blocks[1].intersection(outline), TOP, WEST)
plan.lay('setts', road.intersection(OLEGUER.rect(8.2, -4, 26, 5)), 0, OLEGUER)
plan.lay('yard', side.intersection(CLARA.rect(5, -12, 50, -4)), TOP, CLARA)
plan.lay('flag', side.intersection(END.rect(-3, 11.8, 36, 14)), TOP, END, (0, 11))

# ---------------------------------------------------------------- the pale band along the kerbs, which steps back round every tree
def band(street, edge, back, runs, pits, wide=.3, deep=1.5):
    """edge: kerb as (s, t); back: +1 towards the right hand; the band runs .95 behind it, and `deep` further at each tree."""
    at = lambda s: float(np.interp(s, *np.array(edge).T))
    for a, b in runs:
        line = [(a, at(a) + back * .95)]
        for p in sorted(pits):
            if a + 1.5 < p < b - 1.5:
                line += [(p - 1.35, at(p) + back * .95), (p - 1.35, at(p) + back * (.95 + deep)), (p + 1.35, at(p) + back * (.95 + deep)), (p + 1.35, at(p) + back * .95)]
        line.append((b, at(b) + back * .95))
        plan.lay('band', street.shape(LineString(line).buffer(wide / 2, cap_style='flat', join_style='mitre')).intersection(side), TOP, street, (a, line[0][1]))
    for p in pits:
        if any(a <= p <= b for a, b in runs):
            plan.lay('pit', street.rect(p - .5, at(p) + back * .55, p + .5, at(p) + back * 1.55).intersection(side), TOP - .03, street, (p, at(p) + back * 1.05))
TREES = [(WEST, [(29, -8.7), (81, -8.4)], -1, [(31, 80)], [40, 58.5, 64.7]), (WEST, [(18, 4), (90, 4.3)], 1, [(19.5, 75.4), (81, 90)], [20.2, 29.4, 39.4, 48.6, 55.2, 62.2, 68.6, 74, 82, 88.6]),
         (MID, [(-1.8, -7.9), (10, -7.9), (31, -7.7), (56, -7.5), (82, -7.1), (105, -6.7), (125, -6.6), (160, -6.2), (175, -6.1)], -1, [(-1.5, 61), (71, 173)], [3.2, 10.4, 16.2, 23.7, 35, 49.7, 57.3, 76, 85.3, 142.8, 164, 170]),
         (MID, [(11, 4.9), (25, 4.9), (40, 5.3), (60, 5.4), (88, 5.6), (100, 5.8), (110, 6), (140, 6.3), (168, 6.9), (180, 7)], 1, [(13, 60.5), (95.8, 105.4), (113, 167)], [17.3, 25.2, 40.2, 97.9, 138.8, 145.6]),
         (LOW, [(8, -5.4), (20, -5.6), (45, -5.5), (82, -5.2)], -1, [(9, 80.5)], [16.6, 22.4, 41.4]), (LOW, [(4, 7), (41, 7), (58, 6.8), (82, 6.9), (97, 7.1), (110, 7), (122, 6.9)], 1, [(5, 42), (57, 86), (97, 124)], [29.6, 35.8, 41.6, 60.3, 66.6, 72.6, 81.4, 98.5, 106, 112.6, 120.7]),
         (LOW, [(98, -5.2), (147, -5.1)], -1, [(99, 148)], [])]
for street, edge, back, runs, pits in TREES:
    band(street, edge, back, runs, pits)
# red tiles where the crossings land
for street, *r in ((WEST, 28.6, -10.6, 35.4, -8.6), (WEST, 33.2, -12.9, 34.2, -10.6), (WEST, 29.4, 4.2, 33.2, 5), (WEST, 32, 5, 32.9, 7.6), (WEST, 75.8, -10, 80, -8.5), (WEST, 76.1, 4.4, 80.2, 5.2), (WEST, 77.8, 5.2, 78.7, 8.6), (MID, 61, 5.5, 61.5, 11), (MID, 69.8, 5.5, 70.3, 9.8)):
    plan.lay('redtile', street.rect(*r).intersection(side), TOP, street)
# both ways into garages, the slot drain in Maragall
for a, b, c, d in ((88.6, 95.4, 90.6, 96.2), (106.6, 113, 105.7, 111.3)):
    plan.lay('concrete', MID.poly([(a, 5.6), (b, 5.7), (d, 9.6), (d, 10.6), (c, 10.6), (c, 9.4)]).intersection(side), TOP, MID)
plan.lay('drain', MARAGALL.rect(21.1, -4.9, 21.6, 5.6), TOP, MARAGALL, (21.35, .35))
for p in (12.8, 30.3):
    plan.lay('pit', MARAGALL.rect(p - .5, (-4.2 if p < 20 else 4), p + .5, (-3.2 if p < 20 else 5)), TOP - .03, MARAGALL, (p, -3.7 if p < 20 else 4.5))
# the round place: a ring of old stone, grass, flowers
plan.lay('flag', isle, TOP, END)
plan.lay('lawn', Point(CENTRE).buffer(7.05, quad_segs=16), .3, END)
plan.lay('earth', Point(CENTRE).buffer(5.7, quad_segs=12), .33, END)

# ---------------------------------------------------------------- kerbs, dropped at the crossings
plan.edges(side.difference(lane_r).buffer(0), road, 'lime', TOP, .27)
plan.edges(side.intersection(lane_r).buffer(0), road, 'lime', TOP, .27)
ring = LineString(Point(CENTRE).buffer(7.1, quad_segs=16).exterior.coords)
plan.game_kerb('lime', ring, Point(CENTRE).buffer(6.9), .3, .2)
dip = lambda street, s, t, back, half, to=.03: [*street.at(s, t), *(street.n * back), half, 1.6, to]
dips = [dip(WEST, 32.6, -8.6, -1, 2.3), dip(WEST, 31.2, 4, 1, 2.3), dip(WEST, 78.4, -8.4, -1, 2.3), dip(WEST, 78.2, 4.2, 1, 2.3), dip(MID, 65.6, -7.4, -1, 4.5), dip(MID, 65.5, 5.4, 1, 4.6), dip(MID, 92, 5.6, 1, 3.4), dip(MID, 109.8, 6, 1, 3.3), dip(MID, 172.8, -6.2, -1, 2), dip(MID, 172.6, 6.9, 1, 2),
        dip(LOW, 8.3, -5.3, -1, 2), dip(LOW, 8.2, 7, 1, 2), dip(LOW, 83.2, -5.2, -1, 2.2), dip(LOW, 83, 6.9, 1, 2.2), dip(LOW, 146.6, -5.1, -1, 2), dip(LOW, 146.8, 7.2, 1, 2)]

# ---------------------------------------------------------------- paint
def paint(street, a, b):
    m = Marks()
    return m, lambda: m.lay(plan, street, road.intersection(street.rect(a, -30, b, 30)), ['white', 'blue', 'yellow'])
m, put = paint(WEST, -6, 93.5)
for s in (30.2, 34.8):
    m.dots(s, -8, s, 3.6, 1.25)
for s in (76.2, 80.9):
    m.dots(s, -7.4, s, 3.6, 1.25)
m.dots(7.6, -11.7, 16.8, -11.7, 1.3); m.dots(.6, -9.2, 17.6, -9.2, 1.3)
for k in range(7):
    m.line('white', 9 + k * 1.72, -6.2, 11.5 + k * 1.72, -8.9, .42)
m.line('white', 8.9, -5.7, 21, -5.5, .13); m.line('white', 18.4, -8.9, 21, -5.5, .13); m.line('white', 7.9, -7.7, 8.9, -5.7, .13)
m.line('white', 36.3, -8.4, 36.3, -2.2, .4); m.line('white', 28.5, 2, 28.5, 3.8, .4); m.line('white', 28.5, -2, 28.5, 1.8, .4)
for t in (-2.25, -1.95):
    m.line('white', 36.4, t, 75.4, t, .1)
m.line('white', 37, -5.1, 75.6, -5.1, .11, 2.6, 2.2); m.line('white', 24, .9, 75.5, 1.35, .11, 2.4, 2.4)
for s, t in ((49.8, -6.8), (71, -6.8)):
    m.arrow(s, t, 180)
for s, t in ((42.6, -3.8), (70.2, -3.6)):
    m.arrow(s, t, 180)
for s in (38, 67.6):
    m.arrow(s, 0, 0)
m.arrow(9, 2.9, 0); m.limit(21.8, -.2, 0); m.limit(21.8, 2.6, 0)
put()
m, put = paint(MID, 0, 181)
for t in (-1.35, -1.0):
    m.line('white', 23, t, 61.2, t, .1); m.line('white', 70.6, t + .85, 170, t + 1.05 + .55, .1)
m.line('white', 15.3, -7, 15.3, -1.9, .4); m.line('white', 77, -6.8, 77, -.4, .35)
m.line('white', 15.6, -4.6, 60, -4.1, .11, 2.7, 1.7)
for s, t in ((43, -6), (58.5, -5.8), (86, -5.4), (86.2, -2), (110, -1.7)):
    m.arrow(s, t, 180)
for s, t in ((20, .4), (133, 2.2), (154.6, 2.4)):
    m.arrow(s - 2, t, 0)
m.limit(51, -5.8, 1); m.limit(51, -2.5, 1)
for s in (61.7, 69.4):
    m.dots(s, -5.9, s, 4.6, 1.22)
for s in (171, 174.5):
    m.dots(s, -4.2, s, 6, 1.18)
m.zigzag('yellow', 12.4, 26.6, 1.75, 4.45, 2.6); m.text('yellow', 'EMT', 15.4, 2.5, .36, .75, .52, 90, .09)
m.zigzag('yellow', 159, 170.8, 1.62, -5.3, -3.5)
m.line('yellow', 70, 3.2, 88, 3.4, .1, .9, .5); m.line('yellow', 95.5, 3.6, 106, 3.8, .16, 1.2, .6); m.line('yellow', 114, 3.95, 180, 4.35, .15, 1.2, .7); m.line('yellow', 95.6, -4.1, 156, -3.6, .15, 1.1, .7)
m.zigzag('yellow', 121.6, 144, 1.8, 4.4, 5.9)
for s in (124.4, 128, 134.6, 139.6):
    m.line('yellow', s, 4.9, s + 2, 4.9, .12)
for a, b in (((141.3, -3.4), (145.6, -3.4)), ((141.3, -3.4), (141.3, -5.2)), ((145.6, -3.4), (145.6, -5.2))):
    m.line('white', *a, *b, .2, .6, .3)
put()
m, put = paint(LOW, 0, 145.2)
red = LOW.poly([(10.3, -5.4), (28, -5.4), (29.2, -5), (30.2, -3), (31, -2.4), (10.3, -2.4)]).union(LOW.poly([(6, -4.8), (4.6, -5.7), (3.3, -7.2), (2.9, -8.4), (1.2, -8.3), (1.2, -6.6), (1.7, -4.4), (3, -2.8), (4.6, -2.35), (6, -2.35)]))
plan.lay('red', red.intersection(road), 0, LOW)
m.line('white', 10.3, -2.3, 31, -2.3, .12); m.line('white', 13.2, -5.4, 13.2, 1, .42)
for s in (15.3, 24):
    m.line('white', s + .8, -4, s + 3.2, -4, .16); m.line('white', s + .8, -4, s - .6, -5.1, .16)
    m.add('blue', LineString([(s + 3, -4), (s + 4, -4)]).buffer(.32, cap_style='flat'))
for s in (6.4, 10.2):
    m.dots(s, -4.4 if s > 9 else -1.8, s, 6.2, 1.2)
for t in (.85, 1.15):
    m.line('white', 13.6, t, 80.8, t, .1); m.line('white', 98, t + .1, 126, t + .1, .1); m.line('white', 129, t + .1, 143.5, t + .1, .1)
for s, t in ((22.6, -.8), (66.4, -.6), (104.4, -.5), (143, -.4)):
    m.arrow(s, t, 180)
for s in (62, 100.2, 137.4):
    m.arrow(s, 2.6, 0)
for s in (81.4, 85):
    m.dots(s, -4, s, 6.2, 1.2)
m.line('white', 86.4, -4.8, 86.4, .7, .32); m.line('white', 143.9, 1, 143.9, 6.6, .4)
m.line('white', 96, -2, 144, -2, .1, 2.2, 2.9); m.line('white', 98, 4.1, 143, 4.1, .1, 2, 2.9)
m.limit(136, -3.4, 1); m.limit(136, -.4, 1); m.limit(105.4, 2.5, 0)
m.zebra(8.2, 10.8, 45.6, 0)
for k in range(7):
    m.line('white', 45 + k * 1.28, 7.4, 45 + k * 1.28, 10.1, .5)
for k in range(12):
    m.line('white', 129 + k * 1.16, 8.6, 129 + k * 1.16, 11.4, .5)
m.line('white', 49.4, 4.8, 54.6, 4.8, .4); m.line('yellow', 32, -3, 43, -3, .16, 1.6, .7); m.line('yellow', 45.5, -3.1, 80.6, -3.1, .16, 1.1, .7); m.line('yellow', 0, 4.8, 5, 4.8, .14, 1, .6); m.line('yellow', 27.9, 4.75, 42.6, 4.75, .16, 1.2, .5)
for s in (27.9, 32.6, 37.8, 42.6):
    m.line('yellow', s, 4.75, s, 6.6, .16)
m.zigzag('yellow', 17, 27.4, 1.6, 4.9, 6.5); m.zigzag('yellow', 55.65, 81, 1.75, 4.95, 6.5); m.text('yellow', 'EMT', 60.6, 4.55, .36, .75, .52, 90, .09)
put()
m, put = paint(END, -1, 60)
for s in (0, 3.5):
    m.dots(s, -4.6, s, 6.8, 1.2)
m.line('white', 4.7, -4.4, 4.7, .7, .4)
for k in range(9):
    m.line('white', 14.5 + k * 1.42, .85 - k * .02, 16.6 + k * 1.42, -.1 - k * .42, .4)
for a, b in (((11, .95), (27.6, .15)), ((14.5, .4), (26, -4)), ((26, -4), (28.2, .2))):
    m.line('white', *a, *b, .16)
m.line('yellow', 37, 8.8, 54.6, 5.8, .2, 1, .5); m.zigzag('yellow', 37, 54, 1.7, 10.4, 8.4); m.line('white', 26, -19, 33.6, -24.6, .3, 1, .7)
put()
m, put = paint(RERA, -4, 20)
m.dots(.4, -1.7, .4, 1.6, 1.05); m.line('white', 1.9, -2.2, 1.6, 2, .32)
put()
m, put = paint(FRANCESC, 0, 48)
for s in (.2, 4.7):
    m.dots(s, -4.5, s, 4.4, 1.1)
m.line('yellow', 5.2, 2.9, 26, 2.9, .2, 1, .5); m.zigzag('yellow', 5.4, 25.6, 1.68, 4.4, 3.1); m.line('yellow', 5.2, -3.4, 11, -3.4, .18, 1, .5)
put()
m, put = paint(GIRONA, 6, 48)
m.line('white', 24.4, -.1, 27.4, .3, .1); m.line('white', 8.4, .2, 13, .3, .1)
put()
m, put = paint(CLARA, 2, 48)
m.line('white', 3, -.65, 31, -.8, .1, 5, 5); m.arrow(15.2, .5, 0); m.line('yellow', 5, -3.1, 31, -3.4, .12); m.line('yellow', 3.4, 1.75, 48, 1.4, .1)
put()
m, put = paint(PORTALET, 5.9, 26)
m.dots(6.5, -2.2, 6.5, 1.4, 1.17); m.line('white', 15.2, -2.6, 15.2, -.4, .42); m.line('white', 13.8, -.2, 26, .05, .11)
put()

# ---------------------------------------------------------------- iron
plan.iron('lid', WEST, [(11.7, 5.9, .34), (68.2, 6.4, .33)], TOP)
plan.iron('cover', WEST, [(38.3, -9.6, .92, .95), (31.1, -9.6, .7, .9), (.7, -15, .7), (42.5, 5.7, .8), (58.4, 8.6, .8), (54.8, 5.2, .5), (89.6, -8.7, .7)], TOP)
plan.iron('lid', MID, [(17.5, -9.6, .36), (13.4, 7.7, .36), (98.2, 7.7, .34), (120.6, 7.5, .36)], TOP)
plan.iron('drain', MID, [(13.5, 4.4, .7, .24), (92.2, 5.4, 6.6, .16), (93, 9.85, 5.4, .5)], 0)
plan.iron('patch', MID, [(82.6, -4.6, 1.8, .9), (89.6, -4.1, 1.7, .9), (174.7, -3, 1.3, .9)], 0)
plan.iron('lid', MID, [(126.1, -3.4, .36), (127, -3.4, .36)], 0)
plan.iron('cover', MID, [(29.6, -9, 1.6, .7), (129.8, 9.1, .75, .7), (.6, -11.6, .6)], TOP)
plan.iron('patch', LOW, [(8.9, -4, 1.7, .8)], 0)
plan.iron('lid', LOW, [(5.4, -8.1, .36), (87, 9.2, .4)], TOP)
plan.iron('cover', LOW, [(13.6, -8, .8), (19.6, -7.7, .5), (18.7, -9.4, .5), (84.5, 9, .6), (125.4, -8.2, .8, .9), (109.6, -8.3, .6), (124.8, 7.7, .5), (31.7, 9.8, .4)], TOP)
plan.iron('drain', LOW, [(4, 6.6, 1.3, .5), (-1.6, 6.6, 1.3, .5)], 0)
plan.iron('cover', RERA, [(-2.4, .6, .6, .7)], 0)
plan.iron('lid', CLARA, [(3.7, -3.3, .4)], 0)
plan.iron('cover', OLEGUER, [(6.3, .2, .6)], 0)

# ---------------------------------------------------------------- what stands on it: elms in the pits, posts, traffic lights, containers
trees, things = [], []
for street, edge, back, runs, pits in TREES:
    for i, p in enumerate(pits):
        at, n = street.at(p, float(np.interp(p, *np.array(edge).T)) + back * 1.05), len(trees)
        trees.append({'k': 'elm', 'at': [round(float(v), 2) for v in at], 'h': round(7 + 2.6 * ((n * 7) % 5) / 4, 2), 'low': round(2.5 + .5 * ((n * 3) % 4) / 3, 2), 'w': round(3.9 + 1.5 * ((n * 5) % 7) / 6, 2), 'full': .85,
                      'lean': [round(.3 * math.sin(n * 2.3), 2), round(.3 * math.cos(n * 1.7), 2)]})
def put_on(kind, street, s, t, turn=0.):
    """turn 0: its front looks to the right hand of the street."""
    x, z = street.at(s, t)
    things.append([kind, round(float(x), 2), round(float(z), 2), round(-street.angle + turn, 4)])
for s in (24.4, 36.4, 41.6, 46.4, 52.6, 57.8, 61, 65.6, 69.6, 85, 87.4):
    put_on('bollard', WEST, s, 4.75)
for street, s, t in ((MID, 6.2, -8.3), (MID, 12.4, -8.3), (MID, 14.4, -8.4), (MID, 20.4, -8.3), (LOW, 21.4, -6.1), (LOW, 25, -6.1), (LOW, 7.2, -6), (MID, 119.4, 6.5), (MID, 131, 6.8), (LOW, 101, 7.6), (LOW, 105.2, 7.6), (LOW, 115.4, 7.6)):
    put_on('bollard', street, s, t)
for s in (8.2, 9.8, 13, 15.4, 18, 20.4, 22.8, 25, 27.6, 29.6):
    put_on('bollard', MARAGALL, s, 1.7)
for street, s, t, turn in ((WEST, 29.4, 5, 0), (WEST, 35.6, -9.2, math.pi), (WEST, 75.6, 5, 0), (WEST, 81.4, -9.1, math.pi), (MID, 60.6, 6, 0), (MID, 70.4, -8, math.pi), (MID, 170.4, 7.6, 0), (LOW, 11, -6.2, math.pi), (LOW, 80.6, 7.6, 0), (LOW, 86, -5.9, math.pi), (LOW, 143.4, 8.6, 0), (END, 5, -5.8, math.pi)):
    put_on('lights', street, s, t, turn - math.pi / 2)
for street, s, t in ((MID, 33.6, 3.9), (MID, 81.8, 4.5), (MID, 154.4, 5.8), (MID, 162.5, 5.9), (LOW, 74.6, 5.8)):
    put_on('recycling', street, s, t, math.pi)
for s in (118.8, 131.2, 142.8):
    put_on('litter', LOW, s, -6)
# Lamps and shelters of the map: its points lie up to 3 m off, some in the road; those go to the nearest pavement, half a metre behind the kerb.
bank = side.buffer(-.5)
for kind, x, z, turn, *_ in json.load(open('public/city/furniture.json')):
    p = Point(x, z)
    if kind in ('lamp', 'stop') and outline.contains(p):
        if road.buffer(.4).contains(p):
            p = nearest_points(bank, p)[0]
        things.append([kind, round(p.x, 2), round(p.y, 2), turn])
SOUTH = unary_union([s.rect(a, -9, a + 2, 9) for s, a in ((ASSALT, 65.9), (FRANCESC, 47.9), (RIUS, 23.9), (GIRONA, 47.9), (AGUSTI, 29.9), (MARAGALL, 31.9))])
plan.write('public/city/ground/rambla_vella.json', MID, ends, beside=[SOUTH, imperi, done.intersection(unary_union([PORTALET.rect(10, -9, 30, 9), FRUCTUOS.rect(28, -5, 36, 5)]))], sunk=.13, fine=0, dips=dips, trees=trees, things=things, drop=['bollard', 'bin', 'recycling', 'signal', 'lamp', 'stop'])
