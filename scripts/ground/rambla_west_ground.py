"""The ground of the Rambla Nova west of the pilot stretch: s -350 (by the Castellers) to -3 on the axis of rambla_ground.py.

Read off the top views of both roadways, each on its own height; the round place with its islands and markings from the orthophoto too.
Guessed: tree heights and kinds, the pavement south of s -84 to -48 beyond t 12, markings under parked cars. Not built: the fountain of the
round place; the two car ramps and the stairs to the car park are walls round a floor at street level.
Writes public/city/ground/rambla_west.json. Run rambla_ground.py and yards_ground.py first.
"""
import json
import math

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, bed_line, cleared, houses, laid_at, polygons, rings, smooth

AXIS = Street((-270, 28), (-103, 139))
rect, poly = AXIS.rect, AXIS.poly
PAVE, WALK, LAWN, COPING, QUARTER = .14, .12, .31, .39, math.pi / 2
S0, S1 = -350, -3
outline_of = lambda name: unary_union([Polygon(p[0], p[1:]) for p in json.load(open(laid_at(name)))['outline']])
yards = outline_of('yards')

# ---------------------------------------------------------------- the open space between the houses
reach = unary_union([rect(S0, -36.5, S1, 12), rect(-341, -46, -328, -36), rect(-224, -46, -160, -36), rect(-86, -46, -48, -36), rect(-52, -40, S1, -36), rect(-86, 11, -48, 24), rect(-236, 11, -194, 19)])
free = reach.difference(unary_union([houses(), yards]))
free = max(polygons(free), key=lambda p: p.area)
outline = max(polygons(free.buffer(.7, join_style='mitre').intersection(reach).difference(yards.buffer(-.02)).buffer(0)), key=lambda p: p.area)
plan = Plan(outline)
# Cajal and Colom Nord meet t=19 from s=-232.88 to the east chamfer.
ends = [AXIS.end(-334.5, -46, 0, 1, 7), AXIS.end(-211, -46, 0, 1, 14),
        AXIS.end(-234.94, 19, 0, -1, 2.06), AXIS.end(-67, 24, 0, -1, 20)]

side = unary_union([
    poly([(S0 - 2, -29.7)] + smooth([(-346.5, -29.7), (-343, -30.3), (-340.8, -31.9), (-339.6, -33.6), (-339, -36), (-339, -38)]) + [(-339, -50), (S0 - 2, -50)]),
    poly([(-330.2, -50)] + smooth([(-330.2, -38), (-330.1, -36.5), (-329.2, -34), (-327.5, -31.8), (-325, -30.4), (-322.5, -29.8), (-320, -29.8)])
         + smooth([(-220, -29.8), (-216, -30), (-213.5, -30.8), (-211.5, -32.3), (-210.2, -34.5), (-209.8, -37), (-209.7, -39)]) + [(-209.7, -50)]),
    poly([(-202.7, -50)] + smooth([(-202.7, -39), (-202.6, -37), (-201.8, -35), (-200.5, -33.5), (-198, -32.2), (-195, -31.5), (-192, -31.6), (-189.8, -32.3), (-188.2, -33.7), (-186.5, -36), (-184.5, -39)]) + [(-177.8, -50)]),
    poly([(-171.8, -50)] + smooth([(-171.8, -39), (-171.6, -37.5), (-171.1, -35), (-169.8, -32.6), (-168, -30.6), (-165.5, -29), (-162.5, -28.5), (-160, -28.4)])
         + smooth([(-82, -28.4), (-78, -28.9), (-75, -30.2), (-73.2, -32.3), (-72.4, -34), (-71.4, -37), (-71.2, -39)]) + [(-71.2, -50)]),
    poly([(-63.2, -50)] + smooth([(-63.2, -39), (-63, -37), (-62.8, -34.5), (-61.5, -32.3), (-59, -30), (-57, -29), (-54, -28.5), (-50, -28.45)]) + [(0, -28.45), (0, -50)]),
    poly([(S0 - 2, 5.3)] + smooth([(-236, 5.3), (-231, 5.6), (-228.5, 6.4), (-226.5, 8), (-225.3, 10), (-225, 12), (-225.5, 15), (-226.5, 19)]) + [(-228, 24), (S0 - 2, 24)]),
    poly([(-203.6, 24)] + smooth([(-203.6, 15), (-203.4, 12.5), (-202.3, 10.3), (-200, 8), (-197, 6), (-194, 4.4), (-191, 3.7), (-186, 3.6), (-180, 3.7)]) + [(0, 3.7), (0, 28), (-203.6, 28)])]).intersection(outline)

