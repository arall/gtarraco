"""SEAT Ibiza (6J) of 2008 to 2012, five doors: its sheets and outlines. The flank follows the joints of the doors (ibiza4_joints.json); the pair of photographs shows the car's right side, `side` and `frside` the left of two others."""
import json
from pathlib import Path

import numpy as np

np.seterr(all='ignore')          # matmul on this machine warns of nothing

from cameras import project, ray
from shell import Skin, curve, fair, gradient, inside, join, rounded, soft, surface
from side import Side

HERE = Path(__file__).parent
side = Side(HERE / 'ibiza4_side.json')
L, WIDTH, H = side.D['size']
BASE = side.D['wheelbase']
FRONT_END = -.842                      # chrome of the grille on both halves of f09 crosses at -.841, the step of the rear bumper in r09 at 3.18 beside the middle: the published length lies between
FRONT, REAR = FRONT_END, FRONT_END + L
ARCH, TYRE, RIM = .362, .288, .2075       # TYRE: of the loaded wheel, hub over road; free it is .3015 (185/60 R15)

def glide(a, b, v):
    """As `soft`, but its bend too begins and ends at nothing: for what light glides along."""
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


top = curve([(-1, .491), (-.86, .631), (-.78, .743), (-.68, .799), (-.55, .849), (-.38, .909), (-.19, .953), (0, .986), (.14, 1.004), (.22, 1.026), (.38, 1.109), (.6, 1.223), (.82, 1.318), (.94, 1.358), (1.06, 1.388), (1.28, 1.421), (1.64, 1.436),
             (2.05, 1.424), (2.42, 1.393), (2.51, 1.379), (2.565, 1.325), (2.72, 1.258), (2.93, 1.121), (3.06, 1.021), (3.12, .946), (3.24, .691)])
nose = fair([(.141, -.765), (.25, -.812), (.37, -.832), (.49, -.840), (.60, -.836), (.70, -.805), (.791, -.735)])
stern_ = curve([(.191, 3.18), (.291, 3.212), (.411, 3.225), (.511, 3.225), (.591, 3.205), (.671, 3.16), (.751, 3.135), (.841, 3.125), (.911, 3.11), (.991, 3.075), (1.091, 3)])
belt = fair([(-.9, .640), (-.38, .790), (-.1, .850), (.30, .901), (.62, .925), (.98, .949), (1.47, .981), (1.95, 1.022), (2.13, 1.046), (2.35, 1.078), (2.60, 1.085), (2.9, 1.050), (3.2, .985)])      # the foot of the glass as `side` shows it: the metal bends there, so fit.py leaves it alone
crown = fair([(-.9, .12), (-.4, .12), (.3, .07), (.9, .09), (1.5, .16), (2.4, .17), (2.9, .14), (3.2, .10)])
bow = fair([(-.9, .10), (-.2, .05), (.35, .08), (.9, .05), (1.4, 0), (2.2, -.10), (2.6, -.30), (3.2, -.34)])
wide_belt = fair([(-.9, .58), (-.38, .690), (.216, .723), (.43, .738), (1.0, .750), (1.47, .751), (2.0, .735), (2.35, .695), (2.7, .660), (3.2, .54)])
wide_roof = curve([(-.9, .48), (.3, .55), (.94, .566), (1.5, .588), (2.1, .575), (2.5, .535), (2.9, .47), (3.2, .40)])
RAIL = 1.331                                               # height at which wide_roof is told
SHAPE = {'nose 2': .33, 'nose 4': .40, 'beak': .05, 'brow': .10, 'eye': .02, 'tail 2': .20, 'tail 4': .48, 'tail low': .10, 'ledge': .035, 'bulge': .10}      # tail low: how the corners of the rear bumper are drawn in below

# The flank below its edges, as the joints tell: widest at MIDDLE, drawn in above and below it by so much in .2 m
MIDDLE = .661
flank_ = fair([(-.85, .690), (-.45, .785), (-.05, .824), (.55, .833), (1.43, .8445), (2.15, .828), (2.70, .808), (3.25, .715)])
draw = fair([(-.9, .012), (.39, .007), (1.0, .013), (1.43, .024), (2.38, .0195), (3.3, .020)])
under = fair([(-.9, .010), (.39, .0062), (1.0, .0125), (1.43, .0155), (2.05, .0130), (3.3, .012)])
lean = fair([(-.9, .075), (-.55, .080), (-.25, .060), (.05, .022), (.35, 0), (1.4, 0), (2.4, 0), (2.85, .028), (3.25, .025)])      # before and behind the doors the metal over the wheels leans in
CURVES = ('top', 'nose', 'stern_', 'crown', 'bow', 'wide_belt', 'wide_roof', 'flank_', 'lean')
_fit = HERE / 'ibiza4_fit.json'                            # written by fit.py from the photographs
if _fit.exists():
    _d = json.loads(_fit.read_text())
    SHAPE.update(_d['shape'])
    globals().update({n: globals()[n].make(v) for n, v in _d['curves'].items() if n in CURVES})
