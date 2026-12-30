"""Validate the parking inventory. Optional argument: output path for the per-road review."""
import csv
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, box
from shapely.ops import substring


def read(path):
    return json.loads(Path(path).read_text())


def street(name):
    return {'Carrer de Jaume I': 'Carrer Jaume I', 'Carrer de Pere Martell': 'Carrer Pere Martell'}.get(name, name)


city = read('public/city/city.json')
review = read('scripts/street/parking_review.json')
zones = read('public/city/curb_zones.json')
rejected = read('public/city/curb_plan.json')['conflicts']
network = json.dumps([city['roads'],city['streets']],sort_keys=True,separators=(',',':')).encode()
assert hashlib.sha256(network).hexdigest() == review['network'], 'Road network changed: repeat the visual review'
extent = box(-1250,-950,1250,950)
names = {str(t['p']):street(t['n']) for t in city['streets']}
lines = [LineString(r['p']).intersection(extent) for r in city['roads']]
assert [i for i,l in enumerate(lines) if not l.length] == review['outside']
assert [i for i,r in enumerate(city['roads']) if r['k'].startswith('motorway') and lines[i].length] == review['motorway']
sheet = {i:n for n,(a,b) in enumerate(review['sheets']) for i in range(a,b+1)}
assert set(sheet) == set(range(len(lines)))
roads = defaultdict(list)
for i,l in enumerate(lines):
    if l.length and i not in review['motorway']:
        roads[names.get(str(city['roads'][i]['p']),'')].append(i)

cars = [t for t in zones if t['kind']=='car']
by_road = defaultdict(Counter)
for t in cars + rejected:
    assert t['colour'] in {'blue','green','white','orange'} and t['evidence']!='unverified', t
    p = Point(t['p'])
    if t.get('run') in ('143:0','143:1'):
        i = 568  # The service aisle at Mallorca 21 has no street name in the network.
        assert t['name']=='Carrer Mallorca' and lines[i].distance(p)<8 and t['evidence']=='ovp2026'
    else:
        i = min(roads[street(t['name'])],key=lambda j:lines[j].distance(p))
    assert lines[i].distance(p)<18, (i,t)
    by_road[i][t.get('reason',t['colour'])] += 1
by_run = defaultdict(list)
for t in cars + rejected:
    if 'run' in t:
        by_run[t['run']].append(t)
by_id = {t['id']:t for t in zones}
run_records = []
for row,(name,path,runs) in enumerate(read('scripts/street/parking_rows.json')):
    line = LineString(path)
    for j,(offset,a,b,*angle) in enumerate(runs):
        key = f'{row}:{j}'
        assert 0<=a<b<=line.length, (key,name)
        span = substring(line,a,b).offset_curve(offset)
        items = by_run.get(key,[])
        for t in items:
            assert t['name']==name and span.distance(Point(t['p']))<3, (key,t)
        counts = Counter(t.get('reason','fit') for t in items)
        result = ('mixed' if counts['fit']<len(items) else 'fitted') if counts['fit'] else 'conflict'
        link = review['runLinks'].get(key,{})
        if not items:
            if 'sameAs' in link:
                matches = by_run[link['sameAs']]
                assert any(t['name']==name and span.distance(Point(t['p']))<2.6 for t in matches), key
                result = 'shared'
            elif 'reservation' in link:
                reserved = by_id[link['reservation']]
                assert reserved['kind']!='car' and Polygon(reserved['ring']).intersects(span), key
                result = 'reserved'
            else:
                raise ValueError(f'No geometry or reviewed reservation for {key} {name} {a}–{b}')
        midpoint = span.interpolate(.5,normalized=True)
        target = min(items,key=lambda t:('reason' not in t,midpoint.distance(Point(t['p']))),default=None)
        x,z = target['p'] if target else (midpoint.x,midpoint.y)
        url = f'/playground/zones.html?conflicts&provisional&point={x:.2f},{z:.2f}'
        colours = sorted({t['colour'] for t in items})
        evidence = sorted({t['evidence'] for t in items})
        run_records.append([key,name,a,b,offset,result,counts['fit'],counts['lane'],counts['kerb'],counts['building'],link.get('note',''),
                            ' '.join(colours),' '.join(evidence),url])
