"""The ground on both sides of the narrow houses between Carrer dels Ferrers and the foot of Carrer Major, and the west end of Ferrers.

usage: python3 scripts/ground/ferrers_ground.py      after street_levels.py, part_alta_ground.py, font_ground.py and nau_ground.py, from whose edges it goes on
Writes public/city/ferrers.json (paving, and in `site` the steps, walls and rails that src/landmarks/ferrers.js builds) and public/city/ferrers.bin.
Ferrers lies 4 to 6 m over the street below, one house away: the terrain of 4 m cannot hold both. ferrers.bin has the heights of the cells between them every
25 cm (centimetres, rows from the north); the game takes them for everything but the houses, which stand where they were measured, and views.World(real=True) too.
Heights: planes through the ground of the ICGC LiDAR v3 (CC BY 4.0), 1 to 5 cm sure; edges of kerbs, steps and walls from the panoramas laid on that ground, 0.1 to 0.2 m.
Guessed: the four lowest steps of the fan and the two highest by the shop (too few points), how Ferrers comes down to the terrace behind the last house (a slope),
the panels of pebbles where the car stood, the tree in the garden at the west end (its kind), places of the tables (terrace seen from two panoramas).
"""
import json
import math

import numpy as np
from shapely import contains_xy, set_precision
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import sys
sys.path.insert(0, 'scripts/panos')
import views
from circus_ground import DUG
from ground_plan import Plan, Street, houses, polygons, rings

TOP, LOW, QUARTER = .15, .04, math.pi / 2
W, DOM, LANE = Street((12, -183.5), (45, -162.9)), Street((12.5, -129), (106, -90)), Street((151.5, -69.6), (170, -58))
STEPS, FER_E, FOOT, UP = Street((121.4, -88.6), (146, -77.5)), Street((98.7, -126.1), (157, -85.5)), Street((143.5, -63.1), (101.4, 11.3)), Street((169.5, -74), (189.7, -101.7))
ring = lambda name: unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(open(f'public/city/{name}.json'))['outline']])
old = unary_union([ring(n) for n in ('part_alta', 'font', 'nau')])
built = houses()

# ---------------------------------------------------------------- lines: kerbs of the road, risers, walls
NORTH = [(141.4, -63.1), (143, -67.3), (143.9, -69.3), (144.65, -71.5), (145.1, -72.8), (145.9, -74.25), (147, -75.35), (148.3, -76.2), (149.4, -76.75), (150.5, -77), (152, -77.1), (154, -77.15), (157.1, -77.1), (158.4, -76.8), (160.4, -76.6), (162.4, -76.5), (166.3, -76.5),
         (168.3, -76.75), (170.1, -77.1), (171.6, -77.3), (172.87, -77.65)]
SOUTH = [(145.1, -61), (147.7, -68.4), (148.5, -70), (149.2, -71.1), (149.9, -71.8), (150.9, -72.6), (152.2, -73.05), (154, -73.15), (156.2, -73), (158.4, -72.5), (160.4, -71.7), (162.4, -70.85), (164.1, -69.85), (165.7, -68.85), (167, -68.3), (168.3, -68.2), (169.6, -68.5),
         (170.9, -69.5), (172.3, -71.5), (173.8, -73.7), (175.4, -75.8)]
WALL = [(152.1, -70.75), (155, -71), (159, -70), (162, -68.35), (166, -66), (169.4, -63.7)]        # holds the steps over the lane
TERRACE = [(163.4, -79.3), (170.6, -79.75)]                                                          # the painted wall under the terrace
RAMP = [(123, -91.8), (125.5, -90), (128.2, -88), (130.8, -86), (134.3, -83.5)]                      # between the ramp by the houses and the broad steps
BACKS = [(129.6, -101.9), (134.4, -98.5), (139, -95.4), (143.1, -92.5), (146.4, -90.2), (150.8, -87.1), (154.9, -84.3), (157.3, -82.6), (159.1, -83.1), (162.5, -83), (164.7, -82), (163.4, -79.3)]
# risers from the houses to the kerb, and what lies between each and the next: height at x, z and its slope
NORTH_STEPS = [((147, -80.2), (148.4, -76.1)), ((149.75, -80.1), (150.05, -77)), *[((x, -80), (x, -76.4)) for x in (155.85, 156.4, 159.1, 159.7, 162.45, 163, 165.85, 166.35, 167.75, 169.2)], ((170.2, -80), (170.5, -76.9))]
NORTH_LEVELS = [(148.82, -78.15, 51.17, .064, -.035), (152.93, -78.15, 51.8, .118, -.036), (156.1, -78, 52.35, .03, -.02), (157.84, -78.04, 52.57, .057, -.025), (159.4, -78, 52.8, .03, -.02), (161.2, -77.74, 53.1, .057, -.031), (162.7, -77.8, 53.33, .03, -.03), (164.47, -77.64, 53.63, .08, -.046),
                (166.1, -77.8, 53.93, .03, -.03), (167.12, -77.89, 54.18, .025, -.024), (168.47, -77.6, 54.43, .03, -.02), (169.64, -77.93, 54.69, .022, -.015)]
