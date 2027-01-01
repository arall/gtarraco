"""SEAT Leon III (5F): its sheets and outlines. Lengths and heights from leon_side.json; widths and what the side does not show read by eye from the photographs."""
import json
from pathlib import Path

import numpy as np

np.seterr(all='ignore')          # matmul on this machine warns of nothing

from cameras import project
from shell import Skin, curve, fair, gradient, inside, join, rounded, soft, surface
from side import Side

side = Side(Path(__file__).parent / 'leon_side.json')
L, WIDTH, H = side.D['size']
BASE = side.D['wheelbase']
FRONT, REAR = -.845, L - .845          # nose and tail from the front axle; how the overhangs share the true length follows the photograph
ARCH, TYRE, RIM = .366, .316, .2095
FRONT_END = -.866                      # how far the nose stands before the front axle: the published length shared out as the two number plates lie


def true(p):
    """Undoes the perspective of the photograph: the ends lie farther from the lens than the wheels."""
    s, y = side.metres(p)
    s = s * 1.093 if s < 0 else BASE + (s - BASE) * 1.075 if s > BASE else s
    return s, y - .021 * soft(.9, 1.45, y)


LINE = {k: np.array([true(p) for p in v]) for k, v in side.D['lines'].items()}

top = curve([(-1.0, .50), (-.86, .655), (-.76, .755), (-.68, .815), (-.44, .905), (-.15, .968), (.12, 1.005), (.29, 1.03), (.40, 1.075), (.53, 1.142), (.79, 1.268), (1.04, 1.368), (1.26, 1.421), (1.52, 1.45), (1.80, 1.459), (2.19, 1.450), (2.50, 1.425), (2.72, 1.398),
             (2.84, 1.362), (3.02, 1.225), (3.21, 1.075), (3.27, 1.005), (3.33, .90), (3.42, .70)])
nose = curve([(.15, -.80), (.22, -.822), (.30, -.835), (.42, -.843), (.52, -.845), (.62, -.838), (.70, -.80), (.80, -.70)])
tail = curve([(.20, 3.28), (.30, 3.35), (.40, 3.395), (.56, 3.418), (.70, 3.41), (.78, 3.375), (.92, 3.35), (1.02, 3.30), (1.10, 3.22)])
plan = curve([(-.90, .800), (-.60, .845), (-.30, .876), (0, .890), (.45, .897), (1.2, .905), (1.9, .905), (2.636, .899), (3.0, .876), (3.42, .815)])
belt = curve([(-.90, .70), (-.5, .82), (-.2, .90), (.35, .955), (.9, .99), (1.57, 1.02), (2.29, 1.06), (2.6, 1.10), (3.0, 1.06), (3.4, 1.0)])
shoulder = curve([(-.90, .64), (-.35, .80), (.12, .85), (.48, .876), (1.57, .902), (2.55, .955), (3.0, .975), (3.4, .97)])
crease = curve([(-.9, .33), (.5, .345), (1.5, .39), (2.15, .49), (2.5, .53), (3.4, .55)])
crown = curve([(-.9, .16), (-.4, .15), (.3, .10), (.9, .12), (1.8, .13), (2.7, .15), (3.4, .12)])
bow = curve([(-.9, .10), (-.2, .10), (.35, .30), (.9, .26), (1.3, .05), (2.3, -.02), (2.75, -.20), (3.2, -.24), (3.4, -.24)])


wide_belt = curve([(-.9, .70), (-.2, .76), (.34, .775), (1.0, .765), (1.58, .75), (2.1, .755), (2.55, .755), (3.0, .71), (3.4, .60)])
wide_roof = curve([(-.9, .50), (.3, .53), (1.06, .57), (1.62, .565), (2.1, .555), (2.6, .535), (2.9, .505), (3.4, .42)])
RAIL = 1.37                                                # height at which wide_roof is told
SHAPE = {'nose 2': .20, 'nose 4': .34, 'tail 2': .16, 'tail 4': .26, 'bulge': .10}
CURVES = ('top', 'nose', 'tail', 'plan', 'belt', 'shoulder', 'crown', 'bow', 'wide_belt', 'wide_roof')
_fit = Path(__file__).parent / 'leon_fit.json'             # written by fit.py from the photographs
if _fit.exists():
    _d = json.loads(_fit.read_text())
    SHAPE.update(_d['shape'])
    globals().update({n: curve(v) for n, v in _d['curves'].items() if n in CURVES})


