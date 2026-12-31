"""Builds "Els Despullats" in Blender (5.2.6): a fine model baked onto a light one, for the game.

IN holds mh.obj (CC0, see public/people/SOURCE.md) and, for pictures from the solved cameras (--views 1,2,3,4), cameras.json of local/landmarks/despullats/.
blender --background --factory-startup --python scripts/landmarks/despullats_blender.py -- --in IN --out OUT [--draft] [--views street,face] [--size 1000] [--map 2048]
then DESPULLATS=OUT node scripts/landmarks/monuments.mjs despullats      and cwebp -q 90 -m 6 -resize 1024 1024 OUT/normal.png -o public/city/despullats_n.webp

The bodies are the base mesh of MakeHuman, bent to the joints of despullats.js, its muscles, hair and faces cut by the strokes below; cloth is laid in pleats.
Metres over the top of the stone as in despullats.js: x right, y up, z to the front. Lengths of the base mesh are decimetres. Deterministic: no chance in it.
"""
import argparse
import json
import math
import os
import sys
import time
import traceback

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

A = argparse.ArgumentParser()
A.add_argument('--in', dest='src'), A.add_argument('--out'), A.add_argument('--draft', action='store_true')
A.add_argument('--views', default='street,face'), A.add_argument('--size', type=int, default=1000), A.add_argument('--map', type=int, default=2048), A.add_argument('--keep', type=float, default=.0003)
A = A.parse_args(sys.argv[sys.argv.index('--') + 1:])
START = time.time()
say = lambda *a: print('=', f'{time.time() - START:.0f} s', *a, flush=True)
V = lambda *p: np.array(p, float)
unit = lambda a: a / max(np.linalg.norm(a), 1e-12)
ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---------------------------------------------------------------- the pose: joints of despullats.js, in metres
WOMAN = dict(
    pelvis=[-.16, 1.86, -.27], waist=[-.13, 2.04, -.27], chest=[-.1, 2.24, -.29], neck=[-.105, 2.47, -.29], head=[-.115, 2.735, -.2], look=[-.04, -.06, 1], crown=[0, 1, .02],
    lShoulder=[.135, 2.38, -.3], lElbow=[.31, 2.09, -.29], lWrist=[.16, 2.24, -.04], lTip=[-.01, 2.3, .1], lPalm=[-.3, -.8, -.5],
    rShoulder=[-.335, 2.37, -.31], rElbow=[-.47, 2.0, -.27], rWrist=[-.625, 1.86, .15], rTip=[-.42, 1.83, .42], rPalm=[.6, 0, -.8],
    lHip=[-.055, 1.81, -.27], lKnee=[.07, 1.28, -.21], lAnkle=[.19, .75, -.33], lToe=[.25, .71, -.1], rHip=[-.265, 1.83, -.27], rKnee=[-.25, 1.28, -.25], rAnkle=[-.22, .76, -.34], rToe=[-.26, .72, -.11])
DYING = dict(
    pelvis=[-.35, 1.42, .2], waist=[-.28, 1.63, .17], chest=[-.315, 1.9, .14], neck=[-.385, 2.13, .12], head=[-.59, 2.14, .21], look=[.3, -.72, .62], crown=[-.9, .12, .3],
    lShoulder=[-.135, 2.17, .09], lElbow=[.24, 2.13, -.02], lWrist=[.51, 2.02, -.08], lTip=[.54, 1.8, -.06], lPalm=[-.9, 0, -.4],
    rShoulder=[-.565, 1.95, .08], rElbow=[-.64, 1.56, .02], rWrist=[-.64, 1.23, .09], rTip=[-.64, 1.0, .14], rPalm=[.9, 0, -.3],
    lHip=[-.23, 1.38, .2], lKnee=[-.315, .84, .37], lAnkle=[-.27, .32, .3], lToe=[-.2, .18, .42], rHip=[-.455, 1.36, .19], rKnee=[-.46, .86, .27], rAnkle=[-.24, .27, .36], rToe=[-.2, .12, .54])
SITTING = dict(
    pelvis=[.12, .48, .12], waist=[.1, .67, .17], chest=[.08, .88, .24], neck=[.05, 1.1, .28], head=[.035, 1.3, .365], look=[.5, -.42, .8], crown=[-.62, 1, .42],
    lShoulder=[.29, 1.03, .22], lElbow=[.45, .79, .26], lWrist=[.52, 1.14, .19], lTip=[.33, 1.12, .3], lPalm=[-.1, -1, .1],
    rShoulder=[-.13, .97, .33], rElbow=[-.14, .62, .36], rWrist=[.12, .44, .48], rTip=[.2, .25, .55], rPalm=[.2, -.4, -.9],
    lHip=[.25, .45, .15], lKnee=[.57, .74, .21], lAnkle=[.27, .3, .4], lToe=[.42, .18, .52], rHip=[0, .43, .17], rKnee=[-.13, .29, .36], rAnkle=[.03, .14, .36], rToe=[-.03, .1, .47])
# thick: across the bones, against life; head, hand: their size; curl: how far fingers bend, degrees at each of the three joints, first to little finger; thumb
FIGURES = dict(
    woman=dict(joints=WOMAN, sex='woman', thick=1.4, head=1.45, hand=1.35, lCurl=[10, 14, 10], rCurl=[12, 18, 12]),
    dying=dict(joints=DYING, sex='man', thick=1.42, head=1.46, hand=1.4, lCurl=[22, 30, 20], rCurl=[14, 20, 14]),
    sitting=dict(joints=SITTING, sex='man', thick=1.38, head=1.48, hand=1.45, lCurl=[25, 40, 25], rCurl=[25, 30, 20]))

# ---------------------------------------------------------------- the base mesh
def read_base():
    v, faces, cubes, g = [], [], {}, ''
    for line in open(os.path.join(A.src, 'mh.obj')):
        t = line.split()
        if not t:
            continue
        if t[0] == 'v':
            v.append([float(x) for x in t[1:4]])
        elif t[0] == 'g':
            g = t[1]
        elif t[0] == 'f':
            f = [int(c.split('/')[0]) - 1 for c in t[1:]]
            if g == 'body':
                faces.append(f)
            elif g.startswith('joint-'):
                cubes.setdefault(g[6:], set()).update(f)
    v = np.array(v)
    return v[:13380], faces, {k: v[sorted(s)].mean(0) for k, s in cubes.items()}

def rest_bones(J):
    """name: (from, to), of the base mesh."""
    spine = [(J['l-upper-leg'] + J['r-upper-leg']) / 2, V(0, 2.13, .2), J['spine-1'], J['neck'], J['head'], J['head-2']]
    B = {n: (spine[i], spine[i + 1]) for i, n in enumerate(('hips', 'belly', 'chest', 'neck', 'head'))}
    for s in 'lr':
        j = lambda n: J[f'{s}-{n}']
        B.update({s + 'Clav': (j('clavicle'), j('shoulder')), s + 'Arm': (j('shoulder'), j('elbow')), s + 'Fore': (j('elbow'), j('hand')), s + 'Hand': (j('hand'), j('finger-3-1')),
                  s + 'Thigh': (j('upper-leg'), j('knee')), s + 'Shin': (j('knee'), j('ankle')), s + 'Foot': (j('ankle'), j('foot-2'))})
        for f in range(1, 6):
            for i in range(1, 4):
                B[f'{s}F{f}{i}'] = (j(f'finger-{f}-{i}'), j(f'finger-{f}-{i + 1}'))
    return B

def to_object(name, v, faces):
    m = bpy.data.meshes.new(name)
    m.from_pydata(np.asarray(v).tolist(), [], np.asarray(faces).tolist() if isinstance(faces, np.ndarray) else faces)
    o = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(o)
    return o

