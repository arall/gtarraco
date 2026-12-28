"""Moragues–Contreras: two downhill streets and the paved head of the block.

Local 5 cm ortho: parking sides, diagonal white bars and limits of asphalt.
Estimate the shaded north paving, kerbs behind cars, tile type, height and
transition at the bars. The southern chamfers and 12 m cross street follow
the parcel plan; estimate the south kerbs and continue the side paving.
"""
from shapely import set_precision
from shapely.ops import unary_union

from ground_plan import Plan, Street, Marks, houses, polygons

N = Street((-244.05, 343.5), (-192.8, 356.5))
W, E = [Street(N.at(s, 0), N.at(s, 1)) for s in (0, N.len)]
south = 137.6
stop = 151
reach = unary_union([N.rect(-5, -5, N.len+5, 6), W.rect(0, -5, stop, 5),
                     E.rect(0, -5, stop, 5), N.rect(-11, 125, N.len+11, stop)])
free = max(polygons(reach.difference(houses())), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
plan = Plan(outline)
plan.lay('slab', outline, .12, N)
ends = [N.end(-5, 0, 1, 0, 6), N.end(N.len+5, 0, -1, 0, 6),
        N.end(N.len/2, -5, 0, 1, 27)]
dips = []
plan.lay('panot', outline.intersection(N.rect(-12, 125, N.len+12, stop+1)), .12, N)
cross = N.rect(-12, south-4, N.len+12, south+4)
for axis, start, half, width in [(W, 6.1, 2.72, 5), (E, 10.4, 3.06, 5)]:
    arm = outline.intersection(axis.rect(start, -width, stop+1, width))
    road = arm.intersection(axis.rect(start-1, -half, stop+1, half))
    side = arm.difference(road)
    plan.lay('panot', side, .12, axis)
    plan.lay('road', road, 0, axis)
    plan.kerb('lime', axis, [(south-4, -half), (start, -half),
                             (start, half), (south-4, half)], .12, .18)
    for t in [-half, half]:
        edge = [(south+4, t), (stop, t)]
        plan.kerb('lime', axis, edge if t > 0 else edge[::-1], .12, .18)
    dips.append([*axis.at(start, 0), *(-axis.d), half-.35, 1.1, .02])
    paint = Marks()
    for i in range(5):
        t = -2.45+i*1.1
        paint.line('white', start+.25, t, start+1.28, t+.57, .39)
    paint.lay(plan, axis, road, ['white'])
    ends.append(axis.end(stop, 0, -1, 0, width))

plan.lay('road', outline.intersection(cross), 0, N)
# Leave the corner squares to the longitudinal kerbs.
for a, b in [(-11, -2.90), (2.90, N.len-3.24), (N.len+3.24, N.len+11)]:
    plan.kerb('lime', N, [(b, south-4), (a, south-4)], .12, .18)
    plan.kerb('lime', N, [(a, south+4), (b, south+4)], .12, .18)
ends.extend([N.end(-11, south, 1, 0, 8), N.end(N.len+11, south, -1, 0, 8)])

print(round(outline.area, 1), 'm2')
plan.write('public/city/ground/moragues.json', N, ends, dips=dips)
