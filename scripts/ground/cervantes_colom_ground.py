"""Cardenal Cervantes, after hello_nails, cervantes_west and soler.
Kerb traces from local panoramas, parking and junction limits from the
orthophoto. Estimate panot size, rise and the edge behind parked cars.
Both blocks meet the shared Lleida crossing.
"""
import json

from shapely.geometry import Point

from ground_plan import LineString, Marks, Plan, Polygon, Street, laid_at
from lleida_cross_ground import crossing


def neighbour(name):
    with open(laid_at(name)) as f:
        return Polygon(json.load(f)['outline'][0][0])


def first_block(shop, seam, toe):
    st = Street((-551.7, 122), (-494.7, 157.1))
    # The north frontage steps back at the far end of the shop strip.
    first = Polygon([seam, shop.exterior.coords[1], shop.exterior.coords[0], st.at(10, -5.8),
                     st.at(38, -6.8), st.at(38, -3.9), st.at(50, -4.1),
                      st.at(50, 3.8), st.at(30, 4.15), toe])
    return st, first


def build():
    west = neighbour('cervantes_west')
    shop = neighbour('hello_nails')
    seam, toe = west.exterior.coords[8], west.exterior.coords[7]
    st, first = first_block(shop, seam, toe)
    tip = shop.exterior.coords[1]
    lane = Polygon([seam, tip, st.at(11, -1.46), st.at(28.6, -1.75),
                    st.at(43.6, -2.3), st.at(51, -2.53), st.at(51, 1.68),
                    st.at(43.6, 1.9), st.at(28.6, 2.4), st.at(9, 2.7),
                    st.at(-1, 2.99), st.at(-1, -.44)])
    # Use the published Soler cut and mirror its fade while that end exists.
    with open(laid_at('soler')) as f:
        soler = json.load(f)
    mouth = st.rect(111, -7, 113, 7)
    done = next(p for p in (Polygon(r[0], r[1:]) for r in soler['outline']) if p.intersects(mouth))
    cut = LineString([p for p in done.exterior.coords[:-1] if mouth.contains(Point(p))])
    north_end, south_end = sorted(cut.coords, key=lambda p: (p - st.a) @ st.n)
    ends = [[x, z, -dx, -dz, half] for x, z, dx, dz, half in soler['ends']
            if cut.distance(Point(x, z)) < .01]
    # Run 1365, 2447.78 to 2451.06: the scooter bay continues past no. 29
    # to the yellow box. The works fence hides the opposite walk.
    second = Polygon([st.at(69, -3.3), st.at(72.5, -4.6), st.at(92.7, -5.5),
                      north_end, south_end, st.at(92.7, 5.5), st.at(72, 6.7), st.at(69, 5.8)])
    assert second.intersection(done).area < .001 and second.boundary.intersection(cut).length > 12
    bay = st.poly([(68, -1.4), (70, -1.55), (72.5, -2.8),
                   (88, -3.6), (100, -3.99), (113, -4.087),
                   (113, 1.734), (100, 1.56), (90, 1.55),
                   (73, 2.55), (68, 2.7)])
    outline = first.union(second)
    road = first.intersection(lane).union(second.intersection(bay))
    walk = outline.difference(road)
    plan = Plan(outline)
    plan.lay('road', road, 0, st)
    plan.lay('panot', walk, .12, st)
    marks = Marks()
    north = LineString([seam, tip, *list(lane.exterior.coords)[2:5]])
    south = LineString(list(lane.exterior.coords)[7:11][::-1])
    for edge, offset in [(north, .12), (south, -.12)]:
        marks.add('yellow', LineString([((p - st.a) @ st.d, (p - st.a) @ st.n + offset)
                                       for p in edge.coords]).buffer(.045, cap_style='flat', join_style='mitre'))
    # Straight ahead or right, before Ricote.
    marks.arrow(39, -.1, 0)
    marks.line('white', 40, -.1, 40, .88, .14)
    marks.add('white', Polygon([(39.64, .82), (40.36, .82), (40, 1.45)]))
    marks.line('white', 72.5, -.8, 100, -2.17, .1, 1, .6)
    marks.line('white', 100, -2.17, 112, -2.28, .1, 1, .6)
    marks.line('yellow', 73, 2.39, 90, 1.39, .13, 1, .55)
    marks.line('yellow', 90.05, 1.39, 112, 1.52, .13, 1, .55)
    marks.lay(plan, st, road, ['white', 'yellow'])
    things = []
    for s in range(12, 39, 2):
        t = (north.intersection(LineString([st.at(s, -4), st.at(s, 0)])).coords[0] - st.a) @ st.n
        x, z = st.at(s, t - .34)
        things.append(['pilona', round(x, 3), round(z, 3), 0])
    # Clip only the long edges: the free ends carry no transverse kerb.
    for surface, strip, split in [(first, lane, 6), (second, bay, 6)]:
        ring = list(strip.exterior.coords)[:-1]
        for edge in (ring[:split], ring[split:-1] if strip is lane else ring[split:]):
            line = LineString(edge).intersection(surface.buffer(.001))
            plan.kerb('granite', st, [((p - st.a) @ st.d, (p - st.a) @ st.n)
                                      for p in reversed(line.coords)], .12, .15)
    plan.write('public/city/ground/cervantes_colom.json', st, ends,
               beside=[west, shop, crossing().intersection(outline.buffer(2)), done.intersection(mouth)],
               things=things, note='Estimated bollard spacing, paint lengths, shaded kerbs, scooter bay depth, south walk behind works fence, panot size and kerb rise.')


if __name__ == '__main__':
    build()