def alone(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o

def points(m):
    p = np.empty(len(m.vertices) * 3, np.float32)
    m.vertices.foreach_get('co', p)
    return p.reshape(-1, 3).astype(float)

def triangles(m):
    m.calc_loop_triangles()
    t = np.empty(len(m.loop_triangles) * 3, np.int32)
    m.loop_triangles.foreach_get('vertices', t)
    return t.reshape(-1, 3)

def weighted_base(level):
    """Points, faces and weights of the smooth base mesh; the weights from Blender's bone heat."""
    v, faces, J = read_base()
    bones = rest_bones(J)
    o = to_object('base', v, faces)
    rig = bpy.data.objects.new('rig', bpy.data.armatures.new('rig'))
    bpy.context.collection.objects.link(rig)
    alone(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (a, b) in bones.items():
        e = rig.data.edit_bones.new(n)
        e.head, e.tail = a, b
    bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(True)
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    o.modifiers.clear()
    o.parent = None
    s = o.modifiers.new('s', 'SUBSURF')
    s.levels = level
    alone(o)
    bpy.ops.object.modifier_apply(modifier='s')
    m = o.data
    names = [g.name for g in o.vertex_groups]
    w = np.zeros((len(m.vertices), len(names)))
    for p in m.vertices:
        for g in p.groups:
            w[p.index, g.group] = g.weight
    lost = (w.sum(1) < 1e-6).sum()
    say('base', len(w), 'points,', lost, 'without weight')
    p, f = points(m), [list(q.vertices) for q in m.polygons]
    edges = np.empty(len(m.edges) * 2, np.int32)
    m.edges.foreach_get('vertices', edges)
    for x in (o, rig):
        bpy.data.objects.remove(x)
    return p, f, edges.reshape(-1, 2), w / np.maximum(w.sum(1, keepdims=True), 1e-9), names, bones, J

# ---------------------------------------------------------------- bending it
def frame(way, side):
    """Columns: side, way, and what stands square on both."""
    t = unit(way)
    s = unit(side - t * (side @ t))
    return np.stack([s, t, np.cross(s, t)], 1)

def spin(axis, a):
    return np.array(Matrix.Rotation(a, 3, Vector(axis)))

def twist(R, axis):
    """How far R turns about an axis."""
    q = Matrix(R.tolist()).to_quaternion()
    a = 2 * math.atan2(V(q.x, q.y, q.z) @ axis, q.w)
    return (a + math.pi) % (2 * math.pi) - math.pi

def smooth(x, edges, times, k=0.5):
    n = np.bincount(edges.ravel(), minlength=len(x)).astype(float)[:, None]
    for _ in range(times):
        s = np.stack([np.bincount(edges[:, 0], x[edges[:, 1], c], len(x)) + np.bincount(edges[:, 1], x[edges[:, 0], c], len(x)) for c in range(x.shape[1])], 1)
        x = x + k * (s / n - x)
    return x

def bend(fig, base, shaped):
    """The base mesh with the shape `shaped`, bent to the joints of a figure; also what carries a point of the head along."""
    p0, faces, edges, w, names, bones, J = base
    j, k = {n: V(*q) for n, q in fig['joints'].items()}, fig['thick'] / 10
    T = {}   # bone: (rest from, matrix, to, twist at the end, length)
    def put(n, a, b, R, c=k, end=0.0, start=0.0):
        """R turns rest to pose; along the bone it is stretched to fit."""
        a0, b0 = bones[n]
        t = unit(b0 - a0)
        S = c * np.eye(3) + (np.linalg.norm(b - a) / np.linalg.norm(b0 - a0) - c) * np.outer(t, t)
        T[n] = (a0, R @ S, a, start, end, t, np.linalg.norm(b0 - a0), unit(b - a), R)
    turn = lambda n, a, b, s0, s1: frame(b - a, s1) @ frame(bones[n][1] - bones[n][0], s0).T
    hip, shoulder, X = j['lHip'] - j['rHip'], j['lShoulder'] - j['rShoulder'], V(1, 0, 0)
    mid = (j['lHip'] + j['rHip']) / 2
    put('hips', mid, j['waist'], turn('hips', mid, j['waist'], X, hip))
    R = turn('belly', j['waist'], j['chest'], X, hip)
    put('belly', j['waist'], j['chest'], R, end=twist(turn('belly', j['waist'], j['chest'], X, shoulder) @ R.T, unit(j['chest'] - j['waist'])))
    put('chest', j['chest'], j['neck'], turn('chest', j['chest'], j['neck'], X, shoulder))
    y = unit(j['crown'])
    z = unit(j['look'] - y * (j['look'] @ y))
    H, h, middle = np.stack([np.cross(y, z), y, z], 1), fig['head'] / 10, V(0, 7.36, .52)
    head = lambda q: j['head'] + (np.asarray(q) - middle) @ H.T * h
    a0, b0 = bones['head']
    T['head'] = (a0, H * h, head(a0), 0, 0, unit(b0 - a0), 1, y, H)
    a, b = j['neck'], head(a0)
    R = turn('neck', a, b, X, shoulder)
    put('neck', a, b, R, end=twist(H @ R.T, unit(b - a)), c=k * 1.02)
    for s, q in (('l', 1), ('r', -1)):
        P = lambda n: j[s + n]
        chest = T['chest']
        a = chest[2] + chest[1] @ (bones[s + 'Clav'][0] - chest[0])
        up, front = unit(j['neck'] - j['chest']), chest[8] @ V(0, 0, 1)
        put(s + 'Clav', a, P('Shoulder'), turn(s + 'Clav', a, P('Shoulder'), V(0, 0, 1), front))
        A0, F0 = bones[s + 'Arm'], bones[s + 'Fore']
        hinge0, hinge = np.cross(A0[1] - A0[0], F0[1] - F0[0]), np.cross(P('Elbow') - P('Shoulder'), P('Wrist') - P('Elbow'))
        Ra = turn(s + 'Arm', P('Shoulder'), P('Elbow'), hinge0, hinge)
        put(s + 'Arm', P('Shoulder'), P('Elbow'), Ra, start=np.clip(twist(T[s + 'Clav'][8] @ Ra.T, unit(P('Elbow') - P('Shoulder'))), -1.2, 1.2) * .7)
        Rf = turn(s + 'Fore', P('Elbow'), P('Wrist'), hinge0, hinge)
        # hand: the way of the middle finger and the side the palm looks to
        a0, b0 = bones[s + 'Hand']
        across0 = J[f'{s}-finger-5-1'] - J[f'{s}-finger-2-1']
        palm0 = unit(np.cross(b0 - a0, across0))
        palm0 *= np.sign(palm0 @ (J[f'{s}-finger-3-4'] - J[f'{s}-finger-3-1']))
        way = P('Tip') - P('Wrist')
        Rh, c = frame(way, P('Palm')) @ frame(b0 - a0, palm0).T, fig['hand'] / 10
        T[s + 'Hand'] = (a0, Rh * c, P('Wrist'), 0, 0, unit(b0 - a0), 1, unit(way), Rh)
        put(s + 'Fore', P('Elbow'), P('Wrist'), Rf, end=twist(Rh @ Rf.T, unit(P('Wrist') - P('Elbow'))))
        for f in range(1, 6):
            parent = T[s + 'Hand']
            own = unit(bones[f'{s}F{f}2'][1] - bones[f'{s}F{f}1'][0])
            G = parent[8]
            if f > 1:   # the base mesh spreads its fingers: together again
                goal = unit(b0 - a0) * .75 + own * .25
                ax = np.cross(own, unit(goal))
                G = G @ (spin(unit(ax), math.asin(min(1, np.linalg.norm(ax)))) if np.linalg.norm(ax) > 1e-6 else np.eye(3))
            axis = unit(np.cross(unit(b0 - a0), palm0))
            for i in (1, 2, 3):
                a0f, b0f = bones[f'{s}F{f}{i}']
                a = parent[2] + parent[1] @ (a0f - parent[0])
                angle = math.radians(fig[s + 'Curl'][i - 1] * (.35 if f == 1 else .8 + .12 * f))
                G = G @ spin(axis, angle) if f > 1 else G @ spin(axis, angle * .5)
                parent = T[f'{s}F{f}{i}'] = (a0f, G * c, a, 0, 0, unit(b0f - a0f), 1, unit(b0f - a0f), G)
        a, b, c_ = P('Hip'), P('Knee'), P('Ankle')
        bow = b - (a + c_) / 2
        fore = unit(bow) if np.linalg.norm(bow) > .04 else T['hips'][8] @ V(0, 0, 1)
        side = lambda way: np.cross(-unit(way), fore)
        Rt, Rs = turn(s + 'Thigh', a, b, X, side(b - a)), turn(s + 'Shin', b, c_, X, side(c_ - b))
        put(s + 'Thigh', a, b, Rt, start=np.clip(twist(T['hips'][8] @ Rt.T, unit(b - a)), -1.2, 1.2) * .7)
        a0, b0 = bones[s + 'Foot']
        way = P('Toe') - c_
        Rk = frame(way, np.cross(V(0, 1, 0), way)) @ frame(b0 - a0, np.cross(V(0, 1, 0), b0 - a0)).T
        T[s + 'Foot'] = (a0, Rk * k, c_, 0, 0, unit(b0 - a0), 1, unit(way), Rk)
        put(s + 'Shin', b, c_, Rs, end=np.clip(twist(Rk @ Rs.T, unit(c_ - b)), -.9, .9))
    p, M = np.zeros_like(shaped), np.zeros((len(shaped), 3, 3))
    for i, n in enumerate(names):
        on = np.nonzero(w[:, i] > 1e-5)[0]
        a0, m, a, start, end, t0, length, t1, _ = T[n]
        d = shaped[on] - a0
        q, N = a + d @ m.T, np.repeat(m[None], len(on), 0)
        if start or end:
            f = np.clip(d @ t0 / length, 0, 1)
            g = start * (1 - f) ** 2 + end * f ** 1.3
            K = np.array([[0, -t1[2], t1[1]], [t1[2], 0, -t1[0]], [-t1[1], t1[0], 0]])
            Q = np.eye(3) + np.sin(g)[:, None, None] * K + (1 - np.cos(g))[:, None, None] * (K @ K)
            q, N = a + np.einsum('nij,nj->ni', Q, q - a), Q @ N
        p[on] += w[on, i:i + 1] * q
        M[on] += w[on, i][:, None, None] * N
    # joints fold and lose volume: the bent shape is smoothed and gets back what smoothing took from the straight one
    times = 24
    low = smooth(shaped, edges, times)
    M = smooth(M.reshape(-1, 9), edges, times).reshape(-1, 3, 3)
    grow = np.abs(np.linalg.det(M)) ** (1 / 3)
    M = M / np.maximum(grow, 1e-6)[:, None, None] * np.maximum(grow, k * .9)[:, None, None]
    return smooth(p, edges, times) + np.einsum('nij,nj->ni', M, shaped - low), head, T

# ---------------------------------------------------------------- volumes
SPHERE = None
def ball(c, r, R=np.eye(3)):
    global SPHERE
    if SPHERE is None:
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=4, radius=1)
        SPHERE = np.array([q.co for q in b.verts]), [[q.index for q in f.verts] for f in b.faces]
        b.free()
    return np.asarray(c) + SPHERE[0] * np.asarray(r) @ np.asarray(R).T, SPHERE[1]

def join(parts):
    v, f, n = [], [], 0
    for i, (p, q) in enumerate(parts):
        if not np.isfinite(p).all() or max(max(g) for g in q) >= len(p) or np.abs(p).max() > 9:
            raise ValueError(f'part {i}: {len(p)} points, up to {np.abs(p).max()}, {(~np.isfinite(p)).sum()} not finite')
        v.append(p)
        f += [[i + n for i in g] for g in q]
        n += len(p)
    return np.concatenate(v), f

def fuse(name, parts, cell):
    """One skin over all."""
    o = to_object(name, *join(parts))
    o.data.remesh_voxel_size, o.data.remesh_voxel_adaptivity = cell, 0
    alone(o)
    bpy.ops.object.voxel_remesh()
    return o

# ---------------------------------------------------------------- pictures
def bronze():
    m = bpy.data.materials.new('bronze')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value, b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = (.06, .056, .05, 1), .35, .5
    return m

def studio():
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = bpy.context.preferences.addons['cycles'].preferences
    c.compute_device_type = 'OPTIX'
    c.get_devices()
    for d in c.devices:
        d.use = d.type == 'OPTIX'
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising, s.cycles.seed = 'GPU', 48, True, 1
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('sky')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value, w.node_tree.nodes['Background'].inputs[1].default_value = (.62, .75, .95, 1), 1.1
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 6, .03
    bpy.context.collection.objects.link(sun)
    stone = to_object('stone', *join([(V(0, -.85, 0) + np.array([[x, y, z] for x in (-.815, .815) for y in (-.85, .85) for z in (-.63, .63)]), [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])]))
    m = bpy.data.materials.new('stone')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.6, .55, .45, 1)
    stone.data.materials.append(m)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    bpy.context.collection.objects.link(cam)
    s.camera = cam
    return sun, cam

