"""python3 scripts/ground/riudecols_ground.py after part_alta and ripoll.

Abat from Major already belongs to part_alta. Join its last edge to the
square via Riudecols. Plate c3735611CF5533F_4 and panorama 7355928 show
dark flags at the mouth; their continuation through the unseen middle
is inferred. No additional iron visible. Coordinates from local/city.json.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, laid_at


def neighbour(name):
    with open(laid_at(name)) as f:
        rings = json.load(f)['outline']
    return unary_union([Polygon(r[0], r[1:]) for r in rings])


abat = Street((205.3486, -173.4464), (206.1764, -172.8854))
lane = Street((203.5, -175.4), (212.6, -186.9))
south = Street((203.5, -175.4), (196.9, -165.2))
west = Street((203.5, -175.4), (197.6, -179.8))
major = neighbour('part_alta')
square = neighbour('ripoll')
# Carry the edges about 70 cm inside the two long walls. The two stubs
# allow the unsurveyed arms of the crossing to fade back to the terrain.
reach = Polygon([(210.68, -188.25), (215.3, -185.5), (207.45, -176.39),
                 (208, -175.7), (204.8, -171.2), (203.8, -171.9),
                 south.at(6, -2.35), south.at(6, 2.35), (200.4, -174.3),
                 west.at(5, -2.45), west.at(5, 2.45), (203.14, -177.94)])
outline = reach.difference(major).difference(square)
assert outline.is_valid and outline.geom_type == 'Polygon'
assert outline.buffer(.002).union(square).covers(LineString([lane.a, lane.b]))
plan = Plan(outline)
plan.lay('slate', outline, 0, lane)
plan.lay('slate', lane.rect(-8, -8, 1.8, 8), 0, abat)
ends = [south.end(6, 0, -1, 0, 2.4), west.end(5, 0, -1, 0, 2.5)]
# Keep the terrain under the two existing neighbours' fades.
plan.write('public/city/ground/riudecols.json', lane, ends, sunk=0, fine=.55,
           note='Dark flags inferred between the mouths of Riudecols.')
