"""Colour and kind of every roof, read from the orthophoto of the ICGC: writes local/roof_colours.json for src/city/buildings.js and src/city/measured.js.

python3 scripts/houses/roof_colours.py     about ten minutes; keeps the photographs in local/orto/
Run it again after roofs_lidar.py, or when houses get other `bodies`: what no longer fits is not used by the game, which then falls back on its rules.

How: a face is looked at a little inside its edges. The roofs of roofs.json cast their shadows with the sun of the photograph, and only what is lit counts;
a face that lies all in shade is read there and made lighter by what shade takes away elsewhere. How bright a slope looks also depends on where it faces:
that is taken out again, so that the two sides of a roof of one kind get one colour. Curved tiles show as stripes 0.2 m wide, which nothing else has.

{houses: {id: {n: [number of faces, of their corners], f: [face, ...] as in roofs.json, b: [face, ...] as `bodies` in local/houses/<id>.json, a: the whole roof}}}
A face is 0 (nothing to be seen) or [kind, r, g, b, angle, l]: sRGB as the photograph would show it level and in the sun; kind t tiles, p painted or tiled floor,
g grey floor (concrete, gravel, felt), m metal sheets, '' not clear; angle of the stripes to x, degrees; l: skylights [[x, z, half length, half width, angle], ...], metres and degrees.
"""
import argparse
import glob
import json
import math
import os
from multiprocessing import Pool

import cv2
import numpy as np
from shapely.geometry import Polygon

import sys
sys.path.insert(0, 'scripts/panos')
import ground_views

OUT = 'local/roof_colours.json'
PX, STEP, PAD, COARSE = 0.05, 160, 20, 0.25
SUN = (186.0, 25.0)      # azimuth from north and height, degrees; see fit_sun
WIN, HOP = 48, 12
LEAN = 1 / 60
SHADE = np.array([0.117, 0.131, 0.197])      # what is left of the colour of a roof in the shade, measured where one has both

def lin(v):
    v = np.asarray(v, float) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)

def srgb(v):
    v = np.clip(v, 0, 1)
    return 255 * np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)

def ring(r):
    return np.array(r, float).reshape(-1, 2)

def shape(rings):
    p = Polygon(rings[0], rings[1:])
    return p if p.is_valid else p.buffer(0)

def faces():
    """[house, 'f' 'b' or 'a', index, shape, plane (y at x 0 z 0, slopes), metres over the ground] of everything there is to look at."""
    city = json.load(open('local/city.json'))['buildings']
    roofs = json.load(open('local/roofs.json'))['roofs']
    bodies = {}
    for path in glob.glob('local/houses/*.json'):
        told = json.load(open(path)).get('bodies')
        if told:
            bodies[os.path.basename(path)[:-5]] = told
    out, count = [], {}
    for b in city:
        if b.get('gone'):
            continue
        rings = [ring(r) for r in b['r']]
        out.append((b['id'], 'a', 0, shape(rings), (b['t'], 0, 0), b['t'] - b['m']))
        told = roofs.get(b['id'])
        if told:
            o = rings[0][0]
            v = o + ring(told['v']) / 100
            count[b['id']] = [len(told['f']), sum(len(c) for f in told['f'] for c in f['r'])]
            for i, f in enumerate(told['f']):
                if f['k'] == 'o':
                    continue
                y, px, pz = f['p']
                face = shape([v[c] for c in f['r']])
                m = face.centroid
                out.append((b['id'], 'f', i, face, (y - px * o[0] - pz * o[1], px, pz), max(0, y + px * (m.x - o[0]) + pz * (m.y - o[1]) - b['m'])))
        for i, c in enumerate(bodies.get(b['id'], [])):
            if c.get('roof') != 'none':
                out.append((b['id'], 'b', i, shape([ring(c['ring'])]), (b['t'], 0, 0), b['t'] - b['m']))
    return out, count

