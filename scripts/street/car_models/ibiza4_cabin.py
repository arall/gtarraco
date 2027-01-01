"""The cabin of the SEAT Ibiza 6J, traced through two photographs of one 1.9 TDI Stylance, another trim of the same car: `cabin` of ibiza4_cameras.json from between the seats, and SIDE through the open door.

What both show is measured where their lines of sight cross: steering wheel, vents, dials, hood, foot of the dashboard, radio, heating, console, lever, front edge of the seats, the right door. Metres below are those places.
Guessed: backs of the seats, head rests, all behind the front seats, roof, floor, the left door (the mirror of the right one), what the steering wheel hides.
What is called `glove box` is only drawn, not made: the one name that drawn.py draws on the dashboard in every tone.
"""
import numpy as np
from shapely.geometry import Point, Polygon

import ibiza4 as c
from cabin_kit import bent, ends, kit, raised
from cameras import ray
from parts import box, circle, lathe, pad, sheet, sweep, turn
from shell import Skin, inside, rounded
from trace import dense, fill, smooth

CAB = c.CAMS['cabin']
# of in_6jside.jpg, solved with CAB held from 31 places that both show: middle miss 2.5 pixels
SIDE = {'eye': [-1.1573, 1.2819, 1.508], 'R': [[0.606416, -0.040333, 0.794124], [-0.321447, -0.925901, 0.19844], [0.727277, -0.375606, -0.574446]], 'f': 1563.1, 'size': [1920, 1440]}
C0, TILT, RW = np.array(c.STEERING[0]), c.STEERING[1], .1690
MID = C0[0]
at_ = lambda x, xs, ys: np.interp(x, xs, ys)
ease = lambda a, b, v: (t := np.clip((v - a) / (b - a), 0, 1)) * t * (3 - 2 * t)

# ---------------------------------------------------------------- the face of the dashboard, s = FACE(x, y): from its foot up to the edge where the top begins
FOOT = lambda x: at_(x, [-.70, -.64, -.50, -.30, -.16, -.13, -.097, -.065, 0, .065, .10, .124, .176, .227, .279, .33, .38, .432, .486, .541, .60, .70], [.833, .831, .826, .828, .838, .836, .834, .832, .828, .824, .822, .822, .831, .837, .839, .838, .836, .833, .829, .825, .821, .818])
EDGE = lambda x: at_(x, [-.70, -.64, -.58, -.50, -.34, -.12, 0, .14, .233, .306, .38, .456, .532, .60, .70], [.958, .972, .990, 1.006, 1.026, 1.030, 1.031, 1.029, 1.019, 1.011, 1.001, .987, .974, .962, .945])
MIDDLE_ = ([0, .2, .44, .56, .66, .76, .826, .925, 1], [.792, .780, .752, .727, .696, .662, .643, .612, .575])
ENDS = ([0, .25, .5, .76, .88, 1], [.778, .775, .757, .717, .692, .650])
corner = lambda x: .22 * np.maximum(np.abs(x) - .60, 0) ** 1.35


VENTS = (((-.058, .995, .645), (0, .62, .78), .0460), ((.082, .993, .664), (-.03, .62, .78), .0460), ((.585, .964, .670), (-.05, .42, .91), .0438), ((-.588, .981, .650), (.05, .36, .93), .0425))      # middle, way it looks, radius


def FACE(x, y):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    a, b = FOOT(x), EDGE(x)
    u = (y - a) / (b - a)
    w = ease(.14, .52, np.abs(x))
    over_ = np.maximum(u - 1, 0) * (b - a)
    hollow = .018 * ease(.62, .47, u) * ease(.0, .30, u) * ease(.19, .32, x) * ease(.60, .46, x)      # before the passenger, under a soft edge
    s = at_(u, *MIDDLE_) * (1 - w) + at_(u, *ENDS) * w - corner(x) - 3 * over_ - hollow
    for (m, n, r), reach in zip(VENTS[2:], (.125, .088)):                                  # at the ends it lies further back than these curves tell: it runs into the plane of the vent
        k = ease(r + reach, r + .012, np.hypot(x - m[0], (y - m[1]) / (n[2] / np.hypot(*n[1:]))))
        s = s * (1 - k) + (m[2] - .012 - (n[0] * (x - m[0]) + n[1] * (y - m[1])) / n[2]) * k
    return s


LOWER = lambda x, y: at_(y, [.690, .698, .72, .80, .835], [.66, .735, .752, .778, .786]) - corner(x)
STACK = lambda x, y: at_(y, [.620, .650, .680, .715, .741, .809, .830], [.745, .772, .797, .812, .809, .790, .786]) + 0 * x      # heating and the two posts beside the pocket
DECK = lambda x, y: .780 + (.615 - y) / .435 + 0 * x
PLATE = lambda x, y: .684 + .35 * (.98 - y) + 0 * x                # round the dials
WHEEL = lambda x, y: C0[2] + np.tan(TILT) * (C0[1] - y) + 0 * x
PAD = lambda x, y: FACE(x, y) + .0028
PADS = lambda x, y: FACE(x, y) + .0016

DIGIT = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
STROKE = {'a': ((0, 1), (.6, 1)), 'b': ((.6, 1), (.6, .5)), 'c': ((.6, .5), (.6, 0)), 'd': ((0, 0), (.6, 0)), 'e': ((0, .5), (0, 0)), 'f': ((0, 1), (0, .5)), 'g': ((0, .5), (.6, .5))}


def text(word, high):
    """Strokes of figures standing upright, their middle at 0."""
    out, x0 = [], -len(word) * high * .41 + high * .1
    for j, g in enumerate(word):
        for k in DIGIT[g]:
            out.append(np.array(STROKE[k]) * high + [x0 + j * high * .82, -high / 2])
    return out


def strokes(lines):
    """[(a, b, width)] in a plane as thin boxes: points and triangles."""
    P, T = [], []
    for a, b, wide in lines:
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = (b - a) / np.hypot(*(b - a))
        q = np.array([-d[1], d[0]]) * wide / 2
        a, b = a - d * wide * .4, b + d * wide * .4
        T += [[len(P), len(P) + 1, len(P) + 2], [len(P), len(P) + 2, len(P) + 3]]
        P += [a - q, b - q, b + q, a + q]
    return np.array(P), np.array(T)


def frame(m, n):
    """A place and the way it looks: (right, up, out) to points."""
    n = np.asarray(n, float) / np.linalg.norm(n)
    u = np.cross((0, 1, 0), n)
    u /= np.linalg.norm(u)
    M = np.stack([u, np.cross(n, u), n])
    return lambda q: np.asarray(m, float) + np.asarray(q, float) @ M


