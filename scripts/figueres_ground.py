"""Run python scripts/figueres_ground.py after Roma, Imperial, Rovira and Rambla Vella.

Estanislau Figueres, west to east. ICGC 5 cm ortho, with ground projections
of 7344463, 7344452, 7400156, 7344149, 7344137, 7396711, 7344424 and
7344131 for the kerbs in shade and the parking strip east of Pau Casals.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons


F = Street((-700, -300), (-140, -123))
TOP = .12
SECTIONS = [(5, -5, 2.1), (16, -4.1, 2.1), (50, -3.55, 2.15),
            (141, -3.4, 2.38), (193, -3.3, 2.43), (235, -3.25, 2.6),
            (325, -3.2, 2.75), (371, -3.15, 2.85), (425, -3, 2.95),
            (461, -4.45, 4.25), (487, -4.55, 4.3), (526, -4.7, 4.6),
            (571, -5.3, 4.45), (590, -5.65, 4.25)]


def build():
    neighbours, ends = [], []
    for name in ('roma', 'imperial', 'rovira', 'rambla_vella'):
        with open(f'public/city/{name}.json') as f:
            data = json.load(f)
        neighbours.extend(Polygon(p[0], p[1:]).buffer(0) for p in data['outline'])
        for x, z, dx, dz, half in data['ends']:
            delta = (x, z) - F.a
            if 0 < delta @ F.d < 590 and abs(delta @ F.n) < 10:
                ends.append([x, z, -dx, -dz, half])
    bounds = [F.rect(7, -6.8, 449, 5.95), F.rect(440, -8.3, 589, 7.5)]
    roads = [F.poly([(s, l) for s, l, r in SECTIONS] + [(s, r) for s, l, r in reversed(SECTIONS)])]
    # Claret, Pin i Soler / Cabestany, Reina Maria Cristina / Pau Casals,
    # and Josepa Massanés. The flared corners follow the visible chamfers.
    for a, b, half in [((171.5, 0), (157, -14.5), 5.5),
                       ((214.7, 0), (220, -18), 6), ((214.7, 0), (209, 18), 6),
                       ((443.8, 0), (455, -16), 5), ((443.8, 0), (432, 17), 5),
                       ((525.5, -2), (525.4, -15), 3.3)]:
        axis = Street(F.at(*a), F.at(*b))
        bounds.append(axis.rect(0, -half - 2, axis.len, half + 2))
        roads.append(axis.rect(-1, -half, axis.len + 2, half))
        if b != (220, -18):
            ends.append(axis.end(axis.len, 0, -1, 0, half + 2))
    for s, span in [(214.7, 17), (443.8, 12)]:
        bounds.append(F.rect(s - span - 2, -11, s + span + 2, 11))
        roads.append(F.poly([(s - span, -3), (s + 1, -11), (s + span, -3),
                             (s + span, 3), (s - 2, 11), (s - span, 3)]))
    free = unary_union(bounds).difference(unary_union(neighbours).buffer(.001))
    free = free.difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    carriageway = unary_union(roads)
    road = outline.intersection(carriageway)
    walks = outline.difference(carriageway).buffer(-.003).buffer(.003)
    plan = Plan(outline)
    plan.lay('road', outline, 0, F)
    plan.lay('panot', walks, TOP, F)
    plan.edges(walks, road, 'lime', TOP, .21)

    paint = Marks()
    for a, b, t in [(24, 152, -.6), (176, 195, -.4), (239, 329, -.3), (367, 430, -.05)]:
        paint.line('white', a, t, b, t, .1, 2, 4)
    paint.line('white', 459, -1, 581, -1.35, .12)
    paint.bars(range(153, 170), -8, -4)
    paint.dots(195, 2.2, 200, -3.1)
    paint.dots(233, 2.4, 236, -3.2)
    paint.dots(437, 2.8, 453, 8.3)
    paint.dots(459, -4.5, 456, 4.3)
    paint.dots(582, -5.3, 581, 4.4)
    for s in (140, 269, 399):
        for t in (-1.78, 1.15):
            paint.arrow(s, t, 180)
    paint.arrow(565, -2.95, 180)
    paint.arrow(563, .45, 0)
    paint.zigzag('yellow', 477, 488, 2, 1.55, 4.15)
    paint.line('blue', 528, 2.3, 563, 2.3, .1, 1, .6)
    paint.lay(plan, F, road, ['white', 'yellow', 'blue'])
    plan.iron('drain', F, [(270, -2.88, .75, .32), (270, 2.31, .75, .32)], 0)
    plan.write('public/city/figueres.json', F, ends, sunk=TOP,
               note='Estimated kerbs through deep shade, walk pattern and heights, corner radii and lane paint under cars. Existing paving retained at Imperial, Rovira and Rambla Vella.')


if __name__ == '__main__':
    build()
