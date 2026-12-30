"""Local corrections to the reference plan only, based on 5 cm ICGC strips.

The game uses the original ground surveys and traffic lanes. All offsets under
vehicles, trees and in the shadow of the church are estimates.
"""
import math

from shapely import LineString, Point, Polygon, line_merge
from shapely.ops import unary_union
from kerb_returns import IMPERIAL, CENTRE, EAST


# At these junctions the ground survey stops at the outer kerb of the
# through road, cutting off the side street underneath the crossing. Limits
# read on orto-local: centre, direction along street, half-width and reach
# (backwards, forwards). Short strips extend into the generic street beyond.
MOUTHS = [
    ((-1011.69,-503.23),(-.554,.833),1.96,4,4),  # shaded access, inferred width
    ((-115.08,323.89),(.565,-.825),3.0,5,4),   # Adrià
    ((-230.82,611.77),(.965,.261),2.45,4,5),   # Santiyán
    ((-481.05,-726.8),(-.46,.89),3.65,6,7),    # Catalunya slip road and cycle track
    ((-478.76,-722.33),(.37,.929),2.27,3,5),
    ((-5.92,-401.07),(-.262,.965),3.52,6,6),  # Escultor Verderol
    ((-716.1,-371.8),(.563,-.827),3.52,7,8), # Montoliu: west half of dotted crossing
    ((-805.95,-339.5),(.64,-.768),2.02,7,11), # Companys slip road
    ((-813.9,-162.13),(-.946,-.324),5.96,4,1.85), # crossing at the car park entrance
    ((-870.29,-263.71),(-.622,-.783),1.85,4,6),
    ((-885.22,-260.81),(-.637,-.771),2.04,4,6),
    ((-896.08,-258.62),(-.266,-.964),3.6,4,6),
    ((-991.83,549.11),(.969,.247),2.4,6,15),  # Mar at Martell
    ((-946.22,302.43),(.97,.245),4.05,5,5),   # west approach at Martell
]

# Short approaches outside the paving surveys: point in street.json, centre of
# the bars halfway between the kerbs, direction along the street, half-width,
# reach (backwards, forwards) and length of the painted bars.
APPROACHES = [
    ((-946.22,302.43),(-946.22,302.43),(.97,.245),4.05,5,5,5.4),    # Manuel de Falla
    ((-554.64,355.05),(-554.44,356.25),(-.714,.700),3.85,5,5,4.8),  # Doctor Zamenhof
    ((-392.27,-357.09),(-390.5,-354.75),(.839,.544),3.5,6.7,3,4.2), # Baró de les IV Torres
    ((-707.55,-622.8),(-707.4,-622.4),(-.951,.308),4.3,5,5,4.7),    # Joana Jugan
    ((-895.61,240.9),(-895.61,240.9),(-.970,-.244),3.45,4,5,4.1),   # Eivissa
    ((-1013.95,546.56),(-1013.75,546.02),(.937,.348),4.15,4,5,4.8), # Vidal i Barraquer
]
# Foot of the side road at Catalunya. The zebra cuts the corner at an angle.
SIDE = [(-29.6,-286.2),(-30.6,-283),(-32.3,-276.5),(-27.5,-274.5),(-25.6,-278.3),
        (-23.6,-278.4),(-22.3,-279.2),(-26,-285)]
# Colom: the old plan ran the pavement to a point 9 m into the junction. The
# asphalt and dotted line begin about 3 m from the front. East side in shade.
COLOM_TIP = [(-607.17,130.6),(-603.1,143.2),(-594.3,130)]