SOUTH_STEPS = [((151.75, -70.9), (150.2, -72)), ((151.95, -70.9), (150.9, -72.6)), ((152.25, -70.9), (151.6, -72.9)), ((152.7, -70.95), (152.5, -73.1)), ((153.3, -71), (153.5, -73.15)), ((154.9, -71), (154.75, -73.1)), ((157.2, -70.6), (157.4, -72.7)), ((159, -70), (159.7, -72)),
               ((160.6, -69.1), (161.6, -71.2)), ((162.2, -68.2), (163.4, -70.3)), ((163.8, -67.3), (165, -69.3)), ((165.5, -66.3), (166.9, -68.3))]
SOUTH_LEVELS = [(151, -71.9, 50.72, 0, 0), (151.6, -72, 50.88, 0, 0), (152.2, -72, 51.06, 0, 0), (153, -72.1, 51.27, 0, 0), (154.08, -72.39, 51.59, .02, 0), (155.9, -72.25, 52.03, .05, .02), (158.34, -71.78, 52.44, .046, .015), (160.38, -71.08, 52.82, .015, .01), (162.27, -70.46, 53.18, .008, .004),
                (163.7, -68.8, 53.54, .02, .01), (165.3, -67.8, 53.9, .02, .01)]
WEST_STEPS = [((x + .34, z - .49), (x - 4.6, z + 6.6)) for x, z in ((125.5, -88.1), (126.6, -87.4), (127.5, -86.7), (128.6, -86), (129.6, -85.4), (130.8, -84.5), (132, -84), (133, -83.4), (134.2, -82.8))]
WEST_LEVELS = [(125.24, -86.68, 48.49, .03, .02), (126.37, -86.04, 48.6, .03, .02), (127.38, -85.42, 48.71, .03, .02), (128.39, -84.68, 48.82, .011, .001), (129.52, -83.95, 48.94, .02, .01), (130.94, -83.62, 49.08, .019, .002), (132.04, -83.15, 49.18, .02, .015), (133.08, -82.43, 49.3, .033, .03)]

def long(a, b, by=.8):
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.hypot(*(b - a)) * by
    return [tuple(a - d), tuple(b + d)]
def treads(risers, levels, room):
    """The pieces between risers: ring, plane, and the line of the riser at its foot."""
    out = []
    for (a, b), (c, d), level in zip(risers, risers[1:], levels):
        A, B = long(a, b), long(c, d)
        q = Polygon([A[0], A[1], B[1], B[0]]).buffer(0).intersection(room)
        q = max(polygons(set_precision(q, .001)), key=lambda p: p.area)
        nose = LineString(A).buffer(.3, single_sided=False, cap_style='flat').intersection(q)
        foot = LineString(A).intersection(q.buffer(.01))
        out.append({'ring': rings(q)[0], 'level': list(level), 'nose': [rings(p)[0] for p in polygons(nose)], 'foot': [[round(v, 3) for v in p] for p in foot.coords] if foot.geom_type == 'LineString' else []})
    return out
