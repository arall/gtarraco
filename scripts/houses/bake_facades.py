"""Straightens the house fronts out of the panoramas and packs them into sheets, one set per 80 m tile.

Reads local/panos, writes local/facades. For private use: see icgc.py.
usage: bake_facades.py [x z radius]   (only the walls around a spot, for trying things out)
       bake_facades.py tiles FILE     (only the tiles named in a JSON list; the rest stays as it is)
"""
import json
import math
import os
import sys
from collections import OrderedDict, defaultdict
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

sys.path.insert(0, 'scripts/panos')
import views

OUT = 'local/facades'
TILE = 80
PIXEL = 0.04
PARAPET = 0.0
PAD = 6
SHEET = 4096
VIEWS = 6

world = None
cache = OrderedDict()
marks = OrderedDict()


def pano(i):
    if i not in cache:
        cache[i] = cv2.imread('local/panos/' + world.file[i])
        if len(cache) > 26:
            cache.popitem(last=False)
    cache.move_to_end(i)
    return cache[i]


def warp(wall, i, step, depth=0.0, shift=(0.0, 0.0)):
    """The wall as panorama i sees it, `depth` metres in front of its plane."""
    w, h = max(2, round(wall['len'] / step)), max(2, round((wall['top'] + PARAPET - wall['low']) / step))
    d = (wall['q'] - wall['p']) / wall['len']
    s = (np.arange(w) + 0.5) * wall['len'] / w + shift[0]
    y = wall['top'] + PARAPET - (np.arange(h) + 0.5) * (wall['top'] + PARAPET - wall['low']) / h - shift[1]
    eye = world.eye[i]
    dx = wall['p'][0] + d[0] * s + d[1] * depth - eye[0]
    dz = wall['p'][1] + d[1] * s - d[0] * depth - eye[2]
    far = np.hypot(dx, dz)
    im = pano(i)
    H, W = im.shape[:2]
    u = ((np.arctan2(dx, -dz) - views.TURN) / (2 * np.pi) + 0.5) * W - 0.5
    u = np.unwrap(u, period=W)
    v = (0.5 - np.arctan2(y[:, None] - eye[1], far[None, :]) / np.pi) * H - 0.5
    u0 = math.floor(u.min()) - 2
    span = int(math.ceil(u.max())) - u0 + 3
    v0 = max(0, int(v.min()) - 2)
    v1 = min(H, int(v.max()) + 3)
    if span < 2 or v1 - v0 < 2:
        return np.zeros((h, w, 3), np.uint8)
    part = im[v0:v1].take(np.arange(u0, u0 + span) % W, axis=1)
    # Where the panorama is finer than the texture, soften it first.
    dense = (u.max() - u.min()) / w
    if dense > 1.6:
        part = cv2.GaussianBlur(part, (0, 0), dense * 0.4)
    return cv2.remap(part, np.broadcast_to((u - u0).astype(np.float32), (h, w)).copy(), (v - v0).astype(np.float32),
                     cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def edges(im):
    g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1)
    e = np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    return np.minimum(e, np.percentile(e, 95) + 1e-3)


def likeness(a, b):
    a, b = a - a.mean(), b - b.mean()
    return float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-6))


def true_depth(wall, seen):
    """The drawn footprint can be off: take the depth at which the views agree best."""
    if len(seen) < 2 or wall['len'] < 3:
        return 0.0
    use = [i for _, i in seen[:4]]
    d = (wall['q'] - wall['p']) / wall['len']
    near = min((world.eye[i][0] - wall['p'][0]) * d[1] - (world.eye[i][2] - wall['p'][1]) * d[0] for i in use)
    best = (-9, 0.0)
    for depth in np.arange(-1.5, 1.76, 0.25):
        # A plane right before the lens shows the whole street, much alike in every view.
        if depth > 0.2 * near:
            break
        e = [edges(warp(wall, i, 0.12, depth)) for i in use]
        pairs = [likeness(e[a], e[b]) for a in range(len(e)) for b in range(a)]
        best = max(best, (float(np.mean(pairs)) - 0.012 * abs(depth), float(depth)))
    return best[1]


