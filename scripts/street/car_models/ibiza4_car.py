"""All of the SEAT Ibiza 6J of 2009: python3 ibiza4_car.py CAR.npz [cell]

The skin comes from ibiza4.py, lamp, grille and nets from ibiza4_front.py, the cabin from ibiza4_cabin.py; the rest is traced through the cameras f09 and r09.
Frame: x, the car's left is x < 0; y up; s to the rear. Lines are pixels of a photograph at 1920 wide. Both photographs show the car's right side, x > 0.
Guessed: under the car, how deep mirrors, lamps and wheel covers are, length of the aerial, the left side, which no photograph of the pair shows.
"""
import sys

import numpy as np
from shapely.geometry import Point, Polygon

import ibiza4 as c
import ibiza4_cabin
import ibiza4_front
from cameras import ray
from ibiza4_front import CAMERAS, front, lens, nose
from parts import band, circle, lathe, mirror, pad, patch, rim_edges, sheet, sunk, sweep, turn, two
from shell import curve, rounded
from trace import Photo, Solid, dense, fill, outline, smooth

PARTS = []
stern = Solid(c.body, 3.75, 2.0)
back = Photo(CAMERAS, 'r09', 1)
flat = lambda p: p[:, :2]
ring_of = lambda g: np.asarray(g.exterior.coords)[:-1]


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


def off(p, up):
    """Points on the metal, lifted from it."""
    return p + c.normal(p * [1, 1, 1]) * np.reshape(up, (-1, 1))


def sight(photo, line, s):
    """Where the lines of sight through pixels reach a given s, which may depend on x."""
    e, d = ray(c.CAMS[photo], np.asarray(line, float))
    t = (2.5 - e[2]) / d[:, 2]
    for _ in range(12):
        t = (s((e + d * t[:, None])[:, 0]) - e[2]) / d[:, 2]
    return e + d * t[:, None]


k = c.build(float(sys.argv[2]) if len(sys.argv) > 2 else .012)
# the black lip under the front bumper, which the photograph shows below a joint
k.region('skirt', c.seen('f09', [(700, 1118), (752, 1149), (800, 1165), (900, 1180), (1000, 1191), (1100, 1196), (1200, 1194), (1284, 1189), (1291, 1204), (1291, 1260), (1000, 1290), (700, 1240)], c.before(-.30)), where=lambda m, n: k.of == 0)
for name, photo, line, r, where, wide_ in (('headlamp', 'f09', c.LAMP, 2, c.before(-.25), .0028), ('chrome', 'f09', c.FRAME, 4, c.before(-.25), .0030), ('taillamp', 'r09', c.TAIL, 3, c.after(2.70), .0024)):      # the dark joints round lamps and grille
    near_ = c.seen(photo, c.bend(line, r), where)
    k.region('gap', lambda p: near_(p) - wide_, where=lambda m, n: k.of == 0)
bon_, lamp_ = c.seen('f09', c.BONNET, c.before(-.10)), c.seen('f09', c.bend(c.LAMP, 2), c.before(-.25))
k.region('gap', lambda p: np.maximum.reduce([lamp_(p) - .008, bon_(p) - .004, -bon_(p) - .0017]), where=lambda m, n: k.of == 0)      # no sliver of paint between lamp and bonnet
k.region('fog lamp', lambda p: np.maximum(np.hypot(p[:, 0] - ibiza4_front.LAMP_AT[0], p[:, 1] - ibiza4_front.LAMP_AT[1]) - .049, p[:, 2] + .45), where=lambda m, n: k.of == k.names.index('fog'))
region = {n: patch(k.p, k.t[k.of == i]) for i, n in enumerate(k.names) if (k.of == i).any()}
IN = {n: -c.normal(k.p[u]) for n, (p, t, u) in region.items()}
bare = lambda n: region[n][:2]

# ---------------------------------------------------------------- skin and glass
add('paint', bare('body'), name='skin')
add('hole', bare('gap'), name='gap')
add('black', bare('trim'), name='frame')
add('dash', bare('skirt'), name='skirt')
pane, wall = sunk(*bare('reflector'), IN['reflector'] * .003)
add('red light', pane, name='reflector')
add('black', wall)
for name in ('side glass', 'windscreen', 'rear glass'):
    pane, wall = sunk(*bare(name), IN[name] * .0025)
    add('dark glass' if name == 'rear glass' else 'glass', pane, name=name)
    add('black', wall, name='frame')
p, t, u = region['body']                                     # edges of arches and sill turn inwards
_, wall = sunk(p, t, np.stack([-.030 * (p[:, 0] > .4), 0 * p[:, 0], 0 * p[:, 0]], 1))
m = np.concatenate([p, p])[wall[1]].mean(1)
low = (np.minimum(np.hypot(m[:, 2], m[:, 1] - c.TYRE), np.hypot(m[:, 2] - c.BASE, m[:, 1] - c.TYRE)) < c.ARCH + .02) | ((m[:, 1] < .29) & (m[:, 2] > 0) & (m[:, 2] < c.BASE))
add('paint', (wall[0], wall[1][low]), name='edge')

# ---------------------------------------------------------------- nose
pane, wall = sunk(*bare('headlamp'), IN['headlamp'] * .0015)
add('clear', pane, name='headlamp')
add('black', wall, name='headlamp')
for name, deep in (('intake', .050), ('fog', .030), ('fog lamp', .075)):      # all are called `intake`, so that they wear the picture of their net
    p = bare(name)[0]
    floor, wall = sunk(*bare(name), np.array([0, 0, deep]) if name != 'fog lamp' else np.column_stack([0 * p[:, :2], ibiza4_front.s0 + .030 - p[:, 2]]))      # behind the lamp one plane
    add('hole', floor, name='intake')
    add('black', wall, name='intake')
for m, n, part in ibiza4_front.PARTS:
    add(m, part, n == 'grille floor' or not n.startswith('grille'), n)
a = np.linspace(0, 2 * np.pi, 15)[:-1]                       # the fog lamp of parked cars: a disc that wears the picture of it
q = np.concatenate([ibiza4_front.LAMP_AT + .0545 * np.column_stack([np.cos(a), np.sin(a)]), [ibiza4_front.LAMP_AT]])
DISC = (nose.on(q, -.0015), np.array([[i, (i + 1) % 14, 14] for i in range(14)]))
loop = front.onto([(1190 + 20.5 * np.cos(a), 1029 + 17.5 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 25)], lens)      # cover of the towing eye, on the right side alone
mid_ = loop[:-1].mean(0)
add('hole', two(sheet(np.stack([mid_ + (loop - mid_) * f + [0, 0, -.0018] for f in (.965, 1.035)], 1))), False, 'gap')