upper = curve([(-.9, .736), (-.55, .786), (-.35, .803), (-.1, .802), (.12, .799), (.39, .787), (.72, .759), (1.09, .735), (1.43, .709), (1.72, .688), (3.3, .681)])      # the edge from the headlamp down to the rear door
back = curve([(1.2, .791), (1.48, .831), (1.82, .893), (2.12, .931), (2.38, .944), (2.56, .959), (2.76, .967), (3.2, .966)])      # the one over the rear handle to the tail lamp
high = curve([(.3, .336), (.45, .346), (.64, .373), (.89, .3925), (1.17, .395), (1.42, .385), (1.69, .3725), (1.95, .362), (2.2, .356)])      # the wedge at the foot of the doors: its upper line, where it is deepest
low = curve([(.3, .331), (.47, .333), (.84, .339), (1.21, .343), (1.42, .35), (1.93, .3585), (2.2, .355)])      # and its edge below
FOOT = .274                                                # of the doors
turn = curve([(-.9, 1.1), (.39, 1.12), (1.0, 1.55), (1.43, 1.90), (1.8, 1.9)])      # how the metal goes from the upper edge to the glass: 1 straight, 2 in a bow


def ledge(y):
    """The step of the rear bumper over its plate."""
    return SHAPE['ledge'] * glide(.68, .60, y) * glide(.38, .55, y)


def tail(y):
    """s of the rear end in the middle, step and all: fit.py holds the published length by it."""
    return stern_(y) + ledge(y)


def half(s, y):
    """Half the width of the side at a height."""
    s, y = np.broadcast_arrays(np.asarray(s, float), np.asarray(y, float))
    b, k, hi, lo = belt(s), draw(s), high(s), low(s)
    w = flank_(s) - k * (np.maximum(y - MIDDLE, 0) / .2) ** 2 - under(s) * (np.maximum(MIDDLE - np.maximum(y, hi), 0) / .2) ** 2
    w = w - lean(s) * glide(.48, .82, y)
    gap = np.maximum(hi - lo, 1e-3)
    out = .48 * gap * soft(.40, .55, s) * soft(2.08, 1.85, s)
    w = w + out * np.where(y > lo, np.clip((hi - y) / gap, 0, 1), np.clip(1 - .35 * (lo - y) / .075, 0, 1))
    w = w - .030 * soft(FOOT, .18, y)
    for a in (0, BASE):                                    # the wings swell towards the wheels up to an edge, and turn in from there
        r = np.hypot(s - a, y - TYRE) - ARCH
        w = w + (.005 * glide(.40, .045, r) - .003 * np.clip((.045 - r) / .045, 0, 1)) * glide(TYRE, TYRE + .26, y) * glide(.82, .60, y)
    e = .04 + .50 * glide(.42, .05, s) + .40 * glide(2.00, 2.45, s)      # the bend at the foot of the glass is sharp along the doors and runs out over both wings
    up = .5 * (y - b + np.sqrt((y - b) ** 2 + (.10 * e) ** 2))
    glass = wide_belt(s) + (wide_roof(s) - wide_belt(s)) * up / np.maximum(RAIL - b, .15) + SHAPE['bulge'] * up * (RAIL - y)

    def over(h, bent, lip):
        at = flank_(s) - k * (np.maximum(h - MIDDLE, 0) / .2) ** 2 - lean(s) * glide(.48, .82, h)
        v = 1 - np.maximum(y - h, 0) / (.5 * (b - h + np.sqrt((b - h) ** 2 + .0009)))      # never nothing, and without a jump where belt and edge come together over the front wheel
        u = 1 - (v + np.sqrt(v * v + e * e)) / (1 + np.sqrt(1 + e * e))
        t = bent(np.clip(u, 0, 1))
        return np.where(y > h, (at + lip) * (1 - t) + glass * t, w + lip * np.exp(-np.maximum(h - y, 0) / .014))
    m = glide(1.15, 2.20, s)
    return over(upper(s), lambda u: u ** turn(s), .0038 * glide(-.40, -.10, s)) * (1 - m) + over(back(s), lambda u: 1 - (1 - u) ** 1.55, .0038 * glide(2.95, 2.70, s)) * m