def labels(wall, i, w, h, depth, shift):
    """Two pictures of the wall in view i, 0 to 1: what is not wall at all, and what is sky."""
    if i not in marks:
        marks[i] = cv2.imread(f'local/masks/{world.file[i][:-4]}.png', cv2.IMREAD_GRAYSCALE)
        if len(marks) > 60:
            marks.popitem(last=False)
    mask = marks[i]
    if mask is None:  # not labelled (masks.py zones): nothing is taken away
        return np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    d = (wall['q'] - wall['p']) / wall['len']
    s = (np.arange(w) + 0.5) * wall['len'] / w + shift[0]
    y = wall['top'] + PARAPET - (np.arange(h) + 0.5) * (wall['top'] + PARAPET - wall['low']) / h - shift[1]
    eye = world.eye[i]
    dx = wall['p'][0] + d[0] * s + d[1] * depth - eye[0]
    dz = wall['p'][1] + d[1] * s - d[0] * depth - eye[2]
    u = (((np.arctan2(dx, -dz) - views.TURN) / (2 * np.pi) + 0.5) * 2048).astype(int) % 2048
    v = ((0.5 - np.arctan2(y[:, None] - eye[1], np.hypot(dx, dz)[None, :]) / np.pi) * 1024 - 128).astype(int)
    seen = mask[np.clip(v, 0, 511), u[None, :]]
    seen = np.where((v < 0) | (v > 511), 2, seen)
    # 8 plants, 10 sky, 11-18 people and vehicles, 0 and 1 ground, 9 grass, 5-7 poles and signs
    sky = (seen == 10).astype(np.uint8)
    other = np.isin(seen, (0, 1, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18)).astype(np.uint8)
    grow = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    return cv2.dilate(other, grow).astype(np.float32), cv2.dilate(sky, grow).astype(np.float32)


def visible(wall, i, w, h):
    """Weight of view i over the wall: hidden parts are 0, frontal and near ones are high."""
    n = max(2, min(w, int(wall['len'] / 0.5) + 1))
    d = (wall['q'] - wall['p']) / wall['len']
    s = (np.arange(n) + 0.5) / n * wall['len']
    eye = world.eye[i]
    x, z = wall['p'][0] + d[0] * s, wall['p'][1] + d[1] * s
    far = np.hypot(x - eye[0], z - eye[2])
    off = (eye[0] - wall['p'][0]) * d[1] - (eye[2] - wall['p'][1]) * d[0]
    y = np.linspace(wall['top'] + PARAPET, wall['low'], h)
    clear = (y[:, None] - eye[1]) / far[None, :] > world.horizon(eye, x, z)[None, :] - 0.02
    steep = np.hypot(far[None, :], y[:, None] - eye[1])
    weight = clear * (off / steep) ** 1.3 / (1 + (steep / 22) ** 2)
    weight = weight * (y[:, None] > world.height(x, z)[None, :] - 0.05)
    return cv2.resize(weight.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)


def above_ground(wall, w, h):
    s = (np.arange(w) + 0.5) / w
    g = world.height(wall['p'][0] + (wall['q'] - wall['p'])[0] * s, wall['p'][1] + (wall['q'] - wall['p'])[1] * s)
    return np.linspace(wall['top'] + PARAPET, wall['low'], h)[:, None] > g[None, :]