# ---------------------------------------------------------------- badge: the S of this generation, off the one on the hatch
MID = np.array([-.0015, .9037])
see = lambda line: flat(back.onto(line, stern)) - MID
STROKES = [outline([(476, 638.6), (476.3, 632), (479, 626), (485, 622.6), (490, 621.4), (505, 621.5), (520, 623.6), (534.5, 626.8)], [(534.5, 626.8), (532, 642)], [(532, 642), (502, 637.2)], [(502, 637.2), (501.6, 639)], [(501.6, 639), (531.5, 647)], [(531.5, 647), (530, 653.8)], [(530, 653.8), (476, 638.6)], n=10),
           outline([(476, 641), (530.3, 656.6)], [(530.3, 656.6), (528.8, 663.2)], [(528.8, 663.2), (475, 645)], [(475, 645), (476, 641)], n=6),
           outline([(474.5, 648), (529.8, 667)], [(529.8, 667), (529, 672.5), (526.5, 677.8), (520, 681.3), (510, 682.8), (495, 681.5), (473, 677.8)], [(473, 677.8), (473.3, 659)], [(473.3, 659), (502, 665.6)], [(502, 665.6), (503.4, 663.6)], [(503.4, 663.6), (474, 652)], [(474, 652), (474.5, 648)], n=10)]
STROKES = [see(q) for q in STROKES]
ALL = Polygon(np.concatenate([STROKES[0], STROKES[2]])).convex_hull
RIM_B = Polygon(see(smooth([(487, 614.5), (503, 613.7), (520, 615.5), (534, 618.3), (539.5, 622), (540.5, 629), (539, 645), (536.5, 665), (533, 680), (526, 687.5), (513, 690), (492, 688), (475, 684), (470, 678.5), (469.8, 662), (472, 640), (475, 624), (479, 617.5)], 60, True))).buffer(0)      # of the rim round it
W, H = .0385, .0325


def badge(place, size=1., high=.0050, frame=True, tone='chrome', both=False, name='badge'):
    """`place` puts points (right, up, out) as the viewer sees them onto the car."""
    for q in STROKES:
        P = Polygon(q * size).buffer(0)
        face = P.buffer(-.0009 * size, join_style=2)
        face = max(getattr(face, 'geoms', [face]), key=lambda v: v.area)
        swell = lambda v: high * size + .0020 * size * (1 - (v[:, 0] / (W * size)) ** 2 / 2 - (v[:, 1] / (H * size)) ** 2 / 2)
        a, t = fill(ring_of(face), .003 * size)
        add(tone, two((place(np.column_stack([a, swell(a)])), t)), both, name)
        r = np.asarray(face.exterior.coords)
        o = np.array([P.exterior.interpolate(P.exterior.project(Point(v))).coords[0] for v in r])
        add(tone, two(sheet(np.stack([place(np.column_stack([o, 0 * o[:, 0]])), place(np.column_stack([o, 0 * o[:, 0] + high * .72 * size])), place(np.column_stack([r, swell(r)]))], 1))), both, name)
    if frame:                                                # a dark field and round it a rim
        base = RIM_B.buffer(-.0024 * size)
        a, t = fill(ring_of(base), .006 * size)
        add('black', two((place(np.column_stack([a, 0 * a[:, 0] + .0008 * size])), t)), False, 'badge')
        o, i = RIM_B, RIM_B.buffer(-.0026 * size)
        line = np.array([o.exterior.interpolate(f, True).coords[0] for f in np.linspace(0, 1, 80)])
        near = np.array([i.exterior.interpolate(i.exterior.project(Point(v))).coords[0] for v in line])
        add('gloss', two(sheet(np.stack([place(np.column_stack([line, 0 * line[:, 0] - .001])), place(np.column_stack([line, 0 * line[:, 0] + .0022 * size])), place(np.column_stack([near, 0 * line[:, 0] + .0022 * size])), place(np.column_stack([near, 0 * line[:, 0]]))], 1))), False, 'badge')


def street(tone, p, t, out, both=True):
    """A simple make for cars parked near. `flat lamp` is the name of what only they have and lighten.py leaves as it is; both sides in one part, or it would go through with the skin. `out`: a direction, or a point within."""
    p, t = np.asarray(p, float), np.asarray(t)
    n, m = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), p[t].mean(1)
    t = np.where(((n * (m - out if both == 'point' else out)).sum(1) < 0)[:, None], t[:, ::-1], t)
    if both:
        p, t = np.concatenate([p, p * [-1, 1, 1]]), np.concatenate([t, t[:, ::-1] + len(p)])
    add(tone, (p, t), False, 'flat lamp')


def onto(surface, x0, y0, deep=0):
    """Viewer's right is the car's left before the nose and its right behind the tail."""
    way = surface.way

    def f(q):
        x, y = x0 - way * q[:, 0], y0 + q[:, 1]
        return np.column_stack([x, y, surface(np.abs(x), y) + way * (deep - q[:, 2])])
    return f


on_nose = onto(nose, .0045, .6352, .0035)
badge(on_nose, .93, frame=False)
a, t = fill(ring_of(ALL.buffer(.002)), .012)
e = np.concatenate([(r := ring_of(ALL.buffer(.002))), r[:1]])
add('black', two((on_nose(np.column_stack([a * .93, 0 * a[:, 0] + .0002])), t)), False, 'badge')
add('black', two(sheet(np.stack([on_nose(np.column_stack([e * .93, 0 * e[:, 0] + .0002])), on_nose(np.column_stack([e * .90, 0 * e[:, 0] - .028]))], 1))), False, 'badge')
badge(onto(stern, *MID), 1.)
street('gloss', *DISC, np.array([0, 0, -1.]))


# ---------------------------------------------------------------- letters and plates
def letters(place, lines, high, thick, tone='chrome', name='letters'):
    for q in lines:
        P = Polygon(q[0], q[1:]).buffer(0)
        a, t = fill(ring_of(P), .006, [np.asarray(h.coords)[:-1] for h in P.interiors])
        add(tone, two((place(np.column_stack([a, 0 * a[:, 0] + thick])), t)), False, name)
        for r in [P.exterior, *P.interiors]:
            r = np.asarray(r.coords)
            add(tone, two(sheet(np.stack([place(np.column_stack([r, 0 * r[:, 0]])), place(np.column_stack([r, 0 * r[:, 0] + thick]))], 1))), False, name)


