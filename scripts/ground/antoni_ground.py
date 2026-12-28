"""Passeig de Sant Antoni. Run python3 scripts/ground/antoni_ground.py from the root.

ICGC orto-local-rgb-vigents at 10 cm, 290 m squares centred at station 100
on A, B and C. Panoramas 7343248, 7342955, 7393988 and 7343220 show the
wall, garden, parking and kerbs. Station offsets are metres to the right.
"""
import json
from pathlib import Path

from shapely import set_precision
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

CITY = Path('public/city')
A = Street((270, 42), (411, -32))
B = Street((410, -32), (526, -193))
C = Street((526, -193), (600, -256))
TOP = .14


def exclusions():
    # Include surveys still waiting for registration. Reserve the full terrain
    # triangles touched by the circus, including the lips of the excavations.
    for path in sorted(CITY.rglob('*.json'), key=lambda p: p.stem):
        if path.stem == 'antoni':
            continue
        data = json.loads(path.read_bytes())
        if not isinstance(data, dict):
            continue
        if 'areas' in data:
            for rings in data.get('outline', []):
                yield Polygon(rings[0], rings[1:]).buffer(0)
        if path.stem == 'circus':
            for i, j, k in data['drop']:
                x, z = 4*i - 1250, 4*j - 950
                yield Polygon([(x+4, z), (x, z+4), (x+4*k, z+4*k)])
        if path.stem in ('amphitheatre', 'walls'):
            for cell in data['cells']:
                x, z = 4*(cell % 625) - 1250, 4*(cell // 625) - 950
                yield box(x, z, x+4, z+4)


def edge(start, a, b, c):
    return start + [axis.at(s, t) for axis, points in ((A,a), (B,b), (C,c)) for s,t in points]


left = edge([(239,106), (248,92), (250,80), (252,68), (256,56), (261,47)],
            [(0,-3.6), (10,-5.7), (26,-7), (48,-6.1), (86,-3.6), (116,-3.3),
             (122,-4.5), (124,-12), (131,-12), (132,-4.5), (136,-3.3), (159,-3.7)],
            [(10,1.1), (18,2.8), (57,.9), (111,-1.7), (174,-5), (195,-6), (199,-12)],
            [(4,-13), (4,-6), (11,-5.4), (24,-8), (66,-7.3), (84,-6), (104,-7)])
right = edge([(276,116), (264,99), (262,90), (262,84), (258.5,78), (259,69),
              (263,58), (268,49)],
             [(0,4), (11,1.9), (26,.1), (48,1.6), (86,3.8), (113,4.2),
              (130,4.6), (134,9), (156,9.3)],
             [(8,12), (17,10), (26,10), (29,14.4), (80,12), (131,9.4),
              (177,7.3), (182,5.4), (195,5.5)],
             [(5,5), (15,2), (25,.7), (35,3.5), (75,4.4), (99,7), (104,8)])
lane = Polygon(left + right[::-1])
assert lane.is_valid
outer = edge([(237,107), (243,95), (247,83), (250,65), (254,54), (259,44)],
             [(0,-6), (24,-10), (88,-6.7), (119,-7), (119,-11), (135,-11), (135,-7), (157,-7)],
             [(11,-1), (20,.2), (98,-3.7), (175,-8), (193,-9), (195,-11)],
             [(6,-11), (28,-14), (79,-13), (100,-10)])
inner = edge([(278,115), (270,93), (269,84), (272,67), (278,52)],
             [(8,12), (28,13), (90,16), (119,16), (154,15)],
             [(9,16), (23,17.4), (89,15), (172,11), (195,10)],
             [(9,8), (28,6), (76,9), (100,10)])
reach = Polygon(outer + inner[::-1])
assert reach.is_valid
blocked = unary_union([p for p in exclusions() if p.intersects(reach)])
free = reach.difference(houses().buffer(-.35))
free = free.difference(blocked.buffer(.006, join_style='mitre'))
outline = unary_union([p for p in polygons(free) if p.area > 5 and p.intersects(lane)])
outline = set_precision(set_precision(outline, .001), 0)
road, side = outline.intersection(lane), outline.difference(lane)
plan = Plan(outline)
plan.lay('road', road, 0, A)
plan.lay('plate', side, TOP, A)
for axis, length in [(B,198), (C,100)]:
    plan.lay('plate', side.intersection(axis.rect(0,-16,length,19)), TOP, axis)

# The pale grid crosses the pink promenade behind the planted strip.
walk = A.poly([(0,7), (24,4.1), (86,8.2), (110,8.6), (110,18), (0,18)]).intersection(side)
plan.lay('rosy', walk, TOP, A)
for s in range(10,110,4):
    plan.lay('band', walk.intersection(A.rect(s-.08,3,s+.08,18)), TOP, A)
for t in (8,12):
    plan.lay('band', walk.intersection(A.rect(0,t-.08,110,t+.08)), TOP, A)
for a,b in [(4,34), (41,101)]:
    plan.lay('ivy', A.poly([(a,1.5+.064*a), (b,1.5+.064*b),
                           (b,3+.064*b), (a,3+.064*a)]).intersection(side), TOP, A)
plan.edges(side, road, 'lime', TOP, .24)

base = Street((0,0), (1,0))
paint = Marks()
for i in range(15):
    paint.line('white', 248.5+i,90+i*.12,247.9+i,94.3+i*.12,.48)
paint.line('white',254,86,255,72,.12)
paint.line('white',255,72,259,59,.12)
paint.line('white',259,59,264.5,49.5,.12)
paint.line('white',264.5,49.5,270,42,.12)
paint.lay(plan, base, road, ['white'])
m = Marks()
for a,b in zip([(0,0),(10,-1.6),(26,-3.4),(41,-2.8),(87,0)],
               [(10,-1.6),(26,-3.4),(35,-3),(87,0),(158,0)]):
    m.line('white', *a,*b,.12)
m.zebra(35.3,39.6,-6.2,7)
m.bars([40.8],-6.5,-3,.34)
m.bars(range(124,131),-8.2,-4.5)
m.lay(plan,A,road,['white'])
m = Marks()
m.line('white',21,6,175,-1.65,.11)
m.bars(range(197,201),-8.6,-5.9)
m.dots(195,-4.6,195,3)
m.arrow(193,-3,180)
m.lay(plan,B,road,['white'])
m = Marks()
m.zebra(9,14,-5,9)
m.zebra(84,89,-6,12)
m.line('white',18,-1,76,-1.4,.11)
m.arrow(25,-.2,0)
m.lay(plan,C,road,['white'])
ends = [A.end(127,-11,0,1,8.1), B.end(198,-11,0,1,7), C.end(100,0,-1,0,10.1)]
plan.write('public/city/ground/antoni.json', A, ends, sunk=TOP, fine=.7,
           note='Parking edges under cars, kerb rise, paving modules and garden grid spacing estimated. Hidden markings, pergola and furniture omitted.')
with open(CITY/'ground/antoni.json') as f:
    saved = json.load(f)
for key in ('areas','plain','outline','clear'):
    for item in saved[key]:
        r = item['p'] if isinstance(item,dict) else item
        assert Polygon(r[0],r[1:]).is_valid, key
assert outline.intersection(blocked).area < 1e-7
