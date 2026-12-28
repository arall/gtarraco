"""The ground of Plaça Verdaguer, of Carrer d'August beside it and of Carrer Sant Agustí from the Rambla Vella down to the Rambla Nova.

One axis for all, VERDAGUER of ground_views.py: s down Carrer d'August from Comte de Rius, t to its right hand; the square lies at s 94 to 168, t -50 to 0.
Writes public/city/ground/verdaguer.json; run rambla_east_ground.py, rambla_vella_ground.py and side_streets_ground.py first: this goes on from their edges.
What stands here beyond the usual furniture is src/landmarks/verdaguer.js, from the same numbers. No panorama was taken here: layout from the orthophoto (0.2 to
0.4 m, much of it in shade), levels, trees and awnings from the LiDAR, kinds and colours from photographs of 2018 to 2021 (local/landmarks/verdaguer).
Guessed: the pale line in Carrer d'August, the spacing of the dark joints, benches and bins (1 m), tables under the awnings.
"""
import json
import math

from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons, rings, smooth

V = Street((-54, 66), (23.8, 117))
TOP, SUNK, QUARTER = .14, .12, math.pi / 2        # as in side_streets.json

# ---------------------------------------------------------------- the open space between the houses
done = unary_union([Polygon(p[0], p[1:]).buffer(0) for n in ('rambla', 'rambla_east', 'rambla_vella', 'side_streets') for p in json.load(open(laid_at(n)))['outline']])
reach = unary_union([V.rect(-6, -8.6, 98, 1.5), V.rect(92, -53, 170, 2.5), V.rect(91.5, 0, 101.5, 55), V.rect(93, -90, 103, -50), V.rect(140, -84, 155.5, -50)])
walk = unary_union([V.rect(0, -5, 96, -2), V.rect(96, -47, 165, -3), V.rect(95, 0, 97.5, 46), V.rect(97, -82, 99, -47), V.rect(146, -76, 149, -47)])
free = unary_union([p for p in polygons(reach.difference(houses()).difference(done)) if p.intersects(walk)])
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(done).buffer(0)
outline = unary_union([p for p in polygons(outline) if p.intersects(walk) and p.area > 3])
plan = Plan(outline)

# ---------------------------------------------------------------- slabs, a pale line in the streets, dark joints and drains
plan.lay('even', outline, TOP, V)
plan.lay('band', V.rect(-6, -1.3, 92.6, -.95), TOP, V, (0, -1.12))
plan.lay('band', V.poly([(93.75, .3), (94.1, .3), (93.9, 56), (93.55, 56)]), TOP, V, (93.9, 0), QUARTER)
plan.lay('band', V.rect(95.7, -92, 96.05, -50), TOP, V, (95.9, 0), QUARTER)
for k in range(17):
    plan.lay('patch', V.rect(96.6 + k * 4.2 - .018, -47.6, 96.6 + k * 4.2 + .018, -2.9), TOP, V)
for k in range(10):
    plan.lay('patch', V.rect(94.5, -44.7 + k * 4.2 - .018, 165.3, -44.7 + k * 4.2 + .018), TOP, V)
for a, b, c, d in ((94.6, -21.85, 98.3, -21.6), (106.2, -23.6, 106.45, -17.6), (93, 53.1, 98.6, 53.4), (95.2, -52.25, 99.9, -52), (143.4, -52.15, 152.6, -51.9), (135, -47.8, 154, -47.6),
                   (165.3, -36.5, 165.5, -9), (99.6, -3.1, 163, -2.9)):
    plan.lay('drain', V.rect(a, b, c, d), TOP, V, ((a + c) / 2, (b + d) / 2), QUARTER if d - b > c - a else 0)
# where the slabs were mended with paler ones
for a, b, c, d in ((137, -37.2, 141, -35.4), (119.4, -32.4, 121, -29.6), (124.2, -29, 125.7, -27.2), (108.6, -25.9, 112.4, -24), (135.6, -34.3, 137.3, -32.8)):
    plan.lay('evenpale', V.rect(a, b, c, d), TOP, V, (a, b))