kerbs = unary_union([LineString(NORTH).buffer(-.28, single_sided=True, join_style='mitre'), LineString(SOUTH).buffer(.28, single_sided=True, join_style='mitre')])
road = Polygon(NORTH + SOUTH[::-1]).buffer(0)
walls = unary_union([LineString(WALL).buffer(.2, cap_style='flat'), LineString(TERRACE).buffer(.18, cap_style='flat'), LineString(RAMP).buffer(.14, cap_style='flat')])
open_ = built.buffer(-.7, join_style='mitre')
north_room = Polygon([(146, -83), *[p for p in NORTH if p[0] > 146], (172, -79.75), (170.6, -79.75), (163.4, -79.3), (163.2, -80.1)]).difference(unary_union([road.buffer(.28, join_style='mitre'), walls, open_]))
south_room = Polygon([p for p in SOUTH if 149 < p[0] < 168] + [(168.5, -64.3), *WALL[::-1][1:], (150.8, -70.6)]).buffer(0).difference(unary_union([road.buffer(.28, join_style='mitre'), walls]))
west_room = Polygon(RAMP + [(136, -76), (119, -78)]).difference(unary_union([walls, open_]))
steps = {'north': treads(NORTH_STEPS, NORTH_LEVELS, north_room), 'south': treads(SOUTH_STEPS, SOUTH_LEVELS, south_room), 'west': treads(WEST_STEPS, WEST_LEVELS, west_room)}
trodden = unary_union([Polygon(q['ring']).buffer(0) for v in steps.values() for q in v])

# ---------------------------------------------------------------- heights: planes (x, z, height, slope to the east, slope to the south), the nearer the more
STREET = [(143, -63.2, 49.42, .0, -.1), (145.85, -70.32, 50.18, .03, -.105), (148.64, -72.96, 50.59, .074, -.106), (151.58, -74.92, 51.15, .139, -.088), (154.5, -75.03, 51.66, .154, -.06), (157.64, -74.72, 52.22, .151, -.027), (160.5, -74.28, 52.72, .17, 0), (163.6, -73.21, 53.29, .175, .015),
          (166.53, -72.83, 53.81, .166, .012), (169.32, -72.6, 54.29, .148, 0), (172.24, -74.24, 54.74, .11, -.035), (170.28, -67.85, 54.38, .06, -.036), (176, -74, 55.35, .08, -.03), (180, -67, 55.65, .05, 0), (174, -79, 55.25, .09, -.05), (171, -80.5, 55.3, .02, 0), (176, -83, 55.65, .08, -.07), (177, -87, 56.05, .08, -.06),
          (121.05, -88.89, 48.3, .027, .01), (117, -86, 48.24, .02, .01), (136.66, -81.77, 49.68, .098, .045), (142.41, -79.59, 50.39, .111, .036), (142, -71, 50.2, .0, -.09), (150.3, -70.6, 50.38, .03, -.08), (149.3, -66.2, 49.95, .02, -.08)]
BESIDE = [(123.5, -92.8, 48.8, .04, .015), (128.36, -89.49, 49, .043, .015), (132.25, -86.73, 49.27, .059, .027), (136.66, -82.6, 49.65, .098, .045)]
DOWN = [(152, -69.6, 50.36, -.04, -.02), (153.82, -68.98, 50.26, -.047, -.02), (157.71, -66.99, 50.03, -.035, 0), (161.92, -65.46, 49.89, -.017, 0), (165.97, -60.84, 49.77, -.019, 0), (170.32, -58.43, 49.69, -.018, 0)]
PLOT = [(166.25, -82.59, 55.42, -.02, -.014), (160.5, -85.3, 55.59, -.01, 0)]
def field(planes):
    p = np.array(planes, float)
    def at(x, z):
        dx, dz = np.asarray(x, float)[..., None] - p[:, 0], np.asarray(z, float)[..., None] - p[:, 1]
        k = 1 / (dx * dx + dz * dz + .3) ** 2
        return ((p[:, 2] + p[:, 3] * dx + p[:, 4] * dz) * k).sum(-1) / k.sum(-1)
    return at
def ferrers(x, z):
    """Along the street; behind the last house it comes down to the terrace."""
    s = (np.asarray(x, float) - 156) * .8207 + (np.asarray(z, float) + 85.1) * .5714
    return np.interp(s, [-28, -23.4, -17, -9, -4, -1.5, -.6, .2, 1, 2, 2.8, 3.8, 5], [56.72, 56.9, 57.16, 57.2, 57.06, 56.88, 56.8, 56.55, 56.18, 55.97, 55.77, 55.6, 55.57])

