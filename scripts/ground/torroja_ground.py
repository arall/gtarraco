"""Passeig de Torroja. Run from the project root after ground_plan.py.

ICGC drive 1942, ground projections 3–10 m ahead, corrected for grade.
The orthophoto at (390,-535) confirms the straight alongside the car park.
Extensions: ICGC ortho at 15 cm, origins (140,-590) and (530,-490),
checked against drives 0093, 1942 and 0798. Distances
to the white line and both verges are interpolated between clear views.
At the southern approach the 5 cm ortho (460,-340) shows paint bending
towards (603.3,-271). Carry the last widths to that cut, before the fork.
The stone wall itself and the ground behind it are outside the survey.
"""
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, smooth

# Camera track (not the dividing line), west to east, at the changes of bearing.
track = [(357.9, -549.5), (371.8, -535.2), (379.2, -528.5), (383.2, -525.4),
         (387.5, -523), (396.8, -519.2), (425.1, -509.5), (453.5, -499.7),
         (477, -491.5), (486.3, -488), (491.2, -486.9), (496.1, -487.5),
         (500.7, -489.6), (504.8, -492.5), (511.9, -499.5), (522.2, -510.5),
         (539.8, -528.3), (543.4, -531.7), (547.5, -534.6), (552, -536.7),
         (556.8, -537.7), (561.8, -538), (566.8, -537.6), (571.6, -536.5),
         (576.3, -534.7), (580.4, -531.9), (583.6, -528.1), (585.8, -523.7),
         (590.7, -509.5), (596.1, -495.6), (601.1, -481.5)]
path = np.array(smooth(track))
direction = np.gradient(path, axis=0)
direction /= np.linalg.norm(direction, axis=1)[:, None]
normal = np.column_stack((-direction[:, 1], direction[:, 0]))
distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]

# Station, kerb, centre paint, asphalt edge and outer limit of the channel.
stations = [(0, -4.1, -1.05, 2.12, 2.56), (32, -4.42, -1.16, 2.07, 2.55),
            (55, -4.43, -1.13, 2.08, 2.56), (125, -4.04, -1.02, 2.15, 2.60),
            (150, -3.88, -.97, 2.18, 2.57), (183, -3.75, -.89, 2.26, 2.69),
            (214, -4.02, -1.05, 2.34, 2.66), (242, -4.53, -1.17, 2.18, 2.54),
            (270, -4.27, -1.08, 2.10, 2.48)]
at, *offsets = np.array(stations).T
kerb, centre, tar, toe = [np.interp(distance, at, values) for values in offsets]


def trace(t):
    return path + normal * t[:, None]


def strip(a, b, section=slice(None)):
    return Polygon(np.vstack((trace(a)[section], trace(b)[section][::-1])))