def adjust_plan(road,mask,edges,mar,cristina,pin):
    # Extend the asphalt as far as the outer edge of the observed parking
    # rows. Leave the original corner returns at each pedestrian crossing.
    changes = []

    def bay(axis,sections):
        lip = [axis.at(s,t) for s,t in sections]
        sign = math.copysign(1,sections[0][1])
        inside = [axis.at(s,t-sign*2) for s,t in reversed(sections)]
        changes.append(Polygon(lip+inside))

    # Reial frame, south kerb of Lleó. The row swaps sides at Vapor.
    for sections in [
        [(-415,34.2),(-411,34.72),(-365,34.94),(-327,35.05),(-323,34.35)],
        [(-309,34.37),(-306,35.05),(-240,35.14),(-237,34.47)],
        [(-224,34.48),(-220,35.12),(-174,35.22),(-171,34.55)],
        [(-155,34.58),(-152,35.23),(-103,35.29),(-100,34.69)],
        [(-84,34.72),(-81,35.31),(-44,35.32),(-41,34.77)],
    ]:
        bay(mar,sections)

    # Parallel row on the garden side, diagonal bays opposite. Keep the
    # breaks for the side street at station 426 and the bus stop at 470.
    for sections in [
        [(365,-4.13),(369,-4.3),(400,-4.31),(420,-4.36),(422,-4.05)],
        [(346,7.18),(350,8.84),(409,8.93),(442,8.85),(445,7.42)],
        [(472,7.28),(475,8.75),(504,8.78),(506,7.14)],
    ]:
        bay(cristina,sections)

    # Pin i Soler: the angled cars extend farther into the tree line than
    # the old right kerb. Stations use the straight ground axis, not OSM.
    # Keep the narrower inset with bins and the return before the zebra.
    bay(pin,[(26,4.96),(30,6.15),(37,6.15),(40,5.01)])
    bay(pin,[(51,5.03),(54,6.16),(95,6.42),(127,6.71),(134,5.0)])

    # Catalunya: two median noses, the church forecourt and the two eastern
    # corners. The former map extended road surface through these islands.
    returns = [
        [(-79,-339.3),(-74.5,-335.15),(-69.1,-333.1),(-68.8,-331.1),
         (-75.05,-325.65),(-81.5,-321.5),(-82,-326.7)],
        [(-68,-350),(-61,-343.2),(-59.4,-341.1),(-57.4,-340.55),
         (-55.5,-341.28),(-45.7,-349.72),(-48.2,-353.1)],
        [(-40,-343.8),(-44.3,-340.9),(-46.1,-338.4),(-46.35,-336.1),
         (-45.55,-333.35),(-42.3,-330.45),(-38,-330)],
        [(-72.9,-344.35),(-68.95,-340.18),(-67.85,-340.01),(-67.48,-340.98),
         (-70.56,-344.15)],
        [(-51,-322.4),(-50.35,-324.1),(-49.05,-324.15),(-46.55,-321.72),(-48.15,-320.3)],
        # Corner of Figueres, at the other end of Reina Maria Cristina.
        [(-282.9,-171),(-279.2,-170.16),(-277.56,-169.97),(-276,-170.25),
         (-269,-176.7),(-273,-177.3)],
        # Western end of Roma: two long pedestrian refuges separate the
        # central road from the frontage lanes. The approach to the north
        # curves around the church. The planted ends are partly in shadow.
        [(-1249,-216.9),(-1222.1,-222.08),(-1210.6,-224.6),(-1209.8,-221.62),
         (-1221.8,-219.21),(-1249,-214.02)],
        [(-1249,-201.4),(-1210,-209.39),(-1209.1,-206.13),(-1249,-198.3)],
        [(-1234,-235),(-1229,-236),(-1223.22,-228.44),(-1224.05,-227.4),
         (-1233.6,-225.5)],
        # Roma at the central bus station: planted islands between the
        # access lanes and the main road. Kerbs partly hidden by trees.
        [(-883.6,-288.9),(-881.4,-289.7),(-871.1,-291.05),(-870.7,-287.9),
         (-880.7,-286.9),(-883.3,-287.1)],
        [(-900.5,-286.6),(-897.6,-285.9),(-895.1,-285.4),(-894.95,-282.7),
         (-902,-281.8)],
        # Triangular pedestrian refuge on the approach to Imperial Tàrraco.
        [(-821.7,-296.8),(-817.3,-296.15),(-814.9,-296.13),(-807.1,-293.4),
         (-803.4,-289.2),(-813.3,-288.7),(-819,-291.45),(-822.5,-294.15)],
        [(-812.8,-309.7),(-808.6,-304),(-806.85,-300.9),(-804.5,-300.5),
         (-804.9,-310)],
        # Pin i Soler / Estanislau Figueres, flared corners at the stop lines.
        [(-485.75,-240.3),(-482.05,-246.83),(-479.1,-249.7),
         (-476.9,-244.5),(-480.6,-239.3)],
        [(-496,-225.5),(-492.9,-226.8),(-482.4,-228.8),(-479.7,-227.5),
         (-478.3,-224.1),(-483.9,-222)],
        [(-502,-217.3),(-499.65,-221.6),(-495.45,-226.6),(-492.1,-225.6),(-496,-216)],
        [(-514,-222.6),(-509.65,-225.4),(-508.8,-224.15),(-510,-221.3)],
        # Smith at Martell: rounded returns and the inset where vehicles
        # turn into Smith. Keep the three through approaches open.
        [(-995,467),(-984.6,469),(-986,473.6),(-988.15,475.6),
         (-991.9,476.22),(-995.7,475.45)],
        [(-973.9,463.2),(-971.1,464),(-963,473),(-970.6,479.95),
         (-972.1,479.4),(-973.8,475),(-974.2,471.5)],
        [(-981.15,495.9),(-980.18,492.8),(-978.9,491.32),(-977.1,492.7),(-978.4,498)],
        # The wedge on the eastern corner at Vidal i Barraquer extends
        # well beyond the short straight corner in the ground model.
        [(-1053.2,451.8),(-1050.4,456.6),(-1045.85,460.5),(-1040.75,464.05),
         (-1030,467.1),(-1028,462.2),(-1045,450)],
        # The two corners either side of the splitter on Rambla Vella.
        [(-134.6,-130.9),(-129.7,-132.5),(-124.5,-137),(-125.4,-140.35)],
        [(-111.1,-117.2),(-110.55,-120.45),(-102.7,-126.1),(-100.2,-119.3),
         (-107.3,-115.4),(-109.8,-115.9)],
        # The modelled façades overhang the old kerb at the corners of
        # these crossings. Leave a pavement strip along the two fronts.
        [(-1001,84),(-998.1,87.25),(-993.3,88.62),(-991.6,86.5),(-994.8,82)],
        [(599,-288),(598.4,-286.1),(602.55,-278.15),(604.7,-275.5),(607,-277)],
    ]
    mouths = []
    for (x,z),(dx,dz),half,back,forward in MOUTHS+[a[1:6] for a in APPROACHES]:
        line = LineString([(x-back*dx,z-back*dz),(x+forward*dx,z+forward*dz)])
        mouths.append(line.buffer(half,cap_style='flat'))
    changes.extend([Polygon(SIDE),Polygon(COLOM_TIP)])
    # Take only the *changed* boundary as a kerb. Never connect the back of
    # a pavement cut across a neighbouring street or a survey seam.
    extension = unary_union(changes+mouths)
    pavement = unary_union([Polygon(points) for points in returns+IMPERIAL+CENTRE+EAST])
    area = extension.union(pavement)
    corrected = road.union(extension).difference(pavement)
    cut = area.buffer(.005)
    keep = []
    for edge in edges:
        rest = edge.difference(cut) if edge.intersects(cut) else edge
        keep.extend(e for e in getattr(rest,'geoms',[rest]) if e.length>.02)
    fresh = corrected.boundary.intersection(unary_union([area.boundary,pavement.boundary]).buffer(.0001))
    # Keep only the longitudinal sides of each added approach.
    caps = []
    for mouth in mouths:
        a,b,c,d,_ = mouth.exterior.coords
        caps.extend([LineString([a,b]),LineString([c,d])])
    caps.append(LineString(SIDE[2:4]))
    fresh = line_merge(fresh.difference(unary_union(caps).buffer(.002)))
    keep.extend(e for e in getattr(fresh,'geoms',[fresh]) if e.length>.02)
    # Limit the reference surface to the observed stretches.
    reviewed = mouths[len(MOUTHS):]
    # Colom: join the two surveyed pavements behind the corner.
    # Prim: the ramp continues across the seam at the foot of the steps.
    walks = [Polygon([(-606.3,122),(-590.6,122),(-594.3,130),(-607.17,130.6)]),
             Polygon([(-339.3,351.6),(-337.1,351.8),(-339.9,356.8),(-341.8,355.6)])]
    return corrected,mask.union(unary_union(changes+reviewed+walks)),keep


