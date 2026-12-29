"""One piece a house: replaces the cut-up blocks of the plan by the buildings of the Catastro inside given zones.

Reads local/city.json (kept as local/city_blocks.json the first time) and data/catastro.json, writes local/city.json.
Pieces that go keep their place in the list, marked `gone`, so that every other index stays true; houses are appended
with id "c<reference>". Edges that run straight on are joined, so a street front is one wall.
Outlines that are wrong in the Catastro are corrected in local/plan_fixes.json, {"houses": {id: [[x, z], ...]}}: the ring in
game metres, wound like the one it replaces. Keep the number and order of its points, since walls are named by their edge.
`leave` there lists houses that keep their old piece or a model of their own (the cathedral), `extra` houses to take from the Catastro although they lie outside the zones, `gone` old pieces to take away, `yards` old pieces that are only walled yards {id: {top: height of the wall, ring}}, `street` walls that count as street walls though the rule below misses them.
`extend_fronts` replaces the start of a clipped street edge by a path along its party wall. The original edge key stays in `was`.
`tops` {house: metres over the sea} are eaves measured by the LiDAR of the ICGC (scripts/houses/roofs_lidar.py) where the roof survey was wrong.
`replaced_walls` maps a parcel id to the two surveyed endpoints of a freestanding wall. Drop it only when the
parcel is built and its boundary follows the entire line within 25 cm, including short returns. For c2936318CF5523F
the graffiti enclosure (edges 3 and 4) replaces the 1.4 m block wall; the terrace seen behind it is set back.
`open_fronts` removes only the part of a surveyed fence between the projected ends of a street facade.
Walls that several panoramas see well count as street walls even when they lie behind a yard.
The zones are polygons in local/zones.json, {name: [[x, z], ...]}; each run starts again from the blocks.
"""
import json
import os
import shutil

import numpy as np
from PIL import Image
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring, unary_union

import sys
sys.path.insert(0, 'scripts/panos')
import views

BLOCKS, CITY = 'local/city_blocks.json', 'local/city.json'
KEEP = {'r20270010'}  # the cathedral has a model of its own


def straight(ring, off=0.12):
    """The ring without the points that lie on the line between their neighbours."""
    p = [tuple(q) for q in ring]
    p = [q for i, q in enumerate(p) if np.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.05]
    go = True
    while go and len(p) > 3:
        go = False
        for i in range(len(p)):
            a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]
            if LineString([a, c]).distance(Point(b)) < off:
                p.pop(i)
                go = True
                break
    return p


def garden_enclosure(walls):
    """c3431908CF5533A: street corner from panoramas 890, 887, 893 and 895."""
    a, b = [-97.65, 238.91], [-53.58, 227.76]
    for wall in walls:
        if wall['c'] or [wall['p'][0], wall['p'][-1]] not in ([a, b], [b, a]):
            continue
        # Heights above pavement, including coping. The east end is estimated.
        wall.update(p=[a, [-71.89, 254.26], b], h=4.65, stoneProfile=[5.30, 4.65, 3.75])


def save(city):
    json.dump(city, open(CITY + '.part', 'w'), separators=(',', ':'), ensure_ascii=False)
    os.replace(CITY + '.part', CITY)


