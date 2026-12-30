"""Street-level rules from the annex to resolution 4646 (2025), with later EMT changes.
Apply only to independently located parking. Mixed streets stay unknown unless a section is known.
"""
from collections import Counter
from pathlib import Path
import json
import math

from shapely import LineString, Point, Polygon, STRtree, prepare
from shapely.ops import substring
from zone_shapes import BOUNDS, axis, outline, rect

RULES = {
    'blue': {
        'Carrer Sant Francesc', "Carrer d'August", 'Carrer Unió', 'Carrer Assalt', 'Carrer López Peláez',
        'Avinguda de Roma', "Avinguda d'Estanislau Figueres", 'Carrer del Gasòmetre', 'Carrer de Soler',
        'Avinguda Prat de la Riba', "Avinguda del Principat d'Andorra", 'Carrer Higini Anglès',
        'Carrer Pau Casals', "Carrer d'Ixart", 'Carrer de Fortuny', 'Carrer de Sevilla', 'Carrer del Cardenal Cervantes',
        'Passeig Sant Antoni', 'Rambla Francesc Macià', 'Rambla Lluis Companys', 'Rambla Nova',
    },
    'green': {
        'Carrer Mossèn Salvador Ritort i Faus', 'Carrer Mar', 'Avinguda Marquès de Montoliu', 'Carrer Joana Jugan',
        'Carrer del Monestir de Poblet', 'Carrer Frai Antoni Cardona i Grau', 'Carrer Hernández Sanahuja',
        "Carrer d'Alfred Opisso", "Carrer d'Antoni Agustín", 'Carrer dels Escipions', 'Carrer Cronista Sessé',
        'Avinguda de Joan Antoni i Guàrdias', 'Baixada de la Beneficència', 'Carrer Apodaca', 'Carrer Assemblea de Catalunya',
        'Carrer Baró de les IV Torres', 'Carrer Cartagena', 'Carrer Castaños', 'Carrer Castellarnau', 'Carrer Doctor Zamenhof',
        'Carrer Eivissa', "Carrer Enric d'Osso", 'Carrer Felip Pedrell', 'Carrer Ferrer i Duran', 'Carrer Francesc Bastos',
        'Carrer General Contreras', 'Carrer Josep Floresví Garreta', 'Carrer Lleó', 'Carrer Manuel de Falla',
        'Carrer Marquès de Guad-El-Jelú', 'Carrer Misericòrdia', 'Carrer Nou de Sant Pau', 'Carrer Nou de Santa Tecla',
        'Carrer Pin i Soler', 'Carrer Rebolledo', 'Carrer Reial', 'Carrer Robert Gerhard', "Carrer Robert d'Aguiló",
        'Carrer Sant Antoni Maria Claret', 'Carrer Sant Magí', 'Carrer Sant Miquel', 'Carrer Santa Joaquima de Vedruna',
        'Carrer Smith', 'Carrer Torres Jordi', 'Carrer Vapor', "Carrer d'Huyà", "Carrer d'en Ribes", 'Carrer de Frederic Mompou',
        'Carrer de Josep Roig i Bergadà', 'Carrer de Macià Maliol i Bosch', 'Carrer de Sant Auguri', 'Carrer de Sant Joan',
        'Carrer de Sant Pau', 'Carrer de Saragossa', "Carrer de l'Escultor Verderol", 'Carrer de les Coques',
        'Carrer del Comerç', 'Carrer del Taquígraf Martí', 'Josep Català i Rufà', 'Josep Maria Malato Músic',
        'Carrer Santiyán', 'Carrer Barcelona', 'Carrer Marti Ardenya', 'Carrer Arquitecte Rovira',
        'Carrer President Josep Irla', 'Carrer Enginyer Cabestany', 'Carrer Arcades', 'Carrer de Sant Eulogi',
        'Carrer del Pintor Ignasi Mallol', 'Plaça del General Domènec Batet i Mestres', 'Passatge de Xavier Montsalvatge',
        'Pla de Palau', "Plaça d'Orleans", 'Plaça dels Carros', 'Carrer de la Guitarra',
    },
    'orange': {'Avinguda de Wolfgang Amadeus Mozart', "Camí de l'Ermita de la Salut", 'Camí del Cementiri',
               "Carrer d'Antonio Vivaldi", "Carrer d'Enric Granados", 'Carrer de Giuseppe Verdi', 'Carrer de Ludwig Van Beethoven'},
}


