"""Passeig Maritim de Rafael Casanova east of the Balco seafront.
Read on ICGC local orthophoto 300_140_500_340_5 (5 cm), resampled along A.
The railway is beyond the planted strip; stop short of the waterfront wall
and the stairs at s=158. Kerb height, paving units and edges hidden by cars
or crowns are estimates. No changes to the shore or the monument terrain.
East extension: 10 cm ICGC ortho tiles at (460,60), (720,60), (980,60),
280 m square. Follow the visible promenade past the covered Miracle road,
then the hairpin, fort and upper street to the eastern limit of the terrain.
Do not project asphalt onto the roof. Widths under shadows are interpolated.
"""
import json

from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, laid_at, smooth

A = Street((300, 326), (480, 241))
TOP = .12
land = [(2, -3.4), (23, -4.45), (43, -5.3), (57, -5.55), (69, -6.05),
        (92, -6), (115, -6.1), (135, -6), (151, -4.7), (166, -3.3), (188, -2.35), (200, -1.65)]
sea = [(2, 12.6), (9, 12.65), (25, 14.6), (44, 15.65), (82, 16.65), (126, 17.1),
       (155, 17.45), (158, 16.4), (161, 16.4), (180, 19.1), (200, 21)]
left = [(2, -2.95), (23, -3.95), (43, -4.8), (57, -5.05), (69, -5.65), (77, -5.7),
        (78.4, -4), (110, -3.7), (134, -3.45), (154, -1.65), (156, .35),
        (164, .95), (181, 2.1), (200, 3.55)]
right = [(2, 7.3), (24, 6.35), (49, 5.35), (66, 4.95), (75, 4.7),
         (92, 4.75), (122, 5.2), (143, 5.85), (163, 7.25), (181, 8.6), (200, 10.1)]
centre = [(2, .8), (24, -.25), (46, -1.08), (54, -.95), (66, .35), (82, 1.17),
          (110, 1.45), (132, 1.95), (155, 3.6), (179, 5.3), (200, 6.8)]


def band(a, b):
    return A.poly([*a, *reversed(b)])


outline = band(land, sea)
road = band(left, right)
assert outline.is_valid and outline.buffer(.0001).covers(road)
plan = Plan(outline)
plan.lay('sandy', outline, TOP, A)
plan.lay('rosy', band(land, left), TOP, A)
plan.lay('redtile', band(right, [(s, min(t + 4.65, 16)) for s, t in right]), TOP, A)
plan.lay('slab', band(right, [(s, t + 1.2) for s, t in right]), TOP, A)

# Alternating sawtooth bands on the railway side, interrupted at the crossing.
for run in (range(78, 156, 2), range(170, 201, 2)):
    waves = []
    for s in run:
        waves.append(LineString([(s + .55 * (i % 2), -7 + i * .65) for i in range(18)]))
    plan.lay('evenpale', A.shape(unary_union(waves).buffer(.48, join_style='mitre')).intersection(band(land, left)), TOP, A)

plan.lay('road', road, 0, A)
plan.kerb('lime', A, left[::-1], TOP, .23)
plan.kerb('lime', A, right, TOP, .23)
m = Marks()
bike = [(2, 4.85), (25, 3.65), (49, 2.72), (52.2, 2.6), (60.3, -6),
        (68, -5.9), (77, -2), (64, -4.1), (56.7, 3.95), (55, 4.5), (2, 7.2)]
m.add('red', Polygon(bike))
m.line('white', 2, 6.02, 51, 3.72, .15, 1, 1)
m.line('white', 2, 4.85, 52.2, 2.6, .16)
for a, b in zip(centre, centre[1:]):
    m.add('white', LineString([a, b]).buffer(.14 if a[0] < 54 else .065, cap_style='flat').difference(Polygon(bike)))
for s, t in [(52.2, 2.6), (56.7, 3.95)]:
    m.line('white', s, t, s + 7.9, t - 8.4, .45, .55, .46)
m.line('white', 51.7, -.75, 51.7, 2.36, .44)
m.line('white', 63.2, -3.9, 63.2, -.15, .42)
m.arrow(45, .75, 0)
m.arrow(50, -3.05, 180)
m.arrow(69.7, -1.3, 184)
m.add('white', Polygon([(68, -5.65), (77.1, -5.65), (78.3, -1.9)]))
for s in (70, 72, 74, 76):
    m.line('patch', s, -5.65, s + 1.65, -4.1 + (s - 70) * .32, .22)
for i in range(6):
    m.line('white', 165.15, 1.5 + i, 170, 1.86 + i, .45)
m.line('white', 163.2, 4.35, 162.95, 7.1, .2)
m.line('white', 171.5, 1.55, 171.3, 4.55, .2)
m.lay(plan, A, road, ['patch', 'white', 'red'])

# World coordinates below. The first section runs up to the west portal.
W = Street((0, 0), (1, 0))
old = outline
west_axis = LineString([A.at(200, 6.8), (525, 232.6), (568, 217), (600, 205.8),
                        (620, 198.5), (631, 195.7), (642, 195.2), (655, 195.2)])
rail = [A.at(200, 3.55), (525, 229.1), (568, 213.6), (599, 202.5), (620, 195.2),
        (630, 192.4), (642, 191.8), (655, 191.8)]
beach = [A.at(200, 10.1), (525, 236.1), (568, 220.5), (601, 209), (621, 201.8),
         (632, 199.1), (642, 198.6), (655, 198.6)]
inland = [A.at(200, -1.65), (494, 237.1), (525, 226.4), (568, 211), (599, 199.9),
          (620, 192.6), (630, 190), (642, 189.4), (655, 189.4)]
