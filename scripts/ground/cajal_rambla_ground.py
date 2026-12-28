"""Ramon y Cajal at Rambla Nova. Run after rambla_west_ground.py.

Run 1707 around 7382031: crossing dots, stop bar and kerb bands on a
sloping projection. The north kerb behind parked vehicles, corner returns,
slab pattern and kerb section are estimates. Front lines from the city plan.
"""
import json

from ground_plan import Marks, Plan, Polygon, Street, laid_at, unary_union


def main():
    a = Street((-466.2, -78.4), (-490.8, -70.1))
    with open(laid_at('rambla_west')) as source:
        west = unary_union([Polygon(r[0], r[1:]) for r in json.load(source)['outline']])
    # Carry the asphalt across the triangular mouth to the Rambla cut.
    # Colom Nord can later subtract this outline from its flush paving.
    outline = a.poly([(-12.8, -15.65), (-7.6, -15.45), (0, -9.15),
                      (a.len, -9.7), (a.len, 8.55), (0, 9.1), (-12.8, 9.1)]).difference(west)
    plan = Plan(outline)
    # The rounded corners leave both signal posts on the walk. The first
    # north stone continues the Rambla kerb at (-469.148, -81.558).
    north = [(1.784, 3.935), (2.26, 4.22), (2.85, 4.46), (3.6, 4.62),
             (5, 4.69), (10, 4.68), (a.len, 4.45)]
    south = [(-12.233, -14.177), (-11.2, -14.4), (-10.1, -14.36),
             (-9, -13.97), (-8, -13.3), (-1.2, -7.12),
             (0, -6.14), (.8, -5.64), (1.8, -5.19), (3, -4.93),
             (5, -4.82), (10.8, -4.79), (13, -5.1), (17, -5.66), (a.len, -5.85)]
    # Give the walk and kerb shared vertices where each ramp changes grade.
    cuts = (5.35, 6.25, 7.5, 8.75, 9.65)
    for edge in (north, south):
        for s in cuts:
            i = next(i for i, (x, _) in enumerate(edge) if x > s)
            s0, t0 = edge[i - 1]
            s1, t1 = edge[i]
            edge.insert(i, (s, t0 + (t1 - t0) * (s - s0) / (s1 - s0)))
    road = a.poly(south + north[::-1] + [(-13, 5)]).intersection(outline)
    walk = outline.difference(road)
    plan.lay('road', road, 0, a)
    plan.lay('slab', walk, .12, a, turn=-.021)
    # Plan.write simplifies straight edges. Separate panels retain the grade
    # breaks at the kerb and the flat first 30 cm of each dropped walk.
    for t, side in ((4.685, 1), (-4.807, -1)):
        for left, right in zip(cuts, cuts[1:]):
            for front, back in ((-.05, .3), (.3, 1.65)):
                panel = a.rect(left, t + side * front, right, t + side * back)
                plan.lay('slab', walk.intersection(panel), .12, a, turn=-.021)
    plan.kerb('granite', a, north, .12, .2)
    plan.kerb('granite', a, south[::-1], .12, .2)
    plan.kerbs[-1]['backing'] = True
    # Run 1707, 1729.12 and 1731.19: opposing red tactile strips between
    # the dotted rows visible in the 5 cm ortho. Estimate the ramp profiles.
    dips = [[*a.at(7.5, t), *(a.n * side), 1.25, 1.65, .01]
            for t, side in ((4.685, 1), (-4.807, -1))]
    marks = Marks()
    for s in (5.25, 9.8):
        marks.dots(s, -4.35, s, 3.75)
    marks.line('white', 11.6, -4.15, 11.95, -.2, .36)
    marks.lay(plan, a, road, ['white'])
    # Continue the shared edge into Cajal West without a circular file dependency.
    seam = a.rect(a.len, -9.7, a.len + .15, 8.55)
    plan.write('public/city/ground/cajal_rambla.json', a, [],
               beside=[west.intersection(outline.buffer(.15)), seam], dips=dips,
               note='Corner radii, ramp profiles, slab pattern and kerbs behind parked cars estimated.')


if __name__ == '__main__':
    main()