def colour(s):
    name, (x,z) = s['name'], s['p']
    if name == 'Plaça Generalitat':
        # White stall boundaries in the forecourt. The blue zone on Francesc
        # Macià is on the other side of the garden. No tariff inferred here.
        return 'white', 'whitePaint'
    # The street once called Pau del Protectorat is labelled Pau in city.json.
    if name == 'Carrer de la Pau':
        return 'green', 'decree'
    # The council plan shows the breaks on streets listed in two tariff groups.
    # Keep its date visible: this is historical evidence for the section split.
    if name == 'Carrer Mallorca':
        # OVP 2026000000001467: the side aisle at no. 21 opposite Alguer 1.
        if s.get('run') in ('143:0','143:1'):
            return 'blue','ovp2026'
        if math.hypot(x+937.99,z-116.77)<14:
            return 'green','ovp2025'
        return ('green' if x < -807.6 else 'blue'), 'plan2021'
    if name == 'Carrer Caputxins':
        return ('blue' if x < -536.4 else 'green'), 'plan2021'
    if name in ('Carrer Pere Martell', 'Carrer de Pere Martell'):
        if math.hypot(x+777.85,z+205.31)<20:
            return 'blue','ovp2025'
        return ('blue' if z < 230 else 'green'), 'plan2021'
    if name in ('Carrer Jaume I','Carrer de Jaume I'):
        if s['shape']=='band':
            return 'blue', 'paint'
        return ('blue' if z < 255 else 'green'), 'plan2021'
    if name in ("Carrer l'Alguer",'Carrer Cardenal Vidal i Barraquer') and z < 160:
        return 'green', 'plan2021'
    if name in ("Carrer d'Ernest Lluch",'Carrer del Bisbe Antoni Deig') or (name == 'Via Augusta' and x > 930):
        return 'white', 'arrabassada'
    if name == 'Carrer de Johann Sebastian Bach':
        # The Enric Granados junction is at (773.9, -409.6). Both sides to Torroja are green.
        return ('green', 'bach2019') if x < 773.9 else ('orange', 'decree')
    if name == 'Avinguda República Argentina' and 'evenSide' in s:
        # The separate carriageways run in opposite directions. The north-west row
        # faces even numbers in Francolí, the south-east row faces odd numbers in sector 1.
        return ('green' if s['evenSide'] else 'blue'), 'decree'
    if name == 'Camí de la Cuixa' and x < 681:
        return 'green', 'decree'
    if name == 'Carrer Joan Fuster i Ortells':
        return 'white', 'council2013'
    if name in ('Carrer de Florenci Vives','Carrer dels Castellers de Tarragona'):
        return 'green', 'emt2026'
    if name == 'Passeig de Torroja' and 161 < x < 282:
        return 'orange', 'emt2025'
    if name == 'Carrer de la Reina Maria Cristina':
        return ('blue' if x < -62 else 'green'), 'decree'
    if name == 'Carrer Rovira i Virgili' and z > -681:
        return 'blue', 'decree'
    if name == 'Via Augusta' and x < 860:
        return ('blue' if x < 539 else 'green'), 'decree'
    if name == 'Avinguda de Catalunya':
        # The fitted row is on the even-numbered side; the opposite carriageway is a separate way.
        if x > -62 or (s.get('oddSide') and x < -236):
            return 'green', 'decree'
        if not s.get('oddSide'):
            return 'blue', 'decree'
    if name == 'Carrer Cardenal Vidal i Barraquer' and z > 25:
        return 'green', 'decree'
    for key, names in RULES.items():
        if name in names:
            return key, 'decree'
    return 'unknown', 'unverified'


def fitted(city):
    streets = city['streets']
    index = STRtree([LineString(s['p']) for s in streets])
    for x,z,yaw,*_ in json.loads(Path('public/cars/parking.json').read_text()):
        name = streets[index.nearest(Point(x,z))]['n']
        if name == 'Carrer de Johann Sebastian Bach':
            # The fitted game row wanders across the middle of the surveyed street.
            continue
        if name == 'Carrer Pere Martell' and 305 < z < 443:
            # These older car poses run through a bus lane and two stops.
            continue
        if name=='Avinguda de Catalunya' and -58<x<-27 and -326<z<-294:
            # The old diagonal poses sit in the through lane and the dotted
            # crossing at Reina Maria Cristina. The row follows the south kerb.
            continue
        s = dict(kind='car', source='game', name=name, p=[x,z], yaw=yaw)
        if outline(s, rect(s['p'], (math.sin(yaw),math.cos(yaw)), 4.4, 1.8), 'car'):
            yield s


