"""Lists the shops, bars and the like of OpenStreetMap: name, trade and place in the game's metres."""
import glob
import json
import xml.etree.ElementTree as ET

import sys
sys.path.insert(0, 'scripts/panos')
import views

FOOD = {'bar', 'pub', 'cafe', 'restaurant', 'fast_food', 'ice_cream'}
OTHER = {'pharmacy', 'bank', 'clinic', 'dentist', 'post_office', 'theatre', 'cinema', 'library'}
found = {}
for path in sorted(glob.glob('data/map*.osm')):
    for n in ET.parse(path).getroot().iter('node'):
        t = {k.get('k'): k.get('v') for k in n.findall('tag')}
        kind = t.get('amenity') if t.get('amenity') in FOOD | OTHER else t.get('shop')
        if kind and kind != 'vacant' and t.get('name'):
            x, z = views.utm(float(n.get('lat')), float(n.get('lon')))
            found[n.get('id')] = [round(float(x), 1), round(float(z), 1), t['name'][:26], 'food' if kind in FOOD else 'shop']
json.dump(list(found.values()), open('public/city/shops.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('shops', len(found))
