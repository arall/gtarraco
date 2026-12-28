"""Run after martell_ground.py. Carrer Mallorca, ICGC 5 cm ortho tiles
x=-1140,-980,-820,-660, z=-20,140. Stations increase towards the east.
"""
import json
from math import dist

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

WEST, EAST = (-1013, 86.7), (-618.9, 194.3)
M = Street(WEST, EAST)
END = dist(WEST, EAST)
TOP = .12


def build():
    with open('public/city/ground/martell.json') as f:
        martell = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
    # Walk limits and road edges, including the widening beside the arena.
    sections = [(0, -9, -5, 6, 9), (17, -9, -4.7, 6.1, 8),
                (97, -9, -4.6, 6, 8), (109, -12, -9.5, 10.1, 12),
                (149, -12, -10.4, 9.6, 12), (153, -9, -5.3, 5, 8),
                (198, -9, -5.3, 5, 8), (220, -12, -6.3, 5.2, 10),
                (257, -12, -5.8, 6.3, 10), (280, -10, -5.4, 6.3, 10),
                (327, -10, -5.7, 6.1, 9), (395, -10, -5.9, 5.7, 9),
                (408, -10, -6.2, 6.1, 10), (END, -10, -6.2, 6.1, 10)]

    def strip(i, j):
        return M.poly([(p[0], p[i]) for p in sections] + [(p[0], p[j]) for p in reversed(sections)])

    reach, carriageway = strip(1, 4), strip(2, 3)
    ends = [M.end(0, 0, 1, 0, 10), M.end(END, 0, -1, 0, 11)]
    for s, t, half in [(210, -17, 5), (210, 16, 5), (270, -16, 4)]:
        reach = reach.union(M.rect(s - half - 2, 0, s + half + 2, t))
        carriageway = carriageway.union(M.rect(s - half, 0, s + half, t))
        ends.append(M.end(s, t, 0, 1 if t < 0 else -1, half + 2))
    # Allow for millimetre rounding of the written rings inside the 3 mm seam.
    free = reach.difference(houses().buffer(-.7, join_style='mitre')).difference(martell.buffer(.001, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.intersects(M.rect(1, -1, 407, 1))])
    road = outline.intersection(carriageway)
    side = outline.difference(carriageway)
    plan = Plan(outline)
    plan.lay('road', outline, 0, M)
    plan.lay('panot', side, TOP, M)
    plan.edges(side, road, 'lime', TOP, .22)
    marks, dips = Marks(), []
    for s, lo, hi in [(17, -4.7, 6.1), (108, -8.9, 9.7), (202, -5.5, 5),
                      (221, -6.3, 5.2), (275, -5.5, 6.3), (405, -6.1, 6)]:
        if s == 405:
            for x in (403, 407):
                marks.dots(x, lo, x, hi)
        else:
            marks.zebra(s - 2.4, s + 2.4, -3.2 if s >= 202 else -.85, 10 if s >= 202 else 6, .95)
        for t, sign in ((lo, -1), (hi, 1)):
            dips.append([*M.at(s, t), *(M.n * sign), 2.4, 1.4, .02])
    for x in range(266, 274):
        marks.line('white', x + .5, -10, x + .5, -6, .45)
    marks.line('white', 278, -4.5, 278, .3, .23)
    marks.line('white', 299, -4, 299, 4, .22)
    marks.line('yellow', 243, 4.7, 260, 4.6, .12)
    marks.lay(plan, M, road, ['white', 'yellow'])
    assert outline.is_valid and outline.intersection(martell).area < .001
    joins = [p.boundary.intersection(martell.boundary.buffer(.002)).length for p in polygons(outline)]
    assert len(joins) == 2 and min(joins) > 10
    print('Area', round(outline.area, 2), 'joins', [round(v, 2) for v in joins])
    plan.write('public/city/ground/mallorca.json', M, ends, beside=[martell.intersection(outline.buffer(5))],
               sunk=TOP, dips=dips, note='ICGC ortho. Estimated kerbs beneath cars, tile type, heights and zebra extent in shade.')


if __name__ == '__main__':
    build()