# ---------------------------------------------------------------- the promenade in three parts, the islands
west = poly([(S0 - 2, -5.4), (-350, -8), (-344.6, -15), (-340, -22), (-339.2, -23.1), (-338, -23.8), (-255, -23.8), (-253.9, -23.4), (-253.4, -22.7), (-254.2, -21.7), (-254.4, -21.6), (-254.4, -17.8)]
            + smooth([(-254.2, -17.8), (-252, -17.9), (-249, -18.4), (-246.5, -19.5), (-244.5, -21.3), (-242.5, -23.2), (-240.8, -23.9), (-237.5, -24), (-234, -23.7), (-231, -22.6), (-228.5, -20.6), (-226.5, -17.5), (-225.4, -14),
                      (-225.2, -11), (-225.8, -8), (-227.8, -5), (-230.5, -2.8), (-233.5, -1.6), (-237, -1.05), (-240, -1)])
            + smooth([(-277, -1), (-278.6, -1.2), (-280.2, -2.4), (-282.5, -4.5), (-285, -6.1), (-288.4, -7.2)]) + [(-288.4, -8.4), (-288.5, -8.4), (-288.5, -4), (-288.2, -3.4), (-287.9, -2.2), (-288.3, -1.3), (-289.3, -1), (S0 - 2, -1)])
soft = lambda p, r: p.buffer(-r).buffer(r, quad_segs=5)
middle = soft(poly([(-179, -22.4), (-78, -22.4), (-78, -2.45), (-179, -2.45), (-180.6, -2.7), (-181, -3.9), (-180.5, -6), (-179.5, -8.5), (-179.2, -12), (-179.3, -21.2)]).intersection(rect(-182, -23, -81.7, -2)), .5)
middle = middle.intersection(unary_union([rect(-182, -23, -90, -2), soft(rect(-100, -22.4, -81.7, -2.45), 1.5)]))
heroes = soft(rect(-74.7, -22.45, -57, -2.6), 1.6)
east = soft(rect(-50, -22.35, 5, -2.42), 1.5)
wedge = soft(poly([(-224.3, -22.7), (-223.2, -23.7), (-218.8, -23.7), (-217.5, -22.5), (-217.9, -20.5), (-219.2, -16), (-219.4, -10), (-220.2, -6), (-221.2, -2), (-222.3, -.9), (-223.8, -1), (-224.2, -2.6), (-221.2, -8.5), (-221, -13), (-222, -17.5)]), .35)
CENTRE, disc = (-199.7, -12.4), lambda r: AXIS.shape(Point(CENTRE).buffer(r, quad_segs=16))
prom = unary_union([west, middle, heroes, east, wedge, disc(10.9)]).intersection(outline)
road = outline.difference(side).difference(prom)

plan.lay('road', road, 0, AXIS)
plan.lay('gutter', road.intersection(side.buffer(.2)), 0, AXIS)
for q in ((-36.1, -25.75, -34.4, -24.9), (-81, -25, -79.6, -24.2), (-349, -27.1, -345.6, -26.1), (-81.3, -2.2, -80.4, -1.3)):
    plan.lay('patch', rect(*q).intersection(road), 0, AXIS)
plan.lay('slab', side, PAVE, AXIS)
plan.lay('border', side.intersection(road.buffer(.8)), PAVE, AXIS)
plan.lay('slate', unary_union([rect(-86, 8.7, -50, 9.1), rect(-69.8, 4.5, -69.5, 8.7), rect(-65.9, 4.5, -65.6, 8.7)]).intersection(side), PAVE, AXIS)
for b in ((-89.6, -34.6, -88.6, -30.4), (-44.6, -33.4, -43.4, -31.7), (-162.7, -33.6, -161.7, -29.9), (-324, -34, -321, -33.2), (-190.2, -37.4, -188.6, -36.2), (-75.6, -38, -74.4, -33.4)):
    plan.lay('grid', rect(*b).intersection(side.difference(road.buffer(.8))), PAVE, AXIS, b[:2])
