"""Where people walk: writes public/people/walks.json from the map of the ground, public/city/ground_kinds.png (scripts/city/ground_kinds.py, run that first).

python3 scripts/street/walks.py

{ nodes: [[x, z] ...], edges: [[node, node, busy, half width, 1 where one may cross the way of cars] ...] }. The ways run along the middle of all ground for walkers: pavements, promenades, shared streets, and over the
carriageway only at crossings. Never over green. Who keeps within the half width of a way stays on that ground. GUESSED: how busy each kind of ground is, and the ground itself where no paving was surveyed.
"""
import json
import math

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

Image.MAX_IMAGE_PIXELS = None
S, X0, Z0 = 4, -1250, -950
SHARED, WALK, PROMENADE, CROSSING = 2, 3, 4, 6
BODY, SPUR, LEAST, LOOSE = 0.35, 5, 40, 0.3   # metres: from the middle of a walker to the edge; dead ends shorter than that go; and networks; how far a line may leave the middle
BUSY = {SHARED: 2.5, WALK: 1.7, PROMENADE: 3.5, CROSSING: 1.7}   # so that about as many are out as before, when ways lay on the road too
ground = np.asarray(Image.open('public/city/ground_kinds.png')) & 15
city = json.load(open('public/city/city.json'))

free = np.isin(ground, list(BUSY))
# The kerb round a bed or a strip of green is no way: ground narrower than RIM within a metre of green
GREEN, RIM = 5, 1.5
broad = ndi.distance_transform_edt(free) / S >= RIM / 2
broad = ndi.distance_transform_edt(~broad) / S <= RIM / 2 + 0.1
free &= broad | (ndi.distance_transform_edt(ground != GREEN) / S > 1.2) | (ground == CROSSING)
del broad
def bar(p, wide):
    """What nobody passes, though the ground there is good."""
    from PIL import ImageDraw
    im = Image.fromarray(free)
    ImageDraw.Draw(im).line([((x - X0) * S, (z - Z0) * S) for x, z in p], fill=0, width=max(1, round(wide * S)))
    return np.array(im)
for w in city['walls']:
    free = bar(w['p'], 0.4)
free = bar([(89.8, -78.9), (92.1, -77.6)], 1.2)   # closed gate, src/yards/palma_gate.js
length = math.hypot(16.24, 10.38)                 # the ramp of the market, src/landmarks/market_ramp.js
free = bar([(-496.31 + (16.24 * s + 10.38 * 5.2) / length, 144.84 + (16.24 * 5.2 - 10.38 * s) / length) for s in (-1, 16)], 4.1)
free[:80], free[-80:], free[:, :80], free[:, -80:] = 0, 0, 0, 0

room = ndi.distance_transform_edt(free) / S
line = skeletonize(room >= BODY)
print('middle lines drawn', line.sum())

# From points to ways: a point with other than two neighbours is a node
ys, xs = np.nonzero(line)
number = -np.ones(line.shape, 'int32')
number[ys, xs] = np.arange(len(ys))
near = [[] for _ in ys]
for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
    a, b = number[ys, xs], number[np.clip(ys + dy, 0, line.shape[0] - 1), np.clip(xs + dx, 0, line.shape[1] - 1)]
    ok = b >= 0
    if dx and dy:   # a corner that is also joined by the sides is no neighbour of its own
        ok &= ~line[ys, np.clip(xs + dx, 0, line.shape[1] - 1)] & ~line[np.clip(ys + dy, 0, line.shape[0] - 1), xs]
    for i, j in zip(a[ok].tolist(), b[ok].tolist()):
        near[i].append(j)
        near[j].append(i)
xy = np.stack([xs / S + X0 + 0.125, ys / S + Z0 + 0.125], 1)
wide = room[ys, xs]
kind = ground[ys, xs]

def trace():
    """Lists of points from node to node."""
    done, out = set(), []
    for i in range(len(near)):
        if len(near[i]) == 2:
            continue
        for j in near[i]:
            if (i, j) in done:
                continue
            path = [i, j]
            while len(near[path[-1]]) == 2:
                k = near[path[-1]][0] if near[path[-1]][0] != path[-2] else near[path[-1]][1]
                path.append(k)
            done.add((path[0], path[1]))
            done.add((path[-1], path[-2]))
            out.append(path)
    left = {i for i in range(len(near)) if len(near[i]) == 2} - {i for p in out for i in p}
    while left:   # rings without a node
        path = [left.pop()]
        path.append(near[path[0]][0])
        while path[-1] != path[0]:
            left.discard(path[-1])
            k = near[path[-1]][0] if near[path[-1]][0] != path[-2] else near[path[-1]][1]
            path.append(k)
        half = len(path) // 2
        out += [path[:half + 1], path[half:]]
    return out