CELLS, STEP = [(x, z) for x in range(122, 178, 4) for z in range(-94, -58, 4)], .25
def heights():
    w = views.World(real=False); g = w.grid
    coarse = np.fromfile('public/city/ground.bin', '<i2').reshape(g['nz'], g['nx']) / 100
    for i, j, h in json.load(open('public/city/circus.json'))['nodes']:
        coarse[j, i] = h
    nx, nz = int(84 / STEP) + 1, int(60 / STEP) + 1
    x, z = np.meshgrid(122 + np.arange(nx) * STEP, -94 + np.arange(nz) * STEP)
    # the very triangles of the game
    u, v = (x - g['x0']) / 4, (z - g['z0']) / 4
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); u, v = u - i, v - j
    a, b, c, d = coarse[j, i], coarse[j, i + 1], coarse[j + 1, i], coarse[j + 1, i + 1]
    was = np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))
    y = field(STREET)(x, z)
    put = lambda shape, value: np.where(contains_xy(shape, x, z), value(x, z), y)
    y = put(Polygon([*RAMP, (138.5, -80.5), (141, -88), (126, -97), (121.8, -94.5)]), field(BESIDE))
    y = put(Polygon([*[(p[0] + .04, p[1] - .12) for p in WALL], (172, -62.8), (180, -56.8), (166, -52), (151, -68.2), (151.6, -70.2)]), field(DOWN))
    for part in steps.values():
        for q in part:
            y = put(Polygon(q['ring']).buffer(0).difference(road.buffer(.5)), field([q['level']]))
    y = put(Polygon([(156.5, -83.5), (158.5, -84.2), (163, -84), (165.6, -82.4), *TERRACE, (172.6, -81.2), (167.2, -85), (160, -91), (155, -90)]), field(PLOT))
    inner = [(p[0] - .55, p[1] + .8) for p in BACKS[:7]]        # the leap lies a metre inside the houses
    y = put(Polygon([(120, -104), *inner, (156.7, -81.8), (160.5, -82.4), (160.5, -92), (150, -100)]), lambda x, z: np.minimum(ferrers(x, z), 99))
    # at the rim back to the terrain
    rim = np.minimum(np.minimum(x - 122, 178 - x), np.minimum(z + 94, -58 - z)) / 2
    k = np.clip(rim, 0, 1)
    base = np.round(was + (y - was) * k, 2)
    base[(x > 178) | (z > -58)] = was[(x > 178) | (z > -58)]
    # Estimated grade along the lower lane; keep the rise behind the north walls.
    t = (z + 59.21 - .711 * (x - 175.15)) * .815
    def smooth(f):
        f = np.clip(f, 0, 1)
        return f * f * (3 - 2 * f)
    weight = smooth((x - 170) / 3) * smooth((205 - x) / 6) * smooth((t + 1.55) / .85) * smooth((5.5 - t) / 3.5) * smooth((-34 - z) / 2)
    grade = np.interp(x, [170, 175, 183, 190, 198, 205], [49.69, 49.60, 49.46, 49.51, 49.74, 49.84])
    cells = set(CELLS)
    stride = round(4 / STEP)
    for j in range(0, nz - 1, stride):
        for i in range(0, nx - 1, stride):
            if weight[j:j + stride + 1, i:i + stride + 1].any():
                cells.add((int(x[j, i]), int(z[j, i])))
    return base + weight * (grade - base), w.grid, sorted(cells, key=lambda p: (p[1], p[0]))

high, grid, CELLS = heights()
high = np.rint(high * 100).astype('<i2')

# ---------------------------------------------------------------- the open space between the houses
GARDEN = [(24, -186), (22.7, -184.7), (22.3, -183.2), (22.7, -181.8), (23.6, -180.8), (25.4, -179.6), (27.7, -178.2)]        # its low wall
garden = Polygon([*GARDEN, (29.4, -180.9), (30.4, -182.4), (26, -187.5)])
reach = unary_union([W.rect(4.5, -9, 40, 7.5), DOM.rect(98, -7, 106, 7), LANE.rect(-2, -3.6, 14.5, 4.5),
                     Polygon([(100, -84), (100, -108), (122.8, -93.6), (124, -94.6), (135, -89), (147.5, -83), (163.2, -80.1), *TERRACE, (174, -81), (184, -76), (176, -64), *WALL[::-1], (151.6, -69.5), (151, -66.5), (147, -57), (138, -58), (138, -76), (104, -84)]),
                     Polygon([(149, -92), (157, -92), (168, -86), (173, -81), *TERRACE[::-1], (152, -82)])])
