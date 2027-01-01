"""Puts the entrance of every place that has a described front into public/city/places.json: run after places.py, and when fronts change.

python3 scripts/city/place_doors.py [--all]      --all prints every match, else only the doubtful ones
A place is matched by name and distance with a sign of local/fronts/; the opening of the ground floor under that sign is its entrance.
Adds to the place `door`, [x, z] of the pavement before the opening, and `wall`, the front it was read from. Places without a sure match keep
neither: the game then takes the wall towards the nearest street. Doubtful ones are settled by hand in public/city/places_own.json, which always wins.
"""
import difflib
import glob
import json
import math
import re
import sys
import unicodedata

OUT, SURE, NEAR, FAR = 0.9, 0.8, 10, 30     # metres before the wall; how alike the names; metres from the place to the sign: taken, only told
OPEN = {'shop': 0, 'glazing': 0, 'roller': 0.5, 'porch': 0.5, 'door': 1, 'gate': 1.5, 'garage': 1.5}   # metres an opening is set back for its kind: the door beside a shop is mostly that of the stairs
SIGNS = {'sign', 'blade_sign', 'awning', 'plaque', 'poster'}
COMMON = set('bar cafe cafeteria restaurant restaurante farmacia banc banco supermercat supermercado forn fleca pizzeria kebab taller pa tarragona la el els les los las de del d l i y en can the'.split())


def words(s):
    return [w for w in re.split('[^a-z0-9]+', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()) if w]


def alike(name, text):
    a, b = words(name), words(text)
    ja, jb = ''.join(a), ''.join(b)
    own = {w for w in a if w not in COMMON and len(w) > 1}
    if not ja or not jb:
        return 0
    if own and (own <= set(b) or (len(''.join(own)) > 4 and ja in jb)):
        return 1
    if own and sum(len(w) for w in own if len(w) > 3 and w in jb) >= 0.6 * sum(map(len, own)):
        return 0.9
    its = {w for w in b if w not in COMMON}
    if its and own and len(''.join(its)) > 3 and its <= set(a):
        return 0.85
    return difflib.SequenceMatcher(None, ja, jb).ratio() * 0.95 if own and its else 0.5 * bool(set(a) & set(b))


def walls():
    """Every described wall: its name, left end as seen from the street, unit vector along it and outwards, signs and openings."""
    houses = {b['id']: b for b in json.load(open('local/city.json'))['buildings'] if not b.get('gone')}
    for path in sorted(glob.glob('local/fronts/*.json')):
        d = json.load(open(path))
        house, edge = d['wall'].rsplit('_', 1)
        if house not in houses or not edge.isdigit():
            continue
        r = houses[house]['r'][0]
        n, i = len(r) // 2, int(edge)
        if i >= n:
            continue
        p, q = r[2 * i:2 * i + 2], r[(i + 1) % n * 2:(i + 1) % n * 2 + 2]
        long = math.dist(p, q)
        along = [(p[0] - q[0]) / long, (p[1] - q[1]) / long]
        area = sum(r[2 * k] * r[(k + 1) % n * 2 + 1] - r[(k + 1) % n * 2] * r[2 * k + 1] for k in range(n))
        out = [-along[1], along[0]] if area > 0 else [along[1], -along[0]]
        yield {'wall': d['wall'], 'at': q, 'long': long, 'along': along, 'out': out,
               'signs': [o for s in d['sections'] for o in s.get('extras') or [] if o.get('type') in SIGNS and o.get('text') and 'x0' in o],
               'open': [o for s in d['sections'] for o in s.get('ground') or [] if o.get('kind') in OPEN and 'x0' in o]}


def spot(w, x, out=0.0):
    return [w['at'][k] + w['along'][k] * x + w['out'][k] * out for k in (0, 1)]


def entrance(w, sign):
    """The opening under a sign and where one stands before it, or nothing."""
    m, best = (sign['x0'] + sign['x1']) / 2, None
    for o in w['open']:
        gap = max(0, o['x0'] - sign['x1'], sign['x0'] - o['x1'])
        cost = gap * 2 + max(0, o['x0'] - m, m - o['x1']) + OPEN[o['kind']] + 3 * (o.get('h0', 0) > 0.6) + 2 * (o['x1'] - o['x0'] < 0.6)
        if gap < 1.5 and (best is None or cost < best[0]):
            best = cost, o
    if not best:
        return None
    o, half = best[1], min(0.5, (best[1]['x1'] - best[1]['x0']) / 2)
    return spot(w, min(max(m, o['x0'] + half), o['x1'] - half), OUT)


if __name__ == '__main__':
    fronts, places = list(walls()), json.load(open('public/city/places.json'))
    own = {p['id'] for p in json.load(open('public/city/places_own.json'))}
    told = []
    for p in places:
        p.pop('door', None)
        p.pop('wall', None)
        best = None
        for w in fronts:
            if math.dist(w['at'], (p['x'], p['z'])) > FAR + w['long']:
                continue
            for s in w['signs']:
                far, like = math.dist(spot(w, (s['x0'] + s['x1']) / 2), (p['x'], p['z'])), alike(p['name'], s['text'])
                if far < FAR and like > 0.4 and (best is None or like - far / 50 > best[0]):
                    best = like - far / 50, like, far, w, s
        if not best:
            continue
        _, like, far, w, s = best
        at = entrance(w, s)
        sure = at and like >= SURE and far <= NEAR
        if sure:
            p['door'], p['wall'] = [round(v, 1) for v in at], w['wall']
        if (not sure and p['id'] not in own) or '--all' in sys.argv:
            told.append(f"{'ok      ' if sure else 'doubtful'} {like:.2f} {far:4.1f} m  {p['id']} | {s['text']!r} | {w['wall']}{'' if at else ' | no opening under it'}")
    with open('public/city/places.json', 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in places) + '\n]\n')
    print(*told, sep='\n')
    print(f"{sum('door' in p for p in places)} of {len(places)} places have the door of their own front, {sum(t.startswith('doubtful') for t in told)} doubtful")
