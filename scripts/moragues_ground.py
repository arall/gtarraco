"""Moragues–Contreras: two downhill streets and the paved head of the block.

Local 5 cm ortho: parking sides, diagonal white bars and limits of asphalt.
Estimate the shaded north paving, kerbs behind cars, tile type, height and
transition at the bars. The southern boundary of the nine plots is party wall.
"""
from shapely import set_precision
from shapely.ops import unary_union

from ground_plan import Plan, Street, Marks, houses, polygons

N = Street((-244.05, 343.5), (-192.8, 356.5))
W, E = [Street(N.at(s, 0), N.at(s, 1)) for s in (0, N.len)]
reach = unary_union([N.rect(-5, -5, N.len+5, 6), W.rect(0, -5, 68, 5),
                     E.rect(0, -5, 74, 5)])
free = max(polygons(reach.difference(houses())), key=lambda p: p.area)
outline = set_precision(free.buffer(.7, join_style='mitre').intersection(reach), .001)
plan = Plan(outline)
plan.lay('slab', outline, .12, N)
ends = [N.end(-5, 0, 1, 0, 6), N.end(N.len+5, 0, -1, 0, 6),
        N.end(N.len/2, -5, 0, 1, 27)]
dips = []
for axis, start, stop, half, width in [(W, 6.1, 68, 2.72, 5), (E, 10.4, 74, 3.06, 5)]:
    arm = outline.intersection(axis.rect(start, -width, stop+1, width))
    road = arm.intersection(axis.rect(start-1, -half, stop+1, half))
    side = arm.difference(road)
    plan.lay('panot', side, .12, axis)
    plan.lay('road', road, 0, axis)
    plan.kerb('lime', axis, [(stop, -half), (start, -half),
                             (start, half), (stop, half)], .12, .18)
    dips.append([*axis.at(start, 0), *(-axis.d), half-.35, 1.1, .02])
    paint = Marks()
    for i in range(5):
        t = -2.45+i*1.1
        paint.line('white', start+.25, t, start+1.28, t+.57, .39)
    paint.lay(plan, axis, road, ['white'])
    ends.append(axis.end(stop, 0, -1, 0, width))

print(round(outline.area, 1), 'm2')
plan.write('public/city/moragues.json', N, ends, dips=dips)
