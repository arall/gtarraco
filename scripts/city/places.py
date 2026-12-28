"""Lists the shops and services of OpenStreetMap by kind, for the map and the missions.

python3 scripts/city/places.py          writes public/city/places.json from data/map*.osm
Each place: { id, kind, name, x, z }, in the metres of the game. Corrections by hand (new places, wrong names, places that closed) go into
public/city/places_own.json, which is never written here: a place with the same id takes over, `"gone": true` takes it away.
"""
import glob
import json
import re
import unicodedata
import xml.etree.ElementTree as ET

import sys
sys.path.insert(0, 'scripts/panos')
import views

KINDS = {
    'supermarket': ('shop', 'supermarket'), 'corner_shop': ('shop', 'convenience'), 'bakery': ('shop', 'bakery'), 'arms': ('shop', 'weapons', 'hunting'),
    'pharmacy': ('amenity', 'pharmacy'), 'hospital': ('amenity', 'hospital'), 'police': ('amenity', 'police'), 'bank': ('amenity', 'bank'),
    'cash_machine': ('amenity', 'atm'), 'food': ('amenity', 'restaurant', 'fast_food'), 'bar': ('amenity', 'bar', 'pub', 'cafe'),
    'garage': ('shop', 'car_repair'),
}


def slug(s):
    return re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip('_')


found = {}
for path in sorted(glob.glob('data/map*.osm')):
    root = ET.parse(path).getroot()
    at = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
    for e in [*root.iter('node'), *root.iter('way')]:
        t = {k.get('k'): k.get('v') for k in e.findall('tag')}
        kind = next((k for k, (key, *values) in KINDS.items() if t.get(key) in values), None)
        if not kind or not t.get('name'):
            continue
        spots = [at[e.get('id')]] if e.tag == 'node' else [at[n.get('ref')] for n in e.findall('nd') if n.get('ref') in at]
        if not spots:
            continue
        x, z = views.utm(sum(p[0] for p in spots) / len(spots), sum(p[1] for p in spots) / len(spots))
        found[e.tag + e.get('id')] = {'id': f"{slug(t['name'])[:28]}_{e.get('id')[-4:]}", 'kind': kind, 'name': t['name'], 'x': round(float(x), 1), 'z': round(float(z), 1)}
places = sorted(found.values(), key=lambda p: (p['kind'], p['id']))
with open('public/city/places.json', 'w') as f:
    f.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in places) + '\n]\n')
print(len(places), {k: sum(p['kind'] == k for p in places) for k in KINDS})
