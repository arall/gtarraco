"""Read parking bands against the surveyed ground. No new car spawns or traffic lanes."""
import json
import math
from pathlib import Path

from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from zone_shapes import outline, polygon
from crossing_shapes import adjust_plan, surveyed_crossings


# Start/end and signed offset of the inside paint, metres on each *_ground.py axis.
# Exclude crossings, containers and the signed reservations on Sant Francesc.
BANDS = {
    'side_streets': ('Carrer Sant Francesc', [(-38, -2, -2.65, -2.6), (-2, 42, -2.6, -2.35),
                                             (15, 32, 2.48, 2.35), (67, 86, -2.10, -1.95),
                                             (67, 92, 2, 1.7)]),
    'august': ("Carrer d'August", [(90, 103, 3.95, 4), (110.5, 151, 4, 3.6),
                                   (179, 209.5, 3.35, 3.2), (224.6, 259, 3.02, 2.85), (280.5, 325, 2.55, 2.3)]),
    'jaume': ('Carrer de Jaume I', [(19, 91, -1.25, -1.25), (19, 91, 2.25, 2.25), (456, 474, 2.3, 2.3)]),
    'figueres': ("Avinguda d'Estanislau Figueres", [(528, 563, 2.3, 2.3)]),
    'gasometre': ('Carrer del Gasòmetre', [(38, 56, 1.32, 1.43), (90, 117, 1.18, .93)]),
    'soler': ('Carrer de Soler', [(158, 239, 1.04, 1.15)]),
    'roma': ('Avinguda de Roma', [(255, 385, 13, 13)]),
    'coques': ('Carrer de les Coques', [(11,37,1.86,1.9), (68,100,1.91,1.91)]),
    'palau': ('Carrer de Sant Pau', [(4,41,1.15,.3), (53,74,1.1,2.72)]),
}


def rovira_junction(road, mask, edges):
    # The 3D street ends flare out to meet neighbouring terrain. The plan
    # needs continuous kerbs here. Returns estimated from orto-local (5 cm),
    # stop lines, and the eight surveyed posts, particularly in deep shadow.
    # The ends meet the original kerbs.
    corners = [
        [(-357.372,-219.743),(-364.3,-208.55),(-370.25,-202.85),(-376.303,-201.029)],
        [(-357.842,-195.18),(-356.9,-196.1),(-356.75,-199.05),(-356.95,-205.8),(-350.555,-216.237)],
        [(-376.497,-177.032),(-371.75,-184.8),(-364.5,-189.2),(-361.407,-190.026)],
        [(-379.855,-195.893),(-381.55,-194.05),(-381.6,-191.15),(-380.55,-185.25),(-381.928,-182.011)],
    ]
    # Replace the middle of the road, keeping the four join sections intact.
    frame = Polygon([corners[0][0],corners[1][-1],(-344,-204),corners[1][0],corners[2][-1],
                     (-362,-173),corners[2][0],corners[3][-1],(-393,-192),corners[3][0],corners[0][-1],(-372,-218)])
    surface = Polygon(corners[0]+corners[3]+corners[2]+corners[1])
    assert frame.is_valid and surface.is_valid
    # Extend the join into each straight by a few millimetres to close seams.
    patch = surface.buffer(.025,join_style='mitre')
    road = road.difference(frame).union(patch)
    # Cover the triangular gaps between the four surveys too, otherwise
    # generic city road strokes show through the pavements on the plan.
    mask = mask.union(frame.convex_hull)
    keep = []
    for edge in edges:
        if not edge.intersects(frame):
            keep.append(edge)
            continue
        rest = edge.difference(frame.buffer(.02))
        keep.extend(e for e in getattr(rest,'geoms',[rest]) if e.length>.05)
    return road,mask,keep+[LineString(c) for c in corners]


def load_plan():
    # Prim is a landmark with a standalone paving file. Its painted bars
    # continue across the seam at the southern end of Unió.
    surveys = {'prim':json.loads(Path('public/city/prim.json').read_text())}
    for name in json.loads(Path('src/city/pavings.json').read_text()):
        data = json.loads(Path(f'public/city/ground/{name}.json').read_text())
        if data.get('kerbs') and any(a['k']=='road' for a in data.get('areas', [])):
            surveys[name] = data
    # Paint, covers and drains can cut holes in the road polygons. Join the
    # coplanar pieces, closing millimetre seams before simplifying the outlines.
    mask = unary_union([Polygon(p[0],p[1:]).buffer(0) for d in surveys.values() for p in d['outline']])
    surfaces = []
    for d in surveys.values():
        levels = {t['h'] for t in d['areas'] if t['k']=='road'}
        for t in d['areas']:
            if t['k']=='road' or (t['h'] in levels and t['k'] in ('white','blue','yellow','red','gutter','patch','drain','lid','cover')):
                surfaces.append(Polygon(t['p'][0],t['p'][1:]).buffer(0))
    road = unary_union(surfaces).buffer(.015).buffer(-.015).simplify(.015)
    edges = [LineString(k['p']) for d in surveys.values() for k in d['kerbs'] if len(k['p'])>1]
    road,mask,edges = rovira_junction(road,mask,edges)
    road,mask,edges = adjust_plan(road,mask,edges,Axis(surveys['mar']),Axis(surveys['cristina']),Axis(surveys['pin']))

    def rings(g):
        return [[[[round(x,3),round(z,3)] for x,z in r.coords] for r in [p.exterior,*p.interiors]]
                for p in getattr(g,'geoms',[g]) if p.area>.1]

    plan = dict(mask=rings(mask.simplify(.04)), road=rings(road), edges=[list(e.coords) for e in edges],
                trees=[[*tree['at'],tree['h']] for d in surveys.values() for tree in d.get('trees',[])])
    return surveys, road, mask, edges, plan