def body(x, y, s):
    a = np.abs(x)
    sides = (a - half(s, y)) * .97
    q = s - bow(s) * a * a
    e = 1e-3
    slope = (top(q + e) - top(q - e)) / (2 * e)
    above = (y - top(q) + crown(s) * a * a + .05 * a ** 4) / np.sqrt(1 + slope * slope)
    eye = SHAPE['eye'] * glide(.08, .33, a) * glide(.72, .42, a) * glide(.50, .64, y) * glide(.84, .70, y)      # the lamps lie a little hollow
    front = (nose(y) + eye + SHAPE['beak'] * (np.sqrt(a * a + .0064) - .08) + SHAPE['brow'] * a * a * glide(.48, .74, y) + SHAPE['nose 2'] * a * a + SHAPE['nose 4'] * a ** 4 - s) * .95
    fade = ledge(y) * glide(.40, .78, a)                   # towards the corners the step dies out
    behind = (s - tail(y) + fade + SHAPE['tail 2'] * a * a + SHAPE['tail 4'] * a ** 4 + SHAPE['tail low'] * a * a * soft(.60, .36, y)) * .95
    f = join(sides, above, .06 + .03 * glide(-.10, .55, s))
    f = join(f, front, .035)
    return join(f, behind, .09)


def normal(p):
    g, l = gradient(body, p, 4e-3)                         # wide enough to run smooth over the grid
    n, q = g / l, np.asarray(p, float) * [1, 1, 1]
    sharp = np.max([c.out(q) / c.high for c in CREASES], axis=0) > .5
    if sharp.any():                                        # but not over a crease, which it would blunt
        g, l = gradient(body, q[sharp], 1.2e-3)
        n[sharp] = g / l
    return n


CAMS = json.loads((HERE / 'ibiza4_cameras.json').read_text())['cameras']
SIDES = {'f09': 1, 'r09': 1, 'side': -1, 'frside': -1}     # of the car, that a photograph shows
piece = lambda left, top, k, pts: [[left + x / k, top + y / k] for x, y in pts]      # lines read in an enlarged piece of a photograph
bend = lambda line, r=14: rounded(line, r)


def seen(photo, line, reach=lambda p: np.full(len(p), -9.)):
    """Metres to an outline in a photograph, less than 0 within; `reach` is less than 0 where it may count."""
    cam, line, way = CAMS[photo], np.asarray(line, float), [SIDES[photo], 1, 1]

    def f(p):
        q = p * way
        deep = np.maximum((q - cam['eye']) @ np.array(cam['R'])[2], .1)
        return np.maximum(inside(line, project(cam, q)) * deep / cam['f'], reach(p))
    return f


def onto(photo, px, x):
    """(s, y) of pixels on an upright plane at half width x: for lines that the side shows."""
    e, d = ray(CAMS[photo], np.array(px, float))
    t = (x * SIDES[photo] - e[0]) / d[:, 0]
    return (e + d * t[:, None])[:, [2, 1]]


before = lambda s0: (lambda p: p[:, 2] - s0)
after = lambda s0: (lambda p: s0 - p[:, 2])
flank = lambda p: .40 - p[:, 0]

