"""Run python scripts/ground/jaume_ground.py after Mallorca, Smith and Mar.

Jaume I, north to south. ICGC 5 cm ortho and panoramas 7371093, 7371105,
7371138, 7371154, 7371165, 7371180 and 7360607. The published side arms
of Mallorca and Smith own both junctions. Mar takes over before Lleó.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons


J = Street((-776.7, 27.2), (-916.7, 555.1))
TOP = .12

# Kerbs along the street, including the flare beside the arena.
SECTIONS = [(0, -3.4, 5), (18, -3.2, 4.65), (91, -3.25, 4.3),
            (102.65, -1.97, 5.85), (135.65, -1.73, 5.75), (143, -3.5, 4.55),
            (161, -5.7, 4.4), (179, -6.2, 4.4), (205, -3.25, 4.6),
            (229, -3.35, 4.4), (253, -3.55, 4.2), (312, -3.55, 4.42),
            (365, -3.38, 4.5), (419.28, -3.53, 4.68), (454.28, -3.02, 4.29),
            (487, -3.2, 4.45), (510, -3.15, 4.5), (514.18, -2.846, 3.558),
            (516, -2.846, 3.558)]


def build():
    adjacent = []
    ends = [J.end(4, .5, 1, 0, 8)]
    for name in ('mallorca', 'smith', 'mar'):
        with open(laid_at(name)) as f:
            data = json.load(f)
        adjacent.extend(Polygon(p[0], p[1:]) for p in data['outline'])
        for x, z, dx, dz, half in data['ends']:
            if abs(((x, z) - J.a) @ J.n) < 10:
                ends.append([x, z, -dx, -dz, half])
    roads = [J.poly([(s, l) for s, l, r in SECTIONS] + [(s, r) for s, l, r in reversed(SECTIONS)])]
    # Narrow the last metres to Mar's 11 m mouth. Extend inside its outline
    # so the subtraction below follows the exact oblique edge.
    bounds = [J.poly([(4, -6.3), (510, -6.3), (515, -5.1), (515, 5.3),
                      (510, 7.3), (4, 7.3)]), J.rect(144, -9, 202, 7)]
    # Roig i Raventós, the opening south of the arena, Felip Pedrell,
    # Floresví Garreta, Torres Jordi and Reial.
    arms = [(153, 12, 3.2), (196.8, 12, 3.2), (237, -14, 9), (237, 13, 8),
            (378.4, -15, 5.6), (378.4, 14, 4.6), (491.1, -14, 4.8),
             (491.1, 14, 5)]
    for s, t, half in arms:
        sign = 1 if t > 0 else -1
        bounds.append(J.rect(s - half - 2, 0, s + half + 2, t))
        roads.append(J.rect(s - half, 0, s + half, t + sign))
        ends.append(J.end(s, t, 0, -sign, half + 2))
    free = unary_union(bounds).difference(unary_union(adjacent).buffer(.001)).difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    carriageway = unary_union(roads)
    road = outline.intersection(carriageway)
    walks = outline.difference(carriageway).buffer(-.002).buffer(.002)
    plan = Plan(outline)
    plan.lay('road', outline, 0, J)
    plan.lay('panot', walks, TOP, J)
    plan.edges(walks, road, 'lime', TOP, .22)

    marks, dips = Marks(), []
    for s, low, high in [(217, -3.3, 4.5), (256, -3.55, 4.22), (363, -3.4, 4.5),
                         (393, -3.4, 4.6)]:
        marks.zebra(s - 2.5, s + 2.5, low + .52, 7, 1.04)
        marks.bars([s - 3.4], low, high, .35)
        for t, sign in [(low, -1), (high, 1)]:
            dips.append([*J.at(s, t), *(J.n * sign), 2.5, 1.2, .025])
    for s, t, count in [(150, 4.8, 6), (194, 4.9, 6), (374, -13, 9), (375, 7.8, 8)]:
        marks.bars(range(s, s + count), t, t + 4)
    marks.zigzag('yellow', 158, 174, 2, 2.35, 4.25)
    for t in (-1.25, 2.25):
        marks.line('blue', 19, t, 91, t, .1, 1, .6)
    marks.line('blue', 456, 2.3, 474, 2.3, .1, 1, .6)
    marks.arrow(297, .2, 0)
    marks.arrow(469, 1.1, 0)
    marks.dots(495, -3, 495, 4)
    marks.dots(490, 4.3, 495, 4.3)
    marks.lay(plan, J, road, ['white', 'yellow', 'blue'])
    plan.write('public/city/ground/jaume.json', J, ends, sunk=TOP, dips=dips,
               note='Estimated kerbs behind parked cars, walk tiles and heights, widths of crossings in shade. Green parking markings omitted. Mallorca, Smith and Mar retain their existing surfaces.')


if __name__ == '__main__':
    build()
