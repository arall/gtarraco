import { $ } from './stage.js';

/**
 * Reports of what looks wrong on a page with a `Stage`: R (or the button #report) stops the time, one turns the camera to the fault, writes a line and saves. A picture, with the last
 * seconds in small below it, and what `state()` gives go to local/notes/ through the dev server (vite.config.js). `report.open`: time stands still.
 */
const EVERY = 200, KEEPS = 16, WIDE = 200;   // milliseconds between the small pictures, how many, and their width

export function reports(stage, page, state) {
  const canvas = stage.renderer.domElement, film = [], box = document.createElement('form'), text = document.createElement('textarea'), say = document.createElement('p'), draw = stage.render.bind(stage), report = { open: false }; let last = 0;
  box.id = 'reporting'; box.hidden = true; text.rows = 3; text.placeholder = '¿Qué está mal?'; say.className = 'help'; const hint = 'El tiempo está parado: gira la cámara hasta que se vea bien el fallo. Ctrl o Cmd + Intro: guardar · Esc: cancelar';
  const row = document.createElement('div'); row.className = 'row'; const button = (word, type, act) => { const b = document.createElement('button'); b.textContent = word; b.type = type; if (act) b.onclick = act; row.append(b); return b; }, save = button('Guardar', 'submit'); button('Cancelar', 'button', () => shut()); box.append(text, row, say); document.body.append(box);

  stage.render = () => {
    draw(); const now = performance.now(); if (report.open || now - last < EVERY) return; last = now;
    const c = film.length < KEEPS ? document.createElement('canvas') : film.shift().c; c.width = WIDE; c.height = Math.round(WIDE * canvas.height / canvas.width); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); film.push({ c, state: state() });
  };
  const open = () => { if (report.open) return; report.open = true; box.hidden = false; say.textContent = hint; text.focus(); }, shut = () => { report.open = false; box.hidden = true; text.blur(); film.length = 0; };

  /** The view as it is now and the film below it, as a jpeg. */
  function picture() {
    draw(); const w = Math.min(1600, canvas.width), h = Math.round(w * canvas.height / canvas.width), small = w / (KEEPS / 2), tall = Math.round(small * canvas.height / canvas.width), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = w; c.height = h + Math.ceil(film.length / (KEEPS / 2)) * tall; g.drawImage(canvas, 0, 0, w, h); film.forEach((f, i) => g.drawImage(f.c, (i % (KEEPS / 2)) * small, h + Math.floor(i / (KEEPS / 2)) * tall, small, tall)); return c.toDataURL('image/jpeg', 0.88);
  }
  box.onsubmit = async (e) => {
    e.preventDefault(); if (!text.value.trim()) { text.focus(); return; } save.disabled = true;
    const { camera, orbit } = stage, r = await fetch('/notes', { method: 'POST', body: JSON.stringify({ text: text.value.trim(), page, ...state(), camera: camera.position.toArray(), target: orbit.target.toArray(), before: film.map((f) => f.state), picture: picture() }) }).catch(() => null);
    save.disabled = false; if (!r?.ok) { say.textContent = 'No se ha podido guardar. ¿Sigue en marcha el servidor?'; return; }
    text.value = ''; shut(); const b = $('#report'), was = b.textContent; b.textContent = 'Guardado ✓'; setTimeout(() => { b.textContent = was; }, 2000);
  };
  // While one writes, the keys are not for the page.
  addEventListener('keydown', (e) => {
    if (!report.open) { if (e.code === 'KeyR' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); open(); } return; }
    e.stopImmediatePropagation(); if (e.code === 'Escape') shut(); else if (e.code === 'Enter' && (e.metaKey || e.ctrlKey)) box.requestSubmit();
  }, true);
  $('#report').onclick = (e) => { e.currentTarget.blur(); open(); };
  return report;
}
