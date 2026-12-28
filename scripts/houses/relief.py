"""Reads windows, doors and balconies off the straightened fronts, for src/city/relief.js to rebuild them.

Trial on the Placa de la Font; reads and writes local/relief. For private use: see icgc.py.
usage: relief.py [x z radius [detect | ready]]   (detect: only look; ready: only build what was looked at)
"""
import json
import math
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor

os.environ['PYTORCH_ENABLE_MPS_FALLBACK'] = '1'
import cv2
import numpy as np
import torch
from PIL import Image
from transformers import AutoModelForZeroShotObjectDetection, AutoProcessor

import bake_facades as bf

OUT = 'local/relief'
MODEL = 'IDEA-Research/grounding-dino-base'
PX = bf.PIXEL


def detect(net, prep, im, words='window. balcony. door. shop front. awning.', least=0.24):
    # The pictures run from p to q, which is mirrored as seen from the street.
    pic = Image.fromarray(im[:, ::-1, ::-1].copy())
    x = prep(images=pic, text=words, return_tensors='pt').to(net.device)
    with torch.no_grad():
        y = net(**x)
    r = prep.post_process_grounded_object_detection(y, x['input_ids'], threshold=least, text_threshold=0.2,
                                                    target_sizes=[pic.size[::-1]])[0]
    w = im.shape[1]
    out = []
    for (x0, y0, x1, y1), name, score in zip(r['boxes'].tolist(), r['text_labels'], r['scores'].tolist()):
        kind = next((k for k in ('balcony', 'window', 'awning', 'shop', 'door') if k in name.replace('canopy', 'awning')), None)
        if kind:
            out.append([kind, score, (w - x1) * PX, y0 * PX, (w - x0) * PX, y1 * PX])
    return out


def shared(a, b):
    """Overlap as a part of the smaller box."""
    w = min(a[4], b[4]) - max(a[2], b[2])
    h = min(a[5], b[5]) - max(a[3], b[3])
    return max(w, 0) * max(h, 0) / max(min((a[4] - a[2]) * (a[5] - a[3]), (b[4] - b[2]) * (b[5] - b[3])), 1e-3)


def thin(boxes):
    kept = []
    for b in sorted(boxes, key=lambda b: -b[1]):
        if all(shared(b, k) < 0.5 for k in kept):
            kept.append(b)
    return kept


def groups(values, gap):
    order = np.argsort(values)
    out = [[order[0]]] if len(order) else []
    for a, b in zip(order, order[1:]):
        if values[b] - values[a] > gap:
            out.append([])
        out[-1].append(b)
    return out


