"""SEAT Ibiza 6J of 2009, halogen: headlamp, grille, nets and fog lamps, traced through the camera of f09. Gives PARTS, on the side x > 0; all but the grille is to be mirrored.

Lines are pixels of f09 at 1920 wide. The photograph shows the car's right side, which is x > 0 here.
Guessed: depths behind the pane, the facets one by one, what the net hides.
"""
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import ibiza4 as car
from parts import band, circle, lathe, sheet, sweep, turn, two
from shell import rounded
from trace import Photo, Solid, dense, fill, outline, smooth

CAMERAS = car.HERE / 'ibiza4_cameras.json'
lens = Solid(car.body, -1.05, .10)        # with its folds: one runs out under the lamp
nose = Solid(car.plain, -1.05, .10)
front = Photo(CAMERAS, 'f09', 1)
PARTS = []
add = lambda material, part, name='': PARTS.append((material, name or material, part))
flat = lambda p: p[:, :2]
ring_of = lambda g: np.asarray(g.exterior.coords)[:-1]


def skin(poly, step, deep=0, holes=(), on=lens):
    p, t = fill(poly, step, holes)
    return on.on(p, deep), t


# ---------------------------------------------------------------- headlamp; its pane is cut out of the skin, ibiza4_car.py
edge = Polygon(flat(front.onto(dense(rounded(car.LAMP, 2), 5), lens))).buffer(0)
rim, floor = ring_of(edge.buffer(-.002)), ring_of(edge.buffer(-.014))
add('lamp dark', skin(floor, .014, .070), 'housing')
a = np.array([edge.exterior.interpolate(f, True).coords[0] for f in np.linspace(0, 1, 120)])
inner_ = edge.buffer(-.014).exterior
b = np.array([inner_.interpolate(inner_.project(Point(q))).coords[0] for q in a])
add('lamp dark', two(sheet(np.stack([lens.on(a, .004), lens.on(b, .070)], 1))), 'housing')


def reflector(line, back, deep, facets, name, push=(0, 0), ribs=3):
    """A bowl within an outline, made of upright facets that each bulge. `back`: metres of its edge behind the pane; `deep`: of its middle behind the edge."""
    P = Polygon(flat(front.onto(smooth(line, 90, True), lens, back))).buffer(0).intersection(edge.buffer(-.003))
    p, t = fill(ring_of(P), .0032)
    lo, hi = P.bounds[0], P.bounds[2]
    border = P.exterior
    away = np.array([border.distance(Point(q)) for q in p])
    bowl = np.sqrt(np.clip(1 - (1 - np.clip(away / (away.max() * 1.02), 0, 1)) ** 2, 0, 1))
    u, v = (p[:, 0] - lo) / (hi - lo) * facets, (p[:, 1] - p[:, 1].min()) / np.ptp(p[:, 1]) * ribs
    bulge = .0036 * np.abs(np.sin(np.pi * u)) * bowl * (p[:, 1] < p[:, 1].mean() + .010) + .0016 * np.abs(np.sin(np.pi * v)) * bowl
    q = lens.on(p, back)
    flat_ = np.median(q[:, 2]) + .55 * (q[:, 2] - np.median(q[:, 2]))      # the bowl looks ahead, the pane to the side
    q[:, 2] = np.maximum(flat_, q[:, 2] - .002) + deep * bowl - bulge
    add('mirror', (q, t), name)
    core = np.array([*(p[away.argmax()] + push), 0])
    core[2] = q[away.argmax(), 2]
    add('steel', turn(lathe([(.001, .036), (.0060, .034), (.0070, .027), (.0070, .004), (.0115, .002), (.0125, -.012)], 20), ry=np.pi / 2, at=core), name + ' bulb')


