"""Carrer Rovira i Virgili. Run after catalunya and rambla_west.

ICGC orto-local-rgb-vigents at 10 cm, 290 m squares centred on s=120
of each axis. Panoramas 7350407 (lower road under bridge), 7393015,
7396640 and 7396671. Keep the existing terrain of the lower road.
North of A -18: local 5 cm ortho (-180,-980 to 20,-780). Kerbs inferred
through parked cars; stop at -46 to keep both corners inside the terrain.
"""
import json

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

A = Street((-110, -900), (-180, -694))
B = Street((-173, -716), (-236, -500))
C = Street((-236, -500), (-300, -300))
D = Street((-300, -298), (-433, -106))
TOP = .13


def neighbour(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(r[0], r[1:]).buffer(0) for r in json.load(f)['outline']])


def chain(*sections):
    return [axis.at(s, t) for axis, points in sections for s, t in points]


done = neighbour('catalunya').union(neighbour('rambla_west'))
reach = unary_union([A.rect(-18, -10, 201, 8), A.rect(137, -12, 168, 15),
                     B.rect(0, -9, 215, 10), C.rect(13, -9, 216, 10),
                     D.rect(-10, -11, 213, 7.5)])
free = reach.difference(houses()).difference(done)
walk = LineString(chain((A, [(-17, 0), (194, 0)]), (B, [(10, 0), (215, 1)]),
                        (C, [(13, 0), (195, -1)]), (D, [(0, 0), (210, -4)])))
space = unary_union([p for p in polygons(free) if p.intersects(walk)])
outline = space.buffer(.65, join_style='mitre').intersection(reach).difference(done.buffer(.001))
outline = outline.buffer(-.02).buffer(.02).simplify(.004)
outline = outline.difference(done.buffer(.001, join_style='mitre'))
# Join after simplification to keep the surveyed edges at the old end.
outline = outline.union(A.rect(-46, -10, -17.95, 8).buffer(-.02).buffer(.02))
# Keep the surveyed return at the recessed entrance near the Rambla.
outline = outline.union(Polygon([(-405.834, -155.4), (-407.431, -156.073),
                                 (-407.443, -156.065), (-408.194, -154.98),
                                 (-408.194, -154.965), (-408.184, -154.954),
                                 (-406.64, -154.306), (-405, -154)]))

# Kerb offsets include the parking lanes. Flare the mouths at crossings.
left = chain((A, [(-48,-3.5), (-18,-4), (7,-4), (9,-6), (50,-6), (55,-5.7), (96,-5.5),
                  (100,-3.9), (135,-3.9), (143,-8), (153,-10), (164,-6.8), (193,-6.8)]),
             (B, [(3,-6.8), (21,-7), (25,-4), (36,-4), (40,-6.2), (103,-5.6),
                  (177,-4.1), (191,-4), (199,-8), (215,-8)]),
             (C, [(11,-5), (24,-1.7), (91,-1.9), (100,-9.5), (111,-9.5),
                  (120,-3.2), (176,-3.2), (189,-9.5), (208,-10)]),
             (D, [(4,-10), (19,-3), (96,-5), (105,-11.5), (131,-11.5),
                  (143,-6), (212,-7.2), (219,-9)]))
right = chain((A, [(-48,4.5), (-18,4), (7,3.8), (57,2.4), (136,3), (146,11), (152,12),
                   (159,11), (168,5.3), (193,4.7)]),
              (B, [(4,4.7), (20,5), (24,10.5), (43,10.5), (48,3.6), (78,4),
                   (83,6.6), (160,7.3), (191,8.5), (202,11), (215,11)]),
              (C, [(10,6), (24,4.2), (83,4.2), (95,11), (106,11), (116,6),
                   (177,4.2), (185,11), (208,11)]),
              (D, [(4,8), (18,3.7), (97,2.6), (107,8), (133,8), (142,1.3),
                   (202,.4), (219,1)]))
lane = Polygon(left + right[::-1])
assert lane.is_valid
island = A.shape(Point(153.5, 0).buffer(4, quad_segs=10))
road = outline.intersection(lane).difference(island)
side = outline.difference(lane)
plan = Plan(outline)
plan.lay('road', road, 0, A)
plan.lay('ivy', island, TOP, A)
plan.lay('panot', side, TOP, A)
for axis, length in [(B, 217), (C, 215), (D, 215)]:
    plan.lay('panot', side.intersection(axis.rect(0, -14, length, 14)), TOP, axis)
plan.lay('concrete', side.intersection(A.rect(96, -11, 136, 10)), TOP, A)
plan.lay('red', side.intersection(A.rect(184, 4.7, 215, 6.2)), TOP, A)
plan.edges(side, road, 'lime', TOP, .23)
ring = list(island.exterior.coords)
for arc in (ring[:21], ring[20:]):
    plan.game_kerb('lime', LineString(arc), island, TOP, .24)

dips = []
for axis, zebras in [(A, [(6.8, -4, 3.8)]), (B, []),
                     (C, [(82, -1.9, 4.2), (178, -3.2, 4.2)]),
                     (D, [(18.5, -3, 3.7)])]:
    m = Marks()
    for s, low, high in zebras:
        m.zebra(s - 2, s + 2, low + .45, round(high - low), 1)
        for t, back in [(low, -1), (high, 1)]:
            dips.append([*axis.at(s, t), *(axis.n * back), 2.25, 1.5, .015])
    if axis is A:
        m.line('white', 10, -.45, 136, -.65, .12)
        m.bars([9.1], -4, -.4, .4)
        m.bars([163], -6.5, -1, .32)
        m.arrow(181, .45, 0)
    elif axis is B:
        m.line('white', 45, -.25, 185, 1.4, .11)
        for s in (49, 52.5, 186.5, 191):
            m.dots(s, -4, s, 4 if s < 60 else 8)
        m.bars([46.7], -5, -.2, .4)
        m.bars([185.5], 1, 8, .4)
        for s in (106, 169):
            m.arrow(s, 1.7, 0)
    elif axis is C:
        m.bars([79], -2, 4, .4)
        for s in (54, 72):
            m.arrow(s, .3, 0)
    else:
        for s in (105, 109, 214):
            m.dots(s, -7, s, 2)
        m.bars([103.5], -5, 2, .4)
        m.arrow(96, -1.7, 0)
    m.lay(plan, axis, road, ['white'])

ends = [A.end(-46,-1,1,0,9.1), B.end(33.5,10,0,-1,10.6),
        C.end(105.5,-9,0,1,6), C.end(100.5,10,0,-1,8),
        C.end(199,-9,0,1,12), C.end(197,10,0,-1,14),
        D.end(118,-11,0,1,14), D.end(120,7.5,0,-1,14)]
plan.write('public/city/ground/rovira.json', A, ends, sunk=TOP, fine=.8, dips=dips,
           note='Kerbs behind parked cars and trees, paving tile and rise inferred. Bridge deck, retaining walls and rails excluded. Existing terrain retained under bridge. Hidden markings omitted.')
