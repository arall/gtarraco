"""All of the SEAT Leon III, Style of 2013: python3 leon_car.py CAR.npz [cell]

The skin comes from leon.py, lamp and grille from leon_front.py; the rest is traced through the cameras of leon_cameras.json, `cabin` for the inside.
Frame: x, the car's left is x < 0; y up; s to the rear. Guessed: under the car, seats and doors from within, everything behind the front seats.
"""
import sys

import numpy as np
from shapely.geometry import Point, Polygon

import leon as c
import leon_cabin
import leon_front
from cameras import ray
from leon_front import lens
from parts import band, circle, lathe, mirror, pad, patch, rim_edges, sheet, sunk, sweep, turn, two
from shell import Skin, curve, inside, rounded
from trace import Photo, Solid, dense, fill, outline, smooth

PARTS = []
CAB = c.CAMS['cabin']
nose, stern = lens, Solid(c.plain, 3.75, 2.55)
tail = Photo(leon_front.CAMERAS, 'rear', -1, (1070, 390), 5)
hatch = Photo(leon_front.CAMERAS, 'rear', -1, (1080, 120), 2.5)
flat = lambda p: p[:, :2]


def add(material, part, both=True, name=''):
    p, t = np.asarray(part[0], float), np.asarray(part[1])
    PARTS.append((material, name or material, (p, t)))
    if both:
        PARTS.append((material, name or material, mirror((p, t))))


def aside(s, y):
    lo, hi = 1.15, .3
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if c.plain(m, y, s) > 0 else (lo, m)
    return hi


def over(x, s):
    lo, hi = 1.7, .5
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if c.plain(x, m, s) > 0 else (lo, m)
    return hi


k = c.build(float(sys.argv[2]) if len(sys.argv) > 2 else .012)
N = c.normal(k.p)
region = {n: patch(k.p, k.t[k.of == i]) for i, n in enumerate(k.names) if (k.of == i).any()}
IN = {n: -N[u] for n, (p, t, u) in region.items()}
bare = lambda n: region[n][:2]

# ---------------------------------------------------------------- skin and glass
add('paint', bare('body'), name='skin')
add('hole', bare('gap'), name='gap')
add('black', bare('trim'), name='frame')
add('black', bare('skirt'), name='skirt')
pane, wall = sunk(*bare('reflector'), IN['reflector'] * .003)
add('red', pane, name='reflector')
add('black', wall)
for name in ('side glass', 'windscreen', 'rear glass'):
    pane, wall = sunk(*bare(name), IN[name] * .0025)
    add('dark glass' if name == 'rear glass' else 'glass', pane, name=name)
    add('black', wall, name='frame')
# edges of arches and sill turn inwards
p, t, u = region['body']
_, wall = sunk(p, t, np.stack([-.030 * (p[:, 0] > .4), 0 * p[:, 0], 0 * p[:, 0]], 1))
low = np.concatenate([p, p])[wall[1]][:, :, 1].max(1) < .70
add('paint', (wall[0], wall[1][low]), name='edge')
# ---------------------------------------------------------------- nose
for m, n, (p, t) in leon_front.PARTS:
    add(m, (p, t), not n.startswith('grille'), n)


def net(name, deep, wide, high, tone='gloss'):
    """Honeycomb behind an opening of the bumper."""
    p, t, _ = region[name]
    e = p[rim_edges(t)]
    hole = Polygon(p[t[0]][:, :2]) if len(t) == 1 else None
    from shapely.ops import unary_union
    hole = unary_union([Polygon(q[:, :2]).buffer(1e-5) for q in p[t]])
    hole = max(getattr(hole, 'geoms', [hole]), key=lambda q: q.area)
    x0, y0, x1, y1 = hole.bounds
    A, cells = wide / 3.24, []
    for j, y in enumerate(np.arange(y0 - high, y1 + high, high)):
        for x in np.arange(-1, 14) * wide + (wide / 2 if j % 2 else 0):
            q = Polygon([(x + a * (A - .0016), y + b * (high - .0012)) for a, b in ((-1, 0), (-.62, 1), (.62, 1), (1, 0), (.62, -1), (-.62, -1))]).intersection(hole)
            if q.geom_type == 'Polygon' and q.area > 2e-6:
                cells.append(q)
    rest = hole.difference(unary_union(cells))
    for piece in getattr(rest, 'geoms', [rest]):
        if piece.area > 1e-6:
            a, b = fill(np.asarray(piece.exterior.coords)[:-1], .014, [np.asarray(h.coords)[:-1] for h in piece.interiors])
            add(tone, (nose.on(a, deep), b), name=name + ' net')
    for q in cells:
        r = np.asarray(q.exterior.coords)
        add(tone, two(sheet(np.stack([nose.on(r, deep), nose.on(r.mean(0) + (r - r.mean(0)) * [.95, .85], deep + .018)], 1))), name=name + ' net')