h, w, b = .0252, .0415, .0058
I_ = [[(0, 0), (.0122, 0), (.0122, h), (0, h)]]
B_ = [rounded([(0, 0), (w, 0), (w, h * .46), (w - .0016, h * .54), (w - .0016, h), (0, h)], (.001, .005, .003, .003, .004, .001)), [(.0092, .0050), (.0092, .0094), (.0305, .0094), (.0305, .0050)], [(.0092, .0146), (.0092, .0194), (.0295, .0194), (.0295, .0146)]]
Z_ = [[(0, 0), (w, 0), (w, .0062), (.0165, .0062), (w, h - .0078), (w, h), (.0004, h), (.0004, h - .0064), (.0232, h - .0064), (0, .0078)]]
A_ = [rounded([(0, 0), (.0098, 0), (.0098, .0088), (.0312, .0088), (.0312, 0), (.0405, 0), (.0405, h), (0, h)], (0, 0, 0, 0, 0, 0, .002, .009)), [(.0098, .0136), (.0098, .0188), (.0312, .0188), (.0312, .0136)]]
WORD = [[np.asarray(r, float) + [x, -.0126] for r in g] for g, x in ((I_, -.1415), (B_, -.0975), (I_, -.0235), (Z_, .0225), (A_, .0980))]
letters(onto(stern, 0, .7488), WORD, h, .003)
bars = {'I': [(0, 0, .0122, h)], 'B': [(0, 0, .0092, h), (.0305, 0, w, h), (.0092, 0, .0305, .005), (.0092, .0094, .0305, .0146), (.0092, .0194, .0305, h)], 'A': [(0, 0, .0098, h), (.0312, 0, .0405, h), (.0098, .0088, .0312, .0136), (.0098, .0188, .0312, h)], 'Z': [(0, 0, w, .0062), (0, h - .0064, w, h)]}
quads = [[(x + a, b), (x + d, b), (x + d, e), (x + a, e)] for q, x in zip('IBIZA', (-.1415, -.0975, -.0235, .0225, .0980)) for a, b, d, e in bars[q]] + [[(.0225, .0062), (.0390, .0062), (.0225 + w, h - .0064), (.0457, h - .0064)]]
q = np.array(quads).reshape(-1, 2) - [0, .0126]
street('chrome', onto(stern, 0, .7488)(np.column_stack([q, 0 * q[:, 0] + .0055])), np.concatenate([[[i, i + 1, i + 2], [i, i + 2, i + 3]] for i in range(0, len(q), 4)]), np.array([0, 0, 1.]), False)
for surface, y, face in zip((nose, stern), c.PLATES, (lambda v: -.8470 - .010 * v, lambda v: 3.2075 - .225 * v)):      # where the landmarks of its corners lie in cameras.py; the rear one leans
    r = rounded([(-.26, -.055), (.26, -.055), (.26, .055), (-.26, .055)], .010)
    way = surface.way
    bow = lambda q: np.column_stack([-way * q[:, 0], y + q[:, 1], face(q[:, 1]) - way * q[:, 2]])
    for grow, up, tone in ((.006, 0, 'black'), (0, .002, 'plate')):
        a, t = fill(ring_of(Polygon(r).buffer(grow)), .02, [ring_of(Polygon(r).buffer(-.004))] if grow else ())      # only a rim behind the plate: a whole sheet would come through it in a dent
        add(tone, two((bow(np.column_stack([a, 0 * a[:, 0] + up])), t)), False, 'plate')
    a, t = fill(rounded([(-.258, -.053), (-.216, -.053), (-.216, .053), (-.258, .053)], .006), .01)
    add('blue', two((bow(np.column_stack([a, 0 * a[:, 0] + .003])), t)), False, 'plate')
    edge = np.asarray(Polygon(r).buffer(.006).exterior.coords)
    add('black', two(sheet(np.stack([bow(np.column_stack([edge, 0 * edge[:, 0]])), bow(np.column_stack([edge, 0 * edge[:, 0] - .024]))], 1))), False, 'plate')

# ---------------------------------------------------------------- tail lamp
pane, wall = sunk(*bare('taillamp'), IN['taillamp'] * .0015)
add('red clear', pane, name='tail pane')
add('black', wall, name='tail pane')
floor, wall = sunk(*bare('taillamp'), np.array([0, 0, -.040]))
add('red deep', floor, name='tail lamp')
add('red dark', wall, name='tail lamp')
TAIL = Polygon(flat(back.onto(dense(rounded(c.TAIL, 3), 5), stern))).buffer(0)


def shape(line, deep, tone, name, step=.007, grow=-.003, both=True):
    P = Polygon(flat(back.onto(np.asarray(line, float), stern, deep))).buffer(0).intersection(TAIL.buffer(grow))
    P = max(getattr(P, 'geoms', [P]), key=lambda q: q.area)
    a, u = fill(ring_of(P), step)
    add(tone, two((stern.on(a, deep), u)), name=name)


ellipse = lambda x, y, a, b_, lean=0., n=48: [(x + a * np.cos(w_) * np.cos(lean) - b_ * np.sin(w_) * np.sin(lean), y + a * np.cos(w_) * np.sin(lean) + b_ * np.sin(w_) * np.cos(lean)) for w_ in np.linspace(0, 2 * np.pi, n, endpoint=False)]
BAND = outline([(922, 672), (922, 660), (935, 648), (960, 639), (1020, 626), (1100, 610), (1160, 600), (1195, 597), (1207, 600)], [(1207, 600), (1180, 606), (1130, 619), (1095, 631), (1060, 643), (1034, 653)], [(1034, 653), (1008, 672), (994, 691), (983, 706)], [(983, 706), (977, 706)], [(977, 706), (992, 676), (1012, 635)], [(1012, 635), (970, 644), (940, 654), (929, 664), (929, 680)], [(929, 680), (922, 672)], n=18)
shape(dense([(929, 662), (945, 651), (1011, 636), (992, 674), (976, 705), (958, 741), (948, 720), (935, 690)], 12), .016, 'red deep', 'tail lamp')
shape(dense([(930, 719), (972, 719), (958, 742), (950, 745)], 8), .015, 'red', 'tail lamp')
SWIRL = [(986, 706), (1000, 690), (1036, 655), (1100, 631), (1190, 606), (1197, 612), (1194, 634), (1172, 645), (1162, 672), (1140, 702), (1110, 724), (1075, 735), (1045, 736), (1015, 728)]
shape(smooth([(1197, 612), (1206, 604), (1204, 640), (1196, 690), (1184, 742), (1120, 748), (1032, 750), (1014, 732), (1045, 741), (1085, 739), (1122, 724), (1152, 698), (1172, 664), (1183, 642)], 70, True), .010, 'red light', 'tail light')
shape(smooth(SWIRL, 70, True), .024, 'red', 'tail lamp')
shape(ellipse(1060, 668, 76, 52, -.22), .020, 'red deep', 'brake light')      # which chamber brakes is guessed: no photograph shows it lit
shape(ellipse(1058, 666, 60, 41, -.18), .016, 'red light', 'brake light')
for w_ in np.radians(np.arange(20, 175, 13)):              # ribs of the bowl under the round lamp
    u_, v_ = np.array([np.cos(w_), np.sin(w_)]), np.array([-np.sin(w_), np.cos(w_)])
    shape([np.array([1058, 666]) + u_ * [a_, a_ * .70] + v_ * q_ for a_, q_ in ((40, -.9), (58, -.9), (58, .9), (40, .9))], .0155, 'red dark', 'brake light', .02)
