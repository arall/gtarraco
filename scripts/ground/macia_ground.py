"""Run python scripts/ground/macia_ground.py for Rambla Francesc Macià.

ICGC 5 cm ortho, axis west from the east roundabout. Panoramas 7373490
(island), 7378177/76 and 7373539/41 (two carriageways), 7378165 (grass
and raised stone edging). End the survey at the western terrain boundary.
Maliol: camera positions 7345012-15 and 7393370-71 follow s 102.8 to
102.5 before the turn. Carry the estimated mouth widths to t 60.
"""
import json

from shapely.geometry import Point, box
from shapely.ops import unary_union

from ground_plan import Marks, Street, houses, polygons
from roma_ground import RomaPlan


M = Street((-1128, -557), (-1428, -755))
TOP = .12


def build():
    with open('local/city.json') as f:
        west = json.load(f)['grid']['x0']
    centre = Point(M.at(-16.5, -.4))
    island = centre.buffer(12.8, quad_segs=32)
    promenade = M.rect(8, -10.1, 180, 11.6).buffer(-1.6).buffer(1.6)
    # The north walk flares out along the mouth of Macià Maliol i Bosch.
    roads = [centre.buffer(22.7, quad_segs=40), M.rect(-19, -19.2, 180, 20.25),
             M.poly([(96, 19), (98.4, 22), (98.5, 63), (105, 63),
                     (105, 22), (107, 19)]), M.rect(120, -37, 130, -18)]
    bounds = [centre.buffer(26.5), M.rect(-14, -30.8, 180, 28.5),
              M.rect(96, 24, 108, 60), M.rect(118, -34, 132, -24)]
    # The grid clips the west half of this mouth before its last section.
    ends = [M.end(101.75, 60, 0, -1, 6.5), M.end(120.8, -34, 0, 1, 3.2)]
    # Short approaches: Companys, Vidal i Barraquer and República Argentina.
    for a, b, half in [((-30, -12), (-49, -14), 5), ((-30, 12), (-49, 13.5), 5),
                       ((-14, -18), (-9, -42), 6), ((-24, 16), (-23, 35), 4),
                       ((-13, 17), (-14, 35), 3.6)]:
        axis = Street(M.at(*a), M.at(*b))
        roads.append(axis.rect(0, -half, axis.len + 2, half))
        bounds.append(axis.rect(0, -half - 2, axis.len, half + 2))
        if b[0] != -49:  # Companys continues both carriageways.
            ends.append(axis.end(axis.len, 0, -1, 0, half + 2))
    free = unary_union(bounds).intersection(box(west, -950, 0, 0)).difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 4])
    carriageway = unary_union(roads).difference(island.union(promenade))
    walks = outline.difference(carriageway).buffer(-.003).buffer(.003)
    road = outline.intersection(carriageway)
    plan = RomaPlan(outline)
    plan.lay('road', outline, 0, M)
    plan.lay('panot', walks, TOP, M)
    plan.lay('lawn', island, TOP, M)
    plan.lay('rosy', promenade, TOP, M)
    for a, b in [(-10.1, -7.15), (8.35, 11.6)]:
        for start, stop in [(8, 13), (19, 109), (116, 180)]:
            plan.lay('lawn', M.rect(start, a, stop, b).intersection(promenade), TOP, M)
    plan.edges(walks, road, 'lime', TOP, .23)

    paint = Marks()
    dips = []
    for left, right in [(-19.2, -10.1), (11.6, 20.25)]:
        for s in (16, 112.5):
            paint.zebra(s - 2.5, s + 2.5, left + .7, 8)
            for t, sign in [(left, -1), (right, 1)]:
                dips.append([*M.at(s, t), *(M.n * sign), 2.5, 1.2, .025])
        for start, stop in [(20, 108), (117, 176)]:
            t = -13.6 if left < 0 else 15
            paint.line('white', start, t, stop, t, .11, 2.5, 5)
    paint.bars(range(99, 105), 23.5, 27.3)
    paint.arrow(74, -12, 180)
    paint.arrow(74, -15.25, 180)
    paint.line('blue', 118, 18.15, 170, 18.15, .1, 1, .6)
    paint.lay(plan, M, road, ['white', 'blue'])
    ends.append([west, M.a[1] + (west - M.a[0]) * M.d[1] / M.d[0], 1, 0, 42])
    plan.write('public/city/ground/macia.json', M, ends, sunk=TOP, dips=dips,
               note='Estimated slab pattern, kerb heights, gaps in grass under trees and paint behind vehicles. Maliol widths extrapolated from the mouth to the bend. Short roundabout approaches simplified. Clipped at terrain grid x0.')


if __name__ == '__main__':
    build()