# The flank, from the joints of the doors where two photographs of one car see them: nearly flat, drawn in towards the shoulder, an edge at its foot.
flank_ = fair([(-.9, .735), (-.5, .775), (0, .842), (.45, .856), (1.0, .857), (1.535, .851), (2.1, .843), (2.636, .820), (3.0, .775), (3.42, .700)])
draw = curve([(-.9, .010), (.45, .013), (1.535, .014), (2.4, .016), (3.4, .012)])      # how far it is drawn in .2 m above its widest place
MIDDLE = .62
upper = curve([(-.9, .7227), (-.35, .835), (.1, .861), (.21, .863), (.45, .868), (.73, .872), (1.26, .877), (1.55, .876), (1.9, .870), (3.4, .862)])      # the edge from the wing to the rear door
back = curve([(1.5, .895), (2.10, .928), (2.33, .942), (2.53, .953), (2.86, .969), (3.13, .980), (3.4, .984)])      # the one that begins over the rear handle
lower = curve([(.3, .345), (.5, .352), (.72, .361), (1.06, .377), (1.53, .391), (1.98, .400), (2.3, .404)])          # the edge at the foot of the doors
CURVES += ('flank_', 'draw')
if _fit.exists():
    globals().update({n: globals()[n].make(v) for n, v in _d['curves'].items() if n in ('flank_', 'draw')})


def half(s, y):
    """Half the width of the side at a height."""
    s, y = np.broadcast_arrays(np.asarray(s, float), np.asarray(y, float))
    b, k = belt(s), draw(s)
    w = flank_(s) - k * ((np.maximum(y, MIDDLE) - MIDDLE) / .2) ** 2 - .0075 * ((MIDDLE - np.minimum(y, MIDDLE)) / .2) ** 2
    # a wedge stands out over the foot of the doors: flat above its edge, drawn in below
    f = soft(.48, .85, s) * soft(2.24, 1.85, s)
    l = lower(s)
    w = w + .015 * f * np.where(y > l, np.maximum(1 - (y - l) / (.010 + .056 * f), 0), np.maximum(1 - (l - y) / .078, 0))
    door = soft(.36, .40, s) * soft(2.30, 2.16, s)
    w = w + .006 * door * soft(.302, .297, y) - .040 * soft(.292, .19, y)
    for a in (0, BASE):                                    # the wings swell towards the wheels up to an edge, and turn in from there
        r = np.hypot(s - a, y - TYRE) - ARCH
        w = w + (.013 * soft(.30, .066, r) - .013 * np.clip((.066 - r) / .066, 0, 1)) * soft(.80, .70, y)
    glass = wide_belt(s) + (wide_roof(s) - wide_belt(s)) * np.maximum(y - b, 0) / np.maximum(RAIL - b, .15) + SHAPE['bulge'] * np.maximum(y - b, 0) * (RAIL - y)

    def shoulder_(h, lip):
        at = flank_(s) - k * ((h - MIDDLE) / .2) ** 2
        u = np.clip((y - h) / np.maximum(b - h, .03), 0, 1)
        t = .9 * u + .1 * u * u
        below = w + lip * np.exp(-np.maximum(h - y, 0) / .024)
        return np.where(y > h, (at + lip) * (1 - t) + glass * t, below)
    m = soft(1.80, 2.30, s)
    return shoulder_(upper(s), .0050 * soft(-.25, .25, s)) * (1 - m) + shoulder_(back(s), .0045 * soft(3.35, 2.9, s)) * m


