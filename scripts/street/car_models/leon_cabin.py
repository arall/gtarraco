"""The cabin of the SEAT Leon III, traced through one photograph of a Style taken from between its seats (`cabin` in leon_cameras.json).

Everything lies on three sheets that stand where the windscreen, known from outside, puts them: the face of the dashboard, its lower half, the middle console. Lines are pixels in enlarged pieces.
Guessed: seats, doors behind the front ones, floor, all that the photograph does not show.
"""
import numpy as np
from shapely.geometry import LineString, Point, Polygon

import leon as c
from cameras import ray
from parts import box, circle, lathe, pad, sheet, sweep, turn
from shell import Skin, rounded
from trace import dense, fill, smooth

CAB = c.CAMS['cabin']
crop = lambda left, top, k: (lambda pts: np.array([left, top]) + np.asarray(pts, float) / k)
WH, MID, CON, LEFT, ALL = crop(140, 400, 2.6), crop(700, 490, 3), crop(760, 690, 2.8), crop(0, 480, 3), crop(0, 0, 1)
end = lambda x: .11 * np.minimum(np.abs(x) / .735, 1.03) ** 5
tall = lambda x: 1 + .175 * (np.abs(x) / .735) ** 2
FACE_Y, FACE_S = [.846, .853, .866, 1.000, 1.012, 1.022], [.832, .842, .838, .790, .780, .755]
DASH = lambda x, y: np.interp(.85 + (y - .85) * tall(x), FACE_Y, FACE_S) - end(x)
LOWER = lambda x, y: np.interp(y, [.60, .62, .665, .70, .78, .838, .846], [.50, .66, .77, .795, .822, .838, .832]) - end(x)
DESK = lambda x, y: np.interp(y, [.585, .605, .662, .850], [1.300, 1.210, .967, .851]) + 0 * x
C0, TILT, RW = np.array([-.352, .944, 1.000]), .40, .1665
WHEEL = lambda x, y: C0[2] + np.tan(TILT) * (C0[1] - y) + 0 * x


def meet(px, S):
    """Where the lines of sight through these pixels meet a sheet s = S(x, y)."""
    eye, d = ray(CAB, px)
    lo, hi = (1.75 - eye[2]) / d[:, 2], (.52 - eye[2]) / d[:, 2]
    for _ in range(40):
        t = (lo + hi) / 2
        p = eye + d * t[:, None]
        free = p[:, 2] > S(p[:, 0], p[:, 1])
        lo, hi = np.where(free, t, lo), np.where(free, hi, t)
    return eye + d * ((lo + hi) / 2)[:, None]


def raised(xy, S, up):
    """Points of a sheet, `up` metres off it."""
    x, y = np.asarray(xy, float).T[:2]
    e = 2e-3
    n = np.column_stack([-(S(x + e, y) - S(x - e, y)) / (2 * e), -(S(x, y + e) - S(x, y - e)) / (2 * e), np.ones(len(x))])
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return np.column_stack([x, y, S(x, y)]) + n * np.broadcast_to(up, len(x))[:, None]


def ends(n, p=2.6):
    """Places along a cushion and how wide it is there, closing round at both ends."""
    f = (1 - np.cos(np.linspace(0, np.pi, n))) / 2
    return f, np.maximum(1 - np.abs(2 * f - 1) ** p, 1e-4) ** (1 / p)


def bent(p, times=3):
    """An open line with its corners cut round, never beyond them."""
    p = np.asarray(p, float)
    for _ in range(times):
        a, b = p[:-1], p[1:]
        q = np.stack([a * .78 + b * .22, a * .22 + b * .78], 1).reshape(-1, 2)
        p = np.concatenate([p[:1], q[1:-1], p[-1:]])
    return p


DIGIT = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
STROKE = {'a': ((0, 1), (.6, 1)), 'b': ((.6, 1), (.6, .5)), 'c': ((.6, .5), (.6, 0)), 'd': ((0, 0), (.6, 0)), 'e': ((0, .5), (0, 0)), 'f': ((0, 1), (0, .5)), 'g': ((0, .5), (.6, .5))}