plan.lay('octo', prom, WALK, AXIS, (306.65, -20.2))
plan.lay('promenade', east & outline, WALK, AXIS)
plan.lay('grooved', unary_union([rect(-49.9, -22.35, 0, -17.75), rect(-49.9, -7.95, 0, -2.42)]).intersection(east), WALK, AXIS)

# ---------------------------------------------------------------- beds, each within its coping
def green(kind, shape, top=LAWN, flat=False):
    """A bed given in the street's metres; where it runs on beyond our edge its coping stays open."""
    inner = shape.buffer(-.25)
    plan.lay(kind, AXIS.shape(inner), top, AXIS)
    plan.pieces.append(('void', AXIS.shape(shape.difference(inner)), 0, (0, 0), 0))
    for line in bed_line(shape, box(S0, -60, S1, 40)):
        plan.kerbs.append({'k': 'coping', 'h': round(top + COPING - LAWN, 3), 'w': .3, 'p': [[round(float(v), 3) for v in AXIS.at(*c)] for c in line.coords], **({'flat': 1} if flat else {})})
bed = lambda s0, s1, t0, t1: box(s0, t0, s1, t1).buffer(-.12).buffer(.12, quad_segs=3)
BEDS_N = [(-334.2, -325.2, -23.35, -19.2), (-320.2, -315.3, -23.35, -21.6), (-315, -292, -23.35, -19.2), (-291.8, -254.6, -23.35, -21.75), (-160.2, -91.2, -21.95, -18.3), (-41.4, 3, -21.93, -18.42)]
BEDS_S = [(-346.7, -328.5, -6.4, -1.75), (-328.2, -288.9, -3.9, -1.75), (-278.4, -248.4, -6.2, -1.75), (-248.2, -241.9, -4.1, -1.75), (-173.8, -91, -6.6, -2.87), (-40.9, -29.6, -7, -2.84), (-24.5, 3, -7, -2.84)]
for b in BEDS_N + BEDS_S:
    green('lawn', bed(*b))
for b in ((-173.6, -165.8, -21.95, -18.2), (-85.1, -82.4, -6.6, -2.9), (-49.2, -46.4, -21.9, -19), (-49.4, -46.3, -7.2, -2.9)):
    green('ivy', bed(*b), .36)
green('ivy', Polygon([(-236.2, -23.3), (-234, -23.15), (-231.6, -22.2), (-229.9, -21), (-236.2, -21)]).buffer(0), .36)
green('ivy', Polygon([(-236, -3.85), (-229.9, -3.85), (-231.4, -2.95), (-233.6, -2.15), (-236, -1.75)]).buffer(0), .36)
for s0, s1, t0, t1 in ((-338.2, -334.9, -22.2, -19),):
    plan.lay('concrete', rect(s0, t0, s1, t1), WALK, AXIS)
    plan.lay('drain', rect(s0 + .3, t0 + .3, s1 - .3, t1 - .3), WALK, AXIS, ((s0 + s1) / 2, (t0 + t1) / 2))
# ramps for cars, open towards +s, and the stairs down to the car park
for s0, s1, t0, t1, kind in ((-291.7, -254.4, -21.6, -17.8, 'patch'), (-328.1, -288.5, -8.4, -4, 'patch'), (-320, -315.4, -21.4, -17.6, 'concrete'), (-248.2, -241.9, -7.7, -4.2, 'concrete'), (-177.9, -173.9, -21.7, -18, 'concrete')):
    plan.lay(kind, rect(s0, t0, s1, t1), .0 if kind == 'patch' else WALK, AXIS)
    plan.kerb('bench', AXIS, [(s1 - .02, t0), (s0, t0), (s0, t1), (s1 - .02, t1)][::-1], 1.0, .28)

# ---------------------------------------------------------------- the round place: small grey bricks in a ring, grass, the basin
def fan(kind, r0, r1, h, n=40):
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        at = lambda r, w: (CENTRE[0] + r * math.cos(w), CENTRE[1] + r * math.sin(w))
        plan.lay(kind, poly([at(r0, a), at(r1, a), at(r1 / math.cos((b - a) / 2), (a + b) / 2), at(r1, b), at(r0, b), at(r0 * math.cos((b - a) / 2), (a + b) / 2)]).intersection(disc(10.9)), h, AXIS, at(r0, (a + b) / 2), (a + b) / 2 + QUARTER)
