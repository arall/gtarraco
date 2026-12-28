"""Pere Martell from Imperial to the railway approach. Run after Roma and Smith.
ICGC 5 cm ortho, x=-820/-980/-1140, z=-340 through 460. Ground projections
of 1437630799.89_sp_0745 and 1437645566.13_sp_1903 for dotted crossings.
Stations on the second axis continue the first at 284.4 m.
"""
import json

from shapely import set_precision
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Street, houses, laid_at, polygons
from roma_ground import RomaPlan

A = Street((-779, -247), (-863.6, 24.5))
B = Street(A.at(A.len, 0), (-999.5, 550.9))
TOP = .12


def build():
    adjacent = []
    for name in ('roma', 'imperial', 'vidal', 'reial', 'gasometre'):
        with open(laid_at(name)) as f:
            adjacent.append(unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']]))
    done = unary_union(adjacent)
    bounds = [A.rect(-3, -10, A.len + 1, 10), B.rect(-1, -10, 575, 10)]
    roads = [A.poly([(-4, -4.6), (12, -5), (72, -5), (120, -3.2), (225, -3.2),
                     (260, -5), (286, -5), (286, 6), (257, 6), (225, 5), (120, 6),
                     (72, 6), (14, 5), (-4, 4)]),
             B.poly([(-1, -5), (14, -5), (25, -4), (77, -4), (120, -3.3),
                     (245, -3.4), (295, -4), (348, -3.6), (418, -3), (446, -4),
                     (465, -6), (510, -5), (537, -3), (576, -3), (576, 4),
                     (538, 4), (510, 5.5), (460, 5.6), (423, 4), (375, 4.3),
                     (310, 5), (242, 4.6), (130, 4.5), (100, 5), (10, 6), (-1, 6)])]
    ends = [B.end(575, 0, -1, 0, 11)]
    islands = []
    for station, radius, outer in [(384, 6.4, 13.7), (501, 7, 14)]:
        centre = Point(B.at(station - A.len, .3))
        bounds.append(centre.buffer(outer + 4))
        roads.append(centre.buffer(outer))
        islands.append(centre.buffer(radius, quad_segs=12))
    # Open only the approaches visible on the ortho. Negative t is east.
    mouths = [(85, -1, 12), (78, 1, 5), (273, -1, 10), (276, 1, 6),
              (384, -1, 10), (384, 1, 9), (501, -1, 10), (501, 1, 10),
              (565, 1, 5), (644, -1, 6), (644, 1, 5), (701, 1, 5),
              (756, -1, 9), (756, 1, 9), (818, -1, 5)]
    for station, sign, half in mouths:
        axis, s = (A, station) if station < A.len else (B, station - A.len)
        bounds.append(axis.rect(s - half - 2, 0, s + half + 2, sign * 20))
        roads.append(axis.rect(s - half, 0, s + half, sign * 21))
        if station not in (384, 701):  # Mallorca and Smith continue the approaches.
            ends.append(axis.end(s, sign * 20, 0, -sign, half + 2))
    surface = unary_union(bounds).difference(houses().buffer(-.7, join_style='mitre')).difference(done)
    outline = max(polygons(surface), key=lambda p: p.area)
    assert outline.is_valid and outline.intersection(done).area < .001
    # Keep both approaches and the small pavement remnant beside the corner.
    with open('public/city/ground/smith.json') as f:
        smith = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    outline = set_precision(outline, .001).difference(set_precision(smith, .001))
    done = done.union(smith)
    # Estimated taper to the 12.2 m carriageway measured at Smith's crossings.
    roads.append(B.poly([(670-A.len, -3), (684-A.len, -5.88), (722-A.len, -5.57),
                         (736-A.len, -3), (736-A.len, 4), (722-A.len, 6.63),
                         (684-A.len, 6.32), (670-A.len, 4)]))
    lawn = unary_union(islands)
    carriageway = unary_union(roads).difference(lawn)
    road = outline.intersection(carriageway)
    side = outline.difference(carriageway).difference(lawn)
    plan = RomaPlan(outline)
    plan.lay('road', outline, 0, A)
    plan.lay('panot', side.intersection(A.rect(-5, -24, A.len, 24)), TOP, A)
    plan.lay('panot', side.intersection(B.rect(-1, -24, 576, 24)), TOP, B)
    plan.lay('lawn', lawn, TOP, B)
    plan.edges(side, road, 'lime', TOP, .22)
    plan.edges(lawn, road, 'lime', TOP, .25)

    dips = []
    for axis, offset, lines, zebras, dotted in [
        (A, 0, [(5, 55), (103, 255)], [], [(1, -4, 4), (61, -5, 6), (258, -5, 6)]),
        (B, A.len, [(302, 358), (409, 473), (529, 556), (568, 583), (592, 627),
                    (661, 685), (719, 732), (778, 815), (832, 858)],
         [(366, -4, 5), (404, -3.3, 4.5), (476, -3.4, 4.6), (526, -3.4, 4.6),
          (564, -4, 5), (588, -4, 5), (632, -3.6, 4.7), (657, -3.6, 4.5),
          (830, -3, 4)],  # Smith supplies the crossings at 689 and 716.
         [(299, -4, 6), (740, -4, 5.5), (770, -6, 5.6)])]:
        m = Marks()
        for start, stop in lines:
            m.line('white', start - offset, 0, stop - offset, 0, .12)
        for s, low, high in zebras + dotted:
            x = s - offset
            if (s, low, high) in dotted:
                for u in (x - 2, x + 2):
                    m.dots(u, low, u, high, .94)
            else:
                m.zebra(x - 2, x + 2, low + .38, int(high - low), .98)
            for t, sign in ((low, -1), (high, 1)):
                dips.append([*axis.at(x, t), *(axis.n * sign), 2, 1.5, .02])
        if axis is A:
            m.zigzag('yellow', 10, 42, 1.05, 2.4, 4.7)
        m.lay(plan, axis, road, ['white', 'yellow'])

    assert outline.is_valid and smith.intersection(outline).area < .001
    seam = outline.boundary.intersection(adjacent[0].boundary.buffer(.002)).length
    print('Roma join', round(seam, 2), 'area', round(outline.area, 2))
    assert seam > 6 and outline.distance(Point(B.at(574, 0))) < .01
    plan.write('public/city/ground/martell.json', A, ends, beside=[done.intersection(outline.buffer(5))],
               sunk=TOP, dips=dips, note='Estimated kerbs under cars, taper at Smith, island radii beneath trees, tile type, crossing widths and heights. Ends before the railway underpass.')


if __name__ == '__main__':
    build()