CAMS = json.load(open(os.path.join(A.src, 'cameras.json')))['cams'] if os.path.exists(os.path.join(A.src, 'cameras.json')) else []
# what is cut from each picture, of a frame 1200 high: x, y, wide, high; the first of a frame 1600 wide, the others 900
CROP = [(700, 200, 360, 480), (290, 180, 240, 420), (220, 20, 400, 600), (310, 180, 270, 470), (90, 70, 790, 1090)]
SUNS = [(-.5, .7, .6), (.2, .75, .7), (.4, .8, -.5), (.3, .75, .7), (-.45, .7, .7)]
# near views: eye, looks at, degrees, size; the last from the street, 1.7 m over the ground (the stone stands 1.9 m over it) and 6 m away
NEAR = {'face': ((-.05, 2.75, 1.1), (-.115, 2.73, -.2), 28, (800, 900)), 'chest': ((-.1, 1.9, 2.6), (-.2, 1.95, 0), 30, (1000, 900)), 'sit': ((.35, .75, 2.6), (.15, .75, 0), 34, (1000, 900)), 'hand': ((1.6, 1.9, 1.6), (.3, 1.75, 0), 32, (900, 900)), 'back': ((-1.6, 1.8, -2.6), (-.1, 1.6, 0), 42, (900, 1000)), 'street': ((-1.6, -.2, 5.8), (0, 1.2, 0), 32, (1000, 1200))}

def shoot(cam, sun, tag, views):
    s = bpy.context.scene
    for v in views:
        r = s.render
        if v.isdigit():
            i, c = int(v), CAMS[int(v)]
            x, y, w, h = CROP[i]
            W, k = (1600 if i == 0 else 900), A.size / h
            M = Matrix(np.array(c['m']).T.tolist()).to_4x4()
            M.translation = c['pos']
            r.resolution_x, r.resolution_y, r.use_border, r.use_crop_to_border = int(W * k), int(1200 * k), True, True
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x / W, (x + w) / W, 1 - (y + h) / 1200, 1 - y / 1200
            fov, light = c['fov'], SUNS[i]
        else:
            eye, at, fov, (r.resolution_x, r.resolution_y) = NEAR[v]
            z = unit(V(*eye) - V(*at))
            x = unit(np.cross(V(0, 1, 0), z))
            M = Matrix(np.stack([x, np.cross(z, x), z], 1).tolist()).to_4x4()
            M.translation, r.use_border, light = eye, False, (-.45, .7, .7) if v != 'back' else (-.4, .7, -.6)
        cam.matrix_world = M
        cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = 'VERTICAL', math.radians(fov), .01
        sun.rotation_mode, sun.rotation_quaternion = 'QUATERNION', Vector(light).to_track_quat('Z', 'Y')
        r.filepath, r.image_settings.file_format = os.path.join(A.out, f'{tag}_{v}.png'), 'PNG'
        bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- shaping the straight body
LIMBS = dict(man=dict(Arm=1.45, Fore=1.42, Thigh=1.2, Shin=1.24, neck=1.22, Clav=1.12, F=1.12, Foot=1.1, Hand=1.12), woman=dict(Arm=1.42, Fore=1.32, Thigh=1.26, Shin=1.3, neck=1.28, Clav=1.05, F=1.08, Foot=1.08, Hand=1.05))

