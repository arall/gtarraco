"""Pau Casals, on August's C axis. Run after august.json and rambla_west.json.
North, s about -22 to 8: fronts c3234409/10 and ICGC eyes 2634 to 2614.
Mirror the oblique fade of figueres.json, which still ends here.
Blue parking marks follow the bend. Kerbs behind cars and the continuation
of the brick paving are estimates; the terrain agrees within 15 cm.
Plate c3134508CF5533C and ICGC eyes 2588 to 2548. The right kerb behind
cars, pit sizes and the last metres of both kerbs at the oblique cut of the
older Rambla survey are estimates. Keep only the western mouth of its end.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons, smooth

C = Street((-311.5, -139.4), (-375.2, -111.4))
TOP = .14


def previous(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])


august, rambla = previous('august'), previous('rambla_west')
done = august.union(rambla)
# The garden wall on the left is absent from the building footprints.
reach = C.poly([(57.95, -9.71), (77, -10.42), (79, -8), (92, 10.36), (92, 11), (57.95, 11)])
buildings = houses()


def stretch(reach):
    free = max(polygons(reach.difference(buildings)), key=lambda g: g.area)
    return max(polygons(free.buffer(.7, join_style='mitre').intersection(reach).difference(done)), key=lambda g: g.area)


south = stretch(reach)
north = stretch(C.poly([(-24.85, -4.2), (8.05, -10.3), (8.05, 9.1), (-19.828, 16)]))
assert north.disjoint(previous('figueres'))
assert north.boundary.intersection(august.buffer(.001)).length > 18
outline = north.union(south)
plan = Plan(outline)
left = [(57, -6.43), (58, -6.37), (72, -5.59), *smooth([(78, -5.19), (79.6, -5.05), (80.4, -4.3), (81.5, -2.1)]), (83.36, -.49), (85, 1)]
right = [(57, 2.88), (58, 2.94), *smooth([(61, 3.14), (63, 3.24), (64, 4.26), (65.5, 4.45)]), (83, 5.57), (87.92, 6.62), (90, 7)]
road = C.poly(left + [(91, 2)] + right[::-1]).intersection(south)
west = [(-24, .35), (-12, -2.1), (-4, -3.85), (4, -5.8), (8, -7.4)]
east = [(-21.15, 10.65), (-12, 8.55), (-4, 6.65), (4, 4.6), *smooth([(5.5, 4.2), (6.5, 3.9), (7, 2.55), (8, 2.507)])]
road = road.union(C.poly([(-25, .55), *west, (9, -7.5), (9, 2.51), *east[::-1], (-25, 11.5)]).intersection(north))
side = outline.difference(road)
plan.lay('brick', side, TOP, C)
plan.lay('road', road, 0, C)
plan.kerb('lime', C, left[1:-1][::-1], TOP, .27)
plan.kerb('lime', C, right[1:-1], TOP, .27)
plan.kerb('lime', C, west[::-1], TOP, .27)
plan.kerb('lime', C, east, TOP, .27)

m = Marks()
m.line('blue', -24, 9.5, 8, 1.6, .1, 1, 1.4)
m.line('blue', -12, 0, -6, -1.25, .1, 1, 1.4)
m.line('blue', 58, 2.18, 68.15, 2.85, .12, 1, 1.15)
m.line('blue', 68.15, 2.85, 68.08, 3.6, .12)
m.line('yellow', 68.3, 2.86, 88, 4.18, .13, 1.08, .46)
m.line('yellow', 58, -4.55, 84.4, -2.84, .16, .73, .41)
for i in range(6):
    m.line('yellow', 58 + i, -6.25 + .06 * i, 58.55 + i, -6.68 + .06 * i, .36)
m.lay(plan, C, road, ['blue', 'yellow'])

pits = [(61.1, -7.37), (66.8, -7.12), (72.9, -6.79), (78.6, -6.5), (73.2, 6.47)]
for s, t in pits:
    plan.lay('pit', C.rect(s - .41, t - .41, s + .41, t + .41), TOP - .07, C, (s, t))

assert outline.is_valid and all(outline.distance(g) < .001 and outline.intersection(g).area < .001 for g in (august, rambla))
print('Area', round(outline.area, 2), 'm2')
plan.write('public/city/ground/casals.json', C, [C.end(-22.314, 6, .97045, -.2413, 12)], beside=[done.intersection(outline.buffer(5))],
           sunk=.12, pits=[C.at(s, t) for s, t in pits])
