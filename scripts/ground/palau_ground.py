"""Pla de Palau and Carrer de Sant Pau. Run after coques_ground.py.

Kerbs and paint from the ground projections of 7355544–86 (car at 2.12 m).
The long wall by the cathedral hides the inside of the last bend behind
parked cars. Keep the existing fade of Coques at the common edge.
West approach follows local camera positions 7355960–73 and house fronts.
Widths, kerbs and paving there are estimates continued from the mouth.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, polygons, smooth

A = Street((171.6, -321.5), (210, -344.9))
P = Street((241, -357), (280, -381))
Q = Street((292, -401.5), (280, -381))
W = Street((292, -401.5), (317, -398))
S = Street((317, -398), (396, -358))
N = Street((386.6, -332.4), (395.2, -345))
TOP, LOW = .15, .04


def on(axis, *pts):
    return [axis.at(*p) for p in pts]


with open('public/city/ground/coques.json') as f:
    done = unary_union([Polygon(r[0], r[1:]) for r in json.load(f)['outline']])

# The parking area at the west end extends beyond the moving lane on both sides.
reach = Polygon([(225, -361), (235, -363), (277, -388), (286, -406),
                 (317, -404), (402, -364), (404, -353), N.at(19, 5),
                 N.at(19, -5), (391, -350), (355, -371), (315, -393),
                 (294, -396), (282, -378), (258, -354), (245, -343),
                 (225, -349)])
buildings = houses()
free = max(polygons(reach.difference(buildings)), key=lambda g: g.area)
outline = free.buffer(.7, join_style='mitre').intersection(reach).difference(done)
outline = max(polygons(outline), key=lambda g: g.area).simplify(.015)

# Follow the existing north edge of Claustre back from the junction.
west = Polygon([A.at(0, -5), (207, -349), (220, -358.5), (225, -361),
                (225, -349), (223.25, -349), (222.354, -349.548),
                (221.161, -347.596), (212, -340), A.at(0, 5)])
west = west.intersection(west.difference(buildings).buffer(.7, join_style='mitre'))
outline = outline.union(west)

# Follow both edges from the mouth at the west to the kerb ends of Coques.
outer = [(223, -359), (235.9, -359.4), *on(P, (8, -6.4), (24, -4.7), (36, -2.95)),
         *on(Q, (22, 2.25), (14, 2.85), (6, 3.2)),
         *smooth([(286, -398), (290, -404), W.at(5, -2.05)]),
         W.at(23, -2.2), *on(S, (2, -2.75), (20, -3.1), (47, -3.6), (72, -3)),
         *smooth([(389, -364.3), (403.5, -358.7), (403.4, -350),
                  (400.939, -345.614)]), N.at(17, 4.4)]
inner = [(223, -350), (233, -351), (240, -346), *on(P, (12, 9.5), (26, 6),
         (30, 5.2), (36, 3.65), (44, 2.15)), *on(Q, (18, -1.8), (9, -2.1), (3, -2.6)),
         W.at(2, 3.55), W.at(24, 3.25), *on(S, (2, 3), (43, 2.05), (55, 2.9), (72, 4.65)),
         (392.6, -352.3), (393.235, -350.871), N.at(17, -4.9)]
outer[:1] = [A.at(-1, -2.75), (208.5, -347.2), (221, -356.7), (225, -359.0625)]
inner[:1] = [A.at(-1, 2.45), (211.4, -342.8), (220, -349), (225, -350.2)]
asphalt = Polygon(outer + inner[::-1])
assert asphalt.is_valid and outline.is_valid
road = outline.intersection(asphalt)
side = outline.difference(asphalt)
plan = Plan(outline)
plan.lay('road', road, LOW, S)
plan.lay('rosy', side, TOP, S)
plan.lay('paver', side.intersection(west), TOP, A)
for street, length in [(W, 25), (Q, 24), (P, 46)]:
    plan.lay('paver', side.intersection(street.rect(-16, -12, length, 12)), TOP, street)
plan.lay('rosy', side.intersection(W.rect(0, -6, 26, 0)), TOP, W)
plan.edges(side, road, 'lime', TOP, .25)


def yellow(street, pts, width=.1):
    stripe = LineString(on(street, *pts)).buffer(width / 2, cap_style='flat')
    plan.lay('yellow', stripe.intersection(road), LOW, street)


# Faded yellow corners of the loading bay; the green parking lines are omitted.
yellow(P, [(8, -5.8), (8, -1.15), (30, .32), (37, .1), (44, -1.5)], .16)
for s in (13, 18):
    yellow(P, [(s, -4.7), (s, -1.15 + (s - 8) * .067)], .16)
for s in (32, 34.6):
    yellow(P, [(s, .12), (s + 1.65, -1.3)], .28)
yellow(P, [(30, 4.97), (36, 3.43), (44, 1.93)])
yellow(Q, [(4, -2.2), (9, -1.91), (18, -1.61), (23, -1.35)])
yellow(Q, [(12, 2.72), (19, 2.22), (22, 2.07)])
yellow(W, [(16, -1.91), (23, -1.99)])
yellow(S, [(0, -2.25), (3, -2.55), (20, -2.92), (47, -3.42), (73, -2.8)])

ends = [(171.6, -321.5, .854, -.5204, 5.1), (397.3111, -348.093, .5637, -.8259, 9)]
plan.write('public/city/ground/palau.json', S, ends, sunk=TOP, fine=.75,
           note='Kerbs interpolated under parked cars; stone types and 11 cm rise estimated. Green parking paint omitted. West widths and paving estimated along cameras 7355960–73.')