SCREEN = [(488, 160), (502, 161.5), (600, 150), (700, 142), (820, 135.5), (950, 135), (1060, 139), (1131, 144), (1200, 192), (1300, 277), (1400, 370), (1445, 403), (1410, 419), (1300, 425), (1150, 440), (950, 455), (800, 466), (690, 467), (643, 459), (621, 445), (598, 413), (568, 354), (545, 289), (518, 225)]
BONNET = [(643, 460), (622, 464), (603, 480), (592, 497), (584, 521), (640, 545), (710, 578), (800, 632), (880, 680), (934, 713), (960, 719), (1019, 733), (1100, 749), (1180, 768), (1330, 801), (1420, 790), (1701, 742), (1740, 700), (1790, 630), (1700, 520), (1460, 401), (1410, 412), (1300, 419), (1150, 434), (950, 449), (800, 460), (690, 461)]      # its rear edge runs under the seal of the windscreen, or both would be cut twice
LAMP = piece(800, 680, 3.2, [(40, 50), (65, 35), (120, 50), (300, 95), (500, 135), (700, 185), (960, 235), (1130, 270), (1230, 310), (1330, 400), (1440, 520), (1540, 610), (1562, 645), (1545, 672), (1500, 682), (1300, 684), (1000, 668), (760, 632), (640, 597), (560, 560), (450, 490), (330, 400), (200, 285), (90, 185), (35, 145)])
FRAME = piece(1310, 720, 3.6, [(72, 285), (74, 262), (92, 240), (330, 190), (640, 135), (1000, 85), (1370, 62), (1395, 70), (1413, 100), (1415, 150), (1400, 300), (1365, 440), (1320, 540), (1270, 600), (1200, 645), (1000, 705), (800, 745), (600, 762), (520, 750), (450, 710), (380, 650), (280, 530), (150, 390), (85, 310)])
MESH = piece(1310, 720, 3.6, [(98, 290), (110, 275), (250, 248), (640, 175), (1000, 118), (1380, 88), (1392, 100), (1393, 170), (1370, 300), (1325, 430), (1280, 510), (1230, 565), (1150, 605), (1000, 645), (800, 685), (600, 710), (520, 705), (440, 670), (370, 600), (280, 490), (150, 335)])      # within its chrome
INTAKE = [(1158, 1055), (1250, 1050), (1355, 1046), (1540, 1010), (1732, 968), (1815, 932), (1800, 975), (1775, 1030), (1745, 1080), (1715, 1105), (1650, 1130), (1550, 1153), (1400, 1178), (1340, 1180), (1310, 1168), (1260, 1130)]
FOG = piece(620, 780, 2, [(500, 462), (525, 458), (640, 475), (780, 495), (860, 520), (930, 565), (1050, 660), (1190, 755), (1000, 765), (760, 750), (560, 725), (412, 698), (430, 620), (455, 530), (480, 480)])
CHIN = [(735, 1132), (790, 1172), (880, 1198), (1060, 1219), (1250, 1216), (1290, 1200), (1340, 1198), (1500, 1178), (1650, 1143), (1740, 1103), (1900, 1000), (1900, 1400), (600, 1400)]
TAIL = piece(880, 560, 3, [(95, 300), (120, 275), (200, 235), (470, 155), (700, 105), (880, 80), (950, 78), (1000, 100), (1018, 115), (1020, 190), (1000, 330), (960, 500), (930, 570), (800, 590), (500, 612), (210, 612), (170, 530), (110, 390), (93, 340)])
WINDOW = [(1070, 543), (1000, 548), (900, 552), (760, 548), (600, 540), (450, 527), (300, 510), (230, 500), (190, 485), (215, 440), (270, 375), (330, 310), (375, 262), (415, 238), (435, 240), (560, 224), (700, 222), (850, 228), (1000, 240), (1104, 257), (1127, 265), (1145, 277), (1156, 295), (1158, 310), (1150, 345), (1125, 405), (1100, 465)]
HATCH = [(421, 214), (600, 192), (750, 188), (900, 190), (1050, 203), (1147, 215), (1120, 230), (1104, 257), (1127, 265), (1145, 277), (1156, 295), (1158, 310), (1150, 345), (1125, 405), (1100, 465), (1070, 543), (1035, 613), (950, 764), (918, 815), (882, 860), (840, 873), (720, 872), (550, 857), (400, 840), (300, 825), (215, 800), (185, 775), (172, 730), (165, 686), (100, 600), (187, 484), (300, 340), (415, 238)]
RECESS = [(160, 980), (190, 940), (225, 922), (290, 925), (500, 950), (720, 985), (800, 1000), (850, 1040), (880, 1100), (870, 1135), (700, 1130), (400, 1090), (240, 1060), (150, 1020)]
REFLECTOR = piece(850, 820, 3, [(8, 828), (150, 840), (450, 855), (610, 862), (680, 878), (718, 900), (600, 908), (300, 922), (60, 915)])
FLAP = piece(1220, 520, 7, [(170, 310), (180, 250), (215, 205), (280, 192), (350, 200), (450, 240), (560, 315), (660, 385), (690, 430), (715, 530), (725, 650), (715, 800), (700, 930), (670, 1030), (620, 1095), (540, 1135), (470, 1110), (400, 1040), (340, 930), (285, 790), (245, 610), (235, 490)])      # of the fuel, on the car's right side only
SKIRT = [(100, 1000), (160, 1018), (250, 1045), (500, 1092), (700, 1125), (880, 1142), (1060, 1142), (1180, 1130), (1260, 1100), (1300, 1085), (1300, 1400), (60, 1400)]
UNDER = [(40, 1038), (113, 1038), (140, 1062), (165, 1076), (250, 1101), (400, 1137), (560, 1163), (700, 1178), (800, 1190), (900, 1201), (1000, 1210), (1130, 1210), (1180, 1195), (1215, 1165), (1240, 1130), (1400, 1130), (1400, 1500), (40, 1500)]
SIDE = side.D['lines']['glass'][:-1]
JOINTS = {n: np.array(v) for n, v in json.loads((HERE / 'ibiza4_joints.json').read_text())['joints'].items()}
JOINT = {n: v[:, :2] for n, v in JOINTS.items()}      # (s, y) from below


