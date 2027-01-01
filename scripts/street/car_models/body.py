"""The body alone, before any part is made: python3 scripts/street/car_models/body.py CAR [cell]      BLENDER: its path, when not on a Mac; OUT: another folder than local/cars/CAR/out

Writes local/cars/CAR/out/body.png: each photograph of VIEWS above the body through the same camera, then the flank in black paint from before and behind; white hides waves.
And stripes.png: bands of light on the flank from the normals of the solid, seen from the side, from before and from behind: they have to run on calmly, a wriggle is a wave.
Prints how far the flank strays from a calm curve between the wheels. The pictures show photographs: never commit them.
"""
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from shell import gradient
from which import car

np.seterr(all='ignore')
TONE = {'body': 'paint', 'gap': 'hole', 'chrome': 'chrome', 'headlamp': 'lamp dark', 'taillamp': 'red', 'skirt': 'under', 'reflector': 'red', 'trim': 'black', 'side glass': 'window', 'windscreen': 'window', 'rear glass': 'window'}


def parts(c, cell, paint):
    k, out = c.build(cell), {'@car': c.__name__}
    for i, n in enumerate(k.names):
        t = k.t[k.of == i]
        if len(t):
            used, t = np.unique(t, return_inverse=True)
            p, t = k.p[used], t.reshape(-1, 3)
            tone = paint if n == 'body' else TONE.get(n, 'hole')
            for side in (1, -1):
                key = f'{2 * i + (side > 0)}|{tone}|{n}|'
                out[key + 'p'], out[key + 't'], out[key + 'n'] = p * [side, 1, 1], t[:, ::side], c.normal(p) * [side, 1, 1]
    return out


def stripes(c):
    S, Y = np.meshgrid(np.linspace(c.FRONT_END + .05, c.FRONT_END + c.L - .05, 1580), np.linspace(1.10, .27, 332))
    lo, hi = np.full(S.shape, .3), np.full(S.shape, c.WIDTH / 2 + .15)
    for _ in range(24):
        m = (lo + hi) / 2
        f = c.plain(m, Y, S) < 0
        lo, hi = np.where(f, m, lo), np.where(f, hi, m)
    p = np.stack([(lo + hi) / 2, Y, S], -1).reshape(-1, 3)
    g, l = gradient(c.plain, p, 3e-3)
    n, out = g / l, []
    for eye in ((4, 1.3, c.BASE / 2), (1.6, 1.2, -3.5), (1.6, 1.2, c.BASE + 3.5)):
        v = p - eye
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        r = v - 2 * (v * n).sum(1, keepdims=True) * n
        t = (np.sin(np.arctan2(r[:, 1], np.hypot(r[:, 0], r[:, 2])) * 55) > 0) * 200 + 30
        for a in (0, c.BASE):
            t[np.hypot(p[:, 2] - a, p[:, 1] - c.TYRE) < c.ARCH] = 110
        out.append(t.reshape(S.shape))
    return Image.fromarray(np.concatenate(out).astype('uint8'))


if __name__ == '__main__':
    c, cell = car(sys.argv[1]), float(sys.argv[2]) if len(sys.argv) > 2 else .014
    home, here = Path('local/cars') / sys.argv[1], Path(__file__).parent
    out = Path(os.environ.get('OUT') or home / 'out')
    out.mkdir(parents=True, exist_ok=True)
    stripes(c).save(out / 'stripes.png')
    s = np.linspace(c.ARCH + .12, c.BASE - c.ARCH - .12, 148)
    for y in (.42, .50, .58, .66, .78, .86):
        x = c.half(s, np.full_like(s, y))
        print(f'flank at y {y:.2f}: strays {np.abs(x - np.polynomial.Polynomial.fit(s, x, 4)(s)).max() * 1000:.1f} mm from a calm curve')
    views = {n: v for n, v in c.VIEWS.items() if n != 'cabin'}
    mid, half = c.BASE / 2, c.WIDTH / 2
    flank = {'before': f'@{half + 1.15},1.25,-3.4:{half - .1},.72,{mid - .2}:60', 'behind': f'@{half + .9},1.2,{c.BASE + 3.7}:{half - .1},.72,{mid + .2}:60', 'side': f'@{half + 4.4},1.3,{mid}:{half - .15},.72,{mid}:38'}
    white = parts(c, cell, 'paint')
    np.savez(out / 'body.npz', **white)
    np.savez(out / 'body_dark.npz', **{k.replace('|paint|', '|gloss|'): v for k, v in white.items()})
    for file, jobs in (('body', [f'{out}/body_{n}.png={n}:{",".join(map(str, box))}:{box[2] - box[0]}' for n, (_, box) in views.items()]), ('body_dark', [f'{out}/body_{n}.png={job}' for n, job in flank.items()])):
        r = subprocess.run([os.environ.get('BLENDER', '/Applications/Blender.app/Contents/MacOS/Blender'), '--background', '--factory-startup', '--python', str(here / 'through.py'), '--', f'{out}/{file}.npz', str(here / f'{c.__name__}_cameras.json'), *jobs], capture_output=True, text=True)
        if r.returncode or 'Traceback' in r.stdout + r.stderr:
            sys.exit((r.stdout + r.stderr)[-1500:])
    fit = lambda im, w: im.convert('RGB').resize((w, round(im.size[1] * w / im.size[0])))
    w = 1920 // max(len(views), 1)
    rows = [[fit(Image.open(home / photo).crop(box), w) for photo, box in views.values()], [fit(Image.open(out / f'body_{n}.png'), w) for n in views], [fit(Image.open(out / f'body_{n}.png'), 640) for n in flank]]
    sheet, y = Image.new('RGB', (1920, sum(max(im.size[1] for im in row) for row in rows if row))), 0
    for row in rows:
        x = 0
        for im in row:
            sheet.paste(im, (x, y))
            x += im.size[0]
        y += max((im.size[1] for im in row), default=0)
    sheet.save(out / 'body.png')
    print('look at', out / 'body.png', out / 'stripes.png')