def build(add, two, aside, over, badge, region, IN, patch):
    raw = add

    def add(tone, part, both=True, name=''):
        """Sheets round the cabin turn their face to it: bake.py shows the lining from there alone, and with its light from behind it would shine as if it lay outside."""
        if name in ('door card', 'floor', 'tunnel'):
            p, t = np.asarray(part[0], float), np.asarray(part[1])
            h = len(t) // 2
            a, b, d = (p[t[:h, i]] for i in range(3))
            if (np.cross(b - a, d - a) * ([0, .85, 0] - (a + b + d) / 3 * [1, 1, 0])).sum() < 0:
                part = p, np.concatenate([t[h:], t[:h]])
        raw(tone, part, both, name)
    K, E = kit(add, two, CAB, near=1.60, far=.35), kit(add, two, SIDE, near=1.40, far=.35)
    meet, panel, rail = K.meet, K.panel, K.rail
    ring_ = lambda r, n: np.array([(r * np.cos(a), r * np.sin(a)) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)])

    def inner(P, gap=.014):
        """Points held inside the metal."""
        P = np.array(P, float)
        for q in P.reshape(-1, 3):
            for _ in range(3):
                free = c.plain(abs(q[0]), q[1], q[2]) + gap
                if free < 0:
                    break
                n = c.normal(np.array([[abs(q[0]), q[1], q[2]]]))[0] * [np.sign(q[0]) or 1, 1, 1]
                q -= n * free
        return P

    # ------------------------------------------------------------ dashboard
    def side_of(s, y):
        """How far the dashboard reaches beside the door, and before it."""
        return aside(s, max(y, .70)) - (.058 if s > .45 else .020)

    def top(x):
        """The top, from the edge of the face to the foot of the windscreen."""
        y0, s0, rise = float(EDGE(x)), float(FACE(x, EDGE(x))), .016 + .030 * (abs(x) / .6) ** 2
        out = []
        for s in np.concatenate([s0 - np.array([.006, .020, .045]), np.linspace(s0 - .085, .270, 5)]):
            out.append((x, min(y0 + rise * (1 - np.exp(-(s0 - s) / .045)), over(abs(x), s) - .013 if s < .75 else 9), s))
        return out

    def held(rows):
        P = np.array(rows, float)
        for q in P.reshape(-1, 3):
            lim = side_of(q[2], q[1])
            q[0] = np.clip(q[0], -lim, lim)
        return P

    def face(xs, us, S=FACE, up=0.):
        """A piece of the face: `xs(u)` its places across at a share u of its height."""
        g = np.array([[(x, FOOT(x) + (EDGE(x) - FOOT(x)) * u) for u in us for x in [xs(u)[j]]] for j in range(len(xs(0)))])
        return raised(g.reshape(-1, 2), S, up).reshape(*g.shape[:2], 3)
    U = np.array([0, .06, .14, .25, .36, .45, .56, .66, .76, .83, .89, .945, .98, 1])
    share = lambda q: np.clip((q[:, 1] - FOOT(q[:, 0])) / (EDGE(q[:, 0]) - FOOT(q[:, 0])), 0, 1)
    line = meet(smooth([(745, 729), (729, 700), (727, 670), (735, 600), (757, 540), (785, 480), (812, 430), (840, 404)], 40), FACE)      # where the dark pad ends towards the dials
    LEFT_OF = lambda u, k=np.argsort(share(line)): at_(u, share(line)[k], line[k, 0]) + .030 * np.maximum(u - .93, 0) / .07
    edge_ = E.meet(smooth([(520, 568), (560, 602), (600, 640), (650, 700), (685, 765), (694, 795), (686, 818)], 30), FACE)
    RIGHT_OF = lambda u, k=np.argsort(share(edge_)): np.maximum(at_(u, share(edge_)[k], edge_[k, 0]), at_(u, [.35, .6], [-.60, -.521]))
    ARCH_ = np.array([(-.158, .893), (-.164, .945), (-.155, .992), (-.125, 1.024), (-.080, 1.041), (0, 1.047), (.080, 1.041), (.125, 1.024), (.155, .992), (.164, .945), (.158, .893)])      # the opening for the dials

    def opened(P, tone, lid=None):
        """A piece of the face without what lies within the collars of the vents and the opening; `lid`: the tone that the picture gives it."""
        k = Skin(*sheet(P))
        for m, n, r in VENTS:
            f = frame(m, n)
            M = np.stack([f([v])[0] - f([[0, 0, 0]])[0] for v in np.eye(3)])

            def hole(p):
                q = (p - m) @ M.T
                return np.maximum(np.hypot(q[:, 0], q[:, 1]) - r - .014, np.abs(q[:, 2]) - .07)
            k.region('gone', hole)
        k.region('gone', lambda p: inside(ARCH_ + [MID, 0], p[:, :2]))
        p, u = patch(k.p, k.t[k.of == 0])[:2]
        add(tone, two((p, u)), False, 'dashboard')
        if lid:
            add(lid, two((p + [0, 0, .0006], u)), False, 'glove box')
    t = np.linspace(0, 1, 30)
    V = np.unique(np.concatenate([U, np.linspace(.30, 1, 15)]))
    right = face(lambda u: LEFT_OF(u) + (.715 - LEFT_OF(u)) * t, V, up=.0022)
    left = face(lambda u: -.715 + (RIGHT_OF(u) + .715) * t[::2], V, up=.0022)
    for P in (right, left):                                    # all this plastic is between `dash` and `dash light`
        opened(held(P), 'dash', 'button')
    for P in (right[0], left[-1]):
        add('dash', two(sheet(np.stack([P, P - [0, 0, .006]], 1))), False, 'dashboard')
        add('hole', two(sheet(np.stack([P + [-.0009, 0, .0012], P + [.0009, 0, .0012]], 1))), False, 'glove box')
    t = np.linspace(0, 1, 34)
    opened(face(lambda u: RIGHT_OF(u) - .012 + (LEFT_OF(u) - RIGHT_OF(u) + .024) * t, U), 'dash', 'button')      # runs on under both pads
    e_ = dense(ARCH_ + [MID, 0], .03)
    e_ = np.concatenate([e_, e_[:1]])
    add('dash light', two(sheet(np.stack([np.column_stack([e_, np.maximum(FACE(e_[:, 0], np.minimum(e_[:, 1], EDGE(e_[:, 0]))), PLATE(e_[:, 0], e_[:, 1]))]), raised(e_, PLATE, -.002)], 1))), False, 'dashboard')
    X = np.linspace(-.72, .72, 61)
    add('dash light', two(sheet(held([[(x, float(EDGE(x)), float(FACE(x, EDGE(x))))] + top(x) for x in X]))), False, 'dashboard')
    P = np.array([[(v * w, over(abs(v * w), s) - d, s) for v in np.linspace(-1, 1, 15)] for s, w, d in ((.275, .60, .022), (.20, .50, .018), (.13, .38, .016), (.088, .30, .016))])
    add('black', two(sheet(inner(P))), False, 'dashboard')      # under the foot of the windscreen, or one looks from outside into the hollow dashboard
    lip = lambda x: [(x, FOOT(x) + .005, float(FACE(x, FOOT(x))) + .001), (x, FOOT(x) + .002, float(FACE(x, FOOT(x))) + .007), (x, FOOT(x) - .005, float(FACE(x, FOOT(x))) + .008), (x, FOOT(x) - .011, float(LOWER(x, FOOT(x) - .011)) + .003)]
    low = held([lip(x) + [(x, y, float(LOWER(x, y))) for y in (.80, .76, .72, .703, .695)] + [(x, .694, .62), (x, .72, .46)] for x in X])
    for q in (X <= -.14, np.abs(X) < .17, X >= .14):           # apart beside the heating: a triangle that reaches behind it would lose the picture
        add('dash', two(sheet(low[q][:, :9])), False, 'dashboard')
    add('button', two(sheet(low[:, 8:])), False, 'column')      # a name that no card draws, so its tone stays
    add('button', two(sheet(low[:, 1:9] + [0, 0, .0006])), False, 'glove box')
    for way in (0, -1):                                        # the ends, seen with the door open
        P = held([[(x, FOOT(x) + (EDGE(x) - FOOT(x)) * u, float(FACE(x, FOOT(x) + (EDGE(x) - FOOT(x)) * u))) for u in U] + top(x) for x in [X[way]]])[0]
        q = np.concatenate([low[way][::-1], P])
        add('dash light', two((np.concatenate([q, q.mean(0)[None]]), np.array([[i, i + 1, len(q)] for i in range(len(q) - 1)]))), False, 'dashboard')

    # round vents that stand in the pad like eyes: a dark collar, a bright ring, two flaps
    for m, n, r in VENTS:
        f = frame(m, n)
        turned = lambda prof, k=28: np.stack([np.column_stack([ring_(a, k), np.full(k, h)]) for a, h in prof], 1)
        wrap = lambda P: sheet(np.concatenate([P, P[:1]]))
        put = lambda part: (f(part[0]), part[1])
        k = 22                                                # sides: with more, lighten.py takes some out and leaves it crooked

        def level(w):
            """How high the face of the dashboard lies on a ring round the vent: the collar has to go down into it."""
            lo, hi = np.full(k, -.060), np.full(k, .030)
            for _ in range(30):
                h = (lo + hi) / 2
                q = f(np.column_stack([ring_(w, k), h]))
                free = q[:, 2] > FACE(q[:, 0], q[:, 1]) + .0022
                lo, hi = np.where(free, lo, h), np.where(free, h, hi)
            return (np.roll(h, 1) + 2 * h + np.roll(h, -1)) / 4
        a_, b_ = level(r + .018), level(r + .026)
        P = np.stack([np.column_stack([ring_(w, k), h * np.ones(k)]) for w, h in ((r + .0020, .0010), (r + .0062, .0015), (r + .0115, np.minimum(-.0015, a_ * .35)), (r + .018, a_ + .003), (r + .026, b_ - .010))], 1)
        add('button', put(two(wrap(P))), False, 'knob')       # too steep for the picture: under a name that keeps its own tone
        a, u = fill(ring_(r + .0040, k), .05)                  # one disc; ring, flaps and the dark behind them are drawn on it, so they are round
        add('hole', put(two((np.column_stack([a, 0 * a[:, 0] + .0022]), u))), False, 'vent')
        flat_ = lambda prof, tone: add(tone, put(two(wrap(turned([(w, .0028 + h) for w, h in prof], 40)))), False, 'glove box')
        flat_([(r - .0034, 0), (r - .0015, .0006), (r + .0014, .0004)], 'light')
        flat_([(r + .0014, .0003), (r + .0045, .0003)], 'black')
        for low_, high_, bow_, tone in ((-.84, .04, .20, 'dash'), (.08, .90, .03, 'dash')):      # flaps, like eyelids
            v = np.linspace(-.80, .80, 25)
            half = np.sqrt(.86 - v ** 2)
            a, b = np.maximum(low_, -half), np.minimum(high_ - .10 + bow_ * (1 - (v / .8) ** 2), half)
            for w0, w1, tone_ in ((0, .5, 'button' if low_ > 0 else 'dash'), (.5, 1, 'button')):
                P = np.stack([np.column_stack([v * r, (a + np.maximum(b - a, 0) * w) * r, 0 * v + .0032]) for w in (w0, w1)], 1)
                add(tone_, put(two(sheet(P))), False, 'glove box')
            P = np.stack([np.column_stack([v * r, np.maximum(a, b) * r + w, 0 * v + .0034]) for w in (-.0011, .0002)], 1)
            add('dash light', put(two(sheet(P))), False, 'glove box')

    # radio in its frame
    rail(rounded([(779, 575), (784, 552), (800, 541), (850, 538), (1000, 535), (1150, 537), (1190, 543), (1203, 560), (1200, 620), (1190, 690), (1180, 712), (1150, 722), (1000, 725), (850, 724), (805, 715), (790, 690), (781, 630)], 5), 'hole', .0018, PADS, .0022, 'glove box', True, many=90)
    R_ = rounded([(805, 592), (809, 585), (1172, 583), (1177, 590), (1174, 640), (1165, 668), (1150, 688), (1120, 695), (1000, 699), (900, 698), (845, 693), (822, 680), (809, 650)], 5)
    panel(R_, 'gloss', PADS, .0030, deep=.004)
    panel(rounded([(846, 590), (1096, 586), (1100, 650), (1088, 676), (1000, 679), (865, 677), (852, 660), (846, 625)], 4), 'black', PADS, .0036, 'glove box')
    panel([(881, 608), (1066, 608), (1066, 658), (877, 658)], 'red dark', PADS, .0039, 'glove box', r=3)
    panel([(884, 612), (1062, 612), (1062, 622), (884, 622)], 'red glow', PADS, .0042, 'glove box', r=2)
    for x0, x1 in ((888, 926), (1018, 1058)):
        panel([(x0, 614), (x1, 614), (x1, 620), (x0, 620)], 'red dark', PADS, .0044, 'glove box')
    for word, (px, py), h in (('908', (970, 635), 14), ('3', (1052, 638), 8)):
        p, u = strokes([(a * [1, -1] + [px, py], b * [1, -1] + [px, py], h * .17) for a, b in text(word, h)])
        add('red glow', two((raised(meet(p, PADS), PADS, .0044), u)), False, 'glove box')
    panel([(973, 640), (976, 640), (976, 643), (973, 643)], 'red glow', PADS, .0044, 'glove box')
    for a, b in (((846, 588), (846, 625)), ((846, 625), (852, 660)), ((852, 660), (866, 678)), ((866, 678), (1086, 678)), ((1086, 678), (1100, 655)), ((805, 611), (845, 611)), ((807, 638), (846, 638)), ((812, 664), (854, 664)), ((870, 680), (872, 697)), ((938, 680), (938, 698)), ((1008, 680), (1008, 698)), ((1078, 680), (1078, 697)), ((1125, 663), (1118, 694))):
        rail([a, b], 'button', .0008, PADS, .0038, 'glove box', n=4)
    for x0, x1, y in ((815, 835, 597), (815, 835, 624), (819, 839, 651), (835, 854, 681), (896, 914, 687), (967, 980, 688), (1040, 1049, 688), (966, 981, 594)):
        panel([(x0, y - 1.7), (x1, y - 1.7), (x1, y + 1.7), (x0, y + 1.7)], 'white', PADS, .0040, 'glove box', deep=.0002)
    for x, y in ((824, 610), (826, 637), (830, 664), (871, 685), (938, 687), (1009, 687), (1077, 687), (1121, 679)):
        panel([(x + 2.2 * np.cos(a), y + 2.2 * np.sin(a)) for a in np.linspace(0, 6.28, 8, endpoint=False)], 'light', PADS, .0042, 'glove box', deep=.0002)
    panel([(1090, 603), (1100, 598), (1160, 598), (1168, 604), (1168, 635), (1160, 642), (1100, 642), (1090, 636)], 'button', PADS, .0050, r=4, deep=.003)
    for x in (1097, 1160):
        rail([(x, 611), (x - 1, 619), (x, 629)], 'white', .0009, PADS, .0056, 'glove box', n=4)
    m = raised(meet([(1128, 620)], PADS), PADS, .004)[0]
    n_ = raised(meet([(1128, 620)], PADS), PADS, .104)[0] - m
    f = frame(m, n_)
    k = 18
    P = np.stack([np.column_stack([ring_(a, k), np.full(k, h)]) for a, h in ((.0150, 0), (.0142, .004), (.0115, .0055), (.0108, .016), (.0095, .0180), (.0004, .0172))], 1)
    p, u = two(sheet(np.concatenate([P, P[:1]])))
    add('dash', (f(p), u), False, 'knob')
    for q, tone in (([(823, 560), (880, 557), (880, 568), (826, 569)], 'button'), ([(1102, 556), (1158, 559), (1154, 568), (1102, 568)], 'button'), ([(879, 556), (1102, 555), (1101, 568), (880, 569)], 'hole'), ([(886, 560), (1094, 559), (1094, 563), (886, 565)], 'dash')):
        panel(q, tone, PADS, .0030 if tone != 'dash' else .0034, 'glove box', r=2)
    panel([(1858, 612), (1903, 614), (1903, 619), (1858, 617)], 'button', PADS, .0005, 'glove box')      # AIRBAG

    # light switch on the left pad, read in the photograph from the side
    SW = rounded([(522, 745), (530, 722), (560, 702), (600, 689), (625, 694), (640, 712), (662, 745), (669, 775), (660, 795), (630, 812), (598, 820), (570, 812), (540, 785)], 8)
    E.panel(SW, 'button', PAD, .0012, 'glove box')
    E.rail(SW, 'hole', .0014, PAD, .0016, 'glove box', True, many=60)
    f = frame(raised(E.meet([(572, 766)], PAD), PAD, .002)[0], (.02, .16, .98))
    a, u = fill(ring_(.0265, 28), .03)
    add('black', (f(np.column_stack([a, 0 * a[:, 0] + .0015])), u), False, 'glove box')
    add('dash', two(lathe_at(f, [(.0200, 0), (.0195, .006), (.0004, .0062)], 20)), False, 'knob')
    lean = np.radians(38)
    g = lambda q: f(np.column_stack([q[:, 0] * np.cos(lean) - q[:, 1] * np.sin(lean), q[:, 0] * np.sin(lean) + q[:, 1] * np.cos(lean), q[:, 2]]))
    p, u = turn(pad((.041, .0095, .022), .25, 12, 6), at=(0, 0, .009))
    add('dash', (g(p), two((p, u))[1]), False, 'knob')
    for w_ in np.radians([150, 118, 86, 54, 200, 222]):
        q = np.array([np.cos(w_), np.sin(w_)]) * .0238
        p, u = strokes([(q - [.0022, 0], q + [.0022, 0], .0022)])
        add('white', two((f(np.column_stack([p, 0 * p[:, 0] + .0022])), u)), False, 'glove box')

    # ------------------------------------------------------------ dials: a plate under a hood, two deep bright bowls that lean to one another, a display between them
    OUT_, IN_, R1, R2 = .097, .084, .0635, .0495          # of bowls and faces: how far from the middle, how wide
    ROUND_ = lambda way, k=30: np.column_stack([MID + way * OUT_ + R1 * np.cos(w := np.linspace(0, 2 * np.pi, k, endpoint=False)), .983 + R1 * np.cos(.34) * np.sin(w)])
    a, u = fill(ARCH_ + [MID, 0], .03, [ROUND_(-1), ROUND_(1)])
    add('dash light', two((raised(a, PLATE, 0), u)), False, 'dashboard')
    for way, marks, a0, step, red in ((-1, ('0', '10', '20', '30', '40', '50', '60'), 79, 48.8, 5), (1, ('0', '20', '40', '60', '80', '100', '120', '140', '160', '180', '210', '240'), 82, 26, 99)):
        rim = frame((MID + way * OUT_, .983, .697), (-way * .10, .34, .93))
        foot = frame((MID + way * IN_, .955, .652), (-way * .10, .34, .93))
        k = 22
        rows = [rim(np.column_stack([ring_(R1 * f_, k), np.full(k, h)])) for f_, h in ((1.05, -.016), (1.045, .0015), (1.005, .0035), (.965, -.002))]
        last = rows[-1]
        base = foot(np.column_stack([ring_(R2, k), np.zeros(k)]))
        rows += [last + (base - last) * f_ + (base.mean(0) - base) * -.10 * np.sin(np.pi * f_) for f_ in (.35, .7, 1)]
        P = np.stack(rows, 1)
        P = np.concatenate([P, P[:1]])
        add('light', two(sheet(P[:, :4])), False, 'dashboard')
        add('lining light', two(sheet(P[:, 3:])), False, 'dashboard')
        a, u = fill(ring_(R2 + .0005, k), .03)
        add('dials', two((foot(np.column_stack([a, 0 * a[:, 0] + .0002])), u)), False, 'dials')
        lines = {'white': [], 'red glow': []}
        many = (len(marks) - 1) * 2
        for i in range(many + 1):
            d = np.radians(a0 + i * step / 2)
            d = np.array([np.cos(d), -np.sin(d)])
            lines['white'].append((d * R2 * .93, d * R2 * (.82 if i % 2 == 0 else .87), .0013 if i % 2 == 0 else .0009))
            if i % 2 == 0:
                lines['white'] += [(p_ + d * R2 * .62, q_ + d * R2 * .62, .00085) for p_, q_ in text(marks[i // 2], .0068)]
            if i / 2 >= red and i < many:
                e = np.radians(a0 + (i + 1) * step / 2)
                lines['red glow'].append((d * R2 * .965, np.array([np.cos(e), -np.sin(e)]) * R2 * .965, .0014))
        d = np.radians(a0)
        d = np.array([np.cos(d), -np.sin(d)])
        for tone, some in lines.items():
            if some:
                p, u = strokes(some)
                add(tone, two((foot(np.column_stack([p, 0 * p[:, 0] + .0012])), u)), False, 'dials')
        p, u = strokes([(d * .004, d * R2 * .80, .0019)])
        add('red glow', two((foot(np.column_stack([p, 0 * p[:, 0] + .0062])), u)), False, 'needle')
        add('button', two(lathe_at(foot, [(.0078, .001), (.0074, .0070), (.0004, .0078)], 16)), False, 'needle')
    T_ = np.array([(-.0445, 1.019), (.0445, 1.019), (.020, .972), (.019, .925), (-.019, .925), (-.020, .972)]) + [MID, 0]
    a, u = fill(T_, .04)
    add('screen', two((raised(a, PLATE, .0012), u)), False, 'dials')
    a, u = fill(np.array([(-.019, 1.008), (.019, 1.008), (.0185, .966), (-.0185, .966)]) + [MID, 0], .04)
    add('black', two((raised(a, PLATE, .0016), u)), False, 'needle')
    for word, y in (('1428', 1.000), ('18', .989), ('63', .981), ('636', .972)):
        p, u = strokes([(a + [MID + .004, y], b + [MID + .004, y], .0011) for a, b in text(word, .0062)])
        add('red glow', two((raised(p, PLATE, .0020), u)), False, 'needle')
    # the hood, measured along its lip
    LIP = np.array([(-.139, 1.030, .668), (-.130, 1.042, .675), (-.110, 1.053, .684), (-.091, 1.061, .689), (-.058, 1.069, .690), (-.027, 1.072, .690)])
    LIP = smooth(np.concatenate([LIP, LIP[::-1] * [-1, 1, 1]]), 25) + [MID, 0, 0]
    w = np.sin(np.linspace(.0, np.pi, 25)) ** .5
    under = np.column_stack([MID + (LIP[:, 0] - MID) * .965, np.minimum(LIP[:, 1] - .014, 1.050), LIP[:, 2] - .034])
    P = np.stack([under, LIP + [0, -.0045, -.004], LIP, LIP + [0, .0050, -.005], LIP + np.column_stack([0 * w, .004 + .007 * w, -.020 - .018 * w]), LIP + np.column_stack([0 * w, -.006 + .010 * w, -.040 - .050 * w]), LIP + np.column_stack([0 * w, -.030 - .010 * w, -.060 - .100 * w])], 1)
    add('roof lining', two(sheet(inner(P, .016))), False, 'dashboard')
    w = np.linspace(-1, 1, 25)
    foot_ = np.column_stack([MID + .158 * w, .975 + .068 * np.maximum(1 - np.abs(w) ** 3.2, 0)])
    add('roof lining', two(sheet(np.stack([raised(foot_, PLATE, .001), under], 1))), False, 'dashboard')

    # ------------------------------------------------------------ heating, and under it an open pocket between two posts that run into the console
    lft = smooth([(774, 758), (786, 800), (800, 870), (810, 930), (826, 985), (829, 1010)], 30)
    rgt = smooth([(1207, 754), (1196, 810), (1184, 880), (1166, 935), (1146, 985), (1149, 1010)], 30)
    a, b = meet(lft, STACK), meet(rgt, STACK)
    HOLE = rounded([(843, 896), (870, 896), (1000, 899), (1138, 901), (1141, 916), (1128, 950), (1114, 980), (851, 980)], 6)
    h = meet(dense(HOLE, 24), STACK)
    a_, u = fill(np.concatenate([a[:, :2], b[::-1, :2]]), .025, [h[:, :2]])
    add('dash', two((raised(a_, STACK, .004), u)), False, 'dashboard')
    add('button', two((raised(a_, STACK, .0044), u)), False, 'glove box')
    for e in (a, b):                                           # its flanks run back to the lower dashboard
        add('dash light', two(sheet(np.stack([raised(e[:, :2], STACK, .004), e + np.column_stack([np.sign(e[:, 0]) * .004, 0 * e[:, 0], 0 * e[:, 0] - .006]), np.column_stack([e[:, 0] + np.sign(e[:, 0]) * .006, e[:, 1], 0 * e[:, 0] + .66])], 1))), False, 'dashboard')
    h = np.concatenate([h, h[:1]])
    m = h.mean(0)
    deep = np.column_stack([m[0] + (h[:, 0] - m[0]) * .90, m[1] + (h[:, 1] - m[1]) * .86, 0 * h[:, 0] + .665])
    add('button', two(sheet(np.stack([raised(h[:, :2], STACK, .004), deep], 1))), False, 'column')
    add('dash', two((np.concatenate([deep[:-1], deep.mean(0)[None]]), np.array([[i, (i + 1) % (len(deep) - 1), len(deep) - 1] for i in range(len(deep) - 1)]))), False, 'column')
    H_ = lambda x, y: STACK(x, y) + .0046
    rail([(821, 762), (826, 800), (834, 840), (842, 862), (862, 873), (900, 877), (1000, 880), (1090, 879), (1130, 876), (1150, 866), (1160, 845), (1168, 805), (1174, 765)], 'button', .0016, H_, .0002, 'glove box')
    rail(rounded([(842, 770), (870, 766), (1000, 766), (1130, 769), (1153, 776), (1152, 800), (1147, 845), (1135, 863), (1100, 867), (1000, 865), (880, 861), (862, 850), (850, 820)], 6), 'dash light', .0050, H_, -.0012, 'glove box', True, many=60)
    panel(rounded([(848, 776), (870, 772), (1000, 772), (1128, 775), (1147, 781), (1146, 800), (1141, 842), (1131, 857), (1100, 861), (1000, 859), (884, 855), (868, 846), (856, 820)], 6), 'dash', H_, .0004, 'glove box')
    panel(rounded([(873, 783), (880, 778), (908, 777), (1078, 777), (1110, 780), (1119, 786), (1118, 800), (1112, 830), (1104, 850), (1095, 856), (1000, 860), (900, 853), (886, 842), (878, 815)], 4), 'gloss', H_, .0022, deep=.003)
    panel([(926, 788), (1058, 788), (1058, 818), (931, 819)], 'screen', H_, .0026, 'glove box', r=2)
    rail([(910, 780), (915, 815), (927, 833), (950, 839), (1050, 839), (1068, 830), (1076, 805), (1080, 782)], 'button', .0009, H_, .0026, 'glove box')
    for x0, x1, y in ((886, 901, 791), (892, 903, 817), (896, 909, 842), (930, 938, 847), (959, 967, 849), (989, 997, 849), (1019, 1027, 850), (1049, 1060, 849), (1083, 1091, 845), (1097, 1103, 796), (1092, 1097, 819)):
        panel([(x0 + 2, y - 1.6), (x1 - 2, y - 1.6), (x1 - 2, y + 1.6), (x0 + 2, y + 1.6)], 'white', H_, .0026, 'glove box', deep=.0002)
    for i, y in enumerate((817, 823, 829, 834, 840, 846)):
        rail([(858 + i * 1.4, y), (878 + i * 2.2, y)], 'hole', .0013, H_, .0016, 'glove box', n=4)
        rail([(1116 - i * 1.6, y + 4), (1136 - i * 1.6, y + 4)], 'hole', .0013, H_, .0016, 'glove box', n=4)
    # glove box: joint and pull; before the knees of the driver a drawer
    rail([(1212, 872), (1240, 838), (1290, 785), (1350, 748), (1400, 735), (1500, 729), (1700, 725), (1880, 720)], 'hole', .0018, LOWER, .0025, 'glove box')
    panel([(1534, 788), (1543, 764), (1560, 757), (1620, 753), (1667, 754), (1650, 768), (1610, 786), (1570, 792)], 'button', LOWER, .0025, 'glove box')
    panel([(1542, 767), (1555, 757), (1610, 753), (1665, 754), (1640, 768), (1590, 772)], 'dash', LOWER, .0030, 'glove box')
    rail([(215, 846), (330, 845)], 'hole', .0030, LOWER, .0025, 'glove box', n=4)
    rail([(140, 788), (320, 778)], 'hole', .0014, LOWER, .0025, 'glove box', n=4)
    # on the top: the eye in the middle, the grilles for the side windows
    for x, s, r in ((.037, .490, .031),):
        y = top(x)[3][1]
        add('dash', two(turn(lathe([(r, .0006), (r * .98, .0026), (r * .80, .0036), (.0004, .0034)], 20), rz=np.pi / 2, at=(x, y + .0006, s))), False, 'dashboard')
    for way in (-1, 1):
        q = []
        for x, s in ((.425 if way > 0 else .520, .525 if way > 0 else .566), (.572, .590), (.580, .566), (.420 if way > 0 else .515, .500 if way > 0 else .541)):
            x *= way
            row = np.array([(x, float(EDGE(x)), float(FACE(x, EDGE(x))))] + top(x))
            q.append((x, np.interp(-s, -row[:, 2], row[:, 1]) + .0035, s))
        add('hole', two((np.array(q), np.array([[0, 1, 2], [0, 2, 3]]))), False, 'dashboard')

    # ------------------------------------------------------------ middle console
    lft = smooth([(829, 975), (833, 1060), (840, 1140), (862, 1250), (884, 1340), (893, 1375)], 24)
    rgt = smooth([(1138, 975), (1146, 1060), (1152, 1150), (1158, 1250), (1160, 1340), (1160, 1375)], 24)
    a, b = meet(lft, DECK), meet(rgt, DECK)
    rows = []
    for v in np.concatenate([[.650], np.linspace(.634, .530, 13), [.512]]):
        l, r = np.interp(-v, -a[:, 1], a[:, 0]), np.interp(-v, -b[:, 1], b[:, 0])
        s = float(DECK(0, v))
        rows.append([(l - .010, .36, s), (l - .004, v - .060, s), (l, v - .006, s), (l + .004, v + .001, s), (l + .015, v + .002, s), (l + .019, v - .003, s), (r - .019, v - .003, s), (r - .015, v + .002, s), (r - .004, v + .001, s), (r, v - .006, s), (r + .004, v - .060, s), (r + .010, .36, s)])
    for drop, k_ in ((.006, .016), (.030, .030), (.060, .034)):
        rows.append([(x, max(y - drop * (1 if y > .44 else 0), .36), s + k_) for x, y, s in rows[14]])
    P = np.array(rows)
    add('dash light', two(sheet(P[1:14, 2:10])), False, 'console')
    add('button', two(sheet(P[1:14, 2:10] + [0, .0005, .0005])), False, 'console')
    add('dash', two(sheet(P[13:, 4:8])), False, 'tunnel')
    for some in (P[:, :3], P[:, 9:], P[:2, 2:10], P[13:, 2:5], P[13:, 7:10]):      # its flanks and ends go by another name: with them the card of the console finds no room in the picture
        add('button', two(sheet(some)), False, 'tunnel')
    D = lambda x, y: DECK(x, y) - .0022 / .435
    panel([(861, 1066), (866, 1062), (1112, 1056), (1116, 1062), (1126, 1160), (1121, 1290), (1112, 1338), (1090, 1346), (925, 1348), (913, 1330), (890, 1200), (872, 1120)], 'dash', D, .0024, 'console', r=4, deep=.003)
    rail([(880, 1058), (878, 985), (884, 978), (998, 975), (1003, 980), (1004, 1058)], 'hole', .0014, D, .0008, 'console')
    rail([(870, 967), (1000, 960), (1090, 955)], 'hole', .0012, D, .0008, 'console')
    panel([(1049 + 21 * np.cos(w_), 1005 + 23 * np.sin(w_)) for w_ in np.linspace(0, 6.28, 20, endpoint=False)], 'button', D, .0018, 'console')
    panel([(1036, 990), (1063, 990), (1065, 1030), (1037, 1030)], 'hole', D, .0024, 'console', r=3)
    panel([(1045, 1002), (1055, 1002), (1055, 1006), (1045, 1006)], 'white', D, .0030, 'console')
    for x, w_ in ((917, 42), (1070, 42)):                      # two cups
        q = [(x + w_ * np.cos(v), 1096 + 32 * np.sin(v)) for v in np.linspace(0, 6.28, 26, endpoint=False)]
        panel(q, 'black', D, .0030, 'console')
        rail(q, 'button', .0016, D, .0032, 'console', True, many=40)
    for x0, x1, y0, y1 in ((888, 924, 1140, 1164), (927, 960, 1136, 1146), (1012, 1032, 1134, 1146), (1031, 1068, 1130, 1155), (1073, 1108, 1129, 1154)):
        panel([(x0, y0 + 1), (x1, y0), (x1 + 1, y1 - 1), (x0 + 1, y1)], 'button', D, .0032, 'console', r=2)
        panel([((x0 + x1) / 2 - 3, y0 + 4), ((x0 + x1) / 2 + 3, y0 + 4), ((x0 + x1) / 2 + 3, y0 + 6.5), ((x0 + x1) / 2 - 3, y0 + 6.5)], 'white', D, .0036, 'console')
    panel([(975, 1142), (983, 1154), (967, 1154)], 'red glow', D, .0036, 'console')
    # lever: the gaiter in folds, collar, grip with a bright inlay, cap
    BASE_ = rounded([(893, 1168), (915, 1160), (1100, 1158), (1110, 1170), (1114, 1290), (1100, 1328), (1080, 1335), (930, 1337), (915, 1325), (900, 1250)], 10)
    foot = raised(meet(smooth(BASE_, 36, True), D), D, .003)
    fm = foot.mean(0)
    collar = np.array([-.0285, .6010, .908])
    way_ = np.arctan2(foot[:, 2] - fm[2], foot[:, 0] - fm[0])
    top_ = collar + np.column_stack([.0165 * np.cos(way_), 0 * way_, .0165 * np.sin(way_)])
    rows = [raised(meet(smooth(BASE_, 36, True), D), D, 0), foot + [0, .0035, 0]]
    trunk = np.array([collar[0] - .003, 0, collar[2] + .020])
    for w_, tall_, k in ((.90, .06, 0), (.66, -.06, .15), (.50, .02, .5), (.40, .22, .9), (.31, .45, 1), (.24, .70, 1), (.19, .90, 1)):      # a hem, a valley, then a trunk of leather up to the collar
        m = np.array([fm[0], 0, fm[2]]) * (1 - k) + (trunk * (1 - tall_) + collar * tall_ if k else 0) * np.array([1, 0, 1]) * k
        fold = 1 + .16 * np.sin(way_ * 3 + 5 * w_) * (k > 0) * (w_ > .22)
        q = (foot - fm) * (w_ * fold)[:, None] if np.ndim(fold) else (foot - fm) * w_
        base = raised(np.column_stack([foot[:, 0] * w_ + fm[0] * (1 - w_), np.interp(m[2] + q[:, 2], [.78, 1.10], [.615, .476])]), D, .003)[:, 1]
        rows.append(np.column_stack([m[0] + q[:, 0], base * (1 - max(tall_, 0)) + collar[1] * max(tall_, 0) + min(tall_, 0) * .05 + .004, m[2] + q[:, 2]]))
    rows.append(top_)
    add('leather', two(sheet(np.array(rows), True)), False, 'gaiter')
    LEVER = [(0, .0190, 'light'), (.005, .0198, 'light'), (.012, .0172, 'light'), (.012, .0165, 'leather'), (.026, .0165, 'leather'), (.042, .0190, 'leather'), (.056, .0236, 'leather'), (.068, .0255, 'leather'), (.078, .0235, 'leather'), (.084, .0185, 'leather'), (.084, .0185, 'light'), (.0865, .0170, 'light'), (.0865, .0158, 'light')]
    for tone, some in (('light', LEVER[:3]), ('leather', LEVER[3:10]), ('light', LEVER[10:])):
        P = np.array([[collar + [r * np.cos(a), h_ - (.42 * r * np.sin(a) if h_ > .08 else 0), r * 1.05 * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)] for h_, r, _ in some])
        add(tone, two(sheet(P, True)), False, 'lever')
    a, u = fill(ring_(.0160, 14), .04)
    p, v = strokes([((-.007, -.005), (-.007, .005), .0013), ((0, -.005), (0, .005), .0013), ((.007, 0), (.007, .005), .0013), ((-.007, 0), (.007, 0), .0013)])
    add('white', two((np.column_stack([collar[0] + p[:, 0], collar[1] + .0880 + .42 * p[:, 1], collar[2] - p[:, 1]]), v)), False, 'lever')
    add('hole', two((np.column_stack([collar[0] + a[:, 0], collar[1] + .0872 - .42 * a[:, 1], collar[2] + a[:, 1]]), u)), False, 'lever')
    bow_ = lambda h_: np.interp(h_, [q[0] for q in LEVER[3:10]], [q[1] for q in LEVER[3:10]])
    P = np.array([[collar + [x * w_, h_, np.sqrt(max((bow_(h_) * 1.05) ** 2 - (x * w_) ** 2, 0)) + .0030] for x in (-1, -.5, 0, .5, 1)] for h_, w_ in ((.010, .0070), (.030, .0095), (.050, .0125), (.066, .0140), (.070, .0125))])
    add('light', two(sheet(P)), False, 'lever')
    # behind it a low tray, the hand brake in the middle
    rows = [[(x, y, s) for x, y in ((-.098, .36), (-.096, y1), (-.088, y1 + .006), (-.078, y1), (-.072, y0), (.072, y0), (.078, y1), (.088, y1 + .006), (.096, y1), (.098, .36))] for s, y0, y1 in ((.99, .455, .490), (1.10, .450, .482), (1.25, .440, .466), (1.42, .430, .450), (1.62, .415, .430))]
    add('dash', two(sheet(np.array(rows))), False, 'tunnel')
    g = smooth([(-.019, .581, 1.083), (-.019, .580, 1.10), (-.018, .572, 1.16), (-.016, .553, 1.24), (-.013, .524, 1.33), (-.012, .494, 1.40)], 18)
    r = np.interp(np.linspace(0, 1, 18), [0, .5, .8, 1], [.0122, .0155, .0175, .0170])
    rows = [[p + [rr * np.cos(a), rr * 1.05 * np.sin(a), 0] for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)] for p, rr in zip(g, r)]
    add('dash', two(sheet(np.array(rows), True)), False, 'hand brake')
    add('steel', two(turn(lathe([(.0098, .004), (.0098, -.020), (.0004, -.021)], 7), ry=-np.pi / 2, at=(-.019, .581, 1.084))), False, 'hand brake')

    # ------------------------------------------------------------ steering wheel
    put = lambda part: turn(part, rx=-TILT, at=C0)

    def on(pts, off=0.):
        """Pixels as (right, up) in the plane of the wheel, or in one that stands `off` before it."""
        q = meet(pts, lambda x, y: WHEEL(x, y) + off / np.cos(TILT)) - C0
        return np.column_stack([q[:, 0], q[:, 1] * np.cos(TILT) - q[:, 2] * np.sin(TILT)])

    def plate(P, tone, up, dome=0., wide=.02, step=.010, thick=.006):
        P = P if hasattr(P, 'exterior') else Polygon(P).buffer(0)
        a, t = fill(np.asarray(P.exterior.coords)[:-1], step, [np.asarray(h.coords)[:-1] for h in P.interiors])
        far = np.array([P.exterior.distance(Point(q)) for q in a])
        add(tone, put(two((np.column_stack([a, up + dome * np.sqrt(np.clip(1 - (1 - np.clip(far / wide, 0, 1)) ** 2, 0, 1))]), t))), False, 'steering wheel')
        for ring in [P.exterior, *P.interiors]:
            e_ = np.asarray(ring.coords)
            if thick:
                add(tone, put(two(sheet(np.stack([np.column_stack([e_, 0 * e_[:, 0] + up]), np.column_stack([e_, 0 * e_[:, 0] + up - thick])], 1)))), False, 'steering wheel')

    A = np.linspace(0, 2 * np.pi, 37)                          # as few sides as lighten.py leaves alone: with more it takes some out and the rim comes out uneven
    fat = lambda a: 1 + .10 * sum(np.exp(-((np.degrees(a) - v) / 14) ** 2) for v in (40, 142))
    tube = lambda a, r, b: ((RW + r * fat(a) * np.cos(b) - .0165 * (fat(a) - 1)) * np.cos(a), (RW + r * fat(a) * np.cos(b) - .0165 * (fat(a) - 1)) * np.sin(a), r * 1.06 * np.sin(b))
    add('leather', put(two(sheet(np.array([[tube(a, .0165, b) for b in np.linspace(0, 2 * np.pi, 8, endpoint=False)] for a in A]), True))), False, 'steering wheel')
    for a in np.radians([40, 142, 215, 327]):                  # seams round the rim
        ring = np.array([tube(a, .0168, b) for b in np.linspace(0, 2 * np.pi, 21)])
        add('hole', put(sweep(ring[:-1], circle(.0006, 5), up=(np.cos(a + 1.57), np.sin(a + 1.57), 0))), False, 'steering wheel')
    # two silver wings and a silver V with a dark field in it
    plate(on(rounded([(126, 678), (132, 655), (146, 630), (170, 610), (205, 592), (250, 575), (290, 640), (290, 706), (245, 698), (180, 687)], 3), .010), 'light', .010, .005, .010, thick=.016)
    plate(on(rounded([(530, 556), (575, 555), (605, 562), (628, 575), (645, 600), (652, 640), (620, 652), (560, 672), (510, 690), (500, 620)], 3), .010), 'light', .010, .005, .010, thick=.016)
    V = Polygon(on(rounded([(246, 690), (262, 730), (298, 772), (322, 830), (343, 885), (357, 905), (395, 912), (433, 905), (449, 885), (470, 830), (492, 772), (517, 730), (534, 680), (390, 700)], 6), .010))
    FIELD = Polygon(on(rounded([(338, 770), (444, 766), (436, 812), (425, 858), (414, 877), (394, 881), (371, 878), (359, 858), (347, 818)], 5), .010))
    plate(V.difference(FIELD), 'light', .010, .005, .007, thick=.012)
    plate(FIELD.buffer(.001), 'dash', .006, thick=0)
    BAG = on(rounded([(228, 604), (236, 582), (258, 563), (320, 547), (380, 541), (450, 539), (520, 541), (554, 549), (564, 566), (556, 612), (536, 668), (512, 718), (484, 754), (440, 773), (390, 780), (340, 780), (302, 772), (274, 748), (253, 700), (238, 650)], 8), .020)
    plate(BAG, 'dash', .011, .019, .034, .010, thick=.020)
    flat = lambda pts: np.column_stack([q := on(pts, .030), 0 * q[:, 0] + .0304])
    rail_ = lambda pts, tone, wide: add(tone, put(sweep(np.concatenate([(q := flat(smooth(pts, 50, True))), q[:1]]), circle(wide / 2, 5), up=(0, 0, 1))), False, 'steering wheel')
    rail_([(246, 600), (262, 587), (330, 573), (400, 568), (470, 569), (501, 574), (505, 592), (498, 628), (486, 664), (466, 690), (430, 698), (370, 701), (312, 700), (288, 688), (270, 660), (254, 628)], 'hole', .0022)
    PANEL = smooth([(261, 606), (276, 596), (330, 587), (385, 582), (460, 581), (494, 585), (497, 602), (488, 640), (470, 674), (446, 689), (380, 695), (306, 694), (286, 680), (269, 645)], 50, True)
    rail_(PANEL, 'hole', .0012)
    q = flat(PANEL)
    a, t = fill(q[:, :2], .03)
    add('button', put(two((np.column_stack([a, 0 * a[:, 0] + .0302]), t))), False, 'steering wheel')
    m = on([(373, 636)], .031)[0]
    SIZE = .415
    a, t = fill(rounded([(-.0385, .0310), (.0385, .0345), (.0385, -.0290), (-.0385, -.0345)], .010) * SIZE, .02)
    add('red', put(two((np.column_stack([a + m, 0 * a[:, 0] + .0309]), t))), False, 'steering wheel')
    badge(lambda q: put((np.column_stack([q[:, 0] + m[0], q[:, 1] + m[1], .0310 + q[:, 2] * .35]), None))[0], SIZE, frame=False, tone='steel')
    # column, stalks, the switches for the radio under the left one
    ring = np.array([(.052 * np.cos(a), .046 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 18, endpoint=False)])
    P = np.array([C0 + np.column_stack([ring[:, 0] * k, ring[:, 1] * k + y, 0 * ring[:, 0] + s]) for s, y, k in ((-.014, -.022, .95), (-.030, -.044, 1.45), (-.075, -.070, 1.70), (-.170, -.100, 1.80))])
    add('dash', two(sheet(P, True)), False, 'column')
    for (x, y, s), size, lean_ in (((-.122, .010, -.060), (.125, .028, .020), .02), ((.136, .012, -.060), (.124, .028, .020), -.02)):
        add('dash', turn(pad(size, .35, 12, 8), rz=lean_, rx=-TILT, at=C0 + [x, y, s]), False, 'stalk')
    POD = lambda x, y: C0[2] - .058 + .35 * (C0[1] - y) + 0 * x
    panel(rounded([(143, 693), (160, 690), (300, 702), (330, 760), (300, 776), (215, 770), (172, 762), (156, 745)], 5), 'black', POD, 0, deep=.022)
    for q, tone in (([(166, 696), (200, 698), (198, 719), (163, 717)], 'button'), ([(161, 721), (190, 722), (196, 729), (190, 735), (160, 733)], 'button'), ([(160, 736), (198, 738), (194, 763), (168, 758)], 'button'), ([(215, 717), (240, 718), (240, 750), (213, 747)], 'hole'), ([(176, 706), (192, 707), (192, 710), (176, 709)], 'white'), ([(172, 749), (186, 750), (186, 753), (172, 752)], 'white'), ([(216, 759), (231, 760), (231, 763), (216, 762)], 'white'), ([(246, 726), (251, 732), (245, 732)], 'white'), ([(245, 738), (251, 738), (247, 744)], 'white')):
        panel(q, tone, POD, .0010 if tone != 'white' else .0014, 'glove box')

    # ------------------------------------------------------------ floor and pedals
    ss = np.linspace(.44, 2.10, 13)
    P = np.array([[(-(w := aside(s, .36) - .030), .43, s), (-w + .01, .335, s), (-.13, .325, s), (-.10, .325 + .075 * (s > .75), s), (.10, .325 + .075 * (s > .75), s), (.13, .325, s), (w - .01, .335, s), (w, .43, s)] for s in ss])
    add('lining', two(sheet(P)), False, 'floor')
    add('lining', two(sheet(inner([[(x, y_, s) for x in (-.80, -.72, 0, .72, .80)] for s, y_ in ((.62, .325), (.47, .42), (.42, .60), (.46, .86))], .030))), False, 'floor')
    add('lining', two(sheet(np.array([[(x, y_, s) for x in (-.48, 0, .48)] for s, y_ in ((1.85, .33), (2.05, .39), (2.30, .55), (2.92, .56))]))), False, 'floor')
    for (x, y_), w_, h_ in (((-.368, .497), .046, .064), ((-.258, .498), .048, .064), ((-.150, .490), .036, .110)):
        add('dash light', turn(pad((w_, h_, .010), .25, 12, 6), rx=.45, at=(x, y_, .500)), False, 'pedal')
        for q in (-1, 0, 1):
            add('rubber', turn(pad((.004, h_ * .86, .004), .2, 8, 4), rx=.45, at=(x + q * w_ * .28, y_, .506)), False, 'pedal')
        add('steel dark', sweep([(x, y_ + h_ * .3, .492), (x, y_ + .12, .455), (x, y_ + .20, .44)], box(.016, .010), up=(1, 0, 0)), False, 'pedal')

    # ------------------------------------------------------------ lining and doors
    P, T, n = [], [], 0                                  # metal, joints and frames as one piece, or one could look out between them
    for name in ('body', 'gap', 'trim'):
        p, t, _ = region[name]
        p = c.lay(p) if name == 'gap' else p                   # joints are pressed in: the lining runs straight on behind them
        P.append(np.column_stack([p, -c.normal(p) if name == 'gap' else IN[name]])); T.append(t + n); n += len(p)
    P, T = np.concatenate(P), np.concatenate(T)
    _, first, back = np.unique(np.round(np.concatenate([region[n][0] for n in ('body', 'gap', 'trim')]) * 5e4).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    back = back.reshape(-1)
    p, t = P[first], back[T]
    off = .022 + .012 * ease(1.0, .90, p[:, 1])
    m = p[t][:, :, :3].mean(1)
    seen = (m[:, 2] > .30) & (m[:, 2] < 3.00) & (m[:, 1] > .30) & ((m[:, 1] > .93) | (m[:, 0] > .5)) & ~((m[:, 2] < .75) & (m[:, 1] > .9) & (m[:, 0] < .58) & (m[:, 1] < 1.1)) & ~((m[:, 2] > 2.74) & (m[:, 0] < .55) & (m[:, 1] < .95))
    q, w, _ = patch(p[:, :3] + p[:, 3:] * off[:, None], t[seen])
    k = Skin(q, w)
    k.region('gone', lambda q: np.maximum(np.maximum(.44 - q[:, 2], q[:, 2] - 1.93), q[:, 1] - c.belt(q[:, 2]) + .02))      # behind door cards and pillar, where the hollows of the handles would come through
    edge_y = lambda q: q[:, 1] - at_(q[:, 2], [.55, .78], [.93, 1.02])      # the pillars of the windscreen are pale down to the dashboard
    k.split(edge_y(k.p))
    e_ = edge_y(k.middle())
    for tone, hit in (('roof lining', e_ > 0), ('button', e_ <= 0)):
        add(tone, (k.p, k.t[hit & (k.of == 0)][:, ::-1]), name='lining')
    # Doors, measured on the right one: a light shoulder, under a rising joint a dark field that swells into the arm rest, before it a light bar to pull by, a light foot with speaker and pocket.
    # Along the joints of the driver's door bake.py lays a painted strip 54 mm deep: what covers it has to stand further in, or paint shows there, above all after a dent.
    rows = []
    for s, far_ in ((1.390, .020), (1.402, .060), (1.465, .062), (1.528, .060), (1.540, .020)):      # the post between the doors
        top_y = float(c.belt(s))
        rows.append([(aside(s, max(y, .40)) - min(d, far_) if d > .03 else aside(s, y) - d, y, s) for y, d in ((top_y + .020, .044), (top_y - .020, .056), (top_y - .060, .060), (.86, .060), (.70, .060), (.55, .060), (.345, .060))])
    add('button', two(sheet(np.array(rows))), name='door card')
    JOIN = lambda s: at_(s, [.44, .78, .86, .96, 1.10, 1.30, 1.50], [.775, .800, .838, .860, .873, .880, .884])
    for a, b in ((.372, 1.425), (1.505, 2.185)):              # the front one runs on behind the dashboard, past the edge of the door
        L_ = b - a
        ss = np.linspace(a, b, 37)
        rows = []
        for s in ss:
            f_ = s if a < 1 else .70 + (s - a) * .80 / L_       # the rear door repeats the front one
            top_y = float(c.belt(s)) + .017
            join = float(JOIN(f_)) + (0 if a < 1 else float(c.belt(s) - c.belt(f_)) * .8)
            arm = float(at_(f_, [.44, .72, .80, .86, .92, 1.50], [.700, .715, .712, .700, .695, .705])) + (0 if a < 1 else .018)
            out_ = float(ease(.74, .92, f_) * ease(1.53, 1.44, f_))      # how far the arm rest stands out
            thick = .050
            foot_ = .35 if s < 1.94 else .35 + 1.5 * (s - 1.94)
            line_ = [(top_y, .016), (top_y - .003, .036), (top_y - .012, .048), (top_y - .035, .052), ((top_y + join) / 2, .050), (join + .012, .048), (join + .001, .046),      # shoulder
                     (join - .002, .040), (join * .55 + arm * .45, .036 + .006 * out_), (arm + .022, .038 + .018 * out_), (arm + .005, .042 + .040 * out_), (arm - .002, .044 + .056 * out_), (arm - .012, .045 + .062 * out_), (arm - thick, .044 + .056 * out_),      # field and arm rest
                     (arm - thick - .018, .042 + .030 * out_), (.57, .040), (.47, .042), (foot_ + .03, .046), (foot_, .040)]
            line_ = [(max(y_, foot_), max(d_, .060 * float(ease(.52, .46, s)))) for y_, d_ in line_]
            rows.append([(aside(s, max(y_, .40)) - d_, y_, s) for y_, d_ in line_])
        P = np.array(rows)
        for tone, i, j in (('button', 0, 6), ('hole', 6, 7), ('dash', 7, 13), ('button', 13, 18)):
            add(tone, two(sheet(P[:, i:j + 1])), name='door card')
        for i in (0, -1):
            e_ = P[i]
            out2 = np.array([(max(q[0], aside(q[2], max(q[1], .40)) - .014), q[1], q[2]) for q in e_])
            add('lining', two(sheet(np.stack([e_, out2], 1))), name='door card')

        def on_card(q, up):
            """Points (s, y) on the card, `up` off it."""
            q = np.asarray(q, float)
            out = []
            for (s, y_), w in zip(q, np.broadcast_to(up, len(q))):
                i = min(max(np.searchsorted(ss, s) - 1, 0), len(ss) - 2)
                f_ = (s - ss[i]) / (ss[i + 1] - ss[i])
                r_ = P[i] * (1 - f_) + P[i + 1] * f_
                out.append((np.interp(-y_, -r_[:, 1], r_[:, 0]) - w, y_, s))
            return np.array(out)
        # handle: an oval bowl with a bright lever in it, in a rim
        s0, y0 = (.845, .888) if a < 1 else (1.690, .945)
        O_ = rounded(np.array([(-.080, .022), (-.060, .034), (.040, .034), (.088, .020), (.094, .004), (.060, -.020), (-.020, -.036), (-.052, -.034), (-.072, -.012)]) * ([1, 1] if a < 1 else [.9, .9]) + [s0, y0], .008)
        C_ = Polygon(O_).buffer(-.007)
        q, t = fill(O_, .05, [np.asarray(C_.exterior.coords)[:-1]])
        add('dash', two((on_card(q, .0045), t)), name='door pull')
        e_ = np.concatenate([O_, O_[:1]])
        add('dash', two(sheet(np.stack([on_card(e_, .0045), on_card(e_, -.003)], 1))), name='door pull')
        cup = np.asarray(C_.exterior.coords)
        add('black', two(sheet(np.stack([on_card(cup, .0045), on_card(cup, -.016)], 1))), name='door pull')
        q, t = fill(cup[:-1], .05)
        add('black', two((on_card(q, -.015), t)), name='door pull')
        q = np.array([(-.072, .018), (-.030, .024), (-.018, .010), (-.004, -.014), (.040, -.006), (.030, -.014), (-.022, -.029), (-.050, -.027), (-.066, -.008)]) * ([1, 1] if a < 1 else [.9, .9]) + [s0, y0]
        q, t = fill(rounded(q, .004), .03)
        add('steel', two((on_card(q, .0035), t)), name='door pull')
        # the bar: from the joint down and back along the edge of the arm rest
        way_ = [(.765, .790), (.790, .760), (.825, .716), (.855, .694), (.90, .686), (1.06, .692)] if a < 1 else [(1.60, .800), (1.625, .765), (1.655, .730), (1.69, .712), (1.74, .706), (1.86, .710)]
        q = bent(way_)
        if a < 1:
          g = np.array([on_card([v], -.004 + .026 * np.sin(np.pi * i / (len(q) - 1)) ** .5)[0] for i, v in enumerate(q)])
          add('dash light', two(sweep(g, [(-.012, -.010), (.010, -.010), (.014, .004), (.006, .012), (-.010, .010)], up=(1, 0, 0))), name='door pull')
        z = [.945, .985] if a < 1 else [1.79]
        k7 = lambda s: np.array([np.interp(s, ss, P[:, 11, i]) for i in range(3)])
        if a < 1:
            q = np.array([[[np.interp(s, ss, P[:, i, j]) for j in range(3)] for i in (9, 10, 11)] for s in (.875, .90, .97, 1.03, 1.045)]) - [.0022, 0, 0] + [0, .0022, 0]
            add('black', two(sheet(q)), name='door switch')
        for s in z:                                            # window switches
            for x in (0, .024)[:2 if a < 1 else 1]:
                add('button', turn(pad((.018, .008, .030), .3, 8, 4), at=k7(s) + [.012 + x, .004, 0]), name='door switch')
        # speaker and pocket
        if a < 1:
            m = on_card([(.640, .520)], .002)[0]
            add('dash', two(turn(lathe([(.078, 0), (.076, .006), (.066, .008), (.0005, .006)], 28), ry=np.pi, at=m)), name='speaker')
        z = np.linspace(.785 if a < 1 else 1.736, b - .07, 14)
        z = z[z < 1.95]
        g_ = np.sin(np.linspace(0, np.pi, len(z))) ** .5
        add('button', two(sheet(np.array([[(aside(s, .42) - .044 - w * g, y_, s) for w, y_ in ((-.006, .372), (.030, .390), (.040, .43), (.038, .490), (.026, .506), (-.006, .512))] for s, g in zip(z, g_)]))), name='door card')

    # ------------------------------------------------------------ seats: dark cloth, in the middle of cushion and back a light mesh, rounded in front
    def seat(x, s, high=0.):
        def section(W, S, side, e, thin):
            half_ = [(0, 0), (.5 * S, .001), (S, 0), (S + .014, .001), (S + .034, .42 * side), (S + .55 * (W - S), .96 * side), (S + .75 * (W - S), side), (W - .008, .55 * side - .004), (W, -.020), (W - .004, -.6 * thin), (W - .030, -thin)]
            h = [(x_, o * e) for x_, o in half_]
            return [(-x_, o) for x_, o in h[::-1]] + h[1:]

        def cover(rows, first, last, name='seat'):
            """Its light field lies between the seams, from row `first` to `last`, with round corners."""
            P = np.array(rows, float)
            n, m = P.shape[:2]
            U_ = np.interp(np.arange(m), [0, 8, 12, m - 1], [-.35, -.15, .15, .35])
            V_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, m // 2], axis=0), axis=1))])
            a, b, R = V_[first], V_[last], .055
            p, t = sheet(P)
            p = np.column_stack([p, np.tile(U_, n), np.repeat(V_, m)])
            k = Skin(p, t)

            def field(q):
                d = np.column_stack([np.abs(q[:, 3]) - .15 + R, np.abs(q[:, 4] - (a + b) / 2) - (b - a) / 2 + R])
                return (d @ np.array([(1, 0), (.966, .259), (.707, .707), (.259, .966), (0, 1)]).T).max(1) - R
            for sx in (1, -1):                                 # cut along the corners themselves: the triangles are larger than they
                for v0, sy in ((a, -1), (b, 1)):
                    for q, w in ((.966, .259), (.707, .707), (.259, .966)):
                        d = (k.p[:, 3] * sx - .15 + R) * q + ((k.p[:, 4] - v0) * sy + R) * w - R
                        k.split(np.where((k.p[:, 3] * sx > 0) & (np.abs(k.p[:, 4] - v0) < .2), d, -1))
            for d in (lambda q: np.abs(q[:, 3]) - .15, lambda q: np.abs(q[:, 4] - (a + b) / 2) - (b - a) / 2):
                k.split(d(k.p))
            k.names.append('light')
            k.of[field(k.middle()) < 0] = 1
            for tone, i_ in (('cloth', 0), ('button', 1)):     # the mesh is twice as light as the cloth: `cloth grey` would be five times
                q, u = patch(k.p, k.t[k.of == i_])[:2]
                add(tone, two((q[:, :3], u)), False, name)

            def place(u, v):
                i, j = np.clip(np.searchsorted(V_, v) - 1, 0, n - 2), np.clip(np.searchsorted(U_, u) - 1, 0, m - 2)
                f, g = ((v - V_[i]) / (V_[i + 1] - V_[i]))[:, None], ((u - U_[j]) / (U_[j + 1] - U_[j]))[:, None]
                q = (P[i, j] * (1 - g) + P[i, j + 1] * g) * (1 - f) + (P[i + 1, j] * (1 - g) + P[i + 1, j + 1] * g) * f
                nn = np.cross(P[i, j + 1] - P[i, j], P[i + 1, j] - P[i, j])
                nn /= np.linalg.norm(nn, axis=1, keepdims=True)
                return q + nn * np.where(nn[:, 1:2] >= 0, 1, -1) * .0016
            w_ = np.radians([7.5, 30, 60, 82.5])
            line = np.concatenate([np.array([sx * (.15 - R), (a + b) / 2 + sy * ((b - a) / 2 - R)]) + R * 1.02 * np.column_stack([sx * np.cos(o), sy * np.sin(o)]) for sx, sy, o in ((1, -1, w_[::-1]), (1, 1, w_), (-1, 1, w_[::-1]), (-1, -1, w_))])
            line = dense(line, .05)
            line = np.concatenate([line, line[:1]])
            mid_ = np.array([0, (a + b) / 2])
            w_ = mid_ + (line - mid_) * (1 - .0028 / np.linalg.norm(line - mid_, axis=1, keepdims=True))
            add('hole', two(sheet(np.stack([place(*line.T), place(*w_.T)], 1))), False, 'belt')
            return P
        up, out = np.array([0, .929, .370]), np.array([0, .370, -.929])
        rows, F = [], np.concatenate([[0, .01], np.linspace(.06, .76, 9), [.83, .89, .94, .975, .995]])
        for f in F:
            t = np.clip((f - .60) / .40, 0, 1)
            W = np.interp(f, [0, .12, .45, .60], [.205, .222, .245, .245]) * (1 - .30 * t ** 2 - .16 * t ** 9)
            S = np.interp(f, [0, .5, .8, 1], [.150, .150, .135, .105])
            e = np.sqrt(max(1 - ((f - .90) / .10) ** 2, .0004)) if f > .90 else 1
            side = .046 * np.interp(f, [0, .22, .5, .75, .95], [.30, .95, 1, .5, .05])
            belly = .014 * np.exp(-((f - .30) / .20) ** 2)
            m = np.array([x, .452, s + .215]) + up * .690 * f
            rows.append([m + [u, 0, 0] + out * (o + .050 + belly * (abs(u) < W * .75)) for u, o in section(W, S, side, e, .100)])
        P = cover(rows, 1, 11)
        add('lining', two(sheet(P[:, [0, -1]])), False, 'seat')
        rows = []
        for f in np.concatenate([[0, .012, .035, .07, .12, .195, .28], np.linspace(.40, 1, 5)]):
            n = np.sqrt(max(1 - (1 - min(f / .10, 1)) ** 2, .0004))
            W = np.interp(f, [0, .035, .12, .25, .4, 1], [.155, .196, .226, .246, .254, .242])
            side = .030 * np.interp(f, [0, .10, .35, .8, 1], [0, .15, 1, 1, .8])
            y_ = .590 - .022 * ease(.08, .22, f) - .068 * max(f - .15, 0) - .060 * (1 - n)
            rows.append([(x + u, y_ + o + high, s - .335 + .575 * f + .045 * abs(u / W) ** 3 * max(0, 1 - f / .4)) for u, o in section(W, .150, side, max(n, .35), .085)])
        P = cover(rows, 5, 11)
        add('cloth', two((np.array(P[0]), np.array([[0, i, i + 1] for i in range(1, len(P[0]) - 1)]))), False, 'seat')
        oval = lambda w, h, e_, n: np.array([(w / 2 * np.sign(np.cos(a)) * abs(np.cos(a)) ** e_, h / 2 * np.sign(np.sin(a)) * abs(np.sin(a)) ** e_) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)])
        f, e = ends(11, 3.2)
        q = oval(.262, .095, .62, 20)
        add('cloth', two(sheet(np.array([[np.array([x, 1.118, s + .462]) + up * .175 * a + [u * (.80 + .20 * b) * (1 - .08 * a), 0, 0] + out * (v * b + .014 * np.sin(np.pi * a)) for u, v in q] for a, b in zip(f, e)]), True)), False, 'head rest')
        for q in (-1, 1):
            a = np.array([x + q * .060, 1.060, s + .440])
            add('steel', sweep([a, a + up * .100], circle(.0060, 8), up=(0, 0, 1)), False, 'head rest')
        # below: covers at the sides, rails
        c_ = rounded([(s - .20, .520), (s - .19, .450), (s - .10, .425), (s + .18, .425), (s + .27, .465), (s + .285, .565), (s + .235, .590), (s + .19, .530)], .03)
        a_, t = fill(c_, .05)
        for q in (-1, 1):
            add('dash', two((np.column_stack([0 * a_[:, 0] + x + q * .240, a_[:, 1], a_[:, 0]]), t)), False, 'seat')
            add('steel dark', turn(pad((.040, .035, .54), .15, 8, 4), at=(x + q * .175, .372, s + .01)), False, 'seat')
        add('dash', turn(pad((.400, .080, .440), .2, 12, 6), at=(x, .460, s + .005)), False, 'seat')
        way = np.sign(x)
        add('dash', turn(lathe([(.032, 0), (.030, .014), (.0005, .016)], 16), at=(x + way * .240, .530, s + .215), ry=0 if way > 0 else np.pi), False, 'seat')
        # belt: down the post, its buckle beside the seat
        post = [(y_, 1.475 + .030 * (1.17 - y_)) for y_ in np.linspace(1.16, .46, 8)]
        belt_ = np.array([(way * (aside(z, y_) - .052 - .020 * float(ease(1.05, .99, y_))), y_, z) for y_, z in post])
        add('lining', two(sheet(np.stack([belt_ - [0, 0, .023], belt_ + [0, 0, .023]], 1))), False, 'belt')
        add('dash', turn(pad((.020, .070, .050), .5, 10, 6), at=belt_[0] + [way * .004, .010, 0]), False, 'belt')
        k = np.array([x - way * .258, .525, s + .165])
        add('dash', turn(pad((.022, .080, .036), .3, 8, 6), rx=.25, at=k), False, 'belt')
        add('red', turn(pad((.014, .006, .024), .3, 8, 4), rx=.25, at=k + [0, .040, .010]), False, 'belt')

    seat(-.342, 1.205)
    seat(.335, 1.180, .010)
    # the bench behind: one cushion and one back across the car, hollow where two sit, light in the middle of each place
    across = np.array([-.610, -.600, -.55, -.50, -.43, -.35, -.27, -.19, -.13, 0, .13, .19, .27, .35, .43, .50, .55, .600, .610])
    hollow = lambda x: .020 * np.exp(-((np.abs(x) - .35) / .13) ** 4)
    line_ = lambda f, r: np.sqrt(np.maximum(1 - (1 - np.minimum(f / r, 1)) ** 2, .0))
    F = np.concatenate([[0, .02, .06, .12], np.linspace(.2, 1, 6)])
    seat_ = np.array([[(x, .445 + .145 * line_(f, .16) - .030 * f - hollow(x) * line_(f, .3) - .04 * (abs(x) > .605), 1.800 + .48 * f) for f in F] for x in across])
    up, out = np.array([0, .925, .380]), np.array([0, .380, -.925])
    H = np.concatenate([np.linspace(0, .86, 8), 1 - .14 * np.cos(np.linspace(.35, np.pi / 2, 5))])
    back_ = np.array([[np.array([x, .530, 2.235]) + up * .555 * h + out * (.085 * np.sqrt(max(1 - max((h - .86) / .14, 0) ** 2, 0)) - hollow(x) * np.sin(np.pi * min(h, .95)) ** .7 - .04 * (abs(x) > .605)) for h in H] for x in across])
    for P in (seat_, back_):
        for i, j, tone in ((0, 3, 'cloth'), (3, 7, 'button'), (7, 11, 'cloth'), (11, 15, 'button'), (15, 18, 'cloth')):
            add(tone, two(sheet(P[i:j + 1])), False, 'rear seat')
    add('lining', two(sheet(np.array([[p, p + [0, -.03, .09]] for p in back_[:, -1]]))), False, 'rear seat')
    for x in (-.35, .35):
        f, e = ends(9, 3.2)
        q = np.array([(.115 * np.sign(np.cos(a)) * abs(np.cos(a)) ** .62, .040 * np.sign(np.sin(a)) * abs(np.sin(a)) ** .62) for a in np.linspace(0, 2 * np.pi, 18, endpoint=False)])
        add('cloth', two(sheet(np.array([[np.array([x, 1.040, 2.462]) + up * .115 * a + [u * (.80 + .20 * b), 0, 0] + out * v * b for u, v in q] for a, b in zip(f, e)]), True)), False, 'rear head rest')
    for x in (-.16, .16):
        add('dash', turn(pad((.022, .050, .034), .3, 8, 6), rx=-.5, at=(x, .586, 2.235)), False, 'belt')
        add('red', turn(pad((.014, .006, .022), .3, 8, 4), rx=-.5, at=(x, .608, 2.223)), False, 'belt')
    P = np.array([[(x * (aside(s, .99) - .045), .985 + .012 * (s - 2.48), s) for x in (-1, -.5, 0, .5, 1)] for s in (2.475, 2.60, 2.74, 2.86)])
    add('lining', two(sheet(P)), False, 'shelf')

    # ------------------------------------------------------------ under the roof: a mirror with a pale frame, light, visors
    at, turn_ = np.array([-.018, 1.268, .905]), dict(rx=.10, ry=-.16)
    add('dash', turn(pad((.246, .070, .034), .34, 20, 8), at=at - [0, 0, .010], **turn_), False, 'inside mirror')
    O_, G_ = rounded([(-.124, -.033), (.124, -.033), (.126, .033), (-.126, .033)], .012), rounded([(-.116, -.025), (.116, -.025), (.118, .026), (-.118, .026)], .007)
    b_, t = fill(O_, .05, [G_])
    add('roof lining', turn(two((np.column_stack([b_, 0 * b_[:, 0] + .0090]), t)), at=at, **turn_), False, 'inside mirror')
    e_ = np.concatenate([O_, O_[:1]])
    add('roof lining', turn(two(sheet(np.stack([np.column_stack([e_, 0 * e_[:, 0] + .0090]), np.column_stack([e_ * .995, 0 * e_[:, 0] - .010])], 1))), at=at, **turn_), False, 'inside mirror')
    b_, t = fill(G_, .05)
    add('looking glass', turn(two((np.column_stack([b_, 0 * b_[:, 0] + .0082]), t)), at=at, **turn_), False, 'inside mirror')
    y_ = over(0, .845)
    add('dash', sweep([at - [0, 0, .015], at + [.004, .012, -.040], (0, y_ - .016, .845)], circle(.011, 8), up=(1, 0, 0)), False, 'inside mirror')
    add('dash', turn(pad((.060, .020, .075), .6, 12, 6), rx=-.40, at=(0, y_ - .020, .850)), False, 'inside mirror')
    y_ = over(0, 1.10) - .046
    add('roof lining', turn(pad((.190, .030, .13), .28, 16, 8), rx=-.16, at=(0, y_ - .008, 1.10)), False, 'roof console')
    add('white', turn(pad((.090, .006, .045), .5, 12, 4), rx=-.16, at=(0, y_ - .024, 1.095)), False, 'roof console')
    for x in (-.335, .335):
        y_ = over(abs(x), 1.085) - .050
        add('roof lining', turn(pad((.380, .016, .150), .22, 20, 6), rx=-.20, at=(x, y_ - .010, 1.085)), False, 'sun visor')


def lathe_at(f, line, n):
    """[(radius, out)] turned about the way a frame looks."""
    a = np.linspace(0, 2 * np.pi, n + 1)
    p, t = sheet(np.stack([np.column_stack([r * np.cos(a), r * np.sin(a), np.full(n + 1, h)]) for r, h in line], 1))
    return f(p), t
