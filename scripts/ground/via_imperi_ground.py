"""Via de l'Imperi Romà. Run after Rambla Vella and Catalunya.
Run 1687: both camera tracks, school crossing (235.03), parking (225.65),
BUS (295.72), column (304.77) and fountain end (314.42 to 318.98).
Interpolate shaded kerbs; estimate paint, repeats and the fountain radius.
"""
import json
import math

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, laid_at, smooth


def mosaic(plan, axis, island, spine):
    # Pale pebbles between the dark rows; the warm stone follows the bend.
    plan.lay('sandy', island, .12, axis, turn=.12)
    plan.lay('pale', island, .12, axis, turn=.12)
    centre = spine.buffer(1.24).intersection(island)
    plan.lay('sandy', centre, .12, axis, turn=.12)
    for inset, width in [(.24, .13), (.53, .09), (.93, .12)]:
        edge = island.buffer(-inset)
        plan.lay('cobbles', edge.difference(island.buffer(-inset-width)), .12, axis, turn=.12)

    # Paired sprays on either side of the path. Use a single dark pebble
    # outline for each fan, with the red stem between the leaves.
    leaves, stems = [], []
    for i in range(3, 40):
        d = 4 * i
        a, b = spine.interpolate(d - .5), spine.interpolate(d + .5)
        angle = math.atan2(b.y - a.y, b.x - a.x)
        for side in (-1, 1):
            def at(u, v):
                return (a.x + u * math.cos(angle) - side * v * math.sin(angle),
                        a.y + u * math.sin(angle) + side * v * math.cos(angle))

            stems.append(LineString([at(-1, 2), at(0, 2.15), at(1.85, 2)]).buffer(.044))
            for sign in (-1, 1):
                curl = [at(-1.43 + r * math.sin(a), 2.15 + sign * r * math.cos(a))
                        for a, r in [(j * math.pi / 6, .44 - j * .022) for j in range(16)]]
                stems.append(LineString(curl).buffer(.045, quad_segs=2))
            for sign in (-1, 1):
                for j in range(3):
                    u = -.85 + j * .75
                    leaves.append(Polygon([at(u, 2.15), at(u+.26, 2.15+sign*.22),
                                           at(u+.68, 2.15+sign*.48), at(u+.96, 2.15+sign*.46),
                                           at(u+.72, 2.15+sign*.25)]))
    field = island.buffer(-1.1).difference(centre)
    plan.lay('cobbles', unary_union(leaves).intersection(field), .12, axis)
    plan.lay('rosy', unary_union(stems).intersection(field), .12, axis)
    # The chain posts in monuments.js bound the rectangular stone apron.
    apron = Polygon([(-51.2, -176.1), (-41.7, -182.4), (-37.1, -177.8), (-49.3, -169.6)])
    plan.lay('sandy', apron.buffer(.18).intersection(island), .12, axis, turn=.11)
    plan.lay('rosy', axis.shape(Point(162, 5.65).buffer(2.8, quad_segs=12)), .12, axis)


