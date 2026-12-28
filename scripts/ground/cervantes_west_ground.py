"""West mouth of Cardenal Cervantes. Run after hello_nails_ground.py and colom_ground.py.
Run 0298 and the street view beside c3032917CF5523B show the turn at
the shop. Estimate the curve, shaded south walk, tile size and rise.
"""
import json

from shapely.geometry import LineString

from cervantes_colom_ground import first_block
from ground_plan import Plan, Polygon, Street, laid_at


def build():
    street = Street((-563.6, 114.5), (-551.7, 122.0))
    with open(laid_at('hello_nails')) as f:
        shop = Polygon(json.load(f)['outline'][0][0])
    with open(laid_at('colom')) as f:
        crossing = Polygon(json.load(f)['outline'][0][0])
    end = street.len
    # Stop at the street-facing edge of the existing pavement.
    tip = shop.exterior.coords[2]
    far = shop.exterior.coords[1]
    ratio = (end - (tip - street.a) @ street.d) / ((far - street.a) @ street.d - (tip - street.a) @ street.d)
    seam = tuple(a + ratio * (b - a) for a, b in zip(tip, far))
    # Keep toe and seam at indices 7 and 8 for cervantes_colom_ground.py.
    toe = street.at(end, 4.7)
    # Intersect the two walk edges separately to preserve the ring order.
    edge = crossing.buffer(.001).boundary
    def meet(a, b):
        return LineString([street.at(*a), street.at(*b)]).intersection(edge).coords[0]

    left = meet((3, -3.8), (-2.1, -3.4))
    right = meet((-2.1, 4), (3, 8.5))
    outline = Polygon([street.at(8.7, -1.98), street.at(6, -4.45),
                       street.at(3, -3.8), left, right,
                       street.at(3, 8.5), street.at(8.2, 5.55), toe, seam, tip,
                       shop.exterior.coords[3]])
    assert outline.is_valid and outline.intersection(shop).area < .001
    assert outline.disjoint(crossing)
    # Colom has a continuous raised walk. Close the asphalt against it.
    start = -.65
    north = [(start, -1.66), (0, -1.68), (1.5, -1.69), (3, -1.48), (5, -.85),
             (6.6, -.38), (7.6, -.16), (8.3, -.11)]
    south = [(start, 1.9), (0, 1.88), (1.5, 1.88), (3, 2.27), (5, 3.03),
             (6, 3.23), (7, 3.24), (end, 2.96)]
    road = Polygon([street.at(*p) for p in north] + [tip, seam] +
                   [street.at(*p) for p in reversed(south)])
    walk = outline.difference(road)
    plan = Plan(outline)
    plan.lay('road', road, 0, street)
    plan.lay('panot', walk, .12, street)
    plan.kerb('granite', street, [((p - street.a) @ street.d, (p - street.a) @ street.n)
                                  for p in (seam, tip)] + north[::-1] + south, .12, .15)
    _, colom = first_block(shop, seam, toe)
    plan.write('public/city/ground/cervantes_west.json', street, [], beside=[shop, colom, crossing],
               note='Estimated corner returns, shaded pavement, panot size, kerb heights and apron at the Colom walk.')


if __name__ == '__main__':
    build()