def body(x, y, s):
    a = np.abs(x)
    sides = (a - half(s, y)) * .97
    q = s - bow(s) * a * a
    e = 1e-3
    slope = (top(q + e) - top(q - e)) / (2 * e)
    above = (y - top(q) + crown(s) * a * a + .05 * a ** 4) / np.sqrt(1 + slope * slope)
    # two folds run up the bonnet
    above = above + .010 * soft(.10, 0, np.abs(a - (.40 + .22 * soft(-.7, .3, s)))) * soft(-.75, -.4, s) * soft(.32, .15, s)
    before = (nose(y) + SHAPE['nose 2'] * a * a + SHAPE['nose 4'] * a ** 4 - s) * .95
    behind = (s - tail(y) + SHAPE['tail 2'] * a * a + SHAPE['tail 4'] * a ** 4) * .95
    f = join(sides, above, np.where(s < .4, .09, .11))
    f = join(f, before, .10)
    return join(f, behind, .11)


def normal(p):
    g, l = gradient(body, p, 4e-3)                         # wide enough to run smooth over the grid
    return g / l


CAMS = json.loads((Path(__file__).parent / 'leon_cameras.json').read_text())['cameras']
piece = lambda left, top, k, pts: [[left + x / k, top + y / k] for x, y in pts]      # lines read in an enlarged piece of a photograph


bend = lambda line, r=14: rounded(line, r)


def seen(photo, line, reach=lambda p: np.full(len(p), -9.)):
    """Metres to an outline in a photograph, less than 0 within. The photographs show the left side; `reach` is less than 0 where it may count."""
    cam, line = CAMS[photo], np.asarray(line, float)

    def f(p):
        q = p * [-1, 1, 1]
        deep = np.maximum((q - cam['eye']) @ np.array(cam['R'])[2], .1)
        return np.maximum(inside(line, project(cam, q)) * deep / cam['f'], reach(p))
    return f


before = lambda s0: (lambda p: p[:, 2] - s0)
after = lambda s0: (lambda p: s0 - p[:, 2])
flank = lambda p: .42 - p[:, 0]