fan('brick', 8.2, 11, WALK)
green('lawn', Point(CENTRE).buffer(8.4, quad_segs=14), .3, True)
plan.lay('concrete', disc(6.3), .3, AXIS)
plan.lay('plate', disc(5.6), .32, AXIS)

# ---------------------------------------------------------------- dropped kerbs
dips = []
def dip(s, t, ds, dt, half, deep, to=.025):
    dips.append([round(float(v), 4) for v in (*AXIS.at(s, t), *(AXIS.d * ds + AXIS.n * dt))] + [half, deep, to])
for s, n, w, c, half in ((-322.8, -29.8, -23.8, 0, 1.9), (-238.9, -29.8, -24, 0, 1.6), (-162.4, -28.4, -22.4, 0, 1.9), (-88.4, -28.4, -22.4, 0, 2.3), (-43.8, -28.45, -22.35, 0, 2.3)):
    dip(s, n, 0, -1, half, 1.5)
    dip(s, w, 0, 1, half - .2, 1.6)
for s, w, p, half in ((-239.2, -1, 5.3, 1.7), (-176.8, -2.45, 3.7, 1.7), (-87.4, -2.45, 3.7, 2.2), (-43.6, -2.42, 3.7, 2.3)):
    dip(s, w, 0, -1, half - .2, 1.6)
    dip(s, p, 0, 1, half, 1.5)
for s, d in ((-81.7, -1), (-74.7, 1), (-57, -1), (-50, 1)):
    dip(s, -13.1, d, 0, 2.5, 1.4)
for s, t, d in ((-188.8, -12.3, -1), (-179.2, -12.3, 1), (-210.6, -12.3, 1), (-219.4, -12.3, -1), (-339, -35.2, -1), (-330.1, -35.2, 1), (-71.5, -35.3, -1), (-62.9, -35.3, 1)):
    dip(s, t, d, 0, 2, 1.3)

# ---------------------------------------------------------------- markings
m = Marks()
m.zebra(-46.3, -41.2, -27.2, 5, 1.06); m.line('white', -39.5, -28.1, -39.5, -22.7, .42)
m.zebra(-46, -41.1, -1.95, 6, 1.03); m.line('white', -46.7, -2.1, -46.7, 3.2, .4)
m.zebra(-90.9, -86.1, -27.4, 5, 1.1); m.line('white', -84.7, -28.1, -84.7, -22.7, .42)
m.zebra(-89.7, -85, -1.8, 5, 1.1)
m.bars([-80.6 + k * .98 for k in range(6)], -15.7, -10.6); m.line('white', -81.4, -16.9, -75, -16.9, .35)
m.bars([-56.1 + k * .98 for k in range(7)], -15.2, -10.4); m.line('white', -56.8, -9.3, -50.2, -9.3, .4)
m.bars([-71 + k * 1.3 for k in range(7)], -37.8, -32.6)
m.bars([-338.2 + k * 1.03 for k in range(9)], -37.2, -32.6); m.line('white', -340.6, -31.4, -328.6, -31.4, .4)
m.bars([-224, -222.9, -221.8], -14.1, -11.2, .5); m.line('white', -224.8, -10.5, -221.1, -10.5, .35)
for s, t0, t1 in ((-164.5, -27.3, -22.9), (-160.3, -27.3, -22.9), (-324.9, -28.8, -24.6), (-320.8, -28.8, -24.6), (-240.6, -28.8, -24.6), (-237.1, -28.8, -24.6), (-178.4, -1.7, 2.7), (-175, -1.7, 2.7), (-347.3, -.3, 4.4), (-240.9, .3, 4.7), (-237.3, .3, 4.7)):
    m.dots(s, t0, s, t1, 1.1)
for t, s0, s1 in ((-37.5, -184.8, -172.4), (-33.8, -187.6, -171.6), (-39, -209, -203.2), (-35.6, -209, -203.2), (-14.3, -187.8, -179.8), (-10.3, -187.8, -179.8), (-14.3, -218.5, -211), (-10.2, -218.6, -211)):
    m.dots(s0, t, s1, t, 1.05)
