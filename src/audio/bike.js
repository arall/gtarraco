export function createBike(ctx, output, noise) {
  const mix = ctx.createWaveShaper();
  mix.curve = Float32Array.from({ length: 2049 }, (_, i) =>
    0.24 * Math.tanh((i - 1024) / 246));
  mix.connect(output);

  function layer(offset, q) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = q;
    const volume = ctx.createGain();
    volume.gain.value = 0;
    source.connect(band).connect(volume).connect(mix);
    source.start(0, offset);
    return (hz, gain) => {
      band.frequency.setTargetAtTime(hz, ctx.currentTime, 0.06);
      volume.gain.setTargetAtTime(gain, ctx.currentTime, 0.04);
    };
  }

  const tires = layer(0, 0.65);
  const wind = layer(0.73, 0.48);
  const brakes = layer(1.34, 6);

  // A short repeating envelope gates fresh noise on every tooth engagement.
  const ticks = ctx.createBufferSource();
  ticks.buffer = ctx.createBuffer(1, 1024, ctx.sampleRate);
  const envelope = ticks.buffer.getChannelData(0);
  for (let i = 0; i < envelope.length; i++) envelope[i] = Math.exp(-i / 95);
  ticks.loop = true;
  const gate = ctx.createGain();
  gate.gain.value = 0;
  ticks.connect(gate.gain);
  ticks.start();
  gate.connect(mix);

  const drive = ctx.createBufferSource();
  drive.buffer = noise;
  drive.loop = true;
  const metal = ctx.createBiquadFilter();
  metal.type = 'bandpass';
  metal.Q.value = 3;
  const level = ctx.createGain();
  level.gain.value = 0;
  drive.connect(metal).connect(level).connect(gate);
  drive.start(0, 2.1);

  return function update({ speed, pedaling, braking, x = 0, z = 0, riding }) {
    const v = riding ? Math.min(20, Math.abs(speed)) : 0;
    const roll = Math.sqrt(Math.min(1, v / 9));
    const rough = 0.5 + 0.3 * Math.sin(x / 14 + z / 23) + 0.2 * Math.sin(z / 5 - x / 8);
    tires(180 + 520 * rough + 24 * v, roll * (0.055 + 0.045 * rough));
    wind(105 + 13 * v, 0.14 * Math.min(1, (v / 14) ** 2));
    brakes(1250 + 44 * v, braking ? 0.105 * roll : 0);

    const rate = v * (pedaling ? 6 : 9);
    ticks.playbackRate.setTargetAtTime(rate * ticks.buffer.duration, ctx.currentTime, 0.05);
    metal.frequency.setTargetAtTime(pedaling ? 1750 : 3600, ctx.currentTime, 0.025);
    level.gain.setTargetAtTime(roll * (pedaling ? 0.095 : 0.07), ctx.currentTime, 0.03);
  };
}