for name, deep in (('intake', .056), ('fog', .055)):
    floor, wall = sunk(*bare(name), np.array([0, 0, deep]))
    add('hole', floor, name=name)
    add('black', wall, name=name)
net('intake', .035, .086, .0104)
fog = Photo(leon_front.CAMERAS, 'front', -1, (110, 600), 2.5)
FRAME = lambda pts, deep: fog.onto(pts, nose, deep)
plate = flat(FRAME(dense([(1190, 366), (1520, 366), (1560, 376), (1588, 398), (1722, 526), (1372, 539), (1334, 522), (1254, 440)], 30), .012))
glass = FRAME(dense([(1300, 374), (1500, 374), (1552, 386), (1612, 445), (1362, 445), (1318, 400)], 20), .010)
p, t = fill(plate, .012, [flat(glass)])
add('black', (nose.on(p, .014), t), name='fog frame')
p, t = fill(flat(glass), .008)
add('clear', (nose.on(p, .011), t), name='fog lamp')
q = nose.on(p, .040)
q[:, 2] -= .010 * np.abs(np.sin((p[:, 0] - p[:, 0].min()) * 60))
add('mirror', (q, t), name='fog lamp')
ring = nose.on(np.concatenate([flat(glass), flat(glass)[:1]]), .011)
add('black', two(sheet(np.stack([ring, ring + [0, 0, .030]], 1))), name='fog frame')
for a, b in (((1300, 470), (1660, 470)), ((1330, 498), (1690, 498))):
    add('gloss', band(FRAME(np.linspace(a, b, 14), .010), (.003, .003), 0, .003), name='fog frame')


# ---------------------------------------------------------------- badge, its outline from a picture of one (`logo`), its size from the two cars
def homography(a, b):
    M = []
    for (x, y), (u, v) in zip(a, b):
        M += [[x, y, 1, 0, 0, 0, -u * x, -u * y, -u], [0, 0, 0, x, y, 1, -v * x, -v * y, -v]]
    h = np.linalg.svd(np.array(M, float))[2][-1].reshape(3, 3)
    return lambda p: (lambda q: q[:, :2] / q[:, 2:])(np.column_stack([p, np.ones(len(p))]) @ h.T)


W, H = .0385, .0312
square = homography([(628, 298), (1202, 308), (1262, 815), (692, 898)], [(-W * .97, H), (W, H), (W * .97, -H), (-W, -H)])
STROKES = [outline([(640, 505), (632, 400), (630, 350)], [(630, 350), (640, 312), (672, 300)], [(672, 300), (900, 297), (1195, 311)], [(1195, 311), (1220, 415)], [(1220, 415), (1050, 413), (900, 417)], [(900, 417), (840, 435), (802, 466)], [(802, 466), (1000, 496), (1237, 535)], [(1237, 535), (1245, 592)], [(1245, 592), (950, 551), (640, 505)], n=12),
           outline([(645, 550), (950, 591), (1252, 632)], [(1252, 632), (1258, 700), (1257, 755)], [(1257, 755), (1245, 798), (1210, 814)], [(1210, 814), (950, 864), (690, 897)], [(690, 897), (666, 732)], [(666, 732), (900, 716), (1060, 710)], [(1060, 710), (1112, 697), (1140, 672)], [(1140, 672), (1000, 657), (655, 635)], [(655, 635), (645, 550)], n=12)]
STROKES = [square(q) for q in STROKES]


def badge(place, size=1., high=.0055, frame=True):
    """`place` puts points (right, up, out) as the viewer sees them onto the car."""
    for q in STROKES:
        P = Polygon(q * size).buffer(0)
        face = P.buffer(-.0011 * size, join_style=2)
        face = max(getattr(face, 'geoms', [face]), key=lambda v: v.area)
        swell = lambda v: high * size + .0022 * size * (1 - (v[:, 0] / (W * size)) ** 2 / 2 - (v[:, 1] / (H * size)) ** 2 / 2)
        a, t = fill(np.asarray(face.exterior.coords)[:-1], .003 * size)
        add('chrome', two((place(np.column_stack([a, swell(a)])), t)), False, 'badge')
        r = np.asarray(face.exterior.coords)
        o = np.array([P.exterior.interpolate(P.exterior.project(Point(v))).coords[0] for v in r])
        add('chrome', two(sheet(np.stack([place(np.column_stack([o, 0 * o[:, 0]])), place(np.column_stack([o, 0 * o[:, 0] + high * .72 * size])), place(np.column_stack([r, swell(r)]))], 1))), False, 'badge')
    if frame:
        base = Polygon(np.array([(-W, H), (W, H), (W * .98, -H), (-W * 1.0, -H)]) * size)
        a, t = fill(np.asarray(base.buffer(.004 * size).exterior.coords)[:-1], .006 * size)
        add('black', two((place(np.column_stack([a, 0 * a[:, 0] + .0010 * size])), t)), False, 'badge')
        o, i = base.buffer(.0085 * size, 8), base.buffer(.0042 * size, 8)
        line = np.array([o.exterior.interpolate(f, True).coords[0] for f in np.linspace(0, 1, 80)])
        near = np.array([i.exterior.interpolate(i.exterior.project(Point(v))).coords[0] for v in line])
        add('gloss', two(sheet(np.stack([place(np.column_stack([line, 0 * line[:, 0] - .001])), place(np.column_stack([line, 0 * line[:, 0] + .004 * size])), place(np.column_stack([near, 0 * line[:, 0] + .004 * size])), place(np.column_stack([near, 0 * line[:, 0]]))], 1))), False, 'badge')