for q in ((-159, -28.1, -159, -22.7, .4), (-159.4, -28.1, -159.4, -22.7, .1), (-319.9, -29.4, -319.9, -24.2, .4), (-235.7, -29.4, -235.7, -24.3, .4), (-180, -1.7, -180, 3.2, .4), (-242.5, -.6, -242.5, 4.9, .4), (-187.6, -31.9, -172.6, -31.9, .45),
          (-190.8, -21.6, -179.6, -21.6, .4), (-188.2, -9.3, -179.9, -9.3, .4), (-218.6, -15.3, -210.8, -15.3, .4), (-219.8, -4.7, -216.9, -4.7, .4)):
    m.line('white', *q)
m.line('white', -211.8, -1.9, -204, -1.9, .4, .95, .45)
m.line('white', -172, -25.2, -150, -25.2, .1); m.line('white', -148, -25.2, -91.5, -25.2, .1, 1.9, 2.6)
m.line('white', -345, 2.2, -243.5, 2.2, .1, 2.5, 2.5)
m.line('white', -79, 1.7, -69.8, 1.7, .12, .9, .6); m.line('white', -65.6, 1.7, -53.6, 1.7, .12, .9, .6)
m.text('white', 'MOTOS', -64.8, 2.85, .5, .8, 2.35)
for q in ((-28, -24.4, 180, 5.4), (-150, -26.6, 180), (-150, -23.7, 180), (-92.2, -26.85, 180), (-92.2, -23.7, 180), (-229.5, -26.2, 180), (-260, -25.4, 180), (-284, -25.4, 180), (-307.6, -25.4, 180),
          (-26, -.95, 0), (-169.4, .15, 0), (-325.6, .65, 0), (-301.6, .7, 0), (-277, .7, 0), (-275.8, 3.8, 0, 3), (-254.6, .6, 0, 5.2), (-252.4, 3.8, 0, 3),
          (-183.7, -16.2, -90, 4), (-180.7, -16.2, -90, 4), (-217, -20.4, 90, 4), (-218.1, -9.4, 90, 4)):
    m.arrow(*q)
m.limit(-105, -26.7, 180); m.limit(-105, -23.9, 180); m.limit(-342.8, .45, 0)
for tri in ([(-213.2, -9.8), (-212, -1.9), (-209.6, -1.9)], [(-186.8, -21.2), (-185.2, -21.2), (-185, -15)]):
    m.line('white', *tri[0], *tri[1], .2); m.line('white', *tri[1], *tri[2], .2); m.line('white', *tri[2], *tri[0], .2)
m.zigzag('yellow', -39, -3.2, 2.98, -27.15, -28.05)
for s in (-37, -25.8, -16.8, -8.4, -2.9 - 1.6):
    m.text('yellow', 'EMT', s - .3, -26.75, .3, .62, .36, 0, .06)
m.zigzag('yellow', -28.5, -12, 2.7, 1.9, 3.2)
m.zigzag('yellow', -174, -112.4, 1.54, 1.1, 3.2); m.line('yellow', -174, 3.35, -112.4, 3.35, .1); m.zigzag('yellow', -106, -93.4, 2.1, 1.7, 3.2)
m.zigzag('yellow', -264.4, -241.3, 1.93, -29.3, -28); m.line('yellow', -264.4, -27.75, -241.3, -27.75, .14, 1.1, .5)
m.line('yellow', -264, -29.52, -222, -29.52, .09); m.line('yellow', -346.8, -.72, -289.5, -.72, .09); m.line('yellow', -276.5, -.72, -240, -.72, .09); m.line('yellow', -287, -.72, -279.5, -.72, .09, 1.4, 1.4)
m.line('yellow', -337, -24.08, -256, -24.08, .09)
m.line('yellow', -84.9, 1.72, -79, 1.72, .22, 1.1, .5); m.line('yellow', -53.5, 1.72, -47.4, 1.72, .22, 1.1, .5)
for q in ((-69.6, 1.75, -69.6, 3.4), (-65.95, 1.75, -65.95, 3.4), (-69.6, 1.75, -65.95, 1.75), (-69.6, 3.4, -65.95, 3.4)):
    m.line('yellow', *q, .12)
