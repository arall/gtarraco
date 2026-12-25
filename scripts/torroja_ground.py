"""Passeig de Torroja. Run from the project root after ground_plan.py.

ICGC drive 1942, ground projections 3–10 m ahead, corrected for grade.
The orthophoto at (390,-535) confirms the straight alongside the car park.
Stop after the western hump and before the eastern side street. Distances
to the white line and both verges are interpolated between clear views.
The stone wall itself and the ground behind it are outside the survey.
"""
import numpy as np
from shapely.geometry import LineString, Polygon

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
outline = strip(back, toe)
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
ends = [[*trace(centre)[i], *(sign * direction[i]), 6] for i, sign in [(0, 1), (-1, -1)]]
plan.write('public/city/torroja.json', axis, ends,
           note='ICGC 1942. Interpolated widths between cameras, estimated 12 cm kerb. Tree pits not surveyed.')
