"""How clothes lie on somebody who sits: for scripts/street/folk.py.

Bones alone fold a short skirt between the thighs. Here the cloth comes down with her once, as cloth: it keeps its lengths, stays outside the skin and on the seat.
Long ones hang well enough from the bones.
What is kept is how far each point is from where its bones would bring it, as seen from those bones, so that the game can go from standing to sitting by one number.
The pose is that of `sit` in src/street/human.js: when one changes, the other must too.
"""
import numpy as np
from scipy.spatial import cKDTree

import human_body as hb

NAMES, HIGH, WAY, GAP = [b[0] for b in hb.BONES], 0.49, 0.5, 0.01
PARENT = [NAMES.index(b[1]) if b[1] else -1 for b in hb.BONES]
soft = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def turn(x, y, z):
    (a, b, c), (d, e, f) = np.cos([x, y, z]), np.sin([x, y, z])
    return np.array([[1, 0, 0], [0, a, -d], [0, d, a]]) @ np.array([[b, 0, e], [0, 1, 0], [-e, 0, b]]) @ np.array([[c, -f, 0], [f, c, 0], [0, 0, 1]])

def bones(joints, part=1):
    """A turn and a place for each bone of somebody who sits, or is `part` of the way there; joints in metres."""
    pose = {'pelvis': (-0.08, 0, 0), 'waist': (0.06, 0, 0), 'chest': (0.04, 0, 0), 'neck': (0.03, 0, 0), 'head': (0.05, 0, 0)}
    for e, q in (('l', 1), ('r', -1)):
        pose.update({e + 'Thigh': (-1.45, 0, q * (0.08 + 0.08 * WAY)), e + 'Shin': (1.35 + 0.2 * WAY, 0, 0), e + 'Foot': (0.05, 0, 0), e + 'Arm': (-0.35, 0, q * 0.06), e + 'Fore': (-0.95, 0, q * -0.25), e + 'Hand': (0, q * -0.6, 0), e + 'Grip': (-0.2, 0, 0)})
    R, at = [], []
    for i, n in enumerate(NAMES):
        own, p = turn(*(part * v for v in pose.get(n, (0, 0, 0)))), PARENT[i]
        R.append(R[p] @ own if p >= 0 else own)
        at.append(at[p] + R[p] @ (joints[i] - joints[p]) if p >= 0 else joints[i] + [0, part * (HIGH + 0.13 - joints[i][1]), 0])
    return np.array(R), np.array(at)

def carry(p, w, joints, R, at):
    return sum(w[:, b:b + 1] * ((p - joints[b]) @ R[b].T + at[b]) for b in range(len(NAMES)))

def under_cloth(y, t, S, sn, skin_w, skin_tris, legs, R):
    """The skin that seated cloth covers stands back, so that no knee comes through."""
    a, b, c = y[t[:, 0]], y[t[:, 1]], y[t[:, 2]]
    cloth = np.concatenate([a, b, c, (a + b) / 2, (b + c) / 2, (c + a) / 2, (a + b + c) / 3])
    d, i = cKDTree(cloth).query(S)
    v = cloth[i] - S
    over = np.einsum('ij,ij->i', v, sn) / np.maximum(d, 1e-9)
    under = (((d < 0.02) | (d < 0.08) & (over > 0.4)) & (skin_w[:, legs].sum(1) > 0.6)).astype(float)
    k = np.array(sorted({(p, q) for t_ in skin_tris for p, q in zip(t_, (*t_[1:], t_[0]))}))
    for _ in range(2):   # not at the hem, where one sees it
        least = under.copy()
        np.minimum.at(least, k[:, 0], under[k[:, 1]])
        np.minimum.at(least, k[:, 1], under[k[:, 0]])
        under = (under + least) / 2
    M = np.einsum('ib,bjk->ijk', skin_w, R)
    return np.linalg.solve(M, (-sn * (under * 0.05)[:, None])[..., None])[..., 0]

