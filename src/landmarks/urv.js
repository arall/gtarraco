import * as THREE from 'three';

export const skip = ['81508990', '177515891', '81508992', '177515892', '81508986', '81508985', '81508988', '81508989'];

// Edge numbers in the unmodified city rings, starting at zero.
const doors = {81508992:[1,4], 177515892:[6], 81508990:[3], 177515891:[9], 81508986:[1]};
const metal = 0x999b94, dark = 0x333637, red = 0x962439;
const letters = {
  U:'101101101101111', R:'110101110101101', V:'101101101101010',
  A:'010101111101101', C:'111100100100111', D:'110101101101110',
  1:'010110010010111', 2:'111001111100111',
};

export function makeSite(city, ground) {
  const root = new THREE.LOD();
  const buildings = city.buildings.filter(b => skip.includes(b.id));
  if (!buildings.length) return root;
  const near = makeMesh(buildings,ground,false), far = makeMesh(buildings,ground,true);
  near.geometry.computeBoundingBox();
  near.geometry.boundingBox.getCenter(root.position);
  for (const mesh of [near,far]) mesh.position.copy(root.position).negate();
  far.visible = false;
  return root.addLevel(near,0).addLevel(far,320);
}

function makeMesh(buildings, ground, distant) {
  const pos = [], colors = [], indices = [];
  const cube = new THREE.BoxGeometry(), p = cube.attributes.position;
  function face(points, tint) {
    const start = pos.length / 3, c = new THREE.Color(tint);
    for (const pt of points) { pos.push(...pt); colors.push(c.r,c.g,c.b); }
    indices.push(start,start+1,start+2);
    if (points.length === 4) indices.push(start,start+2,start+3);
  }
  for (const b of buildings) {
    const k = skip.indexOf(b.id);
    const ring = b.r[0], plan = [];
    for (let i=0; i<ring.length; i+=2) plan.push(new THREE.Vector2(ring[i],ring[i+1]));
    const clockwise = THREE.ShapeUtils.isClockWise(plan);
    const bridge = k >= 5, base = bridge ? b.m+4 : b.b-3;
    const roof = b.t, levels = [6,6,4,5,2,1,1,1][k];
    for (const tri of THREE.ShapeUtils.triangulateShape(plan, [])) {
      face(tri.map(i => [plan[i].x,roof,plan[i].y]).reverse(),0x89867e);
      if (bridge) face(tri.map(i => [plan[i].x,base,plan[i].y]),dark);
    }
    plan.forEach((point,i) => {
      const next = plan[(i+1)%plan.length];
      const [a,e] = clockwise ? [point,next] : [next,point];
      const w = a.distanceTo(e), dx = (e.x-a.x)/w, dz = (e.y-a.y)/w;
      const at = (u,y,d=0) => [a.x+dx*u-dz*d,y,a.y+dz*u+dx*d];
      function panel(x,y,l,h,d,c) {
        face([at(x,y,d),at(x+l,y,d),at(x+l,y+h,d),at(x,y+h,d)],c);
      }
      function box(x,y,d,l,h,t,c) {
        const start = pos.length/3, col = new THREE.Color(c);
        for (let j=0; j<p.count; j++) {
          pos.push(...at(x+p.getX(j)*l,y+p.getY(j)*h,d+p.getZ(j)*t));
          colors.push(col.r,col.g,col.b);
        }
        for (const index of cube.index.array) indices.push(start+index);
      }
      panel(0,base,w,roof-base,0,k<2 ? 0xbcb9ad : k===4 ? 0x98836f : 0x635751);
      if (!distant) box(w/2,roof,.01,w,.16,.34,metal);
      const entry = doors[b.id]?.includes(i), mid = w/2;
      const [x,,z] = at(mid,0,.4), street = ground.at(x,z);
      const floor = bridge ? base : b.m, pitch = (roof-floor)/levels;
      if (w<4) return;
      const n = Math.round((w-.6)/1.52), bay = (w-.6)/n;
      for (let row=0; row<levels; row++) {
        const y = floor+row*pitch, sill = row ? y+.84 : bridge ? y+.35 : Math.min(street,y)-.5;
        const h = y+pitch-.6-sill;
        if (distant) {
          // One continuous glazing strip per floor.
          panel(.23,sill-.08,w-.46,h+.16,.12,0x4b595d);
          continue;
        }
        panel(.23,sill-.08,w-.46,h+.16,.025,dark);
        for (let j=0; j<n; j++) {
          const u = .3+j*bay;
          panel(u,sill,bay-.07,h,.045,[0x425256,0x516064,0x394447,0x637174,0x46575b][(j*3+i+row*2)%5]);
          panel(u,sill+h*.73,bay-.07,.055,.065,dark);
          if (row || bridge) box(u,y+pitch/2,.17,.085,pitch-.08,.34,k<2 ? metal : dark);
          else if (j%3===0 && (!entry || Math.abs(u-mid)>3)) box(u,(sill+y+pitch)/2,.22,.36,y+pitch-sill,.48,0x938e81);
        }
        box(mid,sill-.05,.12,w-.28,.13,.34,metal);
        box(mid,y+pitch-.38,.14,w,.35,.35,k<2 ? 0xd2cfc2 : 0x453c37);
      }
      if (distant || !entry) return;
      panel(mid-2.6,street-.35,5.2,3.65,.33,0x212728);
      for (let j=-2;j<2;j++) {
        panel(mid+j*1.25,street,1.2,2.78,.37,0x375056);
        box(mid+j*1.25+.6,street+1.36,.4,1.2,.09,.05,metal);
      }
      for (const side of [-1,1]) {
        box(mid+side*.12,street+1.15,.46,.045,.78,.08,metal);
        box(mid+side*2.7,street+1.45,.29,.23,3.7,.6,dark);
      }
      box(mid,street+3.22,1.24,6.8,.27,2.55,dark);
      box(mid,street+3.32,2.55,6.8,.68,.12,red);
      function label(text,center) {
        [...text].forEach((char,g) => {
          const x = center+(g-(text.length-1)/2)*.4;
          for (let j=0;j<15;j++) if (letters[char]?.[j]==='1')
            panel(x+(j%3-1.5)*.094,street+3.46-Math.floor(j/3)*.094,.094,.094,2.64,0xfffaf2);
        });
      }
      label('URV',mid);
      if (b.n) {
        panel(mid+2.24,street+2.98,1.16,.68,2.625,dark);
        label(b.n,mid+2.82);
      }
    });
  }
  cube.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76}));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