def calm(v, power=5):
    """A joint without the trembling of single readings: s by height."""
    return np.column_stack([np.polynomial.Polynomial.fit(v[:, 1], v[:, 0], power)(v[:, 1]), v[:, 1]])


_kink = JOINT['C'][:, 1] < .93                             # the rear door turns back there towards its window
B_, C_ = calm(JOINT['B']), np.concatenate([calm(JOINT['C'][_kink]), calm(JOINT['C'][~_kink], 2)])
_a = fair([(.272, .402), (.391, .3985), (.491, .395), (.611, .3905), (.711, .3905), (.784, .392), (.846, .401), (.915, .432)])
A_ = np.array([(float(_a(y)), y) for y in np.linspace(.29, .90, 24)])      # calmed: at its foot the two lines of sight run nearly along the joint
DOOR_FOOT = (.272, .278)
TAIL_FOOT = onto('side', [(1345, 853), (1330, 865), (1310, 874), (1285, 878)], .80)      # the round corner at the foot of the rear door
_foot, _rear = [(A_[0, 0], DOOR_FOOT[0]), *A_.tolist()], [*B_[::-1].tolist(), (B_[0, 0], DOOR_FOOT[1])]
SHEET = np.array([*_foot, (.435, .95), (.44, 1.02), (1.475, 1.02), *_rear])
WHOLE = np.array([*_foot, (.435, .95), (.44, 1.46), (1.505, 1.46), (1.497, 1.38), *_rear])
DOOR_2 = np.concatenate([[(B_[0, 0], DOOR_FOOT[1])], B_, [(1.48, 1.10), (1.52, 1.42), (2.20, 1.42), (2.30, 1.15)], C_[::-1], TAIL_FOOT[TAIL_FOOT[:, 1] < C_[0, 1] - .006]])
DOORS = np.concatenate([SHEET[:np.flatnonzero(SHEET[:, 1] == SHEET[:, 1].max())[0] + 1], DOOR_2[len(B_) + 1:], [(B_[0, 0], DOOR_FOOT[1])]])      # both together: their common edge is cut once
GAME, STEERING, PLATES = 'seat_ibiza_4', ([-.344, .949, .880], .40), (.459, .496)      # the wheel: where its rim and its seams lie in both photographs of the cabin
CARDS = {'lamp': dict(tint={'indicator': (.8, 2.9, .7)}, draw=['bezel', 'lamp line', 'lamp wing', 'dipped beam', 'main beam', 'dipped beam bulb', 'main beam bulb', 'indicator', 'day light', 'repeater'], wear=['bezel', 'dipped beam', 'main beam', ('flat lamp', 'alloy dark'), ('flat lamp', 'bezel'), 'repeater']),      # orange, which looks.py lacks, for the indicators
         'grille': dict(draw=['grille net', 'grille floor', ('exhaust', 'black'), ('exhaust', 'dash')]),      # its bars stand upright; seen from afar they are in the picture alone
         'intake': dict(draw=['intake net', ('intake', 'hole'), 'fog lamp'], wear=[('intake', 'hole'), ('flat lamp', 'gloss')]),      # parked cars have the fog lamp in the picture of the net alone
         'tail': dict(tint={'tail lamp': (1.3, .5, .5), 'tail light': (1.05, .6, .6), 'tail gap': (1.25, 3.6, .9)}),
         'wheel': dict(draw=[('wheel', 'roof lining'), ('wheel', 'dash light'), ('wheel', 'hole')], wear=[('plain wheel', 'roof lining'), ('flat wheel', 'roof lining')])}      # its cover is pale and dull: no alloy; black behind its holes
ERRORS = {'driven': {'light': .4}, 'light': {'skin': 8.5, 'light': .09}, 'far': {'skin': 12.5, 'light': .075}}      # its lamps lie on a round corner, which the usual ones cut off
VIEWS = {'f09': ('wide/f09.jpg', [0, 0, 1920, 1348]), 'r09': ('wide/r09.jpg', [0, 0, 1920, 1415]), 'cabin': ('photos/in_6j.jpg', [0, 0, 1920, 1440])}


