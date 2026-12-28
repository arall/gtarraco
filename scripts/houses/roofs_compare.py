"""Heights of the plan and of the described houses against the LiDAR of the ICGC: writes local/reviews/lidar_heights.txt. Changes nothing else.

python3 scripts/houses/roofs_compare.py [local/roofs.json]     after scripts/houses/roofs_lidar.py

Compared: `top` of the sections in local/fronts, `top` of the bodies in local/houses, `t` of the houses in local/city.json.
Listed: what differs by more than 0.6 m, the largest first. The judgement is a rule, written beside each line; nobody looked at each one.
"""
import glob
import json
import os
import sys

import numpy as np
from shapely.geometry import Point, Polygon

LIMIT = 0.6
city = json.load(open('local/city.json'))
roofs = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'local/roofs.json'))['roofs']
grid = city['grid']
ground = np.fromfile('public/city/ground.bin', '<i2').reshape(grid['nz'], grid['nx']) / 100

def foot(x, z):
    """As Ground.at of the game: two triangles a cell."""
    u, v = (x - grid['x0']) / grid['step'], (z - grid['z0']) / grid['step']
    i, j = int(u), int(v)
    u, v = u - i, v - j
    a, b, c, d = ground[j, i], ground[j, i + 1], ground[j + 1, i], ground[j + 1, i + 1]
    return float(a * (1 - u - v) + b * u + c * v if u + v < 1 else d + (c - d) * (1 - u) + (b - d) * (1 - v))

class Roof:
    def __init__(self, b):
        told = roofs[b['id']]
        self.plan = np.array(b['r'][0]).reshape(-1, 2)
        v = self.plan[0] + np.array(told['v']).reshape(-1, 2) / 100
        self.faces = [(f, Polygon(v[f['r'][0]], [v[r] for r in f['r'][1:]]).buffer(0), v) for f in told['f']]

    def at(self, x, z):
        p = Point(x, z)
        f = next((f for f, g, _ in self.faces if g.contains(p)), None)
        return None if f is None or f['k'] == 'o' else (f['p'][0] + f['p'][1] * (x - self.plan[0][0]) + f['p'][2] * (z - self.plan[0][1]), f['k'])

    def crest(self, x, z):
        """Parapet or railing that the laser saw over the edge nearest to a point."""
        best = (0.3, 0)
        for f, _, v in self.faces:
            for r, q in zip(f['r'], f.get('q', [])):
                for a, b, h in zip(r, r[1:] + r[:1], q):
                    d, w = v[b] - v[a], np.array([x, z]) - v[a]
                    s = np.clip(d @ w / (d @ d or 1), 0, 1)
                    best = min(best, (float(np.hypot(*(w - d * s))), h / 10), key=lambda t: t[0])
        return best[1]

def usable(b):
    told = roofs.get(b['id'])
    return told and not b.get('gone') and told['o'][0] == len(b['r'][0]) // 2 and abs(sum(b['r'][0]) * 100 - told['o'][1]) <= 2

