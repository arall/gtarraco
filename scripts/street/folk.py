"""Cuts the people of the crowd into pieces that fit each other: heads, hair, hats, tops, lows, shoes, bags, glasses for a man and a woman.

python3 scripts/street/folk.py && node scripts/street/folk_pack.mjs        reads scripts/street/folk.json and the data of docs/humans.md; writes public/people/folk/
Every top brings the skin of arms and neck that it leaves bare, every low that of the legs, so that any top goes with any low. Every point also knows where it
would be on a heavy body. Colours are not in the pictures: cloth is grey, the game dyes it.
"""
import glob
import json
import os

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

import folk_seated
import human_body as hb
import humans

OUT, RAW = 'public/people/folk', 'local/human/folk'
CLOTH, NECK, FOOT = 512, 5.9, -6.9
ZONES = {'skin': 0, 'hair': 1, 'top': 2, 'low': 3, 'shoes': 4, 'bag': 5, 'own': 6, 'hat': 5, 'brow': 7, 'dark': 8}
plan = json.load(open('scripts/street/folk.json'))
soft = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
layers, pieces, blobs = {}, [], []


def layer(key, make):
    """The number of a cloth picture; `make` paints it when it is new."""
    if key not in layers:
        im = make().convert('RGBA').resize((CLOTH, CLOTH), Image.LANCZOS)
        im.save(f'{OUT}/c{len(layers)}.webp', quality=80, method=6)
        layers[key] = len(layers)
    return layers[key]


def grey(path, flat=False, ao=None, whole=False):
    """Folds and seams without the dye: 128 on the average."""
    def make():
        im = Image.open(path).convert('RGBA').resize((CLOTH, CLOTH), Image.LANCZOS)
        a = np.asarray(im).astype(float)
        g = a[..., :3].mean(-1)
        if ao:
            g = np.asarray(Image.open(ao).convert('L').resize((CLOTH, CLOTH), Image.LANCZOS)).astype(float)
        used = a[..., 3] > 100
        if whole and not ao:   # holes in the picture are not holes in the cloth
            g = np.where(used, g, g[used].mean())
        g = np.full_like(g, 128) if flat else np.clip(128 * (g / max(g[used].mean(), 1)) ** 0.85, 0, 255)
        return Image.fromarray(np.dstack([g, g, g, np.full_like(g, 255) if whole else a[..., 3]]).astype('uint8'))
    return make


def triangles(faces):
    return [(f[0], f[i], f[i + 1]) for f in faces for i in range(1, len(f) - 1)]


def cut(tris, pts, uvs, w, y, keep):
    """Cuts along a height; keep 1: what is above it. New points come at the end."""
    pts, uvs, w = [list(x) for x in (pts, uvs, w)]
    out, made = [], {}
    side = lambda c: (pts[c[0]][1] - y) * keep
    for t in tris:
        poly = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if side(a) >= 0:
                poly.append(a)
            if side(a) * side(b) < 0:
                k = made.get((min(a, b), max(a, b)))
                if k is None:
                    lo, hi = min(a, b), max(a, b)
                    f = side(lo) / (side(lo) - side(hi))
                    pts.append(pts[lo[0]] * (1 - f) + pts[hi[0]] * f)
                    w.append(w[lo[0]] * (1 - f) + w[hi[0]] * f)
                    uvs.append(uvs[lo[1]] * (1 - f) + uvs[hi[1]] * f)
                    k = made[lo, hi] = (len(pts) - 1, len(uvs) - 1)
                poly.append(k)
        out += triangles([poly]) if len(poly) > 2 else []
    return out, np.array(pts), np.array(uvs), np.array(w)


