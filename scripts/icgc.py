"""Lists the public ICGC "3D Carrers" panoramas of the area and downloads the ones the facades need.

CC BY-NC-ND 4.0, (c) ICGC: for private use only. Everything stays in local/, which is never built nor committed.
"""
import json
import math
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = 'https://visors.icgc.cat/apps/giscube-admin/plugins/mstreets/'
SOUTH, WEST, NORTH, EAST = 41.1100, 1.2395, 41.1245, 1.2665
CAMPAIGN, FOLDER = 560, 'Tarragona_251010'


def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=90) as r:
                return r.read()
        except OSError:
            if i == tries - 1:
                raise
            time.sleep(2 * 2 ** i)


def listing():
    path = 'local/panos.json'
    if os.path.exists(path):
        return json.load(open(path))
    radius, found = 100, {}
    dlat = radius * 1.35 / 111050
    dlon = radius * 1.35 / 83900
    spots = [(SOUTH + dlat * i, WEST + dlon * j) for i in range(math.ceil((NORTH - SOUTH) / dlat) + 1)
             for j in range(math.ceil((EAST - WEST) / dlon) + 1)]

    def ask(p):
        return json.loads(get(f'{BASE}api/search?p={p[0]:.6f},{p[1]:.6f}&r={radius}'))['poi']['features']

    with ThreadPoolExecutor(3) as pool:
        for some in pool.map(ask, spots):
            for f in some:
                q = f['properties']
                if q['campaign'] == CAMPAIGN and q['type'] == 'PANO' and q['has_mini']:
                    lon, lat = f['geometry']['coordinates']
                    found[f['id']] = {'lat': lat, 'lon': lon, 'alt': q['altitude'], 'file': q['filename'],
                                      'folder': q['folder'], 'turn': [q['pan'], q['pitch'], q['roll']]}
    json.dump(found, open(path, 'w'))
    return found


def download(panos):
    def one(p):
        path = 'local/panos/' + p['file']
        if not os.path.exists(path):
            data = get(f"{BASE}files/{FOLDER}/{p['folder']}/{p['file'].replace('.jpg', '_@.jpg')}")
            open(path + '.part', 'wb').write(data)
            os.rename(path + '.part', path)
    with ThreadPoolExecutor(4) as pool:
        for i, _ in enumerate(pool.map(one, panos), 1):
            if i % 250 == 0:
                print('panoramas', i, '/', len(panos), flush=True)
