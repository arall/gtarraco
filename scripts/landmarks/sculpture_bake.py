"""Puts the relief of a fine figure onto a light one, for the game: Blender 5.2.6, the way of despullats_blender.py for any figure of src/landmarks/figure.js.

node scripts/landmarks/sculpture_fine.mjs IN name ...                                        writes the fine models
blender --background --factory-startup --python scripts/landmarks/sculpture_bake.py -- --in IN --out OUT [--map 2048]
node scripts/landmarks/sculpture_fine.mjs --put OUT name ...                                 puts what came out into public/city/

For each it writes NAME.bin and .json (points with places in the picture of normals), NAME_normal.png, and pictures of the fine and the light one side by side: NAME_fine_0.png, NAME_near_0.png ...
Normals are those of the object, not of the skin. Deterministic.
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
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

A = argparse.ArgumentParser()
A.add_argument('--in', dest='src'), A.add_argument('--out'), A.add_argument('--map', type=int, default=2048), A.add_argument('--only', default='')
A = A.parse_args(sys.argv[sys.argv.index('--') + 1:])
START = time.time()
say = lambda *a: print('=', f'{time.time() - START:.0f} s', *a, flush=True)
V = lambda *p: np.array(p, float)
unit = lambda a: a / max(np.linalg.norm(a), 1e-12)
unit_rows = lambda a: a / np.linalg.norm(a, axis=1, keepdims=True)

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


def bronze():
    m = bpy.data.materials.new('bronze')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value, b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = (.06, .056, .05, 1), .35, .5
    return m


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


def mend(picture, own):
    """In narrow places a ray misses, or strikes the back of something else: there the light one's own normals stand in."""
    a, b = (np.empty(len(q.pixels), np.float32) for q in (picture, own))
    picture.pixels.foreach_get(a), own.pixels.foreach_get(b)
    p, q = a.reshape(-1, 4)[:, :3] * 2 - 1, b.reshape(-1, 4)[:, :3] * 2 - 1
    used, bad = np.abs(np.linalg.norm(q, axis=1) - 1) < .1, (np.abs(np.linalg.norm(p, axis=1) - 1) > .25) | ((p * q).sum(1) < .1)
    a.reshape(-1, 4)[used & bad] = b.reshape(-1, 4)[used & bad]
    picture.pixels.foreach_set(a)
    picture.update()
    say(f'mended {100 * (used & bad).sum() / max(1, used.sum()):.1f} % of the picture')


def bake(o, fine, size, name, far):
    """Normals (of the object, not of the skin) of the fine one as a picture; `far`: metres that the two skins may lie apart."""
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
    s.render.bake.use_selected_to_active, s.render.bake.cage_extrusion, s.render.bake.max_ray_distance, s.render.bake.margin = True, far, far * 2.6, 6
    # `OWN`: the light one's own smooth normals, for the places where no ray finds the fine skin
    for kind, samples in (('OWN', 4), ('NORMAL', 8)):
        i = bpy.data.images.new(kind, size, size, alpha=False)
        i.colorspace_settings.name = 'Non-Color'
        node.image, s.cycles.samples = i, samples
        bpy.ops.object.select_all(action='DESELECT')
        fine.select_set(kind != 'OWN')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        s.render.bake.use_selected_to_active = kind != 'OWN'
        t = time.time()
        bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT')
        if kind == 'NORMAL':
            mend(i, out['OWN'])
        i.filepath_raw, i.file_format = os.path.join(A.out, f'{name}_{kind.lower()}.png'), 'PNG'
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


def read(name, job):
    """The fine model as sculpture_fine.mjs left it."""
    b, n, t = open(os.path.join(A.src, name + '.bin'), 'rb').read(), job['points'], job['triangles']
    p, i = np.frombuffer(b, np.float32, n * 3).reshape(-1, 3), np.frombuffer(b, np.uint32, t * 3, n * 12).reshape(-1, 3)
    o = to_object(name, p, i.astype(int))
    m = bmesh.new()
    m.from_mesh(o.data)
    bmesh.ops.remove_doubles(m, verts=m.verts, dist=1e-6)
    m.to_mesh(o.data)
    m.free()
    o.data.shade_smooth()
    return o

