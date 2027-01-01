/** What the player has chosen in the menu, kept in this browser. Whoever needs to hear of a change calls onOption. */
const KEY = 'gtarraco.options', FRESH = { look: 1, invert: false, fov: 68, picture: 1, tools: false, subtitles: true, voices: true, clicks: true, fps: false, hidden: [] };
export const CHOICES = { look: [0.4, 2.5, 0.1], fov: [55, 90, 1], picture: [0.65, 0.85, 1] };
const listeners = [];

export const options = { ...FRESH };
try {
  for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(KEY)) ?? {})) if (typeof v === typeof FRESH[k] && (k !== 'picture' || CHOICES.picture.includes(v))) options[k] = CHOICES[k] ? Math.min(CHOICES[k].at(k === 'picture' ? -1 : 1), Math.max(CHOICES[k][0], v)) : v;
} catch { /* private window */ }

const asked = new URLSearchParams(location.search);
/** Flying, jumps over the map, Street View, notes, performance: for who works on the town, not for the game. ?tools and ?debug have them too. */
export const tools = () => options.tools || asked.has('tools') || asked.has('debug');

export const onOption = (f) => { listeners.push(f); f(); };
export function choose(key, value) {
  options[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(options)); } catch { /* private window */ }
  for (const f of listeners) f();
}
