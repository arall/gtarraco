"""Bodies from the base mesh and the targets of MakeHuman (CC0), without Blender: shape, clothes that fit it, bones and their weights.

Needs the data of MPFB2 and the CC0 asset packs under local/human/ (docs/humans.md says how to get them). Used by scripts/street/humans.py and scripts/face_fit.py.
Lengths are those of MakeHuman, decimetres, until the end; y is up, z to the front, x > 0 the left of the person.
"""
import functools
import glob
import gzip
import json
import os
import re

import numpy as np

HOME = os.environ.get('HUMAN_DATA', 'local/human')
DATA = f'{HOME}/mpfb2/src/mpfb/data'
PACKS = f'{HOME}/packs'


def read_obj(path):
    """Points, texture points, faces as [(point, texture point) ...] and the group of every face."""
    v, vt, faces, groups, g = [], [], [], [], ''
    for line in open(path, errors='ignore'):
        t = line.split()
        if not t:
            continue
        if t[0] == 'v':
            v.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt':
            vt.append([float(x) for x in t[1:3]])
        elif t[0] == 'g':
            g = t[1] if len(t) > 1 else ''
        elif t[0] == 'f':
            faces.append([tuple(int(x or 1) - 1 for x in (c.split('/') + ['1'])[:2]) for c in t[1:]])
            groups.append(g)
    return np.array(v), np.array(vt or [[0, 0]]), faces, np.array(groups)


@functools.lru_cache(None)
def base():
    v, vt, faces, groups = read_obj(f'{DATA}/3dobjs/base.obj')
    joints = {g: sorted({c[0] for f, h in zip(faces, groups) if h == g for c in f}) for g in set(groups) if g.startswith('joint-')}
    return v, vt, faces, groups, joints


@functools.lru_cache(None)
def target(name):
    """The shifts a target makes, for all points: name is its path under targets/."""
    d = np.zeros_like(base()[0])
    with gzip.open(f'{DATA}/targets/{name}.target.gz', 'rt') as f:
        for line in f:
            t = line.split()
            if len(t) == 4 and t[0][0] != '#':
                d[int(t[0])] = [float(x) for x in t[1:]]
    return d


def macro(sex, age, muscle, weight, height, ideal=0.5, race=None):
    """Weights of the targets for the whole body, all from 0 to 1; age 0.5 is 25 years, 1 is 90."""
    ages = {'young': 1 - max(0, age - 0.5) * 2, 'old': max(0, age - 0.5) * 2}
    three = lambda n, x: {f'min{n}': max(0, 1 - 2 * x), f'average{n}': 1 - abs(2 * x - 1), f'max{n}': max(0, 2 * x - 1)}
    out = {}
    for a, wa in ages.items():
        for r, wr in (race or {'caucasian': 1}).items():
            out[f'macrodetails/{r}-{sex}-{a}'] = wa * wr
        for m, wm in three('muscle', muscle).items():
            for w, ww in three('weight', weight).items():
                k = wa * wm * ww
                out[f'macrodetails/universal-{sex}-{a}-{m}-{w}'] = k
                out[f"macrodetails/height/{sex}-{a}-{m}-{w}-{'max' if height > 0.5 else 'min'}height"] = k * abs(2 * height - 1)
                out[f"macrodetails/proportions/{sex}-{a}-{m}-{w}-{'ideal' if ideal > 0.5 else 'uncommon'}proportions"] = k * abs(2 * ideal - 1)
    return {k: w for k, w in out.items() if w > 1e-6 and os.path.exists(f'{DATA}/targets/{k}.target.gz')}


def both(name):
    """A target of one side stands for both: cheek/cheek-volume-incr is l- and r-."""
    d, n = name.split('/', 1) if '/' in name else ('', name)
    if os.path.exists(f'{DATA}/targets/{name}.target.gz'):
        return [name]
    return [f'{d}/{s}-{n}' for s in 'lr']


def shape(spec, extra=None):
    """All points of the base mesh for a person: `body` for macro(), `face` { target: weight }."""
    v = base()[0].copy()
    for k, w in {**macro(**spec['body']), **{t: w for n, w in {**spec.get('face', {}), **(extra or {})}.items() for t in both(n)}}.items():
        v += w * target(k)
    return relax(v)


@functools.lru_cache(None)
def fingers():
    raw = json.load(open(f'{DATA}/rigs/standard/weights.game_engine.json'))['weights']
    out = {}
    for n, list_ in raw.items():
        if re.match(r'(index|middle|ring|pinky)_0', n):
            out[n] = np.zeros(len(base()[0]))
            for i, x in list_:
                out[n][i] = x
    return out


def relax(v, joints=None):
    """Brings the spread fingers of the base mesh together and bends them a little. `joints`: points to take the joints from."""
    rig, cubes, at = json.load(open(f'{DATA}/rigs/standard/rig.game_engine.json')), base()[4], v if joints is None else joints
    J = lambda n: at[cubes[rig[n]['head']['cube_name']]].mean(0)
    unit = lambda a: a / np.linalg.norm(a)

    def spin(axis, a):
        x, y, z = axis
        k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k
    out = v.copy()
    for s in 'lr':
        m, across = unit(J(f'middle_02_{s}') - J(f'middle_01_{s}')), unit(J(f'pinky_01_{s}') - J(f'index_01_{s}'))
        palm = unit(np.cross(m, across))
        palm *= np.sign(palm @ (J(f'thumb_03_{s}') - J(f'middle_01_{s}')))
        for f, more in (('index', 0), ('middle', 0.06), ('ring', 0.12), ('pinky', 0.16)):
            own = unit(J(f'{f}_02_{s}') - J(f'{f}_01_{s}'))
            goal = unit(own * 0.3 + m * 0.7)
            R, p, q = np.eye(3), J(f'{f}_01_{s}'), J(f'{f}_01_{s}')
            ax = np.cross(own, goal)
            if np.linalg.norm(ax) > 1e-6:
                R = spin(unit(ax), np.arcsin(np.linalg.norm(ax)))
            for i, bend in ((1, 0.2), (2, 0.38), (3, 0.25)):
                p1 = J(f'{f}_0{i}_{s}')
                q = q + R0 @ (p1 - p) if i > 1 else q
                R = spin(unit(np.cross(goal, palm)), bend + more) @ R
                out += fingers()[f'{f}_0{i}_{s}'][:, None] * ((v - p1) @ R.T + q - v)
                p, R0 = p1, R
    return out