def fill(im, good):
    """Carries the good pixels into the holes, coarse to fine."""
    f, m = im.astype(np.float32), good.astype(np.float32)
    if min(im.shape[:2]) < 3 or m.min() > 0.99:
        return f / 1.0
    size = (max(1, im.shape[1] // 2), max(1, im.shape[0] // 2))
    sm = cv2.resize(m, size, interpolation=cv2.INTER_AREA)
    sf = cv2.resize(f * m[..., None], size, interpolation=cv2.INTER_AREA) / np.maximum(sm, 1e-4)[..., None]
    low = fill(sf, np.minimum(sm * 2, 1))
    up = cv2.resize(low, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_LINEAR)
    return f * m[..., None] + up * (1 - m[..., None])


def bake(wall, least=0.45):
    seen = world.look(wall, VIEWS)
    seen = [(s, i) for s, i in seen if pano(i) is not None]
    if not seen:
        return None
    depth = true_depth(wall, seen)
    ims, weights, skies = [], [], []
    first = None
    for _, i in seen:
        shift = (0.0, 0.0)
        e = edges(warp(wall, i, 0.08, depth))
        if first is None:
            first = e
        elif min(e.shape) > 24:
            window = cv2.createHanningWindow((e.shape[1], e.shape[0]), cv2.CV_32F)
            (sx, sy), sure = cv2.phaseCorrelate(first, e, window)
            if sure > 0.08 and math.hypot(sx, sy) * 0.08 < 0.6:
                shift = (sx * 0.08, sy * 0.08)
        im = warp(wall, i, PIXEL, depth, shift)
        ims.append(im)
        other, sky = labels(wall, i, im.shape[1], im.shape[0], depth, shift)
        plain = visible(wall, i, im.shape[1], im.shape[0])
        skies.append(plain * sky)
        weights.append(plain * (1 - np.maximum(other, sky)))
    W = np.stack(weights)
    if W.max() < 0.035:
        return None
    F = np.stack(ims).astype(np.float32)

    # Even out the exposure of the views before comparing them.
    ref = (F[0] * W[0][..., None]).sum((0, 1)) / (W[0].sum() + 1e-6)
    for k in range(1, len(ims)):
        both = np.minimum(W[0], W[k])
        if both.sum() > 200:
            a = (F[0] * both[..., None]).sum((0, 1)) / both.sum()
            b = (F[k] * both[..., None]).sum((0, 1)) / both.sum()
            F[k] = np.clip(F[k] * np.clip((a + 8) / (b + 8), 0.55, 1.8), 0, 255)

    if len(ims) > 1:
        # What most views agree on is the wall; cars, people and branches move about.
        small = [(max(2, F.shape[2] // 3), max(2, F.shape[1] // 3))][0]
        sf = np.stack([cv2.GaussianBlur(cv2.resize(f, small, interpolation=cv2.INTER_AREA), (0, 0), 1) for f in F])
        sw = np.stack([cv2.resize(w, small, interpolation=cv2.INTER_AREA) for w in W])
        order = np.argsort(sf.mean(-1), axis=0)
        run = np.cumsum(np.take_along_axis(sw, order, 0), axis=0)
        pick = np.argmax(run >= run[-1:] / 2, axis=0)
        which = np.take_along_axis(order, pick[None], 0)
        middle = np.take_along_axis(sf, which[..., None], 0)[0]
        cost = []
        for f, w in zip(sf, sw):
            odd = cv2.GaussianBlur(np.abs(f - middle).mean(-1), (0, 0), 5) / 26
            cost.append(cv2.GaussianBlur(w, (0, 0), 4) * np.exp(-odd * 1.5) * (w > 1e-4))
        cost = np.stack(cost)
        pick = np.argmax(cost, axis=0)
        # One view at a time keeps it sharp; the seams are feathered.
        share = np.stack([cv2.GaussianBlur((pick == k).astype(np.float32), (0, 0), 1.6) for k in range(len(ims))])
        share = np.stack([cv2.resize(s, (F.shape[2], F.shape[1]), interpolation=cv2.INTER_LINEAR) for s in share])
        share /= share.sum(0) + 1e-6
        out = (F * share[..., None]).sum(0)
        trust = (W * share).sum(0)
    else:
        out, trust = F[0], W[0]

    good = trust > 0.035
    solid = above_ground(wall, good.shape[1], good.shape[0])
    # Sky where the wall should be only means that the roof is lower than the map says.
    air = (np.stack(skies).max(0) > 0.035) & ~good & (np.arange(good.shape[0]) < good.shape[0] * 0.3)[:, None]
    covered = float(good[solid & ~air].mean()) if (solid & ~air).any() else 0.0
    if covered < least or good[solid].mean() < least - 0.1:
        return None
    soft = cv2.GaussianBlur(cv2.erode(good.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.5)
    out = fill(out, soft)

    # Bring every wall to a like brightness: the light is the game's own.
    light = out @ np.array([0.114, 0.587, 0.299], np.float32)
    level = float(np.percentile(light[good], 68))
    gain = np.clip((150 / max(level, 20)) ** 0.8, 0.75, 2.6)
    out = out / 255
    out = np.where(out * gain < 0.7, out * gain, 0.7 + 0.3 * (1 - np.exp(-(out * gain - 0.7) / 0.3)))
    if gain > 1.15:
        # Shade is blue; take part of that away.
        mean = out[good].mean(0)
        cast = np.clip(mean.mean() / (mean + 1e-3), 0.85, 1.2)
        out = out * (1 + (cast - 1) * 0.35)
    out = np.clip(out * 255, 0, 255).astype(np.uint8)
    body = out[int(out.shape[0] * 0.1):max(int(out.shape[0] * 0.7), 1)].reshape(-1, 3)
    colour = np.percentile(body, 62, axis=0)[::-1]
    return {'good': good, 'im': out, 'cover': covered, 'colour': [int(c) for c in colour], 'depth': depth}


def bake_loose(wall):
    try:
        return wall, bake(wall, 0.25)
    except cv2.error:
        return wall, None


def start():
    global world
    cv2.setNumThreads(1)
    world = views.World()


def tile(job):
    key, walls = job
    done = []
    for wall in walls:
        try:
            r = bake(wall)
        except cv2.error as e:
            print('skipped', key, wall['b'], wall['edge'], str(e)[:120], flush=True)
            r = None
        if r:
            done.append((wall, r))
    if not done:
        return key, None
    done.sort(key=lambda d: -d[1]['im'].shape[0])
    sheets, places = [], []
    x = y = row = 0
    sheet = np.full((SHEET, SHEET, 3), 128, np.uint8)
    used = [0, 0]

    def close():
        size = [min(SHEET, math.ceil(max(u, 16) / 64) * 64) for u in used]
        name = f'{key}_{len(sheets)}'
        im = sheet[:size[1], :size[0]]
        cv2.imwrite(f'{OUT}/{name}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 86])
        cv2.imwrite(f'{OUT}/{name}_s.jpg', cv2.resize(im, (size[0] // 8, size[1] // 8), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 85])
        sheets.append([name, size[0], size[1]])

    for wall, r in done:
        im = r['im']
        room = SHEET - 2 * PAD
        if im.shape[1] > room or im.shape[0] > room:
            im = cv2.resize(im, (min(im.shape[1], room), min(im.shape[0], room)), interpolation=cv2.INTER_AREA)
        h, w = im.shape[:2]
        if x + w + 2 * PAD > SHEET:
            x, y, row = 0, y + row, 0
        if y + h + 2 * PAD > SHEET:
            close()
            sheet[:] = 128
            x = y = row = 0
            used[:] = [0, 0]
        sheet[y:y + h + 2 * PAD, x:x + w + 2 * PAD] = cv2.copyMakeBorder(im, PAD, PAD, PAD, PAD, cv2.BORDER_REPLICATE)
        places.append([wall['b'], wall['ring'], wall['edge'], len(sheets), x + PAD, y + PAD, w, h, r['colour']])
        x += w + 2 * PAD
        row = max(row, h + 2 * PAD)
        used[0], used[1] = max(used[0], x), max(used[1], y + row)
    close()
    print(key, len(done), 'of', len(walls), flush=True)
    return key, {'sheets': sheets, 'walls': places}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    start()
    only = set(json.load(open(sys.argv[2]))) if sys.argv[1:2] == ['tiles'] else None
    spot = [] if only is not None else [float(a) for a in sys.argv[1:4]]
    jobs = defaultdict(list)
    for wall in world.walls():
        m = (wall['p'] + wall['q']) / 2
        if spot and math.hypot(m[0] - spot[0], m[1] - spot[1]) > spot[2]:
            continue
        jobs[f'{math.floor(m[0] / TILE)}_{math.floor(m[1] / TILE)}'].append(wall)
    result = {}
    if only is not None:
        jobs = {k: v for k, v in jobs.items() if k in only}
        result = {k: v for k, v in json.load(open(f'{OUT}/index.json'))['tiles'].items() if k not in only}
    with ProcessPoolExecutor(7, initializer=start) as pool:
        result.update((k, v) for k, v in pool.map(tile, sorted(jobs.items(), key=lambda j: -len(j[1]))) if v)
    json.dump({'parapet': PARAPET, 'tiles': result}, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
    print('tiles', len(result), 'walls', sum(len(v['walls']) for v in result.values()), 'of', sum(map(len, jobs.values())))
