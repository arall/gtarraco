"""Gives every front its year, use and storeys from the Catastro, and makes up the street fronts no camera saw.

Reads local/relief/relief.json (from relief.py) and data/catastro.json; can be run again at any time.
"""
import json
import math
import os
import random

import numpy as np
from shapely import STRtree
from shapely.geometry import Point, Polygon

import sys
sys.path.insert(0, 'scripts/panos')
import views

PATH = 'local/relief/relief.json'
PAINT = {0: [(214, 188, 146), (206, 170, 128), (222, 204, 172), (200, 158, 130), (212, 196, 160), (190, 164, 130)],
         1: [(222, 206, 176), (210, 184, 150), (206, 192, 170), (216, 190, 164), (196, 176, 150)],
         2: [(206, 192, 166), (196, 176, 148), (184, 138, 112), (212, 200, 180)],
         3: [(172, 112, 86), (190, 142, 108), (206, 196, 178), (182, 126, 98), (214, 202, 180)],
         4: [(178, 122, 94), (212, 200, 180), (196, 164, 132), (204, 198, 188)]}


def era(year):
    return 0 if year < 1900 else 1 if year < 1940 else 2 if year < 1960 else 3 if year < 1980 else 4


world = views.World()
data = json.load(open(PATH))
walls = [w for w in data['walls'] if not w.get('made')]
cat = json.load(open('data/catastro.json'))
for k, h in cat['Building'].items():
    h['ref'] = k.split('.')[-1][:14]
colours = json.load(open('local/colours.json')) if os.path.exists('local/colours.json') else {}


def index(items):
    items = [b for b in items if len(b['ring']) > 3]
    return items, STRtree([Polygon(b['ring']).buffer(0) for b in items])


houses, house_tree = index(cat['Building'].values())
parts, part_tree = index(cat['BuildingPart'].values())


def look_up(p, q):
    d = (q - p) / np.hypot(*(q - p))
    m = (p + q) / 2
    for deep in (1.5, 3, 5):
        at = Point(m[0] - d[1] * deep, m[1] + d[0] * deep)
        hit = [houses[i] for i in house_tree.query(at, predicate='within')]
        if hit:
            ups = [int(parts[i]['up'] or 0) for i in part_tree.query(at, predicate='within')]
            return hit[0]['year'], hit[0]['use'], max(ups, default=0), (colours.get(hit[0]['ref']) or {}).get('tint')
    return 0, '', 0, None


have, tone, known, painted = {tuple(w['at']) for w in walls}, {}, 0, 0
for w in walls:
    r = np.array(world.city['buildings'][w['at'][0]]['r'][w['at'][1]]).reshape(-1, 2)
    p, q = r[w['at'][2]], r[(w['at'][2] + 1) % len(r)]
    w['y'], w['use'], w['up'], colour = look_up(p, q)
    w['seen'] = w.get('seen', w['tint'])
    w['tint'], w['paint'] = colour or w['seen'], int(colour is not None)
    painted += w['paint']
    known += w['y'] > 0
    if w['w'] and (w['at'][0] not in tone or w['len'] > tone[w['at'][0]][0]):
        tone[w['at'][0]] = (w['len'], w['tint'], w['foot'])

made = 0
for k, b in enumerate(world.city['buildings']):
    if b.get('gone') or b['id'] == 'r20270010' or b['n']:
        continue
    r = np.array(b['r'][0]).reshape(-1, 2)
    if not (-700 < r[:, 0].mean() < 530 and -530 < r[:, 1].mean() < 450):
        continue
    for i in range(len(r)):
        p, q = r[i], r[(i + 1) % len(r)]
        length = float(np.hypot(*(q - p)))
        low = float(min(world.height([p[0], q[0]], [p[1], q[1]])))
        high = b['t'] - low
        if b['f'][0][i] != '2' or (k, 0, i) in have or length < 2.2 or high < 4:
            continue
        year, use, up, colour = look_up(p, q)
        age = era(year or 1965)
        dice = random.Random(k * 97 + i)
        mine = random.Random(k)
        _, tint, foot = tone.get(k, (0, *[mine.choice(PAINT[age])] * 2))
        tint = colour or tint
        street = b['t'] - float(world.height([(p[0] + q[0]) / 2], [(p[1] + q[1]) / 2])[0])
        ground = 4.2 if high > 7 else 3.2
        floors = max(0, round((street - ground - 0.6) / 3.05))
        if up > 1 and abs(up - 1 - floors) <= 1:
            floors = up - 1
        tall = (street - ground - 0.5) / floors if floors else 0
        n = max(1, round(length / (2.9 if age < 3 else 3.5)))
        windows, balconies = [], []
        rails = mine.random() < (0.75 if age < 2 else 0.5)
        for f in range(floors if length > 2.8 else 0):
            foot_h = street - ground - f * tall - 0.12
            for j in range(n):
                m = length * (j + 0.5) / n
                wide = (0.5 if age < 3 else 0.85) if n > 1 or length > 3 else 0.4
                door = rails and (age >= 3 or f < 4)
                blind = round(dice.random(), 2) if dice.random() < 0.45 else 0
                windows.append([round(m - wide, 2), round(foot_h - (2.25 if door else 2.1), 2), round(m + wide, 2), round(foot_h - (0 if door else 0.8), 2), blind, [186, 176, 158] if age > 1 else [104, 116, 92]])
                if door:
                    side = min(length / n / 2 - 0.12, wide + (0.35 if age < 3 else 0.75))
                    balconies.append([round(m - side, 2), round(foot_h - 1, 2), round(m + side, 2), round(foot_h + 0.08, 2), int(age >= 3 and mine.random() < 0.45)])
        walls.append({'at': [k, 0, i], 'low': low, 'top': b['t'], 'len': length, 'street': round(street, 2), 'tint': list(tint), 'foot': list(foot),
                      'keep': 0, 'w': [w for w in windows if w[1] > 0.4], 'd': [], 'a': [], 'b': [c for c in balconies if c[1] > 1.4], 'y': year, 'use': use, 'up': up, 'made': 1, 'paint': int(colour is not None)})
        made += 1
data['walls'] = walls
json.dump(data, open(PATH, 'w'), separators=(',', ':'))
print('seen', len(walls) - made, 'with year', known, 'made up', made, 'painted from photographs', painted + sum(w.get('made', 0) and w['paint'] for w in walls))
