"""Draws a car through the cameras of its photographs, so that both can be laid over each other, and from anywhere else.

blender --background --factory-startup --python through.py -- CAR.npz CAMERAS.json OUT.png=PHOTO:LEFT,TOP,RIGHT,BOTTOM:WIDTH ... OUT.png=@EYE:AT:LENS ...
The frame is in pixels of the photograph; EYE and AT are x,y,s of leon_car.py. BLEND=FILE keeps the scene.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import leon

parts, cameras, *jobs = sys.argv[sys.argv.index('--') + 1:]      # jobs: OUT.png=PHOTO:l,t,r,b:width or OUT.png=@ex,ey,es:x,y,s:lens
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
LOOK = {'paint': ((.78, .79, .80), .25, 0), 'chrome': ((.80,) * 3, .10, 1), 'gloss': ((.006,) * 3, .14, 0), 'black': ((.014,) * 3, .42, 0), 'hole': ((.002,) * 3, .9, 0), 'under': ((.008,) * 3, .9, 0), 'lamp dark': ((.012, .012, .015), .35, 0), 'bezel': ((.010, .010, .016), .16, 0),
        'mirror': ((.93,) * 3, .05, 1), 'steel': ((.4,) * 3, .25, 1), 'steel dark': ((.12,) * 3, .4, .9), 'light': ((.80, .81, .83), .18, .3), 'fluted': ((.62, .62, .64), .12, .7), 'grey clear': ((.16, .14, .15), .12, .5), 'red': ((.30, .006, .008), .15, 0), 'red dark': ((.12, .003, .006), .3, 0), 'red deep': ((.55, .012, .020), .2, .2),
        'red light': ((.85, .02, .02), .25, 0), 'red glow': ((.8, .06, .04), .4, 0), 'white': ((.8,) * 3, .5, 0), 'looking glass': ((.75, .78, .80), .02, 1), 'alloy': ((.50, .51, .53), .30, .8), 'alloy dark': ((.16,) * 3, .4, .8), 'rubber': ((.013,) * 3, .72, 0), 'plate': ((.72,) * 3, .35, 0), 'blue': ((.01, .05, .35), .35, 0),
        'roof lining': ((.50, .49, .46), .95, 0), 'lining light': ((.22, .215, .21), .85, 0), 'lining': ((.035,) * 3, .85, 0), 'dash': ((.040, .040, .042), .60, 0), 'dash light': ((.20, .195, .19), .65, 0), 'carpet': ((.012,) * 3, 1, 0), 'cloth': ((.045, .047, .052), .9, 0), 'cloth grey': ((.23, .225, .22), .85, 0), 'leather': ((.022,) * 3, .45, 0),
        'screen': ((.008, .010, .014), .08, 0), 'dials': ((.006,) * 3, .25, 0), 'button': ((.075,) * 3, .5, 0)}
PANES = {'clear': (.96, .97, .98), 'glass': (.80, .87, .85), 'dark glass': (.20, .22, .23), 'red clear': (.95, .30, .30)}


def paint(m):
    a = bpy.data.materials.new(m)
    a.use_nodes = True
    n, l = a.node_tree.nodes, a.node_tree.links
    if m in PANES:
        c, g, x, f = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeBsdfGlossy'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeFresnel')
        c.inputs[0].default_value, g.inputs['Roughness'].default_value, f.inputs[0].default_value = (*PANES[m], 1), .01, 1.5
        g_, u = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeMapRange')        # seen from within a pane is no thick block of glass: no mirror at a slant
        u.inputs['To Min'].default_value, u.inputs['To Max'].default_value = 1.5, 1 / 1.5
        l.new(g_.outputs['Backfacing'], u.inputs['Value']); l.new(u.outputs[0], f.inputs[0])
        l.new(f.outputs[0], x.inputs[0]); l.new(c.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], n['Material Output'].inputs[0])
        return a
    tone, rough, metal = LOOK[m]
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = (*tone, 1), rough, metal
    if m in ('rubber', 'under', 'hole'):
        b.inputs['Specular IOR Level'].default_value = .15
    if m == 'paint':
        b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = 1, .03
    return a


SOFT = {'steering wheel', 'seat', 'rear seat', 'head rest', 'rear head rest', 'belt', 'gaiter', 'lever', 'hand brake', 'arm rest', 'door card', 'dashboard', 'knob', 'inside mirror', 'column', 'console', 'pedal', 'roof console', 'sun visor', 'wheel', 'handle', 'mirror', 'mirror foot'}
D, mats = np.load(parts), {}
for key in [q[:-2] for q in D.files if q.endswith('|p')]:
    _, mat, part = key.split('|')
    p, t = D[key + '|p'], D[key + '|t']
    # triangles given from both sides are kept once
    k = np.sort(t, 1)
    t = t[np.unique(k, axis=0, return_index=True)[1]]
    m = bpy.data.meshes.new(part)
    m.from_pydata([(x, -z, y) for x, y, z in p.tolist()], [], t.tolist())
    given = D[key + '|n'] if key + '|n' in D.files else None       # lighten.py says how the light falls
    m.materials.append(mats.setdefault(mat, None) or mats.__setitem__(mat, paint(mat)) or mats[mat])
    if given is None:
        m.validate()
    m.update()
    m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    if given is not None:
        m.normals_split_custom_set_from_vertices([(x, -z, y) for x, y, z in given.tolist()])
    else:
        m.set_sharp_from_angle(angle=math.radians(16 if part.endswith('beam') else 46 if part in SOFT else 30))
        if part in ('skin', 'windscreen', 'rear glass', 'side glass', 'frame', 'gap', 'tail pane', 'headlamp', 'skirt'):   # their light comes from the solid
            q = p.astype(float) * [np.sign(np.median(p[:, 0])) or 1, 1, 1]
            if np.abs(leon.body(*q.T)).max() < .012 and len(m.vertices) == len(p):
                n = leon.normal(q) * [np.sign(np.median(p[:, 0])) or 1, 1, 1]
                m.normals_split_custom_set_from_vertices([(x, -z, y) for x, y, z in n.tolist()])
    s.collection.objects.link(bpy.data.objects.new(part, m))
# a street: road, bright sky, a row of dark houses and trees with gaps between
w = bpy.data.worlds.new('w')
s.world = w
w.use_nodes = True
n, l = w.node_tree.nodes, w.node_tree.links
im = bpy.data.images.new('street', 1024, 512, float_buffer=True)
v, u = np.mgrid[0:512, 0:1024]
high = (v - 256) / 256
rnd = np.random.default_rng(5)
P = np.ones((512, 1024, 4), np.float32)
P[..., :3] = np.where(high[..., None] < 0, np.array([.20, .19, .18]), np.array([.80, .88, 1.0]) * (.35 + 1.25 * np.clip(high[..., None] * 1.6, 0, 1)))
x = 0
while x < 1024:
    wide, tall, tone = int(rnd.integers(30, 90)), int(rnd.integers(30, 80)), rnd.uniform(.08, .5) * np.array([1, .92, .8])
    if rnd.random() < .75:
        P[256:256 + tall, x:x + wide, :3] = tone
        for a in range(x + 6, x + wide - 8, 16):
            P[266:256 + tall - 8, a:a + 7, :3] = tone * .25
    x += wide + int(rnd.integers(0, 14))
im.pixels.foreach_set(P.ravel())
tex = n.new('ShaderNodeTexEnvironment')
tex.image = im
l.new(tex.outputs[0], n['Background'].inputs[0])
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy, sun.data.angle, sun.rotation_euler = 1.6, .04, (math.radians(38), 0, math.radians(200))
s.collection.objects.link(sun)
bpy.ops.mesh.primitive_plane_add(size=200)
road = bpy.data.materials.new('road')
road.use_nodes = True
road.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.11, .105, .10, 1)
road.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
bpy.context.object.data.materials.append(road)
s.render.engine = 'CYCLES'
s.cycles.samples, s.cycles.use_denoising, s.cycles.transparent_max_bounces = int(os.environ.get('SAMPLES', 64)), True, 24
q = bpy.context.preferences.addons['cycles'].preferences
q.compute_device_type = 'METAL' if sys.platform == 'darwin' else 'OPTIX'
q.get_devices()
for d in q.devices:
    d.use = d.type == q.compute_device_type
s.cycles.device = 'GPU'
s.view_settings.look = 'AgX - Medium High Contrast'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
s.collection.objects.link(cam)
s.camera, cam.data.clip_start, cam.data.sensor_width, cam.data.sensor_fit = cam, .02, 36, 'HORIZONTAL'
turn = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])          # from x, y, s to x, -s, y
if os.environ.get('BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.environ['BLEND']))
for job in jobs:
    out, how = job.split('=')
    a, b, w = how.split(':')
    if a[0] == '@':
        eye, at = (Vector(turn @ np.array([float(v) for v in q.split(',')])) for q in (a[1:], b))
        cam.location, cam.rotation_euler = eye, (at - eye).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens, cam.data.shift_x, cam.data.shift_y = float(w), 0, 0
        s.render.resolution_x, s.render.resolution_y = 1280, 720
    else:
        c = json.load(open(cameras))['cameras'][a]
        left, top, right, bottom = [float(v) for v in b.split(',')]
        R, eye, m = np.array(c['R']), np.array(c['eye']), np.eye(4)
        for i, v in enumerate((R[0], -R[1], -R[2])):
            m[:3, i] = turn @ v
        m[:3, 3] = turn @ eye
        cam.matrix_world = Matrix(m.tolist())
        (W, H), span = c['size'], right - left
        cam.data.lens = c['f'] / span * 36
        cam.data.shift_x, cam.data.shift_y = ((left + right) / 2 - W / 2) / span, -((top + bottom) / 2 - H / 2) / span
        s.render.resolution_x, s.render.resolution_y = int(w), round(int(w) * (bottom - top) / span)
    indoors = a == 'cabin' or 'inside' in out
    s.view_settings.exposure = 2.4 if indoors else -.15
    for o in s.objects:                                    # the photograph was taken with the backs of the seats out of the way
        o.hide_render = a == 'cabin' and o.name.split('.')[0] in ('seat', 'head rest', 'rear seat', 'rear head rest', 'arm rest', 'shelf', 'belt')
    s.render.filepath = os.path.abspath(out)
    bpy.ops.render.render(write_still=True)