class Axis:
    def __init__(self, survey):
        self.x, self.z = survey['axis'][:2]
        self.dx, self.dz = math.cos(survey['angle']), math.sin(survey['angle'])

    def at(self, s, t):
        return self.x+s*self.dx-t*self.dz, self.z+s*self.dz+t*self.dx

    def strip(self, a, b, left, right, outer):
        return Polygon([self.at(a,left), self.at(b,right), self.at(b,outer), self.at(a,outer)])


def add_bays(zones, surveys, road):
    # Follows the paint in side_streets_ground.py. The upper east row was also
    # visible in orto-local; the first yellow section by Rambla Vella is omitted.
    f = Axis(surveys['side_streets'])
    by_position = {tuple(s['p']): s for s in zones if s['source'] in ('council','sign','emt')}

    def reserve(pos, a, b, left, right, also=None):
        # Retain a surveyed band even when a later council export moves its pin.
        item = by_position.get(pos) or by_position[also]
        shape = f.strip(a,b,left,right,math.copysign(5.15,left)).intersection(road)
        if not outline(item, shape, 'band'):
            raise ValueError(pos)
        if also and item is not by_position[also]:
            sign = by_position[also]
            item.update(sign=sign['sign'], signPosition=also)
            zones.remove(sign)

    reserve((-117.11,28.29),49.7,65.5,-2.5,-2.2,(-114.06,28.36))
    reserve((-123.98,28.93),58.6,65.5,2.3,2.1,(-126.58,31.23))
    reserve((-90.68,-26.75),-1.5,10.5,2.7,2.55)
    reserve((-96.77,-16.9),10.5,15,2.5,2.48)
    reserve((-132.5,56.88),86,98,-1.95,-1.88)
    reserve((-75.32,-47.55),-44,-24,2.85,2.9)
    # The motorcycle plate faces the side street at August.
    outline(by_position[(-123.11,21.92)], f.strip(54.2,55.9,8.3,8.3,12.8).intersection(road), 'band')

    # The crossing of Sant Francesc at August and the one over the mouth of August.
    for a,b,first,count,step in [(43.3,48.2,-3.45,8,1), (4.8,8.1,50.6,5,1.1)]:
        def at(s,t):
            return f.at(s,t) if count==8 else f.at(t,s)
        low, high = first-.24, first+(count-1)*step+.24
        ring = [at(a,low),at(b,low),at(b,high),at(a,high)]
        zones.append(dict(kind='crossing', source='survey', shape='crossing', stripes=count,
                          p=[round(q,2) for q in at((a+b)/2,(low+high)/2)],
                          ring=[[round(x,2),round(z,2)] for x,z in ring+[ring[0]]]))

    surveyed_crossings(zones,surveys,road)
    obstacles = unary_union([Polygon(s['ring']) for s in zones if s['kind'] in
                             ('crossing','loading','municipal','private','accessible','motorcycle','taxi','stop','dropOff',
                              'emergency','charging','bicycle','cycleScooter','coach')])
    for name,(street,bands) in BANDS.items():
        axis = Axis(surveys[name])
        for a,b,left,right in bands:
            # Divide each uninterrupted run into estimated parallel spaces.
            count = max(1,round((b-a)/5.4))
            for i in range(count):
                start,end = a+(b-a)*i/count, a+(b-a)*(i+1)/count
                t0,t1 = left+(right-left)*i/count, left+(right-left)*(i+1)/count
                outer = (t0+t1)/2+math.copysign(2.35,t0)
                bay = polygon(axis.strip(start,end,t0,t1,outer).intersection(road))
                if bay.area < (end-start)*1.35 or bay.intersection(obstacles).area > .1:
                    continue
                item = dict(kind='car',source='survey',name=street,
                            note='Estimated division of a kerbside row; no individual stall marks assumed.')
                if outline(item,bay,'band'):
                    zones.append(item)
