"""Johann Sebastian Bach. Run after Mozart and Torroja, before Beethoven.
ICGC 10 cm orthophotos x=560..1040, z=-540..-280. Panoramas 7367246,
7367260, 7367266, 7342744, 7367549, 7367562, 7367571 and 7342848.
"""
import json
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

axis = LineString([(993.1, -521.6), (876.1, -463.6), (775.7, -410.5), (760.5, -402.9),
                   (729.5, -388.8), (719.1, -386.3), (705.4, -383.9), (672.3, -378.8),
                   (658.6, -375.3), (654.8, -373.3), (649.2, -370.2), (637.4, -358.9),
                   (621.6, -336.2), (615.9, -324.2), (607.6, -314.2), (599.5, -308.2),
                   (587.4, -300.7)])
L = axis.length
TOP = .12


def point(s):
    return axis.interpolate(min(L, max(0, s))).coords[0]


def frame(s):
    p = np.array(point(s))
    return Street(p, p + np.subtract(point(s+6), point(s-6)))


# Chainage from Mozart, kerbs, backs of pavements. The southern parking
# strip runs out at the bend before the stop line.
rows = np.array([(16, -4.4, 3.45, -7.5, 5.05), (80, -4.3, 3.6, -6.5, 5.5),
                 (104, -4.6, 3.5, -6.7, 7), (150, -4.6, 3.9, -6.7, 6.6),
                 (235, -4.1, 4.3, -6.2, 6.5), (254, -3.4, 4.3, -5.7, 6.5),
                 (271, -4.3, 4.3, -6.6, 6.5), (323, -4.1, 4.5, -6.4, 6.4),
                 (365, -4.2, 4.1, -6.8, 6), (405, -4.4, 3.9, -6.5, 6.1),
                 (431, -4.1, 3.6, -6.2, 5.4), (445, -3.3, 3, -5.2, 5),
                 (L, -2.7, 3.1, -5, 5.3)])


def edge(s, i):
    return np.interp(s, rows[:, 0], rows[:, i])


def strip(i, j):
    stations = sorted({*rows[:, 0], *np.arange(16, L, 3)})
    return Polygon([frame(s).at(0, edge(s, k)) for k, seq in
                    [(i, stations), (j, stations[::-1])] for s in seq]).buffer(0)


city = Path('public/city')
others = {}
for file in sorted(city.rglob('*.json'), key=lambda p: p.stem):
    if file.stem == 'bach':
        continue
    with file.open('rb') as src:
        if b'"outline"' not in src.read(65536):
            continue
        src.seek(0)
        rings = json.load(src)['outline']
    others[file.stem] = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in rings])
old = others['mozart'].union(others['torroja'])
cross = frame(92).rect(-6, -10, 6, 10)
fork = frame(260).poly([(-8, -4), (-3, -12), (5, -12), (10, -3), (0, 0)])
reach = unary_union([strip(3, 4), cross.buffer(1.4), fork.buffer(1.4)])
built = houses()
outline = max(polygons(reach.difference(built.buffer(-.55)).difference(old)), key=lambda p: p.area)
assert outline.is_valid and outline.union(old).buffer(.01).covers(axis)
for name, other in others.items():
    assert outline.intersection(other).area < .0001, name
print('Checked', len(others), 'surveys;', round(outline.area, 1), 'm2')
mouth = Polygon([(596.537, -309.955), (586.395, -303.721),
                 (589.457, -298.780), (599.871, -304.931)])
road = unary_union([strip(1, 2), cross, fork, mouth]).difference(built).intersection(outline)
walk = outline.difference(road)
plan = Plan(outline)
plan.lay('plate', walk, TOP, frame(145))
plan.lay('panot', walk.intersection(frame(320).rect(-60, -11, 65, 11)), TOP, frame(320))
plan.lay('road', road, 0, frame(0))
plan.edges(walk, road, 'lime', TOP, .23)
# The two short returns border Torroja's panot, outside Bach's walk.
for segment in outline.boundary.intersection(others['torroja'].boundary).geoms:
    if 2 < segment.length < 2.3 and mouth.buffer(.003).covers(segment):
        plan.game_kerb('lime', segment, others['torroja'], TOP, .23)

dips = []
for s in (83, 102, 241.5, 273.8, 465.5):
    a, b = edge(s, 1), edge(s, 2)
    f = frame(s)
    m = Marks()
    m.zebra(-1.85, 1.85, a+.5, round(b-a))
    m.line('white', -3, 0, -3, b-.1, .32)
    m.lay(plan, f, road, ['white'])
    for t, sign in ((a, -1), (b, 1)):
        dips.append([*f.at(0, t), *(f.n * sign), 2.1, 1.45, .02])

for start, stop in [(22, 72), (112, 230), (282, 412)]:
    for s in range(start, stop, 4):
        f = frame(s)
        for i, shift in [(1, 2), (2, -2)]:
            t = edge(s, i) + shift
            plan.lay('yellow', f.rect(0, t-.05, 1.45, t+.05).intersection(road), 0, f)
m = Marks()
m.arrow(0, .9, 0)
m.lay(plan, frame(75), road, ['white'])
m = Marks()
m.line('white', 0, -1.6, 16, -.55, .16)
for x in range(1, 16, 2):
    m.line('white', x, -3, x+.85, -1.7+x*.065, .32)
m.text('white', 'STOP', 15, .12, .48, 1.35, .63, 90)
m.arrow(7.7, 1.05, 0)
m.lay(plan, frame(445), road, ['white'])
ends = [frame(260).end(1, -12, 0, 1, 6)]
# Lower the last few metres to Torroja's road and pavement levels.
f = frame(L)
for offset in np.arange(3.8, 7.1, .6):
    dips.append([*f.at(-offset, 0), *-f.d, 6, 7, 0])
vales = [[*f.at(-4.2, -9), *f.at(-4.2, 9), 10, 10, .12, .05]]
beside = old.union(others.get('beethoven', Polygon())).intersection(outline.buffer(3))
plan.write(city / 'ground/bach.json', frame(0), ends, beside=[beside],
           sunk=0, dips=dips, vales=vales, fine=.5,
           note='Kerb heights, tile units, grade into Torroja and parking stripes under cars estimated.')
