import { atlas } from './atlas.js';
import { onLanguage, t as words } from './i18n.js';
import { makeHints } from './keys.js';
import { PLACES } from '../player/places.js';

const $ = (s) => document.querySelector(s);

/** What is written over the picture: speed, street, state of the car, the keys of what one is doing; and the map with its places. */
export function setupHud(my) {
  const { city, ground, me, keys, fly, go, teleport, condition } = my;

  const dash = document.createElement('div'); dash.id = 'dash'; dash.className = 'pill'; dash.hidden = true; dash.innerHTML = '<span></span><b></b><div class="gauge"><i></i></div>'; document.body.append(dash);
  /** Name, gear and condition of the driven car. */
  function dashboard() {
    dash.hidden = me.mode !== 'car' || fly.on; if (dash.hidden) return;
    const left = condition(my.car), gear = my.driving?.body ? my.driving.gears.GetCurrentGear() : 0, [name, shift, gauge] = dash.children;
    name.textContent = left ? my.car.kind.title : words('carDead'); shift.textContent = gear < 0 ? 'R' : gear || 'N';
    gauge.title = words('carState'); gauge.classList.toggle('bad', left < 0.35); gauge.firstChild.style.transform = `scaleX(${left})`;
  }
  const navigation = atlas(city, ground, me, keys, teleport, my.play);
  const hints = makeHints();
  function hud() {
    if (my.tick++ % 6) return;
    const mode = document.body.dataset.mode = fly.on ? 'fly' : me.mode; if (my.intro >= 1 && !my.waiting && $('#loading').classList.contains('gone')) hints(mode);
    $('#speed span').textContent = Math.round(fly.on ? fly.y - me.y : Math.abs(me.v) * 3.6);
    $('#speed small').textContent = fly.on ? words('high') : 'km/h';
    dashboard();
    let best = 14, name = '';
    for (const s of city.streets) for (let i = 0; i + 1 < s.p.length; i++) {
      const [ax, az] = s.p[i], dx = s.p[i + 1][0] - ax, dz = s.p[i + 1][1] - az;
      const t = Math.min(1, Math.max(0, ((me.x - ax) * dx + (me.z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(me.x - ax - dx * t, me.z - az - dz * t);
      if (d < best) { best = d; name = s.n; }
    }
    $('#street').textContent = name;
    navigation.update(name);
  }

  PLACES.forEach((p, i) => {
    const b = document.createElement('button');
    const label = () => { b.textContent = `${i + 1} ${p.key ? words(p.key) : p.name}`; };
    label(); onLanguage(label);
    b.onclick = () => { $('#atlas').close(); go(p); my.intro = 1; };
    $('#places').append(b);
  });

  Object.assign(my, { hud, navigation });
}
