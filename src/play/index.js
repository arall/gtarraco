import * as THREE from 'three';
import './play.css';
import { language, onLanguage, t } from '../i18n.js';
import { Actor, Living } from './cast.js';
import { CLERK, room } from './rooms.js';
import { State } from './state.js';
import { Finisher } from '../finish.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Missions. What happens in them is data: public/missions/<name>/mission.json, with characters, items and places by name (docs/missions.md).
 * Here is what the steps and scenes can do. While `inside` is true the town stands still and `draw` shows a room instead of it.
 */
const base = import.meta.env.BASE_URL, get = async (path) => { const r = await fetch(base + path); if (!r.ok) throw new Error(path); return r.json(); };
const ENTER = 4.5, FADE = 0.45, ICONS = { supermarket: '🛒', corner_shop: '🏪', bakery: '🥖', arms: '🎯', pharmacy: '💊', hospital: '🏥', police: '👮', bank: '🏦', cash_machine: '🏧', food: '🍴', bar: '☕' };
const euro = (v) => new Intl.NumberFormat({ ca: 'ca-ES', es: 'es-ES', en: 'en-IE' }[language()], { style: 'currency', currency: 'EUR' }).format(v);
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; const e = d.firstElementChild; document.body.append(e); return e; };
const OFF = { inside: false, use: () => false, sprint: (want) => want, update() {}, draw() {}, paint() {} };

export async function setupPlay(game) {
  try { return await begin(game); } catch (e) { console.error('no missions', e); return OFF; }
}

