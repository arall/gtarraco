"""Run after unio_ground.py. Continue its CERVANTES axis west from s=18.
Local eyes 708, 710, 713 and 717 show straight kerbs and white dashes
near t=.9. Estimate their spacing through camera occlusion and continue
Unio's flower tiles and kerb section where glare hides the joints.
"""
import json

from shapely.geometry import Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons

C = Street((-281.7, 277.3), (-307.8, 262.7))
STOP = 33.43
TOP = .14
with open('public/city/ground/unio.json') as f:
    done = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in json.load(f)['outline']])
reach = C.rect(17.95, -5, STOP, 5)
space = max(polygons(reach.difference(houses())), key=lambda p: p.area)
outline = space.buffer(.7, join_style='mitre').intersection(reach).difference(done)
plan = Plan(outline)
plan.lay('flower', outline, TOP, C)
road = C.rect(17.9, -1.93, STOP, 1.95)
plan.lay('road', road, 0, C)
marks = Marks()
# Use the same phase as Unio; the dash at 17.88 crosses the seam.
marks.line('white', 11.4, .95, STOP, .95, .16, .9, .72)
marks.lay(plan, C, road, ['white'])
plan.kerb('lime', C, [(STOP, -1.93), (18, -1.93)], TOP, .25)
plan.kerb('lime', C, [(18, 1.95), (STOP, 1.95)], TOP, .25)
plan.write('public/city/ground/cervantes_unio.json', C, [],
           beside=[done.intersection(outline.buffer(1.5)), C.rect(STOP, -5, STOP+2, 4.25)], sunk=.12, fine=0)
