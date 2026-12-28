"""Run python scripts/ground/figueres_ground.py after Roma, Imperial, Rovira, Rambla Vella and Cristina.

Estanislau Figueres, west to east. ICGC 5 cm ortho, with ground projections
of 7344463, 7344452, 7400156, 7344149, 7344137, 7396711, 7344424 and
7344131 for the kerbs in shade and the parking strip east of Pau Casals.
"""
import json
import sys

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring, unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons, rings


F = Street((-700, -300), (-140, -123))
CLARET = Street((-536.4, -248.6), (-710.3, -571.3))


def surveyed_outline(name, fresh):
    """Use --keep-outline on both scripts to retain previously surveyed house lines."""
    if '--keep-outline' not in sys.argv:
        return fresh
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])


TOP = .12
SECTIONS = [(5, -5, 2.1), (16, -4.1, 2.1), (50, -3.55, 2.15),
            (141, -3.4, 2.38), (193, -3.3, 2.43), (235, -3.25, 2.6),
            (325, -3.2, 2.75), (371, -3.15, 2.85), (425, -3, 2.95),
            (461, -4.45, 4.25), (487, -4.55, 4.3), (526, -4.7, 4.6),
            (571, -5.3, 4.45), (590, -5.65, 4.25)]


def match_granite(data, kerb, granite):
    # Cristina starts at full terrain height. Figueres is already sunk.
    # Each run has one height; split on straights so bends retain their mitres.
    line = LineString(kerb['p'])
    cuts = [0, .23, .48, .70, .97, 1.21, 1.43, 1.70, 1.94,
            2.14, 2.37, 2.62, 2.84, 3.09, 3.35, line.length]
    runs = []
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        points = [[round(x, 4), round(z, 4)] for x, z in substring(line, a, b).coords]
        h = round(data['sunk'] + granite['h'] * (1 - i / (len(cuts) - 2)), 3)
        runs.append(dict(kerb, h=h, p=points))
    runs[0].update(k=granite['k'], w=granite['w'])
    index = data['kerbs'].index(kerb)
    data['kerbs'][index:index + 1] = runs


def join_cristina(data):
    """Keep the surveyed house line and replace only the west return."""
    with open('public/city/ground/cristina.json') as f:
        neighbour = json.load(f)
    C = Street(neighbour['axis'][:2], neighbour['axis'][2:])
    granite = next(k for k in neighbour['kerbs'] if Point(k['p'][-1]).distance(Point(C.at(0, -4.7))) < .05)
    tip = granite['p'][-1]
    side = Street(tip, granite['p'][-2])
    # Cristina fades in over the first 2.6 m. Leave a backing there, up
    # to the inner face of its granite, but no second kerb beneath it.
    fade = neighbour['blend'] - .6
    def shape(p):
        return Polygon(p[0], p[1:]).buffer(0)

    west = C.rect(fade, -8, 21, -4.5)
    cut = unary_union([shape(p) for p in neighbour['outline']]) & west
    for key in ('outline', 'clear'):
        data[key] = [r for p in data[key] for r in
                     ([rings(g) for g in polygons(shape(p) - cut)] if shape(p).intersects(cut) else [p])]

    kerb = next(k for k in data['kerbs'] if LineString(k['p']).distance(Point(-272.27, -176.05)) < .1)
    pts = kerb['p']
    i = next(i for i, v in enumerate(pts) if Point(v).distance(Point(-287.66, -173.09)) < .1)
    turn = [tip, side.at(-.35, 0), (-280.68, -169.19), (-281.27, -169.10),
            (-281.94, -169.18), (-282.61, -169.48), (-283.35, -170.03),
            (-284.57, -171.34), (-285.61, -172.18), (-286.58, -172.71)]
    kerb['p'] = [[round(float(v), 3) for v in q] for q in turn] + pts[i:]
    edge = LineString(kerb['p'][:len(turn) + 1])
    stone = edge.buffer(kerb['w'], single_sided=True, join_style='mitre')
    # Continue the inner edge under the fading slabs. Keep the centre of
    # the junction and all the paint on the opposite side unchanged.
    backing = side.rect(0, -granite['w'], fade + .1, 0)
    apron = side.rect(0, 0, fade + .1, .2)
    walk = Polygon([*turn, pts[i], (-283, -172.9), (-279.6, -172.9),
                    side.at(3.2, -1.6), side.at(3.2, 0)])
    assert walk.is_valid
    for key in ('areas', 'plain'):
        updated = []
        for area in data[key]:
            p = shape(area['p'])
            if area['k'] == 'panot' and p.contains(Point(-281.5, -172)):
                p = (p | walk) - cut - backing - stone
            elif area['k'] == 'road' and p.contains(Point(-280, -169)):
                p = (p | apron) - cut - walk - backing - stone
            else:
                updated.append(area)
                continue
            updated.extend(dict(area, p=rings(q)) for q in polygons(p) if q.area > .05)
        data[key] = updated
    match_granite(data, kerb, granite)