class Piece:
    """Something fitted to the body: clothes, hair, eyes, brows, teeth (a folder of a pack with .mhclo and .obj)."""

    def __init__(self, folder):
        clo = [f for f in glob.glob(f'{PACKS}/{folder}/*.mhclo')][0]
        self.scale, self.refs, self.gone, mode = [None] * 3, [], set(), ''
        for line in open(clo, errors='ignore'):
            t = line.split()
            if not t or t[0][0] == '#':
                continue
            if t[0] in ('x_scale', 'y_scale', 'z_scale'):
                self.scale['xyz'.index(t[0][0])] = (int(t[1]), int(t[2]), float(t[3]))
            elif t[0] == 'obj_file':
                obj = t[1]
            elif t[0] == 'verts':
                mode = 'verts'
            elif t[0] == 'delete_verts':
                mode = 'gone'
            elif mode == 'verts' and re.match(r'-?\d', t[0]):
                self.refs.append([float(x) for x in t] if len(t) == 9 else [float(t[0]), 0, 0, 1, 0, 0, 0, 0, 0])
            elif mode == 'gone' and t[0][0].isdigit():
                n = ' '.join(t).replace(' - ', '-').split()
                for r in n:
                    a, *b = r.split('-')
                    self.gone |= set(range(int(a), int(b[0]) + 1 if b else int(a) + 1))
        r = np.array(self.refs)
        self.at, self.share, self.off = r[:, :3].astype(int), r[:, 3:6], r[:, 6:9]
        self.v0, self.vt, self.faces, self.groups = read_obj(os.path.join(os.path.dirname(clo), obj))
        self.folder = os.path.dirname(clo)

    def parts(self):
        """Which loose part every point belongs to."""
        from scipy.sparse import coo_matrix
        from scipy.sparse.csgraph import connected_components
        e = np.array([(f[i][0], f[i - 1][0]) for f in self.faces for i in range(len(f))])
        return connected_components(coo_matrix((np.ones(len(e)), e.T), (len(self.v0),) * 2))[1]

    def fit(self, v):
        s = np.array([abs(v[c[0]][i] - v[c[1]][i]) / c[2] if c else 1 for i, c in enumerate(self.scale)])
        return np.einsum('ij,ijk->ik', self.share, v[self.at]) + self.off * s

    def weigh(self, w):
        out = np.einsum('ij,ijk->ik', np.clip(self.share, 0, None), w[self.at])
        return out / np.maximum(out.sum(1, keepdims=True), 1e-9)


# The bones of the game and which of those of the rig "game_engine" they take over.
SIDE = [('Clav', 'clavicle'), ('Arm', 'upperarm'), ('Fore', 'lowerarm'), ('Hand', 'hand'), ('Grip', 'middle_01'), ('Thigh', 'thigh'), ('Shin', 'calf'), ('Foot', 'foot'), ('Toe', 'ball')]
BONES = [('pelvis', None, 'pelvis'), ('waist', 'pelvis', 'spine_01'), ('chest', 'waist', 'spine_02'), ('neck', 'chest', 'neck_01'), ('head', 'neck', 'head')] + [
    (s + n, {'Clav': 'chest', 'Thigh': 'pelvis'}.get(n, s + SIDE[i - 1][0] if i else ''), f'{o}_{s}') for s in 'lr' for i, (n, o) in enumerate(SIDE)]


@functools.lru_cache(None)
def weights():
    raw = json.load(open(f'{DATA}/rigs/standard/weights.game_engine.json'))['weights']
    names = [b[0] for b in BONES]
    w = np.zeros((len(base()[0]), len(BONES)))
    for bone, list_ in raw.items():
        s = bone[-1] if bone[-2:] in ('_l', '_r') else ''
        n = bone[:-2] if s else bone
        own = {'pelvis': 'pelvis', 'Root': 'pelvis', 'spine_01': 'waist', 'spine_02': 'chest', 'spine_03': 'chest', 'neck_01': 'neck', 'head': 'head'}.get(n) or s + (
            next((a for a, b in SIDE if b == n), None) or ('Hand' if n.startswith('thumb') else 'Grip'))
        for i, x in list_:
            w[i, names.index(own)] += x
    return w / np.maximum(w.sum(1, keepdims=True), 1e-9)


def skeleton(v):
    rig = json.load(open(f'{DATA}/rigs/standard/rig.game_engine.json'))
    joints = base()[4]
    return np.array([v[joints[rig[o]['head']['cube_name']]].mean(0) for _, _, o in BONES])


def normals(v, faces):
    """Smooth normals; faces as lists of points."""
    n = np.zeros_like(v)
    for k in (3, 4):
        f = np.array([q for q in faces if len(q) == k])
        if len(f):
            c = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, k - 1]] - v[f[:, 1]])
            for i in range(k):
                np.add.at(n, f[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
