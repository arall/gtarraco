"""Run after roma_ground.py and rambla_west_ground.py. Rambla Nova west end.
ICGC 5 cm ortho, tiles starting at x -820/-660, z -340/-180, read along
the pilot axis. Interpolate the kerbs in shade and under the trees; continue
the neighbouring paving materials where the canopy hides the walk.
"""
import json

from shapely.ops import unary_union
from shapely.geometry import LineString, Polygon

from ground_plan import Marks, Street, houses, laid_at, polygons, smooth
from roma_ground import RomaPlan

R = Street((-270, 28), (-103, 139))


def previous(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])


roma, west = previous('roma'), previous('rambla_west')
done = roma.union(west)
bounds = R.poly([(-542, -35), (-523, -35), (-350, -36.5), (-349.98, 12),
                 (-357, 12), (-365, 23), (-386, 23), (-391, 10), (-542, 10)])
free = bounds.difference(houses().buffer(-.7, join_style='mitre')).difference(done)
outline = max(polygons(free), key=lambda p: p.area)
plan = RomaPlan(outline)

# The small island east of the crossing tapers to the existing cut at -350.
walk = R.poly([(-518, -23.8), *smooth([(-360, -23.8), (-351, -23.8), (-350.4, -19),
                                      (-352, -15), (-357, -7), (-362, -1), (-367, -1)]),
               (-518, -1), *smooth([(-518, -1), (-526, -2), (-530, -9),
                                    (-530, -16), (-525, -23), (-518, -23.8)])]).buffer(0)
walk = walk.difference(R.poly([(-376, -24), (-356, -24), (-373, -1), (-390, -1)]))
island = R.poly([(-362, -1), (-357, -6), (-350, -8.03), (-349, -8), (-349, -1)])
walk = walk.union(island).intersection(outline)
north = R.poly([(-540, -40), (-349, -40), (-349, -29.7), (-517, -29.7), (-526, -34), (-540, -34)])
south = R.poly([(-540, 12), (-522, 5.3), *smooth([(-397, 5.3), (-389, 5.3), (-384, 10),
                                                 (-382, 16), (-389, 25)]), (-540, 25)])
corner = R.poly([(-349, 5.3), *smooth([(-352, 5.3), (-358, 7), (-363, 13), (-372, 25)]), (-349, 25)])
side = unary_union([north, south, corner]).intersection(outline)
road = outline.difference(walk.union(side))
plan.lay('road', outline, 0, R)
plan.lay('slab', side, .14, R)
plan.lay('border', side.intersection(road.buffer(.8)), .14, R)
plan.lay('octo', walk, .12, R, (306.65, -20.2))
plan.edges(side, road, 'granite', .14, .27)
# Split long returns so the one-sided kerb buffer cannot cut across the walk.
for p in polygons(walk):
    run = p.boundary.intersection(road.buffer(.01))
    for line in getattr(run, 'geoms', [run]):
        if line.geom_type == 'LineString' and line.length > .5:
            for a, b in zip(line.coords, list(line.coords)[1:]):
                segment = LineString([a, b])
                if segment.length > .02:
                    plan.game_kerb('lime', segment, p, .12, .28)

marks = Marks()
dips = []
for s, t in [(-518, -29.7), (-518, -1), (-360.5, -29.7), (-382, -1)]:
    marks.dots(s, t, s, t + 6)
    marks.dots(s + 3.8, t, s + 3.8, t + 6)
    for edge, sign in [(t, -1), (t + 6, 1)]:
        dips.append([*R.at(s + 1.9, edge), *(R.n * sign), 1.9, 1.2, .025])
marks.line('white', -355.4, -29.7, -355.4, -23.8, .26)
marks.line('white', -375, -9, -367, -20, .14, 1, 1)
marks.lay(plan, R, road, ['white'])

assert outline.is_valid and outline.intersection(done).area < .001
for neighbour in (roma, west):
    seam = outline.boundary.intersection(neighbour.boundary.buffer(.002)).length
    print('Join', round(seam, 2))
    assert seam > 20
print('Area', round(outline.area, 2))
plan.write('public/city/ground/imperial.json', R, [R.end(-375.5, 23, 0, -1, 11)],
           beside=[done.intersection(outline.buffer(5))], sunk=.12, dips=dips)