def fill(im, geom, x0, z0, px, value):
    for g in getattr(geom, 'geoms', [geom]):
        if g.geom_type == 'Polygon' and not g.is_empty:
            cv2.fillPoly(im, [np.round((np.array(r.coords) - (x0, z0)) / px - 0.5).astype(np.int32) for r in (g.exterior, *g.interiors)], value)

def heights(x0, z0, size, near):
    n = round(size / COARSE)
    y = np.full((n, n), -99, np.float32)
    zz, xx = np.mgrid[0:n, 0:n] * COARSE + COARSE / 2
    xx, zz = xx + x0, zz + z0
    for kind in 'af':
        for f in near:
            if f[1] == kind:
                a, b, c, d = f[3].bounds
                i0, i1, j0, j1 = [int(np.clip(v, 0, n)) for v in ((a - x0) / COARSE - 1, (c - x0) / COARSE + 2, (b - z0) / COARSE - 1, (d - z0) / COARSE + 2)]
                if i1 <= i0 or j1 <= j0:
                    continue
                m = np.zeros((j1 - j0, i1 - i0), np.uint8)
                fill(m, f[3], x0 + i0 * COARSE, z0 + j0 * COARSE, COARSE, 1)
                m = m > 0
                p = f[4]
                y[j0:j1, i0:i1][m] = (p[0] + p[1] * xx[j0:j1, i0:i1] + p[2] * zz[j0:j1, i0:i1])[m]
    return y

def shade(y, sun=SUN, reach=45):
    """Where the roofs throw their shadow: 1 in shade."""
    az, el = map(math.radians, sun)
    dx, dz, n = math.sin(az) / COARSE, -math.cos(az) / COARSE, y.shape[0]
    out = np.zeros(y.shape, bool)
    for s in np.arange(0.5, reach, 0.5):
        i, j = round(dx * s), round(dz * s)
        moved = np.full_like(y, -99)
        moved[max(0, -j):n - max(0, j), max(0, -i):n - max(0, i)] = y[max(0, j):n + min(0, j), max(0, i):n + min(0, i)]
        out |= moved > y + s * math.tan(el) + 0.35
    return out

def stripes(grey):
    """How much of the fine structure is one set of stripes 0.15 to 0.3 m wide, and their angle, every HOP pixels."""
    w = np.lib.stride_tricks.sliding_window_view(grey, (WIN, WIN))[::HOP, ::HOP]
    h = np.hanning(WIN)[:, None] * np.hanning(WIN)[None]
    fy, fx = np.meshgrid(np.fft.fftfreq(WIN, PX), np.fft.rfftfreq(WIN, PX), indexing='ij')
    f = np.hypot(fx, fy)
    band, fine = (f > 3.3) & (f < 6.6), (f > 1.7) & (f < 8.5)
    how, turn = np.zeros(w.shape[:2], np.float32), np.zeros(w.shape[:2], np.float32)
    for k, row in enumerate(w):
        e = np.abs(np.fft.rfft2((row - row.mean((1, 2), keepdims=True)) * h)) ** 2
        near = sum(np.roll(e, (a, b), (1, 2)) for a in (-1, 0, 1) for b in (-1, 0, 1))
        at = (near * band).reshape(len(row), -1).argmax(1)
        how[k] = near.reshape(len(row), -1)[np.arange(len(row)), at] / ((e * fine).sum((1, 2)) + 1e-6)
        turn[k] = np.arctan2(fy.ravel()[at], fx.ravel()[at])
    return how, turn

def labels(near, kinds, x0, z0, n, px):
    im = np.zeros((n, n), np.int32)
    for i, f in enumerate(near):
        if f[1] in kinds:
            fill(im, f[3], x0, z0, px, i + 1)
    return im

