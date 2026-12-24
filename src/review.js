// Two keys for comparing the game with the real place: G opens Street View in another tab at the same spot, looking the same
// way (a plain Google Maps link: nothing of it comes into the game); N writes down what is wrong here, with a picture of the
// game, into local/notes/ through the dev server. On the public page there is no such server: there N opens an issue on GitHub.
import { t as words } from './i18n.js';

const E0 = 353450, N0 = 4553150, REPO = import.meta.env.VITE_REPO;

/** Latitude and longitude of a place in the game, in degrees (UTM 31N, ETRS89). */
export function degrees(x, z) {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2), D = 180 / Math.PI;
  const m = (N0 - z) / k0, mu = m / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const s = Math.sin(p), c = ep2 * Math.cos(p) ** 2, t = Math.tan(p) ** 2, n = a / Math.sqrt(1 - e2 * s * s), r = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, d = (E0 + x - 500000) / (n * k0);
  const lat = p - n * Math.tan(p) / r * (d ** 2 / 2 - (5 + 3 * t + 10 * c - 4 * c * c - 9 * ep2) * d ** 4 / 24);
  const lon = (d - (1 + 2 * t + c) * d ** 3 / 6) / Math.cos(p);
  return [lat * D, 3 + lon * D];
}

export function streetView({ x, z, yaw, pitch }) {
  const [lat, lon] = degrees(x, z), D = 180 / Math.PI;
  // north of the grid and true north differ by about a degree here
  const heading = ((-yaw * D + (lon - 3) * Math.sin(lat / D)) % 360 + 360) % 360;
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)}%2C${lon.toFixed(6)}&heading=${heading.toFixed(0)}&pitch=${Math.max(-60, Math.min(60, pitch * D)).toFixed(0)}&fov=90`;
}

/** Resolves to a line to show, or null when nothing was written. */
export async function note(place, picture) {
  if (REPO) {
    // no question first: a browser may block a tab that opens after one
    const [lat, lon] = degrees(place.x, place.z).map((v) => v.toFixed(6)), map = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=19/${lat}/${lon}`;
    const body = `${words('wrong')}\n\n\n---\n[${place.street || words('map')}](${map})\n\`${JSON.stringify(place)}\``;
    open(`https://github.com/${REPO}/issues/new?${new URLSearchParams({ title: place.street ? `${place.street}: ` : '', body })}`, 'issue');
    return null;
  }
  const text = prompt(words('wrong'));
  if (!text?.trim()) return null;
  const r = await fetch('/notes', { method: 'POST', body: JSON.stringify({ text: text.trim(), ...place, picture }) }).catch(() => null);
  return words(r?.ok ? 'saved' : 'unsaved');
}