def arrange(found, wide, high, good, base):
    """Boxes to a tidy front. Heights are metres down from the roof; base(x) is where the street is."""
    ok = [b for b in found if (b[4] - b[2]) * (b[5] - b[3]) < 0.35 * wide * high and b[4] - b[2] > 0.35 and b[5] - b[3] > 0.35]
    balconies = thin([b for b in ok if b[0] == 'balcony' and b[5] - b[3] < 3.4 and b[5] < base((b[2] + b[4]) / 2) - 1.8])
    holes = [b for b in ok if b[0] in ('window', 'door', 'shop')]
    doors, windows = [], []
    for b in holes:
        if b[5] > base((b[2] + b[4]) / 2) - 0.9:
            if b[4] - b[2] < 5.5 and b[5] - b[3] < 4.6:
                doors.append(b)
        elif 0.4 < b[4] - b[2] < 3.6 and b[5] - b[3] < 3.6:
            windows.append(b)
    doors, windows = thin(doors), thin(windows)

    for b in balconies:
        floor = b[5] - 0.08
        inside = [w for w in windows if b[2] - 0.2 < (w[2] + w[4]) / 2 < b[4] + 0.2 and w[3] < floor - 1 and w[5] > b[3] - 0.3 and w[3] > floor - 3.6]
        for w in inside:
            w[5] = floor
        if not inside:
            m = (b[2] + b[4]) / 2
            windows.append(['window', 0.2, m - 0.55, floor - 2.35, m + 0.55, floor])

    if windows:
        # Rows share their top and columns their sides.
        rows = groups([(w[3] * 0.7 + w[5] * 0.3) for w in windows], 0.75)
        columns = groups([(w[2] + w[4]) / 2 for w in windows], 0.55)
        for g in rows:
            top, foot = np.median([windows[i][3] for i in g]), np.median([windows[i][5] for i in g])
            for i in g:
                if abs(windows[i][3] - top) < 0.4:
                    windows[i][3] = top
                if abs(windows[i][5] - foot) < 0.3:
                    windows[i][5] = foot
        for g in columns:
            m = np.median([(windows[i][2] + windows[i][4]) / 2 for i in g])
            half = np.median([windows[i][4] - windows[i][2] for i in g]) / 2
            for i in g:
                w = windows[i]
                if abs(w[4] - w[2] - 2 * half) < 0.5:
                    w[2], w[4] = m - half, m + half
        # A gap in the pattern that no photograph shows is filled in from its row and column.
        for r in rows:
            for c in columns:
                if set(r) & set(c) or len(r) < 2 or len(c) < 2:
                    continue
                m = np.median([(windows[i][2] + windows[i][4]) / 2 for i in c])
                half = np.median([windows[i][4] - windows[i][2] for i in c]) / 2
                top, foot = np.median([windows[i][3] for i in r]), np.median([windows[i][5] for i in r])
                patch = good[int(top / PX):int(foot / PX) + 1, max(int((m - half) / PX), 0):int((m + half) / PX) + 1]
                if patch.size and patch.mean() < 0.5 and all(shared(['', 0, m - half, top, m + half, foot], w) < 0.2 for w in windows):
                    windows.append(['window', 0.1, m - half, top, m + half, foot])
                    here = [b for i in r for b in balconies if b[2] < (windows[i][2] + windows[i][4]) / 2 < b[4] and abs(b[5] - foot) < 0.4]
                    if len(here) * 2 > len(r):
                        b = here[0]
                        side = min((b[4] - b[2]) / 2, half + 0.5)
                        balconies.append(['balcony', 0.1, m - side, b[3], m + side, b[5]])
    windows = [w for w in thin(windows) if w[2] > 0.08 and w[4] < wide - 0.08 and w[3] > 0.1]
    doors = [d for d in doors if all(shared(d, w) < 0.15 for w in windows)]
    for d in doors:
        d[2], d[4], d[3] = max(d[2], 0.08), min(d[4], wide - 0.08), max(d[3], 0.3)
        d[5] = base((d[2] + d[4]) / 2)
    return windows, [d for d in doors if d[4] - d[2] > 0.5 and d[5] - d[3] > 1], thin(balconies)


def guess(windows, balconies, wide, good, base):
    """Windows for the stretches of wall that no photograph shows, in step with those that it does."""
    floors = groups([w[5] for w in windows], 0.9) if windows else []
    feet = [float(np.median([windows[i][5] for i in g])) for g in floors]
    street = base(wide / 2)
    levels, foot = [], street - 4.3
    while foot > 2.6:
        near = [f for f in feet if abs(f - foot) < 1.5]
        foot = min(near, key=lambda f: abs(f - foot)) if near else foot
        levels.append(foot)
        foot -= 3.05
    n = max(1, round(wide / 2.9))
    iron = len(balconies) * 3 >= len(windows)
    for foot in levels:
        for i in range(n):
            m = wide * (i + 0.5) / n
            box = ['window', 0.05, m - 0.5, foot - 2.2, m + 0.5, foot]
            if box[3] < 0.5 or m < 0.8 or m > wide - 0.8:
                continue
            room = ['', 0, m - 1.0, foot - 2.5, m + 1.0, foot + 0.3]
            patch = good[int(box[3] / PX):int(foot / PX), int(box[2] / PX):int(box[4] / PX)]
            if patch.size and patch.mean() < 0.35 and all(shared(room, b) < 0.05 for b in windows + balconies):
                windows.append(box)
                if iron:
                    balconies.append(['balcony', 0.05, m - 0.85, foot - 1, m + 0.85, foot + 0.08])


def shades(found, base):
    """Awnings over the shops, with how far they reach out."""
    out = []
    for b in thin([b for b in found if b[0] == 'awning' and b[1] > 0.3]):
        clear = base((b[2] + b[4]) / 2) - b[5]
        if 1.7 < clear < 3.8 and b[4] - b[2] > 1.2 and 0.3 < b[5] - b[3] < 2.2:
            out.append(b + [float(np.clip((b[5] - b[3]) * 1.1, 0.7, 1.5))])
    return out