async function begin({ renderer, scene, city, ground, blocks, me, keys }) {
  const [listed, own, items, names] = await Promise.all([get('city/places.json'), get('city/places_own.json'), get('items.json'), get('missions/index.json')]);
  const places = new Map([...listed, ...own].filter((p) => !p.gone).map((p) => [p.id, p])), missions = await Promise.all(names.map(async (id) => ({ id, ...await get(`missions/${id}/mission.json`) })));
  const cast = {}, state = new State(), say = (texts) => texts[language()] ?? texts.ca;
  const wallet = el('<div id="wallet" class="pill"><b></b><span></span><span></span><div id="stamina"><i></i></div></div>'), goal = el('<div id="goal" class="pill"></div>'), button = el('<button id="use" class="pill"></button>'), told = el('<div id="told" class="pill"></div>');
  const stage = el('<div id="stage"><div class="bar"></div><div class="bar low"></div><div id="words"></div><div id="shelf"></div><button id="skip"></button></div>'), curtain = el('<div id="curtain"></div>'), [words, shelf, skip] = ['#words', '#shelf', '#skip'].map((s) => stage.querySelector(s));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40), from = new THREE.Vector3(), to = new THREE.Vector3();

  // ---------------------------------------------------------------- places
  /** Where one stands to go in: the door if it is known, else the wall that the nearest street sees. */
  function door(p) {
    if (p.door) return p.door;
    let best = null;
    for (const { p: line } of [...city.streets, ...city.roads]) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1))), x = a[0] + dx * k, z = a[1] + dz * k, d = Math.hypot(x - p.x, z - p.z);
      if (!best || d < best.d) best = { x, z, d };
    }
    if (!best || best.d > 60) return (p.door = [p.x, p.z]);
    const f = Math.max(0, blocks.free(best.x, best.z, p.x, p.z, ground.at(best.x, best.z) + 1.2) - 0.8 / Math.max(best.d, 1));
    return (p.door = [best.x + (p.x - best.x) * f, best.z + (p.z - best.z) * f]);
  }
  const away = (p) => { const [x, z] = door(p); return Math.hypot(x - me.x, z - me.z); };

  // ---------------------------------------------------------------- missions
  const mission = () => missions.find((m) => !state.done.includes(m.id)), step = (m = mission()) => m?.steps[state.step[m.id] || 0];
  const fits = (s, p) => s.at === p.id || (s.kinds?.includes(p.kind) && !s.empty?.includes(p.id));
  let target = null;
  function aim() {
    const s = step(); target = null;
    if (s?.do === 'buy' && s.items.some((i) => state.bag[i])) { onward(); return; }
    if (s) for (const p of s.at ? [places.get(s.at)] : places.values()) if (p && fits(s, p)) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (!target || d < target.d) target = { p, d }; }
    target &&= target.p;
    goal.replaceChildren(); if (s) { const b = document.createElement('strong'); b.textContent = say(mission().title); goal.append(b, say(s.goal)); }
    if (target) { const [x, z] = door(target); beam.position.set(x, ground.top(x, z), z); beam.updateMatrixWorld(true); }
    beam.visible = !!target;
  }
  function onward(by = 1) {
    const m = mission(), n = (state.step[m.id] || 0) + by; state.step[m.id] = n;
    if (n >= m.steps.length) { state.done.push(m.id); tell(`${t('missionDone')}\n${say(m.title)}`, 6); }
    state.save(); aim();
  }
  function give(g = {}) {
    if (g.cash) state.cash = Math.round((state.cash + g.cash) * 100) / 100;
    if (g.eat) state.feel(items[g.eat].effects);
    const lines = [g.cash && `+ ${euro(g.cash)}`, g.eat && `${say(items[g.eat].name)} · ${t('restored')}`].filter(Boolean); if (lines.length) tell(lines.join('\n'));
  }

  // ---------------------------------------------------------------- screen
  let telling = 0;
  function tell(text, s = 4) { told.textContent = text; clearTimeout(telling); telling = setTimeout(() => { told.textContent = ''; }, s * 1000); }
  function purse() {
    const [cash, bank, bag] = wallet.children; cash.textContent = euro(state.cash); bank.textContent = `${t('bank')} ${euro(state.bank)}`;
    bag.textContent = Object.entries(state.bag).map(([i, n]) => `${say(items[i].name)}${n > 1 ? ` × ${n}` : ''}`).join(', '); wallet.querySelector('i').style.transform = `scaleX(${state.stamina})`;
  }
  const beam = new THREE.Group();
  for (const [r, h, o] of [[1.1, 1.3, 0.34], [0.35, 7, 0.16]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { o: { value: o } }, vertexShader: 'varying float v; void main() { v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; uniform float o; void main() { gl_FragColor = vec4(1., .74, .16, o * (1. - v)); }' }));
    m.position.y = h / 2; m.userData.o = o; beam.add(m);
  }
  scene.add(beam);

  // ---------------------------------------------------------------- insides
  let sheen = null, finish = null, sized = ''; let show = null, near = null, count = 0, busy = false;
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), dim = (v, s = FADE) => { curtain.style.transition = `opacity ${s}s`; curtain.style.opacity = v; return wait(s); };
  const actor = async (who) => { if (!cast[who]) { const sheet = who === 'clerk' ? CLERK : await get(`characters/${who}.json`); cast[who] = sheet.body && new URLSearchParams(location.search).get('people') === 'new' ? await Living.make(sheet) : new Actor(sheet); } return cast[who]; };
  async function enter(name, who) {
    busy = true; keys.clear(); me.v = 0; button.textContent = '';
    try {
      const actors = await Promise.all(who.map(async (w) => [w, await actor(w)])); await dim(1);
      const r = room(name); if (!sheen) { const p = new THREE.PMREMGenerator(renderer); sheen = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); } r.scene.environment = sheen; r.scene.environmentIntensity = r.light ?? 0.25; finish ??= new Finisher(renderer, r.scene, camera); finish.scene = r.scene; for (const [k, o] of Object.entries(r.things)) o.visible = r.start[k];
      for (const o of [...r.scene.children]) if (o.userData.actor) o.removeFromParent();
      for (const [w, a] of actors) { const [x, z, yaw] = r.spots[w]; a.group.position.set(x, 0, z); a.group.rotation.y = yaw; a.group.userData.actor = true; r.scene.add(a.group); }
      show = { room: r, actors: Object.fromEntries(actors), shot: 'wide', time: 0, begun: 0, says: null }; play.inside = true; stage.classList.add('on'); document.body.classList.add('indoors'); wallet.style.zIndex = 7;
    } catch (e) { await dim(0); throw e; } finally { busy = false; }
  }
  async function leave() { busy = true; await dim(1); shelf.replaceChildren(); words.textContent = ''; stage.classList.remove('on'); document.body.classList.remove('indoors'); wallet.style.zIndex = ''; show = null; play.inside = false; keys.clear(); busy = false; aim(); await dim(0); }

  /** A scene of a mission. Its clock is that of the voices; without them (no file, sound refused) lines last as long as they take to read. */
  async function cinema(m, name) {
    const s = m.scenes[name], sheet = await get(`missions/${m.id}/${name}.ai.json`).catch(() => null), timed = new Map(sheet?.lines.map((l) => [l.id, l])); let at = 0.4;
    const lines = s.lines.map((l) => { const q = timed.get(l.id), a = q?.at ?? at + (l.fade ? 1.6 : 0.45), e = q?.end ?? a + Math.max(1.6, l.text.ca.length * 0.075); at = e; return { ...l, at: a, end: e }; });
    await enter(s.room, [...new Set(['player', ...s.lines.map((l) => l.who)])]);
    const voice = sheet && new Audio(`${base}missions/${m.id}/${sheet.file}`), heard = () => { try { return Number(localStorage.getItem('gtarraco.volume') ?? 50) / 100; } catch { return 0.5; } };
    skip.textContent = t('skip');
    await new Promise((done) => {
      let clock = 0, silent = !voice, line = -1, stuck = 0; const go = (time) => { clock = time; if (!silent) voice.currentTime = time; };
      show.next = () => { const n = lines.find((l) => l.at > clock + 0.05); if (n) go(n.at - 0.05); else done(); }; show.end = done;
      show.tick = (dt) => {
        if (voice) voice.volume = Math.min(1, heard() * 1.6);
        // A voice that does not get on (slow line, sound refused) must not hold up the scene.
        if (!silent) { stuck = voice.currentTime === show.heard ? stuck + dt : 0; show.heard = voice.currentTime; if (stuck > 2.5) { silent = true; voice.pause(); } }
        clock = silent ? clock + dt : voice.currentTime;
        const i = lines.findLastIndex((l) => clock >= l.at - (l.fade ? 0.7 : 0.15)), l = lines[i], says = l && clock >= l.at && clock <= l.end;
        if (i !== line) { line = i; show.shot = l.shot; show.begun = show.time; for (let k = 0; k <= i; k++) { const o = show.room.things[lines[k].act]; if (o) o.visible = true; } if (show.room.things.serve?.visible) show.room.things.bread.visible = false; }
        const dark = lines.reduce((v, q) => (q.fade ? Math.max(v, 1 - Math.abs(clock - q.at + 0.8) / 0.55) : v), 0); curtain.style.transition = 'none'; curtain.style.opacity = Math.max(0, Math.min(1, dark * 1.8, 1), show.time < FADE ? 1 - show.time / FADE : 0);
        show.says = says ? l.who : null; const text = l && clock <= l.end + 0.35 ? say(l.text) : '';
        const key = text && l.who + text; if (show.key !== key) { show.key = key; words.replaceChildren(); if (text) { const e = document.createElement('em'), n = cast[l.who].sheet.name; e.textContent = `${typeof n === 'string' ? n : say(n)}: `; words.append(e, text); } }
        if (clock > lines.at(-1).end + 0.6) done();
      };
      voice?.addEventListener('error', () => { silent = true; }); voice?.play().catch(() => { silent = true; });
    });
    voice?.pause(); if (show) show.tick = null;
    curtain.style.opacity = 0;
  }

  async function shop(p, s) {
    await enter('supermarket', ['clerk']); dim(0); words.textContent = p.name; skip.textContent = t('leaveShop');
    const bought = await new Promise((done) => {
      show.end = () => done(null);
      for (const i of ['panet', 'barra', 'baguet']) {
        const b = document.createElement('button'), small = document.createElement('small'); small.textContent = euro(items[i].price); b.append(say(items[i].name), small); b.dataset.item = i;
        b.onclick = () => { const how = state.pay(items[i].price); if (!how) { tell(t('noMoney')); return; } state.take(i); tell(`${say(items[i].name)} · ${t(how === 'cash' ? 'paidCash' : 'paidCard')}`); done(i); };
        shelf.append(b);
      }
      shelf.children[1].focus({ preventScroll: true });
    });
    state.save(); if (bought) await wait(0.5);
    await leave();
  }

  async function visit(p) {
    const m = mission(), s = step(m);
    if (s && s.at === p.id) {
      if (s.do === 'bring' && !state.bag[s.item]) {
        const other = s.wrong?.items.find((i) => state.bag[i]); if (!other) { onward(-s.wrong.back); return; }
        await cinema(m, s.wrong.scene); for (const i of s.wrong.items) if (state.bag[i]) delete state.bag[i]; give(s.wrong.give); onward(-s.wrong.back); await leave(); return;
      }
      if (s.scene) await cinema(m, s.scene);
      if (s.item) state.take(s.item, -1);
      give(s.give); onward(); await leave(); return;
    }
    if (s?.empty?.includes(p.id)) { tell(say(s.emptyNote), 5); return; }
    if (p.kind === 'supermarket') await shop(p, s);
  }
  const open = (p) => p.kind === 'supermarket' || step()?.at === p.id;

  const play = {
    inside: false, state, places,
    /** The key to go in was pressed; true when it was for us. */
    use() { if (busy || !near || me.mode !== 'foot') return false; visit(near).catch((e) => { console.error('mission', e); if (play.inside) leave(); }); return true; },
    sprint: (want, dt) => state.sprint(want, dt),
    update(dt, flying) {
      if (target) { const d = away(target); for (const m of beam.children) m.material.uniforms.o.value = m.userData.o * Math.min(1, Math.max(0, (d - 1.5) / 3)); }
      beam.scale.y = 1 + 0.06 * Math.sin(performance.now() / 400); beam.updateMatrixWorld(true);
      if (count++ % 12) return;
      if (count % 180 === 1) aim();
      near = null; let d = ENTER;
      if (!flying && !busy) for (const p of places.values()) if (open(p) && Math.abs(p.x - me.x) < 40 && Math.abs(p.z - me.z) < 40) { const q = away(p); if (q < d) { d = q; near = p; } }
      const text = near ? (me.mode === 'foot' ? t('goIn', { name: near.name }) : t('getOff', { name: near.name })) : ''; if (button.textContent !== text) button.textContent = text;
      purse();
    },
    /** Shows the room; the town waits. */
    draw(dt) {
      if (!show) return;
      show.time += dt; show.tick?.(dt); if (!show) return;
      const [p, q, fov] = show.room.shots[show.shot], k = Math.min(1, (show.time - show.begun) / 9);
      from.set(...p).lerp(to.set(...q), 0.09 * k); camera.position.copy(from); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? Math.min(75, fov * 1.35) : fov; camera.updateProjectionMatrix(); camera.lookAt(to.set(...q));
      for (const [who, a] of Object.entries(show.actors)) a.update(dt, show.says === who);
      if (count++ % 12 === 0) purse();
      const size = `${innerWidth},${innerHeight}`; if (size !== sized) { sized = size; finish.resize(innerWidth, innerHeight); }
      renderer.shadowMap.needsUpdate = true; finish.render();
    },
    /** On the map: shops when one looks closely, and where to go. `at(x, z)` gives the place on the sheet; its middle is 0, 0. */
    paint(c, at, full, scale, w, h) {
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (full && scale > 1.6) { c.font = '15px system-ui'; for (const p of places.values()) { const [u, v] = at(p.x, p.z); if (Math.abs(u) < w / 2 && Math.abs(v) < h / 2) c.fillText(ICONS[p.kind], u, v); } }
      if (target) {
        let [u, v] = at(...door(target)); if (!full) { const r = Math.hypot(u, v), most = w / 2 - 13; if (r > most) { u *= most / r; v *= most / r; } }
        c.beginPath(); c.arc(u, v, full ? 12 : 9, 0, 7); c.fillStyle = '#f2b51f'; c.strokeStyle = '#3a2a00'; c.lineWidth = 2; c.fill(); c.stroke(); c.fillStyle = '#221800'; c.font = `800 ${full ? 17 : 13}px system-ui`; c.fillText('!', u, v + 1);
      }
      c.restore();
    },
  };
  button.onclick = () => { play.use(); button.blur(); };
  skip.onclick = () => show?.end?.();
  stage.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) show?.next?.(); });
  // While inside, the keys of the town sleep; V (sound) goes on.
  addEventListener('keydown', (e) => {
    if (!play.inside && !busy) return;
    if (e.code === 'KeyV' || e.metaKey || e.ctrlKey || e.altKey || e.code === 'Tab') return;
    if (e.target.closest?.('#shelf') && ['Enter', 'Space'].includes(e.code)) { e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat || !show) return;
    if (e.code === 'Escape' || e.code === 'Enter') show.end?.(); else if (e.code === 'Space') show.next?.();
  }, true);
  onLanguage(() => { aim(); purse(); if (show) show.key = null; });
  aim(); purse();
  return play;
}