class Clay:
    """The straight smooth body under the hands: strokes and plates laid on its skin. Everything on the left (x > 0) is done on the right too."""

    def __init__(self, base, sex):
        self.p, self.faces, self.edges, self.w, self.names, self.bones, self.J = base
        self.p, self.sex, self.at = self.p.copy(), sex, {n: i for i, n in enumerate(self.names)}
        self.tri = np.array([[f[0], f[1], f[2]] for f in self.faces] + [[f[0], f[2], f[3]] for f in self.faces if len(f) == 4])
        self.feel()

    def of(self, *names):
        return sum(self.w[:, i] for n, i in self.at.items() if n in names or n[1:] in names or (n[1:2] == 'F' and n[1:] != 'Fore' and n[1:] != 'Foot' and 'F' in names))

    def feel(self):
        """Normals and the surface to lay strokes on."""
        a, b, c = (self.p[self.tri[:, i]] for i in range(3))
        n = np.cross(b - a, c - a)
        self.n = np.stack([sum(np.bincount(self.tri[:, i], n[:, k], len(self.p)) for i in range(3)) for k in range(3)], 1)
        self.n /= np.maximum(np.linalg.norm(self.n, axis=1, keepdims=True), 1e-12)
        self.tree = BVHTree.FromPolygons(self.p.tolist(), self.tri.tolist())

    def hit(self, a, way):
        q, n, *_ = self.tree.ray_cast(Vector(a), Vector(way))
        return (V(*q), V(*n)) if q else (V(*a), -V(*way))

    def front(self, x, y):
        return self.hit((x, y, 4), (0, 0, -1))

    def back(self, x, y):
        return self.hit((x, y, -4), (0, 0, 1))

    def limb(self, bone, t, angle):
        """On the skin of a left limb, t along it; angle 0 to the front, 90 outwards, 180 behind."""
        a, b = self.bones['l' + bone]
        way = unit(b - a)
        z = unit(V(0, 0, 1) - way * way[2])
        x = np.cross(way, z)
        x *= np.sign(x[0])
        d, c = z * math.cos(math.radians(angle)) + x * math.sin(math.radians(angle)), a + (b - a) * t
        q, n = self.hit(c + d * 1.6, -d)
        return q, n

    def lay(self, dist, normal, h, r, soft=1.0):
        k = np.clip(1 - (dist / r) ** 2, 0, 1) ** (2 * soft)
        return (h * k * np.clip((self.n @ normal) * 2.5 + .2, 0, 1))[:, None] * self.n

    def stroke(self, spots, r, h, soft=1.0, both=True):
        """A ridge (h > 0) or a groove through spots of the skin, r wide to each side; thin at its ends."""
        out = np.zeros_like(self.p)
        for q in ((1, -1) if both else (1,)):
            S = np.array([a for a, _ in spots]) * V(q, 1, 1)
            N = unit(np.mean([b for _, b in spots], 0) * V(q, 1, 1))
            # a soft line through the spots
            u = np.linspace(0, len(S) - 1, int(np.linalg.norm(np.diff(S, axis=0), axis=1).sum() / r * 9) + 2) if len(S) > 1 else np.zeros(1)
            if len(S) > 1:
                i = np.clip(u.astype(int), 0, len(S) - 2)
                f, P = (u - i)[:, None], np.concatenate([2 * S[:1] - S[1:2], S, 2 * S[-1:] - S[-2:-1]])
                L = .5 * (2 * P[i + 1] + (P[i + 2] - P[i]) * f + (2 * P[i] - 5 * P[i + 1] + 4 * P[i + 2] - P[i + 3]) * f ** 2 + (3 * (P[i + 1] - P[i + 2]) + P[i + 3] - P[i]) * f ** 3)
            else:
                L = S
            near = np.nonzero(((self.p > L.min(0) - r) & (self.p < L.max(0) + r)).all(1))[0]
            d = np.linalg.norm(self.p[near][:, None] - L[None], axis=2)
            j = d.argmin(1)
            t = j / max(len(L) - 1, 1)
            wide = r * (.55 + .45 * np.sin(np.pi * np.clip(t, .08, .92)) if len(S) > 1 else 1)
            k = np.clip(1 - (d.min(1) / wide) ** 2, 0, 1) ** (2 * soft) * np.clip((self.n[near] @ N) * 2.5 + .3, 0, 1)
            if q == 1 or np.abs(S[:, 0]).max() > 1e-6:
                out[near] += (h * k)[:, None] * self.n[near]
        self.p += out

    def plate(self, corners, h, soft, side=1, z0=-9):
        """Raises what lies within a drawn outline (x, y) seen from the front (side 1) or from behind (-1), with an edge `soft` wide."""
        P = np.array(corners, float)
        out = np.zeros(len(self.p))
        for q in (1, -1):
            X = self.p[:, :2] * V(q, 1)
            inside, dist = np.zeros(len(X), bool), np.full(len(X), 9.)
            for a, b in zip(P, np.roll(P, -1, 0)):
                e, d = b - a, X - a
                dist = np.minimum(dist, np.linalg.norm(d - e * np.clip(d @ e / (e @ e), 0, 1)[:, None], axis=1))
                with np.errstate(divide='ignore', invalid='ignore'):
                    inside ^= ((a[1] > X[:, 1]) != (b[1] > X[:, 1])) & (X[:, 0] < e[0] * (X[:, 1] - a[1]) / (e[1] if e[1] else 1e-9) + a[0])
            out = np.maximum(out, np.where(inside, ease(dist, 0, soft), 0))
        on = ease(self.n[:, 2] * side, -.05, .35) * self.of('hips', 'belly', 'chest', 'Clav', 'Arm', 'Thigh').clip(0, 1) * (self.p[:, 2] > z0)
        self.p += (h * out * on)[:, None] * self.n

    def push(self, c, r, by, both=True):
        """Pulls the skin about a place, as with a thumb."""
        for q in ((1, -1) if both and abs(c[0]) > 1e-6 else (1,)):
            d = np.linalg.norm((self.p - V(*c) * V(q, 1, 1)) / np.asarray(r, float), axis=1)
            self.p += (np.clip(1 - d ** 2, 0, 1) ** 2)[:, None] * V(*by) * V(q, 1, 1)

    def thicken(self):
        out = np.zeros_like(self.p)
        for n, i in self.at.items():
            key = n[1:] if n[0] in 'lr' else n
            f = LIMBS[self.sex].get(key) or (LIMBS[self.sex]['F'] if key[:1] == 'F' and key[1:].isdigit() else 0)
            if f:
                a, b = self.bones[n]
                t = unit(b - a)
                d = self.p - a
                out += (self.w[:, i] * (f - 1))[:, None] * (d - np.outer(d @ t, t))
        self.p += out

def face(c, man):
    """A straight nose from the brow, heavy lids, a small full mouth, a firm jaw."""
    c.push((0, 7.34, 1.5), (.13, .3, .3), (0, 0, .1)), c.push((0, 7.08, 1.62), (.12, .3, .25), (0, 0, .06)), c.push((0, 6.93, 1.68), (.13, .1, .15), (0, -.03, .02))
    c.push((.17, 6.9, 1.5), (.1, .12, .2), (-.045, 0, 0)), c.push((0, 7.75, 1.5), (.7, .4, .4), (0, 0, -.05))
    c.feel()
    c.stroke([c.front(.12, 7.44), c.front(.33, 7.48), c.front(.56, 7.36)], .1, .045 if man else .03)
    c.stroke([c.front(.16, 7.3), c.front(.31, 7.37), c.front(.46, 7.29)], .035, .022), c.stroke([c.front(.17, 7.24), c.front(.32, 7.19), c.front(.46, 7.25)], .032, .014)
    c.stroke([c.front(.17, 7.41), c.front(.32, 7.425), c.front(.5, 7.34)], .035, -.018)
    c.push((.26, 6.62, 1.45), (.16, .16, .25), (-.045, 0, 0)), c.push((0, 6.55, 1.56), (.25, .1, .2), (0, 0, .015)), c.stroke([c.front(0, 6.4), c.front(.1, 6.41)], .1, -.012)
    c.push((0, 6.24, 1.45), (.3, .2, .35), (0, -.03, .07)), c.push((.5, 6.45, .95), (.3, .35, .5), (.07 if man else .06, -.03, 0))
    c.push((.52, 6.95, 1.2), (.3, .3, .4), (-.035, 0, -.02))
    if man:
        c.stroke([c.front(.25, 6.95), c.front(.36, 6.75), c.front(.38, 6.6)], .09, -.015), c.push((.48, 7.15, 1.3), (.22, .15, .25), (.03, 0, .04))

def man(c, dying=False):
    """The dying one hangs: a flatter breast, the arch of the ribs over a full belly, the muscles of it slack."""
    breast, fields, belly, waist = (.07, .06, .3, .02) if dying else (.13, .14, .19, .12)
    trunk = c.of('hips', 'belly', 'chest')
    # the breast of the base mesh goes, a broad chest over narrow hips comes
    x, y, z = c.p.T
    flat = 1.2 - .3 * (x / 1.35) ** 2 - .05 * (y - 4) ** 2 - .12 * ease(y, 4.6, 5.6)
    k = ease(y, 2.9, 3.5) * (1 - ease(y, 4.9, 5.5)) * ease(z, .35, .8) * (1 - ease(np.abs(x), 1.25, 1.6)) * trunk
    c.p[:, 2] += k * (np.minimum(flat, z + .1) - z)
    c.p[:, 0] *= 1 + trunk * (.14 + .1 * ease(y, 2.2, 4.3) - waist * (1 - ease(y, .8, 2.4)))
    c.p[:, 2] -= trunk * .2 * (1 - ease(y, -.2, 1.2)) * (z < -.3) * (z + .3)
    c.p = c.p + (smooth(c.p, c.edges, 30) - c.p) * (k * .9)[:, None]
    c.thicken(), c.feel()
    F, L = c.front, c.limb
    c.plate([(.05, 3.72), (.05, 4.95), (.75, 5.3), (1.5, 5.1), (1.75, 4.7), (1.42, 4.1), (1.0, 3.72), (.5, 3.6)], breast, .4 if dying else .26)
    c.feel()
    c.stroke([F(.0, 3.6), F(.5, 3.5), F(1.0, 3.62), F(1.4, 3.98)], .17, -.6 * breast), c.stroke([F(0, 5.0), F(0, 4.4), F(0, 3.75)], .13, -.035, both=False)
    c.stroke([F(.78, 3.98)], .06, .035)
    # the arch of the ribs, the straight muscle in its fields, the flanks that lie over the hip
    c.stroke([F(.1, 3.42), F(.5, 3.2), F(.85, 2.75), F(1.0, 2.25)], .19, .11), c.stroke([F(.12, 3.22), F(.45, 2.98), F(.72, 2.55), F(.78, 2.2)], .13, -.075)
    for y1, y0, w in ((3.3, 2.92, .42), (2.82, 2.36, .52), (2.26, 1.72, .54)):
        c.plate([(.05, y0), (.05, y1), (w, y1 - .08), (w + .04, y0 + .04)], fields, .2)
    c.plate([(0, -.1), (0, 1.62), (.55, 1.62), (.85, 1.3), (.8, .8), (.45, .15)], belly, .5 if dying else .4)
    c.stroke([F(0, 3.4), F(0, 2.4), F(0, 1.9)], .1, -.045, both=False), c.stroke([F(.62, 2.8), F(.68, 2.1), F(.75, 1.6)], .15, -.08)
    c.plate([(.78, 1.35), (.8, 2.3), (1.2, 2.75), (1.9, 2.4), (1.9, 1.35), (1.3, 1.08)], .17, .3)
    c.feel()
    c.stroke([F(1.45, 1.12), F(1.08, .92), F(.72, .4), F(.3, -.05)], .17, -.09), c.stroke([F(.55, -.02), F(.25, -.14), F(0, -.17)], .16, .04)
    for i in range(4):   # the saw along the ribs
        a = V(1.02 + .04 * i, 3.38 - .3 * i)
        c.stroke([F(*a), F(a[0] + .22, a[1] + .16)], .14, .085)
    for i in range(3):
        c.stroke([F(1.0 + .05 * i, 3.2 - .3 * i), F(1.3 + .03 * i, 3.4 - .3 * i)], .09, -.035)
    # collar bones, throat, back
    c.stroke([F(.12, 5.42), F(.6, 5.5), F(1.2, 5.62)], .12, .05), c.stroke([F(.35, 5.62), F(.8, 5.72)], .16, -.04), c.stroke([F(.08, 5.5), F(.3, 6.0)], .12, .06), c.stroke([F(0, 5.52)], .15, -.05, both=False)
    B = c.back
    c.stroke([B(0, 5.2), B(0, 3.5), B(0, 1.6)], .16, -.08, both=False), c.stroke([B(.32, 1.4), B(.36, 2.6), B(.4, 3.6)], .28, .08)
    c.plate([(.3, 4.0), (.45, 5.2), (1.2, 5.3), (1.5, 4.6), (.9, 3.9)], .1, .3, side=-1), c.plate([(.5, 2.4), (.9, 3.8), (1.6, 4.4), (1.7, 3.6), (1.2, 2.4)], .1, .3, side=-1)
    limbs(c, 1.35)

