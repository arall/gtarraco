import { h } from '../play/menu.js';
import { options, onOption } from '../play/options.js';
import { language, onLanguage, t } from './i18n.js';
import { sign } from './icons.js';
import { distance } from '../street/calls.js';
import './phone.css';

const contacts = { taxi: ['callTaxi','977 22 14 14'], police: ['callPolice','092'], ambulance: ['callAmbulance','112'] };
const title = kind => t(contacts[kind][0]);
const button = (onclick, ...content) => h('button', { type: 'button', onclick }, ...content);

export function phone({ calls, play, me, hour, euro, tell, keys }) {
  const history = [], view = h('div', { className:'mobile-content' }), time = h('time');
  const opener = button(toggle, sign('phone')); opener.id = 'handset';
  const hide = button(close,'×'), panel = h('section', { id:'mobile', hidden:true },
    h('header',{},time,h('span',{},'Tarragona'), hide),view);
  document.body.append(opener,panel);
  let tab = 'contacts', status, last = '', refresh = 0, utterance;
  function close() { panel.hidden = true; opener.setAttribute('aria-expanded','false'); opener.blur(); }
  function toggle() {
    if (!panel.hidden) return close();
    if (play.paused || play.inside || play.flying || !play.began || document.body.classList.contains('titled')) return;
    keys.clear(); panel.hidden = false; opener.setAttribute('aria-expanded','true');
    render('contacts'); hide.focus({preventScroll:true});
  }
  function row(kind) {
    const active = calls.active.get(kind);
    const b = button(() => render(kind),sign(kind),h('span',{},title(kind),h('small',{},contacts[kind][1])),active ? '●' : '›');
    b.dataset.contact = kind; return b;
  }
  function render(next) {
    tab = next; status = null; last = ''; time.textContent = hour().slice(-5);
    const back = button(() => render('contacts'),'‹ ',t('contacts'));
    view.replaceChildren();
    if (tab === 'contacts') {
      const inbox = button(() => render('inbox'), t('inbox'), h('b',{},String(history.length)));
      inbox.className = 'inbox';
      view.append(h('h2',{},t('contacts')), ...Object.keys(contacts).map(row), inbox);
    } else if (tab === 'inbox') {
      view.append(back,h('h2',{},t('inbox')));
      if (!history.length) view.append(h('p',{},t('noMessages')));
      for (const {kind,key,args,when} of history) view.append(h('article',{},h('small',{},`${title(kind)} · ${when}`),t(key,args)));
    } else {
      const kind = tab, active = calls.active.get(kind), taxi = kind === 'taxi';
      const fare = taxi ? active?.fare ?? calls.offer() : null;
      view.append(back,h('h2',{},title(kind)),h('small',{},contacts[kind][1]));
      if (fare?.mark) view.append(h('p',{},fare.mark.name),h('strong',{},euro(fare.price)),
        h('small',{},`${Math.round(fare.length)} m · ${t('cabWalk',{ d:Math.round(fare.ride.goal.d) })}`));
      if (active) {
        status = h('p'); view.append(status); tick(1);
        if (taxi && !calls.riding) view.append(button(() => { calls.cancel(); close(); },t('cabCancel')));
      } else if (fare?.error) view.append(h('p',{},t(fare.error)));
      else {
        if (!taxi) view.append(h('p',{},t('callLocation')));
        const dial = button(() => {
          close(); play.sound?.ring?.(true); calls.request(kind, me, fare);
        },sign('phone'),t(taxi?'cabAsk':'callNow'));
        dial.className = 'dial'; view.append(dial);
      }
    }
    view.scrollTop = 0;
  }
  function tick(dt) {
    if (panel.hidden) return;
    if (play.paused || play.inside || play.flying) return close();
    if ((refresh -= dt) > 0) return;
    refresh = .4; time.textContent = hour().slice(-5);
    if (!status) return;
    const a = calls.active.get(tab);
    if (!a) return render('contacts');
    let text = t(a.phase==='waiting'?'callHere':a.car?'callWait':'callLoading');
    if (a.car && a.phase !== 'waiting') text += ` · ${Math.round(distance(a.car,a.goal))} m`;
    if (text !== last) status.textContent = last = text;
  }
  function silence() { if (utterance) { window.speechSynthesis?.cancel(); utterance = null; } }
  function notify(kind,key,fare) {
    const args = fare ? { name:fare.mark.name,price:euro(fare.price) } : {};
    const text = t(key,args);
    history.unshift({ kind,key,args,when:hour().slice(-5) }); history.length = Math.min(20,history.length);
    if (!panel.hidden) render(tab);
    tell(`${title(kind)} · ${text}`,5); play.sound?.ring?.(false);
    // Only on-device voices; never send the destination to a remote service.
    const synth = window.speechSynthesis, volume = play.volume?.();
    if (!synth || !options.voices || !volume || !['callSent','callHere','cabGo','cabPaid'].includes(key)) return;
    const voice = synth.getVoices().find(v => v.localService && v.lang.split(/[-_]/)[0] === language());
    if (!voice) return;
    silence(); const u = utterance = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.volume = volume / 100; u.rate = 1.04;
    u.onend = u.onerror = () => { if (utterance === u) utterance = null; }; synth.speak(u);
  }
  onOption(() => { if (!options.voices) silence(); });
  const translate = () => {
    opener.title = `${t('mobile')} · H`; opener.setAttribute('aria-label',opener.title);
    panel.setAttribute('aria-label',t('mobile')); hide.setAttribute('aria-label',t('callClose'));
    if (!panel.hidden) render(tab);
  };
  translate(); onLanguage(translate);
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || play.paused || play.inside || document.body.classList.contains('titled')) return;
    if (e.code==='KeyH' || (!panel.hidden && e.code==='Escape')) {
      e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) toggle();
    } else if (!panel.hidden && (e.code === 'Space' || e.code === 'Enter') && panel.contains(e.target)) e.stopImmediatePropagation();
    else if (!panel.hidden && /^(Key[MEIJT]|Digit)/.test(e.code)) close();
  },true);
  return { tick, notify, close, reset() { close(); silence(); history.length = 0; } };
}
