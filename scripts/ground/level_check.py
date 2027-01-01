"""Is the ground of a street even, true, and right for its houses? Run it after every survey and after lidar_levels.py; ends with 1 when something is BAD.

python3 scripts/ground/level_check.py PAVING ... [--since REF]      compares with the files of a commit (HEAD): bumps, laser, cameras, doors, houses
python3 scripts/ground/level_check.py list                          the pavings that no file of scripts/ground/levels/ has levelled yet
python3 scripts/ground/level_check.py look x,z ...                  local/checks/levels.jpg: orthophoto beside the same with the laser on it, blue lies lower than the ground of the game, red higher;
                                                                    the edge of the survey in yellow. --since REF: than the ground of that commit
PAVING: names of src/city/pavings.json. What is BAD is mended, or named in docs/ground.md with its reason. LOOK: judge by eye.
"""
import collections
import json
import math
import os
import subprocess
import sys

import numpy as np

sys.path[:0] = ['scripts/panos', 'scripts/city', 'scripts/ground']

BUMP, SHARE, WORST = 0.03, 0.2, 0.15      # metres off the line between the points 4 m before and after; share of the street that may be; the worst that may be
STREET, OFF = 25, 0.1                     # metres from which a street counts, shorter ones are mouths; share of the laser's points that may lie off the paving
SPREAD, TILT, DOOR = 0.08, 1.0, 0.15      # of the terrain against the cameras; metres between two walls of one house; metres a door may be sunk
CAMERA, LASER = 2.12, 0.22                # of the car over the road, and the ground of the laser over it (street_levels.py)


def grids(ref):
    shape = (476, 626)
    out = []
    for name in ('ground', 'ground_houses'):
        path = f'public/city/{name}.bin'
        out.append(np.frombuffer(subprocess.check_output(['git', 'show', f'{ref}:{path}']), '<i2').reshape(shape) / 100)
        out.append(np.fromfile(path, '<i2').reshape(shape) / 100)
    return out


def at(h, x, z):
    """As Ground.at in src/city/ground.js."""
    a, b = (np.asarray(x, float) + 1250) / 4, (np.asarray(z, float) + 950) / 4
    i, j = np.clip(np.floor(a).astype(int), 0, 624), np.clip(np.floor(b).astype(int), 0, 474)
    u, v = a - i, b - j
    low = h[j, i] * (1 - u - v) + h[j, i + 1] * u + h[j + 1, i] * v
    high = h[j + 1, i + 1] + (h[j + 1, i] - h[j + 1, i + 1]) * (1 - u) + (h[j, i + 1] - h[j + 1, i + 1]) * (1 - v)
    return np.where(u + v < 1, low, high)


def outline(name):
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    return unary_union([Polygon(r[0], r[1:]).buffer(0) for r in json.load(open(f'public/city/ground/{name}.json'))['outline']])


def bumps(h, lines):
    out = []
    for p in lines:
        y = at(h, p[:, 0], p[:, 1])
        out += [(abs(y[i] - (y[i - 16] + y[i + 16]) / 2), *p[i]) for i in range(16, len(y) - 16)]
    return out


