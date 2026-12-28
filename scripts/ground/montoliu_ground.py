"""Run python scripts/ground/montoliu_ground.py after Roma, Claret and Catalunya.

Marquès de Montoliu from Imperial to Catalunya. ICGC 5 cm orthophotos
and panoramas 7344580, 7344579, 7350529, 7400450, 7400458, 7344340 and
7344705. The double white line shifts across the road before Claret;
the northern part curves west after the junction with Joana Jugan.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, cleared, houses, laid_at, polygons, rings


M = Street((-714, -362), (-554, -604))
TOP = .12

# Road edges in metres on M. The oblique crossing is owned by Claret.
SECTIONS = [(-6, -6, 9.81), (-2.6, -6, 9.81), (4.16, -6, 3.79),
            (6.38, -5.97, 3.5), (12, -9.9, 2.45), (67, -10.25, 2.35),
            (97, -10.4, 2.25), (144, -10.6, 2.15), (251, -10.45, 2.25),
            (275, -10, 2.2), (297, -10.35, 1.8), (318, -12.1, .1),
            (349, -15.25, -3.1), (376, -17.9, -5.8), (386, -18.9, -6.8),
            (394, -19.7, -7.6)]


def build():
    adjacent, ends = [], []
    for name in ('roma', 'claret', 'catalunya'):
        with open(laid_at(name)) as f:
            data = json.load(f)
        adjacent.extend(Polygon(p[0], p[1:]).buffer(0) for p in data['outline'])
        for x, z, dx, dz, half in data['ends']:
            delta = (x, z) - M.a
            if -6 < delta @ M.d < 400 and abs(delta @ M.n) < 16:
                ends.append([x, z, -dx, -dz, half])

    bounds = [M.poly([(-2, -9), (15, -16), (270, -16), (300, -16),
                      (392, -24), (392, 1), (300, 10), (100, 10),
                      (10, 10), (-3, 12), (-5, 5), (4, 4), (6, -7)])]
    roads = [M.poly([(s, left) for s, left, right in SECTIONS] +
                    [(s, right) for s, left, right in reversed(SECTIONS)])]
    for t, half in [(-24, 5.2), (23, 6.5)]:
        sign = 1 if t > 0 else -1
        bounds.append(M.rect(277 - half - 3, 0, 277 + half + 3, t))
        roads.append(M.rect(277 - half, -5, 277 + half, t + sign))
        ends.append(M.end(277, t, 0, -sign, half + 3))
    roads.append(M.poly([(265, -10), (273, -15), (281, -15), (289, -10),
                         (290, 2), (282, 7), (272, 7), (265, 2)]))
    free = unary_union(bounds).difference(unary_union(adjacent).buffer(.001))
    free = free.difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 5])
    carriageway = unary_union(roads)
    walks = outline.difference(carriageway).buffer(-.003).buffer(.003)
    road = outline.intersection(carriageway)
    plan = Plan(outline)
    plan.lay('road', outline, 0, M)
    plan.lay('redtile', walks, TOP, M)
    plan.lay('panot', walks.intersection(M.rect(-6, -20, 22, 15)), TOP, M)
    plan.edges(walks, road, 'lime', TOP, .21)

    paint = Marks()
    for a, b in [((12, -3.75), (48, -3.75)), ((48, -3.75), (54, -7)),
                 ((54, -7), (92, -7)), ((142, -7), (254, -7)),
                 ((294, -7.2), (316, -8.2)), ((316, -8.2), (390, -15.65))]:
        for d in (-.11, .11):
            paint.line('white', a[0], a[1] + d, b[0], b[1] + d, .1)
    for a, b in [((13, -7), (48, -7)), ((55, -3.7), (92, -3.7)),
                 ((142, -3.7), (254, -3.7)), ((294, -4), (316, -5)),
                 ((316, -5), (389, -12.35))]:
        paint.line('white', *a, *b, .1, 3, 4)
    for s, lo, hi in [(8, -8, 3), (93, -10, 2), (97, -10, 2),
                      (260.5, -10, 2), (265, -10, 2), (290, -10, 2),
                      (295, -10, 2), (391, -18, -7)]:
        paint.dots(s, lo, s, hi)
    paint.dots(272, -20, 282, -20)
    paint.dots(270, 11, 284, 11)
    for s, lo, hi in [(11, -9, -4), (92, -7, 0), (254.5, -7, 0), (389.5, -15, -7)]:
        paint.bars([s], lo, hi, .33)
    for s, t, angle in [(21, -1.9, 0), (32, -5.4, 180), (32, -8.4, 180),
                        (89, -8.6, 180), (240, -1.9, 0), (253, -8.6, 180),
                        (381, -16.3, 174)]:
        paint.arrow(s, t, angle)
    for s, t in [(58, -5.3), (58, -2.05), (151, -5.3), (151, -2.05),
                 (310, -6.3), (310, -3.1)]:
        paint.limit(s, t, 0)
    paint.lay(plan, M, road, ['white'])
    # The two fades at Imperial leave a submillimetre spike after rounding.
    mask = cleared(outline, ends).simplify(.003)
    plan.write('public/city/ground/montoliu.json', M, ends, sunk=TOP, clear=[rings(p) for p in polygons(mask)],
               note='Estimated walk tiles, kerb heights, road edges behind vehicles and lane dash intervals. Existing approaches retained at Imperial, Claret and Catalunya.')


if __name__ == '__main__':
    build()