def painted_crossings(zones,surveys,road):
    """Use surveyed white paint at junctions where the section escapes along a side road."""
    from zone_shapes import outline,polygon
    by_point = {tuple(t['p']):t for t in zones if t['kind']=='crossing'}

    def apply(item,shape,name,direction,count):
        part = polygon(shape.intersection(road))
        assert part.area>shape.area*.82 and part.distance(Point(item['p']))<3,(name,item['p'])
        item.pop('kerbFit',None)
        item.update(survey=name,stripes=count,stripeAxis=[round(v,5) for v in direction])
        if not outline(item,part,'crossing'):
            raise ValueError(f'Invalid crossing on {name} at {item["p"]}')

    for key,name,i in [((-883.05,102.54),'martell',6),((-933.32,294.2),'martell',14),
                       ((868.6,-83.23),'augusta',6),((-72.99,-80.84),'rambla_vella',2),
                       ((-358.69,232.47),'fortuny_mid',6)]:
        a,b = surveys[name]['dips'][i:i+2]
        span = LineString([a[:2],b[:2]])
        axis = ((b[1]-a[1])/span.length,(a[0]-b[0])/span.length)
        item = by_point[key]
        # The Fortuny side street has four 2.71 m bars; the ramps are
        # narrower than the paint. The Rambla crossing is bounded by dots.
        half = 2.71/2 if name=='fortuny_mid' else a[4]
        apply(item,span.buffer(half,cap_style='flat'),name,axis,round(span.length))
        item.update(sourcePoint=key,p=[round(q,2) for q in span.centroid.coords[0]],dip=i)

    # Each set of bars was checked against the corresponding *_ground.py.
    # Select by location and area, so a change of ordering can't select a
    # different marking. The count check catches stale or split polygons.
    for key,name,centre,radius,lo,hi,count in [
        ((-576.41,-343.48),'claret',(-579,-346),9,2.2,2.5,17),
        ((-540.23,-255.83),'figueres',(-541,-256),6,1.8,1.99,10),
        ((-265.53,653.6),'reial',(-265,655),4,1.35,1.9,7),
        ((-909.53,115.45),'mallorca',(-910,116),4,1.5,1.9,6),
        ((-331.94,-118.12),'august',(-332,-118),8,2.3,2.6,6),
        ((250.42,94.61),'antoni',(255,93),8,1.8,2.2,15),
        ((302.04,21.94),'antoni',(302,22),3.5,1.8,2.2,6),
        ((-316.63,332.77),'prim',(-317.6,331.4),5,.94,1.0,8),
        ((-309.51,358.27),'prim',(-309.5,358.27),5,.92,.97,7),
    ]:
        white = (Polygon(t['p'][0]) for t in surveys[name]['areas'] if t['k']=='white')
        bars = [p for p in white if lo<p.area<hi and p.centroid.distance(Point(centre))<radius]
        assert len(bars)==count,(name,key,len(bars))
        corners = list(max(bars,key=lambda p:p.area).minimum_rotated_rectangle.exterior.coords)
        a,b = max(zip(corners,corners[1:]),key=lambda pair:math.dist(*pair))
        axis = tuple((b[i]-a[i])/math.dist(a,b) for i in (0,1))
        apply(by_point[key],unary_union(bars).convex_hull,name,axis,count)

    # Dotted boundaries across junctions where rays through the street
    # point run down another street. Use the outer envelope of both lines
    # of dots. The stripe count is illustrative, as for Catalunya below.
    for key,name,centre,count,across in [
        ((-1055.31,455.17),'vidal',(-1059,455),43,(22,6)),
        ((-646.52,-454.0),'claret',(-647,-454),25,(9,-8.5)),
        ((-662.26,-482.9),'claret',(-662,-483),21,(8.3,-7.8)),
        ((-399.95,-101.84),'rambla_west',(-400,-102),29,(13.3,8.9)),
        ((-128.45,-130.14),'rambla_vella',(-128,-130),19,(14.6,9.6)),
    ]:
        white = (Polygon(t['p'][0]) for t in surveys[name]['areas'] if t['k']=='white')
        dots = [p for p in white if .239<p.area<.261 and p.centroid.distance(Point(centre))<13]
        assert len(dots)==count,(name,key,len(dots))
        length = math.hypot(*across)
        apply(by_point[key],unary_union(dots).convex_hull,name,
              (-across[1]/length,across[0]/length),round(length))

    # Centre lines across the visible bars or between the two rows of
    # dots, measured on the aerial image. Clip the ends to the pavement.
    # The old Rovira point lies between the stop lines. The pedestrian
    # crossing joins the two southern posts; its western end is in shadow.
    approaches = [(key,'approach',(x+half*dz,z-half*dx),(x-half*dz,z+half*dx),width)
                  for key,(x,z),(dx,dz),half,_,_,width in APPROACHES]
    by_point[-183.96,-680.18].update(sourcePoint=(-183.96,-680.18),p=[-185.38,-670.4])
    for key,name,a,b,width in [
        ((-183.96,-680.18),'rovira',(-190.5,-671.95),(-180.25,-668.85),2.9),
        ((-470.95,-704.65),'catalunya',(-469,-707.8),(-479.1,-691.9),3.4),
        ((-556.43,-589.89),'montoliu',(-559.7,-584),(-552.1,-596),3.4),
        ((-641.64,-480.43),'montoliu',(-644.9,-482.6),(-635.6,-476.6),3.4),
        ((-997.02,481.36),'martell',(-998.5,475),(-996.7,486.3),4.1),
        ((-1201.41,-287.54),'companys',(-1202.1,-292.2),(-1201.1,-284.6),3.3),
        ((-299.72,-323.77),'rovira',(-297.7,-326.1),(-300.1,-317.2),3.4),
        ((-991.83,549.11),'martell',(-991.2,546.6),(-992.4,551.5),3.3),
        ((-882.02,-299.04),'roma',(-886.97,-298.35),(-877.35,-298.35),3.3),
        ((-1222.31,-231.39),'roma',(-1224.3,-229.7),(-1219.2,-234.4),3.3),
        ((-253.65,-526.44),'catalunya',(-256.6,-525.2),(-251.3,-530.4),3.35),
        ((-505.66,-220.25),'figueres',(-509.0,-222.8),(-501.7,-220.25),3.5),
        ((-521.62,-737.14),'catalunya',(-524.2,-734.6),(-519.3,-742.4),3.3),
        ((-810.2,-173.6),'martell',(-812.3,-169.95),(-809.2,-178.25),3.1),
        ((-914.89,-260.89),'roma',(-915.9,-263.1),(-915.2,-259.85),3.2),
        ((-113.45,-120.1),'rambla_vella',(-116.75,-124.15),(-110.9,-120),2.6),
        ((-868.13,127.67),'mallorca',(-868.1,124.2),(-869.9,131.2),3.3),
        ((-1212.22,-196.62),'roma',(-1215.3,-197.15),(-1209.55,-198.35),2.95),
        ((-27.55,-282.08),'approach',(-29.1,-285.5),(-24.3,-279.6),2.4),
        *approaches,
    ]:
        line = LineString([a,b])
        axis = ((b[1]-a[1])/line.length,(a[0]-b[0])/line.length)
        apply(by_point[key],line.buffer(width/2,cap_style='flat'),name,axis,round(line.length))
        by_point[key]['aerial'] = True
        if name=='approach':
            del by_point[key]['survey']
        if not Polygon(by_point[key]['ring']).covers(Point(key)):
            by_point[key].update(sourcePoint=key,p=[round(v,2) for v in line.centroid.coords[0]])