def check(names, ref):
    import shapely
    from shapely.geometry import LineString
    from shapely.ops import unary_union
    import lidar_levels
    import place_doors
    import views
    old, new, old_h, new_h = grids(ref)
    shapes = {n: outline(n) for n in names}
    near, bad, look = unary_union(list(shapes.values())), [], []

    print(f'Bumps of the terrain along the axes, over {BUMP * 100:.0f} cm of {ref} -> now')
    streets = collections.defaultdict(list)
    for s in json.load(open('public/city/city.json'))['streets']:
        part = LineString(s['p']).intersection(near) if len(s['p']) > 1 else None
        for l in getattr(part, 'geoms', [part] if part is not None else []):
            if l.length > 12:
                streets[s['n'] or 'no name'].append(np.array([l.interpolate(d).coords[0] for d in np.arange(0, l.length, 0.25)]))
    for n, lines in sorted(streets.items()):
        a, b = bumps(old, lines), bumps(new, lines)
        was, now, worst = np.mean([q[0] > BUMP for q in a]), np.mean([q[0] > BUMP for q in b]), max(b)
        wrong = len(b) / 4 > STREET and (now > SHARE or worst[0] > WORST or now > was + 0.03)
        text = f'{n}: {was:.0%} -> {now:.0%} of {len(b) / 4:.0f} m, worst {worst[0] * 100:.0f} cm at {worst[1]:.0f},{worst[2]:.0f}'
        print('  BAD ' if wrong else '  ok  ', text)
        if wrong:
            bad.append(text)

    if os.path.exists(lidar_levels.POINTS):
        print('Laser on each paving: a survey that lies in a bank or over a wall shows here')
        points = np.load(lidar_levels.POINTS).astype(float)
        for n in names:
            t, _ = lidar_levels.targets(points, [n])
            off = t[:, 2] - at(new, t[:, 0], t[:, 1])
            far = abs(off) > lidar_levels.FAR
            cells = collections.Counter((round(x / 12) * 12, round(z / 12) * 12) for x, z in t[far, :2])
            spots = [f'{x},{z}' for (x, z), k in cells.most_common(8) if k >= 25]
            text = f'{n}: {len(t)} points, {far.mean() if len(t) else 0:.1%} over {lidar_levels.FAR * 100:.0f} cm off, middle {np.median(abs(off)) * 100 if len(t) else 0:.1f} cm'
            wrong = len(t) > 50 and (far.mean() > OFF or np.median(abs(off)) > 0.05)
            print('  BAD ' if wrong else '  ok  ', text)
            if wrong:
                bad.append(text)
            if spots:
                look.append(f'laser and {n} disagree: python3 scripts/ground/level_check.py look ' + ' '.join(spots))
    else:
        bad.append(f'{lidar_levels.POINTS} is missing, the levels were not compared with the laser')

    print('Cameras of the car, which know nothing of the laser')
    eye = views.World(real=True).eye
    for n, s in shapes.items():
        e = eye[shapely.contains_xy(s, eye[:, 0], eye[:, 2])]
        if len(e) < 4:
            print('  --  ', n, 'has', len(e))
            continue
        d = at(new, e[:, 0], e[:, 2]) - (e[:, 1] - CAMERA + LASER)
        k = np.argmax(abs(d - np.median(d)))
        text = f'{n}: {len(e)} cameras, terrain off by {np.median(d):+.2f}, spread {d.std():.2f}, farthest at {e[k, 0]:.0f},{e[k, 2]:.0f}'
        print('  BAD ' if d.std() > SPREAD else '  ok  ', text)
        if d.std() > SPREAD:
            bad.append(text)

    print('Doors')
    doors, by = [], shapely.buffer(near, 1.2)
    for w in place_doors.walls():
        m = place_doors.spot(w, w['long'] / 2)
        for o in w['open']:
            if o.get('h0', 0) > 1.2 or (o['kind'] == 'glazing' and o.get('h0', 0) > 0.5):
                continue
            x = (o['x0'] + o['x1']) / 2
            p = place_doors.spot(w, x, 0.6)
            if shapely.contains_xy(by, *p):
                doors.append([float(at(h, *m) + o.get('h0', 0) - at(g, *p)) for h, g in ((old_h, old), (new_h, new))] + [f"{w['wall']} {o['kind']} at {x:.1f}"])
    if doors:
        for k, t in ((0, ref), (1, 'now')):
            d = np.array([q[k] for q in doors])
            print(f'       {t}: {len(d)}, within 5 cm {np.mean(abs(d) < 0.05):.0%}, sunk over 15 cm {np.mean(d < -DOOR):.0%}, hanging over 15 cm {np.mean(d > DOOR):.0%}')
        worse = sorted((q for q in doors if q[1] < -DOOR and q[1] < q[0] - 0.05), key=lambda q: q[1])
        if worse:
            look.append(f'{len(worse)} doors sank: correct their `h0` or list them: ' + '; '.join(f'{q[2]} {-q[1] * 100:.0f} cm' for q in worse[:20]))

    print('Houses')
    if abs((new - old) - (new_h - old_h)).max() > 0.011:
        bad.append('ground.bin and ground_houses.bin did not move alike: use lidar_levels.py apply')
    step, moved = new_h - old_h, []
    for b in json.load(open('local/city.json'))['buildings']:
        if b.get('gone'):
            continue
        d = at(step, np.array(b['r'][0][::2]), np.array(b['r'][0][1::2]))
        if abs(d).max() > 0.05:
            moved.append((float(d.max() - d.min()), float(d[np.argmax(abs(d))]), b['id'], b['n']))
    print(f'       {len(moved)} moved over 5 cm, {sum(abs(m[1]) > 1 for m in moved)} over a metre, {sum(m[0] > TILT for m in moved)} with walls a metre apart')
    moved.sort(reverse=True)
    say = lambda l: '; '.join(f'{i} {n} {d:+.1f} m, {t:.1f} m between its own walls' for t, d, i, n in l[:8]) + (f' and {len(l) - 8} more' if len(l) > 8 else '')
    far = [m for m in moved if m[0] > TILT or abs(m[1]) > 1]
    some = [m for m in moved if m not in far and m[0] > 0.5]
    if far:
        bad.append(f'{len(far)} houses move or tilt by a metre: leave this street out, or show that it is so: {say(far)}')
    if some:
        look.append(f'{len(some)} houses tilt by half a metre, see their roofs: {say(some)}')
    print()
    for t in look:
        print('LOOK', t)
    for t in bad:
        print('BAD ', t)
    print('all well' if not bad else f'{len(bad)} bad')
    return not bad


