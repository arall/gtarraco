"""Mare de Déu del Claustre, ICGC run 1452, 1437716431.49–1437716471.29.

Kerbs traced in a 5 cm ground mosaic, origin (214,-356), sampling 3–8 m
ahead with the local grade between successive cameras. The inner edge by
parked cars and the widths behind them are interpolated. Estimated rise
11 cm; omit the green parking dashes (no matching paint in paving.js).
Stop south of the junction with Pla de Palau.
"""
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from ground_plan import Plan, Street

WORLD = Street((0, 0), (1, 0))
LOW = Street((222, -259), (233, -273))
TURN = Street((233, -273), (244, -280))
MID = Street((244, -280), (258, -304))
HIGH = Street((257, -313), (227, -336))
TOP = Street((226, -341), (227, -350))


def point(u, v):
    return 214 + u / 20, -356 + v / 20


# Both strings run uphill. The west side of the upper bend is behind cars.
# At c3736608CF553X1 the grid paving continues past both gate jambs.
# Estimate 0.83 m including the kerb along the wall behind parked cars.
inside = [(124, 1910), (157, 1861), (250, 1742), (309, 1681),
          (465, 1580), (588, 1481), (635, 1432), (685, 1341),
          (745, 1241), (807, 1128), (860, 1020), (856, 993),
          (804, 896), (754, 824), (660, 760), (550, 681),
          (473, 632), (418, 578), (308, 490), (210, 405),
          (177, 355), (155, 296), (150, 236), (163, 176), (185, 140)]
outside = [(174, 1948), (212, 1896), (299, 1786), (351, 1720),
           (460, 1632), (526, 1606), (558, 1581), (611, 1520),
           (672, 1460), (744, 1375), (840, 1223), (930, 1100),
           (993, 1019), (1007, 978), (995, 921), (957, 875),
           (842, 795), (670, 658), (520, 545), (398, 448),
           (322, 384), (282, 329), (265, 265), (266, 218),
           (280, 176), (305, 140)]


def edge(trace):
    return LineString([point(*p) for p in trace])


left, right = edge(inside), edge(outside)
road = Polygon([*left.coords, *list(right.coords)[::-1]])
walks = []
for trace, sign, split, widths in [
        (inside, -1, [0, 3, 6, 9, 13, 19, 24], [1.25, 1.12, 1.36, 1.65, 1.58, 1.05]),
        (outside, 1, [0, 3, 7, 11, 15, 20, 25], [1.24, 1.85, 1.88, 1.32, 1.35, 1.42])]:
    line = edge(trace)
    for i, (start, end, width) in enumerate(zip(split, split[1:], widths)):
        # Use the whole offset for continuous corners; cut it at changes of pattern.
        side = line.buffer(sign * width, single_sided=True, join_style='mitre')
        part = edge(trace[start:end + 1]).buffer(width + .05)
        axis = [LOW, TURN, MID, MID, HIGH, TOP][i]
        kind = ['grid', 'grid', 'grid' if sign < 0 else 'block', 'block',
                'block' if sign < 0 else 'concrete', 'concrete'][i]
        walks.append((kind, side.intersection(part).difference(road), axis))

# Palau's southern edge runs from (225,-349) to (235,-346). Follow it
# with 2 cm clearance for Plan's buffered areas. Keep the fade because
# Palau's west end faces east and does not cover this entire junction.
cut = Street((225, -348.98), (235, -345.98))
keep = cut.rect(-50, 0, 100, 150)
outline = unary_union([road, *(shape for _, shape, _ in walks)]).intersection(keep)
plan = Plan(outline)
plan.lay('road', road, 0, LOW)
for kind, shape, axis in walks:
    plan.lay(kind, shape, .11, axis)
for line in [left, right]:
    plan.game_kerb('granite', line.intersection(keep), outline.difference(road), .11, .18)

plan.iron('cover', WORLD, [(*point(374, 1671), .52), (*point(679, 1401), .45)], 0)
plan.iron('drain', WORLD, [(*point(604, 1487), .38, .43)], 0)
plan.iron('cover', WORLD, [(*point(277, 232), .37)], .11)
dash = edge([(940, 1076), (1014, 993)])
for i in range(3):
    a, b = dash.interpolate(i * 2), dash.interpolate(i * 2 + 1)
    plan.lay('white', LineString([a, b]).buffer(.09, cap_style='flat').intersection(road), 0, MID)

ends = [[*point(149, 1929), .605, -.796, 4], cut.end(.9, 0, 0, 1, 5.5)]
plan.write('public/city/ground/claustre.json', LOW, ends, sunk=.11)
