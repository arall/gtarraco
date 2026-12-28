"""Camí de l'Ermita de la Salut. ICGC orto-local, 10 cm, x=120..780,
z=-680..-480. Panoramas 7393521, 7347438, 7367463, 7367659, 7342875,
7367690, 7367707 and 7342898. Run python3 scripts/ground/salut_ground.py.
Each section gives x,z and the distances to the left and right edges.
North dirt bend from the 5 cm ortho (140,-820 to 340,-620).
Stop where the edges disappear in shadow; width there estimated.
"""
import json

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, laid_at

west = [
    (305.2, -660.5, 1.4, 2.45), (282.8, -630.4, 2.3, 2.8),
    (278.8, -623.2, 2.1, 4.8), (269, -597.8, 1.9, 3.2),
    (261.2, -577.5, 3.2, 3.2), (254.9, -567.3, 2.3, 2.4),
    (232.8, -551.5, 1.9, 3.2), (216, -542.5, 1.85, 2.25),
    (165.9, -523.4, 1.7, 2.1), (162.3, -521.5, 2, 2.6)]
east = [
    (757.1, -656.7, 4.8, 3.8), (730, -654.1, 4.5, 3.5),
    (710, -652.2, 4, 2.2), (702.9, -651.5, 1.6, 2),
    (664.5, -638.1, 1.7, 2), (644.8, -633.2, 1.7, 2),
    (633.3, -631.2, 1.65, 1.9), (627.6, -631.9, 1.6, 1.8),
    (605.9, -643.2, 1.5, 1.7), (600.6, -645.1, 1.6, 1.8),
    (592.7, -645.1, 1.6, 1.8), (571.2, -638, 1.7, 1.8),
    (558, -631.7, 1.6, 4.9), (543.1, -624.6, 1.6, 3.1),
    (533.6, -624.2, 1.65, 1.7), (522.1, -620.7, 1.45, 1.6),
    (509.5, -614, 1.45, 1.55), (485.2, -595.6, 1.45, 1.6),
    (458.8, -557.6, 1.45, 1.8), (414.2, -563.4, 1.4, 1.65),
    (396, -572.4, 1.6, 2.3), (375.5, -582.6, 2.3, 1.8),
    (340.6, -588.7, 2.5, 2.1), (332.4, -593.2, 2.3, 4.9),
    (282.8, -630.4, 2.25, 4.8)]


def survey(rows):
    axes = [Street(a[:2], b[:2]) for a, b in zip(rows, rows[1:])]
    strips = []
    for axis, (x, z, left, right), (_, _, l2, r2) in zip(axes, rows, rows[1:]):
        strips.append(axis.poly([(0, -left), (axis.len, -l2), (axis.len, r2), (0, right)]))
    for a, b, (x, z, left, right) in zip(axes, axes[1:], rows[1:]):
        for t in (-left, right):
            strips.append(Polygon([(x, z), a.at(a.len, t), b.at(0, t)]))
    return axes, unary_union(strips)


turn, dirt = survey([(304.9, -668, 1.7, 1.8), (305.3, -664, 1.8, 1.9), west[0], west[1]])
W, approach = survey(west)
E, lane = survey(east)
outline = approach.union(dirt).union(lane).difference(houses()).simplify(.01)
assert outline.is_valid and outline.geom_type == 'Polygon'
for name in ('torroja', 'rovira', 'catalunya', 'augusta', 'nastic'):
    data = json.load(open(laid_at(name)))
    assert all(outline.disjoint(Polygon(p[0], p[1:]).buffer(0)) for p in data['outline'])

plan = Plan(outline)
plan.lay('road', outline, 0, W[0])
plan.lay('earth', dirt.difference(W[0].rect(31, -4, 40, 4)), 0, W[0])
rough = LineString([p[:2] for p in east[3:15]]).buffer(6, cap_style='flat')
plan.lay('patch', rough, 0, E[3])
for axis in W[6:]:
    marks = Marks()
    marks.line('yellow', 0, 1.77, axis.len, 1.77, .09)
    marks.line('yellow', 0, -1.53, axis.len, -1.53, .09)
    marks.line('white', 0, -1.18, axis.len, -1.18, .09)
    marks.lay(plan, axis, outline, ['yellow', 'white'])
marks = Marks()
marks.line('yellow', 2, 1.8, 44, 1.8, .1)
marks.lay(plan, E[-1], outline, ['yellow'])
marks = Marks()
marks.line('yellow', 2, -3, 26, -3, .11)
marks.lay(plan, E[0], outline, ['yellow'])
ends = [turn[0].end(0, 0, 1, 0, 2), W[-1].end(W[-1].len, 0, -1, 0, 3)]
plan.write('public/city/ground/salut.json', W[0], ends, sunk=0,
           note='North dirt bend in shadow, widths below trees and parked cars, extent of worn asphalt and paint under shadows estimated.')
