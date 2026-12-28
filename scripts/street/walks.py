"""Where people walk: writes public/people/walks.json from OpenStreetMap (ODbL).

python3 scripts/street/walks.py [folder with map*.osm, else data]

{ nodes: [[x, z] ...], edges: [[node, node, busy, half width] ...] }. Ways for walkers (footway, pedestrian, steps, living streets) are taken as they are;
along other streets the pavement on both sides is worked out from the width of the road, and left out where a house stands. Ends that lie close are joined,
which is where people cross. GUESSED: how busy each kind of way is, and the place of the pavements.
"""
import json
import math
import sys

import numpy as np

sys.argv = [sys.argv[0], *(sys.argv[1:] or ['data'])]
text = open('scripts/street/parking.py').read()
space = {'__name__': 'parking'}
exec(text[text.index('import glob'):text.index("DRIVEN =")], space)   # the reading of the map
ways, place, nodes = space['ways'], space['place'], space['nodes']
city = json.load(open('public/city/city.json'))
houses = {}
for b in city['buildings']:
    ring = np.array(b['r'][0]).reshape(-1, 2)
    p = (ring.tolist(), ring.min(0), ring.max(0))
    for i in range(int(p[1][0] // 40), int(p[2][0] // 40) + 1):
        for j in range(int(p[1][1] // 40), int(p[2][1] // 40) + 1):
            houses.setdefault((i, j), []).append(p)
def within(ring, x, z):
    odd, j = False, len(ring) - 1
    for i, (ax, az) in enumerate(ring):
        bx, bz = ring[j]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
            odd = not odd
        j = i
    return odd
def housed(x, z, r=0.0):
    return any(within(h, x + a, z + b) for h, _, _ in houses.get((int(x // 40), int(z // 40)), ()) for a, b in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r)))
free = lambda a, b, r: not any(housed(a[0] + (b[0] - a[0]) * t / 6, a[1] + (b[1] - a[1]) * t / 6, r) for t in range(7))

BUSY = {'pedestrian': (4, 1.8), 'living_street': (2.5, 1.0), 'footway': (1.5, 0.7), 'steps': (1.2, 0.6), 'path': (0.3, 0.4)}
ROAD = {'primary': 1.2, 'secondary': 1.5, 'tertiary': 1.2, 'residential': 1.0}
out, index, edges = [], {}, []
def node(x, z, key):
    if key not in index:
        index[key] = len(out)
        out.append([round(x, 1), round(z, 1)])
    return index[key]
inside = lambda p: -1230 < p[0] < 1230 and -930 < p[1] < 930
ends = []
for way, (refs, t) in ways.items():
    kind = t['highway']
    if not all(r in nodes for r in refs) or t.get('tunnel') == 'yes' or t.get('access') in ('private', 'no'):
        continue
    pts = [place(r) for r in refs]
    if kind in BUSY and t.get('area') != 'yes':
        for (a, p), (b, q) in zip(zip(refs, pts), zip(refs[1:], pts[1:])):
            if inside(p) and inside(q) and (free(p, q, 0.1) or t.get('tunnel') == 'building_passage'):
                edges.append([node(*p, a), node(*q, b), *BUSY[kind]])
    elif kind in ROAD:
        lanes = int(t['lanes']) if t.get('lanes', '').isdigit() else 0
        wide = max((4.2 if kind == 'residential' else 6.5) if t.get('oneway') == 'yes' else 6.5, lanes * 3.2)
        for side in (-1, 1):
            last = None
            for i, p in enumerate(pts):
                a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
                l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
                nx, nz = -(b[1] - a[1]) / l * side, (b[0] - a[0]) / l * side
                spot = next((q for o in (3.4, 2.4, 1.5, 0.9) for q in [(p[0] + nx * (wide / 2 + o), p[1] + nz * (wide / 2 + o))] if not housed(*q, 0.7)), None)
                n = node(*spot, (way, side, i)) if spot and inside(spot) else None
                if n is not None and last is not None and free(out[last], out[n], 0.3):
                    edges.append([last, n, ROAD[kind], 0.6])
                if n is not None and i in (0, len(pts) - 1):
                    ends.append(n)
                last = n
spots = np.array(out)
linked = {tuple(sorted(e[:2])) for e in edges}
for n in ends:   # the corners
    d = np.hypot(*(spots - spots[n]).T)
    for m in np.argsort(d)[1:5]:
        k = tuple(sorted((n, int(m))))
        if d[m] < 11 and k not in linked and free(out[n], out[m], 0.3):
            linked.add(k)
            edges.append([n, int(m), 0.3, 0.5])
edges = [e for e in edges if e[0] != e[1]]

# Closed gate in src/yards/palma_gate.js. Keep the approaches on both sides.
palma_crossing = {(89.8, -78.9), (92.1, -77.6)}
edges = [e for e in edges if {tuple(out[e[0]]), tuple(out[e[1]])} != palma_crossing]

# Lleida: split the OSM centreline after corner linking so no shortcut crosses
# the market ramp (s=-1..16, t=3.15..7.25 in src/landmarks/market_ramp.js).
def lleida(s, t):
    length = math.hypot(16.24, 10.38)
    return node(-496.31 + (16.24*s + 10.38*t)/length,
                144.84 + (16.24*t - 10.38*s)/length, ('lleida', s, t))

soler, crossing = index.get('822206853'), index.get('822206871')
for i, (a, b, busy, half) in enumerate(edges):
    if {a, b} == {soler, crossing}:
        fork = lleida(24, 4.1)
        edges[i] = [soler, fork, busy, half]
        for t in (1.6, 8.8):
            path = [fork, lleida(18, t), lleida(-3, t), crossing]
            for u, v in zip(path, path[1:]):
                edges.append([u, v, busy / 2, 0.5])
        break

# The diagonal pavement also clips the mouth. Join both side paths before it.
corners = [index.get(('68286811', -1, i)) for i in (1, 2)]
for i, (a, b, busy, half) in enumerate(edges):
    if [a, b] == corners and ('lleida', -3, 1.6) in index:
        left, right = lleida(-3, 1.6), lleida(-3, 8.8)
        edges[i] = [a, right, busy, half]
        edges.extend([[left, a, busy, half], [right, b, busy, half]])
        break

json.dump({'nodes': out, 'edges': edges}, open('public/people/walks.json', 'w'), separators=(',', ':'))
total = lambda f: sum(math.dist(out[e[0]], out[e[1]]) for e in edges if f(e)) / 1000
print(f'{len(out)} places, {len(edges)} stretches, {total(lambda e: True):.0f} km; for walkers only {total(lambda e: e[2] in (4, 2.5, 1.5, 1.2) and e[3] != 0.6):.0f} km')
for name, x, z in (('Rambla Nova', -204, 56), ('Font', 88, -58), ('Balco', 146, 288), ('Major', 254, -196), ('Unio', -177, 113)):
    print(name, round(sum(math.dist(out[a], out[b]) * w for a, b, w, _ in edges if math.hypot(out[a][0] - x, out[a][1] - z) < 60)))
