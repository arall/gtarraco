"""The ways of the trains: writes public/city/railway.json from OpenStreetMap (ODbL), asked for at Overpass.

python3 scripts/street/railway.py [answer of Overpass kept as a file]

{ more: [[[x, z] ...] ...], routes: { name: [[x, z] ...] } }
`more`: tracks that public/city/city.json lacks and that join those it has. `routes`: the through tracks in the direction of travel.
Read there: tracks, their numbers and directions (railway:preferred_direction, west of the town). Which train uses which: scripts/street/timetable.mjs.
"""
import heapq
import json
import math
import sys
import urllib.parse
import urllib.request

import numpy as np

source = open('scripts/city/build_city.py').read()   # its projection, without running the rest
space = {'np': np}
exec(source[source.index('def utm('):source.index('def inverse_utm(')], space)
ASK = '[out:json][timeout:80];way[railway=rail](41.095,1.205,41.135,1.285);out geom tags;'
# Places the trains go through, in order; between them the shortest way that a train can take. West is Reus, Salou and the port, east Barcelona.
REUS_OUT, REUS_IN, SALOU, SPUR = (-1327.06, 602.94), (-1327.38, 606.6), (-1328.23, 630.17), (-420.42, 754.03)
PORT = (-2751.99, 1588.62)
EAST_IN, EAST_OUT, VIA = (1586.81, -266.64), (1588.42, -263.61), {1: (-92.19, 548.77), 2: (-89.1, 552.5), 3: (-154.97, 584.22), 5: (-157.2, 581.4), 6: (-82.25, 560.59), 8: (-16.28, 518.12)}
ROUTES = {
    'east_1_reus': [EAST_IN, VIA[1], REUS_OUT], 'east_1_salou': [EAST_IN, VIA[1], SALOU],
    'reus_2_east': [REUS_IN, VIA[2], EAST_OUT], 'salou_2_east': [SALOU, VIA[2], EAST_OUT],
    'reus_3': [REUS_IN, VIA[3]], '3_reus': [VIA[3], REUS_OUT], 'reus_5': [REUS_IN, VIA[5]], '5_reus': [VIA[5], REUS_OUT],
    'salou_6': [SALOU, VIA[6], (46.37, 467.13)], '6_salou': [(46.37, 467.13), VIA[6], SALOU],
    'salou_spur': [SALOU, SPUR], 'spur_salou': [SPUR, SALOU], 'port_spur': [PORT, SPUR], 'spur_port': [SPUR, PORT],
    'via_8': [(-251.21, 707.84), VIA[8]], 'via_10': [(-282.0, 724.23), (-258.15, 715.09), (-239.09, 704.92), (-217.83, 688.73), (-140.27, 624.37), (1.23, 510.12), (65.0, 460.72)],
}

if len(sys.argv) > 1:
    answer = json.load(open(sys.argv[1]))
else:
    ask = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': ASK}).encode(), {'User-Agent': 'gtarraco'})
    answer = json.load(urllib.request.urlopen(ask, timeout=100))


def place(q):
    e, n = space['utm'](q['lat'], q['lon'])
    return round(float(e) - 353450, 2), round(4553150 - float(n), 2)


ways = [[place(q) for q in e['geometry']] for e in answer['elements'] if e['tags'].get('railway') == 'rail' and 'tunnel' not in e['tags']]
links = {}
for p in ways:
    for a, b in zip(p, p[1:]):
        links.setdefault(a, set()).add(b)
        links.setdefault(b, set()).add(a)


def nearest(q):
    best = min(links, key=lambda p: math.dist(p, q))
    if math.dist(best, q) > 1:
        sys.exit(f'no track at {q}: OpenStreetMap has changed, look at ROUTES')
    return best


def ways_from(a, before, goal):
    """The shortest way from a to the goal without a turn of more than 15 degrees; `before` is where the train comes from."""
    seen, heap = {}, [(0, a, before, None)]
    while heap:
        d, p, last, key = heapq.heappop(heap)
        if (p, last) in seen:
            continue
        seen[p, last] = key
        if p == goal:
            out, k = [], (p, last)
            while k:
                out.append(k[0])
                k = seen[k]
            return out[::-1]
        for q in links[p]:
            if q == last:
                continue
            if last:
                turn = math.atan2(q[1] - p[1], q[0] - p[0]) - math.atan2(p[1] - last[1], p[0] - last[0])
                if abs(math.degrees(math.atan2(math.sin(turn), math.cos(turn)))) > 15:
                    continue
            if (q, p) not in seen:
                heapq.heappush(heap, (d + math.dist(p, q), q, p, (p, last)))
    sys.exit(f'no way from {a} to {goal}')


routes = {}
for name, stops in ROUTES.items():
    stops = [nearest(q) for q in stops]
    line = [stops[0]]
    for b in stops[1:]:
        line += ways_from(line[-1], line[-2] if len(line) > 1 else None, b)[1:]
    keep = [i for i, p in enumerate(line) if p[0] > -1330]   # the port lies far outside the map
    line = line[max(0, keep[0] - 1):keep[-1] + 2]
    routes[name] = line
    print(name, len(line), 'points', round(sum(math.dist(a, b) for a, b in zip(line, line[1:]))), 'm')

have = {frozenset((tuple(a), tuple(b))) for r in json.load(open('public/city/city.json'))['rails'] for a, b in zip(r, r[1:])}
known = {p for pair in have for p in pair}
old = lambda p: any(math.dist(a, p[0]) < 0.5 and math.dist(b, p[1]) < 0.5 or math.dist(b, p[0]) < 0.5 and math.dist(a, p[1]) < 0.5 for a, b in map(tuple, have))
fresh = [p for p in ways if not old(p)]
more, grown = [], True
while grown:   # one missing track may hang on another
    ends = known | {q for p in more for q in (p[0], p[-1])}
    on = lambda q: any(math.dist(p, q) < 0.5 for p in ends)
    new = [p for p in fresh if p not in more and abs(p[0][0]) < 1240 and abs(p[-1][0]) < 1240 and (on(p[0]) or on(p[-1])) and p[0][1] < 760 and p[-1][1] < 760]
    more += new
    grown = bool(new)
print('tracks added:', [(p[0], p[-1]) for p in more])
json.dump({'more': more, 'routes': routes}, open('public/city/railway.json', 'w'), separators=(',', ':'))