DIPPED = [(948, 750), (966, 743.5), (987, 740), (1005, 744), (1019, 754), (1029, 770), (1032, 788), (1029, 803), (1021, 824), (1007, 839), (990, 848), (972, 851), (953, 838), (937, 822), (928, 802), (927, 782), (934, 763)]
MAIN = [(1053, 802), (1056, 786), (1066, 774), (1080, 768.5), (1092, 768.5), (1105, 774), (1115, 786), (1119, 801), (1117, 816), (1108, 830), (1095, 839.5), (1082, 842), (1067, 837), (1057, 822)]
INNER = outline([(1125, 775.5), (1146, 779), (1167, 788)], [(1167, 788), (1154, 806), (1149, 828)], [(1149, 828), (1142, 846), (1124, 854), (1101, 850)], [(1101, 850), (1118, 830), (1127, 808), (1125, 775.5)], n=14)      # the bright chamber beside the main beam
SIGNAL = outline([(829, 704), (850, 708), (880, 719), (907, 732)], [(907, 732), (901, 748), (899, 768), (902, 797)], [(902, 797), (862, 765), (829, 736)], [(829, 736), (827, 722), (829, 704)], n=14)
reflector(DIPPED, .022, .050, 8, 'dipped beam', push=(.008, 0))
reflector(MAIN, .022, .042, 4, 'main beam', push=(.006, 0))

# the bright housing round the bowls, and the edges of its openings
inner = ring_of(edge.buffer(-.0035))
cut = [flat(front.onto(smooth(q, 50, True), lens, .016)) for q in (DIPPED, MAIN)]
cut = [ring_of(Polygon(q).buffer(0).intersection(Polygon(inner).buffer(-.0015))) for q in cut]
add('alloy dark', skin(inner, .008, .016, cut), 'bezel')
for c in cut:
    c = np.concatenate([c, c[:1]])
    add('alloy dark', two(sheet(np.stack([lens.on(c, .016), lens.on(c, .030)], 1))), 'bezel')
add('alloy dark', skin(np.asarray(Polygon(inner).simplify(.002).exterior.coords)[:-1], .05, .020), 'flat lamp')      # for cars in the street, which wear a picture of all this


def tile(line, deep, tone, name, step=.006, bulge=0.):
    """A plate within the lamp, `bulge` metres fuller in its middle."""
    P = Polygon(flat(front.onto(line, lens, deep))).buffer(0).intersection(edge.buffer(-.0035))
    p, t = fill(ring_of(P), step)
    q = lens.on(p, deep)
    if bulge:
        far = np.array([P.exterior.distance(Point(v)) for v in p])
        q[:, 2] -= bulge * np.sqrt(np.clip(far / far.max(), 0, 1))
    add(tone, two((q, t)), name)


# indicator: a fluted bowl, orange in its chambers. No tone of looks.py is orange: `red glow`, which CARDS of ibiza4.py tints in the picture that the game wears
p, t = fill(flat(front.onto(SIGNAL, lens, .014)), .0032)
q = lens.on(p, .0135)
q[:, 2] += .0012 * np.sin(p[:, 0] * 1100) * np.sin(p[:, 1] * 900)
add('fluted', (q, t), 'lamp wing')
for line in ([(834, 720), (843, 713), (857, 713), (866, 721), (865, 738), (857, 747), (845, 746), (835, 736)], [(864, 744), (873, 734), (888, 735), (899, 746), (899, 762), (886, 765), (872, 760)], [(884, 770), (895, 768), (900, 781), (900, 793), (891, 785)]):
    tile(smooth(line, 30, True), .0118, 'red glow', 'indicator', .005)
for (x, y), r in (((846, 733), 7), ((876, 749), 6.5)):
    tile([(x + r * np.cos(w), y + r * np.sin(w)) for w in np.linspace(0, 2 * np.pi, 20, endpoint=False)], .0108, 'steel dark', 'lamp wing', .005, .002)
for x in np.arange(831, 903, 5.):                            # its flutes, over the orange too
    q = Polygon(SIGNAL).buffer(-1.5).intersection(box(x, 690, x + 1.5, 810))
    if q.geom_type == 'Polygon' and q.area > 8:
        tile(ring_of(q), .0104, 'light', 'lamp wing', .02)
