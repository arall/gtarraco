"""Map overlays in game metres. Only OSM site polygons and game crossings have known outlines."""
import json
import math
from pathlib import Path

from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, substring
from shapely.strtree import STRtree
from crossing_shapes import painted_crossings

BOUNDS = box(-1250, -950, 1250, 950)
AMENITIES = {
    'bar': 'bar', 'pub': 'bar', 'nightclub': 'bar', 'cafe': 'cafe', 'restaurant': 'restaurant',
    'fast_food': 'fastFood', 'ice_cream': 'bakery', 'pharmacy': 'pharmacy', 'bank': 'bank',
    'atm': 'atm', 'fuel': 'fuel', 'hospital': 'hospital', 'clinic': 'clinic', 'doctors': 'clinic',
    'dentist': 'dentist', 'veterinary': 'vet', 'police': 'police', 'fire_station': 'fire',
    'school': 'school', 'kindergarten': 'school', 'college': 'school', 'university': 'university',
    'post_office': 'post', 'townhall': 'government', 'courthouse': 'government',
    'library': 'culture', 'theatre': 'culture', 'cinema': 'culture', 'arts_centre': 'culture',
    'drinking_water': 'water', 'toilets': 'toilets',
}
SHOPS = {
    'clothes': 'clothes', 'shoes': 'shoes', 'supermarket': 'supermarket', 'convenience': 'foodShop',
    'butcher': 'foodShop', 'greengrocer': 'foodShop', 'seafood': 'foodShop', 'frozen_food': 'foodShop',
    'bakery': 'bakery', 'pastry': 'bakery', 'confectionery': 'bakery', 'hairdresser': 'hair',
    'beauty': 'beauty', 'cosmetics': 'beauty', 'perfumery': 'beauty', 'optician': 'optician',
    'mobile_phone': 'electronics', 'electronics': 'electronics', 'computer': 'electronics',
    'telecommunication': 'electronics', 'car_repair': 'garage', 'motorcycle_repair': 'garage',
    'books': 'books', 'stationery': 'books', 'jewelry': 'jewelry', 'tobacco': 'tobacco',
}


def business(tags):
    for field, kinds in [('amenity', AMENITIES), ('healthcare', AMENITIES),
                         ('tourism', {'hotel': 'hotel', 'hostel': 'hotel', 'museum': 'culture'}),
                         ('office', {'government': 'government', 'estate_agent': 'estate'} )]:
        if tags.get(field) in kinds:
            return kinds[tags[field]], tags[field]
    shop = tags.get('shop')
    if shop and shop not in ('vacant', 'closed', 'no', 'empty'):
        return SHOPS.get(shop, 'otherShop'), shop
    if tags.get('emergency') == 'fire_hydrant':
        return 'hydrant', 'fire_hydrant'
    return None, None


def rect(centre, direction, length, width):
    x, z = centre
    dx, dz = direction
    return Polygon([(x+dx*a*length-dz*b*width, z+dz*a*length+dx*b*width)
                    for a, b in [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]])


def polygon(geometry):
    if geometry.geom_type == 'Polygon':
        return geometry
    return max((g for g in getattr(geometry, 'geoms', []) if g.geom_type == 'Polygon'),
               key=lambda g: g.area, default=Polygon())


def outline(s, shape, method):
    area = polygon(shape.buffer(0).intersection(BOUNDS))
    if method != 'crossing':  # the first edge of a crossing sets the stripe direction
        area = polygon(set_precision(area, .01))
    if area.area < .01:
        return False
    def coords(line):
        return [[round(x, 2), round(z, 2)] for x,z in line.coords]
    s.update(ring=coords(area.exterior), shape=method)
    if area.interiors:
        s['holes'] = [coords(r) for r in area.interiors]
    if 'p' not in s:
        s['p'] = coords(area.representative_point())[0]
    return True