def onto(surface, x0, y0, deep=0):
    """Viewer's right is the car's left before the nose and its right behind the tail."""
    way = surface.way

    def f(q):
        x, y = x0 - way * q[:, 0], y0 + q[:, 1]
        s = surface(np.abs(x), y)
        return np.column_stack([x, y, s + way * (deep - q[:, 2])])
    return f


badge(onto(nose, 0, .660, .006), .98)
badge(onto(stern, 0, .904), 1.0)


# ---------------------------------------------------------------- letters and plates
def letters(place, lines, high, thick, tone='chrome', name='letters'):
    for q in lines:
        P = Polygon(q[0], q[1:]).buffer(0)
        a, t = fill(np.asarray(P.exterior.coords)[:-1], .006, [np.asarray(h.coords)[:-1] for h in P.interiors])
        add(tone, two((place(np.column_stack([a, 0 * a[:, 0] + thick])), t)), False, name)
        for r in [P.exterior, *P.interiors]:
            r = np.asarray(r.coords)
            add(tone, two(sheet(np.stack([place(np.column_stack([r, 0 * r[:, 0]])), place(np.column_stack([r, 0 * r[:, 0] + thick]))], 1))), False, name)


h, w, b = .024, .030, .0066
L_ = [[(0, 0), (w, 0), (w, b), (b, b), (b, h), (0, h)]]
E_ = [[(0, 0), (w, 0), (w - .002, b * .75), (b * 1.1, b * .75), (b * 1.1, h / 2 - b * .35), (w - .002, h / 2 - b * .35), (w - .002, h / 2 + b * .35), (b * 1.1, h / 2 + b * .35), (b * 1.1, h - b * .75), (w - .002, h - b * .75), (w, h), (0, h)]]
O_ = [rounded([(0, 0), (w, 0), (w, h), (0, h)], .006), rounded([(b, b * .8), (w - b, b * .8), (w - b, h - b * .8), (b, h - b * .8)], .003)[::-1]]
N_ = [[(0, 0), (b, 0), (b, h * .62), (w - b * 1.3, 0), (w, 0), (w, h), (w - b, h), (w - b, h * .38), (b * 1.3, h), (0, h)]]
LEON = [[np.asarray(r, float) + [i * .058 - .102, -.012] for r in g] for i, g in enumerate((L_, E_, O_, N_))]
letters(onto(stern, 0, .823), LEON, h, .003)
for surface, y in zip((nose, stern), c.PLATES):
    put = onto(surface, 0, y, -.006)
    r = rounded([(-.26, -.055), (.26, -.055), (.26, .055), (-.26, .055)], .010)
    level = float(surface(.20, y) - surface(0, y)) * surface.way      # a plate is only bent a little
    bow = lambda q: np.column_stack([-surface.way * q[:, 0], y + q[:, 1], surface(0, y) + surface.way * (.35 * level * (q[:, 0] / .2) ** 2 - .008 - q[:, 2])])
    for grow, up, tone in ((.006, 0, 'black'), (0, .002, 'plate')):
        a, t = fill(np.asarray(Polygon(r).buffer(grow).exterior.coords)[:-1], .02)
        add(tone, two((bow(np.column_stack([a, 0 * a[:, 0] + up])), t)), False, 'plate')
    a, t = fill(rounded([(-.258, -.053), (-.216, -.053), (-.216, .053), (-.258, .053)], .006), .01)
    add('blue', two((bow(np.column_stack([a, 0 * a[:, 0] + .003])), t)), False, 'plate')
    edge = np.asarray(Polygon(r).buffer(.006).exterior.coords)
    add('black', two(sheet(np.stack([bow(np.column_stack([edge, 0 * edge[:, 0]])), bow(np.column_stack([edge, 0 * edge[:, 0] - .02]))], 1))), False, 'plate')

