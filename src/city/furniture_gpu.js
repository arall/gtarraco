// Compute distance classes in one dispatch. WebGL still consumes the instance matrices.
export async function classifyOnGPU(points) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter || !points.length) return null;
  const device = await adapter.requestDevice();
  const buffer = (size, usage) => device.createBuffer({ size, usage });
  const U = GPUBufferUsage, size = points.byteLength / 2;
  const positions = buffer(points.byteLength, U.STORAGE | U.COPY_DST);
  const eye = buffer(16, U.UNIFORM | U.COPY_DST);
  const classes = buffer(size, U.STORAGE | U.COPY_SRC);
  const result = buffer(size, U.MAP_READ | U.COPY_DST);
  device.queue.writeBuffer(positions, 0, points);
  const module = device.createShaderModule({ code: `
    @group(0) @binding(0) var<storage, read> points: array<vec2f>;
    @group(0) @binding(1) var<uniform> eye: vec4f;
    @group(0) @binding(2) var<storage, read_write> near: array<u32>;
    @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
      if (id.x >= arrayLength(&points)) { return; }
      let d = points[id.x] - eye.xy;
      near[id.x] = select(0u, 1u, dot(d,d) < eye.z);
    }` });
  const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries:
    [positions, eye, classes].map((buffer, binding) => ({ binding, resource: { buffer } })) });
  let lost = false;
  device.lost.then(() => { lost = true; });
  return async (x,z,r) => {
    if (lost) throw Error('GPU lost');
    device.queue.writeBuffer(eye, 0, new Float32Array([x,z,r*r,0]));
    const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass();
    pass.setPipeline(pipeline); pass.setBindGroup(0,group);
    pass.dispatchWorkgroups(Math.ceil(points.length / 128)); pass.end();
    encoder.copyBufferToBuffer(classes,0,result,0,size);
    device.queue.submit([encoder.finish()]);
    await result.mapAsync(GPUMapMode.READ);
    try { return new Uint32Array(result.getMappedRange()).slice(); }
    finally { result.unmap(); }
  };
}
