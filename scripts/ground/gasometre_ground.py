"""Run python scripts/ground/gasometre_ground.py after prim_ground and soler_ground.

Gasòmetre from Prim to the mouth of Lleida. Projected panoramas of the
1437581262.30–1437581334.68 run: the two zebras at Fortuny, the rose
border, and the change in alignment beyond Soler. The two crossings at
Soler itself fall inside the older survey. Keep its three-way junction
with the new paving clipped to the published outline.
"""
import json
import sys

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, cleared, houses, laid_at, polygons, rings


G = Street((-319.6, 325.1), (-481.8, 249.4))
TOP = .12

# The old footprint 253328393_47 left a notch between the two shopfronts.
# Carry the tiles just behind the corner of c3130107CF5533A (-371.64, 307.10).
SHOP_CORNER = Polygon([(-374.3, 304.5), (-374.65, 306.3), (-371.64, 307.66),
                       (-370.8, 306.85), (-370.65, 305.6)])


def build():
    neighbours = []
    for name in ('prim', 'soler', 'prim_sud', 'unio'):
        with open(laid_at(name)) as f:
            neighbours.extend(Polygon(p[0], p[1:]) for p in json.load(f)['outline'])
    done = unary_union(neighbours)
    bounds = unary_union([G.rect(31, -6.8, 171, 7.5), G.rect(72, 4, 82, 12),
                          G.rect(190, -8.7, 279, 4.7)])
    built = houses().buffer(-.7, join_style='mitre').difference(SHOP_CORNER)
    ends = [G.end(279, -2, -1, 0, 7)]
    fortuny = G.rect(72, 11.8, 82, 12.2).difference(built)
    beside = [done.intersection(G.rect(30, -4, 39, 3.5)), fortuny]
    if '--keep-outline' in sys.argv:
        # Update the seam without importing unrelated parcel changes.
        path = laid_at('gasometre')
        with open(path) as source:
            data = json.load(source)
        outline = unary_union([Polygon(p[0], p[1:]) for p in data['outline']])
        mask = cleared(unary_union([outline.buffer(.02), *beside]), ends)
        data['ends'] = [[round(float(v), 4) for v in e] for e in ends]
        data['clear'] = [rings(p) for p in polygons(mask)]
        with open(path, 'w') as target:
            json.dump(data, target, separators=(',', ':'))
        return
    free = bounds.difference(done.buffer(.001)).difference(built)
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    plan = Plan(outline)

    # Ends measured at the kerbs of the neighbouring surveys. The north
    # kerb turns into Fortuny, with a zebra just past the corners.
    south = [(30, -2.1), (35, -2.1), (68, -2.34), (93, -2.48),
             (137, -2.87), (161, -3.1), (168.4, -2.55), (192.7, -3.43),
             (201, -4), (232, -4.6), (259, -4.82), (279, -4.72)]
    north = [(30, 3.06), (37.2, 3.06), (58, 3.32), (72.6, 3.2),
             (74.1, 3.48), (74.85, 4.15), (75, 4.85), (74.1, 13),
             (79.3, 13), (80.1, 4.8), (80.5, 3.9), (81.3, 3.3),
             (82.3, 3.13), (110, 2.9), (158, 2.14), (167.73, 3.23),
             (192, 2.34), (199, 1.65), (225, .95), (248, .9),
             (274, .93), (279, 1.54)]
    carriageway = G.poly([*south, *reversed(north)])
    road = outline.intersection(carriageway)
    side = outline.difference(carriageway).buffer(-.002).buffer(.002)
    plan.lay('road', road, 0, G)
    plan.lay('flower', side, TOP, G)
    plan.lay('rosy', side.intersection(carriageway.buffer(.77)), TOP, G)
    plan.edges(side, road, 'lime', TOP, .21)

    marks = Marks()
    dips = []
    for s, low, high in [(69.4, -2.35, 3.23), (85.6, -2.44, 3.1)]:
        marks.zebra(s - 2, s + 2, low + .67, 5)
        marks.bars([s - 2.85], low, high, .32)
        for t, sign in [(low, -1), (high, 1)]:
            dips.append([*G.at(s, t), *(G.n * sign), 1.95, 1.2, .025])
    marks.bars([75.4, 76.4, 77.4, 78.4, 79.4], 5.2, 8.6)
    for s, sign in [(74.8, -1), (79.9, 1)]:
        dips.append([*G.at(s, 6.9), *(G.d * sign), 1.65, 1.2, .025])
    marks.arrow(47, -.16, 0)
    marks.arrow(161, -1.32, 0)
    marks.line('blue', 38, 1.32, 56, 1.43, .1, 1, .6)
    marks.line('blue', 90, 1.18, 117, .93, .1, 1, .6)
    marks.zigzag('yellow', 119, 131, 2, .95, 2.62)
    marks.zigzag('yellow', 248, 262, 2.25, -1, .7)
    marks.dots(273.1, -4.2, 273.1, .1)
    marks.bars([271.9], -4.4, -.9, .35)
    marks.lay(plan, G, road, ['white', 'yellow', 'blue'])

    # The kerbs in Prim extend several metres past its fade. Soler fades
    # right at each cut, so mirror those fades to keep terrain underneath.
    # Beyond the west fade, replace only the aerial crown at the salon door.
    salon = dict(k='elm', at=[-589.85, 212.4], h=8.5, low=3.3, w=3.5,
                 full=.8, lean=[-.2, -.3])
    plan.write('public/city/ground/gasometre.json', G, ends, sunk=TOP, dips=dips,
               bare=[[[-589, 214], [-588, 214], [-588, 215], [-589, 215]]], trees=[salon],
               beside=beside,
               note='Estimated kerb heights, drops, border width and parking lines obscured by vehicles. Soler retains its existing road surface and fades. Tree position, species and crown at c2930409CF5523B_2 estimated from street photos.')


if __name__ == '__main__':
    build()