def reviewed_reservations(zones, city):
    # Distances in metres on the OSM axes. Lengths from the council's Geoportal
    # and visible paint; the ends and offsets are approximate. Preserve pin positions.
    def strip(index, start, end, offset, width):
        line = LineString(city['roads'][index]['p'])
        return substring(line,start,end).offset_curve(offset).buffer(width/2,cap_style='flat')

    # GEO_03304 gives 21 m in angled bays and 28 m opposite the former cycle lane.
    for pos,args in [((-625.03,327.07),(84,88,109,3.2,4.1)),
                     ((-860.36,61.11),(621,14,42,-3.6,2)),
                     ((-524.42,161.08),(72,14,79,2.2,2)),
                      ((-501.86,-76.84),(208,30,69,3.25,2)),
                      ((-560.97,1.7),(38,17,101,-2.3,2))]:
        item = next((s for s in zones if s['kind']=='loading' and tuple(s['p'])==pos),None)
        if item:
            item['reportedMetres'] = args[2]-args[1]
            outline(item,strip(*args),'reserve')
    for a,b in [(44,67),(71,89)]:
        item = dict(kind='motorcycle',source='ortho',name="Via de l'Imperi Romà",
                    note='Motorcycle outlines visible beside the pavement. Endpoints estimated.')
        if outline(item,strip(93,a,b,2.1,1.9),'row'):
            zones.append(item)
    # MOTOS is painted before two zebras on Lleó: at s=-309 in mar_ground.py
    # and, only on the aerial strip, on the block next to Carros.
    for start,end,source in [(45,51,'ortho'),(268,274,'survey')]:
        item = dict(kind='motorcycle',source=source,name='Carrer Lleó',
                    note='MOTOS painted on the road. Limits estimated up to the zebra.')
        if outline(item,strip(51,start,end,-1.5,1.65),'row'):
            zones.append(item)
    # Both entries lack coordinates in the municipal export. Project the
    # Geoportal address points onto the odd side and respect the kerb insets.
    for number,start,length in [(9,50,14),(25,201,21)]:
        item = dict(kind='loading',source='geoportal',name=f'Avinguda de Catalunya, {number}',
                    reportedMetres=length, note='Length from GEO_03304. Ends estimated from door and inset.')
        if outline(item,strip(173,start,start+length,4.45,2),'reserve'):
            zones.append(item)
    # The hedge separates the paved forecourt from the street on Torroja.
    item = dict(kind='parking',source='ortho', name='Passeig de Torroja',
                note='Surface lot behind the hedge. Access and tariff unverified.')
    if outline(item,Polygon([(417,-507),(472,-489),(466,-474),(412,-474),(408,-487)]),'vicinity'):
        zones.append(item)


