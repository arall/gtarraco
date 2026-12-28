"""Mar and Lleo, from the port to Placa dels Carros, in the Reial frame.
Run after carros_ground.py and martell_ground.py. ICGC 10 cm orthophotos,
checked against car panoramas. Estimated: parking margins under cars,
kerb height and paving in the shade of the warehouses.
"""
import json

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at, polygons
from prim_sud_levels import at

R = Street((-376.3, 639.3), (-276.3, 664.8))
TOP = .14


def survey(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])


def strip(rows):
    return R.poly([(s, a) for s, a, b in rows] + [(s, b) for s, a, b in reversed(rows)])


# s at Lleo, drift southwards, road half width, extent north, survey half width.
links = [(-544.5, 0, 3.2, 20, 5.7), (-423.6, .015, 2.45, 20, 4.1),
         (-316.1, 0, 2.45, 20, 4.3), (-231.7, -.015, 2.54, 20, 4.6),
         (-163.7, -.19, 2.65, 20, 5.5), (-93.4, -.17, 2.55, 20, 5.3)]
reach = [R.rect(-545, 25.6, -60.9, 36.9), R.rect(-544, 60, -60.9, 70.7),
         R.rect(-616, 59.9, -543, 69.5), R.rect(-144, 68, -60.9, 80.4)]
streets, ends, lanes = [], [], []
for s, drift, half, north, width in links:
    st = Street(R.at(s, 32.6), R.at(s+drift, 33.6))
    streets.append(st)
    reach.append(st.rect(north-32.6, -width, 34, width))
    lanes.append(st.rect(north-33.6, -half, 33.5, half))
    if s == -544.5:  # Jaume still fades; the four middle links meet Reial directly.
        ends.append(st.end(north-32.6, 0, 1, 0, width))

# Port: interpolate the missing 4.50 m between the two surveyed kerb pairs.
port = Street(R.at(-87.65, 0), R.at(-87.82, 1))
def bridge(a, b, c, d):
    return Polygon([port.at(16, a), port.at(16, b),
                    streets[-1].at(-12.59, d), streets[-1].at(-12.59, c)])

reach.append(bridge(-5.3, 5.3, -5.3, 5.3))
lanes.append(bridge(-2.8, 2.45, -2.55, 2.55))
# Match the existing fade until the Reial side retires its Port end.
with open('public/city/ground/reial.json') as f:
    if any(Point(e[:2]).distance(Point(port.at(16, 0))) < .01 for e in json.load(f)['ends']):
        ends.append(port.end(16, 0, 1, 0, 5.3))
neighbours = unary_union([survey(n) for n in ('carros', 'martell', 'reial', 'moll')])
# Allow for millimetre rounding in the JSON at both existing seams.
reach = unary_union(reach).difference(neighbours.buffer(.0015, join_style='mitre'))
free = max(polygons(reach.difference(houses())), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
assert outline.is_valid and outline.disjoint(neighbours)
plan = Plan(outline)

lleo = [(-546, 30.1, 33.8), (-425, 30.3, 34.2), (-320, 30.45, 34.38),
        (-230, 30.8, 34.5), (-160, 30.86, 34.6), (-61, 31.05, 34.8), (-60, 31.05, 34.8)]
mar = [(-618, 63.4, 67.7), (-605.7, 63.36, 67.75), (-568, 62.4, 67.45),
       (-544, 62.6, 68.15), (-422, 62.98, 68.7), (-319, 63.25, 68.9),
       (-230, 63.54, 69.39), (-150, 63.7, 69.68), (-61, 63.85, 69.85), (-60, 63.85, 69.85)]
lanes.extend([strip(lleo), strip(mar)])
road = outline.intersection(set_precision(unary_union(lanes).buffer(.64).buffer(-.64), .001))
assert road.contains(LineString([port.at(16.01, 0), streets[-1].at(0, 0)]))
side = outline.difference(road)
plan.lay('road', outline, 0, R)
plan.lay('panot', side, TOP, R)
plan.lay('concrete', side.intersection(R.rect(-145, 70, -61, 80.4)), TOP, R)
plan.edges(side, road, 'lime', TOP, .23)
dips = []


def crossing(st, s, length, left, right, count):
    marks = Marks()
    step = (right-left)/count
    marks.zebra(s-length/2, s+length/2, left+step/2, count, step)
    marks.lay(plan, st, road, ['white'])
    for sign, t in [(-1, left), (1, right)]:
        dips.append([*st.at(s, t), *(sign*st.n), length/2-.42, 1.36, .025])


for st, (_, drift, half, _, _) in zip(streets, links):
    for s in (-4.65, 28.1):
        crossing(st, s, 3.84, -half, half, round(2*half))
for i in [1, 3, 5]:
    crossing(streets[i], 4.36, 3.45, -links[i][2], links[i][2], 5)
for s in (-426.4, -418.9, -319.2, -311.2, -234.1, -227, -168.1, -159.4, -97.3, -88.6):
    lo, hi = [np.interp(s, np.array(lleo)[:, 0], np.array(lleo)[:, i]) for i in [1, 2]]
    crossing(R, s, 2.75, lo, hi, 4)
for s in (-417.1, -309.6, -224.8, -105.1):
    lo, hi = [np.interp(s, np.array(mar)[:, 0], np.array(mar)[:, i]) for i in [1, 2]]
    crossing(R, s, 3.5, lo, hi, 6)
paint = Marks()
paint.zigzag('yellow', -444.5, -438.7, 1.15, 30.45, 32.07)
paint.line('yellow', -191, 68.98, -169, 69.1, .14)
paint.line('yellow', -128, 69.25, -108, 69.37, .13)
paint.text('white', 'MOTOS', -309, 33.87, .4, .94, 1.36)
for start, stop, t in [(-533, -427, 66.15), (-409, -322, 66.55), (-304, -238, 66.92),
                       (-217, -178, 67.17), (-160, -110, 67.31), (-96, -63, 67.47)]:
    for s in np.arange(start, stop, 4.85):
        paint.line('white', s, t-.17, s, t+.24, .12)
paint.lay(plan, R, road, ['white', 'yellow'])
plan.iron('drain', R, [(-550.8, 62.78, .65, .25)], 0)
plan.iron('cover', R, [(-114, 29.99, .44), (-250.4, 62.89, .41)], TOP)

grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
for start, t in [(-544, 32.4), (-605, 65.2)]:
    run = [R.at(s, t) for s in range(start, -61)]
    assert road.contains(LineString(run))
    levels = [at(grid, *p)/100 for p in run]
    print(start, 'levels', round(min(levels), 2), round(max(levels), 2))
tips = [Point(p) for kerb in plan.kerbs for p in (kerb['p'][0], kerb['p'][-1])]
errors = [min(q.distance(Point(R.at(-61, t))) for q in tips) for t in (31.05, 34.8, 63.85, 69.85)]
print('Carros joints, mm', [round(d*1000) for d in errors])
assert max(errors) < .02
print('area', round(outline.area, 1), 'ends', len(ends))
plan.write('public/city/ground/mar.json', R, ends, beside=[neighbours.intersection(outline.buffer(2))],
           sunk=.12, fine=.55, grain=1, dips=dips)
