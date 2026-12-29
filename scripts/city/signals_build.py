"""Makes public/city/signals.json from the traffic lights that were found and reviewed, and gives the lanes the lights that stand beside them.

usage: signals_build.py      after signals_place.py, signals_views.py and the review by eye; and again after scripts/street/roads.py with lanes.mjs
Reads local/signals/posts_reviewed.json and review.json, and posts2_reviewed.json and review2.json: what the second look (signals_detect.py) added.
Numbers below are places in posts_reviewed.json, those over 5000 in posts2_reviewed.json, over 7000 in posts3_reviewed.json (streets where the map has no light): what the pictures show at each.
Writes { posts: [{ p: [x, z], k, yaw, low, g, axis, green?, guess?, walk?, cross?, lamp?, arms?: [{ p, low, yaw, axis, board? }] }], groups }.
k: c three lights for cars, w for people on foot, b for bicycles, n seconds left, o a black board behind, a one amber lamp that blinks. yaw: where the front for cars looks (0 = +z), walk: that for people, lamp: the amber one beside a light for people.
axis: of the clock of the cars it speaks to, cross: of the cars that people cross.
Read: places, heights, kinds, where they look. By rule: sides of the heads on a post, small repeaters, those over the road; `guess`: the place too.
In public/cars/roads.json it sets `stop` of the lanes; a fourth member marks those that the map did not have.
"""
import glob
import json
import math
import re

from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

OUT, ROADS = 'public/city/signals.json', 'public/cars/roads.json'
ONLY_CARS = {0, 24, 28, 41, 44, 52, 77, 80, 86, 90, 92, 94, 108, 109, 126, 131, 140, 162, 167, 177, 188, 191, 201, 211, 219, 223, 226, 290, 302, 322, 340, 353, 379, 381, 400, 408, 411, 416, 417, 423, 424}
OTHER = {83: 'wn', 194: 'w', 407: 'w', 193: 'cb', 231: 'wb', 235: 'b'}
SECONDS = {17, 25, 27, 34, 54, 57, 61, 66, 85, 106, 132, 147, 157, 186, 197, 204, 240, 253, 262, 344, 377, 397, 412}
BOARD = {2, 3, 7, 8, 16, 30, 31, 35, 39, 45, 46, 49, 51, 105, 110, 150, 156, 174, 180, 185, 192, 205, 208, 282, 313, 324, 329, 352, 354, 355, 356, 361, 375, 393, 409, 410, 415, 418, 419, 425, 426,
         6, 9, 15, 26, 40, 130, 173, 175, 181}
GREEN = {22, 23, 128, 129, 130, 183, 184, 222, 223, 241, 248, 249, 278, 279, 280, 284, 331, 332, 344, 360, 362, 369, 372, 373, 377, 391, 395, 397, 407, 408, 411}
SECOND = 5000
KINDS2 = {'c': [0, 1, 2, 34, 38, 50, 52, 54, 61, 109, 126, 128, 188, 196, 220, 255, 266],
          'w': [8, 9, 29, 39, 49, 65, 75, 98, 110, 114, 149, 155, 156, 158, 162, 165, 166, 168, 169, 172, 173, 174, 191, 192, 193, 204, 211, 215, 218, 221, 225, 227, 228, 230, 267, 268, 270, 272],
          'wn': [22, 107], 'cwn': [40, 43, 63], 'b': [143], 'wb': [147]}
OTHER.update({SECOND + i: k for k, l in KINDS2.items() for i in l})
BOARD |= {SECOND + i for i in (7, 62, 269)}
GREEN |= {SECOND + i for i in (114, 128, 129, 150, 154, 157, 158, 160, 205, 215, 221, 222, 226, 242)}
THIRD = 7000
KINDS3 = {'c': [15, 55, 80, 89], 'w': [13, 34, 43, 51, 53], 'wn': [49], 'cwn': [0, 2, 4, 5, 6, 7, 10, 11, 45]}
OTHER.update({THIRD + i: k for k, l in KINDS3.items() for i in l})
BOARD |= {THIRD + i for i in (3, 12, 23, 24, 44, 47, 52, 54, 58, 59, 68, 71, 84, 91, 92)}
GREEN |= {THIRD + i for i in (0, 2, 4, 5, 6, 15, 22, 25, 37, 38, 39, 45, 46, 48, 49, 53, 57, 61)}
RANK = ['service', 'living_street', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'round']
# Plaça del General Prim, read one by one in the panoramas: x, z, kind, foot of the lowest head, where its front for cars (or its only lamp) looks
PRIM = [(-301.35, 364.1, 'cwa', 2.5, (-.23, .97)), (-338.35, 352.95, 'a', 1.9, (.72, .69)), (-327.78, 323.82, 'wa', 1.77, (-.92, -.39))]
# Rambla Nova with Carrer Unio, read there too: x, z, kind; `a` with `w`: the amber lamp looks at the cars, not where the light for people looks
CORNER = [(-171.74, 100.85, 'wna'), (-167.0, 110.21, 'wna'), (-144.22, 107.76, 'wn')]
NO_PICTURES = [(1148.7, -213.4)]            # on the map, where no panorama was taken