def panes(p):
    """The glass within its black frame: apart at the pillar, at the strip behind the mirror and before the small rear pane."""
    cam = CAMS['side']
    q = p * [-1, 1, 1]
    px, m = project(cam, q), np.maximum((q - cam['eye']) @ np.array(cam['R'])[2], .1) / cam['f']
    x, y = px.T

    def strip(a, b, wide):
        (ax, ay), (bx, by) = a, b
        return wide - np.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / np.hypot(bx - ax, by - ay)
    return np.maximum.reduce([inside(np.array(SIDE, float), px) + 7, strip((1139, 395), (1117, 566), 22), strip((1433, 414), (1497, 509), 9), strip((736, 490), (722, 578), 7)]) * m


HANDLES = ((1.219, 1.409, .849), (2.112, 2.297, .871))        # from, to, height
_recess = seen('r09', bend(RECESS, 18), after(2.95))
_intake = seen('f09', bend(INTAKE, 8), before(-.45))
plain = body


def traced(photo, line, step=6):
    """Where the lines of sight along a line of a photograph first meet the solid, on the side x > 0."""
    p = np.asarray(line, float)
    p = np.concatenate([a + (b - a) * np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / step)), endpoint=False)[:, None] for a, b in zip(p, p[1:])] + [p[-1:]])
    e, d = ray(CAMS[photo], p)
    way = np.array([SIDES[photo], 1, 1])
    e, d = e * way, d * way
    t = np.linspace(1.5, 9, 1501)
    v = np.stack([plain(*(e + d * q).T) for q in t])
    hit = (v[:-1] > 0) & (v[1:] <= 0)
    d, i = d[hit.any(0)], hit.argmax(0)[hit.any(0)]
    lo, hi = t[i], t[i + 1]
    for _ in range(20):
        m = (lo + hi) / 2
        free = plain(*(e + d * m[:, None]).T) > 0
        lo, hi = np.where(free, m, lo), np.where(free, hi, m)
    return e + d * hi[:, None]


class Crease:
    """A sharp edge in the metal along a line in space: it stands out by `high` and runs out over `wide` on either side; it dies out over `ends` of its length."""

    def __init__(self, line, high, wide, ends):
        self.p, self.high, self.wide, self.ends = line, high, wide, ends
        self.at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
        self.low, self.top = line.min(0) - wide, line.max(0) + wide

    def near(self, p):
        """Distance to the line and how far along it."""
        best, along = np.full(len(p), 9.), np.zeros(len(p))
        for a, b, t0 in zip(self.p, self.p[1:], self.at):
            w = b - a
            t = np.clip((p - a) @ w / (w @ w), 0, 1)
            d = np.linalg.norm(p - a - t[:, None] * w, axis=1)
            k = d < best
            best[k], along[k] = d[k], t0 + t[k] * np.linalg.norm(w)
        return best, along

    def out(self, p):
        """How far it pushes the metal out at points with x > 0."""
        o = np.zeros(len(p))
        k = ((p > self.low) & (p < self.top)).all(1)
        if k.any():
            d, t = self.near(p[k])
            o[k] = self.high * np.maximum(1 - d / self.wide, 0) ** 2 * glide(0, self.ends[0], t) * glide(self.at[-1], self.at[-1] - self.ends[1], t)
        return o


FOLD = [(842, 767), (880, 807), (926, 854.5), (988, 917), (1038, 963), (1101, 1015), (1159, 1061), (1201, 1094), (1251, 1136), (1301, 1167), (1334, 1180), (1380, 1183), (1450, 1174), (1525, 1161), (1590, 1147)]      # from under the headlamp down across the bumper and round the intake
RIDGE = [(660, 478), (700, 499), (800, 544), (900, 594), (980, 638), (1060, 682), (1100, 710), (1132, 736), (1165, 756)]      # on the bonnet
STEP = [(400, 900), (500, 914), (600, 926), (700, 935), (800, 939), (850, 940), (950, 938), (1000, 930), (1050, 917), (1090, 897), (1123, 870), (1150, 840), (1167, 820)]      # of the rear bumper over its plate
LIP = [(735, 192), (850, 200), (950, 210), (1050, 222), (1120, 230)]      # of the spoiler
CREASES = [Crease(traced('f09', FOLD), .0100, .060, (.08, .005)), Crease(traced('f09', RIDGE), .0060, .070, (.20, .15)), Crease(traced('r09', STEP), .0070, .055, (.005, .15)), Crease(traced('r09', LIP), .0120, .045, (.02, .05))]