def limbs(c, k):
    L = c.limb
    c.feel()
    c.stroke([L('Arm', .02, 60), L('Arm', .22, 75), L('Arm', .42, 85)], .42, .14 * k), c.stroke([L('Arm', .3, 40), L('Arm', .46, 72)], .11, -.05 * k), c.stroke([L('Arm', .3, 130), L('Arm', .46, 95)], .11, -.05 * k)
    c.stroke([L('Arm', .42, 5), L('Arm', .62, 0), L('Arm', .8, 0)], .25, .12 * k), c.stroke([L('Arm', .3, 170), L('Arm', .5, 165), L('Arm', .68, 165)], .27, .1 * k), c.stroke([L('Arm', .5, 80), L('Arm', .9, 80)], .12, -.05 * k), c.stroke([L('Arm', .5, -75), L('Arm', .9, -75)], .12, -.05 * k)
    c.stroke([L('Fore', .05, 60), L('Fore', .25, 60), L('Fore', .5, 45)], .24, .1 * k), c.stroke([L('Fore', .08, -70), L('Fore', .3, -60)], .22, .07 * k)
    c.stroke([L('Thigh', .1, 25), L('Thigh', .45, 15), L('Thigh', .75, 5)], .38, .09 * k), c.stroke([L('Thigh', .6, -45), L('Thigh', .8, -45), L('Thigh', .9, -35)], .24, .12 * k), c.stroke([L('Thigh', .45, 65), L('Thigh', .7, 60), L('Thigh', .84, 50)], .24, .09 * k)
    c.stroke([L('Thigh', .02, 40), L('Thigh', .3, -25), L('Thigh', .6, -75)], .2, -.045 * k), c.stroke([L('Thigh', .3, 95), L('Thigh', .8, 95)], .2, -.05 * k)
    c.stroke([L('Shin', -.03, 0), L('Shin', .05, 0)], .2, .08), c.stroke([L('Shin', .04, -45)], .13, -.06 * k), c.stroke([L('Shin', .04, 45)], .13, -.06 * k), c.stroke([L('Shin', .12, 0)], .1, .05)
    c.stroke([L('Shin', .15, -12), L('Shin', .5, -8), L('Shin', .85, -5)], .13, .04 * k), c.stroke([L('Shin', .15, -140), L('Shin', .32, -140)], .3, .1 * k), c.stroke([L('Shin', .15, 150), L('Shin', .3, 150)], .28, .08 * k), c.stroke([L('Shin', .5, -120), L('Shin', .56, 180), L('Shin', .5, 120)], .1, -.05 * k)
    for s in ('l', 'r'):   # sinews of the hand, knuckles
        for f in range(2, 6):
            a, b = c.bones['l' + 'Hand'][0], c.bones[f'lF{f}1'][0]
            up = unit(np.cross(c.J['l-finger-5-1'] - c.J['l-finger-2-1'], c.bones['lHand'][1] - a))
            up *= -np.sign(up @ (c.J['l-finger-3-4'] - c.J['l-finger-3-1']))
            if s == 'l':
                c.stroke([c.hit(a + (b - a) * t + up * .6, -up) for t in (.45, .75, 1)], .055, .028), c.stroke([c.hit(b + up * .6, -up)], .1, .035)

def woman(c):
    x, y, z = c.p.T
    trunk = c.of('hips', 'belly', 'chest')
    c.p[:, 0] *= 1 + trunk * (.1 * ease(y, 3.4, 5) + .05 + .05 * (1 - ease(y, 1, 2)))
    c.thicken()
    c.push((.8, 3.85, 1.4), (.75, .8, .8), (.02, .25, .1)), c.push((0, 1.0, 1.4), (1, 1, .6), (0, 0, .08))
    c.feel()
    F, B = c.front, c.back
    c.stroke([F(.8, 4.0)], .07, .035), c.stroke([F(.12, 5.42), F(.6, 5.5), F(1.2, 5.62)], .08, .04), c.stroke([F(.35, 5.62), F(.8, 5.72)], .16, -.02), c.stroke([F(.08, 5.5), F(.3, 6.0)], .14, .03)
    c.stroke([B(0, 5.2), B(0, 3.5), B(0, 1.9)], .28, -.05, both=False), c.stroke([B(.3, 1.35)], .16, -.05), c.plate([(.35, 4.1), (.5, 5.1), (1.1, 5.2), (1.3, 4.5), (.9, 4.0)], .05, .35, side=-1)
    limbs(c, .3)

# ---------------------------------------------------------------- hair, in the measure of the base mesh
def curl(c, out, r, turn=1):
    """A lock wound up like a snail."""
    n = unit(out)
    a = unit(np.cross(n, V(0, 1, .2)))
    b = np.cross(n, a) * turn
    path = [c + (a * math.cos(t) + b * math.sin(t)) * r * (.72 - .09 * t) + n * r * (.1 + .1 * t) for t in np.linspace(0, 5.6, 22)]
    return [rope(path, [r * .4 * (1 - .4 * i / 21) for i in range(22)]), ball(c - n * r * .2, [r * .85] * 3)]

def rope(path, radii, side=None, flat=1.0, n=12):
    """A closed tube; `flat` makes it lower across than along `side`."""
    P, v = np.array(path, float), []
    s = np.asarray(side, float) if side is not None else None
    for i, q in enumerate(P):
        t = unit(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])
        if s is None:
            s = V(1, 0, 0) if abs(t[0]) < .8 else V(0, 0, 1)
        s = unit(s - t * (s @ t))
        u = np.cross(t, s)
        for a in np.arange(n) * 2 * np.pi / n:
            v.append(q + radii[i] * (s * math.cos(a) + u * math.sin(a) * flat))
    m = len(P)
    f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)]
    return np.array(v), f + [list(range(n))[::-1], [(m - 1) * n + j for j in range(n)]]

def cap(c, line, up, strands, deep):
    """Hair close to the skull: the skin above a hairline `line(angle)` lifted by `up`, combed from the crown in `strands`."""
    head = c.of('head') + c.of('neck')
    d = c.p - V(0, 7.5, .5)
    a = np.arctan2(d[:, 0], d[:, 2])
    e = np.array([line(q) for q in np.linspace(-np.pi, np.pi, 181)])
    k = ease(c.p[:, 1] - np.interp(a, np.linspace(-np.pi, np.pi, 181), e), -.03, .05) * np.clip(head, 0, 1)
    top = np.hypot(d[:, 0], d[:, 2])
    comb = np.abs(np.sin(a * strands / 2 + 1.1 * np.sin(d[:, 1] * 3 + a * 3)))
    c.p += (k * (up + deep * (comb - .5) * ease(top, .15, .5)))[:, None] * c.n