size = lambda p: float(np.hypot(*np.diff(xy[p], axis=0).T).sum())
for _ in range(4):   # hairs that the middle line sends into every corner
    paths = trace()
    hairs = [p for p in paths if (len(near[p[0]]) == 1) != (len(near[p[-1]]) == 1) and size(p) < max(SPUR, 1.6 * max(wide[p[0]], wide[p[-1]]))]
    if not hairs:
        break
    for p in hairs:
        p = p if len(near[p[0]]) == 1 else p[::-1]
        for a, b in zip(p, p[1:]):
            if b in near[a]:
                near[a].remove(b)
                near[b].remove(a)
paths = [p for p in trace() if len(p) > 1]

def clear(a, b, need):
    """Is the straight line from a to b as far from every edge as `need`?"""
    n = max(2, int(math.dist(a, b) * 8))
    t = np.linspace(0, 1, n)
    x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
    return room[((z - Z0) * S).astype(int), ((x - X0) * S).astype(int)].min() >= need
def straight(p):
    """The few corners that a path needs."""
    if len(p) < 3:
        return p
    a, b = xy[p[0]], xy[p[-1]]
    l = math.dist(a, b)
    q = xy[p]
    off = np.abs((q[:, 0] - a[0]) * (b[1] - a[1]) - (q[:, 1] - a[1]) * (b[0] - a[0])) / l if l > 0.5 else np.hypot(*(q - a).T)
    most = min(1.2, max(LOOSE, 0.35 * float(wide[p].min())))
    i = int(off.argmax())
    if 0 < i < len(p) - 1 and (off[i] > most or l > 60 or not clear(a, b, BODY)):
        return straight(p[:i + 1])[:-1] + straight(p[i:])
    return [p[0], p[-1]]

nodes, index, edges = [], {}, []
def node(i):
    if i not in index:
        index[i] = len(nodes)
        nodes.append([round(float(v), 1) for v in xy[i]])
    return index[i]
for p in paths:
    cuts = [0]   # a crossing is a way of its own from kerb to kerb
    over = kind[p] == CROSSING
    for i in range(1, len(p)):
        if over[i] != over[i - 1] and i - cuts[-1] > 2 and len(p) - i > 2:
            cuts.append(i)
    for a, b in zip(cuts, [*cuts[1:], len(p) - 1]):
        part = p[a:b + 1]
        if len(part) < 2:
            continue
        for u, v in zip((c := straight(part)), c[1:]):
            if node(u) == node(v) or nodes[node(u)] == nodes[node(v)]:
                continue
            n = max(2, int(math.dist(xy[u], xy[v]) * 4))
            t = np.linspace(0, 1, n)
            ix = ((xy[u][0] + (xy[v][0] - xy[u][0]) * t - X0) * S).astype(int)
            iz = ((xy[u][1] + (xy[v][1] - xy[u][1]) * t - Z0) * S).astype(int)
            under, count = np.unique(ground[iz, ix], return_counts=True)
            most = int(under[count.argmax()])
            half = min(1.8, max(0.05, float(room[iz, ix].min()) - BODY + 0.05))
            edges.append([node(u), node(v), BUSY.get(most, 1.0), round(half, 2), *([1] if CROSSING in under or SHARED in under else [])])

# What hangs together with little else, courtyards above all, is left out
group = list(range(len(nodes)))
def top(i):
    while group[i] != i:
        group[i] = group[group[i]]
        i = group[i]
    return i
for e in edges:
    group[top(e[0])] = top(e[1])
total = {}
for e in edges:
    total[top(e[0])] = total.get(top(e[0]), 0) + math.dist(nodes[e[0]], nodes[e[1]])
edges = [e for e in edges if total[top(e[0])] > LEAST]
used = sorted({i for e in edges for i in e[:2]})
new = {i: k for k, i in enumerate(used)}
nodes, edges = [nodes[i] for i in used], [[new[e[0]], new[e[1]], *e[2:]] for e in edges]
json.dump({'nodes': nodes, 'edges': edges}, open('public/people/walks.json', 'w'), separators=(',', ':'))
km = lambda f: sum(math.dist(nodes[e[0]], nodes[e[1]]) for e in edges if f(e)) / 1000
print(f'{len(nodes)} places, {len(edges)} stretches, {km(lambda e: True):.0f} km; {sum(len(e) > 4 for e in edges)} on crossings; in the largest network {max(total.values()) / 1000:.0f} km, networks {sum(v > LEAST for v in total.values())}')