# the asphalt before the garden, the way down to Arcs and the gap between two houses stay as they were
reach = reach.difference(unary_union([Polygon([(14.3, -178.2), (21.7, -184.9), (25.1, -188), (20, -196), (0, -185)]), Polygon([(32, -167.4), (34.9, -164.8), (30, -154), (22, -160)]), Polygon([(35.4, -178), (37, -176.8), (46, -181), (40, -188)])]))
walk = unary_union([W.rect(9, -.3, 35, .3), DOM.rect(99, -.5, 104, .5), LANE.rect(1, -.4, 13, .4), LineString([(108, -90), (121, -88)]).buffer(.2), LineString([(135, -80.5), (145, -77.8)]).buffer(.3), road.buffer(-1), Polygon([(160, -85), (166, -82), (168, -83)]), LineString([(154.4, -86), (157, -84.5)]).buffer(.2),
                    LineString([(126, -92), (133, -87)]).buffer(.2)])
pits = unary_union([Polygon(r).buffer(0) for r in DUG])
solid = unary_union([walls, trodden, garden])
free = reach.difference(built).difference(old)
free = unary_union([p for p in polygons(free) if p.intersects(walk)])
outline = free.buffer(.7, join_style='mitre').intersection(reach.buffer(.3)).difference(old).difference(pits).difference(solid).buffer(0)
# the asphalt of the crossing in the west, where the new ground fades into the old
MOUTH = Polygon([(14.6, -178.4), (21.9, -185), (19.7, -187.4), (12.4, -180.8)])
outline = outline.union(MOUTH.difference(built)).buffer(.01, join_style='mitre').buffer(-.01, join_style='mitre')
outline = unary_union([p for p in polygons(set_precision(outline, .001)) if p.area > .4 and p.intersects(walk.buffer(4))])
plan = Plan(outline)
ends = [[16.1, -184.2, .671, .741, 8]]

# ---------------------------------------------------------------- surfaces
lane = LANE.rect(-2, -4, 16, 6).difference(Polygon([(148, -74), (152, -70.6), (150.6, -68.6), (147, -66)]))
east = Polygon([(150, -92), (150, -80.5), (156.7, -81.8), (170.6, -79.75), (174, -82), (160, -94)])
sandy = unary_union([Polygon([(98, -112), (98, -78), (143.4, -74.6), (146.7, -80.6), (130, -96)]), W.rect(0, -10, 41, 10)])
plan.lay('plate', outline, TOP, STEPS)
plan.lay('sandy', sandy, TOP, STEPS)
plan.lay('sandy', W.rect(13.8, -10, 41, 10), TOP, W)
plan.lay('sandy', east, TOP, FER_E)
plan.lay('travertine', Polygon([(158.2, -90), (158.2, -80), (168.3, -79), (168.3, -90)]), TOP, FER_E, (0, 0))
plan.lay('flag', Polygon([(168.3, -90), (168.3, -79.6), (172, -80.2), (173.5, -82), (173, -90)]), TOP, UP, (4.9, -1.2), QUARTER)
plan.lay('travertine', lane, TOP, LANE)
for s in (3.1, 8, 12.9):        # pale rows across the pavements, as further down
    plan.lay('band', FOOT.rect(-s - .1, -12, -s + .1, 9).difference(Polygon([(138, -74.6), (143.4, -74.6), (150, -74.6), (150, -80), (138, -80)])).difference(sandy).difference(lane), TOP, FOOT, (-s, 0), QUARTER)
plan.lay('band', LineString([(143.4, -75.5), (146.6, -80.5)]).buffer(.13), TOP, STEPS)
# the west end: concrete before the slot of the drain, dark stone round the garden and before the shops
drain = LineString([(25.7, -178.4), (23.2, -173.6)])
plan.lay('concrete', W.rect(0, -12, 13.8, 12).difference(Polygon([(25.7, -178.4), (23, -173.4), (40, -160), (40, -178)])), TOP, W)
plan.lay('slate', built.buffer(1.15, join_style='mitre').intersection(W.rect(3, 0, 13.8, 9)), TOP, W)
plan.lay('road', MOUTH, TOP, W)
plan.lay('drain', drain.buffer(.12, cap_style='flat'), TOP, W, W.at(0, 0))
CURB = [(24.2, -187.1), (22, -185.1), (21.45, -183.3), (21.85, -181.4), (23, -180), (25.6, -178.5)]
collar = Polygon([*CURB, *GARDEN[::-1]]).buffer(0)
plan.lay('slate', collar, TOP, W)
plan.lay('band', LineString(CURB).buffer(.12, cap_style='flat'), TOP, W)