shore = [A.at(200, 21), (513, 255), (548, 242.6), (575, 234.8), (615, 229.5),
         (635, 227), (635, 207.8), (655, 207.8)]
west = Polygon(inland + shore[::-1])
west_road = Polygon(rail + beach[::-1])
# The narrow walk lies seaward of the covered roadway, clear of the roof.
walk = LineString([(635, 225.4), (662, 225.2), (743, 224), (802, 223), (855, 221.1), (868, 218)])

# Centre of the two lanes at the eastern portal, around the garden and
# back past the fort. Rounding retains the measured portal and terminal.
east_axis = LineString(smooth([(805, 187.4), (815, 187.4), (822, 189.2), (842, 200.4),
    (865, 214), (889, 229.7), (919, 252), (947, 274.2), (966, 289.7),
    (978, 295.6), (990, 295.8), (1002, 291.5), (1012, 281), (1016, 269),
    (1014, 256), (1008, 246), (998, 239), (972, 228), (945, 216.8),
    (926, 207.5), (907, 193.7), (892, 179.5), (883, 165), (883, 151),
    (889, 140), (905, 125), (918, 115), (924, 113), (931, 113.8),
    (938, 116.9), (947, 128.3), (964, 148), (976, 159.5), (992, 164.5),
    (1015, 163), (1039, 163.6), (1066, 166), (1098, 172), (1128, 180.4),
    (1165, 193.6), (1192, 204.4), (1205, 208), (1218, 208), (1247, 203.8)]))
east_road = east_axis.buffer(3.24, cap_style='flat', join_style='mitre')
east = east_axis.buffer(5.15, cap_style='flat', join_style='mitre')
footprint = walk.buffer(2.28, cap_style='flat')
walkway = footprint.difference(west.union(east))
walk = walk.difference(east)
assert east_axis.is_simple and east.is_valid
parts = [old, west, walkway, east]
assert all(p.is_valid for p in parts)
outline = unary_union([old, west, footprint, east])
assert abs(outline.area - sum(p.area for p in parts)) < .001
assert outline.geom_type == 'Polygon' and outline.is_valid
plan.outline = outline
plan.lay('sandy', west, TOP, W)
plan.lay('slab', walkway, TOP, W)
plan.lay('redtile', walk.buffer(1.05, cap_style='flat').intersection(walkway).intersection(box(635, 210, 802, 230)), TOP, W)
plan.lay('slab', east, TOP, W)
plan.lay('rosy', Polygon(inland + rail[::-1]), TOP, W)
plan.lay('redtile', LineString(beach).buffer(4.65).intersection(west).intersection(box(470, 200, 575, 270)), TOP, W)
plan.lay('slab', LineString(beach).buffer(1.2).intersection(west), TOP, W)
for surface in [west_road, east_road]:
    plan.lay('road', surface, 0, W)
plan.kerb('lime', W, rail[::-1], TOP, .23)
plan.kerb('lime', W, beach, TOP, .23)
for sign in (-1, 1):
    edge = list(east_axis.offset_curve(sign*3.24, join_style='mitre').coords)
    plan.kerb('lime', W, edge[::sign], TOP, .23)

# Continuation of the stepped two-tone sidewalk by the railway and portals.
for start, stop, lo, hi in [(484, 619, 190, 245), (805, 877, 180, 230)]:
    waves = [LineString([(x+.52*(i%2), lo+i*.65) for i in range(int((hi-lo)/.65))])
             for x in range(start, stop, 2)]
    strip = Polygon(inland + rail[::-1]) if start == 484 else east.difference(east_road.buffer(.25))
    plan.lay('evenpale', unary_union(waves).buffer(.43, join_style='mitre').intersection(strip), TOP, W)

paint = Marks()
paint.add('white', west_axis.buffer(.065, cap_style='flat'))
paint.add('white', east_axis.buffer(.065, cap_style='flat'))
paint.lay(plan, W, west_road.union(east_road), ['white'])

def terminal(line, beginning, half):
    a, b = list(line.coords)[:2] if beginning else list(line.coords)[-2:][::-1]
    return Street(a, b).end(0, 0, 1, 0, half)

print('visible centre lines, metres:', [round(line.length, 2) for line in
      (LineString(centre), west_axis, walk, east_axis)])

# Check against the same 4 m terrain cell indices as balco.py.
grid = json.load(open('public/city/city.json'))['grid']
for name in ('amphitheatre', 'seafront', 'balco'):
    data = json.load(open(laid_at(name)))
    for cell in data.get('site', data)['cells']:
        j, i = divmod(cell, grid['nx'] - 1)
        x, z = grid['x0'] + i * 4, grid['z0'] + j * 4
        assert not outline.intersects(box(x, z, x + 4, z + 4)), (name, x, z)

ends = [A.end(2, 4, 1, 0, 10), terminal(west_axis, False, 13),
        terminal(east_axis, True, 6), terminal(east_axis, False, 6)]
dips = [[*A.at(167.5, t), *(A.n * sign), 2.6, 1.55, .02] for t, sign in ((1.2, -1), (7.6, 1))]
for a, b, length in [((627.3, 196.6), (632, 195.5), 4.7), ((824, 190.6), (829, 193.3), 5),
                     ((874, 219.9), (879, 223.1), 5.2), ((943, 123.6), (947, 128.4), 3.6)]:
    street = Street(a, b)
    bars = Marks()
    bars.zebra(-length/2, length/2, -2.55, 6)
    bars.lay(plan, street, west_road.union(east_road), ['white'])
    for sign in (-1, 1):
        dips.append([*street.at(0, sign*3.24), *(street.n*sign), length/2-.45, 1.5, .02])
plan.write('public/city/ground/casanova.json', A, ends, sunk=TOP, dips=dips)
