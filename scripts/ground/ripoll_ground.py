"""Run from the root: python3 scripts/ground/ripoll_ground.py.

Plaça d'en Ripoll, the through passage in front of the four houses.
Front line from the parcels and plates, joints and iron from panoramas
7355923–28 projected at 2.12 m. The car hides parts of the long courses;
continue the same bond there. Stop before the raised masonry opposite.
"""
from ground_plan import Plan, Street


axis = Street((185.71, -203.18), (211.25, -187.77))
# s along the fronts, t negative in the street. Carry the paving 70 cm
# through the thresholds and into the opposite wall up to the widening.
outline = axis.poly([
    (-3, -4), (3.3, -4.3), (18.2, -4.5), (21.5, -4.5),
    (24, -4.2), (29, -4.2), (29.3, -4), (33, -4),
    (33, .7), (29.8, .7), (25, .4), (19.4, .1), (13.8, -.2),
    (5, .4), (0, .7), (-3, .7),
])
plan = Plan(outline)
plan.lay('slate', outline, 0, axis, (0, -2.44))
plan.iron('lid', axis, [(19.39, -2.09, .34), (31.08, -1.57, .31)], 0)
plan.iron('cover', axis, [(4.46, -.81, .16), (20.36, -.99, .35),
                          (29.9, -1.48, 1.16, 1.04)], 0)
ends = [axis.end(-3, -1.65, 1, 0, 2.6), axis.end(33, -1.65, -1, 0, 2.6),
        axis.end(2, -4.24, 0, 1, 1.38), axis.end(31.4, .7, 0, -1, 1.65)]
plan.write('public/city/ground/ripoll.json', axis, ends, sunk=0)
