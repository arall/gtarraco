import { onLanguage, t } from '../i18n.js';
import { random } from '../buildings.js';
import { createBike } from './bike.js';
import { createCar } from './car.js';
import { createCity } from './city.js';

export function setupAudio() {
  if (!window.AudioContext) return Object.assign(() => {}, { knock() {} });
  const levels = [0, 25, 50, 75, 100];
  let volume = 50;
  try {
    const saved = localStorage.getItem('gtarraco.volume');
    if (saved !== null && levels.includes(Number(saved))) volume = Number(saved);
  } catch { /* Storage is optional. */ }
  let previous = volume || 50, ctx, master, city, bike, car, side = null, next = 0;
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
        car = createCar(ctx, master, noise, random(4127), import.meta.env.BASE_URL);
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
    if (e.code === 'KeyV') change(volume ? 0 : previous);
    else start();
  });
  for (const event of ['pointerdown', 'touchend']) addEventListener(event, e => {
    if (!button.contains(e.target)) start();
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx?.suspend();
    else if (ctx) start();
  });

  const update = (me, fly, heading, pedaling, braking, trains, driving) => {
    if (!ctx || ctx.state !== 'running' || !volume || ctx.currentTime < next) return;
    next = ctx.currentTime + 1 / 30;
    const { x, z } = me, length = Math.hypot(heading.x, heading.z) || 1;
    city({ x, z, rightX: -heading.z / length, rightZ: heading.x / length, trains: trains?.heard(x, z) });
    bike({ x, z, speed: Math.abs(me.v), pedaling, braking, riding: !fly.on && me.mode === 'bike' });
    side = { x, z, rightX: -heading.z / length, rightZ: heading.x / length };
    if (driving) car.load();
    const drives = !fly.on && me.mode === 'car' && driving?.body; car.update(drives ? { rpm: driving.rpm, load: driving.load, speed: driving.speed, skid: driving.skid } : null);
  };
  /** A blow at a place: `kind` of KNOCKS in car.js, `strength` 0 to 1, `wait` in seconds. */
  update.knock = (kind, strength, x, z, wait = 0) => {
    if (!ctx || ctx.state !== 'running' || !volume || !side) return;
    const dx = x - side.x, dz = z - side.z, d = Math.hypot(dx, dz);
    car.knock(kind, strength / (1 + (d / 18) ** 2), 0.8 * (dx * side.rightX + dz * side.rightZ) / Math.hypot(d, 5), wait);
  };
  return update;
}