# ---------------------------------------------------------------- tail lamp
pane, wall = sunk(*bare('taillamp'), IN['taillamp'] * .002)
add('red clear', pane, name='tail pane')
add('black', wall, name='tail pane')
floor, wall = sunk(*bare('taillamp'), IN['taillamp'] * .045)
add('red dark', floor, name='tail lamp')
add('red dark', wall, name='tail lamp')
T = lambda pts, deep: tail.onto(pts, stern, deep)


def shape(pts, deep, tone, name, step=.008):
    q = T(dense(pts, 25), deep)
    p, t = fill(flat(q), step)
    add(tone, two((stern.on(p, deep), t)), name=name)


shape([(315, 180), (750, 165), (850, 300), (480, 420)], .022, 'red deep', 'brake light')
shape([(850, 168), (1640, 185), (1520, 285), (945, 300)], .022, 'red deep', 'tail lamp')
shape([(560, 437), (865, 318), (930, 420)], -.0012, 'grey clear', 'tail indicator')
shape([(965, 312), (1160, 308), (1205, 402), (1022, 416)], -.0012, 'fluted', 'reversing lamp')
shape([(1165, 308), (1515, 292), (1390, 380), (1210, 402)], -.0012, 'grey clear', 'tail lamp')
for pts, wide in (([(150, 172), (320, 178), (750, 165)], (.0020, .0024)), ([(750, 165), (850, 300)], (.0020, .0020)), ([(850, 300), (660, 355), (480, 412)], (.0036, .0100)), ([(500, 180), (552, 210), (740, 170)], (.0018, .0018)), ([(320, 180), (480, 412)], (.0012, .0012)),
                  ([(848, 168), (1230, 176)], (.0018, .0018)), ([(848, 168), (940, 300)], (.0018, .0018)), ([(940, 300), (1200, 296), (1515, 288)], (.0050, .0016)), ([(1605, 192), (1570, 235), (1525, 258)], (.0075, .0075))):
    add('red light', band(T(smooth(pts, 24), .014), wide, 0, .003), name='tail light')
for pts in ([(555, 438), (930, 424)], [(1022, 418), (1390, 384)], [(865, 318), (932, 424)], [(965, 312), (1515, 290)]):
    add('chrome', band(T(smooth(pts, 14), -.0014), (.0012, .0012), 0, .0006), name='tail line')
gap_ = T(smooth([(748, 104), (800, 160), (900, 310), (1002, 490)], 30), -.0006)
add('hole', band(gap_, (.0045, .0045), 0, .0004), name='tail gap')

# ---------------------------------------------------------------- hatch: lip, brake light, wiper, small things
X = np.linspace(-.545, .545, 45)
rows = []
for x in X:
    f = 1 - (abs(x) / .545) ** 8
    s = 2.80 - .20 * x * x
    y = over(abs(x), s)
    rows.append([(x, y + .0005 + v * (.25 + .75 * f), s + u * (.3 + .7 * f)) for u, v in ((-.05, -.001), (.0, .0015), (.035, -.006), (.062, -.017), (.066, -.025), (.058, -.032), (.025, -.030), (.0, -.028))])
p, t = sheet(np.array(rows), True)
add('paint', two((p, t)), False, 'spoiler')
x = np.linspace(-.165, .165, 21)
mid = np.array(rows).transpose(1, 0, 2)
at = lambda x, i: np.array([np.interp(x, X, mid[i][:, a]) for a in range(3)])
line = np.array([(at(v, 3) + at(v, 4)) / 2 + [0, .002, .002] for v in x])
add('red', sweep(line, [(-.009, -.003), (.009, -.003), (.009, .003), (-.009, .003)], up=(0, 0, 1)), False, 'high brake light')
arm = hatch.onto(smooth([(1105, 480), (1200, 470), (1370, 462), (1495, 470)], 24), stern, -.012)
add('black', sweep(arm * [-1, 1, 1], [(-.009, -.007), (.009, -.007), (.004, .008), (-.004, .008)], up=(0, 0, 1)), False, 'rear wiper')
add('black', turn(pad((.075, .045, .035), .6), at=arm[2] * [-1, 1, 1] + [0, 0, .0]), False, 'rear wiper')
rear = Photo(leon_front.CAMERAS, 'rear', -1, (980, 480), 2.3)
for px in ((612, 298), (1175, 222)):                       # parking sensors
    q = rear.onto([px], stern, 0)[0]
    add('hole', two(sheet(np.array([[(q[0] + r * np.cos(a), q[1] + r * np.sin(a), float(stern(q[0] + r * np.cos(a), q[1] + r * np.sin(a))) + .0006) for r in (.0088, .0100)] for a in np.linspace(0, 2 * np.pi, 25)]))), name='sensor')
