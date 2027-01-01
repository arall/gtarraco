"""SEAT Leon III, Style of 2013: halogen headlamp and grille, traced through the cameras of the photographs. Gives PARTS, on the side x > 0; the lamp is to be mirrored.

Lines are pixels in enlarged pieces of `front` (lamp from 470, 480, four times; grille from 190, 510, five times).
Guessed: depths behind the pane, the facets one by one.
"""
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point, Polygon

from parts import circle, lathe, patch, sheet, sunk, sweep, together, turn
import leon as car
from shell import rounded
from trace import Photo, Solid, dense, fill, outline, smooth

CAMERAS = Path(__file__).parent / 'leon_cameras.json'
lens = Solid(car._plain, -1.05, .02)
lamp, whole = Photo(CAMERAS, 'front', -1, (470, 480), 4), Photo(CAMERAS, 'front', -1)
PARTS = []
add = lambda material, part, name='': PARTS.append((material, name or material, part))
flat = lambda p: p[:, :2]


def skin(poly, step, deep=0, holes=()):
    p, t = fill(poly, step, holes)
    return lens.on(p, deep), t


def band(line, widths, deep, high=.004):
    """A strip along a line, `widths` metres broad, with a rounded face."""
    d = np.gradient(line, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.stack([-d[:, 1], d[:, 0], 0 * d[:, 0]], 1)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    w = np.interp(np.linspace(0, 1, len(line)), np.linspace(0, 1, len(widths)), widths)[:, None]
    rows = [line + side * w * a + np.array([0, 0, deep - high * b]) for a, b in ((-.5, 0), (-.35, .8), (0, 1), (.35, .8), (.5, 0))]
    P = np.stack(rows, 1)
    p, t = sheet(P)
    return p, np.concatenate([t, t[:, ::-1]])


# ---------------------------------------------------------------- the pane and its seal
seal = whole.onto(dense(rounded(car.SEAL, 2.5), 5), lens)
edge = Polygon(flat(seal)).buffer(0)
pane = np.asarray(edge.buffer(-.0055, join_style=2).exterior.coords)[:-1]
p, t = skin(pane, .012, -.001)
add('clear', (p, t), 'headlamp')
add('gloss', skin(flat(seal), .006, .0005, [pane]), 'lamp seal')
# black print on the pane along its upper edge
upper = LineString(flat(lamp.onto(smooth([(345, 267), (520, 222), (760, 186), (1010, 148), (1280, 116), (1500, 96)], 40), lens))).buffer(.0125).intersection(Polygon(pane))
add('gloss', skin(np.asarray(upper.exterior.coords)[:-1], .006, -.0012), 'lamp seal')
gap = np.asarray(edge.buffer(.0025).exterior.coords)[:-1]
add('hole', skin(gap, .006, .004, [flat(seal)]), 'lamp gap')
# housing: the walls lean in towards a floor
rim, floor = np.asarray(edge.buffer(-.004).exterior.coords)[:-1], np.asarray(edge.buffer(-.012).exterior.coords)[:-1]
p, t = skin(floor, .012, .075)
add('lamp dark', (p, t), 'housing')
_, wall = sunk(*skin(rim, .010, .001), np.array([-.006, 0, .075]))
add('lamp dark', wall, 'housing')


def reflector(line, back, deep, facets, name, push=.0):
    """A bowl within an outline, made of upright facets that each bulge. `back`: metres of its edge behind the pane; `deep`: of its middle behind the edge."""
    ring = flat(lamp.onto(smooth(line, 90, True), lens, back))
    P = Polygon(ring).buffer(0)
    p, t = fill(np.asarray(P.exterior.coords)[:-1], .0032)
    m = p[t].mean(1)
    lo, hi = P.bounds[0], P.bounds[2]
    border = P.exterior
    away = np.array([border.distance(Point(q)) for q in p])
    bowl = np.sqrt(np.clip(1 - (1 - np.clip(away / (away.max() * 1.02), 0, 1)) ** 2, 0, 1))
    lean = p[:, 0] + .22 * (p[:, 1] - p[:, 1].mean())
    u = (lean - lean.min()) / np.ptp(lean) * facets
    v = (p[:, 1] - p[:, 1].min()) / np.ptp(p[:, 1]) * 3
    bulge = .0042 * np.abs(np.sin(np.pi * u)) * bowl + .0016 * np.abs(np.sin(np.pi * v)) * bowl
    q = lens.on(p, back)
    q[:, 2] += deep * bowl - bulge
    add('mirror', (q, t), name)
    core = np.array([*(p[away.argmax()] + [push, 0]), 0])
    core[2] = lens(core[0], core[1]) + back + deep
    bulb = turn(lathe([(.001, .034), (.0055, .032), (.0065, .026), (.0065, .004), (.0115, .002), (.0125, -.012)], 20), ry=np.pi / 2, at=core)
    add('steel', bulb, name + ' bulb')


reflector([(750, 432), (850, 330), (995, 196), (1090, 180), (1185, 172), (1240, 215), (1277, 292), (1262, 345), (1170, 440), (1090, 483), (1000, 482), (880, 455)], .020, .050, 7, 'dipped beam', push=.004)
reflector([(478, 455), (478, 370), (505, 300), (560, 262), (640, 243), (682, 290), (712, 350), (694, 405), (630, 450), (550, 462)], .024, .040, 4, 'main beam')
# ribbed wings on the near side of each bowl
for a, b, wide in (([(728, 446), (850, 325), (990, 194)], .018, (.010, .016, .010)), ([(474, 460), (520, 372), (560, 268)], .022, (.007, .013, .006))):
    line = lamp.onto(smooth(a, 40), lens, b)
    d = np.gradient(line, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.stack([d[:, 1], -d[:, 0], 0 * d[:, 0]], 1)
    w = np.interp(np.linspace(0, 1, 40), (0, .5, 1), wide)[:, None]
    ridge = np.where(np.arange(40) % 2, .0012, 0)[:, None] * [0, 0, 1]
    p, t = sheet(np.stack([line - side * w * .5 + ridge, line + ridge, line + side * w * .5 + ridge + [0, 0, .010]], 1))
    add('mirror', (p, np.concatenate([t, t[:, ::-1]])), 'lamp wing')

# ---------------------------------------------------------------- bezel: the dark plate round the bowls, and its bright edges
WINDOWS = [[(735, 445), (850, 320), (985, 186), (1090, 170), (1190, 162), (1250, 208), (1287, 292), (1270, 350), (1175, 448), (1092, 492), (1000, 492), (870, 464)], [(462, 468), (466, 368), (497, 292), (555, 253), (645, 234), (692, 285), (722, 350), (703, 412), (634, 460), (550, 472)]]
inner = np.asarray(edge.buffer(-.010).exterior.coords)[:-1]
cut = [flat(lamp.onto(smooth(w, 50, True), lens, .016)) for w in WINDOWS]
signal = flat(lamp.onto(outline([(1262, 178), (1380, 150), (1490, 118)], [(1490, 118), (1400, 215), (1296, 318)], [(1296, 318), (1286, 240), (1262, 178)], n=16), lens, .014))
p, t = skin(inner, .008, .017, cut + [signal])
add('bezel', (p, t), 'bezel')
for c in cut + [signal]:
    P = np.stack([lens.on(np.concatenate([c, c[:1]]), .017), lens.on(np.concatenate([c, c[:1]]), .030)], 1)
    p, t = sheet(P)
    add('bezel', (p, np.concatenate([t, t[:, ::-1]])), 'bezel')
# all that lies in the lamp as one plate, for cars in the street, which wear a picture of it
add('bezel', skin(np.asarray(Polygon(inner).simplify(.002).exterior.coords)[:-1], .05, .020), 'flat lamp')
# the long bright line below and up the outer side: a light guide
low = lamp.onto(outline([(165, 528), (350, 499), (600, 466), (740, 456)], [(740, 456), (850, 470), (950, 495), (1030, 506), (1085, 499), (1140, 468), (1250, 362), (1350, 262), (1455, 157)], n=50), lens, .012)
add('light', band(low, (.0014, .0022, .0050, .0068, .0066, .0040, .0034, .0026), 0, .005), 'day light')
for line, w in (([(355, 492), (430, 398), (505, 308)], .0014), ([(600, 462), (690, 398), (790, 325), (892, 258)], .0030), ([(1240, 180), (1282, 292), (1262, 352)], .0022)):
    add('chrome', band(lamp.onto(smooth(line, 24), lens, .014), (w * .6, w, w * .6), 0, .003), 'lamp line')
# indicator behind fluted clear plastic
p, t = fill(signal, .0035)
q = lens.on(p, .028)
q[:, 2] += .0016 * np.sin(p[:, 0] * 900) * np.sin(p[:, 1] * 900)
add('fluted', (q, t), 'indicator')

# ---------------------------------------------------------------- grille
q = whole.onto(dense(rounded(car.FRAME, 5), 6), lens)
g = Polygon(flat(q)).buffer(0)
one = np.asarray(g.exterior.coords)[:-1]                       # both halves, made alike
both = Polygon(one).union(Polygon(one * [-1, 1])).buffer(.0005).buffer(-.0005)
ring = np.asarray(both.exterior.coords)[:-1]
ring = np.array([LineString(np.concatenate([ring, ring[:1]])).interpolate(f, True).coords[0] for f in np.linspace(0, 1, 240, endpoint=False)])
add('hole', skin(np.asarray(both.exterior.coords), .02, .040), 'grille floor')
seam = np.asarray(both.buffer(.0035).exterior.coords)[:-1]
add('hole', skin(seam, .008, .004, [ring]), 'grille gap')
loop = lens.on(np.concatenate([ring, ring[:2]]))
d = np.gradient(loop, axis=0)
d /= np.linalg.norm(d, axis=1, keepdims=True)
out = np.stack([d[:, 1], -d[:, 0], 0 * d[:, 0]], 1)
out *= np.sign((out[5] * (loop[5] - loop.mean(0))).sum())
for name, tone, line in (('grille rim', 'gloss', ((0, .004), (-.0008, -.001), (-.003, -.002), (-.0042, .0))), ('grille chrome', 'chrome', ((-.0042, .001), (-.0055, -.0022), (-.0085, -.0018), (-.0100, .003), (-.0100, .016)))):
    p, t = sheet(np.stack([loop + out * a + [0, 0, b] for a, b in line], 1))
    add(tone, (p, np.concatenate([t, t[:, ::-1]])), name)
W, HIGH, hole = .086, .0104, both.buffer(-.0095)
A = W / 2 / 1.62                    # half a cell; its flat edges are .62 of that
web, inside = [], []
y0, y1 = hole.bounds[1], hole.bounds[3]
for j, y in enumerate(np.arange(y0 - HIGH, y1 + HIGH, HIGH)):
    for x in np.arange(-6, 7) * W + (W / 2 if j % 2 else 0):
        cell = lambda k, e: np.array([(x + a * (A - k), y + b * (HIGH - e)) for a, b in ((-1, 0), (-.62, 1.0), (.62, 1.0), (1, 0), (.62, -1.0), (-.62, -1.0))])
        big, small = Polygon(cell(0, 0)).intersection(hole), Polygon(cell(.0016, .0011)).intersection(hole)
        if big.is_empty or big.geom_type != 'Polygon' or big.area < 2e-6:
            continue
        if small.is_empty or small.geom_type != 'Polygon' or small.area < 4e-6:
            continue
        inside.append(small)
open_ = inside[0]
from shapely.ops import unary_union
holes = unary_union(inside)
rest = hole.difference(holes)
for piece in getattr(rest, 'geoms', [rest]):
    if piece.area < 1e-6:
        continue
    p, t = fill(np.asarray(piece.exterior.coords)[:-1], .012, [np.asarray(h.coords)[:-1] for h in piece.interiors])
    web.append((lens.on(p, .010), t))
for h in inside:
    c = np.asarray(h.exterior.coords)
    m = c.mean(0)
    P = np.stack([lens.on(c, .010), lens.on(m + (c - m) * [.93, .80], .030)], 1)
    p, t = sheet(P)
    web.append((p, np.concatenate([t, t[:, ::-1]])))
add('gloss', together(*web), 'grille net')
