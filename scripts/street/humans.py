"""Bakes the people of public/people/humans/ from the CC0 bodies, skins and clothes of MakeHuman: one .glb a person, its pictures beside it.

python3 scripts/street/humans.py [name ...]       reads scripts/street/humans.json; the data it needs: docs/humans.md
A mesh a material (skin, eyes, hair, cloth ...), bones as in BONES of human_body.py without turns of their own, standing with the arms down, and the
movements of the face as morph targets of the skin and of what lies on it.
"""
import glob
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree

import human_body as hb

OUT = 'public/people/humans'
E = 'expression/units/caucasian/'
MORPHS = {   # movements of the face, each a mixture of targets
    'open': {E + 'mouth-open': 0.75}, 'wide': {E + 'mouth-retraction': 0.7, E + 'mouth-part-later': 0.4}, 'round': {E + 'mouth-pursing': 0.8, E + 'mouth-open': 0.2},
    'press': {E + 'mouth-compression': 0.8}, 'smile': {E + 'mouth-corner-puller': 0.8, E + 'eye-left-slit': 0.25, E + 'eye-right-slit': 0.25},
    'blink': {E + 'eye-left-closure': 1, E + 'eye-right-closure': 1}, 'brows': {E + 'eyebrows-left-up': 0.8, E + 'eyebrows-right-up': 0.8}}
NAMES = [b[0] for b in hb.BONES]
PARENT = [NAMES.index(b[1]) if b[1] else -1 for b in hb.BONES]


