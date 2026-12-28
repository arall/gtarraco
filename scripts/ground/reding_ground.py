"""Run python scripts/ground/reding_ground.py for Reding along the Mercat Central.

Origin: left jamb of the frontage c3032906CF5523C_0 (plate, grey paving
flush with the shops). Ground projections of 7382108-7382120, 7351368-70,
camera 2.12 m: dark bands cross both the sun and the shadow. The sharp
change in brightness across the street is the shadow of the houses.
West: 7382101-07 and 7382059-64 (walk along the parking ramp).
Square: 7351371-72, 7382121-28. Narrow street: 7382217-36.
West of Colom: 7382089, 7382093-94, 7351365-66 and 7382096-97.
The camera track runs from t=-7.5 to -6.8. Estimate shaded walks,
kerb lines and the transition to the level market paving at the corner.
"""
import math

from shapely.geometry import LineString

from ground_plan import Plan, Street, houses


R = Street((-478.06, 79.33), (-393.06, 131.83))
E = Street(R.at(95.5, -2.35), R.at(183, 3.2))


def build():
    # Follow the east side of the ramp, the two mouths south of the
    # square and the chamfered corners where the narrow lane begins.
    bounds = R.poly([(-58, -15.5), (90, -15.5), (90, -11), (98, -7),
                     (183, -1), (183, 8), (98, 3), (92, 7), (92, 13),
                     (78, 13), (78, 2), (63, 2), (55, 19), (40, 19),
                     (47, 5), (44, 1.5), (-42, 1.5), (-52, 11),
                     (-52, 26), (-58.5, 26), (-58.5, 15), (-58, 14)])
    # Use Colom's terminal line directly: colom_ground runs after Reding.
    colom = Street((-590.1011, 133.1751), (-534.4611, 50.0851))
    mouth = colom.rect(90, -7, 102, 9)
    west = R.poly([(-153, -15.5), (-58, -15.5), (-58, 4),
                   (-70, 4), (-73, 8), (-81, 2), (-153, 2)])
    bounds = bounds.union(west.difference(mouth.buffer(.002)))
    outline = bounds.difference(houses().buffer(-.7, join_style='mitre'))
    plan = Plan(outline)
    plan.lay('even', outline, 0, R, (0, -4.5))
    # Keep the road flush: camera levels straddle the terrain height.
    left = [(-153, -10.4), (-120, -10.4), (-85, -9.9), (-79, -9.9)]
    right = [(-153, -4.5), (-120, -4.5), (-85, -4), (-79, -4)]
    plan.lay('panot', R.rect(-154, -16, -79, 3), 0, R)
    plan.lay('road', R.poly(left + right[::-1]), 0, R)

    # Dark stone on the market side and along the shopfronts. The cross
    # bands run obliquely; they are not perpendicular to the frontages.
    for a, b in [((-58, -10.15), (-19, -10.7)), ((-19, -10.7), (38, -11.5)),
                 ((-58, -3.35), (-19, -3.72)), ((-19, -3.72), (38, -4.62)),
                 ((-43, -16), (-36, 1)), ((-29.4, -16), (-32.4, 1)),
                 ((-25, -16), (-21, 1)), ((-51, -7), (-58, -11)),
                 ((4.7, -16), (11.8, 2)), ((17.6, -16), (22.5, 2)),
                 ((38, -4.62), (46.3, -4.62)), ((40.8, -16), (41, -4.6)),
                 ((47.6, -16), (46.3, -4.62)), ((44.3, -16), (44.3, -4.6)),
                 ((52, -16), (83, -7.5)), ((69.6, -16), (73, 1)),
                 ((83.3, -16), (78.5, -7))]:
        turn = math.atan2(b[1] - a[1], b[0] - a[0])
        strip = LineString([a, b]).buffer(.21, cap_style='flat')
        plan.lay('slate', R.shape(strip), 0, R, a, turn)

    plan.iron('cover', R, [(17.25, -12, .78), (35.2, -7.65, .82)], 0)
    plan.iron('drain', R, [(22.85, -6.5, 8.6, .16)], 0)
    plan.iron('drain', R, [(59, -4.76, 26, .15), (83.8, -4.4, 3.7, .16)], 0)
    plan.iron('cover', R, [(-52.3, -6.9, .8), (-39.9, -6.7, .84), (48.5, -12.3, .7)], 0)

    # Level grey walks and small interlocking blocks, with a central
    # stone gutter and a single light course alongside each row of posts.
    plan.lay('slate', E.rect(-2, -4.5, 89, 4.5), 0, E)
    plan.lay('brick', E.rect(-2, -1.5, 89, 1.5), 0, E)
    for t in (-1.5, 1.5):
        plan.lay('even', E.rect(-2, t - .09, 89, t + .09), 0, E)
    plan.lay('slate', E.rect(-2, -.21, 89, .21), 0, E)

    ends = [R.end(-153, -7, 1, 0, 9), R.end(-68, -15.5, 0, 1, 11),
            R.end(-55, 26, 0, -1, 4),
            R.end(64, -15.5, 0, 1, 27), R.end(47.5, 19, 0, -1, 8)]
    plan.write('public/city/ground/reding.json', R, ends, sunk=0, beside=[mouth],
               note='Estimated western panot, road width, depth and transition at Colom. Approximate stone sizes and tones, ramp edge and band runs behind obstructions. Visible drain lengths only. Running bond stands in for interlocking blocks east of the square.')


if __name__ == '__main__':
    build()
