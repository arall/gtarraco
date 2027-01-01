"""Pin i Soler. Run python scripts/ground/pin_ground.py after Figueres and Catalunya.
ICGC 5 cm ortho, tiles x=-500,-340 and z=-340,-500,-660. Stations from
Figueres towards Catalunya. The two broad intersections have splayed corners.
"""
import json
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

P = Street((-495.2, -235.7), (-288.4, -550))
TOP = .12
CITY = Path('public/city')


def footprint(data):
    return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in data['outline']])


def build():
    reach = P.poly([(17, -8), (140, -8), (176, -7.5), (243, -8), (283, -7),
                    (359, -7), (359, 7), (284, 6), (243, 6), (176, 6), (140, 9), (17, 9)])
    left = [(17, -5.65), (24, -4.5), (130, -4.1), (139, -3.2), (175, -3.1),
            (238, -3.3), (280, -3), (351, -3.2), (359, -3)]
    right = [(17, 6.35), (24, 5), (129, 5.3), (139, 4.7), (175, 3.8),
             (238, 3.6), (280, 3.4), (349, 3.2), (359, 4.1)]
    roads = [P.poly(left + right[::-1])]
    ends = []
    for s, half, span in [(158, 6, 15), (262, 5, 14)]:
        reach = reach.union(P.rect(s - span - 3, -18, s + span + 3, 18))
        for sign in (-1, 1):
            roads.append(P.poly([(s - span, 0), (s - span, sign * 4),
                                 (s - half, sign * 13), (s - half, sign * 19),
                                 (s + half, sign * 19), (s + half, sign * 13),
                                 (s + span, sign * 4), (s + span, 0)]))
            ends.append(P.end(s, sign * 18, 0, -sign, span + 3))
    for s, sign in [(209, -1), (229, 1)]:
        reach = reach.union(P.rect(s - 5, 0, s + 5, sign * 13))
        roads.append(P.rect(s - 3, 0, s + 3, sign * 14))
        ends.append(P.end(s, sign * 13, 0, -sign, 5))

    # Include surveys already written but not yet listed in pavings.json.
    nearby = {}
    checked = 0
    for path in sorted(CITY.rglob('*.json'), key=lambda p: p.stem):
        if path.stem == 'pin':
            continue
        data = json.loads(path.read_bytes())
        if not isinstance(data, dict) or not data.get('outline') or 'areas' not in data:
            continue
        checked += 1
        ground = footprint(data)
        if ground.distance(reach) < 5:
            nearby[path.stem] = ground
    done = unary_union(list(nearby.values()))
    walls = houses().intersection(reach.buffer(3)).buffer(-.7)
    free = reach.difference(walls).difference(done.buffer(.001))
    outline = max(polygons(free), key=lambda p: p.area)
    road = outline.intersection(unary_union(roads))
    walks = outline.difference(road)
    plan = Plan(outline)
    plan.lay('panot', walks, TOP, P)
    plan.lay('road', road, 0, P)
    plan.edges(walks, road, 'lime', TOP, .22)
    m, dips = Marks(), []
    for s, lo, hi in [(139.5, -3.2, 4.7), (176, -3.1, 3.8), (244, -3.2, 3.6),
                      (280, -3, 3.4), (354, -3.1, 3.7)]:
        m.zebra(s - 2, s + 2, lo + .48, round(hi - lo), .97)
        for t, back in [(lo, -1), (hi, 1)]:
            dips.append([*P.at(s, t), *(P.n * back), 2, 1.4, .02])
    m.line('white', 150.7, -4.3, 164.5, -4.3, .28)
    m.text('white', 'STOP', 159.75, -6.7, .6, 1.05, .95, 180, .13)
    m.line('white', 171.7, -3.1, 171.7, 3.8, .26)
    m.line('white', 189, 1.6, 224, 1.4, .12, 1.2, 1.7)
    m.lay(plan, P, road, ['white'])

    for name in ('figueres', 'catalunya'):
        seam = outline.boundary.intersection(nearby[name].boundary.buffer(.002)).length
        print(name, 'join', round(seam, 2))
        assert seam > 9
    output = CITY / 'ground/pin.json'
    plan.write(str(output), P, ends, beside=[done.intersection(outline.buffer(5))], sunk=TOP, dips=dips,
               note='ICGC ortho. Estimated tile type and height, kerbs under trees and cars, shaded crossings and side street widths.')
    written = json.loads(output.read_bytes())
    shape = footprint(written)
    assert shape.is_valid and shape.disjoint(done)
    for layer in ('areas', 'plain'):
        assert all(Polygon(a['p'][0], a['p'][1:]).is_valid for a in written[layer])
    print(checked, 'surveys; nearby:', sorted(nearby), 'area', round(shape.area, 2))


if __name__ == '__main__':
    build()
