"""Run python scripts/ground/companys_ground.py after roma_ground and macia_ground.

Rambla Lluís Companys, ICGC 5 cm ortho in two strips along C. The ends
at Imperial and Francesc Macià differ on the two carriageways. Mirror
the existing fades and use their published kerb endpoints.
At s 226 the paired house fronts lie 8 and 12 m off the approach axis.
Stop at t -52 before the fronts open out. Carry the mouth width through
the shadow; the bright edge on the right is about 5.3 m off axis.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons


C = Street((-810, -346), (-1110, -545))
TOP = .12


def build():
    adjacent, ends = [], []
    for name in ('roma', 'macia'):
        with open(laid_at(name)) as f:
            data = json.load(f)
        adjacent.extend(Polygon(p[0], p[1:]) for p in data['outline'])
    done = unary_union(adjacent)
    # Approach the two old outlines inside the width of each stub.
    bounds = [C.poly([(-10, -5), (4, -5), (4, -20), (35, -21), (83, -24),
                      (217, -22), (330, -22), (330, -5), (341, -5), (341, 5),
                      (330, 5), (330, 22), (213, 22), (67, 19), (0, 20),
                      (-4, 17), (-4, 5), (-10, 5)]),
              C.rect(-4, -17.5, 6, -4), C.rect(-4, 4, 2, 17),
              C.rect(329, -20.5, 335, -4), C.rect(329, 4, 335, 20.5)]
    roads = [C.poly([(-6, -15.64), (3, -15.64), (24, -18.1), (64, -18.5),
                     (163, -18.4), (224, -18.8), (334, -18.81), (334, -8.86),
                     (317, -11.2), (220, -11.25), (167, -11.45), (73, -11.8),
                     (34, -11.7), (20, -11), (3, -7.64), (-6, -7.64)]),
             C.poly([(-6, 7.64), (-3, 7.64), (18, 11.6), (74, 11.4),
                     (161, 11.8), (318, 11.6), (332.3, 8.68), (335, 8.68),
                     (335, 18.65), (207, 18.1), (130, 17.7), (52, 17.4),
                     (18, 17.2), (-3, 15.64), (-6, 15.64)])]
    # Short side streets ending just past the visible crossings.
    for a, b, half in [((45, -16), (56, -30), 3.2), ((61, -16), (56, -30), 3),
                       ((58, 16), (52, 30), 3.3), ((160, -16), (160, -31), 4.1),
                       ((204, 16), (204, 30), 4.2)]:
        axis = Street(C.at(*a), C.at(*b))
        bounds.append(axis.rect(0, -half - 2, axis.len, half + 2))
        roads.append(axis.rect(0, -half, axis.len + 3, half))
        ends.append(axis.end(axis.len, 0, -1, 0, half + 2))
    approach = Street(C.at(226, 0), C.at(226, -52))
    bounds.append(approach.rect(20, -8.8, 52, 12.9))
    roads.append(approach.rect(16, -5.2, 55, 5.2))
    ends.append(approach.end(52, 2.05, -1, 0, 10.85))
    free = unary_union(bounds).difference(done.buffer(.001)).difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    carriageway = unary_union(roads)
    road = outline.intersection(carriageway)
    high = outline.difference(carriageway).buffer(-.003).buffer(.003)
    promenade = high.intersection(C.rect(-11, -12, 342, 12))
    plan = Plan(outline)
    plan.lay('road', outline, 0, C)
    plan.lay('panot', high, TOP, C)
    plan.lay('rosy', promenade, TOP, C)
    for a, b, lo, hi in [(24, 55, -11.7, -8.5), (112, 140, -11.5, -8.6),
                         (225, 319, -11.2, -7.6), (48, 62, 8.5, 11.4),
                         (75, 127, 8, 11.5), (169, 213, 8.5, 11.6), (220, 319, 8, 11.6)]:
        plan.lay('lawn', promenade.intersection(C.rect(a, lo, b, hi)), TOP, C)
    # Keep the four long ramp footprints at grade pending a height model.
    for a, b, lo, hi in [(19, 47, 7.2, 11.5), (84, 111, -11.7, -8.2),
                         (134, 164, 7.9, 11.8), (171, 200, -11.2, -8)]:
        plan.lay('concrete', promenade.intersection(C.rect(a, lo, b, hi)), TOP, C)
    plan.edges(high, road, 'lime', TOP, .21)
    paint = Marks()
    dips = []
    for s, low, high_t in [(130.5, 11.6, 17.7), (145.6, -18.4, -11.5),
                           (215.6, 11.7, 18.15), (215.8, -18.75, -11.3),
                           (322, 10.8, 18.6), (322, -18.8, -10.5)]:
        paint.zebra(s - 2.45, s + 2.45, low + .48, round(high_t - low), .98)
        for t, sign in [(low, -1), (high_t, 1)]:
            dips.append([*C.at(s, t), *(C.n * sign), 2.4, 1.2, .025])
    for s, t, count in [(49, 18, 8), (154, -23, 8), (201, 19, 6), (223, -23, 8)]:
        paint.bars(range(s, s + count), t, t + 4)
    for s in (43, 70):
        for offset in (0, 1.1):
            paint.dots(s + offset, 11.6, s + offset, 17.3)
    paint.lay(plan, C, road, ['white'])
    plan.write('public/city/ground/companys.json', C, ends, sunk=TOP, dips=dips,
               note='Ortho and house outlines. Estimated paving units, kerb heights, bed limits beneath trees and road edges in shadow, including the 10.4 m approach at s 226. Parking ramps represented at grade.')


if __name__ == '__main__':
    build()
