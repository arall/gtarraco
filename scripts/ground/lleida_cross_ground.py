"""Lleida crossing after cervantes_colom and lleida_ponent.
Panoramas 1164 and 1168 give the skew western bars and stop line.
Use the 5 cm ortho and 1212 for the eastern mouth. The kerb curves,
walk limits behind the corners and drops are estimates.
"""
import json

from ground_plan import Marks, Plan, Polygon, Street, laid_at, polygons

C = Street((-551.7, 122), (-494.7, 157.1))

def passage_drop():
    # The asphalt meets the shaded passage between s 60.36 and 65.48.
    # Estimate a flush apron, with the same fall on both sides of the cut.
    return [*C.at(62.92, -8), *(-C.n), 2.57, 1.8, 0]


def crossing():
    # Match the three cuts at JSON precision without reading either approach.
    south = Street((-507.2, 158.1), (-574.1, 201.3))

    def cut(axis, s, t):
        return tuple(round(float(v), 3) for v in axis.at(s, t))

    return Polygon([cut(C, 50, -4.1), C.at(54, -4.4), C.at(60, -8), C.at(68, -8),
                    cut(C, 69, -3.3), cut(C, 69, 5.8), cut(south, -2.4, -5.3),
                    cut(south, -2.4, 6.1), cut(C, 50, 3.8)])


def build():
    beside = []
    for name in ('cervantes_colom', 'lleida_ponent'):
        with open(laid_at(name)) as source:
            beside.extend(Polygon(p[0], p[1:]) for p in json.load(source)['outline'])
    outline = crossing()
    assert outline.is_valid
    for p in beside:
        assert outline.intersection(p).area < .001
        assert outline.boundary.intersection(p.boundary).length > 7

    # Extend each mouth past the cut so no transverse kerb is generated.
    lane = C.poly([(49, -2.47), (55, -2.63), (56.5, -2.85), (57.5, -3.5),
                   (61, -9), (66, -9), (63.1, -3.4), (63, -2.5), (63.5, -1.9),
                   (64.3, -1.55), (70, -1.459), (70, 2.6375), (65, 2.8),
                   (64, 3.2), (63.4, 4), (61.927, 8.5), (53.197, 3.58),
                   (52.48, 2.32), (52.12, 1.98),
                   (51.68, 1.78), (51.2, 1.72), (49, 1.7)])
    road = outline.intersection(lane)
    walk = outline.difference(lane)
    plan = Plan(outline)
    plan.lay('road', road, 0, C)
    plan.lay('panot', walk, .12, C)
    # Only the actual lane edge, without short returns along the shared cuts.
    for corner in polygons(walk):
        plan.game_kerb('granite', lane.boundary.intersection(corner.buffer(.001)).intersection(outline),
                       corner, .12, .15)
    marks = Marks()
    # Leave the full width of the diagonal inside the Cervantes cut.
    marks.line('white', 51.9, -2.37, 50.2, 1.56, .36)
    assert road.contains(C.shape(marks.paint['white'][0]))
    # Run 0298, 2305.57 and 2307.54: the stripes fan out past Son's
    # Cubanos. Keep their near ends clear of the rounded kerb and the cut.
    for s, t, end_s, end_t in [(53, -2, 57.12, -2), (52.56, -1.1, 56.69, -1.1),
                               (52.12, -.2, 56.26, -.2), (51.68, .7, 55.83, .7),
                               (51.43, 1.33, 55.4, 1.65), (52.75, 2.13, 55.18, 2.65),
                               (54.25, 3.09, 55.9, 3.76)]:
        marks.line('white', s, t, end_s, end_t, .48)
    for i, bar in enumerate(marks.paint['white'][1:], 1):
        assert road.contains(C.shape(bar).buffer(.06))
        assert all(bar.distance(other) > .1 for other in marks.paint['white'][:i])
    marks.lay(plan, C, road, ['white'])
    dips = [[*C.at(55, -2.63), *(-C.n), 1.65, 1.25, .025],
            [*C.at(51.9, 1.88), *C.n, 1.0, 1.15, .025], passage_drop()]
    # Lleida East continues across the north cut; it reads this survey next.
    beside.append(C.rect(60, -8.25, 68, -7.95))
    plan.write('public/city/ground/lleida_cross.json', C, [],
               beside=beside, dips=dips,
               note='Estimated corner returns, walk limits, panot size, kerb drops and worn stripe ends.')


if __name__ == '__main__':
    build()
