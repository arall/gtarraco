"""The lanes that traffic drives on: writes public/cars/roads.json from OpenStreetMap (ODbL). Then run scripts/street/lanes.mjs, which fits them between kerbs and parked cars.

python3 scripts/street/roads.py [folder with map*.osm, else data]

{ lanes: [{ k kind, w way, v km/h, a, b nodes, i, n which lane from the right and of how many, p [[x, z] ...], stop [metres, group, axis], give 1 | 2 }],
  nodes: { node: how many ways meet }, no: [[way, node, way] ...], only: [[way, node, way] ...], groups: how many groups of traffic lights }
Read there: ways, directions, lanes, lights, give way (1) and stop (2), forbidden turns, speeds where given. GUESSED: width of a lane, other speeds, which lights
change together (those less than 30 m apart, in two axes). Left out: motorways, tunnels, bridges, private ways, car parks: the game has no road there.
"""
import collections
import glob
import json
import math
import sys
import xml.etree.ElementTree as ET

import numpy as np

folder = sys.argv[1] if len(sys.argv) > 1 else 'data'
source = open('scripts/city/build_city.py').read()   # its projection, without running the rest
space = {'np': np, 'E0': 353450.0, 'N0': 4553150.0}
exec(source[source.index('def utm('):source.index('def inverse_utm(')], space)
SPEED = {'primary': 45, 'secondary': 40, 'tertiary': 35, 'residential': 28, 'unclassified': 30, 'living_street': 14, 'service': 14}
KIND = lambda k: k.replace('_link', '')
STEP, LANE, EDGE = 4, 3.2, (1235, 935)

nodes, ways, turns = {}, {}, {}
for f in sorted(glob.glob(f'{folder}/map*.osm')):
    for e in ET.parse(f).getroot():
        t = {k.get('k'): k.get('v') for k in e.findall('tag')}
        if e.tag == 'node':
            nodes[e.get('id')] = (float(e.get('lat')), float(e.get('lon')), t)
        elif e.tag == 'way' and KIND(t.get('highway', '')) in SPEED:
            ways[e.get('id')] = ([n.get('ref') for n in e.findall('nd')], t)
        elif e.tag == 'relation' and t.get('type') == 'restriction' and t.get('restriction'):
            m = {q.get('role'): q.get('ref') for q in e.findall('member')}
            if {'from', 'via', 'to'} <= m.keys():
                turns[e.get('id')] = (t['restriction'], m['from'], m['via'], m['to'])
def place(ref):
    e, n = space['utm'](*nodes[ref][:2])
    return float(e) - 353450.0, 4553150.0 - float(n)
def open_to_all(t):
    return not (t.get('tunnel', 'no') != 'no' or t.get('bridge', 'no') != 'no' or t.get('area') == 'yes' or t.get('service') in ('parking_aisle', 'driveway', 'drive-through')
                or any(t.get(k) in ('no', 'private') for k in ('access', 'motor_vehicle', 'vehicle')))
ways = {w: (refs, t) for w, (refs, t) in ways.items() if open_to_all(t) and all(r in nodes for r in refs)}
met = collections.Counter()
for refs, _ in ways.values():
    for i, r in enumerate(refs):
        met[r] += 1 if i in (0, len(refs) - 1) else 2

def width(t):
    one = t.get('oneway') == 'yes' or t.get('junction') in ('roundabout', 'circular')
    n = int(t['lanes']) if t.get('lanes', '').isdigit() else 1 if one else 2
    return one, n if one else max(2, n)
# pieces between junctions
pieces = []
for w, (refs, t) in ways.items():
    last = 0
    for i in range(1, len(refs)):
        if i == len(refs) - 1 or met[refs[i]] > 2:
            pieces.append((w, t, refs[last:i + 1]))
            last = i
at_node = collections.defaultdict(list)
for w, t, refs in pieces:
    one, n = width(t)
    for r, q in ((refs[0], refs[1]), (refs[-1], refs[-2])):
        (ax, az), (bx, bz) = place(r), place(q)
        at_node[r].append((math.atan2(bz - az, bx - ax), n * LANE / 2, w))
def trim(ref, way):
    """How far before the middle of a junction a lane ends."""
    if met[ref] < 3:
        return 0
    most = 1.5
    for turn, half, _ in at_node[ref]:
        off = abs(math.sin(turn - way))
        if off > 0.55:
            most = max(most, half / off + 1.6)
    return min(most, 9)
def cut(p, start, end):
    """The line p without its first and last metres, as points about STEP apart."""
    at = [0]
    for a, b in zip(p, p[1:]):
        at.append(at[-1] + math.dist(a, b))
    total = at[-1]
    k = min(1, 0.8 * total / (start + end)) if start + end > 0 else 1
    s0, s1 = start * k, total - end * k
    n = max(1, round((s1 - s0) / STEP))
    marks = sorted({round(s0 + (s1 - s0) * i / n, 3) for i in range(n + 1)})
    return [(float(np.interp(s, at, [q[0] for q in p])), float(np.interp(s, at, [q[1] for q in p]))) for s in marks], s0, at
