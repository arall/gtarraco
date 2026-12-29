"""How much of the town is done: writes local/street_map.json for the page mapa.html.

python3 scripts/houses/street_map.py     (also part of `npm run fronts`; needs nothing but Python)

Every named street of local/city.json is walked in steps of about 2 m. At each step it is asked
  - whether the ground is surveyed: the place lies in the outline of one of the pavings in public/city/ground/ or of the landmarks beside it;
  - whether the houses are done: the first house on the left and on the right, up to 25 m away, is approved in local/reviews/
    or is a landmark with a model of its own. Where no house stands on a side, that side asks for nothing.
A step is done (2) with both, begun (1) with the ground or with a house that is done on either side, else not begun (0).
The two roadways of one street count once: a step within 16 m of another line of the same name is left out of the lengths.
"""
import collections
import glob
import json
import math
import os

STEP, SIDE, TWIN, CELL = 2.0, 25.0, 16.0, 25.0
PAVINGS = [f'ground/{n}' for n in json.load(open('src/city/pavings.json'))] + ['balco', 'palmeres', 'ferrers', 'prim']
# Buildings with a model of their own instead of a description. Keep in step with `skip` in src/landmarks/*.js.
LANDMARKS = {
    'r20270010', 'c3836911CF5533F', 'c3833903CF5533D',   # the cathedral, and houses kept as models (`leave` in plan_fixes.json)
    'r1273385',                                          # bullring
    '82443000', '82443001', '77502863',                  # bus station, railway station
    '85278365', '85489023',                              # port museum, Quinta de Sant Rafael
    '81508985', '81508986', '81508988', '81508989', '81508990', '81508992', '177515891', '177515892',   # URV campus
    *(f'85707695_{i}' for i in range(7, 14)),            # school beside the amphitheatre
}
PIECES = ('274282056_', '177322289_', '83100031_')       # amphitheatre, Camp de Mart theatre, central market: all their pieces


def inside(x, z, ring):
    """Even and odd, over a flat list x, z, x, z ..."""
    odd, j = False, len(ring) - 2
    for i in range(0, len(ring), 2):
        if (ring[i + 1] > z) != (ring[j + 1] > z) and x < (ring[j] - ring[i]) * (z - ring[i + 1]) / (ring[j + 1] - ring[i + 1]) + ring[i]:
            odd = not odd
        j = i
    return odd


def flat(ring):
    return [c for p in ring for c in p[:2]]


def main():
    city = json.load(open('local/city.json'))
    approved = {os.path.basename(f)[:-5] for f in glob.glob('local/reviews/c*.json') if json.load(open(f)).get('ok') is True}
    ground = []
    for name in PAVINGS:
        for shape in json.load(open(f'public/city/{name}.json')).get('outline') or []:
            rings = [flat(r) for r in shape]
            ground.append((min(rings[0][::2]), min(rings[0][1::2]), max(rings[0][::2]), max(rings[0][1::2]), rings))

    def paved(x, z):
        return any(x0 <= x <= x1 and z0 <= z <= z1 and sum(inside(x, z, r) for r in rings) % 2 for x0, z0, x1, z1, rings in ground)

    houses, cells = [], collections.defaultdict(set)
    for b in city['buildings']:
        if b.get('gone') or b.get('yard'):
            continue
        r = b['r'][0]
        k, ok = len(houses), b['id'] in approved or b['id'] in LANDMARKS or b['id'].startswith(PIECES)
        houses.append((r, ok))
        for i in range(math.floor(min(r[::2]) / CELL), math.floor(max(r[::2]) / CELL) + 1):
            for j in range(math.floor(min(r[1::2]) / CELL), math.floor(max(r[1::2]) / CELL) + 1):
                cells[i, j].add(k)

    def beside(x, z, dx, dz):
        """The first house on the way: True done, False not, None nobody there."""
        near = set().union(*(cells.get((math.floor((x + dx * t) / CELL), math.floor((z + dz * t) / CELL)), ()) for t in (0, 8, 16, SIDE)))
        best, found = SIDE, None
        for k in near:
            r, ok = houses[k]
            for i in range(0, len(r), 2):
                j = (i + 2) % len(r)
                ex, ez, px, pz = r[j] - r[i], r[j + 1] - r[i + 1], r[i] - x, r[i + 1] - z
                d = dx * ez - dz * ex
                if abs(d) < 1e-9:
                    continue
                t, u = (px * ez - pz * ex) / d, (px * dz - pz * dx) / d
                if 0 <= t < best and 0 <= u <= 1:
                    best, found = t, ok
        return found

    lines, length, walked = [], collections.defaultdict(lambda: [0.0, 0.0, 0.0]), collections.defaultdict(list)
    for s in sorted(city['streets'], key=lambda s: -sum(math.dist(a, b) for a, b in zip(s['p'], s['p'][1:]))):
        states, own = [], []
        for a, b in zip(s['p'], s['p'][1:]):
            l = math.dist(a, b)
            if l < 0.01:
                continue
            n, dx, dz = max(1, round(l / STEP)), (b[0] - a[0]) / l, (b[1] - a[1]) / l
            for i in range(n):
                x, z = a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n
                floor, sides = paved(x, z), [beside(x, z, -dz, dx), beside(x, z, dz, -dx)]
                state = 2 if floor and False not in sides else 1 if floor or True in sides else 0
                states.append((state, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], [a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]))
                if not any(math.dist((x, z), q) < TWIN for q in walked[s['n']]):
                    length[s['n']][state] += l / n
                own.append((x, z))
        walked[s['n']] += own
        for state, p, q in states:   # steps alike become one line
            last = lines[-1] if lines else None
            if last and last['n'] == s['n'] and last['s'] == state and math.dist(last['p'][-1], p) < 0.05:
                last['p'].append([round(c, 1) for c in q])
            else:
                lines.append({'n': s['n'], 's': state, 'p': [[round(c, 1) for c in p], [round(c, 1) for c in q]]})
    for l in lines:   # and points on a straight line are left out
        p = l['p']
        l['p'] = [p[0]] + [b for a, b, c in zip(p, p[1:], p[2:]) if abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 0.25] + [p[-1]]
    g = city['grid']
    total = [sum(v[k] for v in length.values()) for k in range(3)]
    out = {'x0': g['x0'], 'z0': g['z0'], 'x1': g['x0'] + (g['nx'] - 1) * g['step'], 'z1': g['z0'] + (g['nz'] - 1) * g['step'],
           'metres': [round(v) for v in total], 'approved': len(approved), 'houses': len(houses),
           'streets': sorted(([n, *(round(v) for v in ms)] for n, ms in length.items()), key=lambda s: (-s[3] / max(1, sum(s[1:])), -s[2] / max(1, sum(s[1:])), s[0])),
           'lines': lines, 'done': [r for r, ok in houses if ok], 'others': [[round(c, 1) for c in r] for r, ok in houses if not ok],
           'ground': [rings for *_, rings in ground]}
    with open('local/street_map.json.part', 'w') as f:
        json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
    os.replace('local/street_map.json.part', 'local/street_map.json')
    print(f"streets {sum(total) / 1000:.1f} km: done {total[2] / 1000:.2f}, begun {total[1] / 1000:.2f}; houses {len(approved)} of {len(houses)}")


if __name__ == '__main__':
    main()