roads = json.load(open(ROADS))
lanes = roads['lanes']
for q in lanes:
    if len(q.get('stop', [])) > 3:
        del q['stop']


def lane_near(x, z, most, way=None):
    """The lane that a light at x, z speaks to: (cost, lane, metres along it, direction). Lights stand at the right of the lane, seldom at its left."""
    best = None
    for q in lanes:
        s = 0
        for a, b in zip(q['p'], q['p'][1:]):
            m = math.dist(a, b)
            if m < 0.05:
                continue
            u = (b[0] - a[0]) / m, (b[1] - a[1]) / m
            t = min(m, max(0, (x - a[0]) * u[0] + (z - a[1]) * u[1]))
            d = math.hypot(a[0] + u[0] * t - x, a[1] + u[1] * t - z)
            right = (x - a[0]) * -u[1] + (z - a[1]) * u[0] > 0
            if way:
                fits, cost = u[0] * way[0] + u[1] * way[1] > 0.7, d
            else:
                fits, cost = True, d + (0 if right else 4)
            if fits and d < most and (best is None or cost < best[0]):
                best = cost, q, s + t, u
            s += m
    return best


def covers(survey, x, z):
    """Is x, z on the ground of a survey?"""
    return any(Polygon(part[0]).contains(Point(x, z)) for part in survey['outline'])


def yaw(u):
    """Where a front looks that cars driving along u see."""
    return round(math.atan2(-u[0], -u[1]), 3)


found, bad = json.load(open('local/signals/posts_reviewed.json')), set(json.load(open('local/signals/review.json'))['false'])
real = {i: p for i, p in enumerate(found) if i not in bad}
second = json.load(open('local/signals/posts2_reviewed.json'))
real.update({SECOND + i: second[i] for i in json.load(open('local/signals/review2.json'))['real']})
third = json.load(open('local/signals/posts3_reviewed.json'))
real.update({THIRD + i: third[i] for i in json.load(open('local/signals/review3.json'))['real']})
low = lambda p: min(h['low'] for h in p['heads'])
high = {i for i, p in real.items() if low(p) > 4 and i != THIRD + 89}        # that one stands on a wall over the road
posts = {}
for i, p in real.items():
    if i not in high:
        k = OTHER.get(i, 'c' if i in ONLY_CARS else 'cw') + ('n' if i in SECONDS else '') + ('o' if i in BOARD else '')
        posts[i] = {'p': [p['x'], p['z']], 'k': k, 'low': round(min(2.5, max(2.0 if p['heads'][0]['low'] > 1.4 else 0.7, p['heads'][0]['low'])), 2), 'arms': []}
        if i in GREEN:
            posts[i]['green'] = 1
# Those measured by hand for the paving surveys, where none of the above stands; the hand was up to 7 m off
for name in ('ground/unio', 'ground/rambla_vella', 'promenade', 'ground/side_streets', 'ground/august'):
    for x, z, turn in re.findall(r'\["(?:signal|lights)",([-\d.]+),([-\d.]+),([-\d.]+)', open(f'public/city/{name}.json').read()):
        x, z, turn = float(x), float(z), float(turn)
        if all(math.dist((x, z), p['p']) > 7 for p in posts.values()):
            posts[len(posts) + 2000] = {'p': [x, z], 'k': 'cw', 'low': 2.2, 'arms': [], 'way': (-math.sin(turn), -math.cos(turn))}
