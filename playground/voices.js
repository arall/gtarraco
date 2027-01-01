import * as THREE from 'three';
import { setupAudio } from '../src/audio/index.js';
import { Cries } from '../src/play/cries.js';
import { choose, onOption, options } from '../src/play/options.js';

/** Sound on the pages: the voices of people and police, which #voices turns on and off as the menu of the game does. */
export function hearing({ crowd, traffic, agents = () => [] }) {
  const box = document.querySelector('#voices'), spoken = Object.assign(document.createElement('div'), { id: 'spoken' }), sound = setupAudio(), shows = { radio: [], street: [] }; document.body.append(spoken);
  const NAMES = { walker: 'Peatón', driver: 'Conductor', player: 'Tú', central: 'Central', patrol: 'Patrulla', air: 'Helicóptero', foot: 'Agente', megaphone: 'Megáfono', clerk: 'Dependiente', cabbie: 'Taxista', taxi_desk: 'Radio Taxi', police_desk: '092', ambulance_desk: '112' };
  const write = () => spoken.replaceChildren(...[...shows.radio, ...shows.street].map((m) => { const e = document.createElement('div'), who = document.createElement('strong'); who.textContent = `${NAMES[m.who] ?? m.who}: `; e.append(who, m.texts.es); return e; })), radio = (list) => { shows.radio = options.voices ? list : []; write(); };
  const cries = new Cries({ crowd, agents, speaker: () => sound.cry, drawn: (list) => { shows.street = list; write(); } }); traffic.warns = (c, kind, how) => { sound.horn(c, how); cries.driver(c, kind, how.level); };
  onOption(() => { box.checked = options.voices; if (!options.voices) { shows.radio = shows.street = []; write(); } }); box.addEventListener('change', () => choose('voices', box.checked));
  /** For the pages seen from above, where only voices and horns are heard: the ear is at `me`, turned as the camera is. */
  const heading = new THREE.Vector3(); function listen(me, camera) { camera.getWorldDirection(heading); sound.only(me, heading); }
  return { sound, cries, radio, listen };
}
