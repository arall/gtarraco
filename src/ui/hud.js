import { atlas } from './atlas.js';
import { brief } from './brief.js';
import { onLanguage, t as words } from './i18n.js';
import { PLACES } from '../player/places.js';

const $ = (s) => document.querySelector(s);

/** What is written over the picture: speed, street, state of the car, and the map with its places. */
export function setupHud(my) {
  const { city, ground, me, look, keys, fly, go, teleport, condition } = my;

  const dash = document.createElement('div'); dash.id = 'dash'; dash.className = 'brief'; dash.hidden = true; dash.innerHTML = '<span></span><div class="gauge"><i></i></div>'; $('#corner').prepend(dash); let car = null, was = 1;
  /** Name and condition of the driven car. */
  function dashboard() {
    dash.hidden = me.mode !== 'car' || fly.on; if (dash.hidden) { car = null; return; }
    const home = $(document.body.classList.contains('touch') ? '#side' : '#corner'); if (dash.parentElement !== home) home.prepend(dash);   // on a telephone it would lie on the car
    const left = condition(my.car), [name, gauge] = dash.children;
    name.textContent = left ? my.car.kind.title : words('carDead');
    gauge.title = words('carState'); dash.classList.toggle('bad', !left); dash.classList.toggle('hurt', left < 0.98); if (car !== my.car || left < was - 0.02) brief(dash); car = my.car; was = left; gauge.firstChild.style.transform = `scaleX(${left})`;
  }
  const navigation = atlas(city, ground, me, look, keys, teleport, my.play);
  function hud() {
    navigation.follow();
    if (my.tick++ % 6) return;
    const trip=my.play.calls?.riding ?? my.play.transit?.trip;
    document.body.dataset.mode = fly.on ? 'fly' : trip ? 'bus' : me.mode;
    $('#speed span').textContent = Math.round(fly.on ? fly.y - me.y : Math.abs(trip?.car?.v ?? me.v) * 3.6);
    $('#speed small').textContent = fly.on ? words('high') : 'km/h';
    dashboard();
    let best = 14, name = '';
    for (const s of city.streets) for (let i = 0; i + 1 < s.p.length; i++) {
      const [ax, az] = s.p[i], dx = s.p[i + 1][0] - ax, dz = s.p[i + 1][1] - az;
      const t = Math.min(1, Math.max(0, ((me.x - ax) * dx + (me.z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(me.x - ax - dx * t, me.z - az - dz * t);
      if (d < best) { best = d; name = s.n; }
    }
    if (name && $('#street').textContent !== name && my.intro >= 1 && !my.waiting) brief($('#location'));
    $('#street').textContent = name;
    navigation.update(name);
  }

  PLACES.forEach((p, i) => {
    const b = document.createElement('button');
    const label = () => { b.textContent = `${i + 1} ${p.key ? words(p.key) : p.name}`; };
    label(); onLanguage(label);
    b.onclick = () => { my.play.shut(); go(p); my.intro = 1; };
    $('#places').append(b);
  });

  Object.assign(my, { hud, navigation });
}
