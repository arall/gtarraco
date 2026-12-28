"""For house_check.mjs: the panoramas from which a house is seen in the street, cut out as a camera would see them.

usage: house_views.py HOUSE FOLDER   writes FOLDER/<n>_p.jpg and FOLDER/views.json
       house_views.py --plan HOUSE ...   lists required originals without reading images
       house_views.py --fetch HOUSE ...  downloads those that are missing into local/full/, about 4 MB each (terms: docs/data.md)
       house_views.py --street HOUSE ... prints the free views from the pavement as jobs for shots.mjs: four a street wall:
                                         square on, aslant from both sides, and up at the roof edge
"""
import json
import math
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, 'scripts/panos')
import views

def select(w, walls):
    # Select independently of the cache. Prefer the three longest visible
    # walls and one per other direction, including short visible returns.
    used, sides, selected = set(), set(), []
    for wall in sorted(walls, key=lambda x: -x['len']):
        mid, d = (wall['p'] + wall['q']) / 2, (wall['q'] - wall['p']) / wall['len']
        side = round(math.degrees(math.atan2(d[1], d[0])) / 60) % 6
        if len(selected) >= 3 and (side in sides or wall['len'] <= 3):
            continue
        n = np.array([d[1], -d[0]])
        square, aslant = [], []
        for score, i in w.look(wall, 8):
            if i in used:
                continue
            to = mid - w.eye[i][[0, 2]]
            turn = abs(math.degrees(math.atan2(to @ d, -(to @ n))))
            (square if turn < 28 else aslant).append((score, i))
        if not square and not aslant:
            continue
        for group in ([square, aslant] if not selected else [square or aslant]):
            if group:
                i = max(group)[1]
                used.add(i)
                yield wall, i
        selected.append(wall)
        sides.add(side)


def render(w, pairs, folder):
    W, H, out = 1000, 750, []
    for wall, i in pairs:
        mid = (wall['p'] + wall['q']) / 2
        e, to = w.eye[i], mid - w.eye[i][[0, 2]]
        az = math.atan2(to[0], -to[1])
        # wide enough for the whole wall, from the pavement to the roof
        spread = max(abs((math.atan2(c[0] - e[0], -(c[1] - e[2])) - az + math.pi) % (2 * math.pi) - math.pi) for c in (wall['p'], wall['q']))
        far = np.hypot(*to)
        low, high = math.atan2(wall['low'] - e[1], far), math.atan2(wall['top'] + 1 - e[1], far)
        pitch = min((low + high) / 2, 0.6)
        fov = min(max((high - low) * 1.15, 2 * math.atan(math.tan(min(spread * 1.1, 1.0)) * H / W), 0.7), 1.65)
        im = cv2.imread('local/full/' + w.file[i])
        if im is None:
            raise SystemExit('Unreadable panorama: local/full/' + w.file[i])
        t = math.tan(fov / 2)
        x, y = np.meshgrid(np.linspace(-t * W / H, t * W / H, W), np.linspace(t, -t, H))
        y2, z = y * math.cos(pitch) + math.sin(pitch), math.cos(pitch) - y * math.sin(pitch)
        u = (((np.arctan2(x, z) + az - views.TURN) / (2 * np.pi) + 0.5) % 1) * im.shape[1]
        v = (0.5 - np.arctan2(y2, np.hypot(x, z)) / np.pi) * im.shape[0]
        ph = cv2.remap(im, u.astype(np.float32), v.astype(np.float32), cv2.INTER_AREA, borderMode=cv2.BORDER_WRAP)
        ph = np.clip(ph * np.clip(150 / max(np.percentile(ph.max(-1), 60), 20), 0.8, 2.2), 0, 255).astype(np.uint8)
        if not cv2.imwrite(f'{folder}/{len(out)}_p.jpg', ph, [1, 92]):
            raise OSError('Cannot write photograph in ' + folder)
        out.append({'eye': e.tolist(), 'az': az, 'pitch': pitch, 'fov': math.degrees(fov),
                    'wall': w.name(wall['b'], 0, wall['edge']), 'panorama': w.file[i]})
    with open(f'{folder}/views.json', 'w') as f:
        json.dump(out, f)


