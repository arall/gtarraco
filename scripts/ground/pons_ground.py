"""Run after unio_ground.py. Continue its ICART and ARMANYA axes from s=18.
Plates c3331802-04 and 09-12 locate the fronts. Ground mosaics (eyes 844
through 809 and 1337 through 855) give the kerbs, paint and bands of paving.
Estimated: kerb height as in Unio, joints in the glare on Armanya and edges
behind parked scooters. Remove both corresponding Unio ends when loading.
The 5 cm ortho shows a transverse line near s=64 and a crossing beyond.
Three white stripes at s=69-77. Estimate kerb returns and continue flower
tiles in glare and shadow. Stop where shade hides both edges at s=277.
Armanya: the 5 cm ortho and house plan show the crossing at s=60-70
and a 5.8 m corridor up to the opening on the left near s=129. In shade
assume the same three bands, including through the crossing.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons
from mendez_pons_ground import mendez_outline
from mendez_nord_ground import nord_outline

I = Street((-251.5, 229.5), (-221.9, 250.7))
A = Street((-209, 175.2), (-187.3, 187.6))
TOP = .14
with open('public/city/ground/unio.json') as f:
    done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
walls = houses()


def stretch(axis, end, right_limit=5):
    reach = axis.rect(17.95, -5, end, right_limit)
    open_space = max(polygons(reach.difference(walls)), key=lambda p: p.area)
    return open_space.buffer(.7, join_style='mitre').intersection(reach).difference(done)


STOP = 277
ARM_STOP = 128
icart, armanya = stretch(I, STOP, 9), stretch(A, ARM_STOP, 7)
icart = icart.intersection(I.rect(17,-5,STOP,5).union(I.rect(65,-5,STOP,9)))
outline = icart.union(armanya)
plan = Plan(outline)
plan.lay('flower', icart, TOP, I)
left = [(17.9, -1.75), (56, -1.42), (66, -1.34), (80,-1.1),
        (145,-.8), (200,-.55), (STOP,-.3)]
right = [(17.9, 2.45), (56, 2.55), (65, 2.57), (69,2), (77,2),
         (81,3.75), (145,4.1), (200,4.35), (STOP,4.8)]
road = I.poly(left + right[::-1])
plan.lay('road', road, 0, I)
plan.lay('patch', I.rect(30.1, -1.36, 32.1, -.36), 0, I)
marks = Marks()
marks.line('white', 18.5, 1.28, 56, 1.39, .24, .93, .69)
marks.bars([64], -1.33, 2.55, .3)
marks.zebra(68.7, 77.4, -.5, 3, 1)
marks.lay(plan, I, road, ['white'])
plan.kerb('lime', I, left[:0:-1] + [(18, -1.75)], TOP, .25)
plan.kerb('lime', I, [(18, 2.45)] + right[1:], TOP, .25)

# Level street: the centre strip follows the drift of the house fronts.
plan.lay('flower', armanya, TOP, A)
edge = [(17.9, 1.5), (55, 2.45), (70, 2.85), (96, 3.5), (ARM_STOP, 4.3)]
plan.lay('brick', A.poly([(s, t - 3.4) for s, t in edge] + edge[::-1]), TOP, A)
plan.lay('slab', A.poly(edge + [(ARM_STOP, 8), (17.9, 8)]), TOP, A)

# Cover the old terrain mask's 3.2 m fade on the Unio side as well.
ends = [I.end(STOP, 2, -1, 0, 8),
        I.end(72,9,0,-1,8), I.end(165,-5,0,1,7),
        A.end(ARM_STOP, 3, -1, 0, 5)]
near = outline.buffer(5)
plan.write('public/city/ground/pons.json', I, ends,
           beside=[done.intersection(near), mendez_outline(walls, outline).intersection(near),
                   nord_outline(walls, outline).intersection(near)], sunk=.12)