def build(add, two, aside, over, badge, region, IN, patch):
    def panel(pts, tone, S, up=0., name='dashboard', step=.02, r=0, holes=(), deep=.010, at=ALL):
        q = meet(at(dense(rounded(pts, r) if r else pts, 24)), S)
        P = Polygon(q[:, :2]).buffer(0)
        a, t = fill(np.asarray(P.exterior.coords)[:-1], step, [meet(at(dense(h, 24)), S)[:, :2] for h in holes])
        add(tone, two((raised(a, S, up), t)), False, name)
        e = np.concatenate([q, q[:1]])
        add(tone, two(sheet(np.stack([raised(e, S, up), raised(e, S, up - deep)], 1))), False, name)

    def rail(pts, tone, wide, S, up=0., name='dashboard', closed=False, at=ALL, n=8, many=0):
        p = np.asarray(pts, float)
        p = smooth(p, many or max(8, 7 * len(p)), True) if closed else bent(p) if len(p) > 2 else p[0] + (p[1] - p[0]) * np.linspace(0, 1, 6)[:, None]
        q = meet(at(np.concatenate([p, p[:1]]) if closed else p), S)
        q = raised(q, S, up)
        q = q[np.concatenate([[True], np.linalg.norm(np.diff(q, axis=0), axis=1) > 1e-5])]
        add(tone, sweep(q, circle(wide / 2, n), up=(0, .4, 1)), False, name)

    def knob(px, r, high, S, up=0., at=ALL, tone='dash', ring='chrome'):
        m = meet(at([px]), S)
        a, b = raised(m, S, up)[0], raised(m, S, up + .01)[0]
        lean = np.arcsin(np.clip((b - a)[1] / .01, -1, 1))
        for what, line in ((tone, [(r, 0), (r, high * .7), (r * .93, high), (r * .80, high), (r * .76, high * .86), (.0005, high * .86)]), (ring, [(r * 1.02, high * .55), (r * 1.02, high * .80), (r * .93, high * 1.06), (r * .84, high * 1.03)])):
            add(what, two(turn(turn(lathe(line, 32), ry=-np.pi / 2), rx=-lean, at=a)), False, 'knob')

    def vent(pts, S, slats, at, tone='chrome', loop=None):
        panel(pts, 'hole', S, .0010, 'vent', .02, at=at, r=6)
        q = meet(at(dense(pts, 20)), S)
        P = Polygon(q[:, :2]).buffer(0)
        y0, y1 = P.bounds[1], P.bounds[3]
        for y in np.linspace(y0, y1, slats + 2)[1:-1]:
            cut = P.intersection(LineString([(-1, y), (1, y)]))
            if cut.geom_type == 'LineString' and cut.length > .010:
                x = np.linspace(cut.coords[0][0], cut.coords[-1][0], 7)
                rows = [raised(np.column_stack([x, 0 * x + y + v]), S, u) for v, u in ((-.0032, .0075), (.0002, .0085), (.0030, .0030), (-.0006, .0025))]
                add('dash', two(sheet(np.stack(rows, 1), True)), False, 'vent')
        x = P.centroid.x
        add('chrome', turn(pad((.034, .0070, .008), .35, 16, 8), at=raised([(x, (y0 + y1) / 2 + .002)], S, .011)[0]), False, 'vent')
        e = np.concatenate([q, q[:1]])
        add('dash', two(sheet(np.stack([raised(e, S, .0015), raised(e, S, .0105), raised(np.column_stack([P.centroid.x + (e[:, 0] - P.centroid.x) * 1.05, (y0 + y1) / 2 + (e[:, 1] - (y0 + y1) / 2) * 1.07]), S, .0085)], 1))), False, 'vent')

    # ------------------------------------------------------------ dashboard
    X = np.linspace(-.735, .735, 71)

    def section(x):
        e = abs(x) / .735
        face = [(.85 + (y - .85) / tall(x), s - end(x)) for y, s in zip(FACE_Y, FACE_S)]
        top = face[-1][0]
        return [(x, y, s) for y, s in face] + [(x, top + .007 * (1 - e * e), .70 - end(x)), (x, top + .008 * (1 - e * e), .58 - .05 * e), (x, top - .006, .47 + .03 * e * e), (x, top - .035, .37 + .09 * e * e)]
    add('dash', two(sheet(np.array([section(x) for x in X]))), False, 'dashboard')
    low = [(.846, .832), (.838, .838), (.78, .822), (.70, .795), (.665, .77), (.62, .66), (.60, .50)]
    add('dash light', two(sheet(np.array([[(x, y, s - end(x)) for y, s in low] for x in X]))), False, 'dashboard')
    # the black glossy field with vents and radio
    panel([(20, 30), (700, 38), (1120, 55), (1240, 75), (1330, 130), (1430, 250), (1600, 530), (1585, 570), (1540, 595), (1400, 612), (900, 590), (45, 555), (30, 300)], 'gloss', DASH, .002, r=12, at=MID)
    LOOP = [(62, 110), (75, 84), (110, 82), (600, 100), (1130, 125), (1230, 145), (1310, 195), (1400, 300), (1540, 510), (1535, 540), (1400, 575), (1100, 562), (600, 536), (175, 513), (150, 492), (100, 300)]
    panel(LOOP, 'dash', DASH, .005, r=10, at=MID)
    rail(rounded(LOOP, 14), 'chrome', .0042, DASH, .006, closed=True, at=MID, many=120)
    vent([(95, 118), (330, 125), (322, 440), (160, 435), (120, 330)], lambda x, y: DASH(x, y) + .005, 7, MID)
    vent([(1145, 155), (1210, 160), (1300, 200), (1370, 270), (1500, 490), (1130, 482)], lambda x, y: DASH(x, y) + .005, 7, MID)
    panel([(485, 135), (975, 155), (955, 450), (475, 430)], 'dash', DASH, .0068, r=8, at=MID)
    panel([(512, 157), (962, 175), (948, 440), (498, 420)], 'screen', DASH, .0074, r=4, at=MID, deep=.001)
    for i in range(4):
        for x0, y0, lean in ((372, 148, 0), (1000, 173, 0)):
            y = y0 + i * 45
            panel([(x0, y), (x0 + 92, y + 4), (x0 + 90, y + 46), (x0 - 2, y + 42)], 'button', DASH, .0076, r=4, at=MID, deep=.003)
            panel([(x0 + 24, y + 19), (x0 + 68, y + 21), (x0 + 68, y + 28), (x0 + 24, y + 26)], 'white', DASH, .0079, at=MID, deep=.0002)
    knob((388, 443), .0130, .014, DASH, .006, MID); knob((1045, 475), .0136, .014, DASH, .006, MID)
    panel([(475, 472), (960, 492), (955, 515), (475, 492)], 'gloss', DASH, .0060, r=3, at=MID)
    for x, y in ((238, 482), (1290, 528)):
        panel([(x - 48, y - 14), (x + 48, y - 12), (x + 46, y + 14), (x - 46, y + 12)], 'button', DASH, .0085, r=6, at=MID, name='vent')
        for u in (-24, -8, 8, 24):
            panel([(x + u - 4, y - 4), (x + u + 4, y - 4), (x + u + 4, y + 4), (x + u - 4, y + 4)], 'white', DASH, .0089, at=MID, deep=.0003, name='vent')
    # vents at the ends, each in a glossy field with a bright line
    R_ = [(1524, 540), (1600, 556), (1662, 590), (1696, 634), (1600, 631), (1560, 598)]
    panel([(1516, 533), (1604, 548), (1670, 584), (1706, 640), (1596, 638), (1552, 602)], 'gloss', DASH, .002, r=5)
    vent(R_, lambda x, y: DASH(x, y) + .003, 5, ALL)
    rail(rounded([(1519, 536), (1602, 551), (1667, 587), (1702, 637), (1598, 635), (1556, 600)], 5), 'chrome', .0038, DASH, .004, closed=True, many=60)
    panel([(270, 332), (480, 308), (505, 330), (450, 500), (420, 690), (90, 692), (30, 655), (90, 530), (180, 410)], 'gloss', DASH, .002, r=10, at=WH)
    vent([(285, 352), (468, 330), (440, 480), (400, 655), (120, 650), (165, 540), (220, 440)], lambda x, y: DASH(x, y) + .003, 6, WH)
    rail(rounded([(275, 342), (478, 316), (497, 335), (448, 490), (412, 676), (100, 670), (72, 645), (125, 525), (200, 420)], 8), 'chrome', .0044, DASH, .004, closed=True, at=WH, many=70)
    # dials: a dark field, their hood, two scales with their numbers
    HOOD = [(485, 500), (505, 400), (560, 310), (650, 240), (830, 197), (1100, 190), (1290, 212), (1390, 262), (1460, 350), (1500, 480)]
    panel([(488, 640), *HOOD, (1500, 640)], 'black', DASH, .0015, r=0, at=WH)
    q = meet(WH(smooth(HOOD, 40)), DASH)
    w = np.sin(np.linspace(.10, np.pi - .10, 40)) ** .6
    m = q.mean(0)
    far_ = lambda k: np.column_stack([m[0] + (q[:, 0] - m[0]) * k, q[:, 1] + (q[:, 1] - q[:, 1].min()) * (k - 1) * 1.2])
    lip = np.stack([np.column_stack([q[:, 0], q[:, 1] - .003, q[:, 2] + .001]), np.column_stack([q[:, 0], q[:, 1] + .000, q[:, 2] + .050 * w]), np.column_stack([q[:, 0], q[:, 1] + .004, q[:, 2] + .053 * w]), np.column_stack([far_(1.03), q[:, 2] + .048 * w]), np.column_stack([far_(1.09), q[:, 2] + .012 * w]), np.column_stack([far_(1.13), q[:, 2] - .040])], 1)
    add('dash', two(sheet(lip)), False, 'dashboard')
    add('chrome', sweep(np.column_stack([q[:, 0], q[:, 1] - .001, q[:, 2] + .052 * w]), circle(.0011, 6), up=(0, 0, 1)), False, 'dashboard')
    for (px, py), r, marks, red in (((805, 483), 150, ('0', '10', '20', '30', '40', '50', '60', '70', '80'), 6.2), ((1322, 478), 152, ('0', '20', '30', '50', '60', '80', '100', '120', '140', '170', '200', '230', '260'), 99)):
        ring = [(px + r * np.cos(a), py + r * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 48, endpoint=False)]
        panel(ring, 'dials', DASH, .0030, 'dials', .03, at=WH, deep=.001)
        rail(ring, 'chrome', .0022, DASH, .0036, 'dials', True, WH, 6, 60)
        n = len(marks) - 1
        sweep_ = np.radians(np.linspace(125, 385, n * 5 + 1))
        lines = {'white': [], 'red glow': []}
        for i, a in enumerate(sweep_):
            d = np.array([np.cos(a), np.sin(a)])
            lines['red glow' if i / 5 > red else 'white'].append((np.array([px, py]) + d * r * .95, np.array([px, py]) + d * r * (.80 if i % 5 == 0 else .88), 3.2 if i % 5 == 0 else 1.6))
            if i % 5 == 0:
                text, h = marks[i // 5], 17
                x0 = -len(text) * h * .41
                for j, g in enumerate(text):
                    for k in DIGIT[g]:
                        p = np.array(STROKE[k]) * [h, -h] + [x0 + j * h * .82, h / 2]
                        p[:, 0] -= (p[:, 1]) * .15
                        lines['white'].append((*(np.array([px, py]) + d * r * .64 + p), 2.4))
        for tone, some in lines.items():
            P, T = [], []
            for a, b, wide in some:
                d = (b - a) / np.hypot(*(b - a))
                s_ = np.array([-d[1], d[0]]) * wide / 2
                a, b = a - d * wide * .4, b + d * wide * .4
                T += [[len(P), len(P) + 1, len(P) + 2], [len(P), len(P) + 2, len(P) + 3]]
                P += [a - s_, b - s_, b + s_, a + s_]
            if P:
                g = meet(WH(P), DASH)
                add(tone, two((raised(g, DASH, .0036), np.array(T))), False, 'dials')
        d = np.array([np.cos(np.radians(125)), np.sin(np.radians(125))])
        rail([(px, py), tuple(np.array([px, py]) + d * r * .78)], 'red glow', .0022, DASH, .0060, 'needle', at=WH, n=6)
        knob((px, py), .0075, .006, DASH, .003, WH)
    panel([(998, 335), (1145, 335), (1145, 560), (990, 560)], 'screen', DASH, .0030, 'dials', r=6, at=WH, deep=.001)
    # lower half: light switch, glove box, joint at the knees
    panel([(635 + 112 * np.cos(a), 815 + 118 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 40, endpoint=False)], 'dash light', LOWER, .006, at=LEFT)
    panel([(635 + 98 * np.cos(a), 815 + 104 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 40, endpoint=False)], 'black', LOWER, .008, at=LEFT)
    panel([(612, 762), (642, 762), (652, 895), (618, 895)], 'dash', LOWER, .020, r=8, at=LEFT, deep=.014)
    panel([(618, 886), (650, 886), (650, 893), (619, 893)], 'chrome', LOWER, .0206, at=LEFT, deep=.001)
    for a, b in (((1140, 890), (1186, 722)), ((1186, 722), (1650, 710)), ((1650, 710), (1535, 876)), ((1535, 876), (1140, 890))):
        rail([a, b], 'hole', .0026, LOWER, .0002, 'glove box', n=6)
    panel([(1216, 752), (1312, 750), (1312, 777), (1216, 779)], 'dash light', LOWER, .006, 'glove box', r=5)
    panel([(1312, 750), (1362, 750), (1330, 772), (1312, 777)], 'dash', LOWER, .001, 'glove box', r=3)

    # ------------------------------------------------------------ middle console
    lft = smooth([(0, 30), (22, 330), (50, 590), (95, 870), (140, 1130), (180, 1310)], 40)
    rgt = smooth([(1000, 78), (960, 330), (935, 560), (905, 800), (890, 1050), (868, 1318)], 40)
    a, b = meet(CON(lft), DESK), meet(CON(rgt), DESK)
    y = np.minimum(np.linspace(.850, .600, 40), (a[:, 1] + b[:, 1]) / 2 * 0 + np.linspace(.850, .600, 40))
    xl, xr = np.interp(-y, -a[:, 1], a[:, 0]), np.interp(-y, -b[:, 1], b[:, 0])
    rows = []
    for v, l, r in zip(y, xl, xr):
        ring = [(l - .004, -.12), (l - .003, -.030), (l, -.008), (l + .007, .001), (l + .020, .0035), ((l + r) / 2, .0035), (r - .020, .0035), (r - .007, .001), (r, -.008), (r + .003, -.030), (r + .004, -.12)]
        g = raised(np.array([(x, v) for x, _ in ring]), DESK, 0)
        s = float(DESK(0., v))
        flat_ = np.clip((.668 - v) / .012, 0, 1)
        rows.append([(x, p[1] + u * (.35 + .6 * flat_), p[2] + u * (1 - .8 * flat_)) for (x, u), p in zip(ring, g)])
    tail_ = rows[-1]
    for k, drop in ((.012, .006), (.018, .022), (.019, .070)):      # rounds off towards the seats
        rows.append([(x, yy - drop, s + k) for x, yy, s in tail_])
    add('dash light', two(sheet(np.array(rows))), False, 'console')
    D = lambda x, y_: DESK(x, y_)
    at = CON
    panel([(108, 60), (920, 90), (862, 500), (125, 468)], 'dash', D, .0060, 'console', r=6, at=at)
    panel([(145, 90), (430, 103), (875, 125), (862, 190), (500, 172), (200, 158), (155, 150)], 'gloss', D, .0076, 'console', r=8, at=at)
    rail([(147, 92), (152, 130), (165, 152), (200, 160), (500, 174), (830, 191), (858, 180), (873, 125)], 'chrome', .0032, D, .0084, 'console', at=at)
    for x in (250, 338, 427, 585):
        rail([(x, 98 + x * .035), (x, 155 + x * .038)], 'hole', .0012, D, .0078, 'console', at=at, n=6)
    panel([(503, 120), (524, 152), (482, 150)], 'red glow', D, .0080, 'console', at=at, deep=.0004)
    for x0, x1, yy in ((280, 306, 125), (368, 394, 130), (600, 675, 136), (612, 662, 150)):
        panel([(x0, yy - 4), (x1, yy - 3), (x1, yy + 4), (x0, yy + 3)], 'white', D, .0079, 'console', at=at, deep=.0002)
    panel([(162, 195), (845, 228), (835, 285), (165, 250)], 'gloss', D, .0072, 'console', r=6, at=at)
    edges = [265, 343, 422, 500, 578, 657, 742]
    for x0, x1 in zip(edges, edges[1:]):
        f = lambda x: 200 + (x - 265) * .050
        panel([(x0 + 2, f(x0)), (x1 - 2, f(x1)), (x1 - 2, f(x1) + 40), (x0 + 2, f(x0) + 42)], 'button', D, .0088, 'console', r=4, at=at, deep=.003)
        mx = (x0 + x1) / 2
        panel([(mx - 11, f(mx) + 14), (mx + 11, f(mx) + 15), (mx + 11, f(mx) + 27), (mx - 11, f(mx) + 26)], 'white', D, .0090, 'console', r=4, at=at, deep=.0002)
    for px in ((247, 347), (487, 360), (735, 375)):
        knob(px, .0200, .014, D, .006, at)
        x, yy = px
        for v in (-18, 22):
            panel([(x - 20, yy + v - 3), (x + 20, yy + v - 2), (x + 20, yy + v + 4), (x - 20, yy + v + 3)], 'white', D, .0184, 'console', at=at, deep=.0002)
    for q in ([(348, 322), (425, 325), (425, 398), (350, 393)], [(556, 333), (642, 345), (635, 402), (553, 395)]):
        panel(q, 'button', D, .0085, 'console', r=6, at=at, deep=.003)
    rail([(122, 480), (490, 500), (858, 520)], 'chrome', .0040, D, .0070, 'console', at=at)
    panel([(125, 498), (862, 538), (782, 805), (178, 770)], 'dash', D, .0070, 'console', r=8, at=at)
    panel([(165, 520), (820, 550), (755, 765), (205, 735)], 'hole', D, .0074, 'console', r=8, at=at, deep=.001)
    panel([(285, 572), (740, 597), (702, 755), (308, 730)], 'button', D, .0077, 'console', r=4, at=at, deep=.0002)
    panel([(182, 792), (778, 826), (785, 1240), (740, 1275), (245, 1282), (215, 1200)], 'dash', D, .0062, 'console', r=14, at=at, step=.012)
    rail(rounded([(238, 870), (252, 845), (300, 841), (560, 845), (700, 862), (745, 900), (768, 1190), (745, 1235), (640, 1255), (380, 1255), (285, 1232), (262, 1180)], 16), 'chrome', .0042, D, .0080, 'console', True, at, 8, 90)
    panel([(256, 980), (375, 985), (392, 1005), (408, 1190), (395, 1210), (292, 1206)], 'gloss', D, .0078, 'console', r=8, at=at, step=.012)
    for i, yy in enumerate((1012, 1085, 1125, 1165)):
        panel([(302 + i * 4, yy - 6), (316 + i * 4, yy - 6), (316 + i * 4, yy + 6), (302 + i * 4, yy + 6)], 'white', D, .0082, 'console', at=at, deep=.0002)
    BASE_ = rounded([(395, 885), (415, 866), (700, 880), (724, 900), (742, 1190), (722, 1215), (460, 1235), (430, 1212)], 12)
    panel(BASE_, 'dash', D, .0085, 'console', at=at, step=.012)
    # lever: gaiter in folds, collar, grip
    eye, d = ray(CAB, CON([(500, 838)]))
    collar = (eye + d * ((1.070 - eye[2]) / d[:, 2])[:, None])[0]
    foot = meet(at(smooth(BASE_, 48, True)), D)
    foot = raised(foot, D, .008)
    fm = foot.mean(0)
    foot = fm + (foot - fm) * .92
    top = np.array([collar + [.0165 * np.cos(np.arctan2(*(p - fm)[[2, 0]])), 0, .0165 * np.sin(np.arctan2(*(p - fm)[[2, 0]]))] for p in foot])
    rows = []
    for f in np.linspace(0, 1, 15):
        k = f ** .72
        w_ = 1 + .10 * np.sin(np.pi * f) * np.sin(np.arange(len(foot)) / len(foot) * 2 * np.pi * 3 + 2.2 * f) + .06 * np.sin(np.pi * f)
        m_ = fm * (1 - f) + collar * f
        q = foot * (1 - k) + top * k
        q[:, 1] = foot[:, 1] * (1 - f) + collar[1] * f
        rows.append(np.column_stack([m_[0] + (q[:, 0] - m_[0]) * w_, q[:, 1], m_[2] + (q[:, 2] - m_[2]) * w_]))
    add('leather', two(sheet(np.array(rows), True)), False, 'gaiter')
    lean = np.array([0, .97, -.24])
    grip = [(-.004, .0172, 'chrome'), (.010, .0172, 'chrome'), (.010, .0165, 'leather'), (.024, .0178, 'leather'), (.045, .0205, 'leather'), (.064, .0212, 'leather'), (.078, .0195, 'leather'), (.088, .0140, 'leather'), (.092, .0060, 'leather'), (.0925, .0004, 'leather')]
    for tone in ('chrome', 'leather'):
        line = [(h, r) for h, r, t_ in grip if t_ == tone]
        P = np.array([[collar + lean * h + [r * .92 * np.cos(a), .24 * r * 1.12 * np.sin(a), .97 * r * 1.12 * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)] for h, r in line])
        add(tone, two(sheet(P, True)), False, 'lever')
    # behind it: a low tunnel, hand brake, two cups, arm rest
    f, e = ends(18, 6)
    rows = [[(x, y_, 1.215 + .47 * ff) for x, y_ in ((-.098, .36), (-.098, .575), (-.090, .590), (-.070, .594), (.070, .594), (.090, .590), (.098, .575), (.098, .36))] for ff in f]
    add('dash', two(sheet(np.array(rows))), False, 'console')
    add('dash light', two(sheet(np.array([[(q * .100, y_, s) for y_ in (.36, .560)] for q in (-1,) for s in (1.21, 1.69)]))), False, 'console')
    for s in (1.33, 1.42):
        add('hole', two(turn(lathe([(.040, .0012), (.036, .0008), (.0005, .0008)], 32), rz=np.pi / 2, at=(.030, .5945, s))), False, 'cup holder')
        add('chrome', two(turn(lathe([(.0415, 0), (.0415, .003), (.0385, .003)], 32), rz=np.pi / 2, at=(.030, .5945, s))), False, 'cup holder')
    grip = np.array([(-.084, .668, 1.212), (-.084, .669, 1.235), (-.083, .664, 1.30), (-.080, .648, 1.39), (-.076, .622, 1.48), (-.074, .600, 1.54)])
    g = smooth(grip, 22)
    r = np.interp(np.linspace(0, 1, 22), [0, .03, .10, .55, .75, 1], [.006, .0150, .0175, .0168, .0130, .0120])
    rows = [[p + [rr * np.cos(a), rr * 1.08 * np.sin(a), 0] for a in np.linspace(0, 2 * np.pi, 18, endpoint=False)] for p, rr in zip(g, r)]
    add('leather', two(sheet(np.array(rows), True)), False, 'hand brake')
    add('chrome', turn(pad((.010, .010, .016), .8, 12, 8), at=(-.084, .669, 1.206)), False, 'hand brake')
    f, e = ends(16, 3)
    rows = [[(x, .665 + v, 1.50 + .28 * ff) for x, v in np.array([(.082 * np.sign(np.cos(a)) * abs(np.cos(a)) ** .5, .045 * np.sign(np.sin(a)) * abs(np.sin(a)) ** .5) for a in np.linspace(0, 2 * np.pi, 28, endpoint=False)]) * ee] for ff, ee in zip(f, e)]
    add('leather', two(sheet(np.array(rows), True)), False, 'arm rest')

    # ------------------------------------------------------------ steering wheel
    put = lambda part: turn(part, rx=-TILT, at=C0)

    def on(pts):
        """Pixels of the enlarged wheel as (right, up) in its own plane."""
        q = meet(WH(pts), WHEEL) - C0
        return np.column_stack([q[:, 0], q[:, 1] * np.cos(TILT) - q[:, 2] * np.sin(TILT)])

    def plate(pts, tone, up, dome=0., wide=.02, step=.008, holes=(), thick=.006, name='steering wheel', r=0):
        P = Polygon(on(dense(rounded(pts, r) if r else pts, 24)), [on(dense(h, 24)) for h in holes]).buffer(0)
        a, t = fill(np.asarray(P.exterior.coords)[:-1], step, [np.asarray(h.coords)[:-1] for h in P.interiors])
        h = np.array([P.exterior.distance(Point(q)) for q in a])
        z = up + dome * np.sqrt(np.clip(1 - (1 - np.clip(h / wide, 0, 1)) ** 2, 0, 1))
        add(tone, put(two((np.column_stack([a, z]), t))), False, name)
        for ring in [P.exterior, *P.interiors]:
            e_ = np.asarray(ring.coords)
            add(tone, put(two(sheet(np.stack([np.column_stack([e_, 0 * e_[:, 0] + up]), np.column_stack([e_, 0 * e_[:, 0] + up - thick])], 1)))), False, name)

    def line(pts, tone, wide, up, many=30):
        q = on(bent(pts))
        add(tone, put(sweep(np.column_stack([q, 0 * q[:, 0] + up]), circle(wide / 2, 8), up=(0, 0, 1))), False, 'steering wheel')

    A = np.linspace(0, 2 * np.pi, 97)
    fat = lambda a: 1 + .13 * np.exp(-((np.degrees(a) - 33) / 13) ** 2) + .13 * np.exp(-((np.degrees(a) - 147) / 13) ** 2)
    rows = [[((RW + .0165 * fat(a) * np.cos(b) - .0165 * (fat(a) - 1)) * np.cos(a), (RW + .0165 * fat(a) * np.cos(b) - .0165 * (fat(a) - 1)) * np.sin(a), .0175 * np.sin(b)) for b in np.linspace(0, 2 * np.pi, 18, endpoint=False)] for a in A]
    add('leather', put(two(sheet(np.array(rows), True))), False, 'steering wheel')
    for a in np.radians([47, 133, 228, 312]):
        ring = np.array([((RW + .0172 * fat(a) * np.cos(b) - .0165 * (fat(a) - 1)) * np.cos(a), (RW + .0172 * fat(a) * np.cos(b) - .0165 * (fat(a) - 1)) * np.sin(a), .0181 * np.sin(b)) for b in np.linspace(0, 2 * np.pi, 25)])
        add('hole', put(sweep(ring[:-1], circle(.0006, 5), up=(np.cos(a + 1.57), np.sin(a + 1.57), 0))), False, 'steering wheel')
    plate([(285, 455), (330, 478), (400, 492), (570, 470), (570, 695), (480, 668), (350, 652), (290, 655)], 'leather', .001, .010, .018, r=10)
    plate([(1150, 555), (1370, 622), (1440, 600), (1430, 790), (1360, 768), (1190, 770), (1100, 745)], 'leather', .001, .010, .018, r=10)
    plate([(318, 592), (352, 540), (400, 516), (570, 506), (570, 645), (400, 612)], 'gloss', .0118, r=8)
    plate([(1160, 584), (1290, 630), (1343, 662), (1358, 744), (1110, 726)], 'gloss', .0118, r=8)
    line([(556, 511), (400, 520), (350, 542), (318, 590), (335, 604), (440, 618), (548, 640)], 'chrome', .0040, .0128)
    line([(1178, 590), (1280, 628), (1335, 657), (1357, 738), (1340, 746), (1240, 736), (1134, 726)], 'chrome', .0040, .0128)
    for q, tone in (([(372, 528), (472, 520), (472, 556), (368, 560)], 'button'), ([(476, 520), (548, 516), (548, 558), (476, 556)], 'button'), ([(372, 568), (430, 570), (430, 602), (370, 598)], 'dash'), ([(440, 572), (470, 573), (470, 610), (440, 606)], 'button'), ([(478, 570), (546, 572), (546, 630), (478, 618)], 'button'),
                    ([(1182, 606), (1240, 626), (1240, 662), (1172, 658)], 'button'), ([(1246, 628), (1330, 664), (1336, 680), (1246, 666)], 'button'), ([(1166, 666), (1216, 670), (1214, 716), (1142, 712)], 'button'), ([(1224, 674), (1258, 678), (1258, 722), (1222, 718)], 'button'), ([(1266, 688), (1322, 692), (1324, 728), (1266, 724)], 'dash')):
        plate(q, tone, .0148 if tone == 'dash' else .0132, r=4, thick=.003, step=.02)
    plate([(585, 835), (1025, 850), (1012, 950), (905, 1150), (850, 1205), (640, 1205), (605, 1130)], 'dash', .003, .007, .010, holes=[[(690, 925), (945, 925), (832, 1118), (712, 1108)]], r=14)
    line([(606, 850), (612, 1000), (630, 1125), (662, 1163), (740, 1170), (808, 1168), (842, 1145), (915, 1025), (988, 900)], 'chrome', .0048, .0100, 50)
    BAG = [(553, 500), (600, 466), (720, 452), (860, 452), (1000, 470), (1100, 505), (1182, 562), (1188, 600), (1140, 695), (1065, 835), (1020, 886), (960, 908), (860, 916), (740, 902), (650, 866), (595, 828), (562, 700), (548, 600)]
    plate(BAG, 'dash', .012, .020, .030, .007, thick=.020)
    m = on([(825, 615)])[0]
    badge(lambda q: put((np.column_stack([q[:, 0] + m[0], q[:, 1] + m[1], .0318 + q[:, 2] * .8]), None))[0], .49, frame=False)
    add('dash', sweep([C0 + [0, -.006, -.004], C0 + [0, -.040, -.09], C0 + [0, -.075, -.19]], circle(.042, 20), up=(1, 0, 0)), False, 'column')
    for pts, q in (([(420, 850), (440, 830), (580, 845), (580, 910), (440, 900)], -1), ([(1440, 560), (1555, 552), (1562, 600), (1550, 628), (1440, 630)], 1)):
        plate(pts, 'gloss', -.045, .006, .010, r=8, thick=.012, name='stalk')

    # ------------------------------------------------------------ floor and pedals
    ss = np.linspace(.44, 2.24, 14)
    P = np.array([[(-(w := aside(s, .36) - .035), .345, s), (-.12, .335, s), (-.10, .42, s), (.10, .42, s), (.12, .335, s), (w, .345, s)] for s in ss])
    add('carpet', two(sheet(P)), False, 'floor')
    add('carpet', two(sheet(np.array([[(x, y_, s) for x in (-.80, 0, .80)] for s, y_ in ((.62, .34), (.47, .43), (.42, .60), (.46, .86))]))), False, 'floor')
    add('carpet', two(sheet(np.array([[(x, y_, s) for x in (-.50, 0, .50)] for s, y_ in ((2.0, .34), (2.2, .40), (2.45, .55), (3.0, .56))]))), False, 'floor')
    for x, w_, h_, y_ in ((-.52, .075, .19, .425), (-.385, .070, .058, .455), (-.275, .045, .13, .440)):
        add('steel dark', turn(pad((w_, h_, .012), .2), rx=.62, at=(x, y_, .585)), False, 'pedal')
        for v in np.linspace(-.38, .38, 5 if h_ > .1 else 3):
            add('rubber', turn(pad((w_ * .84, .006, .004), .2, 8, 6), rx=.62, at=(x, y_ + v * h_ * .81, .585 + v * h_ * .58 + .008)), False, 'pedal')
        if x > -.5:
            add('steel dark', sweep([(x, y_ + .02, .575), (x, y_ + .16, .52)], box(.012, .02), up=(1, 0, 0)), False, 'pedal')

    # ------------------------------------------------------------ lining and doors
    for name in ('body', 'trim'):
        p, t, u = region[name]
        m = p[t].mean(1)
        seen = (m[:, 2] > .36) & (m[:, 2] < 3.10) & (m[:, 1] > .30) & ((m[:, 1] > .93) | (m[:, 0] > .5)) & ~((m[:, 2] < .75) & (m[:, 1] > .9) & (m[:, 0] < .60) & (m[:, 1] < 1.1)) & ~((m[:, 2] > 2.9) & (m[:, 0] < .6))
        q, w, _ = patch(p + IN[name] * (.034 if name == 'body' else .020), t[seen])
        k = Skin(q, w)
        for y_ in (1.05, .74):
            k.split(k.p[:, 1] - y_)
        h = k.middle()[:, 1]
        for tone, hit in (('roof lining', h > 1.05), ('lining light', (h <= 1.05) & (h > .74)), ('lining', h <= .74)):
            add(tone, (k.p, k.t[hit][:, ::-1]), name='lining')
    # Doors, after a photograph of the front one: a dark rail under the window, a light field, a dark arm rest that rises and thickens to the rear, a dark foot with speaker and pocket.
    for a, b in ((.56, 1.53), (1.63, 2.36)):
        L_ = b - a
        ss = np.linspace(a, b, 41)
        rows = []
        for s in ss:
            u = (s - a) / L_
            top = float(c.belt(s)) - .006
            rail_ = top - .058 - .020 * u                  # foot of the rail
            arm = .762 + .016 * np.sin(np.pi * min(u * 1.1, 1)) - .012 * (1 - u) ** 2      # top of the arm rest
            out_ = np.clip(u / .30, 0, 1) ** 1.3 * np.clip((1 - u) / .06, 0, 1) ** .5      # how far it stands out
            thick = .036 + .030 * u
            foot = .37 if s < 2.12 else .37 + 1.5 * (s - 2.12)
            line_ = [(top, .016), (top - .004, .036), (top - .014, .050), (top - .034, .055), (rail_ + .008, .052), (rail_, .044), (rail_ - .003, .034),      # rail
                     (rail_ - .030, .030), ((rail_ + arm) / 2, .029), (arm + .030, .031), (arm + .008, .036), (arm + .004, .038 + .006 * out_),                # field
                     (arm + .002, .042 + .030 * out_), (arm - .003, .044 + .052 * out_), (arm - .012, .045 + .060 * out_), (arm - thick, .044 + .054 * out_), (arm - thick - .016, .042 + .034 * out_), (arm - thick - .040, .040 + .010 * out_),
                     (.60, .040), (.50, .042), (foot + .03, .046), (foot, .040)]
            rows.append([(aside(s, max(y_, .40)) - d_, y_, s) for y_, d_ in line_])
        P = np.array(rows)
        for tone, i, j in (('dash', 0, 6), ('lining light', 6, 11), ('dash', 11, 17), ('lining', 17, 21)):
            add(tone, two(sheet(P[:, i:j + 1])), name='door card')
        for i in (0, -1):
            e_ = P[i]
            out_ = np.array([(max(q[0], aside(q[2], max(q[1], .40)) - .014), q[1], q[2]) for q in e_])      # back to the metal, never through it
            add('lining', two(sheet(np.stack([e_, out_], 1))), name='door card')

        def on_field(q, up):
            """Points (s, height as a share of the light field) on that field, `up` off it."""
            q = np.asarray(q, float)
            r = np.array([[np.interp(s, ss, P[:, k, a_]) for a_ in (0, 1)] for s in q[:, 0] for k in (7, 9)]).reshape(-1, 2, 2)
            y_ = r[:, 1, 1] + (r[:, 0, 1] - r[:, 1, 1]) * q[:, 1]
            return np.column_stack([[aside(s, v) - .031 - w for s, v, w in zip(q[:, 0], y_, np.broadcast_to(up, len(q)))], y_, q[:, 0]])
        # handle: a black field, sharp to the rear, a cup in it, a bright line round the grip
        s0 = a + .30
        F_ = lambda pts, r: rounded([(s0 + u, v) for u, v in pts], r)
        plate_, cup, grip = F_([(0, 1.02), (.205, .98), (.235, .86), (.165, .30), (.045, .28), (.010, .55)], .012), F_([(.035, .88), (.200, .85), (.150, .44), (.062, .43)], .010), F_([(.060, .80), (.182, .775), (.152, .54), (.078, .53)], .010)
        q, t = fill(plate_, .03, [cup])
        add('gloss', two((on_field(q, .0045), t)), name='door pull')
        e_ = np.concatenate([plate_, plate_[:1]])
        add('gloss', two(sheet(np.stack([on_field(e_, .0045), on_field(e_, -.002)], 1))), name='door pull')
        e_ = np.concatenate([cup, cup[:1]])
        add('hole', two(sheet(np.stack([on_field(e_, .0045), on_field(e_, -.012)], 1))), name='door pull')
        q, t = fill(cup, .03)
        add('hole', two((on_field(q, .0012), t)), name='door pull')
        q, t = fill(grip, .03)
        add('gloss', two((on_field(q, .0085), t)), name='door pull')
        add('chrome', sweep(on_field(np.concatenate([grip, grip[:1]]), .0090), circle(.0019, 6), up=(1, 0, 0)), name='door pull')
        # window switches on the arm rest, a slot to pull the door by
        top_ = lambda s, k: np.array([np.interp(s, ss, P[:, k, i]) for i in range(3)])
        for i in range(4 if a < 1 else 1):
            m = (top_(a + .33 + .036 * (i // 2), 12) + top_(a + .33 + .036 * (i // 2), 14)) / 2
            add('button', turn(pad((.017, .008, .028), .4, 12, 6), at=m + [.010 - .022 * (i % 2), .005, 0]), name='door switch')
        z = np.linspace(a + .47 * L_, a + .76 * L_, 14)
        slot = np.array([[top_(s, 12) + [.004, .0016, 0], top_(s, 13) + [.012, .0030, 0]] for s in z])
        add('hole', two(sheet(slot)), name='door card')
        # pocket: a lip that stands off the foot of the door
        z = np.linspace(a + .30 * L_, b - .06, 22)
        g_ = np.sin(np.linspace(.12, np.pi - .12, 22)) ** .5
        pocket = np.array([[(aside(s, .42) - .044 - w * g, y_, s) for w, y_ in ((0, .395), (.034, .405), (.046, .44), (.048, .470 + .050 * u), (.044, .474 + .050 * u), (.040, .468 + .050 * u), (.036, .43))] for s, g, u in zip(z, g_, np.linspace(0, 1, 22)) if s < 2.12 or a < 1])
        if len(pocket) > 2:
            add('lining', two(sheet(pocket)), name='door card')
        if a < 1:
            m = np.array([aside(a + .15, .55) - .043, .55, a + .15])
            for tone, ln in (('dash', [(.088, 0), (.086, .007), (.077, .009)]), ('button', [(.077, .008), (.050, .011), (.0005, .012)])):
                add(tone, two(turn(lathe(ln, 40), ry=np.pi, at=m)), name='speaker')

    # ------------------------------------------------------------ seats
    ring_ = lambda w, h, e_, n: np.array([(w / 2 * np.sign(np.cos(a)) * abs(np.cos(a)) ** e_, h / 2 * np.sign(np.sin(a)) * abs(np.sin(a)) ** e_) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)])

    def soft_(n, p, place, tone, name):
        """A cushion: `place(f, e)` gives its outline at a share f of its length, where it is e as thick as in the middle."""
        f, e = ends(n, p)
        add(tone, two(sheet(np.array([place(a, b) for a, b in zip(f, e)]), True)), False, name)

    def strips(rows, marks, name):
        """One upholstered body: `rows` its sections from bottom to top, cut into (first, last, tone) along its seams, with a thread in each seam."""
        P = np.array(rows, float)
        for i, j, tone in marks:
            add(tone, two(sheet(P[:, i:j + 1])), False, name)
        for i in {i for i, _, _ in marks[1:]}:
            q = P[2:-2, i]
            add('hole', sweep(q, circle(.0013, 5), up=(1, 0, 0)), False, name)

    # Seen in the photographs: a dark middle, light sides that stand higher, round shoulders, a wide head rest on two bars. Guessed: the backs, how thick all is.
    def section(W, S, side, e, thin):
        """(across, out) round a cushion of half width W with seams at S, sides `side` higher than the middle; e: how thick here."""
        half_ = [(0, 0), (.45 * S, .001), (.86 * S, .001), (S, -.008), (S + .010, .3 * side), (S + .3 * (W - S), .86 * side), (S + .62 * (W - S), side), (W - .012, .72 * side - .004), (W, .1 * side - .022), (W - .002, -.6 * thin), (W - .022, -thin), (.5 * W, -thin - .008)]
        h = [(x, o * e) for x, o in half_]
        return [(-x, o) for x, o in h[::-1]] + h[1:] + [(-h[-1][0], h[-1][1])]
    TONES = [(0, 8, 'cloth grey'), (8, 14, 'cloth'), (14, 22, 'cloth grey'), (22, 23, 'lining')]

    def seat(x, s):
        up, out = np.array([0, .929, .370]), np.array([0, .370, -.929])      # along the back, and out of it towards the wheel
        rows = []
        for f in np.concatenate([[0, .004, .015], np.linspace(.05, .80, 13), 1 - .20 * np.cos(np.linspace(.12, np.pi / 2, 9)) ** 1.0]):
            t = np.clip((f - .62) / .38, 0, 1)
            W = np.interp(f, [0, .12, .45, .62], [.205, .222, .246, .247]) * (1 - .44 * t ** 2.6)
            S = np.interp(f, [0, .5, 1], [.158, .152, .108])
            e = min(1, np.sqrt(max(1 - ((f - .90) / .10) ** 2, .0004)) if f > .90 else 1, .35 + f * 30)
            side = .046 * np.interp(f, [0, .15, .5, .75, .95], [.55, .9, 1, .5, .05])
            belly = .016 * np.exp(-((f - .30) / .20) ** 2) - .010 * np.exp(-((f - .72) / .16) ** 2)      # stands out at the loins, gives way at the shoulders
            m = np.array([x, .555, s + .205]) + up * .690 * f
            rows.append([m + [u, 0, 0] + out * (o + .055 + belly * (abs(u) < W * .75)) for u, o in section(W, S, side, e, .105)])
        strips(rows, TONES, 'seat')
        rows = []
        for f in np.concatenate([[0, .01, .035, .075, .13], np.linspace(.2, 1, 11)]):      # the cushion, from its round front edge to the back
            n = np.sqrt(max(1 - (1 - min(f / .16, 1)) ** 2, .0004))
            W = np.interp(f, [0, .12, .5, 1], [.214, .240, .252, .240])
            side = .040 * np.interp(f, [0, .10, .30, .8, 1], [0, .35, 1, 1, .8])
            y_ = .628 - .034 * f - .060 * (1 - n) + .006 * np.sin(np.pi * f)
            rows.append([(x + u, y_ + o, s - .275 + .52 * f + (.020 * (u / W) ** 2 if f < .2 else .020 * (u / W) ** 2 * (1 - f))) for u, o in section(W, .168, side, max(n, .30), .085)])
        strips(rows, TONES, 'seat')
        add('cloth', two((np.array(rows[0]), np.array([[0, i, i + 1] for i in range(1, len(rows[0]) - 1)]))), False, 'seat')
        # head rest: broad, flat before, on two bars
        soft_(15, 3.2, lambda f, e: [np.array([x, 1.222, s + .462]) + up * .185 * f + [u * (.80 + .20 * e) * (1 - .10 * f), 0, 0] + out * (v * e + .018 * np.sin(np.pi * f)) for u, v in ring_(.272, .100, .62, 26)], 'cloth', 'head rest')
        for q in (-1, 1):
            a = np.array([x + q * .066, 1.150, s + .438])
            add('steel', sweep([a, a + up * .110], circle(.0060, 10), up=(0, 0, 1)), False, 'head rest')
            add('dash', turn(pad((.030, .012, .026), .6, 12, 6), rx=.38, at=a + up * .046), False, 'head rest')
        # below: a frame, covers at the sides, the lever that lifts it, rails
        add('dash', turn(pad((.400, .090, .440), .2, 20, 8), at=(x, .500, s + .005)), False, 'seat')
        for q in (-1, 1):
            c_ = np.array([(s - .20, .560), (s - .19, .500), (s - .10, .470), (s + .18, .470), (s + .27, .510), (s + .285, .610), (s + .235, .635), (s + .19, .575)])
            a_, t = fill(rounded(c_, .03), .04)
            add('dash', two((np.column_stack([0 * a_[:, 0] + x + q * .243, a_[:, 1], a_[:, 0]]), t)), False, 'seat')
            e_ = np.concatenate([rounded(c_, .03), rounded(c_, .03)[:1]])
            add('dash', two(sheet(np.stack([np.column_stack([0 * e_[:, 0] + x + q * w_, e_[:, 1], e_[:, 0]]) for w_ in (.243, .215)], 1))), False, 'seat')
            add('steel dark', turn(pad((.040, .035, .56), .15, 8, 6), at=(x + q * .185, .400, s + .01)), False, 'seat')
        way = np.sign(x)
        add('dash', turn(pad((.018, .026, .150), .5, 12, 8), rx=.10, at=(x + way * .254, .535, s - .03)), False, 'seat')
        add('dash', turn(lathe([(.034, 0), (.032, .014), (.0005, .016)], 24), at=(x + way * .243, .575, s + .215), ry=0 if way > 0 else np.pi), False, 'seat')
        # belt: down the post, its buckle beside the seat
        post = [(y_, s + .30 + .02 * (1.17 - y_)) for y_ in np.linspace(1.17, .48, 9)]
        belt_ = np.array([(way * (aside(z, y_) - .056 - .020 * (y_ < .95)), y_, z) for y_, z in post])
        add('lining', two(sheet(np.stack([belt_ - [0, 0, .023], belt_ + [0, 0, .023]], 1))), False, 'belt')
        add('dash', turn(pad((.020, .070, .050), .5, 12, 8), at=belt_[0] + [way * .004, .010, 0]), False, 'belt')
        k = np.array([x - way * .262, .565, s + .175])
        add('dash', turn(pad((.022, .085, .036), .3, 12, 8), rx=.25, at=k), False, 'belt')
        add('red', turn(pad((.014, .006, .024), .3, 8, 6), rx=.25, at=k + [0, .042, .010]), False, 'belt')

    seat(-.365, 1.36)
    seat(.365, 1.36)
    # the bench behind: one cushion and one back across the car, hollow where two sit, seams between the places
    across = np.concatenate([[-.625], np.linspace(-.61, .61, 41), [.625]])
    hollow = lambda x: .020 * np.exp(-((np.abs(x) - .36) / .13) ** 4) * 1.
    line_ = lambda f, r: np.sqrt(np.maximum(1 - (1 - np.minimum(f / r, 1)) ** 2, .0))
    F = np.concatenate([[0, .02, .06, .12], np.linspace(.2, 1, 7)])
    seat_ = np.array([[(x, .470 + .165 * line_(f, .16) - .030 * f - hollow(x) * line_(f, .3) - .05 * (abs(x) > .62), 1.955 + .50 * f) for f in F] for x in across])
    up, out = np.array([0, .925, .380]), np.array([0, .380, -.925])
    H = np.concatenate([np.linspace(0, .86, 8), 1 - .14 * np.cos(np.linspace(.35, np.pi / 2, 6))])
    back_ = np.array([[np.array([x, .570, 2.400]) + up * .575 * h + out * (.085 * np.sqrt(max(1 - max((h - .86) / .14, 0) ** 2, 0)) - hollow(x) * np.sin(np.pi * min(h, .95)) ** .7 - .05 * (abs(x) > .62)) for h in H] for x in across])
    for P in (seat_, back_):
        m = np.abs(P[:, 0, 0])
        k = [0, *[int(np.abs(P[:, 0, 0] - v).argmin()) for v in (-.52, -.18, .18, .52)], len(P) - 1]
        for i, (a, b) in enumerate(zip(k, k[1:])):
            add('cloth grey' if i in (0, 4) else 'cloth', two(sheet(P[a:b + 1])), False, 'rear seat')
        for a in k[1:-1]:
            add('hole', sweep(P[a, 1:], circle(.0016, 5), up=(1, 0, 0)), False, 'rear seat')
    add('lining', two(sheet(np.array([[p, p + [0, -.03, .10]] for p in back_[:, -1]]))), False, 'rear seat')
    for x in (-.375, 0, .375):
        w_ = .235 if x else .20
        soft_(12, 3.2, lambda f, e: [np.array([x, 1.095, 2.635]) + up * (.125 if x else .085) * f + [u * (.80 + .20 * e), 0, 0] + out * (v * e) for u, v in ring_(w_, .085, .62, 24)], 'cloth', 'rear head rest')
        for q in (-1, 1):
            add('steel', sweep([(x + q * .05, 1.055, 2.618), (x + q * .05, 1.115, 2.643)], circle(.0055, 8), up=(0, 0, 1)), False, 'rear head rest')
    for x in (-.17, .17):
        add('dash', turn(pad((.022, .050, .034), .3, 12, 8), rx=-.5, at=(x, .628, 2.40)), False, 'belt')
        add('red', turn(pad((.014, .006, .022), .3, 8, 6), rx=-.5, at=(x, .650, 2.388)), False, 'belt')
    add('lining', turn(pad((1.14, .025, .34), .15), at=(0, 1.030, 2.90)), False, 'shelf')

    # ------------------------------------------------------------ under the roof
    add('dash light', turn(pad((.255, .066, .030), .40, 32, 16), rx=.16, at=(0, 1.250, 1.000)), False, 'inside mirror')
    b_, t = fill(rounded([(-.121, -.026), (.121, -.026), (.121, .026), (-.121, .026)], .014), .012)
    add('looking glass', turn(two((np.column_stack([b_, 0 * b_[:, 0] + .0158]), t)), rx=.16, at=(0, 1.250, 1.000)), False, 'inside mirror')
    y_ = over(0, .925)
    add('dash light', sweep([(0, 1.262, .985), (0, 1.285, .965), (0, y_ - .020, .925)], circle(.011, 12), up=(1, 0, 0)), False, 'inside mirror')
    add('dash light', turn(pad((.075, .035, .100), .5), rx=-.42, at=(0, y_ - .036, .935)), False, 'inside mirror')
    y_ = over(0, 1.22) - .046
    add('roof lining', turn(pad((.235, .036, .20), .28, 28), rx=-.10, at=(0, y_ - .014, 1.22)), False, 'roof console')
    for x in (-.075, .075):
        add('white', turn(pad((.050, .006, .032), .6, 16, 8), rx=-.10, at=(x, y_ - .032, 1.17)), False, 'roof console')
    add('chrome', turn(pad((.034, .012, .034), .9, 16, 8), rx=-.10, at=(0, y_ - .033, 1.18)), False, 'roof console')
    for x in (-.335, .335):
        y_ = over(abs(x), 1.20) - .056
        add('roof lining', turn(pad((.385, .016, .15), .22, 28), rx=-.10, at=(x, y_ - .010, 1.19)), False, 'sun visor')