# front wipers in the well before the screen
for a, b in ((-.60, -.02), (-.02, .56)):
    x = np.linspace(a, b, 24)
    s = [.180 + .36 * v * v + .030 * (1 - (v - a) / (b - a)) for v in x]      # along the foot of the screen
    add('black', sweep([(v, over(abs(v), q) + .010, q) for v, q in zip(x, s)], [(-.007, -.005), (.007, -.005), (.003, .007), (-.003, .007)]), False, 'wiper')

# ---------------------------------------------------------------- handles
for a, b, y in c.HANDLES:
    ss = np.linspace(a + .004, b - .004, 25)
    f = np.sin(np.linspace(0, np.pi, 25)) ** .45
    rows = []
    for s, h_ in zip(ss, f):
        x = aside(s, y)
        rows.append([(x + .004 + .026 * h_ + .009 * np.cos(w) * (.5 + .5 * h_), y + .003 * h_ + .0155 * np.sin(w) * (.55 + .45 * h_), s) for w in np.linspace(0, 2 * np.pi, 14, endpoint=False)])
    p, t = sheet(np.array(rows), True)
    m = len(rows)
    caps = [[0, i, i + 1] for i in range(1, 13)] + [[(m - 1) * 14, (m - 1) * 14 + i + 1, (m - 1) * 14 + i] for i in range(1, 13)]
    add('paint', two((p, np.concatenate([t, caps]))), name='handle')

# ---------------------------------------------------------------- outside mirrors, traced onto a leaning plane through the points both cars show
A, B, C_ = np.array([0.808, 1.106, 0.753]), np.array([1.012, 1.070, 0.821]), np.array([0.785, 0.977, 0.726])
norm = np.cross(B - A, C_ - A)
norm /= norm[2]
plane = lambda x, y: A[2] - (norm[0] * (x - A[0]) + norm[1] * (y - A[1]))


def onplane(cam, corner, scale, pts):
    eye, d = ray(c.CAMS[cam], np.array(corner) + np.asarray(pts, float) / scale)
    eye, d = eye * [-1, 1, 1], d * [-1, 1, 1]
    return (eye + d * ((((A - eye) @ norm) / (d @ norm))[:, None]))[:, :2]


M1 = lambda pts: onplane('front', (1140, 280), 7, pts)
M2 = lambda pts: onplane('rear', (300, 300), 9, pts)
HOUSE = outline([(500, 600), (536, 528)], [(536, 528), (495, 435), (467, 340), (472, 250), (520, 170), (600, 110), (660, 94), (880, 98), (1085, 128), (1250, 178), (1390, 228)], [(1390, 228), (1362, 345), (1302, 450), (1240, 503)], [(1240, 503), (1030, 556), (886, 640)], [(886, 640), (700, 645), (500, 600)], n=22)
WHITE = [Polygon([(300, 20), (1500, 20), (1500, 215), (1395, 238), (880, 320), (470, 366), (300, 366)]), Polygon([(300, 360), (640, 366), (690, 402), (900, 380), (1130, 344), (1066, 466), (880, 500), (815, 520), (662, 636), (490, 606), (300, 606)])]
STRIP = Polygon([(640, 372), (880, 330), (1395, 244), (1392, 262), (1120, 338), (900, 378), (690, 400)])
fr = M1(HOUSE)
P = Polygon(fr).buffer(0)
p, t = fill(np.asarray(P.exterior.coords)[:-1], .0045)
away = np.array([P.exterior.distance(Point(q)) for q in p])
dome = np.sqrt(np.clip(1 - (1 - np.clip(away / .050, 0, 1)) ** 2, 0, 1))
face = np.column_stack([p, plane(p[:, 0], p[:, 1]) - .062 * dome - .004])
grid = np.stack(np.meshgrid(np.linspace(300, 1500, 40), np.linspace(20, 820, 30)), -1).reshape(-1, 2)
back_to_px = homography(M1([(300, 20), (1500, 20), (1500, 820), (300, 820)]), [(300, 20), (1500, 20), (1500, 820), (300, 820)])
cap_ = Skin(face, t)                                       # cut along the lines between the colours
to_px = lambda q: back_to_px(q[:, :2])
line_ = lambda w: (lambda q: inside(np.asarray(w.exterior.coords)[:-1], to_px(q)))
for name_, w in (('white', WHITE[0]), ('white', WHITE[1]), ('strip', STRIP)):
    cap_.region(name_, line_(w))