def build():
    neighbours, ends = [], []
    for name in ('roma', 'imperial', 'rovira', 'rambla_vella'):
        with open(laid_at(name)) as f:
            data = json.load(f)
        neighbours.extend(Polygon(p[0], p[1:]).buffer(0) for p in data['outline'])
        for x, z, dx, dz, half in data['ends']:
            delta = (x, z) - F.a
            if 0 < delta @ F.d < 590 and abs(delta @ F.n) < 10:
                ends.append([x, z, -dx, -dz, half])
    bounds = [F.rect(7, -6.8, 449, 5.95), F.rect(440, -8.3, 589, 7.5)]
    roads = [F.poly([(s, l) for s, l, r in SECTIONS] + [(s, r) for s, l, r in reversed(SECTIONS)])]
    # Claret, Pin i Soler / Cabestany, Reina Maria Cristina / Pau Casals,
    # and Josepa Massanés. The flared corners follow the visible chamfers.
    for a, b, half in [((171.5, 0), (157, -14.5), 5.5),
                       ((214.7, 0), (220, -18), 6), ((214.7, 0), (209, 18), 6),
                       ((443.8, 0), (455, -16), 5), ((443.8, 0), (432, 17), 5),
                       ((525.5, -2), (525.4, -15), 3.3)]:
        axis = Street(F.at(*a), F.at(*b))
        bounds.append(axis.rect(0, -half - 2, axis.len, half + 2))
        roads.append(axis.rect(-1, -half, axis.len + 2, half))
        if b not in ((157, -14.5), (220, -18)):
            ends.append(axis.end(axis.len, 0, -1, 0, half + 2))
    for s, span in [(214.7, 17), (443.8, 12)]:
        bounds.append(F.rect(s - span - 2, -11, s + span + 2, 11))
        roads.append(F.poly([(s - span, -3), (s + 1, -11), (s + span, -3),
                             (s + span, 3), (s - 2, 11), (s - span, 3)]))
    free = unary_union(bounds).difference(unary_union(neighbours).buffer(.001))
    free = free.difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    if '--keep-outline' in sys.argv:
        with open('public/city/ground/figueres.json') as f:
            previous = json.load(f)
        outline = surveyed_outline('figueres', outline)
    carriageway = unary_union(roads)
    # The west kerb turns around the short chamfer at Reina Maria Cristina.
    # Keep both the junction flare and the through lane off the shop fronts.
    corner = F.poly([(430, -3.28), (438.5, -3.15), (439.4, -3.28),
                     (440.35, -3.64), (441.35, -4.21), (442.14, -4.89),
                     (442.78, -5.72), (445.2, -10.72), (445, -12), (430, -12)])
    carriageway = carriageway.difference(corner)
    road = outline.intersection(carriageway)
    walks = outline.difference(carriageway).buffer(-.003).buffer(.003)
    plan = Plan(outline)
    plan.lay('road', outline, 0, F)
    plan.lay('panot', walks, TOP, F)
    plan.edges(walks, road, 'lime', TOP, .21)

    # The oblique crossing surveyed from Claret falls inside this junction.
    crossing = Marks()
    for i in range(13):
        crossing.line('white', 15-i*.96, -8.7+i, 18-i*.96, -6.7+i, .48)
    crossing.lay(plan, CLARET, road, ['white'])

    paint = Marks()
    for a, b, t in [(24, 152, -.6), (176, 195, -.4), (239, 329, -.3), (367, 430, -.05)]:
        paint.line('white', a, t, b, t, .1, 2, 4)
    paint.line('white', 459, -1, 581, -1.35, .12)
    paint.bars(range(153, 170), -8, -4)
    paint.dots(195, 2.2, 200, -3.1)
    paint.dots(233, 2.4, 236, -3.2)
    paint.dots(437, 2.8, 453, 8.3)
    paint.dots(459, -4.5, 456, 4.3)
    paint.dots(582, -5.3, 581, 4.4)
    for s in (140, 269, 399):
        for t in (-1.78, 1.15):
            paint.arrow(s, t, 180)
    paint.arrow(565, -2.95, 180)
    paint.arrow(563, .45, 0)
    paint.zigzag('yellow', 477, 488, 2, 1.55, 4.15)
    paint.line('blue', 528, 2.3, 563, 2.3, .1, 1, .6)
    paint.lay(plan, F, road, ['white', 'yellow', 'blue'])
    plan.iron('drain', F, [(270, -2.88, .75, .32), (270, 2.31, .75, .32)], 0)
    # Lower the last metres of asphalt to Claret's 13 cm at the shared edge.
    mouth = Street(F.at(171.5, 0), F.at(157, -14.5))
    vale = [*mouth.at(mouth.len, -8.5), *mouth.at(mouth.len, 8.5), 4, 4, .01, .05]
    plan.write('public/city/ground/figueres.json', F, ends, sunk=TOP, vales=[vale],
               note='Estimated kerbs through deep shade, walk pattern and heights, corner radii and lane paint under cars. Existing paving retained at Imperial, Rovira and Rambla Vella.')
    with open('public/city/ground/figueres.json') as f:
        data = json.load(f)
    if '--keep-outline' in sys.argv:
        # The existing contour already has Cristina's cut and matched kerbs.
        # Retain those and replace only the paint and asphalt at Claret.
        mask = CLARET.shape(unary_union(crossing.paint['white']))
        output = []
        for a in previous['areas']:
            shape = Polygon(a['p'][0], a['p'][1:]).buffer(0)
            if a['k'] != 'road' or (shape & mask).area < .001:
                output.append(a)
                continue
            output.extend(dict(a, p=rings(p)) for p in polygons(shape - mask))
            output.extend(dict(a, k='white', p=rings(p)) for p in polygons(shape & mask))
        previous['areas'] = output
        previous.update(ends=ends, vales=[vale], clear=data['clear'])
        data = previous
    else:
        join_cristina(data)
    with open('public/city/ground/figueres.json', 'w') as f:
        json.dump(data, f, separators=(',', ':'))


if __name__ == '__main__':
    build()