def massive(im, good, b):
    """Whether a balcony has a solid front: then the foot of its window cannot be seen."""
    y0, y1 = max(int((b[5] - 0.9) / PX), 0), int((b[5] - 0.25) / PX)
    x0, x1 = max(int(b[2] / PX), 0), int(b[4] / PX)
    if y1 - y0 < 4 or x1 - x0 < 4 or good[y0:y1, x0:x1].mean() < 0.6:
        return False
    light = im.astype(np.float32).mean(-1)
    front = light[y0:y1, x0:x1]
    wall = np.percentile(light[max(y0 - int(1.5 / PX), 0):y1], 70)
    return bool((front < 0.6 * wall).mean() < 0.12 and np.median(front) > 0.75 * wall)


def bare_wall(good, windows, doors, balconies):
    bare = good.copy()
    for group, side, up, below in ((windows, 0.1, 0.1, 0.1), (doors, 0.05, 0.05, 0.0), (balconies, 0.15, 0.05, 0.5)):
        for b in group:
            bare[max(int((b[3] - up) / PX), 0):int((b[5] + below) / PX), max(int((b[2] - side) / PX), 0):int((b[4] + side) / PX)] = False
    return bare


def paint(part):
    """The colour of the paint: its hue from the photograph, its brightness evened out."""
    c = np.median(part, axis=0)
    light = float(c @ np.array([0.114, 0.587, 0.299]))
    c = c * np.clip(light, 135, 200) / max(light, 1)
    c = c.mean() + (c - c.mean()) * 1.15
    return [int(v) for v in np.clip(c, 0, 245)[::-1]]


