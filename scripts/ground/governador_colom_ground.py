"""Governador González from Colom. Run after governador_corsini_ground.py.

7382049 and 7351357 show pale paving with dark courses near t=-3.2
and +3.3 at the west mouth. Estimate the widths, tile sizes and the
continuation through the shaded middle to the bands by 7382158.
The Colom camera track crosses near s=-10.7. Keep the existing terrain
even there (0.40–0.48 m above the camera-derived ground). The 5 cm
ortho does not resolve the band ends; estimate them short of the track.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at


G = Street((-493.2, 7), (-454, 30.2))


def build():
    with open(laid_at('governador_corsini')) as f:
        done = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    # Use the exact end points of the adjoining survey to avoid slivers.
    south, north = sorted(list(done.exterior.coords)[:-1],
                          key=lambda p: p[0] * G.d[0] + p[1] * G.d[1])[:2]
    north, south = sorted((north, south), key=lambda p: p[1])
    west = -7.0  # Estimated near edge of the Colom roadway.
    reach = Polygon([G.at(west, -8.2), G.at(0, -8.2), G.at(40, -7.9),
                     north, south, G.at(west, 7.35)])
    outline = reach.difference(houses().buffer(-.7, join_style='mitre')).difference(done)
    assert outline.is_valid and outline.boundary.intersection(done.boundary).length > 14
    plan = Plan(outline)
    plan.lay('even', outline, 0, G)
    for start, finish, width in [(-3.2, -3.32, .38), (3.3, 3.6, .4)]:
        course = LineString([(west, start), (0, start), (46, finish)]).buffer(width / 2, cap_style='flat')
        plan.lay('slate', G.shape(course), 0, G)
    # Colom Nord clips against this outline. Retire shared fades when registered.
    ends = [G.end(west, -.425, 1, 0, 7.8),
            G.end(1.75, -8.2, 0, 1, 8.8), G.end(3.4, 7.35, 0, -1, 10.45)]
    plan.write('public/city/ground/governador_colom.json', G, ends, sunk=0,
               beside=[done.intersection(outline.buffer(1))],
               note='Flush stone paving to the estimated near edge of Colom, 3.7 m short of the camera track. Tile sizes, band widths and shaded courses estimated. Existing terrain retained, 0.40–0.48 m above camera-derived ground at the track.')


if __name__ == '__main__':
    build()