def beside(p, off):
    """The line `off` metres to the right of p."""
    out = []
    for i, (x, z) in enumerate(p):
        a, b = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]
        l = math.dist(a, b) or 1
        out.append([round(x - (b[1] - a[1]) / l * off, 2), round(z + (b[0] - a[0]) / l * off, 2)])
    return out

lanes, lights = [], []
for w, t, refs in pieces:
    one, n = width(t)
    kind = 'round' if t.get('junction') in ('roundabout', 'circular') else KIND(t['highway'])
    v = int(t['maxspeed']) if t.get('maxspeed', '').isdigit() else SPEED[KIND(t['highway'])]
    for back in ([False] if one else [False, True]):
        r = refs[::-1] if back else refs
        many = n if one else max(1, n // 2)
        pts = [place(q) for q in r]
        first, final = math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]), math.atan2(pts[-2][1] - pts[-1][1], pts[-2][0] - pts[-1][0])
        line, s0, at = cut(pts, trim(r[0], first), trim(r[-1], final))
        if not any(abs(x) < EDGE[0] and abs(z) < EDGE[1] for x, z in line):
            continue
        stop, give = None, 0
        for i, q in enumerate(r):
            tag = nodes[q][2]
            way = tag.get('traffic_signals:direction') or tag.get('direction')
            mine = way not in ('forward', 'backward') or (way == 'backward') == back
            if i and mine and (tag.get('highway') == 'traffic_signals' or 'traffic_signals' in tag.get('crossing', '')):
                before = 3.2 if tag.get('highway') == 'crossing' else 1
                stop = [round(max(0.5, min(at[i] - before, at[-1] - trim(r[-1], final)) - s0), 1), pts[i], math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])]
            if mine and tag.get('highway') in ('give_way', 'stop') and at[-1] - at[i] < 25:
                give = 1 if tag['highway'] == 'give_way' else 2
        if stop and stop[0] < 7:   # a light right behind the junction: those before it speak for it, and nobody stops halfway through a turn
            stop = None
        for i in range(many):
            off = ((many - 1) / 2 - i) * LANE if one else (many - 0.5 - i) * LANE   # i = 0 is the lane at the right
            lane = {'k': kind, 'w': w, 'v': v, 'a': r[0], 'b': r[-1], 'i': i, 'n': many, 'p': beside(line, off)}
            if give:
                lane['give'] = give
            if stop:
                lane['stop'] = list(stop)
                lights.append(lane)
            lanes.append(lane)

# Lights that hang together, and which of the two axes each belongs to
group = {}
def find(i):
    while group.setdefault(i, i) != i:
        i = group[i]
    return i
for i, p in enumerate(lights):
    for j, q in enumerate(lights[:i]):
        if math.dist(p['stop'][1], q['stop'][1]) < 30:
            group[find(i)] = find(j)
names = {}
RANK = ['service', 'living_street', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'round']
for i, p in enumerate(lights):
    names.setdefault(find(i), []).append(p)
for g, members in enumerate(names.values()):
    main = max(members, key=lambda q: (RANK.index(q['k']), q['n']))['stop'][2]
    for q in members:
        q['stop'] = [q['stop'][0], g, int(abs(math.sin(q['stop'][2] - main)) > 0.707)]

# What leads nowhere is left out, unless it leaves the map
while True:
    begins = collections.defaultdict(set)
    for q in lanes:
        begins[q['a']].add((q['w'], q['b']))
    ends = lambda q: abs(q['p'][-1][0]) > EDGE[0] - 30 or abs(q['p'][-1][1]) > EDGE[1] - 30
    keep = [q for q in lanes if ends(q) or any((w, b) != (q['w'], q['a']) for w, b in begins[q['b']])]
    if len(keep) == len(lanes):
        break
    lanes = keep
used = sorted({q[k] for q in lanes for k in 'ab'})
number, way = {r: i for i, r in enumerate(used)}, {w: i for i, w in enumerate(sorted({q['w'] for q in lanes}))}
for q in lanes:
    q['a'], q['b'], q['w'] = number[q['a']], number[q['b']], way[q['w']]
rules = {'no': [], 'only': []}
for what, a, via, b in turns.values():
    if a in way and b in way and via in number:
        rules[what.split('_')[0]].append([way[a], number[via], way[b]])
json.dump({'lanes': lanes, 'meet': [met[r] for r in used], **rules, 'groups': len(names)}, open('public/cars/roads.json', 'w'), separators=(',', ':'))
total = sum(math.dist(a, b) for q in lanes for a, b in zip(q['p'], q['p'][1:])) / 1000
print(f'{len(lanes)} lanes, {total:.0f} km, {len(used)} nodes, {len(lights)} lanes with lights in {len(names)} groups, {sum("give" in q for q in lanes)} give way, turns {len(rules["no"])} forbidden, {len(rules["only"])} prescribed')
print(collections.Counter(q['k'] for q in lanes))
