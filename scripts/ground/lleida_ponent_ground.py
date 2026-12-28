"""Lleida towards Gasòmetre. Run after gasometre and gas_gap.

Local panoramas 1153, 1137, 1122, 1113 and 628 give the gutter and
camera line, lamps and parking paint. The 5 cm ortho locates both
crossings. Cars hide the parking kerb and parts of the markings.
"""
import json

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons
from lleida_cross_ground import crossing

L = Street((-507.2, 158.1), (-574.1, 201.3))


def markings(plan, road):
    marks = Marks()
    marks.zebra(3.05, 6.6, -1.8, 3, 1.0)
    marks.bars([71.78], -2.32, 2.94, .32)
    for s in (73.25, 77.65):
        marks.dots(s, -1.77, s, 2.55, .9)
    marks.line('yellow', 12.2, .98, 70.65, .98, .13, .52, .48)
    marks.line('yellow', 70.7, .98, 71.35, 2.95, .11)
    marks.zigzag('yellow', 7.1, 11.5, 1.1, 1.06, .43)
    # Right turn, then the combined straight/right arrow before the lights.
    for s in (21, 61):
        marks.line('white', s, -.78, s + 2.3, -.78, .16)
        marks.add('white', Polygon([(s + 2.3, -.86), (s + 3.12, -.2),
                                    (s + 3.32, -.38), (s + 3.3, .52),
                                    (s + 2.43, .25), (s + 2.65, .07),
                                    (s + 2.18, -.7), (s + 2.18, -.86)]))
    marks.arrow(61, -.78, 0)
    marks.lay(plan, L, road, ['white', 'yellow'])


def build():
    neighbours = []
    for name in ('gasometre', 'gas_gap'):
        with open(laid_at(name)) as source:
            data = json.load(source)
        neighbours.extend(Polygon(p[0], p[1:]) for p in data['outline'])
    done = unary_union(neighbours)
    # The first cut meets the crossing before the zebra.
    reach = L.poly([(-2.4, -5.3), (75, -5.4), (79, -3.3), (82, 3.09),
                    (80, 6.1), (-2.4, 6.1)])
    free = reach.difference(houses().buffer(-.7, join_style='mitre'))
    outline = max(polygons(free.difference(done)), key=lambda p: p.area)
    assert outline.is_valid and outline.intersection(done).area < .001
    assert outline.boundary.intersection(done.boundary.buffer(.002)).length > 7

    lane = L.poly([(-3, -5.6), (-1, -3.35), (0, -2.83), (2, -2.48), (40, -2.44), (75, -2.47),
                   (76.4, -2.36), (77.5, -2.02), (78.64, -1.307), (79.6, -.69), (83, -.69),
                   (83, 3.1), (74, 3.04), (13, 3.14), (12, 2.95),
                   (11.6, 1.54), (11, 1.15), (2, 1.15), (1, 1.42), (0, 2.25), (-3, 6.5)])
    road = outline.intersection(lane)
    side = outline.difference(lane)
    plan = Plan(outline)
    plan.lay('road', road, 0, L)
    markings(plan, road)
    plan.lay('panot', side, .12, L)
    # The pink joint crosses the walk at BBVA, at the change of tiles.
    corner = side.intersection(L.rect(76.8, -6, 80, 0))
    plan.lay('flower', corner, .12, L)
    plan.lay('rosy', corner.intersection(L.rect(76.8, -6, 77.12, 0)), .12, L)
    plan.lay('rosy', corner.intersection(lane.buffer(.77)), .12, L)
    # Keep the exact lane cuts: rounding the road before tracing its edges
    # shortened both returns at the oblique junction with Cervantes.
    for edge in lane.boundary.intersection(outline).geoms:
        if edge.length > .01:
            plan.game_kerb('lime', edge, side, .12, .21)

    lamps = [L.at(s, t) for s, t in [(17.7, 3.62), (36.7, 3.58), (55.6, 3.55),
                                     (50.6, -2.94), (66.2, -2.93)]]
    assert all(side.contains(Point(p).buffer(.32)) for p in lamps)
    dips = [[*L.at(s, t), *(L.n * sign), half, 1.35, .025]
            for s, t, sign, half in [(4.8, -2.48, -1, 1.55), (4.8, 1.15, 1, 1.55),
                                     (75.35, -2.47, -1, 1.55), (75.35, 3.05, 1, 1.55)]]
    plan.write('public/city/ground/lleida_ponent.json', L, [], sunk=.12,
               dips=dips, drop=['lamp'], things=[['lamp', *p, L.angle] for p in lamps],
               beside=[done.intersection(outline.buffer(4)), crossing().intersection(outline.buffer(2))],
               note='Estimated parking kerb, corner returns, crossing drops, lamp offsets, tile repeat, BBVA joint and worn or hidden paint.')


if __name__ == '__main__':
    build()
