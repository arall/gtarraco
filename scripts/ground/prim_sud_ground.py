"""Run after prim_ground.py and prim_sud_levels.py. The two southern ends of
Prim must be removed when loading both surveys. Camera mosaics along A and R;
7361259 and 7361196 at either end of C, plates c3229205CF5532G at the corner.
Estimated: paint under vehicles, tree spacing and species, the unseen middle
of R and the flights. Tread edges follow ground.bin; no vertical risers here.
"""
import json
import numpy as np
from shapely import set_precision
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons, smooth
from prim_sud_levels import at

A = Street((-312, 385), (-330, 458))
R = Street((-358, 388), (-390, 450))
C = Street((-386, 447), (-330, 461))
TOP = .14
prim = unary_union([Polygon(p[0], p[1:]) for p in json.load(open('public/city/prim.json'))['outline']])
built = houses()
# The west edge follows the retaining wall of the Roman theatre.
upper = R.poly([(.83, -5.07), (-.12, 2.25), (10, 3.25), (16, 4), (19, 6),
                (23, 13), (31, 13), (27, 4), (27, -8), (1.1, -8)])
reach = unary_union([upper, R.rect(26, -9, 80, 4.5), C.rect(-13, -5, 72, 5.5),
                     A.poly([(.18, -8), (.2, 7), (94, 7), (94, -8)])]).difference(prim)
free = max(polygons(reach.difference(built)), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
plan = Plan(outline)

# Kerb ends at Prim, then the turn beside the grate at the head of the steps.
turn = smooth([(13, 1.8), (17, 2.15), (20, 3.7), (24, 9), (27, 15)])
upper_road = R.poly([(-2, -5.32), (.83, -5.07), (21.5, -3.1), (22, 1.3),
                     (32, 15), *turn[::-1], (.089, .639), (-2, .38)])
lower_road = C.poly([(-16, -2.22), *smooth([(-2, -2.22), (1.5, -2.22), (2.5, .2),
                       (2.5, 4.5), (1.3, 18)]), (-4, 18), (-2.4, 3), (-3.8, 2.55), (-16, 2.55)])
apodaca = A.poly([(-2, -4.3), (.3, -4.2), (86, -3.85), (98, -3.8), (98, 4.02),
                  (81, 3.85), (30, 3.4), (5, 3.26), (.24, 3.04), (-2, 3.04)])
road = outline.intersection(set_precision(unary_union([apodaca, upper_road, lower_road]), .001))
side = outline.difference(road)
plan.lay('road', outline, 0, A)
plan.lay('panot', side, TOP, R)
plan.lay('panot', side.intersection(A.rect(-1, -9, 96, 7)), TOP, A)
plan.lay('panot', side.intersection(C.rect(-15, -5, 53, 6)), TOP, C)
plan.edges(side, road, 'lime', TOP, .23)

# Grey margins at the doors, red middle and square tree wells.
trees, bare = [], []
for street, start, end, t0, t1, rows in [
        (C, 5.5, 45, -2.25, 2.8, [8, 13, 18, 23, 28, 33, 38, 43]),
        (R, 34, 60, -3.2, 1.85, [38, 43, 48, 53, 58])]:
    middle = street.poly([(start, t0), (start, t1), (end, t1 - (1.6 if street is R else 0)),
                          (end, t0 - (1.6 if street is R else 0))])
    plan.lay('redtile', middle.intersection(side), .12, street)
    bare.append(list(middle.buffer(1.7).exterior.coords))
    for i, s in enumerate(rows):
        for t in (t0 + .48, t1 - .48):
            if street is R:
                t -= .0615 * (s - start)
            if street is C and t < 0 and s in (18, 43):  # entrance and garage
                continue
            well = street.rect(s-.42, t-.42, s+.42, t+.42)
            assert side.contains(well) and not built.intersects(well)
            plan.lay('pit', well, .085, street, (s, t))
            trees.append(dict(k='pagoda', at=street.at(s, t), h=4.5+.35*(i%3), low=2.1,
                              w=3.35+.23*(i%4), full=.9, lean=[0, 0]))

grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
for street, start, end, lo, hi in [(C, 45, 52.3, -4, 4.6), (R, 23.8, 34, -3, 2.7)]:
    rise = abs(at(grid, *street.at(start, 0)) - at(grid, *street.at(end, 0)))
    n = round(rise / 16)
    print('flight', start, end, round(rise), 'cm', n, 'edges')
    assert 10 <= n <= 24
    steps = street.rect(start, lo, end, hi).intersection(side)
    plan.lay('worn', steps, .12, street)
    for s in np.linspace(start, end, n):
        plan.lay('band', street.rect(s-.05, lo, s+.05, hi).intersection(steps), .12, street)

# Apodaca: two lanes and the loading and motorcycle bays to the east.
m = Marks()
m.line('white', 0, .32, 82.4, 1.06, .12)
for a, b in [(0, 9), (71, 83.3)]:
    m.line('white', a, -2.55+.007*a, b, -2.55+.007*b, .18, .95, .4)
    m.text('white', 'MOTOS', b-7.5, -3.05+.007*a, .42, .83, 1.9)
m.zigzag('yellow', 10, 70.7, 1.75, -3.72, -2.38)
for s in (31, 73):
    m.line('white', s, -.95+.008*s, s-3, -.95+.008*s, .16)
    m.arrow(s-2.7, -.95+.008*s, 147, 2.2)
m.arrow(68.7, 2.38, 0)
m.zebra(84.2, 88.15, -3.48, 8)
m.bars([82.9], 1.28, 3.75, .32)
m.bars([89.5], -3.8, 1, .32)
m.lay(plan, A, road, ['white', 'yellow'])
plan.iron('drain', R, [(21.42, -.55, .4, 3.6), (22.15, .95, .35, 1.55)], 0)
plan.iron('drain', C, [(8.5, -3.1, .25, 1.05)], TOP)
plan.iron('drain', A, [(6.5, -3.95, .6, .3), (30.55, 3.08, .62, .28),
                       (65.5, 3.4, .6, .28), (83.5, 3.25, .6, .32)], 0)
plan.iron('lid', A, [(32, -.3, .31), (84, .2, .31)], 0)
dips = [[*A.at(86.2, t), *(sign*A.n), 1.65, 1.4, .025] for t, sign in [(-3.85,-1),(3.9,1)]]
ends = [C.end(72, 0, -1, 0, 6),  # cartagena_ground.py continues west and south.
        R.end(80, -3, -1, 0, 7), R.end(27, 13, 0, -1, 6)]
assert outline.is_valid and outline.intersection(prim).area < .02
for q in [(-367.35, 447.62), (-344.52, 453.35)]:
    assert side.contains(Point(q))
plan.write('public/city/ground/prim_sud.json', R, ends, beside=[prim.intersection(outline.buffer(2))],
           sunk=.12, fine=.55, grain=1, dips=dips, trees=trees, bare=bare)
