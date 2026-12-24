"""Reference plates for whole houses in the zones of local/zones.json: every wall of a house that gives on a street.

For each wall local/plates/<wall>_v0.._v3.jpg (single panoramas, square on, ruler in metres), <wall>_clean.jpg (put
together from up to 8 panoramas, leaving out trees, cars and people where some view sees past them) and one sheet
<wall>.jpg with all of it. local/plates/houses.json lists the houses. Private use only, see icgc.py.
usage: house_plates.py [zone ...] [only=WALL,WALL... | new]   (only: these walls again; new: walls that have no plate yet)
"""
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

import cv2
import numpy as np
from shapely.geometry import Point, Polygon

import bake_facades as bf
import plates

OUT, STEP, VIEWS = plates.OUT, 0.015, 4


def setup():
    bf.start()
    bf.pano, bf.PIXEL, bf.VIEWS = plates.full, 0.02, 8


def stand(wall):
    """The wall from 0.4 m under the pavement to 1.5 m over the roof, and the height of the pavement."""
    mid = (wall['p'] + wall['q']) / 2
    street = float(bf.world.height([mid[0]], [mid[1]])[0])
    return dict(wall, top=wall['top'] + 1.5, low=street - 0.4), street


def plate(wall):
    world = bf.world
    name = world.name(wall['b'], wall['ring'], wall['edge'])
    seen = world.look(wall, bf.VIEWS)
    tall, street = stand(wall)
    high = tall['top'] - street
    info = {'wall': name, 'len': round(wall['len'], 2), 'high': round(wall['top'] - street, 2), 'views': min(len(seen), VIEWS)}
    if not seen:
        return info
    depth = info['depth'] = bf.true_depth(wall, seen)
    shots = []
    for n, (_, i) in enumerate(seen[:VIEWS]):
        im = bf.warp(tall, i, STEP, depth)[:, ::-1]
        im = np.clip(im.astype(np.float32) * np.clip(190 / max(float(np.percentile(im.max(-1), 80)), 30), 0.8, 2.6), 0, 255).astype(np.uint8)
        shots.append(plates.ruled(im, wall['len'], high, 0.4))
        cv2.imwrite(f'{OUT}/{name}_v{n}.jpg', shots[-1], [1, 90])
    try:
        r = bf.bake(tall, 0.05)
    except cv2.error:
        r = None
    if r:
        info['clean'] = round(float(r['cover']), 2)
        im = r['im'][:, ::-1].copy()
        im[~r['good'][:, ::-1]] = im[~r['good'][:, ::-1]] // 2 + 90  # greyed: seen by no panorama
        clean = plates.ruled(cv2.resize(im, (shots[0].shape[1] - 46, shots[0].shape[0] - 40)), wall['len'], high, 0.4)
        cv2.imwrite(f'{OUT}/{name}_clean.jpg', clean, [1, 90])
        shots.insert(0, clean)
    ref = world.city['buildings'][wall['b']]['id'][1:]
    photo = cv2.imread(f'local/catastro/{ref}.jpg') if os.path.exists(f'local/catastro/{ref}.jpg') else None
    if photo is not None:
        k = min(shots[0].shape[0] / photo.shape[0], 1.6)
        shots.append(cv2.resize(photo, None, fx=k, fy=k))
    height = max(s.shape[0] for s in shots)
    sheet = np.hstack([cv2.copyMakeBorder(s, 0, height - s.shape[0], 0, 14, cv2.BORDER_CONSTANT, value=(90, 90, 90)) for s in shots])
    k = min(1, 2400 / max(sheet.shape[:2]))
    cv2.imwrite(f'{OUT}/{name}.jpg', cv2.resize(sheet, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), [1, 90])
    return info


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    setup()
    world, first = bf.world, bf.world.city['parcels_from']
    zones = json.load(open('local/zones.json'))
    path = f'{OUT}/houses.json'
    before = json.load(open(path)) if os.path.exists(path) else {}
    known = {w['wall'] for h in before.values() for w in h['walls']}
    names = [a for a in sys.argv[1:] if a in zones] or list(zones)
    only = next((a[5:].split(',') for a in sys.argv[1:] if a.startswith('only=')), None)
    some = only is not None or 'new' in sys.argv
    todo = []
    for wall in world.walls():
        b = world.city['buildings'][wall['b']]
        if wall['b'] < first or b['f'][0][wall['edge']] != '2' or wall['len'] < 0.8:
            continue
        inside = Polygon(b['r'][0] and np.array(b['r'][0]).reshape(-1, 2)).buffer(0).representative_point()
        zone = next((z for z in names if Polygon(zones[z]).buffer(1).contains(Point(inside))), None)
        if not zone:  # a house taken in from outside goes with the zone beside it
            zone = min(names, key=lambda z: Polygon(zones[z]).distance(Point(inside)))
        if zone and (not some or (world.name(wall['b'], 0, wall['edge']) in only if only else world.name(wall['b'], 0, wall['edge']) not in known)):
            todo.append((zone, wall))
    need = sorted({i for _, w in todo for _, i in world.look(w, bf.VIEWS)})
    print('walls', len(todo), 'originals', len(need), 'to fetch', sum(not os.path.exists(f'{plates.FULL}/{world.file[i]}') for i in need), flush=True)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(plates.fetch, need))
    with ProcessPoolExecutor(int(os.environ.get('WORKERS', 5)), initializer=setup) as pool:
        infos = list(pool.map(plate, [w for _, w in todo]))
    houses = {k: h for k, h in before.items() if some or h['zone'] not in names}
    for (zone, wall), info in zip(todo, infos):
        b = world.city['buildings'][wall['b']]
        c = np.array(b['r'][0]).reshape(-1, 2).mean(0)
        h = houses.setdefault(b['id'], {'zone': zone, 'year': b['y'], 'use': b['use'], 'at': [round(float(v), 1) for v in c], 'walls': []})
        h['walls'] = [w for w in h['walls'] if w['wall'] != info['wall']] + [info]
    json.dump(houses, open(path + '.part', 'w'), indent=0)
    os.replace(path + '.part', path)
    print('houses', len(houses), 'walls', len(infos), 'without views', [i['wall'] for i in infos if not i['views']])
