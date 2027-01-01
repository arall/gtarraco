import { onLanguage, t } from '../ui/i18n.js';
import { random } from '../city/buildings.js';
import { createBike } from './bike.js';
import { blows, createCar } from './car.js';
import { createCity } from './city.js';
import { createHorn } from './horn.js';
import { createTraffic } from './traffic.js';
import { createSiren } from './siren.js';
import { createRotor } from './rotor.js';
import { createRadio } from './radio.js';
import { createVoices } from './voices.js';
import { createClick, onChoice } from './click.js';
import { onOption, options } from '../play/options.js';

export function setupAudio() {
  if (!window.AudioContext) return Object.assign(() => {}, { horn() {}, knock() {} });
  const levels = [0, 25, 50, 75, 100];
  let volume = 100;
  try {
    const saved = localStorage.getItem('gtarraco.volume');
    if (saved !== null && levels.includes(Number(saved))) volume = Number(saved);
  } catch { /* Storage is optional. */ }
  let previous = volume || 50, ctx, master, city, bike, car, traffic, horn, siren, rotor, radio, voices, talk, click, side = null, next = 0;
  const button = document.createElement('button');
  document.querySelector('#menu').prepend(button);
  const credits = document.createElement('a');
  credits.href = `${import.meta.env.BASE_URL}audio/CREDITS.txt`;
  credits.target = '_blank';
  credits.textContent = '♫ SonoRec, xserra · CC BY 4.0';
  document.querySelector('#credit').append(' · ', credits);
  function label() {
    button.title = t('sound', { value: volume });
    button.setAttribute('aria-label', button.title);
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:middle" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 9h4l6-5v16l-6-5H2Z" fill="currentColor"/>
      <path d="${volume ? 'M15 9q3 3 0 6' : 'M16 9l6 6m0-6-6 6'}"/>
      ${volume >= 50 ? '<path d="M18 6q5 6 0 12"/>' : ''}</svg> ${volume}%`;
  }
  label(); onLanguage(label);

  function start() {
    if (!volume || document.hidden) return;
    if (!ctx) {
      try {
        ctx = new AudioContext();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
        const data = noise.getChannelData(0), dice = random(7231);
        for (let i = 0; i < data.length; i++) data[i] = dice() * 2 - 1;
        city = createCity(ctx, master, noise);
        bike = createBike(ctx, master, noise);
        const chance = random(4127), beats = blows(ctx, chance);
        car = createCar(ctx, master, noise, chance, import.meta.env.BASE_URL, beats);
        traffic = createTraffic(ctx, master, noise, beats); horn = createHorn(ctx, master);
        siren = createSiren(ctx, master); rotor = createRotor(ctx, master, noise); talk = ctx.createGain(); talk.gain.value = options.voices ? 1 : 0; talk.connect(master); radio = createRadio(ctx, talk, noise, import.meta.env.BASE_URL); voices = createVoices(ctx, talk, import.meta.env.BASE_URL); click = createClick(ctx, master);
        master.gain.setTargetAtTime(volume / 100, ctx.currentTime, 0.12);
      } catch (error) {
        console.warn('Audio unavailable', error);
        ctx?.close(); ctx = null; button.hidden = true;
        volume = 0;
        return;
      }
    }
    if (ctx.state !== 'running') ctx.resume().catch(console.warn);
  }
  function change(value) {
    if (volume) previous = volume;
    volume = value;
    try { localStorage.setItem('gtarraco.volume', String(volume)); } catch {}
    label(); start();
    if (ctx) master.gain.setTargetAtTime(volume / 100, ctx.currentTime, 0.025);
  }
  button.onclick = () => change((volume + 25) % 125);
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyV') {
      change(volume ? 0 : previous);
      const note = document.querySelector('#note'), said = note.textContent = `${t('volume')}: ${volume} %`; setTimeout(() => { if (note.textContent === said) note.textContent = ''; }, 1500);
    }
    else start();
  });
  for (const event of ['pointerdown', 'touchend']) addEventListener(event, e => {
    if (!button.contains(e.target)) start();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx?.suspend();
    else if (ctx) start();
  });

  const update = (me, fly, heading, pedaling, braking, trains, driving, others, blocks) => {
    if (!ctx || ctx.state !== 'running' || !volume || ctx.currentTime < next) return;
    next = ctx.currentTime + 1 / 30;
    const { x, z } = me, length = Math.hypot(heading.x, heading.z) || 1;
    city({ x, z, rightX: -heading.z / length, rightZ: heading.x / length, trains: trains?.heard(x, z) });
    bike({ x, z, speed: Math.abs(me.v), pedaling, braking, riding: !fly.on && me.mode === 'bike' });
    side = { x, z, rightX: -heading.z / length, rightZ: heading.x / length };
    if (others) update.others = traffic({ ...side, up: fly.on ? fly.y - me.y : 0, inside: !fly.on && me.mode === 'car' }, others, (c) => fly.on || blocks.free(x, z, c.x, c.z, me.y + 1.7) === 1);
    siren(update.alarm ?? null, side); rotor(update.rotor ? { ...update.rotor, up: update.rotor.y - (fly.on ? fly.y : me.y) } : null, side);
    radio.move(side); voices.move(side);
    if (driving) car.load();
    const drives = !fly.on && me.mode === 'car' && driving?.body; car.update(drives ? { rpm: driving.rpm, load: driving.load, speed: driving.speed, skid: driving.skid, dead: driving.dead } : null);
  };
  /** Only voices and horns, nothing of the town, for playground/: where the ear is, and where it looks. */
  update.only = ({ x, z }, heading) => { if (!ctx || ctx.state !== 'running' || !volume) return; const l = Math.hypot(heading.x, heading.z) || 1; side = { x, z, rightX: -heading.z / l, rightZ: heading.x / l }; radio.move(side); voices.move(side); };
  /** A car of the traffic sounds its horn: `how` as in horn.js. */
  update.horn = (c, how) => { if (ctx && ctx.state === 'running' && volume && side) horn(c, side, how); };
  /** A blow at a place: `kind` of KNOCKS in car.js, `strength` 0 to 1, `wait` in seconds. */
  update.knock = (kind, strength, x, z, wait = 0) => {
    if (!ctx || ctx.state !== 'running' || !volume || !side) return;
    const dx = x - side.x, dz = z - side.z, d = Math.hypot(dx, dz);
    car.knock(kind, strength / (1 + (d / 18) ** 2), 0.8 * (dx * side.rightX + dz * side.rightZ) / Math.hypot(d, 5), wait);
  };
  onOption(() => { if (talk) talk.gain.setTargetAtTime(options.voices ? 1 : 0, ctx.currentTime, 0.03); });
  /** Dialled: one tone of a Spanish telephone, 425 Hz for a second and a half; `null` stops it. Else a message has come. */
  let calling = null;
  update.ring = (dial) => {
    if (calling) { calling.stop(); calling = null; }
    if (dial === null || !ctx || ctx.state !== 'running' || !volume) return;
    if (dial) { const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime; o.frequency.value = 425; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.05, at + 0.02); g.gain.setValueAtTime(0.05, at + 1.48); g.gain.linearRampToValueAtTime(0, at + 1.5); o.connect(g).connect(master); o.start(at); o.stop(at + 1.5); calling = o; return; }
    [740, 988].forEach((frequency, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + i * .105;
      o.frequency.value = frequency; o.connect(g).connect(master);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.06, at + .012);
      g.gain.exponentialRampToValueAtTime(.0001, at + .25); o.start(at); o.stop(at + .56);
    });
  };
  onChoice(() => { if (options.clicks && ctx && ctx.state === 'running' && volume && !voices.busy && !radio.busy('radio') && !radio.busy('street')) click(); });
  const talks = () => ctx && ctx.state === 'running' && volume && options.voices;
  /** For src/play/dispatch.js: `say` is false when nobody would hear it. */
  update.radio = { say: (message) => { if (!talks()) return false; radio.say(message); return true; }, busy: (line) => !!ctx && !!radio?.busy(line) };
  /** For src/play/cries.js. */
  update.cry = { say: (message) => !!talks() && voices.say(message), load: (file) => { if (ctx) voices.load(file).catch(() => {}); } };
  /** Per cent; sets it when given a number. */
  update.volume = (value) => { if (value !== undefined) change(value); return volume; };
  return update;
}