def body(x, y, s):
    """The solid with what is pressed into its bumpers and behind its handles."""
    x, y, s = np.broadcast_arrays(np.asarray(x, float), y, s)
    f = plain(x, y, s)
    out = np.array(f, float)
    for where, press, deep, wide in (((s > 3.0) & (y < .72), _recess, .026, .016), ((s < -.5) & (y < .56), _intake, .014, .025)):
        if where.any():
            p = np.stack([np.abs(x[where]), y[where], s[where]], 1)
            out[where] += deep * soft(.004, -wide, press(p)) * .9
    near = np.abs(f) < .06
    if near.any():
        p = np.stack([np.abs(x[near]), y[near], s[near]], 1)
        out[near] -= sum(c.out(p) for c in CREASES)
    for a, b, h in HANDLES:
        r = ((s - (a + b) / 2) / .062) ** 2 + ((y - h + .002) / .042) ** 2
        out += np.where((r < 1) & (np.abs(x) > .6), .022 * (1 - np.minimum(r, 1)) ** 2, 0)
    return out


def lay(p):
    """Points near the solid moved onto it."""
    p = np.array(p, float)
    for _ in range(4):
        g, l = gradient(body, p)
        p -= np.clip(body(*p.T)[:, None] / l, -.02, .02) * g / l
    return p


def refine(k, where, size):
    """Halves the edges longer than `size` near a place, all triangles of an edge at once so that none opens: thin tips come out clean."""
    for _ in range(4):
        e = np.sort(np.concatenate([k.t[:, [0, 1]], k.t[:, [1, 2]], k.t[:, [2, 0]]]), 1)
        u, back_ = np.unique(e, axis=0, return_inverse=True)
        back_ = back_.reshape(3, -1).T
        cut = (np.linalg.norm(k.p[u[:, 0]] - k.p[u[:, 1]], axis=1) > size) & where(k.p[u].mean(1))
        if not cut.any():
            return
        new = np.full(len(u), -1)
        new[cut] = len(k.p) + np.arange(cut.sum())
        k.p = np.concatenate([k.p, lay(k.p[u[cut]].mean(1))])
        m, tri, of = new[back_], [], []
        keep = (m < 0).all(1)
        for (a, b, c), (ab, bc, ca), o in zip(k.t[~keep], m[~keep], k.of[~keep]):
            ring = [q for q in (a, ab, b, bc, c, ca) if q >= 0]
            if len(ring) == 6:
                new_ = [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]
            else:                                          # begin at a new point, so that no flat triangle comes out
                i = next(j for j, q in enumerate(ring) if q in (ab, bc, ca) and q >= 0)
                ring = ring[i:] + ring[:i]
                new_ = [[ring[0], ring[j], ring[j + 1]] for j in range(1, len(ring) - 1)]
            tri += new_
            of += [o] * len(new_)
        k.t, k.of = np.concatenate([k.t[keep], tri]), np.concatenate([k.of[keep], of])


TIPS = (('f09', [(1287, 885), (1215, 800), (816, 692), (1158, 1056), (1207, 1157), (1332, 793), (1338, 798), (643, 460), (600, 480), (934, 714)]), ('r09', [(1089, 1120), (853, 1096), (870, 1125), (1119, 231), (1147, 215), (1104, 257), (1190, 749), (918, 660)]))


