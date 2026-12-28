"""Camí de la Cuixa. Run python3 scripts/ground/cuixa_ground.py from the project root.
ICGC orto-local 10 cm, x=590..1130 z=-330..-210. Panoramas 7367590,
7367601, 7342857, 7367628, 7342866, 7348624, 7389635. Eastbound chainage.
"""
import json
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Polygon

from ground_plan import Marks, Plan, Street, houses, polygons

axis = LineString([(611.1, -262.3), (620.5, -267), (666.1, -299.3), (681.6, -306.4),
                   (754.5, -292.5), (790.1, -285), (825.5, -276.6), (880.1, -261.4),
                   (949.1, -235.6), (973.1, -235.4), (994.9, -243.5), (1025.9, -256),
                   (1062.4, -276.5), (1098.9, -294.7)])
L = axis.length
TOP = .12

# Station, back of left walk, two kerbs, back of right walk. From s=210
# the white wall follows the road directly for most of the south side.
sections = np.array([
    (0, -7, -4.5, 5, 7), (15, -8, -2.7, 5.2, 7), (65, -8, -2.6, 5.1, 7),
    (82, -7, -4, 3.1, 6), (95, -6.5, -3.2, 3.5, 5.4), (160, -6, -3, 3.2, 5.2),
    (184, -6, -3, 3.3, 5.2), (204, -3.6, -1.7, 3.5, 4), (232, -2.5, -.65, 4, 4.4),
    (265, -2.2, -.15, 4.45, 4.8), (284, -1.8, .45, 4.6, 5), (320, -3, -1, 4, 4.3),
    (349, -4.1, -2, 3.1, 3.5), (360, -4.4, -2, 4.6, 5), (370, -5, -2.5, 3.4, 3.8),
    (385, -6.6, -3.7, 2.85, 3.2), (410, -6.6, -3.5, 3, 3.4),
    (460, -5.2, -2.5, 3.55, 4), (492, -5.7, -2.6, 3.45, 4),
    (514, -6, -3.3, 3.4, 4.4), (L, -7, -4.6, 3.6, 5.2)])


def point(s):
    return axis.interpolate(max(0, min(s, L))).coords[0]


def frame(s):
    origin = np.array(point(s))
    return Street(origin, origin + np.subtract(point(s + 6), point(s - 6)))


def edge(s, i):
    return np.interp(s, sections[:, 0], sections[:, i])


def path(i, start=0, end=L, shift=0):
    samples = sorted({start, end, *(s for s in sections[:, 0] if start < s < end),
                      *np.arange(start, end, 3)})
    return [frame(s).at(0, edge(s, i) + shift) for s in samples]


def band(a, b, start=0, end=L):
    return Polygon(path(a, start, end) + path(b, start, end)[::-1]).buffer(0)


built = houses()
outline = max(polygons(band(1, 4).difference(built.buffer(-.5))), key=lambda p: p.area)
assert outline.is_valid and outline.buffer(.01).covers(axis)
# Include new surveys even before they are registered in pavings.json.
city = Path('public/city')
checked = 0
for file in sorted(city.rglob('*.json'), key=lambda p: p.stem):
    if file.stem == 'cuixa':
        continue
    with file.open('rb') as src:
        if b'"outline"' not in src.read(65536):
            continue
        src.seek(0)
        data = json.load(src)
    if isinstance(data, dict) and 'outline' in data:
        checked += 1
        for p in data['outline']:
            assert outline.disjoint(Polygon(p[0], p[1:]).buffer(0)), file
print('Checked neighbouring surveys:', checked)

road = band(2, 3).intersection(outline).difference(built)
plan = Plan(outline)
plan.lay('plate', outline, TOP, frame(40))
plan.lay('panot', band(1, 2, 85, 193), TOP, frame(142))
plan.lay('slab', band(1, 2, 380, L), TOP, frame(442))
plan.lay('road', road, 0, frame(0))
plan.edges(outline.difference(road), road, 'lime', TOP, .21)

dips = []
for s in (16.4, 83.3, 513.3):
    a, b = edge(s, 2), edge(s, 3)
    f = frame(s)
    m = Marks()
    m.zebra(-1.75, 1.75, a + .52, round(b-a))
    m.line('white', 3.5, a + .2, 3.5, (a+b)/2, .28)
    m.lay(plan, f, road, ['white'])
    for t, sign in ((a, -1), (b, 1)):
        dips.append([*f.at(0, t), *(f.n * sign), 2, 1.45, .02])

for s, end, side, offset, colour in [(2, 13, 2, 3.5, 'white'), (20, 77, 2, 3.35, 'white'),
                                      (90, 182, 2, 3.1, 'white'), (105, 181, 3, -.25, 'yellow'),
                                      (382, 503, 3, -1.15, 'white')]:
    line = LineString(path(side, s, end, offset))
    plan.lay(colour, line.buffer(.055).intersection(road), 0, frame(s))
for s in (26, 42, 57, 64, 69):
    t = edge(s, 3) - .7
    plan.lay('white', frame(s).rect(-.09, t-.16, .09, t+.16).intersection(road), 0, frame(s))
m = Marks()
m.add('white', Polygon([(-1.25, -2.8), (-1.25, -1.15), (1.3, -2)]).boundary.buffer(.08))
m.lay(plan, frame(7.7), road, ['white'])
m = Marks()
m.arrow(0, 1.6, 0)
m.arrow(5, -1.55, 180)
m.lay(plan, frame(145), road, ['white'])

ends = [frame(0).end(0, 0, 1, 0, 8), frame(L).end(0, 0, -1, 0, 8)]
plan.write(city / 'ground/cuixa.json', frame(0), ends, sunk=TOP, dips=dips,
           note='Kerb heights, slab sizes and edges under parked cars and foliage estimated.')
