"""Pictures of the traffic signs that were placed, to tell the real ones, their kind and where they look.

usage: signs_views.py HEADS NAME      in local/signs, after signs_find.py and `signals_place.py ../signs/seen.json ../signs/HEADS`
       signs_views.py heads_all.json all
Writes local/signs/NAME_posts.json (boards gathered by post, only those of the size of a sign, without what is in public/city already or in looked.json)
and local/signs/NAME_<n>.jpg. `over`: foot and top of each board over the pavement, taken from the height of the cameras, for the ground of the game may lie otherwise.
A post is seen from up to three sides at least 45 degrees apart, the nearest first; above each picture its number, the side it is seen from
in degrees as `yaw` in the game (0 = from +z, 90 = from +x) and how far. The front looks to the side where it shows widest. Private use only, like the panoramas.
looked.json: [[x, z] ...], places that were judged before.
"""
import json
import math
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

sys.path[:0] = ['scripts/panos', 'scripts/city']
import signals_views as v
import views
from signals_find import cameras, picture

OUT, SIDES, ROWS, PAIRS = 'local/signs', 3, 7, 3
v.SIDE, v.SIZE = 230, 2.4


def fits(h):
    return 0.25 < h['wide'] < 1.2 and 0.25 < h['high'] - h['low'] < 1.8 and h['low'] > 1.1


def prepare():
    global world, info, eye
    world = views.World(real=True)
    info, eye = cameras()
    cv2.setNumThreads(1)


def distances(p):
    x, z = p['x'], p['z']
    ground = float(world.height([x], [z])[0])
    far = np.hypot(eye[:, 0] - x, eye[:, 2] - z)
    far[np.abs(eye[:, 1] - 2.12 - ground) > 2.5] = 99      # taken in the underpass below, or on the road above
    return ground, far


def sheet(job):
    name, k, posts = job
    rows, kept = [], {}
    for n, p in posts:
        x, z = p['x'], p['z']
        ground, far = distances(p)
        y = ground + (min(h['low'] for h in p['heads']) + max(h['high'] for h in p['heads'])) / 2
        seen, row = [], []
        for i in np.argsort(far):
            if far[i] > 18 or len(row) == SIDES:
                break
            way = math.atan2(eye[i][0] - x, eye[i][2] - z)
            if far[i] < 3 or any(abs(math.remainder(way - s, 2 * math.pi)) < 0.78 for s in seen):
                continue
            if i not in kept:
                im = picture(info[i]['file'])
                if im is None:
                    continue
                if len(kept) > 8:
                    kept.pop(next(iter(kept)))
                kept[i] = im
            cut = np.clip(v.look(kept[i], eye[i], x, y, z) * 1.3, 0, 255).astype(np.uint8)
            text = f'#{n} {math.degrees(way):.0f} {far[i]:.0f}m'
            for c, t in (((0, 0, 0), 3), ((0, 255, 255), 1)):
                cv2.putText(cut, text, (4, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.5, c, t, cv2.LINE_AA)
            seen.append(way)
            row.append(cut)
        rows.append(np.hstack(row + [np.zeros((v.SIDE, v.SIDE, 3), np.uint8)] * (SIDES - len(row))))
    rows += [np.zeros_like(rows[0])] * (ROWS * PAIRS - len(rows))
    cv2.imwrite(f'{OUT}/{name}_{k}.jpg', np.hstack([np.vstack(rows[c * ROWS:(c + 1) * ROWS]) for c in range(PAIRS)]), [cv2.IMWRITE_JPEG_QUALITY, 90])


if __name__ == '__main__':
    heads, name = sys.argv[1:3]
    prepare()
    done = [s[1:3] for s in json.load(open('public/city/signs.json'))] + [s[1:3] for s in json.load(open('public/city/promenade.json'))['stands'] if s[0] in ('hung', 'post')]
    looked = json.load(open(f'{OUT}/looked.json')) if os.path.exists(f'{OUT}/looked.json') else []
    near = lambda p, places, d: any(math.dist((p['x'], p['z']), q) < d for q in places)
    posts = [p for p in v.posts([h for h in json.load(open(f'{OUT}/{heads}')) if fits(h)]) if not near(p, done, 1) and not near(p, looked, 0.6)]
    posts.sort(key=lambda p: (p['x'] // 100, p['z'] // 100, p['x']))
    for p in posts:
        ground, far = distances(p)
        up = ground - float(np.mean(eye[np.argsort(far)[:3], 1])) + 2.0
        p['over'] = [[round(h['low'] + up, 2), round(h['high'] + up, 2)] for h in p['heads']]
    json.dump(posts, open(f'{OUT}/{name}_posts.json', 'w'), indent=0)
    full = ROWS * PAIRS
    jobs = [(name, k // full, list(enumerate(posts))[k:k + full]) for k in range(0, len(posts), full)]
    with ProcessPoolExecutor(4, initializer=prepare) as pool:
        list(pool.map(sheet, jobs))
    print('posts', len(posts), 'sheets', len(jobs))
