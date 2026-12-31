import { INK, stroke } from './route.js';

/**
 * The small map: the town laid down before the player and seen aslant, more of it ahead than behind. A patch of the town about the player is painted once
 * and from then on only moved by the browser, every frame; it is painted anew when he nears its edge. The line of the way has a sheet of its own, for it
 * changes more often. What stands on the map (marks, the player, north) is drawn upright, at the places where the tilt puts it.
 */
const TILT = 42 * Math.PI / 180, SPAN = 0.95, LOW = 0.72, ROOM = 60;   // pixels for a metre where the player is; how far down he stands; metres he may go before a new patch

export function makeRadar(sheet, { x0, z0 }, me, look, play) {
  const map = document.querySelector('#map'), pane = map.parentElement, ground = pane.querySelector('#ground'), [patch, line] = ground.children, way = document.querySelector('#way');
  const sin = Math.sin(TILT), cos = Math.cos(TILT), o = map.getContext('2d');
  let w = 0, h = 0, k = 1, deep, y, down, scale, wide, middle = null, route = null, told = '';
  function measure() {
    w = map.clientWidth; h = map.clientHeight; middle = null; if (!w) return;
    k = Math.min(2, devicePixelRatio); deep = h * 1.9; y = h * LOW; scale = SPAN * w / 250;
    const back = (v) => v * deep / (deep * cos + v * sin), up = -back(-y), side = w / 2 * (deep + up * sin) / deep; down = back(h - y);
    wide = 2 * (Math.hypot(up, side) / scale + ROOM); map.width = Math.round(w * k); map.height = Math.round(h * k);
    for (const e of [patch, line]) { e.width = e.height = Math.round(wide * scale * k); Object.assign(e.style, { width: `${wide}px`, height: `${wide}px`, left: `${-wide / 2}px`, top: `${-wide / 2}px` }); }
    Object.assign(ground.style, { left: `${w / 2}px`, top: `${y}px` });
  }
  new ResizeObserver(measure).observe(map);

  /** A context in metres of the town, on a sheet about `middle`. */
  function about(e) { const c = e.getContext('2d'), q = e.width / wide; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.width, e.height); c.setTransform(q, 0, 0, q, (wide / 2 - middle.x) * q, (wide / 2 - middle.z) * q); c.lineCap = c.lineJoin = 'round'; return c; }
  function lines() {
    if (!middle) return;
    const c = about(line), { hunt } = play;
    if (hunt && !hunt.seen) { c.beginPath(); c.arc(hunt.x, hunt.z, hunt.r, 0, 7); c.fillStyle = '#e8243c55'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ff7d8c'; c.stroke(); }
    if (route) stroke(c, route, route.kind, scale, 6);
    pane.classList.toggle('chase', !!hunt?.seen);
  }

  return {
    /** A few times a second: the way, and where the police look. */
    trace(found) {
      route = found; lines();
      const says = route ? route.length < 1000 ? `${Math.round(route.length / 5) * 5} m` : `${(route.length / 1000).toFixed(1)} km` : '', key = `${says} ${route?.kind} ${route?.name}`; if (key === told) return; told = key; way.textContent = says;
      if (route?.name) { const to = document.createElement('small'); to.textContent = route.name; to.style.color = INK[route.kind]; way.append(to); }
    },
    /** Every frame. Up is where one looks, as in the picture; the arrow shows where one goes. */
    follow() {
      if (!w) return;
      if (!middle || Math.hypot(me.x - middle.x, me.z - middle.z) > ROOM) {
        middle = { x: me.x, z: me.z }; const c = about(patch); c.fillStyle = '#20242b'; c.fillRect(me.x - wide / 2, me.z - wide / 2, wide, wide);
        const l = Math.max(x0, me.x - wide / 2), t = Math.max(z0, me.z - wide / 2), W = Math.min(x0 + sheet.width, me.x + wide / 2) - l, H = Math.min(z0 + sheet.height, me.z + wide / 2) - t;
        if (W > 0 && H > 0) c.drawImage(sheet, l - x0, t - z0, W, H, l, t, W, H); lines();
      }
      const yaw = me.yaw + look.yaw, turn = Math.cos(yaw), twist = Math.sin(yaw);
      ground.style.transform = `perspective(${deep}px) rotateX(${TILT}rad) rotate(${yaw}rad) scale(${scale}) translate(${middle.x - me.x}px, ${middle.z - me.z}px)`;
      o.setTransform(k, 0, 0, k, 0, 0); o.clearRect(0, 0, w, h); o.translate(w / 2, h / 2);
      const lay = (dx, dz) => { const u = (dx * turn - dz * twist) * scale, v = Math.min((dz * turn + dx * twist) * scale, down * 1.5), s = deep / (deep - v * sin); return [u * s, v * cos * s + y - h / 2]; };
      play.paint(o, (x, z) => lay(x - me.x, z - me.z), false, scale, w, h);
      let [u, v] = [twist, -turn]; const far = Math.min((w / 2 - 11) / Math.abs(u || 1e-6), (h / 2 - 11) / Math.abs(v || 1e-6)); u *= far; v *= far;
      o.beginPath(); o.arc(u, v, 8, 0, 7); o.fillStyle = '#14191d'; o.fill(); o.fillStyle = '#fff'; o.font = '700 11px system-ui'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('N', u, v + 0.5);
      o.translate(0, y - h / 2); o.beginPath(); o.arc(0, 0, 11, 0, 7); o.fillStyle = '#14191d'; o.fill(); o.lineWidth = 1.5; o.strokeStyle = '#fff'; o.stroke();
      o.rotate(look.yaw); o.beginPath(); o.moveTo(0, -7); o.lineTo(5.5, 6); o.lineTo(0, 3); o.lineTo(-5.5, 6); o.closePath(); o.fillStyle = '#fff'; o.fill();
    },
  };
}