def pane(im, good, b):
    """How far a blind is down, and its colour."""
    y0, y1, x0, x1 = int(b[3] / PX), int(b[5] / PX), int(b[2] / PX), int(b[4] / PX)
    m = max(1, (x1 - x0) // 6)
    part = im[y0 + 2:y1, x0 + m:max(x1 - m, x0 + m + 1)].astype(np.float32)
    if part.size == 0 or good[y0:y1, x0:x1].mean() < 0.4:
        return 0.0, [120, 110, 95]
    light = np.median(part.max(-1), axis=1)
    shut = light > max(70, 0.42 * np.percentile(im.max(-1), 75))
    n = int(np.argmin(shut)) if not shut.all() else len(shut)
    share = n / len(shut)
    if share < 0.12:
        return 0.0, [120, 110, 95]
    return round(min(share, 1), 2), [int(c) for c in np.median(part[:max(n, 1)].reshape(-1, 3), axis=0)[::-1]]


def detection_dir():
    return f'{OUT}/turn-{bf.views.TURN!r}'


def detection_files(wall):
    stem = f"{detection_dir()}/{wall['b']}_{wall['ring']}_{wall['edge']}"
    return stem + '.json', stem + '_street.json'


if __name__ == '__main__':
    only = 'detect' in sys.argv
    if 'ready' not in sys.argv:
        os.makedirs(detection_dir(), exist_ok=True)
    bf.start()
    spot = [float(a) for a in sys.argv[1:4]] or [20.0, -95.0, 95.0]
    prep = net = None
    done, pictures = [], []
    def looked_at():
        for wall in bf.world.walls():
            c = (wall['p'] + wall['q']) / 2
            if math.hypot(c[0] - spot[0], c[1] - spot[1]) <= spot[2] and wall['len'] >= 3 and wall['top'] - wall['low'] >= 5 \
                    and all(map(os.path.exists, detection_files(wall))) and bf.world.look(wall, bf.VIEWS):
                yield wall

    if 'ready' in sys.argv:
        walls = list(looked_at())
        if not walls:
            sys.exit('No matching detections for this area and TURN. Run detect first.')
        pool = ProcessPoolExecutor(6, initializer=bf.start)
        todo = pool.map(bf.bake_loose, walls, chunksize=8)
    else:
        todo = ((wall, None) for wall in bf.world.walls())
    for wall, r in todo:
        c = (wall['p'] + wall['q']) / 2
        if math.hypot(c[0] - spot[0], c[1] - spot[1]) > spot[2] or wall['len'] < 3 or wall['top'] - wall['low'] < 5:
            continue
        if any(not os.path.exists(f'local/masks/{bf.world.file[i][:-4]}.png') for _, i in bf.world.look(wall, bf.VIEWS)):
            continue
        name = f"{wall['b']}_{wall['ring']}_{wall['edge']}"
        stores = detection_files(wall)
        if only and all(map(os.path.exists, stores)):
            continue
        if 'ready' in sys.argv and not all(map(os.path.exists, stores)):
            continue
        r = r if 'ready' in sys.argv else bf.bake(wall, 0.25)
        if not r:
            for store in stores if only else []:
                json.dump([], open(store, 'w'))
            continue
        im, good = r['im'], r['good']
        if not all(map(os.path.exists, stores)):
            if net is None:
                prep = AutoProcessor.from_pretrained(MODEL)
                net = AutoModelForZeroShotObjectDetection.from_pretrained(MODEL).to('mps' if torch.backends.mps.is_available() else 'cpu').eval()
            json.dump(detect(net, prep, im), open(stores[0], 'w'))
            # Awnings only show in a closer look at the ground floor.
            cut = max(im.shape[0] - int(5.5 / PX), 0)
            json.dump([[k, s, x0, y0 + cut * PX, x1, y1 + cut * PX] for k, s, x0, y0, x1, y1 in
                       detect(net, prep, im[cut:], 'awning. canopy.', 0.3) if k == 'awning'], open(stores[1], 'w'))
            print(name, time.strftime('%H:%M'), flush=True)
        if only:
            continue
        found, street = (json.load(open(store)) for store in stores)
        found = [b for b in found if b[0] != 'awning'] + street
        d = (wall['q'] - wall['p']) / wall['len']

        def base(s):
            return wall['top'] - float(bf.world.height([wall['p'][0] + d[0] * s], [wall['p'][1] + d[1] * s])[0])

        windows, doors, balconies = arrange([list(b) for b in found], wall['len'], wall['top'] - wall['low'], good, base)
        keep = bool(bf.world.city['buildings'][wall['b']]['n'])
        if keep:
            windows = [b for b in windows if b[1] > 0.3]
        else:
            guess(windows, balconies, wall['len'], good, base)
        awnings = shades(found, base)
        bare = bare_wall(good, windows, doors, balconies)
        f, h = im.astype(np.float32), im.shape[0]
        split = max(h - int(4.0 / PX), h // 3)
        upper, lower = f[:split][bare[:split]], f[split:][bare[split:]]
        whole = f[good] if good.any() else f.reshape(-1, 3)
        tint = paint(upper if len(upper) > 400 else whole)

        def colour(b):
            box = np.s_[max(int(b[3] / PX), 0):int(b[5] / PX), max(int(b[2] / PX), 0):int(b[4] / PX)]
            some = f[box][good[box]]
            return [int(v) for v in np.median(some, axis=0)[::-1]] if len(some) > 60 else None

        done.append({
            'at': [wall['b'], wall['ring'], wall['edge']], 'low': wall['low'], 'top': wall['top'], 'len': wall['len'],
            'street': round(base(wall['len'] / 2), 2), 'tint': tint, 'foot': paint(lower) if len(lower) > 400 else tint, 'keep': int(keep),
            'w': [[round(v, 2) for v in b[2:6]] + list(pane(im, good, b)) for b in windows],
            'd': [[round(v, 2) for v in b[2:6]] + [colour(b)] for b in doors],
            'a': [[round(v, 2) for v in b[2:7]] + [colour(b)] for b in awnings],
            'b': [[round(v, 2) for v in b[2:6]] + [int(massive(im, good, b))] for b in balconies]})
        if keep:  # buildings of note wear their photograph
            pictures.append((len(done) - 1, im))

    sheets, x, y, row = [np.zeros((4096, 4096, 3), np.uint8)], 0, 0, 0
    for k, im in sorted(pictures, key=lambda p: -p[1].shape[0]):
        im = cv2.copyMakeBorder(im, 6, 6, 6, 6, cv2.BORDER_REPLICATE)
        h, w = im.shape[:2]
        if x + w > 4096:
            x, y, row = 0, y + row, 0
        if y + h > 4096:
            sheets.append(np.zeros((4096, 4096, 3), np.uint8))
            x = y = row = 0
        sheets[-1][y:y + h, x:x + w] = im
        done[k]['pic'] = [len(sheets) - 1, x + 6, y + 6, w - 12, h - 12]
        x, row = x + w, max(row, h)
    if not only:
        for n, s in enumerate(sheets):
            cv2.imwrite(f'{OUT}/walls_{n}.jpg', s, [cv2.IMWRITE_JPEG_QUALITY, 90])
        json.dump({'sheets': len(sheets), 'walls': done}, open(f'{OUT}/relief.json', 'w'))
    print('walls', len(done), 'windows', sum(len(d['w']) for d in done), 'doors', sum(len(d['d']) for d in done), 'awnings', sum(len(d['a']) for d in done))
