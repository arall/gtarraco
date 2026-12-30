"""Build the reference layer of mapa.html. Run from the root: python3 scripts/street/curb_zones.py
Cache the two council CSVs in local/curb_zones. See docs/curb_zones.md for refresh and limitations.
"""
import csv
import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from shapely.geometry import Polygon
from zone_shapes import business, outline, shapes
from curb_survey import add_bays, load_plan
from parking_colours import parking

sys.path.insert(0, 'scripts/panos')
from views import utm

CACHE = Path('local/curb_zones')
OUT = Path('public/city/curb_zones.json')
RESERVES = {
    'Càrrega/descàrrega': 'loading', 'Motocicletes': 'motorcycle',
    'Exclusives Discapacitats': 'accessible', 'Parada de Taxi': 'taxi',
    'Exclusives Serveis Municipals': 'municipal', "Exclusives d'ús particular": 'private',
    'Bicis/Patinets': 'cycleScooter',
}
SIGNS = {
    'sign_p_bus': 'coach', 'sign_t_emergency': 'emergency', 'sign_kiss': 'dropOff',
    'sign_taxi': 'taxi', 'sign_p_load': 'loading', 'sign_nopark_load': 'loading',
    'sign_p_wheel': 'accessible', 'sign_nopark_wheel': 'accessible',
    'sign_p_motos': 'motorcycle', 'sign_p_motos_online': 'motorcycle', 'sign_p_bike': 'bicycle',
    'sign_p_reserved': 'municipal',
}


def rows(number):
    file = CACHE / f'{number}.csv'
    if not file.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen('https://opendatafiles.tarragona.cat/' + file.name, timeout=45) as response:
            file.write_bytes(response.read())
    with file.open(encoding='utf-8-sig', newline='') as f:
        yield from csv.DictReader(f)


def point(lat, lon):
    if not lat or not lon:
        return None
    x, z = utm(float(lat), float(lon))
    if abs(x) <= 1250 and abs(z) <= 950:
        return round(float(x), 2), round(float(z), 2)


def council():
    # Addresses and counts can cover several blocks. A repeated pin of the same kind
    # is one location; never sum capacities or discard another use at the same address.
    pins = {}
    for r in rows('03306'):
        p = point(r['mapa_location_lat'], r['mapa_location_lng'])
        if not p or not r['tipus']:
            continue
        kind = RESERVES[r['tipus']]
        item = pins.setdefault((kind, p), dict(kind=kind, source='council', p=p))
        if kind == 'cycleScooter':
            item['status'] = 'historical'
        if r['places']:
            count = int(r['places'])
            if item.setdefault('reportedPlaces', count) != count:
                item['reportedPlaces'] = None
    yield from pins.values()

    stops = set()
    for r in rows('02601'):
        p = point(r['LATITUD'], r['LONGITUD'])
        if p:
            code = r['CODI'].removesuffix(',0').removeprefix('FCd')
            stops.add(code)
            yield dict(kind='stop', source='emt', p=p, ref=code, name=r['NOM'].replace('Aqí¼educte', 'Aqüeducte'))
    # The cemetery spur on mou.cat's line 21 map is missing from this release of 02601.
    if '25913' not in stops:
        yield dict(kind='stop', source='mou', p=point(41.12465, 1.25544), ref='25913', name='Dissuasiu cementiri')