for k in range(3):
    a, b = -69.6 + k * 1.217, -69.6 + (k + 1) * 1.217
    m.line('yellow', a, 1.75, b, 3.4, .1); m.line('yellow', a, 3.4, b, 1.75, .1)
for shape in (box(-69.55, 1.8, -66, 3.38), box(-84.8, 1.9, -79.2, 3.4)):
    m.add('blue', shape)
m.lay(plan, AXIS, road, ('white', 'yellow', 'blue'))
for part in (heroes, middle, wedge):       # a yellow line along the islands' kerbs
    plan.lay('yellow', part.buffer(.24).difference(part.buffer(.14)).intersection(road).intersection(rect(-226, -30, -48, -1.6)).difference(rect(-160, -30, -84, 0)), 0, AXIS)

# ---------------------------------------------------------------- iron
plan.iron('drain', AXIS, [(-5.1, -22.7, .95, .42), (-47.2, -22.8, .95, .42), (-114.2, -22.7, .95, .42), (-145.2, -22.7, .95, .42), (-83.7, -22.7, .95, .42), (-197.3, -23.8, .75, .8), (-164.5, -23.1, .85, .75), (-302.7, -.75, .75, .5), (-326.2, -.75, .75, .5), (-277.2, -.8, .75, .4),
                          (-251.9, -.75, .75, .45), (-256.3, -29.5, .75, .4), (-251.4, -22.7, 3, 3.6), (-287.3, -3.6, .32, 4.4), (-249.6, -22, .42, 5.4), (-215, -2.6, 5.8, 2.6), (-81, -4.4, .42, 1), (-56.8, -7.1, .42, 2), (-174.3, -25.5, 1.2, .5)]
          + [(s, 3.55, .7, .16) for s in (-164, -83.8, -47.4, -7.9)] + [(s, -28.22, .7, .16) for s in (-124, -31.4, -9.7, -47.3)] + [(s, 5.12, .75, .2) for s in (-251.9, -302.4, -326.2)], 0)
plan.iron('lid', AXIS, [(-163.9, -25.2, .36), (-193.1, -29.9, .42), (-177.4, -27.8, .38), (-306.9, -26.9, .38), (-327.9, -29.4, .36), (-256.5, -27, .4), (-240.6, -27, .38), (-205.2, 7.2, .36), (-240.7, 2.1, .34), (-199.6, -32.6, .36)], 0)
plan.iron('lid', AXIS, [(-222.4, -3.8, .42)], WALK)
plan.iron('cover', AXIS, [(-196.8, -33, 1.7, .9), (-76.5, -33, 1.4, 1.1), (-53, -36.3, .95, 1.1), (-56.2, -30.2, .65), (-59.9, -32.3, .55), (-119, -29.3, .8, .9), (-99.4, -30.7, .4), (-32.4, -30.4, .6), (-33.6, -32.5, .5), (-109.2, -33.7, .4), (-212, -36.6, .8, 1.5), (-211.9, -38, .55),
                          (-164.8, -30.8, .6), (-167.5, -30.8, .42), (-170.7, -35.5, .4, .7), (-132.4, -30.9, .42), (-137.2, -32.9, .4), (-256.8, -30.7, .4), (-346, -30.7, .55), (-340.6, -33.5, .6), (-179.7, 5, .55), (-193.3, 7.3, .55), (-199, 8.7, .55), (-196, 9.9, .55), (-174.5, 7.4, .6),
                          (-83.8, 5, .7, .6), (-83.7, 4.3, .5), (-77.8, 4.9, 1, .8), (-64, 11.2, .55), (-167.6, 4.9, .6), (-150, 8.6, .4), (-292.4, 10.2, .4), (-275.9, 7.6, .35), (-59.8, 10.6, .4)], PAVE)
plan.iron('hatch', AXIS, [(-168.5, 5.2, 1.2, .9)], PAVE)
plan.iron('cover', AXIS, [(-65.3, -20.4, .5), (-162, -13, .55), (-161.1, -13, 1.1, .75), (-164.2, -15.9, .8), (-144.8, -14.9, .55), (-247.6, -16.8, .6), (-226.6, -15.1, .4), (-220, -15.1, .55), (-329.8, -16.8, .4), (-8.4, -7, .5, .6), (-9, -18.5, .4)], WALK)