def lean(d, lab, rise, k=12):
    """How far a roof lies beside the plan for every metre it is high, (x, z): with the right lean every face has the least mixture of colours in it.
    Returns the mixtures left for all leans tried, so that neighbouring squares can agree on one."""
    m = 20
    jj, ii = np.nonzero(lab[m:-m, m:-m])
    if len(jj) < 1500:
        return None
    pick = np.random.default_rng(1).permutation(len(jj))[:30000]
    jj, ii = jj[pick] + m, ii[pick] + m
    l = lab[jj, ii]
    h, n = rise[l] / COARSE, lab.max() + 1
    size, left = np.maximum(np.bincount(l, minlength=n), 1), np.zeros((2 * k + 1, 2 * k + 1))
    for q in range(-k, k + 1):
        for p in range(-k, k + 1):
            c = d[np.clip(np.round(jj + h * q * LEAN).astype(int), 0, d.shape[0] - 1), np.clip(np.round(ii + h * p * LEAN).astype(int), 0, d.shape[1] - 1)]
            left[q + k, p + k] = sum((np.bincount(l, c[:, v] ** 2, n) - np.bincount(l, c[:, v], n) ** 2 / size).sum() for v in range(c.shape[1]))
    return left / left.mean() * math.sqrt(len(pick) / 30000)

def photo(x0, z0):
    a = ground_views.ortho(x0 - PAD, z0 - PAD, x0 + STEP + PAD, z0 + STEP + PAD, PX)
    c = round((STEP + 2 * PAD) / COARSE)
    return a, cv2.resize(a, (c, c), interpolation=cv2.INTER_AREA).astype(np.float32)

def leans(job):
    x0, z0, near = job
    d = photo(x0, z0)[1]
    lab, rise = labels(near, 'af', x0 - PAD, z0 - PAD, d.shape[0], COARSE), np.array([0] + [f[5] for f in near])
    light = d.mean(2, keepdims=True)
    look = np.concatenate([np.minimum(light, 160), 1.5 * (d - light)], 2)
    h = round(STEP / 2 / COARSE)
    return [((x0 + STEP / 2 * i, z0 + STEP / 2 * j), lean(look[j * h:(j + 1) * h + 160, i * h:(i + 1) * h + 160], lab[j * h:(j + 1) * h + 160, i * h:(i + 1) * h + 160], rise)) for i in (0, 1) for j in (0, 1)]

def corner(plane):
    """n.sun of a slope over that of level ground."""
    az, el = map(math.radians, SUN)
    s = (math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el))
    return max(0, (-plane[1] * s[0] + s[1] - plane[2] * s[2]) / math.hypot(1, plane[1], plane[2]) / s[1])