def lay(P, tris, w, joints, skin, skin_w, skin_tris, hangs=True, down=70, rest=60):
    """P: a short skirt or dress on somebody who stands, in metres; it follows her down to the seat and comes to rest. Returns the offsets of the cloth and of the skin.
    What does not hang, as shorts, stays with the bones: only the skin under it moves."""
    used = np.array(sorted({i for t in tris for i in t}))
    row = np.full(len(P), -1)
    row[used] = np.arange(len(used))
    p0, w0, n = P[used], w[used], len(used)
    share = np.sort(w0, 1)[:, -4][:, None]   # the game knows four bones a point
    w0 = np.where(w0 >= share, w0, 0)
    w0 = w0 / w0.sum(1, keepdims=True)
    legs = [NAMES.index(k) for k in ('pelvis', 'waist', 'lThigh', 'rThigh', 'lShin', 'rShin')]
    near = np.array([i for i in sorted({i for t in skin_tris for i in t}) if skin_w[i][legs].sum() > 0.6])
    t = row[np.array(tris)]
    if not hangs:
        R, at = bones(joints, 1)
        y = led = carry(p0, w0, joints, R, at)
        S = carry(skin, skin_w, joints, R, at)
        return np.zeros_like(P), under_cloth(y, t, S, hb.normals(S, skin_tris), skin_w, skin_tris, legs, R)
    sides = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
    close = np.array(sorted(cKDTree(p0).query_pairs(0.006)), int).reshape(-1, 2)   # ruffles and seams are pieces of their own
    # Across each side to the far corner of the next triangle: that keeps the cloth from creasing
    far, bend = {}, []
    for a, b, c in np.concatenate([t, t[:, [1, 2, 0]], t[:, [2, 0, 1]]]):
        k = (min(a, b), max(a, b))
        if k in far:
            bend.append((far[k], c))
        far[k] = c
    e = np.concatenate([np.unique(np.concatenate([sides, close]), axis=0), np.array(bend)])
    stiff = np.r_[np.ones(len(e) - len(bend)), np.full(len(bend), 0.15)]
    keep = e[:, 0] != e[:, 1]
    e, stiff = e[keep], stiff[keep]
    # Short tight ones give way around the legs, or they would climb to the hips
    hem = p0[p0[:, 1] < p0[:, 1].min() + 0.08]
    give = 1 + (np.clip(0.52 / np.ptp(hem[:, 0]), 1, 1.35) - 1) * soft(0.53, 0.57, p0[:, 1].min())
    long = np.linalg.norm((p0[e[:, 0]] - p0[e[:, 1]]) * [give, 1, give], axis=1)
    many = np.maximum(np.bincount(e.ravel(), np.repeat(stiff, 2), n), 1)[:, None]
    free = soft(0.99, 0.95, p0[:, 1])[:, None]   # the waist goes with the body
    y = old = p0
    R, at = bones(joints, 1)
    S = carry(skin, skin_w, joints, R, at)
    top = S[near][:, 1][(S[near][:, 2] < 0.3) & (S[near][:, 1] > 0.3)].min() - 0.004
    behind = S[near][:, 2].min() - 0.015   # the back of the seat
    before = None
    for step in range(1, down + rest + 1):
        R, at = bones(joints, soft(0, 1, min(1, step / down)))
        led, S = carry(p0, w0, joints, R, at), carry(skin, skin_w, joints, R, at)
        sn, tree = hb.normals(S, skin_tris), cKDTree(S[near])
        y, old = y + (y - old) * 0.9 - [0, 9.8 / 60 ** 2 * 0.6, 0], y
        for k in range(14):
            d = y[e[:, 1]] - y[e[:, 0]]
            l = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
            c = d * (stiff * (l - long) / l * np.where(l > long, 0.5, 0.2))[:, None]
            y = y + np.stack([np.bincount(e[:, 0], c[:, i], n) - np.bincount(e[:, 1], c[:, i], n) for i in range(3)], 1) / many * 1.6
            if k % 2:
                dist, i = tree.query(y, 3)
                i, near3 = near[i], 1 / np.maximum(dist, 1e-4)
                near3 = near3 / near3.sum(1, keepdims=True)
                m = (sn[i] * near3[..., None]).sum(1)
                m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
                out = ((y - (S[i] * near3[..., None]).sum(1)) * m).sum(1)
                hit = (out < GAP) & (dist[:, 0] < 0.13)
                y = y + m * np.where(hit, GAP - out, 0)[:, None]
                if before is not None:   # it is dragged along by the skin it lies on
                    y = y + np.where(hit[:, None], (S - before)[i[:, 0]] - (y - old), 0) * 0.08
                sat = (y[:, 2] < 0.34) & (np.abs(y[:, 0]) < 0.24) & (y[:, 1] < top)
                y[:, 1] = np.where(sat, np.minimum(top, y[:, 1] + 0.02), y[:, 1])
                if step > down / 2:
                    y[:, 2] = np.maximum(y[:, 2], behind)
            y = led + (y - led) * free
        before = S
    M = np.einsum('ib,bjk->ijk', w0, R)
    off = np.zeros_like(P)
    off[used] = np.linalg.solve(M, (y - led)[..., None])[..., 0]
    return off, under_cloth(y, t, S, sn, skin_w, skin_tris, legs, R)
