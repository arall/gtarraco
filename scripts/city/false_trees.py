"""Trees of the plan that do not exist: city.json has them from the aerial survey, which took balcony plants, awnings and roof gardens for trees.

Every tree in reach of the panoramas is looked for in their class pictures (local/masks, class 8 plants): the share of plants in its
direction, at its distance, between 2 m and its top (and lower, for young trees before a high wall), from every near place that no house
or wall hides it from and that lies about as high as the tree. A place over 14 m away counts only if it sees the ground at the foot: not
all garden walls are in the plan. What goes:
  - between walls less than 7 m apart, all but those with plants in half the picture from three places or more;
  - elsewhere, those that show hardly any plants from two places (one will do between walls less than 14 m apart); the trees that OpenStreetMap has need clearer proof than those of the survey;
  - where no panorama sees, those in or touching a house and those in the middle of a carriageway.
Writes public/city/no_trees.json, a list of places [x, z] that src/main.js leaves out; city.json itself stays as it is, so the list
outlives a rebuild of the plan. Checked by eye on samples of what goes and what stays (docs/data.md).
usage: false_trees.py [figures.json]      (the figures of every tree, for checking by eye)
"""
import json
import math
import os
import sys
from collections import Counter

import cv2
import numpy as np
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

sys.path.insert(0, 'scripts/panos')
import views

NEAR, SURE, FAR, MOST = 3.5, 14.0, 24.0, 12

def width(x, z, houses, tree):
    """Narrowest way between two walls through a place, as far as 16 m on each side."""
    p, free = Point(x, z), []
    for a in np.arange(16) * math.pi / 8:
        ray = LineString([(x, z), (x + 16 * math.cos(a), z + 16 * math.sin(a))])
        free.append(min([ray.intersection(houses[k]).distance(p) for k in tree.query(ray, predicate='intersects')], default=16))
    return min(free[i] + free[i + 8] for i in range(8))

def look(world, mask, i, x, z, ground, h):
    """Share of plants in the crown of a tree and at the height of a young one, and of ground at its foot, in the class picture of panorama i."""
    eye = world.eye[i]
    dx, dz = x - eye[0], z - eye[2]
    far = math.hypot(dx, dz)
    turn = math.atan2(dx, -dz) - views.TURN
    def share(y0, y1, half, kinds=(8,)):
        a = turn + np.linspace(-half, half, 9) / far
        y = np.linspace(y0, y1, 12)
        u = ((a / (2 * math.pi) + .5) * 2048).astype(int) % 2048
        v = ((.5 - np.arctan2(y - eye[1], far) / math.pi) * 1024 - 128).astype(int)
        ok = (v >= 0) & (v < 512)
        return float(np.isin(mask[v[ok]][:, u], kinds).mean()) if ok.sum() > 3 else None
    top = max(h, 3.2)
    return share(ground + min(2.2, top * .6), ground + top * .92, min(1.0, top * .2)), share(ground + 1.5, ground + 3.4, .6), share(ground - .1, ground + .25, .3, (0, 1, 9))

def main():
    world = views.World()
    city, trees = world.city, world.city['trees']
    houses = [Polygon(np.array(b['r'][0]).reshape(-1, 2)).buffer(0) for b in city['buildings'] if not b.get('gone') and b['t'] - b['m'] > 2.5]
    tree = STRtree(houses)
    tall = [h for h, b in zip(houses, [b for b in city['buildings'] if not b.get('gone') and b['t'] - b['m'] > 2.5]) if b['t'] - b['m'] > 4]
    walls = STRtree(tall)
    roads = [(LineString(r['p']), r['w']) for r in city['roads'] if len(r['p']) > 1 and r['k'] not in ('service', 'living_street')]
    lanes = STRtree([r[0] for r in roads])
    marked = [i for i, f in enumerate(world.file) if os.path.exists(f'local/masks/{f[:-4]}.png')]
    eyes = cKDTree(world.eye[marked][:, [0, 2]])
    fences = [LineString(f['p']) for f in city['walls'] if f['h'] > 1.8 and len(f['p']) > 1]
    fenced = STRtree(fences)
    masks, out = {}, []
    order = sorted(range(len(trees)), key=lambda n: (trees[n][0] // 40, trees[n][1]))
    for n in order:
        x, z, h = trees[n][:3]
        p, ground = Point(x, z), float(world.height([x], [z])[0])
        near = [marked[k] for k in eyes.query_ball_point((x, z), FAR)]
        near = sorted((i for i in near if math.hypot(world.eye[i][0] - x, world.eye[i][2] - z) > NEAR), key=lambda i: math.hypot(world.eye[i][0] - x, world.eye[i][2] - z))
        seen = []
        for i in near:
            eye = world.eye[i]
            far = math.hypot(eye[0] - x, eye[2] - z)
            if abs(eye[1] - ground - 2.1) > 2 or len(fenced.query(LineString([(x, z), (eye[0], eye[2])]), predicate='intersects')):
                continue
            # From 3 m up, or from half the tree, nothing built stands between.
            if (ground + max(3, h * .5) - eye[1]) / far < world.horizon(eye, np.array([x]), np.array([z]))[0]:
                continue
            if i not in masks:
                if len(masks) > 500:
                    masks.pop(next(iter(masks)))
                masks[i] = cv2.imread(f'local/masks/{world.file[i][:-4]}.png', cv2.IMREAD_GRAYSCALE)
            crown, young, foot = look(world, masks[i], i, x, z, ground, h)
            if crown is not None and (far < SURE or (foot or 0) > .5):
                seen.append((round(far, 1), round(crown, 2), round(young or 0, 2), i))
            if len(seen) == MOST:
                break
        lane = min((roads[k][0].distance(p) - roads[k][1] / 2 for k in lanes.query(p.buffer(12))), default=9)
        out.append({'n': n, 'x': x, 'z': z, 'h': h, 'wall': round(min((houses[k].distance(p) for k in tree.query(p.buffer(4))), default=4), 2),
                    'width': round(width(x, z, tall, walls), 1), 'lane': round(float(lane), 2), 'seen': seen})
    return out

def false(t):
    """Why a tree is taken away, or None."""
    seen = t['seen']
    plants = max(float(np.median([v[k] for v in seen])) for k in (1, 2)) if seen else None
    if t['width'] < 7 and not (len(seen) >= 3 and plants >= .5):
        return 'narrow'
    if t['wall'] < .5 and not (seen and plants >= .25):
        return 'house'
    if t['lane'] < -1.2 and not (seen and plants >= .25):
        return 'road'
    mapped = t['x'] % 1 != .5 or t['z'] % 1 != .5          # the survey's stand in the middle of its cells
    if len(seen) >= (1 if t['width'] < 14 else 2) and plants < (.04 if mapped else .22):
        return 'unseen'

if __name__ == '__main__':
    figures = main()
    for t in figures:
        t['why'] = false(t)
    gone = sorted([t['x'], t['z']] for t in figures if t['why'])
    json.dump(gone, open('public/city/no_trees.json', 'w'), separators=(',', ':'))
    print(len(gone), 'of', len(figures), 'taken away:', Counter(t['why'] for t in figures if t['why']))
    if len(sys.argv) > 1:
        json.dump(figures, open(sys.argv[1], 'w'))