def glass(part, mask, soft, x0, z0):
    """Rectangles without the warm colour of the roof they lie in: [x, z, half length, half width, angle, r, g, b, how full, contrast within, share of roof round it, bars]."""
    k = 2
    p = cv2.resize(part, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA).astype(np.float32)
    m, s = [cv2.resize(v.astype(np.float32), (p.shape[1], p.shape[0]), interpolation=cv2.INTER_AREA) for v in (mask, soft)]
    b = cv2.blur(p, (3, 3))
    warm = (b[..., 0] - b[..., 2]) / (b.sum(2) + 1)
    lit = (m > 0.5) & (s > 95)
    if lit.sum() < 400:
        return []
    own = np.median(warm[lit])
    if own < 0.07:
        return []
    c = ((warm < own * 0.4) & lit).astype(np.uint8)
    c = cv2.morphologyEx(cv2.morphologyEx(c, cv2.MORPH_CLOSE, np.ones((5, 5))), cv2.MORPH_OPEN, np.ones((5, 5)))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(c)
    out = []
    for i in range(1, n):
        size = stat[i, 4] * (k * PX) ** 2
        if not 1 < size < 16:
            continue
        jj, ii = np.nonzero(lab == i)
        (u, v), (w, h), turn = cv2.minAreaRect(np.stack([ii, jj], 1).astype(np.float32))
        w, h = (w + 1) * k * PX, (h + 1) * k * PX
        if w < h:
            w, h, turn = h, w, turn + 90
        rgb = p[jj, ii]
        # Warm roof all round it, and bars: what is left of the contrast in the means along one of its sides.
        about = (cv2.dilate((lab == i).astype(np.uint8), np.ones((13, 13))) > 0) & (cv2.dilate((lab == i).astype(np.uint8), np.ones((5, 5))) == 0)
        around = float((warm[about] > own * 0.55).mean()) if about.any() else 0
        t = math.radians(turn)
        su, sv = np.meshgrid(np.arange(-w / 2 + 0.15, w / 2 - 0.1, 0.05), np.arange(-h / 2 + 0.15, h / 2 - 0.1, 0.05))
        bars = 0
        if min(su.shape) > 5:
            at = [(q / PX + k * o + k / 2 - 0.5).astype(np.float32) for q, o in ((su * math.cos(t) - sv * math.sin(t), u), (su * math.sin(t) + sv * math.cos(t), v))]
            inner = cv2.remap(part.astype(np.float32).mean(2), *at, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            fine = inner - cv2.blur(inner, (21, 21))
            bars = float(max(fine.mean(0).std(), fine.mean(1).std()))
        out.append([x0 + (u + 0.5) * k * PX, z0 + (v + 0.5) * k * PX, w / 2, h / 2, turn % 180, *rgb.mean(0).tolist(), size / (w * h), float(rgb.mean(1).std()), around, bars])
    return out

def tile(job):
    """What is seen of every face whose middle lies in this square: numbers only, judged afterwards by `tell`."""
    x0, z0, near, slant = job
    big = STEP + 2 * PAD
    a, d = photo(x0, z0)
    n, c = a.shape[0], d.shape[0]
    q = round(45 / COARSE)
    dark = shade(heights(x0 - PAD - 45, z0 - PAD - 45, big + 90, near))[q:-q, q:-q]
    how, turn = stripes(a.astype(np.float32).mean(2))
    out = []
    for f in near:
        m = f[3].representative_point()
        if not (x0 <= m.x < x0 + STEP and z0 <= m.y < z0 + STEP):
            continue
        dx, dz = [v * f[5] for v in slant[int(m.x >= x0 + STEP / 2), int(m.y >= z0 + STEP / 2)]]
        for inside in (0.7, 0.45, 0.2):
            geom = f[3].buffer(-inside)
            if geom.area > 1.5:
                break
        if geom.is_empty or geom.area < 0.4:
            out.append((f[:3], None))
            continue
        bx0, bz0, bx1, bz1 = geom.bounds
        ox, oz = x0 - PAD - dx, z0 - PAD - dz      # where the photograph's first pixel really lies
        i0, j0 = max(0, int((bx0 - ox) / PX)), max(0, int((bz0 - oz) / PX))
        i1, j1 = min(n, int((bx1 - ox) / PX) + 2), min(n, int((bz1 - oz) / PX) + 2)
        if i1 - i0 < 4 or j1 - j0 < 4:
            out.append((f[:3], None))
            continue
        mask = np.zeros((j1 - j0, i1 - i0), np.uint8)
        fill(mask, geom, ox + i0 * PX, oz + j0 * PX, PX, 1)
        part = a[j0:j1, i0:i1]
        soft = cv2.blur(part, (9, 9)).astype(np.float32).mean(2)      # over a stripe or two: the channels between tiles are no shadow
        jj, ii = [np.clip(((np.arange(p0, p1) + 0.5) * PX + s) / COARSE, 0, c - 1).astype(int) for p0, p1, s in ((j0, j1, -dz), (i0, i1, -dx))]
        told = dark[jj][:, ii]
        mask = mask > 0
        if mask.sum() < 60:
            out.append((f[:3], None))
            continue
        bright = np.percentile(soft[mask], 85)
        lit = mask & (soft > np.where(told, 115, max(82, bright * 0.6)))
        seen = lit.sum() / mask.sum()
        if seen < 0.12:
            free = mask & ~told
            r, g, b = part[free].mean(0) if free.any() else (0, 0, 0)
            if free.sum() > mask.sum() * 0.5 and r > 50 and abs(r - g) < 8 and b < r * 1.13:      # dark, but in the sun: shade is bluer
                lit, seen = free & (soft > np.percentile(soft[free], 70) * 0.7), 0.2
            else:
                lit, seen = mask & (soft > bright * 0.6), 0
        px = part[lit].astype(np.float32)
        s = px.mean(1)
        # What stands on the roof is mostly brighter or darker than the roof.
        lo, hi = np.percentile(soft[lit], (20, 80))
        px = part[lit & (soft >= lo) & (soft <= hi)]
        mean = lin(px).mean(0)
        shady = None
        both = mask & told & (soft < bright * 0.5)
        if seen > 0.3 and both.sum() > 400 and lit.sum() > 400:
            shady = lin(part[both]).mean(0) / mean
        # stripes, from the windows whose middle is lit and within
        w = [((np.arange(m) * HOP + WIN // 2)) for m in how.shape]
        jw, iw = [np.where((v >= p0) & (v < p1))[0] for v, p0, p1 in ((w[0], j0, j1), (w[1], i0, i1))]
        ok = lit[w[0][jw] - j0][:, w[1][iw] - i0] if len(jw) and len(iw) else np.zeros((0, 0), bool)
        h, t = (how[jw][:, iw][ok], turn[jw][:, iw][ok]) if ok.any() else (np.zeros(0), np.zeros(0))
        striped = float((h > 0.45).mean()) if len(h) else -1
        angle = math.degrees(math.atan2((np.sin(2 * t) * h).sum(), (np.cos(2 * t) * h).sum()) / 2) if len(h) else 0
        out.append((f[:3], dict(rgb=mean.tolist(), seen=float(seen), area=f[3].area, n=corner(f[4]), slope=math.hypot(f[4][1], f[4][2]), strong=float(np.median(h)) if len(h) else -1,
                                striped=striped, angle=angle, rough=float(s.std()), windows=len(h), shady=None if shady is None else shady.tolist(), at=[m.x, m.y], glass=glass(part, mask, soft, ox + i0 * PX, oz + j0 * PX) if f[1] != 'a' and f[3].area > 12 else [])))
    return out

def look(slant=None):
    F, count = faces()
    B = np.array([f[3].bounds for f in F])
    jobs = []
    for x0 in range(math.floor(B[:, 0].min() / STEP) * STEP, int(B[:, 2].max()), STEP):
        for z0 in range(math.floor(B[:, 1].min() / STEP) * STEP, int(B[:, 3].max()), STEP):
            m = np.where((B[:, 2] > x0 - PAD - 45) & (B[:, 0] < x0 + STEP + PAD + 45) & (B[:, 3] > z0 - PAD - 45) & (B[:, 1] < z0 + STEP + PAD + 45))[0]
            if len(m):
                jobs.append((x0, z0, [F[i] for i in m]))
    with Pool(int(os.environ.get('JOBS', 5))) as pool:
        left = {} if slant else {k: v for q in pool.map(leans, jobs, chunksize=1) for k, v in q if v is not None}
        slant = slant or {}
        for x0, z0, _ in jobs if left else []:
            for i in (0, 1):
                for j in (0, 1):
                    x, z, h = x0 + STEP / 2 * i, z0 + STEP / 2 * j, STEP / 2
                    round_ = [left[x + p * h, z + q * h] * (3 if p == q == 0 else 1) for p in (-1, 0, 1) for q in (-1, 0, 1) if (x + p * h, z + q * h) in left]
                    if round_:
                        q, p = np.unravel_index(np.argmin(sum(round_)), round_[0].shape)
                    slant[x0, z0, i, j] = ((p - 12) * LEAN, (q - 12) * LEAN) if round_ else (0, 0)
        got = [f for q in pool.imap(tile, [(x0, z0, near, {(i, j): slant[x0, z0, i, j] for i in (0, 1) for j in (0, 1)}) for x0, z0, near in jobs]) for f in q]
    return got, count, slant

def tell(q):
    """One face for the file, from what `tile` saw: [kind, linear colour, angle, was it lit]."""
    rgb = np.array(q['rgb'])
    if q['seen']:
        rgb = rgb / (0.35 + 0.65 * q['n'])
    else:
        rgb = rgb / SHADE
        rgb *= min(1, 0.6 / rgb.max())
    c = srgb(rgb)
    warm, slope, h = (c[0] - c[2]) / (c.sum() + 1), q['slope'], q['strong']
    kind = ''
    if q['seen'] > 0.15 and q['windows'] >= 6:
        if warm > 0.055:
            painted = h < 0.12 and q['windows'] > 20 if slope > 0.12 else h < 0.3
            kind = 'p' if painted else 't' if h > 0.36 or slope > 0.12 else ''
        else:
            kind = 'm' if h > 0.33 or slope > 0.1 else 'g'
    return [kind, rgb, int(round(q['angle'])) % 180, q['seen'] > 0]

def main():
    arg = argparse.ArgumentParser()
    arg.add_argument('--out', default=OUT)
    arg = arg.parse_args()
    write(*look()[:2], arg.out)

def write(got, count, path):
    houses, told = {}, {}
    for (name, which, i), q in got:
        if q:
            told.setdefault(name, {})[which, i] = (tell(q), q)
    for name in sorted(told):
        own = told[name]
        # A slope in the shade has the colour of the lit slopes of its house.
        lit = [(t[1], q['area']) for (which, _), (t, q) in own.items() if which == 'f' and t[3] and t[0] == 't' and q['area'] > 4]
        clay = sum(c * a for c, a in lit) / sum(a for _, a in lit) if lit else None
        out = {}
        for (which, i), (t, q) in sorted(own.items()):
            c = clay if clay is not None and which == 'f' and not t[3] and q['slope'] > 0.12 else t[1]
            if not t[3] and c is t[1]:      # read in the shade: its light is blue and the colour there uncertain
                grey = c.mean()
                c = 0.45 * c + 0.55 * grey * (np.array([1.35, 0.9, 0.75]) if c[0] > c[2] * 1.12 else np.array([1.02, 1, 0.98]))
            face = [t[0], *[int(round(float(v))) for v in srgb(c)], t[2]]
            lights = [[round(v, 2) for v in g[:4]] + [round(g[4])] for g in q['glass'] if skylight(g)]
            if which == 'a':
                out['a'] = face
            else:
                out.setdefault(which, {})[i] = face + ([lights] if lights else [])
        for which in 'fb':
            if which in out:
                out[which] = [out[which].get(i, 0) for i in range(max(out[which]) + 1)]
        if name in count:
            out['n'] = count[name]
        houses[name] = out
    text = json.dumps({'note': 'made by scripts/houses/roof_colours.py: numbers read from the orthophoto of the ICGC, CC BY 4.0', 'houses': houses}, separators=(',', ':'))
    with open(path + '.part', 'w') as f:
        f.write(text)
    os.replace(path + '.part', path)
    print('houses', len(houses), 'MB', round(len(text) / 1e6, 2))

def skylight(g):
    x, z, a, b, turn, r, gr, bl, full, rough, around, bars = g
    return full > 0.72 and b > 0.45 and a / b < 4 and 2.3 <= 4 * a * b <= 15 and around > 0.55 and bars > 6 and rough < 41 and 95 < (r + gr + bl) / 3 < 190 and -30 < r - bl < -2 and (turn % 90 > 0.5 or 4 * a * b > 4)

if __name__ == '__main__':
    main()