SCREEN = [(483, 328), (571, 345), (735, 353), (918, 360), (1035, 358), (1060, 352), (1105, 312), (1160, 250), (1212, 178), (1226, 158), (1205, 150), (1122, 143), (980, 138), (878, 140), (775, 150), (640, 228)]
BONNET = [(488, 556), (556, 547), (727, 515), (801, 464), (898, 421), (1020, 393), (1085, 387), (1060, 330), (735, 330), (483, 310), (190, 500), (200, 528)]
SEAL = piece(470, 480, 4, [(70, 562), (150, 462), (250, 355), (345, 267), (520, 222), (760, 186), (1010, 148), (1280, 116), (1562, 92), (1470, 200), (1360, 325), (1250, 442), (1180, 515), (1130, 545), (1080, 555), (990, 546), (870, 524), (780, 507), (720, 505), (600, 512), (400, 531), (230, 548)])
FRAME = piece(190, 510, 5, [(65, 97), (85, 82), (105, 80), (500, 92), (900, 128), (1300, 178), (1445, 200), (1475, 212), (1490, 232), (1420, 300), (1300, 425), (1190, 540), (1135, 590), (1090, 612), (1030, 616), (800, 604), (500, 572), (300, 545), (190, 522), (150, 505), (118, 470), (90, 410), (72, 300), (62, 180)])
INTAKE = piece(110, 600, 2.5, [(88, 330), (92, 255), (110, 232), (140, 226), (225, 235), (500, 268), (760, 300), (850, 308), (920, 320), (970, 345), (1010, 395), (1060, 470), (1115, 547), (960, 535), (700, 510), (400, 468), (180, 428), (90, 408)])
FOG = piece(110, 600, 2.5, [(1180, 362), (1520, 362), (1560, 372), (1590, 395), (1730, 528), (1370, 543), (1330, 525), (1250, 440)])
WASHER = piece(110, 600, 2.5, [(1255, 100), (1262, 88), (1310, 45), (1330, 37), (1385, 45), (1400, 52), (1402, 65), (1375, 92), (1340, 102), (1265, 107)])
TAIL = piece(1070, 390, 5, [(50, 165), (60, 140), (110, 118), (740, 105), (1200, 120), (1640, 132), (1700, 150), (1722, 185), (1700, 220), (1360, 458), (1000, 487), (345, 505), (300, 480), (150, 335), (55, 195)])
WINDOW = piece(1080, 120, 2.5, [(50, 183), (150, 165), (540, 120), (900, 105), (1160, 120), (1190, 125), (1585, 470), (1400, 520), (1180, 565), (265, 570), (160, 370)])
HATCH = piece(1080, 120, 2.5, [(28, 150), (40, 112), (70, 96), (300, 45), (700, 20), (1100, 35), (1300, 130), (1760, 570), (1740, 790), (1700, 885), (1650, 912), (1200, 965), (720, 1020), (650, 1005), (560, 965), (480, 918), (355, 730), (345, 690), (265, 570), (160, 370), (50, 183)])
REFLECTOR = piece(980, 480, 2.3, [(430, 602), (755, 578), (715, 630), (640, 635), (470, 632), (445, 618)])
SKIRT = piece(980, 480, 2.3, [(240, 712), (300, 730), (680, 706), (740, 660), (820, 635), (1200, 580), (1600, 515), (1800, 485), (1900, 480), (1900, 900), (240, 900)])
RECESS = piece(980, 480, 2.3, [(795, 512), (940, 330), (985, 292), (1050, 270), (1400, 228), (1700, 185), (1790, 188), (1830, 220), (1895, 345), (1900, 395), (1500, 440), (1100, 482), (900, 502)])
side_px = side.D['lines']
SIDE = side_px['glass'][:-1]
JOINTS = {n: np.array(v) for n, v in json.loads((Path(__file__).parent / 'leon_joints.json').read_text())['joints'].items()}
JOINT = {n: v[:, :2] for n, v in JOINTS.items()}      # (s, y) from below
DOOR_1 = np.concatenate([[(JOINT['A'][0, 0] + .001, .296)], JOINT['A'], [(.52, 1.05), (1.60, 1.05)], JOINT['B'][::-1], [(JOINT['B'][0, 0], .312)]])
DOOR_2 = np.concatenate([[(JOINT['B'][0, 0], .312)], JOINT['B'], [(1.62, 1.10), (1.66, 1.40), (2.36, 1.40), (2.452, 1.116), (2.513, 1.070), (2.531, 1.036), (2.542, 1.002), (2.539, 0.972)], JOINT['C'][::-1],
                         [(2.034, .3255), (2.012, .3212), (1.985, .3190), (1.90, .3172)]])
# for the game (which.py): the driver's door as far as its window, with the frame of its window, and what moves
GAME, DOOR_FOOT = 'seat_leon_3', (.296, .312)
_foot, _rear = [(JOINT['A'][0, 0], DOOR_FOOT[0]), *JOINT['A'].tolist()], [*JOINT['B'][::-1].tolist(), (JOINT['B'][0, 0], DOOR_FOOT[1])]
SHEET = np.array([*_foot, (.50, 1.05), (1.585, 1.05), *_rear])
WHOLE = np.array([*_foot, (.482, 1.50), (1.640, 1.50), (1.621, 1.367), *_rear])
STEERING, PLATES = ([-.352, .944, 1.000], .40), (.4765, .538)
CARDS = {}
VIEWS = {'front': ('photos/front.jpg', [0, 0, 1920, 987]), 'rear': ('photos/rear.jpg', [0, 0, 1920, 1003]), 'cabin': ('inside/style_leather.jpg', [0, 0, 1920, 1280])}
WING = [(860, 503), (905, 533), (960, 563), (990, 640), (700, 760), (700, 628), (741, 618), (790, 590)]
BUMPER = [(1123, 486), (1006, 571), (985, 594), (900, 800), (1500, 900), (1400, 560), (1270, 487)]


