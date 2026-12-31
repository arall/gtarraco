"""What the roads of public/city/city.json do not say: roundabouts go one way although the map only calls them roundabouts, some roads are closed to cars, and
short stretches are missing: arches, underpasses and slip roads.

python3 scripts/city/road_rules.py      reads data/map*.osm, writes src/ui/road_rules.json: `round` and `closed` are places in the list `roads`, `more` are the missing stretches; for the line on the map (src/ui/route.js)
city.json stays as it is: its list is reviewed by number (scripts/checks/parking_coverage.py) and tells which roads have a line painted in the middle.
"""
import glob
import json
import math
import xml.etree.ElementTree as ET

E0, N0 = 353450.0, 4553150.0


def place(lat, lon):
    """Metres of the game, as scripts/city/build_city.py has them."""
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996
    e2 = f * (2 - f); ep2 = e2 / (1 - e2); p = math.radians(lat); A = math.radians(lon - 3.0) * math.cos(p)
    n = a / math.sqrt(1 - e2 * math.sin(p) ** 2); t, c = math.tan(p) ** 2, ep2 * math.cos(p) ** 2
    m = a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * p - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * math.sin(2 * p)
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * math.sin(4 * p) - (35 * e2**3 / 3072) * math.sin(6 * p))
    east = k0 * n * (A + (1 - t + c) * A**3 / 6 + (5 - 18 * t + t**2 + 72 * c - 58 * ep2) * A**5 / 120) + 500000
    north = k0 * (m + n * math.tan(p) * (A**2 / 2 + (5 - t + 9 * c + 4 * c**2) * A**4 / 24 + (61 - 58 * t + t**2 + 600 * c - 330 * ep2) * A**6 / 720))
    return east - E0, N0 - north


nodes, ways = {}, {}
for path in sorted(glob.glob('data/map*.osm')):
    root = ET.parse(path).getroot()
    for n in root.iter('node'):
        nodes[n.get('id')] = (float(n.get('lat')), float(n.get('lon')))
    for w in root.iter('way'):
        t = {g.get('k'): g.get('v') for g in w.findall('tag')}
        if t.get('highway'):
            ways[w.get('id')] = ([r.get('ref') for r in w.findall('nd')], t)

roads = json.load(open('public/city/city.json'))['roads']
key = lambda p: tuple((round(x, 1), round(z, 1)) for x, z in p)
known = {key([place(*nodes[r]) for r in refs if r in nodes]): t for refs, t in ways.values()}
out, lost = {'roads': len(roads), 'round': [], 'closed': [], 'more': []}, 0
for i, r in enumerate(roads):
    t = known.get(key(r['p']))
    if t is None:
        lost += 1
        continue
    if t.get('junction') in ('roundabout', 'circular') and t.get('oneway') != 'no' and not r['o']:
        out['round'].append(i)
    if next((t[k] for k in ('motorcar', 'motor_vehicle', 'vehicle', 'access') if k in t), 'yes') in ('no', 'private', 'restricted'):
        out['closed'].append(i)
have = {key(r['p']) for r in roads}; box = (-1250, 1250, -950, 950)
for refs, t in ways.values():
    p = key([place(*nodes[r]) for r in refs if r in nodes]); through = t.get('tunnel') in ('yes', 'building_passage')
    if len(p) < 2 or p in have or t.get('area') == 'yes' or not any(box[0] < x < box[1] and box[2] < z < box[3] for x, z in p):
        continue
    if t['highway'] == 'tertiary_link' or (through and t['highway'] in ('residential', 'living_street', 'tertiary')):   # not the car parks under the ground
        out['more'].append({'p': p, 'o': int(t.get('oneway') == 'yes' or t.get('junction') == 'roundabout')})
json.dump(out, open('src/ui/road_rules.json', 'w'), separators=(',', ':'))
print(len(out['round']), 'roundabouts,', len(out['closed']), 'closed,', len(out['more']), 'stretches more,', lost, 'roads not found in the map')