def turn(a, b):
    """The least turn that brings direction a to b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def stand(joints):
    """Turns that bring arms and legs down from the pose of the base mesh: a matrix a bone, and the joints afterwards."""
    want = {}
    for s, q in (('l', 1), ('r', -1)):
        want[s + 'Clav'] = [q * 1, -0.27, -0.12]
        want[s + 'Arm'], want[s + 'Fore'], want[s + 'Hand'] = [q * 0.13, -1, 0.0], [q * 0.07, -1, 0.1], [q * 0.02, -1, 0.1]
        want[s + 'Thigh'], want[s + 'Shin'] = [q * 0.03, -1, 0.02], [q * 0.02, -1, -0.03]
    child = {s + a: s + b for s in 'lr' for a, b in (('Clav', 'Arm'), ('Arm', 'Fore'), ('Fore', 'Hand'), ('Hand', 'Grip'), ('Thigh', 'Shin'), ('Shin', 'Foot'))}
    R, at = [np.eye(3)] * len(NAMES), joints.copy()
    for i, n in enumerate(NAMES):
        p = PARENT[i]
        if p >= 0:
            at[i] = at[p] + R[p] @ (joints[i] - joints[p])
        if n in want:
            R[i] = turn(joints[NAMES.index(child[n])] - joints[i], np.array(want[n]))
        elif n[1:] in ('Grip',):
            R[i] = R[p]
    return np.array(R), at


def pose(v, w, joints, R, at):
    out = np.zeros_like(v)
    for b in range(len(NAMES)):
        k = w[:, b:b + 1]
        if k.any():
            out += k * ((v - joints[b]) @ R[b].T + at[b])
    return out


def picture(src, name, size, tint=None, quality=82, fill=False):
    im = Image.open(src)
    if fill and im.mode == 'RGBA':   # holes in the picture are not holes in the cloth
        a = np.asarray(im).copy()
        hole = a[..., 3] < 128
        a[hole, :3] = np.asarray(im.convert('RGB').filter(ImageFilter.MedianFilter(3)).resize((64, 64)).resize(im.size))[hole] // 2 + a[~hole, :3].mean(0).astype('uint8') // 2
        im = Image.fromarray(a[..., :3])
    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') and np.asarray(im.convert('RGBA'))[..., 3].min() < 250 else 'RGB')
    im = im.resize((size, size), Image.LANCZOS)
    if tint:
        tint(im) if callable(tint) else None
        if not callable(tint):
            a = np.asarray(im).astype(float)
            grey = a[..., :3].mean(-1, keepdims=True)
            keep = a[..., 3:] if a.shape[-1] == 4 else None
            mean = (grey * keep).sum() / keep.sum() if keep is not None else grey.mean()
            rgb = np.clip((0.55 + 0.45 * np.clip(grey / mean, 0, 2)) * np.array(tint), 0, 255)
            im = Image.fromarray(np.concatenate([rgb] + ([keep] if keep is not None else []), -1).astype('uint8'))
    im.save(f'{OUT}/{name}.webp', quality=quality, method=6)
    return f'{name}.webp'


SLOTS = {'skin': (0, 0, 1024), 'cloth': (1024, 0, 1024), 'hair': (0, 1024, 1024), 'shoes': (1024, 1024, 512), 'eyes': (1536, 1024, 256), 'brows': (1792, 1024, 256), 'lashes': (1536, 1280, 256)}


def one(glb, meshes, mats, imgs, name):
    """Joins all pieces into one mesh with one material, for those who are met by the dozen: a single draw."""
    read = lambda i: np.frombuffer(glb.blob, {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[glb.acc[i]['componentType']], glb.acc[i]['count'] * {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[glb.acc[i]['type']], glb.views[glb.acc[i]['bufferView']]['byteOffset']).reshape(glb.acc[i]['count'], -1)
    parts, colour, bumps, at = [], Image.new('RGBA', (2048, 2048), (128, 128, 128, 255)), Image.new('RGB', (2048, 2048), (128, 128, 255)), 0
    for m in meshes:
        if m['name'] not in SLOTS:
            continue
        x, y, size = SLOTS[m['name']]
        p, t = m['primitives'][0], mats[m['primitives'][0]['material']]
        im = Image.open(f"{OUT}/{imgs[t['pbrMetallicRoughness']['baseColorTexture']['index']]}").convert('RGBA').resize((size, size), Image.LANCZOS)
        if m['name'] in ('skin', 'cloth', 'shoes'):
            im.putalpha(255)
        colour.paste(im, (x, y))
        if 'normalTexture' in t:
            bumps.paste(Image.open(f"{OUT}/{imgs[t['normalTexture']['index']]}").convert('RGB').resize((size, size)), (x, y))
        a = {k: read(i) for k, i in p['attributes'].items()}
        a['TEXCOORD_0'] = (np.clip(a['TEXCOORD_0'], 0.001, 0.999) * size + [x, y]) / 2048
        parts.append((a, read(p['indices']).astype('I') + at))
        at += len(a['POSITION'])
    for f in imgs:
        os.remove(f'{OUT}/{f}')
    colour.save(f'{OUT}/{name}_all.webp', quality=84, method=6)
    bumps.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{name}_all_n.webp', quality=86, method=6)
    imgs[:] = [f'{name}_all.webp', f'{name}_all_n.webp']
    mats[:] = [{'name': 'all', 'doubleSided': True, 'alphaMode': 'MASK', 'alphaCutoff': 0.4, 'normalTexture': {'index': 1}, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.75}}]
    glb.blob, glb.views, glb.acc = b'', [], []
    join = lambda k: np.concatenate([a[k] for a, _ in parts])
    index = np.concatenate([i for _, i in parts])
    attr = {'POSITION': glb.put(join('POSITION'), 'VEC3', 34962, True), 'NORMAL': glb.put(join('NORMAL'), 'VEC3', 34962), 'TEXCOORD_0': glb.put(join('TEXCOORD_0').astype('f'), 'VEC2', 34962), 'JOINTS_0': glb.put(join('JOINTS_0'), 'VEC4', 34962), 'WEIGHTS_0': glb.put(join('WEIGHTS_0'), 'VEC4', 34962)}
    glb.acc[-1]['normalized'] = True
    meshes[:] = [{'name': 'all', 'primitives': [{'attributes': attr, 'indices': glb.put(index.astype('H' if at < 65536 else 'I'), 'SCALAR', 34963), 'material': 0}]}]


class Glb:
    def __init__(self):
        self.blob, self.views, self.acc = b'', [], []

    def put(self, a, kind, target=None, bounds=False):
        a = np.ascontiguousarray(a)
        self.blob += b'\0' * (-len(self.blob) % 4)
        self.views.append({'buffer': 0, 'byteOffset': len(self.blob), 'byteLength': a.nbytes, **({'target': target} if target else {})})
        self.blob += a.tobytes()
        c = {'f': 5126, 'H': 5123, 'I': 5125, 'B': 5121}[a.dtype.char if a.dtype.char != 'L' else 'I']
        self.acc.append({'bufferView': len(self.views) - 1, 'componentType': c, 'count': len(a), 'type': kind, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if bounds else {})})
        return len(self.acc) - 1


def bake(name, spec):
    v = hb.shape(spec)
    w0 = hb.weights()
    joints = hb.skeleton(v)
    R, at = stand(joints)
    moved = {m: hb.shape(spec, t) for m, t in MORPHS.items()}
    _, vt, faces, groups, _ = hb.base()
    pieces, gone, solid = [], set(), []
    for p in spec['pieces']:
        q = hb.Piece(p['from'])
        pieces.append((p, q))
        gone |= q.gone if p.get('hides', True) else set()
    skin = [f for f, g in zip(faces, groups) if g == 'body' and not all(c[0] in gone for c in f)]
    foot = pose(v, w0, joints, R, at)
    floor = min([foot[[c[0] for f in skin for c in f]][:, 1].min()] + [pose(q.fit(v), q.weigh(w0), joints, R, at)[:, 1].min() for _, q in pieces])
    scale = spec['tall'] / (foot[[c[0] for f, g in zip(faces, groups) if g == 'body' for c in f]][:, 1].max() - floor)
    metres = lambda p: (p - [0, floor, 0]) * scale
    glb, meshes, mats, texs, imgs = Glb(), [], [], [], []

    def material(m):
        def tex(f):
            if f not in imgs:
                imgs.append(f)
            return {'index': imgs.index(f)}
        mats.append({'name': m['name'], 'doubleSided': m.get('double', False), 'pbrMetallicRoughness': {'baseColorTexture': tex(m['map']), 'baseColorFactor': [*m.get('tint', [1, 1, 1]), 1], 'metallicFactor': 0, 'roughnessFactor': m.get('rough', 0.8)},
                     **({'normalTexture': {**tex(m['normal']), 'scale': m.get('bump', 1)}} if m.get('normal') else {}), **({'alphaMode': 'MASK', 'alphaCutoff': m.get('cut', 0.4)} if m.get('alpha') else {})})
        return len(mats) - 1

    def mesh(label, pts, uvs, fs, w, mat, shapes):
        keys, index = {}, []
        for f in fs:
            c = [keys.setdefault(x, len(keys)) for x in f]
            index += [c[0], c[1], c[2]] + ([c[0], c[2], c[3]] if len(c) == 4 else [])
        k = np.array(list(keys))
        solid_ = [[x[0] for x in f] for f in fs]
        put = lambda p: metres(pose(p, w, joints, R, at))
        P = put(pts)
        N = hb.normals(P, solid_)
        order = np.argsort(-w[k[:, 0]], axis=1)[:, :4]
        share = np.take_along_axis(w[k[:, 0]], order, 1)
        share = np.round(share / share.sum(1, keepdims=True) * 255)
        share[:, 0] += 255 - share.sum(1)
        uv = uvs[k[:, 1]] * [1, -1] + [0, 1]
        a = {'POSITION': glb.put(P[k[:, 0]].astype('f'), 'VEC3', 34962, True), 'NORMAL': glb.put(N[k[:, 0]].astype('f'), 'VEC3', 34962), 'TEXCOORD_0': glb.put(uv.astype('f'), 'VEC2', 34962),
             'JOINTS_0': glb.put(order.astype('B'), 'VEC4', 34962), 'WEIGHTS_0': glb.put(share.astype('B'), 'VEC4', 34962)}
        glb.acc[-1]['normalized'] = True
        prim = {'attributes': a, 'indices': glb.put(np.array(index, 'I' if len(k) > 65535 else 'H'), 'SCALAR', 34963), 'material': mat}
        if shapes:
            prim['targets'] = []
            for s in shapes:
                q = put(s)
                prim['targets'].append({'POSITION': glb.put((q - P)[k[:, 0]].astype('f'), 'VEC3', 34962, True), 'NORMAL': glb.put((hb.normals(q, solid_) - N)[k[:, 0]].astype('f'), 'VEC3', 34962)})
        meshes.append({'name': label, 'primitives': [prim], **({'weights': [0] * len(shapes), 'extras': {'targetNames': list(MORPHS)}} if shapes else {})})
        solid.append((label, len(index) // 3))

    s = spec['skin']
    head = hb.skeleton(v)[NAMES.index('head')]
    top = v[[c[0] for f in skin for c in f]][:, 1].max()
    if s.get('scalp'):
        colour, share = s['scalp']
        ear = v[hb.base()[4]['joint-l-eye']].mean(0)
        def hairy(f):
            x, y, z = v[[c[0] for c in f]].mean(0)
            up, front = (y - ear[1]) / (top - ear[1]), (z - head[2]) / (ear[2] - head[2])
            return y > ear[1] - 0.75 and (front < -0.05 if up < -0.05 else front < 0.32 if up < 0.45 else front < 0.32 - 0.5 * (up - 0.45) and abs(x) > 0.42 * (1 - up) + 0.1)
        s['paint'] = paint(colour, regions(1024, vt, skin, hairy), 1.6, share, 9)
    lie = [q.fit(v) for p, q in pieces if p['name'] in ('cloth', 'shoes')]
    if lie:   # what lies just under the cloth goes in a little, so that it never comes through
        n0 = hb.normals(v, [[c[0] for c in f] for f in skin])
        for pts in lie:
            d, k = cKDTree(pts).query(v)
            hide = np.clip((0.22 - d) / 0.12, 0, 1)[:, None] * 0.13
            v = v - n0 * hide
            moved = {m: x - n0 * hide for m, x in moved.items()}
    mesh('skin', v, vt, skin, w0, material({'name': 'skin', 'map': picture(glob.glob(f"{hb.PACKS}/{s['from']}")[0], f'{name}_skin', s.get('size', 2048), s.get('paint'), 86), 'tint': s.get('tint', [1, 1, 1]), 'rough': 0.55}), list(moved.values()))
    for p, q in pieces:
        if p.get('top'):   # the upper part of a suit in another colour
            belt = joints[NAMES.index('waist')][1] - 0.62
            pts = q.fit(v)
            part = q.parts()
            high = {i: pts[part == i][:, 1].max() > joints[NAMES.index('neck')][1] - 1.6 for i in set(part)}
            several = len(set(high.values())) > 1   # shirt and trousers that are not sewn together: each its own colour, whatever hangs over the belt
            p = {**p, 'colour': paint(p['top'][0], regions(1024, q.vt, q.faces, lambda f: high[part[f[0][0]]] if several else pts[[c[0] for c in f]][:, 1].mean() > belt), 0.9, 1, 0, p['top'][1:] or None, glob.glob(q.folder + '/*_ao.png')[0] if p.get('plain') else None)}
        m = {**p, 'name': p['name'], 'map': picture(glob.glob(f"{q.folder}/{p.get('map', '*diffuse.png')}")[0] if '/' not in p.get('map', '') else f"{hb.PACKS}/{p['map']}", f"{name}_{p['name']}", p.get('size', 1024), p.get('colour'), fill=p['name'] == 'cloth')}
        n = p.get('bumps') and glob.glob(f"{q.folder}/{p['bumps']}")
        m['normal'] = picture(n[0], f"{name}_{p['name']}_n", p.get('size', 1024), None, 88) if n else None
        shapes = [q.fit(x) for x in moved.values()] if p.get('face') else None
        rest, own = q.fit(v), q.faces
        if p['name'] == 'teeth':   # the upper row alone, a little back and up: of the lower one hardly anything is seen when people talk
            part = q.parts()
            up = {n for n in set(part) if rest[part == n][:, 1].mean() > rest[:, 1].mean()}
            own = [f for f in q.faces if part[f[0][0]] in up]
            rest = rest + [0, 0.05, -0.08]
            shapes = [rest] * len(moved)
        mesh(p['name'], rest, q.vt, own, q.weigh(w0), material(m), shapes)
    if spec.get('atlas'):
        one(glb, meshes, mats, imgs, name)
    J = metres(at)
    n = len(meshes)
    nodes = [{'name': m['name'], 'mesh': i, 'skin': 0} for i, m in enumerate(meshes)] + [
        {'name': b, 'translation': (J[i] - (J[PARENT[i]] if PARENT[i] >= 0 else 0)).tolist(), **({'children': [n + j for j, x in enumerate(PARENT) if x == i]} if i in PARENT else {})} for i, b in enumerate(NAMES)]
    inv = np.tile(np.eye(4, dtype='f'), (len(NAMES), 1, 1))
    inv[:, 3, :3] = -J
    doc = {'asset': {'version': '2.0', 'generator': 'scripts/street/humans.py', 'copyright': 'CC0; bodies, skins and clothes: MakeHuman Community'}, 'scene': 0, 'scenes': [{'nodes': list(range(n)) + [n]}], 'nodes': nodes, 'meshes': meshes,
           'skins': [{'joints': [n + i for i in range(len(NAMES))], 'inverseBindMatrices': glb.put(inv.reshape(-1, 16), 'MAT4')}], 'materials': mats, 'textures': [{'source': i, 'sampler': 0} for i in range(len(imgs))],
           'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'images': [{'uri': i} for i in imgs], 'accessors': glb.acc, 'bufferViews': glb.views}
    glb.blob += b'\0' * (-len(glb.blob) % 4)
    doc['buffers'] = [{'byteLength': len(glb.blob)}]
    j = json.dumps(doc, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    with open(f'{OUT}/{name}.glb', 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(glb.blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(glb.blob), b'BIN\0') + glb.blob)
    print(name, dict(solid), 'triangles', sum(t for _, t in solid), f'{os.path.getsize(f"{OUT}/{name}.glb") / 1e6:.1f} MB')


def regions(size, uvs, faces, keep):
    """A picture in the texture, white where the faces lie that `keep` picks by the middle of their points."""
    im = Image.new('L', (size, size))
    d = ImageDraw.Draw(im)
    for f in faces:
        if keep(f):
            d.polygon([(uvs[c[1]][0] * size, (1 - uvs[c[1]][1]) * size) for c in f], fill=255, outline=255)
    return im


def paint(colour, where, grain=0.8, share=1.0, blur=0, check=None, folds=None):
    """Gives a part of a picture another colour and keeps its folds; `check`: colour of thin lines woven into it and how many there are across;
    `folds`: a picture to take light and dark from instead, so that prints go."""
    def do(im):
        a = np.asarray(im).astype(float)
        m = where.resize(im.size).filter(ImageFilter.GaussianBlur(blur * im.size[0] / 1024)) if blur else where.resize(im.size)
        k = np.asarray(m).astype(float)[..., None] / 255 * share
        grey = a[..., :3].mean(-1, keepdims=True)
        if folds:
            grey = np.asarray(Image.open(folds).convert('L').resize(im.size)).astype(float)[..., None]
        mean = (grey * k).sum() / max(k.sum(), 1)
        c = np.array(colour, float) * (1 + grain * (grey / mean - 1))
        if check:
            y, x = np.mgrid[0:im.size[1], 0:im.size[0]] / im.size[0] * check[1]
            line = np.clip((np.abs(x % 1 - 0.5) < 0.11).astype(float) + (np.abs(y % 1 - 0.5) < 0.11), 0, 1.5)[..., None] * 0.6
            c = c * (1 - line) + np.array(check[0]) * line * (0.4 + 0.6 * grey / mean)
        a[..., :3] = a[..., :3] * (1 - k) + np.clip(c, 0, 255) * k
        im.paste(Image.fromarray(a.astype('uint8'), im.mode))
    return do


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    people = json.load(open('scripts/street/humans.json'))
    for n in sys.argv[1:] or people:
        bake(n, people[n])