def osm(stops):
    # Keep numbered intercity bays separate from city stops. Only add reviewed gaps
    # in the EMT export: many unnamed or unnumbered platforms duplicate its stops.
    extra = {'9359614996', '9663650591', '10734689146', '10729429317', '12053893977'}
    nodes, areas, pins, ways = {}, {}, {}, {}
    for file in sorted(Path('data').glob('map*.osm')):
        for e in ET.parse(file).getroot():
            key = e.get('id')
            if e.tag == 'node':
                nodes[key] = e.get('lat'), e.get('lon')
            if e.tag == 'way':
                ways[key] = [n.get('ref') for n in e.findall('nd')]
            if e.find('tag') is None:
                continue
            t = {a.get('k'): a.get('v') for a in e.findall('tag')}
            amenity = t.get('amenity')
            category, trade = business(t)
            if category:
                item = dict(kind=category, source='osm', osm=e.tag+'/'+key, type=trade)
                if t.get('name'):
                    item['name'] = t['name']
                if e.tag == 'node':
                    item['p'] = point(*nodes[key])
                    if item['p']:
                        pins[key] = item
                elif e.tag == 'way':
                    areas[item['osm']] = (item, [key])
                elif e.tag == 'relation' and t.get('type') == 'multipolygon':
                    rings = [m.get('ref') for role in ('outer','inner') for m in e.findall('member') if m.get('role') == role]
                    areas[item['osm']] = (item, rings)
                continue
            if e.tag == 'way' and amenity == 'parking' and t.get('parking') in ('lane', 'street_side'):
                areas['way/'+key] = (dict(kind='parking', source='osm', osm='way/'+key), [key])
            if e.tag != 'node':
                continue
            ref = t.get('ref', '')
            if amenity == 'charging_station' and t.get('access') != 'private':
                kind = 'charging'
            elif t.get('emergency') == 'emergency_ward_entrance':
                kind = 'emergencyDoor'
            elif t.get('highway') == 'bus_stop' and ref.isdigit() and 1 <= int(ref) <= 20 and 'name' not in t:
                kind = 'platform'
            elif t.get('highway') == 'bus_stop' and (key in extra or t.get('name', '').startswith('Battestini ')) and ref not in stops:
                kind = 'stop'
            else:
                continue
            p = point(*nodes[key])
            if p:
                item = pins[key] = dict(kind=kind, source='osm', p=p, osm='node/' + key)
                if ref:
                    item['ref'] = ref
                if 'name' in t:
                    item['name'] = t['name']
    yield from pins.values()
    for item, refs in areas.values():
        if not refs or any(r not in ways or len(ways[r]) < 4 or ways[r][0] != ways[r][-1] for r in refs):
            continue
        rings = [[utm(*map(float, nodes[n])) for n in ways[r]] for r in refs]
        if outline(item, Polygon(rings[0], rings[1:]), 'site'):
            yield item


def survey():
    # Tarragona Geoportal, Equipaments 3040536, Mossos public service desk.
    yield dict(kind='police', source='geoportal', type='police', ref='3040536',
               name="Mossos d'Esquadra · Oficina d'Atenció Ciutadana", p=(-1213.81,-844.8))
    for _, x, z, _, sheet, *_ in json.loads(Path('public/city/signs.json').read_text()):
        if sheet in SIGNS:
            yield dict(kind=SIGNS[sheet], source='sign', p=(x, z), sign=sheet)
    # ICGC orto-local, 5 cm. Approximate positions on the pedestrian side of
    # the kerb. The roofs of the vans may overhang it; wheels are not visible.
    yield dict(kind='sidewalk', source='ortho', p=(-1028, 515), status='possible',
               note='Possible overhang of vans by the trees on Vidal i Barraquer.')
    yield dict(kind='sidewalk', source='ortho', p=(-1107, 575), status='possible',
               note='One vehicle on the paved apron by the sports hall; access rights unknown.')


def main():
    zones = list(council())
    zones.extend(osm({s['ref'] for s in zones if s['kind'] == 'stop'}))
    zones.extend(survey())
    surveys, road, mask, edges, plan = load_plan()
    shapes(zones, mask, edges, road, surveys)
    add_bays(zones, surveys, road)
    parking(zones, road, mask, edges, plan)
    for s in zones:
        key = s.get('osm') or s.get('ref') or ':'.join(map(str, s['p']))
        s['id'] = f"{s['source']}:{s['kind']}:{key}"
    if len({s['id'] for s in zones}) != len(zones):
        raise ValueError('Duplicate location: check sources before updating the map')
    zones.sort(key=lambda s: s['id'])
    OUT.with_name('curb_plan.json').write_text(json.dumps(plan, separators=(',', ':')) + '\n')
    OUT.write_text('[\n' + ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in zones) + '\n]\n')
    print(len(zones), 'references:', Counter((s['kind'], s['source']) for s in zones))


if __name__ == '__main__':
    main()