for i, n_ in enumerate(cap_.names):
    if (cap_.of == i).any():
        a, u, _ = patch(cap_.p, cap_.t[cap_.of == i])
        add({'body': 'black', 'white': 'paint', 'strip': 'gloss'}[n_], (a, u), name='side indicator' if n_ == 'strip' else 'mirror')
ring = np.asarray(P.exterior.coords)
z = plane(ring[:, 0], ring[:, 1])
px = back_to_px(ring[:-1])
top_ = np.array([any(w.contains(Point(q)) for w in (WHITE[0].buffer(8), WHITE[1].buffer(8))) for q in px])
side_ = sheet(np.stack([np.column_stack([ring, z - .004]), np.column_stack([ring, z + .022])], 1))
quad = np.concatenate([np.arange(len(ring) - 1)] * 2)
for tone, hit in (('paint', top_[quad]), ('black', ~top_[quad])):
    add(tone, two((side_[0], side_[1][hit])), name='mirror')
hole_ = M2(outline([(222, 322), (330, 240), (480, 208), (625, 200)], [(625, 200), (665, 400), (690, 640)], [(690, 640), (560, 640), (430, 632)], [(430, 632), (365, 585), (290, 460), (222, 322)], n=14))
G = Polygon(hole_).buffer(0).intersection(P.buffer(-.008))
a, u = fill(np.asarray(P.exterior.coords)[:-1], .007, [np.asarray(G.exterior.coords)[:-1]])
add('black', two((np.column_stack([a, plane(a[:, 0], a[:, 1]) + .022]), u)), name='mirror')
r = np.asarray(G.exterior.coords)
add('black', two(sheet(np.stack([np.column_stack([r, plane(r[:, 0], r[:, 1]) + .022]), np.column_stack([r, plane(r[:, 0], r[:, 1]) + .008])], 1))), name='mirror')
a, u = fill(np.asarray(G.buffer(-.001).exterior.coords)[:-1], .012)
add('looking glass', two((np.column_stack([a, plane(a[:, 0], a[:, 1]) + .010]), u)), name='mirror')
FOOT = Polygon(M1([(500, 604), (700, 645), (886, 640), (680, 782), (530, 797), (430, 712)])).buffer(.0005)
a, u = fill(np.asarray(FOOT.exterior.coords)[:-1], .006)
d = np.array([FOOT.exterior.distance(Point(q)) for q in a])
d = np.sqrt(np.clip(1 - (1 - np.clip(d / .022, 0, 1)) ** 2, 0, 1))
for way in (-1, 1):
    add('black', two((np.column_stack([a, plane(a[:, 0], a[:, 1]) + way * .030 * d]), u)), name='mirror foot')
inner = lambda q: np.array([aside(q[2], q[1]) - .02, q[1], q[2]])
low_ = np.array([[*M1([v])[0], 0] for v in ((520, 620), (600, 660), (640, 770), (530, 790), (440, 712))])
low_[:, 2] = plane(low_[:, 0], low_[:, 1])
add('black', two(sheet(np.stack([np.concatenate([low_, low_[:1]]), np.array([inner(q) for q in np.concatenate([low_, low_[:1]])])], 1))), name='mirror foot')
# the black corner of the window before the mirror is part of the frame

# ---------------------------------------------------------------- under the car: closed from edge to edge, dark
for a in (0, c.BASE):
    arc = np.linspace(-.045 * np.pi, 1.045 * np.pi, 40)
    P_ = np.array([[(x, c.TYRE + (c.ARCH + .006) * np.sin(w), a - (c.ARCH + .006) * np.cos(w)) for x in (.50, .66, .79, .845)] for w in arc])
    P_[:, 3, 0] = [min(.86, aside(s, max(y, .30)) - .012) for y, s in P_[:, 3, 1:]]
    p, t = sheet(P_)
    add('under', two((p, t)), name='arch')
    add('under', two((np.concatenate([[(.50, c.TYRE, a)], P_[:, 0]]), np.array([[0, i + 1, i + 2] for i in range(len(arc) - 1)]))), name='arch')
sill = curve([(-.86, .222), (-.45, .205), (.35, .232), (2.3, .245), (3.0, .235), (3.45, .27)])
ss = np.concatenate([np.linspace(-.80, 3.33, 90)])
wide = []
for s in ss:
    y = float(sill(s)) + .012
    x = aside(s, y) - .012 if c.plain(.3, y, s) < 0 else .28
    wide.append(min(x, .505 if min(abs(s), abs(s - c.BASE)) < c.ARCH + .012 else 9))