def axis(line, p):
    d = line.project(p)
    a, b = line.interpolate(max(0, d-2)), line.interpolate(min(line.length, d+2))
    length = a.distance(b) or 1
    return (b.x-a.x)/length, (b.y-a.y)/length


def shapes(zones, survey_mask, survey_edges, carriageway, surveys):
    city = json.loads(Path('public/city/city.json').read_text())
    street = json.loads(Path('public/city/street.json').read_text())
    houses = [polygon(Polygon([*zip(r[::2], r[1::2])]).buffer(0)) for b in city['buildings']
              if not b.get('gone') for r in [b['r'][0]] if len(r) >= 6]
    roads = [LineString(r['p']) for r in city['roads'] if len(r['p']) > 1]
    kerbs = [LineString([(x,z) for x,z,*_ in k]) for k in street['kerbs'] if len(k) > 1]
    buildings, streets, edges = map(STRtree, (houses, roads, kerbs))
    measured = STRtree(survey_edges)
    # Short frontage estimates clipped to a real footprint. Avoid filling an entire
    # block for one shop. Shared premises and upper floors may overlap in plan.
    for s in zones:
        if 'ring' in s:
            continue
        p = Point(s['p'])
        road = roads[streets.nearest(p)]
        direction = axis(road, p)
        kind = s['kind']
        if kind in ('hydrant', 'water', 'toilets', 'atm', 'emergencyDoor', 'charging', 'sidewalk', 'platform'):
            length = {'platform': 6, 'sidewalk': 5, 'charging': 4}.get(kind, 1.6)
            shape = rect(s['p'], direction, length, min(2.4, length))
            method = 'vicinity'
        elif 'type' in s:
            building = houses[buildings.nearest(p)]
            wall = building.exterior
            method, shape = 'vicinity', rect(s['p'], direction, 5, 5)
            if building.distance(p) <= 5:
                # Anchor to the nearest wall for a point just outside the premises.
                centre = nearest_points(p, building)[1]
                width = 12 if kind in ('hotel', 'supermarket', 'school', 'hospital') else 6
                cut = polygon(rect((centre.x,centre.y), axis(wall,p), width, 10).intersection(building))
                if cut.area > 4:
                    method, shape = 'frontage', cut
        else:
            surveyed = survey_mask.covers(p)
            edge = survey_edges[measured.nearest(p)] if surveyed else kerbs[edges.nearest(p)]
            length = {'stop': 12, 'coach': 15, 'loading': 10, 'taxi': 10, 'bicycle': 4,
                      'motorcycle': 7, 'dropOff': 9, 'emergency': 7}.get(kind, 5)
            method, shape = 'vicinity', rect(s['p'], direction, length, 2.2)
            if edge.distance(p) < 9:
                d = edge.project(p)
                mid = edge.interpolate(d)
                line = substring(edge, max(0,d-length/2), min(edge.length,d+length/2))
                if line.length > 2:
                    dx, dz = axis(edge, mid)
                    side = nearest_points(mid, road)[1]
                    cross = dx*(side.y-mid.y)-dz*(side.x-mid.x)
                    if kind in ('bicycle','cycleScooter'):
                        cross = -cross
                    strip = line.buffer(math.copysign(2.3, cross), single_sided=True)
                    if surveyed and kind not in ('bicycle','cycleScooter'):
                        # The old centreline may be on the wrong side of a surveyed kerb.
                        other = line.buffer(-math.copysign(2.3, cross), single_sided=True)
                        strip = max((polygon(b.intersection(carriageway)) for b in (strip,other)), key=lambda g:g.area)
                    if strip.area > 2 and strip.distance(BOUNDS) == 0:
                        method, shape = 'kerb', strip
        if not outline(s, shape, method):
            outline(s, p.buffer(1), 'vicinity')

    # These crossings span both lanes on the aerial strips. A generic
    # one-lane width was stored at the source point.
    reviewed = {(-233.75,-212.31),(-813.9,-162.13),(-1011.09,-451.89),
                (-1058.53,409.81),(-1083.63,285.54),(-157.54,88.27),
                (-163.17,-272.72),(-485.58,-249.96),(-622.61,193.4),
                (-747.67,159.26),(-799.76,145.56),(-818.15,140.75),
                (-863.09,395.74),(-899.69,447.99),(-996.48,91.34)}
    # Intersect a section normal to the street with the connected road at
    # the crossing. Avoid rays escaping through a side street or an island.
    for x,z,dx,dz,w in street['crossings']:
        source = (x,z)
        # Use the surveyed pair of dropped kerbs (casanova.dips 8–9)
        # instead of the old road centre on the opposite edge of the bend.
        if source==(945.97,120.66):
            x,z,dx,dz,w = 943.0,123.6,-.64018,-.76822,6.48
        if source==(-717.15,-370.86):
            dx,dz = .563,-.827
        if source==(-197.37,-146.6):
            # The road widens at the corner. Cut across the straight part
            # of the mouth, just inside Josepa Massanés.
            x,z = -196.98,-147.88
        centre = Point(x,z)
        norm = math.hypot(dx,dz)
        dx,dz = dx/norm,dz/norm
        s = dict(kind='crossing', source='street', p=(x,z), stripeAxis=[round(dx,5),round(dz,5)])
        if source!=(x,z):
            s['sourcePoint'] = source
        width = w
        shape = rect((x,z),(dx,dz),3.4,width)
        if survey_mask.covers(centre):
            line = LineString([(x-dz*d,z+dx*d) for d in (-20,20)])
            section = carriageway.intersection(line)
            for span in getattr(section,'geoms',[section]):
                limit = 15 if source in reviewed else min(18,2*w+2)
                if span.is_empty or span.distance(centre)>.02 or not 2.7<span.length<limit:
                    continue
                if any(measured.query(Point(p),predicate='dwithin',distance=.2).size==0 for p in (span.coords[0],span.coords[-1])):
                    continue
                strip = rect(span.centroid.coords[0],(dx,dz),3.4,span.length+3)
                part = polygon(carriageway.intersection(strip))
                if part.intersection(line).geom_type!='LineString':
                    # A nearby island can split the section even if the two
                    # pieces of asphalt join again just outside its centre.
                    strip = rect(span.centroid.coords[0],(dx,dz),3.4,span.length)
                    part = polygon(carriageway.intersection(strip))
                if not part.covers(centre) or abs(part.area/3.4-span.length)>.7:
                    continue
                shape,width = part,span.length
                s['kerbFit'] = True
                break
        if source==(-478.76,-722.33):
            # Dotted strip crossing the red cycle track beside the slip road.
            link = LineString([(-484.25,-725.25),(-476.65,-721.8)])
            shape = polygon(link.buffer(.975,cap_style='flat').intersection(carriageway))
            width = link.length
            s.update(aerial=True,survey='catalunya',stripeAxis=[round(3.45/width,5),round(-7.6/width,5)])
            s.pop('kerbFit',None)
        # At a survey seam keep the part on the unsurveyed road. Never
        # paint a nominal-width crossing onto the known pavement.
        if not s.get('kerbFit') and survey_mask.intersects(shape):
            overhang = shape.intersection(survey_mask).difference(carriageway)
            if overhang.area>.01:
                shape = polygon(set_precision(shape.difference(overhang),.01))
                assert shape.covers(centre) and shape.area>4,source
        s['stripes'] = max(3,round(width))
        outline(s,shape,'crossing')
        zones.append(s)
    # Split carriageways sometimes supply two source points for the same
    # pedestrian crossing. Keep both references and divide the shared strip
    # at the midpoint instead of painting its full width twice.
    by_point = {tuple(t['p']):t for t in zones if t['kind']=='crossing'}
    # The cycle track bends alongside the northbound slip road; its short
    # crossing ends at the pedestrian crossing, with no double paint.
    cycle = by_point[-478.76,-722.33]
    zebra = by_point[-482.01,-727.61]
    outline(cycle,Polygon(cycle['ring']).difference(Polygon(zebra['ring']).buffer(.06)),'crossing')
    # The Mallorca strip flares at the mouth of Alguer. Do not extend its
    # outer corner into the adjacent crossing.
    mallorca = by_point[-747.67,159.26]
    alguer = by_point[-750.8,150.3]
    outline(mallorca,Polygon(mallorca['ring']).difference(Polygon(alguer['ring']).buffer(.06)),'crossing')
    painted_crossings(zones,surveys,carriageway)
    # Two map nodes on the same approach at Prim and Claret are a single
    # marked crossing in the aerial view. Split across its painted width.
    for a,b in [((-128.64,-404.73),(-133.46,-399.78)), ((211.13,110.48),(214.06,106.37)),
                ((-313.93,328.88),(-316.63,332.77)), ((-644.1,-449.65),(-646.52,-454.0)),
                ((-474.64,-698.58),(-470.95,-704.65)),
                ((-1064.46,452.68),(-1055.31,455.17)),
                ((259.1,95.55),(250.42,94.61)),
                ((-711.74,-367.13),(-717.15,-370.86)),
                ((-771.06,-374.8),(-776.15,-372.78))]:
        first,second = by_point[a],by_point[b]
        whole = Polygon(second['ring'])
        total = second['stripes']
        dx,dz = second['stripeAxis']
        mid = LineString([a,b]).centroid
        if second.get('survey') in ('prim','claret'):
            mid = whole.centroid
        for item in (first,second):
            side = math.copysign(1,(a[1]-b[1])*dx-(a[0]-b[0])*dz) * (1 if item is first else -1)
            half = rect((mid.x-dz*side*10,mid.y+dx*side*10),(dx,dz),20,20)
            shape = polygon(whole.intersection(half))
            item.pop('kerbFit',None)
            count = round(total*shape.area/whole.area) if item is first else total-first['stripes']
            item.update(stripeAxis=[dx,dz],stripes=max(2,count),paired=True)
            if second.get('survey'):
                item['survey'] = second['survey']
            if second.get('aerial'):
                item['aerial'] = True
            if not shape.covers(Point(item['p'])):
                item.update(sourcePoint=item['p'],p=[round(q,2) for q in shape.centroid.coords[0]])
            outline(item,shape,'crossing')
    # At a few corners the simplified façade extends past a surveyed ramp.
    # Check the final painted geometry, including overrides from ground files.
    for item in by_point.values():
        shape = Polygon(item['ring'])
        for j in buildings.query(shape,predicate='intersects'):
            if shape.intersection(houses[j]).area>.04:
                shape = polygon(set_precision(shape.difference(houses[j]),.01))
                assert shape.covers(Point(item['p'])),item['p']
                outline(item,shape,'crossing')
    # A reservation's length is often estimated from a single pin. End the
    # strip before a pedestrian crossing; retain the original reference point.
    crossings = STRtree([Polygon(s['ring']) for s in zones if s['kind']=='crossing'])
    for s in zones:
        if s['shape']!='kerb':
            continue
        area = Polygon(s['ring'])
        for i in crossings.query(area,predicate='intersects'):
            area = area.difference(crossings.geometries[i].buffer(.18))
        if area.area and not area.equals(Polygon(s['ring'])):
            outline(s,area,'kerb')
    for post in json.loads(Path('public/city/signals.json').read_text())['posts']:
        x,z = post['p']
        s = dict(kind='signal', source='signal', p=post['p'], heads=post['k'], group=post['g'])
        if post.get('guess'):
            s['status'] = 'possible'
        points = [(x,z)] + [a['p'] for a in post.get('arms', [])]
        area = Point(x,z).buffer(.32,quad_segs=5)
        for point in points[1:]:
            area = area.union(LineString([points[0],point]).buffer(.09)).union(Point(point).buffer(.18))
        outline(s,area,'signal')
        zones.append(s)
