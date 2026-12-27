import * as THREE from 'three';

export const skip = new Set(Array.from({ length: 23 }, (_, i) => `83100031_${i}`));

const stone = 0xd5bd9e, base = 0xd2af99, trim = 0xe6ccab, shade = 0xa37f62;
const iron = 0x22252d, brass = 0xb69356, clay = 0xaa5744, ivory = 0xfff4dd;
const sides = [-1, 1], pi = Math.PI;

// A little stroke alphabet for the individual ceramic plaques.
const letters = {
  M:'0600234046', E:'40000646 0333', R:'06003041423303 2346', C:'4130100105163645',
  A:'0602204246 0343', T:'0040 2026', P:'06003041423303', U:'000516364540',
  B:'06003041423303 3344453606', L:'000646', I:'0040 2026 0646', Y:'002340 2326',
  N:'06004640', 1:'012026', 9:'063645411001021343', 5:'4000033344453606',
};

export function makeSite(city, ground, blocks) {
  const site = new THREE.LOD();
  site.name = 'Mercat Central';
  site.position.set(-462.815, 0, 52.68);
  site.rotation.y = -Math.atan2(44.14, 73.52);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glass = new THREE.MeshLambertMaterial({ color: 0x8aafaf, transparent: true, opacity: .36,
    side: THREE.DoubleSide, depthWrite: false });
  const panes = [];
  const cube = new THREE.BoxGeometry(), plane = new THREE.PlaneGeometry();
  const disk = new THREE.CylinderGeometry(1, 1, 1, 20).rotateX(pi / 2);
  const ball = new THREE.SphereGeometry(1, 8, 6);
  const leaf = new THREE.OctahedronGeometry(1);
  const colour = new THREE.Color(), p = new THREE.Vector3(), n = new THREE.Vector3();
  let yaw, near, pos, normal, rgb, indices;

  function put(g, c, x, y, z, w = 1, h = 1, d = 1, angle = 0) {
    const start = pos.length / 3, { position, normal: normals } = g.attributes;
    const ca = Math.cos(angle), sa = Math.sin(angle), cy = Math.cos(yaw), sy = Math.sin(yaw);
    colour.setHex(c);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const u = x + ca*w*p.x - sa*h*p.y, v = z + d*p.z;
      pos.push(cy*u + sy*v, y + sa*w*p.x + ca*h*p.y, cy*v - sy*u);
      n.fromBufferAttribute(normals, i).set(n.x/w, n.y/h, n.z/d).normalize();
      const a = ca*n.x - sa*n.y;
      normal.push(cy*a + sy*n.z, sa*n.x + ca*n.y, cy*n.z - sy*a);
      rgb.push(colour.r, colour.g, colour.b);
    }
    if (g.index) for (const i of g.index.array) indices.push(start + i);
    else for (let i = 0; i < position.count; i++) indices.push(start + i);
  }
  const box = (...args) => put(cube, ...args);
  function stroke(c, z, x, y, u, v, thickness) {
    put(plane, c, (x+u)/2, (y+v)/2, z, Math.hypot(u-x,v-y)+thickness/2, thickness, 1, Math.atan2(v-y,u-x));
  }
  function arch(c, x, y, z, r, rise, depth) {
    const s = new THREE.Shape();
    s.absellipse(0, 0, r, rise, 0, pi, false);
    s.closePath();
    put(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: near ? 16 : 8 }), c, x, y, z);
  }
  function roll(c, x, y, z, r, t) {
    put(new THREE.TorusGeometry(r, t, 6, near ? 32 : 12, pi), c, x, y, z);
  }

  function vault(x, y, length, r, rise) {
    arch(0xeee0c1, x, y, -length/2, r, rise, length);
    // Chains of glazed lozenges follow the barrel, red near the eaves.
    for (const sign of sides) for (const a of [0.31, 1.08]) {
      const size = a < 1 ? 0.34 : 0.21;
      for (let i = -Math.floor(length/3.6); i <= Math.floor(length/3.6); i++) {
        for (let j = near ? -2 : 0; j <= (near ? 2 : 0); j++) {
          const b = a + j*size/r;
          const tile = new THREE.PlaneGeometry(size, size).rotateZ(pi/4).rotateX(-pi/2)
            .rotateZ(-sign*Math.atan2(rise*Math.sin(b),r*Math.cos(b)));
          for (const k of j === 0 || Math.abs(j) === 2 ? [0] : sides)
            put(tile, a < 1 ? 0x57574d : clay, x + sign*(r+.025)*Math.sin(b), y+(rise+.03)*Math.cos(b), i*1.75+k*size);
        }
      }
    }
  }

  function scroll(x,y,z,r,s,c) {
    let last;
    for (let i = 0; i <= 22; i++) {
      const a = i*.42, radius = r*(1-i/25);
      const point = [x+s*radius*Math.sin(a),y+radius*Math.cos(a)];
      if (last) stroke(c,z,...last,...point,r*.14);
      last = point;
    }
  }

  function crest(y,z) {
    const shield = new THREE.Shape();
    shield.moveTo(-.77,.52);
    shield.lineTo(.77,.52);
    shield.bezierCurveTo(.79,-.23,.52,-.67,0,-.96);
    shield.bezierCurveTo(-.52,-.67,-.79,-.23,-.77,.52);
    put(new THREE.ExtrudeGeometry(shield,{depth:.38,bevelEnabled:false,curveSegments:8}),0xbc8961,0,y,z-.1);
    for (let k = -2; k <= 2; k++) {
      const x = k*.26;
      box(shade,x*1.16,y+.86,z+.08,.15,.57,.25,-k*.19);
      put(ball,trim,x*1.34,y+1.14,z+.09,.105,.14,.11);
      if (!near) continue;
      for (let j = 0; j < 10; j++) {
        const wave = t => x+.059*Math.sin(t*1.65);
        const level = t => y+.49-t*(.135-.02*Math.abs(k));
        stroke(clay,z+.3,wave(j),level(j),wave(j+1),level(j+1),.118);
      }
    }
    box(shade,0,y+.63,z+.07,1.53,.22,.5);
    if (!near) return;
    for (const s of sides) {
      scroll(s*.74,y+.24,z+.32,.21,s,trim);
      for (let i = 0; i < 6; i++) put(ball,shade,s*(.75-.016*i*i),y+.12-i*.16,z+.15,.115,.175,.13,-s*i*.15);
    }
    for (let i = -4; i <= 4; i++) put(disk,trim,i*.16,y+.62,z+.33,.048,.052,.05);
  }

  function plaques(z, spring, r) {
    const words = ['ANY', ...'MERCAT', '', ...'PUBLIC', '1915'];
    words.forEach((word, i) => {
      const a = (7-i)*.204, ca = Math.cos(a), sa = Math.sin(a);
      const x = -r*sa, y = spring+r*ca;
      if (!word) {
        crest(y,z);
        return;
      }
      put(disk, shade, x, y, z, .55, .73, .35, a);
      if (!near) return;
      put(disk, ivory, x, y, z+.18, .45, .57, .05, a);
      for (const s of sides) {
        put(ball,shade,x+s*.54*ca,y+s*.54*sa,z+.06,.096,.36,.13,a);
        put(ball,trim,x+s*.54*ca+.24*sa,y+s*.54*sa-.24*ca,z+.14,.082,.15,.1,a);
      }
      const f = word.length === 1 ? .104 : .034;
      [...word].forEach((letter, k) => {
        for (const path of letters[letter].split(' ')) {
          let last;
          for (let j = 0; j < path.length; j += 2) {
            const u = (Number(path[j])-2+6*(k-(word.length-1)/2))*f, v = (3-path[j+1])*f;
            const point = [x+ca*u-sa*v, y+sa*u+ca*v];
            if (last) stroke(0x222c47, z+.22, ...last, ...point, f);
            last = point;
          }
        }
      });
    });
  }

  // Round only the two exposed corners. The lowest riser extends into the sloping pavement.
  function tread(z, depth, w, top, height, colour) {
    const r = Math.min(depth*.8,w*.34), shape = new THREE.Shape();
    shape.moveTo(-w,0);
    shape.lineTo(w,0);
    shape.lineTo(w,-depth+r);
    shape.absarc(w-r,-depth+r,r,0,-pi/2,true);
    shape.lineTo(-w+r,-depth);
    shape.absarc(-w+r,-depth+r,r,-pi/2,-pi,true);
    shape.closePath();
    put(new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:near ? 4 : 1}).rotateX(-pi/2),colour,0,top-height,z);
  }

  // The western entrance bridges the lower approach. The side guard returns
  // to the wall at the first pier of the corner bay (view 1801).
  function westLanding(z, floor, depth) {
    const edge = 9.65, length = 6.15, end = z+length, steel = 0x434849;
    const point = (x,v) => {
      const a = yaw + site.rotation.y;
      return [site.position.x + x*Math.cos(a)+v*Math.sin(a), site.position.z + v*Math.cos(a)-x*Math.sin(a)];
    };
    function guard(x,v,u,w,y,count) {
      const dx = (u-x)/count, dz = (w-v)/count;
      const midX = (x+u)/2, midZ = (v+w)/2;
      box(steel,midX,y+1.02,midZ,Math.abs(u-x)+.05,.052,Math.abs(w-v)+.05);
      box(steel,midX,y+.046,midZ,Math.abs(u-x)+.08,.092,Math.abs(w-v)+.08);
      for (let i = 0; i <= count; i++) {
        box(0x727875,x+dx*i,y+.525,v+dz*i,.038,1.01,.038);
        if (near && i < count) panes.push([x+dx*(i+.5),y+.54,v+dz*(i+.5),Math.hypot(dx,dz)-.03,dx ? 0 : pi/2]);
      }
    }
    box(0x414344,0,floor-.19,z+depth/2,8.6,.34,depth);
    box(0x777770,0,floor-.025,z+depth/2,8.65,.05,depth+.04);
    for (const s of sides) {
      guard(s*2.52,z+depth,s*4.3,z+depth,floor,2);
      guard(s*4.3,z,s*4.3,z+depth,floor,3);
      box(0x303334,s*3.96,32,z+.19,.42,2.08,.53);
      box(0x252a2d,s*3.96,32,z+depth-.36,.42,2.08,.42);
    }
    // Dark reveal and descending treads between the bridge and street rail.
    box(0x191f23,5.98,32.36,z+.06,6.9,1.91,.12);
    box(0x393d3e,6.96,31.64,z+length/2,5.38,.72,length);
    box(0x232a2e,3.4,31.55,z+length/2,1.78,.9,length);
    for (let i = 0; i < 5; i++) {
      const y = 32.01+i*.078;
      box(0x575b5c,6.96,y-.21,end-1.62+i*.36,5.29,.42,.36);
      box(0x919491,6.96,y,end-1.79+i*.36,5.29,.027,.045);
    }
    guard(edge,z,edge,end,32,5);
    guard(edge,end,2.52,end,32,6);
    guard(2.52,end,2.52,z+depth,32,3);
    if (near && blocks) {
      blocks.add(point(edge,z-.32),point(edge,end),33.02);
      blocks.add(point(edge,end),point(2.52,end),33.02);
      blocks.add(point(2.52,end),point(2.52,z+depth),33.02);
    }
  }

  function gate(face, z) {
    const steps = [9, 0, 3, 10][face], west = face === 3;
    const floor = [33.36,31.36,33.61,33.36][face], rise = [ .18,0,.17,.18 ][face];
    const landing = west ? 2.95 : .16, run = .31, width = i => west ? 2.52 : 1.56+i*.15;
    const lip = z+landing+steps*run;
    box(0x171b21, 0, (floor+37.47)/2, z, 4.7, 37.47-floor, .09);
    if (!steps) box(0xafa599,0,floor-.44,z,4.8,.88,.36);
    else for (const s of sides) {
      box(base,s*1.97,32.38,z+.09,.93,4.4,.46);
      box(trim,s*1.97,34.58,z+.11,.95,.06,.48);
    }
    if (west) westLanding(z,floor,landing);
    arch(0x404751, 0, 37.48, z+.05, 2.34, .83, .07);
    box(iron, 0, 37.47, z+.19, 4.8, .12, .58);
    for (let i = 0; i < steps; i++) {
      const depth = landing+run*(i+1), h = floor-rise*i;
      const start = west ? z+landing : z;
      tread(start,z+depth-start,width(i),h-.04,i === steps-1 ? 1.1 : rise,0xbbaea0);
      tread(start,z+depth-start+.035,width(i)+.035,h,.047,0xe2d9c9);
    }
    if (near && steps && blocks) {
      const point = (x, v) => {
        const a = yaw + site.rotation.y;
        return [site.position.x + x*Math.cos(a)+v*Math.sin(a), site.position.z + v*Math.cos(a)-x*Math.sin(a)];
      };
      const w = width(steps-1);
      blocks.add(point(-w,lip), point(w,lip), floor);
      for (const s of sides) {
        if (west && s === 1) continue; // The lower guard already closes this side.
        blocks.add(point(s*w,lip), point(s*width(0),z+landing), floor);
        const edge = west ? 4.3 : 2.44;
        blocks.add(point(s*width(0),z+landing),point(s*edge,z+landing),floor);
        blocks.add(point(s*edge,z+landing),point(s*edge,z-.35),floor);
      }
    }
    if (!near) return;
    const drop = face === 1 ? 1.04 : 0;
    box(brass,0,35.89-drop,z+.21,.045,.85,.045);
    box(iron,0,floor+.08,z+.16,4.7,.16,.1);
    for (let j = -15; j <= 15; j++) {
      const x = j*.15, top = 35.9-drop-.17*Math.cos(x*2.1);
      box(0x665340, x, (top+floor)/2, z+.15, .025, top-floor, .04);
      put(ball, brass, x, top+.07, z+.15, .034,.085,.034);
      const curve = u => 35.73-drop-.17*Math.cos(u*2.1);
      if (j < 15) stroke(brass,z+.19,x,curve(x),x+.15,curve(x+.15),.05);
    }
    for (const s of sides) {
      const post = 36.81-drop;
      box(brass, s*1.46, (floor+post)/2, z+.17, .085, post-floor, .09);
      scroll(s*1.12,floor+.49,z+.23,.245,s,brass);
      scroll(s*2.02,36.06-drop,z+.23,.25,-s,brass);
      scroll(s*1.17,36.24-drop,z+.23,.18,s,brass);
      scroll(s*.13,36.12-drop,z+.23,.126,s,brass);
      for (let i = -1; i <= 1; i++) {
        const x = s*1.46+i*.28, y = 37.02-drop-Math.abs(i)*.24;
        stroke(brass,z+.2,s*1.46,36.13-drop,x,y,.055);
        put(ball, ivory, x,y,z+.2,.13,.14,.13);
      }
      for (let i = 0; i < 12; i++) {
        const u = i/12, v = (i+1)/12;
        const curve = t => floor+.12+(35.87-drop-floor)*(2*t-t*t);
        stroke(brass,z+.21,s*1.46*u*u,curve(u),s*1.46*v*v,curve(v),.045);
        stroke(clay,z+.19,s*2.29*u,38.38-.45*u*u,s*2.29*v,38.38-.45*v*v,.105);
      }
    }
    if (steps) {
      for (const x of [0,...sides.map(s => s*(west ? 2.38 : 1.44))]) {
        for (let i = 0; i < steps; i += 2) box(iron,x,floor+.42-rise*i,z+landing+run*i,.04,.91,.04);
        box(iron,x,floor+.42-rise*steps,lip,.04,.91,.04);
        put(new THREE.BoxGeometry(.055,.055,Math.hypot(run,rise)*steps).rotateX(Math.atan2(rise,run)),iron,x,floor+.87-rise*steps/2,z+landing+run*steps/2);
        if (west) box(iron,x,floor+.87,z+landing/2,.055,.055,landing);
      }
    }
  }

  function clock(face, z) {
    const y = 44, r = face === 2 ? .91 : .73;
    if (face === 2) {
      box(iron,0,42.11,z,2.52,2.63,.36);
      for (const s of sides) box(0x41504b,s*.57,41.93,z+.21,1.09,1.96,.1);
      put(new THREE.CylinderGeometry(1.44,1.29,.23,24),brass,0,40.86,z,1,1,.56);
    }
    put(disk,brass,0,y,z+.25,r+.08,r+.08,.24);
    put(disk,ivory,0,y,z+.39,r,r,.08);
    if (!near) return;
    for (let i = 0; i < 60; i++) {
      const a = i*pi/30;
      box(iron,.85*r*Math.sin(a),y+.85*r*Math.cos(a),z+.45,.026,i%5 ? .038 : .16,.02,-a);
    }
    box(iron,0,y+.13,z+.48,.055,1.04,.05);
    put(disk,brass,0,y,z+.51,.08,.08,.05);
  }

  function grille(x, z, bottom, head, r, curved, lights) {
    box(near ? iron : 0x404049,x,(head+bottom)/2,z,2*r,head-bottom,.1);
    if (curved) arch(iron,x,head,z-.05,r,r,.1);
    if (!near) return;
    for (let y = bottom+.05; y < head+(curved ? r : 0); y += .091) {
      const w = Math.sqrt(r*r-Math.max(0,y-head)**2);
      put(plane,0x797873,x,y,z+.066,2*w,.028);
    }
    for (let i = 1; i < lights; i++) {
      const u = r*(2*i/lights-1), h = head-bottom+(curved ? Math.sqrt(r*r-u*u) : 0);
      box(0x887969,x+u,bottom+h/2,z+.09,.044,h,.05);
    }
  }

  function surround(x, z, main) {
    const r = main ? 5.85 : 4, spring = main ? 43.32 : 42.69;
    const clear = main ? 2.35 : 1.94, sill = main ? 34.58 : 36.35;
    box(stone,x,(spring+30)/2,z-.49,2*r,spring-30,1.2);
    arch(stone,x,spring,z-1.09,r,r,1.2);
    roll(main ? clay : shade,x,spring,z+.13,r-.13,.14);
    grille(x,z+.18,main ? 38.8 : sill,spring,clear,true,main ? 5 : 4);
    for (let i = 0; i < (near ? 5 : 1); i++) {
      const radius = clear+.105+i*(main ? .184 : .132), t = main ? .105 : .082;
      roll(i%2 ? 0xc09d7b : trim,x,spring,z+.25,radius,t);
      for (const s of sides) put(new THREE.CylinderGeometry(t,t,spring-sill,8),i%2 ? 0xc09d7b : trim,x+s*radius,(spring+sill)/2,z+.25);
    }
    if (main) plaques(z+.28,spring,r-.09);
    else box(trim,x,sill,z+.21,4.96,.16,.6);
  }

  function flower(x,y,z) {
    for (let i = 0; i < 8; i++) {
      const a = i*pi/4;
      put(leaf,i%2 ? stone : trim,x-.24*Math.sin(a),y+.24*Math.cos(a),z,.114,.245,.104,a);
    }
    put(ball,shade,x,y,z+.07,.125,.125,.095);
    put(leaf,trim,x,y+.56,z-.04,.22,.28,.12);
  }

  function wing(z, side, count, end) {
    const pitch = (end-6.19)/count;
    for (let i = 0; i <= count; i++) {
      const x = side*(6.19+i*pitch);
      box(stone,x,37.75,z,.78,6.4,.72);
      box(trim,x,40.99,z,.99,.28,.92);
      put(disk,shade,x,41.77,z+.25,.57,.65,.51);
      if (near) {
        put(new THREE.TorusGeometry(.47,.067,5,16),trim,x,41.77,z+.52);
        flower(x,41.77,z+.54);
        for (const sign of sides) {
          put(disk,shade,x+sign*.41,41,z+.48,.19,.19,.12);
          scroll(x+sign*.41,41,z+.56,.19,sign,trim);
          put(leaf,stone,x+sign*.32,40.68,z+.37,.085,.23,.092,sign*.18);
        }
      }
      if (i === count) continue;
      const mid = x+side*pitch/2, w = pitch-.73;
      grille(mid,z-.21,36.46,40,w/2,false,7);
      if (near) {
        for (let j = 0; j < 15; j++) for (const s of sides)
          box(0x5c6162,mid+w*((j+.5)/15-.5),39.78,z-.08,.046,.54,.055,s*pi/4);
        box(iron,mid,39.55,z-.08,w,.09,.13);
        for (let j = 0; j < 5; j++) for (let k = 0; k < 9; k++)
          put(plane,[0xd3ba99,0xdac1a1,0xcfb697][(k+2*j)%3],mid+w*((k+.5)/9-.5),34.79+j*.37,z-.28,w/9-.014,.355);
      }
    }
  }

  function model(detail) {
    near = detail;
    pos = []; normal = []; rgb = []; indices = [];
    yaw = 0;
    box(stone,0,36,0,73.2,11.6,33.6);
    box(0x506376,0,42.45,0,73,2.2,11.1);
    box(0x506376,0,42.52,0,11.42,1.6,33.8);
    vault(0,43.32,34,5.74,6.05);
    yaw = pi/2;
    for (const s of sides) vault(s*11.25,41.8,73.4,5.52,4.53);
    vault(0,43.35,73.4,5.65,5.72);
    for (let face = 0; face < 4; face++) {
      yaw = face*pi/2;
      const long = face%2 === 0, z = long ? 17.1 : 36.9, half = long ? 36.9 : 17.1;
      box(base,0,32.34,z-.13,half*2,4.52,.55);
      box(trim,0,34.58,z-.08,half*2,.09,.55);
      for (const s of sides) {
        const length = half-13.85, x = s*(5.85+length/2);
        box(shade,x,41.3,z-.1,length,.48,.63);
        box(trim,x,41.65,z,length,.24,.8);
        box(trim,x,41.05,z,length,.12,.63);
        wing(z,s,long ? 3 : 1,half-7.76);
        surround(s*(half-4),z,false);
      }
      surround(0,z,true);
      gate(face,z+.26);
      if (face === 1 || face === 2) clock(face,z+.48);
    }
    const opaqueCount = indices.length;
    if (near) for (const [x,y,z,w,a] of panes)
      put(new THREE.PlaneGeometry(w,.89).rotateY(a),0xffffff,x,y,z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(indices);
    if (near) {
      g.addGroup(0,opaqueCount,0);
      g.addGroup(opaqueCount,indices.length-opaqueCount,1);
    }
    const mesh = new THREE.Mesh(g,near ? [material,glass] : material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  site.addLevel(model(true),0);
  site.addLevel(model(false),118,.1);
  return site;
}