tile([(815, 699), (827, 699), (826, 733), (813, 722)], .0120, 'light', 'lamp wing', .006)
add('light', band(front.onto(smooth([(818, 698), (860, 706.5), (950, 727), (1050, 750.5), (1130, 772), (1172, 783), (1196, 795)], 50), lens, .005), (.0024, .0030, .0024), 0, .002), 'day light')
# the chamber beside the main beam
tile(INNER, .0150, 'light', 'lamp wing', .006)
tile([(1126, 790), (1133, 800), (1131, 812), (1136, 826), (1120, 829), (1127, 808)], .0143, 'steel', 'lamp wing', .006)
tile([(1103, 850), (1120, 831), (1143, 824), (1146, 838), (1139, 848), (1123, 853)], .0143, 'fluted', 'lamp wing', .006, .004)
# the spear that runs to the inner tip, a bright wedge above it and one below
tile([(1169, 790), (1205, 805), (1232, 826), (1262, 859), (1210, 841), (1152, 818), (1158, 803)], .0135, 'light', 'lamp wing', .006, .004)
tile([(1156, 802), (1168, 791), (1186, 799), (1180, 823), (1158, 815)], .0125, 'steel', 'lamp wing', .006)
tile([(1149, 826), (1190, 838), (1232, 857), (1281, 879), (1268, 882), (1215, 863), (1150, 833)], .0095, 'light', 'day light', .005, .004)
tile([(1187, 868), (1203, 861), (1222, 867), (1268, 882), (1214, 883), (1196, 876)], .0135, 'light', 'lamp wing', .006, .003)
tile([(1152, 840), (1200, 860), (1186, 867), (1195, 882), (1150, 880), (1128, 872), (1148, 856)], .0150, 'steel dark', 'lamp wing', .008)
# below the bowls
tile([(988, 857), (1014, 843), (1030, 826), (1064, 842), (1061, 853), (1082, 861), (1112, 879), (1060, 875), (1015, 866)], .0120, 'fluted', 'lamp wing', .006, .003)
tile([(1043, 832), (1064, 842), (1062, 850), (1046, 843)], .0112, 'light', 'lamp wing', .006)
tile([(1034, 860), (1060, 858), (1082, 866), (1060, 870), (1036, 868)], .0112, 'steel', 'lamp wing', .006)
tile([(1034, 758), (1052, 768), (1055, 782), (1051, 800), (1055, 822), (1040, 816), (1033, 800)], .0125, 'alloy', 'lamp wing', .008)      # the upright between the bowls
# bright edges
bar = front.onto(smooth([(912, 730), (905, 746), (902, 765), (904, 785), (910, 805)], 30), lens, .010)
add('light', band(bar, (.008, .010, .0085), 0, .004), 'lamp line')
add('light', band(front.onto(smooth([(829, 703), (850, 707), (880, 718), (908, 732)], 24), lens, .011), (.0045, .0045), 0, .003), 'lamp line')
add('light', band(front.onto(smooth([(829, 703), (827, 720), (829, 736)], 16), lens, .011), (.003, .003), 0, .002), 'lamp line')
for line in (DIPPED, MAIN):
    loop = smooth(line, 80, True)
    loop = front.onto(np.concatenate([loop, loop[:2]]), lens, .0145)
    keep = np.array([edge.buffer(-.003).contains(Point(v)) for v in flat(loop)])
    runs = np.split(np.arange(len(loop)), np.flatnonzero(np.diff(keep.astype(int))) + 1)
    for r in runs:
        if keep[r[0]] and len(r) > 3:
            add('chrome', band(loop[r], (.0030, .0030), 0, .0030), 'lamp line')
for x, y in ((931.5, 744), (1056, 763)):
    loop = front.onto([(x + 7 * np.cos(w), y + 7 * np.sin(w)) for w in np.linspace(0, 2 * np.pi, 22)], lens, .0135)
    add('chrome', band(loop, (.0020, .0020), 0, .0015), 'lamp line')
low = front.onto(outline([(831, 735), (864, 763.5), (904, 796.5), (951, 834.5), (977, 849.5)], [(977, 849.5), (1010, 862.5), (1060, 872.5), (1120, 877.5), (1200, 881), (1277, 880)], n=40), lens, .006)
add('light', band(low, (.0022, .0026, .0030, .0026), 0, .0025), 'day light')
up = front.onto(smooth([(1282, 878), (1262, 853), (1236, 825), (1214, 806), (1190, 794)], 40), lens, .006)
add('light', band(up, (.0045, .0040, .0015), 0, .0025), 'day light')