shape(dense([(1158, 612), (1188, 606), (1190, 628), (1170, 644), (1160, 660), (1157, 640)], 8), .0095, 'red deep', 'tail lamp')
shape(BAND, .009, 'red glow', 'tail gap', .005)              # orange: CARDS of ibiza4.py
ROUND = np.array(ellipse(1057.5, 664, 34.5, 28.5, -.12))
lid = lambda x: np.interp(x, [1020, 1034, 1060, 1095], [661, 652, 641, 631])
ROUND[:, 1] = np.maximum(ROUND[:, 1], lid(ROUND[:, 0]))
shape(ROUND, -.0014, 'grey clear', 'tail indicator', .005, 0)
for y_ in np.arange(638, 692, 2.8):                           # its flutes, and those of the wedge
    for line, n_, grow in ((ROUND, 'tail indicator', 1), (np.array([(981, 709), (959, 750), (1028, 750), (1008, 738), (993, 724)]), 'reversing lamp', 2)):
        y = y_ if grow == 1 else y_ + 70
        q = Polygon(line).buffer(-1.5).intersection(Polygon([(900, y), (1100, y), (1100, y + 1.3), (900, y + 1.3)]))
        if q.geom_type == 'Polygon' and q.area > 6:
            shape(ring_of(q), -.0017, 'steel', n_, .02, .001)
WEDGE = [(981, 709), (959, 750), (1028, 750), (1008, 738), (993, 724)]
shape(WEDGE, -.0014, 'grey clear', 'reversing lamp', .005, 0)
up_ = lambda line, wide, tone='light', name='tail line': add(tone, band(back.onto(line, stern, -.0017), wide, 0, .0006), name=name)
up_([(x, y) for x, y in np.roll(ROUND, -8, 0) if not (y < lid(x) + 1 and x > 1034)][:30], (.0012, .0030))
up_(smooth([(959, 750), (1028, 750)], 8), (.0016, .0016))
up_(smooth([(981, 709), (959, 750)], 8), (.0016, .0016))

# ---------------------------------------------------------------- spoiler: the sheet of the roof goes on to a thin edge. How far tells the brake light in its middle; that of the FR, in the photograph from the side, is 6 cm longer
EDGE = lambda x: 2.585 - .32 * x * x
rim_ = sight('r09', smooth([(421, 214), (500, 203), (600, 194.5), (750, 191), (900, 194), (1050, 207), (1118, 217)], 60), EDGE)
low_ = sight('r09', smooth([(428, 233), (500, 229), (600, 227), (750, 228), (900, 234), (1050, 247), (1106, 257)], 60), lambda x: EDGE(x) - .016)
X = np.linspace(-.492, .492, 45)
y1 = (np.interp(X, rim_[:, 0], rim_[:, 1]) + np.interp(-X, rim_[:, 0], rim_[:, 1])) / 2
y2 = (np.interp(X, low_[:, 0], low_[:, 1]) + np.interp(-X, low_[:, 0], low_[:, 1])) / 2
q = c.traced('r09', smooth([(640, 183), (825, 180), (980, 190), (1120, 209), (1136, 212)], 24), 1e6)
BEGIN = lambda x: np.interp(np.abs(x), q[q[:, 0] > 0][:, 0], q[q[:, 0] > 0][:, 2])      # the joint across the roof
rows = []
for x, a_, b_ in zip(X, y1, y2):
    s1, begin = EDGE(x), BEGIN(x)
    roof = lambda s: over(abs(x), s)
    y0, tilt = roof(begin), (roof(begin) - roof(begin - .03)) / .03
    line = [(begin, y0 - .004), (begin + .002, y0 + .0006)]
    for f in (.3, .6, .85, .96):                             # leaves the roof along it, ends at the edge
        s = begin + (s1 - begin) * f
        straight = y0 + .0006 + tilt * (s - begin)
        line.append((s, straight + (a_ - (y0 + .0006 + tilt * (s1 - begin))) * f * f))
    line += [(s1 - .002, a_ + .0002), (s1, a_ - .002), (s1 - .006, (a_ + b_) / 2), (s1 - .016, b_ + .002), (s1 - .019, b_), (s1 - .045, b_ + .002), (begin + .012, b_ + .006)]
    rows.append([(x, y, s) for s, y in line])
rows = np.array(rows)
p, t = sheet(rows, True)
n, m = rows.shape[:2]
caps = [[i0, i0 + i, i0 + i + 1] for i0 in (0, (n - 1) * m) for i in range(1, m - 1)]
add('paint', two((p, np.concatenate([t, caps]))), False, 'spoiler')
add('hole', band(rows[:, 1] + [0, .0008, -.001], (.0030, .0030), 0, .0002), False, 'spoiler')
q = sight('r09', dense(rounded([(627, 200), (826, 204.5), (825, 220), (631, 217)], 3), 8), lambda x: EDGE(x) - .003)
q[:, 0] -= q[:, 0].mean()
a, t = fill(flat(q), .010)
grid = lambda a, d: np.column_stack([a, EDGE(a[:, 0]) - .006 + d])
add('red light', two((grid(a, .004), t)), False, 'high brake light')
r = np.concatenate([flat(q), flat(q)[:1]])
add('red', two(sheet(np.stack([grid(r, .004), grid(r, -.012)], 1))), False, 'high brake light')