def build(cell=.012, right=False):
    """`right`: with the flap of the fuel, which only the car's right side has; the left is the mirror of the half without.""" 
    p, t = surface(body, (-.03, .12, FRONT - .10), (.93, 1.50, REAR + .10), cell)
    k = Skin(p, t)
    k.split(-k.p[:, 0])
    keep = k.middle()[:, 0] > 0
    k.t, k.of = k.t[keep], k.of[keep]
    side_ = lambda p: (p[:, 0] > .55) & (np.abs(p[:, 0] - half(p[:, 2], p[:, 1])) < .02)
    for line, a, b in ((upper, -.30, 1.75), (back, 1.62, 2.80), (high, .46, 2.0), (low, .46, 2.0), (lambda s: 0 * s + FOOT, .37, 2.10)):
        k.score(lambda p: p[:, 1] - line(p[:, 2]), .0045, lay, where=lambda p: side_(p) & (p[:, 2] > a) & (p[:, 2] < b))
    for a in (0, BASE):
        k.score(lambda p: np.hypot(p[:, 2] - a, p[:, 1] - TYRE) - ARCH - .045, .0045, lay, where=lambda p: side_(p) & (p[:, 1] < .78) & (p[:, 1] > TYRE + .05))
    for c, photo, line in zip(CREASES, ('f09', 'f09', 'r09', 'r09'), (FOLD, RIDGE, STEP, LIP)):      # edges of triangles along every crease, or it would come out blunt
        (x0, _), (x1, _) = line[0], line[-1]
        k.score(seen(photo, [*line, (x1, 2400), (x0, 2400)]), .0035, lay, where=lambda p, c=c: (c.out(p) > c.high * .45) & (p[:, 0] > 0))
    for off in (-.002, .014):                              # lip and foot of the recess round the rear plate
        k.score(lambda p: _recess(p) + off, .003, lay, where=lambda p: (p[:, 2] > 3.0) & (p[:, 1] < .70) & (p[:, 1] > .25))
    grips = np.array([(half((a + b) / 2, h), h, (a + b) / 2) for a, b, h in HANDLES], float)
    refine(k, lambda p: np.linalg.norm(p[:, None] - grips[None], axis=2).min(1) < .075, .008)
    tips = np.concatenate([traced(n, np.repeat(q, 2, 0)) for n, q in TIPS])
    refine(k, lambda p: np.linalg.norm(p[:, None] - tips[None], axis=2).min(1) < .022, .004)
    nose_, stern = before(-.25), after(2.70)
    lid = lambda p: np.maximum.reduce([p[:, 2] - 1.4, .05 - p[:, 2], .88 - p[:, 1]])
    lift = lambda p: np.maximum(2.35 - p[:, 2], .9 - p[:, 1])
    grow = lambda f, m: (lambda p: f(p) + m)
    k.region('chrome', seen('f09', bend(FRAME, 4), nose_))
    k.region('grille', seen('f09', bend(MESH, 3), nose_))
    k.region('intake', seen('f09', bend(INTAKE, 5), nose_))
    k.region('fog', seen('f09', bend(FOG, 3), nose_))
    k.region('headlamp', seen('f09', bend(LAMP, 2), nose_))
    k.region('taillamp', seen('r09', bend(TAIL, 3), stern))
    k.region('skirt', seen('r09', SKIRT, after(2.78)))
    k.region('reflector', seen('r09', bend(REFLECTOR, 1), after(2.85)))
    k.region('trim', seen('side', bend(SIDE, 6), flank))
    k.region('side glass', lambda p: np.maximum(panes(p), flank(p)))
    k.region('trim', seen('f09', bend(SCREEN, 4), lid))
    k.region('windscreen', grow(seen('f09', bend(SCREEN, 4), lid), .018))
    k.region('trim', seen('r09', bend(WINDOW, 4), lift))
    k.region('rear glass', grow(seen('r09', bend(WINDOW, 4), lift), .006))
    # what is cut away comes last: a skirt laid over it would bring it back
    sill = curve([(-.86, .196), (-.45, .191), (.35, .249), (2.1, .243), (2.85, .226), (3.25, .253)])
    k.region('gone', lambda q: q[:, 1] - sill(q[:, 2]))
    for a in (0, BASE):
        k.region('gone', lambda q, a=a: np.maximum(np.hypot(q[:, 2] - a, q[:, 1] - TYRE) - ARCH, .5 - q[:, 0]))
    k.region('gone', seen('f09', CHIN, before(-.30)))
    k.region('gone', seen('r09', UNDER, after(2.78)))
    painted = lambda m: k.of == 0
    out = lambda m, n: painted(m) & (m[:, 0] > .5) & (m[:, 1] < np.where(m[:, 2] < 1, .945, 1.16))
    for photo, line, where in ((None, DOORS, out), ('f09', BONNET, lambda m, n: painted(m) & (m[:, 2] < .6) & (m[:, 1] > .60)),
                               ('f09', [(811, 726), (650, 807), (641, 822), (600, 900), (1000, 1000), (1000, 800)], lambda m, n: painted(m) & (m[:, 2] < -.12) & (m[:, 2] > -.42) & (m[:, 1] > .55) & (m[:, 0] > .65)),
                               ('r09', HATCH, lambda m, n: painted(m) & (m[:, 2] > 2.35)),
                               ('r09', [(1190, 749), (1322, 862), (1430, 954), (1200, 1100), (900, 900), (1100, 760)], lambda m, n: painted(m) & (m[:, 2] > 2.60) & (m[:, 2] < 2.90) & (m[:, 1] > .60) & (m[:, 0] > .6))):
        k.groove(seen(photo, line) if photo else (lambda p, line=line: inside(line, p[:, [2, 1]])), normal, where=where)
    k.groove(lambda p: p[:, 2] - np.interp(p[:, 1], B_[:, 1], B_[:, 0]), normal, where=lambda m, n: out(m, n) & (m[:, 1] > DOOR_FOOT[1] + .0017) & (np.abs(m[:, 2] - 1.44) < .1))      # between the doors, one line down to their foot
    if right:
        k.groove(seen('r09', bend(FLAP, 2)), normal, where=lambda m, n: painted(m) & (m[:, 0] > .6) & (m[:, 2] > 2.3) & (m[:, 2] < 2.85))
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
