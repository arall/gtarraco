"""Finds from where photographs of one kind of car were taken, and where its landmarks lie, both at once.

python3 scripts/street/car_models/cameras.py POINTS.json OUT.json
POINTS: { "photos": { NAME: { "size": [w, h], "f": pixels or null, "points": { LANDMARK: [px, py] } } }, "known": { LANDMARK: [x, y, s] with null for what is not known }, "sigma": { LANDMARK: metres } }
Pixels are those of `size`. LANDMARK lies on the side one sees, LANDMARK~ is the same place on the other. Frame of shell.py: x out, y up from the road, s from the front axle to the rear; the car's left is x < 0.
"side": -1 for a photograph of the left side, 1 for the right. "swing", needed: degrees round the car from its nose, 90 for the side, about 140 for the rear. "guess": { LANDMARK: [x, y, s] } where one expects it, held loosely: without it all may shrink to a point.
Prints how far, in pixels of a picture 1920 wide, every landmark falls from where it was read: one that is far off was read wrongly or is not the same thing in both photographs.
A landmark that only one photograph shows fits wherever it was read: it is listed as unchecked and proves nothing. The gate counts the others, and each photograph needs ten of them.
"""
import json
import sys

import numpy as np


def look(eye, at):
    """Rows: right, down, forward."""
    f = np.subtract(at, eye).astype(float)
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0])
    r /= np.linalg.norm(r)
    return np.stack([r, np.cross(f, r), f])


def project(cam, p):
    q = (np.asarray(p, float) - cam['eye']) @ np.asarray(cam['R']).T
    return q[..., :2] / q[..., 2:] * cam['f'] + np.array(cam['size']) / 2


def ray(cam, px):
    """Eye and directions through pixels."""
    d = np.concatenate([(np.atleast_2d(px) - np.array(cam['size']) / 2) / cam['f'], np.ones((len(np.atleast_2d(px)), 1))], 1) @ np.asarray(cam['R'])
    return np.array(cam['eye']), d / np.linalg.norm(d, axis=1, keepdims=True)


def solve(D):
    from scipy.optimize import least_squares          # not in the Python of Blender, which only needs `project` and `ray`
    from scipy.spatial.transform import Rotation
    photos, known, sigma, guess = D['photos'], D['known'], D.get('sigma', {}), D['guess']
    if lacks := [n for n, v in photos.items() if 'swing' not in v]:
        raise SystemExit(f'no swing given for {lacks}: from a wrong one the car comes out wrong with a small miss')
    marks = sorted({k.rstrip('~') for v in photos.values() for k in v['points']})
    start = np.array([[g if q is None else q for q, g in zip(known.get(m, [None] * 3), guess[m])] for m in marks], float)
    names = list(photos)
    best = None
    for off in (-12, 0, 12):
        x = []
        for n in names:
            v = photos[n]
            f = v['f'] or 2.2 * v['size'][0]
            far = v.get('far', 7)
            swing = np.radians(v['swing'] + off)
            eye = np.array([v['side'] * np.sin(swing) * far, 1.5, 1.3 - np.cos(swing) * far])
            x += [*eye, 0, 0, 0, np.log(f)]
        base = {n: look(x[i * 7:i * 7 + 3], [0, .6, 1.3]) for i, n in enumerate(names)}

        def cams(x):
            out = {}
            for i, n in enumerate(names):
                e = x[i * 7:i * 7 + 7]
                out[n] = dict(eye=e[:3], R=Rotation.from_rotvec(e[3:6]).as_matrix() @ base[n], f=np.exp(e[6]), size=photos[n]['size'])
            return out

        def miss(x, split=False):
            C, P = cams(x), x[len(names) * 7:].reshape(-1, 3)
            r, told = [], {}
            for n in names:
                for m, px in photos[n]['points'].items():
                    p = P[marks.index(m.rstrip('~'))] * [photos[n]['side'] * (-1 if m.endswith('~') else 1), 1, 1]
                    d = (project(C[n], p) - px) * 1920 / photos[n]['size'][0]
                    told[f'{n} {m}'] = d
                    r += list(d / 1.5)
                if photos[n]['f']:
                    r.append((np.log(C[n]['f']) - np.log(photos[n]['f'])) / .03)
            r += list(((P - start) / .15).ravel())
            for i, n in enumerate(names):
                r.append((np.linalg.norm(C[n]['eye'] - [0, .7, 1.3]) - photos[n].get('far', 7)) / (.5 * photos[n].get('far', 7)))
            for m, k in known.items():
                for a in range(3):
                    if k[a] is not None:
                        r.append((P[marks.index(m)][a] - k[a]) / sigma.get(m, .005))
            return told if split else np.array(r)
        s = least_squares(miss, np.concatenate([x, start.ravel()]), loss='soft_l1', f_scale=2, max_nfev=600)
        if best is None or s.cost < best[0]:
            P = s.x[len(names) * 7:].reshape(-1, 3)
            best = s.cost, cams(s.x), dict(zip(marks, P)), miss(s.x, True)
    return best


if __name__ == '__main__':
    cost, C, P, told = solve(json.load(open(sys.argv[1])))
    if any(np.linalg.norm(c['eye'] - [0, .7, 1.3]) < 3 for c in C.values()):
        sys.exit('a camera ended up in the car: a landmark, a side or a guess is wrong')
    for n, c in C.items():
        print(f"{n}: eye {np.round(c['eye'], 2)}, {c['f']:.0f} pixels")
    photos = json.load(open(sys.argv[1]))['photos']
    seen = {n: {m.rstrip('~') for m in v['points']} for n, v in photos.items()}
    often = lambda m: sum(m in s for s in seen.values()) > 1
    checked = {(n, m): np.hypot(*told[f'{n} {m}']) for n, v in photos.items() for m in v['points'] if often(m.rstrip('~'))}
    for (n, m), d in sorted(checked.items(), key=lambda q: -q[1]):
        print(f'{d:6.1f} px  {n} {m}')
    print('unchecked, in one photograph only:', ', '.join(f'{n} {m}' for n, v in photos.items() for m in v['points'] if not often(m.rstrip('~'))) or 'none')
    few = {n: sum(often(m) for m in s) for n, s in seen.items()}
    d = np.array(list(checked.values()) or [99.])
    holds = np.median(d) < 2 and min(few.values()) >= 10
    print(f"GATE {'holds' if holds else 'does not hold'}: {np.median(d):.1f} px in the middle (below 2), {np.percentile(d, 90):.1f} for nine in ten; landmarks shared with another photograph (10 or more):", few)
    for m, p in P.items():
        print(f'{m:16} x {p[0]:.3f}  y {p[1]:.3f}  s {p[2]:.3f}')
    json.dump({'cameras': {n: {k: np.asarray(v).tolist() if k != 'size' else v for k, v in c.items()} for n, c in C.items()}, 'points': {m: p.tolist() for m, p in P.items()}}, open(sys.argv[2], 'w'), indent=1)