assert set(by_run).issubset({r[0] for r in run_records})
print('Individual parking runs:',len(run_records),dict(Counter(r[5] for r in run_records)))
for key in ['17:2','17:3','45:2','48:0','66:1','72:3','95:1','104:0']:
    record = next(r for r in run_records if r[0]==key)
    print(key,record[1],record[5], 'accepted:',record[6], 'excluded:',sum(record[7:10]))

protected = {'stop','loading','accessible','taxi','motorcycle','dropOff','municipal','private','bicycle',
             'cycleScooter','emergency','coach','charging','platform','crossing'}
polys = [Polygon(s['ring'],s.get('holes')) for s in cars]
tree = STRtree(polys)
for t in zones:
    if t['kind']=='signal':
        assert not tree.query(Point(t['p']),predicate='dwithin',distance=.25).size, t['id']
for t in zones + rejected:
    area = Polygon(t['ring'],t.get('holes'))
    assert area.is_valid and extent.covers(area) and area.area>0, t
    if t.get('kind') in protected or 'reason' in t:
        assert all(area.intersection(polys[i]).area<=.05 for i in tree.query(area)), t
for i,j in zip(*tree.query(polys,predicate='intersects')):
    if i<j:
        assert polys[i].intersection(polys[j]).area<=.05, (cars[i],cars[j])
proposals = [Polygon(t['ring']) for t in rejected]
for i,j in zip(*STRtree(proposals).query(proposals,predicate='intersects')):
    if i<j:
        assert proposals[i].intersection(proposals[j]).area<=.05, (rejected[i],rejected[j])
for lane in read('public/cars/roads.json')['lanes']:
    assert not tree.query(LineString(lane['p']),predicate='dwithin', distance=1.05).size, lane['p'][0]
for b in city['buildings']:
    if b.get('gone') or len(b['r'][0])<6:
        continue
    r = b['r'][0]
    house = Polygon(list(zip(r[::2],r[1::2]))).buffer(0)
    assert all(house.intersection(polys[i]).area<=.05 for i in tree.query(house)), b['id']

records = []
for i,line in enumerate(lines):
    if not line.length:
        continue
    road = city['roads'][i]
    name = names.get(str(road['p']),'')
    counts = by_road[i]
    if i in review['motorway']:
        result = 'motorway'
    elif any(counts[col] for col in ('green','blue','white','orange')):
        result = 'bays'
    elif counts:
        result = 'conflicts only'
    elif not name and road['k']=='service':
        result = 'access or aisle'
    else:
        result = 'no general bay recorded'
    records.append([i,name,round(line.length,1),sheet[i],result,*(counts[k] for k in ('white','green','blue','orange','lane','kerb','building')),review['notes'].get(str(i),'')])
if len(sys.argv)>1:
    with Path(sys.argv[1]).with_suffix('.runs.csv').open('w',newline='') as file:
        writer = csv.writer(file)
        writer.writerow(['run','name','start','end','offset','result','fit','lane','kerb','building','notes','colours','evidence','map'])
        writer.writerows(run_records)
    with open(sys.argv[1],'w',newline='') as file:
        writer = csv.writer(file)
        writer.writerow(['road','name','metres','sheet','result','white','green','blue','orange','lane conflict','kerb conflict','building conflict','notes'])
        writer.writerows(records)
print(f'{len(records)} in-bounds road segments: {len(records)-len(review["motorway"])} aerial strips reviewed, {len(review["motorway"])} motorway sections excluded')
print('Road results:',dict(Counter(row[4] for row in records)))
print(f'{len(cars)} car positions on {len(set(street(t["name"]) for t in cars))} streets:',dict(Counter(t['colour'] for t in cars)))
print('Colour evidence:',dict(Counter(t['evidence'] for t in cars)))
print('Excluded candidate positions:',dict(Counter(t['reason'] for t in rejected)))
print('PASS: valid polygons, no bay/reservation overlaps above 0.05 m², lane centrelines clear by 1.05 m')
