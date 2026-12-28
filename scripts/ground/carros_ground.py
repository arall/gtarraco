"""Placa dels Carros, from the t=19 seam of reial_ground.py to the rail side.

Same axis as Reial. ICGC ortho 7.5 cm for the central circle, paths, trees
and crossings; ground_views mosaics along the three sides driven by the car.
Estimated: surface boundaries below the canopy, tree species and heights,
paint hidden by parking, heights of kerbs. The monument and underground
passage are outside the paving survey. Omit the Carros end of reial.json
in the combined scene. Run from the root after reial_ground.py.
"""
import json

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons, smooth
from prim_sud_levels import at

R = Street((-376.3, 639.3), (-276.3, 664.8))
TOP = .14
with open('public/city/ground/reial.json') as file:
    previous = json.load(file)
reial = unary_union([Polygon(p[0], p[1:]) for p in previous['outline']])
built = houses()
reach = unary_union([R.rect(-42, 18.9, 46, 80.4), R.rect(-61, 28.7, -39, 37.2),
                     R.rect(-61, 61.5, -39, 80.4),
                     # Follow the local building line to its east corner;
                     # assume the panot continues to the same rail-side limit.
                     R.rect(45, 71, 58, 80.4)]).difference(reial)
free = max(polygons(reach.difference(built)), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
ends = [R.end(8, 80.4, 0, -1, 50), R.end(58, 76, -1, 0, 5)]
assert outline.is_valid and outline.intersection(reial).area < .01
grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
plan = Plan(outline)


def verify():
    walk = LineString([R.at(s, 78) for s in range(44, 58)])
    assert side.contains(walk) and built.disjoint(walk)
    assert max(abs(np.diff([at(grid, *p) for p in walk.coords]))) < 20
    before = [p for k in previous['kerbs'] for p in (k['p'][0], k['p'][-1])
              if (p-R.a) @ R.n > 18 and abs((p-R.a) @ (R.at(1, 0)-R.a)) < 46]
    after = [Point(p) for k in plan.kerbs for p in (k['p'][0], k['p'][-1])]
    errors = [min(q.distance(Point(p)) for q in after) for p in before]
    print('Reial joints, mm', [round(d*1000) for d in errors])
    assert len(errors) == 4 and max(errors) < .02
    seam = outline.boundary.intersection(reial.buffer(.003)).length
    assert seam > 86
    for path in [R.shape(LineString([(-60, 32), (-35, 32)])),
                 R.shape(LineString([(-60, 66), (-35, 66)])),
                 R.shape(LineString([(-35, 19.1), (-35, 62), (-23, 72.8),
                                     (23, 72.8), (37, 61), (37, 19.1)]))]:
        assert road.contains(path)
        heights = [at(grid, *path.interpolate(s).coords[0])/100 for s in np.arange(0, path.length, 1)]
        print('road levels', round(min(heights), 2), round(max(heights), 2))
        assert max(abs(np.diff(heights))) < .2
    print(round(outline.area, 1), 'm2,', len(plan.kerbs), 'kerbs,', len(dips), 'dips')


def crossing(street, start, end, left, right, count):
    step = (right-left)/count
    paint = Marks()
    paint.zebra(start, end, left+step/2, count, step)
    paint.lay(plan, street, road, ['white'])
    for sign, t in [(-1, left), (1, right)]:
        dips.append([*street.at((start+end)/2, t), *(sign*street.n),
                     (end-start)/2-.45, 1.4, .024])


def ribbon(points, width):
    return R.shape(LineString(points).buffer(width/2, cap_style='flat'))


# The curved edge of the red paving, then the continuous edge along the houses.
inner = [(-30.166, 17), (-30.166, 19), *smooth([
    (-30.25, 30), (-30.1, 49), (-28.5, 59), (-25, 65.5), (-18, 70),
    (-12, 70.9), (15, 70.9), (22, 70), (29, 65.4), (32.6, 58), (32.7, 48)]),
    (32.666, 19), (32.666, 17)]
outer = [(-38.423, 17), (-38.423, 19), (-38.55, 59), (-38.6, 68),
         (-29.8, 74.95), (-29.6, 77.8), (-18.7, 77.8), (-18.6, 75.05),
         (-6.2, 75.05), (-6.1, 77.8), (19.9, 77.8), (20, 75.1), *smooth([(26, 74.8), (34, 72.3),
         (40, 67), (42.2, 60), (42.25, 53)]), (42.174, 19), (42.174, 17)]
loop = R.poly(outer + inner[::-1])
lanes = unary_union([loop, R.rect(-63, 31.05, -35, 34.8), R.rect(-63, 63.85, -35, 69.85)])
road = outline.intersection(set_precision(lanes.buffer(.8).buffer(-.8), .001))
side = outline.difference(road)
island = max(polygons(side), key=lambda p: p.area)
plan.lay('road', outline, 0, R)
plan.lay('panot', side, TOP, R)
plan.lay('brick', island, TOP, R)
plan.lay('slab', side.intersection(R.rect(-31, 75, 35, 81)), TOP, R)
plan.edges(side, road, 'lime', TOP, .23)
dips = []

# Monument court, its pale rim and the splayed approach from the sea.
centre = Point(-.2, 33.05)
disc = R.shape(centre.buffer(10.43, quad_segs=32))
plan.lay('band', disc.buffer(.23), TOP, R)
plan.lay('travertine', disc, TOP, R)
plan.lay('worn', R.rect(-1.26, 31.99, .86, 34.11), TOP, R)
for sign in (-1, 1):
    plan.lay('band', ribbon([(sign*3.4, 19), (sign*2.35, 22.65)], .24), TOP, R)
    plan.lay('band', ribbon([(sign*2.6, 43.4), (sign*9.5, 70.45)], .23), TOP, R)
for t in range(46, 70, 5):
    for s in (-2.85, 2.85):
        plan.lay('band', R.rect(s-.31, t-.31, s+.31, t+.31), TOP, R)

# The three crossings line up with the mouths of Lleo, Mar and the route
# to the underpass. The latter is offset west of the axis of the court.
crossing(R, -41.6, -38.85, 31.05, 34.8, 4)
crossing(R, -43.45, -40.05, 63.85, 69.85, 6)
crossing(R, -15.25, -9.35, 70.9, 75.05, 4)
paint = Marks()
paint.bars([-36.95], 64.25, 68.95, .29)
paint.bars([-16.5], 71.2, 74.95, .34)
paint.arrow(-28, 70.1, 21, 4.55)
paint.zigzag('yellow', -5.9, 19.8, 1.15, 75.9, 77.55)
paint.line('yellow', -29.3, 75.85, -23.8, 75.85, .17, .85, .25)
paint.line('yellow', -23.8, 75.85, -18.8, 75.85, .17, .85, .25)
paint.line('yellow', -60.9, 33.25, -42, 33.25, .16, .6, .5)
paint.line('yellow', -36.9, 25.9, -36.9, 48, .13, 1, .6)
paint.lay(plan, R, road, ['white', 'yellow'])
plan.iron('drain', R, [(-4.3, 74.79, 49.6, .28)], 0)
plan.iron('cover', R, [(-1.5, 68.95, .63), (.15, 69.37, .82), (3.4, 69, .53)], TOP)

# Garden margins around the sandy playground and the shaded west walk.
# Leave the cross path through the court and the entire brick approach free.
west = R.poly(smooth([(-28.45, 37), (-14, 37), (-6.25, 45), (-5.85, 52),
                      (-11.6, 68.5), (-18, 68.1), (-25, 63), (-28.3, 55), (-28.45, 37)]))
east = R.poly(smooth([(12, 37.5), (30.4, 37), (30.4, 53), (28, 61), (21, 67.5),
                      (12.2, 68.4), (7.4, 57), (6.6, 47.8), (12, 37.5)]))
for garden in (west, east):
    assert island.contains(garden)
    plan.lay('ivy', garden, TOP, R)
    plan.lay('gravel' if garden is east else 'earth', garden.buffer(-1.45), TOP, R)
for s in (-21, 21):
    plan.lay('earth', R.rect(s-7, 20, s+7, 30), TOP, R)
curve = smooth([(13.3, 37.6), (11.4, 41), (7.6, 45), (5.4, 50), (5.7, 55), (7.5, 61), (9.6, 65)])
plan.lay('band', ribbon(curve, .68), TOP, R)

trees = []
for s, t in [(-25, 23), (-17, 24), (-24, 29), (18, 25), (25, 23), (25, 29),
             (-24, 41), (-14.6, 40.1), (-24, 49), (-13, 50), (-20, 58), (-14, 62),
             (14, 39.5), (24, 41.3), (23, 50), (10.4, 52), (24, 58), (16, 63)]:
    assert island.contains(Point(R.at(s, t)))
    i = len(trees)
    trees.append(dict(k='elm', at=R.at(s, t), h=9.7+i%4, low=3.1, w=8.2+i%3,
                      full=.95, lean=[0, 0]))
bare = [list(island.exterior.coords)]
verify()
plan.write('public/city/ground/carros.json', R, ends, beside=[reial.intersection(outline.buffer(2))],
           sunk=.12, fine=.55, grain=1, dips=dips, trees=trees, bare=bare)
