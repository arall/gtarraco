"""Run python3 scripts/ground/catalunya_ground.py from the root.

Avinguda de Catalunya, axes C, B, A west to east. ICGC orto-local-rgb-vigents
at 10 cm, 290 m squares centred at C110, B110, A-40 and A285, original A18–178
EPSG:25831 bbox 353185,4553380,353475,4553670. Parking and median checked
against panoramas 7360352 and 7393096. Dimensions below in street metres.
"""
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, cleared, polygons, rings, smooth

A = Street((-230, -497), (-70, -341))
TOP = .14
outline = unary_union([A.rect(18, -16.9, 178, 14.8), A.rect(75, -22, 89, -16),
                       A.rect(155, -22, 167, -16)])
B = Street((-505, -720), (-380, -637))
C = Street((-715, -770), (-505, -720))


def at(axis, *points):
    return [axis.at(*p) for p in points]


def strip(left, right):
    shape = Polygon(left + right[::-1])
    assert shape.is_valid
    return shape


# The boundaries share the exact end sections of the original survey.
west = strip(at(C, (-26,-34), (-14,-34), (2,-16), (18,-14), (64,-27), (100,-32),
                (126,-34), (166,-32), (196,-25)) +
             at(B, (0,-21), (33,-20), (70,-18), (110,-17), (160,-14), (194,-10)) +
             at(A, (-130,-15), (-88,-16), (-37,-17), (-34,-23), (-15,-23), (-7,-17), (18,-16.9)),
             at(C, (-26,17), (1,17), (28,9), (69,2), (100,-4), (131,-5), (170,-2), (195,5)) +
             at(B, (0,10), (6,22), (26,22), (35,13), (140,13), (148,21), (166,21), (174,16), (194,16)) +
             at(A, (-129,14), (-90,14), (-81,23), (-69,23), (-61,14), (-26,14), (-3,22), (9,22), (14,14.8), (18,14.8)))
east = strip(at(A, (178,-16.9), (229,-17), (230,-23), (248,-23), (253,-16), (356,-16), (366,-10)),
             at(A, (178,14.8), (222,15), (224,23), (241,23), (248,14), (286,14), (310,10), (340,11), (366,21)))
assert outline.intersection(west.union(east)).area < 1e-6
outline = unary_union([west, outline, east]).buffer(.00001).buffer(-.00001).simplify(.0001)
assert outline.geom_type == 'Polygon'
plan = Plan(outline)

# Bulbs ahead of the two crossings and the inset parking lanes.
north = [(17, -10.25), (69, -10.25), (70.8, -8.1), (76, -8.1),
         *smooth([(76, -8.1), (82, -8.1), (81, -14)]), (81, -23),
         (86, -23), *smooth([(86, -14), (86, -8), (90, -8)]),
         (94, -8), (95, -10.15), (114, -10.15), (115, -8.1),
         (139.7, -8.1), (140.6, -10.15), (150, -10.15), (151, -8),
         *smooth([(154, -8), (160, -8), (159.5, -14)]), (159.5, -23),
         (164.5, -23), *smooth([(164.5, -14), (164.5, -7.8), (169, -7.8)]),
         (171, -7.8), (172, -10), (179, -10)]
south = [(17, 5), (22, 5), (24, 7.1), (69, 7.1), (71, 5.2),
         (86, 5.2), (88, 7.35), (131, 7.35), (134, 5.55), (170, 5.55),
         (173, 7.45), (179, 7.45)]
left = (at(C, (-30,-30), (-13,-30), (-3,-17), (5,-11), (18,-10), (35,-15), (60,-20),
           (90,-26), (115,-28), (135,-28), (158,-26), (180,-23), (193,-20)) +
        at(B, (1,-13), (19,-17), (27,-13), (36,-10), (60,-10), (115,-10),
           (145,-6), (176,-4.8), (196,-3.4)) +
        at(A, (-135,-7.2), (-106,-8), (-87,-10), (-45,-10), (-33,-8), (-28,-14),
           (-32,-25), (-19,-25), (-12,-14), (0,-10.25), *north,
           (190,-10.25), (191,-7.8), (227,-7.8), (234,-12), (234,-24), (244,-24),
           (244,-14), (250,-11.8), (337,-11.8), (338,-7.8), (357,-7.8), (369,-4)))
