"""Takes triangles out of a car (CAR.npz, as leon_car.py writes it) where they are not seen, and tells what each part costs before and after.

python3 lighten.py CAR.npz LIGHT.npz [error] [part=error ...] [driven|street|light|far]      error: 1 for the finest car, more for lighter ones; driven: flat detail comes out of a picture (drawn.py); street: also without what is not seen from the pavement; light and far: one closed shell, its panes dark, without a cabin
What touches (skin, glass, frames, gaps) goes through as one mesh, so that no crack opens; one half is done and the other is its mirror. Where three
parts meet nothing can be taken out: the walls down to sunken panes are left out and built again from the edges that remain. The normals of the skin are
those of the solid it was cut from: light runs over few triangles as over many. LIGHT.npz holds them as `|n` and can be drawn with through.py like the full car.
"""
import itertools
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

np.seterr(all='ignore')
sys.path.insert(0, str(Path(__file__).parent))
from drawn import Picture
from parts import rim_edges
from which import of as car_of

SKIN = {'window', 'flat lamp', 'skin', 'frame', 'gap', 'skirt', 'windscreen', 'side glass', 'rear glass', 'tail pane', 'intake', 'fog', 'edge', 'reflector', 'headlamp'}
# millimetres that a part may leave its place
ERROR = {'lining': 4, 'arch': 4, 'floor': 4, 'wheel': 1.1, 'belt': 1, 'seat': 1.6, 'rear seat': 3, 'rear head rest': 3, 'badge': .25, 'letters': .3, 'dials': .2, 'intake net': 1.5, 'grille net': .8, 'vent': .5, 'knob': .3, 'console': .5, 'dashboard': .8, 'door card': 1.5, 'steering wheel': .5, 'silencer': 5, 'mirror': .5, 'handle': .5}
BLUNT = {'wheel': 38, 'badge': 40, 'grille net': 40, 'intake net': 40, 'dipped beam': 16, 'main beam': 16}      # corners sharper than so many degrees stay corners; else 46


# what a car in the street does without: small things of the cabin, what lies behind lamps and grilles, all beneath
UNSEEN = {'tunnel', 'knob', 'dials', 'needle', 'vent', 'glove box', 'cup holder', 'gaiter', 'lever', 'hand brake', 'arm rest', 'pedal', 'speaker', 'door switch', 'door pull', 'door card', 'belt', 'roof console', 'sun visor', 'stalk', 'column', 'console', 'shelf', 'floor', 'silencer', 'exhaust',
          'sensor', 'edge', 'tail line', 'tail gap', 'lamp line', 'lamp gap', 'lamp seal', 'grille gap', 'grille floor', 'dipped beam bulb', 'main beam bulb', 'indicator', 'tail indicator', 'intake net', 'grille net', 'fog lamp', 'black', 'lining', 'letters'} - {'grille floor'}

# what the driven car has in its picture, not in its mesh; behind an opaque lamp or door nothing is left
PICTURED = {'intake net', 'grille net', 'grille gap', 'letters', 'sensor', 'needle', 'glove box', 'cup holder', 'lamp seal', 'lamp gap', 'lamp line', 'lamp wing', 'day light', 'housing', 'dipped beam bulb', 'main beam bulb', 'tail lamp', 'brake light', 'tail light', 'tail line', 'tail gap', 'tail indicator', 'reversing lamp', 'wheel', 'silencer',
            ('dials', 'white'), ('dials', 'chrome'), ('dials', 'red glow'), ('console', 'white'), ('console', 'button'), ('console', 'red glow'), ('console', 'hole'), ('console', 'chrome'), ('dashboard', 'white'), ('dashboard', 'button'), ('dashboard', 'chrome'), ('vent', 'white'), ('vent', 'button'), ('vent', 'dash'), ('vent', 'chrome'),
            ('steering wheel', 'hole'), ('steering wheel', 'button'), ('pedal', 'rubber'), ('roof console', 'white'), ('speaker', 'button')} - {'letters'}
DRIVEN = {'tunnel': 3, 'skin': 1.8, 'light': .2, 'grille chrome': 1.2, 'grille rim': 1.6, 'seat': 3.6, 'rear seat': 5, 'head rest': 3, 'rear head rest': 5, 'lining': 12, 'arch': 8, 'floor': 8, 'belt': 3, 'badge': 1, 'letters': .8, 'knob': 1.6, 'dials': 1, 'console': 1.5, 'dashboard': 2.2, 'vent': 1.5, 'door card': 4, 'door pull': 3, 'steering wheel': 1.5, 'mirror': 1.6, 'side indicator': 1, 'indicator': 2.5, 'mirror foot': 3, 'handle': 1.6,
          'inside mirror': 2.5, 'arm rest': 4, 'roof console': 4, 'sun visor': 5, 'shelf': 8, 'pedal': 3, 'bezel': 2, 'dipped beam': 5, 'main beam': 5, 'rear wiper': 2, 'wiper': 2, 'spoiler': 2, 'fog frame': 1.6, 'hand brake': 2.5, 'lever': 1.5, 'gaiter': 3, 'column': 4, 'stalk': 2, 'speaker': 2, 'door switch': 2.5, 'grille floor': 2, 'plain wheel': 0, 'grille bars': 1, 'repeater': 1, 'aerial': .6}

