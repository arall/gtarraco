// MakeHuman head and cervical spine for scripts/street/people.mjs. See public/people/SOURCE.md.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const obj = readFileSync('local/mh.obj','utf8');
if (createHash('sha256').update(obj).digest('hex') !== '8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c') throw Error('Unexpected MakeHuman data');
const points = [null], faces = [];
let body = false;
for (const line of obj.split('\n')) {
  const [type,...args] = line.trim().split(/\s+/);
  if (type === 'v') points.push(args.map(Number));
  if (type === 'g') body = args[0] === 'body';
  if (type === 'f' && body) {
    const face = args.map(a => parseInt(a,10));
    if (face.every(i => points[i][1] > 4.86 && Math.abs(points[i][0]) < 1.09)) faces.push(face);
  }
}
import * as THREE from 'three';
const { sin, cos, abs, exp, PI } = Math;
const bell = x => exp(-x*x);
const ease = (lo, hi, x) => THREE.MathUtils.smoothstep(x, lo, hi);

export function portrait(woman, style) {
  const vertices = [], index = [], tones = [];
  function surface(columns, rows, point) {
    const base = tones.length;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < columns; i++) {
      const [x,y,z,shade] = point(2*PI*i/columns, j/rows);
      vertices.push(x/1000, y/1000, z/1000); tones.push(shade);
      if (j === rows) continue;
      const a = base+j*columns+i, b = base+j*columns+(i+1)%columns;
      index.push(a,b,a+columns, b,b+columns,a+columns);
    }
  }
  const ids = new Map();
  function vertex(i) {
    if (ids.has(i)) return ids.get(i);
    const [a,b,d] = points[i], y = 1655 + 96*(b-7.284);
    const throat = 1-ease(1450,1540,y), jaw = 1-ease(1560,1650,y);
    const x = a*99*(woman ? 1-.09*jaw : 1), z = (d-.55)*98 + throat*22;
    const socket = bell((abs(x)-31)/21)*bell((y-1656)/14)*ease(45,76,z);
    ids.set(i,tones.length);
    vertices.push(x/1000,y/1000,z/1000);
    tones.push(.47-.12*socket-.10*bell((y-1527)/36)*ease(-20,25,z));
    return ids.get(i);
  }
  for (const face of faces) for (let j=2;j<face.length;j++) index.push(vertex(face[0]),vertex(face[j-1]),vertex(face[j]));
  for (const q of [-1,1]) surface(32,18,(a,v) => {
    const r = sin(PI*v);
    return [q*30.5+14*r*sin(a),1655-14*cos(PI*v),71+14*r*cos(a),.45];
  });
  // A swept hairline with short ridges following the part; ends tuck into the scalp.
  const long = ['long','tail','fringe'].includes(style), bald = style === 'bald';
  if (!bald) surface(144,44,(a,v) => {
    const back = 1-ease(-.5,.76,cos(a)), t = a+.39*v;
    const edge = 1709 - 66*back - 41*back**3 + 6*sin(3*a) + 3*sin(7*a) - (style==='fringe'?19:0);
    const y = edge + (1781-edge)*v, top = Math.sqrt(Math.max(0,1-((y-1673)/108)**2));
    const wave = 2*sin(17*t) + 1.3*cos(32*t) + .7*sin(57*t);
    const radius = top * (.84+.16*ease(0,.13,v));
    return [sin(a)*radius*(86+wave+(long?5:0)), y, -3+cos(a)*radius*(104+wave), .87+.028*wave];
  });
  if (long) surface(72,40,(a,v) => {
    const tail = style==='tail', t = a + .36*sin(7*v), mass = sin(PI*v)**.4;
    const r = mass * (1+.045*sin(17*t)+.06*cos(9*t));
    return [(tail?38:91)*r*sin(a)+ (tail?12*sin(7*v):0), (tail?1400:1460)+(tail?307:257)*v,
      (tail?-123+46*v:-62)+(tail?40:50)*r*cos(a), .82+.07*cos(9*t)];
  });
  if (style==='cap') {
    surface(64,20,(a,v) => [93*sin(a)*cos(v*PI/2),1694+96*sin(v*PI/2),110*cos(a)*cos(v*PI/2),.98]);
    surface(48,10,(a,v) => [79*sin(a)*sin(v*PI),1694+8*v-9*cos(a),92+63*cos(a)*sin(v*PI),.98]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('hollow',new THREE.Float32BufferAttribute(tones,1));
  g.setIndex(index); g.computeVertexNormals(); return g;
}