plan.iron('cover', V, [(95.3, -40.5, .8), (95.2, -28, .8), (152.4, -51.2, 1, 1.1), (147, -48.2, .6), (143.4, -17.6, .7, 1), (165, -32, .5), (92.7, 50.8, .7), (94.2, 52, .5), (96.4, -51, .7), (96.6, -49, .7), (155.5, -9.6, .7), (128, -21.5, .6)], TOP)

# ---------------------------------------------------------------- playground: rubber, a wave of white between blue and red
MAT = V.poly([(135.2, -32.1), (142.1, -30.3), (140.6, -24.2), (144.2, -20.6), (142.6, -19), (142.5, -12), (134.9, -12)])
SOFT = V.poly([(141.9, -30.6), (146.8, -31.1), (149.6, -31.6), (151.6, -27.6), (147.6, -23.9), (145.2, -22.1), (143.9, -20.9), (140.5, -24.2)])
plan.lay('matdark', MAT, TOP, V)
plan.lay('matsky', SOFT, TOP, V)
wave = smooth([(144.4, -31.6), (144.8, -30.7), (145.6, -30), (145.1, -29), (144.6, -28.1), (145.3, -27.2), (145.6, -26.3), (144.9, -25.5), (144.4, -24.6), (145, -23.7), (144.8, -22.6), (143.8, -21.2)], 2)
back = smooth([(146.4, -31.8), (147.6, -31.1), (148.2, -30), (147.4, -29), (146.9, -28), (147.6, -27.1), (148.5, -26.4), (148.3, -25.4), (147.3, -24.8), (147.4, -23.4)], 2)
plan.lay('matred', SOFT.intersection(V.poly([*back, (153, -23), (153, -32)])), TOP, V)
plan.lay('matwhite', SOFT.intersection(V.poly([*wave, *back[::-1]])), TOP, V)
for kind, s, t, r in (('matred', 146.6, -29.8, .58), ('matred', 146.6, -25.7, .4), ('matsky', 146.2, -27.6, .55), ('matsky', 146.3, -24.2, .42), ('matred', 145.6, -23, .24), ('matwhite', 142.6, -28.6, .3)):
    plan.lay(kind, V.shape(Point(s, t).buffer(r, quad_segs=5)).intersection(SOFT), TOP, V)

# ---------------------------------------------------------------- the bed of grass (its low wall is in verdaguer.js) and the disc of the monument
BED = [(150.4, -31.4), (158.1, -31.4), (158.1, -11.7), (153.8, -11.7), (153.8, -14.6), (149.6, -19.7), (149.5, -20.7), (147.9, -23.8), (151.9, -27.7)]
plan.lay('lawn', V.shape(Polygon(BED).buffer(-.2, join_style='mitre')), .46, V)
plan.lay('porphyry', V.shape(Point(146.5, -16).buffer(2.86, quad_segs=14)), TOP + .17, V, (146.5, -16))

# ---------------------------------------------------------------- trees: magnolias in the north, jacarandas in the south. s, t, height, width of the crown
MAGNOLIAS = [(102, -44, 8.3, 4.6), (108.3, -44, 8.6, 4.5), (113.6, -44.5, 6.4, 2.8), (119.2, -44.2, 7.3, 3.5), (125.2, -44, 8.3, 4.1), (131, -44.2, 7.2, 3.1), (135.9, -43.8, 6.6, 2.7), (142, -43.4, 8.8, 4.5), (148.2, -43.6, 7.4, 3.3),
             (153.5, -43.3, 8.4, 4.2), (159.2, -43.4, 8, 4), (164.4, -42.8, 8, 4), (144, -55.8, 6, 2.4), (150.8, -55.2, 5, 1.8)]