right = (at(C, (-30,13), (1,13), (28,3), (60,-1), (76,-6), (100,-5), (130,-6),
            (160,-5), (183,-2), (196,1)) +
         at(B, (1,6), (11,11), (10,24), (20,24), (23,11), (32,9), (118,10), (141,11),
            (152,17), (152,23), (161,23), (161,16), (170,10), (195,12)) +
         at(A, (-130,10), (-95,10), (-78,17), (-78,25), (-71,25), (-71,16), (-62,10),
            (-30,10), (-18,12), (0,24), (6,24), (1,12), (3,7), (7,5), *south,
            (222,7.45), (228,14), (227,25), (236,25), (238,12), (249,6), (255,11),
            # Turn beside the park into Via Imperi, not across its carriageway.
            (330,11), (335,6.6), (346,7), (356,12),
            *smooth([(356,12), (359,14), (358.088,17.957)]), (357,23), (369,25)))
side = outline.difference(strip(left, right))
median = unary_union([A.shape(LineString([(a, -1.32), (b, -1.32)]).buffer(.74, quad_segs=5))
                      for a, b in [(16, 70.7), (76.1, 134), (140.6, 152), (164.6, 180)]]).intersection(outline)
islands = [median, C.shape(Point(-14, 1).buffer(10.8, quad_segs=12))]
for axis, pts, radius in [
        (C, [(9,0), (19,-1), (39,-7), (70,-14), (97,-17), (120,-18), (151,-17), (183,-13), (194,-10)], .85),
        (B, [(41,-2.1), (95,-2.1), (116,-1.7)], .63),
        (B, [(123,-1), (153,.9), (172,2.7)], .66),
        (B, [(180,3.3), (205,4.6)], .68),
        (A, [(-108,-.55), (-39,-1.15)], .74), (A, [(11,-1.32), (16,-1.32)], .74),
        (A, [(180,-1.32), (222,-1.32)], .74), (A, [(251,-1.35), (281,-1.35)], 1.05),
        (A, [(304,-1.35), (336,-1.35)], 1.05)]:
    islands.append(LineString(at(axis, *pts)).buffer(radius, quad_segs=6))
median = unary_union(islands).intersection(outline)
side = side.difference(median)
road = outline.difference(side.union(median))
plan.lay('road', road, 0, A)
plan.lay('redtile', side, TOP, A)
plan.lay('ivy', median, TOP, A)
plan.edges(side, road, 'granite', TOP, .25)
# Split closed kerbs: a single-sided buffer of a closed ring can fill its interior.
for island in median.geoms:
    coords = list(island.exterior.coords)
    mid = len(coords) // 2
    for arc in (coords[:mid+1], coords[mid:]):
        plan.game_kerb('lime', LineString(arc), island, TOP, .21)

# The third western alignment is the red cycle track above the carriageway.
cycle = LineString(at(C, (-15,-29), (-5,-19), (0,-15), (10,-12.5), (21,-12.6),
                      (42,-17.5), (65,-23), (93,-28), (119,-30), (146,-29),
                      (168,-26), (193,-21)) + at(B, (2,-15), (21,-16.6), (29,-11), (40,-10.7)))
plan.lay('red', cycle.buffer(1.05).intersection(side), TOP, C)

paint = Marks()
dips = []
for s, low, high in [(73.45, -8.1, 5.2), (137.2, -8.1, 5.55)]:
    paint.zebra(s - 2, s + 2, -7.35, 13, 1)
    paint.bars([s - 3.2], -.4, high)
    paint.bars([s + 3.2], low, -2.25)
    for t, back in [(low, -1), (high, 1)]:
        dips.append([*A.at(s, t), *(A.n * back), 2.25, 1.7, .015])