def split_px(y):
    return np.interp(y, [437, 576, 640], [1075, 1062, 1052])


def panes(p):
    """The glass within its black frame: apart at the pillar and before the small rear pane."""
    q = p * [-1, 1, 1]
    cam = CAMS['red5']
    px, m = project(cam, q), np.maximum((q - cam['eye']) @ np.array(cam['R'])[2], .1) / cam['f']
    x, y = px.T
    post = 16 - np.abs(x - split_px(y))
    (a, b), (u, v) = (1367, 455), (1402, 545)
    quarter = 5 - np.abs((x - a) * (v - b) - (y - b) * (u - a)) / np.hypot(u - a, v - b)
    front = 668 - x + (y - 590) * -.9                      # the corner before the mirror is black
    return np.maximum.reduce([inside(np.array(SIDE, float), px) + 7, post, quarter, front]) * m


HANDLES = ((1.308, 1.529, .822), (2.187, 2.410, .852))        # from, to, height
CHIN = piece(110, 600, 2.5, [(-60, 425), (20, 452), (400, 528), (800, 575), (1180, 602), (1840, 562), (1990, 545), (1990, 900), (-60, 900)])
_recess = seen('rear', bend(RECESS, 18), after(3.0))
_intake = seen('front', bend(INTAKE, 8), before(-.45))
plain = body


def body(x, y, s):
    """The solid with what is pressed into its bumpers."""
    x, y, s = np.broadcast_arrays(np.asarray(x, float), y, s)
    f = plain(x, y, s)
    out = np.array(f, float)
    for where, press, deep, wide in (((s > 3.05) & (y < .80), _recess, .034, .045), ((s < -.5) & (y < .56), _intake, .016, .030)):
        if where.any():
            p = np.stack([np.abs(x[where]), y[where], s[where]], 1)
            out[where] += deep * soft(.004, -wide, press(p)) * .9
    for a, b, h in HANDLES:                                # hollows behind the handles
        r = ((s - (a + b) / 2) / .082) ** 2 + ((y - h + .004) / .034) ** 2
        out += np.where((r < 1) & (np.abs(x) > .6), .022 * (1 - np.minimum(r, 1)) ** 2, 0)
    return out


def lay(p):
    """Points near the solid moved onto it."""
    p = np.array(p, float)
    for _ in range(4):
        g, l = gradient(body, p)
        p -= np.clip(body(*p.T)[:, None] / l, -.02, .02) * g / l
    return p


