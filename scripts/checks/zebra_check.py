"""Check both kerbs at fitted crossings. Optional CSV lists every crossing and signal for review."""
import csv
import json
import math
import sys
from collections import Counter
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, prepare, unary_union


def read(name):
    return json.loads(Path(f'public/city/{name}.json').read_text())


zones,plan = read('curb_zones'),read('curb_plan')
road,mask = [unary_union([Polygon(t[0],t[1:]).buffer(0) for t in plan[key]]) for key in ('road','mask')]
prepare(road)
prepare(mask)
kerbs = STRtree([LineString(e) for e in plan['edges']])
crossings = [t for t in zones if t['kind']=='crossing']
posts = [t for t in zones if t['kind']=='signal']
assert sorted(t['p'] for t in posts)==sorted(t['p'] for t in read('signals')['posts'])
assert sorted(t.get('sourcePoint',t['p']) for t in crossings if t['source']=='street')==sorted(t[:2] for t in read('street')['crossings'])
index = STRtree([Polygon(t['ring']) for t in crossings])
for b in read('city')['buildings']:
    if b.get('gone') or len(b['r'][0])<6:
        continue
    r = b['r'][0]
    house = Polygon(list(zip(r[::2],r[1::2]))).buffer(0)
    for i in index.query(house):
        assert house.intersection(index.geometries[i]).area<=.05,(b['id'],crossings[i]['id'])
overhang = [area.intersection(mask).difference(road).area if mask.intersects(area) else 0 for area in index.geometries]
for t,area in zip(crossings,overhang):
    assert area<=.05,(t['id'],area)
    p = Point(t['p'])
    assert Polygon(t['ring']).covers(p),t['id']
    assert not mask.covers(p) or road.covers(p),t['id']
    if t.get('survey'):
        assert Polygon(t['ring']).difference(road).area<=.05,t['id']
    if 'dip' in t:
        dips = read('ground/'+t['survey'])['dips']
        ends = [d[:2] for d in dips[t['dip']:t['dip']+2]]
        assert LineString(ends).centroid.distance(Point(t['p']))<.01,t['id']
assert sum(t.get('survey') in ('mar','carros') for t in crossings)==20
assert sum(t['stripes'] for t in crossings if t.get('survey')=='antoni' and t.get('paired'))==15
assert sum(t['stripes'] for t in crossings if t.get('survey')=='antoni' and not t.get('paired'))==6
assert sum(Point(t['p']).distance(Point(-62,-332))<20 for t in crossings)==4
for group,count in [(0,6),(25,8),(30,10)]:
    group_posts = [Point(t['p']) for t in posts if t['group']==group]
    # The far side of the southern frontage road at Roma is outside the survey.
    assert sum(mask.covers(p) for p in group_posts)==count,group
    assert all(not road.covers(p) for p in group_posts),group
for i,j in zip(*index.query(index.geometries,predicate='intersects')):
    if i<j:
        assert index.geometries[i].intersection(index.geometries[j]).area<.2,(crossings[i]['id'],crossings[j]['id'])
junction = Point(-368.7,-195.3)
here = Counter()
rows = []
for t in zones:
    if t['kind'] in ('loading','accessible','motorcycle','taxi','stop','private','bicycle','car'):
        area = Polygon(t['ring'])
        assert all(area.intersection(index.geometries[j]).area<=.05 for j in index.query(area)),t['id']
        if t['kind']=='car':
            assert area.distance(junction)>19,t['id']
        continue
    if t['kind'] not in ('crossing','signal'):
        continue
    p = Point(t['p'])
    inside = junction.distance(p)<22
    if inside:
        here[t['kind']] += 1
    if t['kind']=='signal':
        result = 'unsurveyed' if not mask.covers(p) else 'check road' if road.covers(p) else 'pavement'
        if inside:
            assert result=='pavement' and road.distance(p)>.32,t['id']
    elif t.get('kerbFit'):
        result = 'fitted'
        area = Polygon(t['ring'])
        assert area.is_valid and area.difference(road).area<.05,t['id']
        dx,dz = t['stripeAxis']
        assert abs(math.hypot(dx,dz)-1)<.0001
        axis = LineString([(p.x-dz*d,p.y+dx*d) for d in (-20,20)])
        width = area.intersection(axis)
        assert width.geom_type=='LineString' and width.length>2.6,t['id']
        for end in (width.coords[0],width.coords[-1]):
            assert kerbs.query(Point(end),predicate='dwithin',distance=.22).size,t['id']
    elif t.get('paired'):
        result = 'split crossing'
    elif t.get('aerial'):
        result = 'aerial estimate'
    else:
        result = 'survey' if t['source']=='survey' or t.get('survey') else 'unsurveyed' if not mask.covers(p) else 'check width' if road.covers(p) else 'check location'
        assert not inside,t['id']
    rows.append([t['id'],t['kind'],result,f'/playground/zones.html?point={p.x},{p.y}',
                 t.get('survey',''),'aerial' if t.get('aerial') else '',*t.get('sourcePoint',['',''])])
assert here=={'crossing':4,'signal':8},here
if len(sys.argv)>1:
    with open(sys.argv[1],'w',newline='') as file:
        writer = csv.writer(file)
        writer.writerow(['id','type','result','map','survey','estimate','original x','original z'])
        writer.writerows(rows)
for kind in ('crossing','signal'):
    print(kind,dict(Counter(r[2] for r in rows if r[1]==kind)))
print('Crossing centres off surveyed asphalt:',sum(mask.covers(Point(t['p'])) and not road.covers(Point(t['p'])) for t in crossings))
print('Widths still unadjusted within survey:',sum(r[2]=='check width' for r in rows),
      'aerial estimates including split crossings:',sum(r[5]=='aerial' for r in rows))
print(f'{len(crossings)} crossing outlines: max overlap with surveyed pavement {max(overhang):.3f} m²')
print('PASS: 20 surveyed crossings around Lleó, 4 at Catalunya × Reina Maria Cristina, 24 surveyed posts clear at three junctions')
print('PASS: Rovira × Figueres: 4 kerb-to-kerb crossings, 8 posts on pavement, no car bays in junction')