STREET = {**DRIVEN, 'skin': 4.4, 'light': .1, 'seat': 40, 'head rest': 20, 'rear seat': 45, 'rear head rest': 16, 'steering wheel': 16, 'dashboard': 22, 'badge': 3.5, 'mirror': 7, 'mirror foot': 14, 'handle': 9, 'inside mirror': 12, 'grille chrome': 4, 'grille rim': 6, 'fog frame': 12, 'spoiler': 6, 'rear wiper': 8, 'wiper': 8,
          'high brake light': 6, 'plate': 4, 'arch': 20, 'grille floor': 4, 'flat lamp': 0, 'flat wheel': 0, 'grille bars': 4, 'repeater': 4, 'aerial': 2}
LIGHT = {**STREET, 'skin': 12, 'light': .05, 'mirror': 14, 'badge': 9, 'grille chrome': 9, 'grille rim': 20, 'plate': 6, 'spoiler': 14, 'grille floor': 8, 'flat wheel': 7}
FAR = {**LIGHT, 'skin': 24, 'light': .03, 'mirror': 22, 'flat wheel': 16}
# Far off the parts of the skin grow together: joints are paint, a lamp is the picture of a lamp on the metal, all panes one dark band
GROWN = {**{n: ('paint', 'skin') for n in ('skin', 'gap')}, 'reflector': ('red', 'reflector'), **{n: ('black', 'skirt') for n in ('skirt', 'fog', 'intake')}, 'headlamp': ('bezel', 'flat lamp'), 'tail pane': ('red clear', 'tail pane'), **{n: ('window', 'window') for n in ('side glass', 'windscreen', 'rear glass')}, 'frame': ('black', 'frame')}
RAISED = {'plate', 'badge'}                                # a skin of few triangles would stand before them
LEFT = {'mirror', 'badge', 'grille chrome', 'grille floor', 'plate', 'flat wheel'}
MADE = {'light': {'flat wheel'}, 'far': {'flat wheel'}, '': {'wheel', 'bezel', 'dipped beam', 'main beam'}, 'driven': {'plain wheel', 'bezel', 'dipped beam', 'main beam'}, 'street': {'flat wheel', 'flat lamp'}}      # which make of wheel and lamp a level has


def clean(p, t):
    """Equal points once, triangles once (what was given from both sides too), none without a face."""
    k = np.round(p * 5e4).astype(np.int64)
    _, first, back = np.unique(k, axis=0, return_index=True, return_inverse=True)
    t = back.reshape(-1)[t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]
    t = t[np.sort(np.unique(np.sort(t, 1), axis=0, return_index=True)[1])]
    used, back = np.unique(t, return_inverse=True)         # a point without a triangle would hold fast whatever lies in the same place
    return p[first][used], back.reshape(-1, 3), first[used]


def corners(p, t, angle):
    """A normal for each point; points at a sharp edge stand double, one for each side."""
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    f = np.cross(b - a, c - a)
    u = f / (np.linalg.norm(f, axis=1, keepdims=True) + 1e-20)
    at = [[] for _ in p]
    for i, tri in enumerate(t):
        for v in tri:
            at[v].append(i)
    q, n, new, lim = [], [], np.zeros_like(t), np.cos(np.radians(angle))
    for v, tris in enumerate(at):
        rest = list(tris)
        while rest:                                        # faces that lie smooth with one another, step by step round the point
            group, todo = [], [rest.pop()]
            while todo:
                i = todo.pop()
                group.append(i)
                near = [j for j in rest if u[i] @ u[j] > lim]
                rest = [j for j in rest if j not in near]
                todo += near
            m = f[group].sum(0)
            for i in group:
                new[i][t[i] == v] = len(q)
            q.append(p[v]); n.append(m / (np.linalg.norm(m) + 1e-20))
    return np.array(q), np.array(n), new


