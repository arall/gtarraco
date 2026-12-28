"""Reial and Anselm Clave from Rebolledo to the bend by the railway.

Run after cartagena_ground.py, with Jaume and Mar for the extensions.
Remove the southern Apodaca end in the
combined survey. Axis R is the ruler of the 7.5 cm ICGC ortho and the
car panoramas (ground_views, project the cameras south of the old AREA).
Guesses: paint under parked cars and trees, kerb heights and the extent
of tiled surfaces at the Carros entrances. The square ends at t=19 here.
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons, cleared, rings
from prim_sud_levels import at

R = Street((-376.3, 639.3), (-276.3, 664.8))
TOP = .14
with open('public/city/ground/cartagena.json') as file:
    previous = json.load(file)
cartagena = unary_union([Polygon(p[0], p[1:]) for p in previous['outline']])
built = houses()


def branch(s, drift=0):
    return Street(R.at(s, 0), R.at(s+drift, 1))


REB = branch(-86.8, -.19)
PORT = branch(-87.65, -.17)
PAU = branch(55.2, .025)
reach = unary_union([R.rect(-135, -9, 110, 5), R.rect(-42, 0, 46, 19),
                     REB.rect(-18, -15, 0, 7), PORT.rect(0, -5.3, 16, 5.3),
                     PAU.rect(-15, -5, 0, 5)]).difference(cartagena)
free = max(polygons(reach.difference(built)), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
ends = [R.end(-135, -2, 1, 0, 7), R.end(110, -2, -1, 0, 7),
        REB.end(-18, -5, 1, 0, 12), PORT.end(16, 0, -1, 0, 5.3),
        PAU.end(-15, 0, 1, 0, 5)]
assert outline.is_valid and outline.intersection(cartagena).area < .01
assert outline.contains(R.shape(LineString([(-134.9, 0), (109.9, 0)])))
grid = np.fromfile('public/city/ground.bin', '<i2').reshape(476, 626)
levels = [at(grid, *R.at(s, 0)) / 100 for s in range(-135, 111)]
print('grade', min(levels), max(levels), 'max rise/m', max(abs(np.diff(levels))))
assert max(abs(np.diff(levels))) < .2
plan = Plan(outline)


def crossing(paint, street, start, end, left, right, count):
    step = (right-left)/count
    paint.zebra(start, end, left+step/2, count, step)
    for sign, t in [(-1, left), (1, right)]:
        dips.append([*street.at((start+end)/2, t), *(sign*street.n),
                     (end-start)/2-.45, 1.4, .024])


def stripes(start, end):
    for t in (2.55, 4.1):
        m.line('white', start, t, end, t, .14)
    for s in np.arange(start, end-.6, 2.8):
        m.line('white', s, 2.55, s+.6, 4.1, .22)
    m.line('white', end, 2.55, end, 4.1, .15)


def verify():
    before = [p for k in previous['kerbs'] for p in (k['p'][0], k['p'][-1]) if p[1] > 630]
    after = [Point(p) for k in plan.kerbs for p in (k['p'][0], k['p'][-1])]
    errors = [min(q.distance(Point(p)) for q in after) for p in before]
    print('Apodaca joints, mm', [round(d*1000) for d in errors])
    assert len(errors) == 2 and max(errors) < .02
    print(round(outline.area, 1), 'm2,', len(plan.kerbs), 'kerbs,', len(dips), 'dips')


# The old plan ends in the junction. Draw the kerb back to the exact
# width of its opening, then flare it towards the eastbound zebra.
north = [(-137, -6.45), (-95, -6.22), (-93, -4.15), (-88, -4.1),
         (-82, -6.14), (-44.5, -6.1), (-44.4, -4.25), (-39, -4.25),
         (-38.9, -6.1), (-13, -5.92), (-7.15, -5.92),
         (-6.8, -3.25), (-4.65, -2.96), (-4.153, -3.12), (-4.153, -5),
         (3.427, -5), (3.427, -3.12), (4.12, -2.98), (6.56, -3.15),
         (7, -5.04), (44, -5), (99, -4.85), (112, -5.5)]
south = [(-137, 1.15), (-95, 1.3), (-50, 1.42), (-42, 1.55),
         (-38.4, 3.5), (-37.4, 10.1), (6.6, 10.1), (7.2, 8.26),
         (30.4, 8.28), (32, 4.95), (40, 4.6), (42.5, 1.45), (112, 1.47)]
CARROS_W = branch(-33.7, -.03)
CARROS_E = branch(36.8, .03)
lanes = unary_union([R.poly(north + south[::-1]), REB.rect(-20, -8.7, 0, .6),
                     PORT.rect(-1, -2.8, 18, 2.45), PAU.rect(-17, -2.35, 0, 2.4),
                     CARROS_W.rect(1, -4.1, 21, 4.15), CARROS_E.rect(1, -4.8, 21, 4.7)])
rounded = lanes.buffer(.62, quad_segs=5).buffer(-.62, quad_segs=5)
# The Apodaca kerbs have only 19 cm left before they turn.
rounded = rounded.difference(R.rect(-6, -6, 6, 0)).union(lanes)
road = outline.intersection(set_precision(rounded, .001))
side = outline.difference(road)
plan.lay('road', outline, 0, R)
plan.lay('panot', side, TOP, R)
plan.lay('slab', side.intersection(R.rect(58, -9, 107, -4)), TOP, R)
for s in (60.1, 69.8, 81.55, 96.6, 101.55):
    plan.lay('sandy', R.rect(s-1.19, -7.5, s+1.19, -5).intersection(side), TOP, R)
for s, t in [(-41.7, -4.25), (9.1, -5), (43.8, -5)]:
    tactile = R.rect(s-.38, t-3.1, s+.38, t).union(R.rect(s-1.65, t-1, s+1.65, t))
    plan.lay('redtile', tactile.intersection(side), TOP, R)
plan.lay('redtile', side.intersection(R.rect(-30, 8, 32, 19)), TOP, R)
plan.edges(side, road, 'lime', TOP, .22)
dips = []
m = Marks()
for start, end, left, right, count in [(-94.8, -90.8, -4.1, 1.27, 6),
                                       (-44, -39.5, -4.25, 1.5, 6), (7.2, 11.4, -5, 8.26, 13),
                                       (42, 46, -5, 1.45, 7), (101.7, 105, -4.95, 1.47, 7)]:
    crossing(m, R, start, end, left, right, count)
for start, end, t in [(-135, -95.8, -1.32), (-80, -45.4, -1.1), (-38, -7, -1.06),
                      (12.8, 31.7, -1.52), (46.7, 101, -1.75)]:
    m.line('white', start, t, end, t, .11)
for s in (-96, -45.2, 5, 40.1, 100.8):
    m.bars([s], -1, 7.9 if s == 5 else 1.12, .39)
for s in (-38.5, 12.9, 47.8, 106.3):
    m.bars([s], -4.8, -1.83, .4)
for s in (-106, -51):
    m.arrow(s, .05, 0)
    m.arrow(s+1, .05, -34, 2.45)
for s in (18.9, 35.5):
    m.arrow(s, -3.4, 180)
    m.arrow(s-.2, -3.4, 210, 2.45)
m.arrow(15.8, .15, 0)
stripes(-30.8, 5)
stripes(11.45, 30.75)
m.zigzag('yellow', -25.9, -6.1, 1.45, -5.8, -4.2)
m.line('yellow', -6.1, -5.85, -6.1, -4.1, .15)
m.line('white', -4.05, -4.05, -.62, -4.05, .32)
m.line('white', 30.8, 4.1, 30.8, 8.25, .26, .9, .45)
for p, q in [((27, 5.95), (29.6, 5.21)), ((29.6, 5.21), (29.6, 6.69)), ((29.6, 6.69), (27, 5.95))]:
    m.line('white', *p, *q, .17)
m.lay(plan, R, road, ['white', 'yellow'])
for st, start, end, left, right, n in [(REB, -10.6, -6.55, -8.7, .6, 9),
                                      (PORT, 1.9, 5.9, -2.8, 2.45, 5), (PAU, -7.3, -5.2, -2.35, 2.4, 5),
                                      (CARROS_W, 10.1, 14.1, -4.1, 4.15, 8),
                                      (CARROS_E, 10.15, 15.1, -4.8, 4.7, 9)]:
    paint = Marks()
    crossing(paint, st, start, end, left, right, n)
    if st is PORT:
        paint.bars([6.7], -2.75, 2.33, .38)
        paint.text('white', 'STOP', 8.7, 1.65, .48, 1.34, .68, -90)
    paint.lay(plan, st, road, ['white'])
plan.iron('cover', R, [(-42.9, -6.68, .47), (-40.51, -6.68, .44), (40.1, -6.92, .48)], TOP)
plan.iron('drain', R, [(-44.15, -3.95, .65, .25), (102.7, -4.7, .63, .28)], 0)
verify()


def footprint(data):
    return unary_union([Polygon(p[0], p[1:]).buffer(0) for p in data['outline']])


def extend():
    # Keep the original survey's cuts and small details intact. Read the
    # extensions on the 5 cm ortho (x=-980 through -340, z=460 and 620).
    target = Path('public/city/ground/reial.json')
    neighbours = {n: footprint(json.loads(target.with_name(n + '.json').read_bytes()))
                  for n in ('jaume', 'mar')}
    done = unary_union([outline, *neighbours.values()])
    bounds = [R.rect(-531, -10, -134.9, 3.8)]
    sections = [(-532, -7.77, 1.83), (-516, -7.4, 1.35), (-480, -7.2, 1.3),
                (-421, -7.15, 1.35), (-350, -7, 1.45), (-300, -6.9, 1.5),
                (-230, -6.7, 1.4), (-160, -6.55, 1.3), (-134, -6.44, 1.16)]
    roads = [R.poly([(s, a) for s, a, b in sections] + [(s, b) for s, a, b in reversed(sections)])]
    # Continue the four links north from Mar on their surveyed axes.
    for s, drift, half, width in [(-423.6, .015, 2.45, 4.1), (-316.1, 0, 2.45, 4.3),
                                  (-231.7, -.015, 2.54, 4.6), (-163.7, -.19, 2.65, 5.5)]:
        link = Street(R.at(s, 32.6), R.at(s + drift, 33.6))
        bounds.append(link.rect(-33, -width, -12.5, width))
        roads.append(link.rect(-34, -half, -12, half))
    new_ends = []
    for s, half in [(-467.5, 3.2), (-399, 3.3), (-317, 2.6), (-231, 2.7), (-158, 3.5)]:
        bounds.append(R.rect(s-half-2, -17, s+half+2, 0))
        roads.append(R.rect(s-half, -18, s+half, 0))
        new_ends.append(R.end(s, -17, 0, 1, half+2))
    # Clave turns into Comerc alongside the railway fence. Stop before
    # the next junction, without cutting the original railway ground.
    bounds.append(R.poly([(109.9, 4.4), (109.9, -9), (104, -9), (104, -26),
                          (113, -26), (113, -19), (117, -19), (132, -55),
                          (145, -55), (134, -31), (119, 4.4)]))
    roads.append(R.poly([(109, 1.47), (109, -5.4), (106, -10), (106, -27),
                         (110, -27), (110, -20), (112, -15), (118, -19),
                         (133.4, -56), (140, -56), (124, -17), (119, -7), (114, -1)]))
    # Comerc: 5 cm ortho -340_460, last facade ends at C 22.
    # Estimate kerbs in railway shadow; keep the oblique cut at R t=-55.
    C = Street((-230, 621), (-170, 541))
    bounds.append(Polygon([R.at(132, -55), C.at(4, -7.6), C.at(22, -7.6),
                           C.at(22, 4), C.at(8, 4), R.at(145, -55)]))
    roads.append(Polygon([R.at(133.4, -56), C.at(8, -4.6), C.at(23, -4.4),
                          C.at(23, 1.8), C.at(8, 1.4), R.at(140, -56), R.at(136, -54)]))
    new_ends.extend([R.end(108.5, -26, 0, 1, 4.6), C.end(22, -1.8, -1, 0, 5.8)])
    assert max(abs(np.diff([at(grid, *C.at(i, -1.5)) for i in range(23)]))) < 20
    limits = unary_union(bounds)
    walls = built.intersection(limits.buffer(3)).buffer(-.7)
    free = limits.difference(walls).difference(done.buffer(.001))
    added = unary_union([p for p in polygons(free) if p.area > 100])
    lanes = unary_union(roads).intersection(added)
    walks = added.difference(lanes)
    extra = Plan(added)
    extra.lay('road', added, 0, R)
    extra.lay('panot', walks, TOP, R)
    extra.edges(walks, lanes, 'lime', TOP, .22)
    marks = Marks()
    for s in (-474, -392, -322, -310, -237, -226):
        crossing(marks, R, s-2, s+2, -4.8, 1.15, 6)
    for s in (-424, -316, -232, -158):
        for i in range(-2, 3):
            marks.line('white', s+i, 1.7, s+i, 5.4, .45)
    for s in (-467, -399, -317, -231):
        for i in range(-2, 3):
            marks.line('white', s+i, -11, s+i, -7.6, .45)
    for a, b in [(-529, -477), (-470, -429), (-418, -396), (-388, -326),
                 (-307, -241), (-222, -164), (-152, -135)]:
        marks.line('white', a, -2, b, -1.7, .12)
    for i in range(10):
        marks.line('white', 107+i*.75, -10-i*.88, 110+i*.75, -7.5-i*.88, .46)
    marks.line('white', 117, -10, 136.5, -55, .13)
    marks.lay(extra, R, lanes, ['white'])

    # Write both plans independently so none of the existing areas is recut.
    retained = ends[2:]
    if target.exists():
        # A neighbouring survey may already have retired a lateral end.
        active = json.loads(target.read_bytes())['ends']
        retained = [e for e in retained if any(np.linalg.norm(np.subtract(e[:2], p[:2])) < .01 for p in active)]
    with TemporaryDirectory() as tmp:
        path = Path(tmp) / 'reial.json'
        plan.write(str(path), R, retained, sunk=.12, fine=.55, grain=1, dips=dips)
        data = json.loads(path.read_bytes())
        extra.write(str(path), R, new_ends)
        extension = json.loads(path.read_bytes())
    for key in ('outline', 'areas', 'plain', 'kerbs', 'ends'):
        data[key].extend(extension[key])
    mask = unary_union([outline, added, cartagena.intersection(outline.buffer(2)),
                        *(g.intersection(added.buffer(5)) for g in neighbours.values())])
    data['clear'] = [rings(p) for p in polygons(cleared(mask.buffer(.02), data['ends']))]
    data['note'] = 'ICGC ortho. Estimated paving, kerb heights, obscured paint and kerb positions in railway shadow on Comerc.'
    written = footprint(extension)
    assert written.disjoint(done)
    for g in [outline, *neighbours.values()]:
        print('Join', round(written.boundary.intersection(g.boundary.buffer(.003)).length, 2))
    print('Added', round(written.area, 2))
    target.write_text(json.dumps(data, separators=(',', ':')))


extend()