def hair(c, kind):
    out = []
    if kind == 'dying':   # cropped, a low edge about the skull
        cap(c, lambda a: 7.95 - .65 * ease(abs(a), .7, 1.3) - .55 * ease(abs(a), 1.6, 2.2), .022, 90, .006)
        return out
    lady = kind == 'woman'
    if lady:
        ear = (np.abs(c.p[:, 0]) > .7) & (c.p[:, 1] > 6.75) & (c.p[:, 1] < 7.45) & (c.of('head') > .5)
        c.p[ear, 0] = np.sign(c.p[ear, 0]) * (.7 + .15 * (np.abs(c.p[ear, 0]) - .7))
    line = (lambda a: 7.82 - .75 * ease(abs(a), .75, 1.25) - .8 * ease(abs(a), 1.5, 2.1)) if lady else (lambda a: 7.84 - .5 * ease(abs(a), .8, 1.3) - .5 * ease(abs(a), 1.6, 2.3))
    cap(c, line, .15 if lady else .1, 64, .04)
    c.feel()
    n = 15 if lady else 19
    for i in range(n):   # the fringe
        a = (i / (n - 1) - .5) * (2.3 if lady else 3.6)
        q, m = c.hit(V(0, line(a) + .02, .5) + V(math.sin(a), 0, math.cos(a)) * 3, -V(math.sin(a), 0, math.cos(a)))
        out += curl(q, m + V(0, -.25, 0), (.1 if lady else .09), 1 if i % 2 else -1)
    if lady:
        for q in (-1, 1):   # curls before and behind the ears down to the neck
            for i in range(7):
                t = i / 6
                out += curl(V(q * (.8 - .16 * t ** 2), 7.55 - 1.5 * t, .74 - .42 * t), V(q, 0, .45), .165 + .02 * math.sin(i * 2.4), q)
            for i in range(5):
                t = i / 4
                out += curl(V(q * (.76 - .3 * t), 7.25 - 1.1 * t, .36 - .42 * t), V(q, 0, -.5), .2, -q)
        for i in range(9):   # the mass on the nape
            out += curl(V((i % 3 - 1) * .27, 6.85 - .27 * (i // 3), -.33 - .03 * (i // 3)), V((i % 3 - 1) * .5, 0, -1), .18, 1 if i % 2 else -1)
        out += [ball(V(0, 6.62, -.12), [.45, .55, .3])] + [ball(V(q * .62, 6.95, .35), [.2, .62, .36]) for q in (-1, 1)]
    return out

# ---------------------------------------------------------------- cloth, rock, sword
def lines(P, n):
    """A soft line through points, n places on it."""
    P = np.array(P, float)
    u = np.linspace(0, len(P) - 1, n)
    i = np.clip(u.astype(int), 0, max(len(P) - 2, 0))
    f, Q = (u - i)[:, None], np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    return .5 * (2 * Q[i + 1] + (Q[i + 2] - Q[i]) * f + (2 * Q[i] - 5 * Q[i + 1] + 4 * Q[i + 2] - Q[i + 3]) * f ** 2 + (3 * (Q[i + 1] - Q[i + 2]) + Q[i + 3] - Q[i]) * f ** 3)

def sheet(rows, pleats, deep, thick, flip=False, wander=.35, seed=0., nu=460, nv=110, fade=.0):
    """Cloth through `rows` (each a line of points, from the top down), its folds running from row to row. Outside is to the left of the way of a row."""
    R = np.stack([lines(r, nu) for r in rows])                       # rows, nu, 3
    G = np.stack([lines(R[:, i], nv) for i in range(nu)], 1)         # nv, nu, 3
    du, dv = np.gradient(G, axis=1), np.gradient(G, axis=0)
    N = np.cross(dv, du) * (-1 if flip else 1)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv))
    ph = pleats * u + wander * (np.sin(v * 7 + u * 9 + seed) + .5 * np.sin(v * 15 + u * 23 + 2 * seed)) * ease(v, 0, .3)
    big = 1 - np.abs(((ph + .5 * np.sin(2.1 * ph + seed) * .35) % 1) * 2 - 1) ** 1.6     # round backs, narrow valleys
    h = deep * (big + .28 * np.sin(2 * np.pi * (ph * 2.37 + seed)) * ease(v, .05, .4)) * (1 - fade * (1 - ease(v, 0, .25)))
    edge = np.minimum(ease(u, -.02, .06), 1 - ease(u, .94, 1.02))
    a, b = G + N * (h * edge)[..., None], G - N * (thick + h * edge)[..., None]
    p = np.concatenate([a.reshape(-1, 3), b.reshape(-1, 3)])
    m, f = nu * nv, []
    at = lambda i, j, s: s * m + i * nu + j
    for i in range(nv - 1):
        for j in range(nu - 1):
            f += [[at(i, j, 0), at(i, j + 1, 0), at(i + 1, j + 1, 0), at(i + 1, j, 0)], [at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1)]]
    for j in range(nu - 1):
        f += [[at(0, j, 1), at(0, j + 1, 1), at(0, j + 1, 0), at(0, j, 0)], [at(nv - 1, j, 0), at(nv - 1, j + 1, 0), at(nv - 1, j + 1, 1), at(nv - 1, j, 1)]]
    for i in range(nv - 1):
        f += [[at(i, 0, 0), at(i + 1, 0, 0), at(i + 1, 0, 1), at(i, 0, 1)], [at(i, nu - 1, 1), at(i + 1, nu - 1, 1), at(i + 1, nu - 1, 0), at(i, nu - 1, 0)]]
    return p, f

def swag(a, b, deep, out, r, n=26):
    """A fold hanging between two places."""
    a, b = V(*a), V(*b)
    t = np.linspace(0, 1, n)[:, None]
    p = a + (b - a) * t + np.array([[0, -deep, 0]]) * (1 - np.abs(2 * t - 1) ** 2.3) + V(*out) * np.sin(np.pi * t)
    return rope(p, r * (.62 + .5 * np.sin(np.pi * t[:, 0])), side=V(*out) + V(0, 1e-3, 0), flat=.7)

def cloth():
    out = []
    # over her left forearm and down to the rock
    c = V(.345, 2.19, -.18)
    top = [[.25, 2.13, -.36], [.36, 2.13, -.355], [.45, 2.1, -.26], [.46, 2.1, -.13], [.4, 2.14, -.02], [.3, 2.19, 0], [.23, 2.16, -.18], [.25, 2.13, -.34]]
    mid = [[.26, 1.5, -.35], [.35, 1.5, -.355], [.43, 1.5, -.27], [.45, 1.5, -.14], [.4, 1.5, -.02], [.31, 1.5, .0], [.25, 1.5, -.18], [.26, 1.5, -.34]]
    low = [[.22, .66, -.38], [.36, .66, -.39], [.47, .66, -.3], [.5, .66, -.13], [.45, .66, .03], [.34, .66, .07], [.25, .66, -.14], [.22, .66, -.36]]
    out.append(sheet([[c + (V(*q) - c) * V(.45, .1, .5) for q in top], [V(*q) - V(0, .05, 0) for q in top], mid, low], 14, .036, .05, flip=True, seed=.7))
    out.append(rope(lines([[.345, 2.0, -.18], [.345, 1.5, -.18], [.35, .66, -.16]], 12), [.05, .08] + [.1] * 10))
    # swags from her breast to the elbow
    for i, (y0, y1, deep, r) in enumerate(((2.26, 2.16, .02, .045), (2.2, 2.14, .06, .062), (2.11, 2.11, .055, .04), (2.06, 2.07, .1, .068), (1.95, 2.03, .09, .044), (1.91, 2.0, .13, .058))):   # no two alike, or they look like ribs
        out.append(swag([-.02 + i * .018, y0, -.13 + .005 * i], [.36, y1, -.1], deep, (0, 0, .05 + .012 * (i % 3)), r))
    out.append(sheet([[[-.06, 2.24, -.17], [.15, 2.15, -.16], [.36, 2.12, -.17]], [[.02, 1.98, -.18], [.18, 1.9, -.17], [.36, 1.95, -.18]]], 1, .0, .07, flip=True, nv=30, nu=40))
    # its end in loops about his wrist
    for i, (y0, y1, deep, r) in enumerate(((2.0, 1.87, .03, .036), (1.965, 1.85, .085, .028), (1.94, 1.83, .12, .042), (1.9, 1.8, .19, .03), (1.87, 1.765, .235, .044))):
        out.append(swag([.4 + i * .006, y0, .01], [.55 - i * .011, y1, -.09], deep, (0, 0, .03 + .008 * (i % 2)), r))
    out.append(ball([.46, 1.84, -.08], [.07, .15, .05]))
    # from his side to the rock, and behind him between her legs
    out.append(sheet([[[-.36, 1.66, -.15], [-.5, 1.56, -.13], [-.585, 1.42, -.02], [-.56, 1.33, .12], [-.46, 1.33, .1]], [[-.38, 1.1, -.2], [-.53, 1.1, -.17], [-.62, 1.05, -.03], [-.58, 1.0, .13], [-.47, 1.0, .12]], [[-.4, .6, -.28], [-.6, .6, -.22], [-.68, .56, -.02], [-.62, .42, .2], [-.46, .42, .2]]], 9, .034, .1, seed=2.1))
    for i, (y0, y1, deep, r) in enumerate(((1.4, 1.27, .05, .04), (1.33, 1.22, .08, .03), (1.26, 1.13, .14, .046), (1.17, 1.06, .15, .032))):
        out.append(swag([-.5, y0, -.17], [-.6, y1, .13], deep, (-.035 - .008 * (i % 2), 0, 0), r))
    out.append(sheet([[[-.45, 1.62, -.06], [-.25, 1.62, -.03], [-.02, 1.5, -.07]], [[-.47, 1.2, -.13], [-.2, 1.2, -.12], [.06, 1.2, -.13]], [[-.5, .6, -.12], [-.2, .6, -.1], [.16, .6, -.12]]], 10, .035, .1, flip=True, seed=4.4))
    return out

