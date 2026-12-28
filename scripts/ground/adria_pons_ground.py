"""Adria towards the Rambla. Views 7350638 and 7350639 show the southern
approach before the crossing. Eyes 831, 836, 838 and 892 and the
5 cm ortho put the bright kerbs about 4 m apart. Extrapolate the right
edge through the obstruction over the first eight metres. Estimate the
outer pavement width, tile pattern and kerb section from nearby Pons.
Neither end reaches the existing Pons survey.
"""
from ground_plan import Plan, Street, houses


A = Street((-104.8, 308.8), (-96.8, 297.3))
# Carry the walk into the square so its own fade stays clear of the kerb.
start, finish, square = -12.5, 19.5, 10.5
reach = A.rect(start, -6, finish, square)
outline = reach.difference(houses()).buffer(.7, join_style='mitre').intersection(reach)
plan = Plan(outline)
plan.lay('flower', outline, .14, A)
plan.lay('road', A.rect(start, -1.95, finish, 2), 0, A)
for s in (-5, 0, 5, 10, 15):
    plan.lay('white', A.rect(s, -.055, s + 1.95, .055), 0, A)
plan.kerb('lime', A, [(finish, -1.95), (start, -1.95)], .14, .25)
plan.kerb('lime', A, [(start, 2), (finish, 2)], .14, .25)
ends = [A.end(start, 2, 1, 0, 9), A.end(finish, 2, -1, 0, 9),
        A.end((start + finish) / 2, square, 0, -1, (finish - start) / 2 + 1)]
# The brown shutter between bollards in views 836 and 838, wall c3430302CF5533A_4.
dips = [[*A.at(9.51, -1.95), *(-A.n), 1.41, 1.55, .025]]
things = [['bollard', *A.at(s, -2.55), 0] for s in (4.25, 7.2, 11.8)]
plan.write('public/city/ground/adria_pons.json', A, ends, sunk=.12, dips=dips, fine=.5,
           things=things, drop=['bollard'],
           note='Garage ramp depth and lip, bollard feet, hidden kerb, southern dash and extent of tile pattern into the square estimated.')
