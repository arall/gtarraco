"""Writes a light car for the game: python3 bake.py LIGHT.npz OUTDIR NAME NEAR.npz MIDDLE.npz FAR.npz       makes OUTDIR/NAME.bin, NAME_colour.webp, NAME_sheen.webp and NAME_lights.webp; src/street/fine.js reads them.

They come from lighten.py, levels `driven`, `street`, `light` and `far`. Frame of the game: x to the right, y up, z to the rear, 0 midway between the axles.
Meshes: `solid` and `glass` are the car; `leaf` and `pane` the driver's door, cut out along its joints; `steering` the wheel in the driver's hands, about its own axis; `wheel` one road wheel, its radius 1.
For cars in rows: `near` with `near_glass` and `near_wheel`, `light` and `far` each with a wheel; their panes are not seen through.
Each point: place, normal, tone (sRGB and, for glass, how much it hides), sheen (roughness, metal, kind, and 0 outside, .9 in the cabin, 1 for its lining, which has no back), place in the picture. Kinds: 0 a plain tone, 1 the paint of the car, 2 drawn, 3 number plate.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

np.seterr(all='ignore')
sys.path.insert(0, str(Path(__file__).parent))
from drawn import SHINES
from looks import LOOK, PANES
from shell import inside
from which import of as car_of

D = np.load(sys.argv[1])
car = car_of(D)

HIDES = {'clear': .12, 'glass': .30, 'dark glass': .72, 'red clear': .55}
CABIN = {'dashboard', 'dials', 'console', 'tunnel', 'knob', 'vent', 'glove box', 'cup holder', 'gaiter', 'lever', 'hand brake', 'arm rest', 'pedal', 'speaker', 'door switch', 'door pull', 'door card', 'belt', 'roof console', 'sun visor', 'stalk', 'column', 'shelf', 'lining', 'seat', 'rear seat', 'head rest', 'rear head rest',
         'inside mirror', 'steering wheel', 'floor'}
LINING = {'lining', 'door card'}
MID, TRACK, R = car.BASE / 2, car.WIDTH / 2 - .112, car.TYRE        # track: as `frame` of src/street/car.js works it out
A, B = car.JOINT['A'], car.JOINT['B']
LEAF = {**{n: car.SHEET for n in ('skin', 'lining', 'gap', 'edge')}, **{n: car.WHOLE for n in ('frame', 'side glass', 'door card', 'door pull', 'door switch', 'speaker', 'handle', 'mirror', 'side indicator', 'mirror foot')}}
C0, TILT = np.array(car.STEERING[0]), car.STEERING[1]


def cut(p, more, t, d):
    """Triangles cut where d goes through 0; `more` runs along. Gives points, more, triangles, and which lie within."""
    d = np.where(np.abs(d) < 2e-4, 0, d)
    P, M, T, at = list(p), list(more), [], {}

    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in at:
            f = d[k[0]] / (d[k[0]] - d[k[1]])
            at[k] = len(P)
            P.append(p[k[0]] * (1 - f) + p[k[1]] * f); M.append(more[k[0]] * (1 - f) + more[k[1]] * f)
        return at[k]
    within = []
    for tri in t:
        s = np.sign(d[tri])
        if not (s.min() < 0 < s.max()):
            T.append(tri); within.append(d[tri].sum() < 0)
            continue
        ring = []
        for a, b in zip(tri, np.roll(tri, -1)):
            ring.append((a, d[a]))
            if d[a] * d[b] < 0:
                ring.append((mid(a, b), 0))
        for side in (-1, 1):
            q = [i for i, v in ring if v * side >= 0]
            for j in range(1, len(q) - 1):
                T.append([q[0], q[j], q[j + 1]]); within.append(side < 0)
    return np.array(P), np.array(M), np.array(T), np.array(within)


def flank(s, y):
    lo, hi = np.full(len(s), .3), np.full(len(s), 1.15)
    for _ in range(40):
        m = (lo + hi) / 2
        out = car.plain(m, y, s) > 0
        lo, hi = np.where(out, lo, m), np.where(out, m, hi)
    return lo


MESH = {n: [[], [], [], [], [], [], 0] for n in ('solid', 'glass', 'leaf', 'pane', 'steering', 'wheel', 'near', 'near_glass', 'near_wheel', 'light', 'light_wheel', 'far', 'far_wheel')}
srgb = lambda c: np.where(np.array(c) <= .0031308, np.array(c) * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - .055)


TURNED = {}


def put(mesh, tone, name, p, n, t, uv=None):
    # every face looks where its light comes from: the game tells the back of the metal by it
    away = (np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]) * n[t].sum(1)).sum(1) < 0
    t = np.where(away[:, None], t[:, ::-1], t)
    if name in LINING:                                     # seen from the cabin alone: pressed in, the metal may lie behind it
        m = p[t].mean(1)
        out = (np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]) * ([0, .85, 0] - m * [1, 1, 0])).sum(1) < 0
        t = np.where(out[:, None], t[:, ::-1], t)
    TURNED[tone] = TURNED.get(tone, 0) + int(away.sum())
    used, back = np.unique(t, return_inverse=True)
    m, k = MESH[mesh], len(used)
    kind = {'paint': 1, 'drawn': 2, 'plate': 3}.get(tone, 0)
    if tone in PANES:
        rgb, hides, rough, metal = ((.45, .01, .012) if tone == 'red clear' else np.array(PANES[tone]) * .12), HIDES[tone] if mesh.split('_')[-1] in ('glass', 'pane') else 1, .04, 0
    else:
        (rgb, rough, metal), hides = ((1, 1, 1), 0, 0) if tone == 'drawn' else LOOK[tone], 1
        rough = max(rough, .65) if name == 'frame' else rough
    m[0].append(p[used]); m[1].append(n[used]); m[2].append(np.tile([*srgb(rgb), hides], (k, 1))); m[3].append(np.tile([rough, metal, kind * 64 / 255, 1 if name in LINING else .9 if name in CABIN else 0], (k, 1)))
    alone = tuple(SHINES.get(name, ())) if kind == 0 else ()          # not drawn: a plain piece that shines says so by its place in the picture, which it has no use for
    m[4].append(uv[used] if uv is not None and not alone else np.tile([{(1, 0, 0): .25, (0, 1, 0): .5, (0, 0, 1): .75}.get(alone, 0), 0], (k, 1))); m[5].append(back.reshape(-1, 3) + m[6]); m[6] += k


def pack(path, about):
    head, blob = {}, b''
    for name, (P, N, T, S, U, I, _) in MESH.items():
        P, N, T, S, U, I = map(np.concatenate, (P, N, T, S, U, I))
        o, k = P.min(0), np.ptp(P, 0).max() / 65535
        lists = dict(p=np.round((P - o) / k).astype('<u2'), q=np.round(np.clip(N, -1, 1) * 127).astype('i1'), t=np.round(np.clip(T, 0, 1) * 255).astype('u1'), s=np.round(S * 255).astype('u1'), u=np.round(np.clip(U, 0, 1) * 65535).astype('<u2'), i=I.astype('<u2'))
        assert len(P) < 65536
        head[name] = dict(n=len(P), m=int(I.size), o=o.tolist(), k=k)
        for q, a in lists.items():
            head[name][q] = len(blob)
            b = a.tobytes()
            blob += b + b'\0' * (-len(b) % 4)
    line = json.dumps({'meshes': head, 'about': about}).encode()
    line += b' ' * (-len(line) % 4)
    path.write_bytes(np.uint32(len(line)).tobytes() + line + blob)
    print(path, {n: h['m'] // 3 for n, h in head.items()}, 'triangles with four wheels: driven', sum(h['m'] // 3 * (4 if n == 'wheel' else 1) for n, h in head.items() if n.split('_')[0] not in ('near', 'light', 'far')), *(f'{q} ' + str(sum(h['m'] // 3 * (4 if n.endswith('wheel') else 1) for n, h in head.items() if n.split('_')[0] == q)) for q in ('near', 'light', 'far')), len(blob) // 1024, 'KB')


if __name__ == '__main__':
    src, out, name_, *levels = sys.argv[1:]
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for key in [q[:-2] for q in D.files if q.endswith('|p')]:
        _, tone, name = key.split('|')
        p, n, t = (D[key + q].astype(float if q != '|t' else int) for q in ('|p', '|n', '|t'))
        uv = D[key + '|u'].astype(float) if key + '|u' in D.files else np.zeros((len(p), 2))
        place = lambda q: q - [0, 0, MID]
        if name == 'plain wheel' or (name == 'badge' and np.abs(p[:, 0]).min() > .5):      # one wheel does for all four
            if p[:, 0].min() > 0 and p[:, 2].mean() < MID:
                put('wheel', tone, name, (p - [TRACK, R, 0]) / R, n, t, uv)
            continue
        if name == 'steering wheel' or (name == 'badge' and .5 < p[:, 2].mean() < 1.5):
            lean = np.array([[1, 0, 0], [0, np.cos(TILT), np.sin(TILT)], [0, -np.sin(TILT), np.cos(TILT)]])      # as it stands in the car; taken out, so that its axis runs along z
            put('steering', tone, 'steering wheel', (p - C0) @ lean, n @ lean, t, uv)
            continue
        glass = tone in PANES
        if name in LEAF and p[:, 0].min() < -.3:
            p, more, t, door = cut(p, np.column_stack([n, uv]), t, inside(LEAF[name], p[:, [2, 1]]))
            n, uv = more[:, :3], more[:, 3:]
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
            door &= p[t][:, :, 0].max(1) < 0
            if door.any():
                put('pane' if glass else 'leaf', tone, name, place(p), n, t[door], uv)
            t = t[~door]
        if len(t):
            put('glass' if glass else 'solid', tone, name, place(p), n, t, uv)
    for level, file in zip(('near', 'light', 'far'), levels):
        E = np.load(file)
        assert str(E['@car']) == str(D['@car']), 'the levels are of different cars'
        assert (E['@colour'] == D['@colour']).all(), 'another picture: run lighten.py again for all levels'
        for key in [q[:-2] for q in E.files if q.endswith('|p')]:
            _, tone, name = key.split('|')
            p, n, t = (E[key + q].astype(float if q != '|t' else int) for q in ('|p', '|n', '|t'))
            uv = E[key + '|u'].astype(float) if key + '|u' in E.files else None
            if name == 'flat wheel':
                if p[:, 0].min() > 0 and p[:, 2].mean() < MID:
                    put(level + '_wheel', tone, name, (p - [TRACK, R, 0]) / R, n, t, uv)
                continue
            put('near_glass' if level == 'near' and tone in PANES else level, tone, name, place(p), n, t, uv)
    # how thick the door is: a strip along its edge, and one round the hole, below the window
    edge = np.array([*B[::-1].tolist(), (B[0, 0], car.DOOR_FOOT[1]), (A[0, 0] + .05, car.DOOR_FOOT[0] + .003), (A[0, 0], car.DOOR_FOOT[0]), *A.tolist()])[::2]
    x = flank(edge[:, 0], edge[:, 1])
    d = np.gradient(edge, axis=0)
    for mesh, tone, deep in (('leaf', 'paint', .050), ('solid', 'black', .090)):
        a = np.column_stack([-x + .004, edge[:, 1], edge[:, 0] - MID])
        P = np.concatenate([a, a + [deep, 0, 0]])
        m = len(a)
        T = np.concatenate([[[i, i + 1, i + 1 + m], [i, i + 1 + m, i + m]] for i in range(m - 1)])
        N = np.column_stack([0 * d[:, 0], -d[:, 0], d[:, 1]])
        N = np.tile(N / np.linalg.norm(N, axis=1, keepdims=True), (2, 1))
        put(mesh, tone, 'edge', P, N, T)
    pack(out / f'{name_}.bin', {'hinge': [round(float(4e-3 - flank(np.array([A[0, 0]]), np.array([.6]))[0]), 4), round(A[0, 0] - MID + .01, 4)], 'steering': [*(C0 - [0, 0, MID]).round(4).tolist(), TILT], 'plates': list(car.PLATES)})
    print('faces turned round', {k: v for k, v in TURNED.items() if v})
    Image.fromarray(D['@colour']).save(out / f'{name_}_colour.webp', lossless=True, method=6)
    Image.fromarray(np.dstack([D['@rm'], np.zeros(D['@rm'].shape[:2], np.uint8)])).save(out / f'{name_}_sheen.webp', lossless=True, method=6)
    Image.fromarray(D['@lights']).save(out / f'{name_}_lights.webp', lossless=True, method=6)
    print({f.name: f.stat().st_size // 1024 for f in sorted(out.glob(name_ + '*'))}, 'KB')