class Body:
    def __init__(self, sex):
        self.sex = sex
        s = {'man': 'male', 'woman': 'female'}[sex]
        self.spec = {'body': dict(sex=s, age=0.56, muscle=0.5, weight=0.48, height=0.5)}
        self.v = hb.shape(self.spec)
        self.fat = hb.shape({'body': dict(sex=s, age=0.7, muscle=0.45, weight=0.95, height=0.5)})
        self.w = hb.weights().copy()
        bare = self.w.sum(1) < 0.5   # helpers without weights take those of the nearest skin
        self.w[bare] = self.w[~bare][cKDTree(self.v[~bare]).query(self.v[bare])[1]]
        self.joints = hb.skeleton(self.v)
        self.R, self.at = humans.stand(self.joints)
        self.fat = self.fat + (self.joints[0] - hb.skeleton(self.fat)[0])
        _, self.vt, faces, groups, _ = hb.base()
        self.faces = [f for f, g in zip(faces, groups) if g == 'body']
        p = self.put(self.v, self.w)[sorted({c[0] for f in self.faces for c in f})]
        self.floor, self.scale = p[:, 1].min() - 0.12, 1.75 / np.ptp(p[:, 1])

    def put(self, p, w):
        with np.errstate(all='ignore'):
            return humans.pose(p, w, self.joints, self.R, self.at)

    def metres(self, p):
        return (p - [0, self.floor, 0]) * self.scale


def save(body, name, groups_, seated=None):
    """groups_: [triangles as (point, texture point), points, points of the heavy, texture points, weights, zone, layer, printed]; seated: for some of them, how far each point moves when one sits"""
    A = {k: [] for k in 'PNHUJWKS'}
    index, n = [], 0
    for which, (tris, pts, fat, uvs, w, zone, lay, printed) in enumerate(groups_):
        if not tris:
            continue
        P, Q = body.metres(body.put(pts, w)), body.metres(body.put(fat, w))
        N = hb.normals(P, [[c[0] for c in t] for t in tris])
        keys = {}
        index += [n + keys.setdefault(c, len(keys)) for t in tris for c in t]
        k = np.array(list(keys))
        order = np.argsort(-w[k[:, 0]], axis=1)[:, :4]
        share = np.take_along_axis(w[k[:, 0]], order, 1)
        share = np.round(share / share.sum(1, keepdims=True) * 255)
        share[:, 0] += 255 - share.sum(1)
        A['P'].append(P[k[:, 0]]); A['N'].append(N[k[:, 0]]); A['H'].append((Q - P)[k[:, 0]]); A['U'].append(uvs[k[:, 1]] * [1, -1] + [0, 1]); A['J'].append(order); A['W'].append(share)
        A['K'].append(np.tile([lay, zone, 255 if printed else 0, 0], (len(k), 1)))
        A['S'].append(seated[which][k[:, 0]] if seated and which in seated else np.zeros((len(k), 3)))
        n += len(k)
    parts = [np.concatenate(A[k]).astype(t).tobytes() for k, t in zip('PNHUJWKS', ['f', 'f', 'f', 'f', 'B', 'B', 'B', 'f'])] + [np.array(index, 'I').tobytes()]
    pieces.append({**name, 'sex': body.sex, 'points': n, 'index': len(index), 'at': sum(len(b) for b in blobs)})
    blobs.extend(parts)


def skin_uv(vt, faces, on_head):
    """Pictures of skin are 1024 x 512: the whole body small on the left, the head large on the right."""
    uvs, out = [], []
    for f in faces:
        u = vt[[c[1] for c in f]]
        x, y = u[:, 0], 1 - u[:, 1]
        head = on_head and x.min() > HEAD[0] and y.min() > HEAD[1] and x.max() < HEAD[2] and y.max() < HEAD[3]
        q = np.stack([0.5 + 0.5 * (x - HEAD[0]) / (HEAD[2] - HEAD[0]), (y - HEAD[1]) / (HEAD[3] - HEAD[1])], 1) if head else np.stack([x * 0.499, y], 1)
        out.append(tuple((c[0], (c[1], int(bool(head)))) for c in f))
        uvs.append(q * [1, -1] + [0, 1])
    table = {}
    vals = []
    for f, q in zip(out, uvs):
        for c, p in zip(f, q):
            if c[1] not in table:
                table[c[1]] = len(vals)
                vals.append(p)
    return [tuple((c[0], table[c[1]]) for c in f) for f in out], np.array(vals)