def noise(p, seed):
    """Soft noise from sines at odd angles, -1 to 1."""
    out = np.zeros(len(p))
    for i in range(6):
        d = unit(V(math.sin(i * 2.4 + seed), math.cos(i * 1.7 + seed * 2), math.sin(i * 3.1 + 1 + seed)))
        out += np.sin(p @ d * (1 + .23 * i) * 2 * np.pi + i * 1.9 + seed)
    return out / 3.4

def rock():
    """Square behind, falling to the front in broken steps: heights read from the four sides."""
    xs, zs = np.array([-.81, -.58, -.32, 0, .32, .58, .81]), np.array([-.62, -.2, 0, .12, .25, .4, .52, .64])
    H = np.array([[.67, .69, .7, .7, .7, .69, .67], [.67, .7, .74, .74, .74, .7, .67], [.6, .72, .84, .8, .86, .7, .62], [.44, .64, .7, .58, .72, .62, .55], [.22, .4, .4, .3, .4, .46, .4], [.14, .2, .16, .13, .16, .22, .2], [.1, .12, .1, .09, .1, .12, .13], [.05, .06, .05, .05, .05, .06, .06]])
    n = 220
    X, Z = np.linspace(-.795, .795, n), np.linspace(-.615, .615, n)
    row = np.stack([lines(np.stack([zs, H[:, i], zs * 0], 1), 400)[:, :2] for i in range(7)])
    A_ = np.stack([np.interp(Z, r[:, 0], r[:, 1]) for r in row], 1)
    G = np.stack([np.interp(X, *lines(np.stack([xs, a, xs * 0], 1), 400)[:, :2].T) for a in A_])
    x, z = np.meshgrid(X, Z)
    p = np.stack([x, G, z], 2).reshape(-1, 3)
    lump = lambda x, z, a, b, h: h * np.clip(1 - ((p[:, 0] - x) / a) ** 2 - ((p[:, 2] - z) / b) ** 2, 0, 1) ** .7
    p[:, 1] += lump(-.52, .02, .2, .2, .24) + lump(-.62, .26, .22, .2, .1) + lump(.66, .12, .2, .24, .1) + lump(.6, .34, .26, .16, .07) + lump(.36, .02, .26, .16, .1)
    free = ease(p[:, 2], -.12, .1)
    warp = p + .05 * np.stack([noise(p * 3, 1), noise(p * 3, 2), noise(p * 3, 3)], 1)
    crag = .045 * noise(warp * V(1.5, 3, 1.5), 5) + .02 * noise(warp * V(3, 7, 3) + p[:, :1] * 2, 8) + .005 * noise(warp * V(8, 16, 8), 7)
    low = ease(p[:, 1], .02, .2)
    p[:, 1] += -crag * free * low + .0015 * noise(p * 5, 9) * (1 - free)
    round_ = np.maximum(np.abs(p[:, 0]) - .705, 0) / .09
    behind = np.maximum(-.525 - p[:, 2], 0) / .09
    p[:, 1] -= (1 - np.sqrt(np.clip(1 - round_ ** 2, 0, 1))) * .09 + (1 - np.sqrt(np.clip(1 - behind ** 2, 0, 1))) * .09
    p[:, 1] = np.maximum(p[:, 1], .02)
    q = p.copy()
    q[:, 1] = 0
    p, m, f = np.concatenate([p, q]), n * n, []
    for i in range(n - 1):
        for j in range(n - 1):
            a = i * n + j
            f += [[a, a + n, a + n + 1, a + 1], [m + a, m + a + 1, m + a + n + 1, m + a + n]]
    for i in range(n - 1):
        for a, b in ((i, i + 1), ((n - 1) * n + i + 1, (n - 1) * n + i), ((i + 1) * n, i * n), (i * n + n - 1, (i + 1) * n + n - 1)):
            f.append([a, b, m + b, m + a])
    return p, f

def sword():
    a, b, u = V(.17, .275, .53), V(.76, .1, .55), unit(V(.2, .75, .62))
    t = unit(b - a)
    u = unit(u - t * (u @ t))
    n = np.cross(t, u)
    v, f = [], []
    for s, w in ((0, .04), (.9, .026), (1, .004)):
        c = a + (b - a) * s
        v += [c + u * w, c + n * .012, c - u * w, c - n * .012]
    for i in (0, 4):
        f += [[i + j, i + (j + 1) % 4, i + 4 + (j + 1) % 4, i + 4 + j] for j in range(4)]
    return [(np.array(v), f + [[3, 2, 1, 0], [8, 9, 10, 11]]), rope([a, a - t * .14], [.015, .018])]

# ---------------------------------------------------------------- all of it
SHAPES = {}
def build():
    base = weighted_base(2)
    parts = []
    for name, fig in FIGURES.items():
        c = Clay(base, fig['sex'])
        man(c, name == 'dying') if fig['sex'] == 'man' else woman(c)
        c.p += (smooth(c.p, c.edges, 5) - c.p) * (1 - np.clip(c.of('head', 'Hand', 'F', 'Foot'), 0, 1))[:, None]
        c.feel(), face(c, fig['sex'] == 'man'), c.feel()
        locks = hair(c, name)
        p, head, T = bend(fig, base, c.p)
        parts.append((p, base[1]))
        for s in 'lr':
            parts.append(ball(head(base[6][s + '-eye'] + V(0, 0, .045)), [.176 * fig['head'] / 10] * 3))
        parts += [(head(q), f) for q, f in locks]
        if fig['sex'] == 'man':
            a0, m, a, *_ = T['hips']
            to = lambda q: a + (np.asarray(q) - a0) @ m.T
            parts += [(to(q), f) for q, f in (rope(lines([[0, -.22, .95], [0, -.36, 1.12], [.02, -.74, 1.16]], 10), [.12, .12, .115, .11, .105, .105, .11, .115, .1, .05]), ball([.12, -.62, 1.02], [.16, .22, .17]), ball([-.12, -.6, 1.02], [.16, .22, .17]))]
        say(name)
    stone = rock()
    parts += cloth() + sword() + [stone]
    return parts, stone

def tidy(o):
    """Only the outer skin, without what rests on the stone."""
    b = bmesh.new()
    b.from_mesh(o.data)
    b.verts.ensure_lookup_table()
    seen, best = np.zeros(len(b.verts), bool), []
    for v in b.verts:
        if not seen[v.index]:
            seen[v.index] = True
            todo, part = [v], []
            while todo:
                q = todo.pop()
                part.append(q)
                for e in q.link_edges:
                    w = e.other_vert(q)
                    if not seen[w.index]:
                        seen[w.index] = True
                        todo.append(w)
            best.append(part)
    best.sort(key=len, reverse=True)
    say('skins', len(best), [len(q) for q in best[:4]])
    bmesh.ops.delete(b, geom=[v for q in best[1:] for v in q], context='VERTS')
    bmesh.ops.delete(b, geom=[f for f in b.faces if all(v.co.y < .004 for v in f.verts)], context='FACES')
    b.to_mesh(o.data)
    b.free()

def light(fine, count, name):
    """A copy with so many triangles; heads and hands keep more of theirs."""
    o = fine.copy()
    o.data = fine.data.copy()
    o.name = name
    bpy.context.collection.objects.link(o)
    alone(o)
    p, near = points(o.data), np.zeros(len(o.data.vertices))
    for c, q in KEEP:
        near = np.maximum(near, 1 - ease(np.linalg.norm(p - c, axis=1), q * .8, q * 1.2))
    g = o.vertex_groups.new(name='keep')
    for a in range(1, 11):
        g.add(np.nonzero(np.ceil(near * 10) == a)[0].tolist(), a * .09, 'REPLACE')   # what has 1 is never thinned
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio, d.use_collapse_triangulate, d.vertex_group, d.invert_vertex_group, d.vertex_group_factor = count / len(triangles(o.data)), True, 'keep', True, A.keep
    bpy.ops.object.modifier_apply(modifier='d')
    say(name, len(o.data.polygons))
    return o

