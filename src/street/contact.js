import * as THREE from 'three';

/** A dark spot that fades towards its edge, on a plane of 2 by 2; the length of the second column of its matrix is how dark. Gone at 38 m. */
export const spot = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export const spotMaterial = () => new THREE.ShaderMaterial({
  depthWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  vertexShader: `varying vec2 p; varying float strength;
    void main(){
      p = position.xz;
      vec4 at = modelViewMatrix * instanceMatrix * vec4(position,1.);
      strength = (1.-smoothstep(20.,38.,-at.z))*length(instanceMatrix[1].xyz);
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `varying vec2 p; varying float strength;
    void main(){
      vec2 q = p*p;
      float shade = 1.-smoothstep(.01,1.,dot(q,q));
      gl_FragColor = vec4(.008,.006,.005,shade*strength);
    }`,
});

/** Local occlusion below the chassis and at ground contact, even in the shade. */
export function contacts(scene, cars, traffic, crowd) {
  const plane = spot(), material = spotMaterial();
  const mesh = new THREE.InstancedMesh(plane, material, 1024);
  mesh.frustumCulled = false; mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const matrix = new THREE.Matrix4(), stamp = new THREE.Matrix4(), scale = new THREE.Vector3();
  const types = [cars, traffic].flatMap(q => Object.values(q?.rows.kinds ?? {}).flatMap(({ meshes, k }) => meshes.slice(0, 3).map(m => [m, k])));
  function mark(x,z,w,l,opacity) {
    if (mesh.count === mesh.instanceMatrix.count) return;
    stamp.makeScale(w,opacity,l).setPosition(x,.018,z).premultiply(matrix);
    mesh.setMatrixAt(mesh.count++, stamp);
  }
  function vehicle(k) {
    mark(0,0,k.W*.68,k.L*.58,.56);
    for (const axle of k.axles) {
      mark(-k.track,axle-k.L/2,.27,.39,.61);
      mark(k.track,axle-k.L/2,.27,.39,.61);
    }
  }
  return (camera,car,bike,walker,raised = [],birds = null) => {
    mesh.count = 0;
    const near = () => scale.setFromMatrixPosition(matrix).distanceToSquared(camera.position) < 42*42;
    for (const [body,k] of types) if (body.visible) for (let i=0;i<body.count;i++) {
      body.getMatrixAt(i,matrix);
      if (near()) vehicle(k);
    }
    for (const c of raised) if (c !== car && c.group.visible) { matrix.copy(c.group.matrixWorld); if (near()) vehicle(c.kind); }
    if (car?.group.visible) { matrix.copy(car.group.matrixWorld); vehicle(car.kind); }
    if (bike?.group.visible) {
      matrix.copy(bike.group.matrixWorld);
      mark(0,.52,.11,.29,.55); mark(0,-.52,.11,.29,.55);
    }
    function person(group) {
      if (!group.visible) return;
      matrix.makeRotationY(group.rotation.y).setPosition(group.position);
      if (near()) mark(0,0,.36,.48,.29);
    }
    for (const o of crowd.all) person(o.walker.group);
    if (walker) person(walker.group);
    if (birds) for (const b of birds.standing(camera.position)) { matrix.makeRotationY(b.yaw).setPosition(b.x,b.y,b.z); const k=b.flock.kind==='gull'?1.7:1; mark(0,0,.055*k,.1*k,.4); }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0,16*mesh.count);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
