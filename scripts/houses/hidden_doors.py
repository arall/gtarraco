"""Finds bare walls of the bodies of a house (local/houses/) that stand close before or behind a described wall and so cover its doors and windows.

usage: hidden_doors.py [house ...]     all houses without names; ends with an error if it finds any
A corner of a body is moved onto the outline when it lies within 0.35 m of it (`snap` in src/city/buildings.js). When only one end of a side is moved, the side runs aslant
behind the front and shows through its openings. Cure: give the body the corners of the outline in local/city.json.
"""
import json
import math
import os
import sys
from glob import glob

EDGE, ON = .35, .04        # as in src/city/buildings.js

def beside(p, a, e):
    dx, dz = e[0] - a[0], e[1] - a[1]
    s = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
    q = (a[0] + dx * s, a[1] + dz * s)
    return math.dist(p, q), q

sides = lambda r: list(zip(r, r[1:] + r[:1]))

def bodies(plan, given):
    rings = [plan]
    for c in given:
        ring = []
        for p in c['ring']:
            d, q = min((math.dist(p, q), q) for r in rings for q in r)
            if d >= EDGE:
                d, q = min(beside(p, a, e) for r in rings for a, e in sides(r))
            ring.append(q if d < EDGE else tuple(p))
        rings.append(ring)
    return rings[1:]

def inside(p, ring):
    odd = False
    for a, b in sides(ring):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            odd = not odd
    return odd

def openings(front):
    for s in front['sections']:
        for kind in ('windows', 'ground'):
            for w in s.get(kind, []):
                if w.get('kind') in ('porch', 'passage'):
                    continue
                for x in w.get('xs') or [w['x0']]:
                    yield x, x + w['x1'] - w['x0'], w.get('depth', .2), w['h0']

def main():
    town = {b['id']: b for b in json.load(open('local/city.json'))['buildings'] if not b.get('gone')}
    found = 0
    for name in sys.argv[1:] or sorted(os.path.basename(f)[:-5] for f in glob('local/houses/c*.json')):
        house = json.load(open(f'local/houses/{name}.json'))
        if name not in town or not house.get('bodies'):
            continue
        r = town[name]['r'][0]
        plan = [(r[i], r[i + 1]) for i in range(0, len(r), 2)]
        rings = [(q, c['top']) for q, c in zip(bodies(plan, house['bodies']), house['bodies']) if c.get('roof') != 'none']
        for i, (a, e) in enumerate(sides(plan)):
            path, long = f'local/fronts/{name}_{i}.json', math.dist(a, e)
            if not os.path.exists(path):
                continue
            u, hidden = ((e[0] - a[0]) / long, (e[1] - a[1]) / long), {}
            along = lambda p: ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], (p[1] - a[1]) * u[0] - (p[0] - a[0]) * u[1])        # from the first corner, and into the house
            for ring, _ in rings:
                way = 1 if sum(p[0] * q[1] - q[0] * p[1] for p, q in sides(ring)) > 0 else -1
                for p, q in sides(ring):
                    (s0, d0), (s1, d1) = along(p), along(q)
                    if abs(s1 - s0) < .5 or abs(d1 - d0) > .5 * abs(s1 - s0) or min(beside(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), b, c)[0] for b, c in sides(plan)) < ON:
                        continue
                    n = math.dist(p, q) * way * 10
                    before = ((p[0] + q[0]) / 2 + (q[1] - p[1]) / n, (p[1] + q[1]) / 2 - (q[0] - p[0]) / n)        # what lies 0.1 m before this side
                    if not inside(before, plan):
                        continue
                    low = max([top for other, top in rings if other is not ring and inside(before, other)], default=-9)        # another body hides it so far up
                    for x0, x1, depth, h0 in openings(json.load(open(path))):
                        for x in (x0 + .1, (x0 + x1) / 2, x1 - .1):
                            k = (long - x - s0) / (s1 - s0)
                            if h0 > low - 1 and 0 <= k <= 1 and -.1 < d0 + k * (d1 - d0) < depth + .05:
                                hidden[round(x0, 1), round(x1, 1)] = round(d0 + k * (d1 - d0), 2)
            if hidden:
                found += 1
                print(f'{name}_{i}', len(hidden), 'openings covered, x and depth of the bare wall:', *list(hidden.items())[:4])
    print('walls with covered openings:', found)
    sys.exit(bool(found))

if __name__ == '__main__':
    main()