# ---------------------------------------------------------------- hatch: wiper; roof: aerial
glass = lambda line, up: back.onto(line, stern, -up)
# arm and blade are one dark cover: its lower edge and its height, in pixels, along the glass
feet = smooth([(520, 492), (526, 512), (540, 527), (558, 536), (600, 540.5), (700, 545.5), (800, 549.5), (893, 551.5)], 30)
tall = np.interp(feet[:, 0], [520, 530, 560, 700, 800, 893], [20, 38, 55, 57, 52, 43]) / 57
mid = glass(feet - np.column_stack([0 * tall, 20 * tall]), 0)
n_ = c.normal(mid * [1, 1, 1] + [0, 0, 0])
up_g = np.cross(n_, [1, 0, 0])
up_g *= np.sign(up_g[:, 1:2])
SHAPE_ = np.array([(-.030, .002), (-.029, .014), (-.006, .027), (.010, .031), (.022, .030), (.027, .022), (.027, .002)])
p, t = sheet(mid[:, None] + up_g[:, None] * SHAPE_[None, :, :1] * tall[:, None, None] + n_[:, None] * SHAPE_[None, :, 1:] * (.45 + .55 * tall[:, None, None]), True)
n, m = len(mid), len(SHAPE_)
add('black', two((p, np.concatenate([t, [[i0, i0 + i, i0 + i + 1] for i0 in (0, (n - 1) * m) for i in range(1, m - 1)]]))), False, 'rear wiper')
q = glass([(532, 489)], 0)[0]
n_ = c.normal(q[None])[0]
knob = turn(lathe([(.0150, -.004), (.0140, .024), (.0120, .0275), (.001, .0285)], 16), ry=-np.pi / 2)
add('black', turn(knob, rx=-np.arctan2(n_[1], n_[2]), at=q), False, 'rear wiper')
at, way_ = np.array([0, over(0, 2.250) - .002, 2.250]), np.array([0, .845, .535])
base = [[(at + np.array([r_ * np.cos(a), up, lean + r_ * 1.45 * np.sin(a) * (1 if np.sin(a) < 0 else .62)])) for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)] for r_, up, lean in ((.0205, -.006, .004), (.0200, .006, .006), (.0120, .026, .016), (.0062, .042, .026))]
add('black', two(sheet(np.array(base), True)), False, 'aerial')
top_ = at + [0, .036, .023]
for a, b_, r_ in ((0, .115, .0050), (.112, .380, .0026)):
    line = top_ + np.outer(np.linspace(a, b_, 4), way_ / np.linalg.norm(way_))
    add('black', sweep(line, circle(r_, 6), up=(1, 0, 0)), False, 'aerial')

# ---------------------------------------------------------------- front wipers at the foot of the screen
for blade_, arm_, head in (([(640, 443), (700, 441), (780, 440), (870, 443), (936, 449)], [(780, 450), (860, 452), (930, 455)], (786, 444)), ([(960, 450), (1040, 437), (1130, 425), (1230, 420), (1320, 418)], [(1150, 432), (1220, 429), (1290, 426)], (1157, 427))):
    hit = lambda line, up, n_: off(c.traced('f09', smooth(line, n_), 1e6), up)
    add('black', sweep(hit(blade_, .006, 10), [(-.006, -.010), (.006, -.010), (.004, .005), (-.004, .005)]), False, 'wiper')
    add('black', sweep(hit(arm_, .012, 5), [(-.009, -.004), (.009, -.004), (.006, .004), (-.006, .004)]), False, 'wiper')
    q = hit([head, (head[0] + 1, head[1])], .013, 2)[0]
    add('black', turn(pad((.040, .020, .030), .4, 12, 8), rx=-.5, at=q), False, 'wiper')

# ---------------------------------------------------------------- side repeater, traced onto the wing; the fuel flap, on the right alone
REP = flat(c.traced('f09', smooth([(471, 641), (473, 633), (478, 630), (488, 632), (495, 635.5), (499, 643), (500, 651), (498, 660), (493, 662.5), (484, 659.5), (476, 656), (472, 649)], 40, True), 1e6)[:, [2, 1]])


def plate_(line, up, tone, name, step=.008, both=True, dome=0.):
    """A plate on the flank from an outline (s, y), with its edge."""
    P = Polygon(line).buffer(0)
    a, t = fill(ring_of(P), step)
    far = np.array([P.exterior.distance(Point(v)) for v in a])
    f = lambda a, d: np.column_stack([[aside(s, y) for s, y in a], a[:, 1], a[:, 0]]) + np.column_stack([np.broadcast_to(d, len(a)), 0 * a])
    add(tone, two((f(a, up + dome * np.sqrt(np.clip(far / (far.max() + 1e-9), 0, 1))), t)), both, name)
    r = np.asarray(P.exterior.coords)
    add(tone, two(sheet(np.stack([f(r, up), f(r, -.004)], 1))), both, name)


plate_(REP, .0025, 'light', 'repeater', dome=.0035)
m_ = np.array([REP[:, 0].min(), REP[:, 1].mean()])
plate_(np.array([(.0125, -.0115), (.030, -.0125), (.037, -.004), (.037, .006), (.031, .0125), (.016, .0125), (.0115, .004)]) + m_, .0066, 'orange', 'side indicator', .02)
FLAP = c.traced('r09', smooth(c.FLAP, 40, True), 1e6)[:-1]
FLAP = np.concatenate([FLAP, FLAP[:1]])
d = np.gradient(FLAP, axis=0)
n_ = c.normal(FLAP)
side_ = np.cross(d / np.linalg.norm(d, axis=1, keepdims=True), n_)
add('hole', two(sheet(np.stack([FLAP + side_ * a + n_ * u for a, u in ((-.0016, .0026), (.0016, .0026))], 1))), False, 'gap')
notch = c.traced('r09', smooth([(1255, 603), (1263, 609), (1268, 617), (1267, 625), (1262, 632), (1257, 622), (1254, 612)], 16, True), 1e6)[:-1]
a, t = fill(notch[:, [2, 1]], .01)
add('hole', two((np.column_stack([[aside(s, y) + .0030 for s, y in a], a[:, 1], a[:, 0]]), t)), False, 'gap')

# ---------------------------------------------------------------- handles, over the hollows of the skin
for (a, b_, y), lean in zip(c.HANDLES, (.0063, .0170)):      # their rear ends lie higher, by the landmarks of cameras.py
    ss = np.linspace(a + .002, b_ - .002, 27)
    f = np.sin(np.linspace(0, np.pi, 27)) ** .22
    rows = []
    for s, h_ in zip(ss, f):
        x = aside(s, y)
        rows.append([(x + .001 + .0165 * h_ + .0085 * np.sign(np.cos(w)) * np.abs(np.cos(w)) ** .7 * (.5 + .5 * h_), y + lean * ((s - a) / (b_ - a) - .5) + .0182 * np.sign(np.sin(w)) * np.abs(np.sin(w)) ** .8 * (.60 + .40 * h_), s) for w in np.linspace(0, 2 * np.pi, 14, endpoint=False)])
    p, t = sheet(np.array(rows), True)
    m = len(rows)
    caps = [[0, i, i + 1] for i in range(1, 13)] + [[(m - 1) * 14, (m - 1) * 14 + i + 1, (m - 1) * 14 + i] for i in range(1, 13)]
    add('paint', two((p, np.concatenate([t, caps]))), name='handle')
    P_ = []                                                  # for parked cars a plain bar that holds the crushed one within
    for s, x1, x2 in ((a, .016, .0195), (a + .022, .0205, .0268), (b_ - .022, .0205, .0268), (b_, .016, .0195)):
        P_.append([(aside(s, y) + x, y + lean * ((s - a) / (b_ - a) - .5) + v, s) for x, v in ((-.004, -.019), (x1, -.019), (x2, -.0115), (x2, .0115), (x1, .019), (-.004, .019))])
    p, t = sheet(np.array(P_))
    t = np.concatenate([t, [[i, i + j, i + j + 1] for i in (0, 18) for j in range(1, 5)]])
    street('paint', p, t, p.mean(0), 'point')
    s = b_ - .045                                            # the joint before its rear foot, which holds the lock
    ring = np.array([(aside(s, y) + .001 + .0166 + .0090 * np.sign(np.cos(w)) * np.abs(np.cos(w)) ** .7, y + lean * .26 + .0187 * np.sign(np.sin(w)) * np.abs(np.sin(w)) ** .8, s) for w in np.linspace(0, 2 * np.pi, 15)])
    add('hole', two(sheet(np.stack([ring, ring + [0, 0, .0022]], 1))), name='sensor')