back = kerb - 1.94
def extension(index, points, widths):
    # Follow the paint, inheriting the exact cut across the original survey.
    line = np.array(smooth([trace(centre)[index], *points]))
    tangent = np.gradient(line, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    sign = 1 if index == -1 else -1
    tangent[0] = direction[index] * sign
    cross = sign * np.column_stack((-tangent[:, 1], tangent[:, 0]))
    station = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    start = [0, *(a[index] - centre[index] for a in (back, kerb, tar, toe))]
    s, *offset = np.array([start, *widths]).T
    edges = [line + cross * np.interp(station, s, values)[:, None] for values in offset]
    for edge, a in zip(edges, (back, kerb, tar, toe)):
        edge[0] = trace(a)[index]
    outer, curb, inner, wall = edges
    area = Polygon(np.vstack((outer, wall[::-1])))
    return area, edges, LineString(line), [*line[-1], *-tangent[-1], 7.5]


# Westbound: parking along the school, wall between the parallel streets.
west = extension(0, [(351, -558), (341, -566.8), (333, -570.6), (325, -572.3),
                     (317, -571.9), (309, -568.9), (281, -558.1), (250, -547.8),
                     (210, -532.9), (169, -517.5)],
                 [(13, -5.2, -3.2, 3.2, 3.9), (38, -5.1, -3.2, 3.3, 4),
                  (56, -5.2, -3.2, 5.3, 7.2), (103, -4.4, -3.1, 5.4, 7.5),
                  (120, -3.5, -3.1, 5.2, 7.2), (196, -3.5, -3.1, 5.1, 7)])
# Eastbound: two entrances to the car park, bend by the pool, then the wall.
east = extension(-1, [(605.6, -471), (607, -459), (606, -448), (602, -437),
                      (596, -428), (584, -417), (557, -394), (551, -389),
                      (547, -381), (547.6, -375), (553.5, -364), (566, -342),
                      (581.5, -314), (600.4, -278)],
                 [(12, -5.1, -3.2, 3.1, 3.8), (38, -5.3, -3.3, 3.2, 3.8),
                  (63, -4.3, -3.2, 3.2, 3.6), (101, -4.4, -3.2, 3.2, 3.7),
                  (120, -5.2, -3.2, 3.3, 4.9), (158, -5.1, -3.2, 5.1, 6.8),
                  (205, -5.3, -3.2, 5, 6.8), (229, -5.4, -3.2, 3.2, 4.9)])
# Append separately so smoothing does not move the approach by Bach.
_, edges, paint, cut = east
tip = np.array([603.3, -271.])
along = tip - cut[:2]
along /= np.linalg.norm(along)
across = np.array([-along[1], along[0]])
edges = [np.vstack((edge, tip + across * width))
         for edge, width in zip(edges, (-5.4, -3.2, 3.2, 4.9))]
east = (Polygon(np.vstack((edges[0], edges[-1][::-1]))), edges,
        LineString([*paint.coords, tip]), [*tip, *-along, 7.5])
# Bach meets the granite kerb. Continue its two kerb lines across the
# pavement, leaving the corners and the centre stripe on Torroja.
mouth = Polygon([(596.537, -309.955), (586.395, -303.721),
                 (589.457, -298.780), (599.871, -304.931)])
opening = mouth.difference(Polygon(np.vstack((edges[1], edges[-1][::-1]))))
outline = unary_union([strip(back, toe), west[0], east[0]]).difference(opening)
assert outline.is_valid and outline.geom_type == 'Polygon'
plan = Plan(outline)
axis = Street(track[5], track[8])
plan.lay('road', outline, 0, axis)
plan.lay('gutter', strip(tar, toe), 0, axis)
plan.lay('white', strip(centre - .055, centre + .055), 0, axis)
# Second stripe on the narrow bend, visible at the rock face.
bend = slice(np.searchsorted(distance, 207), np.searchsorted(distance, 239) + 1)
plan.lay('white', strip(tar - .32, tar - .22, bend), 0, axis)

# Reorient the square tile courses around the bends.
nodes = [0, 3, 9, 13, 17, 21, 25, 28, len(path) - 1]
nodes[1:-1] = [4 * i for i in nodes[1:-1]]
for a, b in zip(nodes, nodes[1:]):
    plan.lay('panot', strip(back, kerb, slice(a, b + 1)), .12, Street(path[a], path[b]))
plan.game_kerb('granite', LineString(trace(kerb)), strip(back, kerb), .12, .17)
ends = []
for area, edges, line, end in (west, east):
    outer, curb, inner, wall = edges
    ends.append(end)
    plan.lay('white', line.buffer(.055, cap_style='flat').intersection(area), 0, axis)
    for side, (rim, limit) in enumerate(((curb, outer), (inner, wall))):
        # Interrupt raised kerbs at the visible driveways. Narrow shoulders
        # retain a flush concrete channel against the wall.
        runs = []
        for i in range(len(rim) - 1):
            s = line.project(LineString(rim[i:i+2]).centroid)
            access = (line is east[2] and side == 0 and
                      (6 < s < 15 or 34 < s < 44 or 180 < s < 191))
            if access:
                continue
            raised = np.linalg.norm(limit[i] - rim[i]) > 1.1
            if runs and runs[-1][1] == i and raised == runs[-1][2]:
                runs[-1][1] += 1
            else:
                runs.append([i, i+1, raised])
        for a, b, raised in runs:
            edge = LineString(rim[a:b+1])
            shape = Polygon(np.vstack((rim[a:b+1], limit[a:b+1][::-1])))
            if shape.intersects(opening):
                shape = shape.difference(mouth)
                edge = edge.difference(mouth)
            plan.lay('panot' if raised else 'gutter', shape, .12 if raised else 0,
                     Street(rim[a], rim[b]))
            if raised:
                for part in getattr(edge, 'geoms', [edge]):
                    plan.game_kerb('granite', part, shape, .12, .17)

# Crossings read off the orthophoto. Align each with the local road tangent.
for line, spot, count in [(west[2], (278, -557), 6), (east[2], (565, -347), 7)]:
    s = line.project(Point(spot))
    crossing = Street(line.interpolate(s).coords[0], line.interpolate(s+1).coords[0])
    for i in range(count):
        t = i - (count - 1) / 2
        plan.lay('white', crossing.rect(-1.6, t-.23, 1.6, t+.23), 0, crossing)
plan.write('public/city/ground/torroja.json', axis, ends,
           beside=[mouth],
           note='ICGC 1942, 0093, 0798 and ortho. Interpolated widths beneath cars and trees; final 7.6 m widths carried forward; estimated 12 cm kerb. Tree pits and speed bumps omitted.')