def build(cell=.012):
    p, t = surface(body, (-.03, .12, FRONT - .16), (.99, 1.52, REAR + .16), cell)
    k = Skin(p, t)
    k.split(-k.p[:, 0])
    keep = k.middle()[:, 0] > 0
    k.t, k.of = k.t[keep], k.of[keep]
    side_ = lambda p: (p[:, 0] > .55) & (np.abs(p[:, 0] - half(p[:, 2], p[:, 1])) < .02)
    for line, a, b in ((upper, -.05, 2.15), (back, 1.95, 3.2), (lower, .50, 2.22), (lambda s: lower(s) + .010 + .056 * soft(.48, .85, s) * soft(2.24, 1.85, s), .50, 2.22), (lambda s: 0 * s + .299, .37, 2.28)):
        k.score(lambda p: p[:, 1] - line(p[:, 2]), .0045, lay, where=lambda p: side_(p) & (p[:, 2] > a) & (p[:, 2] < b))
    for a in (0, BASE):
        k.score(lambda p: np.hypot(p[:, 2] - a, p[:, 1] - TYRE) - ARCH - .066, .0045, lay, where=lambda p: side_(p) & (p[:, 1] < .80))
    k.score(lambda p: _recess(p) + .021, .019, lay, where=lambda p: (p[:, 2] > 3.05) & (p[:, 1] < .80))      # lip and foot of the hollow round the rear plate
    nose_, stern = before(-.25), after(2.88)
    lid = lambda p: np.maximum.reduce([p[:, 2] - 1.5, .1 - p[:, 2], .9 - p[:, 1]])
    lift = lambda p: np.maximum(2.55 - p[:, 2], .9 - p[:, 1])
    grow = lambda f, m: (lambda p: f(p) + m)
    k.region('chrome', seen('front', FRAME, nose_))
    k.region('grille', grow(seen('front', FRAME, nose_), .010))
    k.region('intake', seen('front', bend(INTAKE, 5), nose_))
    k.region('fog', seen('front', bend(FOG, 3), nose_))
    k.region('headlamp', seen('front', SEAL, nose_))
    k.region('taillamp', seen('rear', bend(TAIL, 3), after(2.85)))
    k.region('skirt', seen('rear', SKIRT, after(2.95)))
    k.region('skirt', seen('front', CHIN, before(-.30)))
    k.region('reflector', seen('rear', bend(REFLECTOR, 1), after(2.9)))
    k.region('trim', seen('red5', SIDE, flank))
    k.region('side glass', lambda p: np.maximum(panes(p), flank(p)))
    k.region('trim', seen('front', bend(SCREEN, 5), lid))
    k.region('windscreen', grow(seen('front', bend(SCREEN, 5), lid), .022))
    k.region('trim', seen('rear', bend(WINDOW, 4), lift))
    k.region('rear glass', grow(seen('rear', bend(WINDOW, 4), lift), .020))
    # what is cut away comes last: a skirt laid over it would bring it back
    sill = curve([(-.86, .222), (-.45, .205), (.35, .232), (2.3, .245), (3.0, .235), (3.45, .27)])
    k.region('gone', lambda q: q[:, 1] - sill(q[:, 2]))
    for a in (0, BASE):
        k.region('gone', lambda q, a=a: np.maximum(np.hypot(q[:, 2] - a, q[:, 1] - TYRE) - ARCH, .5 - q[:, 0]))
    k.region('gone', seen('front', np.array(CHIN) + [0, 13], before(-.30)))
    painted = lambda m: k.of == 0
    out = lambda m, n: painted(m) & (m[:, 0] > .5) & (m[:, 1] < 1.14)
    for photo, line, where in ((None, DOOR_1, out), (None, DOOR_2, out), ('front', BONNET, lambda m, n: painted(m) & (n[:, 1] > .2) & (m[:, 2] < .6)), ('front', WASHER, lambda m, n: painted(m) & (m[:, 2] < -.45)),
                               ('front', WING, lambda m, n: painted(m) & (m[:, 2] < -.12) & (m[:, 2] > -.42) & (m[:, 1] > .60) & (m[:, 0] > .7)), ('rear', HATCH, lambda m, n: painted(m) & (m[:, 2] > 2.55)),
                               ('rear', BUMPER, lambda m, n: painted(m) & (m[:, 2] > 2.9) & (m[:, 2] < 3.12) & (m[:, 1] > .60) & (m[:, 0] > .6))):
        k.groove(seen(photo, line) if photo else (lambda p, line=line: inside(line, p[:, [2, 1]])), normal, where=where)
    keep = k.of != k.names.index('gone')
    k.t, k.of = k.t[keep], k.of[keep]
    return k


if __name__ == '__main__':
    import sys
    import time
    begun = time.time()
    k = build(float(sys.argv[2]) if len(sys.argv) > 2 else .012)
    np.savez(sys.argv[1], p=k.p, t=k.t, of=k.of, names=np.array(k.names), n=normal(k.p))
    print(f'{len(k.t)} triangles for a half, {time.time() - begun:.0f} s;', {n: int((k.of == i).sum()) for i, n in enumerate(k.names)})
