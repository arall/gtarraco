"""Gasòmetre at Lleida, after gasometre_ground.py.

Local panoramas 615 and 624 and the 5 cm ortho show the open junction
and north return. Estimate the shaded south edge and continue the tiles.
"""
import json

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

from gasometre_ground import G, TOP
from ground_plan import Plan, houses, laid_at


def build():
    # Leave Lleida's short west edge intact (it reaches down to t=4.154).
    # Carry both returns to the matching bends in street.json before fading.
    bounds = G.poly([(279, -8.7), (292.4, -8.7), (292.4, 4.193),
                     (286.851, 4.193), (286.53, 4.154), (286.53, 4.7), (279, 4.7)])
    outline = bounds.difference(houses().buffer(-.7, join_style='mitre'))
    # Keep the two published kerb endpoints. The ortho shows the BBVA
    # return already turning north at s=280.6 and t=1.8.
    south = [(279, -4.72), (284, -4.8), (285.5, -4.65), (286.6, -4.2),
             (287.6, -3.52), (288.2, -3.24), (288.64, -3.125),
             (290.33, -3.84), (291.91, -4.77), (292.4, -5.184)]
    fleca = [(292.4, -.83), (291.8, -.69), (290.69, -.18), (289.58, .32),
             (288.5, .89), (287.93, 1.5), (287.45, 2.42), (286.85, 4.193)]
    bbva = [(281.34, 4.7), (281.12, 3.88), (281, 3.1), (280.87, 2.45),
            (280.6, 1.98), (280.22, 1.69), (279.7, 1.55), (279, 1.54)]
    road = G.poly(south + fleca + [(286.53, 4.154), (286.53, 6), (281.34, 6)] + bbva)
    side = outline.difference(road)
    # Panorama 615: the post carrying the no-entry sign stands inside
    # the curve, behind the traffic light. Preserve the map lamp's turn.
    lamp = G.at(280.38, 2.85)
    assert side.contains(Point(lamp).buffer(.35))
    plan = Plan(outline)
    plan.lay('road', outline.intersection(road), 0, G)
    plan.lay('flower', side, TOP, G)
    plan.lay('rosy', side.intersection(road.buffer(.77)), TOP, G)
    # The continuous returns in 1437581330.32_sp_1556 stop at the seams.
    # A buffered edge search turns the last few mm along the cut at Lleida.
    for run in (south, fleca, bbva):
        plan.kerb('lime', G, run[::-1], TOP, .21)
    with open(laid_at('gasometre')) as f:
        neighbour = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    # Lleida reads this outline. The fade starts west of the shared corner.
    lleida = G.rect(279, 4.5, 286.53, 4.9).union(G.rect(286.4, 4.1, 286.85, 4.8))
    ends = [G.end(292.4, -2.3, -1, 0, 6.5)]
    plan.write('public/city/ground/gas_gap.json', G, ends, sunk=TOP,
               drop=['lamp'], things=[['lamp', *lamp, -.174]],
               beside=[neighbour.intersection(G.rect(276, -8.7, 279.1, 4.7)), lleida],
               note='Estimated shaded south kerb, corner radius, lamp offset on the BBVA pavement, tiles and western returns to the existing roundabout kerbs.')


if __name__ == '__main__':
    build()