def street_distance(w, mid, normal):
    # Skip the rasterised edge of this house. Leave room for balconies on
    # the opposite side, even when the old camera would land beyond it.
    distances = np.arange(1, 9.25, views.CELL / 2)
    x, z = (mid + distances[:, None] * normal).T
    rows = ((z + 950) / views.CELL).astype(int)
    cols = ((x + 1250) / views.CELL).astype(int)
    inside = (rows >= 0) & (rows < w.roof.shape[0]) & (cols >= 0) & (cols < w.roof.shape[1])
    hits = distances[inside][w.roof[rows[inside], cols[inside]] > -99]
    return max(1.0, hits[0] - 1.25) if len(hits) else 8


def street(w, walls):
    jobs = []
    for wall in walls:
        d = (wall['q'] - wall['p']) / wall['len']
        n, mid, name = np.array([d[1], -d[0]]), (wall['p'] + wall['q']) / 2, w.name(wall['b'], 0, wall['edge'])
        aside, high = d * (wall['len'] / 2 + 4), min((wall['top'] - wall['low']) * 0.7, 29)   # shots.mjs takes over 30 as metres above the sea
        clear = street_distance(w, mid, n)
        side = mid + n * min(3, clear)
        for kind, eye, h in (('front', mid + n * min(6, clear), 2), ('left', side + aside, 2), ('right', side - aside, 2), ('top', mid + n * clear, high)):
            jobs.append(f'view:{name}__{kind},{eye[0]:.2f},1.7,{eye[1]:.2f},{mid[0]:.2f},{h:.1f},{mid[1]:.2f},75')
    return jobs

def fetch(w, names):
    import icgc
    os.makedirs('local/full', exist_ok=True)
    for name in names:
        p, path = w.info[w.file.index(name)], 'local/full/' + name
        body = icgc.get(f"{icgc.BASE}files/{icgc.FOLDER}/{p['folder']}/{p['file']}")
        with open(path + '.part', 'wb') as f:
            f.write(body)
        os.replace(path + '.part', path)
        print('fetched', path)

def main(args):
    mode = args[0] if args[0] in ('--plan', '--fetch', '--street') else None
    plan = mode == '--plan'
    houses = args[1:] if mode else args[:1]
    w = views.World()
    buildings = w.city['buildings']
    wanted = {h: [] for h in houses}
    for wall in w.walls():
        b = buildings[wall['b']]
        if b['id'] in wanted and wall['ring'] == 0 and b['f'][0][wall['edge']] == '2':
            wanted[b['id']].append(wall)
    valid = {b['id'] for b in buildings if not b.get('gone')}
    if mode == '--street':
        print(json.dumps([j for walls in wanted.values() for j in street(w, walls)], indent=1))
        return
    report = {}
    for house, walls in wanted.items():
        pairs = list(select(w, walls))
        files = [w.file[i] for _, i in pairs]
        missing = [name for name in files if not os.path.isfile('local/full/' + name)]
        error = ('unknown house' if house not in valid else 'no street walls' if not walls else
                 'no panorama sees it' if not files else 'missing panorama' if missing else None)
        report[house] = dict(files=files, missing=missing, error=error)
        if mode == '--fetch':
            fetch(w, dict.fromkeys(missing))
            if error and not missing:
                print(f'{house}: {error}')
        elif not plan:
            if error:
                raise SystemExit(f'{house}: {error} ' + ', '.join('local/full/' + n for n in missing))
            render(w, pairs, args[1])
    if plan:
        print(json.dumps(report))


if __name__ == '__main__':
    main(sys.argv[1:])