for i in sorted(high):
    x, z = real[i]['x'], real[i]['z']
    far, j = min((math.dist((x, z), p['p']), j) for j, p in posts.items())
    if far > 6.5:        # its post was not found: 4.5 m to the right of the lane under it
        lane = lane_near(x, z, 6)
        u = lane[3] if lane else (1, 0)
        j = 1000 + i
        posts[j] = {'p': [round(x - u[1] * 4.5, 2), round(z + u[0] * 4.5, 2)], 'k': 'c', 'low': 2.2, 'arms': [], 'guess': 1}
    post = posts[j]['p']
    d = math.dist((x, z), post)
    way = (z - post[1]) / -d, (x - post[0]) / d            # the arm reaches over the road from the right
    over = lane_near(x, z, 1.5)
    if over and abs(over[3][0] * way[0] + over[3][1] * way[1]) > 0.7:
        way = over[3]
    arm = {'p': [x, z], 'low': round(min(6, max(4.7, low(real[i]))), 2), 'yaw': yaw(way), 'way': way}
    if i in BOARD:
        arm['board'] = 1
    posts[j]['arms'].append(arm)

for n, (x, z, k, low_, look) in enumerate(PRIM):        # in place of what the detectors found there
    for j in [j for j, p in posts.items() if math.dist((x, z), p['p']) < 4 and not p['arms']]:
        del posts[j]
    posts[9000 + n] = {'p': [x, z], 'k': k, 'low': low_, 'arms': [], 'way': (-look[0], -look[1])}
for x, z in NO_PICTURES:
    lane = lane_near(x, z, 12)
    u = lane[3]
    posts[len(posts) + 3000] = {'p': [round(x - u[1] * 4, 2), round(z + u[0] * 4, 2)], 'k': 'c', 'low': 2.2, 'arms': [], 'guess': 1}

# Where they look, read on the sheets of signals_sides.py: turned by k quarters from the rule of that time, in signals_sides.json
sides, sheet = json.load(open('local/signals/review_sides.json')), json.load(open('local/signals/signals_sides.json'))['posts']
for j, p in posts.items():
    if j >= 9000:        # PRIM has its own
        continue
    far, n = min((math.dist(p['p'], q['p']), n) for n, q in enumerate(sheet))
    if far < 0.3:
        side = lambda what, rule: sheet[n]['yaw'] + sides[what].get(str(n), rule) * math.pi / 2
        p['k'] = sides['kind'].get(str(n), p['k'])
        a, p['walk'] = side('cars', 0), side('walk', 3)
        p['look'] = -math.sin(a), -math.cos(a)
for x, z, k in CORNER:
    p = min(posts.values(), key=lambda p: math.dist((x, z), p['p']))
    assert math.dist((x, z), p['p']) < 0.3, (x, z)
    p['k'] = k
    if 'a' in k:
        p['lamp'] = yaw(p['look'])

# The lanes that wait for them
added = moved = 0
for p in posts.values():
    way = p.pop('look', None) or (p['arms'][0]['way'] if p['arms'] else p.get('way'))
    lane = lane_near(*p['p'], 10, way) or (None if way else lane_near(*p['p'], 40))
    p['way'] = way or (lane[3] if lane else (0, -1))
    p['rank'] = RANK.index(lane[1]['k']) if lane else 0
    if lane is None or lane[0] > 14 or 'c' not in p['k']:
        continue
    for q in lanes:
        if (q['a'], q['b']) != (lane[1]['a'], lane[1]['b']):
            continue
        s = round(min(lane[2] - 1, sum(math.dist(a, b) for a, b in zip(q['p'], q['p'][1:])) - 0.5), 1)
        if s < 7:        # right behind a junction, as in roads.py
            continue
        if 'stop' not in q:
            q['stop'] = [s, 0, 0, 1]
            added += 1
        elif abs(q['stop'][0] - s) > 0.05 and abs(q['stop'][0] - s) < 20:
            q['stop'][0] = s
            moved += 1

# Lights within 30 m of each other share a clock; each belongs to one of two axes
spots = []
for p in posts.values():
    spots.append((p['p'], p['way'], p['rank'], p))
for q in lanes:
    if 'stop' in q:
        s, at = q['stop'][0], 0
        for a, b in zip(q['p'], q['p'][1:]):
            m = math.dist(a, b)
            if m and s <= m or b is q['p'][-1]:
                m = m or 1
                u = (b[0] - a[0]) / m, (b[1] - a[1]) / m
                spots.append(([a[0] + u[0] * s, a[1] + u[1] * s], u, RANK.index(q['k']), q))
                break
            s -= m
up = list(range(len(spots)))