# ---------------------------------------------------------------- outside mirrors: their rim lies in a plane through places that both photographs show
SPOTS = np.array([(.9475, .9983, .684), (.8049, 1.0678, .6532), (.7817, 1.0627, .6302), (.7736, .9259, .586), (.8529, .9265, .6054), (.7534, .9888, .5784), (.8802, 1.0524, .6745)])
PL = np.linalg.lstsq(np.column_stack([SPOTS[:, :2], np.ones(len(SPOTS))]), SPOTS[:, 2], rcond=None)[0]
plane = lambda q: q[:, 0] * PL[0] + q[:, 1] * PL[1] + PL[2]


def onplane(line):
    e, d = ray(c.CAMS['r09'], np.asarray(line, float))
    t = (PL[2] + e[0] * PL[0] + e[1] * PL[1] - e[2]) / (d[:, 2] - d[:, 0] * PL[0] - d[:, 1] * PL[1])
    return flat(e + d * t[:, None])


RIM_ = Polygon(onplane(np.concatenate([smooth([(1799, 391), (1793, 404), (1786, 411.5), (1775, 416.5), (1760, 418.5), (1740, 419.5), (1722, 418), (1711, 414), (1704, 407), (1701, 397), (1700, 378), (1703, 360), (1708, 347), (1715, 339), (1724, 335.3), (1735, 335.5), (1750, 339.5), (1765, 346), (1780, 355), (1790, 365), (1798, 376), (1804, 384)], 70)]))).buffer(0)
GLASS_ = Polygon(onplane(smooth([(1728, 341.5), (1740, 343), (1757, 349), (1772, 357), (1784, 368), (1791, 379), (1791, 389), (1786, 400), (1776, 407.5), (1762, 410), (1735, 411), (1718, 409), (1711.5, 400), (1709.5, 385), (1711.5, 365), (1716.5, 351), (1722, 343.5)], 50, True))).buffer(0)
core = np.array([.845, .9905])                               # on the line between its upper and its lower half
W_ = np.concatenate([np.linspace(0, np.pi, 23)[:-1], np.linspace(np.pi, 2 * np.pi, 23)[:-1]])


def met(g, w):
    from shapely.geometry import LineString
    q = LineString([core, core + .5 * np.array([np.cos(w), np.sin(w)])]).intersection(g.exterior)
    return np.array(max((v.coords[0] for v in getattr(q, 'geoms', [q])), key=lambda v: np.hypot(*(np.array(v) - core))))


out_ = np.array([met(RIM_, w) for w in W_])
DEEP = .112
rows = []
for t_ in (0, .04, .16, .32, .50, .66, .80, .90, .965, .995):
    q = out_ - core
    kx = (1 - t_ ** 2.3) ** (1 / 1.75)
    ky = np.where(q[:, 1] > 0, (1 - t_ ** 2.2) ** (1 / 1.9), (1 - t_ ** 1.45) ** (1 / 1.25))
    v = core + np.column_stack([q[:, 0] * kx, q[:, 1] * ky]) + [-.012 * t_, 0]
    rows.append(np.column_stack([v, plane(out_ * (1 - t_) + core * t_) - DEEP * t_ - .004]))
P_ = np.array(rows)
n = len(W_)
for tone, cols in (('paint', np.arange(0, 23)), ('dash', np.r_[22:n, 0])):      # painted above, bare below
    a, t = sheet(P_[:, cols])
    m = len(cols)
    add(tone, two((a, np.concatenate([t, [[len(a) - m, len(a) - m + i, len(a) - m + i + 1] for i in range(1, m - 1)]])[:, ::-1])), name='mirror')      # outwards: the back of paint is dark in the game
o = np.column_stack([out_, plane(out_)])
i_ = np.array([met(GLASS_, w) for w in W_])
i_ = np.column_stack([i_, plane(i_)])
close = lambda q: np.concatenate([q, q[:1]])
add('black', two(sheet(np.stack([close(o + [0, 0, -.004]), close(o + [0, 0, .005]), close(o * .90 + i_ * .10 + [0, 0, .009]), close(o * .35 + i_ * .65 + [0, 0, .008]), close(i_ + [0, 0, .005]), close(i_ + [0, 0, -.006])], 1))), name='mirror')
a, t = fill(ring_of(GLASS_.buffer(.0005)), .012)
add('looking glass', two((np.column_stack([a, plane(a) - .004]), t)), name='mirror')
# its foot, from under the housing down to the door
rows = []
for f, (x, y, s), (rx, rs) in ((0, (.810, .948, .552), (.032, .024)), (.3, (.808, .926, .551), (.033, .039)), (.6, (.799, .905, .556), (.025, .048)), (.85, (.789, .882, .557), (.0195, .050)), (1, (.780, .862, .555), (.016, .046))):
    rows.append([(x + rx * np.sign(np.cos(w)) * np.abs(np.cos(w)) ** .7, y - .010 * np.cos(w) * f, s + rs * np.sign(np.sin(w)) * np.abs(np.sin(w)) ** .7) for w in np.linspace(0, 2 * np.pi, 16, endpoint=False)])
p, t = sheet(np.array(rows), True)
add('dash', two((p, np.concatenate([t, [[64, 64 + i, 65 + i] for i in range(1, 15)]]))), name='mirror foot')