def lit(o, fine):
    """The normals of the fine one at the points of a light one."""
    p, n = points(o.data), []
    tree = BVHTree.FromPolygons(points(fine.data).tolist(), triangles(fine.data).tolist())
    m = np.empty(len(fine.data.vertices) * 3, np.float32)
    fine.data.vertices.foreach_get('normal', m)
    m, t = m.reshape(-1, 3), triangles(fine.data)
    for q in p:
        i = tree.find_nearest(Vector(q))[2]
        n.append(unit(m[t[i]].mean(0)))
    n = np.array(n)
    o.data.shade_smooth()
    o.data.normals_split_custom_set_from_vertices(n.tolist())
    return n

def overlaps(o, size=1536):
    """Triangles of the unwrapping that lie over others."""
    m, t = o.data, triangles(o.data)
    loops, uv = np.empty(len(t) * 3, np.int32), np.empty(len(m.loops) * 2, np.float32)
    m.loop_triangles.foreach_get('loops', loops)
    m.uv_layers[0].data.foreach_get('uv', uv)
    own, bad = np.full((size, size), -1), set()
    for i, q in enumerate(uv.reshape(-1, 2)[loops].reshape(-1, 3, 2) * size):
        lo, hi = np.floor(q.min(0)).astype(int), np.ceil(q.max(0)).astype(int)
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        e = np.stack([(b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) for a, b in zip(q, np.roll(q, -1, 0))])
        on = (e > 1e-3).all(0) | (e < -1e-3).all(0)
        X, Y = x[on].astype(int) % size, y[on].astype(int) % size
        under = own[Y, X]
        if (under >= 0).any():
            bad |= set(under[under >= 0].tolist()) | {i}
        own[Y, X] = i
    return sorted(bad)

def unwrap(o):
    """Flat pieces; what folds over itself is cut once more, finer."""
    alone(o)
    for angle in (66, 35, 18, 8):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=.0015, margin_method='ADD')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(rotate=True, margin=.0015, margin_method='ADD')
        bpy.ops.object.mode_set(mode='OBJECT')
        bad = overlaps(o)
        say('unwrapped,', len(bad), 'triangles over others')
        if not bad:
            break
        on = np.zeros(len(o.data.polygons), bool)
        on[bad] = True
        o.data.vertices.foreach_set('select', np.zeros(len(o.data.vertices), bool))
        o.data.edges.foreach_set('select', np.zeros(len(o.data.edges), bool))
        bpy.context.tool_settings.mesh_select_mode = (False, False, True)
        o.data.polygons.foreach_set('select', on)

def bake(o, fine, size):
    """Normals (of the object, not of the skin) and occlusion of the fine one as pictures."""
    alone(o)
    o.data.polygons.foreach_set('select', np.ones(len(o.data.polygons), bool))
    o.data.vertices.foreach_set('select', np.ones(len(o.data.vertices), bool))
    unwrap(o)
    m = bpy.data.materials.new('baked')
    m.use_nodes = True
    o.data.materials.clear()
    o.data.materials.append(m)
    node = m.node_tree.nodes.new('ShaderNodeTexImage')
    m.node_tree.nodes.active = node
    s, out = bpy.context.scene, {}
    s.render.bake.use_selected_to_active, s.render.bake.cage_extrusion, s.render.bake.max_ray_distance, s.render.bake.margin = True, .006, .016, 6
    for kind, samples in (('NORMAL', 8), ('AO', 64)):
        i = bpy.data.images.new(kind, size, size, alpha=False)
        i.colorspace_settings.name = 'Non-Color'
        node.image, s.cycles.samples = i, samples
        bpy.ops.object.select_all(action='DESELECT')
        fine.select_set(True)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        t = time.time()
        bpy.ops.object.bake(type=kind, normal_space='OBJECT') if kind == 'NORMAL' else bpy.ops.object.bake(type=kind)
        i.filepath_raw, i.file_format = os.path.join(A.out, kind.lower() + '.png'), 'PNG'
        i.save()
        out[kind] = i
        say('baked', kind, f'{time.time() - t:.1f} s')
    s.cycles.samples = 48
    return out

def save(o, n, ao, name):
    """For three.js: a point a corner of the unwrapping; position, normal, hollow, uv (float32), index (uint32)."""
    m, t = o.data, triangles(o.data)
    loops = np.empty(len(m.loop_triangles) * 3, np.int32)
    m.loop_triangles.foreach_get('loops', loops)
    uv = np.zeros((len(m.loops), 2), np.float32)
    if m.uv_layers:
        f = np.empty(len(m.loops) * 2, np.float32)
        m.uv_layers[0].data.foreach_get('uv', f)
        uv = f.reshape(-1, 2)
    key = np.concatenate([t.reshape(-1, 1), np.round(uv[loops] * 65535)], 1).astype(np.int64)
    one, back = np.unique(key, axis=0, return_inverse=True)
    v = one[:, 0]
    all_ = [points(m)[v].astype(np.float32), n[v].astype(np.float32), ao[v].astype(np.float32), (one[:, 1:] / 65535).astype(np.float32), back.ravel().astype(np.uint32)]
    open(os.path.join(A.out, name + '.bin'), 'wb').write(b''.join(a.tobytes() for a in all_))
    json.dump({'points': len(v), 'own': len(m.vertices), 'triangles': len(t)}, open(os.path.join(A.out, name + '.json'), 'w'))
    say('saved', name, len(v), 'points,', len(m.vertices), 'without uv,', len(t), 'triangles')

def hollows(o, far=.12, rays=48):
    """How open every point lies, 0 to 1: rays spread evenly over its half of the sky."""
    p, t = points(o.data), triangles(o.data)
    n = np.empty(len(p) * 3, np.float32)
    o.data.vertices.foreach_get('normal', n)
    n, tree = n.reshape(-1, 3).astype(float), BVHTree.FromPolygons(p.tolist(), t.tolist())
    k = np.arange(rays) + .5
    z, a = 1 - 2 * k / rays, k * math.pi * (1 + 5 ** .5)
    D, out = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1), np.ones(len(p))
    for i, (q, m) in enumerate(zip(p, n)):
        d = unit_rows(D + m * 1.001)
        s = Vector(q + m * .003)
        out[i] = np.mean([1 if (h := tree.ray_cast(s, Vector(w), far)[3]) is None else h / far for w in d])
    return out

unit_rows = lambda a: a / np.linalg.norm(a, axis=1, keepdims=True)
KEEP = [(V(*f['joints']['head']), .24) for f in FIGURES.values()] + [((V(*f['joints'][s + 'Wrist']) * .4 + V(*f['joints'][s + 'Tip']) * .6), .13) for f in FIGURES.values() for s in 'lr']

def show(o, others, metal):
    for q in others:
        q.hide_render = q is not o
    o.data.materials.clear()
    o.data.materials.append(metal)

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(A.out, exist_ok=True)
    parts, stone = build()
    fine = fuse('fine', parts, .006 if A.draft else .003)
    p = points(fine.data)
    e = np.empty(len(fine.data.edges) * 2, np.int32)
    fine.data.edges.foreach_get('vertices', e)
    fine.data.vertices.foreach_set('co', smooth(p, e.reshape(-1, 2), 2 if A.draft else 4).astype(np.float32).ravel())
    fine.data.shade_smooth()
    tidy(fine)
    say('fine', len(triangles(fine.data)))
    sun, cam = studio()
    metal, views = bronze(), A.views.split(',')
    fine.data.materials.append(metal)
    if A.draft:
        return shoot(cam, sun, 'fine', views)
    near = light(fine, 24900, 'near')
    far = light(near, 9000, 'far')
    say('of these about heads and hands', int(sum((np.linalg.norm(points(near.data)[triangles(near.data)[:, 0]] - c, axis=1) < q).sum() for c, q in KEEP)))
    lit(near, fine)      # the rays of the bake follow these
    maps = bake(near, fine, A.map)
    for o in (near, far):
        n = lit(o, fine)
        save(o, n, hollows(o), o.name)
    all_ = [fine, near, far]
    worn = metal.copy()
    t, g = worn.node_tree, worn.node_tree.nodes.new('ShaderNodeNormalMap')
    pic = t.nodes.new('ShaderNodeTexImage')
    pic.image, g.space = maps['NORMAL'], 'OBJECT'
    t.links.new(pic.outputs[0], g.inputs['Color']), t.links.new(g.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
    for o in (fine, near):
        show(o, all_, worn if o is near else metal)
        shoot(cam, sun, o.name, views)
    say('done')

try:
    main()
except Exception:
    say(traceback.format_exc().replace('\n', '\n= '))
    raise