def find(i):
    while up[i] != i:
        i = up[i]
    return i


for i, a in enumerate(spots):
    for j in range(i):
        if math.dist(a[0], spots[j][0]) < 30:
            up[find(i)] = find(j)
groups = {}
for i, s in enumerate(spots):
    groups.setdefault(find(i), []).append(s)
for g, members in enumerate(groups.values()):
    main = max(members, key=lambda s: s[2])[1]
    for _, u, _, what in members:
        across = lambda u: int(abs(u[0] * main[1] - u[1] * main[0]) > 0.707)
        axis = across(u)
        if 'way' in what:
            what['g'], what['axis'], what['yaw'] = g, axis, yaw(what['way'])
            # people walk towards their light, across the cars that go at right angles to them
            w = what.pop('walk', what['yaw'] - math.pi / 2)
            if set(what['k']) & set('wb'):
                what['walk'], what['cross'] = round(math.atan2(math.sin(w), math.cos(w)), 3), across((math.cos(w), -math.sin(w)))
            for a in what['arms']:
                a['axis'] = across(a['way'])
        else:
            what['stop'][1:3] = [g, axis]
roads['groups'] = len(groups)

# Cars wait before the crossing, not at the post, which often stands behind it: at the line painted across the lane (surveyed streets), else before the crossing drawn by rule
surveys = [d for d in (json.load(open(f)) for f in sorted(glob.glob('public/city/**/*.json', recursive=True))) if isinstance(d, dict) and isinstance(d.get('areas'), list) and 'outline' in d]
bars = []
for d in surveys:
    for a in d['areas']:
        if a.get('k') == 'white' and len(a['p'][0]) > 3:
            shape = Polygon(a['p'][0])
            c = list(shape.minimum_rotated_rectangle.exterior.coords)
            (thin, *_), (long, m, n) = sorted((math.dist(m, n), m, n) for m, n in zip(c[:2], c[1:3]))
            if 0.25 < thin < 0.62 and long > 2.2:
                bars.append((shape, ((n[0] - m[0]) / long, (n[1] - m[1]) / long)))
painted = STRtree([b[0] for b in bars])
crossings = json.load(open('public/city/street.json'))['crossings']
back = {'line': 0, 'crossing': 0}
for q in lanes:
    if 'stop' not in q:
        continue
    line, s, spots_ = LineString(q['p']), q['stop'][0], []
    def along(t):
        a, b = line.interpolate(max(0, t - 0.5)), line.interpolate(min(line.length, t + 0.5))
        m = a.distance(b) or 1
        return (b.x - a.x) / m, (b.y - a.y) / m
    for i in painted.query(line, 'intersects'):
        t, (ux, uz) = line.project(line.intersection(bars[i][0]).centroid), bars[i][1]
        w = along(t)
        if s - 10 < t < s and abs(w[0] * ux + w[1] * uz) < 0.4:
            spots_.append((t - 0.4, 'line'))
    if not spots_:
        for x, z, dx, dz, w in crossings:
            t = line.project(Point(x, z))
            u = along(t)
            if s - 6 < t < s + 1.9 and line.distance(Point(x, z)) < w / 2 and abs(u[0] * dx + u[1] * dz) > 0.8 and not any(covers(d, x, z) for d in surveys):
                spots_.append((t - 2.4, 'crossing'))
    if spots_ and max(spots_)[0] >= 5:        # nearer to the junction behind a car would stand in it
        q['stop'][0] = round(max(spots_)[0], 1)
        back[max(spots_)[1]] += 1
for p in posts.values():
    # Gasòmetre at Lleida: estimated BBVA post position 0.44 m inside the surveyed kerb.
    if p['p'] == [-571.30, 206.37]:
        p['p'] = [-570.98, 205.69]
    del p['way'], p['rank']
    for a in p['arms']:
        del a['way']
    if not p['arms']:
        del p['arms']
json.dump({'groups': len(groups), 'posts': list(posts.values())}, open(OUT, 'w'), separators=(',', ':'))
json.dump(roads, open(ROADS, 'w'), separators=(',', ':'))
print('posts', len(posts), 'guessed places', sum('guess' in p for p in posts.values()), 'arms', sum(len(p.get('arms', [])) for p in posts.values()), 'groups', len(groups))
print('lanes with lights', sum('stop' in q for q in lanes), 'added', added, 'moved', moved, 'pulled back to', back)