# ---------------------------------------------------------------- grille: both halves alike
half_of = lambda px, grow=0: Polygon(flat(front.onto(dense(px, 5), lens))).buffer(0).intersection(box(0, 0, 1, 2))
whole_of = lambda px: (lambda h: h.union(Polygon(ring_of(h) * [-1, 1]).buffer(0)).buffer(.0006).buffer(-.0006))(half_of(px))
frame, mesh = whole_of(rounded(car.FRAME, 4)), whole_of(rounded(car.MESH, 3))
MANY = np.linspace(0, 1, 220, endpoint=False)
middle = np.array(mesh.centroid.coords[0])


def round_(g):
    """The outline met by rays from the middle of the grille, so that two outlines go round together."""
    out = []
    for w in MANY * 2 * np.pi:
        cut_ = LineString([middle, middle + 2 * np.array([np.cos(w), np.sin(w)])]).intersection(g.exterior)
        out.append(max((np.array(q.coords[0]) for q in getattr(cut_, 'geoms', [cut_])), key=lambda v: np.hypot(*(v - middle))))
    return np.array(out)


O, I = round_(frame), round_(mesh)
near = lambda a, b, f: a + (b - a) * f
rows = [lens.on(near(O, I, f), d) for f, d in ((0, .010), (.02, -.0010), (.10, -.0040), (.40, -.0054), (.80, -.0050), (.95, -.0030), (1, .0004), (1, .020))]
rows = np.stack([np.concatenate([r, r[:1]]) for r in rows], 1)
add('chrome', two(sheet(rows)), 'grille chrome')
add('hole', skin(ring_of(mesh.buffer(.002).intersection(box(0, 0, 1, 2))), .020, .024), 'grille floor')      # one half, to be mirrored: its picture is folded in the middle
add('black', two(sheet(np.stack([np.concatenate([(v := lens.on(near(O, I, 1.0), .018)), v[:1]]), np.concatenate([(v := lens.on(near(O, I, 1.0), .025)), v[:1]])], 1))), 'grille gap')
# fourteen upright bars; the two in the middle stop above and below the badge
AT = np.array([.0168, .0503, .0838, .1173, .1508, .1843, .2178])
TOP, FOOT = np.array([.694, .6935, .693, .692, .690, .6875, .6835]), np.array([.5545, .5555, .5555, .556, .564, .5895, .631])
deep_ = lambda y: np.interp(y, [.555, .69], [.002, .012])
for x, y1, y0 in zip(AT, TOP, FOOT):
    for a, b in (((y0, .603), (.673, y1)) if x < .02 else ((y0, y1),)):
        y = np.linspace(a, b, 2 + int((b - a) / .012))
        for side in (1, -1):
            f = lambda w, d: np.column_stack([np.full(len(y), side * (x + w)), y, nose(np.full(len(y), x), y) + deep_(y) + d])
            P = np.stack([f(-.0027, .014), f(-.0021, 0), f(.0021, 0), f(.0027, .014)], 1)
            add('black', two(sheet(P[:, :2])), 'exhaust')
            add('black', two(sheet(P[:, 2:])), 'exhaust')
            add('dash', two(sheet(P[:, 1:3])), 'exhaust')      # the bars. `exhaust` is the name of what only the driven car has as a mesh: parked cars have them in the picture on the floor of the grille, for lighten.py made them crooked
            for i, up_ in ((0, -.004), (-1, .004)):      # the ends slope back
                e = P[i][1:3]
                add('dash', two(sheet(np.stack([e, e + [0, up_, .012]], 1))), 'exhaust')


