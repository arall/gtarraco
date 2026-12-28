"""Run python scripts/ground/soler_ground.py after Reding, Corsini and Unió.

Soler from Reding to the last crossing before Caputxins; the pedestrian
approach to the market on Lleida. Ground projections: 7382206-14 and
7351389-93 for the loading bay, 7351286-90, 7351557-59 and 7381776-86
for the blue bays, 7382129-35 for Lleida. Between Cervantes and Gasòmetre
only the 5 cm ortho: interpolate the kerbs in shade and omit hidden paint.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons
from reding_ground import R


S = Street(R.at(85, 0), R.at(85, 250))
L = Street(S.at(19, 40.4), S.at(49.5, 53.7))
TOP = .12


def build():
    adjacent = []
    for name in ('reding', 'corsini', 'unio'):
        with open(laid_at(name)) as f:
            adjacent.extend(Polygon(p[0], p[1:]) for p in json.load(f)['outline'])
    done = unary_union(adjacent)
    # Keep the existing fades on both mouths at Reding.
    lane = L.rect(-4, -6, 30, 6).intersection(S.rect(19, 28, 55, 62))
    bounds = unary_union([S.rect(13, -6, 246, 6.7), S.rect(65, -13, 81, 13),
                          S.rect(138, -12, 156, 12), S.rect(222, 4, 246, 8), lane])
    free = bounds.difference(houses().buffer(-.7, join_style='mitre')).difference(done.buffer(.001))
    outline = unary_union([p for p in polygons(free) if p.area > 1])
    plan = Plan(outline)

    # The parking strip on the right narrows before the last zebra.
    main = S.poly([(12, -2.96), (66, -2.72), (80, -2.3), (118, -2.35),
                   (142, -2.42), (154, -2.5), (232, -2.12), (247, -2.05),
                   (247, 3.26), (240, 3.2), (234, 3.04), (166, 2.98),
                   (145, 3.03), (117, 2.9), (80, 2.46), (65, 2.21), (12, 2.1)])
    cervantes = S.poly([(70, -14), (75.6, -14), (76, -4), (77.6, -2),
                        (77, 1.8), (76.3, 3.5), (76.6, 14), (70.8, 14),
                        (70.5, 3.4), (69.4, 2), (69, -2), (70.4, -4)])
    gas = S.poly([(142, -13), (147.8, -13), (149.3, -3.4), (150.5, -2),
                  (151, 2.6), (150.5, 4), (151.8, 13), (146, 13),
                  (144.7, 4), (143, 2.8), (142.6, -2), (143.4, -3.3)])
    carriageway = unary_union([main, cervantes, gas])
    road = carriageway.intersection(outline)
    # Cut with the extended road, so no coincident edge folds back on itself.
    side = outline.difference(carriageway).buffer(-.002).buffer(.002)
    plan.lay('road', road, 0, S)
    plan.lay('slate', side, TOP, S)
    plan.lay('slate', lane, TOP, L)
    plan.lay('drain', L.rect(-3, -2.1, 30, -1.96), TOP, L)
    plan.edges(side, road, 'lime', TOP, .21)

    marks = Marks()
    marks.line('yellow', 14, -2.67, 63.8, -2.43, .12)
    marks.line('yellow', 14, .14, 64.1, .38, .3, 1.05, .52)
    marks.line('yellow', 63.8, .38, 63.8, 2.18, .24)
    marks.line('yellow', 63.7, .4, 62.3, 2.15, .12)
    marks.line('blue', 158, 1.04, 239, 1.15, .1, 1, .6)
    marks.line('white', 157.9, -2.25, 157.9, 1.05, .38)
    marks.add('white', Polygon([(159.3, -1.32), (159.3, .11), (162.9, -.6)]).boundary.buffer(.082, join_style='mitre'))
    dips = []
    for a, b, left, right in [(65, 69, -2.7, 2.22), (79, 83, -2.32, 2.48),
                               (153.4, 157.2, -2.5, 3), (241.2, 245.6, -2.08, 3.23)]:
        marks.zebra(a, b, left + .53, 5)
        for t, sign in [(left, -1), (right, 1)]:
            dips.append([*S.at((a + b) / 2, t), *(S.n * sign), (b - a) / 2, 1.2, .025])
    for y in (-7.2, 2.8):
        marks.bars([70.95 + i for i in range(5)], y, y + 3.8)
        for x, sign in [(70.5, -1), (76.2, 1)]:
            dips.append([*S.at(x, y + 1.9), *(S.d * sign), 1.9, 1.2, .025])
    marks.lay(plan, S, road, ['white', 'yellow', 'blue'])
    plan.iron('lid', S, [(71.9, -.47, .32)], 0)
    ends = [S.end(246, 1, -1, 0, 8),
            S.end(19, 40, 1, 0, 8), L.end(30, 0, -1, 0, 7)]
    for sign in (-1, 1):
        ends.append(S.end(73, sign * 13, 0, -sign, 9))
    plan.write('public/city/ground/soler.json', S, ends, sunk=TOP, dips=dips,
               note='Estimated kerb heights and drops, bay markings behind cars and paving size. Cervantes to Gasòmetre from ortho only; kerbs interpolated through shade.')


if __name__ == '__main__':
    build()