# ---------------------------------------------------------------- under the car: closed from edge to edge, dark
for a in (0, c.BASE):
    arc = np.linspace(-.045 * np.pi, 1.045 * np.pi, 40)
    P_ = np.array([[(x, c.TYRE + (c.ARCH + .006) * np.sin(w), a - (c.ARCH + .006) * np.cos(w)) for x in (.48, .60, .72, .80)] for w in arc])
    P_[:, 3, 0] = [min(.84, aside(s, max(y, .30)) - .012) for y, s in P_[:, 3, 1:]]
    add('under', two(sheet(P_)), name='arch')
    add('under', two((np.concatenate([[(.48, c.TYRE, a)], P_[:, 0]]), np.array([[0, i + 1, i + 2] for i in range(len(arc) - 1)]))), name='arch')
sill = curve([(-.86, .196), (-.45, .191), (.35, .249), (2.1, .243), (2.85, .226), (3.25, .253)])      # where the skin is cut off, as in ibiza4.py
ss = np.linspace(-.70, 2.98, 90)
wide = []
for s in ss:
    y = float(sill(s)) + .012
    x = aside(s, y) - .012 if c.plain(.3, y, s) < 0 else .28
    wide.append(min(x, .485 if min(abs(s), abs(s - c.BASE)) < c.ARCH + .012 else 9))
lift = lambda s: .075 * np.clip((s - 2.80) / .20, 0, 1) + .05 * np.clip((-.52 - s) / .15, 0, 1)      # out of sight behind the bumpers
deep_ = lambda s, y: (y if .4 < s < 2.1 else .215) + .115 * np.clip((s - 2.35) / .35, 0, 1)      # rises to the rear: seen from there only the exhaust hangs below the bumper
P_ = np.array([[(-w, float(sill(s)) + .012 + lift(s), s), (-w * .6, deep_(s, .190), s), (0, deep_(s, .185), s), (w * .6, deep_(s, .190), s), (w, float(sill(s)) + .012 + lift(s), s)] for s, w in zip(ss, wide)])
add('under', two(sheet(P_)), False, 'floor')
add('under', turn(pad((.50, .13, .24), .5), at=(.08, .385, 2.86)), False, 'silencer')
add('steel dark', sweep([(.30, .262, 2.84), (.305, .250, 2.90), (.300, .222, 2.935), (.292, .196, 2.945)], circle(.027, 12), up=(1, 0, 0)), False, 'exhaust')

# ---------------------------------------------------------------- wheels: a silver cover on a steel wheel, unrolled out of f09; twelve channels, each with a hole, and between them twelve fans, each with a hole nearer to the rim
R, RIM = c.TYRE, c.RIM
TRACK, N, PHASE = .7325, 12, np.radians(10.4)
OUT = .2095                                                  # the cover laps over the edge of the rim
# x from the middle of the tyre: of the fans, of the floor of the channels
FACE = curve([(0, .076), (.046, .076), (.060, .0785), (.074, .0775), (.080, .0765), (.13, .0765), (.190, .0770), (.200, .0805), (.2065, .0815), (.2095, .0775)])
SINK = curve([(.074, .0005), (.090, .0035), (.12, .0085), (.140, .0130), (.180, .0150)])
half_w = lambda r: np.interp(r, [.074, .140, .181], [.0165, .0160, .0160])
steep = lambda r: .0014 + .0100 * np.clip((r - .074) / .11, 0, 1) ** 1.5      # how far its walls lean: they widen to the rim like a sickle
polar = lambda r, w: np.stack([r * np.cos(w), r * np.sin(w)], -1)      # (towards the nose of the car, up)
stand = lambda q, x: np.column_stack([x, q[:, 1], -q[:, 0]])
HOLE_1 = [(.1375, -.0148), (.1375, .0148), (.1755, .0145), (.1755, -.0145)]      # in the channel: radius, sideways
HOLE_2 = [(.1490, -.0140), (.1490, .0140), (.1865, .0192), (.1865, -.0192)]      # in the fan
local = lambda q, w: np.asarray(q, float) @ np.array([[np.cos(w), np.sin(w)], [-np.sin(w), np.cos(w)]])
WHEEL = []
full = np.linspace(0, 2 * np.pi, 97)
for i in range(N):
    w0, w1 = PHASE + i * 2 * np.pi / N, PHASE + (i + .5) * 2 * np.pi / N
    # floor of the channel, open towards the hub
    line = Polygon([(.072, -half_w(.072)), (.140, -half_w(.140)), (.181, -half_w(.181)), (.181, half_w(.181)), (.140, half_w(.140)), (.072, half_w(.072))])
    hole = Polygon(rounded(HOLE_1, .0035, 4))
    a, t = fill(ring_of(line), .010, [ring_of(hole)])
    sunk_ = lambda q: FACE(q[:, 0]) - SINK(np.clip(q[:, 0], .074, .181))
    WHEEL.append(('roof lining', two((stand(local(a, w0), sunk_(a)), t))))
    for side in (1, -1):                                     # its walls, leaning
        r_ = np.linspace(.074, .184, 14)
        y_ = half_w(r_)
        top_w = np.column_stack([r_, side * (y_ + steep(r_))])
        foot_ = np.column_stack([np.minimum(r_, .181), side * y_])
        WHEEL.append(('roof lining', two(sheet(np.stack([stand(local(top_w, w0), FACE(r_)), stand(local(foot_, w0), sunk_(foot_))], 1)))))
    e_ = np.array([(.184, -.0274), (.184, .0274)])
    WHEEL.append(('roof lining', two(sheet(np.stack([stand(local(np.linspace(e_[0], e_[1], 5), w0), FACE(np.full(5, .184))), stand(local(np.linspace((.181, -half_w(.181)), (.181, half_w(.181)), 5), w0), np.full(5, float(sunk_(np.array([[.181, 0]]))[0])))], 1)))))
    # the fan between two channels, in the directions of its own middle
    r_ = np.linspace(.0775, .184, 14)
    w_ = half_w(r_) + steep(r_)
    low = local(np.column_stack([r_, w_]), w0 - w1)
    line = Polygon(np.concatenate([low, (low * [1, -1])[::-1]])).buffer(0)
    line = line.union(Polygon(np.concatenate([[(.10, 0)], polar(np.full(9, .1905), np.linspace(-np.pi / N, np.pi / N, 9))]))).difference(Polygon(np.concatenate([(v := local(np.column_stack([np.linspace(.0, .184, 5), np.interp(np.linspace(.0, .184, 5), r_, w_)]), w0 - w1)), [(v[-1] + [0, -.03])], [(0, -.03)]])))
    line = line.difference(Polygon(np.concatenate([v * [1, -1], [(v[-1] * [1, -1] + [0, .03])], [(0, .03)]])))
    line = max(getattr(line, 'geoms', [line]), key=lambda q: q.area)
    hole = Polygon(rounded(HOLE_2, .0035, 4))
    a, t = fill(ring_of(line), .010, [ring_of(hole)])
    WHEEL.append(('roof lining', two((stand(local(a, w1), FACE(np.hypot(*a.T))), t))))
    for q, at_, face in ((HOLE_1, w0, sunk_), (HOLE_2, w1, lambda v: FACE(np.hypot(*v.T)))):      # edges of the holes, slanting inwards
        q = rounded(q, .0035, 4)
        q = np.concatenate([q, q[:1]])
        inner = q.mean(0) + (q - q.mean(0)) * [.84, .74]
        WHEEL.append(('roof lining', two(sheet(np.stack([stand(local(q, at_), face(q)), stand(local(inner, at_), face(q) - .011)], 1)))))
