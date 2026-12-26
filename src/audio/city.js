export function createCity(ctx, output, noise) {
  const places = [], start = ctx.currentTime;
  const mix = ctx.createWaveShaper();
  mix.curve = Float32Array.from({ length: 1025 }, (_, i) => .375 * Math.tanh((i - 512) / 192));
  mix.connect(output);

  function place(x, z, radius) {
    const level = ctx.createGain(), pan = ctx.createStereoPanner();
    level.gain.value = 0;
    level.connect(pan).connect(mix);
    const site = { x, z, radius, level, pan };
    places.push(site);
    return site;
  }

  let offset = 0;
  function wash(site, hz, q, amount, motion = () => 1) {
    const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), volume = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    offset += .371;
    source.playbackRate.value = .96 + .08 * Math.sin(offset * 5);
    band.type = 'bandpass';
    band.frequency.value = hz;
    band.Q.value = q;
    volume.gain.value = 0;
    source.connect(band).connect(volume).connect(site.level);
    source.start(start, offset % noise.duration);
    (site.layers ??= []).push(t => volume.gain.setTargetAtTime(amount * motion(t), ctx.currentTime, .045));
  }

  function note(site, at, hz, peak, attack, duration, end = hz, type = 'sine') {
    const osc = ctx.createOscillator(), envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + duration);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(peak, at + attack);
    envelope.gain.exponentialRampToValueAtTime(.00001, at + duration);
    osc.connect(envelope).connect(site.level);
    osc.start(at);
    osc.stop(at + duration);
  }

  // Decode only when in earshot. Leave a quiet interval between recordings.
  function recording(site, name, amount, gap, ready = () => true) {
    let buffer, loading = false;
    site.call = at => {
      if (!buffer) {
        if (!loading) {
          loading = true;
          fetch(`${import.meta.env.BASE_URL}audio/${name}.mp3`)
            .then(r => r.arrayBuffer()).then(bytes => ctx.decodeAudioData(bytes))
            .then(decoded => { buffer = decoded; })
            .catch(error => { site.call = null; console.warn(name, error); });
        }
        return .25;
      }
      if (!ready()) return .25;
      const source = ctx.createBufferSource(), envelope = ctx.createGain();
      source.buffer = buffer;
      const end = at + buffer.duration;
      envelope.gain.setValueAtTime(0, at).linearRampToValueAtTime(amount, at + .3)
        .setValueAtTime(amount, end - 1).linearRampToValueAtTime(0, end);
      source.connect(envelope).connect(site.level);
      source.start(at);
      site.started = at;
      return buffer.duration + gap;
    };
  }
  recording(place(310, -260, 168), 'capona', .74, 80);
  const flock = place(-753, -309, 48);
  recording(flock, 'birds', .44, 13);

  // Soft, uneven gusts through the trees along Rambla Nova.
  for (const x of [-560, -380, -204, -28, 110]) {
    const trees = place(x, 56 + (x + 204) * .665, 117);
    const breeze = t => .62 + .23 * Math.sin(.43 * t + x) + .15 * Math.sin(.77 * t - x);
    wash(trees, 510, .7, .047, breeze);
    wash(trees, 2300, .9, .022, t => breeze(t) ** 2);
  }
  let trains;
  recording(place(-89, 552, 105), 'arrival', .65, 0, () => trains?.stopping);

  for (const [x, z] of [[5, -98], [65, -69], [115, -45]]) {
    const cafe = place(x, z, 32);
    for (const f of [340, 620, 1150]) {
      wash(cafe, f, 3, .082, t => .65 + .22 * Math.sin(t * f / 129 + x) + .13 * Math.sin(t * 14 + f));
    }
    cafe.call = at => {
      for (const f of [1730, 2650]) note(cafe, at, f + x, .005, .003, .26);
      return 6 + x / 21;
    };
  }

  const basin = place(-429.1, -92.6, 25);
  wash(basin, 780, .8, .092);
  wash(basin, 3650, 1.4, .048, t => .8 + .2 * Math.sin(4.1 * t));

  for (const [x, z] of [[20, 615], [265, 440], [525, 335]]) {
    const sea = place(x, z, 183);
    wash(sea, 235, .65, .115, t => .75 + .25 * Math.sin(.88 * t + x));
    wash(sea, 1500, .8, .035, t => .57 + .4 * Math.sin(.91 * t + x - 1));
    sea.call = at => {
      for (const d of [0, .43]) note(sea, at + d, 1040 + x / 2, .009, .09, .54, 630 + x / 3, 'triangle');
      return 17 + x / 45;
    };
  }
  const port = place(-450, 965, 396);
  wash(port, 105, .9, .12);
  port.call = at => {
    for (const f of [98, 147, 196.6]) note(port, at, f, .015, .42, 4.7, f * .99, 'triangle');
    return 57;
  };

  // Goes along with the nearest train that moves.
  const train = place(-89, 552.5, 151);
  recording(train, 'train', .49, 0, () => trains?.near?.v > 4);

  return function update({ x, z, rightX, rightZ, trains: heard }) {
    const now = ctx.currentTime, t = now - start;
    trains = heard;
    if (trains?.near) { train.x = trains.near.x; train.z = trains.near.z; }
    for (const site of places) {
      const dx = site.x - x, dz = site.z - z, d = Math.hypot(dx, dz);
      const fade = site === flock ? Math.max(0, Math.min(1, (110 - d) / 50)) : site === train ? Math.min(1, (trains?.near?.v ?? 0) / 8) : 1;
      const gain = fade / (1 + (d / site.radius) ** 3);
      site.level.gain.setTargetAtTime(gain, now, .12);
      site.pan.pan.setTargetAtTime(.83 * (dx * rightX + dz * rightZ) / Math.hypot(d, 12), now, .07);
      site.layers?.forEach(layer => layer(t));
      if (site.call && gain > .055) {
        site.next ??= now + 1 + Math.abs(site.x % 7);
        if (now >= site.next) site.next = now + site.call(now + .03);
      }
    }
  };
}
