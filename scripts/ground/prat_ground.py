"""Run python scripts/ground/prat_ground.py after roma_ground.py.

Avinguda Prat de la Riba from Imperial to the bend beyond Cristòfor Colom.
ICGC 5 cm ortho, in metres along P. Panoramas 7343088, 7343420, 7343418,
7343077, 7381998, 7343402, 7343396 and 7343067 show the shaded crossings,
parking lanes, speed markings and turn at the south end.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons


P = Street((-727, -223), (-605, 155.4))
TOP = .12

# Kerbs, including the narrower stretch past Ramón y Cajal.
SECTIONS = [(-32, -8.8, .45), (-24, -8.8, .45), (-17, -4.7, 5),
            (-9, -3.1, 6.7), (0, -5.8, 6.65), (65, -5.5, 6.35),
            (82, -4.7, 5.2), (106, -4.8, 5.2), (132, -4.6, 6.8),
            (183, -4.25, 6.8), (201, -4.3, 5), (238, -5.4, 5.4),
            (260, -5.35, 5.15), (315, -5.2, 4.85), (370, -5.5, 4.5),
            (402, -5.8, 4.35), (414, -6.1, 4), (424, -5.8, 2.3)]


def build():
    with open('public/city/ground/roma.json') as f:
        roma = json.load(f)
    done = unary_union([Polygon(p[0], p[1:]) for p in roma['outline']])
    ends = [[x, z, -dx, -dz, half] for x, z, dx, dz, half in roma['ends']
            if -30 < ((x, z) - P.a) @ P.d < -20 and abs(((x, z) - P.a) @ P.n) < 10]
    ends.append(P.end(422, -1.5, -1, 0, 10))
    bounds = [P.poly([(-31, -10), (-18, -10), (4, -11.5), (199, -11),
                      (241, -9), (422, -9), (422, 7), (241, 7.5),
                      (197, 11), (0, 11.6), (-15, 10), (-28, 2)])]
    roads = [P.poly([(s, left) for s, left, right in SECTIONS] +
                    [(s, right) for s, left, right in reversed(SECTIONS)])]
    # Pare Palau, Higini Anglès, both sides of Ramón y Cajal and Colom.
    for a, b, half in [((102, 0), (101.5, -20), 5), ((102, 0), (100, 19), 5.6),
                       ((221, 0), (220.5, -22), 6.6), ((221, 0), (221.7, 22), 7),
                       ((397.6, 0), (381, -21), 5.5)]:
        axis = Street(P.at(*a), P.at(*b))
        bounds.append(axis.rect(0, -half - 3, axis.len, half + 3))
        roads.append(axis.rect(0, -half, axis.len + 2, half))
        ends.append(axis.end(axis.len, 0, -1, 0, half + 3))
    for s, w in [(102, 12), (221, 18)]:
        bounds.append(P.rect(s - w, -13, s + w, 13))
        roads.append(P.poly([(s - w, -4), (s - 5, -12), (s + 5, -12),
                             (s + w, -4), (s + w, 4), (s + 5, 12),
                             (s - 5, 12), (s - w, 4)]))
    free = unary_union(bounds).difference(done.buffer(.001)).difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    carriageway = unary_union(roads)
    road = outline.intersection(carriageway)
    walks = outline.difference(carriageway).buffer(-.003).buffer(.003)
    plan = Plan(outline)
    plan.lay('road', outline, 0, P)
    plan.lay('panot', walks, TOP, P)
    plan.edges(walks, road, 'lime', TOP, .22)
    paint = Marks()
    dips = []
    for s, left, right in [(86, -4.7, 5.2), (123.5, -4.65, 6.25)]:
        paint.zebra(s - 2.5, s + 2.5, left + .55, round(right - left), .98)
        paint.bars([s + 3.5], left, right, .32)
        for t, sign in [(left, -1), (right, 1)]:
            dips.append([*P.at(s, t), *(P.n * sign), 2.5, 1.2, .025])
    for s, t, count in [(96, 9.5, 11), (98, -16.5, 9)]:
        paint.bars(range(s, s + count), t, t + 4)
    for s, l, r in [(-11, -3, 5), (-6, -3, 5), (198.5, -4, 5),
                    (202.5, -4, 5), (236, -5, 5), (241, -5, 5),
                    (407.5, -5.8, 4), (411.5, -5.8, 4)]:
        paint.dots(s, l, s, r)
    paint.dots(376, -9.5, 401, -9.5)
    paint.dots(214, 17.5, 228, 17.5)
    for s, lanes in [(71, (-3, .25, 3.5)), (194, (-3, .25, 3.5)), (350, (-2, 1.5))]:
        for t in lanes:
            paint.limit(s, t, 180)
    paint.line('yellow', 10, 4.5, 62, 4.5, .12, 1, .6)
    paint.line('white', 394, -1.55, 418, -1.55, .11)
    paint.arrow(421, -3.2, 180)
    paint.lay(plan, P, road, ['white', 'yellow'])
    plan.write('public/city/ground/prat.json', P, ends, sunk=TOP, dips=dips,
               note='Estimated kerb heights, walk tiles, corner radii and parking limits in shade. Only visible stretches of road paint included.')


if __name__ == '__main__':
    build()
