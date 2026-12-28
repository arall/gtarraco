"""Baixada del Toro, lower carriageway parallel to Pons d'Icart.
Eyes 395, 388, 377 and 374 place the camera at t=1.2 to 1.3.
The shaded strip in the 5 cm ortho and the rear views suggest a 3.2 m
lane. Keep only its asphalt core: neither kerb nor the split-level
edges are reliable in shadow. Leave the terrain level unchanged.
"""
from ground_plan import Plan, Street

axis = Street((-59, 384.6), (-46, 393.9))
road = axis.rect(0, -.3, 16, 2.9)
plan = Plan(road)
plan.lay('road', road, 0, axis)
ends = [axis.end(0, 1.3, 1, 0, 1.7), axis.end(16, 1.3, -1, 0, 1.7)]
plan.write('public/city/ground/toro_pons.json', axis, ends, sunk=0)
