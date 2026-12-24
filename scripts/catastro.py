"""Year, use and storeys of every building from the Catastro (INSPIRE WFS, Direccion General del Catastro).

Writes data/catastro.json: buildings and their parts as rings in the game's metres.
"""
import json
import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET

BASE = 'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature&srsname=EPSG:25831'
W, S, E, N, STEP = 352750, 4552700, 353980, 4553680, 250


def get(kind, x, y):
    path = f'data/catastro/{kind}_{x}_{y}.xml'
    if not os.path.exists(path):
        for i in range(4):
            try:
                req = urllib.request.Request(f'{BASE}&typenames=bu:{kind}&bbox={x},{y},{x + STEP},{y + STEP}', headers={'User-Agent': 'Mozilla/5.0'})
                body = urllib.request.urlopen(req, timeout=60).read()
                break
            except OSError:
                time.sleep(3 * 2 ** i)
        else:
            print('no answer', kind, x, y)
            return None
        open(path, 'wb').write(body)
        time.sleep(0.7)
    return ET.parse(path).getroot()


def text(el, name):
    for c in el.iter():
        if c.tag.split('}')[1] == name and c.text and c.text.strip():
            return c.text.strip()
    return ''


out = {'Building': {}, 'BuildingPart': {}}
for kind in out:
    for x in range(W, E, STEP):
        for y in range(S, N, STEP):
            root = get(kind, x, y)
            for el in root.iter() if root is not None else []:
                if el.tag.split('}')[1] != kind:
                    continue
                ident = next((v for k, v in el.attrib.items() if k.endswith('}id')), '')
                ring = next((c.text for c in el.iter() if c.tag.endswith('posList')), None)
                if not ring:
                    continue
                v = [float(q) for q in ring.split()]
                year = re.search(r'\d{4}', text(el, 'beginning') or text(el, 'end'))
                out[kind][ident] = {'ring': [[round(v[i] - 353450, 2), round(4553150 - v[i + 1], 2)] for i in range(0, len(v) - 1, 2)],
                                    'year': int(year.group()) if year else 0, 'use': text(el, 'currentUse').split('_', 1)[-1],
                                    'homes': text(el, 'numberOfDwellings'), 'up': text(el, 'numberOfFloorsAboveGround')}
json.dump(out, open('data/catastro.json', 'w'))
years = sorted(b['year'] for b in out['Building'].values() if b['year'])
print('buildings', len(out['Building']), 'parts', len(out['BuildingPart']), 'with year', len(years))