HEAD = (0.6, 0.09, 1.0, 0.75)


def skins(sex):
    out = {}
    for k, folder in plan['skins'][sex].items():
        im = Image.open(glob.glob(f'{hb.PACKS}/makehuman_system_assets/skins/{folder}/*.png')[0]).convert('RGB')
        w, h = im.size
        s = Image.new('RGB', (1024, 512))
        s.paste(im.resize((512, 512), Image.LANCZOS), (0, 0))
        s.paste(im.crop([int(v * w) for v in HEAD]).resize((512, 512), Image.LANCZOS), (512, 0))
        i = len(tones)
        s.save(f'{OUT}/s{i}.webp', quality=86, method=6)
        cheek = np.asarray(im.crop((int(.3 * w), int(.2 * h), int(.4 * w), int(.3 * h)))).reshape(-1, 3).mean(0)
        tones.append([round(x) for x in cheek])
        out[k] = i
    return out


def solid(kind):
    """Bags, made here: pieces of [points, faces] in the pose of the base mesh, hung on the chest."""
    def puff(c, r, n=5):
        a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 21), np.linspace(-np.pi / 2, np.pi / 2, 11))
        p = lambda x: np.sign(x) * np.abs(x) ** (2 / n)
        v = np.stack([p(np.cos(b)) * p(np.cos(a)) * r[0], p(np.sin(b)) * r[1], p(np.cos(b)) * p(np.sin(a)) * r[2]], -1).reshape(-1, 3) + c
        return v, [[(i * 21 + j,) * 2, (i * 21 + j + 1,) * 2, (i * 21 + j + 22,) * 2, (i * 21 + j + 21,) * 2][::-1] for i in range(10) for j in range(20)]

    def strap(line, wide):
        line = np.array(line, float)
        t = np.linspace(0, len(line) - 1, 26)
        c = np.stack([np.interp(t, range(len(line)), line[:, i]) for i in range(3)], 1)
        for _ in range(3):
            c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4
        return c, wide
    return puff, strap


def bags(body):
    puff, strap = solid(None)
    names = [b[0] for b in hb.BONES]
    trunk = body.w[:, [names.index(k) for k in ('pelvis', 'waist', 'chest', 'neck', 'lClav', 'rClav', 'lThigh', 'rThigh')]].sum(1) > 0.7
    own = [i for i in sorted({c[0] for f in body.faces for c in f}) if trunk[i]]
    v = body.v[own]
    tree = cKDTree(v)
    n = hb.normals(body.v, [[c[0] for c in f] for f in body.faces])[own]

    def lay(line, wide, off=0.14):
        """A strap that lies on the body."""
        c, _ = strap(line, wide)
        k = tree.query(c)[1]
        c = v[k] + n[k] * off
        for _ in range(4):
            c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4
        along = np.gradient(c, axis=0)
        side = np.cross(along, n[k])
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        p = np.concatenate([c + side * wide, c - side * wide])
        m = len(c)
        return p, [[(i, i), (i + 1, i + 1), (m + i + 1, m + i + 1), (m + i, m + i)] for i in range(m - 1)]
    back, front = v[(np.abs(v[:, 0]) < 0.4) & (v[:, 1] > 3) & (v[:, 1] < 4.5)][:, 2].min(), 1.2
    hip = v[(np.abs(v[:, 1] - 0.4) < 0.25) & (v[:, 0] < 0)][:, 0].min()
    sets = {'pack': [puff([0, 3.4, back - 0.55], [1.25, 1.75, 0.62]), puff([0, 2.6, back - 1.15], [0.95, 0.8, 0.25])] + [lay([[q * 0.8, 4.9, back], [q * 0.95, 5.7, 0.2], [q * 1.05, 5.0, 1.0], [q * 1.15, 3.8, 1.1], [q * 1.4, 2.6, 0.2], [q * 0.9, 2.2, back]], 0.2) for q in (1, -1)],
            'cross': [puff([hip - 0.3, 0.1, 0.15], [0.32, 0.75, 1.0])] + [lay([[hip, 0.8, 0.2], [-0.8, 2.4, 1.2], [0.4, 4.2, 1.2], [1.0, 5.6, 0.3], [0.5, 4.4, -1], [-0.7, 2.4, -1], [hip, 0.8, -0.1]], 0.13)],
            'tote': [puff([hip - 0.55, 0.9, 0.1], [0.42, 1.55, 1.7])] + [lay([[hip - 0.2, 2.3, 0.6], [-1.75, 4.0, 0.9], [-1.5, 5.6, 0.3], [-1.75, 4.0, -0.8], [hip - 0.2, 2.3, -0.4]], 0.09)]}
    plain = layer('plain', lambda: Image.new('RGBA', (8, 8), (128, 128, 128, 255)))
    w = np.zeros((1, len(hb.BONES)))
    w[0, [b[0] for b in hb.BONES].index('chest')] = 1
    for name, parts in sets.items():
        g = []
        for p, f in parts:
            g.append((triangles(f), p, p + [0, 0, 0], np.full((len(p), 2), 0.5), np.repeat(w, len(p), 0), ZONES['bag'], plain, False))
        save(body, {'slot': 'bag', 'as': name, 'double': True}, g)


