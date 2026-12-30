"""Build the mission address index from Tarragona Geoportal. Run from the repository root.
python3 scripts/city/addresses.py [--refresh]   (Shapely 2)
"""
import json
import re
import sys
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

from shapely import Point, Polygon, STRtree

URL = 'https://geoportal.tarragona.cat/server/rest/services/Hosted/portals/FeatureServer/0/query'
CACHE = Path('local/addresses/portals.json')
OUT = Path('public/city/addresses.json')


def query(**params):
    args = dict(where='1=1', geometry='352200,4552200,354700,4554100', inSR=25831,
                geometryType='esriGeometryEnvelope', spatialRel='esriSpatialRelIntersects', f='json', **params)
    with urllib.request.urlopen(URL+'?'+urllib.parse.urlencode(args), timeout=40) as response:
        data = json.load(response)
    if 'error' in data:
        raise ValueError(data['error'])
    return data


def fetch():
    total = query(returnCountOnly='true')['count']
    features = []
    while len(features) < total:
        page = query(outFields='idvia,etiqueta,adreca_nom,codpostal,objectid',outSR=25831,
                     orderByFields='objectid ASC',resultRecordCount=1000,resultOffset=len(features))['features']
        if not page:
            raise ValueError('Incomplete portal export')
        features.extend(page)
    if len(features)!=total or len({r['attributes']['objectid'] for r in features})!=total or not total:
        raise ValueError('Inconsistent portal snapshot')
    return features


def build(features):
    # Conservative candidate link to an existing Catastro footprint. Leave corners
    # with competing parcels unset. A point remains usable without a building.
    buildings = json.loads(Path('data/catastro.json').read_text())['Building']
    keys = sorted(buildings)
    index = STRtree([Polygon(buildings[k]['ring']).buffer(0) for k in keys])
    records = []
    for feature in features:
        a, g = feature['attributes'], feature['geometry']
        x, z = round(g['x']-353450,2), round(4553150-g['y'],2)
        # The envelope is reprojected by ArcGIS before the spatial query.
        if abs(x)>1250 or abs(z)>950:
            continue
        street = ' '.join(a['adreca_nom'].split()).rstrip(' -').replace("' ","'")
        label = ' '.join(a['etiqueta'].split())
        if street.endswith(' '+label) and not label[0].isdigit():
            street = street[:-len(label)].strip()
        elif '-' in label and street.endswith(' '+label.split('-')[-1]):
            street = street.removesuffix(' '+label.split('-')[-1])
        if not street or not label or not re.fullmatch('43[0-9]{3}',a['codpostal']):
            raise ValueError(a)
        # Stable for this street, label and point even when ArcGIS renumbers its rows.
        key = f"tgn:{a['idvia']}:{round(x*100)}:{round(z*100)}"
        rec = dict(id=key,street=street,number=label,postcode=a['codpostal'],p=[x,z])
        p = Point(x,z)
        near = sorted((index.geometries[i].distance(p),i) for i in index.query(p,predicate='dwithin',distance=2.5))
        if near and near[0][0]<=1.5 and (len(near)==1 or near[1][0]-near[0][0]>.75):
            rec['houseCandidate'] = 'c'+keys[near[0][1]].split('.')[-1][:14]
        records.append(rec)
    if len({r['id'] for r in records})!=len(records):
        raise ValueError('Duplicate portal ID')
    return sorted(records,key=lambda t:(t['street'],t['number'],t['id']))


if __name__=='__main__':
    refresh = '--refresh' in sys.argv or not CACHE.exists()
    features = fetch() if refresh else json.loads(CACHE.read_text())
    records = build(features)
    if refresh:
        CACHE.parent.mkdir(parents=True,exist_ok=True)
        CACHE.write_text(json.dumps(features,ensure_ascii=False))
    OUT.write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in records)+'\n]\n')
    print(len(records),'portals,',len({t['street'] for t in records}),'street names,',sum('houseCandidate' in t for t in records),'candidate parcel links')
    print('Postcodes:',dict(sorted(Counter(t['postcode'] for t in records).items())))