def thin(fine, job):
    """A copy with `near` triangles; what lies about the points of `keep` [x, y, z, radius], heads and hands, keeps more of its own."""
    o = fine.copy()
    o.data = fine.data.copy()
    bpy.context.collection.objects.link(o)
    alone(o)
    p, near = points(o.data), np.zeros(len(o.data.vertices))
    for *c, r in job.get('keep', []):
        near = np.maximum(near, np.clip(1.6 - np.linalg.norm(p - V(*c), axis=1) / r, 0, 1))
    g = o.vertex_groups.new(name='keep')
    for a in range(1, 11):
        g.add(np.nonzero(np.ceil(near * 10) == a)[0].tolist(), a * .09, 'REPLACE')
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio, d.use_collapse_triangulate, d.vertex_group, d.invert_vertex_group, d.vertex_group_factor = job['near'] / len(triangles(o.data)), True, 'keep', True, .0003
    bpy.ops.object.modifier_apply(modifier='d')
    return o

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
    s.world, w.use_nodes = w, True
    w.node_tree.nodes['Background'].inputs[0].default_value, w.node_tree.nodes['Background'].inputs[1].default_value = (.62, .75, .95, 1), 1.1
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.rotation_mode = 6, .03, 'QUATERNION'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    for o in (sun, cam):
        bpy.context.collection.objects.link(o)
    s.camera, s.render.resolution_x, s.render.resolution_y = cam, 700, 1000
    return sun, cam

def shoot(o, others, sun, cam, tag):
    for q in others:
        q.hide_render = q is not o
    p = points(o.data)
    mid, high = (p.min(0) + p.max(0)) / 2, max(p.max(0) - p.min(0))
    for i in range(4):
        a = i * math.pi / 2 + .35
        z = V(math.sin(a), .12, math.cos(a)) / np.linalg.norm([1, .12])
        x = unit(np.cross(V(0, 1, 0), z))
        M = Matrix(np.stack([x, np.cross(z, x), z], 1).tolist()).to_4x4()
        M.translation = mid + z * high * 2.6
        cam.matrix_world, cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = M, 'VERTICAL', math.radians(24), .01
        sun.rotation_quaternion = Vector(x * -.6 + V(0, .8, 0) + z * .55).to_track_quat('Z', 'Y')
        s = bpy.context.scene.render
        s.filepath, s.image_settings.file_format = os.path.join(A.out, f'{tag}_{i}.png'), 'PNG'
        bpy.ops.render.render(write_still=True)

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(A.out, exist_ok=True)
    sun, cam = studio()
    for name, job in json.load(open(os.path.join(A.src, 'jobs.json'))).items():
        if A.only and name not in A.only.split(','):
            continue
        fine = read(name, job)
        near = thin(fine, job)
        say(name, len(triangles(fine.data)), 'to', len(triangles(near.data)))
        # how far the two skins lie apart
        tree = BVHTree.FromPolygons(points(near.data).tolist(), triangles(near.data).tolist())
        off = np.array([tree.find_nearest(Vector(q))[3] for q in points(fine.data)[::7]])
        far = float(min(.025, max(.004, np.percentile(off, 99) * 1.3)))   # farther out a ray strikes the arm before the breast
        say('apart: mean', f'{off.mean() * 1000:.1f} mm, 99 in 100 under {np.percentile(off, 99) * 1000:.1f}, most {off.max() * 1000:.1f}')
        metal = bronze()
        fine.data.materials.append(metal)
        lit(near, fine)
        maps = bake(near, fine, A.map, name, far)
        save(near, lit(near, fine), hollows(near), name)
        worn = metal.copy()
        t, g, pic = worn.node_tree, worn.node_tree.nodes.new('ShaderNodeNormalMap'), worn.node_tree.nodes.new('ShaderNodeTexImage')
        pic.image, g.space = maps['NORMAL'], 'OBJECT'
        t.links.new(pic.outputs[0], g.inputs['Color']), t.links.new(g.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
        near.data.materials.clear()
        near.data.materials.append(worn)
        shoot(fine, (fine, near), sun, cam, name + '_fine')
        shoot(near, (fine, near), sun, cam, name + '_near')
        for o in (fine, near):
            bpy.data.objects.remove(o)
        say('done', name)

try:
    main()
except Exception:
    say(traceback.format_exc().replace('\n', '\n= '))
    raise
