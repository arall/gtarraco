"""Run after font_ground.py and rambla_vella_ground.py.

Rera Sant Domènec: kerbs from the ground projections of 7400082–90,
7344108–9 and 7344385–6. Carreró de La Palma: gated at both ends
(7355856–7, 7396777–8); pale paving and a square cover behind the east gate.
"""
import json

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from ground_plan import Plan, Street, houses, laid_at, polygons

R = Street((-27.6, -147.4), (-50.76, -104.21))
P = Street((89.8, -78.9), (138.5, -51.6))
TOP = .13


def neighbour(name):
    with open(laid_at(name)) as f:
        return unary_union([Polygon(r[0], r[1:]).buffer(0) for r in json.load(f)['outline']])


font = neighbour('font')
vella = neighbour('rambla_vella')
done = font.union(vella)
built = houses()


def passage(axis, start, end, width):
    reach = axis.rect(start, -width, end, width)
    free = max(polygons(reach.difference(built)), key=lambda g: g.area)
    # Allow for millimetre rounding in Plan.write; the mesh adds 3 mm at seams.
    cut = free.buffer(.7, join_style='mitre').intersection(reach).difference(done.buffer(.001, join_style='mitre'))
    return cut.buffer(-.008, join_style='mitre').buffer(.008, join_style='mitre').simplify(.0002)


rera = passage(R, -6, 51, 3.6)
palma = passage(P, 3, 53, 2)
outline = rera.union(palma)
plan = Plan(outline)
road = R.poly([(-7, -2.05), (5, -2), (25, -2.08), (41, -2.15), (50, -2.04),
               (50, 2.08), (42, 1.77), (30, 1.16), (20, 1.05), (6, 1.31),
               (1, 1.36), (-7, 2)]).intersection(rera)
side = rera.difference(road)
plan.lay('road', road, 0, R)
plan.lay('panot', side, TOP, R)
plan.iron('cover', R, [(5.5, -2.68, .47), (43.22, 2.12, .32)], TOP)
plan.edges(side, road, 'lime', TOP, .18)
plan.lay('sandy', palma, TOP, P)
plan.iron('cover', P, [(51.1, -.62, .35)], TOP)

# Keep the existing fades of Rera at the junctions; both ends of Palma
# meet continuous paving at terrain height, without a fade.
ends = [R.end(-6, 0, 1, 0, 4), R.end(49, 0, -1, 0, 4)]
for axis in (R, P):
    assert outline.union(done).buffer(.002).covers(LineString([axis.a, axis.b]))
assert outline.intersection(done).area < 1e-6
plan.write('public/city/ground/rera.json', R, ends, sunk=TOP, fine=.55,
           beside=[font.intersection(palma.buffer(.4))],
           note='Palma: pale flags inferred through the gated interior; cover position approximate. Rera: kerb rise and pavement tile estimated.')
