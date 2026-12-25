"""Run after unio_ground.py. Continue its ICART and ARMANYA axes from s=18.
Plates c3331802-04 and 09-12 locate the fronts. Ground mosaics (eyes 844
through 809 and 1337 through 855) give the kerbs, paint and bands of paving.
Estimated: kerb height as in Unio, joints in the glare on Armanya and edges
behind parked scooters. Remove both corresponding Unio ends when loading.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

I = Street((-251.5, 229.5), (-221.9, 250.7))
A = Street((-209, 175.2), (-187.3, 187.6))
TOP = .14
with open('public/city/unio.json') as f:
    done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
walls = houses()


def stretch(axis, end):
    reach = axis.rect(17.95, -5, end, 5)
    open_space = max(polygons(reach.difference(walls)), key=lambda p: p.area)
    return open_space.buffer(.7, join_style='mitre').intersection(reach).difference(done)


icart, armanya = stretch(I, 56), stretch(A, 55)
outline = icart.union(armanya)
plan = Plan(outline)
plan.lay('flower', icart, TOP, I)
road = I.poly([(17.9, -1.75), (56, -1.42), (56, 2.55), (17.9, 2.45)])
plan.lay('road', road, 0, I)
plan.lay('patch', I.rect(30.1, -1.36, 32.1, -.36), 0, I)
marks = Marks()
marks.line('white', 18.5, 1.28, 56, 1.39, .24, .93, .69)
marks.lay(plan, I, road, ['white'])
plan.kerb('lime', I, [(56, -1.42), (18, -1.75)], TOP, .25)
plan.kerb('lime', I, [(18, 2.45), (56, 2.55)], TOP, .25)

# Level street: the centre strip follows the drift of the house fronts.
plan.lay('flower', armanya, TOP, A)
plan.lay('brick', A.poly([(17.9, -1.9), (55, -.95), (55, 2.45), (17.9, 1.5)]), TOP, A)
plan.lay('slab', A.poly([(17.9, 1.5), (55, 2.45), (55, 6), (17.9, 6)]), TOP, A)

# Cover the old terrain mask's 3.2 m fade on the Unio side as well.
ends = [I.end(56, 0, -1, 0, 6), A.end(55, 0, -1, 0, 6)]
plan.write('public/city/pons.json', I, ends, beside=[done.intersection(outline.buffer(5))], sunk=.12)