# ---------------------------------------------------------------- nets of the bumper: flat hexagons, in rows; side by side they measure .065 along the metal
def net(hole, deep, back, name, tone='dash', x0=0., wide=.065, high=.01165, y0=.2890, solid=None):
    """Cells within `hole` (x, y). x0: the middle of a cell in the row at y0."""
    X = np.linspace(-.9, .9, 601)
    s = nose(np.abs(X), np.full(len(X), .36))
    U = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(s)))])
    U -= np.interp(x0, X, U)
    x_of, H1 = lambda u: np.interp(u, U, X), .0030
    H2, cells = high - H1, []
    bx0, by0, bx1, by1 = hole.bounds
    for j in range(int((by0 - y0) / high) - 2, int((by1 - y0) / high) + 2):
        for i in range(-16, 17):
            u, y = (i + (.5 if j % 2 else 0)) * wide, y0 + j * high
            line = dense([(-wide / 2 + .0016, -H1 + .0008), (0, -H2 + .0012), (wide / 2 - .0016, -H1 + .0008), (wide / 2 - .0016, H1 - .0008), (0, H2 - .0012), (-wide / 2 + .0016, H1 - .0008)], .034) + [u, y]
            line[:, 0] = x_of(line[:, 0])
            q = Polygon(line).buffer(0).intersection(hole)
            if q.geom_type == 'Polygon' and q.area > 4e-6:
                cells.append(q)
    rest = hole.difference(unary_union(cells))
    for piece in getattr(rest, 'geoms', [rest]):
        if piece.area > 1e-6:
            a, b = fill(ring_of(piece), .014, [np.asarray(h.coords)[:-1] for h in piece.interiors])
            add(tone, (nose.on(a * np.array([1, 1]), deep), b), name)
    for q in cells:
        r = np.asarray(q.exterior.coords)
        m = r[:-1].mean(0)
        add(tone, two(sheet(np.stack([nose.on(r, deep), nose.on(m + (r - m) * [.97, .86], back)], 1))), name)


INTAKE = half_of(rounded(car.INTAKE, 5)).buffer(-.0005)
net(INTAKE, .032, .045, 'intake net')
FOG = Polygon(flat(front.onto(dense(rounded(car.FOG, 3), 5), lens))).buffer(0)
LAMP_AT, LAMP_R = np.array([.612, .389]), .0540
net(FOG.difference(Point(LAMP_AT).buffer(LAMP_R - .002, 32)), .011, .022, 'intake net', x0=.689 - .0085, y0=.3320)
# fog lamp: a dish in the net, a tube, the lamp deep in it
s0 = float(nose(LAMP_AT[0] + .0345, LAMP_AT[1]))      # the lamp looks ahead, the metal to the side: at its outer edge the pane is all but flush
turn_ = np.linspace(0, 2 * np.pi, 41)
ring = lambda r, s: np.column_stack([LAMP_AT[0] + r * np.cos(turn_), LAMP_AT[1] + r * np.sin(turn_), np.broadcast_to(s, 41)])
outer = ring(LAMP_R, 0)
outer[:, 2] = nose(outer[:, 0], outer[:, 1])
lip = ring(.0385, 0)
lip[:, 2] = nose(lip[:, 0], lip[:, 1]) + .010
mid = (outer + lip) / 2 + [0, 0, .001]
add('dash', two(sheet(np.stack([outer + [0, 0, .022], outer + [0, 0, .006], outer * [1, 1, 1] + [0, 0, .0045], mid, lip], 1))), 'fog lamp')
add('gloss', two(sheet(np.stack([lip, lip * [1, 1, 0] + [0, 0, s0 + .022]], 1))), 'fog lamp')
p, t = fill(ring(.0345, 0)[:-1, :2], .006)
r = np.hypot(*(p - LAMP_AT).T) / .0345
add('clear', (np.column_stack([p, s0 + .004 + .004 * r ** 2]), t), 'fog lamp')
p, t = fill(ring(.0345, 0)[:-1, :2], .0036)
r = np.hypot(*(p - LAMP_AT).T) / .0345
add('mirror', (np.column_stack([p, s0 + .024 - .014 * r ** 2 - .006 * np.abs(np.sin((p[:, 0] - LAMP_AT[0]) * 190)) * (p[:, 1] < LAMP_AT[1] + .004)]), t), 'fog lamp')
p, t = fill(ring(.0375, 0)[:-1:3, :2], .05)
add('mirror', (np.column_stack([p, np.full(len(p), s0 + .025)]), t), 'fog lamp')
ring_ = ring(.0350, s0 + .006)
add('chrome', two(sheet(np.stack([ring_, (ring_ - [*LAMP_AT, 0]) * [.95, .95, 1] + [*LAMP_AT, -.0015]], 1))), 'fog lamp')