def load(src):
    """One half of what is on both sides, and whether it has a mirror image."""
    D = np.load(src)
    keys, out, i = [q[:-2] for q in D.files if q.endswith('|p')], [], 0
    while i < len(keys):
        _, mat, name = keys[i].split('|')
        p, t = D[keys[i] + '|p'].astype(float), D[keys[i] + '|t']
        twin = i + 1 < len(keys) and keys[i + 1].split('|')[1:] == [mat, name] and D[keys[i + 1] + '|p'].shape == p.shape and np.abs(D[keys[i + 1] + '|p'] * [-1, 1, 1] - p).max() < 1e-6
        out.append((mat, name, p, t, twin))
        i += 2 if twin else 1
    return out


def wall_of(pane, wall):
    """The wall of a sunk pane holds its points twice: up in the skin and down at the pane."""
    return len(wall) == 2 * len(pane) and np.abs(wall[len(pane):] - pane).max() < 1e-6


def grown(parts, far, extra=()):
    """One half of the skin as a few large pieces, panes back up in the metal; of the rest only what is in LEFT."""
    some, out, j = {}, [], 0
    while j < len(parts):
        mat, name, p, t, twin = parts[j]
        j += 1
        if name not in SKIN:
            if name in LEFT or name in extra:
                out.append((mat, name, p, t, twin))
            continue
        if name not in GROWN or not twin:
            continue
        if j < len(parts) and len(parts[j][2]) == 2 * len(p) and np.abs(parts[j][2][len(p):] - p).max() < 1e-6:
            p = parts[j][2][:len(p)]
            j += 1
        key = ('window', 'window') if far and name == 'frame' else GROWN[name]
        some.setdefault(key, []).append((p, t))
    for (mat, name), list_ in some.items():
        n = np.cumsum([0] + [len(p) for p, _ in list_])
        out.append((mat, name, np.concatenate([p for p, _ in list_]), np.concatenate([t + k for (_, t), k in zip(list_, n)]), True))
    return out