# ---------------------------------------------------------------- tree pits and trees: feet read off (0.3 m), heights and kinds by their neighbours in the pilot
PITS_N = [-150.7, -145.7, -140.3, -135.4, -130, -124.4, -117.6, -111.1, -105.1, -99.9, -94.7, -84.6, -49.6, -37.3, -31.8, -26, -20.6, -15.1, -9.3, -3.7]
PITS_S = [-170.7, -165.8, -161, -151, -141, -125, -117.9, -111, -99.5, -94.3, -49.5]
pits = [(s, -28.98) for s in PITS_N] + [(s, 4.24) for s in PITS_S]
for s, t in pits:
    plan.lay('pit', rect(s - .28, t - .24, s + .28, t + .24), PAVE - .07, AXIS, (s, t))
near = lambda s, a: .5 + .5 * math.sin(s * 12.9898 + a * 78.233)
def tree(k, s, t, h, low, w):
    return {'k': k, 'at': [round(float(v), 3) for v in AXIS.at(s, t)], 'h': round(h, 1), 'low': low, 'w': round(w, 1), 'full': 1, 'lean': [0, 0]}
trees = [tree('orange', s, t, 3.4 + 1.6 * near(s, t), 2.3, 1.7 + 1.5 * near(t, s)) for s, t in pits if s < -13 and s != -111]
TALL = [(s, -20.7) for s in (-333.4, -327.2, -311.9, -306.4, -300.7, -295.6)] + [(s, -22.55) for s in (-317.8, -284, -278.3, -272.9, -267.1, -261, -255.6)]
TALL += [(s, -3.9) for s in (-345, -340.2, -335.7, -331.1, -277.2, -271.5, -265.9, -260.2, -250)] + [(s, -2.85) for s in (-326.4, -320.8, -316.3, -311.2, -306.2, -301.1, -296.3, -291)]
TALL += [(s, -20.3) for s in (-155.4, -148.9, -143.1, -139.2, -133.8, -128.5, -123.3, -118.2, -112.9, -107.6, -102.8, -97.3, -92.5)] + [(s, -4.3) for s in (-170.7, -157.3, -149.8, -144.8, -127.9, -123.1, -118, -113, -108, -103, -97.2, -92.5)]
TALL += [(s, -20.7) for s in (-40.3, -35, -28.7, -23.1, -18.3)] + [(s, -4.2) for s in (-24.1, -18.2)]
trees += [tree('tipuana', s, t, 10.6 + 1.6 * near(s, t), 3.8, 6 + 1.2 * near(t, s)) for s, t in TALL]

plan.edges(side, road, 'granite', PAVE, .27)
plan.edges(prom, road, 'lime', WALK, .28)
# Ixart reads this outline. Keep its surveyed cut between the two corners:
# the rectangular buffer alone misses the west chamfer and clips the east one.
ixart = [[-292.599, -38.773], [-293.107, -39.111], [-292.947, -39.137], [-292.703, -39.203],
         [-293.413, -42.151], [-294.126, -42.586], [-293.845, -43.035], [-293.861, -43.046],
         [-293.607, -43.453], [-307.955, -52.991], [-308.132, -52.709], [-308.233, -52.599],
         [-308.25, -52.61], [-309.018, -51.768], [-311.356, -51.241], [-311.357, -51.241]]
mask = cleared(unary_union([outline.buffer(.02), rect(S1 - .1, -42, S1 + 2, 11.5), yards]), ends)
clear = [rings(p) for p in polygons(mask)]
east, west = [-290.332, -29.358], [-319.28, -49.454]
edge = next(p[0] for p in clear if east in p[0])
start = edge.index(east) + 1
edge[start:edge.index(west, start)] = ixart
plan.write('public/city/ground/rambla_west.json', AXIS, ends, clear=clear, dips=dips, pits=[[round(float(v), 3) for v in AXIS.at(*p)] for p in pits], trees=trees, rows=[-350, -13, -31, 6],
           slopes=[[*[round(float(v), 4) for v in (*AXIS.at(0, -22.35), *AXIS.n)], 3.95, .15], [*[round(float(v), 4) for v in (*AXIS.at(0, -2.42), *-AXIS.n)], 4.6, .15]])