def look_at(spots, ref):
    import ground_views
    import lidar_levels
    from PIL import Image, ImageDraw
    points, h, half = np.load(lidar_levels.POINTS).astype(float), grids(ref)[0] if ref else grids('HEAD')[1], 24
    shapes = [outline(n) for n in json.load(open('src/city/pavings.json'))]
    sheet = Image.new('RGB', (1920, 960 * len(spots)))
    for row, (x0, z0) in enumerate(spots):
        plain = Image.fromarray(ground_views.ortho(x0 - half, z0 - half, x0 + half, z0 + half, 0.05)).resize((960, 960))
        im = plain.copy()
        d = ImageDraw.Draw(im)
        to = lambda x, z: ((x - x0 + half) * 20, (z - z0 + half) * 20)
        p = points[(abs(points[:, 0] - x0) < half) & (abs(points[:, 1] - z0) < half)]
        for (x, z, _), v in zip(p, p[:, 2] - at(h, p[:, 0], p[:, 1])):
            a, b = to(x, z)
            c = int(60 + 195 * min(1, abs(v) / 1.5))
            d.ellipse((a - 3, b - 3, a + 3, b + 3), fill=(c, 60, 60) if v > 0 else (60, 60, c))
        for s in shapes:
            for q in getattr(s, 'geoms', [s]):
                for r in [q.exterior, *q.interiors]:
                    d.line([to(x, z) for x, z in r.coords], fill=(255, 220, 0), width=3)
        for e in range(-20, 21, 10):
            d.text((to(x0 + e, 0)[0], 4), f'{x0 + e:.0f}', fill='white')
            d.text((4, to(0, z0 + e)[1]), f'{z0 + e:.0f}', fill='white')
        sheet.paste(plain, (0, 960 * row))
        sheet.paste(im, (960, 960 * row))
    os.makedirs('local/checks', exist_ok=True)
    sheet.save('local/checks/levels.jpg', quality=90)
    print('local/checks/levels.jpg', len(spots), 'places')


if __name__ == '__main__':
    args, since = sys.argv[1:], None
    if '--since' in args:
        k = args.index('--since')
        since = args[k + 1]
        del args[k:k + 2]
    if args == ['list']:
        import glob
        done = {p for f in glob.glob('scripts/ground/levels/*.json') for p in json.load(open(f))['pavings']}
        print(*[n for n in json.load(open('src/city/pavings.json')) if n not in done])
    elif args[:1] == ['look'] and len(args) > 1:
        look_at([tuple(map(float, a.split(','))) for a in args[1:]], since)
    elif args and args[0][0] != '-':
        sys.exit(0 if check(args, since or 'HEAD') else 1)
    else:
        sys.exit(__doc__)
