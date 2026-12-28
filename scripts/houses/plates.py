"""Reference plates of house fronts, for people and agents to read: one picture a wall, with a ruler in metres.

Each plate shows the wall square on as the best original panoramas (14400 px) see it, as from the street: x runs from
the left, h up from the pavement. Private use only, see icgc.py. Writes local/plates/<wall>.jpg and index.json.
usage: plates.py x0 z0 x1 z1 reach   (the axis of a street, and how far from it its fronts stand)
"""
import json
import math
import os
import sys
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from shapely import STRtree
from shapely.geometry import Point, Polygon

import bake_facades as bf
sys.path.insert(0, 'scripts/panos')
import icgc

OUT, FULL, STEP, VIEWS = 'local/plates', 'local/full', 0.015, 3
cache = OrderedDict()


def full(i):
    if i not in cache:
        cache[i] = cv2.imread(f'{FULL}/{bf.world.file[i]}')
        if len(cache) > 5:
            cache.popitem(last=False)
    cache.move_to_end(i)
    return cache[i]


def fetch(i):
    p, path = bf.world.info[i], f'{FULL}/{bf.world.file[i]}'
    if not os.path.exists(path):
        body = icgc.get(f"{icgc.BASE}files/{icgc.FOLDER}/{p['folder']}/{p['file']}")
        open(path + '.part', 'wb').write(body)
        os.rename(path + '.part', path)


def ruled(im, wide, high, below):
    """A white margin with metres: along the foot from the left, up the side from the pavement."""
    h, w = im.shape[:2]
    out = np.full((h + 40, w + 46, 3), 255, np.uint8)
    out[:h, 46:] = im
    for m in range(int(wide) + 1):
        x = 46 + int(m / wide * w)
        cv2.line(out, (x, h), (x, h + 10), (0, 0, 0), 2)
        cv2.putText(out, str(m), (x + 3, h + 32), 0, 0.6, (0, 0, 0), 1, cv2.LINE_AA)
    for m in range(int(high) + 1):
        y = int((1 - (m + below) / (high + below)) * h)
        cv2.line(out, (34, y), (46, y), (0, 0, 0), 2)
        cv2.putText(out, str(m), (2, y + 6), 0, 0.6, (0, 0, 0), 1, cv2.LINE_AA)
    return out


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(FULL, exist_ok=True)
    bf.start()
    world = bf.world
    x0, z0, x1, z1, reach = map(float, sys.argv[1:6])
    axis = np.array([x1 - x0, z1 - z0])
    long = float(np.hypot(*axis))
    axis /= long
    side = np.array([-axis[1], axis[0]])
    houses = [(k.split('.')[-1][:14], b) for k, b in json.load(open('data/catastro.json'))['Building'].items() if len(b['ring']) > 3]
    tree = STRtree([Polygon(b['ring']).buffer(0) for _, b in houses])

    chosen = []
    for wall in world.walls():
        m = (wall['p'] + wall['q']) / 2 - [x0, z0]
        d = (wall['q'] - wall['p']) / wall['len']
        out = np.array([d[1], -d[0]])
        along, off = float(m @ axis), float(m @ side)
        if not (0 < along < long and abs(off) < reach and wall['len'] > 2.5 and wall['top'] - wall['low'] > 6 and out @ side * np.sign(off) < -0.8):
            continue
        views = [i for _, i in world.look(wall, VIEWS)]
        if views:
            chosen.append((off > 0, along, wall, views))
    chosen.sort(key=lambda c: (c[0], c[1]))
    need = sorted({i for *_, v in chosen for i in v})
    print('fronts', len(chosen), 'originals', len(need), flush=True)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch, need))

    index = []
    bf.pano = full
    for far, along, wall, views in chosen:
        name = f"{wall['b']}_{wall['ring']}_{wall['edge']}"
        mid = (wall['p'] + wall['q']) / 2
        d = (wall['q'] - wall['p']) / wall['len']
        street = float(world.height([mid[0]], [mid[1]])[0])
        tall = dict(wall, top=wall['top'] + 1.5, low=street - 0.4)
        depth = bf.true_depth(wall, [(1, i) for i in views])
        shots = []
        for i in views:
            im = bf.warp(tall, i, STEP, depth)[:, ::-1]
            light = float(np.percentile(im.max(-1), 80))
            im = np.clip(im.astype(np.float32) * np.clip(190 / max(light, 30), 0.8, 2.6), 0, 255).astype(np.uint8)
            shots.append(ruled(im, wall['len'], tall['top'] - street, 0.4))
        ref, year = '', 0
        for deep in (1.5, 3, 5):
            hit = tree.query(Point(mid[0] - d[1] * deep, mid[1] + d[0] * deep), predicate='within')
            if len(hit):
                ref, year = houses[hit[0]][0], houses[hit[0]][1]['year']
                break
        photo = cv2.imread(f'local/catastro/{ref}.jpg') if ref and os.path.exists(f'local/catastro/{ref}.jpg') else None
        if photo is not None:
            k = shots[0].shape[0] / photo.shape[0]
            shots.append(cv2.resize(photo, None, fx=min(k, 1.6), fy=min(k, 1.6)))
        height = max(s.shape[0] for s in shots)
        plate = np.hstack([cv2.copyMakeBorder(s, 0, height - s.shape[0], 0, 14, cv2.BORDER_CONSTANT, value=(90, 90, 90)) for s in shots])
        k = min(1, 2400 / max(plate.shape[:2]))
        cv2.imwrite(f'{OUT}/{name}.jpg', cv2.resize(plate, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), [1, 90])
        for n, s in enumerate(shots[:VIEWS]):
            cv2.imwrite(f'{OUT}/{name}_v{n}.jpg', s, [1, 90])
        index.append({'wall': name, 'side': 'south' if far else 'north', 'along': round(along, 1), 'len': round(wall['len'], 2),
                      'high': round(wall['top'] - street, 2), 'year': year, 'ref': ref, 'catastro': photo is not None, 'depth': depth,
                      'id': world.city['buildings'][wall['b']]['id'], 'views': len(views)})
        print(name, index[-1]['side'], index[-1]['along'], index[-1]['len'], index[-1]['high'], year, flush=True)
    if os.path.exists(f'{OUT}/index.json'):  # keep what was made for other stretches
        mine = {i['wall'] for i in index}
        index = [i for i in json.load(open(f'{OUT}/index.json')) if i['wall'] not in mine] + index
    json.dump(index, open(f'{OUT}/index.json', 'w'), indent=0)
    print('done', len(index))