houses = {b['id']: b for b in city['buildings'][city['parcels_from']:] if usable(b)}
fronts, bodies, plan = [], [], []
count = [0, 0, 0]
for name, b in houses.items():
    roof = Roof(b)
    ring, n = roof.plan, len(roof.plan)
    def wall(i):
        a, e = ring[i], ring[(i + 1) % n]
        l = np.hypot(*(e - a))
        d = (a - e) / l                                 # x runs from the left, seen from the street
        return e, d, np.array([d[1], -d[0]]), l, foot(*((a + e) / 2))
    path = f'local/houses/{name}.json'
    told = json.load(open(path)) if os.path.exists(path) else {}
    tops = [foot(*((ring[c['wall']] + ring[(c['wall'] + 1) % n]) / 2)) + c['top'] for c in told.get('bodies') or [] if c['wall'] < n and c.get('roof') != 'none']
    described = sorted(glob.glob(f'local/fronts/{name}_*.json'))
    for path in described:
        i = int(path.rsplit('_', 1)[1][:-5])
        if i >= n:
            continue
        o, d, m, l, y = wall(i)
        if roof.at(*(o + d * l / 2 + m * 0.4)) is None and roof.at(*(o + d * l / 2 - m * 0.4)) is not None:
            m = -m
        for s in json.load(open(path))['sections']:
            w = s['x1'] - s['x0']
            if w < 1.2:
                continue
            q = [(roof.at(*(o + d * x + m * 0.4)), roof.at(*(o + d * x + m * 2.6)), roof.crest(*(o + d * x + m * 0.02))) for x in np.linspace(s['x0'] + 0.4, s['x1'] - 0.4, max(3, int(w / 0.5)))]
            got = [(e[0] + max(c, 0.15 if e[1] == 'f' else 0), e[1], c, (inner[0] - e[0]) if inner else 0) for e, inner, c in q if e]
            if len(got) < 0.6 * len(q):
                continue
            count[0] += 1
            h, spread = float(np.median([g[0] for g in got])), float(np.ptp([g[0] for g in got]))
            top = max([s['top'], *(t['h1'] for t in s.get('trims') or [] if t.get('type') == 'parapet')])
            diff = h - y - top
            if abs(diff) <= LIMIT:
                continue
            level, crest, behind = sum(g[1] == 'f' for g in got) > len(got) / 2, float(np.median([g[2] for g in got])), float(np.median([g[3] for g in got]))
            if diff > 0 and any(abs(h - t) < 4.5 and t - y > top + 3 for t in tops):
                say = 'no matter: a higher body described behind this section'
            elif spread > 1.5:
                say = 'unsure: the roof has several heights along this section, perhaps the section wants dividing'
            elif abs(diff) < 1.3 and diff < 0:
                say = 'photograph: a thin parapet or cornice that the laser hardly hits'
            elif abs(diff) < 1.3:
                say = 'photograph: railing or edge of the roof set back a little'
            elif diff > 0:
                say = 'laser: the roof at the very front is higher, look at the front again' if abs(behind) < 0.5 else 'unsure: a part set back less than half a metre, or a front read too low'
            else:
                say = 'laser: nothing so high at the front, look again' if crest < 0.3 else 'unsure: a high open parapet, or a front read too high'
            fronts.append((abs(diff), f"{name}_{i} x {s['x0']:.1f}-{s['x1']:.1f}: described {top:.1f}, laser {h - y:.1f} ({diff:+.1f})  {say}"))
    for k, c in enumerate(told.get('bodies') or []):
        if c.get('roof') == 'none' or c['wall'] >= n:
            continue
        g = Polygon(c['ring']).buffer(0)
        parts = [(f, f_.intersection(g)) for f, f_, _ in roof.faces if f['k'] != 'o']
        parts = [(f, q) for f, q in parts if q.area > 0.5]
        if sum(q.area for _, q in parts) < 0.5 * g.area:
            continue
        count[1] += 1
        h = sorted((f['p'][0] + f['p'][1] * (q.centroid.x - ring[0][0]) + f['p'][2] * (q.centroid.y - ring[0][1]), q.area) for f, q in parts)
        at = np.cumsum([a for _, a in h])
        mid, lo, hi = (h[int(np.searchsorted(at, at[-1] * s))][0] for s in (0.5, 0.15, 0.85))
        diff = mid - (foot(*((ring[c['wall']] + ring[(c['wall'] + 1) % n]) / 2)) + c['top'] - 0.15)
        slope = max((0.5 * float(np.hypot(*f['p'][1:])) * min(6, np.sqrt(q.area)) for f, q in parts), default=0) if c.get('roof') == 'tiled' else 0
        if abs(diff) > LIMIT + slope:
            say = 'laser: one level all over the body' if hi - lo < 0.6 else f'unsure: the laser sees {lo - mid:+.1f} to {hi - mid:+.1f} m about that within the body'
            bodies.append((abs(diff), f"{name} body {k} ({c.get('note', '')[:40]}): roof {diff:+.1f} m by the laser  {say}"))
    own = [(f['p'], q.area, q.centroid, f['k']) for f, q, _ in roof.faces if f['k'] != 'o']
    if own:
        h = sorted((p[0] + p[1] * (c.x - ring[0][0]) + p[2] * (c.y - ring[0][1]), a) for p, a, c, _ in own)
        at = np.cumsum([a for _, a in h])
        mid, lo, hi = (h[int(np.searchsorted(at, at[-1] * s))][0] for s in (0.5, 0.15, 0.85))
        count[2] += 1
        if abs(mid - b['t']) > LIMIT:
            if described:
                say = 'no matter: described fronts set the height in the game'
            elif hi - lo > 2.5:
                say = f'laser, but no single height is right: {lo:.1f} to {hi:.1f}'
            else:
                say = 'laser: the old survey is smeared by 2 or 3 m at edges'
            plan.append((abs(mid - b['t']), f"{name}: t {b['t']:.1f}, laser {mid:.1f} ({mid - b['t']:+.1f})  {say}"))

lines = ['Heights against the LiDAR of the ICGC (2021-23, CC BY 4.0), made by scripts/houses/roofs_compare.py. Metres; differences over 0.6, largest first.',
         'The judgement is a rule, not a look at each house. On the street front the photographs win: check there before changing a description.']
for title, l, c in (('SECTIONS OF FRONTS', fronts, count[0]), ('BODIES OF HOUSES', bodies, count[1]), ('PLAN (t in local/city.json)', plan, count[2])):
    lines += ['', f'{title}: {len(l)} of {c} compared'] + [t for _, t in sorted(l, key=lambda q: (-q[0], q[1]))]
with open('local/reviews/lidar_heights.txt.part', 'w') as f:
    f.write('\n'.join(lines) + '\n')
os.replace('local/reviews/lidar_heights.txt.part', 'local/reviews/lidar_heights.txt')
print('\n'.join(q for q in lines if q.isupper() or 'compared' in q))
