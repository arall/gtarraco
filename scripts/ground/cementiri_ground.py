"""Camí del Cementiri. Run after salut_ground and nastic_ground.
ICGC orto-local 10 cm, x=-100..190 z=-960..-480. Panoramas 7347116,
7347110, 7347387, 7347394, 7393501 and 7347172. Leave the motorway clear.
"""
import json

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons

TOP = .13
north = [(113, -890), (106, -853), (97.2, -807)]
south = [(93, -759.7), (95.7, -738), (100.8, -715), (121.5, -655), (128.7, -635)]
west = [(-73, -946), (-67.2, -932.2), (-59.7, -927.3), (-46.3, -921.8),
        (-3.2, -916.9), (8, -910.3), (16.7, -901.5), (24.6, -879.3),
        (28.2, -876.1), (44.1, -876.4), (57.9, -879.2), (68.5, -882.6),
        (91.1, -892.3), (107, -898)]
city = [(129, -619), (130, -607), (158.5, -519), (158.5, -509)]
rounds = [(116, -903.5, 17.9, 8), (131.4, -627.4, 17.2, 8)]


def ribbon(path, width):
    return LineString(path).buffer(width, cap_style='flat', join_style='round')


def disc(x, z, r):
    return Point(x, z).buffer(r, quad_segs=18)


# The southern stretch has a narrow raised central strip. Two triangular
# refuges carry the crossings off the circles.
links = [(north, 8.1), (south, 8.1), (west, 3.55), (city, 5.3),
         ([(116, -914), (116, -935)], 4), ([(125, -897), (134, -894)], 4.3),
         ([(143, -628), (166, -637)], 4.3), ([(120, -623), (108, -619)], 3.8)]
surface = unary_union([*(ribbon(path, w) for path, w in links),
                       *(disc(x, z, r) for x, z, r, _ in rounds)])
islands = unary_union([*(disc(x, z, inner) for x, z, _, inner in rounds),
                       ribbon(north, .78), ribbon(south, .78),
                       Polygon([(125, -889), (129, -895), (133, -886)]),
                       Polygon([(146, -628), (152, -633), (154, -629)])])
old = unary_union([Polygon(p[0], p[1:]).buffer(0) for name in
                   ('nastic', 'salut', 'catalunya', 'rovira', 'torroja')
                   for p in json.load(open(laid_at(name)))['outline']])
outline = surface.buffer(1.35).difference(old.buffer(.04)).difference(houses()).simplify(.015)
assert outline.is_valid and outline.disjoint(old)
road = surface.difference(islands).intersection(outline)
plan = Plan(outline)
main = Street(north[0], north[-1])
plan.lay('plate', outline, TOP, main)
plan.lay('sandy', islands, TOP, main)
for x, z, _, inner in rounds:
    plan.lay('earth', disc(x, z, inner - .45), TOP, main)
plan.lay('road', road, 0, main)
# A single-sided buffer of a closed ring can consume the whole island.
# Split the perimeter into open runs and leave the road ends unobstructed.
cuts = unary_union([Street(*pair).rect(-.1, -w-1, .1, w+1)
                    for path, w in links for pair in (path[:2], path[::-1][:2])])
for pavement in polygons(outline.difference(road)):
    for ring in [pavement.exterior, *pavement.interiors]:
        points = list(ring.coords)
        mid = len(points) // 2
        for half in (points[:mid+1], points[mid:]):
            run = LineString(half).intersection(road.buffer(.005)).difference(cuts)
            for line in getattr(run, 'geoms', [run]):
                if line.geom_type == 'LineString' and line.length > .25:
                    plan.game_kerb('lime', line, pavement, TOP, .25)

for path in (north, south):
    for a, b in zip(path, path[1:]):
        f = Street(a, b)
        paint = Marks()
        for side in (-1, 1):
            paint.line('yellow', 0, side * 5.85, f.len, side * 5.85, .12, 1.6, 2)
            paint.line('white', 0, side * 1.02, f.len, side * 1.02, .11)
            if f.len > 28:
                paint.arrow(f.len / 2, side * 3.4, 180 if side < 0 else 0)
        paint.lay(plan, f, road, ['white', 'yellow'])

dips = []
for a, b, half in [((84, -889), (92, -892.5), 3.5), ((122.8, -649.5), (128, -635), 8),
                    ((155.7, -633), (166, -637), 4.2), ((156, -526.7), (159, -517), 5.1)]:
    f = Street(a, b)
    paint = Marks()
    paint.zebra(-1.85, 1.85, .5 - half, round(2 * half))
    paint.lay(plan, f, road, ['white'])
    for side in (-1, 1):
        dips.append([*f.at(0, half * side), *(f.n * side), 2, 1.4, .02])

ends = []
for path, w, start in [(north, 10, False), (south, 10, True), (west, 5.5, True),
                       (city, 7, False), (links[4][0], 6, False), (links[6][0], 6, False),
                       (links[7][0], 6, False)]:
    first, second = path[:2] if start else path[::-1][:2]
    ends.append(Street(first, second).end(0, 0, 1, 0, w))
plan.write('public/city/ground/cementiri.json', main, ends, sunk=TOP, dips=dips,
           note='Kerb heights, parking lines under vehicles and footway widths in shade estimated. Motorway excluded.')