JACARANDAS = [(100.1, -8.8, 8.1, 5.6), (101.4, -15.8, 9, 6.4), (106.6, -13.4, 6.4, 3.6), (108.2, -7.8, 8.6, 5.4), (113.4, -15.8, 7.8, 5.8), (118.4, -12.6, 7.6, 4.8), (123.2, -8.2, 8.5, 5.6), (123, -15.4, 8.2, 5.4), (126.7, -14.6, 7.8, 4.6),
              (130.4, -13.8, 4.7, 2.8), (131, -8, 8.4, 5), (135.6, -9.4, 8.2, 5.4), (141.8, -8.6, 8.2, 5.2), (147.2, -9, 8.7, 5.8), (154, -7.8, 8, 5.4), (160.2, -7.4, 8.2, 5.6), (162.3, -12.7, 8.4, 4.8)]
trees = []
for kind, row in (('magnolia', MAGNOLIAS), ('jacaranda', JACARANDAS)):
    for s, t, h, w in row:
        n, half = len(trees), .55 if kind == 'magnolia' else .6
        plan.lay('pit', V.rect(s - half, t - half, s + half, t + half), TOP - .03, V, (s, t))
        trees.append({'k': kind, 'at': [round(float(v), 2) for v in V.at(s, t)], 'h': h, 'low': round(h * (.27 if kind == 'magnolia' else .42) + .1 * (n % 3), 2), 'w': w, 'full': 1 if kind == 'magnolia' else .85,
                      'lean': [round(.35 * math.sin(n * 2.3), 2), round(.35 * math.cos(n * 1.7), 2)]})

# ---------------------------------------------------------------- lamps, benches, bins, tables
things = []
def put_on(kind, spots, turn=0.):
    for s, t, *own in spots:
        x, z = V.at(s, t)
        things.append([kind, round(float(x), 2), round(float(z), 2), round(-V.angle + (own[0] if own else turn), 4), 0])
put_on('globe', [(101.6, -40.1), (113.3, -39.9), (124.8, -39.6), (136.5, -39.4), (147.8, -39.2), (159.2, -38.9), (101.2, -18.7), (113, -18.5), (124.4, -18.5), (150.6, -5.4), (162.6, -4.6)], QUARTER)
put_on('bench', [(112, -17.4, .5), (115, -17.3, -.4), (118.6, -14.6, 2.6), (121.6, -17.2, .2), (128.4, -16.4, -.6), (131.6, -10.4, math.pi)])
put_on('litter', [(108.8, -20.6), (118.5, -18.4), (144.8, -19.5), (97.2, -18), (128.4, -40.4), (93.2, 34), (93.3, 6)])
put_on('steeltable', [(-.7, -3.4), (1.4, -3.6), (3.8, -3.6), (5.6, -4), (7.4, -2.7), (-.8, -1.8), (1.8, -1.8), (4, -1.9), (65.8, -4), (66, -1.8), (68.3, -1.8), (70.3, -3.8), (70.3, -1.8), (72.4, -3.6), (72.2, -1.8),
                      (95.6, 5), (95.6, 9.8), (95.7, 12.6), (95.6, 16.2), (95.5, 18.8), (95.6, 21.4), *[(s, t) for s in (110.4, 113.4, 116.6) for t in (-7.6, -5.4)], (155.2, -45.8), (157.3, -44.2), (155.4, -42), (159.6, -46), (161.8, -45.7)])
put_on('redtable', [(160.7, -26.5), (163.4, -26.4), (160.8, -24.2), (163.3, -24.3), (159.9, -11.6), (164.2, -11), (164.3, -8.8), (157.4, -5.2), (161.6, -9.6), (103, -41.6), (105.7, -42), (109.8, -41.9), (112, -41.5)])
put_on('darktable', [(s, t) for s in (160.9, 163) for t in (-21.3, -18.7, -16.1)])
put_on('canetable', [(138.1, -7), (138.2, -5.3), (140.2, -6.9), (140.3, -5.2), (142.4, -5.4), (143.9, -6.9), (146.6, -5.8), (134.8, -5.4), (147, -7.4)])

plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]        # lines that all but coincide confuse the cutting
plan.write('public/city/ground/verdaguer.json', V, [], beside=[done.intersection(outline.buffer(1.5))], sunk=SUNK, fine=0, trees=trees, things=things,
           bare=[ring for p in polygons(outline) for ring in rings(p)[:1]], drop=['bench', 'bin', 'recycling', 'lamp', 'table', 'bollard', 'tap'])
