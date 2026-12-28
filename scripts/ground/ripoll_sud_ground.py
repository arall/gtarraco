"""Run python3 scripts/ground/ripoll_sud_ground.py after riudecols_ground.py.

Southern approaches to Plaça d'en Ripoll. Catastro 3735104 shows flush
grey flags and a lid; 3735106 and 3735107 show the eastern paving.
Follow the house plan into the thresholds. Leave the central widening
and raised masonry out. Estimate the courses in shade and the lid position.
"""
import json

from shapely.geometry import Polygon

from ground_plan import Plan, Street, laid_at


west = Street((142.79, -184.24), (155.31, -176.36))
entry = Street((156, -175.8), (165, -176.2))
east = Street((180.51, -176.97), (196.59, -179.63))
left = Polygon([
    west.at(-1, -2.4), (149.2, -182.9), (156.8, -178.58),
    (159.5, -177.66), entry.at(9, -1.85), entry.at(9, 2.4),
    (157, -172), (152.9, -175.1), west.at(-1, 2.35),
])
with open(laid_at('riudecols')) as f:
    lane = Polygon(json.load(f)['outline'][0][0])
right = Polygon([
    east.at(-1.7, -2.3), (186, -179.77), (193.7, -181.46),
    (197.65, -182.8), (200.957, -180.353), (198.027, -176.425),
    (197, -177), (180.6, -174.82), east.at(-1.7, 2.5),
])
joint = right.intersection(lane)
assert joint.geom_type == 'LineString' and joint.length > 4.8
plan = Plan(left.union(right))
plan.lay('slate', left, 0, west)
plan.lay('slate', entry.rect(1, -4, 10, 5), 0, entry)
plan.iron('lid', west, [(11.5, .25, .3)], 0)
plan.lay('slate', right, 0, east)
ends = [west.end(-1, 0, 1, 0, 2.5), entry.end(9, .3, -1, 0, 2.3),
        east.end(-1.7, 0, 1, 0, 2.6)]
# Bridge the two inset terrain cuts only along the shared edge.
plan.write('public/city/ground/ripoll_sud.json', west, ends, sunk=0, fine=.55,
           beside=[lane.intersection(joint.buffer(.4))],
           note='Estimated flag sizes, shaded courses, lid position and edges at the widening. Existing grade retained.')