def build():
    axis = Street((-106.4, -125.9), (30.6, -239.2))
    # Station, school/park kerb, both edges of the island, wall kerb, fronts.
    sections = [
        (-9, -22, -14.9, -6.5, 4.4, 6.3), (1.34, -20.6, -13.55, -4, 4.41, 6.3),
        (10, -19.4, -12.4, -3, 3.6, 6.3), (14, -18.9, -11.9, -2.5, 2.3, 6.8),
        (30, -16.8, -9.8, -.45, 4.5, 8.3), (55, -13.5, -6.5, 2.8, 7.8, 11.8),
        (69, -11.7, -4.7, 4.2, 9.6, 13.4), (76, -10.8, -3.9, 4.7, 9.3, 11.9),
        (81, -10.1, -3.3, 5.3, 9.9, 11.7), (86, -9.5, -2.7, 6, 11.3, 15.9),
        (96, -8.1, -1.3, 7.4, 13.5, 17.3), (120, -4.9, 1.9, 10.6, 16.7, 20.5),
        (133, -3.6, 3.2, 11.5, 17.6, 21.4), (143, -3.5, 3.3, 11.6, 17.7, 21.5),
        (151, -4, 2.8, 11.1, 17.2, 21), (157, -5, 2, 10.1, 16.2, 20.6)]

    def edge(i):
        return [(r[0], r[i]) for r in sections]

    park = edge(1) + [(163, -7.3)]
    outer = [(s, t - 3.2) for s, t in park]
    wall = edge(4) + smooth([(162, 15.1), (167, 13.6), (171, 11), (173, 11), (174, 13), (174.6, 19)])
    fronts = edge(5) + [(178, 18.9)]
    footprint = axis.poly(outer + [(163, 0), (181, -1), (181, 18.5)] + fronts[::-1])
    beside = []
    for name in ('rambla_vella', 'catalunya'):
        with open(laid_at(name)) as source:
            for rings in json.load(source)['outline']:
                near = Polygon(rings[0], rings[1:]).intersection(footprint.buffer(4))
                if not near.is_empty:
                    beside.append(near)
    outline = footprint.difference(unary_union(beside))
    # Return around the fountain before meeting the road from Catalunya.
    tip = [(162 + 4 * math.cos(i * math.pi / 18), 5.65 + 4 * math.sin(i * math.pi / 18))
           for i in range(-9, 10)]
    start = smooth([(1.34, -4), (-.8, -4.35), (-2.29, -7.49), (-3, -8.4)])
    island = axis.poly(edge(2) + tip + edge(3)[:1:-1] + start).intersection(outline)
    garden = axis.poly(outer + park[::-1]).intersection(outline)
    east = axis.poly(wall + [(174.6, 26), (-9, 26)]).intersection(outline)
    walks = unary_union([garden, east, island])
    road = outline.difference(walks)
    plan = Plan(outline)
    plan.lay('road', road, 0, axis)
    plan.lay('worn', east, .12, axis)
    plan.lay('panot', garden, .12, axis, turn=.13)
    bands = [axis.poly([(s, t), (s+.48, t), (s+1, t-4), (s+.52, t-4)])
             for s, t in [(37, -15), (51, -13), (77, -10), (112, -5), (126, -4)]]
    plan.lay('rosy', unary_union(bands).intersection(garden), .12, axis)
    spine = axis.shape(LineString([(r[0], (r[2]+r[3])/2) for r in sections] + [(162, 5)]))
    mosaic(plan, axis, island, spine)
    # Keep both rows on the mosaic. The older wall survey places some of
    # its cypresses in the road and paving.plant removes them all here.
    trees, pits, things = [], [], []
    for side, column in [(1, 2), (-1, 3)]:
        def inset(s, distance):
            for a, b in zip(sections, sections[1:]):
                if a[0] <= s <= b[0]:
                    return a[column] + (b[column]-a[column]) * (s-a[0]) / (b[0]-a[0]) + side * distance

        for s in (6.6, 12.2, 18.1, 23.9, 30.2, 36.1, 42.2, 47.9, 54, 59.8, 65.9,
                  92.9, 99, 104.9, 111.5, 118.1, 124.4, 130.6, 136.2, 143.1, 149.2, 155.1):
            if s == 155.1 or (side == 1 and s == 36.1):
                continue
            if side == 1:
                # Leave the benches at the park end clear of the pits.
                s = {104.9: 106.1, 149.2: 148}.get(s, s)
            t = inset(s, .89)
            pit = axis.rect(s-.55, t-.55, s+.55, t+.55)
            assert island.contains(pit)
            pits.append(pit)
            trees.append(dict(k='cypress', at=axis.at(s, t), h=8.9 + (s % 3), low=2.4,
                              w=2.5 + (s % 1), full=1, lean=[0, 0]))
        for s in (3.6, 27, 57, 89, 108, 133.4, 152):
            if side == 1 and s == 152:
                continue
            at = axis.at(s, inset(s, .53))
            assert island.contains(Point(at).buffer(.22))
            things.append(['imperi', *at, 0])
    plan.lay('pit', unary_union(pits), .1, axis)
    plan.edges(walks, road, 'granite', .12, .2)

    marks = Marks()
    marks.zigzag('yellow', 1.8, 10.6, 1.45, 3.45, 2.1)
    marks.text('yellow', 'BUS', 5.1, 2.05, .33, .89, .49, 90)
    marks.line('white', 4, -16.75, 70, -8.13, .09, 2, 3)
    marks.line('white', 83, -7.6, 120, -2.7, .2, .68, .57)
    marks.line('white', 83, -7.6, 83.3, -9.8, .18)
    marks.text('white', 'MOTOS', 84, -8.37, .4, .92, .55, 7.5)
    for t in (-9.3, -6.1):
        oval = affinity.scale(Point(73, t).buffer(1, quad_segs=10), 1.18, .79)
        marks.add('white', oval.difference(oval.buffer(-.1)))
        marks.text('white', '30', 73.48, t+.43, .36, .96, .5, -90, .08)
    marks.zebra(34, 37.4, -15.4, 6, 1.12)
    marks.zebra(151.5, 155, -3.75, 6, 1.1)
    marks.zebra(154, 157.4, 11.1, 5, 1.1)
    marks.line('white', 152.6, 11, 153.4, 16.7, .34)
    # Portal del Roser: stripes across the turning lane and the gate mouth.
    for i in range(5):
        marks.line('white', 166+i*.56, 8.4+i*.86, 168.6+i*.56, 6.7+i*.86, .47)
    marks.line('white', 169, 4.8, 173.5, 7.7, .31)
    marks.text('white', 'STOP', 169.8, 7.65, .53, 1.32, .76, 33, .12)
    for i in range(5):
        marks.line('white', 175+i, 11, 175+i, 14.1, .48)
    marks.lay(plan, axis, road, ['white', 'yellow'])
    # The roads at the two joins are 13 and 14 cm below the old ground.
    # Follow their depths on asphalt and paint only, easing back to 12 cm.
    vales = [[*axis.at(-15, -9), *axis.at(7, -9), 200, 200, .01, .01],
             [*axis.at(154, 3), *axis.at(190, 3), 200, 200, .02, .01]]
    plan.write('public/city/ground/via_imperi.json', axis, [], beside=beside, vales=vales, fine=.8,
               trees=trees, things=things, drop=['lamp'],
               note='Run 1687. Estimated kerbs, fountain return, parking extent and paint offsets. '
                    'Simplified pebble sprays, stone courses and school/park pavement bands. '
                    'Estimated lamp spacing, paired cypress positions, crowns and pit sizes.')


if __name__ == '__main__':
    build()