def surveyed_crossings(zones,surveys,road):
    from zone_shapes import outline,rect,polygon
    # Paired dropped kerbs and the corresponding white bars in mar_ground,
    # carros_ground and cristina_ground. The first 15 Mar pairs are on the
    # side streets. Only include crossings on Lleó and its immediate mouths.
    for name,indices in [('mar',[0,4,8,12,16,20,24,26,28,*range(30,50,2)]),
                         ('carros',[0]),('cristina',[4]),('pin',[2,4,6,8])]:
        dips = surveys[name]['dips']
        for i in indices:
            a,b = dips[i:i+2]
            across = LineString([a[:2],b[:2]])
            length = 2*(a[4]+.42) if name=='mar' else {'carros':2.7,'cristina':4.4,'pin':4}[name]
            direction = ((b[1]-a[1])/across.length,(a[0]-b[0])/across.length)
            centre = across.centroid.coords[0]
            strip = rect(centre,direction,length,across.length)
            shape = polygon(road.intersection(strip))
            assert shape.area>.85*strip.area,(name,i)
            item = dict(kind='crossing',source='survey',p=[round(q,2) for q in centre],
                        stripeAxis=[round(v,5) for v in direction],stripes=round(across.length),
                        survey=name,dip=i)
            if outline(item,shape,'crossing'):
                zones.append(item)

    # Dotted crossings at Catalunya. The eastern one is in the ground survey;
    # the north and west ones are estimated from the two rows of white dots.
    for a,b in [((-59,-319.1),(-44.9,-333.5)),((-46.2,-337.5),(-51.8,-345.2)),
                ((-61.8,-343),(-71.3,-333.45))]:
        section = LineString([a,b])
        direction = ((b[1]-a[1])/section.length,(a[0]-b[0])/section.length)
        centre = section.centroid.coords[0]
        strip = rect(centre,direction,3.6,section.length+1.4)
        item = dict(kind='crossing',source='survey',survey='catalunya',p=[round(v,2) for v in centre],
                    stripeAxis=[round(v,5) for v in direction],stripes=round(section.length))
        if outline(item,road.intersection(strip),'crossing'):
            zones.append(item)