# ---------------------------------------------------------------- the road: pebbles between dark cobbles, a pale line down the middle and pale rows across
plan.lay('cobbles', road, LOW, STEPS)
MIDDLE = LineString([(143.1, -61.6), (145.2, -67.5), (146.4, -70.3), (148, -72.8), (149.9, -74.3), (152, -75.05), (155, -75.1), (158, -74.7), (163, -73.9), (167.5, -73.3), (174.3, -76.6)])
ACROSS = [LineString(l) for l in (((142.9, -67), (147.4, -67.5)), ((144.4, -70.7), (148.7, -70.4)), ((146, -74.3), (149.9, -71.8)), ((153, -77.1), (153.1, -73.1)), ((158.2, -76.8), (157.8, -72.7)), ((163.3, -76.5), (162.6, -70.8)))]
SLOT = Street((165.6, -69.2), (171.4, -76.9))
lines = unary_union([MIDDLE, *ACROSS])
plan.lay('strip', road.buffer(-.55).difference(lines.buffer(.48)).difference(SLOT.rect(-1, -.75, 11, .6)), LOW, STEPS)
plan.lay('band', MIDDLE.buffer(.1, cap_style='flat').intersection(road), LOW, STEPS)
for l in ACROSS:
    plan.lay('band', l.buffer(.1, cap_style='flat').intersection(road), LOW, Street(*l.coords), (0, 0))
plan.lay('band', SLOT.rect(0, -.55, SLOT.len, -.27).intersection(road), LOW, SLOT, (0, -.41))
for k in range(12):
    plan.lay('drain', SLOT.rect(.25 + k * .76, -.25, .97 + k * .76, .25).intersection(road), LOW, SLOT, (.6 + k * .76, 0))
plan.lay('lid', Point(170.2, -73.3).buffer(.36, quad_segs=6), LOW, STEPS, (0, 0))
for line, high_ in ((NORTH, 1), (SOUTH[::-1], 1)):
    plan.game_kerb('lime', LineString(line), Polygon(NORTH + [(172, -90), (138, -90), (130, -63)]).buffer(0) if line is NORTH else Polygon(SOUTH + [(180, -70), (168, -55), (146, -55)]).buffer(0), TOP, .28)

# ---------------------------------------------------------------- iron
at = Street((0, 0), (1, 0))
plan.iron('cover', at, [(147.5, -76.7, .95, .85), (144.4, -74.1, .85, .65), (144, -76.8, .5), (144.9, -79, .4), (166.6, -83.6, .4), (169.7, -81.3, .5), (119.8, -83.8, .3), (117, -91.7, .5), (110.2, -89, .5), (113.6, -87.4, .5), (36.9, -170.7, .5, .4), (28.1, -171.5, .4)], TOP)
plan.iron('lid', at, [(149, -88.4, .33), (145.4, -77.2, .28)], TOP)

# ---------------------------------------------------------------- what stands there
things = [['table', x, z, t] for x, z, t in ((160.6, -84.3, .3), (162.9, -84.4, .3), (165.2, -81.2, .6), (165.6, -83.4, .5), (167.4, -81.2, .6), (163.2, -86, .4))]
things += [['litter', 150.6, -68.2, 2.1], ['litter', 143.2, -76.3, .3], ['bollard', 30.1, -178.6, 0], ['bollard', 32, -176.9, 0]]
trees = [{'k': 'pepper', 'at': [25, -183.8], 'h': 6.9, 'low': 2.4, 'w': 4.8, 'full': .9, 'lean': [-.2, .2]}]
plan.pieces = [(k, set_precision(g, 1e-4), *rest) for k, g, *rest in plan.pieces]
near = unary_union([solid, old.intersection(outline.buffer(1.5)), kerbs.intersection(outline.buffer(1))])
plan.write('public/city/ferrers.json', STEPS, ends, beside=[near], sunk=TOP, fine=.55, grain=1, trees=trees, things=things,
           vales=[[*W.at(14.5, 0), *W.at(38, 0), 2, 2, .05, .2]], drop=['bollard', 'table', 'lamp', 'bin', 'bench'],
           site={'x0': 122, 'z0': -94, 'step': STEP, 'nx': high.shape[1], 'nz': high.shape[0], 'cells': [round((z - grid['z0']) / 4) * (grid['nx'] - 1) + round((x - grid['x0']) / 4) for x, z in CELLS],
                 'steps': steps, 'wall': WALL, 'terrace': TERRACE, 'ramp': RAMP, 'garden': GARDEN, 'bed': rings(garden)[0], 'kerbs': [NORTH, SOUTH]})
high.tofile('public/city/ferrers.bin')
print('ferrers.bin', high.shape, high.min() / 100, high.max() / 100)