def head_shape(body, h):
    s = {'body': {**body.spec['body'], 'age': h['age'], 'race': h.get('race')}, 'face': h['face']}
    v = hb.shape(s)
    j = [b[0] for b in hb.BONES].index('head')
    v = v + (body.joints[j] - hb.skeleton(v)[j])
    k = soft(5.95, 6.6, body.v[:, 1]) * (np.abs(body.v[:, 0]) < 1.2)
    skull = 1 - 0.8 * np.maximum(soft(7.35, 7.7, body.v[:, 1]), soft(0.5, -0.1, body.v[:, 2]) * soft(6.6, 6.9, body.v[:, 1]))   # hair and hats are made for one skull
    return body.v + (v - body.v) * (k * skull)[:, None]


def run():
    skeletons = {}
    for sex in ('man', 'woman'):
        b = Body(sex)
        J = b.metres(b.at)
        skeletons[sex] = {'bones': [[n, p, (J[i] - (J[humans.PARENT[i]] if p else 0)).round(5).tolist()] for i, (n, p, _) in enumerate(hb.BONES)], 'joints': J.round(5).tolist()}
        tone = skins(sex)
        mid = lambda f: b.v[[c[0] for c in f]].mean(0)
        names = [q[0] for q in hb.BONES]
        legs = b.w[:, [i for i, q in enumerate(names) if q[1:] in ('Thigh', 'Shin', 'Foot', 'Toe')]].sum(1)
        belly = b.w[:, [names.index('pelvis'), names.index('waist')]].sum(1)
        of_leg = lambda f: legs[[c[0] for c in f]].mean() > 0.5   # the legs of the base mesh stand as wide as its elbows: only the bones tell
        neck = [f for f in b.faces if mid(f)[1] > NECK and abs(mid(f)[0]) < 1.3]
        rest = [f for f in b.faces if not (mid(f)[1] > NECK and abs(mid(f)[0]) < 1.3)]
        S = f'{hb.PACKS}/makehuman_system_assets'
        for h in plan['heads'][sex]:
            v = head_shape(b, h)
            f, uv = skin_uv(b.vt, neck, True)
            g = [(triangles(f), v, v + (b.fat - b.v), uv, b.w, ZONES['skin'], 0, False)]
            for q, zone, pic in ((hb.Piece('makehuman_system_assets/eyes/low-poly'), 'own', f'{S}/eyes/materials/brown_eye.png'), (hb.Piece('makehuman_system_assets/eyebrows/' + h['brow']), 'brow', f"{S}/eyebrows/{h['brow']}/{h['brow']}.png")):
                p = q.fit(v)
                g.append((triangles(q.faces), p, p + (q.fit(b.fat) - q.fit(b.v)), q.vt, q.weigh(b.w), ZONES[zone], layer(pic, (lambda pic=pic: Image.open(pic)) if zone == 'own' else grey(pic, True)), False))
            save(b, {'slot': 'head', 'as': h['skin'], 'skin': tone[h['skin']], 'age': h['age']}, g)
        for p in plan['pieces'][sex] + [{'slot': 'eyes', 'as': 'glasses', 'from': 'glasses01/clothes/spamrakuen_tbm_glasses_frames_01', 'plain': True}, {'slot': 'eyes', 'as': 'shades', 'from': 'glasses01/clothes/spamrakuen_sagerfrogs_glasses_02', 'plain': True}]:
            q = hb.Piece(p['from'])
            pts, fat, w, faces = q.fit(b.v), q.fit(b.fat), q.weigh(b.w), q.faces
            gone = q.gone
            if p.get('part'):
                part = q.parts()
                high = {i: pts[part == i][:, 1].max() > 4 for i in set(part)}
                if len(set(high.values())) > 1:
                    faces = [f for f in faces if high[part[f[0][0]]] == (p['part'] == 'top')]
                    tris = triangles(faces)
                    uvs = q.vt
                    both = np.concatenate([pts, fat], 1)
                else:
                    tris, both, uvs, w = cut(triangles(faces), np.concatenate([pts, fat], 1), q.vt, w, 0.95, 1 if p['part'] == 'top' else -1)
            else:
                tris, both, uvs = triangles(faces), np.concatenate([pts, fat], 1), q.vt
            if p.get('hem'):
                tris, both, uvs, w = cut(tris, both, uvs, w, p['hem'], 1)
            pts, fat = both[:, :3].copy(), both[:, 3:].copy()
            hem = pts[[c[0] for t in tris for c in t]][:, 1].min()
            if p.get('loose'):
                for q_ in (1, -1):
                    leg = np.array([np.interp(-pts[:, 1], [-0.69, 3.0, 7.52], [q_ * x for x in xs]) for xs in ([b.joints[10][0], b.joints[11][0], b.joints[12][0]], [b.joints[10][2] * q_, b.joints[11][2] * q_, b.joints[12][2] * q_])]).T
                    k = (p['loose'] * soft(0.2, hem, pts[:, 1]) * (np.sign(pts[:, 0]) == q_))[:, None]
                    for a in (pts, fat):
                        a[:, [0, 2]] += (a[:, [0, 2]] - leg) * k
            used = sorted({c[0] for t in tris for c in t})
            if p['slot'] == 'hair' or p['slot'] == 'hat':
                c = pts[used].mean(0)
                for a in (pts, fat):
                    a += (a - c) * 0.015
            zone = {'eyes': 'dark'}.get(p['slot'], p['slot'])
            pic = f"{q.folder}/{p['map']}" if p.get('map') else (glob.glob(f'{q.folder}/*diff*.png') + glob.glob(f'{q.folder}/*iffuse*.png') + [x for x in sorted(glob.glob(f'{q.folder}/*.png') + glob.glob(f'{q.folder}/*.jpg')) if not any(k in x.lower() for k in ('norm', 'spec', '_ao', 'bump'))])[0]
            ao = p.get('ao') and glob.glob(f'{q.folder}/*_ao.png')[0]
            g = [(tris, pts, fat, uvs, w, ZONES[zone], layer((pic, bool(p.get('plain')), bool(ao)), grey(pic, p.get('plain'), ao, p['slot'] in ('top', 'low', 'shoes', 'hat', 'eyes'))), p.get('print', False))]
            if p['slot'] in ('top', 'low', 'shoes'):
                arm = lambda m: abs(m[0]) > 2 or m[1] > 0.8
                where = {'top': (lambda m: arm(m) or (p.get('whole') and m[1] > FOOT)), 'low': lambda m: not arm(m) and m[1] > FOOT, 'shoes': lambda m: m[1] <= FOOT}[p['slot']]
                under = max(hem + 0.4, -9) if p['slot'] == 'low' or p.get('whole') else None
                bare = [f for f in rest if (where(mid(f)) or p['slot'] == 'low' and of_leg(f) and mid(f)[1] > FOOT) and not (p['slot'] == 'top' and not p.get('whole') and of_leg(f)) and (not (p.get('hem')) and not all(c[0] in gone for c in f) if not p.get('hem') else mid(f)[1] < under)]
                if p['slot'] == 'low' and hem < -6.5:
                    bare = []
                n0 = hb.normals(b.v, [[c[0] for c in f] for f in b.faces])
                d = cKDTree(pts[used]).query(b.v)[0]
                deep = np.clip((0.25 - d) / 0.13, 0, 1) * 0.15
                if p['slot'] == 'low' or p.get('whole'):   # what cloth covers of the thighs stands back further, for it would come through where the hips bend; not near the hem, where one sees in
                    deep = np.maximum(deep, legs * soft(hem + 0.6, hem + 2.0, b.v[:, 1]) * soft(1.6, 0.6, b.v[:, 1]) * 0.25)
                # The belly under cloth too, a top brings all of it: only what lies close behind the cloth, so that gaps and necklines keep their skin
                deep = np.maximum(deep, belly * soft(0.8, 0.4, d) * 0.6)
                into = n0 * deep[:, None]
                if p['slot'] == 'top' and not p.get('whole') and b.metres(np.array([0, hem, 0]))[1] > 0.94:
                    # A top that ends at the waist goes on under the trousers, as if tucked in: when one sits its hem rises, and there is cloth, not skin. Longer ones cover the waist themselves
                    tucked = [f for f in bare if belly[[c[0] for c in f]].mean() > 0.6 and mid(f)[1] < hem + 0.5]
                    bare = [f for f in bare if f not in tucked]
                    if tucked:
                        near = cKDTree(pts[used]).query(b.v)[1]
                        at_ = {c[0]: c[1] for t in tris for c in t}
                        flat = np.array([uvs[at_[used[k]]] for k in near])
                        g.append(([tuple((c[0], c[0]) for c in t) for t in triangles(tucked)], b.v - n0 * np.minimum(deep, 0.12)[:, None], b.fat - n0 * np.minimum(deep, 0.12)[:, None], flat, b.w, ZONES['top'], g[0][6], g[0][7]))
                f, uv = skin_uv(b.vt, bare, False) if bare else ([], np.zeros((1, 2)))
                g.append((triangles(f), b.v - into, b.fat - into, uv, b.w, ZONES['skin'], 0, False))
            seated = None
            if p['as'] == 'shorts' or any(k in p['as'] for k in ('skirt', 'maxi')):
                cloth, skin = folk_seated.lay(b.metres(b.put(pts, w)), [[c[0] for c in t] for t in tris], w, J, b.metres(b.put(b.v, b.w)), b.w, [[c[0] for c in t] for t in triangles(rest)], 'skirt' in p['as'])
                seated = {0: cloth, len(g) - 1: skin}
                print(sex, p['as'], 'cloth moves', np.abs(cloth).max().round(3), 'skin', np.abs(skin).max().round(3))
            save(b, {k: p[k] for k in ('slot', 'as', 'whole') if k in p}, g, seated)
        bags(b)
    json.dump({'pieces': pieces, 'cloths': len(layers), 'tones': tones, 'skeletons': skeletons}, open(f'{RAW}.json', 'w'))
    open(f'{RAW}.bin', 'wb').write(b''.join(blobs))
    print(len(pieces), 'pieces', len(layers), 'cloths', len(tones), 'skins', sum(p['index'] // 3 for p in pieces), 'triangles')


tones = []
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in glob.glob(f'{OUT}/*'):
        os.remove(f)
    run()
