import * as THREE from 'three';

export const skip = [];

export function makeSite(city, ground, blocks) {
  const cube = new THREE.BoxGeometry(), p = cube.attributes.position;
  const positions = [], colors = [], indices = [];
  const steel = 0x484943, ivory = 0xe2dfd2;
  function frame(x,z,angle) {
    const c = Math.cos(angle), s = Math.sin(angle), y = ground.at(x,z);
    const point = (u,v) => [x+c*u-s*v,z+s*u+c*v];
    function box(u,h,v,w,t,d,tint) {
      const start = positions.length/3, color = new THREE.Color(tint);
      for (let i=0;i<p.count;i++) {
        const [a,b] = point(u+w*p.getX(i),v+d*p.getZ(i));
        positions.push(a,y+h+t*p.getY(i),b);
        colors.push(color.r,color.g,color.b);
      }
      for (const j of cube.index.array) indices.push(start+j);
    }
    return {box,point,y};
  }

  // Long seats either side of the diagonal approach through the tree grid.
  for (const [x,z] of [[-328.8,-693.8],[-343.9,-693.4],[-340.6,-698.6],[-365,-688]]) {
    const {box,point,y} = frame(x,z,2.17);
    for (const u of [-1.18,1.18]) box(u,.12,0,.16,.55,.66,steel);
    for (let i=-2;i<=2;i++) box(0,.435,i*.157,3.4,.09,.14,i%2 ? 0x874531 : 0x985338);
    blocks.add(point(-1.7,0),point(1.7,0),y+.48);
  }

  // Café terrace along A2. Leave the centre of the entrance clear.
  for (const [x,z] of [[-364,-715],[-359.5,-713],[-356,-711.6],[-354,-710.8],
    [-349,-708.6],[-347,-707.7],[-344.5,-706.4],[-342.8,-705.6]]) {
    const {box,point,y} = frame(x,z,.42);
    box(0,.74,0,1.35,.065,.78,ivory);
    box(0,.32,0,.11,.82,.11,steel);
    box(0,.05,0,.63,.08,.49,steel);
    for (const side of [-1,1]) for (const u of [-.33,.33]) {
      box(u,.44,side*.67,.44,.06,.42,ivory);
      box(u,.67,side*.86,.44,.42,.055,ivory);
      for (const a of [-.17,.17]) box(u+a,.17,side*.67,.04,.51,.32,steel);
    }
    blocks.add(point(-.6,0),point(.6,0),y+.78);
  }
  cube.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true}));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'Campus Catalunya · terrace and benches';
  return mesh;
}