P_ = np.array([[(-w, float(sill(s)) + .012, s), (-w * .6, .185 if .4 < s < 2.2 else .205, s), (0, .180 if .4 < s < 2.2 else .200, s), (w * .6, .185 if .4 < s < 2.2 else .205, s), (w, float(sill(s)) + .012, s)] for s, w in zip(ss, wide)])
add('under', two(sheet(P_)), False, 'floor')
add('under', turn(pad((.46, .17, .30), .5), at=(-.28, .275, 3.10)), False, 'silencer')
add('steel dark', sweep([(-.50, .27, 3.02), (-.52, .262, 3.12), (-.525, .235, 3.20), (-.525, .205, 3.245)], circle(.024, 12), up=(1, 0, 0)), False, 'exhaust')

# ---------------------------------------------------------------- wheels, read off the wheel seen square on: 900 pixels for .68 m, its middle at 450, 447
R, RIM = c.TYRE, c.RIM
W1 = [(440, 172), (482, 170), (523, 180), (517, 262), (500, 315), (480, 350), (458, 345), (440, 328), (426, 290), (420, 262), (428, 205)]
W2 = [(610, 212), (645, 238), (667, 266), (640, 300), (600, 330), (560, 358), (522, 382), (511, 366), (525, 310), (548, 262), (578, 224)]
plan_ = lambda q: (np.asarray(q, float) - [450, 447]) * [1, -1] * .68 / 900
spin = lambda p, a: p @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
windows = [spin(rounded(plan_(w), .004, 4), i * 2 * np.pi / 5) for i in range(5) for w in (W1, W2)]
bolts = [np.array([(.0575 * np.sin(a) + .0118 * np.cos(b), .0575 * np.cos(a) + .0118 * np.sin(b)) for b in np.linspace(0, 2 * np.pi, 16, endpoint=False)]) for a in np.radians(-38) + np.arange(5) * 2 * np.pi / 5]
cap = np.array([(.0265 * np.cos(b), .0265 * np.sin(b)) for b in np.linspace(0, 2 * np.pi, 32, endpoint=False)])
rim_ = np.array([(RIM * np.cos(b), RIM * np.sin(b)) for b in np.linspace(0, 2 * np.pi, 120, endpoint=False)])
disc = Polygon(rim_, [*windows, *bolts, cap])
dish = curve([(0, .050), (.03, .052), (.07, .052), (.12, .049), (.17, .056), (.21, .070)])
# (across, up) in the wheel to x out, y, s; the face looks towards +x
stand = lambda q, x: np.column_stack([x, q[:, 1], q[:, 0]])
WHEEL = []
a, t = fill(np.asarray(disc.exterior.coords)[:-1], .010, [np.asarray(h.coords)[:-1] for h in disc.interiors])
WHEEL.append(('alloy', two((stand(a, dish(np.hypot(*a.T))), t))))
for q in windows:
    q = np.concatenate([q, q[:1]])
    m = q[:-1].mean(0)
    r = np.hypot(*q.T)
    x = dish(r)
    in1, in2 = m + (q - m) * .955, m + (q - m) * .80
    in2 = np.where((q @ np.array([-m[1], m[0]]))[:, None] < 0, m + (q - m) * .70, m + (q - m) * .90)
    WHEEL.append(('alloy', two(sheet(np.stack([stand(q, x), stand(in1, x - .006), stand(in2, x - .042)], 1)))))
for q in bolts:
    q = np.concatenate([q, q[:1]])
    WHEEL.append(('alloy', two(sheet(np.stack([stand(q, dish(np.hypot(*q.T))), stand(q, 0 * q[:, 0] + .022)], 1)))))
    m = q[:-1].mean(0)
    WHEEL.append(('steel dark', turn(lathe([(.0095, .020), (.0095, .034), (.006, .036), (.001, .036)], 12), at=(0, m[1], m[0]))))
