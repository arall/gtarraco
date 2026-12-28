"""Reina Maria Cristina. Run after catalunya_ground.py.
ICGC 5 cm ortho, x=-340 through 140, z=-660 through -180. Ground planes
at 2.12 m: 1437630666.08_sp_0154, 1438242464.74_sp_1149 (yellow bay),
1437296219.00_sp_0621 (east parking strip and garden side).
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

C = Street((-276.9, -165.9), (135.7, -483.3))
TOP = .14


def build():
    with open('public/city/ground/catalunya.json') as f:
        catalunya = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
    # Station, walk limit, two kerbs, opposite walk limit. Turn at the
    # northeast end; the straight axis is retained for reading the ortho.
    sections = [(0, -7, -4.7, 4.1, 7), (21, -7, -4.6, 3.4, 6),
                (55, -7, -4.4, 3.5, 6), (71, -7, -3.8, 3.4, 6),
                (125, -7, -3.6, 3.25, 6), (152, -7, -3.7, 3.5, 6),
                (180, -7, -3.6, 3.5, 6), (235, -7, -4.3, 3.6, 6),
                (249, -8.7, -5.69, 3.35, 7.6), (296, -8.6, -5.47, 4.44, 7.9),
                (311, -8, -5.6, 6.6, 10), (350, -7.5, -4.6, 7.3, 10.4),
                (380, -6.5, -3.8, 7.55, 10.5), (450, -7, -4.3, 7.45, 10.3),
                (507, -7, -4.2, 7.2, 10), (522, -7, -4.5, 6.5, 9.5),
                (538, -9, -6.2, 4.9, 8), (546, -11, -8, 3.8, 7),
                (560, -19, -16, -3.4, .2)]

    def strip(i, j):
        return C.poly([(p[0], p[i]) for p in sections] + [(p[0], p[j]) for p in reversed(sections)])

    reach, lanes = strip(1, 4), strip(2, 3)
    ends = [C.end(0, 0, 1, 0, 8), C.end(560, -9.5, -1, 0, 11)]
    for s, t, half in [(62, -17, 5.5), (62, 16, 5.5), (156, -18, 7),
                       (359, -15, 3.5), (426, -13, 3.5), (532, 15, 4.5)]:
        reach = reach.union(C.rect(s - half - 2, 0, s + half + 2, t))
        lanes = lanes.union(C.rect(s - half, 0, s + half, t))
        ends.append(C.end(s, t, 0, 1 if t < 0 else -1, half + 2))
    # The fork beside the triangular verge has a separate uphill lane.
    reach = reach.union(C.poly([(296, -4), (296, -10), (314, -12), (356, -23),
                               (364, -22), (360, -4)]))
    lanes = lanes.union(C.poly([(296, -3), (296, -6), (313, -8.3), (356, -20),
                               (361, -17), (358, -12), (326, -5), (310, -3)]))
    verge = C.poly([(327, -5.5), (351, -11.1), (353, -6.4), (351, -5.4)])
    ends.append(C.end(358, -20, -1, 0, 6))
    walls = houses().intersection(reach.buffer(3)).buffer(-.7)
    free = reach.difference(walls).difference(catalunya.buffer(.001))
    outline = unary_union([p for p in polygons(free) if p.intersects(C.rect(1, -1, 540, 1))])
    road = outline.intersection(lanes.difference(verge))
    side = outline.difference(road)
    plan = Plan(outline)
    plan.lay('slab', side, TOP, C)
    plan.lay('lawn', verge, TOP, C)
    plan.lay('road', road, 0, C)
    plan.edges(side, road, 'granite', TOP, .25)

    m, dips = Marks(), []
    for s, lo, hi in [(71, -3.8, 3.4), (136.5, -3.7, 3.4), (519, -4.4, 6.6)]:
        m.zebra(s - 2.2, s + 2.2, lo + .45, round(hi - lo), .97)
        for t, back in [(lo, -1), (hi, 1)]:
            dips.append([*C.at(s, t), *(C.n * back), 2.1, 1.4, .02])
    for x in range(57, 68):
        for a, b in [(-14, -9), (6.4, 11.4)]:
            m.line('white', x, a, x, b, .48)
    for s in (21, 25, 255, 259):
        m.dots(s, -4, s, 3.3)
    m.line('yellow', 119, 1.4, 133.6, 1.8, .14, 1, .32)
    for x in (119, 124.3, 133.6):
        m.line('yellow', x, 1.6, x, 3.18, .16)
    m.line('white', 388, 1.6, 509, 1.6, .12, 2.5, 4)
    m.lay(plan, C, road, ['white', 'yellow'])

    joins = [p.boundary.intersection(catalunya.boundary.buffer(.002)).length for p in polygons(outline)]
    print('Area', round(outline.area, 2), 'joins', [round(v, 2) for v in joins])
    assert outline.is_valid and outline.disjoint(catalunya) and len(joins) == 2 and min(joins) > 10
    plan.write('public/city/ground/cristina.json', C, ends, beside=[catalunya.intersection(outline.buffer(5))],
               sunk=TOP, dips=dips, note='Estimated: kerbs beneath cars, heights, tile sizes and markings under trees. Uphill fork follows terrain.')


if __name__ == '__main__':
    build()