def main():
    if not os.path.exists(BLOCKS):
        shutil.copy(CITY, BLOCKS)
    city = json.load(open(BLOCKS))
    zone = unary_union([Polygon(z) for z in json.load(open('local/zones.json')).values()])
    world = views.World(plain=True)
    tall = np.asarray(Image.open('data/mdsn_e025.bin').convert('F').resize((2500, 1900), Image.BILINEAR))
    old = list(city['buildings'])
    shapes = [Polygon(np.array(b['r'][0]).reshape(-1, 2)).buffer(0) for b in old]
    corrections = json.load(open('local/plan_fixes.json'))
    extra = corrections.get('extra', [])
    leave = corrections.get('leave', [])
    append = corrections.get('append', [])
    houses, late, small, infill = [], [], [], {}
    for key, b in json.load(open('data/catastro.json'))['Building'].items():
        if len(b['ring']) < 4:
            continue
        ring = b['ring'][:-1] if b['ring'][0] == b['ring'][-1] else b['ring']
        shape = Polygon(ring).buffer(0)
        ref = key.split('.')[-1][:14]
        if 'c' + ref in leave or not isinstance(shape, Polygon) or shape.is_empty:
            continue
        if 'c' + ref in append:
            infill['c' + ref] = (ref, b, shape)
        elif shape.area <= 12:
            if 'c' + ref in extra:
                small.append((ref, b, shape))
        elif zone.contains(shape.representative_point()):
            houses.append((ref, b, shape))
        elif 'c' + ref in extra:
            late.append((ref, b, shape))
    # Houses the Catastro does not draw, measured by us: "own" in plan_fixes.json, {name: {ring, year, use, note}}. Names are given
    # like the others, 14 characters, the last two of them X and a number.
    for ref, b in corrections.get('own', {}).items():
        entry = (ref.lstrip('c'), b, Polygon(b['ring']).buffer(0))
        if ref in append:
            infill[ref] = entry
        else:
            late.append(entry)
    houses += late + small + [infill[key] for key in append]
    covered = unary_union([s for *_, s in houses])

    # Preserve the uncovered part of a surveyed block even when more than
    # half was replaced. It still goes through the normal clipping below.
    keep_rest = set(corrections.get('keep_rest', []))
    gone = 0
    for b, s in zip(old, shapes):
        if b['id'] not in KEEP and b['id'] not in keep_rest and s.area > 0 and s.intersection(covered).area > 0.5 * s.area:
            b['gone'] = 1
            gone += 1

    fixes = corrections.get('houses', {})
    for k, b in enumerate(old):
        if b['id'] in corrections.get('gone', []):
            b['gone'] = 1
        if b['id'] in corrections.get('yards', {}):  # only a garden wall so many metres high
            yard = corrections['yards'][b['id']]
            b['r'] = [[c for p in yard['ring'] for c in p]]
            shapes[k] = Polygon(yard['ring']).buffer(0)
            b['t'], b['yard'], b['f'] = round(b['m'] + yard['top'], 2), 1, ['0' * len(yard['ring'])]
    # Old pieces that stay but reach into a house are cut back to its walls. What is left of an old wall keeps the number of
    # its edge, so that its front is still found: `was` says which old edge each new one lies on (-1: a cut, a bare wall),
    # from where to where along it, in metres, and how long the old one was.
    for k, (b, s) in enumerate(zip(old, shapes)):
        for key in ('hid', 'was'):
            b.pop(key, None)
        if b.get('gone') or b.get('yard') or b['id'] in KEEP or s.area <= 0 or s.intersection(covered).area < 0.5:
            continue
        rest = s.difference(covered.buffer(0.02, join_style=2)).buffer(-0.35, join_style=2).buffer(0.35, join_style=2)
        # A remnant of an old block may still wrap around a measured entrance.
        for cut in corrections.get('cuts', {}).get(b['id'], []):
            rest = rest.difference(Polygon(cut))
        rest = max(getattr(rest, 'geoms', [rest]), key=lambda g: g.area) if not rest.is_empty else rest
        if rest.is_empty or rest.area < 6:
            b['gone'] = 1
            gone += 1
            continue
        if s.area - rest.area < 0.5:
            continue
        r = np.array(b['r'][0]).reshape(-1, 2)
        ring = [np.array(p) for p in straight(list(rest.exterior.coords)[:-1], 0.03)]
        if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])) * sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(r, np.roll(r, -1, 0))) < 0:
            ring = ring[::-1]
        was, flags = [], ''
        for p, q in zip(ring, ring[1:] + ring[:1]):
            found = -1
            for i, a in enumerate(r):
                line = LineString([a, r[(i + 1) % len(r)]])
                if max(line.distance(Point(p)), line.distance(Point(q))) < 0.06 and np.hypot(*(q - p)) > 0.1:
                    found = i
                    break
            whole = float(np.hypot(*(r[(found + 1) % len(r)] - r[found])))
            was.append([found, round(float(np.hypot(*(p - r[found]))), 2), round(float(np.hypot(*(q - r[found]))), 2), round(whole, 2)] if found >= 0 else [-1, 0, 0, 0])
            flags += b['f'][0][found] if found >= 0 else '0'
        b['r'], b['f'], b['was'] = [[round(float(c), 2) for p in ring for c in p]] + b['r'][1:], [flags] + b['f'][1:], was
        shapes[k] = rest
    # Extend a clipped street front across discarded slivers. Keep its original
    # facade key through `was`; only the party wall gains corners.
    for b in old:
        fix = corrections.get('extend_fronts', {}).get(b['id'])
        if not fix or b.get('gone'):
            continue
        i, via = fix['edge'], fix['via']
        r = b['r'][0]
        if r[2*i:2*i+2] != fix['start'] or b['f'][0][i-1:i+1] != '02' or 'was' not in b:
            raise ValueError(f"Changed street corner: {b['id']}")
        r[2*i:2*i+2] = [v for p in via for v in p]
        b['f'][0] = b['f'][0][:i] + '0' * (len(via) - 1) + b['f'][0][i:]
        b['was'][i-1:i] = [[-1, 0, 0, 0] for _ in via]
        b['was'][i+len(via)-1][1] = -round(LineString([via[-1], fix['start']]).length, 2)
    made = []
    for ref, info, shape in houses:
        ring = straight(list(shape.exterior.coords)[:-1])
        if 'c' + ref in fixes:
            ring = [tuple(p) for p in fixes['c' + ref]]
            shape = Polygon(ring).buffer(0)
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))
        if area < 0:
            ring = ring[::-1]
        x0, z0, x1, z1 = shape.bounds
        gx, gz = np.meshgrid(np.arange(x0 + 0.5, x1), np.arange(z0 + 0.5, z1))
        inner = shape.buffer(-1.2)
        at = [(x, z) for x, z in zip(gx.ravel(), gz.ravel()) if inner.contains(Point(x, z))] or [shape.representative_point().coords[0]]
        roof = np.array([tall[min(max(int(z + 950), 0), 1899), min(max(int(x + 1250), 0), 2499)] + float(world.height([x], [z])[0]) for x, z in at])
        high = np.array([tall[min(max(int(z + 950), 0), 1899), min(max(int(x + 1250), 0), 2499)] for x, z in at])
        foot = world.height([p[0] for p in ring], [p[1] for p in ring])
        # the prevailing roof, not courts nor what stands on it
        top = float(np.percentile(roof[high > 2.5], 60)) if (high > 2.5).sum() > 3 else float(np.median(foot)) + 4
        top = corrections.get('tops', {}).get('c' + ref, top)
        name = next((b['n'] for b, s in zip(old, shapes) if b.get('gone') and b['n'] and s.intersection(shape).area > 0.6 * s.area), '')
        made.append({'id': 'c' + ref, 'n': name, 'b': round(float(foot.min()), 2), 'm': round(float(np.median(foot)), 2), 't': round(max(top, float(foot.min()) + 2.5), 2),
                     's': 0, 'y': info['year'], 'use': info['use'], 'shape': Polygon(ring).buffer(0), 'ring': ring})

    stay = [(s, b['t']) for b, s in zip(old, shapes) if not b.get('gone') and s.area > 1]
    around = stay + [(m['shape'], m['t']) for m in made]
    tree = STRtree([s for s, _ in around])
    for i, m in enumerate(made):
        ring, flags = m['ring'], ''
        for p, q in zip(ring, ring[1:] + ring[:1]):
            length = np.hypot(q[0] - p[0], q[1] - p[1]) or 1
            out = ((q[1] - p[1]) / length, -(q[0] - p[0]) / length)
            votes = []
            for f in (0.15, 0.35, 0.5, 0.65, 0.85):
                x, z = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f
                hit = [around[k] for k in tree.query(Point(x + out[0] * 0.5, z + out[1] * 0.5), predicate='within') if k != len(stay) + i]
                if hit:
                    votes.append(0 if max(t for _, t in hit) > m['t'] - 1 else 1)
                else:  # open ground in front: the street, or a court closed all round
                    far = [k for k in tree.query(LineString([(x + out[0] * 0.6, z + out[1] * 0.6), (x + out[0] * 3, z + out[1] * 3)]))
                           if around[k][0].intersects(LineString([(x + out[0] * 0.6, z + out[1] * 0.6), (x + out[0] * 3, z + out[1] * 3)]))]
                    near = world.tree.query((x + out[0] * 3, z + out[1] * 3))[0] < 14
                    votes.append(2 if near and not far else 1)
            flags += str(sorted(votes)[2])
        city['buildings'].append({'id': m['id'], 'n': m['n'], 'b': m['b'], 't': m['t'], 'm': m['m'], 's': 0, 'f': [flags], 'y': m['y'], 'use': m['use'],
                                  'r': [[round(float(c), 2) for p in ring for c in p]]})
    # Project all openings before splitting: several houses can share a fence.
    cuts = {}
    for m in made:
        opening = corrections.get('open_fronts', {}).get(m['id'])
        if opening:
            ring, edge = m['ring'], opening['edge']
            corners = [Point(ring[j % len(ring)]) for j in range(edge, opening.get('last_edge', edge) + 2)]
            for index, wall in enumerate(city['walls']):
                ends = [wall['p'][0], wall['p'][-1]]
                if ends != opening['ends'] and ends[::-1] != opening['ends']:
                    continue
                line = LineString(wall['p'])
                corners.extend(Point(p) for p in opening.get('extend_to', []))
                if any(line.distance(point) > .3 for point in corners):
                    raise ValueError(f"Fence moved at {m['id']}")
                offsets = [line.project(point) for point in corners]
                cuts.setdefault(index, []).append((min(offsets), max(offsets)))
                break
            else:
                raise ValueError(f"Missing fence at {m['id']}")
    for index in sorted(cuts, reverse=True):
        wall = city['walls'][index]
        line = LineString(wall['p'])
        start, parts = 0, []
        for stop, after in sorted(cuts[index]) + [(line.length, line.length)]:
            if stop - start > .01:
                points = substring(line, start, stop).coords
                parts.append(dict(wall, p=[[round(x, 3), round(z, 3)] for x, z in points]))
            start = max(start, after)
        city['walls'][index:index + 1] = parts
    for m in made:
        fence = corrections.get('modelled_fences', {}).get(m['id'])
        if fence:
            city['walls'] = [w for w in city['walls'] if w['c'] or
                             [w['p'][0], w['p'][-1]] not in (fence, fence[::-1])]
        ends = corrections.get('replaced_walls', {}).get(m['id'])
        if ends:
            boundary = m['shape'].exterior.buffer(0.25)
            city['walls'] = [w for w in city['walls'] if not (
                [w['p'][0], w['p'][-1]] in (ends, ends[::-1]) and boundary.covers(LineString(w['p'])))]
    garden_enclosure(city['walls'])
    city['parcels_from'] = len(old)
    save(city)
    world, more = views.World(), 0
    wanted = set(corrections.get('street', []))
    for wall in list(world.walls()):
        b = city['buildings'][wall['b']]
        flags = b['f'][0]
        if wall['b'] >= len(old) and flags[wall['edge']] == '1' and wall['len'] >= 2:
            seen = world.look(wall, 1)
            if seen and seen[0][0] > 0.25:
                b['f'][0] = flags[:wall['edge']] + '2' + flags[wall['edge'] + 1:]
                more += 1
    for b in city['buildings'][len(old):]:  # those we know to be fronts, whatever was thought of them above
        for i, flag in enumerate(b['f'][0]):
            if flag == '2' and f"{b['id']}_{i}" in corrections.get('no_street', []):  # and those that are none
                b['f'][0] = b['f'][0][:i] + '1' + b['f'][0][i + 1:]
            if flag != '2' and f"{b['id']}_{i}" in wanted:
                b['f'][0] = b['f'][0][:i] + '2' + b['f'][0][i + 1:]
                more += 1
    save(city)
    walls = sum(b['f'][0].count('2') for b in city['buildings'][len(old):])
    print('pieces gone', gone, 'houses', len(made), 'street walls', walls, 'of them behind yards', more)


if __name__ == '__main__':
    main()