WHEEL.append(('roof lining', two(lathe([(r_, float(FACE(r_))) for r_ in (.190, .1955, .200, .204, .2065, .2085, OUT)] + [(OUT, .070)], 96))))
WHEEL.append(('roof lining', two(lathe([(.0735, .0730), (.0790, .0762), (.0770, .0778), (.0740, .0785), (.067, .0792), (.060, .0790), (.052, .0778), (.0475, .0762), (.0465, .0740)], 72))))
WHEEL.append(('dash light', two(lathe([(.0465, .0745), (.030, .0752), (.001, .0754)], 48))))
WHEEL.append(('hole', two(lathe([(.196, .050), (.120, .046), (.050, .052)], 48))))
WHEEL.append(('steel dark', two(lathe([(RIM - .002, .068), (RIM - .012, .040), (RIM - .020, .0), (RIM - .020, -.085), (RIM + .004, -.090)], 64))))
WHEEL.append(('under', two(lathe([(RIM - .021, -.060), (.03, -.060)], 48))))
WHEEL.append(('rubber', two(lathe([(RIM + .002, .0690), (RIM + .008, .0800), (.224, .0880), (.228, .0890), (.246, .0915), (.262, .0900), (R - .013, .0850), (R - .004, .0760), (R, .0650), (R, .0330), (R - .007, .0320), (R - .007, .0260), (R, .0250), (R, .0040), (R - .007, .0030), (R - .007, -.0030), (R, -.0040), (R, -.0250), (R - .007, -.0260), (R - .007, -.0320), (R, -.0330), (R, -.0650), (R - .013, -.0850), (.246, -.0935), (RIM + .010, -.0855), (RIM + .002, -.075)], 120))))
# the same for the light cars: its channels are made, its holes are drawn
turn0 = np.array([PHASE + i * 2 * np.pi / N for i in range(N)])
hub, WIDE_ = np.sort(np.concatenate([turn0 - .0172 / .0775, turn0 + .0172 / .0775])), .0274 / .184
rows = [stand(polar(np.full(24, .0775), hub), np.full(24, .0775)), stand(polar(np.full(24, .184), np.sort(np.concatenate([turn0 - WIDE_, turn0 + WIDE_]))), np.full(24, float(FACE(.184))))]
PLAIN = []
for i in range(N):
    A, B = 2 * i, 2 * i + 1
    C = (2 * i + 2) % 24
    P = np.array([rows[0][A], rows[0][B], rows[1][A], rows[1][B], rows[0][C], rows[1][C]])
    f0, f1 = P[2] + (P[3] - P[2]) * .20 - [.0150, 0, 0], P[2] + (P[3] - P[2]) * .80 - [.0150, 0, 0]
    PLAIN.append(('roof lining', two((np.array([P[0], P[1], f0, f1]), np.array([[0, 1, 2], [1, 3, 2]])))))      # floor
    PLAIN.append(('roof lining', two((np.array([P[0], P[2], f0]), np.array([[0, 1, 2]])))))
    PLAIN.append(('roof lining', two((np.array([P[1], P[3], f1]), np.array([[0, 1, 2]])))))
    PLAIN.append(('roof lining', two((np.array([P[2], P[3], f0, f1]), np.array([[0, 1, 2], [1, 3, 2]])))))
    PLAIN.append(('roof lining', two((np.array([P[1], P[4], P[3], P[5]]), np.array([[0, 1, 2], [1, 3, 2]])))))
half_ = np.sort(np.concatenate([turn0 - WIDE_, turn0 + WIDE_]))
ring2 = lambda r_, x: stand(polar(np.full(25, r_), np.concatenate([half_, half_[:1]])), np.full(25, x))
PLAIN.append(('roof lining', two(sheet(np.stack([ring2(.184, float(FACE(.184))), ring2(.2030, .0815), ring2(OUT, .0775), ring2(OUT, .0700)], 1)))))
hub_ = np.concatenate([hub, hub[:1]])
PLAIN.append(('roof lining', two((np.concatenate([rows[0], [[.0765, 0, 0]]]), np.array([[i, (i + 1) % 24, 24] for i in range(24)])))))
PLAIN += [('under', two(lathe([(RIM - .021, -.060), (.03, -.060)], 20))), ('steel dark', two(lathe([(RIM + .004, -.088), (RIM - .020, -.060)], 20))),
          ('rubber', two(lathe([(OUT, .0730), (.226, .0885), (.248, .0915), (R - .010, .0830), (R, .0640), (R, -.0640), (R - .013, -.0850), (.246, -.0930), (RIM + .004, -.088)], 40)))]
FLAT = [('roof lining', two(lathe([(OUT, .0785), (.150, .0690), (.070, .0775), (.001, .0765)], 18))), ('rubber', two(lathe([(OUT, .0780), (.246, .0915), (R, .0680), (R, -.0680), (RIM + .010, -.085)], 18)))]
TILT = np.radians(34)
for a in (0, c.BASE):
    for name_, some in (('wheel', WHEEL), ('plain wheel', PLAIN), ('flat wheel', FLAT)):
        for m, w_ in some:
            add(m, turn(w_, at=(TRACK, R, a)), name=name_)

    def place(q, a=a):                                       # the S on the cap, turned as on the wheel of f09. Part of the wheel, so in its picture alone; the game turns the right wheel round for the left side, Blender shows it there mirrored
        u, v = q[:, 0] * np.cos(TILT) - q[:, 1] * np.sin(TILT), q[:, 0] * np.sin(TILT) + q[:, 1] * np.cos(TILT)
        return np.column_stack([TRACK + .0754 + q[:, 2] * .35, R + v, a - u])
    badge(place, .87, frame=False, tone='roof lining', both=True, name='wheel')

# ---------------------------------------------------------------- cabin
ibiza4_cabin.build(add, two, aside, over, badge, region, IN, patch)

if __name__ == '__main__':
    out, by = {'@car': np.array('ibiza4')}, {}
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