def lighten(src, scale=1., own={}, level=''):
    parts, head, blob, meta = load(src), [], [], []
    with np.load(src) as D:
        name_, car = D['@car'], car_of(D)
    given, picture = own, Picture([(m, n, p, t) for m, n, p, t, _ in parts], car) if level else None
    own = {**{'': {}, 'driven': DRIVEN, 'street': STREET, 'light': LIGHT, 'far': FAR}[level]}
    own = {**own, **getattr(car, 'ERRORS', {}).get(level, {}), **given}
    other = set().union(*MADE.values()) - MADE[level]
    cap = lambda q: q[1] == 'badge' and np.abs(q[2][:, 0]).min() > .5      # the badge on a wheel, drawn in the street
    pictured = PICTURED | getattr(car, 'PICTURED', set())
    gone = lambda q: q[1] in other or (level and (q[1] in pictured or (q[1], q[0]) in pictured)) or (level not in ('', 'driven') and (q[1] in UNSEEN or cap(q)))
    parts = [q for i, q in enumerate(parts) if not gone(parts[i - 1] if i and parts[i - 1][1] in SKIN and wall_of(parts[i - 1][2], q[2]) else q)]      # a wall stays and goes with its pane, or a crack would open
    if level in ('light', 'far'):
        reduced = grown(parts, level == 'far', getattr(car, 'KEEP_DISTANT', ()))
        parts = [(m, n, p + np.outer(np.sign(p[:, 2] - car.BASE / 2), [0, 0, own['skin'] * .0006]) if n in RAISED else p, t, twin) for m, n, p, t, twin in reduced]
    told = {}

    def give(P, N, T, error, light, what, flags=()):
        head.append(dict(points=len(P), triangles=len(T), error=error * scale / 1000, light=light, flags=list(flags)))
        blob.extend([(P + 0.).astype('<f4').tobytes(), N.astype('<f4').tobytes(), T.astype('<u4').tobytes()])
        meta.append((P, N, what))
    count = lambda name, t, twin: told.setdefault(name, [0, 0]).__setitem__(0, told[name][0] + len(np.unique(np.sort(t, 1), axis=0)) * (1 + twin))
    P, N, T, of, n, walls = [], [], [], [], 0, set()
    for j, (mat, name, p, t, twin) in enumerate(parts):
        count(name, t, twin)
        if j in walls or name == 'edge':
            continue
        if name in SKIN and twin:
            sunk = None
            if j + 1 < len(parts):                         # a pane let in: its wall holds the same points twice, up in the skin and down at the pane
                wm, wn, wp, _, _ = parts[j + 1]
                if len(wp) == 2 * len(p) and np.abs(wp[len(p):] - p).max() < 1e-6:
                    walls.add(j + 1)
                    sunk, p = (wm, wn, p - wp[:len(p)]), wp[:len(p)]
            p = np.where(np.abs(p) < 3e-4, 0, p)
            p, t, source = clean(p, t)
            P.append(p); N.append(car.normal(p)); T.append(t + n)
            of.append((n, n + len(p), mat, name, True, sunk and (sunk[0], sunk[1], sunk[2][source]))); n += len(p)
            continue
        p, t, _ = clean(p, t)
        if len(t):
            p, nn, t = corners(p, t, BLUNT.get(name, 46))
            give(p, nn, t, own.get(name, ERROR.get(name, .6)), .012, [(0, len(p), mat, name, twin, None)])
    give(np.concatenate(P), np.concatenate(N), np.concatenate(T), own.get('skin', .8), own.get('light', .4), of)
    with tempfile.TemporaryDirectory() as d:
        line = json.dumps(head).encode()
        line += b' ' * (-(len(line) + 1) % 4) + b'\n'
        Path(d, 'in').write_bytes(line + b''.join(blob))
        subprocess.run(['node', str(Path(__file__).parent / 'simplify.mjs'), d + '/in', d + '/out'], check=True)
        got = Path(d, 'out').read_bytes()
    line, rest = got.split(b'\n', 1)
    out, at, number = {'@car': name_}, 0, itertools.count()
    if picture:
        out['@colour'], out['@rm'], out['@lights'] = picture.images()

    def keep(mat, name, p, n, t, twin):
        used, back = np.unique(t, return_inverse=True)
        p, n, t = p[used], n[used], back.reshape(-1, 3)
        for side in (1, -1)[:1 + twin]:
            P, N, T = p * [side, 1, 1], n * [side, 1, 1], t if side > 0 else t[:, ::-1]
            told.setdefault(name, [0, 0])[1] += len(t)
            uv, hit = picture.wear(mat, name, P, T) if picture else (None, np.zeros(len(T), bool))
            for tone, some, at in ((mat, T[~hit], None), ('drawn', T[hit], uv)):
                if len(some):
                    used, back = np.unique(some, return_inverse=True)
                    k = f'{next(number)}|{tone}|{name}|'
                    out[k + 'p'], out[k + 'n'], out[k + 't'] = P[used].astype(np.float32), N[used].astype(np.float32), back.reshape(-1, 3).astype(np.int32)
                    if at is not None:
                        out[k + 'u'] = at[used].astype(np.float32)

    def wall(mat, name, e, p, q):
        """From an edge up in the skin down to `q`."""
        m = len(p)
        w = np.concatenate([np.stack([e[:, 1], e[:, 0], e[:, 0] + m], 1), np.stack([e[:, 1], e[:, 0] + m, e[:, 1] + m], 1)])
        if len(w):
            a, t, _ = clean(np.concatenate([p, q]), w)
            if len(t):  # An edge with no inward offset leaves only degenerate faces.
                keep(mat, name, *corners(a, t, 40), True)
    for many, (P, N, what) in zip(json.loads(line), meta):
        T = np.frombuffer(rest, '<u4', many * 3, at).reshape(-1, 3).astype(np.int64)
        at += many * 12
        for a, b, mat, name, twin, sunk in what:
            t = T[(T[:, 0] >= a) & (T[:, 0] < b)] - a
            if not len(t):
                continue
            p, n = P[a:b], N[a:b]
            if sunk:
                e = rim_edges(t)
                wall(sunk[0], sunk[1], e[(p[e][:, :, 0] > 2e-3).any(1)], p, p + sunk[2])
                p = p + sunk[2]
            keep(mat, name, p, n, t, twin)
        if len(what) > 1 and level in ('', 'driven'):                                  # edges of arches and sill, where the skin ends, turn inwards
            q, t, _ = clean(P, T)
            e = rim_edges(t)
            m = q[e]
            e = e[(m[:, :, 0] > 2e-3).any(1) & (m[:, :, 1].max(1) < .70)]
            wall('paint', 'edge', e, q, q - np.outer(.030 * (q[:, 0] > .4), [1, 0, 0]))
    return out, told


if __name__ == '__main__':
    src, out, *rest = sys.argv[1:]
    scale = float(rest[0]) if rest else 1.
    made, told = lighten(src, scale, {k: float(v) for k, v in (q.split('=') for q in rest[1:] if '=' in q)}, next((q for q in rest if q in ('driven', 'street', 'light', 'far')), ''))
    np.savez(out, **made)
    print('LIGHT', sum(a for a, _ in told.values()), '->', sum(b for _, b in told.values()), 'triangles')
    print('LIGHT', ', '.join(f'{n} {a}->{b}' for n, (a, b) in sorted(told.items(), key=lambda q: -q[1][1])))