for s in (81, 159.5):
    paint.bars([s + .45 + i for i in range(5)], -16, -12.1)
    for x, back in [(s, -1), (s + 5, 1)]:
        dips.append([*A.at(x, -14), *(A.d * back), 2, 1.6, .015])
for a, b in [(18, 70), (77, 134), (141, 152), (165, 178)]:
    for t in (-5.05, 2.44):
        paint.line('white', a, t, b, t, .11, 3, 5)
    for t in (-2.23, -.41):
        paint.line('white', a, t, b, t, .12)
for s in (26, 61, 104, 149):
    for t in (-6.35, -3.72):
        paint.arrow(s, t, 180)
for s in (59.6, 100, 145):
    for t in (.86, 3.82):
        paint.arrow(s, t, 0)
paint.lay(plan, A, road, ['white'])

# Crossings, stop lines and lane markings outside the original two blocks.
for axis, crossings, lanes in [
        (A, [(-106,-7.6,6), (340,-11,6)], [(-103,-40,-4), (-103,-40,2.7),
             (178,223,-4.9), (178,223,2.5), (253,336,-5.1), (250,336,3)]),
        (B, [(43,-9.6,6), (119,-9.1,5), (176,-4.1,9)], [(45,114,-5.3), (45,114,1.4)]),
        (C, [(20,-9,4)], [(80,157,-22), (96,155,-14.5)])]:
    marks = Marks()
    for s, low, high in crossings:
        marks.zebra(s - 2.4, s + 2.4, low, round(high - low))
        mid = (low + high) / 2
        marks.bars([s - 3.6], mid, high, .32)
        marks.bars([s + 3.6], low, mid, .32)
    for a, b, t in lanes:
        marks.line('white', a, t, b, t, .12, 3, 5)
    if axis is A:
        marks.dots(246, -12, 246, -2)
        marks.dots(250, -12, 250, -2)
        for s in (215, 265, 307):
            for t in (-6.6, -3.6):
                marks.arrow(s, t, 180)
        for s in range(255, 335, 3):
            marks.line('yellow', s, -8.3, s + 1.5, -11.2, .12)
            marks.line('yellow', s + 1.5, -11.2, s + 3, -8.3, .12)
    marks.lay(plan, axis, road, ['white', 'yellow'])

ends = [C.end(-26, -8.5, 1, 0, 26), C.end(-20,-34,0,1,6.1), C.end(-12,17,0,-1,14),
        B.end(16,22,0,-1,10.1), B.end(157,21,0,-1,9.1),
        A.end(-24.5,-23,0,1,9.6), A.end(3,22,0,-1,6.1),
        A.end(82, -22, 0, 1, 7.1),
        # Via Imperi meets the whole end from t=-0.64 to the park corner.
        A.end(366, -5.57, -1, 0, 4.93)]
# Use Poblet's reach so Catalunya can still be generated first. Keep the
# extra 2 cm of Plan.write's neighbour clearance local to this junction.
P = Street((-94.6, -404.3), (-86.2, -414.2))
beside = [P.rect(-10, -6, 0, 7).intersection(outline.buffer(1.5)),
          A.poly([(365.9,-.64), (367.5,-.64), (367.5,22), (354.65,17.06),
                  (354.65,16.52), (365.9,20.85)])]
clear = cleared(unary_union([outline, *beside]), ends)
plan.write('public/city/ground/catalunya.json', A, ends, sunk=TOP, dips=dips, fine=.8,
           beside=beside, clear=[rings(p) for p in polygons(clear)],
           note='Extensions from 10 cm ICGC orthophotos. Kerbs under trees and cars, heights, pavement type, bus and lane paint spacing estimated. Garage ramps flat; hedge shown as ground cover. Speed symbols and hidden paint omitted.')