def parking(zones, road, mask, edges, plan):
    city = json.loads(Path('public/city/city.json').read_text())
    reviewed_reservations(zones,city)
    # Do not use the gaps in a street inventory as evidence of white parking.
    protected = {'car','crossing','stop','loading','accessible','taxi','motorcycle','dropOff','municipal',
                 'private','bicycle','cycleScooter','emergency','coach','charging','parking','platform'}
    # OSM parking strips are parent areas, not obstacles to their own bays.
    occupied = [Polygon(s['ring']) for s in zones if s['kind'] in protected and not (s['kind']=='parking' and s['source']=='osm')]
    posts = [Point(s['p']).buffer(.28) for s in zones if s['kind']=='signal']
    occupied.extend(posts)
    reservations = STRtree(occupied)
    # Preserve the game file. Leave its poses out of the reference layer where
    # there is already a reservation or another space at the same location.
    poses = list(fitted(city))
    pose_index = STRtree([Polygon(item['ring']) for item in poses])
    kept = set()
    for i,item in enumerate(poses):
        bay = pose_index.geometries[i]
        if reservations.query(bay, predicate='intersects').size:
            continue
        if any(j in kept and bay.intersection(pose_index.geometries[j]).area > .05 for j in pose_index.query(bay)):
            continue
        zones.append(item)
        kept.add(i)
        occupied.append(bay)
    houses = STRtree([Polygon(list(zip(b['r'][0][::2],b['r'][0][1::2]))).buffer(0) for b in city['buildings']
                      if not b.get('gone') and len(b['r'][0])>=6])
    occupied.extend(houses.geometries)
    ends = Counter(tuple(p) for r in city['roads'] for p in (r['p'][0],r['p'][-1]))
    occupied.extend(Point(p).buffer(6) for p,n in ends.items() if n>=3)
    occupied.extend(Point(x,z).buffer(.48) for x,z,_ in plan['trees'])
    lanes = STRtree([LineString(l['p']) for l in json.loads(Path('public/cars/roads.json').read_text())['lanes']])
    blocked, kerbs = STRtree(occupied), STRtree(edges)
    prepare(road)
    prepare(mask)
    added = {}

    def occupied_cell(x,z,bay):
        # The diagonal of a bay is under six metres.
        i,j = math.floor(x/6),math.floor(z/6)
        return any(bay.intersects(other) for a in range(i-1,i+2) for b in range(j-1,j+2)
                   for other in added.get((a,b),[]))

    def clearance(bay):
        if mask.intersects(bay) and not road.covers(bay.intersection(mask)):
            return 'kerb'
        if lanes.query(bay,predicate='dwithin',distance=1.06).size:
            return 'lane'
        return None

    conflicts = []
    for row_index,(name,path,runs) in enumerate(json.loads(Path('scripts/street/parking_rows.json').read_text())):
        line = LineString(path)
        for run_index,(offset,start,end,*angle) in enumerate(runs):
            # Signed metres right of the listed line. The row is visible in orto-local;
            # splits, angle and lateral distance are estimates. Prefer surveyed edges.
            theta = math.radians(angle[0] if angle else 0)
            step = 2.65/abs(math.sin(theta)) if angle else 5.35
            n = int((min(end,line.length)-start)/step)
            for i in range(n):
                mid = line.interpolate(start+(i+.5)*step)
                # The garden entrance breaks the parallel row on Reina Maria
                # Cristina. It is not a graph junction in the traffic data.
                if name=='Carrer de la Reina Maria Cristina' and offset<0 and 53<mid.x<62 and -430<mid.y<-418:
                    continue
                dx,dz = axis(line,mid)
                sign = math.copysign(1,offset)
                x,z = mid.x-dz*offset, mid.y+dx*offset
                depth = 2.2*abs(math.sin(theta))+.9*math.cos(theta)
                point = Point(x,z)
                if mask.covers(point):
                    target = Point(x-dz*sign*depth,z+dx*sign*depth)
                    edge = edges[kerbs.nearest(target)]
                    foot = edge.interpolate(edge.project(target))
                    ux,uz = axis(edge,foot)
                    if foot.distance(target)<2.2 and abs(ux*dx+uz*dz)>.95:
                        shift = (foot.x-x)*-dz+(foot.y-z)*dx-sign*(depth+.1)
                        x,z = x-dz*shift,z+dx*shift
                ca,sa = math.cos(theta),math.sin(theta)*sign
                direction = (dx*ca-dz*sa,dz*ca+dx*sa)
                bay = rect((x,z),direction,4.4,1.8)
                if not BOUNDS.contains(bay) or reservations.query(bay,predicate='intersects').size:
                    continue
                s = dict(kind='car',name=name,source='ortho',p=[round(x,2),round(z,2)],run=f'{row_index}:{run_index}')
                if name=='Avinguda de Catalunya':
                    s['oddSide'] = path[0][0] > path[-1][0]
                if name=='Avinguda República Argentina':
                    s['evenSide'] = path[0][1] < path[-1][1]
                reason = clearance(bay)
                if blocked.query(bay,predicate='intersects').size:
                    if not houses.query(bay,predicate='intersects').size:
                        continue
                    reason = 'building'
                if reason:
                    conflicts.append((bay, s, reason, dx,dz,sign,direction,mid,offset))
                    continue
                cell = math.floor(x/6), math.floor(z/6)
                if occupied_cell(x,z,bay):
                    continue
                if outline(s,bay,'row'):
                    added.setdefault(cell,[]).append(bay)
                    zones.append(s)
    # Keep the row, side, slant and longitudinal position fixed. Try shorter
    # cars from the catalogue where full-size rectangles cannot clear a bend.
    rejected = []
    for bay,s,reason,dx,dz,sign,direction,mid,offset in conflicts:
        x,z = s['p']
        surveyed = mask.covers(Point(x,z))
        for length,width in [(4.4,1.8),(3.86,1.68)]:
            for step in range(0,14 if surveyed else 7):
                distance = .08*step
                amount = distance*sign*(1 if reason=='lane' else -1)
                a,b = x-dz*amount,z+dx*amount
                lateral = (b-mid.y)*dx - (a-mid.x)*dz
                if lateral*sign<=0 or abs(lateral-offset)>2.2:
                    continue
                shifted = rect((a,b),direction,length,width)
                if (not BOUNDS.contains(shifted) or (surveyed and not road.covers(shifted.buffer(.01))) or clearance(shifted)
                        or blocked.query(shifted,predicate='intersects').size or occupied_cell(a,b,shifted)):
                    continue
                s.update(p=[round(a,2),round(b,2)],adjusted=distance)
                if length<4:
                    s['compact'] = True
                if outline(s,shifted,'row'):
                    added.setdefault((math.floor(a/6),math.floor(b/6)),[]).append(shifted)
                    zones.append(s)
                    break
            else:
                continue
            break
        else:
            rejected.append((bay,s,reason))

    # A surveyed marking can disagree with a fitted game lane too. Keep the
    # measured geometry for inspection, but apply one clearance test to all.
    # A painted strip includes the gutter and markings. Where the entire strip
    # fails clearance, try a vehicle contained in its own subdivision. A game
    # pose can move a little across the surveyed road, never along the row.
    fixed = STRtree([Polygon(s['ring']) for s in zones if s['kind']=='car'])
    car_index = {id(t):i for i,t in enumerate(t for t in zones if t['kind']=='car')}
    obstacles = STRtree([Polygon(t['ring']) for t in zones if t['kind'] in protected-{'car','parking'}]+posts)

    def refit(s,bay):
        if s['source'] not in ('survey','game') or not mask.covers(bay.centroid):
            return False
        if s['source']=='survey':
            corners = list(bay.minimum_rotated_rectangle.exterior.coords)
            a,b = max(zip(corners,corners[1:]),key=lambda pair:math.dist(*pair))
            dx,dz = ((b[i]-a[i])/math.dist(a,b) for i in (0,1))
        else:
            dx,dz = math.sin(s['yaw']),math.cos(s['yaw'])
        for length,width in [(4.4,1.8),(3.86,1.68)]:
            for step in (0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8,-8):
                shift = .06*step
                centre = bay.centroid.x-dz*shift,bay.centroid.y+dx*shift
                trial = rect(centre,(dx,dz),length,width)
                if s['source']=='survey' and not bay.covers(trial):
                    continue
                if (not BOUNDS.contains(trial) or not road.covers(trial.buffer(.01)) or clearance(trial)
                        or houses.query(trial,predicate='intersects').size or obstacles.query(trial,predicate='intersects').size
                        or any(i!=car_index[id(s)] for i in fixed.query(trial,predicate='intersects'))
                        or occupied_cell(*centre,trial)):
                    continue
                s['p'] = [round(v,2) for v in centre]
                s['adjusted'] = abs(shift)
                if length<4:
                    s['compact'] = True
                outline(s,trial,s['shape'])
                added.setdefault(tuple(math.floor(v/6) for v in centre),[]).append(trial)
                return True
        return False

    for s in zones[:]:
        if s['kind']!='car':
            continue
        s['colour'],s['evidence'] = colour(s)
        bay = Polygon(s['ring'])
        reason = None
        if lanes.query(bay,predicate='dwithin',distance=1.05).size:
            reason = 'lane'
        elif any(bay.intersection(houses.geometries[i]).area>.05 for i in houses.query(bay)):
            reason = 'building'
        elif mask.intersects(bay) and not road.covers(bay) and bay.intersection(mask).difference(road).area>.05:
            reason = 'kerb'
        if reason and not refit(s,bay):
            zones.remove(s)
            rejected.append((bay,s,reason))
    accepted = STRtree([Polygon(t['ring']) for t in zones if t['kind']=='car'])
    plan['conflicts'] = []
    candidates = STRtree([bay for bay,_,_ in rejected])
    retained = set()
    for i,(bay,s,reason) in enumerate(rejected):
        if any(bay.intersection(accepted.geometries[j]).area>.04 for j in accepted.query(bay)):
            continue
        if any(j in retained and bay.intersection(candidates.geometries[j]).area>.05 for j in candidates.query(bay)):
            continue
        item = dict(name=s['name'], reason=reason)
        if 'run' in s:
            item['run'] = s['run']
        if outline(item,bay,'row'):
            item['colour'],item['evidence'] = colour({**item, **s})
            plan['conflicts'].append(item)
            retained.add(i)
    print('Kerbside:', Counter(s['colour'] for s in zones if s['kind']=='car'))