WHEEL.append(('gloss', lathe([(.0265, .046), (.0265, .0535), (.024, .0550), (.001, .0555)], 32)))
WHEEL.append(('alloy', two(lathe([(RIM + .0035, .082), (RIM + .0050, .088), (RIM + .0010, .089), (RIM - .0040, .076), (RIM - .0005, .0705)], 96))))
WHEEL.append(('alloy dark', two(lathe([(RIM - .002, .070), (RIM - .012, .040), (RIM - .020, .0), (RIM - .020, -.085), (RIM + .004, -.090)], 96))))
WHEEL.append(('steel dark', two(lathe([(.140, .004), (.140, .014), (.075, .014), (.072, .024), (.030, .024)], 64))))
WHEEL.append(('steel dark', turn(pad((.05, .15, .10), .5), at=(.010, .035, .105))))
WHEEL.append(('under', two(lathe([(RIM - .021, -.075), (.03, -.075)], 48))))
WHEEL.append(('rubber', two(lathe([(RIM + .002, .080), (RIM + .010, .0935), (.232, .0985), (.236, .1000), (.262, .1035), (.285, .1010), (R - .012, .0920), (R - .003, .0820), (R, .0700), (R, .0360), (R - .007, .0350), (R - .007, .0290), (R, .0280), (R, .0040), (R - .007, .0030), (R - .007, -.0030), (R, -.0040), (R, -.0280), (R - .007, -.0290), (R - .007, -.0350), (R, -.0360), (R, -.0700), (R - .012, -.0920), (.262, -.1035), (RIM + .010, -.0935), (RIM + .002, -.080)], 120))))
TRACK = .776
# the same wheel for the light cars: its bolts, cap and tread are drawn, not made
RING = lambda n: np.array([(RIM * np.cos(b), RIM * np.sin(b)) for b in np.linspace(0, 2 * np.pi, n, endpoint=False)])
few = [spin(plan_(w), i * 2 * np.pi / 5) for i in range(5) for w in (W1, W2)]
a, t = fill(RING(40), .2, few)
PLAIN = [('alloy', two((stand(a, dish(np.hypot(*a.T))), t)))]
for q in few:
    q = np.concatenate([q, q[:1]])
    m = q[:-1].mean(0)
    PLAIN.append(('alloy', two(sheet(np.stack([stand(q, dish(np.hypot(*q.T))), stand(m + (q - m) * .84, dish(np.hypot(*q.T)) - .042)], 1)))))
PLAIN += [('alloy', two(lathe([(RIM + .0050, .088), (RIM - .0005, .0705)], 40))), ('alloy dark', two(lathe([(RIM - .002, .070), (RIM - .020, .0), (RIM - .020, -.085)], 28))), ('steel dark', two(lathe([(.140, .008), (.030, .012)], 20))), ('under', two(lathe([(RIM - .021, -.075), (.03, -.075)], 20))),
          ('rubber', two(lathe([(RIM + .004, .088), (.236, .1000), (.270, .1030), (R - .008, .0880), (R, .0660), (R, -.0660), (R - .012, -.0920), (.262, -.1030), (RIM + .004, -.088)], 40)))]
# for cars in the street: a dished plate that wears a picture of the wheel
FLAT = [('alloy', two(lathe([(RIM + .003, .080), (.130, .046), (.001, .052)], 18))), ('rubber', two(lathe([(RIM + .003, .084), (.262, .1020), (R, .0720), (R, -.0720), (RIM + .010, -.090)], 18)))]
for a in (0, c.BASE):
    for name_, some in (('wheel', WHEEL), ('plain wheel', PLAIN), ('flat wheel', FLAT)):
        for m, w_ in some:
            add(m, turn(w_, at=(TRACK - (.010 if m == 'rubber' else 0), R, a)), name=name_)
    for side in (1, -1):                                    # the badge on the cap reads the right way on both sides
        badge(lambda q, a=a, side=side: np.column_stack([side * (TRACK + .0550 + q[:, 2] * .25), R + q[:, 1], a - side * q[:, 0]]), .46, frame=False)

# ---------------------------------------------------------------- cabin
leon_cabin.build(add, two, aside, over, badge, region, IN, patch)

if __name__ == '__main__':
    out, by = {'@car': np.array('leon')}, {}
    INSIDE = {'dashboard', 'steering wheel', 'inside mirror', 'seat', 'rear seat', 'head rest', 'rear head rest', 'roof console', 'sun visor', 'shelf', 'console', 'arm rest', 'door pull', 'speaker', 'vent', 'glove box', 'column', 'stalk', 'knob', 'dials', 'needle', 'door card', 'door switch', 'gaiter', 'lever', 'hand brake', 'pedal', 'belt', 'tunnel'}
    for i, (m, n, (p, t)) in enumerate(PARTS):
        assert np.isfinite(p).all(), (m, n)
        out[f'{i}|{m}|{n}|p'], out[f'{i}|{m}|{n}|t'] = p.astype(np.float32), t.astype(np.int32)
        by[n] = by.get(n, 0) + len(t)
        if n in INSIDE or (n == 'floor' and m != 'under'):      # the sheet beneath the car is called `floor` too
            q = c.plain(np.abs(p[:, 0]), p[:, 1], p[:, 2]).max()
            if q > -.006:
                w_ = p[c.plain(np.abs(p[:, 0]), p[:, 1], p[:, 2]).argmax()]
                print(f'OUT OF THE CAR: {n} ({m}) by {q * 1000 + 6:.0f} mm at {np.round(w_, 2)}')
    np.savez(sys.argv[1], **out)
    print(sum(by.values()), 'triangles,', len(PARTS), 'parts', dict(sorted(by.items(), key=lambda q: -q[1])))
